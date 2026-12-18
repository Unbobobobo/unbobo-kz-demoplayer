// node qa/studio-model.test.cjs [own-player.mdl ...] [models-directory]
// The generated test object is an articulated geometric strip and fan. No
// original game models, animation data or textures are necessary for this test.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=globalThis.THREE=require('../src/three.min.js');
const Studio=require('../src/studio-model.js');
assert.equal(Studio,globalThis.UKDStudio);
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,'expected '+b+', got '+a);
const bone=244,seq=bone+2*112,anim=seq+6*176,tex=anim+6*64,skin=tex+80,part=skin+4;
const mod=part+76,meshes=mod+112,vbone=meshes+40,vertices=vbone+4,nbone=vertices+48,
      normals=nbone+4,tri=normals+12,pixels=tri+64;
function fixture(){
  const b=Buffer.alloc(pixels+772);
  const str=(p,s)=>b.write(s,p,'ascii'),i=(p,v)=>b.writeInt32LE(v,p),
        h=(p,v)=>b.writeInt16LE(v,p),f=(p,v)=>b.writeFloatLE(v,p);
  str(0,'IDST');i(4,10);str(8,'models/player/articulated.mdl');i(72,b.length);
  i(140,2);i(144,bone);i(164,6);i(168,seq);i(172,1);i(180,1);i(184,tex);i(188,pixels);
  i(192,1);i(196,1);i(200,skin);i(204,1);i(208,part);
  i(bone+32,-1);i(bone+112+32,0);f(bone+64,1);f(bone+112+64,2);
  f(bone+112+88,1);f(bone+112+88+5*4,Math.PI/2);
  for(const [k,name] of ['idle','walk','run','jump','crouch_idle','crouch_walk'].entries()){
    const s=seq+k*176,d=anim+k*64;
    str(s,name);f(s+32,2);i(s+36,1);i(s+56,4);i(s+120,1);i(s+124,d);
    if(k===1||k===2||k===3){
      // X translates in a compressed stream: 0,2,2 and 4.
      h(d+12,12);b[d+24]=2;b[d+25]=3;
      h(d+26,0);h(d+28,2);b[d+30]=1;b[d+31]=1;h(d+32,4);
    }
    if(k===2){
      // Z rotates 90 degrees between samples 0 and 1.
      h(d+12+10,24);b[d+36]=2;b[d+37]=4;h(d+38,0);h(d+40,1);
    }
  }
  str(tex,'test.bmp');i(tex+64,64);i(tex+68,2);i(tex+72,2);i(tex+76,pixels);
  h(skin,0);str(part,'mesh');i(part+64,1);i(part+68,1);i(part+72,mod);
  i(mod+72,2);i(mod+76,meshes);i(mod+80,4);i(mod+84,vbone);i(mod+88,vertices);
  i(mod+92,1);i(mod+96,nbone);i(mod+100,normals);
  i(meshes,2);i(meshes+4,tri);i(meshes+20,1);i(meshes+24,tri+36);
  for(const [k,pos] of [[0,0,-3],[0,2,-3],[1,0,3],[1,2,3]].entries()){
    b[vbone+k]=k>=2?1:0;
    pos.forEach((v,j)=>f(vertices+k*12+4*j,v));
  }
  f(normals,1);
  for(const [q,cmd] of [[tri,4],[tri+36,-3]]){
    h(q,cmd);
    for(let k=0;k<Math.abs(cmd);k++){
      const p=q+2+8*k;h(p,k);h(p+2,0);h(p+4,k&1);h(p+6,k>>1);
    }
  }
  b.set([0,255,0,0,32,80,123],pixels);
  return b;
}
const source=fixture(),copy=Buffer.from(source),model=Studio.create(source);
assert.equal(model.info.name,'articulated');assert.equal(model.info.bones,2);
assert.equal(model.info.triangles,3);assert.equal(model.info.textures,1);
assert.equal(model.info.sequences,6);assert.equal(model.info.clips.low,'crouch_walk');
const mesh=model.group.children[0],geo=mesh.geometry,pos=geo.attributes.position;
assert.deepEqual([...geo.index.array],[0,1,2,2,1,3,4,5,6]);
assert.deepEqual([...mesh.material[0].map.image.data.slice(0,8)],[32,80,123,255,32,80,123,0]);
assert.equal(mesh.material[0].map.colorSpace,T.SRGBColorSpace);
const frame={ox:70,oy:80,oz:54,viewHeight:17,vx:0,vy:0,vz:0,onground:true,yaw:0};
function draw(changes,t=0){
  model.update({...frame,...changes},t);
  const box=new T.Box3().setFromObject(model.group,true);
  assert.ok(Number.isFinite(box.min.z)&&Number.isFinite(box.max.z));
  return box;
}
near(draw({}).min.z,18);near(pos.getX(2),4);near(pos.getY(2),0);
near(draw({viewHeight:12,oz:36}).min.z,18);assert.equal(model.group.userData.sequence,'crouch_idle');
draw({viewHeight:12,vx:75});assert.equal(model.group.userData.pose,'low');
draw({vx:1,yaw:90});near(model.group.rotation.z,Math.PI/2);
draw({vx:50},.25);near(pos.getX(2),5);assert.equal(model.group.userData.sequence,'walk');
draw({vx:50},.9);near(pos.getX(2),6);
draw({vx:50},1.25);near(pos.getX(2),7);
draw({vx:50},1.5);near(pos.getX(2),4);
draw({vx:260},.25);near(pos.getX(2),4+Math.SQRT1_2);near(pos.getY(2),Math.SQRT1_2);
assert.equal(model.group.userData.sequence,'run');
const saved=pos.array.slice();
draw({onground:false,vz:270},20);assert.equal(model.group.userData.sequence,'jump');near(pos.getX(2),4);
draw({onground:false,vz:-270},21);near(pos.getX(2),8);
draw({vx:260},.25);assert.deepEqual(pos.array,saved,'seeking must reproduce the same pose');
assert.deepEqual(source,copy);
const scene=new T.Scene();scene.add(model.group);
let released=0;
for(const res of [geo,mesh.material[0],mesh.material[0].map])res.addEventListener('dispose',()=>released++);
model.dispose();model.dispose();model.update(frame);
assert.equal(released,3);assert.equal(scene.children.length,0);
const noTextures=Buffer.from(source);noTextures.writeInt32LE(0,180);
assert.throws(()=>Studio.create(noTextures),/T\.mdl/);
const ghost=Studio.create(new Uint8Array(noTextures).buffer,{textureBytes:source,ghost:true});
assert.ok(ghost.group.children[0].material[0].transparent);ghost.dispose();
for(const [p,value] of [[4,11],[72,source.length+1],[140,-1],[144,0],[bone+32,1],[seq+56,1e9],
  [seq+124,0],[tex+68,4097],[tex+76,0],[mod+88,source.length-1],[meshes,100],[meshes+8,4],[mod+72,257]]){
  const bad=Buffer.from(source);bad.writeInt32LE(value,p);
  assert.throws(()=>Studio.create(bad),/MDL|模型|贴图/);
}
for(const [p,value] of [[anim+64+25,0],[vbone,9],[tri+2,9],[skin,2]]){
  const bad=Buffer.from(source);bad[p]=value;assert.throws(()=>Studio.create(bad),/MDL/);
}
const bad=Buffer.from(source);bad.writeFloatLE(NaN,vertices);assert.throws(()=>Studio.create(bad),/异常/);
assert.throws(()=>Studio.create(source.subarray(0,200)),/完整/);
assert.throws(()=>Studio.create({}),/MDL/);
// Armature sharing must follow the active player clip, not a second idle pose.
const joint=fixture();
joint.write('Bip01 Spine',bone,'ascii');joint.write('Bip01 R Hand',bone+112,'ascii');
const paired=Studio.create(joint,{propBytes:joint});
assert.equal(paired.info.prop,'articulated');
assert.equal(paired.group.children.length,2);
for(const t of [.25,1.25,.25]){
  paired.update({...frame,vx:220},t);
  const [body,attachment]=paired.group.children;
  assert.deepEqual(body.geometry.attributes.position.array,attachment.children[0].geometry.attributes.position.array);
  near(body.position.z,attachment.position.z);
}
paired.dispose();assert.equal(paired.group.children.length,0);
const missing=Studio.create(source,{propBytes:joint});
assert.equal(missing.group.children.length,1);missing.dispose();
assert.throws(()=>Studio.create(joint,{propBytes:source}),/骨骼/);
const eye=Studio.createView(joint);
eye.update({...frame,vx:220},.326);
const start=eye.group.position.clone();
eye.update({...frame,vx:220},.61);
assert.deepEqual(eye.group.position,start);
const base=eye.group.quaternion.clone();
const moving={...frame,z:frame.oz+frame.viewHeight+1/32+2,vx:100};
eye.update(moving,.61);near(eye.group.position.z,-.8);
const pose=eye.group.quaternion.clone();assert(!pose.equals(base));
eye.update({...moving,z:800},3.7);assert.deepEqual(eye.group.position,start);
eye.update(moving,.61);assert(eye.group.quaternion.equals(pose));
eye.update(moving,.61,0);assert(eye.group.quaternion.equals(base));
const scenery=Studio.createScenery(joint,{sequence:1,skin:0,body:0,frame:85,framerate:0,alpha:128,mode:2});
const propMesh=scenery.group.children[0];
assert.equal(scenery.info.clips.idle,'walk');near(propMesh.position.z,0);
assert(propMesh.geometry.boundingSphere.radius>0);near(propMesh.material[0].opacity,128/255);
assert.equal(propMesh.frustumCulled,true);assert.equal(propMesh.material[0].transparent,true);scenery.dispose();
eye.update({...frame,ox:3,oy:0,oz:444,yaw:-123,vx:220},.326);
assert.deepEqual(eye.group.position,start);
eye.dispose();eye.dispose();
console.log('Studio MDL v10 通过 · 内外贴图、骨骼、压缩动作、跳蹲、回看、落脚、边界与释放');
for(const arg of process.argv.slice(2)){
  if(fs.statSync(arg).isDirectory()){
    const propBytes=fs.readFileSync(path.join(arg,'p_usp.mdl'));
    const view=Studio.createView(fs.readFileSync(path.join(arg,'v_usp.mdl')));
    const camera=new T.PerspectiveCamera(73.74,1.6,.5,128);
    const sample=new T.Vector3(),box=new T.Box3();
    for(const t of [0,.1,1.2,5.8]){
      view.update({...frame,vx:240},t);
      view.group.updateMatrixWorld(true);
      const mesh=view.group.children[0],pos=mesh.geometry.attributes.position;
      box.makeEmpty();
      for(let j=0;j<pos.count;j++){
        sample.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld).project(camera);
        if(Math.max(Math.abs(sample.x),Math.abs(sample.y),Math.abs(sample.z))<=1)box.expandByPoint(sample);
      }
      assert.ok(!box.isEmpty()&&box.max.x>.4&&box.min.y<-.75&&box.max.y<0);
    }
    view.dispose();
    let count=0;
    for(const entry of fs.readdirSync(path.join(arg,'player'),{withFileTypes:true})){
      if(!entry.isDirectory())continue;
      const name=path.join(arg,'player',entry.name,entry.name+'.mdl');
      if(!fs.existsSync(name))continue;
      const player=Studio.create(fs.readFileSync(name),{propBytes});
      assert.ok(player.info.prop&&player.info.clips.upper);
      for(let k=0;k<100;k++){
        const duck=k%3===0,ground=k%4!==0;
        player.update({...frame,ox:0,oy:0,oz:duck?18:36,vx:k*3,onground:ground,vz:260-6*k,
          pitch:(k*7)%171-85,yaw:k*3.7,viewHeight:duck?12:17},k/60);
        const [body,prop]=player.group.children;
        player.group.updateMatrixWorld(true);
        const volume=new T.Box3().setFromObject(body,true);
        const attachment=new T.Box3().setFromObject(prop,true);
        if(ground)near(volume.min.z,0);
        else assert.ok(volume.min.z>=-.0001,'an extended leg crossed the contact plane');
        assert.ok(attachment.intersectsBox(volume.expandByScalar(3)));
        assert.ok(attachment.getSize(sample).length()<25);
      }
      const height=(duck,air,speed)=>{
        player.update({...frame,ox:0,oy:0,oz:duck?18:36,viewHeight:duck?12:17,
          onground:!air,vx:speed},.42);
        const box=new T.Box3().setFromObject(player.group,true);
        return box.max.z-box.min.z;
      };
      const upright=height(false,false,0);
      assert.ok(height(true,false,0)<upright-5);
      assert.ok(height(true,false,120)<upright-3);
      assert.ok(height(true,true,200)<upright-5);
      player.dispose();count++;
    }
    assert.ok(count>0);
    console.log('实测本地模型',count,'个人物，第一、第三人称视图与姿态通过');
    continue;
  }
  const name=path.resolve(arg),companion=name.replace(/\.mdl$/i,'T.mdl');
  const item=Studio.create(fs.readFileSync(name),{textureBytes:fs.existsSync(companion)?fs.readFileSync(companion):null});
  for(let k=0;k<100;k++){
    item.update({...frame,vx:k*3,onground:k%4!==0,vz:260-6*k,viewHeight:k%3?17:12},k/60);
    const box=new T.Box3().setFromObject(item.group,true);assert.ok(!box.isEmpty()&&Number.isFinite(box.min.z));
  }
  console.log(item.info.name,item.info.bones,'bones',item.info.triangles,'triangles',item.info.textures,'textures',item.info.clips);
  item.dispose();
}
// Motion is sampled in recording time, independently of viewport cadence.
const actorFrames=Array.from({length:80},(_,i)=>({...frame,t:i/100,section:0,ox:i*2,
  yaw:i<4?359:1,viewModel:i>=45&&i<50?'':'v_usp',vx:i>=50?-225:225,vy:40,
  onground:i<10||i>=31,viewHeight:i>=19&&i<31?12:17,oz:i<10?36:68}));
