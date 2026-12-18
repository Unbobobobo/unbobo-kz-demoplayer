// Optional GoldSrc BSP resources. Keys are relative to the game directory.
// A bad decoration or missing sky must never prevent opening a recording.
((root)=>{
 'use strict';
 const MiB=1048576,rad=Math.PI/180,low=p=>p.replace(/\\/g,'/').toLowerCase(),leaf=p=>low(p).split('/').pop();
 const faces={
  rt:[[1,0,0],[0,-1,0],[0,0,1]],bk:[[0,1,0],[1,0,0],[0,0,1]],
  lf:[[-1,0,0],[0,1,0],[0,0,1]],ft:[[0,-1,0],[-1,0,0],[0,0,1]],
  up:[[0,0,1],[0,-1,0],[-1,0,0]],dn:[[0,0,-1],[0,-1,0],[1,0,0]]
 };
 function check(ok){if(!ok)throw Error('天空贴图不完整，或不是支持的真彩色 TGA。')}
 function tga(bytes){
  check(bytes instanceof Uint8Array&&bytes.length>=18&&bytes.length<=17*MiB);
  const type=bytes[2],w=bytes[12]+256*bytes[13],h=bytes[14]+256*bytes[15],stride=bytes[16]/8,flags=bytes[17];
  check(!bytes[1]&&(type===2||type===10)&&(stride===3||stride===4)&&!(flags&192)&&w&&h&&w<=2048&&h<=2048);
  let p=18+bytes[0],j=0;
  const n=w*h,data=new Uint8Array(n*4);
  while(j<n){
   check(p<bytes.length);
   const packet=type===10?bytes[p++]:0,count=type===10?(packet&127)+1:n,repeat=!!(packet&128);
   check(j+count<=n&&p+(repeat?1:count)*stride<=bytes.length);
   for(let i=0;i<count;i++,j++){
    const col=j%w,row=Math.floor(j/w),x=flags&16?w-col-1:col,y=flags&32?row:h-row-1;
    const k=(y*w+x)*4;
    data[k]=bytes[p+2];data[k+1]=bytes[p+1];data[k+2]=bytes[p];data[k+3]=255;
    if(!repeat)p+=stride;
   }
   if(repeat)p+=stride
  }
  return {data,width:w,height:h}
 }
 function skyMesh(T,images){
  const group=new T.Group();group.name='GoldSrc · gfx/env';
  for(const [suffix,[normal,right,up]] of Object.entries(faces)){
   const {data,width,height}=images[suffix],texture=new T.DataTexture(data,width,height);
   texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;texture.generateMipmaps=false;
   texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
   const geometry=new T.BufferGeometry(),positions=[];
   for(const [x,y] of [[-1,1],[1,1],[-1,-1],[1,-1]]){
    for(let i=0;i<3;i++)positions.push(8192*(normal[i]+right[i]*x+up[i]*y))
   }
   geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
   geometry.setIndex([0,1,2,2,1,3]);
   const material=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,depthTest:false,depthWrite:false,fog:false,toneMapped:false});
   const mesh=new T.Mesh(geometry,material);mesh.renderOrder=-20;mesh.name=suffix;group.add(mesh)
  }
  return group
 }
 function targets(world){
  const sky=world.stats.skyName.trim(),skyFiles=[];
  if(/^[^\\/:*?"<>|\x00-\x1f]{1,120}$/.test(sky)&&!/[. ]$/.test(sky)){
   for(const face of Object.keys(faces)){
    const base='gfx/env/'+sky;
    skyFiles.push([face,base+face+'.tga',base+'_'+face+'.tga'])
   }
  }
  const models=new Map();
  for(const p of world.props)if(models.size<220)models.set(low(p.path),p.path);
  return {skyFiles,models}
 }
 const propLookup=new WeakMap();
 function isMapModel(world,item){
  if(!world?.props||item.kind!=='mdl')return false;
  if(!propLookup.has(world)){
   const paths=new Set(),names=new Set();
   for(const p of world.props)for(const file of [low(p.path),low(p.path).replace(/\.mdl$/,'t.mdl')]){
    paths.add(file);names.add(leaf(file))
   }
   propLookup.set(world,{paths,names})
  }
  const {paths,names}=propLookup.get(world),key=low(item.label),name=low(item.name);
  return key===name?names.has(name):paths.has(key.match(/(?:^|\/)(models\/.+)$/)?.[1])
 }
 async function attach(world,all,bridge,previous){
  const T=root.THREE,studio=root.UKDStudio;
  const {skyFiles,models}=targets(world),stats=world.stats;
  const sources=new Map(),cache=new Map(),missing=new Set(),invalid=new Set();
  // Only keep explicit user files between WAD/directory changes. Auto-resolved
  // files are looked up again, and slices never pin a complete ZIP in memory.
  const direct=new Map(),named=new Map(),flat=new Map();
  for(const item of all){
   if(!['mdl','tga'].includes(item.kind))continue;
   const label=low(item.label),key=label.match(/(?:^|\/)((?:models|gfx\/env)\/.+)$/)?.[1];
   if(key)named.set(key,item);
   if(label===low(item.name))flat.set(label,item)
  }
  let size=0;
  async function obtain(paths){
   const pending=[],byName=new Map();
   for(const path of paths){
    const name=leaf(path);byName.set(name,(byName.get(name)||0)+1)
   }
   for(const path of paths){
    const key=low(path),name=leaf(path);
    if(sources.has(key))continue;
    const f=named.get(key)||(byName.get(name)===1&&flat.get(name));
    let bytes=previous?.get(key);
    if(f){
     try{
      if(f.size<=(key.endsWith('.mdl')?32:17)*MiB&&size+f.size<=96*MiB){
       bytes=new Uint8Array(await f.read());
       if(f.textureBytes)flat.set(name.replace(/\.mdl$/,'t.mdl'),{size:f.textureBytes.length,read:async()=>f.textureBytes})
      }
     }catch{invalid.add(path)}
    }
    if(bytes&&size+bytes.length<=96*MiB){
     sources.set(key,bytes);direct.set(key,bytes);size+=bytes.length
    }else pending.push(path)
   }
   if(bridge?.sceneFiles&&pending.length){
    try{
     for(const {name,bytes} of await bridge.sceneFiles(pending)){
      if(size+bytes.length>96*MiB)continue;
      sources.set(low(name),bytes);size+=bytes.length
     }
    }catch{stats.searchFailed=true}
   }
  }
  await obtain([...skyFiles.flatMap(([,a,b])=>[a,b]),...models.values()]);
  const skins=[];
  for(const [key,path] of models){
   const bytes=sources.get(key);
   if(bytes?.length>=244&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt32(180,true)===0)
    skins.push(path.replace(/\.mdl$/i,'T.mdl'))
  }
  if(skins.length)await obtain(skins);
  world.sceneSources=direct;
  const images={};let skyPixels=0;
  for(const [face,a,b] of skyFiles){
   const bytes=sources.get(low(a))||sources.get(low(b));
   if(!bytes){if(!invalid.has(a)&&!invalid.has(b))missing.add(a);continue}
   try{
    const img=tga(bytes);skyPixels+=img.width*img.height;
    if(skyPixels>16*MiB)throw Error();
    images[face]=img
   }catch{invalid.add(a)}
  }
  world.sky=Object.keys(images).length===6?skyMesh(T,images):null;
  stats.skyFaces=Object.keys(images).length;
  const scenery=world.scenery=new T.Group();scenery.name='GoldSrc · MDL';
  const animated=new Set(),tones=new Map();
  let pixels=0,triangles=0,rendered=0,animatedCount=0,litCount=0;
  const shaded=(material,light)=>{
   if(!material?.color||material.userData?.fullbright)return material;
   // Use coarsely quantised, cached materials. Cloned instances share the
   // geometry, textures and animated vertex colours of the original.
   const rgb=light.map(v=>Math.round(v*12)/12),id=material.id+'|'+rgb.join('/');
   if(!tones.has(id)){
    if(tones.size>=4096)return material;
    const mat=material.clone();mat.color.multiply(new T.Color(...rgb));tones.set(id,mat)
   }
   return tones.get(id)
  };
  for(const [number,ent] of world.props.entries()){
   const path=low(ent.path),bytes=sources.get(path);
   if(!bytes){if(!invalid.has(ent.path))missing.add(ent.path);continue}
   if(bytes.length>=244&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt32(180,true)===0&&
      !sources.has(path.replace(/\.mdl$/,'t.mdl'))){
    missing.add(ent.path.replace(/\.mdl$/i,'T.mdl'));continue
   }
   const id=[path,ent.body,ent.skin,ent.sequence,ent.frame,ent.framerate??1,ent.mode,ent.alpha].join('|');
   if(!cache.has(id)){
    if(cache.size>=256||pixels>=24*MiB||triangles>=1200000){invalid.add(ent.path);continue}
    try{
     const model=studio.createScenery(bytes,ent,sources.get(path.replace(/\.mdl$/,'t.mdl')));
     cache.set(id,model);pixels+=model.info.pixels;triangles+=model.info.triangles
    }catch{cache.set(id,null);invalid.add(ent.path)}
   }
   const model=cache.get(id);if(!model)continue;
   if((rendered+=model.info.triangles)>4000000){invalid.add(ent.path);continue}
   const instance=model.group.clone(true),[pitch,yaw,roll]=ent.angles;
   instance.position.fromArray(ent.origin);instance.rotation.set(roll*rad,pitch*rad,yaw*rad,'ZYX');
   const light=world.propLights?.[number];
   if(light&&ent.mode!==5){
    instance.traverse(mesh=>{
     if(!mesh.isMesh)return;
     mesh.material=Array.isArray(mesh.material)?mesh.material.map(m=>shaded(m,light)):shaded(mesh.material,light)
    });
    litCount++
   }
   if(model.info.animated&&model.update){
    animated.add(model);animatedCount++
   }
   instance.name=ent.path;instance.updateMatrix();instance.matrixAutoUpdate=false;scenery.add(instance)
  }
  stats.sceneCount=scenery.children.length;stats.sceneTotal=world.props.length;
  stats.sceneAnimated=animatedCount;stats.sceneLit=litCount;
  world.animateScenery=t=>{for(const model of animated)model.update(t)};
  stats.sceneMissing=[...missing];stats.sceneInvalid=[...invalid];
  const dispose=world.dispose.bind(world);
  let closed=false;
  world.dispose=()=>{
   if(closed)return;closed=true;
   scenery.removeFromParent();scenery.clear();animated.clear();
   for(const material of tones.values())material.dispose();tones.clear();
   for(const model of cache.values())model?.dispose();
   cache.clear();direct.clear();
   if(world.sky){
    world.sky.removeFromParent();
    for(const mesh of world.sky.children){mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose()}
    world.sky.clear()
   }
   dispose()
  };
  sources.clear();return world
 }
 root.UKDScenery={attach,tga,isMapModel};
 if(typeof module==='object'&&module.exports)module.exports=root.UKDScenery
})(globalThis);
