// Presentation only. BSP keys and the primary POV are observations, not a
// server simulation. Rebuild a bounded, immutable contact timeline on load;
// evaluate by absolute DEM time so camera changes and seeks cannot move doors.
// GoldSrc conventions: ValveSoftware/halflife dlls/doors.cpp, plats.cpp,
// bmodels.cpp and sound.cpp. No entity commands or scripts are evaluated.
((root)=>{
'use strict';
const rad=Math.PI/180,clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const num=(value,d=0,min=-65536,max=65536)=>value!=null&&value!==''&&Number.isFinite(+value)?clamp(+value,min,max):d;
const key=value=>typeof value==='string'&&value.length<=128?value.trim().toLowerCase():'';
const type=e=>key(e?.classname);
const flags=e=>Number(e?.spawnflags)|0;
const isMover=e=>/^func_(?:door|door_rotating|rotating|plat|platrot|train)$/.test(type(e))&&!(num(e.dmg)<0);
const isSensor=e=>/^(?:trigger_multiple|trigger_once|func_button|func_rot_button)$/.test(type(e))&&key(e.target);
const isPoint=e=>/^(?:path_corner|trigger_auto|trigger_relay|ambient_generic)$/.test(type(e));
function vector(value,otherwise=null){
 if(typeof value!=='string'||value.length>96)return otherwise;
 const v=value.trim().split(/\s+/).map(Number);
 return v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=65536)?v:otherwise
}
function moveDir(e){
 const direct=vector(e.movedir);
 if(direct&&Math.hypot(...direct)>.0001){
  const length=Math.hypot(...direct);return direct.map(v=>v/length)
 }
 const [pitch,yaw]=vector(e.angles,[0,num(e.angle),0]);
 if(!pitch&&(yaw===-1||yaw===-2))return [0,0,yaw===-1?1:-1];
 const p=pitch*rad,y=yaw*rad;
 return [Math.cos(p)*Math.cos(y),Math.cos(p)*Math.sin(y),-Math.sin(p)].map(v=>Math.abs(v)<1e-7?0:v)
}
function upper(list,t,field){
 let a=0,b=list.length;
 while(a<b){const j=(a+b)>>>1,v=field?list[j][field]:list[j];if(v<=t)a=j+1;else b=j}
 return a
}
function afterDelays(inputs,cooldown,toggle,once=false){
 const hits=[];
 for(const time of inputs.sort((a,b)=>a-b)){
  if(hits.length&&(time-hits.at(-1)<cooldown||once))continue;
  hits.push(time)
 }
 return t=>{
  const n=upper(hits,t);
  return n?{elapsed:t-hits[n-1],reverse:toggle&&!(n%2)}:null
 }
}
function ambientEntries(points){
 const dem=root.Dem||(typeof module==='object'&&module.exports?require('./dem.js'):null),out=[];
 for(const e of points){
  if(type(e)!=='ambient_generic'||out.length>=128)continue;
  const name=dem?.soundName((e.message||'').trim()),origin=vector(e.origin),sf=flags(e);
  if(!name||!origin)continue;
  out.push({name,origin,target:key(e.targetname),volume:num(e.health,10,0,10)/10,
   pitch:num(e.pitch,100,0,255)||100,range:sf&1?0:sf&2?520:sf&4?900:sf&8?1800:1150,
   loop:!(sf&32),silent:!!(sf&16),starts:[]})
 }
 return out
}
// Contact detection is spatially indexed. A hard work budget is preferable
// to spending unbounded time on a malformed 600k-sample recording.
function scan(replay,sensors){
 const grid=new Map(),large=[],frames=replay?.frames||[];
 const cell=x=>Math.floor(x/128),index=(x,y)=>x*65536+y;
 let budget=18000000,hits=0,entries=0;
 if(!sensors.length)return false;
 for(const s of sensors){
  const a=cell(s.lo[0]-s.pad),b=cell(s.hi[0]+s.pad),c=cell(s.lo[1]-s.pad),d=cell(s.hi[1]+s.pad);
  if((b-a+1)*(d-c+1)>144||entries>90000){large.push(s);continue}
  for(let x=a;x<=b;x++)for(let y=c;y<=d;y++){
   const id=index(x,y);if(!grid.has(id))grid.set(id,[]);
   grid.get(id).push(s);entries++
  }
 }
 function test(s,f,i,feet,top,landing,used){
  if(s.done||f.ox<s.lo[0]-s.pad||f.ox>s.hi[0]+s.pad||f.oy<s.lo[1]-s.pad||f.oy>s.hi[1]+s.pad)return;
  if(s.use&&!used)return;
  if(s.floor){
   if(!landing||Math.abs(feet-s.hi[2])>s.tolerance)return
  }else if(feet>s.hi[2]+s.extra||top<s.lo[2]-s.extra)return;
  const inside=s.last===i-1;s.last=i;
  if(inside||f.t<s.ready)return;
  if(s.once)s.done=true;
  s.ready=f.t+s.wait;s.times.push(f.t);hits++
 }
 for(let i=0;i<frames.length;i++){
  const f=frames[i],a=frames[i-1],half=f.viewHeight>=0&&f.viewHeight<=12.5?18:36;
  const feet=f.oz-half,top=f.oz+half;
  const contiguous=a&&a.section===f.section&&f.t>a.t&&f.t-a.t<.12&&!f.cut&&!f.teleport;
  const landing=!!f.onground||(contiguous&&a.vz< -20&&f.vz>80);
  const used=!!(f.buttons&32)&&(!contiguous||!(a.buttons&32));
  const local=grid.get(index(cell(f.ox),cell(f.oy)));
  budget-=(local?.length||0)+large.length;
  if(budget<0||hits>65000)return true;
  if(local)for(const s of local)test(s,f,i,feet,top,landing,used);
  for(const s of large)test(s,f,i,feet,top,landing,used)
 }
 return false
}
function sensor(item,opts={}){
 return {lo:item.lo,hi:item.hi,pad:16.5,extra:1.5,tolerance:5,last:-2,ready:-Infinity,
   wait:.16,times:[],...opts}
}
function schedule(replay,actors,sensors,points,ambients){
 const contacts=[],buttons=[],signals=new Map(),relays=new Map(),corners=new Map();
 let advertised=0,limited=false;
 const relay=(name,t,chain=[])=>{
  if(!name||chain.length>=6||chain.includes(name)||!Number.isFinite(t))return;
  if(advertised++>32000){limited=true;return}
  if(!signals.has(name))signals.set(name,[]);
  signals.get(name).push(t);
  for(const next of relays.get(name)||[]){
   if(advertised>32000)break;
   relay(key(next.target),t+num(next.delay,0,0,600),[...chain,name])
  }
 };
 for(const e of points){
  const name=key(e.targetname);
  if(!name)continue;
  if(type(e)==='path_corner'&&vector(e.origin))corners.set(name,e);
  if(type(e)==='trigger_relay'){
   if(!relays.has(name))relays.set(name,[]);
   relays.get(name).push(e)
  }
 }
 for(const e of points)if(type(e)==='trigger_auto')relay(key(e.target),num(e.delay,0,0,600));
 for(const b of sensors){
  const e=b.ent,button=/^func_/.test(type(e));
  if(!key(e.target)||!button&&(flags(e)&2))continue;
  const use=button&&!(flags(e)&256);
  const s=sensor(b,{once:type(e)==='trigger_once',use,pad:use?64:16.5,extra:use?64:1,
   wait:num(e.wait,button?1:.2,.1,600)});
  contacts.push(s);buttons.push({s,e})
 }
 for(const a of actors){
  const e=a.ent,sf=flags(e),kind=type(e),dir=moveDir(e),plat=kind.startsWith('func_plat');
  const size=a.hi.map((v,i)=>v-a.lo[i]);
  a.kind=kind;a.times=[];a.direction=dir;
  const distance=dir.reduce((s,d,i)=>s+Math.abs(d)*size[i],0)-num(e.lip);
  a.distance=distance;
  if(plat)a.distance=num(e.height,0,0,8192)||Math.max(0,size[2]-8);
  if(kind==='func_door_rotating')a.distance=num(e.distance,90,-3600,3600)||90;
  if(key(e.targetname)||(!plat&&!kind.startsWith('func_door')))continue;
  const floor=plat||kind==='func_door'&&dir[2]<-.9;
  const offset=plat?-a.distance:kind==='func_door'&&(sf&1)?distance:0;
  const use=!plat&&!!(sf&256);
  const delta=plat?[0,0,offset]:dir.map(v=>v*offset);
  const s=sensor(a,{floor:floor&&!use,lo:a.lo.map((v,i)=>v+delta[i]),hi:a.hi.map((v,i)=>v+delta[i]),
    pad:use?64:16.5,extra:use?64:1.5,use,wait:.25});
  a.times=s.times;contacts.push(s)
 }
 if(scan(replay,contacts))limited=true;
 for(const {s,e} of buttons)for(const time of s.times)relay(key(e.target),time+num(e.delay,0,0,600));
 for(const v of signals.values())v.sort((a,b)=>a-b);
 let references=0;
 function byName(name){
  const times=signals.get(name)||[];
  if((references+=times.length)>200000){limited=true;return []}
  return times.slice()
 }
 for(const a of actors)if(key(a.ent.targetname))a.times=byName(key(a.ent.targetname));
 for(const sound of ambients){
  sound.starts=byName(sound.target);
  if(!sound.silent&&sound.loop)sound.starts.unshift(0)
 }
 return {corners,limited}
}
// A train starts at the centre of its first path_corner, then follows the
// authored targets. Unsupported waits for scripted retriggers stop in place.
function train(a,corners){
 const e=a.ent,first=corners.get(key(e.target));if(!first)return null;
 const wake=key(e.targetname)&&!(flags(e)&4)?a.times[0]:0;
 if(wake==null)return null;
 const centre=a.lo.map((v,i)=>(v+a.hi[i])/2);
 const offset=point=>vector(point.origin).map((v,i)=>v-centre[i]);
 const path=[],seen=new Map();let current=first,time=0,cycle=-1;
 let speed=num(e.speed,100,1,4096),last=offset(first);
 for(let n=0;n<256&&current;n++){
  if(seen.has(current)){cycle=seen.get(current);break}
  seen.set(current,time);
  if(n>0){
   if(flags(current)&1||num(current.wait)<0)break;
   time+=num(current.wait,0,0,600)
  }
  const next=corners.get(key(current.target));if(!next)break;
  speed=num(current.speed,0,0,4096)||speed;
  const to=offset(next),delta=to.map((v,j)=>v-last[j]);
  const dt=flags(next)&2?0:Math.hypot(...delta)/speed;
  path.push({at:time,from:last,delta,dt});time+=dt;current=next;last=to
 }
 if(!path.length)return null;
 return (t,out)=>{
  let u=Math.max(0,t-wake);
  if(cycle>=0&&time>cycle&&u>time)u=cycle+(u-cycle)%(time-cycle);
  const piece=path[Math.max(0,upper(path,u,'at')-1)];
  const part=piece.dt?clamp((u-piece.at)/piece.dt,0,1):+(t>=wake);
  for(let i=0;i<3;i++)out[i]=piece.from[i]+piece.delta[i]*part
 }
}
function trajectory(a,corners){
 const {ent:e,kind,times,distance,direction}=a,sf=flags(e);
 if(kind==='func_train')return train(a,corners);
 if(kind==='func_rotating'){
  const speed=num(e.speed,0,-4000,4000)*rad*(sf&2?-1:1);
  if(!speed||!(sf&1)&&!times.length)return null;
  const starts=sf&1?[0,...times]:times;
  const accumulated=starts.map(()=>0);
  for(let j=1;j<starts.length;j++)accumulated[j]=accumulated[j-1]+(j%2?starts[j]-starts[j-1]:0);
  a.axis=sf&4?0:sf&8?1:2;
  return (t,out)=>{
   const n=upper(starts,t);
   out[3]=n?(accumulated[n-1]+(n%2?t-starts[n-1]:0))*speed:0
  }
 }
 const plat=kind.startsWith('func_plat'),swing=kind==='func_door_rotating';
 const reversed=plat?!key(e.targetname):!!(sf&1);
 if(!distance||!times.length&&!reversed)return null;
 const speed=num(e.speed,0,0,20000)||(plat?150:100);
 const duration=Math.max(.005,Math.abs(distance)/speed),wait=num(e.wait,plat?3:0,-1,600);
 const toggle=!!(sf&(plat?1:32)),open=afterDelays(times,toggle?duration:2*duration+Math.max(0,wait),toggle,wait<0&&!toggle);
 if(swing)a.axis=sf&64?0:sf&128?1:2;
 if(kind==='func_platrot')a.axis=sf&64?0:sf&128?1:2;
 return (t,out)=>{
  const hit=open(t);
  let ratio=0;
  if(hit){
   const elapsed=hit.elapsed;
   ratio=Math.min(1,elapsed/duration);
   if(!toggle&&wait>=0&&elapsed>duration+wait)ratio=Math.max(0,1-(elapsed-duration-wait)/duration);
   if(hit.reverse)ratio=1-ratio
  }
  const f=reversed?1-ratio:ratio;
  if(swing)out[3]=f*distance*rad*(sf&2?-1:1);
  else if(plat){out[2]=-f*distance;if(kind==='func_platrot')out[3]=(1-f)*num(e.rotation,0,-3600,3600)*rad}
  else for(let i=0;i<3;i++)out[i]=f*distance*direction[i]
 }
}
function attach(world,{actors,sensors,points},T){
 const ambient=world.ambient=ambientEntries(points);
 let live=[],enabled=true,at=0,disposed=false,recording;
 const basis=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];
 const pivot=new T.Vector3(),offset=new T.Vector3(),rotation=new T.Quaternion(),out=[0,0,0,0];
 function transform(a,x,y,z,angle){
  const last=a.last;
  if(last&&last[0]===x&&last[1]===y&&last[2]===z&&last[3]===angle)return;
  a.last=[x,y,z,angle];
  if(angle){
   rotation.setFromAxisAngle(basis[a.axis],angle);
   pivot.fromArray(a.origin);offset.copy(pivot).applyQuaternion(rotation).negate().add(pivot);
   offset.x+=x;offset.y+=y;offset.z+=z
  }else{rotation.identity();offset.set(x,y,z)}
  for(const mesh of a.meshes){
   mesh.quaternion.copy(rotation);mesh.position.copy(offset);mesh.updateMatrixWorld(true)
  }
 }
 function move(){
  for(const a of live){
   out.fill(0);if(enabled)a.evaluate(at,out);
   transform(a,out[0],out[1],out[2],out[3])
  }
 }
 world.bindReplay=replay=>{
  if(disposed||!replay||recording===replay)return;
  for(const a of live)transform(a,0,0,0,0);
  recording=replay;live=[];
  const {corners,limited}=schedule(replay,actors,sensors,points,ambient);
  for(const a of actors){
   a.evaluate=trajectory(a,corners);
   if(a.evaluate)live.push(a)
  }
  Object.assign(world.stats,{dynamicTotal:actors.length,dynamicActive:live.length,dynamicLimited:limited,
    ambientTotal:ambient.length,ambientLoaded:0,ambientMissing:[]});
  at=0;move()
 };
 world.setDynamicEnabled=value=>{enabled=!!value;move()};
 world.update=t=>{
  if(!Number.isFinite(t)||disposed)return;
  at=Math.max(0,t);if(enabled)move();
  world.animateScenery?.(at)
 };
 const dispose=world.dispose.bind(world);
 world.dispose=()=>{
  if(disposed)return;
  disposed=true;live=[];recording=null;actors.length=sensors.length=points.length=0;dispose()
 }
}
const api=Object.freeze({isMover,isSensor,isPoint,attach});
root.UKDDynamics=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
