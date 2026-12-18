// The renderer only owns presentation. The desktop process persists a validated snapshot.
'use strict';
const PlayerSettings=(()=>{
 const defaults={theme:'dark',lookSensitivity:100,flightSpeed:480,inferMJ:false,volume:70,muted:false,model:'',showHands:true};
 const controls=['lookSensitivity','flightSpeed'];
 const $=id=>document.getElementById(id);
 function create({bridge,applyCamera,applyDD,redrawGraph,notice}){
  const dialog=$('preferences'),radios=[...dialog.querySelectorAll('input[name=ukdTheme]')];
  const media=matchMedia('(prefers-color-scheme: dark)'),root=document.documentElement;
  const status=$('prefStatus');
  let prefs={...defaults},write=0,saveFailed=false;
  function theme(){
   root.dataset.skin=prefs.theme;
   root.dataset.theme=prefs.theme==='system'?(media.matches?'dark':'light'):prefs.theme==='dark'?'dark':'light';
   const solid=['red','yellow','green','blue'].includes(prefs.theme);
   if(solid)root.dataset.colorSkin=prefs.theme;else delete root.dataset.colorSkin;
   for(const r of radios)r.checked=r.value===prefs.theme;
   redrawGraph()
  }
  media.addEventListener('change',()=>{if(prefs.theme==='system')theme()});
  function flight(){
   for(const key of controls){
    const input=$(key),value=prefs[key],text=value+(key==='lookSensitivity'?'%':' u/s');
    input.value=value;input.setAttribute('aria-valuetext',text);
    input.style.setProperty('--position',100*(value-Number(input.min))/(Number(input.max)-Number(input.min))+'%');
    $(key+'Value').value=text
   }
   applyCamera(prefs)
  }
  function init(saved,version){
   prefs={...defaults,...saved};
   $('inferDD').checked=prefs.inferMJ;
   applyDD(prefs.inferMJ);
   $('prefVersion').textContent='UKD  V'+version;theme();flight()
  }
  async function save(){
   const ticket=++write;
   status.textContent='正在保存…';status.classList.remove('saveFailed');
   try{
    await bridge.savePreferences({...prefs});
    if(write!==ticket)return;
    saveFailed=false;
    status.textContent='已保存到本机'
   }catch(e){
    if(write!==ticket)return;
    saveFailed=true;
    status.textContent='保存失败，本次仍生效';status.classList.add('saveFailed');
    if(!dialog.open)notice(e.message||status.textContent)
   }
  }
  for(const r of radios)r.onchange=()=>{if(r.checked){prefs.theme=r.value;theme();save()}};
  $('inferDD').onchange=()=>{
   prefs.inferMJ=$('inferDD').checked;
   applyDD(prefs.inferMJ);save()
  };
  for(const key of controls){
   const input=$(key);
   input.oninput=()=>{prefs[key]=input.valueAsNumber;flight();status.textContent='松开后自动保存'};
   input.onchange=()=>{prefs[key]=input.valueAsNumber;flight();save()}
  }
  $('resetFlight').onclick=()=>{
   for(const key of controls)prefs[key]=defaults[key];
   flight();save()
  };
  function showAuthor(show){
   $('authorPane').hidden=$('backToSettings').hidden=!show;
   $('settingsPane').hidden=$('aboutAuthor').hidden=status.hidden=show;
   $('prefTitle').textContent=show?'作者介绍':'设置';
   if(show)$('authorPane').scrollTop=0;
   if(dialog.open)(show?$('backToSettings'):$('aboutAuthor')).focus({preventScroll:true})
  }
  $('aboutAuthor').onclick=()=>showAuthor(true);
  $('backToSettings').onclick=()=>showAuthor(false);
  dialog.addEventListener('cancel',e=>{
   if(!$('authorPane').hidden){e.preventDefault();showAuthor(false)}
  });
  $('prefsDone').onclick=$('prefsClose').onclick=()=>dialog.close('');
  $('tryUKS').onclick=$('authorUKS').onclick=()=>dialog.close('uks');
  $('mediaFolder').onclick=()=>dialog.close('folder');
  $('mediaFiles').onclick=()=>dialog.close('files');
  function open(){
   showAuthor(false);
   status.textContent=saveFailed?'保存失败，本次仍生效':'更改自动保存';
   dialog.returnValue='';
   return new Promise(resolve=>{
    dialog.addEventListener('close',()=>{
     if(saveFailed)notice('设置未能保存到本机，本次仍生效。');
     resolve(dialog.returnValue)
    },{once:true});
    dialog.showModal();$('settingsPane').scrollTop=0;
    $('prefTitle').focus({preventScroll:true})
   })
  }
  return {init,open,media(values){Object.assign(prefs,values);return save()}}
 }
 return Object.freeze({create})
})();
