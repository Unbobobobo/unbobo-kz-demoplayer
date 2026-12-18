// Use a local Electron executable. Optional argument: path to a matching POV demo with a BSP beside it.
'use strict';
const {app,dialog}=require('electron'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ukd-ui-')),file=process.argv[2]&&path.resolve(process.argv[2]);
console.log(folder);app.setPath('userData',path.join(folder,'prefs'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
delete process.env.UKD_OPEN;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let save='route.uks.json',choose=file;
dialog.showSaveDialog=async()=>({filePath:path.join(folder,save),canceled:false});
dialog.showOpenDialog=async()=>({filePaths:[choose],canceled:!choose});
dialog.showErrorBox=(title,msg)=>{console.error(title,msg);app.exit(1)};
setTimeout(()=>{console.error('Smoke test timed out');app.exit(2)},70000);
app.on('browser-window-created',(_,w)=>{
 const c=w.webContents,errors=[];c.setBackgroundThrottling(false);
 c.on('console-message',e=>{if(e.level==='error'){console.log('error',e.message,e.lineNumber);errors.push(e.message)}});
 w.show=()=>{};
 const run=s=>c.executeJavaScript(s,true);
 const evt=code=>run("window.dispatchEvent(new KeyboardEvent('keydown',{code:"+JSON.stringify(code)+",bubbles:true}));true");
 const snap=async name=>{await wait(260);fs.writeFileSync(path.join(folder,name+'.png'),(await c.capturePage()).resize({width:Math.min(w.getContentSize()[0],1450)}).toPNG())};
 const until=async fn=>{for(let i=0;i<130;i++){if(await run(fn))return;await wait(55)}throw Error('timeout: '+fn)};
 const click=id=>run('document.getElementById('+JSON.stringify(id)+').click();true');
 const layout=()=>run("[...document.querySelectorAll('header,.row,aside,main,.cols,.jump,footer,.stats,.transport')].filter(s=>s.scrollWidth>s.clientWidth+2).map(s=>s.className+' '+s.scrollWidth+' / '+s.clientWidth)");
 c.once('did-finish-load',async()=>{
  try{
   w.setContentSize(1376,844);await wait(550);await snap('home');
   const init=await run("window.q=id=>document.getElementById(id);[q('mapTitle').textContent,q('count').textContent,q('cur').textContent,q('statusText').textContent,q('viewport').width,typeof window.require,typeof nativeUKD]");
   console.log('init',init);assert.equal(init[1],'16');assert.equal(init[5],'undefined');assert.equal(init[6],'object');assert.deepEqual(errors,[]);
   await click('play');await wait(540);await click('play');
   const later=await run("q('cur').textContent");assert(later>init[2]);await evt('ArrowLeft');await wait(85);assert(await run("q('cur').textContent")<later);
   await evt('KeyI');await evt('BracketRight');await evt('KeyO');assert(await run("q('loop').classList.contains('on')"));await click('clearLoop');
   await evt('Digit1');await snap('first');
   await evt('Digit3');assert(await run("q('viewport').dataset.camera==='free'"));await evt('Digit2');
   await click('compare');await until("q('modal').open");await run("q('actions').lastElementChild.click();true");await until("!q('compareHud').hidden");await click('align');
   const delta=await run("parseFloat(q('offset').textContent)");
   assert(delta>0&&delta<.1);await click('plus');assert(Math.abs((await run("parseFloat(q('offset').textContent)"))-delta-.1)<.0001);
   await click('offset');assert.equal(await run("q('offset').textContent"),'0.0 s');await snap('compare');await click('stopCompare');
   await click('link');await until("q('modal').open");await run("q('actions').lastElementChild.click();true");
   await until("q('modalTitle').textContent==='轨迹副本已保存'");await click('dismiss');await wait(80);
   const p=JSON.parse(fs.readFileSync(path.join(folder,save),'utf8'));assert.equal(p.meta.backdrops.length,3);assert(p.meta.cameras.length);
   save='stats.csv';await click('csv');await wait(180);assert(fs.readFileSync(path.join(folder,save),'utf8').includes('位移'));
   w.setContentSize(1000,635);await wait(240);await snap('small');
   console.log('small overflow',await layout());assert.deepEqual(await layout(),[]);
   w.setContentSize(1376,844);await wait(220);
   if(file){
    await click('open');await until("q('mapTitle').textContent!=='ukd_tideway'");await wait(280);
    console.log('real',await run("[q('mapTitle').textContent,q('total').textContent,q('statusText').textContent,q('count').textContent,q('hint').textContent]"));
    assert(await run("q('statusText').textContent==='地图已校验'||q('statusText').textContent.includes('纹理')"));
    await run("q('jumps').querySelector('[data-jump=\"3\"]').click();true");await until("q('jumps').querySelector('.chosen')?.dataset.jump==='3'&&q('cur').textContent!=='00:00.000'");await wait(950);await snap('real');
    await evt('Digit2');await snap('chase');await click('compare');await until("!q('compareHud').hidden");
    await click('minus');assert(await run("q('offset').textContent==='-0.1 s'"));await click('stopCompare');
    const name=await run("q('mapTitle').textContent");
    const bsp=path.join(path.dirname(file),name+'.bsp'),loose=path.join(folder,'local.dem'),copied=path.join(folder,name+'.bsp');
    if(fs.existsSync(bsp)&&fs.readFileSync(file).readUInt32LE(536)){
     try{
      choose=loose;fs.copyFileSync(file,loose);
      await click('open');await until("q('statusText').textContent.startsWith('仅轨迹')");await snap('no-bsp');
      fs.copyFileSync(bsp,copied);const demo=fs.readFileSync(loose);demo[536]^=1;fs.writeFileSync(loose,demo);
      await click('open');await until("q('notice').textContent.includes('版本不符')");
      assert(await run("q('statusText').textContent.startsWith('仅轨迹')"));
      choose=file;await click('compare');await until("q('modal').open&&q('body').textContent.includes('校验值不同')");
      await click('dismiss');await wait(90);assert(await run("q('compareHud').hidden"));
      choose=copied;await click('map');await until("q('modal').open");await run("q('actions').lastElementChild.click();true");
      await until("q('modalTitle').textContent==='地图版本可能不同'&&q('modal').open");await run("q('actions').lastElementChild.click();true");
      await until("q('notice').textContent.includes('仅供参考')");
      console.log('PASS no BSP fallback, automatic version mismatch, comparison rejection, manual map override.');
     }finally{for(const f of [loose,copied])fs.rmSync(f,{force:true})}
    }
    choose=path.join(folder,'broken.dem');fs.writeFileSync(choose,'bad');
    await click('open');await until("q('modal').open");assert.equal(await run("q('mapTitle').textContent"),name);await click('dismiss');await wait(80)
   }
   const pkg=require('../src/package.json');assert.equal(w.getTitle(),pkg.productName+' V'+pkg.version);console.log('Test title',w.getTitle());assert.deepEqual(errors,[]);console.log('PASS native playback, seeking, cameras, A/B, comparison, export, dialogs, layout and input recovery.');app.exit(0)
  }catch(e){console.error(e);console.error(await run("[document.getElementById('modalTitle').textContent,document.getElementById('body').textContent,document.getElementById('toast').textContent]"));await snap('fail');app.exit(1)}
 })
});
require('../src/main.cjs');
