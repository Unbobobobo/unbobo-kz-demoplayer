'use strict';
const assert=require('node:assert/strict');
const Tideway=require('../src/example.js'),Motion=require('../src/motion.js'),Link=require('../src/link.js');
const Review=require('../src/jump-review.js');
const r=Tideway.replay(),a=Motion.analyze(r);
const near=(x,y,tolerance=1e-7)=>assert(Math.abs(x-y)<tolerance,`${x} differs from ${y}`);
assert.equal(r.example,true);
assert.equal(Tideway.pads.length,17);
assert.equal(a.jumps.length,16);
assert.deepEqual(a.cuts,[]);
assert(a.peak>300);
assert.equal(r.frames.at(-1).t,r.duration);
for(const [i,f]of r.frames.entries()){
  assert.equal(f.number,i);
  assert.equal(f.t,i/100);
  assert([f.x,f.y,f.z,f.pitch,f.yaw,f.vx,f.vy,f.vz].every(Number.isFinite));
  near(f.ox,f.x);near(f.oy,f.y);near(f.oz+f.viewHeight,f.z);
  if(f.onground){near(Motion.speed(f),250);near(f.vz,0)}
  if(!i)continue;
  const prev=r.frames[i-1],dt=f.t-prev.t;
  if(prev.onground&&f.onground)near(Math.hypot(f.ox-prev.ox,f.oy-prev.oy)/dt,250);
  // Actual position increments agree with the displayed velocity vectors.
  near((f.ox-prev.ox)/dt,(f.vx+prev.vx)/2,.04);
  near((f.oy-prev.oy)/dt,(f.vy+prev.vy)/2,.04);
}
for(const [i,jump] of a.jumps.entries()){
  const detail=Review.inspect(r,a,i);
  assert(detail.strafeCount>=4&&detail.segments.some(s=>s.key==='A')&&detail.segments.some(s=>s.key==='D'));
  assert(detail.sync>0);
  near(jump.speed,250);near(jump.landSpeed,250);
  assert(Motion.speed(Motion.sample(r,(jump.start+jump.end)/2))>250);
  for(const [t,pad] of [[jump.start,i],[jump.end,i+1]]){
    const f=Motion.sample(r,t),[x,y,z]=Tideway.pads[pad];
    assert(f.onground);
    assert(Math.hypot(f.ox-x,f.oy-y)<64);
    near(f.oz-36,z);
  }
}
const project=Tideway.project(),linked=Link.create(project,r,{time:2.34});
assert.equal(linked.stats.views,3);
assert.equal(linked.stats.segments,1);
assert.equal(JSON.parse(linked.text).source,JSON.parse(project).source);
// A second run is retimed for comparison in the player. No samples are shared.
const other=Tideway.replay();other.frames[0].vx=0;
near(Motion.speed(r.frames[0]),250);
console.log('内置路线通过 · 17 个跳台、16 次跳跃、地面 250 u/s、空中加速、逐帧位移和 UKS 三视图');
