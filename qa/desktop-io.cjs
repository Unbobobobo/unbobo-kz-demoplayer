// The renderer receives basenames and isolated byte arrays. Only the main
// process remembers search roots. A DEM can request only validated relative
// WAV names below sound/ and never supplies a search root or a model path.
'use strict';
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),crypto=require('node:crypto');
const MiB=1024*1024,MAX_COUNT=32,MAX_TOTAL=384*MiB,MAX_AUTO_WADS=192*MiB;
const formats={
  demo:{title:'打开录像与游戏资源',label:'录像与游戏资源',extensions:['dem','zip','bsp','wad','mdl','wav','tga'],multi:true},
  media:{title:'选择人物 MDL、音效 WAV 或资源 ZIP',label:'人物和声音',extensions:['mdl','wav','zip'],multi:true},
  compare:{title:'选择对比录像',label:'对比录像',extensions:['dem','zip']},
  map:{title:'载入地图与场景资源',label:'地图与贴图资源',extensions:['bsp','wad','mdl','tga','zip'],multi:true},
  project:{title:'选择原始 UKS 工程',label:'UKS 三视图工程（.uks.json）',extensions:['json']}
};
const limits={dem:256*MiB,bsp:128*MiB,wad:64*MiB,zip:300000000,json:128*MiB,mdl:32*MiB,tga:17*MiB,wav:16*MiB};
class InputError extends Error {}
function fail(message){throw new InputError(message)}
function protect(fn){
  return async function(...args){
    try{return await fn(...args)}catch(e){
      if(e instanceof InputError)throw e;
      const msg={ENOENT:'找不到文件或目录，请重新选择。',ENOTDIR:'所选位置不是目录。',
        EACCES:'没有访问该位置的权限，请换一个可读写的本地目录。',EPERM:'系统拒绝了文件操作，请检查权限或关闭占用文件的程序。',
        EEXIST:'目标文件已存在，请用新名称另存。',ENOSPC:'磁盘剩余空间不足，请选择其他位置。',
        ELOOP:'不能通过符号链接访问文件。',EROFS:'所选位置只读，请换一个可写目录。'};
      throw new Error(Object.hasOwn(msg,e?.code)?msg[e.code]:'本地文件操作失败，请检查文件、路径和可用空间。');
    }
  };
}
const isLeaf=name=>typeof name==='string'&&name.length>0&&name.length<=255&&
  !/[\x00-\x1f\x7f\\/:*?"<>|\u202a-\u202e\u2066-\u2069]/.test(name)&&
  !/^[.]{1,2}$|[. ]$|^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(name);
function localPath(file){
  if(typeof file!=='string'||!file||file.length>32767||/^[\\/]{2}|[\x00-\x1f\x7f]/.test(file)||!path.isAbsolute(file))
    fail('请选择本机绝对路径，不支持网络共享、设备路径或相对路径。');
  const windows=process.platform==='win32';
  if(windows&&!/^[a-z]:[\\/]/i.test(file))fail('请选择本机磁盘上的文件。');
  const rest=file.slice(path.parse(file).root.length);
  for(const part of rest.split(windows?/[\\/]/:/\//))if(part&&!isLeaf(part))fail('文件路径含无效字符或上级目录。');
  return path.normalize(file);
}
async function directory(dir){
  dir=localPath(dir);
  // Reject directory symlinks/junctions in the user-controlled part of the path.
  // On macOS the standard /tmp and /var themselves are system symlinks.
  let current=path.parse(dir).root;
  for(const part of dir.slice(current.length).split(path.sep)){
    if(!part)continue;
    current=path.join(current,part);
    if(process.platform==='darwin'&&['/var','/tmp','/etc'].includes(current))continue;
    const stat=await fsp.lstat(current);
    if(stat.isSymbolicLink()||!stat.isDirectory())fail('请选择普通的本地文件夹，不能使用链接目录。');
  }
  return localPath(await fsp.realpath(dir));
}
function room(kind){
  if(!Object.hasOwn(formats,kind))fail('未识别的打开类型。');
  return formats[kind];
}
async function checkFile(file,kind,optional=false){
  const name=path.basename(file),ext=path.extname(name).slice(1).toLowerCase();
  if(!room(kind).extensions.includes(ext)||(kind==='project'&&!/\.uks\.json$/i.test(name)))
    fail(kind==='project'?'请选择 UKS 保存的 .uks.json 工程。':'选中的文件类型与当前操作不符。');
  const st=await fsp.lstat(file);
  if(!st.isFile()||st.isSymbolicLink()){
    if(optional)return null;fail('请直接选择普通文件，不支持目录和链接。');
  }
  if(!st.size){if(optional)return null;fail(name+' 为空文件。')}
  if(st.size>limits[ext]){
    if(optional)return null;
    fail(name+' 超过 '+(ext==='zip'?'300 MB':limits[ext]/MiB+' MiB')+' 的读取上限。');
  }
  return {file,name,ext,st};
}
async function readOne(item){
  const {file,name,st}=item;
  const handle=await fsp.open(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
  try{
    const now=await handle.stat();
    if(!now.isFile()||now.size!==st.size||now.ino!==st.ino||now.dev!==st.dev)
      fail('选中的文件正在变化，请等待写入完成后重试。');
    const bytes=new Uint8Array(now.size);
    for(let start=0;start<bytes.length;){
      const {bytesRead}=await handle.read(bytes,start,bytes.length-start,start);
      if(!bytesRead)fail('文件读取不完整，请重新选择。');
      start+=bytesRead;
    }
    return {name,bytes};
  }finally{await handle.close()}
}
function nearby(roots,wad){
  const dirs=new Set();
  for(const root of roots){
    if(!root)continue;
    const how=path.basename(root).toLowerCase();
    const add=(...s)=>dirs.add(path.join(root,...s));
    add();
    if(how==='maps'){
      if(wad&&/^(cstrike|valve)$/i.test(path.basename(path.dirname(root))))dirs.add(path.dirname(root));
    }else{
      add('maps');
      if(!['cstrike','valve'].includes(how)){
        for(const sub of ['cstrike','valve']){
          if(wad)add(sub);
          add(sub,'maps');
        }
      }
    }
  }
  return dirs;
}
function createIO({dialog,win,prefsPath,gameRoot}){
  const window=()=>typeof win==='function'?win():win;
  let mainDirs=[],mapDirs=[],selected,loadPrefs;
  const modelFiles=new Map();
  async function getDirectory(){
    if(selected!==undefined)return selected;
    if(!loadPrefs)loadPrefs=(async()=>{
      try{
        const pref=localPath(prefsPath),s=await fsp.lstat(pref);
        if(!s.isFile()||s.size>65536)return '';
        const doc=JSON.parse(await fsp.readFile(pref,'utf8'));
        return localPath(doc.mapDirectory);
      }catch{return ''}
    })();
    const saved=await loadPrefs;
    if(selected===undefined)selected=saved;
    return selected;
  }
  async function chooseDir(){
    const old=await getDirectory();
    const result=await dialog.showOpenDialog(window(),{title:'选择 cstrike、maps 或 Half-Life 目录',
      ...(old?{defaultPath:old}:{}),properties:['openDirectory','dontAddToRecent']});
    if(result.canceled||!result.filePaths?.length)return null;
    const dir=localPath(result.filePaths[0]);await directory(dir);
    const pref=localPath(prefsPath);
    await fsp.mkdir(path.dirname(pref),{recursive:true});
    const tmp=pref+'.'+crypto.randomBytes(12).toString('hex')+'.tmp';
    await fsp.writeFile(tmp,JSON.stringify({mapDirectory:dir})+'\n',{flag:'wx',mode:0o600});
    try{await fsp.rename(tmp,pref)}catch(e){await fsp.unlink(tmp).catch(()=>{});throw e}
    selected=dir;return dir;
  }
  async function read(paths,kind='demo'){
    const f=room(kind);
    if(!Array.isArray(paths)||!paths.length||paths.length>MAX_COUNT)fail('每次请选择 1–32 个文件。');
    if(!f.multi&&paths.length!==1)fail('此操作一次只能选择一个文件。');
    const rows=[],dirs=new Map();let sum=0;
    for(const value of paths){
      const file=localPath(value),dir=path.dirname(file),name=path.basename(file);
      if(!dirs.has(dir))dirs.set(dir,await directory(dir));
      const row=await checkFile(path.join(dirs.get(dir),name),kind);
      sum+=row.st.size;
      if(sum>MAX_TOTAL)fail('本次文件合计超过 384 MiB，请分批打开。');
      rows.push(row);
    }
    const output=[];
    for(const row of rows){
      const result=await readOne(row);
      if(row.ext==='mdl'&&rows.length===1)await companion(result,row.file);
      output.push(result);
    }
    const roots=exts=>[...new Set(rows.filter(r=>exts.includes(r.ext)).map(r=>path.dirname(r.file)))];
    if(kind==='demo'&&rows.some(r=>r.ext==='dem'||r.ext==='zip')){
      mainDirs=roots(['dem','zip']);mapDirs=roots(['bsp']);
    }else if(kind==='map'||kind==='demo'){
      const found=roots(['bsp','zip']);if(found.length)mapDirs=found;
    }
    return output;
  }
  async function companion(data,file){
    if(data.bytes.length<244||new DataView(data.bytes.buffer).getInt32(180,true)!==0)return;
    const other=file.slice(0,-4)+'T.mdl';
    try{
      const row=await checkFile(other,'media',true);
      if(row)data.textureBytes=(await readOne(row)).bytes;
    }catch{/* Single-file skins need no companion. The decoder reports missing skins. */}
  }
  async function gameRoots(){
    const out=new Set(),saved=await getDirectory();
    const add=dir=>{
      if(!dir)return;
      if(path.basename(dir).toLowerCase()==='maps')dir=path.dirname(dir);
      if(/^(cstrike|valve)$/i.test(path.basename(dir))){
        out.add(dir);
        out.add(path.join(path.dirname(dir),path.basename(dir).toLowerCase()==='cstrike'?'valve':'cstrike'));
      }else{
        out.add(path.join(dir,'cstrike'));out.add(dir);out.add(path.join(dir,'valve'));
      }
    };
    add(saved);
    for(const dir of mainDirs.slice(0,2))add(dir);
    if(!saved&&process.platform==='win32'){
      for(const base of [process.env['ProgramFiles(x86)'],process.env.ProgramFiles])
        if(base)add(path.join(base,'Steam','steamapps','common','Half-Life'));
    }
    if(gameRoot)out.add(gameRoot);
    return out;
  }
  // Only BSP scenery and environment faces can be resolved relative to a
  // known game root. No arbitrary paths or recursive filesystem scanning.
  async function sceneFiles(names){
    if(!Array.isArray(names)||names.length>256)fail('场景资源请求过多。');
    const wanted=new Map(),out=[],roots=new Set(),dirs=new Map(),listings=new Map();
    for(const name of names){
      if(typeof name!=='string'||name.length>240||
        !/^(?:models\/(?:[^/]+\/){0,7}[^/]+\.mdl|gfx\/env\/[^/]+\.tga)$/i.test(name)||
        !name.split('/').every(isLeaf))fail('场景资源路径无效。');
      wanted.set(name.toLowerCase(),name);
    }
    for(let dir of [...mapDirs.slice(0,4),...mainDirs.slice(0,2)]){
      if(/^maps$/i.test(path.basename(dir)))dir=path.dirname(dir);
      roots.add(dir);
      if(/^(cstrike|valve)$/i.test(path.basename(dir)))roots.add(path.join(path.dirname(dir),/^cstrike$/i.test(path.basename(dir))?'valve':'cstrike'));
      else{roots.add(path.join(dir,'cstrike'));roots.add(path.join(dir,'valve'))}
    }
    for(const dir of await gameRoots())roots.add(dir);
    // Case-sensitive filesystems can still open older mixed-case map packs.
    async function nativeName(dir,part){
      if(process.platform==='win32')return part;
      if(!listings.has(dir)){
        const map=new Map();listings.set(dir,map);
        const entries=await fsp.opendir(dir);
        let n=0;
        for await(const e of entries){
          if(++n>8192)break;
          if(!e.isSymbolicLink()&&isLeaf(e.name))map.set(e.name.toLowerCase(),e.name);
        }
      }
      return listings.get(dir).get(part.toLowerCase())||part;
    }
    async function checked(dir){
      if(!dirs.has(dir))dirs.set(dir,await directory(dir).catch(()=>null));
      return dirs.get(dir);
    }
    let total=0;
    for(const root of roots){
      if(!wanted.size)break;
      const base=await checked(root);if(!base)continue;
      for(const [key,name] of wanted){
        try{
          const parts=name.split('/'),leaf=parts.pop();let dir=base;
          for(const part of parts){
            dir=await checked(path.join(dir,await nativeName(dir,part)));
            if(!dir)break;
          }
          if(!dir)continue;
          const row=await checkFile(path.join(dir,await nativeName(dir,leaf)),'map',true);
          if(!row||total+row.st.size>96*MiB)continue;
          const data=await readOne(row);total+=data.bytes.byteLength;
          out.push({name,bytes:data.bytes});wanted.delete(key);
        }catch{/* Missing, linked and unreadable optional files use the fallback. */}
      }
    }
    return out;
  }
  async function appearance(){
    const out={};
    for(const root of await gameRoots()){
      let base;
      try{base=await directory(path.join(root,'models'))}catch{continue}
      for(const [key,name] of [['propBytes','p_usp.mdl'],['viewBytes','v_usp.mdl']]){
        if(out[key])continue;
        try{
          const row=await checkFile(path.join(base,name),'media',true);
          if(row)out[key]=(await readOne(row)).bytes;
        }catch{/* The replay is still usable without these display assets. */}
      }
      if(out.propBytes&&out.viewBytes)break;
    }
    return out;
  }
  async function models(){
    const files=new Map();
    for(const root of await gameRoots()){
      if(path.basename(root).toLowerCase()==='valve')continue;
      let base;
      try{base=await directory(path.join(root,'models','player'))}catch{continue}
      const list=await fsp.opendir(base);let count=0;
      for await(const entry of list){
        if(++count>1024||files.size>=128)break;
        const name=entry.name,id=name.toLowerCase();
        if(!entry.isDirectory()||!isLeaf(name)||!isLeaf(name+'.mdl')||files.has(id))continue;
        try{
          const dir=await directory(path.join(base,name));
          const row=await checkFile(path.join(dir,name+'.mdl'),'media',true);
          if(row)files.set(id,{file:row.file,name});
        }catch{/* Skip incomplete player folders. */}
      }
    }
    modelFiles.clear();
    for(const [key,row] of files)modelFiles.set(key,row);
    const rank=['urban','gign','gsg9','sas','leet','arctic','guerilla','terror','vip'];
    const order=k=>rank.includes(k)?rank.indexOf(k):rank.length;
    return [...files.keys()].sort((a,b)=>order(a)-order(b)||a.localeCompare(b)).map(id=>({id,name:files.get(id).name}));
  }
  async function player(id){
    const info=modelFiles.get(id);
    if(!info)fail('未找到该人物，请重新选择游戏目录。');
    await directory(path.dirname(info.file));
    const data=await readOne(await checkFile(info.file,'media'));
    await companion(data,info.file);
    return data;
  }
  async function sounds(names){
    if(!Array.isArray(names)||names.length>96)fail('每次最多匹配 96 个音效。');
    const pending=new Set();
    for(const name of names){
      if(typeof name!=='string'||name.length>190||!/^[-\w. /]+\.wav$/i.test(name))continue;
      const parts=name.split('/');
      if(parts.length>6||!parts.every(isLeaf))continue;
      pending.add(name.toLowerCase());
    }
    const result=[];let bytes=0;
    const roots=new Set(mapDirs.map(dir=>/^maps$/i.test(path.basename(dir))?path.dirname(dir):dir));
    for(const dir of await gameRoots())roots.add(dir);
    for(const root of roots){
      if(!pending.size)break;
      let base;
      try{base=await directory(path.join(root,'sound'))}catch{continue}
      const directories=new Map();
      for(const name of pending){
        try{
          const parts=name.split('/'),leaf=parts.pop(),folder=path.join(base,...parts);
          if(!directories.has(folder))directories.set(folder,await directory(folder).catch(()=>null));
          const dir=directories.get(folder);if(!dir)continue;
          const row=await checkFile(path.join(dir,leaf),'media',true);
          if(!row||bytes+row.st.size>24*MiB)continue;
          const data=await readOne(row);bytes+=data.bytes.length;
          result.push({name,bytes:data.bytes});pending.delete(name);
        }catch{/* Omitted samples use local fallback sounds. */}
      }
    }
    return result;
  }
  async function pick(kind='demo'){
    const f=room(kind);
    const result=await dialog.showOpenDialog(window(),{title:f.title,filters:[{name:f.label,extensions:f.extensions}],
      properties:['openFile','dontAddToRecent',...(f.multi?['multiSelections']:[])]});
    if(result.canceled||!result.filePaths?.length)return null;
    return read(result.filePaths,kind);
  }
  async function lookup(mapName,wadNames=null){
    if(!isLeaf(mapName))fail('地图名只能包含本地文件名，不能带路径。');
    const mapFile=/\.bsp$/i.test(mapName)?mapName:mapName+'.bsp';
    if(!isLeaf(mapFile))fail('地图名称过长。');
    const wad=wadNames!==null;
    if(wad&&(!Array.isArray(wadNames)||wadNames.length>MAX_COUNT))fail('自动查找一次最多匹配 32 份 WAD。');
    const pending=new Map();
    for(const name of wad?wadNames:[mapFile]){
      if(!isLeaf(name)||(wad&&!/\.wad$/i.test(name)))continue;
      pending.set(name.toLowerCase(),name);
    }
    if(!pending.size)return [];
    const keys=[...pending.keys()],found=new Map();
    const roots=nearby([...(wad?mapDirs:[]),...mainDirs,...(wad?[]:mapDirs),await getDirectory()],wad);
    let sum=0,located;
    for(const root of roots){
      if(!pending.size)break;
      let dir;
      try{dir=await directory(root)}catch{continue}
      // On case-sensitive hosts only, scan a single level for DOS-style spelling.
      let caseNames;
      for(const [key,leaf] of pending){
        let row;
        try{
          try{row=await checkFile(path.join(dir,leaf),'map',true)}
          catch(e){
            if(e.code!=='ENOENT'||process.platform==='win32')throw e;
            if(!caseNames){
              caseNames=new Map();let count=0;
              const list=await fsp.opendir(dir);
              for await(const item of list){
                if(++count>50000)break;
                if(item.isFile()&&isLeaf(item.name)&&pending.has(item.name.toLowerCase()))caseNames.set(item.name.toLowerCase(),item.name);
                if(caseNames.size===pending.size)break;
              }
            }
            if(caseNames.has(key))row=await checkFile(path.join(dir,caseNames.get(key)),'map',true);
          }
          if(!row)continue;
          if(sum+row.st.size>MAX_AUTO_WADS)fail('自动加载的 WAD 合计超过 192 MiB，请手动选择需要的贴图库。');
          found.set(key,await readOne(row));sum+=row.st.size;pending.delete(key);
          if(!wad)located=dir;
        }catch(error){if(error instanceof InputError)throw error}
      }
    }
    if(located)mapDirs=[located];
    return keys.filter(k=>found.has(k)).map(k=>found.get(k));
  }
  async function save(kind,name,data){
    if(!['project','csv'].includes(kind))fail('未识别的保存类型。');
    const project=kind==='project',suffix=project?'.uks.json':'.csv';
    if(typeof data!=='string'||!data.length||data.length>128*MiB||Buffer.byteLength(data)>128*MiB)
      fail('导出内容为空或超过 128 MiB。');
    const fileName=s=>{
      if(!isLeaf(s))fail('请输入有效的本地文件名。');
      if(!s.toLowerCase().endsWith(suffix))s=(project?s.replace(/\.json$/i,''):s)+suffix;
      if(!isLeaf(s))fail('文件名过长，请使用较短的名称。');
      return s;
    };
    const result=await dialog.showSaveDialog(window(),{title:project?'另存 UKS 轨迹副本':'另存轨迹数据',
      defaultPath:fileName(name),filters:[{name:project?'UKS 工程副本':'CSV 数据',extensions:[project?'json':'csv']}],
      properties:['showOverwriteConfirmation','dontAddToRecent']});
    if(result.canceled||!result.filePath)return null;
    const file=localPath(result.filePath),dir=await directory(path.dirname(file)),leaf=fileName(path.basename(file)),target=path.join(dir,leaf);
    // Exclusive creation also guards against changes between the dialog and I/O,
    // including alternate aliases, hard links and attempts to reuse the source.
    const handle=await fsp.open(target,'wx',0o600);
    try{await handle.writeFile(data,'utf8');await handle.sync()}finally{await handle.close()}
    return leaf;
  }
  return Object.freeze({pick:protect(pick),read:protect(read),initial:protect(getDirectory),chooseDir:protect(chooseDir),lookup:protect(lookup),save:protect(save),
    sceneFiles:protect(sceneFiles),models:protect(models),player:protect(player),sounds:protect(sounds),appearance:protect(appearance)});
}
module.exports={createIO};
