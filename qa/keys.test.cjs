// node qa/keys.test.cjs [optional local POV.dem ...]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const Dem=require('../src/dem.js'),Motion=require('../src/motion.js');
const J=2,C=4,W=8,D=1024,MJ=1<<16;

// A directory-less protocol 5 stream keeps the boundaries of short fixtures
// explicit. Type 3 commands occur before the POV packet with the same number.
function record(type,n,body=Buffer.alloc(0),time=n/100){
  const h=Buffer.alloc(9);
  h[0]=type;h.writeFloatLE(time,1);h.writeUInt32LE(n,5);
  return Buffer.concat([h,body]);
}
function command(n,text,time){
  const body=Buffer.alloc(64);
  body.write(text,'ascii');
  return record(3,n,body,time);
}
function packet(n,buttons=0,{air=false,lift=0,vz=0,x=0}={}){
  const body=Buffer.alloc(468);
  body.writeFloatLE(x,4);body.writeFloatLE(53+lift,12);
  body.writeInt32LE(air?0:1,84);body.writeFloatLE(vz,100);
  body.writeFloatLE(36+lift,112);body.writeFloatLE(17,124);
  body.writeUInt16LE(buttons,266);
  return record(1,n,body);
}
function stream(...records){
  const h=Buffer.alloc(544);
  h.write('HLDEMO');h.writeUInt32LE(5,8);h.writeUInt32LE(48,12);
  h.write('keys_test',16);h.write('cstrike',276);
  return Buffer.concat([h,...records]);
}
function review(...records){
  const demo=Dem.parse(stream(...records));
  const original=structuredClone(demo),analysis=Motion.analyze(demo);
  const track=Motion.keyTrack(demo);
  const state=(i,infer,since)=>Motion.keyState(demo,track,i,infer,since);
  const check=()=>{
    assert.deepEqual(demo,original);
    assert.deepEqual(Motion.analyze(demo),analysis);
  };
  return {demo,track,state,check};
}
const pair=(n,key='')=>[command(n,'+duck'+key),command(n,'-duck'+key)];
const airborne={air:true,lift:18,vz:-8};
const pulse=(edges)=>review(...edges,packet(0),packet(1,W|D|C),packet(2,0,airborne));
function noMJ(test){
  assert.ok(!test.track.some(Boolean));
  for(const [i,f] of test.demo.frames.entries())for(const infer of [false,true])
    assert.deepEqual(test.state(i,infer),{held:f.buttons,recent:0,inferred:false});
  test.check();
}

for(const key of [' 240',' MWHEELUP',' mwheelup']){
  const test=pulse(pair(0,key));
  assert.equal(test.demo.frames[0].duckPulse,'wheelUp');
  assert.deepEqual([...test.track],[0,1,0]);
  assert.deepEqual(test.state(1),{held:W|D|MJ,recent:0,inferred:false});
  assert.deepEqual(test.state(1,true),test.state(1));
  assert.equal(test.state(2,false,0).recent,MJ);
  assert.equal(test.state(2,false,.015).recent,0);
  assert.equal(test.state(2).recent,0);
  assert.equal(test.state(0).held,0);
  test.check();
}
// A bind, another device, a mismatched edge or a compound command cannot
// prove a wheel-up pulse, even with the expected movement on the next frame.
for(const edges of [
  [],pair(0),pair(0,' 133'),pair(0,' 239'),pair(0,' MWHEELDOWN'),
  [command(0,'bind MWHEELUP +duck')],[command(0,'+duck 240')],
  [command(0,'+duck 240;echo ignored'),command(0,'-duck 240')],
  [command(0,'+duck 240'),command(0,'-duck 240;echo ignored')],
  [command(0,'+duck 240'),command(0,'-duck')],
  [...pair(0,' 240'),command(0,'+duck 133')],
  [command(0,'+duck 240'),...pair(0,' 239'),command(0,'-duck 240')],
  [command(0,'-duck 240'),command(0,'+duck 240')],
  [command(0,'+duck 240'),command(1,'-duck 240',0)],
  [command(0,'+duck 240'),command(0,'-duck 240',.001)],
  pair(1,' 240')
])noMJ(pulse(edges));
const up=pair(0,' 240');
noMJ(review(...up,packet(0),packet(1,C),packet(2,C),packet(3)));
noMJ(review(...up,packet(0),packet(1),packet(2)));
noMJ(review(...up,packet(0),packet(1,C))); // missing release
noMJ(review(...up,packet(0),packet(2,C),packet(3))); // missing sample
noMJ(review(...up,packet(0),record(5,0),packet(1,C),packet(2)));
noMJ(review(packet(0),up[0],record(5,0),up[1],packet(0),packet(1,C),packet(2)));
noMJ(review(...up,packet(0),packet(1,C),packet(2,0,{x:400})));
assert.throws(()=>Dem.parse(stream(packet(0),packet(1),up[0].subarray(0,-1))),/不完整/);