const track=Studio.motionTrack({frames:actorFrames,viewEvents:[
  {model:'v_usp',t:0,sequence:8,section:0},{model:'v_usp',t:.08,sequence:null,section:0},
  {model:'v_usp',t:.46,sequence:1,section:0},{model:'v_usp',t:.53,sequence:1,section:0}
]}, {cuts:[60]});
assert(track(.04).yaw>358&&track(.04).yaw<362);
assert(track(.10).weights[2]>.1&&track(.10).weights[3]>.1);
assert(track(.19).weights[3]>.1&&track(.19).weights[4]>.1);
near(track(.1).travel,track(.30).travel);
assert.equal(track(.09).action.sequence,9);assert(track(.09).action.estimated);
assert.equal(track(.46).action,null);assert.equal(track(.515).action,null);
assert.equal(track(.54).action.sequence,1);assert.equal(track(.60).action,null);
assert(track(.71).travel<track(.70).travel);
const animated=Studio.create(source);
animated.update(actorFrames[19],.19,track(.19));const before=animated.group.children[0].geometry.attributes.position.array.slice();
animated.update(actorFrames[34],.34,track(.34));animated.update(actorFrames[19],.19,track(.19));
assert.deepEqual(animated.group.children[0].geometry.attributes.position.array,before);animated.dispose();
// A nominal 4-frame idle with constant channels must not be animated.
const opt={alpha:255,mode:0,frame:0,framerate:1};
const still=Studio.createScenery(source,{...opt,sequence:0});assert.equal(still.info.animated,false);still.dispose();
const propAnimating=Studio.createScenery(source,{...opt,sequence:1});
assert.equal(propAnimating.info.animated,true);assert.equal(propAnimating.group.children[0].frustumCulled,false);
const propPositions=propAnimating.group.children[0].geometry.attributes.position;
propAnimating.update(.25);near(propPositions.getX(2),5);
propAnimating.update(1.25);near(propPositions.getX(2),7);
propAnimating.update(.25);near(propPositions.getX(2),5);propAnimating.dispose();
const lightModel=Buffer.from(source);lightModel.writeInt32LE(4,tex+64);
const litModel=Studio.createScenery(lightModel,{...opt,sequence:0});
assert.deepEqual(litModel.info.fullbrightMaterials,[0]);assert(litModel.group.children[0].material[0].userData.fullbright);litModel.dispose();
// An identically numbered clip on another local model must remain idle.
const eyeClip=Buffer.from(source);eyeClip.fill(0,8,72);eyeClip.write('v_usp.mdl',8,'ascii');
eyeClip.fill(0,seq+176,seq+176+32);eyeClip.write('shoot1',seq+176,'ascii');
for(const [bytes,active] of [[eyeClip,true],[source,false]]){
 const local=Studio.createView(bytes),motion=track(.54);
 const readAt=t=>{local.update(frame,t,0,motion);return local.group.children[0].geometry.attributes.position.array.slice()};
 const a=readAt(.78);assert.equal(local.group.userData.sequence,active?'shoot1':'idle');
 readAt(3);assert.equal(local.group.userData.sequence,'idle');
 assert.deepEqual(readAt(.78),a);local.dispose()
}
console.log('姿态过渡通过 · 步态距离、方向过零、跳蹲混合、断点、回看一致性、同名动作筛选及场景动画');
