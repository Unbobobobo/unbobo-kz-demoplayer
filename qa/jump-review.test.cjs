// Run with Node, optionally followed by the path of a POV .dem recording.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../src/dem.js'),M=require('../src/motion.js'),J=require('../src/jump-review.js');
const Tideway=require('../src/example.js'),A=512,B=1024;
const near=(x,y,eps=1e-8)=>assert(Number.isFinite(x)&&Math.abs(x-y)<eps,x+' differs from '+y);
const f=(t,buttons,yaw,vx,vz=0,ground=false,section=0)=>({
  t,buttons,yaw,vx,vy:0,vz,x:t*100,y:0,z:53,section,onground:ground
});
const check=j=>{
  assert(j&&j.from<=j.start&&j.start<j.end&&j.end<=j.to);
  assert(j.peakTime>=j.start&&j.peakTime<=j.end);
  assert(j.peak>=Math.max(j.speed,j.landSpeed));
  let last=j.start,v=j.speed,dt=0,gain=0,matched=0,turning=0;
  for(const s of j.segments){
    assert(['A','D','AD','—'].includes(s.key));
    near(s.start,last);near(s.speed,v);near(s.duration,s.end-s.start);
    near(s.gain,s.landSpeed-s.speed);
    assert(s.duration>0&&s.matchedTime<=s.turnTime&&s.turnTime<=s.duration+1e-9);
    if(s.turnTime)near(s.sync,100*s.matchedTime/s.turnTime);else assert.equal(s.sync,null);
    if(s.key==='AD'||s.key==='—')assert.equal(s.sync,null);
    last=s.end;v=s.landSpeed;dt+=s.duration;gain+=s.gain;
    matched+=s.matchedTime;turning+=s.turnTime;
  }
  near(last,j.end);near(v,j.landSpeed);near(dt,j.duration);near(gain,j.gain);
  near(j.gain,j.landSpeed-j.speed);near(matched,j.matchedTime);near(turning,j.turnTime);
  if(turning)near(j.sync,100*matched/turning);else assert.equal(j.sync,null);
};
assert.equal(globalThis.JumpReview,J);
const frames=[
  f(0,0,0,260,0,true),f(.10,0,160,240,0,true,1),
  f(.15,A|2,179,250,0,true,1),f(.18,A|4,-179,260,205,false,1),
  f(.25,8,178,245,120,false,1),f(.27,A,177,242,80,false,1),
  f(.31,A|B,178,255,40,false,1),f(.35,B,-176,285,0,false,1),
  f(.39,B,179,274,-65,false,1),f(.44,B,179,276,-145,false,1),
  f(.5,0,180,275,0,true,1),f(.52,0,180,276,0,true,1),f(.55,0,180,200,0,true,2)
];
const r={frames,map:'=1+1',duration:.55},analysis=M.analyze(r);
assert.deepEqual(analysis.cuts,[1,12]);assert.equal(analysis.jumps.length,1);
const immutable=JSON.stringify([r,analysis]),j=J.inspect(r,analysis,0);
check(j);
assert.equal(j.index,0);near(j.start,.15);near(j.end,.5);
near(j.from,.10);near(j.to,.52);
assert.equal(j.strafeCount,2);assert.deepEqual(j.segments.map(s=>s.key),['A','—','A','AD','D']);
near(j.peak,285);near(j.peakTime,.35);near(j.gain,25);near(j.distance,35);near(j.height,0);
near(j.segments[0].turn,-1);near(j.segments[0].sync,30);near(j.segments[0].gain,-5);
near(j.segments.at(-1).turn,-4);near(j.segments.at(-1).sync,40);
near(j.matchedTime,.11);near(j.turnTime,.24);near(j.sync,100*.11/.24);
assert.equal(J.inspect(r,analysis,-1),null);assert.equal(J.inspect(r,analysis,.5),null);
assert.equal(J.inspect(r,analysis,1),null);assert.equal(J.inspect({frames:[]},analysis,0),null);
assert.equal(J.inspect(r,{jumps:[{...j,start:0}],cuts:analysis.cuts},0),null);
assert.equal(J.inspect(r,{jumps:[{...j,end:.53}],cuts:analysis.cuts},0),null);
const menu=J.csv(r,analysis);assert(menu.startsWith('\ufeff跳跃序号,'));assert(menu.endsWith('\r\n'));
const table=menu.trim().split('\r\n').map(s=>s.split(','));
assert.equal(table.length,6);assert(table.every(row=>row.length===15));
assert.equal(table[1][12],'30.00');assert.equal(table[2][12],'');assert.equal(table[4][4],'AD');
assert(!/[=@]|NaN|Infinity|undefined/.test(menu));
assert.equal(J.csv(r),menu);assert.equal(JSON.stringify([r,analysis]),immutable);
assert.equal(J.csv({frames:[]}).trim().split('\r\n').length,1);
const browser={Motion:M};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/jump-review.js'),'utf8'),browser);
assert.equal(browser.JumpReview.csv(r,analysis),menu);

