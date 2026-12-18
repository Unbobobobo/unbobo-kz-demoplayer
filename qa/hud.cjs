// electron qa/hud.cjs [path/to/POV.dem] — a matching BSP can sit beside the DEM.
'use strict';
const {app,dialog}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const file=process.argv[2]&&path.resolve(process.argv[2]);
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ukd-hud-'));
console.log(folder);
const profile=path.join(folder,'profile');
fs.mkdirSync(profile);app.setPath('userData',profile);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
delete process.env.UKD_OPEN;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const errors=[];
dialog.showErrorBox=(title,msg)=>{console.error(title,msg);app.exit(1)};
dialog.showOpenDialog=async()=>({canceled:!file,filePaths:file?[file]:[]});
dialog.showSaveDialog=async()=>{errors.push('unexpected save dialog');return {canceled:true}};
const watchdog=setTimeout(()=>{console.error('HUD regression timeout');app.exit(2)},60000);
app.on('browser-window-created',(_,w)=>{
  w.show=()=>{};w.showInactive=()=>{};
  const c=w.webContents;
  c.setBackgroundThrottling(false);
  c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
  c.on('render-process-gone',(_,event)=>{console.error(event);app.exit(1)});
  const run=script=>c.executeJavaScript(script,true);
  const click=id=>run('q('+JSON.stringify(id)+').click();true');
  async function until(script){
    for(let i=0;i<180;i++){if(await run(script))return;await wait(50)}
    throw Error('Timeout: '+script);
  }
  async function snap(name){
    const pic=await c.capturePage();
    assert(!pic.isEmpty(),'empty capture '+name);
    fs.writeFileSync(path.join(folder,name+'.png'),pic.resize({width:w.getContentSize()[0]}).toPNG());
  }
  async function layout(width,height){
    w.setContentSize(width,height);await wait(250);
    const {keys,stage,speed,overlay,extra}=await run(`(()=>{
      const rect=e=>e.getBoundingClientRect().toJSON(),kb=document.querySelector('.keyboard');
      return {keys:[...kb.querySelectorAll('kbd')].map(e=>[e.textContent.trim(),rect(e)]),
        stage:rect(q('stage')),speed:rect(document.querySelector('.hud')),overlay:rect(kb),
        extra:/[←↑→↓↔↕⇐⇑⇒⇓⬅⬆⬇➡]/.test(kb.innerText)||!!kb.querySelector('svg,[data-i*=arrow]')};
    })()`);
    assert.deepEqual(keys.map(k=>k[0]),['W','A','S','D','J','DD','C']);
    assert.match(await run("q('dropJump').getAttribute('aria-label')"),/DD.*Drop Jump/);
    assert(!extra,'unexpected directional arrow in the key overlay');
    const r=Object.fromEntries(keys);
    const within=(a,b)=>a.left>=b.left-1&&a.top>=b.top-1&&a.right<=b.right+1&&a.bottom<=b.bottom+1;
    assert(within(overlay,stage)&&overlay.left>speed.right,'overlay out of bounds or over the speed indicator');
    for(const [label,box] of keys)assert(box.width>0&&box.height>0&&within(box,overlay),label+' clipped');
    assert(r.W.bottom<=r.S.top&&Math.abs((r.W.left+r.W.right)-(r.S.left+r.S.right))<2,'W must sit above S');
    for(const [a,b] of [['A','S'],['S','D'],['J','DD'],['DD','C']]){
      assert(r[a].right<r[b].left&&Math.abs(r[a].top-r[b].top)<1,a+' / '+b+' alignment');
    }
    assert(r.D.right<r.J.left,'action keys must be to the right of WASD');
    await snap('hud-'+width);
  }
  async function recorded(){
    const replay=require('../src/dem.js').parse(fs.readFileSync(file));
    const {frames,duration,map,mapCRC}=replay;
    await click('open');
    await until("q('mapTitle').textContent==="+JSON.stringify(map)+"&&q('badge').textContent==='POV'");
    if(fs.existsSync(path.join(path.dirname(file),map+'.bsp'))){
      assert.match(await run("q('statusText').textContent"),/地图已校验|纹理|已载入地图/);
    }
    const frameAt=t=>frames.findIndex(f=>f.t>=t-.001);
    const verify=async(i,action)=>{
      await until('frameIndex()==='+i);
      assert.equal(await run("q('play').getAttribute('aria-label')"),'播放');
      const active=await run("[...document.querySelectorAll('.keyboard kbd.held')].map(k=>k.textContent.trim())");
      const movement=Object.entries({W:8,A:512,S:16,D:1024,J:2}).filter(([,bit])=>frames[i].buttons&bit).map(([label])=>label);
      if(action===undefined)assert.deepEqual(active.filter(k=>k!=='DD'&&k!=='C'),movement);
      else assert.deepEqual(active,action?[...movement,action]:movement,'paused frame '+(i+1));
      assert(!(active.includes('DD')&&active.includes('C')),'duck counted twice');
      console.log('frame',i+1,frames[i].t,active);
    };
    async function seek(i,action){
      // Scrub to the middle of the requested sample without rounding to whole
      // CSS pixels. Synthetic events have no OS pointer to capture.
      const t=(frames[i].t+(frames[i+1]?.t??duration))/2;
      await run(`(()=>{
        const bar=q('timeline'),r=bar.getBoundingClientRect(),clientX=r.left+r.width*${t/duration};
        Object.defineProperty(bar,'setPointerCapture',{value:()=>{},configurable:true});
        try{for(const type of ['pointerdown','pointerup'])bar.dispatchEvent(new PointerEvent(type,{clientX,button:0,pointerId:1,bubbles:true}))}
        finally{delete bar.setPointerCapture}
        return true;
      })()`);
      await verify(i,action);
    }
    if(map==='kz_ea_highblock'&&mapCRC===0x0947711c&&frames.length===17234){
      // The sample contains a jump pulse, a sustained duck, then a burst of
      // single-frame duck impulses. The DEM does not prove the input device.
      const jump=frameAt(.94),duck=frameAt(3.6),pulse=frameAt(4.36);
      const dd=`document.querySelector('.keyboard kbd[data-key="65536"]')`;
      async function toggleInference(enabled){
        await click('settings');await until("q('preferences').open");
        assert.equal(await run("q('inferDD').checked"),!enabled);
        await click('inferDD');assert.equal(await run("q('inferDD').checked"),enabled);
        await click('prefsDone');await until("!q('preferences').open");
        // Changing the preference should repaint the unchanged paused frame.
        await until(dd+".classList.contains('held')==="+enabled);
        assert.equal(await run(dd+".classList.contains('inferred')"),enabled);
        await verify(pulse,enabled?'DD':'C');
      }
      async function checkSteps(action){
        await click('next');await verify(pulse+1,null);
        await click('back');await verify(pulse,action);
        await click('back');await verify(pulse-1,null);
        await seek(duck,'C');
        await seek(pulse,action);
      }
      assert.equal(await run("q('inferDD').checked"),false,'DD inference must be opt-in');
      await seek(jump,null);await snap('jump');
      await click('next');await verify(jump+1,null);
      await seek(duck,'C');await snap('crouch');
      await seek(pulse,'C');await snap('dd-strict');
      await checkSteps('C');
      await toggleInference(true);await snap('dd');
      await checkSteps('DD');
      await toggleInference(false);await checkSteps('C');
    }else{
      for(const fraction of [.25,.75,.5])await seek(Math.floor(frames.length*fraction));
      await snap('recording');
    }
  }
  c.once('did-finish-load',async()=>{
    try{
      await run(`window.q=id=>document.getElementById(id);
        window.frameIndex=()=>parseInt(q('frameNo').textContent.replaceAll(',','').match(/[0-9]+/)?.[0],10)-1;true`);
      await until("q('mapTitle').textContent==='ukd_tideway'&&frameIndex()>=0");
      assert.equal(w.isVisible(),false);
      await layout(1376,844);await layout(1000,635);
      if(file){w.setContentSize(1376,844);await wait(200);await recorded()}
      assert.equal(w.isVisible(),false);assert.deepEqual(errors,[]);
      console.log('PASS key overlay layout'+(file?', paused DEM input and seeking':''));
      clearTimeout(watchdog);app.exit(0);
    }catch(err){
      console.error(err,errors);
      try{await snap('failure')}catch{}
      app.exit(1);
    }
  });
});
require('../src/main.cjs');
