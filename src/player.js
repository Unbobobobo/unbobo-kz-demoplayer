'use strict';
(()=>{
const $=id=>document.getElementById(id),bridge=window.nativeUKD;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),pad=(x,n=2)=>String(x).padStart(n,'0');
function time(s,ms=true){
 const m=Math.round(Math.max(0,s)*1000);
 return pad(Math.floor(m/60000))+':'+pad(Math.floor(m/1000)%60)+(ms?'.'+pad(m%1000,3):'')
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
let version='0.7',folder='',running=false,busy=false,dirty=true,replay,analysis,compare=null,comparison=null,offset=0,now=0,last=0,rate=1,loop=false,a=null,b=null,tracking=true;
let fileName='',mapFile=null,level=null,wads=[],mapNote='',viewer=null,toastTimer,tipTimer,active=-1,programScroll=0,followUntil=0;
let review=null,savedLoop=null,lastPick=null;
const keycaps=[...document.querySelectorAll('.keyboard kbd')].map(key=>[key,Number(key.dataset.key)]);
let inputTrack,inferDD=false,pulseStart=0;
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
 if(review){
  if(now<review.from||now>=review.to-.00001)seek(review.from)
 }else if(now>=replay.duration-.00001||loop&&(now<(a??0)||now>=(b??replay.duration)))seek(loop?(a??0):0);
 pulseStart=now;running=true;last=performance.now();media.audio.play(now,rate);playState()
}
function seek(t,advance=false){now=clamp(t,review?.from??0,review?.to??replay.duration);if(!advance){pulseStart=now;media.audio.seek(now)}changed()}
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
 if(review)return openReview(review.index+sign);
 const i=sign>0?jumpIndex(now+.0001)+1:jumpIndex(now-.02);
 followUntil=0;seek(analysis.jumps[i]?.start??(sign>0?replay.duration:0));scrollJump(i)
}
function refreshLoop(){
 for(const [id,x]of [['a',a],['b',b]]){
  $(id).disabled=!!review;
  $(id).classList.toggle('on',x!=null);$(id).title=review?'退出单跳复盘后可设置 A、B 点':x==null?'设定循环'+(id==='a'?'起点 · I':'终点 · O'):time(x)+' · 再次点击取消'
 }
 $('loop').title=review?'循环本跳 · L':'全程循环，或循环 A 到 B · L';
 $('loop').querySelector('span').textContent=review?'本跳循环':'循环';
 if(review)reviewUI.setLoop(loop);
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
const timeline=UKDTimeline.create({
 get:()=>({replay,analysis,compare,comparison,offset,now,running,busy,a,b,loop,review}),
 time,pause,toggle,seek:t=>{
  // A deliberate seek beyond the zoomed-out review returns to the recording.
  if(review&&(t<review.from-.00001||t>review.to+.00001))closeReview(false);
  seek(t)
 }
});
function plot(){timeline.plot()}
const reviewUI=UKDReviewPanel.create({
 time,locate:t=>{pause();seek(t)},select:openReview,close:()=>closeReview(),repeat:repeatReview
});
const comparisonUI=UKDCompare.create({
 get:()=>({replay,analysis,compare,comparison,now,offset,busy,review}),time,pause,shift,toast,
 save:async(name,text)=>bridge.save('csv',name,text),
 locate:t=>{pause();if(review)closeReview(false);seek(t);timeline.focus(Math.max(0,t-2),Math.min(replay.duration,t+2))}
});
function currentJump(){
 const i=jumpIndex(now),j=analysis.jumps[i],next=analysis.jumps[i+1];
 return i<0?0:next&&now-j.end>next.start-now?i+1:i
}
function openReview(index){
 if(busy||index<0||index>=analysis.jumps.length)return;
 const detail=JumpReview.inspect(replay,analysis,index);
 if(!detail)return toast('这一跳的采样不连续，请选择其他跳跃。');
 let clip;
 try{clip=UKDLink.excerpt(replay,detail)}catch(e){return toast(e.message)}
 pause();toast('');lastPick=null;
 if(!review){savedLoop={a,b,loop};a=b=null;loop=false}
 document.body.classList.remove('focus');
 review=detail;
 viewer?.review(clip);
 reviewUI.show(detail,analysis.jumps.length,loop);
 seek(detail.start);timeline.focus(detail.from,detail.to);refreshLoop()
}
function closeReview(reset=true){
 if(!review)return;
 pause();review=null;viewer?.review(null);reviewUI.hide();
 ({a,b,loop}=savedLoop);savedLoop=null;lastPick=null;
 active=jumpIndex(now);followUntil=0;scrollJump(active);rows();
 if(reset)timeline.reset();
 refreshLoop();changed()
}
function repeatReview(){
 if(!review||busy)return;
 pause();loop=!loop;refreshLoop();
 if(loop){seek(review.from);timeline.focus(review.from,review.to);toggle()}
}
const panel=$('jumps'),lineHeight=37;
function rows(){
 const all=analysis.jumps;if(review||!all.length)return;
 const lo=Math.max(0,Math.floor(panel.scrollTop/lineHeight)-3),hi=Math.min(all.length,lo+Math.ceil(panel.clientHeight/lineHeight)+8);
 const holder=panel.firstElementChild;if(!holder)return;
 const frag=document.createDocumentFragment();
 for(let i=lo;i<hi;i++){
  const j=all[i],r=el('button',null,'jump'+(active===i?' chosen':''));
  r.style.top=i*lineHeight+'px';r.dataset.jump=i;
  const duration=(j.end-j.start).toFixed(3);
  r.title='第 '+(i+1)+' 跳　滞空 '+duration+' 秒　高差 '+j.height.toFixed(1)+' u　落地 '+j.landSpeed.toFixed(1)+' u/s';
  for(const v of [pad(i+1),time(j.start).slice(0,-1),j.speed.toFixed(1),j.distance.toFixed(1)])r.append(el('span',v));
  r.onclick=e=>{
   if(busy)return;
   const stamp=performance.now();
   if(e.detail>=2||lastPick?.index===i&&stamp-lastPick.at<410&&e.detail>0)return openReview(i);
   lastPick={index:i,at:stamp};
   pause();followUntil=0;seek(j.start);toast(r.title,2600)
  };
  frag.append(r)
 }
 holder.replaceChildren(frag)
}
function scrollJump(i){
 if(i>=analysis.jumps.length||performance.now()<followUntil)return;
 if(i<0){programScroll=performance.now()+120;panel.scrollTop=0;return}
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
 timeline.update();if(review)reviewUI.update(now);
 const keys=Motion.keyState(replay,inputTrack,ix,inferDD,running?Math.max(pulseStart,now-.085*rate):Infinity);
 for(const [key,bit] of keycaps){
  key.classList.toggle('held',!!(keys.held&bit));key.classList.toggle('recent',!!(keys.recent&bit))
 }
 $('dropJump').classList.toggle('inferred',keys.inferred);
 $('dropJump').setAttribute('aria-label',keys.inferred?'DD，Drop Jump，推测的滚轮蹲小跳':'DD，Drop Jump，滚轮上滑蹲小跳');
 const j=jumpIndex(now);
 if(!review&&j!==active){active=j;scrollJump(j);rows()}
 if(compare)$('compareName').textContent=compare.filename+'　'+(bf?Motion.speed(bf).toFixed(1)+' u/s':ct<0?'未开始':'已结束');
 comparisonUI.update();viewer?.render(f,now,bf,ct,dt)
}
function tick(stamp){
 const elapsed=Math.max(0,(stamp-last)*.001);last=stamp;
 if(running){
  let t=now+elapsed*rate;
  const end=review?.to??(loop?(b??replay.duration):replay.duration);
  if(t>=end){
   if(loop){const low=review?.from??a??0;t=low+(t-low)%Math.max(.001,end-low);pulseStart=low;media.audio.seek(low)}
   else{t=end;pause()}
  }
  seek(t,true);if(running)media.audio.tick(now,rate)
 }
 if(dirty||viewer?.moving){dirty=false;draw(Math.min(.08,elapsed))}
 requestAnimationFrame(tick)
}
function clearCompare(){
 compare=comparison=null;offset=0;comparisonUI.reset();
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
 compare=r;comparison=Motion.analyze(r);comparisonUI.reset();
 $('compareHud').hidden=$('compareLegend').hidden=false;$('compare').classList.add('active');viewer?.compare(r,comparison);
 shift(0);toast('橙色为对比录像，可按同点或首跳对齐，再用 − / + 微调')
}
function install(r,name,info){
 pause();lastPick=savedLoop=review=null;reviewUI.hide();
 replay=r;analysis=Motion.analyze(r);inputTrack=Motion.keyTrack(r);fileName=name;
 clearCompare();level=info.level;mapFile=info.file;wads=info.wads;mapNote=info.note||'';
 viewer?.load(r,analysis,level);now=r.example?1.93:0;active=-1;followUntil=0;
 $('mapTitle').textContent=r.map;$('badge').textContent=r.example?'内置示例':'POV';$('fileInfo').title=name+' · 点击查看详情';
 $('total').textContent=time(r.duration);$('timeline').setAttribute('aria-valuemax',r.duration);
 $('peak').textContent=analysis.peak.toFixed(1);$('count').textContent=analysis.jumps.length;
 $('reviewOpen').disabled=$('csv').disabled=!analysis.jumps.length;
 panel.replaceChildren();panel.scrollTop=0;
 if(analysis.jumps.length){const list=el('div');list.style.height=analysis.jumps.length*lineHeight+'px';panel.append(list)}
 else panel.append(el('p','当前录像中没有识别到完整跳跃。'));
 a=b=null;loop=false;timeline.reset();refreshLoop();rows();status();changed();
 return media.load(r,analysis,level)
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
 try{await UKDScenery.attach(world,all,bridge,keep?level?.sceneSources:null)}
 catch(e){world.stats.searchFailed=true;console.warn('场景资源未载入',e.message)}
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
 viewer?.changeMap(level,false,replay);await media.changeMap(level);status();toast('地图已载入 · '+level.stats.faces.toLocaleString('en-US')+' 个面')
}
async function open(files,kind='demo'){
 if(!files?.length)return;
 toast('正在读取本地文件…',0);await new Promise(r=>setTimeout(r,24));
 const all=await Inputs.catalog(files),demos=all.filter(f=>f.kind==='dem');
 const scenePart=f=>f.kind==='tga'||UKDScenery.isMapModel(level,f);
 const extras=()=>all.filter(f=>f.kind==='wav'||f.kind==='mdl'&&!UKDScenery.isMapModel(level,f));
 const hasMedia=all.some(f=>f.kind==='mdl'||f.kind==='wav');
 if(kind==='media'||!demos.length&&kind==='demo'&&hasMedia&&!all.some(f=>['bsp','wad'].includes(f.kind)||scenePart(f))){
  toast('');const note=await media.importFiles(all,true,selectFile);
  if(note){if(note.includes('.mdl')&&viewer?.mode==='pov')viewer.setMode('follow');toast('已载入 '+note)}
  return
 }
 if(kind==='map'||!demos.length&&kind==='demo'){
  toast('');await addMap(all);if(hasMedia)await media.importFiles(extras(),false,selectFile);return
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
 if(hasMedia)try{await media.importFiles(extras(),false,selectFile)}catch(e){r.warnings.push('附加资源未载入。'+e.message)}
 toast(r.warnings[0]||(level?'已载入 '+item.name:'已载入录像，可补充 BSP 地图。'),3700)
}
async function mapSettings(){
 const isDemo=replay.example;
 const opts=[['设置目录','dir'],['选择地图资源','map']];
 if(isDemo)opts[1]=['打开录像','demo'];
 const st=level?.stats;
 const desc=isDemo?'演示场景随程序提供。打开自己的录像后，UKD 会尝试查找同名 BSP。':st?mapFile.name+'　'+st.faces+' 个面 · '+st.textures+' 张贴图\n'+(st.missing.length?'缺失纹理　'+st.missing.slice(0,10).join('、')+'。请载入配套 WAD。':'已找到所需表面纹理。'):'尚未载入 '+replay.map+'.bsp。你仍可查看路线和跳跃数据。';
 const rows=[[replay.map,desc]];
 if(st&&!isDemo){
  const missing=st.sceneMissing||[],invalid=st.sceneInvalid||[];
  const sky=st.skyName?(st.skyFaces===6?st.skyName+' · 6/6 面':st.skyName+' · '+(st.skyFaces||0)+'/6 面，使用备用背景'):'地图未指定，使用备用背景';
  rows.push(['天空盒与场景模型','天空盒　'+sky+'\n场景 MDL　'+(st.sceneCount||0)+' / '+(st.sceneTotal||0)+' 个实例'+(st.sceneLit?' · '+st.sceneLit+' 个已匹配地图光照':'')]);
  if(st.dynamicTotal||st.ambientTotal||st.sceneAnimated){
   const detail=[];
   if(st.dynamicTotal){
    detail.push('机关　'+(st.dynamicActive||0)+' / '+st.dynamicTotal+' 个有估算运动'+(level.previewOff?'（已关闭）':''));
    opts.splice(1,0,[level.previewOff?'开启机关估算':'关闭机关估算','mechanisms'])
   }
   if(st.dynamicLimited)detail.push('已达到机关计算上限，部分物件保留原位。');
   if(st.sceneAnimated)detail.push('场景动画　'+st.sceneAnimated+' 个实例');
   if(st.ambientTotal)detail.push('环境声　'+(st.ambientLoaded||0)+' / '+st.ambientTotal+' 个音源');
   rows.push(['动态地图',detail.join('\n')+'\n运动根据地图参数和主录像估算，可能与服务器状态不同。'])
  }
  if(st.ambientMissing?.length)rows.push(['缺少环境音效',st.ambientMissing.slice(0,4).map(n=>'sound/'+n).join('、')]);
  if(missing.length)rows.push(['缺少 '+missing.length+' 个文件',missing.slice(0,6).join('、')+(missing.length>6?' 等':'')]);
  if(invalid.length)rows.push(['无法解码或超过上限',invalid.slice(0,5).join('、')]);
  if(st.searchFailed)rows.push(['查找受限','请检查地图资源目录和文件名。'])
 }
 rows.push(['自动匹配目录',folder||'未设置。默认先在录像所在目录和相邻 maps 中查找。'],
  ['支持的位置','选择 Half-Life、cstrike 或 maps 文件夹。也可拖入地图 ZIP，保留 maps、models、gfx/env 的原目录结构。']);
 const op=await popup('地图资源',rows,opts);
 if(op==='mechanisms'&&level){
  level.previewOff=!level.previewOff;level.setDynamicEnabled?.(!level.previewOff);changed();
  toast(level.previewOff?'机关已恢复到地图初始位置':'已按主录像估算机关运动');return
 }
 if(op==='dir'){
  const dir=await bridge.chooseDir();if(!dir)return;folder=dir;await media.rescan();
  if(!isDemo){
   if(!level||mapNote){
    const match=await bridge.lookup(replay.map,null);
    if(match.length){await addMap(await Inputs.catalog(match));return}
   }else{await addMap([]);return}
  }
  toast('地图目录已更新')
 }else if(op)await open(await bridge.pick(op),op)
}
async function link(jump=null){
 let original,preview,allowMismatch=false,replaceBackdrops=false;
 const ok=await popup(jump?'第 '+(jump.index+1)+' 跳 · UKS 联动':'UKS 轨迹联动',[
  [replay.map+'　·　'+time(now),replay.example?'生成含 17 个跳台的 UKS 练习工程，附模拟视角轨迹与相机书签。装饰场景不写入工程。':'选择与录像对应的 .uks.json 三视图工程。UKD 会生成新副本，保留原工程几何和纹理。'],
  jump?['仅带入本跳　'+time(jump.start)+' – '+time(jump.end),'三视图只显示起跳到落地的轨迹。绿色为起跳，粉色为落地，白色为峰速，黄色为当前帧。同一时刻只保留一个书签。']:['在 UKS 中查看','三视图显示青色视角轨迹，绿色为起点，粉色为终点，黄色为当前帧。在“相机与底图”中可跳到书签或移除底图。'],
  ['仅用于制图参考','轨迹不参与编译。请确认工程与录像的地图版本及坐标一致。']
 ],[['取消',null],[replay.example?'另存示例工程':'选择 UKS 工程',true]]);
 if(!ok)return;
 if(replay.example)original=Tideway.project();
 else{const project=await bridge.pick('project');if(!project)return;original=new TextDecoder().decode(project[0].bytes)}
 for(let i=0;i<3;i++){
  try{preview=UKDLink.create(original,replay,{time:now,allowMismatch,replaceBackdrops,jump});break}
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
  ['地图资源','选择游戏目录或拖入保留路径的 ZIP，可匹配 models 下的场景 MDL 和 gfx/env 下的六面 TGA。点左下角地图状态查看缺少的文件。'],
  ['回放控制','空格　播放或暂停　　← / →　逐帧\nShift + ← / →　前后 5 秒　　↑ / ↓　倍速\n[ / ]　上一跳与下一跳　　I / O　标记 A、B　　L　循环'],
  ['单跳复盘','双击跳跃列表或按 R 进入。点击起跳、峰速、落地或任意横移段即可定位。L 循环本跳，[ / ] 切换跳跃。按 R 或 Esc 返回，恢复原有 A、B 点。\n“分段 CSV”导出全部跳跃的横移明细，“本跳到 UKS”仅导出这一跳的轨迹。'],
  ['时间轴','滚轮缩放，拖动定位，Shift 加拖动或中键拖动平移。双击显示全程。选中时间轴后可用 + / − 缩放，按 0 还原。定位到本跳预览范围外会退出复盘。'],
  ['右下角按键','WASD 移动　　J 跳　　DD（Drop Jump，小跳）　　C 蹲\n默认只在录像明确记录滚轮上滑蹲时亮起 DD。缺少键码时，可在设置中开启“显示推测的 DD”。橙色标记代表推测，无法确认滚轮方向。暂停时只显示当前帧的输入。'],
  ['观察路线','1 / 2 / 3　第一人称、第三人称、自由视角\n第三人称拖动环绕，滚轮调距。自由视角拖动转向，WASD 移动，Q / E 升降，Shift 加速。\nT　轨迹开关　　F　专注模式　　F11　全屏'],
  ['人物与声音','在设置里换人物、显示或隐藏第一人称手部。可拖入自备的 MDL 或 PCM WAV。回放只播放主录像的声音。底部拖动音量，M 切换静音。没有录制动作声时，根据起跳、落地和步伐补声。'],
  ['设置 · Ctrl + ,','切换界面皮肤，调整鼠标灵敏度与自由飞行速度，也可以查看作者介绍和体验 UKS 联动。'],
  ['录像对比','可同时加载两份 Demo，进行同地图路线对比。橙色为同图第二份录像。选择“同点对齐”可按当前位置匹配两条路线，在“分段”里查看区间用时、距离和未匹配点。“首跳对齐”按两次首次识别的完整起跳校时。用 − / + 微调 0.1 秒，点击偏移量归零。'],
  ['画面与数据','人物姿态和机关运动按录像估算，可在地图资源中关闭机关估算。USP 为固定外观，匹配的模型动作按录像播放。暂未还原完整混音和原版 HUD。跳跃统计仅供参考。'],
  ['English — Open a local demo',
   'Drag in a CS 1.6 POV .dem with its matching .bsp, .wad or ZIP. Network protocol 48 and DEM protocol 5 are the main tested formats. HLTV player switching, CS2 and CS:GO are currently unsupported.'],
  ['Map resources',
   'Choose a game directory or drag in a ZIP that preserves resource paths to load scenery MDLs from models and six-face TGA skyboxes from gfx/env. Click the map status at the lower left to see missing files.'],
  ['Playback controls',
   'Space plays or pauses. Left / Right steps through frames.\nShift + Left / Right moves 5 seconds. Up / Down changes playback speed.\n[ / ] selects the previous or next jump. I / O sets A and B. L toggles looping.'],
  ['Single-jump review',
   'Double-click a jump or press R to enter review. Click takeoff, peak speed, landing or a strafe section to seek. L loops the jump and [ / ] changes jumps. R or Esc returns to the list and restores A/B markers.\nThe strafe CSV exports details for all jumps. The single-jump UKS export includes only this jump.'],
  ['Timeline',
   'Scroll to zoom and drag to seek. Shift-drag or middle-drag pans. Double-click shows the full recording. With the timeline focused, + / - zooms and 0 resets. Seeking outside the jump preview exits review.'],
  ['Key overlay',
   'WASD controls movement. J is jump, DD is Drop Jump and C is crouch.\nDD normally lights up only when the recording explicitly identifies wheel-up crouching. Enable inferred DD in Settings when key codes are missing. Orange marks estimates and cannot confirm wheel direction. Paused playback shows only the current frame input.'],
  ['Camera controls',
   '1 / 2 / 3 selects first-person, third-person or free flight.\nDrag to orbit in third person and scroll to change distance. In free flight, drag to look, use WASD to move, Q / E to move vertically and Shift to accelerate.\nT toggles the route. F toggles focus mode. F11 toggles fullscreen.'],
  ['Characters and audio',
   'Select a character and toggle first-person hands in Settings. Import your own MDL or PCM WAV files. Playback uses audio from the main demo. Adjust the bottom volume slider or press M to mute. Missing movement sounds are estimated from takeoff, landing and footsteps.'],
  ['Settings — Ctrl + ,',
   'Choose a theme, adjust mouse sensitivity and free-flight speed, read the author introduction or try UKS integration.'],
  ['Demo comparison',
   'Load two demos at the same time to compare routes on the same map. The second route is orange. Same-position alignment matches the routes around the current position. Route splits show section times, distances and unmatched locations. First-jump alignment uses the first detected complete takeoff in each demo. Adjust the offset by 0.1 seconds with - / + or click it to reset.'],
  ['Rendering and data',
   'Character poses and moving map objects are estimated from the recording. Map-resource settings can disable mechanism estimates. The USP is a fixed appearance, with recognized model actions played from the demo. Full game mixing and the original HUD are not reproduced. Jump statistics are for reference.']
 ],[['返回示例','sample'],['知道了',null]]);
 if(action==='sample')await example()
}
const preferences=PlayerSettings.create({bridge,applyCamera:p=>viewer?.configure(p),applyDD:enabled=>{inferDD=enabled;changed()},redrawGraph:plot,notice:toast});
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
  }else if(!replay.example)await addMap([]);
  toast('游戏目录已更新，地图、人物和音效已重新匹配。')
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
 const result=await popup('录像信息',[[fileName,replay.map+'　·　'+time(replay.duration)+'　·　'+replay.frames.length.toLocaleString('en-US')+' 个视角样本'],['录像类型',replay.example?'程序生成的模拟路线，用于体验功能。':'个人视角录像　·　'+replay.game+'\nDEM 协议 '+replay.protocol+'　·　网络协议 '+replay.network+'\n地图 CRC　'+(replay.mapCRC?replay.mapCRC.toString(16).toUpperCase().padStart(8,'0'):'未提供')],['人物与声音',media.summary+(replay.example?'':'\n第一人称　'+(replay.viewEvents?.length?'匹配到 '+replay.viewEvents.length+' 条 USP 动作记录（含估算）':'无匹配动作，保留待机和视点起伏'))],['运动摘要','平均水平速度 '+analysis.avg.toFixed(1)+' u/s　·　'+analysis.jumps.length+' 次估算跳跃\n轨迹断点 '+analysis.cuts.length+' 处，已分段显示。'],...(mapNote||replay.warnings.length?[['提醒',[mapNote,...replay.warnings].filter(Boolean).join('\n')]]:[])],[['返回示例','sample'],['打开其他录像','open']]);
 if(result==='sample')await example();else if(result==='open')await open(await bridge.pick('demo'))
});
$('map').onclick=$('status').onclick=$('notice').onclick=task(mapSettings);
$('link').onclick=task(()=>link());
$('reviewOpen').onclick=()=>openReview(currentJump());
$('reviewLink').onclick=task(()=>link(review));
$('reviewCsv').onclick=task(async()=>{
 const file=await bridge.save('csv',replay.map.replace(/[^\w-]/g,'_').slice(0,70)+'_strafes.csv',JumpReview.csv(replay,analysis));
 if(file)toast('已保存全部跳跃的横移分段 · '+file)
});
$('reviewInfo').onclick=task(()=>popup('怎样读空中横移',[
 ['横移次数','第一次单按 A 或 D 计一次，之后每次换到另一侧再计一次。松开后重复同一侧不另计。AD 表示双按，— 表示都没按。'],
 ['同向率','只统计单按 A 或 D 且能判断水平转向的时段。其中，按 A 向左转或按 D 向右转的时长占比就是同向率。缺少有效转向时显示 —。'],
 ['转向曲线','根据录像水平视角变化估算，曲线上方为左转，下方为右转。橙色表示按键与转向相反。'],
 ['转角与增速','转角是本段水平视角的净变化，导出时左为正、右为负。增速是段末水平速度减去段初速度。点分段行可定位到起始帧。'],
 ['数据来源','按主录像采样估算，可能遗漏两帧之间的动作。同向率只表示按键与转向的配合程度，不能作为服务器插件成绩。']
]));

