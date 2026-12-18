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
const splits=path.join(sandbox,'skyline-splits.csv');
dialog.showSaveDialog=async(_,options)=>{
 assert.match(options.defaultPath,/^kz_skyline_splits\.csv$/);
 return {filePath:splits,canceled:false}
};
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
   assert.equal(w.isVisible(),false);
   await seek(45.9);await click('alignHere');await until("q('toast').textContent.includes('已按当前位置对齐')");
   assert(Math.abs(parseFloat(await run("q('offset').textContent"))-.15)<.025);
   await click('compareSplits');await until("!q('splitPanel').hidden&&q('splitRows').querySelector('[aria-current=true]')");
   const stats=await run("[q('splitCount').textContent,q('splitCurrent').textContent,q('compareSplits').getAttribute('aria-expanded')]");
   assert.equal(stats[0],'匹配 42 / 48');assert.match(stats[1],/同点相距/);assert.equal(stats[2],'true');
   assert.equal(await run("q('splitRows').querySelector('[aria-current=true]').dataset.split"),'22');
   await click('splitSave');await until("q('toast').textContent.includes('已保存路线分段')");
   const csv=fs.readFileSync(splits,'utf8');
   assert(csv.startsWith('\ufeff跳段,'));assert.equal(csv.trim().split('\r\n').length,49);
   const rows=csv.trim().split('\r\n').slice(1).map(s=>s.split(','));
   assert.equal(rows.filter(r=>r[9]==='已匹配').length,42);
   for(const row of rows)if(row[9]!=='已匹配')assert.deepEqual(row.slice(4,9),['','','','','']);
   assert.doesNotMatch(csv,/NaN|Infinity|undefined/);assert.match(csv,/已匹配/);assert.match(csv,/附近没有同向路线|两条路线差距较大/);
   await run("q('splitRows').querySelector('[aria-current=true]').click();true");
   await until("Math.abs(+q('timeline').getAttribute('aria-valuenow')-45.459)<.002");
   await click('reviewOpen');await until("!q('reviewPane').hidden&&q('reviewPane').dataset.index==='22'");
   await until("q('reviewPath').textContent.includes('直线率')&&q('reviewStrip').height>0");
   assert.match(await run("q('reviewOpposite').textContent"),/^逆向/);
   const key=()=>run("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true,cancelable:true}));true");
   w.setContentSize(1000,660);await until('innerWidth===1000&&innerHeight===660');await wait(140);
   const bad=await run("['compareHud','alignHere','compareSplits','splitPanel','splitSave','splitClose','splitRows','reviewPane','reviewStrip','reviewLoop','reviewOpposite','reviewSegments'].filter(id=>{const e=q(id),r=e.getBoundingClientRect();return !e.getClientRects().length||r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1||e.scrollWidth>e.clientWidth+3||r.height<=0})");
   assert.deepEqual(bad,[],'窄屏布局异常');
   assert(await run("q('splitPanel').getBoundingClientRect().bottom<=q('stage').getBoundingClientRect().bottom+1"));
   if(process.env.UKD_QA_CAPTURE==='1'){
    const img=await c.capturePage();fs.writeFileSync(path.join(sandbox,'splits.png'),img.resize({width:1000}).toPNG());console.log('capture',sandbox)
   }
   await key();await until("q('splitPanel').hidden&&!q('reviewPane').hidden");
   assert.equal(await run("q('compareSplits').getAttribute('aria-expanded')"),'false');
   await key();await until("q('reviewPane').hidden");
   await click('zoomReset');await wait(100);await seek(0);
   const before=await run("q('offset').textContent");
   await click('alignHere');await until("q('toast').textContent.includes('保留原偏移')");
   assert.equal(await run("q('offset').textContent"),before);
   await click('compareSplits');await until("!q('splitPanel').hidden");await click('stopCompare');
   await until("q('compareHud').hidden&&q('splitPanel').hidden&&!q('splitRows').childElementCount");
   console.log('PASS kz_skyline',stats[0],'同点对齐、失败保留偏移、反向和分段 CSV、复盘定位、1000 × 660、Escape 和清理');
   assert.deepEqual(errors,[]);app.exit(0)
  }catch(e){console.error(e,errors);console.error(await run("[q('modalTitle')?.textContent,q('body')?.innerText,q('toast')?.textContent,q('mapTitle')?.textContent,q('splitCount')?.textContent,q('cur')?.textContent]"));app.exit(1)}
 })
});
require('./main.cjs');