// Neither coasting, an ambiguous half-turn nor a missing view angle is evidence.
for(const [buttons,angle] of [[A,0],[B,180],[0,25],[A|B,-40],[A,undefined]]){
  const run={frames:[f(0,buttons,0,125,0,true),f(.1,buttons,angle,120,140),f(.2,buttons,angle,110,0,true)]};
  const detail=J.inspect(run,M.analyze(run),0);check(detail);
  assert.equal(detail.sync,null);assert.equal(detail.segments[0].sync,null);
  near(detail.from,0);near(detail.to,.2);near(detail.peakTime,0);near(detail.gain,-15);
}
// One interval is split across two estimated bhops. Both its turn and change
// in horizontal speed must be apportioned without sampling either end twice.
const bhop={frames:[f(0,A,0,100,0,true),f(.03,A,0,100,215),f(.18,A,0,110,0),
  f(.31,A,0,120,-200),f(.35,B|2,24,160,200),f(.5,B,23,180,-10),f(.69,0,22,200,0,true)]};
const hops=M.analyze(bhop);assert.equal(hops.jumps.length,2);
const first=J.inspect(bhop,hops,0),second=J.inspect(bhop,hops,1);
check(first);check(second);near(first.end,.33);near(first.end,second.start);
near(first.landSpeed,140);near(second.speed,140);near(first.gain+second.gain,100);
near(first.segments.at(-1).turn,12);near(second.segments[0].turn,12);
near(first.turnTime,.02);near(second.segments[0].turnTime,.02);
assert.equal(second.segments.length,2);assert.equal(second.strafeCount,2);

function testReplay(replay){
  const a=M.analyze(replay),reports=a.jumps.map((_,i)=>J.inspect(replay,a,i));
  let rows=0;
  for(const j of reports){
    check(j);rows+=j.segments.length;
    assert(!a.cuts.some(i=>replay.frames[i].t>j.from&&replay.frames[i].t<=j.to));
  }
  assert.equal(J.csv(replay,a).trim().split('\r\n').length,1+rows);
  if(replay.example){
    assert.equal(reports.length,16);
    for(const j of reports){near(j.speed,250);near(j.landSpeed,250);assert(j.peak>250)}
  }
  if(replay.map==='kz_ea_highblock'&&replay.mapCRC===0x0947711c&&replay.frames.length===17234){
    assert.equal(reports.length,130);assert.equal(rows,708);
    assert.equal(reports.filter(j=>j.sync===null).length,5);
    const q=reports[1];assert.equal(q.strafeCount,4);near(q.gain,48.98238,.00001);near(q.sync,95.64794,.00001);
    assert.deepEqual(q.segments.map(s=>s.key),['D','—','A','AD','D','—','A']);
  }
  console.log(replay.map,reports.length,'跳',rows,'段');
}
testReplay(Tideway.replay());
for(const file of process.argv.slice(2))testReplay(D.parse(fs.readFileSync(file)));
console.log('单跳复盘通过 · 断点、时长加权、左右转向、重叠与松键、连跳边界和分段 CSV');
