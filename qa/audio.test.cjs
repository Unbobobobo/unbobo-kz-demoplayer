// node qa/audio.test.cjs [optional local POV.dem] [--sound=path/to/sound]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Dem=require('../src/dem.js'),A=require('../src/audio.js'),M=require('../src/motion.js');
const demo=require('../src/example.js').replay();
assert.equal(globalThis.UKDAudio,A);
function record(kind,time,body=Buffer.alloc(0)){
 const h=Buffer.alloc(9);h[0]=kind;h.writeFloatLE(time,1);return Buffer.concat([h,body])
}
function sound(t,name='Player/pl_step1.wav',volume=.65,pitch=103){
 const n=Buffer.from(name+'\0','ascii'),body=Buffer.alloc(n.length+24);
 body.writeUInt32LE(4);body.writeUInt32LE(n.length,4);n.copy(body,8);
 body.writeFloatLE(volume,n.length+8);body.writeFloatLE(.8,n.length+12);
 body.writeUInt32LE(pitch,n.length+20);return record(8,t,body)
}
function packet(t){
 const d=Buffer.alloc(468);d.writeFloatLE(64,4);return record(1,t,d)
}
const h=Buffer.alloc(544);h.write('HLDEMO');h.writeUInt32LE(5,8);h.writeUInt32LE(48,12);
h.write('sample',16);h.write('cstrike',276);
const sections=Buffer.concat([h,packet(5),sound(5.25),sound(5.125,'sound\\player\\pl_duct1.wav'),sound(2),sound(20),
 sound(5.1,'../weird.wav'),sound(5.2,'bad\0name.wav'),sound(5.2,'player/pl_step1.wav',NaN),
 sound(5.2,'player/pl_step1.wav',1,256),packet(5.375),record(5,5.5),
 packet(1),sound(1.125),packet(1.5),record(5,1.5)]);
const parsed=Dem.parse(sections);
assert.deepEqual(parsed.sounds.map(e=>e.t),[.125,.25,.625]);
assert.deepEqual(parsed.sounds.map(e=>e.name),['player/pl_duct1.wav','player/pl_step1.wav','player/pl_step1.wav']);
assert.equal(parsed.sounds[0].pitch,103);
assert.equal(parsed.sounds[0].channel,4);assert.equal(parsed.sounds[0].flags,0);
assert(Math.abs(parsed.sounds[0].volume-.65)<1e-6&&Math.abs(parsed.sounds[0].attenuation-.8)<1e-6);
assert.throws(()=>Dem.parse(Buffer.concat([h,packet(0),packet(1),sound(1).subarray(0,-1)])),/不完整/);
for(const name of ['..\\foo.wav','foo//bar.wav','C:/foo.wav','http://bad/s.wav','../up.wav','/root.wav',
 'sound/..\\bad.wav','COM1.wav','aux/hi.wav','a.wav?x','a.wav\n','player/.wav','player/CON.wav','nul.wav'])
 assert.equal(Dem.soundName(name),'',name);
