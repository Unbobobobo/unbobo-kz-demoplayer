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
// Integrate the observed planar route over a single continuous interval.
// Clip both ends to estimated contacts rather than rounding to a frame.
function pathMetrics(replay,start,end){
  const frames=replay?.frames;
  if(!frames?.length||!Number.isFinite(start)||!Number.isFinite(end)||
    !(end>start)||start<frames[0].t||end>frames.at(-1).t)return null;
  let length=0,maxGap=0,samples=0;
  for(let i=index(replay,start);i+1<frames.length&&frames[i].t<end;i++){
    const a=frames[i],b=frames[i+1],dt=b.t-a.t;
    if(discontinuity(a,b))return null;
    if(!(dt>0))continue;
    const span=Math.min(b.t,end)-Math.max(a.t,start);
    if(span<=0)continue;
    const step=Math.hypot((b.ox??b.x)-(a.ox??a.x),(b.oy??b.y)-(a.oy??a.y));
    if(!Number.isFinite(step))return null;
    length+=step*span/dt;maxGap=Math.max(maxGap,dt);samples++;
  }
  const p=sample(replay,start),q=sample(replay,end);
  if(!samples||!p||!q)return null;
  const direct=Math.hypot((q.ox??q.x)-(p.ox??p.x),(q.oy??q.y)-(p.oy??p.y));
  if(!Number.isFinite(direct))return null;
  return {length,direct,straightness:length>.0001?Math.min(100,100*direct/length):null,maxGap,samples};
}
function onFloor(f){
  if(f.onground!=null)return !!f.onground;
  if(f.ground!=null)return f.ground>0;
  return null;
}
// Only the HUD uses bit 16. Never change the 16-bit GoldSrc button mask,
// camera, model pose, or jump analysis to show an inferred input.
const JUMP=2,DUCK=4,DD=1<<16;
function keyTrack(replay){
  const f=replay.frames,track=new Uint8Array(f.length);
  // The command pair is recorded at N, its button bit is sampled at N+1.
  // Require an isolated pulse with a visible release on both sides.
  let burst=[],lift=false;
  function finish(){
    if(lift&&burst.length>=2)for(const i of burst)track[i]=2;
    burst=[];lift=false;
  }
  function contiguous(a,b){
    return b.number===a.number+1&&b.t>a.t&&b.t-a.t<=.04&&!discontinuity(a,b);
  }
  for(let i=1;i+1<f.length;i++){
    const a=f[i-1],b=f[i],c=f[i+1];
    if(burst.length&&(b.t-f[burst.at(-1)].t>.045||!contiguous(a,b)||b.buttons&JUMP))finish();
    if(!(b.buttons&DUCK))continue;
    if(!a.duckPulse||((a.buttons|c.buttons)&DUCK)||!contiguous(a,b)||!contiguous(b,c)){
      if(burst.length)finish();
      continue;
    }
    if(a.duckPulse==='wheelUp'){
      if(burst.length)finish();
      track[i]=1;
      continue;
    }
    // An unkeyed +/-duck pair could also be a keyboard tap. Require a
    // rapid sequence AND a ground-to-air hull lift without a regular jump.
    if(a.duckPulse!=='unkeyed'||((a.buttons|b.buttons|c.buttons)&JUMP)){
      if(burst.length)finish();
      continue;
    }
    burst.push(i);
    if(onFloor(b)===true&&onFloor(c)===false&&Math.abs(c.oz-b.oz-18)<=2&&
       Math.abs(b.vz)<=10&&c.vz<=0&&c.vz>=-45)lift=true;
  }
  finish();
  return track;
}
function keyState(replay,track,i,infer=false,since=Infinity){
  const frames=replay.frames;
  function mask(k){
    const buttons=frames[k].buttons;
    return track[k]===1||(track[k]===2&&infer)?(buttons&~DUCK)|DD:buttons;
  }
  const held=mask(i);
  let recent=0,inferred=!!(held&DD)&&track[i]===2;
  // At 100 Hz a jump can be shorter than one display refresh. A softer
  // highlight is for playback only and never crosses a cut, seek or C.
  let canEchoDD=!(held&(DD|DUCK));
  for(let k=i-1;k>=0&&frames[k].t>=since&&i-k<=128;k--){
    if(discontinuity(frames[k],frames[k+1]))break;
    const m=mask(k);
    recent|=m&JUMP;
    if(canEchoDD&&(m&(DD|DUCK))){
      if(m&DD){recent|=DD;inferred=track[k]===2}
      canEchoDD=false;
    }
  }
  return {held,recent:recent&~held,inferred};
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
const api=Object.freeze({analyze,sample,index,speed,csv,keyTrack,keyState,pathMetrics});
root.Motion=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
