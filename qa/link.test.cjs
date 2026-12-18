// node qa/link.test.cjs. Optional integration with an unpacked UKS 1.1.x:
// Electron qa/link.test.cjs /path/to/UKS.html
'use strict';
const assert=require('node:assert/strict'),zlib=require('node:zlib');
const {create,isBreak,excerpt}=require('../src/link.js');
const map='ukd_tideway',source='{\n"classname" "worldspawn"\n"mapversion" "220"\n}\n';
const existing={eye:[1,2,3],target:[4,5,6],active:true,name:'已有相机'};
const fixture=JSON.stringify({editor:'UKS',schemaVersion:2,name:map,source,library:'preserve-byte-for-byte',
  meta:{cameras:[existing],paths:[{name:'test',nodes:[{position:[0,1,2]}]}],anotherField:true}});
function makeFrames(){
  // Two diagonal strokes in all three views, separated by an instantaneous teleport.
  return Array.from({length:102},(_,i)=>{
    const d=(i%51)*2+(i>=51?270:0);
    return {t:i/100,x:d-170,y:d-130,z:d-110,pitch:-30,yaw:90,buttons:0,vx:200,vy:200,vz:200};
  });
}
const replay={map:'maps/UKD_TIDEWAY.bsp',duration:1.01,frames:makeFrames()};
const opts={time:.35};
const jump={index:6,start:.105,end:.455,from:0,to:.50,peakTime:.3};
function unpack(img){
  assert(img.src.startsWith('data:image/png;base64,')&&img.src.length<6e6);
  const png=Buffer.from(img.src.split(',')[1],'base64');
  assert.equal(png.toString('ascii',1,4),'PNG');let pos=8,raw;
  while(pos<png.length){
    const len=png.readUInt32BE(pos),type=png.toString('ascii',pos+4,pos+8);
    if(zlib.crc32)assert.equal(png.readUInt32BE(pos+8+len),zlib.crc32(png.subarray(pos+4,pos+8+len)));
    if(type==='IDAT')raw=zlib.inflateSync(png.subarray(pos+8,pos+8+len));
    pos+=len+12;
  }
  const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
  assert.equal(raw.length,(w+1)*h);
  for(let i=0;i<h;i++)assert.equal(raw[i*(w+1)],0);
  return (u,v)=>raw[(w+1)*Math.round((h-1)/2+(img.y-v)*w/img.width)+1+Math.round((w-1)/2+(u-img.x)*w/img.width)];
}
function jumpTests(){
  const before=JSON.stringify(replay),clip=excerpt(replay,jump);
  assert.equal(clip.map,replay.map);assert.equal(clip.duration,jump.end);
  assert.equal(clip.frames.length,37);
  assert.deepEqual(clip.frames.map(f=>f.t),[.105,...replay.frames.slice(11,46).map(f=>f.t),.455]);
  assert.equal(clip.frames[0].x,-149);assert.equal(clip.frames.at(-1).x,-79);
  clip.frames[1].x=999;assert.equal(JSON.stringify(replay),before);
  const wrapped=excerpt({map,frames:[{...replay.frames[0],yaw:179},{...replay.frames[1],yaw:-179}]},{start:.0025,end:.0075});
  assert.deepEqual(wrapped.frames.map(f=>f.yaw),[179.5,180.5]);
  for(const j of [{start:.45,end:.55},{start:.505,end:.63},{start:.4,end:.505},
                  {start:-1,end:.25},{start:.3,end:5},{start:0,end:0},{start:NaN,end:.2}]){
    assert.throws(()=>excerpt(replay,j),e=>e.code==='BAD_TRACK');
  }
  assert.equal(excerpt(replay,{start:.51,end:.55}).frames.length,5);
  assert.throws(()=>create(fixture,replay,{jump:{...jump,index:'bad'}}),e=>e.code==='BAD_TRACK');
  const result=create(fixture,replay,{jump,time:.37}),out=JSON.parse(result.text);
  assert.equal(result.filename,'ukd_tideway_UKD_Jump7.uks.json');
  assert.equal(result.stats.segments,1);assert.equal(result.stats.views,3);
  assert.equal(result.stats.cameras,4);assert.equal(result.stats.time,.37);
  assert.deepEqual(out.meta.cameras[0],existing);assert.equal(out.source,source);
  assert.equal(out.library,JSON.parse(fixture).library);
  assert.deepEqual(out.meta.cameras.slice(1).map(c=>c.name),[
    'UKD · 第 7 跳·起跳 0:00.105','UKD · 第 7 跳·落地 0:00.455',
    'UKD · 第 7 跳·峰速 0:00.300','UKD · 第 7 跳·当前 0:00.370'
  ]);
  assert.equal(create(result.text,replay,{jump,time:.37}).text,result.text);
  for(const [i,[a,b]] of [['x','y'],['x','z'],['y','z']].entries()){
    const at=unpack(out.meta.backdrops[i]);
    for(const [frame,color] of [[clip.frames[0],3],[clip.frames.at(-1),4],
                              [replay.frames[30],6],[replay.frames[37],5]])
      assert.equal(at(frame[a]+1.5,frame[b]),color);
    const pre=replay.frames[9];assert.equal(at(pre[a],pre[b]),0,'lead-in leaked into single-jump reference');
  }
  for(const t of [-3,.105,.455,5]){
    const overlap=create(fixture,replay,{jump:{...jump,peakTime:.455},time:t});
    const meta=JSON.parse(overlap.text).meta;
    assert.equal(overlap.stats.cameras,2);
    const pixel=unpack(meta.backdrops[0]);
    for(const [f,col] of [[clip.frames[0],3],[clip.frames.at(-1),4]])assert.equal(pixel(f.x+1.5,f.y),col);
  }
  const again=create(fixture,replay,{jump,time:.3});
  assert.equal(again.stats.cameras,3);
  assert.equal(unpack(JSON.parse(again.text).meta.backdrops[0])(-108.5,-70),6);
  assert.equal(JSON.stringify(replay),before);
  console.log('UKS 单跳联动通过 · 插值起落、断点、绝对时间、三视图、峰速与相机去重');
}
function tests(){
  jumpTests();
  assert(isBreak(replay.frames[50],replay.frames[51]));
  assert(isBreak({x:1,y:2,z:3,t:0},{x:1,y:2,z:3,t:.01,breakBefore:true}));
  assert(isBreak({x:1,y:2,z:3,t:0},{x:1,y:2,z:3,t:.9}));
  const r=create(fixture,replay,opts),out=JSON.parse(r.text),orig=JSON.parse(fixture);
  assert.equal(r.stats.segments,2);assert.equal(r.stats.views,3);assert.equal(r.stats.points,4);
  assert.equal(r.filename,'ukd_tideway_UKD.uks.json');
  assert.equal(out.source,source);assert.equal(out.library,orig.library);
  assert.deepEqual(out.meta.paths,orig.meta.paths);assert.equal(out.meta.anotherField,true);
  assert.deepEqual(out.meta.cameras[0],existing);
  assert.match(out.meta.cameras[1].name,/当前 0:00\.350/);
  const {eye,target}=out.meta.cameras[1];
  assert.deepEqual(eye,[-100,-60,-40]);assert(Math.abs(target[1]-eye[1]-96*Math.cos(Math.PI/6))<1e-6);
  assert(Math.abs(target[2]-eye[2]-48)<1e-6);
  for(const [axis,[a,b]] of [['x','y'],['x','z'],['y','z']].entries()){
    const at=unpack(out.meta.backdrops[axis]),f=replay.frames[20],mid=replay.frames[35];
    assert.equal(at(f[a],f[b]),2,'wrong line alignment');
    assert.equal(at(f[a]+145,f[b]+145),0,'line crosses a teleport');
    assert.equal(at(mid[a],mid[b]),1,'wrong camera marker location');
  }
  assert.equal(create(r.text,replay,opts).text,r.text,'relinking should not duplicate cameras');
  const back={src:'data:image/png;base64,test',width:88,opacity:26,x:0,y:0,visible:false};
  orig.meta.backdrops=[back];
  const partial=create(JSON.stringify(orig),replay,opts);
  assert.equal(partial.stats.views,2);assert.equal(partial.stats.kept,1);
  assert.deepEqual(JSON.parse(partial.text).meta.backdrops[0],back);
  orig.meta.backdrops=[back,back,back];
  assert.throws(()=>create(JSON.stringify(orig),replay),e=>e.code==='BACKDROPS_FULL');
  assert.equal(create(JSON.stringify(orig),replay,{replaceBackdrops:true}).stats.views,3);
  assert.throws(()=>create(fixture,{...replay,map:'wrong'}),e=>e.code==='MAP_MISMATCH');
  assert.equal(create(fixture,{...replay,map:'wrong'},{allowMismatch:true}).stats.project,map);
  assert.throws(()=>create('{"bad":true}',replay),e=>e.code==='UKS_PROJECT');
  assert.throws(()=>create(fixture,{...replay,frames:[]}),e=>e.code==='BAD_TRACK');
  assert.throws(()=>create(fixture,{...replay,frames:[{x:NaN,y:0,z:0,t:0}]}),e=>e.code==='BAD_TRACK');
  const custom=JSON.parse(fixture);custom.version=2;delete custom.schemaVersion;
  const single=create('\ufeff'+JSON.stringify(custom),{...replay,frames:replay.frames.slice(0,1)});
  assert.equal(single.stats.cameras,1);unpack(JSON.parse(single.text).meta.backdrops[2]);
  console.log('UKS link passed: immutable map/WAD, three registered PNGs, teleport gaps, bookmarks, idempotence, mismatch and occupied layers');
}
async function smoke(html){
  const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ukd-uks-link-'));
  app.setPath('userData',path.join(tmp,'profile'));
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
  const timeout=setTimeout(()=>{console.error('UKS link timeout');app.exit(1)},45000);
  await app.whenReady();
  const win=new BrowserWindow({show:false,width:1400,height:880,useContentSize:true,webPreferences:{backgroundThrottling:false}});
  const web=win.webContents,run=s=>web.executeJavaScript(s,true),issues=[];
  web.session.webRequest.onBeforeRequest((d,cb)=>{const cancel=/^https?:/.test(d.url);if(cancel)issues.push('external request');cb({cancel})});
  web.on('console-message',e=>{if(e.level==='error')issues.push(e.message)});
  await win.loadFile(path.resolve(html));await new Promise(r=>setTimeout(r,440));
  const original=await run(`(()=>{
    if($('welcomeDialog').open)$('welcomeEnter').click();
    const doc=[IO.ent()];Build.fill(doc,[-254,-248,-151,530,493,16]);Build.fill(doc,[258,254,258,16,16,8]);
    UKS.importContent([{name:'ukd_tideway.map',bytes:new TextEncoder().encode(IO.rawMap(doc))}],true);
    window.before=UKS.project();window.prev=UKS.payload();return before;
  })()`);
  const result=create(original,replay,opts);
  const loaded=await run(`(()=>{UKS.importContent([{name:${JSON.stringify(result.filename)},bytes:new TextEncoder().encode(${JSON.stringify(result.text)})}],true);return [UKS.version,UKS.meta.cameras.length,UKS.meta.backdrops.length,prev.Map===UKS.payload().Map,prev.Wad===UKS.payload().Wad]})()`);
  assert.deepEqual(loaded.slice(1),[result.stats.cameras,3,true,true]);
  await new Promise(r=>setTimeout(r,550));
  const views=await run(`UKS.views.map(v=>{
    const p=[-130,-90,-70],x=(p[v.ax[0]]-v.x)*v.z+v.w/2,y=(v.y-p[v.ax[1]])*v.z+v.h/2;
    const ctx=v.c.getContext('2d'),rgba=ctx.getImageData(Math.round(x*v.c.width/v.w)-4,Math.round(y*v.c.height/v.h)-4,9,9).data;
    let count=0;for(let j=0;j<rgba.length;j+=4)if(rgba[j+1]>130&&rgba[j+2]>130&&rgba[j+1]>rgba[j]+60)count++;
    return {view:v.ax,count};
  })`);
  assert(views.every(v=>v.count>1),JSON.stringify(views));
  fs.writeFileSync(path.join(tmp,'ukd-uks-reference.png'),(await web.capturePage()).toPNG());
  const camera=await run(`(()=>{const button=$('bcameras');button.click();
    const row=[...$('bfields').querySelectorAll('.ukrow')].find(x=>x.textContent.includes('UKD · 当前'));
    if(!row)return false;const label=row.textContent;row.querySelector('button').click();
    return [label,!$('bmodal').open,UKS.meta.cameras[0].eye]})()`);
  assert(camera&&camera[1]);assert.deepEqual(camera[2],[-100,-60,-40]);
  await new Promise(r=>setTimeout(r,200));
  fs.writeFileSync(path.join(tmp,'ukd-uks-camera.png'),(await web.capturePage()).toPNG());
  assert(await run(`$('bundo').click();UKS.project()===before`),'UKS undo did not restore the original project');
  const one=create(original,replay,{jump,time:.37});
  const checked=await run(`(()=>{
    UKS.importContent([{name:${JSON.stringify(one.filename)},bytes:new TextEncoder().encode(${JSON.stringify(one.text)})}],true);
    return [UKS.meta.cameras.map(c=>c.name),UKS.meta.backdrops.length,prev.Map===UKS.payload().Map,prev.Wad===UKS.payload().Wad];
  })()`);
  assert.deepEqual(checked,[JSON.parse(one.text).meta.cameras.map(c=>c.name),3,true,true]);
  await new Promise(r=>setTimeout(r,400));
  assert(await run("UKS.meta.backdrops.every(b=>b.visible&&b.src.startsWith('data:image/png;base64,'))"));
  fs.writeFileSync(path.join(tmp,'ukd-uks-jump.png'),(await web.capturePage()).toPNG());
  const peak=await run(`(()=>{
    $('bcameras').click();
    const row=[...$('bfields').querySelectorAll('.ukrow')].find(x=>x.textContent.includes('第 7 跳·峰速'));
    if(!row)return null;
    row.querySelector('button').click();
    return [!$('bmodal').open,UKS.meta.cameras.find(c=>c.name.includes('第 7 跳·峰速')).eye];
  })()`);
  assert.deepEqual(peak,[true,[-110,-70,-50]]);
  assert(await run(`$('bundo').click();UKS.project()===before`),'UKS jump undo did not restore original');
  console.log('UKS imported jump',one.filename,checked);
  assert.deepEqual(issues,[]);
  console.log('UKS desktop link',loaded,views,camera,'Screenshots',tmp);
  clearTimeout(timeout);win.destroy();app.exit(0);
}
if(process.versions.electron){
  smoke(process.argv[2]).catch(error=>{console.error(error);require('electron').app.exit(1)});
}else tests();
