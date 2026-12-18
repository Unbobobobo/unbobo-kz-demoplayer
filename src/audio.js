// UKD · local POV sound. The host supplies WAV bytes. This renderer never
// opens a file or executes a command from a recording.
((root)=>{
'use strict';
const dem=typeof module!=='undefined'&&module.exports?require('./dem.js'):root.Dem;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const steps=Array.from({length:4},(_,i)=>'player/pl_step'+(i+1)+'.wav');
const contacts=['player/pl_jump1.wav','player/pl_jump2.wav','player/pl_jumpland2.wav'];
const movement=/^player\/(?:pl_(?:step|duct|ladder|tile|metal|dirt|grate|slosh|swim|wade|wood|snow|glass|gravel|sand|grass|concrete|jump|fall|land)|jump|land|footstep)[\w-]*\.wav$/;
function sampleNames(replay,world=null){
 const names=new Set();
 let recorded=false;
 for(const e of replay?.sounds||[]){
  const name=dem.soundName(e.name);
  if(name){names.add(name);if(movement.test(name))recorded=true}
  if(names.size===96)break;
 }
 for(const name of steps)if(names.size<96)names.add(name);
 if(!recorded)for(const name of contacts)if(names.size<96)names.add(name);
 for(const sound of world?.ambient||[]){
  const name=dem.soundName(sound.name);
  if(name&&names.size<96)names.add(name)
 }
 return [...names]
}
function lower(events,t){
 let a=0,b=events.length;
 while(a<b){const m=(a+b)>>>1;if(events[m].t<t)a=m+1;else b=m}
 return a
}
// Use the DEM motion track intact if present. Never add a second layer of
// predicted contacts on top of real player sounds, including silent footsteps.
function cues(replay,analysis={}){
 const actual=(replay.sounds||[]).filter(e=>Number.isFinite(e.t)&&e.t>=0&&e.t<=replay.duration&&dem.soundName(e.name));
 const frames=replay.frames||[],cuts=new Set(analysis.cuts||[]),accents=[];
 let k=0;
 function mark(t,kind,volume){
  if(accents.length>=80000)return;
  const prev=accents.at(-1);
  if(prev&&t-prev.t<.065){
   // Bhop contact and departure may share the same single POV sample.
   if(kind==='jump'&&prev.kind==='land'){prev.kind='bounce';prev.volume=Math.max(volume,prev.volume)}
   if(prev.kind==='step'&&kind!=='step'){prev.t=t;prev.kind=kind;prev.volume=volume}
   return
  }
  accents.push({t,kind,volume,pitch:100,name:steps[(k++)%4],estimated:true})
 }
 const recorded=actual.some(e=>movement.test(e.name));
 let distance=0;
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i],dt=b.t-a.t;
  if(cuts.has(i)||a.section!==b.section||dt<=0||dt>.32){distance=0;continue}
  if(a.onground&&!b.onground&&b.vz>30){mark(a.t,'jump',.78);distance=0}
  else if(!a.onground&&b.onground&&a.vz< -40){
   mark(b.t,'land',clamp(.22-a.vz/580,.25,1));distance=0
  }else if(!a.onground&&!b.onground&&a.vz< -30&&b.vz>140&&dt<.095){
   mark((a.t+b.t)/2,'bounce',.9);distance=0
  }else if(!recorded&&a.onground&&b.onground){
   const speed=Math.hypot(b.vx||0,b.vy||0);
   if(speed<90||b.viewHeight<=12.5){distance=0;continue}
   distance+=Math.min(speed,410)*dt;
   if(distance>=73&&b.t-(accents.at(-1)?.t??-1)>.19){
    mark(b.t,'step',clamp(speed/450,.28,.65));distance=0
   }
  }else distance=0
 }
 // Keep real time and material. Motion only selects a timbre for missing WAVs.
 if(recorded){
  return actual.map(e=>{
   if(!movement.test(e.name))return {...e,kind:'other'};
   const i=lower(accents,e.t-.055),a=accents[i];
   const kind=a&&Math.abs(a.t-e.t)<=.055?a.kind:'step';
   return {...e,kind}
  })
 }
 // Only estimated contacts use dedicated jump and landing samples. Preserve
 // the exact material and file of every actual DEM event.
 let jump=0;
 for(const e of accents){
  if(e.kind==='step')continue;
  e.fallback=e.name;
  e.name=contacts[e.kind==='jump'?jump++%2:2];
 }
 return [...actual.map(e=>({...e,kind:'other'})),...accents].sort((a,b)=>a.t-b.t)
}
// Synchronous, bounded PCM reader: no codec probes on arbitrary input. Store
// mono float samples once, materializing AudioBuffers only when first played.
function pcm(bytes,ambient=false){
 if(bytes instanceof ArrayBuffer)bytes=new Uint8Array(bytes);
 if(!(bytes instanceof Uint8Array)||bytes.length<44||bytes.length>(ambient?16:4)*1024*1024)return null;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u=i=>v.getUint32(i,true),h=i=>v.getUint16(i,true);
 const end=8+u(4);
 if(u(0)!==0x46464952||u(8)!==0x45564157||end>bytes.length||end<44)return null;
 let fmt=0,offset=0,len=0;
 for(let p=12;p+8<=end;){
  const id=u(p),size=u(p+4);p+=8;
  if(p+size>end)return null;
  if(id===0x20746d66&&size>=16)fmt=p;
  if(id===0x61746164&&!offset){offset=p;len=size}
  if(fmt&&offset)break;
  p+=size+(size&1)
 }
 if(!offset||!fmt||!len)return null;
 const type=h(fmt),channels=h(fmt+2),rate=u(fmt+4),size=h(fmt+14)/8,stride=h(fmt+12);
 if(![1,2].includes(channels)||!(type===1&&[1,2,3,4].includes(size)||type===3&&size===4)||
   rate<8000||rate>96000||stride!==channels*size||len%stride||len>rate*stride*(ambient?600:12))return null;
 const data=new Float32Array(len/stride);
 for(let i=0,p=offset;i<data.length;i++){
  let mono=0;
  for(let ch=0;ch<channels;ch++,p+=size){
   const val=type===3?v.getFloat32(p,true):size===1?(bytes[p]-128)/128:size===2?v.getInt16(p,true)/32768:
    size===3?((bytes[p+2]<<24)|(bytes[p+1]<<16)|(bytes[p]<<8))/2147483648:v.getInt32(p,true)/2147483648;
   if(!Number.isFinite(val))return null;
   mono+=clamp(val,-1,1)
  }
  data[i]=mono/channels
 }
 return {rate,data}
}
// Original foot-contact synthesis: a short heel impact, a softer sole
// contact, scuff noise and a material resonance. No external sample needed.
function synth(kind,metal,variant){
 const rate=24000,heavy=kind==='land'||kind==='bounce',push=kind==='jump',duration=heavy?.255:push?.169:.194;
 const data=new Float32Array(Math.floor(rate*duration)),base=(heavy?76:push?126:98)+variant*3;
 let seed=5273+variant*1361+(heavy?159:0),low=0,slow=0;
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const t=i/rate,s=2*Math.PI*t,n=(seed/2147483648)-1;
  low+=.42*(n-low);slow+=.085*(low-slow);
  const tap=Math.max(0,t-(push?.025:.041)-variant*.001);
  const hit=(1-Math.exp(-t*1100))*Math.exp(-t*(heavy?26:39));
  const sole=(1-Math.exp(-tap*700))*Math.exp(-tap*(push?47:38));
  const air=(1-Math.exp(-t*120))*Math.exp(-t*25);
  const thud=Math.sin(s*(base+41*Math.exp(-t*64)))*.32+slow*1.07;
  const scuff=(low-slow)*.57+(n-low)*.12;
  const ring=metal?(.066*Math.sin(s*459)+.044*Math.sin(s*823)+.035*Math.sin(s*1605))*air:0;
  data[i]=clamp((thud*hit+scuff*(hit*.85+sole*.76+air*.48)+(slow*.62+.1*Math.sin(s*base*1.28))*sole+ring)*
    Math.min(1,(data.length-i)/220),-.94,.94)
 }
 return {rate,data}
}
function create({onStatus=()=>{}}={}){
 const samples=new Map(),synthesized=new Map(),voices=new Set();
 let ctx=null,master=null,generation=0,events=[],next=0,last=0,running=false,disposed=false,volume=70,rate=1;
 let track='',failed=false,world=null,recording=null,ambient=[],ambientNames=new Set();
 const loops=new Map();
 const sample=e=>samples.get(e.name)||(e.fallback&&samples.get(e.fallback));
 function status(){
  if(failed){onStatus('无法启用音频输出，请检查播放设备。');return}
  let local=0,bundled=0,made=0,other=0;
  for(const e of events){
   const sound=sample(e);
   if(sound?.builtin)bundled++;
   else if(sound)local++;
   else if(e.kind!=='other')made++;
   else other++
  }
  const sources=[local&&'本地 WAV',bundled&&'内置音效',made&&'合成动作声',other&&'缺少部分音效'].filter(Boolean);
  const items=world?.ambient||[];
  let available=0;
  const missing=new Set();
  for(const item of items){
   if(samples.has(item.name))available++;
   else missing.add(item.name)
  }
  if(world?.stats){
   world.stats.ambientLoaded=available;world.stats.ambientTotal=items.length;
   world.stats.ambientMissing=[...missing]
  }
  onStatus(track+(sources.length?' · '+sources.join(' + '):'')+(items.length?' · 环境音 '+available+'/'+items.length:''))
 }
 function endAmbient(key,voice){
  loops.delete(key);voice.source.onended=null;
  try{voice.source.stop()}catch{}
  voice.source.disconnect();voice.gain.disconnect()
 }
 function abort(){
  generation++;
  for(const [key,voice] of loops)endAmbient(key,voice);
  for(const voice of voices){
   try{voice.source.stop()}catch{}
   voice.source.disconnect();voice.gain.disconnect();voice.source.onended=null
  }
  voices.clear()
 }
 function setWorld(map){
  world=map;
  // A recorded sound cue always wins over an inferred map loop.
  const recorded=new Set((recording?.sounds||[]).map(e=>dem.soundName(e.name)));
  ambient=(world?.ambient||[]).filter(e=>!recorded.has(e.name)&&e.volume>0);
  ambientNames=new Set((world?.ambient||[]).map(e=>e.name))
 }
 function changeMap(map){
  abort();setWorld(map);status()
 }
 function load(replay,analysis,map=null){
  pause();samples.clear();events=cues(replay,analysis);next=0;last=0;
  recording=replay;setWorld(map);
  const count=(replay.sounds||[]).length;
  track=count?'录像声音事件 '+count+' 条':events.length?'按动作估算':'暂无声音事件';
  status()
 }
 function setSamples(files){
  abort();samples.clear();
  let budget=12*1024*1024;
  for(const file of (files||[]).slice(0,96)){
   const name=dem.soundName(file?.name);
   if(!name||samples.has(name)&&(!samples.get(name).builtin||file.builtin))continue;
   const sound=pcm(file.bytes,ambientNames.has(name));
   if(!sound||sound.data.length>budget)continue;
   sound.builtin=file.builtin===true;
   budget-=sound.data.length;samples.set(name,sound);
   if(!budget)break
  }
  status();return samples.size
 }
 function gainLevel(){return .74*Math.pow(volume/100,1.45)}
 function open(){
  if(disposed||!volume)return;
  try{
   if(!ctx){
    ctx=new root.AudioContext({latencyHint:'interactive'});
    master=ctx.createGain();master.gain.value=gainLevel();master.connect(ctx.destination)
   }
   if(ctx.state==='suspended'||ctx.state==='interrupted'){
    const id=generation;
    ctx.resume().then(()=>{if(!disposed&&failed){failed=false;status()}},()=>{if(!disposed&&id===generation){failed=true;status()}})
   }
  }catch{failed=true;status()}
 }
 function setVolume(percent){
  const muted=volume===0;
  if(Number.isFinite(percent))volume=clamp(percent,0,100);
  if(!volume)abort();
  else if(muted&&running)open();
  if(master)master.gain.setTargetAtTime(gainLevel(),ctx.currentTime,.008)
 }
 function bufferFor(sound){
  if(!sound.buffer){
   sound.buffer=ctx.createBuffer(1,sound.data.length,sound.rate);
   sound.buffer.getChannelData(0).set(sound.data)
  }
  return sound.buffer
 }
 // Up to four audible map sources follow the primary player. Never guess
 // a sound for a missing file. Resume loops at the phase implied by DEM
 // time, even after a rewind, a mute, a rate change or a skipped frame.
 function space(t){
  if(!ambient.length)return;
  const frames=recording.frames||[],index=lower(frames,t),f=frames[index]||frames.at(-1);
  const audible=[];
  for(const item of ambient){
   const sound=samples.get(item.name),starts=item.starts;
   if(!sound||!starts?.length)continue;
   let lo=0,hi=starts.length;
   while(lo<hi){const i=(lo+hi)>>>1;if(starts[i]<=t)lo=i+1;else hi=i}
   if(!lo||item.loop&&!(lo%2))continue;
   const start=starts[lo-1],pitch=clamp((item.pitch||100)/100,.25,2.55);
   const elapsed=(t-start)*pitch,duration=sound.data.length/sound.rate;
   if(!item.loop&&elapsed>=duration)continue;
   let level=item.volume;
   if(item.range){
    if(!f)continue;
    const distance=Math.hypot((f.x??f.ox)-item.origin[0],(f.y??f.oy)-item.origin[1],(f.z??f.oz)-item.origin[2]);
    level*=clamp(1-distance/item.range,0,1)**1.3
   }
   if(!(level>.008))continue;
   audible.push({item,sound,start,pitch,level,offset:elapsed%duration})
  }
  audible.sort((a,b)=>b.level-a.level);if(audible.length>4)audible.length=4;
  for(const [key,voice] of loops)if(!audible.some(row=>row.item===key&&row.start===voice.start))endAmbient(key,voice);
  for(const {item,sound,start,pitch,level,offset} of audible){
   const old=loops.get(item),volume=level*.36/Math.sqrt(audible.length);
   if(old){
    if(Math.abs(old.level-volume)>.002){
     old.gain.gain.setTargetAtTime(volume,ctx.currentTime,.035);old.level=volume
    }
    continue
   }
   const source=ctx.createBufferSource(),gain=ctx.createGain(),voice={source,gain,start,level:volume};
   source.buffer=bufferFor(sound);source.loop=item.loop;source.playbackRate.value=clamp(rate,.05,16)*pitch;
   gain.gain.value=0;gain.gain.setTargetAtTime(volume,ctx.currentTime,.012);
   source.connect(gain);gain.connect(master);
   source.onended=()=>{if(loops.get(item)===voice)loops.delete(item);source.disconnect();gain.disconnect()};
   source.start(0,offset);loops.set(item,voice)
  }
 }
 function emit(e){
  // Ignore stop/change-only cues and missing non-motion assets. Never invent
  // unrelated ambient or voice sounds for an unresolved filename.
  if(!(e.volume>0)||e.flags&224||voices.size>=8)return;
  let sound=sample(e);
  if(!sound&&e.kind!=='other'){
   const metal=/duct|metal|grate|ladder/.test(e.name),variant=Number(e.name.match(/([1-4])\.wav$/)?.[1]||1);
   const id=e.kind+Number(metal)+variant;
   if(!synthesized.has(id))synthesized.set(id,synth(e.kind,metal,variant));
   sound=synthesized.get(id)
  }
  if(!sound)return;
  const source=ctx.createBufferSource(),gain=ctx.createGain(),voice={source,gain,channel:e.channel};
  // A new cue on the same fixed player channel replaces the previous sound.
  // Keep a tiny release to avoid a click if contact waveforms overlap.
  if(e.channel>0)for(const old of voices){
   if(old.channel!==e.channel||old.releasing)continue;
   old.releasing=true;
   old.gain.gain.setTargetAtTime(0,ctx.currentTime,.0016);
   old.source.stop(ctx.currentTime+.008);
  }
  const speed=clamp((e.pitch||100)/100,.25,3)*clamp(rate,.85,1.8);
  source.buffer=bufferFor(sound);source.playbackRate.value=speed;
  gain.gain.value=clamp(e.volume,0,1)*Math.min(1,1.2/Math.sqrt(voices.size+1));
  source.connect(gain);gain.connect(master);
  source.onended=()=>{voices.delete(voice);source.disconnect();gain.disconnect()};
  source.start();voices.add(voice)
 }
 function seek(t){
  abort();last=Number.isFinite(t)?t:0;next=lower(events,last)
 }
 function play(t,r=1){
  if(disposed)return;
  seek(t);rate=r;running=true;open()
 }
 function pause(){running=false;abort()}
 function tick(t,r=rate){
  if(!running||disposed||!Number.isFinite(t))return;
  const newRate=Number.isFinite(r)&&r>0?r:1;
  // Time jumps discard old voices. Only a narrow slice of elapsed playback
  // is dispatched, so tab stalls or fast scrubbing cannot release a backlog.
  if(t<last||t-last>.18*newRate)seek(t);
  if(newRate!==rate)abort();
  rate=newRate;last=t;
  if(!volume||!ctx){next=lower(events,t+1e-7);return}
  if(ctx.state!=='running')return;
  if(events[next]?.t<t-.085*rate)next=lower(events,t-.085*rate);
  let sent=0;
  try{
   space(t);
   while(next<events.length&&events[next].t<=t&&sent<4){
    let e=events[next++];
    if(e.kind!=='other'&&e.channel>0){
     while(events[next]?.t===e.t&&events[next].channel===e.channel&&events[next].kind!=='other'){
      const candidate=events[next++];
      if(candidate.volume>e.volume)e=candidate
     }
    }
    emit(e);sent++
   }
   if(next<events.length&&events[next].t<=t)next=lower(events,t+1e-7)
  }catch{if(!failed){failed=true;status()}abort()}
 }
 function dispose(){
  disposed=true;pause();samples.clear();synthesized.clear();events=[];ambient=[];ambientNames.clear();world=recording=null;
  if(ctx){master?.disconnect();ctx.close().catch(()=>{});ctx=master=null}
 }
 return {load,changeMap,setSamples,setVolume,play,pause,seek,tick,dispose}
}
const api=Object.freeze({create,cues,sampleNames,pcm,synth});
root.UKDAudio=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