assert.equal(Dem.soundName('Sound\\PLAYER/PL_STEP3.WAV'),'player/pl_step3.wav');
assert.equal(A.sampleNames({sounds:Array.from({length:150},(_,i)=>({name:i+'.wav'}))}).length,96);
const cues=A.cues(demo,M.analyze(demo));
assert.equal(cues.filter(e=>e.kind==='jump').length,16);assert.equal(cues.filter(e=>e.kind==='land').length,16);
assert.deepEqual(A.sampleNames(demo).slice(-3),['player/pl_jump1.wav','player/pl_jump2.wav','player/pl_jumpland2.wav']);
assert.deepEqual(cues.slice(0,3).map(e=>e.name),['player/pl_jump1.wav','player/pl_jumpland2.wav','player/pl_jump2.wav']);
assert(cues.every(e=>!e.estimated||e.kind==='step'||/^player\/pl_step[1-4]\.wav$/.test(e.fallback)));
assert.equal(A.cues({...demo,sounds:parsed.sounds}).length,3);
assert.equal(A.cues({...demo,sounds:[{name:'ambient/door.wav',t:.2}]}).length,cues.length+1);
assert.equal(A.cues({frames:demo.frames.slice(18,21)},{cuts:[2]}).length,0);
function wav(bits=8,channels=1,type=1){
 const stride=channels*bits/8,data=Buffer.alloc(44+4*stride);
 data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);
 data.writeUInt32LE(16,16);data.writeUInt16LE(type,20);data.writeUInt16LE(channels,22);
 data.writeUInt32LE(11025,24);data.writeUInt32LE(11025*stride,28);data.writeUInt16LE(stride,32);
 data.writeUInt16LE(bits,34);data.write('data',36);data.writeUInt32LE(4*stride,40);
 if(type===3)data.writeFloatLE(.5,44);
 else if(bits===8)data[44]=192;
 else data.writeIntLE(2**(bits-2),44,bits/8);
 return data
}
for(const bits of [8,16,24,32]){
 const parsed=A.pcm(wav(bits));assert.equal(parsed.rate,11025);assert.equal(parsed.data[0],.5);
 if(bits!==8)assert.equal(A.pcm(wav(bits,2)).data[0],.25)
}
assert.equal(A.pcm(wav(32,1,3)).data[0],.5);
for(const invalid of [wav().subarray(0,46),wav(16,3),wav(16,1,2),new Uint8Array(90),null])assert.equal(A.pcm(invalid),null);
const nan=wav(32,1,3);nan.writeFloatLE(NaN,44);assert.equal(A.pcm(nan),null);
for(const kind of ['step','jump','land','bounce']){
 const a=A.synth(kind,false,1),b=A.synth(kind,true,2);
 assert(a.data.every(x=>Number.isFinite(x)&&Math.abs(x)<1));assert(a.data.some(x=>Math.abs(x)>.1));
 assert.notDeepEqual(a.data,b.data);
}
let starts=0,stops=0,closed=false,lastBuffer,diagnosis='';
class AudioContext{
 constructor(){this.destination={};this.state='running';this.currentTime=0}
 createGain(){return {connect(){},disconnect(){},gain:{setTargetAtTime(){}}}}
 createBuffer(_,length,rate){const data=new Float32Array(length);return {rate,getChannelData(){return data}}}
 createBufferSource(){return {connect(){},disconnect(){},playbackRate:{},start(){lastBuffer=this.buffer;starts++},
  stop(){if(!this.stopped)stops++;this.stopped=true}}}
 async close(){closed=true}
}
globalThis.AudioContext=AudioContext;
const engine=A.create({onStatus:s=>diagnosis=s});
engine.load(parsed,M.analyze(parsed));assert.match(diagnosis,/3 条.*合成动作声/);
const samples=[{name:'player/pl_step1.wav',bytes:wav(),builtin:true}];
assert.equal(engine.setSamples(samples),1);assert.match(diagnosis,/内置音效.*合成动作声/);
assert.equal(engine.setSamples([...samples,{name:samples[0].name,bytes:wav()}, {name:'not.wav',bytes:Buffer.alloc(0)}]),1);
assert.match(diagnosis,/本地 WAV/);assert.doesNotMatch(diagnosis,/内置音效/);
engine.play(.1,1);engine.tick(.125);assert.equal(starts,1);assert.equal(lastBuffer.rate,24000);
engine.tick(.125);assert.equal(starts,1);engine.tick(.25);assert.equal(starts,2);assert.equal(lastBuffer.rate,11025);
assert.equal(stops,1,'a later event on the same fixed channel replaces the earlier voice');
engine.pause();assert.equal(stops,2);engine.tick(.625);assert.equal(starts,2);
engine.play(.1);engine.seek(.6);engine.tick(.625);assert.equal(starts,3);
engine.tick(.125);assert.equal(starts,4);assert.equal(stops,3);
engine.setVolume(0);assert.equal(stops,4);engine.tick(.25);assert.equal(starts,4);
engine.setVolume(75);engine.tick(.26);assert.equal(starts,4);
engine.seek(0);engine.tick(1);assert.equal(starts,4);
engine.seek(.1);engine.tick(.125,2);assert.equal(starts,5);
engine.load(demo,M.analyze(demo));assert.equal(stops,5);assert.match(diagnosis,/按动作估算/);
const stepFiles=A.sampleNames(demo).slice(0,4).map(name=>({name,bytes:wav(),builtin:true}));
engine.setSamples(stepFiles);assert.match(diagnosis,/内置音效/);assert.doesNotMatch(diagnosis,/合成动作声/);
engine.setSamples([...stepFiles,...A.sampleNames(demo).slice(4).map(name=>({name,bytes:wav(16)}))]);
assert.match(diagnosis,/本地 WAV/);assert.doesNotMatch(diagnosis,/内置音效/);
const same={...parsed.sounds[0],t:0};
engine.load({frames:[],duration:1,sounds:[same,{...same,volume:1},{...same,channel:2}]});
engine.play(0);engine.tick(.01);assert.equal(starts,7,'merge simultaneous same-channel contacts only');
engine.dispose();assert(closed);delete globalThis.AudioContext;
console.log('声音通过 · DEM 对时与路径、PCM、动作估算、内置与本地优先级、合成、静音、暂停、循环与跳转');
const args=process.argv.slice(2),folder=args.find(s=>s.startsWith('--sound='))?.slice(8);
for(const file of args.filter(s=>!s.startsWith('--sound='))){
 const replay=Dem.parse(fs.readFileSync(file)),list=A.cues(replay,M.analyze(replay));
 if(replay.map==='kz_ea_highblock'&&replay.frames.length===17234&&replay.mapCRC===0x0947711c){
  assert.equal(replay.sounds.length,302);assert.equal(A.sampleNames(replay).length,9);
  assert.equal(list.length,302);assert(list.every((e,i)=>e.t===replay.sounds[i].t&&e.kind!=='other'));
  if(folder){
   const data=A.sampleNames(replay).map(name=>({name,bytes:fs.readFileSync(path.join(folder,name))}));
   const expected=new Set(list.map(e=>e.t+'|'+e.channel)).size;
   const active=new Set(),rates=new Set();let peak=0,count=0;
   class Monitor extends AudioContext{
    createBufferSource(){
     const voice=super.createBufferSource();
     voice.connect=g=>voice.output=g;
     voice.start=()=>{
      rates.add(voice.buffer.rate);active.add(voice);count++;
      const pcm=voice.buffer.getChannelData(0);
      assert(pcm.some(v=>Math.abs(v)>.05),'silent movement sound');
      for(const s of pcm)peak=Math.max(peak,Math.abs(s*voice.output.gain.value));
     };
     return voice
    }
   }
   globalThis.AudioContext=Monitor;
   const test=A.create({onStatus:s=>diagnosis=s});
   test.load(replay,M.analyze(replay));assert.equal(test.setSamples(data),9);
   assert.match(diagnosis,/本地 WAV/);assert.doesNotMatch(diagnosis,/合成|缺少/);
   test.play(0);
   for(let n=0;n<replay.duration*60;n++){
    test.tick(n/60);
    for(const v of active)v.onended?.();
    active.clear();
   }
   assert.equal(count,expected);assert.equal(count,285);
   assert.deepEqual([...rates],[11025]);assert(peak>.5&&peak<=1);
   test.dispose();delete globalThis.AudioContext;
   console.log('实录音效通过',data.length,'WAV',count,'次分通道发声，峰值',peak.toFixed(3));
  }
 }
 console.log(replay.map,replay.sounds.length,'records',list.length,'playback cues');
}

