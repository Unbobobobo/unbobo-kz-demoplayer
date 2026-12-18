// node qa/dynamics.test.cjs [folder with extracted BSP and DEM files]
// No user maps or captured demo packets are embedded in the synthetic cases.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=global.THREE=require('../src/three.min.js'),D=require('../src/dynamics.js');
const BSP=require('../src/bsp.js'),Dem=require('../src/dem.js'),Audio=require('../src/audio.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,'expected '+b+', got '+a);
const frame=(t,x=0,y=0,foot=0,extra={})=>({t,x,y,z:foot+53,ox:x,oy:y,oz:foot+36,vx:0,vy:0,vz:0,buttons:0,viewHeight:17,onground:true,...extra});
function actor(classname,fields={},lo=[-24,-24,-32],hi=[24,24,0],origin=[0,0,0]){
 return {ent:{classname,...fields},lo,hi,origin,meshes:[new T.Group(),new T.Group()]}
}
function attach(actors,frames,sensors=[],points=[]){
 const w={stats:{},dispose(){this.done=true}};
 D.attach(w,{actors:actors.slice(),sensors:sensors.slice(),points:points.slice()},T);
 w.bindReplay({frames});
 return w
}
function pos(actor){return actor.meshes[0].position}
assert(D.isMover({classname:'func_door'}));assert(!D.isMover({classname:'func_door',dmg:'-10000'}));
assert(!D.isMover({classname:'trigger_teleport'}));assert(D.isSensor({classname:'trigger_once',target:'go'}));
const drop=actor('func_door',{angles:'90 0 0',speed:'80',wait:'.5',lip:'4'});
const frames=[frame(0,0,0,10,{onground:false,vz:-160}),frame(.05,35),frame(.06,36,0,2,{onground:false,vz:250}),frame(1.8,500),frame(2,33)];
const w=attach([drop],frames);
assert.equal(w.stats.dynamicActive,1);assert.equal(w.stats.dynamicTotal,1);
w.update(.01);near(pos(drop).z,0);w.update(.25);near(pos(drop).z,-16);
w.update(.70);near(pos(drop).z,-28);w.update(1);near(pos(drop).z,-20);
w.update(1.4);near(pos(drop).z,0);w.update(2.25);near(pos(drop).z,-20);
w.update(.25);near(pos(drop).z,-16);w.update(.25);near(pos(drop).z,-16);
w.setDynamicEnabled(false);near(pos(drop).z,0);w.update(.70);near(pos(drop).z,0);
w.setDynamicEnabled(true);near(pos(drop).z,-28);
assert(drop.meshes[1].matrixWorld.equals(drop.meshes[0].matrixWorld));
w.bindReplay({frames:[frame(0,500)]});near(pos(drop).z,0);assert.equal(w.stats.dynamicActive,0);w.dispose();
const door=actor('func_door',{targetname:'exit',angles:'0 90 0',lip:'8',speed:80,wait:-1});
const target=actor('trigger_once',{target:'chain',delay:.15});
const relay={classname:'trigger_relay',targetname:'chain',target:'exit',delay:.1};
const rotate=actor('func_rotating',{spawnflags:1,speed:90},[-8,-8,-8],[8,8,8],[50,5,10]);
const elevator=actor('func_plat',{height:64,speed:64,wait:1},[-24,-24,48],[24,24,64]);
const swing=actor('func_door_rotating',{targetname:'exit',distance:90,speed:90,wait:-1},[-24,-24,48],[24,24,64],[2,4,6]);
const train=actor('func_train',{target:'one',speed:64},[-8,-8,-8],[8,8,8]);
const corners=[{classname:'path_corner',targetname:'one',origin:'10 10 10',target:'two'},
 {classname:'path_corner',targetname:'two',origin:'74 10 10',target:'one',wait:1}];
const sound={classname:'ambient_generic',message:'water/near.wav',origin:'1 2 3',spawnflags:16,targetname:'exit',health:8};
const room=attach([door,rotate,elevator,train,swing],[frame(0),frame(.2)], [target],[relay,...corners,sound,
 {...sound,message:'../bad.wav'},{...sound,message:'water/bg.wav',spawnflags:1,targetname:''}]);
assert.equal(room.stats.dynamicActive,5);assert.equal(room.ambient.length,2);assert.equal(room.stats.ambientTotal,2);
assert.deepEqual(room.ambient[0].starts,[.25]);assert.deepEqual(room.ambient[1].starts,[0]);
near(pos(elevator).z,-64);room.update(.2);near(pos(door).y,0);
room.update(.5);near(pos(door).y,20);near(pos(elevator).z,-32);near(pos(train).x,42);
room.update(1);near(pos(door).y,40);near(pos(elevator).z,0);near(rotate.meshes[0].rotation.z,Math.PI/2);
const point=new T.Vector3(51,5,10).applyMatrix4(rotate.meshes[0].matrixWorld);
near(point.x,50);near(point.y,6);
room.update(1.25);near(swing.meshes[0].rotation.z,Math.PI/2);near(pos(train).x,74);
room.update(2.5);near(pos(elevator).z,-32);near(pos(train).x,42);room.update(3.5);near(pos(train).x,42);
room.update(3);near(pos(elevator).z,-64);room.update(.5);near(pos(elevator).z,-32);
room.setDynamicEnabled(false);near(pos(train).x,0);near(pos(door).y,0);near(rotate.meshes[0].rotation.z,0);
room.dispose();room.dispose();
const track=actor('func_train',{target:'orphan',targetname:'inactive'});
const idle=attach([track],[],[],[{classname:'path_corner',origin:'0 0 0',targetname:'orphan'}]);
idle.update(8);assert.equal(idle.stats.dynamicActive,0);near(pos(track).x,0);idle.dispose();
// Synthetic one-second PCM and a transparent Web Audio clock.
function wav(seconds=1){
 const length=8000*seconds,b=Buffer.alloc(44+length,128);b.fill(0,0,44);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);
 b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(8000,28);b.writeUInt16LE(1,32);b.writeUInt16LE(8,34);
 b.write('data',36);b.writeUInt32LE(length,40);return b
}
assert.equal(Audio.pcm(wav(13)),null);assert(Audio.pcm(wav(13),true));assert.equal(Audio.pcm(wav(601),true),null);
const started=[];
global.AudioContext=class{
 constructor(){this.destination={};this.state='running';this.currentTime=0}
 createBuffer(_,size){return {getChannelData:()=>new Float32Array(size)}}
 createGain(){return {connect(){},disconnect(){},gain:{setTargetAtTime(x){this.value=x}}}}
 createBufferSource(){return {connect(gain){this.output=gain},disconnect(){},playbackRate:{},
  start(when,offset){this.offset=offset;started.push(this)},stop(){this.stopped=true}}}
 async close(){}
};
const bg={name:'loops/water.wav',origin:[0,0,53],volume:1,pitch:100,range:100,loop:true,starts:[0,2,3]};
const map={stats:{},ambient:[bg,{...bg,name:'missing.wav'}]};
const run={duration:5,sounds:[],frames:[frame(0),frame(.5),frame(1,400),frame(1.5,400),frame(1.6),frame(3),frame(5)]};
assert(Audio.sampleNames(run,map).includes(bg.name));
let message='';const audio=Audio.create({onStatus:s=>message=s});
audio.load(run,{},map);audio.setSamples([{name:bg.name,bytes:wav()}]);
assert.equal(map.stats.ambientLoaded,1);assert.deepEqual(map.stats.ambientMissing,['missing.wav']);
assert.match(message,/环境音 1\/2/);
audio.play(.33);audio.tick(.33);assert.equal(started.length,1);near(started[0].offset,.33);
assert.equal(started[0].loop,true);audio.tick(.38);assert.equal(started.length,1);
audio.tick(1);assert(started[0].stopped);assert.equal(started.length,1);
audio.tick(1.7);near(started.at(-1).offset,.7);audio.setVolume(0);assert(started.at(-1).stopped);
audio.setVolume(70);audio.tick(1.8);near(started.at(-1).offset,.8);
audio.tick(2.1);assert(started.at(-1).stopped);const count=started.length;
audio.tick(2.2);assert.equal(started.length,count);audio.tick(3.16,2);near(started.at(-1).offset,.16);near(started.at(-1).playbackRate.value,2);
audio.pause();assert(started.at(-1).stopped);audio.play(.31);audio.tick(.31);near(started.at(-1).offset,.31);
audio.changeMap(null);assert(started.at(-1).stopped);
audio.changeMap({stats:{},ambient:[{...bg,loop:false,starts:[.2]}]});
audio.play(.36);audio.tick(.36);near(started.at(-1).offset,.16);assert.equal(started.at(-1).loop,false);
audio.tick(1.6);assert(started.at(-1).stopped);
audio.load({...run,sounds:[{name:bg.name,t:4.5,volume:1}]},{},map);audio.setSamples([{name:bg.name,bytes:wav()}]);
const before=started.length;audio.play(.25);audio.tick(.26);assert.equal(started.length,before,'map loop must not duplicate a DEM cue');
audio.dispose();delete global.AudioContext;
for(const arg of process.argv.slice(2)){
 const files=fs.readdirSync(arg);
 for(const name of files.filter(f=>f.toLowerCase().endsWith('.bsp'))){
  const map=name.slice(0,-4),demo=files.find(n=>n.startsWith(map+'_')&&n.endsWith('.dem'));
  if(!demo)continue;
  const bytes=fs.readFileSync(path.join(arg,name)),r=Dem.parse(fs.readFileSync(path.join(arg,demo)));
  if(r.mapCRC&&r.mapCRC!==Dem.bspCRC(bytes))continue;
  const world=BSP.load(bytes);world.bindReplay(r);const st=world.stats;
  console.log(name,st.dynamicActive+'/'+st.dynamicTotal,'ambient',st.ambientTotal);
  const active=world.group.children.filter(m=>m.userData.dynamic);
  for(let t of [.1,1.5,2.5,10.5,r.duration*.85]){
   world.update(t);const initial=active.map(m=>m.matrixWorld.clone());
   world.update(t+10);world.update(t);
   assert(active.every((m,i)=>initial[i].equals(m.matrixWorld)))
  }
  if(map==='cd_bhop'&&demo.includes('L377_0147.65')){
   assert(st.dynamicActive>115);const piece=active.find(m=>m.userData.brushModel===1);
   world.update(2.48);near(piece.position.z,-29.8125);world.update(2.91);near(piece.position.z,-73)
  }
  if(map==='qcg_arid'&&demo.includes('topoviygus_2238.55')){
   assert.equal(st.ambientTotal,2);near(world.ambient[1].starts[0],2.08984375)
  }
  world.dispose()
 }
}
console.log('机关与环境音通过 · 落板、旋转轴心、延迟触发、路径平台、升降与回看、静音及环境声重定位');
