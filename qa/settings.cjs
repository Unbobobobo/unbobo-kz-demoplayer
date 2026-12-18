// Run with Electron, e.g. electron qa/settings.cjs. All UI, system-theme
// emulation, screenshots and preferences belong to one isolated test process.
'use strict';
const {app,dialog,nativeTheme}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ukd-settings-'));
const profile=path.join(folder,'profile'),file=path.join(profile,'ukd-preferences.json');
fs.mkdirSync(profile);
app.setPath('userData',profile);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
delete process.env.UKD_OPEN;
console.log(folder);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const errors=[];
dialog.showOpenDialog=async()=>{errors.push('unexpected file picker');return {canceled:true,filePaths:[]}};
dialog.showSaveDialog=async()=>{errors.push('unexpected save dialog');return {canceled:true}};
dialog.showErrorBox=(title,error)=>{console.error(title,error);app.exit(1)};
const watchdog=setTimeout(()=>{console.error('Settings regression timeout');app.exit(2)},65000);
app.on('browser-window-created',(_,w)=>{
  // Never show or focus a real application window, including at ready-to-show.
  w.show=()=>{};w.showInactive=()=>{};
  const c=w.webContents;
  c.setBackgroundThrottling(false);
  c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
  c.on('render-process-gone',(_,event)=>{console.error(event);app.exit(1)});
  const run=s=>c.executeJavaScript(s,true);
  const snap=async name=>{
    await wait(180);
    const pic=await c.capturePage();
    assert(!pic.isEmpty(),'empty capture '+name);
    fs.writeFileSync(path.join(folder,name+'.png'),pic.resize({width:w.getContentSize()[0]}).toPNG());
  };
  async function until(check,label,ms=4000){
    const end=Date.now()+ms;
    do{
      if(await (typeof check==='function'?check():run(check)))return;
      await wait(45);
    }while(Date.now()<end);
    throw Error('Timed out waiting for '+(label||check));
  }
  const click=id=>run('q('+JSON.stringify(id)+').click();true');
  async function ready(){
    await run("window.q=id=>document.getElementById(id);window.shown=el=>!!el?.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';true");
    await until("q('settings')&&q('count').textContent.trim()==='16'&&document.documentElement.dataset.skin",'initial settings and replay');
    assert.equal(await run("q('mapTitle').textContent"),'ukd_tideway');
    assert.equal(await run('typeof window.require'),'undefined');
    assert.equal(w.isVisible(),false);
  }
  async function reload(){
    const loaded=once(c,'did-finish-load');
    c.reloadIgnoringCache();await loaded;await ready();
  }
  async function open(){
    await click('settings');
    await until("q('preferences').open&&shown(q('prefsDone'))&&!q('modal').open",'preferences dialog');
    assert(await run("q('preferences').matches('dialog')"));
  }
  async function close(){
    await click('prefsDone');await until("!q('preferences').open");
  }
  const state=()=>run(`[document.documentElement.dataset.skin,document.documentElement.dataset.theme,
    document.querySelector('input[name=ukdTheme]:checked')?.value,+q('lookSensitivity').value,+q('flightSpeed').value]`);
  async function select(skin){
    await run('document.querySelector('+JSON.stringify('input[name=ukdTheme][value="'+skin+'"]')+').click();true');
    await until('document.documentElement.dataset.skin==='+JSON.stringify(skin),'skin '+skin);
    const [picked,resolved,checked]=await state();
    assert.equal(picked,skin);assert.equal(checked,skin);
    if(skin==='light'||skin==='dark')assert.equal(resolved,skin);
    assert(['light','dark'].includes(resolved),resolved);
  }
  async function change(id,value){
    return run(`(()=>{const n=q(${JSON.stringify(id)});n.value=${value};
      n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));
      return +n.value})()`);
  }
  async function written(skin,sensitivity,speed){
    // Allow atomic replacement and debounced writes. Reload separately tests
    // persisted values through the actual preload and renderer startup path.
    await until(()=>{
      try{
        const prefs=JSON.parse(fs.readFileSync(file,'utf8'));
        const all=[];
        function visit(x){if(x&&typeof x==='object')Object.values(x).forEach(visit);else all.push(String(x))}
        visit(prefs);
        return [skin,sensitivity,speed].every(value=>all.includes(String(value)));
      }catch{return false}
    },'saved preferences '+[skin,sensitivity,speed].join('/'));
  }
  async function checkDD(enabled){
    assert.equal(await run("q('inferDD').checked"),enabled);
    await until(()=>{
      try{return JSON.parse(fs.readFileSync(file,'utf8')).inferMJ===enabled}
      catch{return false}
    },'saved DD preference '+enabled);
  }
  async function layout(id){
    const info=await run(`(()=>{const e=q(${JSON.stringify(id)}),r=e.getBoundingClientRect();
      const over=[e,...e.querySelectorAll('section,fieldset,form,article')].filter(n=>shown(n)&&n.scrollWidth>n.clientWidth+2).map(n=>n.id||n.className||n.localName);
      return {width:innerWidth,height:innerHeight,x:r.left,y:r.top,right:r.right,bottom:r.bottom,over,
        documentOverflow:document.documentElement.scrollWidth-innerWidth,headerOverflow:document.querySelector('header').scrollWidth-document.querySelector('header').clientWidth}})()`);
    console.log(id,info);
    assert(info.x>=-1&&info.y>=-1&&info.right<=info.width+1&&info.bottom<=info.height+1,'dialog outside viewport');
    assert.deepEqual(info.over,[]);assert(info.headerOverflow<=2&&info.documentOverflow<=2,'page overflow');
  }
  async function escape(){
    // Native dialog cancellation requires a trusted key event. Target only
    // the renderer of this isolated, hidden window even on a headless desktop.
    const client=c.debugger;
    client.attach('1.3');
    try{
      for(const type of ['rawKeyDown','keyUp'])await client.sendCommand('Input.dispatchKeyEvent',{
        type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27,nativeVirtualKeyCode:27});
    }finally{client.detach()}
    await until("!q('preferences').open&&!q('modal').open",'Escape closes settings');
  }
  c.once('did-finish-load',async()=>{
    try{
      w.setContentSize(1376,844);
      await ready();await open();
      assert.deepEqual(await state(),['dark','dark','dark',100,480]);
      assert.equal(await run("shown(q('inferDD'))&&!q('inferDD').checked"),true,'DD inference must be opt-in');
      const themes=['dark','light','system','red','yellow','green','blue'];
      assert.deepEqual(await run("[...document.querySelectorAll('#preferences input[type=radio][name=ukdTheme]')].map(n=>n.value).sort()"),themes.slice().sort());
      await layout('preferences');await snap('01-dark');
      assert.match(await run("q('inferDD').closest('label').innerText"),/DD.*Drop Jump/s);
      await click('inferDD');await checkDD(true);
      await click('aboutAuthor');await snap('author-dark');await click('backToSettings');
      await close();await wait(80);
      await run("window.dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,code:'Comma',bubbles:true}));true");
      await until("q('preferences').open",'Ctrl+,');
      await run("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));true");
      assert(await run("q('play').getAttribute('aria-label')==='播放'"));
      for(const skin of ['light','red','yellow','green','blue','dark']){
        await select(skin);assert.deepEqual((await state()).slice(3),[100,480]);
        if(skin!=='dark')await snap('skin-'+skin);
        if(skin==='light'||skin==='yellow'){await close();await snap(skin+'-main');await open()}
      }
      // nativeTheme.themeSource affects this Electron process only.
      nativeTheme.themeSource='light';await select('system');
      for(const label of ['light','dark','light']){
        nativeTheme.themeSource=label;
        await until('document.documentElement.dataset.theme==='+JSON.stringify(label),'follow system '+label);
        assert.deepEqual((await state()).slice(0,3),['system',label,'system']);
      }
      await select('blue');const fixed=(await state())[1];
      nativeTheme.themeSource=fixed==='light'?'dark':'light';await wait(150);
      assert.equal((await state())[1],fixed,'a fixed skin followed a system change');
      assert.equal(await change('lookSensitivity',150),150);assert.equal(await change('flightSpeed',960),960);
      await close();await written('blue',150,960);await snap('blue-main');
      await reload();await open();
      assert.deepEqual(await state(),['blue',fixed,'blue',150,960]);
      await checkDD(true);
      await click('resetFlight');await until("+q('lookSensitivity').value===100&&+q('flightSpeed').value===480",'restore flight defaults');
      assert.equal((await state())[0],'blue','flight reset changed the skin');
      await close();await written('blue',100,480);await reload();
      w.setContentSize(1000,635);await wait(220);await open();
      assert.deepEqual(await state(),['blue',fixed,'blue',100,480]);
      await checkDD(true);
      await click('inferDD');await checkDD(false);
      await layout('preferences');await snap('02-small');
      await click('aboutAuthor');await until("shown(q('authorPane'))&&shown(q('backToSettings'))",'author pane');
      const bio=await run("q('authorPane').innerText");
      const lines=await run("Array.from(q('authorPane').querySelectorAll('.bioCopy p'),p=>p.textContent)");
      const readme=fs.readFileSync(path.join(__dirname,'../README.txt'),'utf8').replaceAll('\r\n','\n');
      const authorMarker='\n作者介绍\n';
      const authorStart=readme.indexOf(authorMarker);
      assert(authorStart>=0,'README is missing the Chinese author introduction');
      assert(readme.slice(authorStart+authorMarker.length).trimStart().startsWith(lines.join('\n\n')+'\n\n联系邮箱　eezzcsgo@gmail.com'),'README and Chinese author introduction differ');
      assert.equal(lines[0],'大家好，我是Unbobo，aka波宝。');
      assert(lines[1].startsWith('每次看 Demo 还要打开 CS？')&&lines[1].includes('拖进 UKD'));
      assert.equal(await run("q('prefVersion').textContent.trim().split(/\\s+/).at(-1)"),'V'+require('../src/package.json').version);
      for(const word of ['Unbobo','波宝','体验 UKS 联动','同时加载两份 Demo','同地图路线对比','eezzcsgo@gmail.com'])assert(bio.includes(word),'missing introduction text '+word);
      const english=await run("q('authorPane').querySelector('.bioEnglish').innerText");
      for(const phrase of ["Hello, I'm Unbobo",'drop the demo into UKD','rewind a couple of seconds','Introducing UKD!','orthographic views','load two demos at the same time','compare routes on the same map','feel free to email me'])assert(english.includes(phrase),'missing English introduction '+phrase);
      assert.equal(await run("q('authorPane').querySelector('.bioEnglish').lang"),'en');
      assert(bio.indexOf('如果遇到播不了的录像')<bio.indexOf("Hello, I'm Unbobo"),'English introduction must follow all Chinese paragraphs');
      assert(bio.includes('GPL-3.0-only')&&bio.includes('corresponding source code'),'missing bilingual license notice');
      const promo=await run("document.querySelector('.studioPromo').innerText");
      assert(promo.indexOf('想自己做张 KZ 地图')<promo.indexOf('Want to make a KZ map?'),'English UKS promotion must follow Chinese');
      await layout('preferences');await snap('03-author');
      await run("q('authorPane').scrollTop=q('authorPane').scrollHeight;true");
      assert(await run("(()=>{const pane=q('authorPane').getBoundingClientRect(),sign=q('authorPane').querySelector('.bioSign').getBoundingClientRect();return sign.top>=pane.top&&sign.bottom<=pane.bottom+1&&shown(q('prefsDone'))})()"),'English introduction and contact must remain reachable at narrow size');
      await snap('03-author-english');
      await click('authorUKS');
      await until("!q('preferences').open&&q('modal').open&&q('modalTitle').textContent.includes('UKS')",'UKS integration from author page');
      await click('dismiss');await wait(80);await open();await click('aboutAuthor');
      await click('backToSettings');
      await until("!shown(q('authorPane'))&&shown(q('tryUKS'))",'return from author');
      await escape();await open();await click('tryUKS');
      await until("!q('preferences').open&&q('modal').open&&q('modalTitle').textContent.includes('UKS')",'UKS integration from settings');
      assert(await run("q('body').textContent.includes('轨迹')&&q('actions').children.length>=2"));
      await layout('modal');await snap('04-uks');
      await click('dismiss');await until("!q('modal').open&&!q('preferences').open");
      assert.equal(await run("q('mapTitle').textContent"),'ukd_tideway');
      await wait(80);await click('help');await until("q('modal').open",'help');
      const {productName,version}=require('../src/package.json');
      assert.equal(await run("q('modalTitle').innerText.replace(/\\s+/g,' ')"),productName+' V'+version);
      const helpText=await run("q('body').innerText");
      assert(helpText.includes('可同时加载两份 Demo，进行同地图路线对比'),'missing Chinese comparison help');
      assert(helpText.includes('Load two demos at the same time to compare routes on the same map'),'missing English comparison help');
      assert(helpText.indexOf('画面与数据')<helpText.indexOf('English — Open a local demo'),'English help must follow Chinese help');
      assert.equal(w.getTitle(),productName+' V'+version);
      await click('dismiss');
      assert.equal(w.isVisible(),false);
      assert.deepEqual(errors,[]);
      console.log('PASS seven skins, OS theme switching, DD opt-in, preference persistence/reload, flight reset, bilingual author text, dual-demo description, Escape, UKS and narrow layout.');
      clearTimeout(watchdog);app.exit(0);
    }catch(err){
      console.error(err,errors);
      try{console.error('state',await state());await snap('failure')}catch{}
      app.exit(1);
    }
  });
});
require('./main.cjs');