$('csv').onclick=task(async()=>{const file=await bridge.save('csv',replay.map.replace(/[^\w-]/g,'_').slice(0,70)+'_jumps.csv',Motion.csv(replay,analysis));if(file)toast('已保存 '+file)});
$('play').onclick=toggle;$('prevJump').onclick=()=>jump(-1);$('nextJump').onclick=()=>jump(1);
$('back').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('rate').onchange=()=>{rate=parseFloat($('rate').value);$('rate').blur()};
$('loop').onclick=()=>{if(review)return repeatReview();loop=!loop;refreshLoop()};
$('a').onclick=()=>mark('a');$('b').onclick=()=>mark('b');
$('clearLoop').onclick=()=>{loop=false;a=b=null;refreshLoop()};
$('track').onclick=()=>{tracking=!tracking;$('track').classList.toggle('active',tracking);$('track').setAttribute('aria-pressed',String(tracking));viewer?.track(tracking)};
$('expand').onclick=()=>{document.body.classList.toggle('focus');changed()};
$('full').onclick=async()=>{try{if(bridge?.fullscreen)return await bridge.fullscreen();if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('可按 F11 切换全屏')}};
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>viewer?.setMode(button.dataset.mode);
window.addEventListener('blur',()=>viewer?.blur());
window.addEventListener('keyup',e=>viewer?.key(e.code,false));
window.addEventListener('keydown',e=>{
 if(e.code==='F5'||(e.ctrlKey||e.metaKey)&&e.code==='KeyR'){e.preventDefault();return}
 if(busy||$('modal').open||e.isComposing||e.target.tagName==='SELECT'||e.target===$('volume')&&e.code.startsWith('Arrow'))return;
 if(bridge?.fullscreen&&e.code==='F11'){e.preventDefault();if(!e.repeat)$('full').click();return}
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
 else if(k==='KeyR'||k==='Escape'&&review){if(review)closeReview();else $('reviewOpen').click()}
 else if(k==='Home'||k==='End'){
  followUntil=0;seek(k==='Home'?0:replay.duration);
  if(!review)scrollJump(jumpIndex(now))
 }
 else{const id=({KeyF:'expand',KeyT:'track',KeyM:'mute',KeyI:'a',KeyO:'b',KeyL:'loop'})[k];if(!id)return;$(id).click()}
 e.preventDefault()
});
let dragDepth=0;
window.ondragenter=e=>{e.preventDefault();if(++dragDepth===1&&!busy)$('drop').hidden=false};
window.ondragleave=e=>{if(--dragDepth<=0){dragDepth=0;$('drop').hidden=true}};
window.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
window.ondrop=e=>{
 e.preventDefault();dragDepth=0;$('drop').hidden=true;
 if(bridge?.nativeDrop)return;const files=Array.from(e.dataTransfer.files);if(files.length)task(async()=>open(await bridge.drop(files,'demo')))()
};
if(bridge?.nativeDrop)bridge.nativeDrop(load=>{dragDepth=0;$('drop').hidden=true;task(async()=>open(await load()))()});
example();requestAnimationFrame(tick);
if(bridge)task(async()=>{
 let state;
 try{state=await bridge.start();version=state.version;folder=state.folder}
 finally{await media.init(state?.preferences);preferences.init(state?.preferences,version)}
 if(state.files)await open(state.files);else if(state.warning)toast(state.warning,6000)
})();
else{media.init();preferences.init(null,version)}
})();
