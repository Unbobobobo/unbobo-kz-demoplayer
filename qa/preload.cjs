'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
async function local(op,...args){
  const res=await ipcRenderer.invoke('ukd:local',op,args);
  if(res.error)throw Error(res.error);
  return res.data;
}
contextBridge.exposeInMainWorld('nativeUKD',{
  start:()=>local('start'),pick:k=>local('pick',k),
  savePreferences:data=>local('savePreferences',data),
  drop:(files,k)=>local('read',files.map(f=>webUtils.getPathForFile(f)),k),
  chooseDir:()=>local('chooseDir'),lookup:(m,w=null)=>local('lookup',m,w),
  sceneFiles:names=>local('sceneFiles',names),
  models:()=>local('models'),player:id=>local('player',id),sounds:names=>local('sounds',names),appearance:()=>local('appearance'),
  save:(k,n,s)=>local('save',k,n,s)
});
