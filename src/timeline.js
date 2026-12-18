// Timeline coordinates are always seconds in the main recording. Pixel sampling
// is a display optimization only; neither input mask nor seek times use bins.
((root)=>{
'use strict';
const motion=typeof module!=='undefined'&&module.exports?require('./motion.js'):root.Motion;
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h)),MIN=.2,EPS=1e-8;
function windowAt(duration,start,span){
  span=clamp(span,Math.min(MIN,duration),duration);
  start=clamp(start,0,duration-span);
  return {start,end:Math.min(duration,start+span)};
}
const spanOf=r=>r.end-r.start;
const at=(r,f)=>r.start+spanOf(r)*clamp(f,0,1);
function zoomAt(duration,r,factor,fraction){
  const f=clamp(fraction,0,1),span=clamp(spanOf(r)*factor,Math.min(duration,MIN),duration);
  return windowAt(duration,at(r,f)-span*f,span);
}
function lower(a,t,value){
  let i=0,j=a.length;
  while(i<j){const k=(i+j)>>>1;if(value(a[k])<t)i=k+1;else j=k}
  return i;
}
function ticks(r,width){
  const unit=spanOf(r)*95/Math.max(width,1);
  const step=[.001,.002,.005,.01,.02,.025,.05,.1,.2,.25,.5,1,2,3,5,10,15,20,30,45,60,90,120,180,300,600,900,1800,3600,7200,10800,21600,43200,86400].find(s=>s>=unit)||86400;
  const marks=[];
  for(let k=Math.ceil(r.start/step);k*step<r.end;k++)marks.push(k*step);
  return {step,marks};
}
// Keep the four significant original samples in each column in time order.
// A cut always ends the current path, including a subpixel cut at overview zoom.
function series(replay,analysis,r,width,offset=0){
  const frames=replay.frames,cuts=analysis.cuts,lo=r.start+offset,hi=r.end+offset;
  const paths=[];
  if(!frames.length||hi<frames[0].t||lo>frames.at(-1).t||hi<=lo)return paths;
  const start=Math.max(0,lower(frames,lo,f=>f.t)-1);
  const end=Math.min(frames.length-1,lower(frames,hi,f=>f.t));
  let next=lower(cuts,start,i=>i),path=[],col=null,first,min,max,last;
  function flush(){
    if(!first)return;
    path.push(first);
    const a=min.t<max.t?min:max,b=a===min?max:min;
    if(a!==first&&a!==last)path.push(a);
    if(b!==a&&b!==last&&b!==first)path.push(b);
    if(last!==first)path.push(last);
    first=null;
  }
  function close(){
    flush();
    if(path.length&&path[0].t<=r.end&&path.at(-1).t>=r.start)paths.push(path);
    path=[];col=null;
  }
  for(let i=start;i<=end;i++){
    if(i===cuts[next]){close();next++}
    const frame=frames[i],t=frame.t-offset,c=Math.floor((frame.t-lo)/(hi-lo)*width);
    if(col!==c){flush();col=c}
    const speed=motion.speed(frame);
    if(!first)first=min=max=last={t,speed};
    else{
      last={t,speed};
      if(speed<min.speed)min=last;
      if(speed>max.speed)max=last;
    }
  }
  close();
  return paths;
}
// Include values at clipped edges, but never an out-of-view peak or a speed
// between two unrelated sections. Both routes share the same vertical scale.
function scaleFor(r,tracks,peak,local){
  let min=Infinity,max=-Infinity;
  if(local)for(const paths of tracks)for(const path of paths){
    for(let i=0;i<path.length;i++){
      const p=path[i];
      let v=p.speed;
      if(p.t<r.start||p.t>r.end){
        const other=path[i+(p.t<r.start?1:-1)];
        if(!other||p.t===other.t)continue;
        const t=clamp(p.t,r.start,r.end);
        v+=(other.speed-p.speed)*(t-p.t)/(other.t-p.t);
      }
      min=Math.min(min,v);max=Math.max(max,v);
    }
  }
  if(max<min)return {low:0,high:Math.max(1,peak)};
  const pad=Math.max(2,(max-min)*.07),step=10**Math.max(0,Math.floor(Math.log10((max-min+pad*2)/4)));
  return {low:Math.max(0,Math.floor((min-pad)/step)*step),high:Math.ceil((max+pad)/step)*step};
}
function create({get,time,pause,seek,toggle}){
  const $=id=>document.getElementById(id),bar=$('timeline'),c=$('graph'),head=$('playhead'),tip=$('hoverAt');
  const toolbar=document.createElement('div');
  toolbar.id='timelineTools';
  toolbar.setAttribute('role','group');
  toolbar.setAttribute('aria-label','时间轴缩放');
  const visible=document.createElement('span');
  visible.id='zoomSpan';visible.hidden=true;toolbar.append(visible);
  function button(id,label,desc,doIt){
    const b=document.createElement('button');b.id=id;b.type='button';b.textContent=label;
    b.setAttribute('aria-controls','timeline');b.setAttribute('aria-label',desc);b.title=desc;
    b.onclick=()=>{if(!get().busy)doIt()};
    toolbar.append(b);return b;
  }
  const less=button('zoomOut','−','缩小时间轴',()=>zoom(2));
  const more=button('zoomIn','+','放大时间轴',()=>zoom(.5));
  const whole=button('zoomReset','全程','显示完整录像时间轴',reset);
  $('frameNo').after(toolbar);
  const axis=document.createElement('span');
  axis.id='axisRange';axis.hidden=true;axis.title='当前可见区间的纵轴范围，主录像和对比录像使用相同刻度';
  document.querySelector('.graphTop .muted').before(axis);
  const help='滚轮缩放，拖动定位，Shift 加拖动或中键拖动平移，双击显示全程。聚焦后按加减键缩放，按 0 还原。';
  bar.setAttribute('aria-description',help);
  bar.setAttribute('aria-keyshortcuts','+ - 0 Home End ArrowLeft ArrowRight');
  toolbar.title=help;
  let range=null,recording=null,drag=null,lastTime=NaN,firstClick=null;
  function place(s){
    const ratio=(s.now-range.start)/Math.max(spanOf(range),1e-12);
    head.hidden=ratio< -EPS||ratio>1+EPS;
    head.style.left=clamp(ratio,0,1)*100+'%';
    bar.setAttribute('aria-valuenow',s.now.toFixed(3));
    bar.setAttribute('aria-valuetext',time(s.now)+' / '+time(s.replay.duration));
    lastTime=s.now;
  }
  function plot(){
    const s=get(),{replay,analysis,compare,comparison,offset,a,b,loop,review}=s;
    if(!replay||!analysis)return;
    const duration=replay.duration;
    if(recording!==replay||!range){recording=replay;range=windowAt(duration,0,duration)}
    const span=spanOf(range),full=span>=duration-EPS;
    less.disabled=whole.disabled=full;more.disabled=span<=MIN+EPS;
    visible.hidden=full;
    visible.textContent=span<60?Number(span.toFixed(3))+' s':time(span,false);
    visible.title='可见区间 '+time(range.start)+' – '+time(range.end);
    bar.dataset.start=String(range.start);bar.dataset.end=String(range.end);
    bar.dataset.zoomed=String(!full);
    bar.setAttribute('aria-valuemax',String(duration));place(s);
    const w=c.clientWidth,h=c.clientHeight,dpr=root.devicePixelRatio||1;
    if(!w||!h||!(span>0))return;
    const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
    if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
    const ctx=c.getContext('2d');ctx.setTransform(cw/w,0,0,ch/h,0,0);ctx.clearRect(0,0,w,h);
    const light=document.documentElement.dataset.theme==='light',ink=light?'#52656d':'#a4b6bd';
    const main=series(replay,analysis,range,w),other=compare&&comparison?series(compare,comparison,range,w,offset):[];
    const detail=!!review&&!full,baseline=h-22,top=7;
    const {low,high}=scaleFor(range,[main,other],Math.max(analysis.peak,comparison?.peak||0),detail);
    axis.hidden=!detail;axis.textContent=detail?low+'–'+high:'';
    const x=t=>(t-range.start)/span*w,y=d=>baseline-(baseline-top)*(d-low)/(high-low);
    const {marks,step}=ticks(range,w);
    ctx.font='11px Consolas, monospace';ctx.textBaseline='bottom';ctx.lineWidth=1;
    ctx.fillStyle=ink;
    const startText=time(range.start,step<1||!full),endText=time(range.end);
    ctx.textAlign='left';ctx.fillText(startText,0,h-1);
    ctx.textAlign='right';ctx.fillText(endText,w,h-1);
    const marginLeft=ctx.measureText(startText).width+10,marginRight=w-ctx.measureText(endText).width-10;
    ctx.textAlign='center';ctx.strokeStyle=light?'#20394616':'#ffffff13';ctx.beginPath();
    for(const t of marks){
      const px=Math.round(x(t))+.5,label=time(t,step<1),half=ctx.measureText(label).width/2;
      ctx.moveTo(px,top);ctx.lineTo(px,baseline);
      if(px-half>=marginLeft&&px+half<=marginRight)ctx.fillText(label,px,h-1);
    }
    ctx.stroke();
    for(const py of [baseline,Math.round((baseline+top)/2)]){
      ctx.strokeStyle=light?(py===baseline?'#aabbc3':'#d9e3e7'):(py===baseline?'#424e54':'#30393e');
      ctx.beginPath();ctx.moveTo(0,py+.5);ctx.lineTo(w,py+.5);ctx.stroke();
    }
    ctx.save();ctx.beginPath();ctx.rect(0,0,w,baseline+2);ctx.clip();
    function curve(r,paths,color,fill){
      const dots=span/r.duration*r.frames.length<w/9;
      const gradient=ctx.createLinearGradient(0,top,0,baseline);
      gradient.addColorStop(0,light?'#1390654a':'#55e4ac48');gradient.addColorStop(1,light?'#1390650d':'#55e4ac0b');
      ctx.lineWidth=1.5;ctx.strokeStyle=color;ctx.lineJoin='round';
      for(const p of paths){
        ctx.beginPath();ctx.moveTo(x(p[0].t),y(p[0].speed));
        for(let i=1;i<p.length;i++)ctx.lineTo(x(p[i].t),y(p[i].speed));
        ctx.stroke();
        if(fill&&p.length>1){
          ctx.lineTo(x(p.at(-1).t),baseline);ctx.lineTo(x(p[0].t),baseline);
          ctx.closePath();ctx.fillStyle=gradient;ctx.fill();
        }
        if(dots||p.length===1){
          ctx.fillStyle=color;ctx.beginPath();
          for(const pt of p){
            const px=x(pt.t),py=y(pt.speed);
            ctx.moveTo(px+1.8,py);ctx.arc(px,py,1.8,0,2*Math.PI);
          }
          ctx.fill();
        }
      }
    }
    curve(replay,main,light?'#047754':'#6ae1b4',true);
    if(compare&&comparison)curve(compare,other,light?'#b45008':'#ffae6a',false);
    ctx.fillStyle=light?'#3957519c':'#b9d6cd97';
    const jumps=analysis.jumps;
    for(let k=lower(jumps,range.start,j=>j.start);k<jumps.length&&jumps[k].start<=range.end;k++)
      ctx.fillRect(x(jumps[k].start)-.5,baseline-4,1,5);
    const cuts=analysis.cuts,ft=i=>replay.frames[i].t;
    ctx.fillStyle=light?'#b44807':'#ffa471';
    for(let k=lower(cuts,range.start,ft);k<cuts.length&&ft(cuts[k])<=range.end;k++)
      ctx.fillRect(x(ft(cuts[k]))-1,baseline-10,2,11);
    if(detail){
      const takeoff=x(review.start),landing=x(review.end);
      const close=landing-takeoff<70,bg=light?'#fffffff0':'#12171af0';
      ctx.font='600 11px "Microsoft YaHei UI","PingFang SC",sans-serif';
      ctx.textAlign='left';ctx.textBaseline='middle';
      for(const [text,px,color] of [['起跳',takeoff,light?'#006949':'#79efc1'],['落地',landing,light?'#7840ae':'#dab0ff']]){
        if(px< -EPS||px>w+EPS)continue;
        const first=px===takeoff;
        const near=clamp(px+(first?5:-27),3,w-25);
        const outside=first?clamp(px-27,3,w-53):clamp(px+5,31,w-25);
        const left=close?outside:near;
        ctx.fillStyle=color;ctx.fillRect(clamp(Math.floor(px),0,w-1),1,1,baseline);
        ctx.fillStyle=bg;ctx.fillRect(left-2,0,26,15);
        ctx.fillStyle=color;ctx.fillText(text,left,8);
      }
    }else if(a!=null||b!=null){
      const p=clamp(x(a??0),0,w),q=clamp(x(b??duration),0,w);
      ctx.fillStyle=light?(loop?'#3479eb30':'#3479eb16'):(loop?'#8cd3ff23':'#8cd3ff0c');
      if(q>p)ctx.fillRect(p,0,q-p,baseline);
      for(const [key,t] of [['A',a],['B',b]])if(t!=null&&t>=range.start&&t<=range.end){
        ctx.fillStyle=light?'#144ca3':'#aedbff';const px=x(t),right=px>w-17;
        ctx.fillRect(px-1,0,2,baseline);ctx.textAlign=right?'right':'left';
        ctx.fillText(key,px+(right?-4:4),13);
      }
    }
    ctx.restore();
  }
  function update(){
    const s=get();
    if(!s.replay)return;
    if(!range||recording!==s.replay){plot();return}
    if(!drag&&s.now!==lastTime&&(s.now<range.start-EPS||s.now>range.end+EPS)){
      const width=spanOf(range);
      range=windowAt(s.replay.duration,s.now-width*(s.running ? .16 : .5),width);
      tip.hidden=true;plot();return;
    }
    place(s);
  }
  function show(r){
    range=r;recording=get().replay;tip.hidden=true;plot();
  }
  function reset(){
    const {replay}=get();if(!replay)return;
    drag=firstClick=null;bar.classList.remove('panning');
    show(windowAt(replay.duration,0,replay.duration));
  }
  function focus(start,end){
    const {replay}=get();
    if(!replay||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return;
    const span=Math.max(MIN,end-start);
    show(windowAt(replay.duration,(start+end-span)/2,span));
  }
  function zoom(factor,fraction){
    const s=get();if(!range||drag||s.busy||!s.replay)return;
    const u=(s.now-range.start)/spanOf(range);
    show(zoomAt(s.replay.duration,range,factor,fraction??(u>=0&&u<=1?u:.5)));
  }
  function cursor(e){
    const rect=bar.getBoundingClientRect();
    const x=clamp(e.clientX-rect.left,0,rect.width);
    return {x,width:rect.width,fraction:rect.width?x/rect.width:0};
  }
  function move(e){
    if(!range||drag&&drag.id!==e.pointerId)return;
    const {x,width,fraction}=cursor(e),s=get();
    if(!width||!s.replay||s.busy)return;
    if(drag?.pan){
      const span=spanOf(drag.range);
      show(windowAt(s.replay.duration,drag.range.start+(drag.x-e.clientX)/width*span,span));return;
    }
    const t=at(range,fraction),ix=motion.index(s.replay,t),f=s.replay.frames[ix];
    const interrupted=f&&t>f.t+EPS&&s.analysis.cuts[lower(s.analysis.cuts,ix+1,v=>v)]===ix+1;
    const v=motion.speed(motion.sample(s.replay,t));
    tip.textContent=time(t)+' · '+(interrupted?'轨迹断点':v.toFixed(1)+' u/s');
    tip.hidden=false;
    const half=tip.offsetWidth/2;
    tip.style.left=clamp(x,half,width-half)+'px';
    if(drag)seek(t);
  }
  bar.onpointerdown=e=>{
    if(drag||e.button>1||get().busy||!range)return;
    const pan=e.shiftKey||e.button===1,s=get();
    if(pan&&spanOf(range)>=s.replay.duration-EPS)return;
    bar.setPointerCapture(e.pointerId);
    if(pan)e.preventDefault();
    if(!pan&&(!firstClick||e.timeStamp-firstClick.stamp>550||Math.abs(e.clientX-firstClick.x)>5))
      firstClick={x:e.clientX,stamp:e.timeStamp,t:s.now};
    drag={id:e.pointerId,pan,x:e.clientX,range,resume:s.running};
    bar.classList.toggle('panning',pan);if(!pan)pause();
    move(e);
  };
  bar.onpointermove=move;bar.onpointerleave=()=>{tip.hidden=true};
  bar.onpointerup=bar.onpointercancel=bar.onlostpointercapture=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(e.type==='pointerup')move(e);
    const {resume,pan}=drag;
    drag=null;tip.hidden=true;bar.classList.remove('panning');
    const s=get();
    if(e.type==='pointerup'&&resume&&!pan&&!s.running&&!s.busy&&s.now<s.replay.duration)toggle();
  };
  root.addEventListener('blur',()=>{drag=firstClick=null;tip.hidden=true;bar.classList.remove('panning')});
  bar.addEventListener('wheel',e=>{
    if(!e.deltaY||e.ctrlKey||e.metaKey||!range||get().busy||drag)return;
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?120:1);
    zoom(Math.pow(2,clamp(delta/135,-2,2)),cursor(e).fraction);
    move(e);
  },{passive:false});
  bar.ondblclick=e=>{
    if(get().busy||e.button)return;
    const old=firstClick;reset();
    if(old&&e.timeStamp-old.stamp<750&&Math.abs(e.clientX-old.x)<=5)seek(old.t);
  };
  bar.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||get().busy)return;
    if(['Equal','NumpadAdd'].includes(e.code))zoom(.5);
    else if(['Minus','NumpadSubtract'].includes(e.code))zoom(2);
    else if(['Digit0','Numpad0'].includes(e.code))reset();
    else return;
    e.preventDefault();e.stopPropagation();
  };
  return {reset,plot,update,focus};
}
const api=Object.freeze({create,windowAt,zoomAt,at,ticks,series,scaleFor});
root.UKDTimeline=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
