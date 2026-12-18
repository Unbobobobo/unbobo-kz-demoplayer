'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {createPreferences}=require('../src/preferences.cjs');
(async()=>{
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ukd-pref-')),dir=path.join(tmp,'用户配置');
  const file=path.join(dir,'ukd-preferences.json'),folders=path.join(dir,'ukd-folders.json');
  const defaults={theme:'dark',lookSensitivity:100,flightSpeed:480,inferMJ:false,volume:70,muted:false,model:'',showHands:true};
  const legacy={theme:'yellow',lookSensitivity:25,flightSpeed:60};
  const first={...defaults,...legacy};
  const last={theme:'system',lookSensitivity:300,flightSpeed:1920,inferMJ:true,volume:42,muted:true,model:'urban',showHands:false};
  const prefs=createPreferences(dir),disk=async()=>JSON.parse(await fs.readFile(file,'utf8'));
  const folderJSON=JSON.stringify({mapDirectory:'D:/半条命/cstrike'});
  try{
    const fresh=await prefs.load();
    assert.deepEqual(fresh,defaults);fresh.theme='red';
    assert.deepEqual(await prefs.load(),defaults);
    assert.deepEqual(await fs.readdir(tmp),[]);
    await fs.mkdir(dir);
    await fs.writeFile(file,JSON.stringify(legacy));
    assert.deepEqual(await prefs.load(),first);
    assert.deepEqual(await disk(),legacy,'reading legacy preferences must not rewrite them');
    assert.deepEqual(await prefs.save(legacy),first);
    await fs.writeFile(folders,folderJSON);
    for(const theme of ['dark','light','system','red','yellow','green','blue']){
      const data={...last,theme};
      assert.deepEqual(await prefs.save(data),data);
      assert.deepEqual(await createPreferences(dir).load(),data);
    }
    await prefs.save(first);
    for(const patch of [{model:'../bad'},{volume:-1},{volume:101},{volume:1.5},{showHands:1},{muted:'true'}])
      await assert.rejects(prefs.save({...first,...patch}),/音量|人物/);
    for(const inferMJ of [null,undefined,'true',0,1,{},[]]){
      await assert.rejects(prefs.save({...first,inferMJ}),/DD/);
    }
    for(const data of [null,0,'dark',[],{},Object.create(defaults),{theme:'red',lookSensitivity:50},
      {...defaults,path:folders},...['','purple','RED',null,1,['green']].map(theme=>({...defaults,theme})),
      ...[0,20,26,101.5,305,NaN,Infinity,'100',true].map(lookSensitivity=>({...defaults,lookSensitivity})),
      ...[30,61,300.5,1950,NaN,Infinity,'480',null].map(flightSpeed=>({...defaults,flightSpeed}))]){
      await assert.rejects(prefs.save(data),/皮肤|灵敏度|飞行速度/);
    }
    assert.deepEqual(await disk(),first);
    const mutable={...last},saving=prefs.save(mutable),reading=prefs.load();
    Object.assign(mutable,defaults);
    const writes=Array.from({length:25},(_,i)=>({...first,flightSpeed:60+i*30}));
    const queued=writes.map(prefs.save);
    await prefs.flush();
    assert.deepEqual(await saving,last);assert.deepEqual(await reading,last);
    assert.deepEqual(await Promise.all(queued),writes);
    assert.deepEqual(await disk(),writes.at(-1));
    for(const broken of ['','{oops','null','[]',JSON.stringify({...first,lookSensitivity:99}),
      JSON.stringify({...first,other:1}),JSON.stringify(first)+' '.repeat(4096)]){
      await fs.writeFile(file,broken);
      assert.deepEqual(await prefs.load(),defaults);
      assert.equal(await fs.readFile(file,'utf8'),broken);
    }
    await fs.writeFile(file,'\ufeff'+JSON.stringify(first));
    assert.deepEqual(await prefs.load(),first);
    await prefs.save(first);
    // Simulate a failure after syncing the temporary file, before replacing the original.
    const rename=fs.rename;
    let attempted=false;
    try{
      fs.rename=async(src,dest)=>{
        if(dest!==file)return rename(src,dest);
        attempted=true;
        assert.equal(path.dirname(src),dir);
        assert.deepEqual(JSON.parse(await fs.readFile(src,'utf8')),last);
        assert.deepEqual(await disk(),first);
        throw Object.assign(Error('disk full'),{code:'ENOSPC'});
      };
      await assert.rejects(prefs.save(last),/磁盘空间不足/);
      assert.equal(attempted,true);
    }finally{fs.rename=rename}
    assert.deepEqual(await disk(),first);
    assert.deepEqual((await fs.readdir(dir)).sort(),['ukd-folders.json','ukd-preferences.json']);
    await prefs.save(last);
    assert.deepEqual(await createPreferences(dir).load(),last);
    await fs.unlink(file);await fs.mkdir(file);
    assert.deepEqual(await prefs.load(),defaults);
    await assert.rejects(prefs.save(first),/保存失败/);
    await fs.rmdir(file);
    if(process.platform!=='win32'){
      const target=path.join(tmp,'other.json');
      await fs.writeFile(target,JSON.stringify(last));await fs.symlink(target,file);
      assert.deepEqual(await prefs.load(),defaults);
      await assert.rejects(prefs.save(first),/保存失败/);
      assert.equal(await fs.readFile(target,'utf8'),JSON.stringify(last));
      await fs.unlink(file);
    }
    await prefs.save(first);assert.deepEqual(await disk(),first);
    assert.equal(await fs.readFile(folders,'utf8'),folderJSON);
    console.log('Preferences passed: 7 themes, numeric bounds, strict DD default, legacy settings, atomic replacement, queue ordering, corruption fallback, retry and folder isolation');
  }finally{await fs.rm(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
