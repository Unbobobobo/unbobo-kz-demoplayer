// Optional UI capture using only UKD's built-in sample and runner.
'use strict';
const {app,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const output=path.resolve(__dirname,'../docs/images');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ukd-screenshots-'));
app.setPath('userData',profile);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.commandLine.appendSwitch('mute-audio');
delete process.env.UKD_OPEN;
dialog.showOpenDialog=async()=>({filePaths:[],canceled:true});
dialog.showSaveDialog=async()=>({canceled:true});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const timeout=setTimeout(()=>{console.error('Screenshot capture timed out');app.exit(2)},45000);
app.on('browser-window-created',(_,window)=>{
 window.show=window.showInactive=()=>{};
 const page=window.webContents,errors=[];
 page.setBackgroundThrottling(false);
 page.on('console-message',event=>{if(event.level==='error')errors.push(event.message)});
 const run=script=>page.executeJavaScript(script,true);
 async function until(script){
  for(let i=0;i<160;i++){
   if(await run(script))return;
   await delay(50);
  }
  throw Error('Waiting for '+script);
 }
 const click=id=>run('document.getElementById('+JSON.stringify(id)+').click();true');
 async function capture(name){
  await delay(250);
  const frame=await page.capturePage();
  assert(!frame.isEmpty(),'Empty screenshot');
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,name+'.png'),frame.resize({width:1440}).toPNG());
 }
 page.once('did-finish-load',async()=>{
  try{
   window.setContentSize(1440,900);
   await run("window.q=id=>document.getElementById(id);true");
   await until("q('count').textContent==='16'&&!q('modelPick').disabled");
   await run("q('modelPick').value=':runner';q('modelPick').dispatchEvent(new Event('change'));true");
   await until("!q('modelPick').disabled&&q('modelStatus').textContent.includes('UKD 跑者')");
   await run("q('jumps').querySelector('[data-jump=\"4\"]').click();true");
   await click('reviewOpen');
   await until("!q('reviewPane').hidden");
   await run("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit2',bubbles:true}));true");
   await click('reviewPeak');
   await capture('replay');
   await run("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}));true");
   await click('compare');await until("q('modal').open");
   await run("q('actions').lastElementChild.click();true");
   await until("!q('compareHud').hidden");
   await click('alignHere');await click('compareSplits');
   await until("!q('splitPanel').hidden");
   await capture('comparison');
   await click('stopCompare');await click('settings');
   await until("q('preferences').open");
   await capture('settings');
   assert.deepEqual(errors,[]);
   console.log('Saved sample-only screenshots to '+output);
   clearTimeout(timeout);app.exit(0);
  }catch(error){console.error(error,errors);app.exit(1)}
 });
});
require('./main.cjs');
