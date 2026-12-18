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
  const path=document.createElement('div');path.id='reviewPath';
  const traceHint=document.createElement('div');traceHint.id='reviewTurn';
  const graphLabel=document.createElement('span');
  graphLabel.textContent='转向估算　↑ 左　↓ 右';
  const mismatch=document.createElement('button');mismatch.id='reviewOpposite';
  mismatch.onclick=()=>{if(item?.longestOpposite)locate(item.longestOpposite.start)};
  traceHint.append(graphLabel,mismatch);
  $('reviewPeak').after(path);$('reviewBand').after(traceHint);
  strip.setAttribute('aria-label','横移键和视角转向。上方为左转，下方为右转，橙色表示逆向。点击定位。');
  function paint(){
   if(!item||!strip.clientWidth||!strip.clientHeight)return;
   const w=strip.clientWidth,h=strip.clientHeight,s=window.devicePixelRatio||1;
   strip.width=Math.round(w*s);strip.height=Math.round(h*s);
   const ctx=strip.getContext('2d');
   ctx.scale(strip.width/w,strip.height/h);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px Consolas, monospace';
   const keyHeight=Math.min(20,Math.round(.37*h)),top=keyHeight+3,mid=(top+h)/2;
   for(const part of item.segments){
    const x=(part.start-item.start)/item.duration*w,q=(part.end-item.start)/item.duration*w;
    ctx.fillStyle=colors[part.key];ctx.fillRect(x,0,Math.max(.45,q-x-1),keyHeight);
    if(q-x<ctx.measureText(part.key).width+7)continue;
    ctx.fillStyle=part.key==='—'?'#fff':'#10262f';ctx.fillText(part.key,(x+q)/2,keyHeight*.5+.5)
   }
   ctx.fillStyle='#101a21';ctx.fillRect(0,top,w,h-top);
   ctx.fillStyle='#48575f';ctx.fillRect(0,Math.floor(mid),w,1);
   const curve=item.curve,scale=Math.max(30,curve.map(q=>Math.abs(q.v)).sort((a,b)=>a-b)[Math.floor(curve.length*.95)]||0);
   const shades={same:'#79e8c2',opposite:'#ffac70',neutral:'#9ab0be'};
   let prev=null;
   for(const q of curve){
    const x=(q.t-item.start)/item.duration*w,x2=(q.end-item.start)/item.duration*w;
    const y=mid-Math.max(-1,Math.min(1,q.v/scale))*(h-mid-2);
    if(q.kind==='opposite'){ctx.fillStyle='#fb9f5428';ctx.fillRect(x,top,Math.max(x2-x,1),h-top)}
    ctx.beginPath();ctx.strokeStyle=shades[q.kind];ctx.lineWidth=1.45;
    if(prev&&Math.abs(prev.end-q.t)<.000001)ctx.moveTo(x,prev.y);
    else ctx.moveTo(x,y);
    ctx.lineTo(x,y);ctx.lineTo(x2,y);ctx.stroke();prev={end:q.end,y}
   }
  }
  new ResizeObserver(paint).observe(strip);
  function stripTime(e){
   const rect=strip.getBoundingClientRect();
   return item.start+item.duration*Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width))
  }
  strip.onclick=e=>{if(item)locate(stripTime(e))};
  strip.onmousemove=e=>{
   if(!item)return;
   const t=stripTime(e),q=item.curve.find(v=>v.t<=t&&v.end>=t);
   const turn=q?(q.v===0?'未转向':(q.v>0?'左转 ':'右转 ')+decimal(Math.abs(q.v))+' °/s'):'无转向数据';
   strip.title=time(t)+' · '+turn+(q?' · '+keyTitle[q.key]+(q.kind==='opposite'?' · 逆向':''):'')+' · 点击定位'
  };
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
   path.hidden=!j.path;
   if(j.path){
    const straight=j.path.straightness;
    path.textContent='水平路长 '+decimal(j.path.length)+' u　直线率 '+(straight==null?'—':decimal(straight)+'%');
    const sparse=j.path.maxGap>.05;
    path.classList.toggle('sparse',sparse);
    if(sparse)path.textContent+='　采样稀疏';
    path.title='路长按相邻采样的水平位移累加，直线率为首尾直线距离除以路长。最大采样间隔 '+Math.round(j.path.maxGap*1000)+' ms。弯线路线不必追求高直线率。'
   }
   mismatch.textContent=j.turnTime?'逆向 '+Math.round(j.oppositeTime*1000)+' ms':'逆向 —';
   mismatch.disabled=!j.longestOpposite;
   mismatch.title=j.longestOpposite?'点击定位最长连续逆向段 · '+keyTitle[j.longestOpposite.key]+' · '+Math.round(j.longestOpposite.duration*1000)+' ms':'单按 A 或 D 且有明确水平转向时，橙色表示按键与转向相反。';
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
