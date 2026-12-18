// One jump at a time. Keep the play clock, camera and audio in the host player.
((root)=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const decimal=n=>(Math.abs(n)<.05?0:n).toFixed(1);
 const signed=n=>(n>=.05?'+':'')+decimal(n);
 function create({time,locate,select,close,repeat}){
  const pane=$('reviewPane'),list=$('reviewSegments'),strip=$('reviewStrip'),marker=$('reviewMarker');
  let item=null,active=-1,manualUntil=0;
  const keyTitle={'A':'单按 A','D':'单按 D','AD':'同时按住 A 和 D','—':'未按 A 或 D'};
  const colors={'A':'#79e8c2','D':'#99bfff','AD':'#ffcd87','—':'#52616d'};
  const header=document.querySelector('aside .stats'),table=document.querySelector('aside .jumpPanel');
  const rowHeight=32;
  function paint(){
   if(!item||!strip.clientWidth||!strip.clientHeight)return;
   const w=strip.clientWidth,h=strip.clientHeight,s=window.devicePixelRatio||1;
   strip.width=Math.round(w*s);strip.height=Math.round(h*s);
   const ctx=strip.getContext('2d');
   ctx.scale(strip.width/w,strip.height/h);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px Consolas, monospace';
   for(const part of item.segments){
    const x=(part.start-item.start)/item.duration*w,q=(part.end-item.start)/item.duration*w;
    ctx.fillStyle=colors[part.key];ctx.fillRect(x,0,Math.max(.45,q-x-1),h);
    if(q-x<ctx.measureText(part.key).width+7)continue;
    ctx.fillStyle=part.key==='—'?'#fff':'#10262f';ctx.fillText(part.key,(x+q)/2,h*.5+.5)
   }
  }
  new ResizeObserver(paint).observe(strip);
  function stripTime(e){
   const rect=strip.getBoundingClientRect();
   return item.start+item.duration*Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width))
  }
  strip.onclick=e=>{if(item)locate(stripTime(e))};
  strip.onmousemove=e=>{if(item)strip.title=time(stripTime(e))+' · 点击定位'};
  function peak(){
   $('reviewPeak').querySelector('b').textContent=decimal(item.peak)+' u/s';
   $('reviewPeak').querySelector('span').textContent=time(item.peakTime);
  }
  function speed(id,n,t,kind){
   const node=$(id);
   node.querySelector('b').textContent=decimal(n);
   node.querySelector('small').textContent=time(t);
   node.title='定位到'+kind+' · '+time(t)+' · '+decimal(n)+' u/s'
  }
  // Limit the number of buttons for long flights with many short inputs.
  function renderRows(){
   if(!item)return;
   const seg=item.segments,first=seg.length<100?0:Math.max(0,Math.floor(list.scrollTop/rowHeight)-4);
   const count=seg.length<100?seg.length:Math.ceil(list.clientHeight/rowHeight)+10;
   const box=list.firstElementChild,frag=document.createDocumentFragment();
   for(let k=first;k<Math.min(seg.length,first+count);k++){
    const p=seg[k],r=document.createElement('button');
    r.className='reviewRow';r.dataset.segment=k;r.style.top=k*rowHeight+'px';
    r.setAttribute('aria-current',String(k===active));
    const sync=p.sync==null?'无可判断的转向':('同向率 '+p.sync.toFixed(1)+'%');
    r.title=time(p.start)+' – '+time(p.end)+' · '+keyTitle[p.key]+' · '+sync+'\n'+decimal(p.speed)+' → '+decimal(p.landSpeed)+' u/s · 点击定位';
    const turn=Math.abs(p.turn)<.05?'0.0':(p.turn>0?'左 ':'右 ')+decimal(Math.abs(p.turn));
    for(const label of [p.key,Math.round(p.duration*1000),turn,signed(p.gain)]){
     const span=document.createElement('span');span.textContent=label;r.append(span)
    }
    r.firstChild.dataset.side=p.key;
    r.lastChild.dataset.change=change(p.gain);
    r.onclick=()=>locate(p.start);
    frag.append(r)
   }
   box.replaceChildren(frag)
  }
  function change(n){return n>=.05?'gain':n<=-.05?'loss':'none'}
  list.onwheel=()=>manualUntil=performance.now()+1700;
  list.onscroll=()=>{if(item?.segments.length>=100)renderRows()};
  new ResizeObserver(()=>{if(item?.segments.length>=100)renderRows()}).observe(list);
  function update(t){
   if(!item)return;
   const f=(t-item.start)/item.duration;
   marker.hidden=f<0||f>1;
   if(!marker.hidden)marker.style.left=(Math.min(1,Math.max(0,f))*100)+'%';
   let i=-1;
   if(t>=item.start&&t<item.end){
    let hi=item.segments.length;i=0;
    while(i+1<hi){const m=(i+hi)>>>1;if(item.segments[m].start<=t)i=m;else hi=m}
   }
   if(i===active)return;
   const find=k=>list.querySelector('[data-segment="'+k+'"]');
   find(active)?.setAttribute('aria-current','false');active=i;
   if(i>=0){
    find(i)?.setAttribute('aria-current','true');
    if(performance.now()>=manualUntil){
     const y=i*rowHeight;
     if(y<list.scrollTop||y+rowHeight>list.scrollTop+list.clientHeight)list.scrollTop=Math.max(0,y-rowHeight);
    }
   }
  }
  function setLoop(on){
   $('reviewLoop').setAttribute('aria-pressed',String(on));
   $('reviewLoop').querySelector('span').textContent=on?'取消循环':'循环本跳'
  }
  function show(j,total,on){
   item=j;active=-1;manualUntil=0;
   header.hidden=table.hidden=true;pane.hidden=false;pane.dataset.index=String(j.index);
   $('reviewNumber').textContent=(j.index+1)+' / '+total;
   $('reviewPrev').disabled=j.index===0;$('reviewNext').disabled=j.index===total-1;
   speed('reviewStart',j.speed,j.start,'起跳');speed('reviewEnd',j.landSpeed,j.end,'落地');
   const gain=$('reviewGain').querySelector('b');
   gain.textContent=signed(j.gain);gain.dataset.change=change(j.gain);
   $('reviewDistance').textContent=decimal(j.distance)+' u';
   $('reviewHeight').textContent=signed(j.height)+' u';
   $('reviewTime').textContent=j.duration.toFixed(3)+' s';
   $('reviewStrafes').textContent=j.strafeCount+' 次';
   $('reviewSync').textContent=j.sync==null?'—':j.sync.toFixed(1)+'%';
   $('reviewInfo').title='转向和横移键同向的时长占比 · 点击查看口径';
   peak();setLoop(on);
   const box=document.createElement('div');box.style.height=j.segments.length*rowHeight+'px';
   list.replaceChildren(box);list.scrollTop=0;
   paint();renderRows()
  }
  function hide(){
   item=null;active=-1;pane.hidden=true;delete pane.dataset.index;list.replaceChildren();
   header.hidden=table.hidden=false;setLoop(false)
  }
  $('reviewClose').onclick=close;
  $('reviewNext').onclick=()=>select(item.index+1);
  $('reviewPrev').onclick=()=>select(item.index-1);
  $('reviewStart').onclick=()=>locate(item.start);
  $('reviewEnd').onclick=()=>locate(item.end);
  $('reviewPeak').onclick=()=>locate(item.peakTime);
  $('reviewLoop').onclick=repeat;
  return {show,hide,update,setLoop}
 }
 root.UKDReviewPanel={create}
})(globalThis);
