'use strict';
// node qa/bsp.test.cjs [optional local maps...]
// No external game data is required by the regression tests.
const assert=require('node:assert/strict'), fs=require('node:fs');
const BSP=require('../src/bsp.js'), T=require('../src/three.min.js');
const b=Buffer.alloc;
const name='{KZGRID';
function mip(name,embedded) {
  const bytes=b(embedded?40+340+770:40);
  bytes.write(name);bytes.writeInt32LE(16,16);bytes.writeInt32LE(16,20);
  if(embedded){
    [40,296,360,376].forEach((n,j)=>bytes.writeInt32LE(n,24+4*j));
    bytes.writeUInt16LE(256,380);
    bytes[40]=255;bytes[41]=1;
    bytes.set([12,34,56,225,110,50],382);
    bytes.set([0,0,255],382+255*3);
  }
  return bytes;
}
function wad(){
  const t=mip(name,true), at=12+t.length, data=b(at+32);
  data.write('WAD3');data.writeInt32LE(1,4);data.writeInt32LE(at,8);data.set(t,12);
  data.writeInt32LE(12,at);data.writeInt32LE(t.length,at+4);data.writeInt32LE(t.length,at+8);
  data[at+12]=67;data.write(name,at+16);
  return data;
}
function map(embedded=true){
  const lumps=Array.from({length:15},()=>b(0));
  lumps[0]=Buffer.from('{"classname" "worldspawn" "skyname" "clear" "wad" "D:/game/cstrike/test.wad;"}\n'+
    '{"classname" "func_door" "origin" "0 32 24" "angles" "90 0 0" "model" "*1"}\n'+
    '{"classname" "cycler_sprite" "model" "models/props/crate.mdl" "origin" "1 2 3" "angles" "5 60 30" "skin" "1" "body" "2"}\n'+
    '{"classname" "info_player_start" "model" "models/player/urban/urban.mdl" "origin" "0 0 0"}\n'+
    '{"classname" "cycler" "model" "models/out.mdl" "origin" "0 0 0" "rendermode" "2" "renderamt" "0"}\n'+
    '{"classname" "cycler" "model" "models/../bad.mdl" "origin" "0 0 0"}\n'+
    '{"classname" "trigger_hurt" "model" "*2"}\0');
  const body=mip(name,embedded), list=b(12);
  list.writeInt32LE(2,0);list.writeInt32LE(12,4);list.writeInt32LE(12+body.length,8);
  lumps[2]=Buffer.concat([list,body,mip('SKY',false)]);
  const vertex=lumps[3]=b(48);
  [0,0,0,16,0,0,16,16,0,0,16,0].forEach((n,j)=>vertex.writeFloatLE(n,4*j));
  const info=lumps[6]=b(80);
  for(let j=0;j<2;j++){
    info.writeFloatLE(1,j*40);info.writeFloatLE(1,j*40+20);info.writeInt32LE(j,32+j*40);
  }
  const face=lumps[7]=b(80);
  for(let j=0;j<4;j++){
    face.writeUInt16LE(4,j*20+8);face.writeUInt16LE(j===1?1:0,j*20+10);
    face.set([0,255,255,255],j*20+12);face.writeInt32LE(j===0?0:-1,j*20+16);
  }
  lumps[8]=Buffer.from([0,0,0, 255,124,33, 77,77,77, 188,188,188]);
  const edges=lumps[12]=b(20), surf=lumps[13]=b(16);
  [0,0,0,1,2,1,2,3,3,0].forEach((v,j)=>edges.writeUInt16LE(v,2*j));
  [1,-2,3,4].forEach((v,j)=>surf.writeInt32LE(v,4*j));
  const models=lumps[14]=b(192);
  [[0,2],[2,1],[3,1]].forEach(([first,n],j)=>{models.writeInt32LE(first,j*64+56);models.writeInt32LE(n,j*64+60)});
  const header=b(124);header.writeInt32LE(30);let at=124;
  for(const [j,lump] of lumps.entries()){
    header.writeInt32LE(at,4+j*8);header.writeInt32LE(lump.length,8+j*8);at+=lump.length;
  }
  return Buffer.concat([header,...lumps]);
}
const src=map(),backup=Buffer.from(src);
const scene=BSP.load(Buffer.concat([Buffer.from('pad'),src]).subarray(3));
assert.deepEqual(scene.stats,{faces:2,triangles:4,textures:1,litFaces:1,missing:[],skyName:'clear',wads:['test.wad'],models:2});
assert.equal(scene.props.length,1);
assert.deepEqual(scene.props[0],{path:'models/props/crate.mdl',origin:[1,2,3],angles:[5,60,30],skin:1,body:2,sequence:0,frame:0,mode:0,alpha:255});
const [a,door]=scene.group.children;
assert.equal(a.material.side,T.DoubleSide);
assert.equal(a.material.alphaTest,.5);
assert.deepEqual([...a.material.map.image.data.slice(0,8)],[39,44,55,0,225,110,50,255]);
assert.equal(a.material.map.generateMipmaps,false);
assert.deepEqual(a.material.map.mipmaps.map(m=>m.width),[16,8,4,2,1]);
for(const {data} of a.material.map.mipmaps)assert(!data.some((v,i)=>i%4===2&&v>56));
assert.deepEqual([...a.geometry.attributes.uv.array],[0,0,1,0,1,1,0,1]);
assert.deepEqual([...a.geometry.index.array],[0,1,2,0,2,3]);
assert.deepEqual([...door.geometry.attributes.position.array.slice(0,6)],[0,32,24,16,32,24]);
assert(!door.geometry.attributes.uv1);
const {data,width}=a.material.lightMap.image;
const light=[...a.geometry.attributes.uv1.array];
assert.equal(a.material.lightMap.channel,1);
assert.deepEqual(light.map(v=>v*width),[1.5,1.5,2.5,1.5,2.5,2.5,1.5,2.5]);
assert(data[4*(width+1)]<data[4*(width+2)]);
assert.equal(data[4*(width+2)],data[4*(width+3)]);
let disposals=0;
for(const obj of [a.geometry,a.material,door.geometry,door.material,a.material.map,a.material.lightMap])obj.addEventListener('dispose',()=>disposals++);
scene.dispose();scene.dispose();
assert.equal(disposals,6);assert.equal(scene.group.children.length,0);
const external=map(false), fallback=BSP.load(external), fixed=BSP.load(external,[wad()]);
assert.deepEqual(fallback.stats.missing,[name]);
assert.deepEqual(fixed.stats.missing,[]);
assert.deepEqual([...fixed.group.children[0].material.map.image.data.slice(4,8)],[225,110,50,255]);
fixed.dispose();fallback.dispose();
assert.deepEqual(src,backup);
function invalid(lump,offset,value) {
  const data=Buffer.from(src);
  data.writeInt32LE(value,(lump===-1?0:data.readInt32LE(4+lump*8))+offset);
  assert.throws(()=>BSP.load(data),err=>err instanceof Error && !(err instanceof RangeError));
}
invalid(-1,0,29);invalid(-1,4,124000);invalid(-1,8,-1);
invalid(2,4,2);invalid(2,0,100000);invalid(2,12+24,1);
invalid(3,0,0x7f800000);invalid(6,32,-1);invalid(7,16,1000);
invalid(7,4,-1);invalid(12,4,2000);invalid(13,0,-1000);invalid(14,60,77777);
assert.throws(()=>BSP.load('test'),/BSP/);
assert.throws(()=>BSP.load(src.slice(0,-1)),/BSP/);
assert.throws(()=>BSP.load(src,[b(12)]),/WAD3/);
assert.throws(()=>BSP.load(src,Array(33).fill(wad())),/WAD3/);
for(const path of process.argv.slice(2)){
  const real=BSP.load(fs.readFileSync(path));let triangles=0;
  for(const mesh of real.group.children){
    assert(mesh.geometry.boundingSphere.radius>0);
    assert(mesh.geometry.attributes.uv.array.every(Number.isFinite));
    if(mesh.material.lightMap)assert(mesh.geometry.attributes.uv1.array.every(v=>v>=0&&v<=1));
    triangles+=mesh.geometry.index.count/3;
  }
  assert.equal(triangles,real.stats.triangles);
  console.log(path,real.stats);real.dispose();
}
console.log('BSP v30 通过 · 嵌入与外部 WAD3、透明像素、光照图集、反向边、模型原点、隐藏区、缺图替代、边界校验与资源释放');
