// Run node qa/dem.test.cjs [directory of optional local recordings or a .dem file]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const Dem=require('../src/dem.js');
assert.equal(globalThis.Dem,Dem);
const rec=(type,t,body=Buffer.alloc(0),index=0)=>{
  const h=Buffer.alloc(9);
  h.writeUInt8(type,0);h.writeFloatLE(t,1);h.writeUInt32LE(index,5);
  return Buffer.concat([h,body]);
};
function packet(t,index,x=50){
  const data=Buffer.alloc(471);
  data.writeFloatLE(111,0); // a separate clock, not the playback timestamp
  const vec=(off,...values)=>values.forEach((v,k)=>data.writeFloatLE(v,off+4*k));
  vec(4,x,30,114,15,358,-.25);
  vec(92,-125,60,12.5,x-1,30,97,0,0,17);
  data.writeInt32LE(index===3?0:1,84);
  data.writeUInt16LE(index===3?0x406:8,266);
  data.writeUInt32LE(3,464);data.write('abc',468,'ascii');
  return rec(1,t,data,index);
}
function file(blocks,withDirectory=true) {
  const h=Buffer.alloc(544);
  h.write('HLDEMO');h.writeUInt32LE(5,8);h.writeUInt32LE(48,12);
  h.write('maps/test_hb.bsp',16);h.write('cstrike',276);h.writeUInt32LE(0xcafe1234,536);
  const dir=Buffer.alloc(4+blocks.length*92);
  dir.writeUInt32LE(blocks.length);
  let offset=h.length;
  for(const [n,part] of blocks.entries()){
    const a=4+n*92;
    dir.writeInt32LE(n===0&&blocks.length>1?0:1,a);
    dir.writeUInt32LE(offset,a+84);dir.writeUInt32LE(part.length,a+88);offset+=part.length;
  }
  if(withDirectory)h.writeUInt32LE(offset,540);
  return Buffer.concat([h,...blocks,...(withDirectory?[dir]:[])]);
}
const loading=Buffer.concat([rec(0,222,Buffer.alloc(468)),rec(5,332),rec(5,0)]);
const command=Buffer.alloc(64);
command.write('globalThis.BAD_DEM_COMMAND = true');
const client=Buffer.alloc(32);client.writeFloatLE(75,28);
const sound=Buffer.alloc(30);sound.writeUInt32LE(6,4);
const custom=Buffer.alloc(8);custom.writeUInt32LE(4);
const gameplay=Buffer.concat([rec(2,6),rec(3,6,command),rec(4,6,client),rec(6,6,Buffer.alloc(84)),rec(7,6,Buffer.alloc(8)),
  rec(8,6,sound),rec(9,6,custom),packet(6,1),packet(6,1,51),packet(6.25,2,58),packet(6.5,3,62),rec(5,6.625)]);
