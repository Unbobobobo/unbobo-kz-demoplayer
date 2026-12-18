// Import locally supplied models and movement sounds for replay.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const models=['urban','gign','gsg9','sas','leet','arctic','guerilla','terror','vip'];
const names=['models/pallet.mdl','models/pallet_with_bags.mdl','models/forklift.mdl','models/p_usp.mdl','models/v_usp.mdl',...models.map(id=>'models/player/'+id+'/'+id+'.mdl')];
for(const base of ['step','duct','ladder','metal','grate','dirt','slosh','swim','wade','tile','jump','fallpain']){
 const max={tile:5,jump:2,fallpain:3}[base]||4;
 for(let i=1;i<=max;i++)names.push('sound/player/pl_'+base+i+'.wav');
}
names.push('sound/player/pl_jumpland2.wav');
const game=path.join(__dirname,'game');
function files(base=game){
 const allowed=[];
 for(const name of names){
  let p=base;
  if(!fs.existsSync(base))break;
  if(!fs.lstatSync(base).isDirectory())throw Error('资源目录必须是普通文件夹。');
  for(const part of name.split('/')){
   p=path.join(p,part);
   if(!fs.existsSync(p))break;
   if(fs.lstatSync(p).isSymbolicLink())throw Error('请移除资源目录中的符号链接。');
  }
  if(p!==path.join(base,name)||!fs.existsSync(p))continue;
  const st=fs.statSync(p),mdl=name.endsWith('.mdl');
  if(!st.isFile()||st.size<(mdl?244:44)||st.size>(mdl?32:4)*1048576)throw Error('文件大小异常 '+name);
  const data=fs.readFileSync(p);
  if(mdl?data.toString('ascii',0,4)!=='IDST'||data.readInt32LE(4)!==10:!require('./src/audio.js').pcm(data))
    throw Error('不支持的游戏资源 '+name);
  allowed.push(name)
 }
 return allowed.sort()
}
if(require.main===module){
 if(process.argv.length!==3)throw Error('用法为 node import-game.cjs "包含 models 和 sound 的文件夹"');
 const base=path.resolve(process.argv[2]),selected=files(base);
 if(!selected.length)throw Error('未找到人物或移动音效。');
 if(fs.existsSync(game))throw Error('game 文件夹已存在。请先将旧的资源目录移到别处。');
 for(const name of selected){
  const out=path.join(game,name);fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.copyFileSync(path.join(base,name),out,fs.constants.COPYFILE_EXCL)
 }
 console.log('已导入游戏资源',selected.length,'个。')
}
module.exports={files};
