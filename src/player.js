'use strict';
(()=>{
const $=id=>document.getElementById(id),bridge=window.nativeUKD;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),pad=(x,n=2)=>String(x).padStart(n,'0');
function time(s,ms=true){
 const m=Math.round(Math.max(0,s)*1000);
 return pad(Math.floor(m/60000))+':'+pad(Math.floor(m/1000)%60)+(ms?'.'+pad(m%1000,3):'')
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
let version='0.2',folder='',running=false,busy=false,dirty=true,replay,analysis,compare=null,comparison=null,offset=0,now=0,last=0,rate=1,loop=false,a=null,b=null,tracking=true;
let fileName='',mapFile=null,level=null,wads=[],mapNote='',viewer=null,toastTimer,tipTimer,active=-1,programScroll=0,followUntil=0;
const keycaps=[...document.querySelectorAll('.keyboard kbd')].map(key=>[key,Number(key.dataset.key)]);
let inputTrack,inferMJ=false,pulseStart=0;
function toast(text,delay=3100){
 clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=!text;
 if(text&&delay)toastTimer=setTimeout(()=>{$('toast').hidden=true},delay)
}
function popup(title,content,actions=[['知道了',true]],list){
 pause();
 return new Promise(resolve=>{
  const d=$('modal');$('modalTitle').textContent=title;$('body').replaceChildren();
  if(typeof content==='string')$('body').textContent=content;
  else for(const [k,v]of content){
   const p=el('p');p.append(el('strong',k),document.createTextNode('\n'+v));$('body').append(p)
  }
  $('actions').replaceChildren();let result=null;
  const finish=v=>{result=v;d.close()};
  $('dismiss').onclick=()=>finish(null);
  if(list)list.forEach((f,i)=>{const e=el('button',f.label||f.name);e.onclick=()=>finish(i);$('body').append(e)});
  actions.forEach(([label,v],i)=>{const e=el('button',label,i===actions.length-1&&v!=null?'primary':'');e.onclick=()=>finish(v);$('actions').append(e)});
  d.onclose=()=>{resolve(result);d.onclose=null};
  d.showModal();$('body').scrollTop=0;
 })
}
function task(fn){return async(...args)=>{
 if(busy||$('modal').open)return;
 busy=true;pause();viewer?.blur();toast('');
 try{await fn(...args)}
 catch(e){toast('');await popup('暂时无法完成',e.message||String(e))}
 finally{busy=false}
}}
function changed(){dirty=true}
function camera(m){
 for(const b of document.querySelectorAll('[data-mode]')){
  b.classList.toggle('active',b.dataset.mode===m);b.setAttribute('aria-pressed',String(b.dataset.mode===m))
 }
 $('viewport').dataset.camera=m;document.querySelector('.crosshair').hidden=m!=='pov';
 clearTimeout(tipTimer);$('hint').textContent=m==='free'?'拖动转向　WASD 移动　Q / E 升降　Shift 加速':'';
 tipTimer=setTimeout(()=>$('hint').textContent='',4000)
}
try{viewer=SceneView.create($('viewport'),{dirty:changed,mode:camera})}
catch(e){console.error(e);$('hint').textContent='3D 渲染不可用。可继续查看数据与导出轨迹。';for(const btn of document.querySelectorAll('[data-mode],#track'))btn.disabled=true}
function playState(){
 $('play').setAttribute('aria-label',running?'暂停':'播放');icon($('play').firstElementChild,running?'pause':'play')
}
function pause(){if(running){running=false;media.audio.pause();playState();changed()}}
function toggle(){
 if(busy||$('modal').open)return;
 if(running){pause();return}
 if(now>=replay.duration-.00001||loop&&(now<(a??0)||now>=(b??replay.duration)))seek(loop?(a??0):0);
 pulseStart=now;running=true;last=performance.now();media.audio.play(now,rate);playState()
}
function seek(t,advance=false){now=clamp(t,0,replay.duration);if(!advance){pulseStart=now;media.audio.seek(now)}changed()}
function step(sign){
 pause();const i=Motion.index(replay,now),list=replay.frames;
 const n=sign<0&&now-list[i].t>.00001?i:i+sign;seek(list[clamp(n,0,list.length-1)].t)
}
function jumpIndex(t){
 let l=0,r=analysis.jumps.length;
 while(l<r){const i=(l+r)>>>1;if(analysis.jumps[i].start<=t)l=i+1;else r=i}
 return l-1
}
function jump(sign){
 const i=sign>0?jumpIndex(now+.0001)+1:jumpIndex(now-.02);
 followUntil=0;seek(analysis.jumps[i]?.start??(sign>0?replay.duration:0));scrollJump(i)
}
function refreshLoop(){
 for(const [id,x]of [['a',a],['b',b]]){
  $(id).classList.toggle('on',x!=null);$(id).title=x==null?'设定循环'+(id==='a'?'起点 · I':'终点 · O'):time(x)+' · 再次点击取消'
 }
 $('loop').classList.toggle('on',loop);$('loop').setAttribute('aria-pressed',String(loop));$('clearLoop').hidden=a==null&&b==null;
 plot()
}
function mark(k){
 if(k==='a'){
  if(a==null&&now>=(b??replay.duration)-.005)return toast('A 点须在终点之前。');
  a=a==null?now:null
 }else{
  if(b==null&&now<=(a??0)+.005)return toast('B 点须在起点之后。');
  b=b==null?now:null
 }
 if(a!=null&&b!=null)loop=true;else if(a==null&&b==null)loop=false;
 refreshLoop()
}
function graphData(r){
 // Interpolate empty bins between samples. Using zeros here would draw false stops.
 const n=Math.max(2,Math.min(r.frames.length,9000)),out=new Float32Array(n).fill(-1);
 for(const f of r.frames){
  const col=clamp(Math.round(f.t/Math.max(.001,r.duration)*(n-1)),0,n-1);
  out[col]=Math.max(out[col],Motion.speed(f))
 }
 let prev=0;
 for(let i=1;i<n;i++){
  if(out[i]<0&&i<n-1)continue;
  if(out[i]<0)out[i]=out[prev];
  for(let j=prev+1;j<i;j++)out[j]=out[prev]+(out[i]-out[prev])*(j-prev)/(i-prev);
  prev=i
 }
 return out
}
let points,otherPoints;
function plot(){
 if(!replay)return;
 const c=$('graph'),w=c.clientWidth,h=c.clientHeight,ratio=window.devicePixelRatio||1;
 if(!w||!h)return;
 c.width=Math.round(w*ratio);c.height=Math.round(h*ratio);
 const ctx=c.getContext('2d');ctx.scale(ratio,ratio);
 // Route colors retain their meaning across every interface skin.
 const light=document.documentElement.dataset.theme==='light',ink=light?'#52656d':'#93a5ad';
 const baseline=h-22,top=7,max=Math.max(1,analysis.peak,comparison?.peak||0),duration=Math.max(.001,replay.duration);
 const x=t=>w*t/duration;
 ctx.font='11px Consolas, monospace';ctx.textBaseline='bottom';ctx.lineWidth=1;
 const spacing=[.05,.1,.2,.25,.5,1,2,3,5,10,15,20,30,45,60,90,120,180,300,600,900,1800,3600,7200,10800,21600,43200].find(s=>s>=duration*85/w)||43200;
 const grid=Math.floor(duration/spacing),endLabel=time(duration,true),endLeft=w-ctx.measureText(endLabel).width-14;
 for(let k=0;k<=grid;k++){
  const px=Math.round(x(k*spacing))+.5,label=time(k*spacing,spacing<1);
  if(k&&px+ctx.measureText(label).width/2>endLeft)break;
  ctx.textAlign=k===0?'left':'center';
  ctx.strokeStyle=light?'#20394616':'#ffffff0f';ctx.beginPath();ctx.moveTo(px,top);ctx.lineTo(px,baseline);ctx.stroke();
  ctx.fillStyle=ink;ctx.fillText(label,px,h-1)
 }
 ctx.fillStyle=ink;ctx.textAlign='right';ctx.fillText(endLabel,w,h-1);
 for(const y of [baseline,Math.round((baseline+top)/2)]){
  ctx.strokeStyle=light?(y===baseline?'#aabbc3':'#d9e3e7'):(y===baseline?'#424e54':'#30393e');ctx.beginPath();ctx.moveTo(0,y+.5);ctx.lineTo(w,y+.5);ctx.stroke()
 }
 function curve(data,dur,shift,color,fill){
  ctx.beginPath();const mul=dur/(data.length-1);
  for(let i=0;i<data.length;i++){
   const px=x(mul*i-shift),py=baseline-(baseline-top)*data[i]/max;
   if(!i)ctx.moveTo(px,py);else ctx.lineTo(px,py)
  }
  ctx.lineWidth=1.6;ctx.strokeStyle=color;ctx.stroke();
  if(fill){
   ctx.lineTo(w,baseline);ctx.lineTo(0,baseline);ctx.closePath();const gr=ctx.createLinearGradient(0,top,0,baseline);
   gr.addColorStop(0,light?'#1390654a':'#55e4ac48');gr.addColorStop(1,light?'#1390650d':'#55e4ac0b');ctx.fillStyle=gr;ctx.fill()
  }
 }
 curve(points,duration,0,light?'#047754':'#6ae1b4',true);
 if(compare)curve(otherPoints,compare.duration,offset,light?'#b45008':'#ffae6a',false);
 for(const j of analysis.jumps){ctx.fillStyle=light?'#3957519c':'#b9d6cd97';ctx.fillRect(x(j.start)-.5,baseline-4,1,5)}
 for(const id of analysis.cuts){ctx.fillStyle=light?'#b44807':'#ffa471';ctx.fillRect(x(replay.frames[id].t)-1,baseline-9,2,9)}
 if(a!=null||b!=null){
  const p=x(a??0),q=x(b??duration);
  ctx.fillStyle=light?(loop?'#3479eb30':'#3479eb16'):(loop?'#8cd3ff23':'#8cd3ff0c');ctx.fillRect(p,0,q-p,baseline);
  for(const [k,t]of [['A',a],['B',b]])if(t!=null){
   ctx.fillStyle=light?'#144ca3':'#aedbff';ctx.fillRect(x(t)-1,0,2,baseline);ctx.textAlign=t>duration*.95?'right':'left';ctx.fillText(k,x(t)+(t>duration*.95?-4:4),13)
  }
 }
}
const panel=$('jumps'),lineHeight=37;
function rows(){
 const all=analysis.jumps;if(!all.length)return;
 const lo=Math.max(0,Math.floor(panel.scrollTop/lineHeight)-3),hi=Math.min(all.length,lo+Math.ceil(panel.clientHeight/lineHeight)+8);
 const holder=panel.firstElementChild;if(!holder)return;
 const frag=document.createDocumentFragment();
 for(let i=lo;i<hi;i++){
  const j=all[i],r=el('button',null,'jump'+(active===i?' chosen':''));
  r.style.top=i*lineHeight+'px';r.dataset.jump=i;
  const duration=(j.end-j.start).toFixed(3);
  r.title='第 '+(i+1)+' 跳　滞空 '+duration+' 秒　高差 '+j.height.toFixed(1)+' u　落地 '+j.landSpeed.toFixed(1)+' u/s';
  for(const v of [pad(i+1),time(j.start).slice(0,-1),j.speed.toFixed(1),j.distance.toFixed(1)])r.append(el('span',v));
  r.onclick=()=>{followUntil=0;seek(j.start);toast(r.title,2600)};
  frag.append(r)
 }
 holder.replaceChildren(frag)
}
function scrollJump(i){
 if(i<0||i>=analysis.jumps.length||performance.now()<followUntil)return;
 const y=i*lineHeight;
 if(y<panel.scrollTop||y+lineHeight>panel.scrollTop+panel.clientHeight){programScroll=performance.now()+120;panel.scrollTop=Math.max(0,y-Math.floor(panel.clientHeight*.4))}
}
panel.onscroll=()=>{if(performance.now()>programScroll)followUntil=performance.now()+2500;rows()};
panel.onwheel=()=>{followUntil=performance.now()+2600};
new ResizeObserver(()=>{if(analysis){rows();plot()}}).observe(panel);
new ResizeObserver(()=>plot()).observe($('timeline'));
function draw(dt){
 const f=Motion.sample(replay,now),v=Motion.speed(f),ct=now+offset,bf=compare&&ct>=0&&ct<=compare.duration?Motion.sample(compare,ct):null;
 const ix=Motion.index(replay,now);
 $('speed').textContent=v.toFixed(1);$('hudSpeed').textContent=Math.round(v);
 $('meter').style.width=clamp(v/Math.max(1,analysis.peak)*100,0,100)+'%';
 $('vertical').textContent=f.vz.toFixed(1);
 $('state').textContent=f.onground?'地面':'腾空';$('state').classList.toggle('floor',!!f.onground);
 const labels=$('xyz').querySelectorAll('b');
 [f.ox,f.oy,f.oz].forEach((val,i)=>labels[i].textContent=Math.round(val));
 $('cur').textContent=time(now);$('frameNo').textContent='帧 '+(ix+1).toLocaleString('en-US')+' / '+replay.frames.length.toLocaleString('en-US');
 $('playhead').style.left=(now/Math.max(.001,replay.duration)*100)+'%';$('timeline').setAttribute('aria-valuenow',now.toFixed(3));
 const keys=Motion.keyState(replay,inputTrack,ix,inferMJ,running?Math.max(pulseStart,now-.085*rate):Infinity);
 for(const [key,bit] of keycaps){
  key.classList.toggle('held',!!(keys.held&bit));key.classList.toggle('recent',!!(keys.recent&bit))
 }
 $('miniJump').classList.toggle('inferred',keys.inferred);
 $('miniJump').setAttribute('aria-label',keys.inferred?'MJ 推测的滚轮蹲小跳':'MJ 滚轮上滑蹲小跳');
 const j=jumpIndex(now);
 if(j!==active){active=j;scrollJump(j);rows()}
 if(compare)$('compareName').textContent=compare.filename+'　'+(bf?Motion.speed(bf).toFixed(1)+' u/s':ct<0?'未开始':'已结束');
 viewer?.render(f,now,bf,ct,dt)
}
function tick(stamp){
 const elapsed=Math.max(0,(stamp-last)*.001);last=stamp;
 if(running){
  let t=now+elapsed*rate;
  const end=loop?(b??replay.duration):replay.duration;
  if(t>=end){
   if(loop){const low=a??0;t=low+(t-low)%Math.max(.001,end-low);pulseStart=low;media.audio.seek(low)}
   else{t=end;pause()}
  }
  seek(t,true);if(running)media.audio.tick(now,rate)
 }
 if(dirty||viewer?.moving){dirty=false;draw(Math.min(.08,elapsed))}
 requestAnimationFrame(tick)
}
function clearCompare(){
 compare=comparison=otherPoints=null;offset=0;
 $('compareHud').hidden=$('compareLegend').hidden=true;$('compare').classList.remove('active');viewer?.compare(null);plot();changed()
}
function shift(v){
 offset=compare?clamp(Math.round(v*1000)/1000,-replay.duration,compare.duration):0;
 const value=offset.toFixed(3).replace(/(\.\d)00$/,'$1').replace(/(\.\d{2})0$/,'$1');
 $('offset').textContent=(offset>0?'+':'')+value+' s';
 $('align').disabled=!analysis.jumps.length||!comparison?.jumps.length;
 plot();changed()
}
function addComparison(r){
 compare=r;comparison=Motion.analyze(r);otherPoints=graphData(r);
 $('compareHud').hidden=$('compareLegend').hidden=false;$('compare').classList.add('active');viewer?.compare(r,comparison);
 shift(0);toast('橙色为对比录像，可按首跳对齐或用 − / + 微调')
}
function install(r,name,info){
 replay=r;analysis=Motion.analyze(r);inputTrack=Motion.keyTrack(r);points=graphData(r);fileName=name;
 clearCompare();level=info.level;mapFile=info.file;wads=info.wads;mapNote=info.note||'';
 viewer?.load(r,analysis,level);now=r.example?1.93:0;active=-1;followUntil=0;
 $('mapTitle').textContent=r.map;$('badge').textContent=r.example?'内置示例':'POV';$('fileInfo').title=name+' · 点击查看详情';
 $('total').textContent=time(r.duration);$('timeline').setAttribute('aria-valuemax',r.duration);
 $('peak').textContent=analysis.peak.toFixed(1);$('count').textContent=analysis.jumps.length;
 $('csv').disabled=!analysis.jumps.length;
 panel.replaceChildren();panel.scrollTop=0;
 if(analysis.jumps.length){const list=el('div');list.style.height=analysis.jumps.length*lineHeight+'px';panel.append(list)}
 else panel.append(el('p','当前录像中没有识别到完整跳跃。'));
 a=b=null;loop=false;refreshLoop();rows();status();changed();
 return media.load(r,analysis)
}
function status(){
 const stats=level?.stats,missing=stats?.missing?.length||0;
 $('statusText').textContent=replay.example?'潮汐栈道 · 模拟路线':!level?'仅轨迹 · 补充地图':missing?'缺少 '+missing+' 张纹理':mapNote?'地图版本待核对':replay.mapCRC?'地图已校验':'已载入地图';
 $('status').classList.toggle('warn',!!(mapNote||!level||missing));
 const note=mapNote||(!level?'缺少 '+replay.map+'.bsp，点击载入':missing?'点击补充 WAD 贴图':'');
 $('notice').textContent=note;$('notice').hidden=!note
}
function example(){return install(Tideway.replay(),'潮汐栈道 · 内置模拟路线',{level:viewer?Tideway.scene():null,file:null,wads:[]})}
async function selectFile(rows,title){
 if(!rows.length)return null;if(rows.length===1)return rows[0];
 if(rows.length>500)throw Error('候选文件过多，请先解压并选择所需文件。');
 const i=await popup(title,'请选择一份文件。',[['取消',null]],rows);return i==null?null:rows[i]
}
async function resolveMap(r,all,automatic=false){
 const candidates=all.filter(f=>f.kind==='bsp'),match=candidates.filter(f=>f.name.toLowerCase()===r.map.toLowerCase()+'.bsp');
 let chosen=match.length?await selectFile(match,'选择同名地图'):automatic?null:await selectFile(candidates,'选择地图');
 if((match.length||!automatic&&candidates.length)&&!chosen)return null;
 let file=chosen?{name:chosen.name,bytes:await chosen.read()}:null;
 const keep=!automatic&&!file&&mapFile;
 if(keep)file=mapFile;
 if(!file&&bridge)file=(await bridge.lookup(r.map,null))[0];
 const supplied=all.filter(f=>f.kind==='wad');
 const empty={file:null,level:null,wads:[],note:''};
 if(!file&&supplied.length)empty.wads=await Inputs.materialize(supplied);
 if(!file)return empty;
 const crc=Dem.bspCRC(file.bytes);
 let note='';
 if(r.mapCRC&&r.mapCRC!==crc||!r.mapCRC&&file.name.toLowerCase()!==r.map.toLowerCase()+'.bsp'){
  if(automatic&&!chosen)return {...empty,note:'地图版本不符，点击重新选择'};
  toast('');
  if(!await popup('地图版本可能不同','录像使用 '+r.map+'，所选 '+file.name+' 与录像不匹配。跳台和轨迹可能错位。',[['取消',null],['仍然预览',true]]))return automatic?empty:null;
  note='地图版本不符 · 仅供参考'
 }
 let decals=Inputs.merge(keep||!automatic&&!mapFile?wads:[],await Inputs.materialize(supplied));
 const build=()=>UKDBSP.load(file.bytes,decals.map(t=>t.bytes));
 let world=build();
 if(world.stats.missing.length&&bridge){
  try{
   const names=world.stats.wads.filter(v=>!decals.some(w=>w.name.toLowerCase()===v.toLowerCase())).slice(0,32);
   const extra=names.length?await bridge.lookup(r.map,names):[];
   if(extra.length){decals=Inputs.merge(extra,decals);const updated=build();world.dispose();world=updated}
  }catch(e){console.warn(e.message)}
 }
 return {level:world,file,wads:decals,note}
}
async function addMap(all){
 if(replay.example)throw Error('内置示例使用独立演示场景。请先打开一份本地 DEM 录像。');
 const info=await resolveMap(replay,all);
 if(!info)return;
 if(!info.level&&info.wads.length){
  wads=Inputs.merge(wads,info.wads);toast('已暂存 '+wads.length+' 份 WAD，请补充 '+replay.map+'.bsp。');return
 }
 if(!info.level)throw Error('找不到 '+replay.map+'.bsp。请手动选择对应地图文件。');
 level=info.level;mapFile=info.file;wads=info.wads;mapNote=info.note;
 viewer?.changeMap(level,false,replay);status();toast('地图已载入 · '+level.stats.faces.toLocaleString('en-US')+' 个面')
}
async function open(files,kind='demo'){
 if(!files?.length)return;
 toast('正在读取本地文件…',0);await new Promise(r=>setTimeout(r,24));
 const all=await Inputs.catalog(files),demos=all.filter(f=>f.kind==='dem');
 const hasMedia=all.some(f=>f.kind==='mdl'||f.kind==='wav');
 if(kind==='media'||!demos.length&&kind==='demo'&&hasMedia&&!all.some(f=>['bsp','wad'].includes(f.kind))){
  toast('');const note=await media.importFiles(all,true,selectFile);
  if(note){if(note.includes('.mdl')&&viewer?.mode==='pov')viewer.setMode('follow');toast('已载入 '+note)}
  return
 }
 if(kind==='map'||!demos.length&&kind==='demo'){
  toast('');await addMap(all);if(hasMedia)await media.importFiles(all,false,selectFile);return
 }
 if(!demos.length)throw Error('未找到个人视角 DEM。');
 const item=await selectFile(demos,'选择要播放的录像');if(!item){toast('');return}
 const r=Dem.parse(await item.read());
 if(!(r.duration>0))throw Error('录像未包含可播放的时间区间。');
 if(kind==='compare'){
  if(r.map.toLowerCase()!==replay.map.toLowerCase())throw Error('对比需要相同地图。当前为 '+replay.map+'，选中的录像为 '+r.map+'。');
  if(r.mapCRC&&replay.mapCRC&&r.mapCRC!==replay.mapCRC)throw Error('两份录像的地图都叫 '+r.map+'，但地图校验值不同。请使用相同版本的地图录像。');
  r.filename=item.name;addComparison(r);return
 }
 let info;
 try{info=await resolveMap(r,all,true)}catch(e){info={level:null,file:null,wads:[],note:'地图载入失败，点击重选'};r.warnings.push(e.message)}
 if(!info){toast('');return}
 await install(r,item.name,info);
 if(hasMedia)try{await media.importFiles(all,false,selectFile)}catch(e){r.warnings.push('附加资源未载入。'+e.message)}
 toast(r.warnings[0]||(level?'已载入 '+item.name:'已载入录像，可补充 BSP 地图。'),3700)
}
async function mapSettings(){
 const isDemo=replay.example;
 const opts=[['设置目录','dir'],['选择 BSP / WAD','map']];
 if(isDemo)opts[1]=['打开录像','demo'];
 const st=level?.stats;
 const desc=isDemo?'演示场景随程序提供。打开自己的录像后，UKD 会尝试查找同名 BSP。':st?mapFile.name+'　'+st.faces+' 个面 · '+st.textures+' 张贴图\n'+(st.missing.length?'缺失纹理　'+st.missing.slice(0,10).join('、')+'。请载入配套 WAD。':'已找到所需表面纹理。'):'尚未载入 '+replay.map+'.bsp。你仍可查看路线和跳跃数据。';
 const op=await popup('地图资源',[[replay.map,desc],['自动匹配目录',folder||'未设置。默认先在录像所在目录和相邻 maps 中查找。'],['支持的位置','选择 Half-Life、cstrike 或 maps 文件夹。也可同时选取 BSP 和 WAD 文件。']],opts);
 if(op==='dir'){
  const dir=await bridge.chooseDir();if(!dir)return;folder=dir;await media.rescan();
  if(!isDemo){
   if(!level||mapNote){
    const match=await bridge.lookup(replay.map,null);
    if(match.length){await addMap(await Inputs.catalog(match));return}
   }else if(level.stats.missing.length){await addMap([]);return}
  }
  toast('地图目录已更新')
 }else if(op)await open(await bridge.pick(op),op)
}
async function link(){
 let original,preview,allowMismatch=false,replaceBackdrops=false;
 const ok=await popup('UKS 轨迹联动',[
  [replay.map+'　·　'+time(now),replay.example?'生成含 17 个跳台的 UKS 练习工程，附模拟视角轨迹与相机书签。装饰场景不写入工程。':'选择与录像对应的 .uks.json 三视图工程。UKD 会生成新副本，保留原工程几何和纹理。'],
  ['在 UKS 中查看','三视图显示青色视角轨迹，绿色为起点，粉色为终点，黄色为当前帧。在“相机与底图”中可跳到书签或移除底图。'],
  ['仅用于制图参考','轨迹不参与编译。请确认工程与录像的地图版本及坐标一致。']
 ],[['取消',null],[replay.example?'另存示例工程':'选择 UKS 工程',true]]);
 if(!ok)return;
 if(replay.example)original=Tideway.project();
 else{const project=await bridge.pick('project');if(!project)return;original=new TextDecoder().decode(project[0].bytes)}
 for(let i=0;i<3;i++){
  try{preview=UKDLink.create(original,replay,{time:now,allowMismatch,replaceBackdrops});break}
  catch(e){
   if(!['MAP_MISMATCH','BACKDROPS_FULL'].includes(e.code))throw e;
   if(!await popup('请核对工程',e.message,[['取消',null],['仅在副本中继续',true]]))return;
   if(e.code==='MAP_MISMATCH')allowMismatch=true;else replaceBackdrops=true
  }
 }
 if(!preview)throw Error('无法生成轨迹，请重新选择对应的 UKS 工程。');
 const saved=await bridge.save('project',preview.filename,preview.text);
 if(saved)await popup('轨迹副本已保存',saved+'\n\n在 UKS 中打开此文件即可查看 '+preview.stats.views+' 个视图的轨迹和 '+preview.stats.cameras+' 个相机书签。'+(preview.stats.kept?'已保留 '+preview.stats.kept+' 个已有底图。':''))
}
async function help(){
 const action=await popup('Unbobo KZ Demoplayer　V'+version,[
  ['打开本地录像','拖入 CS 1.6 的第一人称 .dem，可一起拖入 .bsp、.wad 或 ZIP。网络协议 48、DEM 协议 5 为主要测试范围。暂不支持 HLTV 多人切换、CS2 和 CS:GO。'],
  ['回放控制','空格　播放或暂停　　← / →　逐帧\nShift + ← / →　前后 5 秒　　↑ / ↓　倍速\n[ / ]　上一跳与下一跳　　I / O　标记 A、B　　L　循环'],
  ['右下角按键','WASD 移动　　J 跳　　MJ 小跳　　C 蹲\n默认只在录像明确记录滚轮上滑蹲时亮起 MJ。缺少键码时，可在设置中开启“显示推测的 MJ”。橙色标记代表推测，无法确认滚轮方向。暂停时只显示当前帧的输入。'],
  ['观察路线','1 / 2 / 3　第一人称、第三人称、自由视角\n第三人称拖动环绕，滚轮调距。自由视角拖动转向，WASD 移动，Q / E 升降，Shift 加速。\nT　轨迹开关　　F　专注模式　　F11　全屏'],
  ['人物与声音','在设置里换人物、显示或隐藏第一人称手部。可拖入自备的 MDL 或 PCM WAV。回放只播放主录像的声音。底部拖动音量，M 切换静音。没有录制动作声时，根据起跳、落地和步伐补声。'],
  ['设置 · Ctrl + ,','切换界面皮肤，调整鼠标灵敏度与自由飞行速度，也可以查看作者介绍和体验 UKS 联动。'],
  ['录像对比','橙色显示同一地图的第二份录像。“首跳对齐”按两次首次识别的完整起跳校时。用 − / + 微调 0.1 秒，点击偏移量归零。'],
  ['画面与数据','地图按静态状态显示，人物姿态由速度与视角估算。USP 为固定回放外观。未还原整场混音、动态机关或原版 HUD。跳跃统计仅供参考。']
 ],[['返回示例','sample'],['知道了',null]]);
 if(action==='sample')await example()
}
const preferences=PlayerSettings.create({bridge,applyCamera:p=>viewer?.configure(p),applyMJ:enabled=>{inferMJ=enabled;changed()},redrawGraph:plot,notice:toast});
const media=ReplayMedia.create({bridge,viewer,save:data=>preferences.media(data),notice:toast});
$('settings').onclick=task(async()=>{
 const result=await preferences.open();
 if(result==='uks')await link();
 else if(result==='files')await open(await bridge.pick('media'),'media');
 else if(result==='folder'){
  const dir=await bridge.chooseDir();if(!dir)return;
  folder=dir;await media.rescan();
  if(!replay.example&&(!level||mapNote)){
   const files=await bridge.lookup(replay.map,null);
   if(files.length)await addMap(await Inputs.catalog(files))
  }
  toast('游戏目录已更新，人物和音效已重新匹配。')
 }
});
$('help').onclick=task(help);
$('open').onclick=task(async()=>open(await bridge.pick('demo')));
$('compare').onclick=task(async()=>{
 if(replay.example){
  const ok=await popup('体验双轨对比','使用同一示例的另一条模拟路线，演示不同节奏下两条轨迹的差异。打开自己的 DEM 后，可以选择同图的第二份录像。',[['取消',null],['载入对比示例',true]]);
  if(!ok)return;
  const r=Tideway.replay();r.filename='模拟路线 B';r.duration*=1.06;
  for(const f of r.frames){const t=f.t;f.t*=1.06;f.y=f.oy+=23*Math.sin(3*t);f.vy=(f.vy+69*Math.cos(3*t))/1.06;f.vx/=1.06;f.vz/=1.06}
  addComparison(r);
 }else await open(await bridge.pick('compare'),'compare')
});
$('align').onclick=()=>{
 const first=analysis.jumps[0],second=comparison?.jumps[0];
 if(!first||!second)return;
 shift(second.start-first.start);toast('已对齐首次识别的起跳 · 请核对两次起跳位置')
};
$('minus').onclick=()=>shift(offset-.1);$('plus').onclick=()=>shift(offset+.1);$('offset').onclick=()=>shift(0);$('stopCompare').onclick=clearCompare;
$('fileInfo').onclick=task(async()=>{
 const result=await popup('录像信息',[[fileName,replay.map+'　·　'+time(replay.duration)+'　·　'+replay.frames.length.toLocaleString('en-US')+' 个视角样本'],['录像类型',replay.example?'程序生成的模拟路线，用于体验功能。':'个人视角录像　·　'+replay.game+'\nDEM 协议 '+replay.protocol+'　·　网络协议 '+replay.network+'\n地图 CRC　'+(replay.mapCRC?replay.mapCRC.toString(16).toUpperCase().padStart(8,'0'):'未提供')],['人物与声音',media.summary],['运动摘要','平均水平速度 '+analysis.avg.toFixed(1)+' u/s　·　'+analysis.jumps.length+' 次估算跳跃\n轨迹断点 '+analysis.cuts.length+' 处，已分段显示。'],...(mapNote||replay.warnings.length?[['提醒',[mapNote,...replay.warnings].filter(Boolean).join('\n')]]:[])],[['返回示例','sample'],['打开其他录像','open']]);
 if(result==='sample')await example();else if(result==='open')await open(await bridge.pick('demo'))
});
$('map').onclick=$('status').onclick=$('notice').onclick=task(mapSettings);
$('link').onclick=task(link);
$('csv').onclick=task(async()=>{const file=await bridge.save('csv',replay.map.replace(/[^\w-]/g,'_').slice(0,70)+'_jumps.csv',Motion.csv(replay,analysis));if(file)toast('已保存 '+file)});
$('play').onclick=toggle;$('prevJump').onclick=()=>jump(-1);$('nextJump').onclick=()=>jump(1);
$('back').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('rate').onchange=()=>{rate=parseFloat($('rate').value);$('rate').blur()};
$('loop').onclick=()=>{loop=!loop;refreshLoop()};
$('a').onclick=()=>mark('a');$('b').onclick=()=>mark('b');
$('clearLoop').onclick=()=>{loop=false;a=b=null;refreshLoop()};
$('track').onclick=()=>{tracking=!tracking;$('track').classList.toggle('active',tracking);$('track').setAttribute('aria-pressed',String(tracking));viewer?.track(tracking)};
$('expand').onclick=()=>{document.body.classList.toggle('focus');changed()};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('可按 F11 切换全屏')}};
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>viewer?.setMode(button.dataset.mode);
const bar=$('timeline');let scrubbing=false,resume=false;
function mouseTime(e){
 const r=bar.getBoundingClientRect(),x=clamp(e.clientX-r.left,0,r.width),t=x/r.width*replay.duration;
 $('hoverAt').hidden=false;$('hoverAt').style.left=clamp(x,94,r.width-94)+'px';
 $('hoverAt').textContent=time(t)+' · '+Math.round(Motion.speed(Motion.sample(replay,t)))+' u/s';
 if(scrubbing)seek(t)
}
bar.onpointerdown=e=>{if(e.button||busy)return;bar.setPointerCapture(e.pointerId);scrubbing=true;resume=running;pause();mouseTime(e)};
bar.onpointermove=mouseTime;bar.onpointerleave=()=>{$('hoverAt').hidden=true};
bar.onpointerup=bar.onpointercancel=bar.onlostpointercapture=e=>{if(!scrubbing)return;if(e.type==='pointerup')mouseTime(e);scrubbing=false;$('hoverAt').hidden=true;if(resume&&now<replay.duration)toggle()};
window.addEventListener('blur',()=>{viewer?.blur();if(scrubbing){scrubbing=false;$('hoverAt').hidden=true}});
window.addEventListener('keyup',e=>viewer?.key(e.code,false));
window.addEventListener('keydown',e=>{
 if(busy||$('modal').open||e.isComposing||e.target.tagName==='SELECT'||e.target===$('volume')&&e.code.startsWith('Arrow'))return;
 if(e.ctrlKey||e.metaKey){
  if(e.code==='KeyO'||e.code==='Comma'){e.preventDefault();if(!e.repeat)$(e.code==='Comma'?'settings':'open').click()}
  return
 }
 if(e.altKey)return;
 if(viewer?.key(e.code,true)){e.preventDefault();return}
 const k=e.code;
 if(e.repeat&&!k.startsWith('Arrow'))return;
 if(k==='Space')toggle();
 else if(k==='ArrowLeft'||k==='ArrowRight'){const sign=k==='ArrowLeft'?-1:1;if(e.shiftKey)seek(now+sign*5);else step(sign)}
 else if(k==='ArrowUp'||k==='ArrowDown'){
  const sel=$('rate');sel.selectedIndex=clamp(sel.selectedIndex+(k==='ArrowUp'?1:-1),0,sel.length-1);sel.onchange()
 }else if(k==='BracketLeft'||k==='BracketRight')jump(k==='BracketLeft'?-1:1);
 else if(/^Digit[123]$/.test(k))viewer?.setMode(['pov','follow','free'][+k.slice(-1)-1]);
 else if(k==='Escape'&&document.body.classList.contains('focus'))$('expand').click();
 else if(k==='Home'||k==='End')seek(k==='Home'?0:replay.duration);
 else{const id=({KeyF:'expand',KeyT:'track',KeyM:'mute',KeyI:'a',KeyO:'b',KeyL:'loop'})[k];if(!id)return;$(id).click()}
 e.preventDefault()
});
let dragDepth=0;
window.ondragenter=e=>{e.preventDefault();if(++dragDepth===1&&!busy)$('drop').hidden=false};
window.ondragleave=e=>{if(--dragDepth<=0){dragDepth=0;$('drop').hidden=true}};
window.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
window.ondrop=e=>{
 e.preventDefault();dragDepth=0;$('drop').hidden=true;
 const files=Array.from(e.dataTransfer.files);if(files.length)task(async()=>open(await bridge.drop(files,'demo')))()
};
example();requestAnimationFrame(tick);
if(bridge)task(async()=>{
 let state;
 try{state=await bridge.start();version=state.version;folder=state.folder}
 finally{await media.init(state?.preferences);preferences.init(state?.preferences,version)}
 if(state.files)await open(state.files)
})();
else{media.init();preferences.init(null,version)}
})();
