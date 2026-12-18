'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {createIO}=require('../src/desktop-io.cjs');
(async()=>{
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ukd-files-')),win={id:1};
  const choose=[],save=[],dialog={
    async showOpenDialog(w,o){assert.equal(w,win);const r=choose.shift();assert(r);if(r.props)for(const p of r.props)assert(o.properties.includes(p));return r},
    async showSaveDialog(w,o){assert.equal(w,win);assert(!path.isAbsolute(o.defaultPath));const r=save.shift();assert(r);return r}
  };
  const prefsPath=path.join(tmp,'preferences','ukd.json'),api=()=>createIO({dialog,win:()=>win,prefsPath});
  const local=(...p)=>path.join(tmp,...p);
  async function add(name,text=name){const file=local(name);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,text);return file}
  const raw=b=>Buffer.from(b.bytes).toString('utf8');
  const check=(row,name,s)=>{assert.deepEqual(Object.keys(row).sort(),['bytes','name']);assert.equal(row.name.toLowerCase(),name.toLowerCase());assert(row.bytes instanceof Uint8Array);assert.equal(raw(row),s)};
  try{
    const io=api();
    assert.equal(await io.initial(),'');
    assert.deepEqual(await io.lookup('kz_test',null),[]);
    const demo=await add('run/main.DEM','pov'),other=await add('other/ref.dem'),project=await add('other/test.uks.json','{"a":1}');
    const mainBsp=await add('run/Kz_Test.bsp','beside');
    await add('other/kz_test.bsp','other');await add('run/stone.WAD','local');
    await add('run/maps/kz_second.bsp','relative maps');
    const cstrike=local('游戏','cstrike'),maps=path.join(cstrike,'maps');
    await add('游戏/cstrike/maps/kz_test.bsp','folder');await add('游戏/cstrike/maps/kz_third.bsp','third');
    await add('游戏/cstrike/cstrike.wad','base wad');await add('游戏/valve/halflife.wad','hl wad');
    await add('游戏/cstrike/maps/gold.wad','gold wad');
    choose.push({canceled:true});assert.equal(await io.pick('demo'),null);
    choose.push({filePaths:[demo],props:['openFile','multiSelections']});
    const [file]=await io.pick('demo');check(file,'main.dem','pov');assert.equal(file.bytes.byteLength,file.bytes.buffer.byteLength);
    choose.push({filePaths:[other]});await io.pick('compare');
    choose.push({filePaths:[project]});await io.pick('project');
    check((await io.lookup('KZ_Test',null))[0],'kz_test.bsp','beside');
    check((await io.lookup('kz_second.bsp',null))[0],'kz_second.bsp','relative maps');
    assert(!await fs.stat(prefsPath).catch(()=>null));
    choose.push({filePaths:[local('游戏')],props:['openDirectory']});
    assert.equal(await io.chooseDir(),local('游戏'));assert.equal(await io.initial(),local('游戏'));
    assert.equal(await api().initial(),local('游戏'));
    assert.equal((await fs.readFile(prefsPath,'utf8')).includes('main.DEM'),false);
    check((await io.lookup('kz_test'))[0],'kz_test.bsp','beside');
    check((await io.lookup('kz_third'))[0],'kz_third.bsp','third');
    const wads=await io.lookup('kz_third',['cstrike.wad','gold.wad','missing.wad','stone.wad','STONE.WAD','halflife.wad']);
    assert.deepEqual(wads.map(raw),['base wad','gold wad','local','hl wad']);
    const cold=api();assert.equal(raw((await cold.lookup('kz_test'))[0]),'folder');
    choose.push({filePaths:[maps]});assert.equal(await cold.chooseDir(),maps);
    assert.equal(raw((await cold.lookup('kz_test',['cstrike.wad']))[0]),'base wad');
    choose.push({filePaths:[cstrike]});assert.equal(await cold.chooseDir(),cstrike);
    check((await cold.lookup('kz_test'))[0],'kz_test.bsp','folder');
    choose.push({canceled:true});assert.equal(await cold.chooseDir(),null);assert.equal(await cold.initial(),cstrike);
    const embedded=createIO({dialog,win:()=>win,prefsPath,gameRoot:local('game')});
    const mdl=await add('game/models/player/urban/urban.mdl','urban');
    await add('game/models/player/terror/terror.mdl','terror');
    await add('game/models/player/incomplete/other.mdl','invalid');
    await add('game/models/p_usp.mdl','third');
    await add('game/models/v_usp.mdl','first');
    await add('game/sound/player/pl_step1.wav','embedded');
    await add('game/sound/player/pl_step2.wav','second');
    await add('game/not-a-sound.wav','outside');
    await add('游戏/valve/sound/player/pl_step1.wav','user');
    assert.deepEqual((await embedded.models()).map(row=>row.id),['urban','terror']);
    check(await embedded.player('urban'),'urban.mdl','urban');
    await assert.rejects(embedded.player('../urban'),/未找到/);
    const appearance=await embedded.appearance();
    assert.equal(Buffer.from(appearance.viewBytes).toString(),'first');
    assert.equal(Buffer.from(appearance.propBytes).toString(),'third');
    const fx=await embedded.sounds(['PLAYER/pl_step1.wav','player/pl_step1.wav','player/pl_step2.wav','../not-a-sound.wav','player/missing.wav']);
    assert.deepEqual(fx.map(raw),['user','second']);
    await assert.rejects(embedded.sounds(Array(97).fill('step.wav')),/96/);
    const wav=local('game/sound/player/pl_step2.wav');
    assert.deepEqual((await embedded.read([mdl,wav],'media')).map(raw),['urban','second']);
    assert.deepEqual((await embedded.read([mdl,wav],'demo')).map(raw),['urban','second']);
    await assert.rejects(embedded.read([demo],'media'),/类型/);
    const model=await add('游戏/cstrike/Models/Details/Lamp.MDL','model');
    const dome=await add('游戏/valve/gfx/env/DawnUP.TGA','sky');
    assert.deepEqual((await embedded.read([model,dome],'map')).map(raw),['model','sky']);
    const scene=await embedded.sceneFiles(['models/details/lamp.mdl','gfx/env/dawnup.tga','models/missing.mdl']);
    assert.equal(scene.length,2);assert.deepEqual(scene.map(raw).sort(),['model','sky']);
    for(const name of ['models/../test.mdl','models/../models/a.mdl','models/link.dll','gfx/env/x.mdl',
      'gfx/env/../x.tga','gfx/env/x/y.tga','/models/file.mdl','models/CON.mdl','models\\a.mdl','models/test.mdl:foo.mdl']){
      await assert.rejects(embedded.sceneFiles([name]),/路径/);
    }
    await assert.rejects(embedded.sceneFiles(Array(257).fill('models/x.mdl')),/过多/);
    if(process.platform!=='win32'){
      await fs.symlink(model,local('游戏/cstrike/Models/link.mdl'));
      await fs.symlink(path.dirname(model),local('游戏/cstrike/Models/alias'),'dir');
      assert.deepEqual(await embedded.sceneFiles(['models/link.mdl','models/alias/lamp.mdl']),[]);
    }
    const mapZip=await add('map-pack/file.zip','zip');await add('map-pack/stone.wad','packed');
    await io.read([mapZip],'map');assert.equal(raw((await io.lookup('kz_test',['stone.wad']))[0]),'packed');
    const zip=await add('single/run.zip','zip');await add('single/lone.bsp','zmap');
    await io.read([zip],'demo');assert.equal(raw((await io.lookup('lone'))[0]),'zmap');
    assert.deepEqual(await io.lookup('lone',['stone.wad']),[]);
    await assert.rejects(io.read([demo,other],'compare'),/一个文件/);
    await assert.rejects(io.read([demo],'map'),/类型/);
    await assert.rejects(io.read([project],'demo'),/类型/);
    await assert.rejects(io.read([await add('test.json')],'project'),/uks\.json/);
    await assert.rejects(io.read(Array(33).fill(demo),'demo'),/32/);
    await assert.rejects(io.pick('constructor'),/类型/);
    await assert.rejects(io.read([local('out.dem')],'demo'),e=>!e.message.includes(tmp)&&e.message.includes('找不到'));
    for(const unsafe of ['../secret.dem','file:///skip.dem','//server/share/run.dem',String.raw`\\server\public\foo.dem`,local('trick.dem')+':ads.dem',local('NUL.dem')]){
      await assert.rejects(io.read([unsafe],'demo'),/本机|路径/);
    }
    for(const unsafe of ['..','../other/test','ftp://fake','bad\\name',"a\0b",'//server/path']){
      await assert.rejects(io.lookup(unsafe),/地图名/);
    }
    assert.deepEqual(await io.lookup('kz_test',['.','..','../run/stone.wad','//server/file.wad','movie.dem','bad\\x.wad',':ads.wad']),[]);
    await assert.rejects(io.lookup('test',Array(33).fill('test.wad')),/32/);
    await assert.rejects(io.read([await add('empty.dem','')]),/为空/);
    const large=await add('big.wad');await fs.truncate(large,64*1024*1024+1);
    await assert.rejects(io.read([large],'map'),/64 MiB/);
    const largeZip=await add('big.zip');await fs.truncate(largeZip,300000001);
    await assert.rejects(io.read([largeZip],'demo'),/300 MB/);
    await fs.truncate(largeZip,220000000);
    await assert.rejects(io.read([largeZip,largeZip],'demo'),/384 MiB/);
    if(process.platform!=='win32'){
      const bad=local('single','bad.bsp');await fs.symlink(mainBsp,bad);
      assert.deepEqual(await io.lookup('bad'),[]);
      await assert.rejects(io.read([bad],'map'),/链接/);
      const linkedDir=local('alias');await fs.symlink(local('run'),linkedDir,'dir');
      await assert.rejects(io.read([path.join(linkedDir,'main.DEM')]),/链接/);
    }
    await assert.rejects(io.save('exe','danger.exe','data'),/类型/);
    await assert.rejects(io.save('project','../foo','data'),/文件名/);
    save.push({canceled:true});assert.equal(await io.save('csv','report.csv','rows'),null);
    save.push({filePath:project});await assert.rejects(io.save('project','copy.uks.json','new'),/已存在/);
    assert.equal(await fs.readFile(project,'utf8'),'{"a":1}');
    save.push({filePath:local('copy.json')});
    assert.equal(await io.save('project','copy.uks.json','新副本'),'copy.uks.json');
    assert.equal(await fs.readFile(local('copy.uks.json'),'utf8'),'新副本');
    save.push({filePath:local('track')});
    assert.equal(await io.save('csv','test.csv','\ufefftime,speed\r\n'),'track.csv');
    assert.equal(await fs.readFile(local('track.csv'),'utf8'),'\ufefftime,speed\r\n');
    assert.equal(choose.length+save.length,0);
    await fs.writeFile(prefsPath,'{bad');assert.equal(await api().initial(),'');
    await fs.writeFile(prefsPath,JSON.stringify({mapDirectory:'//network/maps'}));assert.equal(await api().initial(),'');
    console.log('Desktop I/O passed: file dialogs, bounded local reads, search priority, WAD matching, stored roots, path isolation and save-as only');
  }finally{await fs.rm(tmp,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exitCode=1});