// Optional Electron pass. Verify real mix samples before a silent monitor so
// the regression can run on the desktop without playing sound to speakers.
if(process.versions.electron){
 const {app,BrowserWindow}=require('electron'),os=require('node:os');
 app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'ukd-sound-')));
 const watchdog=setTimeout(()=>app.exit(2),15000);
 app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false}});
  await win.loadURL('about:blank');
  const run=s=>win.webContents.executeJavaScript(s,true);
  for(const module of ['dem','audio','footsteps']){
   await run(fs.readFileSync(path.join(__dirname,'../src',module+'.js'),'utf8')+'\n;true');
  }
  const file=args.find(s=>!s.startsWith('--sound='));
  const sequence=file?Dem.parse(fs.readFileSync(file)):demo;
  const sounds=A.cues(sequence,M.analyze(sequence)).slice(0,10);
  assert(sounds.length,'select a run with movement sounds');
  const files=[];
  for(const name of folder?A.sampleNames(sequence):[]){
   const p=path.join(folder,name);
   if(fs.existsSync(p))files.push({name,raw:fs.readFileSync(p).toString('base64')});
  }
  const result=await run(`(async()=>{
   let ctx,meter,peak=0,after=0,diagnosis='';
   const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
   const Real=window.AudioContext;
   window.AudioContext=class extends Real{
    constructor(options){
     super(options);ctx=this;meter=this.createAnalyser();meter.fftSize=1024;
     const silent=this.createGain();silent.gain.value=0;
     meter.connect(silent);silent.connect(super.destination);
    }
    get destination(){return meter}
   };
   const engine=UKDAudio.create({onStatus:s=>diagnosis=s});
   const sounds=${JSON.stringify(sounds)},files=${JSON.stringify(files)};
   const samples=files.map(f=>({name:f.name,bytes:Uint8Array.from(atob(f.raw),c=>c.charCodeAt(0))}));
   engine.load({frames:[],sounds,duration:sounds.at(-1).t+1});
   engine.setSamples([...samples,...UKDFootsteps.files().map(f=>({...f,builtin:true}))]);
   const start=Math.max(0,sounds[0].t-.05);
   engine.play(start,1);await ctx.resume();
   const values=new Float32Array(meter.fftSize);
   const level=()=>{meter.getFloatTimeDomainData(values);return values.reduce((v,x)=>Math.max(v,Math.abs(x)),0)};
   const begin=performance.now();
   for(let i=0;i<65;i++){
    engine.tick(start+(performance.now()-begin)/1000,1);
    peak=Math.max(peak,level());await delay(10);
   }
   engine.pause();await delay(130);after=level();engine.dispose();
   return {peak,after,diagnosis};
  })()`);
  assert(result.peak>.015&&result.peak<1,'missing or clipped Web Audio signal');
  assert(result.after<.001,'audio leaked after pause');assert(!win.isVisible());
  console.log('Web Audio monitor',result);
  clearTimeout(watchdog);app.exit(0);
 }).catch(e=>{console.error(e);app.exit(1)});
}
