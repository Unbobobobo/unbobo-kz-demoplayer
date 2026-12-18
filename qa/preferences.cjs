// Local preferences have their own file. The renderer supplies values only.
'use strict';
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),{randomUUID}=require('node:crypto');
const defaults=Object.freeze({theme:'dark',lookSensitivity:100,flightSpeed:480,inferMJ:false,volume:70,muted:false,model:'',showHands:true});
const themes=new Set(['dark','light','system','red','yellow','green','blue']);
function checked(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||
     Object.keys(value).some(k=>!Object.hasOwn(defaults,k))||
     !['theme','lookSensitivity','flightSpeed'].every(k=>Object.hasOwn(value,k)))throw Error('请同时设置界面皮肤、鼠标灵敏度和飞行速度。');
  const {theme,lookSensitivity,flightSpeed}=value;
  // Keep the V0.2 preference key when displaying Drop Jump as DD.
  const inferMJ=Object.hasOwn(value,'inferMJ')?value.inferMJ:defaults.inferMJ;
  if(typeof inferMJ!=='boolean')throw Error('请选择是否显示推测的 DD。');
  if(!themes.has(theme))throw Error('请选择有效的界面皮肤。');
  if(!Number.isInteger(lookSensitivity)||lookSensitivity<25||lookSensitivity>300||lookSensitivity%5!==0)
    throw Error('鼠标灵敏度须为 25% 至 300%，每次调整 5%。');
  if(!Number.isInteger(flightSpeed)||flightSpeed<60||flightSpeed>1920||flightSpeed%30!==0)
    throw Error('飞行速度须为 60 至 1920 u/s，每次调整 30 u/s。');
  const {volume,muted,model,showHands}={...defaults,...value};
  if(!Number.isInteger(volume)||volume<0||volume>100||typeof muted!=='boolean')throw Error('音量须为 0 至 100。');
  if(typeof model!=='string'||model.length>255||model!==':runner'&&/[\x00-\x1f\\/:*?"<>|]/.test(model)||typeof showHands!=='boolean')throw Error('请选择有效的人物设置。');
  return {theme,lookSensitivity,flightSpeed,inferMJ,volume,muted,model,showHands};
}
function createPreferences(userData){
  const file=path.join(userData,'ukd-preferences.json');
  // Serialize reads as well as writes. An unsuccessful save must not block a retry.
  let queue=Promise.resolve();
  function enqueue(fn){
    const result=queue.then(fn);
    queue=result.then(()=>{},()=>{});
    return result;
  }
  function load(){
    return enqueue(async()=>{
      try{
        const st=await fsp.lstat(file);
        if(!st.isFile()||st.size<2||st.size>4096)return {...defaults};
        const h=await fsp.open(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
        try{
          const current=await h.stat();
          if(!current.isFile()||current.ino!==st.ino||current.dev!==st.dev||current.size!==st.size)return {...defaults};
          const bytes=Buffer.alloc(st.size);
          await h.read(bytes,0,bytes.length,0);
          return checked(JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')));
        }finally{await h.close()}
      }catch{return {...defaults}}
    });
  }
  async function save(value){
    // Snapshot before enqueueing: a caller can reuse its mutable controls object.
    const next=checked(value);
    return enqueue(async()=>{
      const temp=file+'.'+randomUUID()+'.tmp';
      let ownTemp=false;
      try{
        await fsp.mkdir(userData,{recursive:true});
        const prior=await fsp.lstat(file).catch(err=>{if(err.code!=='ENOENT')throw err});
        if(prior&&!prior.isFile())throw Error();
        const h=await fsp.open(temp,'wx',0o600);
        ownTemp=true;
        try{
          await h.writeFile(JSON.stringify(next)+'\n','utf8');
          await h.sync();
        }finally{await h.close()}
        await fsp.rename(temp,file);
        ownTemp=false;
        return next;
      }catch(e){
        if(e.code==='ENOSPC')throw Error('磁盘空间不足，无法保存播放器偏好。');
        throw Error('播放器偏好保存失败，请检查用户目录的写入权限，或关闭占用设置文件的程序后重试。');
      }finally{
        if(ownTemp)await fsp.unlink(temp).catch(()=>{});
      }
    });
  }
  return {load,save,flush:()=>queue};
}
module.exports={createPreferences};
