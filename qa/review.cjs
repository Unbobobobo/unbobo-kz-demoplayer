// electron qa/review.cjs [path/to/POV.dem]
// All screenshots, exports and player preferences stay in a temporary folder.
'use strict';
const {app,dialog}=require('electron'),assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const {once}=require('node:events');
const Motion=require('../src/motion.js'),Tideway=require('../src/example.js'),Review=require('../src/jump-review.js');
const file=process.argv[2]&&path.resolve(process.argv[2]);
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ukd-review-'));
console.log(folder);
const profile=path.join(folder,'profile');
fs.mkdirSync(profile);app.setPath('userData',profile);
app.commandLine.appendSwitch('mute-audio');
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
delete process.env.UKD_OPEN;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const errors=[],saved=[];
const sample=Tideway.replay(),demo=file?require('../src/dem.js').parse(fs.readFileSync(file)):null;
dialog.showOpenDialog=async()=>({canceled:!file,filePaths:file?[file]:[]});
dialog.showSaveDialog=async(_,options)=>{
  if(options.defaultPath.endsWith('.uks.json'))return {canceled:false,filePath:path.join(folder,'jump.uks.json')};
  assert.match(options.defaultPath,/\.csv$/i);
  const filePath=path.join(folder,'segments-'+(saved.length+1)+'.csv');
  saved.push(filePath);return {canceled:false,filePath};
};
dialog.showErrorBox=(title,msg)=>{console.error(title,msg);app.exit(1)};
const watchdog=setTimeout(()=>{console.error('Jump review regression timed out');app.exit(2)},90000);
app.on('browser-window-created',(_,w)=>{
  w.show=w.showInactive=()=>{};
  const c=w.webContents;
  c.setBackgroundThrottling(false);
  c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
  c.on('render-process-gone',(_,e)=>{console.error(e);app.exit(1)});
  const run=js=>c.executeJavaScript(js,true),click=id=>run('q('+JSON.stringify(id)+').click();true');
  const key=code=>run(`window.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:${JSON.stringify(code)}}));true`);
  async function until(test,name){
    for(let i=0;i<180;i++){
      if(await(typeof test==='function'?test():run(test)))return;
      if(errors.length)throw Error(errors.join('\n'));
      await wait(40)
    }
    throw Error('Timeout: '+(name||test));
  }
  const near=(a,b,eps=.0011)=>assert(Math.abs(a-b)<=eps,a+' does not match '+b);
  const at=t=>until('Math.abs(clock()-('+t+'))<.0011','seek '+t);
  const range=()=>run('[+q("timeline").dataset.start,+q("timeline").dataset.end]');
  const marks=()=>run("[q('a').title,q('b').title,q('loop').getAttribute('aria-pressed'),q('clearLoop').hidden]");
  const full=async r=>{const [a,b]=await range();near(a,0);near(b,r.duration)};
  async function snap(name){
    await wait(165);
    const frame=await c.capturePage();
    assert(!frame.isEmpty(),'empty screenshot');
    fs.writeFileSync(path.join(folder,name+'.png'),frame.resize({width:w.getContentSize()[0]}).toPNG());
  }
  async function size(width,height){
    w.setContentSize(width,height);
    await until('innerWidth==='+width+'&&innerHeight==='+height);
    await wait(140)
  }
  async function layout(){
    const out=await run(`(()=>{
      const boxes=[...document.querySelectorAll('header,main,aside,.jumpPanel,.graphTop,footer,.transport,#reviewPane,#reviewPane .row,#reviewSegments,[data-segment]')];
      const overflow=boxes.filter(e=>shown(e)&&e.scrollWidth>e.clientWidth+3).map(e=>[e.id||e.className,e.scrollWidth,e.clientWidth]);
      for(const id of ['reviewClose','reviewNext','reviewPrev','reviewLoop','reviewStart','reviewEnd','reviewPeak','reviewCsv','reviewLink','zoomIn','zoomOut','zoomReset']){
        const e=q(id),r=e.getBoundingClientRect();
        if(!shown(e)||r.x<0||r.right>innerWidth+1||r.y<0||r.bottom>innerHeight+1)overflow.push([id,r.toJSON()]);
      }
      return overflow;
    })()`);
    assert.deepEqual(out,[],'layout overflow '+JSON.stringify(out));
  }
  async function ready(){
    await run(`window.q=id=>document.getElementById(id);
      window.shown=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
      window.clock=()=>Number(q('timeline').getAttribute('aria-valuenow'));
      true`);
    await until("q('badge').textContent==='内置示例'&&document.documentElement.dataset.skin&&!q('modelPick').disabled&&q('timeline').dataset.end");
    await until("shown(q('reviewOpen'))&&!shown(q('reviewPane'))");
    assert.equal(w.isVisible(),false);
    assert.equal(await run("q('count').textContent"),'16');await full(sample);
  }
  async function pick(a,i){
    await run(`q('jumps').querySelector('[data-jump="${i}"]').click();true`);
    await at(a.jumps[i].start);
    assert(!await run("shown(q('reviewPane'))"),'single click should still seek');
  }
  async function panel(r,a,i){
    await until(`shown(q('reviewPane'))&&q('reviewPane').dataset.index==='${i}'&&!!q('reviewSegments').querySelector('[data-segment]')`);
    const j=a.jumps[i];
    await until(async()=>{
      const [lo,hi]=await range();
      return lo<=j.start+.002&&hi>=j.end-.002&&hi-lo<r.duration-.01;
    },'timeline should fit jump '+i);
    assert.equal(await run("shown(q('jumps'))"),false);
    assert.doesNotMatch(await run("q('reviewPane').innerText"),/NaN|Infinity|undefined/);
  }
  async function close(r,byKey=false){
    if(byKey)await key('KeyR');else await click('reviewClose');
    await until("!shown(q('reviewPane'))&&shown(q('jumps'))");
    await full(r)
  }
  async function checkCsv(r,a){
    const before=saved.length;
    await click('reviewCsv');
    await until(()=>saved.length>before&&fs.existsSync(saved[before])&&fs.statSync(saved[before]).size>0,'segment CSV');
    const content=fs.readFileSync(saved[before],'utf8');
    assert.equal(content.charCodeAt(0),0xfeff);
    assert.equal(content,Review.csv(r,a));
    assert(content.trim().split(/\r?\n/).length>a.jumps.length);
    assert.doesNotMatch(content,/NaN|Infinity|undefined/);
    await wait(110)
  }
  async function inspect(r,a,i){
    await panel(r,a,i);
    const j=a.jumps[i],detail=Review.inspect(r,a,i);
    const [speed,land,gain,sync]=await run(`['reviewStart','reviewEnd','reviewGain','reviewInfo'].map(k=>q(k).querySelector('b').textContent)`);
    for(const [text,value] of [[speed,j.speed],[land,j.landSpeed],[gain,detail.gain]])near(parseFloat(text),value,.051);
    if(detail.sync==null)assert.equal(sync,'—');else near(parseFloat(sync),detail.sync,.051);
    await click('reviewEnd');await at(j.end);
    await click('reviewStart');await at(j.start);
    const {segments,peakTime}=Review.inspect(r,a,i);
    await click('reviewPeak');await at(peakTime);
    await run(`(()=>{
      const strip=q('reviewStrip'),b=strip.getBoundingClientRect();
      strip.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:b.left+b.width/2,clientY:b.top+b.height/2}));
      return true
    })()`);
    assert(await run("q('reviewStrip').clientWidth>0"));
    const mid=(j.start+j.end)/2;
    await until('Math.abs(clock()-'+mid+')<.013','strip seeks to middle '+mid);
    const buttons=await run("q('reviewSegments').querySelectorAll('[data-segment]').length");
    if(segments.length<100)assert.equal(buttons,segments.length);else assert(buttons>0&&buttons<=segments.length);
    const k=segments.findIndex(s=>s.start>j.start+.005&&/^(A|D)$/.test(s.key));
    const chosen=k<0?0:k;
    await run(`q('reviewSegments').querySelectorAll('[data-segment]')[${chosen}].click();true`);
    await at(segments[chosen].start);
    await until(`q('reviewSegments').querySelector('[aria-current=true]')?.dataset.segment==='${chosen}'`);
    await key('ArrowRight');await until('clock()>'+segments[chosen].start+'+.001');
    await key('ArrowLeft');
    assert.equal(await run("q('play').getAttribute('aria-label')"),'播放');
  }
  async function pointer(from,to=from,shift=false){
    // WebContents has no real pointer for synthetic events in a hidden window.
    await run(`(()=>{
      const bar=q('timeline'),r=bar.getBoundingClientRect();
      Object.defineProperty(bar,'setPointerCapture',{value:()=>{},configurable:true});
      try{for(const [type,f] of [['pointerdown',${from}],['pointermove',${to}],['pointerup',${to}]]){
        bar.dispatchEvent(new PointerEvent(type,{pointerId:1,button:0,buttons:type==='pointerup'?0:1,clientX:r.left+f*r.width,clientY:r.top+r.height/2,bubbles:true,cancelable:true,shiftKey:${shift}}));
      }}finally{delete bar.setPointerCapture}
      return true
    })()`);
    await run("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
  }
  async function zoom(r){
    await full(r);
    await click('zoomIn');let [lo,hi]=await range();assert(hi-lo<r.duration-.01);
    await click('zoomOut');const [start,end]=await range();assert(end-start>hi-lo+.01);
    await click('zoomReset');await full(r);
    const t=await run('clock()');
    await run(`(()=>{
      const bar=q('timeline'),b=bar.getBoundingClientRect();
      bar.dispatchEvent(new WheelEvent('wheel',{deltaY:-160,clientX:b.left+.5*b.width,clientY:b.top+20,bubbles:true,cancelable:true}));return true
    })()`);
    [lo,hi]=await range();
    assert(hi-lo<r.duration-.01);near((lo+hi)/2,r.duration/2,.008);
    await pointer(.55,.46,true);
    let [a,b]=await range();assert(a>lo);near(hi-lo,b-a,.006);near(await run('clock()'),t);
    await pointer(.4,.5);near(await run('clock()'),a+.5*(b-a),.003);
    await run("q('timeline').dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));true");
    await full(r);
    await click('zoomIn');await click('zoomIn');await key('End');await at(r.duration);
    await until(async()=>Math.abs((await range())[1]-r.duration)<.003,'follow playhead at end');
    await click('zoomReset');await key('Home');await at(0);await full(r);
  }
  async function checkLink(a,i){
    await click('reviewLink');await until("q('modal').open");
    await run("q('actions').lastElementChild.click();true");
    await until("q('modal').open&&q('body').textContent.includes('jump.uks.json')");
    await click('dismiss');await wait(90);
    const project=JSON.parse(fs.readFileSync(path.join(folder,'jump.uks.json'),'utf8'));
    assert.equal(project.source,JSON.parse(Tideway.project()).source);
    assert.equal(project.meta.backdrops.length,3);
    assert(project.meta.backdrops.every(b=>b.src.startsWith('data:image/png;base64,')));
    const {start,end}=a.jumps[i];
    const cameras=project.meta.cameras;
    assert(cameras.length>=2);
    // Camera positions must belong to this jump, even when a generated
    // bookmark is interpolated between adjacent samples.
    const xs=sample.frames.filter(f=>f.t>=start&&f.t<=end).map(f=>f.x);
    const lo=Math.min(...xs),hi=Math.max(...xs);
    assert(cameras.every(cam=>cam.eye[0]>=lo-.1&&cam.eye[0]<=hi+.1),'unexpected full-route bookmark');
    assert(cameras.some(cam=>Math.abs(cam.eye[0]-lo)<.1));
    assert(cameras.some(cam=>Math.abs(cam.eye[0]-hi)<.1));
    await panel(sample,a,i);
    console.log('PASS UKS single-jump export, three views and',cameras.length,'camera bookmarks');
  }
  async function loop(r,a,i){
    await click('reviewLoop');
    await until("q('reviewLoop').getAttribute('aria-pressed')==='true'");
    const j=Review.inspect(r,a,i);
    if(await run("q('play').getAttribute('aria-label')==='播放'"))await click('play');
    await until("q('play').getAttribute('aria-label')==='暂停'");
    const seen=await run(`(async()=>{
      const ts=[];const begin=performance.now();
      do{await new Promise(requestAnimationFrame);ts.push(clock())}while(performance.now()-begin<${Math.ceil((j.to-j.from)*1000)+380});
      return ts
    })()`);
    assert(seen.length>3&&seen.every(x=>x>=j.from-.01&&x<=j.to+.01),'loop went outside selected jump');
    assert(seen.some((v,k)=>k&&v<seen[k-1]-.04),'expected one playback wrap');
    await click('play');
    assert.equal(await run("q('reviewLoop').getAttribute('aria-pressed')"),'true');
  }
  async function testExample(){
    const a=Motion.analyze(sample);
    await zoom(sample);
    await run(`(()=>{
      const row=()=>q('jumps').querySelector('[data-jump="1"]');
      for(const detail of [1,2])row().dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail}));
      return true;
    })()`);
    await panel(sample,a,1);await at(a.jumps[1].start);
    await key('Escape');await until("!shown(q('reviewPane'))&&shown(q('jumps'))");await full(sample);
    console.log('PASS double-click opens jump detail, Escape returns to the full timeline');
    await pick(a,0);await key('KeyI');await pick(a,1);await key('KeyO');
    const previous=await marks();assert.equal(previous[2],'true');assert(!previous[3]);
    await pick(a,2);await key('KeyR');await inspect(sample,a,2);
    await click('reviewNext');await panel(sample,a,3);
    await click('reviewPrev');await panel(sample,a,2);
    await key('Digit1');await until("q('viewport').dataset.camera==='pov'");
    await key('Digit2');await until("q('viewport').dataset.camera==='follow'");
    await layout();await snap('01-example');await checkLink(a,2);
    await click('compare');await until("q('modal').open");
    await run("q('actions').lastElementChild.click();true");
    await until("!q('compareHud').hidden&&!q('compareLegend').hidden");
    await click('align');await panel(sample,a,2);
    assert(await run("parseFloat(q('offset').textContent)>0"));
    await size(1000,660);await layout();await snap('02-small-compare');
    await click('stopCompare');await checkCsv(sample,a);
    await loop(sample,a,2);await close(sample,true);
    assert.deepEqual(await marks(),previous,'exiting review lost manual A/B');
    await click('clearLoop');await full(sample);
    await pick(a,0);await click('reviewOpen');await panel(sample,a,0);
    assert(await run("q('reviewPrev').disabled"));
    await key('BracketRight');await panel(sample,a,1);
    await key('BracketLeft');await panel(sample,a,0);
    await click('reviewEnd');await at(a.jumps[0].end);
    await key('Space');await until("q('play').getAttribute('aria-label')==='播放'",'auto-pause at end of review');await at(Review.inspect(sample,a,0).to);
    assert.equal(await run("q('play').getAttribute('aria-label')"),'播放');
    await key('KeyL');await until("q('reviewLoop').getAttribute('aria-pressed')==='true'&&q('play').getAttribute('aria-label')==='暂停'");
    await key('KeyL');await until("q('reviewLoop').getAttribute('aria-pressed')==='false'");
    await click('zoomReset');await full(sample);await pointer(.82);
    await until("!shown(q('reviewPane'))&&shown(q('jumps'))");await at(sample.duration*.82);
    await key('End');await at(sample.duration);await click('reviewOpen');await panel(sample,a,a.jumps.length-1);
    assert(await run("q('reviewNext').disabled"));
    console.log('PASS example, time-axis zoom, panning, scrubbing, jump range, comparison, single-jump loop, A/B restore, frame controls and CSV');
  }
  async function testDemo(){
    const a=Motion.analyze(demo);
    assert(a.jumps.length>=4,'Supply a POV recording with at least four complete jumps');
    async function load(){
      await click('open');
      await until("q('badge').textContent==='POV'&&q('mapTitle').textContent==="+JSON.stringify(demo.map)+"&&!shown(q('reviewPane'))&&q('compareHud').hidden&&q('clearLoop').hidden");
      await until("q('audioStatus').textContent.length&&q('toast').hidden");
      await full(demo);await at(0);
      assert.equal(await run("Number(q('count').textContent)"),a.jumps.length);
      if(fs.existsSync(path.join(path.dirname(file),demo.map+'.bsp')))assert.match(await run("q('statusText').textContent"),/地图已校验|纹理|已载入地图/);
    }
    await size(1440,900);await load();
    await pick(a,1);await click('reviewOpen');await inspect(demo,a,1);await layout();await snap('03-pov');
    await key('Digit2');await click('reviewPrev');await panel(demo,a,0);
    await click('settings');await until("q('preferences').open");
    await run("document.querySelector('input[name=ukdTheme][value=light]').click();true");
    await click('prefsDone');await until("!q('preferences').open&&document.documentElement.dataset.theme==='light'");
    await size(1000,660);await layout();await snap('04-small-segments');
    await size(1440,900);await click('reviewNext');await panel(demo,a,1);
    await checkCsv(demo,a);await click('compare');await until("!q('compareHud').hidden");
    await click('plus');await panel(demo,a,1);await snap('05-comparison');
    await click('reviewLoop');await until("q('reviewLoop').getAttribute('aria-pressed')==='true'");
    await load();await zoom(demo);
    console.log('PASS',demo.map,a.jumps.length,'jumps, recording switch, seeking by segment, real export, re-open and reset');
  }
  c.once('did-finish-load',async()=>{
    try{
      await size(1440,900);await ready();await testExample();
      if(demo)await testDemo();
      const done=once(c,'did-finish-load');c.reloadIgnoringCache();await done;await ready();
      assert.deepEqual(errors,[]);assert.equal(w.isVisible(),false);
      console.log('PASS player reload, responsive layout, no renderer errors.');
      clearTimeout(watchdog);app.exit(0);
    }catch(e){
      console.error(e,errors);
      try{console.error(await run("[q('modalTitle').innerText,q('body').innerText,q('toast').textContent,q('reviewPane')?.innerText,q('cur').textContent,JSON.stringify(q('timeline').dataset)]"));await snap('failure')}catch{}
      app.exit(1)
    }
  });
});
require('../src/main.cjs');
