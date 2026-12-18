'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../src/motion.js'),D=require('../src/dem.js'),Link=require('../src/link.js');
assert.equal(globalThis.Motion,M);
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b);
const frame=(t,x,z,vz,onground,props={})=>({t,x,y:0,z,pitch:2,yaw:0,roll:0,vx:100,vy:0,vz,onground,buttons:0,section:0,...props});
const f=[frame(0,0,53,0,true,{yaw:359}),frame(.1,10,65,230,false,{yaw:1,buttons:2}),
  frame(.3,30,85,30,false),frame(.45,45,82,-50,false),frame(.6,60,69,0,true,{vx:120}),
  frame(.7,70,68,-6,false),frame(.8,80,56,-100,false),frame(.9,90,53,0,true)];
const r={map:'=HYPERLINK()',frames:f,duration:.9};
const result=M.analyze(r);
assert.deepEqual(result.jumps,[{start:0,end:.6,speed:100,landSpeed:120,distance:60,height:16}]);
assert.deepEqual(result.cuts,[]);assert.equal(result.peak,120);near(result.avg,100+2.5/.9);
assert.equal(M.speed({vx:-3,vy:4,vz:15}),5);
for(const [t,k]of [[-1,0],[0,0],[.09,0],[.1,1],[.1001,1],[.5,3],[.8,6],[1,7]])assert.equal(M.index(r,t),k);
const mid=M.sample(r,.05);
near(mid.x,5);near(mid.z,59);near(mid.yaw%360,0);near(mid.vz,115);assert.equal(mid.buttons,0);
assert.equal(M.sample(r,.1).buttons,2);
assert.deepEqual(M.sample(r,8),f.at(-1));assert.deepEqual(M.sample(r,-1),f[0]);
const reversed=M.sample({frames:[{...f[0],yaw:-178},{...f[1],yaw:178}]},.05);
near(reversed.yaw,-180);
assert.equal(M.sample({frames:[]},1),null);assert.equal(M.index({frames:[]},1),-1);
assert.deepEqual(M.analyze({frames:[]}),{jumps:[],cuts:[],peak:0,avg:0});
for(const override of [{section:1},{cut:true},{x:3000},{t:.8}]){
  const a=[f[0],f[1],{...f[2],...override}];
  assert.equal(Link.isBreak(a[1],a[2]),true);
  const s={frames:a};
  const {cuts,jumps}=M.analyze(s);assert.deepEqual(cuts,[2]);assert.equal(jumps.length,0);
  assert.deepEqual(M.sample(s,.2),a[1]);assert.deepEqual(M.sample(s,a[2].t),a[2]);
}
const align={frames:[frame(0,0,53,0,true,{ox:0,oy:0,oz:36,viewHeight:17}),
  frame(.1,3,69,130,false),frame(.2,6,75,-30,false),
  frame(.3,9,34,0,true,{ox:9,oy:12,oz:18,viewHeight:12,buttons:4})]};
assert.equal(M.analyze(align).jumps[0].height,0);
assert.equal(M.analyze(align).jumps[0].distance,15);
assert.equal(M.analyze({frames:f.slice(1)}).jumps.length,0); // began in flight
assert.equal(M.analyze({frames:f.slice(0,3)}).jumps.length,0); // ended in flight
const hops={frames:[frame(0,0,0,0,true),frame(.03,3,4,210,false),frame(.18,18,17,10,false),
  frame(.31,31,5,-200,false),frame(.35,35,5,200,false,{buttons:2}),frame(.5,50,18,-20,false),frame(.69,69,0,0,true)]};
const jumps=M.analyze(hops).jumps;
assert.equal(jumps.length,2);near(jumps[0].end,.33);assert.equal(jumps[0].end,jumps[1].start);
near(jumps[0].distance+jumps[1].distance,69);
const text=M.csv(r);assert.ok(text.startsWith('\ufeff序号,'));assert.ok(text.includes('1,0.000,0.600,0.600,100.00,120.00,60.00,16.00\r\n'));
assert.ok(!text.includes('HYPERLINK'));
const hostile=M.csv(r,{jumps:[{start:'=1+1',end:3,speed:'@SUM(A1:A3)',distance:'++\r\nhidden',landSpeed:NaN,height:-5}]});
assert.ok(!/[=@]|hidden|NaN/.test(hostile));assert.ok(hostile.endsWith(',-5.00\r\n'));
console.log('运动分析通过 · 落差与走落、连跳接地、按时间加权的速度、视角短弧、逐帧定位、断点、CSV');
for(const item of process.argv.slice(2)){
  const files=fs.statSync(item).isDirectory()?fs.readdirSync(item).filter(n=>/\.dem$/i.test(n)).map(n=>path.join(item,n)):[item];
  for(const file of files){
    const demo=D.parse(fs.readFileSync(file)),a=M.analyze(demo),times=a.cuts.map(k=>demo.frames[k].t);
    for(const j of a.jumps){
      assert.ok(j.start>=0&&j.end<=demo.duration&&j.end>j.start);
      assert.ok(Object.values(j).every(Number.isFinite)&&!times.some(t=>t>j.start&&t<=j.end));
    }
    assert.ok(a.avg>=0&&a.avg<=a.peak+1e-6);
    if(demo.map==='kz_ea_highblock'&&demo.mapCRC===0x0947711c&&demo.frames.length===17234){
      assert.deepEqual(a.cuts,[9,17126]);assert.equal(a.jumps.length,130);near(a.peak,810.5137356);
    }
    console.log(demo.map,a.jumps.length+' jumps',a.cuts.length+' cuts','peak',a.peak.toFixed(2),'avg',a.avg.toFixed(2));
  }
}
