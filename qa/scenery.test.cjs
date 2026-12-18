// node qa/scenery.test.cjs [directory containing matching BSP, models and gfx/env]
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const T=global.THREE=require('../src/three.min.js');
const BSP=require('../src/bsp.js'),studio=require('../src/studio-model.js'),scenery=require('../src/scenery.js');
const Inputs=require('../src/inputs.js'),{createIO}=require('../src/desktop-io.cjs');
const mask=require('../src/masked.js');
const makeTga=(kind=2,flags=32,bits=24)=>{
 const head=Buffer.alloc(19);head[0]=1;head[2]=kind;head[12]=2;head[14]=2;head[16]=bits;head[17]=flags;
 const pixels=[[3,2,1],[6,5,4],[9,8,7],[12,11,10]].map(p=>bits===32?[...p,0]:p);
 const payload=kind===2?pixels.flat():[0x81,...pixels[0],1,...pixels[2],...pixels[3]];
 return Buffer.concat([head,Buffer.from(payload)])
};
const red=b=>[...scenery.tga(b).data].filter((_,i)=>!(i%4));
assert.deepEqual(red(makeTga()),[1,4,7,10]);
assert.deepEqual(red(makeTga(2,0,32)),[7,10,1,4]);
assert.deepEqual(red(makeTga(10,48,32)),[1,1,10,7]);
assert.deepEqual(red(makeTga(10,16)),[10,7,1,1]);
assert.deepEqual([...scenery.tga(makeTga(2,32,32)).data.slice(0,4)],[1,2,3,255]);
for(const b of [makeTga().subarray(0,25),makeTga(10).subarray(0,20),makeTga(1),makeTga(2,32,16),makeTga(2,64)])assert.throws(()=>scenery.tga(b),/TGA/);
for(const [key,val] of [[1,1],[13,255],[19,255],[12,0]]){
 const b=makeTga(10);b[key]=val;assert.throws(()=>scenery.tga(b),/TGA/)
}
// Transparent padding may borrow an opaque blue without deleting it.
const tex=new T.DataTexture(new Uint8Array([0,0,255,0,12,33,234,255,0,0,255,0]),3,1);
mask.prepare(tex);assert.deepEqual([...tex.image.data],[12,33,234,0,12,33,234,255,12,33,234,0]);
assert.deepEqual([...tex.mipmaps.at(-1).data],[12,33,234,85]);
const empty=new T.DataTexture(new Uint8Array([0,0,255,0]),1,1);mask.prepare(empty);
assert.deepEqual([...empty.image.data],[0,0,0,0]);tex.dispose();empty.dispose();
const world=()=>({stats:{skyName:'demo'},props:[],dispose(){this.count=(this.count||0)+1}});
const faces=['rt','bk','lf','ft','up','dn'];
const prop={path:'models/test/chair.mdl',origin:[20,40,60],angles:[0,90,0],body:0,skin:0,sequence:0,frame:0,mode:0,alpha:255};
async function run(){
 const rows=await Inputs.catalog(faces.map(name=>({name:'demo_'+name+'.TGA',bytes:makeTga()})));
 const a=world();await scenery.attach(a,rows.slice(1));assert.equal(a.sky,null);assert.equal(a.stats.skyFaces,5);
 assert.deepEqual(a.stats.sceneMissing,['gfx/env/demort.tga']);
 const b=world();await scenery.attach(b,rows.slice(0,1),null,a.sceneSources);a.dispose();a.dispose();
 assert.equal(a.count,1);assert.equal(b.sky.children.length,6);assert.equal(b.sceneSources.size,6);
 const coords=new Map(),points=m=>m.geometry.attributes.position;
 let released=0;
 for(const m of b.sky.children){
  m.material.map.addEventListener('dispose',()=>released++);
  assert.equal(m.material.depthWrite,false);assert.equal(m.material.map.flipY,false);
  const p=points(m);
  for(let j=0;j<4;j++){
   const k=new T.Vector3().fromBufferAttribute(p,j).toArray().join(',');
   coords.set(k,(coords.get(k)||0)+1)
  }
 }
 assert.equal(coords.size,8);assert([...coords.values()].every(n=>n===3));
 const point=(side,index)=>new T.Vector3().fromBufferAttribute(points(b.sky.getObjectByName(side)),index);
 assert(point('rt',0).equals(point('bk',1)));assert(point('rt',1).equals(point('ft',0)));
 assert(point('rt',0).equals(point('up',2)));assert(point('rt',2).equals(point('dn',0)));
 b.dispose();b.dispose();assert.equal(released,6);
 const c=world();c.props=[prop];
 const bad=rows.slice();bad[0]={...bad[0],read:async()=>new Uint8Array(2)};
 bad.push({kind:'mdl',label:'bundle/MODELS/test/chair.MDL',name:'chair.MDL',size:5,read:async()=>new Uint8Array(5)});
 assert(scenery.isMapModel(c,bad.at(-1)));assert(!scenery.isMapModel(c,{kind:'mdl',name:'chair.mdl',label:'models/other/chair.mdl'}));
 await scenery.attach(c,bad);assert.equal(c.sky,null);assert.equal(c.stats.sceneCount,0);
 assert(c.stats.sceneInvalid.includes(prop.path));assert.equal(c.stats.sceneInvalid.length,2);c.dispose();
 // A ZIP with identical basenames in separate directories must not cross-bind.
 const d=world();d.props=[prop,{...prop,path:'models/b/chair.mdl'}];d.stats.skyName='';
 const seen=[];
 global.UKDStudio={...studio,createScenery:bytes=>{
  seen.push(bytes[0]);const group=new T.Group();group.add(new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()));
  return {group,info:{pixels:1,triangles:12},dispose(){released++}}
 }};
 try{
  d.props.push({...prop,origin:[5,10,25]});
  const all=d.props.slice(0,2).map((v,i)=>({kind:'mdl',name:'chair.mdl',label:'game/cstrike/'+v.path,size:1,read:async()=>Uint8Array.of(i+1)}));
  await scenery.attach(d,all);assert.deepEqual(seen,[1,2]);assert.equal(d.stats.sceneCount,3);
  const [one,two,three]=d.scenery.children;
  assert.deepEqual(one.position.toArray(),prop.origin);assert.equal(one.rotation.z,Math.PI/2);
  assert.equal(one.children[0].geometry,three.children[0].geometry);assert.notEqual(two.children[0].geometry,three.children[0].geometry);
  d.dispose();d.dispose();assert.equal(released,8)
 }finally{global.UKDStudio=studio}
 for(const arg of process.argv.slice(2)){
  const dir=path.resolve(arg),maps=fs.existsSync(path.join(dir,'maps'))?path.join(dir,'maps'):dir;
  const io=createIO({gameRoot:path.resolve('game')});
  for(const name of fs.readdirSync(maps).filter(n=>/\.bsp$/i.test(n))){
   const [file]=await io.read([path.join(maps,name)],'map'),w=BSP.load(file.bytes);
   await scenery.attach(w,[],io);
   const st=w.stats;
   console.log(name,st.skyName,st.skyFaces,st.sceneCount+'/'+st.sceneTotal,st.sceneMissing.slice(0,3));
   assert.deepEqual(st.sceneInvalid,[]);
   if(['kz_sandblock2.bsp','qcg_arid.bsp','mojito_xiaoheifenbhop.bsp','kz_skyline.bsp'].includes(name)){
    assert.equal(st.skyFaces,6);
    if(name==='kz_skyline.bsp')assert(st.sceneCount>=98&&st.sceneTotal===128);
    else assert.equal(st.sceneCount,st.sceneTotal)
   }
   for(const m of w.group.children.filter(m=>m.name==='{FENCE2'||m.name==='{ZE_NET01')){
    const tex=m.material.map;assert.equal(tex.generateMipmaps,false);
    const d=tex.image.data;let transparent=0;
    for(let k=0;k<d.length;k+=4)if(!d[k+3]){transparent++;assert(!(d[k]===0&&d[k+1]===0&&d[k+2]===255))}
    assert(transparent>0)
   }
   w.dispose()
  }
 }
 console.log('场景资源通过 · 遮罩与多级采样、TGA 原点与压缩、天空接缝、按路径匹配、实例复用、缺件与释放')
}
run().catch(e=>{console.error(e);process.exitCode=1});
