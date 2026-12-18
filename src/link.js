// UKS schema 2: orthographic reference layers and reusable editor cameras.
// Existing geometry, entity text, WAD bytes and path metadata never change.
(function (root) {
'use strict';
const LIMIT=128*1024*1024, TAG='UKD/1', axes=[['x','y'],['x','z'],['y','z']];
function fail(message,code='UKS_PROJECT'){
  const e=new Error(message);e.code=code;throw e;
}
function checkSize(s){
  if(typeof s!=='string'||s.length>LIMIT||new TextEncoder().encode(s).length>LIMIT)
    fail('工程超过 UKS 的 128 MiB 上限，请精简资源后重试。','PROJECT_SIZE');
}
function readProject(text){
  checkSize(text);
  let p;
  try{p=JSON.parse(text.replace(/^\uFEFF/,''))}catch{fail('工程内容无效，请选择从 UKS 保存的 .uks.json 文件。')}
  if(p?.editor!=='UKS'||(p.schemaVersion??p.version)!==2||typeof p.source!=='string'||
    !/"classname"\s+"worldspawn"/i.test(p.source)||!/^[\w-]{1,45}$/.test(p.name??'')||
    typeof p.name!=='string'||(p.library!=null&&typeof p.library!=='string'))
    fail('仅支持 UKS 三视图工程（.uks.json，版本 2）。请先在 UKS 中打开地图并保存工程。');
  p.meta??={};
  const m=p.meta;
  if(!m||typeof m!=='object'||Array.isArray(m))fail('工程的场景信息无效。');
  for(const [key,n] of [['backdrops',3],['cameras',8192],['paths',8192],['groups',32768]]){
    if(key in m&&(!Array.isArray(m[key])||m[key].length>n))fail('工程的场景列表无效，请在 UKS 中检查后重新保存。');
  }
  return p;
}
function isBreak(a,b){
  if(!a||!b||b.cut||b.teleport||b.break||b.breakBefore||b.discontinuity||a.section!==b.section)return true;
  const dt=b.t-a.t;
  if(dt<0||dt>.32)return true;
  const gap=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  // Allow for ducking and for the different sampling rates of old demos.
  const v=Math.max(Math.hypot(a.vx||0,a.vy||0,a.vz||0),Math.hypot(b.vx||0,b.vy||0,b.vz||0));
  return gap>Math.max(44,Math.min(2200,Math.max(1050,v*1.4))*dt+24);
}
// Keep absolute DEM timestamps, including the estimated contact between two
// bhops. The playback lead-in and tail are deliberately not part of the map.
function excerpt(replay,detail){
  const frames=replay?.frames,{start,end}=detail||{};
  if(!Array.isArray(frames)||frames.length<2||frames.length>2e6||
     !Number.isFinite(start)||!Number.isFinite(end)||end<=start||
     start<frames[0].t||end>frames.at(-1).t)
    fail('单跳的起落时间超出可用录像范围。','BAD_TRACK');
  // Resolving lazily avoids a circular import: Motion also uses isBreak.
  const motion=root.Motion||(typeof module!=='undefined'&&module.exports&&require('./motion.js'));
  const first=motion.index(replay,start),last=motion.index(replay,end);
  const through=last+(frames[last].t<end?1:0);
  for(let i=first+1;i<=through;i++){
    if(isBreak(frames[i-1],frames[i]))
      fail('所选跳跃跨越了录像断点，请选择一段连续轨迹。','BAD_TRACK');
  }
  const clip=[motion.sample(replay,start)];
  for(let i=first+1;i<=last&&frames[i].t<end;i++)clip.push({...frames[i]});
  clip.push(motion.sample(replay,end));
  return {map:replay.map,duration:end,frames:clip};
}
function distance2(a,b,p){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=dx*dx+dy*dy+dz*dz;
  const x=p.x-a.x,y=p.y-a.y,z=p.z-a.z;
  const d=l?Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/l)):0;
  return (x-d*dx)**2+(y-d*dy)**2+(z-d*dz)**2;
}
// Local Ramer-Douglas-Peucker with bounded windows. Never simplify across
// teleports. A half-unit error budget keeps curved jumps legible close up.
function simplify(frames){
  const parts=[];let start=0,count=0;
  function segment(end){
    const points=[frames[start]];
    function reduce(i,j){
      const a=frames[i],b=frames[j];let max=.25,k=-1;
      for(let h=i+1;h<j;h++){
        const d=distance2(a,b,frames[h]);if(d>max){max=d;k=h}
      }
      if(k>=0){reduce(i,k);reduce(k,j)}
      else if(distance2(points[points.length-1],points[points.length-1],b)>.0001)points.push(b);
    }
    for(let i=start;i<end;i+=96)reduce(i,Math.min(i+96,end));
    parts.push(points);count+=points.length;start=end+1;
  }
  for(let i=0;i<frames.length;i++){
    const f=frames[i];
    if(!f||!Number.isFinite(f.t)||f.t<0||(i&&f.t<frames[i-1].t)||
      ![f.x,f.y,f.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=65535))
      fail('录像中有无效时间或坐标，无法生成轨迹。','BAD_TRACK');
    if(i&&isBreak(frames[i-1],f))segment(i-1);
  }
  segment(frames.length-1);
  if(parts.length>8192)fail('录像中断点过多，请先检查录像的时间和坐标。','BAD_TRACK');
  return {parts,count};
}
function nearest(frames,t){
  let lo=0,hi=frames.length-1;
  while(lo<hi){const k=(lo+hi)>>>1;if(frames[k].t<t)lo=k+1;else hi=k}
  return lo>0&&t-frames[lo-1].t<frames[lo].t-t?frames[lo-1]:frames[lo];
}
function stamp(t){
  const ms=Math.round(t*1000);
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
function camera(f,label){
  const deg=Math.PI/180,y=(Number.isFinite(f.yaw)?f.yaw%360:0)*deg;
  const p=(Number.isFinite(f.pitch)?Math.min(89.9,Math.max(-89.9,(f.pitch%360+540)%360-180)):0)*deg;
  const r=96*Math.cos(p);
  return {name:'UKD · '+label+' '+stamp(f.t),eye:[f.x,f.y,f.z],
    target:[f.x+r*Math.cos(y),f.y+r*Math.sin(y),f.z-96*Math.sin(p)],active:false,ukd:TAG};
}
// A fixed palette keeps each PNG compact even for hour-long recordings.
// Run-only fixed Huffman DEFLATE needs no renderer, Node module or network.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let j=0;j<8;j++)i=(i&1)?(i>>>1)^0xedb88320:i>>>1;
  return i>>>0;
});
function put32(a,n){a.push(n>>>24,(n>>>16)&255,(n>>>8)&255,n&255)}
function chunk(a,type,bytes){
  put32(a,bytes.length);let crc=0xffffffff;
  function add(x){a.push(x);crc=crcTable[(crc^x)&255]^(crc>>>8)}
  for(const x of type)add(x.charCodeAt(0));
  for(const n of bytes)add(n);
  put32(a,~crc);
}
const lengthBase=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
const reversed=Uint16Array.from({length:288},(_,i)=>{
  let c=i<144?48+i:i<256?400+i-144:i<280?i-256:192+i-280,v=0;
  for(let j=0;j<(i<144?8:i<256?9:i<280?7:8);j++){v=(v<<1)|(c&1);c>>>=1}
  return v;
});
function compress(data){
  const buf=new Uint8Array(data.length+32);let pos=0,bits=0,nBits=0;
  function put(v,n){
    bits|=v<<nBits;nBits+=n;
    while(nBits>=8){buf[pos++]=bits&255;bits>>>=8;nBits-=8}
  }
  buf[pos++]=0x78;buf[pos++]=1;put(3,3);
  let s1=1,s2=0;
  for(let i=0;i<data.length;){
    const value=data[i++];put(reversed[value],8);
    const start=i;
    while(i<data.length&&value===data[i]&&i-start<258)i++;
    const n=i-start+1;
    s2=(s2+n*s1+value*n*(n+1)/2)%65521;s1=(s1+value*n)%65521;
    if(n<=3){for(let j=1;j<n;j++)put(reversed[value],8);continue}
    let k=28;while(lengthBase[k]>n-1)k--;
    const sym=257+k;put(reversed[sym],sym<280?7:8);
    put(n-1-lengthBase[k],k===28||k<8?0:(k>>>2)-1);
    put(0,5); // distance one
  }
  put(0,7);if(nBits)buf[pos++]=bits;
  buf[pos++]=s2>>>8;buf[pos++]=s2&255;buf[pos++]=s1>>>8;buf[pos++]=s1&255;
  return buf.subarray(0,pos);
}
function png(width,height,data){
  const file=[137,80,78,71,13,10,26,10],header=[];
  put32(header,width);put32(header,height);header.push(8,3,0,0,0);
  chunk(file,'IHDR',header);
  chunk(file,'PLTE',[0,0,0,15,37,53,46,223,224,147,246,164,255,99,132,255,209,72,255,255,255]);
  chunk(file,'tRNS',[0]);chunk(file,'IDAT',compress(data));chunk(file,'IEND',[]);
  const strings=[];for(let i=0;i<file.length;i+=16384)strings.push(String.fromCharCode(...file.slice(i,i+16384)));
  return 'data:image/png;base64,'+btoa(strings.join(''));
}
function backdrop(parts,current,[a,b],markers){
  let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity,total=0;
  for(const pts of parts){
    let last=null;
    for(const f of pts){
      left=Math.min(left,f[a]);right=Math.max(right,f[a]);low=Math.min(low,f[b]);high=Math.max(high,f[b]);
      if(last)total+=Math.hypot(f[a]-last[a],f[b]-last[b]);last=f;
    }
  }
  const x=(left+right)/2,y=(low+high)/2;
  const unit=Math.max(Math.max(256,right-left,high-low)/1536,total/950000);
  const width=Math.max(128,Math.ceil((right-left)/unit)+64),height=Math.max(128,Math.ceil((high-low)/unit)+64);
  if(width*unit>65536||height*unit>65536)fail('轨迹范围太大，无法与 UKS 视图对齐。','BAD_TRACK');
  const pixels=new Uint8Array((width+1)*height);
  const project=f=>[Math.round((f[a]-x)/unit+(width-1)/2),Math.round((y-f[b])/unit+(height-1)/2)];
  const brushes=new Map();
  function disk(cx,cy,r,col){
    if(!brushes.has(r))brushes.set(r,Array.from({length:r*2+1},(_,j)=>Math.round(Math.sqrt(r*r-(j-r)**2))));
    const brush=brushes.get(r);
    // The 32-pixel margin leaves room for every radius, including endpoints.
    for(let j=0,row=(cy-r)*(width+1)+cx+1;j<brush.length;j++,row+=width+1){
      const span=brush[j];pixels.fill(col,row-span,row+span+1);
    }
  }
  for(const [r,col]of [[6,1],[4,2]])for(const pts of parts){
    let [sx,sy]=project(pts[0]);disk(sx,sy,r,col);
    for(let i=1;i<pts.length;i++){
      const [tx,ty]=project(pts[i]),dx=tx-sx,dy=ty-sy,steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/2);
      for(let k=1;k<=steps;k++)disk(sx+Math.round(dx*k/steps),sy+Math.round(dy*k/steps),r,col);
      sx=tx;sy=ty;
    }
  }
  const first=parts[0][0],last=parts[parts.length-1].at(-1);
  for(const [f,col] of markers||[[first,3],[last,4],[current,5]]){
    const [px,py]=project(f);
    // Keep numerically simplified near-edge samples inside the padding.
    disk(px,py,17,1);disk(px,py,13,col);disk(px,py,5,1);
  }
  const src=png(width,height,pixels);
  if(src.length>6e6)fail('参考层超过 UKS 底图大小上限，请缩短录像。','PROJECT_SIZE');
  return {src,visible:true,width:width*unit,x,y,opacity:100,ukd:TAG};
}
function create(projectText,replay,options={}){
  const p=readProject(projectText),m=p.meta;
  const map=String(replay?.map??'').split(/[\\/]/).pop().replace(/\.bsp$/i,'');
  if(!map||map.length>255||/[\x00-\x1f\x7f]/.test(map))fail('录像缺少地图名，无法与工程核对。','BAD_TRACK');
  if(map.toLowerCase()!==p.name.toLowerCase()&&options.allowMismatch!==true)
    fail('录像地图“'+map+'”与工程“'+p.name+'”名称不同。请确认是同一版本、同一坐标系的地图。','MAP_MISMATCH');
  m.backdrops??=[];m.cameras??=[];
  const available=axes.map((_,i)=>options.replaceBackdrops===true||!m.backdrops[i]?.src||m.backdrops[i]?.ukd===TAG);
  if(!available.some(Boolean))
    fail('工程三个视图均有底图。请确认是否仅在新副本中用轨迹替换这些底图。','BACKDROPS_FULL');
  const jump=options.jump;
  if(jump&&(!Number.isSafeInteger(jump.index)||jump.index<0||jump.index>=2e6))
    fail('无法确定跳跃序号，请重新选择。','BAD_TRACK');
  const frames=jump?excerpt(replay,jump).frames:replay.frames;
  if(!Array.isArray(frames)||!frames.length||frames.length>2e6)fail('缺少可用轨迹或帧数超过 200 万。','BAD_TRACK');
  const {parts,count}=simplify(frames),start=frames[0],end=frames.at(-1);
  const selected=nearest(frames,Number.isFinite(options.time)?options.time:start.t);
  let pins,markers;
  if(jump){
    const peak=Number.isFinite(jump.peakTime)?nearest(frames,jump.peakTime):
      frames.reduce((p,f)=>Math.hypot(f.vx,f.vy)>Math.hypot(p.vx,p.vy)?f:p);
    // Resolve duplicate instants before drawing. Draw endpoints last so a
    // nearby current/peak marker never hides a takeoff or landing ring.
    const seen=new Set();
    pins=[];markers=[];
    for(const [f,label,color] of [[start,'起跳',3],[end,'落地',4],[peak,'峰速',6],[selected,'当前',5]]){
      if(seen.has(f.t))continue;
      seen.add(f.t);
      pins.push([f,'第 '+(jump.index+1)+' 跳·'+label]);
      markers.unshift([f,color]);
    }
  }
  let views=0;
  for(let i=0;i<3;i++)if(available[i]){m.backdrops[i]=backdrop(parts,selected,axes[i],markers);views++}
  const existing=m.cameras.filter(c=>c?.ukd!==TAG),bookmarks=new Map();
  for(const [f,label] of pins||[[selected,'当前'],[start,'起点'],[end,'终点'],
    ...[1,2,3].map(k=>[nearest(frames,start.t+(end.t-start.t)*k/4),k*25+'%'])]){
    if(!bookmarks.has(f.t)&&existing.length+bookmarks.size<8192)bookmarks.set(f.t,camera(f,label));
  }
  // Append instead of prepending: native project camera indices stay stable.
  m.cameras=existing.concat([...bookmarks.values()]);
  const stats={map,project:p.name,views,kept:3-views,cameras:bookmarks.size,segments:parts.length,points:count,time:selected.t};
  const text=JSON.stringify(p);checkSize(text);
  return {text,filename:p.name+'_UKD'+(jump?'_Jump'+(jump.index+1):'')+'.uks.json',stats};
}
const api=Object.freeze({create,isBreak,excerpt});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UKDLink=api;
})(globalThis);
