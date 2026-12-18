// Read only selected assets. Multiple recordings in a ZIP are never joined.
((root)=>{
 'use strict';
 const M=1048576,leaf=s=>s.split(/[\/\\]/).pop(),low=s=>s.toLowerCase();
 const kind=name=>low(name.split('.').pop());
 async function catalog(files){
  const all=[];
  for(const row of files){
   if(kind(row.name)==='zip'){
    const zip=UKDArchive.openZip(row.bytes);
    for(const f of zip.files){
     const name=leaf(f.p),extension=kind(name);
     if(['dem','bsp','wad'].includes(extension))all.push({name,label:f.p,kind:extension,size:f.size,read:()=>zip.read(f,extension==='wad'?64*M:128*M)});
    }
   }else all.push({name:row.name,label:row.name,kind:kind(row.name),size:row.bytes.length,read:async()=>row.bytes});
  }
  if(!all.length)throw Error('没有找到 DEM 录像、BSP 地图或 WAD 贴图。请先解压嵌套的压缩包。');
  return all
 }
 async function materialize(candidates){
  if(candidates.length>32||candidates.reduce((s,v)=>s+v.size,0)>192*M)throw Error('一次最多载入 32 份贴图库，合计 192 MiB。请单独选取需要的 WAD。');
  const data=[];
  for(const f of candidates)data.push({name:f.name,bytes:await f.read()});
  return data
 }
 function merge(...lists){
  const m=new Map();
  for(const list of lists)for(const x of list)m.set(low(x.name),x);
  const out=[...m.values()];
  if(out.length>32||out.reduce((s,v)=>s+v.bytes.byteLength,0)>192*M)throw Error('当前地图的 WAD 合计过大，请重新选择地图和对应的贴图库。');
  return out
 }
 root.Inputs={catalog,materialize,merge};
 if(typeof module!=='undefined')module.exports=root.Inputs;
})(globalThis);
