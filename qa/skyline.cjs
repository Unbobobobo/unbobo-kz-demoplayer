// Optional Electron integration test. Supply the public kz_skyline map ZIP and
// FvkoE's two POV recordings (01:17.05, 01:17.53) as DEMs or individual ZIPs.
// No map or recording is bundled, downloaded, or saved in the project.
'use strict';
const {app,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict');
const args=process.argv.slice(2).map(f=>path.resolve(f));
if(args.length!==3)throw Error('用法为 electron qa/skyline.cjs 地图.zip 主录像.dem 对比录像.dem');
const [pack,runA,runB]=args;
let selection=[pack,runA];
const sandbox=fs.mkdtempSync(path.join(os.tmpdir(),'ukd-track-'));
app.setPath('userData',sandbox);delete process.env.UKD_OPEN;
app.commandLine.appendSwitch('enable-unsafe-swiftshader');app.commandLine.appendSwitch('mute-audio');
dialog.showOpenDialog=async()=>({filePaths:selection,canceled:false});
dialog.showErrorBox=(title,msg)=>{console.error(title,msg);app.exit(1)};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>app.exit(2),90000);
app.on('browser-window-created',(_,w)=>{
 w.show=w.showInactive=()=>{};
 const c=w.webContents,errors=[];c.setBackgroundThrottling(false);
 c.on('console-message',e=>{if(e.level==='error'||/GL_INVALID/.test(e.message))errors.push(e.message)});
 const run=s=>c.executeJavaScript(s,true);
 const click=id=>run('q('+JSON.stringify(id)+').click();true');
 const until=async check=>{
  for(let i=0;i<200;i++){if(await run(check))return;await wait(50)}
  throw Error('等待界面超时 '+check)
 };
 const mode=name=>run("document.querySelector('[data-mode="+name+"]').click();true");
 async function seek(t){
  await run('window.go('+t+');true');
  await wait(65);
  await run('new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))')
 }
 async function pixels(t){
  await seek(t);
  const image=(await c.capturePage()).resize({width:1440});
  const d=image.toBitmap(),width=image.getSize().width,a=[];
  // The fixed camera looks across a double track. Exclude the HUD, buttons
  // and runner. Sample a short interval without changing the field of view.
  for(let y=260;y<450;y++)for(let x=314;x<470;x++){
   const i=(y*width+x)*4,b=d[i],g=d[i+1],r=d[i+2];
   a.push(g>175&&b>137&&g>r+40?1:r>192&&g>103&&r>b+60?2:0)
  }
  return a
 }
 c.once('did-finish-load',async()=>{
  try{
   w.setContentSize(1440,872);
   await run("window.q=id=>document.getElementById(id);window.go=t=>{const b=q('timeline'),r=b.getBoundingClientRect(),x=r.left+t/Number(b.getAttribute('aria-valuemax'))*r.width;const e={pointerId:1,clientX:x,button:0,timeStamp:performance.now(),type:'pointerup'};const last=b.setPointerCapture;b.setPointerCapture=()=>{};try{b.onpointerdown(e);b.onpointerup(e)}finally{b.setPointerCapture=last}};true");
   await until("q('mapTitle').textContent==='ukd_tideway'&&q('count').textContent==='16'");await wait(180);
   await click('open');await until("q('mapTitle').textContent==='kz_skyline'&&q('statusText').textContent==='地图已校验'&&q('toast').textContent.includes('已载入')");
   await click('map');await until("q('modal').open");
   const text=await run("q('body').textContent");
   assert.match(text,/ntdm3 · 6\/6 面/);assert(Number(text.match(/场景 MDL\s+(\d+) \/ 128/)?.[1])>=98);
   await click('dismiss');await wait(100);
   selection=[runB];await click('compare');await until("!q('compareHud').hidden");await click('align');
   await mode('follow');await seek(45.9);await mode('free');await wait(120);
   let prev=null,total=0,min=Infinity;
   for(let i=0;i<32;i++){
    const val=await pixels(45.415+i*.01);
    min=Math.min(min,val.filter(Boolean).length);
    if(prev)total+=val.reduce((n,c,j)=>n+Number(c!==prev[j]),0);
    prev=val
   }
   console.log('固定镜头相邻帧的轨迹颜色变化像素均值',total/31,'最少轨迹像素',min);
   assert(min>100,'测试范围内未显示轨迹');assert(total/31<40,'轨迹像素变化过大，请检查样本、屏幕大小和渲染');
   assert.deepEqual(errors,[]);app.exit(0)
  }catch(e){console.error(e,errors);app.exit(1)}
 })
});
require('../src/main.cjs');