const next=Buffer.concat([rec(2,0),packet(0,1,310),packet(.5,2,311),rec(5,.5)]);
const source=file([loading,gameplay,next]);
for(const input of [source,new Uint8Array(source).buffer,Buffer.concat([Buffer.alloc(13),source]).subarray(13),file([loading,gameplay,next],false)]){
  const out=Dem.parse(input),frames=out.frames;
  assert.equal(out.protocol,5);assert.equal(out.network,48);assert.equal(out.game,'cstrike');
  assert.equal(out.map,'test_hb');assert.equal(out.mapCRC,0xcafe1234);
  assert.equal(out.duration,1.125);assert.equal(out.sections,2);assert.equal(out.duplicates,1);
  assert.deepEqual(frames.map(f=>f.t),[0,.25,.5,.625,1.125]);
  assert.deepEqual(frames.map(f=>f.x),[51,58,62,310,311]);
  assert.deepEqual(frames.map(f=>f.section),[0,0,0,1,1]);
  assert.deepEqual(frames.map(f=>f.fov),[75,75,75,90,90]);
  assert.deepEqual(frames[2],{t:.5,x:62,y:30,z:114,pitch:15,yaw:358,roll:-.25,buttons:0x406,
    vx:-125,vy:60,vz:12.5,ground:0,onground:false,ox:61,oy:30,oz:97,viewHeight:17,fov:75,number:3,section:0});
  assert.equal(globalThis.BAD_DEM_COMMAND,undefined);
}
assert.equal(Dem.parse(file([gameplay])).frames[0].onground,true);
const reject=(input,pattern)=>assert.throws(()=>Dem.parse(input),pattern);
reject('bad',/二进制/);
reject(Buffer.from('HL2DEMO\0'),/Source/);
reject(Buffer.from('PBDEMS2\0'),/Source/);
reject(Buffer.from('bad data'),/文件头/);
reject(source.subarray(0,520),/不完整/);
reject(source.subarray(0,source.length-7),/目录/);
let copy=Buffer.from(source);copy.writeUInt32LE(4,8);reject(copy,/协议 4/);
copy=Buffer.from(source);copy.writeUInt32LE(0xffffffff,540);reject(copy,/目录位置/);
copy=Buffer.from(source);copy.writeUInt32LE(548,copy.readUInt32LE(540)+4+92+84);reject(copy,/分段重叠/);
copy=Buffer.from(source);copy.writeUInt32LE(1025,copy.readUInt32LE(540));reject(copy,/目录/);
copy=Buffer.from(source);copy.writeUInt32LE(47,12);assert.match(Dem.parse(copy).warnings.join(' '),/47/);
reject(file([Buffer.concat([rec(1,0,Buffer.alloc(468)),rec(1,.1,Buffer.alloc(468)),rec(5,.1)])]),/HLTV/);
reject(file([Buffer.concat([packet(10,1),packet(8,2)])]),/时间倒退/);
reject(file([Buffer.concat([packet(0,0),packet(.1,1,NaN)])]),/无效/);
reject(file([rec(255,0)]),/类型/);
reject(file([rec(1,0,Buffer.alloc(467))]),/不完整/);
reject(file([rec(8,0,Buffer.alloc(23))]),/不完整/);
reject(file([rec(9,0,Buffer.from([255,255,255,255]))]),/不完整/);
const incomplete=Dem.parse(file([Buffer.concat([packet(0,1),packet(.5,2)])],false));
assert.equal(incomplete.frames.length,2);
assert.ok(incomplete.warnings.length>=2);
const bsp=Buffer.alloc(136);
bsp.writeUInt32LE(30,0);bsp.writeUInt32LE(124,4);bsp.writeUInt32LE(3,8);
bsp.writeUInt32LE(127,12);bsp.writeUInt32LE(9,16);bsp.write('123456789',127);
assert.equal(Dem.bspCRC(bsp),0x340bc6d9);
bsp[124]=15;assert.equal(Dem.bspCRC(bsp),0x340bc6d9);
bsp[131]++;assert.notEqual(Dem.bspCRC(bsp),0x340bc6d9);
bsp.writeUInt32LE(100,16);assert.throws(()=>Dem.bspCRC(bsp),/越界/);
assert.throws(()=>Dem.bspCRC(Buffer.alloc(122)),/v30/);
console.log('DEM 解析通过 · 全部记录类型、时间与分段、视点、按键、地面状态、速度、BSP 校验、异常输入及 HLTV 拒绝');
for(const item of process.argv.slice(2)){
  const files=fs.statSync(item).isDirectory()?fs.readdirSync(item).filter(n=>/\.dem$/i.test(n)).map(n=>path.join(item,n)):[item];
  for(const name of files){
    const r=Dem.parse(fs.readFileSync(name)),a=r.frames;
    assert.ok(a.length>1&&a[0].t===0&&r.duration>=a.at(-1).t);
    assert.ok(a.every((s,k)=>!k||s.t>a[k-1].t));
    const map=path.join(path.dirname(name),r.map+'.bsp');
    if(r.mapCRC&&fs.existsSync(map))assert.equal(Dem.bspCRC(fs.readFileSync(map)),r.mapCRC);
    if(r.map==='kz_ea_highblock'&&r.mapCRC===0x0947711c&&a.length===17234){
      assert.equal(a[0].x,1165.875);assert.equal(a[0].vx,165.125);
      assert.equal(a[94].buttons,1034);assert.equal(a[94].vz,260.25);
      assert.equal(a[93].onground,true);assert.equal(a[94].onground,false);
      assert.ok(Math.abs(r.duration-172.3597412)<.00001);
    }
    console.log(r.map,r.game,r.protocol,r.network,a.length,r.duration.toFixed(3)+' s');
  }
}
// Optional POV animation evidence is matched by the resource list, local
// entity and exact timestamp/packet number, never by a hard-coded precache ID.
function signonList(index=242,action=12){
  const bits=[],put=(v,n)=>{for(let j=0;j<n;j++)bits.push((v>>>j)&1)};
  put(3,12);
  for(const [kind,name,id,flags] of [[2,'models/v_other.mdl',261,4],[2,'models/v_usp.mdl',index,1],[5,'events/usp.sc',action,1]]){
    put(kind,4);for(const letter of Buffer.from(name+'\0'))put(letter,8);
    put(id,12);put(4096,24);put(flags,3);if(flags&4)put(0,128);put(0,1);
  }
  put(0,1);
  const payload=Buffer.alloc(Math.ceil(bits.length/8)+10);payload[0]=45;payload[9]=43;
  bits.forEach((bit,k)=>payload[10+(k>>>3)]|=bit<<(k&7));
  const header=Buffer.alloc(468);header.writeUInt32LE(payload.length,464);
  return Buffer.concat([rec(0,105,Buffer.concat([header,payload])),rec(5,105)]);
}
function posePacket(t,id,mdl){
  const b=packet(t,id);b.writeInt32LE(mdl,9+432);b.writeInt32LE(1,9+180);return b
}
function animation(t,id,seq){
  const b=Buffer.alloc(8);b.writeInt32LE(seq);return rec(7,t,b,id)
}
function actionCue(t,id,resource,who){
  const b=Buffer.alloc(84);b.writeInt32LE(resource,4);b.writeInt32LE(who,16);return rec(6,t,b,id)
}
const localRun=Buffer.concat([
  animation(5,2,14),posePacket(5,2,242),
  actionCue(5.1,3,12,2),actionCue(5.1,3,13,1),actionCue(5.1,3,12,1),posePacket(5.1,3,242),
  animation(5.2,4,3),posePacket(5.2,4,261),animation(5.3,77,7),animation(5.3,5,23),posePacket(5.3,5,242),
  animation(5.4,6,13),posePacket(5.4,6,242),rec(5,5.5)
]);
const matched=Dem.parse(file([signonList(),localRun]));
assert(matched.viewModelKnown);assert.deepEqual(matched.viewEvents.map(e=>e.sequence),[14,null,13]);
assert.deepEqual(matched.frames.map(f=>f.viewModel),['v_usp','v_usp','','v_usp','v_usp']);
assert.equal(matched.viewEvents[0].t,0);assert.equal(matched.viewEvents.at(-1).t,matched.frames.at(-1).t);
for(const loading of [signonList(720),signonList(261),signonList().subarray(0,492),Buffer.alloc(4)]){
  const fallback=Dem.parse(file([loading,localRun]));
  assert.equal(fallback.frames.length,5);assert.deepEqual(fallback.viewEvents,[])
}
const cross=Dem.parse(file([signonList(),localRun,localRun]));
assert.deepEqual(cross.viewEvents.map(e=>e.section),[0,0,0,1,1,1]);
assert.equal(cross.viewEvents[3].t,cross.frames[5].t);
console.log('个人视角动作通过 · 资源表动态编号、按帧匹配、本机实体过滤、分段时间、未知模型回退');
