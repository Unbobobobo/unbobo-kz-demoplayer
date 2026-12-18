// electron qa/media.cjs path/to/kz_ea_highblock.dem
// Optional integration test. Supply a matching BSP and the nine-player game/
// resource set. All screenshots and preferences belong to a temporary profile.
'use strict';
const {app,dialog}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict'),{once}=require('node:events');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ukd-media-'));
console.log(folder);
const profile=path.join(folder,'profile'),prefs=path.join(profile,'ukd-preferences.json');
fs.mkdirSync(profile);app.setPath('userData',profile);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.commandLine.appendSwitch('mute-audio');
const input=process.argv[2]&&path.resolve(process.argv[2]);
if(!input||!fs.existsSync(input))throw Error('Please supply a local POV demo and its matching BSP.');
process.env.UKD_OPEN=input;
const demo=require('../src/dem.js').parse(fs.readFileSync(input));
const ids=[':runner','arctic','gign','gsg9','guerilla','leet','sas','terror','urban','vip'];
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),errors=[];
dialog.showErrorBox=(title,msg)=>{console.error(title,msg);app.exit(1)};
dialog.showOpenDialog=async()=>({canceled:false,filePaths:[input]});
dialog.showSaveDialog=async()=>{errors.push('unexpected save');return {canceled:true}};
const watchdog=setTimeout(()=>{console.error('Media regression timeout');app.exit(2)},80000);
app.on('browser-window-created',(_,w)=>{
 w.show=w.showInactive=()=>{};
 const c=w.webContents;
 c.setBackgroundThrottling(false);
 c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 c.on('render-process-gone',(_,event)=>{console.error(event);app.exit(1)});
 const run=s=>c.executeJavaScript(s,true);
 async function until(check,label){
  for(let i=0;i<225;i++){
   if(await (typeof check==='function'?check():run(check)))return;
   await wait(45);
  }
  throw Error('Timed out: '+(label||check));
 }
 const click=id=>run('q('+JSON.stringify(id)+').click();true');
 const key=code=>run('window.dispatchEvent(new KeyboardEvent("keydown",{bubbles:true,code:'+JSON.stringify(code)+'}));true');
 async function snap(name){
  await wait(220);
  const img=await c.capturePage();
  assert(!img.isEmpty());
  const pic=img.resize({width:w.getContentSize()[0]});
  fs.writeFileSync(path.join(folder,name+'.png'),pic.toPNG());
  return pic;
 }
 function difference(a,b,r){
  const x=a.crop(r).toBitmap(),y=b.crop(r).toBitmap();
  assert.equal(x.length,y.length);let changed=0;
  for(let i=0;i<x.length;i+=4)if(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2])>40)changed++;
  return changed;
 }
 async function ready(which){
  await run("window.q=id=>document.getElementById(id);true");
  await until("q('modelPick').options.length>=10&&!q('modelPick').disabled&&document.documentElement.dataset.skin");
  assert.deepEqual(await run("[...q('modelPick').options].map(o=>o.value).sort()"),ids);
  assert.equal(await run("q('modelPick').value"),which);
  assert.match(await run("q('modelStatus').textContent"),new RegExp('^'+which+'[.]mdl .*骨骼.*动作','i'));
  assert.equal(await run("q('showHands').disabled"),false);
  assert.equal(w.isVisible(),false);
 }
 async function recording(){
  await until("q('badge').textContent==='POV'&&q('mapTitle').textContent==="+JSON.stringify(demo.map));
  await until("q('audioStatus').textContent.includes('本地 WAV')&&q('audioStatus').textContent.includes('"+demo.sounds.length+" 条')");
  assert.equal(await run("q('statusText').textContent"),'地图已校验');
  assert.doesNotMatch(await run("q('audioStatus').textContent"),/合成|缺少|无法/);
  console.log(await run("[q('mapTitle').textContent,q('modelStatus').textContent,q('audioStatus').textContent]"));
 }
 async function setVolume(n){
  await run("q('volume').value="+n+";for(const ev of ['input','change'])q('volume').dispatchEvent(new Event(ev,{bubbles:true}));true");
  await checkVolume(n);
 }
 async function checkVolume(n){
  assert.deepEqual(await run("[+q('volume').value,q('mute').getAttribute('aria-pressed'),q('volume').getAttribute('aria-valuetext')]"),
    [n,String(!n),n+'%']);
 }
 async function monitor(){
  // Instrument the actual master output before a zero-gain sink. No speaker
  // output is needed, including during the unmuted part of the test.
  await run(`(()=>{
   const Native=window.AudioContext;
   window.AudioContext=class extends Native{
    constructor(opts){
     super(opts);window.context=this;
     const meter=this.createAnalyser(),silence=this.createGain();
     meter.fftSize=2048;silence.gain.value=0;
     this.testMeter=meter;meter.connect(silence);silence.connect(super.destination);
     const values=new Float32Array(meter.fftSize);
     window.level=()=>{meter.getFloatTimeDomainData(values);return values.reduce((p,x)=>Math.max(p,Math.abs(x)),0)};
     window.peak=0;window.watch=setInterval(()=>window.peak=Math.max(window.peak,window.level()),8);
    }
    get destination(){return this.testMeter}
   };return true
  })()`);
  await checkVolume(70);await click('play');
  await until("window.peak>.015",'live Web Audio output');await wait(150);
  await click('mute');await checkVolume(0);await wait(180);
  const [peak,quiet]=await run("[peak,level()]");
  assert(peak>.015&&peak<1);assert(quiet<.001);
  await key('KeyM');await checkVolume(70);await click('play');
  await wait(150);assert.equal(await run("q('play').getAttribute('aria-label')"),'播放');
  assert.equal(await run("clearInterval(watch);level()"),0);
  await setVolume(0);await key('KeyM');await checkVolume(70);await setVolume(43);
  await key('KeyM');await checkVolume(0);await click('mute');await checkVolume(43);
  console.log('live mix peak',peak,'muted',quiet);
 }
 async function settings(open){
  await click(open?'settings':'prefsDone');await until("q('preferences').open==="+open);
  await wait(60);
 }
 async function mode(k){
  await run("document.querySelector('[data-mode="+k+"]').click();true");
  await until("q('viewport').dataset.camera==="+JSON.stringify(k));
 }
 async function select(id){
  await run("q('modelPick').value="+JSON.stringify(id)+";q('modelPick').dispatchEvent(new Event('change',{bubbles:true}));true");
  await until("!q('modelPick').disabled");
  assert.equal(await run("q('modelPick').value"),id);
  assert.equal(await run("q('modelStatus').classList.contains('error')"),false);
  assert((await run("q('modelStatus').textContent")).toLowerCase().startsWith(id===':runner'?'ukd':id+'.mdl'));
 }
 c.once('did-finish-load',async()=>{
  try{
   w.setContentSize(1376,844);await ready('urban');await recording();
   assert.equal(await run("q('showHands').checked"),true);
   await monitor();
   await key('Home');await run("for(let i=0;i<436;i++)q('next').click();true");
   await mode('pov');await until("q('toast').hidden",'load message dismissal');
   const first=await snap('01-pov');
   await settings(true);await run("q('modelPick').scrollIntoView({block:'center'});true");await snap('02-settings');
   await click('showHands');await settings(false);
   const bare=await snap('03-no-hands');
   const handsDelta=difference(first,bare,{x:70,y:260,width:945,height:302});
   console.log('first-person toggle changed pixels',handsDelta);
   assert(handsDelta>300,'first person model missing');
   await mode('follow');const initial=await snap('04-follow-urban');
   await settings(true);
   for(const id of [':runner','gsg9','arctic','gign','guerilla','leet','sas','vip','terror'])await select(id);
   await settings(false);
   const changed=await snap('05-follow-terror');
   const modelDelta=difference(initial,changed,{x:280,y:120,width:500,height:400});
   console.log('player selection changed pixels',modelDelta);
   assert(modelDelta>300,'selected model not rendered');
   await run(`(()=>{
    const v=q('viewport');
    Object.defineProperty(v,'setPointerCapture',{value:()=>{},configurable:true});
    try{
     for(const [type,x,y] of [['pointerdown',520,300],['pointermove',100,255],['pointerup',100,255]])
      v.dispatchEvent(new PointerEvent(type,{pointerId:3,clientX:x,clientY:y,bubbles:true}));
     v.dispatchEvent(new WheelEvent('wheel',{deltaY:-275,cancelable:true}));
    }finally{delete v.setPointerCapture}
    return true
   })()`);
   await snap('05b-orbit');
   await mode('free');await snap('06-free');
   await mode('pov');await settings(true);await click('showHands');await settings(false);
   await snap('07-hands-returned');
   await until(()=>{
    try{const p=JSON.parse(fs.readFileSync(prefs,'utf8'));return p.volume===43&&!p.muted&&p.model==='terror'&&p.showHands}
    catch{return false}
   },'saved volume and player');
   const loaded=once(c,'did-finish-load');c.reloadIgnoringCache();await loaded;
   await ready('terror');await checkVolume(43);
   assert.equal(await run("q('showHands').checked"),true);
   await click('open');await recording();await mode('follow');
   await run("q('jumps').querySelector('[data-jump=\"3\"]').click();true");
   await until("q('jumps').querySelector('.chosen')?.dataset.jump==='3'&&q('toast').hidden");
   await snap('08-reloaded');
   assert.deepEqual(errors,[]);assert.equal(w.isVisible(),false);
   console.log('PASS media integration, 9 player models, first person, volume, M, real audio, reload and all views');
   clearTimeout(watchdog);app.exit(0);
  }catch(e){
   console.error(e,errors);
   try{console.log(await run("[q('modelStatus').textContent,q('audioStatus').textContent,q('body').innerText,q('toast').textContent]"));await snap('failure')}catch{}
   app.exit(1)
  }
 });
});
require('../src/main.cjs');
