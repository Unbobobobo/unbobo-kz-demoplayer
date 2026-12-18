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
     const max={dem:256,bsp:128,wad:64,mdl:32,tga:17,wav:16};
     if(Object.hasOwn(max,extension))all.push({name,label:f.p,kind:extension,size:f.size,read:()=>zip.read(f,max[extension]*M)});
    }
   }else all.push({name:row.name,label:row.name,kind:kind(row.name),size:row.bytes.length,textureBytes:row.textureBytes,read:async()=>row.bytes});
  }
  if(!all.length)throw Error('没有找到 DEM、BSP、WAD、MDL、TGA 或 WAV。请先解压嵌套的压缩包。');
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
 // Pair external texture files only inside the same archive subdirectory.
 // Skip static scenery MDLs bundled in map packages.
 function modelRows(all,explicit=false){
  const files=all.filter(x=>x.kind==='mdl'),names=new Map(files.map(f=>[low(f.label),f]));
  return files.filter(f=>{
   const key=low(f.label);
   if(key.endsWith('t.mdl')&&names.has(key.slice(0,-5)+'.mdl'))return false;
   return explicit||f.label===f.name||/(?:^|\/)models\/player\/[^/]+\/[^/]+\.mdl$/.test(key)
  }).map(f=>({...f,async load(){
   const bytes=await f.read(),other=names.get(low(f.label.slice(0,-4)+'t.mdl'));
   const textureBytes=f.textureBytes||(other&&bytes.length>=244&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt32(180,true)===0?(await other.read()).slice():undefined);
   return {name:f.name,bytes:bytes.slice(),textureBytes}
  }}))
 }
 async function soundRows(all,names){
  const wanted=new Set(names),choices=new Map();
  for(const f of all){
   if(f.kind!=='wav')continue;
   const p=low(f.label),name=low(f.name);
   const target=p.split(/(?:^|\/)sound\//).at(-1);
   const key=wanted.has(target)?target:[...wanted].find(k=>p.endsWith('/'+k)||(p===name&&leaf(k)===name));
   if(key&&!choices.has(key))choices.set(key,f)
  }
  let total=0;const out=[];
  for(const [name,f] of choices){
   if(f.size>16*M||total+f.size>24*M||out.length>=96)continue;
   out.push({name,bytes:(await f.read()).slice()});total+=f.size
  }
  return out
 }
 root.Inputs={catalog,materialize,merge,modelRows,soundRows};
 if(typeof module!=='undefined')module.exports=root.Inputs;
})(globalThis);
