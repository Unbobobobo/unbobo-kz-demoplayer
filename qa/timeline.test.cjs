// Run with Node. Pass an optional POV .dem to check discontinuities on disk.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../src/timeline.js'),Motion=require('../src/motion.js');
const near=(x,y,tol=1e-8)=>assert(Math.abs(x-y)<tol,x+' != '+y);
const full=T.windowAt(60,0,60);
assert.deepEqual(full,{start:0,end:60});
assert.deepEqual(T.windowAt(60,-100,1),{start:0,end:1});
assert.deepEqual(T.windowAt(60,58,5),{start:55,end:60});
assert.deepEqual(T.windowAt(.075,0,1),{start:0,end:.075});
assert.deepEqual(T.windowAt(60,.3,.05),{start:.3,end:.5});
for(const duration of [.105,.2,.23,12,133.425,86400]){
  const whole=T.windowAt(duration,0,duration);
  for(const anchor of [0,.01,.1,.5,.837,1]){
    let r=whole;
    for(let i=0;i<20;i++){
      const q=T.zoomAt(duration,r,.5,anchor);
      near(T.at(q,anchor),T.at(r,anchor));assert(q.start>=0&&q.end<=duration&&q.end>q.start);
      r=q;
    }
    near(r.end-r.start,Math.min(.2,duration));
    const expanded=T.zoomAt(duration,r,1e6,anchor);
    near(expanded.start,0);near(expanded.end,duration);
    for(const span of [whole,r]){
      const {marks,step}=T.ticks(span,950);
      assert(marks.every((t,k)=>t>=span.start&&t<span.end&&(!k||t>marks[k-1])));
      assert(marks.length<=11);
      if(span.end-span.start<=.21)assert(step<.05);
    }
  }
}
const sample=(t,v)=>({t,vx:v,vy:0,x:0,y:0,z:0,section:0});
const frames=[sample(0,70),sample(.1,250),sample(.2,257),sample(.3,248),sample(.4,253),
              sample(.5,700),sample(.6,350),sample(.7,230),sample(.8,250),sample(.9,265),sample(1,270)];
const replay={frames,duration:1},analysis={cuts:[5],peak:700,jumps:[]};
const points=(r,width,shift=0)=>T.series(replay,analysis,r,width,shift);
const feed=points({start:0,end:1},1);
assert.equal(feed.length,2);
assert.deepEqual(feed.map(p=>p.map(v=>v.t)),[[0,.2,.4],[.5,.7,.9,1]]);
assert.deepEqual(points({start:.401,end:.499},500),[],'no line connecting a teleport');
assert.deepEqual(points({start:0,end:.3},500,2),[]);
assert.deepEqual(points({start:.9,end:1},500,-2),[]);
const zoom={start:.1,end:.4},detail=points(zoom,500);
assert.deepEqual(detail.flat().filter(p=>p.t>=zoom.start&&p.t<=zoom.end).map(p=>p.speed),[250,257,248,253]);
const local=T.scaleFor(zoom,[detail],700,true);
assert(local.high>=257&&local.high<300&&local.low<=248&&local.low>240);
assert.deepEqual(T.scaleFor(zoom,[detail],700,false),{low:0,high:700});
const compare=points(zoom,500,.4);
near(compare.flat()[0].t,.1);assert.equal(compare.flat()[0].speed,700);
const both=T.scaleFor(zoom,[detail,compare],700,true);
assert(both.low<=230&&both.high>=700);
assert.deepEqual(T.scaleFor(zoom,[[],[]],700,true),{low:0,high:700});
const flat=T.scaleFor(zoom,[[[{t:.1,speed:0},{t:.4,speed:0}]]],700,true);
assert.equal(flat.low,0);assert(flat.high>flat.low);
const bounds={start:.125,end:.175},edge=T.scaleFor(bounds,[points(bounds,500)],700,true);
assert(edge.low<=251.75&&edge.high>=255.25&&edge.high<260&&edge.low>=248);
const long={duration:7200,frames:Array.from({length:100001},(_,i)=>sample(i*.072,i===50000?613:300+i%4))};
const sampleBand={start:3599.9,end:3600.1};
let visited=0;
const proxy=new Proxy(long.frames,{get(target,key){if(typeof key==='string'&&/^\d+$/.test(key))visited++;return target[key]}});
const nearPeak=T.series({...long,frames:proxy},{cuts:[]},sampleBand,1000);
assert(nearPeak[0].some(p=>p.speed===613));assert(visited<100,'zoom must not rescan the whole recording');
const wide=T.series(long,{cuts:[]},{start:0,end:7200},1000);
assert(wide[0].length<=4004);assert(wide[0].some(p=>p.speed===613));
for(const file of process.argv.slice(2)){
  const r=require('../src/dem.js').parse(fs.readFileSync(file)),a=Motion.analyze(r);
  const paths=T.series(r,a,{start:0,end:r.duration},1000);
  assert.equal(paths.length,a.cuts.length+1);
  for(const [n,i] of a.cuts.entries()){
    near(paths[n].at(-1).t,r.frames[i-1].t);
    near(paths[n+1][0].t,r.frames[i].t);
  }
  for(const jump of a.jumps){
    const range=T.windowAt(r.duration,jump.start-.2,jump.end-jump.start+.4);
    const track=T.series(r,a,range,980);
    const axis=T.scaleFor(range,[track],a.peak,true);
    for(const p of track.flat())if(p.t>=range.start&&p.t<=range.end)assert(p.speed>=axis.low&&p.speed<=axis.high);
  }
  console.log('录像时间轴',r.map,r.frames.length,'帧',a.cuts.length,'处断点',a.jumps.length,'段复盘');
}
console.log('时间轴通过 · 锚点缩放、毫秒刻度、边界平移、原帧极值、断点分段、局部双轨量程与长录像索引');
