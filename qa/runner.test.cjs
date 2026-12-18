// The offline fallback is made entirely from generated geometry and a small
// in-memory texture. Its pose must have no dependency on the last playback time.
'use strict';
const assert=require('node:assert/strict');
const T=globalThis.THREE=require('../src/three.min.js');
require('../src/runner.js');
function sample(model,frame,t){
  model.update(Object.freeze(frame),t);
  model.group.updateMatrixWorld(true);
  const transforms=[];
  model.group.traverse(o=>{if(o.isMesh)transforms.push(...o.matrixWorld.elements)});
  assert(transforms.length&&transforms.every(Number.isFinite));
  return transforms;
}
const base={ox:9,oy:-16,oz:36,vx:0,vy:0,vz:0,pitch:0,yaw:0,viewHeight:17,onground:true};
const palettes=[];
for(const tint of [undefined,0xffaf61]){
  const m=UKDRunner.create(tint),geos=new Set(),mats=new Set(),maps=new Set();
  const palette=[];
  m.group.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry;
    for(const key of ['position','color','uv']){
      const a=g.attributes[key];
      assert.equal(a.count,g.attributes.position.count);
      assert(a.array.every(Number.isFinite));
    }
    assert.equal(g.attributes.position.count%3,0);
    palette.push(g.attributes.color.array.reduce((s,n)=>s+n,0));
    geos.add(g);mats.add(o.material);maps.add(o.material.map);
  });
  palettes.push(palette);
  assert.equal(mats.size,1);assert.equal(maps.size,1);
  const idle=sample(m,base,1.1);
  for(const duck of [false,true])for(const air of [false,true]){
    for(let i=0;i<16;i++){
      const f={...base,yaw:i*22.5,vx:i*21,vy:-14*i,vz:air?220-i*31:0,
        oz:duck?18:36,viewHeight:duck?12:17,onground:!air};
      sample(m,f,i*.07);
      const box=new T.Box3().setFromObject(m.group,true);
      assert(box.min.z>-.02,'pose below ground');
      if(!air)assert(box.min.z<.1,'planted foot floats');
      assert(box.max.z>(duck?30:60)&&box.max.z<(duck?39:74));
    }
  }
  assert.deepEqual(sample(m,base,1.1),idle);
  const resources=[...geos,...mats,...maps];let freed=0;
  for(const resource of resources)resource.addEventListener('dispose',()=>freed++);
  m.dispose();m.dispose();
  assert.equal(freed,resources.length);assert.equal(m.group.children.length,0);
}
assert.notDeepEqual(palettes[0],palettes[1]);
console.log('内置跑者通过 · 站立、奔跑、跳跃、蹲伏、对比配色、回看一致性和资源释放');
