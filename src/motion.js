// UKD • offline POV motion review. Timing and distances are estimates between
// observed samples, not server tick timings or official jump-stat measurements.
(function(root){
'use strict';
const link=typeof module!=='undefined'&&module.exports?require('./link.js'):null;
function discontinuity(a,b){
  const api=root.UKDLink||link;
  if(api)return api.isBreak(a,b);
  // A page that loads this module before its optional export companion can
  // still review a recording. The desktop build always uses UKDLink.isBreak.
  if(!a||!b||b.cut||b.teleport||b.break||b.breakBefore||b.discontinuity||a.section!==b.section)return true;
  const dt=b.t-a.t;
  if(dt<0||dt>.32)return true;
  const velocity=Math.max(...[a,b].map(f=>Math.hypot(f.vx||0,f.vy||0,f.vz||0)));
  return Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)>Math.max(44,Math.min(2200,Math.max(1050,velocity*1.4))*dt+24);
}
const speed=f=>Math.hypot(f?.vx||0,f?.vy||0);
function index(replay,time){
  const frames=replay.frames;
  if(!frames.length)return -1;
  let lo=0,hi=frames.length;
  while(lo+1<hi){
    const mid=(lo+hi)>>>1;
    if(frames[mid].t<=time)lo=mid;else hi=mid;
  }
  return lo;
}
const fields=['x','y','z','ox','oy','oz','vx','vy','vz','viewHeight','fov'];
function sample(replay,time){
  const frames=replay.frames,k=index(replay,time);
  if(k<0)return null;
  const a=frames[k],b=frames[k+1];
  if(!b||!(time>a.t)||discontinuity(a,b))return {...a};
  const u=(time-a.t)/(b.t-a.t),out={...a,t:time};
  for(const key of fields)if(Number.isFinite(a[key])&&Number.isFinite(b[key]))
    out[key]=a[key]+(b[key]-a[key])*u;
  for(const key of ['pitch','yaw','roll'])if(Number.isFinite(a[key])&&Number.isFinite(b[key])){
    const d=(b[key]-a[key])%360;
    out[key]=a[key]+(d>180?d-360:d< -180?d+360:d)*u;
  }
  return out;
}
function onFloor(f){
  if(f.onground!=null)return !!f.onground;
  if(f.ground!=null)return f.ground>0;
  return null;
}
function contact(f){
  // Standard CS hull half-heights are 36 / 18. A duck keypress may precede the
  // actual hull transition, so prefer the observed view height to the buttons.
  const low=Number.isFinite(f.viewHeight)?f.viewHeight>=0&&f.viewHeight<=12.5:!!(f.buttons&4);
  const z=Number.isFinite(f.oz)?f.oz-(low?18:36):f.z;
  return {t:f.t,x:f.ox??f.x,y:f.oy??f.y,z,speed:speed(f)};
}
function bounceContact(a,b){
  // Low packet rates can omit a single ground frame between two bhops.
  // Locate the crossing of the descending and ascending tangents, bounded
  // by the samples, so the two jumps share exactly one contact point.
  const p=contact(a),q=contact(b),dt=q.t-p.t;
  const tau=Math.min(dt,Math.max(0,(p.z-q.z+b.vz*dt)/(b.vz-a.vz)));
  const u=tau/dt;
  return {t:p.t+tau,x:p.x+(q.x-p.x)*u,y:p.y+(q.y-p.y)*u,
    z:Math.min(p.z,q.z,p.z+a.vz*tau),speed:p.speed+(q.speed-p.speed)*u};
}
function analyze(replay){
  const f=replay.frames,cuts=[],jumps=[];
  let active=null,peak=0,movingSeconds=0,area=0;
  function finish(q){
    if(!active)return;
    const p=active;active=null;
    if(q.t-p.t<.035)return;
    jumps.push({start:p.t,end:q.t,speed:p.speed,landSpeed:q.speed,
      distance:Math.hypot(q.x-p.x,q.y-p.y),height:q.z-p.z});
  }
  for(let k=0;k<f.length;k++){
    const b=f[k],sb=speed(b);
    peak=Math.max(peak,sb);
    if(!k)continue;
    const a=f[k-1],dt=b.t-a.t;
    if(discontinuity(a,b)){cuts.push(k);active=null;continue}
    if(!(dt>0))continue;
    movingSeconds+=dt;
    area+=.5*(speed(a)+sb)*dt;
    const prev=onFloor(a),now=onFloor(b);
    if(now===true){finish(contact(b));continue}
    if(prev===true&&now===false){
      // Stepping off a ledge yields zero/negative vertical velocity. Avoid
      // calling steep downhill drops or small ground jitter a jump.
      const launch=Number.isFinite(b.vz)?b.vz:((b.z-a.z)/dt);
      if(launch>30||(launch>0&&(b.buttons&2)))active=contact(a);
    }else if(prev===false&&now===false&&dt<=.09&&a.vz< -30&&b.vz>=100&&
        ((a.buttons&2)||(b.buttons&2)||b.vz>=175)){
      const hit=bounceContact(a,b);
      finish(hit);active=hit;
    }
  }
  return {jumps,peak,avg:movingSeconds?area/movingSeconds:(f.length?speed(f[0]):0),cuts};
}
function csv(replay,analysis=analyze(replay)){
  // No user-controlled strings (map, player, filename, etc.) enter the table.
  // Negative signed numeric literals are written only by Number.toFixed().
  const fmt=(n,k=2)=>Number.isFinite(n)?n.toFixed(k):'';
  const rows=['序号,起跳时间（秒）,落地时间（秒）,滞空时间（秒）,起跳水平速度（u/s）,落地水平速度（u/s）,水平位移（u）,落脚高差（u）'];
  for(const [i,j] of analysis.jumps.entries()){
    const duration=Number.isFinite(j.start)&&Number.isFinite(j.end)?fmt(j.end-j.start,3):'';
    rows.push([i+1,fmt(j.start,3),fmt(j.end,3),duration,fmt(j.speed),fmt(j.landSpeed),fmt(j.distance),fmt(j.height)].join(','));
  }
  return '\uFEFF'+rows.join('\r\n')+'\r\n';
}
const api=Object.freeze({analyze,sample,index,speed,csv});
root.Motion=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
