// Optional UI test harness only. The packaged desktop host is written in Go.
'use strict';
const {app,BrowserWindow,Menu,session,dialog,ipcMain}=require('electron');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {createIO}=require('./desktop-io.cjs');
const {createPreferences}=require('./preferences.cjs');
const {productName,version}=require('../src/package.json');
const ROOT=pathToFileURL(path.join(__dirname,'../src/index.html')).href;
const TITLE=productName+' V'+version;
app.setName(productName);
if(process.platform==='win32')app.setAppUserModelId('Unbobo.KZ.Demoplayer');
for(const key of ['disable-pinch','disable-background-networking'])app.commandLine.appendSwitch(key);
app.commandLine.appendSwitch('lang','zh-CN');
let win,preferences;
app.whenReady().then(async()=>{
  Menu.setApplicationMenu(null);
  const ses=session.defaultSession;
  ses.setPermissionRequestHandler((_,__,cb)=>cb(false));
  ses.setPermissionCheckHandler(()=>false);
  ses.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!d.url.startsWith('file:')&&!d.url.startsWith('data:')&&!d.url.startsWith('blob:')}));
  win=new BrowserWindow({title:TITLE,width:1440,height:900,minWidth:1000,minHeight:660,backgroundColor:'#101416',show:false,
    icon:path.join(__dirname,'../src/ukd.png'),autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,spellcheck:false,webviewTag:false}});
  const userData=app.getPath('userData');
  const io=createIO({dialog,win,prefsPath:path.join(userData,'ukd-folders.json'),gameRoot:path.resolve(__dirname,'..','game')});
  preferences=createPreferences(userData);
  let pending=process.env.UKD_OPEN||'';
  ipcMain.handle('ukd:local',async(event,op,args)=>{
    if(!win||win.isDestroyed()||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||event.senderFrame.url!==ROOT)return {error:'窗口已关闭。'};
    try{
      if(op==='start'){const f=pending;pending='';return {data:{version,preferences:await preferences.load(),folder:await io.initial(),files:f?await io.read([f],'demo'):null}}}
      if(op==='savePreferences'&&Array.isArray(args)&&args.length===1)return {data:await preferences.save(args[0])};
      if(!['pick','read','chooseDir','lookup','save','models','player','sounds','appearance','sceneFiles'].includes(op)||!Array.isArray(args))throw Error('无法识别的操作。');
      return {data:await io[op](...args)};
    }catch(e){return {error:e.message||'文件操作失败。'}}
  });
  const wc=win.webContents;
  wc.setWindowOpenHandler(()=>({action:'deny'}));
  wc.on('will-navigate',e=>e.preventDefault());
  wc.on('before-input-event',(e,i)=>{
    if((i.control||i.meta)&&['r','w','+','-','='].includes(i.key.toLowerCase()))e.preventDefault();
    if(i.type==='keyDown'&&!i.isAutoRepeat&&i.key==='F11'){e.preventDefault();win.setFullScreen(!win.isFullScreen())}
  });
  win.on('page-title-updated',e=>e.preventDefault());
  win.once('ready-to-show',()=>win.show());
  await win.loadURL(ROOT);
}).catch(e=>{dialog.showErrorBox(TITLE,'无法打开播放器。'+e.message);app.quit()});
app.on('window-all-closed',async()=>{await preferences?.flush();app.quit()});
