// Review the intervals already identified by Motion.analyze. All times are
// absolute replay seconds. An input held at i covers [frame i, frame i+1),
// matching the key overlay. These are POV estimates, not server jump stats.
((root)=>{
'use strict';
const M=typeof module!=='undefined'&&module.exports?require('./motion.js'):root.Motion;
const keys=['—','A','D','AD'];
const fraction=(part,total)=>total>0?Math.min(100,100*part/total):null;
function inspect(replay,analysis,index,details=true){
  const frames=replay?.frames,j=analysis?.jumps?.[index];
  if(!j||!Number.isInteger(index)||index<0||!frames?.length)return null;
  const {start,end,speed,landSpeed,distance,height}=j;
  if(![start,end,speed,landSpeed,distance,height].every(Number.isFinite)||
     start<frames[0].t||end>frames.at(-1).t||end<=start)return null;

  // A cut is the index of the first frame AFTER a discontinuity. Trim the
  // preview to observed samples, including the contact but never the gap.
  const first=M.index(replay,start),cuts=analysis.cuts??M.analyze(replay).cuts;
  let lo=0,hi=cuts.length;
  while(lo<hi){
    const m=(lo+hi)>>>1;
    if(cuts[m]<=first)lo=m+1;else hi=m;
  }
  const left=lo?cuts[lo-1]:0,right=(cuts[lo]??frames.length)-1;
  if(!frames[left]||!frames[right]||end>frames[right].t)return null;
  const from=Math.max(frames[left].t,start-.3),to=Math.min(frames[right].t,end+.25);
  const segments=[];
  let peak=speed,peakTime=start,previous=speed,strafeCount=0,lastSolo=0;
  let matchedTime=0,turnTime=0,longest=null,run=null;
  // One datum per time bucket preserves the full span of long jumps.
  // Keep the strongest movement in the bucket and prefer a mismatch.
  const curve=[],bins=768;let bucket=-1,spanIndex=-1;
  for(let i=first;i<right&&frames[i].t<end;i++){
    const a=frames[i],b=frames[i+1];
    const begin=Math.max(a.t,start),finish=Math.min(b.t,end),dt=finish-begin;
    if(dt<=0)continue;
    // A bhop contact can be between frames. Motion supplies the estimated
    // boundary speeds, so adjacent intervals telescope to the exact net gain.
    const next=finish===end?landSpeed:M.speed(b);
    const mask=(a.buttons>>>9)&3,key=keys[mask];
    let s=segments.at(-1);
    if(!s||s.key!==key){
      s={key,start:begin,end:begin,duration:0,speed:previous,landSpeed:previous,
         gain:0,turn:0,turnTime:0,matchedTime:0,sync:null};
      segments.push(s);
      // Neither overlapping keys nor a release establishes a new direction.
      if((mask===1||mask===2)&&mask!==lastSolo){strafeCount++;lastSolo=mask}
    }
    s.end=finish;s.duration=finish-s.start;s.landSpeed=next;s.gain=next-s.speed;
    if(next>peak){peak=next;peakTime=finish}
    previous=next;
    if(!Number.isFinite(a.yaw)||!Number.isFinite(b.yaw)){run=null;continue}
    let angle=(b.yaw-a.yaw)%360;
    if(angle>180)angle-=360;else if(angle< -180)angle+=360;
    s.turn+=angle*dt/(b.t-a.t);
    // GoldSrc yaw is positive to the left. A half turn has no unique sign.
    if(Math.abs(angle)===180){run=null;continue}
    const judged=(mask===1||mask===2)&&angle!==0;
    const rightWay=judged&&((angle>0)===(mask===1));
    const reverse=judged&&!rightWay;
    if(details){
      const k=Math.floor((begin-start)/(end-start)*bins);
      const sample={t:begin,end:finish,v:angle/(b.t-a.t),key,kind:reverse?'opposite':rightWay?'same':'neutral'};
      if(k!==bucket){spanIndex=curve.push(sample)-1;bucket=k}
      else{
        const prev=curve[spanIndex];
        if(reverse&&prev.kind!=='opposite'||(prev.kind!=='opposite'||reverse)&&Math.abs(sample.v)>Math.abs(prev.v))
          curve[spanIndex]={...sample,t:prev.t};
        curve[spanIndex].end=finish
      }
    }
    if(reverse){
      if(!run||run.key!==key)run={start:begin,end:finish,key,duration:dt};
      else{run.end=finish;run.duration=finish-run.start}
      if(!longest||run.duration>longest.duration)longest=run
    }else run=null;
    if(!judged)continue;
    turnTime+=dt;s.turnTime+=dt;
    if(rightWay){matchedTime+=dt;s.matchedTime+=dt}
  }
  if(!segments.length||segments.at(-1).end!==end)return null;
  for(const s of segments)s.sync=fraction(s.matchedTime,s.turnTime);
  return {index,start,end,from,to,duration:end-start,speed,landSpeed,distance,height,
    gain:landSpeed-speed,peak,peakTime,segments,strafeCount,matchedTime,turnTime,
    sync:fraction(matchedTime,turnTime),curve,oppositeTime:Math.max(0,turnTime-matchedTime),longestOpposite:longest,
    path:details?M.pathMetrics(replay,start,end):null};
}
function csv(replay,analysis=M.analyze(replay)){
  // All values are numeric or a fixed key label. File/map names stay out.
  const fmt=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'';
  const rows=['跳跃序号,起跳时间（秒）,落地时间（秒）,分段序号,横移键,段起点（秒）,段终点（秒）,时长（秒）,段初速（u/s）,段末速（u/s）,净增速（u/s）,水平转角（度，左正右负）,同向率（%）,有效转向时长（秒）,同向时长（秒）'];
  const data=analysis.cuts?analysis:{...analysis,cuts:M.analyze(replay).cuts};
  for(let i=0;i<data.jumps.length;i++){
    const j=inspect(replay,data,i,false);
    if(!j)continue;
    for(const [k,s] of j.segments.entries()){
      rows.push([i+1,fmt(j.start,3),fmt(j.end,3),k+1,s.key,fmt(s.start,3),fmt(s.end,3),
        fmt(s.duration,3),fmt(s.speed),fmt(s.landSpeed),fmt(s.gain),fmt(s.turn),
        fmt(s.sync),fmt(s.turnTime,3),fmt(s.matchedTime,3)].join(','));
    }
  }
  return '\ufeff'+rows.join('\r\n')+'\r\n';
}
const api=Object.freeze({inspect,csv});
root.JumpReview=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
