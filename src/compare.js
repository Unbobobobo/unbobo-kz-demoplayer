// Offline comparison. Project a checkpoint onto short, continuous runs of
// the second track instead of assuming matching jump numbers or frame rates.
((root)=>{
 'use strict';
 const M=typeof module==='object'&&module.exports?require('./motion.js'):root.Motion;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
 function position(f){
  if(!f)return null;
  // Compare hull centres in standing coordinates, not the bobbed camera.
  const duck=Number.isFinite(f.viewHeight)?f.viewHeight>=0&&f.viewHeight<=12.5:!!(f.buttons&4);
  return {x:f.ox??f.x,y:f.oy??f.y,z:f.oz==null?f.z:f.oz+(duck?18:0)}
 }
 function sameMap(a,b){
  return !!a?.frames?.length&&!!b?.frames?.length&&typeof a.map==='string'&&!!a.map&&
    typeof b.map==='string'&&a.map.toLowerCase()===b.map.toLowerCase()&&!(a.mapCRC&&b.mapCRC&&a.mapCRC!==b.mapCRC)
 }
 function track(r,a){
  const frames=r.frames,section=new Uint32Array(frames.length);
  for(const k of a.cuts??M.analyze(r).cuts)if(k>0&&k<frames.length)section[k]=1;
  for(let i=1;i<section.length;i++)section[i]+=section[i-1];
  function at(t){
   if(!Number.isFinite(t)||t<frames[0].t||t>frames.at(-1).t)return null;
   const i=M.index(r,t),f=frames[i],next=frames[i+1];
   if(t>f.t&&(!next||section[i]!==section[i+1]))return null;
   const p=position(f);
   if(!finite(p))return null;
   if(next&&t>f.t){
    const q=position(next),u=(t-f.t)/(next.t-f.t);
    if(!finite(q))return null;
    p.x+=(q.x-p.x)*u;p.y+=(q.y-p.y)*u;p.z+=(q.z-p.z)*u
   }
   p.t=t;p.section=section[i];
   // Estimate heading using a short baseline within this continuous section.
   // A low-rate recording may have no other sample within 65 ms.
   // Use the adjacent frame in that case, never a point beyond a cut.
   const lo=M.index(r,t-.065),hi=Math.max(Math.min(i+1,frames.length-1),M.index(r,t+.065));
   const before=section[lo]===p.section?position(frames[lo]):p;
   const after=section[hi]===p.section?position(frames[hi]):p;
   const dx=after.x-before.x,dy=after.y-before.y,len=Math.hypot(dx,dy);
   p.dx=len>2?dx/len:0;p.dy=len>2?dy/len:0;
   return p
  }
  return {frames,section,at}
 }
 const cell=80,bin=x=>Math.floor(x/cell),key=(x,y,z)=>x+','+y+','+z;
 function buildGrid(track){
  const {frames,section}=track,index=new Map();
  // Index the original frame pairs. Joining distant samples into chords
  // shifts a checkpoint on every curved path, even for identical replays.
  for(let i=0;i+1<frames.length;i++){
   const j=i+1;
   if(section[i]!==section[j]||frames[j].t<=frames[i].t)continue;
   const p=position(frames[i]),q=position(frames[j]);
   if(!finite(p)||!finite(q))continue;
   const length=distance(p,q);
   if(length<=.0001||length>64)continue;
   const id=key(bin((p.x+q.x)/2),bin((p.y+q.y)/2),bin((p.z+q.z)/2));
   let group=index.get(id);
   if(!group)index.set(id,group=[]);
   group.push(i)
  }
  return index
 }
 const reasons={different:'地图或校验值不同',gap:'当前位置位于录像断点',far:'附近没有同向路线',ambiguous:'此处有多次经过，换个位置再试',backtrack:'路线次序不一致',detour:'两条路线差距较大',sparse:'此处没有足够的移动数据'};
 const fail=reason=>({ok:false,reason,message:reasons[reason]});
 function createMatcher(a,b,aa,bb){
  if(!sameMap(a,b))return {match:()=>fail('different'),report:()=>({rows:[],total:0,matched:0})};
  aa??=M.analyze(a);bb??=M.analyze(b);
  const main=track(a,aa),other=track(b,bb),grid=buildGrid(other);
  // Score by three-dimensional distance and local travel direction.
  // Treat nearly tied passages more than 0.8 s apart as ambiguous.
  function match(t,bounds){
   const p=main.at(t);if(!p)return fail('gap');
   if(!p.dx&&!p.dy)return fail('sparse');
   const cx=bin(p.x),cy=bin(p.y),cz=bin(p.z),candidates=[];
   let best=null,tested=0;
   for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++)for(let z=cz-1;z<=cz+1;z++){
    const nodes=grid.get(key(x,y,z));if(!nodes)continue;
    for(let k=0;k<nodes.length;k++){
     if(++tested>3000)return fail('ambiguous');
     const i=nodes[k],j=i+1,fa=other.frames[i],fb=other.frames[j];
     if(bounds&&(fb.t<bounds.from||fa.t>bounds.to||other.section[i]!==bounds.section))continue;
     const s=position(fa),e=position(fb),dx=e.x-s.x,dy=e.y-s.y,dz=e.z-s.z;
     const den=dx*dx+dy*dy+dz*dz;
     if(den<.0001)continue;
     const u=clamp(((p.x-s.x)*dx+(p.y-s.y)*dy+(p.z-s.z)*dz)/den,0,1);
     const projected=fa.t+u*(fb.t-fa.t);
     // Keep exactly coincident positions/times free of floating-point drift.
     const qt=Math.abs(projected-t)<1e-10?t:projected;
     if(bounds&&(qt<bounds.from||qt>bounds.to))continue;
     const vertical=p.z-(s.z+u*dz);
     if(Math.abs(vertical)>32)continue;
     const error=Math.hypot(p.x-s.x-u*dx,p.y-s.y-u*dy,vertical);
     const d=error<1e-9?0:error;
     if(d>48)continue;
     const len=Math.hypot(dx,dy);
     if(len<=.01)continue;
     const cosine=(p.dx*dx+p.dy*dy)/len;
     if(cosine<.15)continue;
     const score=d*(1+.35*(1-clamp(cosine,-1,1)));
     const candidate={ok:true,t,otherTime:qt,offset:qt-t,distance:d,score,section:p.section,otherSection:other.section[i]};
     if(!best||candidate.score<best.score)best=candidate;
     candidates.push(candidate)
    }
   }
   if(!best)return fail('far');
   if(candidates.some(q=>Math.abs(q.otherTime-best.otherTime)>.8&&q.score<=best.score+8))return fail('ambiguous');
   return best
  }
  function segment(start,end,index){
   const row={index,start:start.t,end:end.t,duration:end.t-start.t,ok:false};
   const reject=reason=>({...row,reason,message:reasons[reason]});
   const s=start.match,e=end.match;
   if(!s.ok||!e.ok)return reject(!s.ok?s.reason:e.reason);
   if(e.section!==s.section||e.otherSection!==s.otherSection)return reject('gap');
   const otherDuration=e.otherTime-s.otherTime;
   if(otherDuration<=.015||row.duration<=.015)return reject('backtrack');
   if(otherDuration>row.duration*3+.4||otherDuration*3+.4<row.duration)return reject('detour');
   // Check the interior as well. Endpoints alone can make two separate
   // corridors with the same entrance and exit look like a matched route.
   let sum=s.distance+e.distance,count=2,last=s.otherTime;
   const slices=clamp(2*Math.ceil(row.duration/.9),4,10);
   for(let i=1;i<slices;i++){
    const point=match(start.t+row.duration*i/slices,{from:last-.02,to:e.otherTime,section:s.otherSection});
    if(!point.ok)return reject(point.reason==='far'?'detour':point.reason);
    last=Math.max(last,point.otherTime);sum+=point.distance;count++
   }
   return {...row,ok:true,otherStart:s.otherTime,otherEnd:e.otherTime,otherDuration,
    delta:row.duration-otherDuration,distance:sum/count}
  }
  function report(){
   const jumps=aa.jumps,rows=[];
   if(!jumps.length)return {rows,total:0,matched:0};
   let start={t:jumps[0].start,match:match(jumps[0].start)};
   for(let i=0;i<jumps.length;i++){
    const t=jumps[i+1]?.start??jumps[i].end;
    const end={t,match:match(t)};
    rows.push(segment(start,end,i));start=end
   }
   return {rows,total:rows.length,matched:rows.filter(row=>row.ok).length}
  }
  return {match,report}
 }
 function csv(report){
  const fmt=(v,n=3)=>Number.isFinite(v)?v.toFixed(n):'';
  const rows=['跳段,主起点（秒）,主终点（秒）,主用时（秒）,对比起点（秒）,对比终点（秒）,对比用时（秒）,主减对比（秒）,路线平均偏差（u）,估算状态'];
  for(const row of report.rows)rows.push([row.index+1,fmt(row.start),fmt(row.end),fmt(row.duration),
   fmt(row.otherStart),fmt(row.otherEnd),fmt(row.otherDuration),fmt(row.delta),fmt(row.distance,1),
   row.ok?'已匹配':Object.hasOwn(reasons,row.reason)?reasons[row.reason]:'未匹配'].join(','));
  return '\ufeff'+rows.join('\r\n')+'\r\n'
 }
 const api=Object.freeze({createMatcher,sameMap,csv,create});
 root.UKDCompare=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 function create({get,time,pause,shift,toast,locate,save}){
  const $=id=>document.getElementById(id);
  function make(tag,id,label,style){
   const e=document.createElement(tag);
   if(id)e.id=id;if(label!=null)e.textContent=label;if(style)e.className=style;return e
  }
  const align=make('button','alignHere','同点对齐'),more=make('button','compareSplits','路线分段');
  align.title='查找对比录像经过当前位置的时刻，用该时刻对齐两条轨迹';
  more.title='查看主录像每两个起跳点之间的用时差与路线偏差';
  more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls','splitPanel');
  $('align').after(align,more);
  const panel=make('section','splitPanel',null,'glass');panel.hidden=true;
  panel.setAttribute('aria-label','路线分段估算');
  const head=make('div',null,null,'row splitTop'),coverage=make('span','splitCount','');
  const close=make('button','splitClose','×'),download=make('button','splitSave','导出 CSV');
  close.title='收起路线分段';close.setAttribute('aria-label',close.title);download.hidden=!save;
  head.append(make('strong',null,'路线分段'),coverage,make('div',null,null,'space'),download,close);
  const status=make('p','splitCurrent',''),columns=make('div',null,null,'splitGrid splitColumns');
  const labels=['跳段','主线 s','对比 s','主线差值','均距 u'];
  for(const text of labels)columns.append(make('span',null,text));
  const list=make('div','splitRows');list.setAttribute('role','group');list.setAttribute('aria-label','点击跳段定位到起点');
  const note=make('div',null,'相邻起跳点之间计一段，末段至落地。均距和用时均为估算。','splitNote');
  panel.append(head,status,columns,list,note);$('stage').append(panel);
  let matcher=null,data=null,current=-1,lastUpdate=NaN,lastShift=NaN;
  function ensure(){
   const s=get();if(!s.compare)return null;
   return matcher??=createMatcher(s.replay,s.compare,s.analysis,s.comparison)
  }
  const verdict=delta=>Math.abs(delta)<.0005?'持平':(delta<0?'快 ':'慢 ')+Math.abs(delta).toFixed(3)+' s';
  function hide(){
   more.setAttribute('aria-expanded','false');panel.hidden=true;more.classList.remove('active')
  }
  function reset(){
   hide();matcher=data=null;current=-1;lastUpdate=lastShift=NaN;
   list.replaceChildren();list.scrollTop=0;status.textContent=coverage.textContent=''
  }
  function alignAt(){
   const s=get();if(s.busy||!s.compare)return;
   pause();const q=ensure().match(s.now);
   if(!q.ok)return toast(q.message+'，保留原偏移。');
   shift(q.offset);toast('已按当前位置对齐 · 两条路线相距 '+q.distance.toFixed(1)+' u（估算）');
   lastUpdate=NaN;update()
  }
  let manualUntil=0;
  const height=30;
  function renderRows(){
   if(!data||panel.hidden)return;
   const box=list.firstElementChild;if(!box||!data.total)return;
   const start=Math.max(0,Math.floor(list.scrollTop/height)-3),count=Math.ceil(list.clientHeight/height)+7;
   const fragment=document.createDocumentFragment();
   for(let i=start;i<Math.min(start+count,data.rows.length);i++){
    const r=data.rows[i],button=make('button',null,null,'splitGrid splitRow');
    button.dataset.split=i;button.setAttribute('aria-current',String(i===current));button.style.top=i*height+'px';
    button.title='主线 '+time(r.start)+' – '+time(r.end)+(r.ok?' · 对比 '+time(r.otherStart)+' – '+time(r.otherEnd)+' · 主线'+verdict(r.delta):' · '+r.message)+' · 点击定位起点';
    button.append(make('span',null,'#'+(i+1)),make('span',null,r.duration.toFixed(3)));
    if(r.ok){
     const v=make('span',null,verdict(r.delta).replace(/ s$/,''));
     v.dataset.pace=Math.abs(r.delta)<.0005?'even':r.delta<0?'fast':'slow';
     button.append(make('span',null,r.otherDuration.toFixed(3)),v,make('span',null,r.distance.toFixed(1)))
    }else button.append(make('span',null,r.reason==='gap'?'录像断点':r.reason==='ambiguous'?'重复经过':r.reason==='sparse'?'移动数据不足':'未可靠匹配','splitEmpty'));
    button.onclick=()=>{if(!get().busy){locate(r.start);lastUpdate=NaN;update()}};
    fragment.append(button)
   }
   box.replaceChildren(fragment)
  }
  function open(){
   if(!panel.hidden){hide();return}
   if(get().busy||!get().compare)return;
   pause();data??=ensure().report();
   panel.hidden=false;more.setAttribute('aria-expanded','true');more.classList.add('active');
   coverage.textContent='匹配 '+data.matched+' / '+data.total;download.disabled=!data.matched;
   const box=make('div',null,null,'splitContent');box.style.height=data.total*height+'px';
   if(!data.total){box.textContent='未识别到完整的起跳区间。';box.style.height='auto'}
   list.replaceChildren(box);current=-1;manualUntil=0;lastUpdate=NaN;update();
   if(current>=0)list.scrollTop=Math.max(0,current*height-height);
   renderRows()
  }
  function update(){
   if(panel.hidden||!data)return;
   const {now,offset,compare}=get();if(!compare){reset();return}
   if(now===lastUpdate&&offset===lastShift)return;
   lastUpdate=now;lastShift=offset;
   const q=matcher.match(now);
   status.textContent=q.ok?'同点相距 '+q.distance.toFixed(1)+' u　当前对齐下主线'+verdict(now+offset-q.otherTime):q.message;
   let lo=0,hi=data.total;
   while(lo<hi){const mid=(lo+hi)>>>1;if(data.rows[mid].start<=now)lo=mid+1;else hi=mid}
   const index=lo&&now<data.rows[lo-1].end?lo-1:-1;
   if(current!==index){
    list.querySelector('[aria-current=true]')?.setAttribute('aria-current','false');current=index;
    if(current>=0&&performance.now()>=manualUntil){
     const top=current*height;
     if(top<list.scrollTop||top+height>list.scrollTop+list.clientHeight)list.scrollTop=Math.max(0,top-height);
    }
    list.querySelector('[data-split="'+current+'"]')?.setAttribute('aria-current','true')
   }
  }
  align.onclick=alignAt;more.onclick=open;close.onclick=hide;
  list.onwheel=()=>manualUntil=performance.now()+1800;
  list.onscroll=renderRows;new ResizeObserver(renderRows).observe(list);
  download.onclick=async()=>{
   if(!save||!data||get().busy)return;
   pause();download.disabled=true;
   try{
    const name=(get().replay.map||'route').replace(/[^\w-]/g,'_').slice(0,70)+'_splits.csv';
    const saved=await save(name,csv(data));if(saved)toast('已保存路线分段 · '+saved)
   }catch(e){toast(e.message||'分段数据保存失败。')}
   finally{download.disabled=!data?.matched}
  };
  window.addEventListener('keydown',e=>{
   if(e.code==='Escape'&&!panel.hidden&&!document.querySelector('dialog[open]')){
    e.stopImmediatePropagation();e.preventDefault();hide();more.focus()
   }
  },true);
  return {reset,update}
 }
})(globalThis);
