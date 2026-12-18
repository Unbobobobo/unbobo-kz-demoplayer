// node qa/compare.test.cjs [main.dem comparison.dem]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../src/compare.js'),M=require('../src/motion.js'),D=require('../src/dem.js');
const Review=require('../src/jump-review.js'),Tideway=require('../src/example.js');
const near=(x,y,eps=1e-7)=>assert(Number.isFinite(x)&&Math.abs(x-y)<eps,x+' differs from '+y);
function line({dt=.01,duration=2,speed=240,delay=0,reverse=false,y=0,z=36}={}){
 const frames=Array.from({length:Math.round(duration/dt)+1},(_,i)=>{
  const t=i*dt;
  return {t:t+delay,x:speed*(reverse?duration-t:t),y,z,vx:speed*(reverse?-1:1),vy:0,vz:0,section:0}
 });
 return {map:'kz_sample',mapCRC:15,frames,duration:frames.at(-1).t}
}
const a=line(),b=line({speed:200,delay:.35,y:2,duration:2.4,dt:.02});
const aa={cuts:[],jumps:[{start:.2,end:.7},{start:1,end:1.8}]};
const matcher=C.createMatcher(a,b,aa);
for(const t of [.01,.213,.6,1,1.25,1.875,2]){
 const q=matcher.match(t);assert(q.ok);near(q.otherTime,.35+t*1.2);near(q.offset,.35+t*.2);near(q.distance,2)
}
const result=matcher.report();assert.equal(result.matched,2);assert.equal(result.total,2);
for(const row of result.rows){near(row.duration,.8);near(row.otherDuration,.96);near(row.delta,-.16);near(row.distance,2)}
assert(C.sameMap(a,{...b,map:'KZ_SAMPLE'}));assert(C.sameMap(a,{...b,mapCRC:0}));
for(const other of [{...b,map:'de_other'},{...b,mapCRC:14},{...b,frames:[]},null]){
 const invalid=C.createMatcher(a,other);assert.equal(invalid.match(.6).reason,'different');assert.equal(invalid.report().total,0)
}
// Heading matters, even on the very first frame of low-frequency footage.
for(const t of [0,.107,1,1.985,2]){
 const f=C.createMatcher(line({dt:.1}),line({reverse:true,dt:.1})).match(t);
 assert.equal(f.reason,'far')
}
for(const off of [line({y:49}),line({z:69})])assert.equal(C.createMatcher(a,off).match(1).reason,'far');
assert.equal(C.createMatcher(line({speed:0}),a).match(1).reason,'sparse');
assert.equal(C.createMatcher(a,line({speed:0})).match(1).ok,false);
const repeat={...a,frames:[...a.frames,...a.frames.map(f=>({...f,t:f.t+2.5,section:1}))],duration:4.5};
assert.equal(C.createMatcher(a,repeat).match(.63).reason,'ambiguous');
// No interpolation across a cut, and no valid duration for a segment that
// has an endpoint in another continuous section of either recording.
const cut=line();for(const f of cut.frames.slice(71))f.section=1;
const broken=C.createMatcher(cut,a,{...aa,cuts:[71]});
assert.equal(broken.match(.705).reason,'gap');
for(const gaps of [broken.report(),C.createMatcher(a,cut,aa).report()]){
 assert.equal(gaps.matched,1);assert.equal(gaps.rows[0].reason,'gap');assert.equal(gaps.rows[0].delta,undefined);
 const out=C.csv(gaps);assert(out.startsWith('\ufeff跳段,'));assert(out.endsWith('\r\n'));assert.doesNotMatch(out,/NaN|Infinity|undefined/);
 const table=out.trim().split('\r\n').map(s=>s.split(','));
 assert.equal(table.length,3);assert(table.every(row=>row.length===10));assert.equal(table[1][9],'当前位置位于录像断点');
 assert.deepEqual(table[1].slice(4,9),['','','','','']);assert.equal(table[2][9],'已匹配')
}
const detour=line();for(const f of detour.frames)f.y=f.t>.2&&f.t<1?120*Math.sin((f.t-.2)/.8*Math.PI)**2:0;
assert.equal(C.createMatcher(a,detour,aa).report().rows[0].reason,'detour');
// Duck transitions change the observed hull's origin, not the floor.
const duck=line();for(const f of duck.frames)Object.assign(f,{ox:f.x,oy:0,oz:18,viewHeight:12});
near(C.createMatcher(a,duck).match(1.11).distance,0);
const env={Motion:M};vm.runInNewContext(fs.readFileSync(require.resolve('../src/compare.js'),'utf8'),env);
assert.equal(env.UKDCompare.csv(env.UKDCompare.createMatcher(a,b,aa).report()),C.csv(result));
const sample=Tideway.replay(),sa=M.analyze(sample),clone=structuredClone(sample);
const identity=C.createMatcher(sample,clone),self=identity.report();
assert.equal(self.matched,16);assert(self.rows.every(row=>row.delta===0&&row.distance===0));
for(const t of [.103,.195,1.03,1.722,5.63,7.135,13.29]){
 const point=identity.match(t);assert(point.ok);assert.equal(point.offset,0);assert.equal(point.distance,0);
}
const turn=line();
for(const [i,f] of turn.frames.entries()){f.buttons=512;f.yaw=i<=35?i:70-i}
const detail=Review.inspect(turn,{cuts:[],jumps:[{start:.2,end:.5,speed:240,landSpeed:240,distance:72,height:0}]},0);
near(detail.oppositeTime,.15);near(detail.longestOpposite.start,.35);near(detail.longestOpposite.end,.5);
assert(detail.curve.some(q=>q.kind==='opposite'));assert(detail.curve.some(q=>q.kind==='same'));
near(detail.path.length,72);near(detail.path.straightness,100);
assert.equal(M.pathMetrics(cut,.65,.9),null);
const curve=line();for(const f of curve.frames)f.y=40*Math.sin(f.t*Math.PI);
const path=M.pathMetrics(curve,.203,1.705);assert(path.length>path.direct&&path.straightness<100);
const skew=structuredClone(sample);
for(const f of skew.frames){f.t*=1.06;f.y=f.oy+=23*Math.sin(3*f.t)}skew.duration*=1.06;
assert.equal(C.createMatcher(sample,skew).report().matched,16);
for(const [i,j] of sa.jumps.entries()){
 const detail=Review.inspect(sample,sa,i),path=detail.path;
 assert(detail.curve.length&&detail.curve.every(p=>Number.isFinite(p.v)&&p.end>p.t));
 assert(path.length>=path.direct-1e-6&&path.straightness>0&&path.straightness<=100);
 if(detail.longestOpposite)assert(detail.longestOpposite.duration<=detail.oppositeTime+1e-6)
}
if(process.argv.length>2){
 assert.equal(process.argv.length,4,'请提供同图主录像和对比录像。');
 const [main,other]=process.argv.slice(2).map(file=>D.parse(fs.readFileSync(file)));
 const compare=C.createMatcher(main,other),report=compare.report();
 assert.equal(report.total,M.analyze(main).jumps.length);assert(report.matched>0);
 if(main.map==='kz_skyline'&&main.mapCRC===4112737504&&main.frames.length===8655&&other.frames.length===8466){
  assert.equal(report.total,48);assert.equal(report.matched,42);
  assert.deepEqual(report.rows.filter(row=>!row.ok).map(row=>[row.index,row.reason]),
   [[14,'sparse'],[25,'sparse'],[28,'sparse'],[43,'sparse'],[46,'far'],[47,'far']]);
  const self=C.createMatcher(main,structuredClone(main)).report();
  assert(self.matched>=40);for(const row of self.rows)if(row.ok){assert.equal(row.delta,0);assert.equal(row.distance,0)}
  const point=compare.match(45.9);near(point.otherTime,46.05,.001);near(point.distance,1.30679,.0001)
 }
 console.log(main.map,report.matched,'/',report.total)
}
console.log('同点对齐、反向与重复经过、断点、偏离、路长与分段 CSV 通过');
