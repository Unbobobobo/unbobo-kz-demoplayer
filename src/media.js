// UKD offline media. Keep a single audio clock (the primary replay), even
// when a second route or a free camera is visible.
(function(root){
'use strict';
const $=id=>document.getElementById(id);
function create({bridge,viewer,save,notice}){
 const menu=$('modelPick'),slider=$('volume'),mute=$('mute'),hands=$('showHands');
 const audio=UKDAudio.create({onStatus:s=>{
   $('audioStatus').textContent=s;slider.setAttribute('aria-description',s);
   if(s.startsWith('无法'))notice(s)
 }});
 const fallback=UKDFootsteps.files().map(f=>({...f,builtin:true}));
 let volume=70,muted=false,current=':runner',preferred='',appearance={},rows=[],custom=null,modelRequest=0;
 let recording=null,world=null,customWav=[],sampleRequest=0,scanRequest=0;
 function status(text,error=false){
  $('modelStatus').textContent=text;$('modelStatus').classList.toggle('error',error)
 }
 function refreshVolume(){
  const value=muted?0:volume;
  slider.value=value;slider.title='音量 '+value+'%';slider.setAttribute('aria-valuetext',value+'%');
  slider.style.setProperty('--fill',value+'%');
  const name=value?'静音':'取消静音';
  mute.title=name+' · M';mute.setAttribute('aria-label',name);mute.setAttribute('aria-pressed',String(!value));
  icon(mute.firstElementChild,value?'sound':'muted');audio.setVolume(value)
 }
 slider.oninput=()=>{volume=slider.valueAsNumber;muted=false;refreshVolume()};
 slider.onchange=()=>{save({volume,muted});slider.blur()};
 mute.onclick=()=>{
  if(volume===0){volume=70;muted=false}else muted=!muted;
  refreshVolume();save({volume,muted})
 };
 hands.onchange=()=>{viewer?.showHands(hands.checked);save({showHands:hands.checked})};
 function options(){
  menu.replaceChildren(new Option('UKD 跑者',':runner'));
  for(const r of rows)menu.add(new Option(r.name,r.id));
  if(custom)menu.add(new Option(custom.name+' · 本次',':custom'));
  menu.value=current;
 }
 async function select(id,remember=false,imported=null){
  if(!viewer)return;
  const ticket=++modelRequest;
  menu.disabled=true;
  try{
   const file=id===':runner'?null:id===':custom'?(imported||custom):await bridge.player(id);
   if(ticket!==modelRequest)return;
   let info;
   try{info=viewer.setModel(file,appearance.propBytes)}
   catch(e){if(!file||!appearance.propBytes)throw e;info=viewer.setModel(file)}
   if(imported)custom=imported;
   current=id;options();
   status(info?file.name+' · '+info.bones+' 根骨骼 · '+info.sequences+' 组动作'+(info.prop?' · USP 外观':'')+(info.external?' · 未载入外置动作':''):'UKD 跑者 · 内置动作');
   if(remember&&id!==':custom'){preferred=id;save({model:id})}
  }catch(e){
   if(ticket!==modelRequest)return;
   menu.value=current;status(e.message,true);throw e
  }finally{if(ticket===modelRequest)menu.disabled=false}
 }
 menu.onchange=()=>select(menu.value,true).catch(()=>{});
 async function scan(){
  if(!bridge||!viewer)return;
  const ticket=++scanRequest;
  const [available,accessories]=await Promise.all([bridge.models(),bridge.appearance()]);
  if(ticket!==scanRequest)return;
  rows=available;appearance=accessories;options();
  try{viewer.setHands(appearance.viewBytes)}catch{viewer.setHands(null);appearance.viewBytes=null}
  hands.disabled=!appearance.viewBytes;
  const id=current===':custom'&&custom?current:preferred===':runner'?preferred:
    rows.find(r=>r.id===preferred)?.id||rows[0]?.id||':runner';
  try{await select(id)}
  catch(e){await select(':runner');status('人物载入失败，已使用 UKD 跑者。'+e.message,true)}
 }
 async function init(prefs={}){
  volume=prefs.volume??70;muted=!!prefs.muted;preferred=prefs.model||'';
  hands.checked=prefs.showHands!==false;viewer?.showHands(hands.checked);refreshVolume();
  try{await scan()}catch(e){status(e.message,true)}
 }
 async function samples(extra=[]){
  const ticket=++sampleRequest,r=recording;
  const names=UKDAudio.sampleNames(r,world);
  let local=[];
  try{if(bridge)local=await bridge.sounds(names)}catch(e){notice(e.message)}
  if(ticket!==sampleRequest)return;
  if(extra.length){
   const merged=new Map([...customWav,...extra].map(f=>[f.name,f]));
   customWav=[...merged.values()]
  }
  const needed=new Set(names);
  const all=[...customWav,...local,...fallback].filter(f=>needed.has(f.name));
  audio.setSamples(all)
 }
 function load(r,analysis,level=null){
  recording=r;world=level;world?.bindReplay?.(r);
  customWav=[];audio.load(r,analysis,world);audio.setSamples(fallback);
  return samples()
 }
 function changeMap(level){
  world=level;world?.bindReplay?.(recording);
  audio.changeMap(level);return samples()
 }
 async function importFiles(all,explicit,pick){
  const available=Inputs.modelRows(all,explicit).filter(f=>!/^([vpw]_|player\.mdl$)/i.test(f.name));
  const models=available.filter(f=>!/(?:^|\/)models\//i.test(f.label)||/(?:^|\/)models\/player\//i.test(f.label));
  const item=await pick(models,'选择回放人物');
  const extra=await Inputs.soundRows(all,UKDAudio.sampleNames(recording,world));
  const ambient=new Set(world?.ambient?.map(item=>item.name));
  const valid=extra.filter(f=>UKDAudio.pcm(f.bytes,ambient.has(f.name)));
  if(item)await select(':custom',false,await item.load());
  if(valid.length)await samples(valid);
  if(!item&&!valid.length&&explicit&&!models.length)throw Error('没有找到人物主模型或当前录像需要的 PCM WAV。可以选择 models/player 下的人物文件或完整的游戏目录。');
  return [item&&item.name,valid.length&&valid.length+' 个音效'].filter(Boolean).join(' · ')
 }
 window.addEventListener('pagehide',()=>audio.dispose(),{once:true});
 return {audio,init,load,changeMap,importFiles,async rescan(){await Promise.all([scan(),samples()])},
  get summary(){return $('modelStatus').textContent+'\n'+$('audioStatus').textContent}}
}
root.ReplayMedia={create};
})(globalThis);
