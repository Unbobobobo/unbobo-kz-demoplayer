// The packaged app uses WebView2. QA can provide the same interface before
// this file loads. No site, TCP listener or external browser is required.
((root)=>{
 'use strict';
 if(root.nativeUKD)return;
 const host=root.go?.main?.Desktop,rt=root.runtime;
 if(!host){
  if(location.hostname==='wails.localhost'){
   const message=document.createElement('p');
   message.setAttribute('role','alert');
   message.style.cssText='position:fixed;z-index:1000;inset:12% 12% auto;background:#122126;color:#fff;padding:20px;border-radius:8px';
   message.textContent='桌面组件未连接。请更新 Microsoft Edge WebView2 运行时并重启 UKD。';
   document.body.append(message)
  }
  return
 }
 async function call(op,args={}){
  try{return await host.Call(op,JSON.stringify(args))}
  catch(e){throw e instanceof Error?e:Error(String(e||'本机文件操作失败。'))}
 }
 async function bytes(ref){
  if(!ref||!/^[a-f0-9]{36}$/.test(ref.key)||!Number.isSafeInteger(ref.length)||ref.length<1||ref.length>300000000)
   throw Error('资源索引无效，请重新打开文件。');
  const data=new Uint8Array(ref.length);
  for(let at=0;at<data.length;){
   const res=await fetch('/_ukd/'+ref.key+'?at='+at,{cache:'no-store',credentials:'omit',redirect:'error'});
   if(!res.ok)throw Error('文件读取已中断，请重新打开。');
   const part=new Uint8Array(await res.arrayBuffer());
   if(part.length!==Math.min(4*1048576,data.length-at))throw Error('文件大小发生变化，请重新打开。');
   data.set(part,at);at+=part.length
  }
  return data
 }
 async function materialize(items){
  if(!items)return [];
  const result=[];
  for(const row of items){
   const file={name:row.name,bytes:await bytes(row.bytes)};
   if(row.textureBytes)file.textureBytes=await bytes(row.textureBytes);
   result.push(file)
  }
  return result
 }
 const get=async(op,args)=>materialize(await call(op,args));
 let saves=Promise.resolve();
 async function save(kind,name,text){
  if(typeof text!=='string'||!text.length||text.length>128*1048576)throw Error('导出内容为空或过大。');
  const key=await call('save',{kind,name});if(!key)return null;
  try{
   let at=0,answer;
   while(at<text.length){
    let end=Math.min(at+256*1024,text.length);
    if(end<text.length&&/[\ud800-\udbff]/.test(text[end-1]))end--;
    answer=await call('write',{key,text:text.slice(at,end),last:end===text.length});at=end
   }
   return answer
  }catch(e){await call('cancel',{key}).catch(()=>{});throw e}
 }
 const api={
  async start(){const state=await call('start');if(state.files)state.files=await materialize(state.files);return state},
  pick:kind=>get('pick',{kind}),chooseDir:()=>call('chooseDir'),lookup:(name,names=null)=>get('lookup',{name,names}),
  savePreferences:data=>{saves=saves.catch(()=>{}).then(()=>call('savePreferences',{data}));return saves},
  save,sceneFiles:names=>get('sceneFiles',{names}),sounds:names=>get('sounds',{names}),
  models:()=>call('models'),player:async name=>(await get('player',{name}))[0],
  appearance:async()=>Object.fromEntries((await get('appearance')).map(v=>[v.name,v.bytes])),
  async fullscreen(){if(await rt.WindowIsFullscreen())rt.WindowUnfullscreen();else rt.WindowFullscreen()}
 };
 if(rt?.OnFileDrop&&rt.CanResolveFilePaths?.()){
  // Wails registers the native drop handler. The renderer only presents
  // the one-use ticket minted after a system file drag.
  api.nativeDrop=cb=>{
   rt.EventsOn('ukd:drop-ready',key=>cb(()=>get('drop',{key})));
   rt.OnFileDrop(()=>{},false)
  }
 }else{
  // Older WebView2 builds only expose File objects. The chosen game folder
  // still supplies missing resources when a drop has no parent directory.
  api.drop=async files=>{
   const limits={dem:256,bsp:128,wad:64,wav:16,tga:17,mdl:32,zip:300000000/1048576};
   if(files.length>32||files.reduce((n,f)=>n+f.size,0)>384*1048576)throw Error('一次可拖入最多 32 个文件，合计不超过 384 MiB。');
   const out=[];
   for(const f of files){
    const ext=f.name.split('.').pop().toLowerCase();
    if(!Object.hasOwn(limits,ext)||!f.size||f.size>limits[ext]*1048576)throw Error('文件类型或大小不支持，请检查 '+f.name);
    out.push({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})
   }
   return out
  }
 }
 root.nativeUKD=Object.freeze(api)
})(globalThis);