function burst({key='',release=airborne,bits=C,tail=[]}={}){
  return review(...pair(0,key),packet(0),packet(1,bits),...pair(2,key),
    packet(2,0,release),packet(3,C,airborne),packet(4,0,airborne),...tail);
}
const inferred=burst({tail:[packet(5,C),packet(6)]});
assert.deepEqual([...inferred.track],[0,2,0,2,0,0,0]);
for(const i of [1,3]){
  assert.deepEqual(inferred.state(i),{held:C,recent:0,inferred:false});
  assert.deepEqual(inferred.state(i,true),{held:MJ,recent:0,inferred:true});
}
assert.deepEqual(inferred.state(2,true,0),{held:0,recent:MJ,inferred:true});
assert.deepEqual(inferred.state(2,false,0),{held:0,recent:0,inferred:false});
assert.equal(inferred.state(5,true,0).recent,0); // a new C cancels the MJ echo
assert.equal(inferred.state(6,true,0).recent,0);
inferred.check();
for(const key of [' 133',' 239',' MWHEELDOWN'])noMJ(burst({key}));
for(const release of [{},{...airborne,lift:5},{...airborne,vz:260},{lift:18}])
  noMJ(burst({release}));
noMJ(burst({bits:J|C}));
noMJ(review(...pair(0),packet(0),packet(1,C),packet(2,0,airborne),
  record(5,2),...pair(3),packet(3),packet(4,C),packet(5)));
const jump=review(packet(0,W|J),packet(1,D),packet(2,D,{x:200}),packet(3,J));
assert.deepEqual(jump.state(1,false,0),{held:D,recent:J,inferred:false});
assert.equal(jump.state(2,false,0).recent,0);
assert.equal(jump.state(3,false,0).recent,0);
assert.equal(jump.state(1).recent,0);
jump.check();
console.log('按键回放通过 · 上滚键码、无键码推测开关、长蹲、断点、余辉与逐帧原始输入');

for(const filename of process.argv.slice(2)){
  const demo=Dem.parse(fs.readFileSync(filename)),frames=demo.frames,track=Motion.keyTrack(demo);
  let confirmed=0,estimated=0;
  for(const [i,f] of frames.entries()){
    const strict=Motion.keyState(demo,track,i),opt=Motion.keyState(demo,track,i,true);
    if(strict.held&MJ){confirmed++;assert.equal(frames[i-1].duckPulse,'wheelUp')}
    if(opt.inferred){estimated++;assert.equal(frames[i-1].duckPulse,'unkeyed')}
    for(const {held} of [strict,opt])assert.equal(held&MJ?(held&~MJ)|C:held,f.buttons);
  }
  if(demo.map==='kz_ea_highblock'&&demo.mapCRC===0x0947711c&&frames.length===17234){
    assert.equal(confirmed,0);assert.equal(estimated,53);
    assert.equal(track[436],2);assert.equal(track[360],0);
  }
  console.log(demo.map,frames.length,'frames',confirmed,'wheel-up',estimated,'estimated');
}
