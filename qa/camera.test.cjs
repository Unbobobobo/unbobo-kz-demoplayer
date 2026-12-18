'use strict';
// Exercise the actual input handlers and Three.js camera. Only the drawing
// backend and its DOM surface are replaced, so this test runs without a GPU.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const T=require('../src/three.min.js');
let snapshot,renderedScene;
class Recorder {
  clearDepth(){}
  setPixelRatio(){}
  setSize(){}
  render(_scene,camera){
    renderedScene=_scene;
    snapshot={eye:camera.position.clone(),dir:camera.getWorldDirection(new T.Vector3()),fov:camera.fov};
  }
}
const scope=vm.createContext({
  THREE:{...T,WebGLRenderer:Recorder},devicePixelRatio:1,
  ResizeObserver:class {observe(){}}
});
for(const script of ['runner.js','view.js']){
  const file=path.join(__dirname,'../src',script);
  vm.runInContext(fs.readFileSync(file,'utf8'),scope,{filename:file});
}
const canvas={clientWidth:1000,clientHeight:600,addEventListener(){},setPointerCapture(){},classList:{add(){},remove(){}}};
const view=scope.SceneView.create(canvas,{dirty(){},mode(){}});
const frame=Object.freeze({x:10,y:20,z:53,ox:10,oy:20,oz:36,vx:0,vy:0,vz:0,
  yaw:0,pitch:0,roll:0,fov:90,viewHeight:17,onground:true,buttons:0,t:0});
function draw(dt=0){
  view.render(frame,0,null,0,dt);
  return snapshot;
}
function drag(dx,dy){
  const event=(x,y)=>({pointerId:1,clientX:100+x,clientY:100+y,button:0});
  canvas.onpointerdown(event(0,0));
  canvas.onpointermove(event(dx,dy));
  canvas.onpointerup(event(dx,dy));
  return draw();
}
const near=(actual,want)=>assert.ok(Math.abs(actual-want)<1e-6,`expected ${want}, got ${actual}`);
const yaw=v=>Math.atan2(v.y,v.x)*180/Math.PI;
const pitch=v=>-Math.atan2(v.z,Math.hypot(v.x,v.y))*180/Math.PI;
function walk(keys,speed){
  const start=draw().eye;
  for(const k of keys)assert.equal(view.key(k,true),true);
  const end=draw(.05).eye;
  for(const k of keys)view.key(k,false);
  near(start.distanceTo(end),speed*.05);
  near(end.distanceTo(draw(.05).eye),0);
}
view.setMode('pov');draw();view.setMode('free');
walk(['KeyW'],480);
for(const [lookSensitivity,flightSpeed] of [[25,60],[100,480],[175,900],[300,1920]]){
  view.setMode('pov');
  const before=draw();
  view.configure({lookSensitivity,flightSpeed});
  const pov=drag(30,15);
  near(before.eye.distanceTo(pov.eye),0);near(before.dir.distanceTo(pov.dir),0);near(before.fov,pov.fov);
  assert.equal(view.key('KeyW',true),false);
  const dx=30*.24*lookSensitivity/100,dy=15*.24*lookSensitivity/100;
  view.setMode('free');
  const free=drag(30,15);
  near(yaw(free.dir),-dx);near(pitch(free.dir),dy);
  near(pov.eye.distanceTo(free.eye),0);
  walk(['KeyW'],flightSpeed);
  walk(['KeyW','KeyD','ShiftLeft'],flightSpeed*3);
  walk(['KeyE','ShiftRight'],flightSpeed*3);
  view.key('KeyA',true);view.blur();
  near(draw().eye.distanceTo(draw(.05).eye),0);
  view.setMode('follow');
  const follow=draw(),moved=drag(30,15);
  // Measure the orbit about the standing runner, independent of zoom.
  const pivot=new T.Vector3(frame.ox,frame.oy,38);
  const a=pivot.clone().sub(follow.eye),b=pivot.clone().sub(moved.eye);
  near(yaw(b)-yaw(a),-dx);near(pitch(b)-pitch(a),dy);near(a.length(),b.length());
}
// One isolated route must retain the original sample timestamps and stay
// aligned with the ribbon when a crouch changes the height of the feet.
const Motion=scope.Motion=require('../src/motion.js'),Link=require('../src/link.js');
const sample=require('../src/example.js').replay(),analysis=Motion.analyze(sample);
const section=Link.excerpt(sample,analysis.jumps[2]);
section.frames[5].viewHeight=12;
view.load(sample,analysis,null);
view.review(section);
function routes(){
  view.render(section.frames[5],section.frames[5].t,null,0,.01);
  return renderedScene.children.filter(g=>g.isGroup&&g.children[0]?.isLineSegments);
}
let paths=routes();
assert.equal(paths.length,2);assert(!paths[0].visible&&paths[1].visible);
const selected=paths[1],line=selected.children[0].geometry.attributes.position;
const ribbon=selected.children.at(-1).geometry.attributes.position;
assert.equal(line.count,(section.frames.length-1)*2);
assert.equal(ribbon.count,section.frames.length*2);
for(let i=0;i<section.frames.length-1;i++)near(line.getZ(2*i),ribbon.getZ(2*i));
view.track(false);assert(routes().every(g=>!g.visible));
view.track(true);view.review(null);paths=routes();
assert.equal(paths.length,1);assert(paths[0].visible);assert(!selected.parent);
view.review(section);view.load(sample,analysis,null);assert.equal(routes().length,1);
console.log('单跳轨迹通过 · 原帧对齐、收腿高度、轨迹开关和切图清理');
console.log('摄像机通过 · 环绕和自由视角灵敏度、录制视角不变、飞行速度、斜向移动、Shift 加速和失焦复位');
// Fixed-clock playback with duck transitions and a recording break. The
// highlighted segment must remain pinned to the thin route as time advances.
const demo={duration:3,frames:Array.from({length:301},(_,i)=>({...frame,t:i/100,
  x:i*2,ox:i*2,vy:35,vx:200,viewHeight:i===101?12:17,oz:i===101?45:36,
  z:i===101?57:53.03125+Math.sin(i/12),section:i<145?0:1}))};
const motion={cuts:[145],jumps:[{end:1.01}]};
view.load(demo,motion,null);view.compare(demo,motion);view.setMode('follow');
function observe(t){
 const f=Motion.sample(demo,t);view.render(f,t,f,t,.01);
 const tracks=renderedScene.children.filter(g=>g.isGroup&&g.children[0]?.isLineSegments);
 assert.equal(tracks.length,2);
 assert(tracks[0].children.at(-1).renderOrder<tracks[1].children[0].renderOrder);
 for(const route of tracks)for(const obj of route.children){
  assert.equal(obj.material.depthWrite,false);assert.equal(obj.material.depthTest,true);
  assert(obj.material.transparent)
 }
 const route=tracks[0],strip=route.children.at(-1).geometry,p=strip.attributes.position;
 const trace=route.children[0].geometry.attributes.position;
 const points=new Map();let maxWidth=0;
 for(let k=0;k<strip.drawRange.count;k+=6){
  const a=strip.index.array[k],b=strip.index.array[k+2];
  const x=(p.getX(a)+p.getX(a+1))*.5,other=(p.getX(b)+p.getX(b+1))*.5;
  assert(!(x<290&&other>=290),'joined separate recording sections');
  points.set(x,p.getZ(a));maxWidth=Math.max(maxWidth,Math.abs(p.getY(a)-p.getY(a+1)))
 }
 for(const [x,z] of points){
  let found=false;for(let j=0;j<trace.count;j++)if(trace.getX(j)===x&&trace.getZ(j)===z){found=true;break}
  assert(found,'ribbon samples must match the line')
 }
 assert(maxWidth>0&&maxWidth<3.17);return points
}
const first=observe(.94),second=observe(.945);
assert.equal(first.get(202),30);assert.equal(second.get(202),30);
for(const [x,z] of first)if(x>118)assert.equal(second.get(x),z);
view.setMode('free');observe(.96);view.track(false);view.compare(null);
const hands=[];
scope.UKDStudio={createView:()=>({group:new T.Group(),update:(f,t,value)=>hands.push([t,value]),dispose(){}})};
view.setHands(new Uint8Array());view.setMode('pov');
function eyeFrame(t){view.render({...Motion.sample(demo,t),fov:75},t,null,0,.01);return hands.at(-1)[1]}
const offset=eyeFrame(.96);near(snapshot.fov,2*Math.atan(.75*Math.tan(75*Math.PI/360))*180/Math.PI);
assert(Math.abs(offset)>.3);eyeFrame(1.3);near(eyeFrame(.96),offset);near(eyeFrame(1.45),Math.sin(145/12));
view.setHands(null);
console.log('双轨通过 · 固定采样、遮挡与顺序、断点隔离、手部视角和回看一致性');
// Real Three.js raycasts through an MDL hierarchy, an alpha-cut fence and
// a moving BSP brush. Test positions match the default shoulder offset.
const pivot=new T.Vector3(10,20,38),away=new T.Vector3(-Math.cos(21*Math.PI/180),Math.sin(21*Math.PI/180),Math.tan(17*Math.PI/180)).normalize();
const propGroup=new T.Group(),props=new T.Group(),brushes=new T.Group();
const meshAt=(d,mat={})=>{
 const m=new T.Mesh(new T.BoxGeometry(5,20,20),new T.MeshBasicMaterial(mat));
 m.position.copy(pivot).addScaledVector(away,d);return m
};
const box=meshAt(80),mask=new T.DataTexture(new Uint8Array([1,1,1,0]),1,1);
const fence=meshAt(40,{alphaTest:.5,map:mask}),brush=meshAt(180);
propGroup.add(box);props.add(propGroup);brushes.add(fence,brush);
const testMap={group:brushes,scenery:props,dispose(){props.removeFromParent()},update(t){
 brush.position.copy(pivot).addScaledVector(away,t>=3&&t<4?60:180);brush.updateMatrixWorld(true)
}};
view.load(demo,motion,testMap);view.setMode('follow');
const range=t=>{view.render(frame,t,null,0,.01);return snapshot.eye.distanceTo(pivot)};
assert(range(0)>70&&range(0)<80);
propGroup.visible=false;near(range(1),158);
mask.image.data[3]=255;assert(range(2)<40);fence.visible=false;
assert(range(3)>50&&range(3)<60);near(range(4),158);assert(range(3)<60);
propGroup.visible=true;box.material.opacity=.05;near(range(0),158);
box.material.opacity=1;assert(range(1)<80);near(drag(180,0).eye.distanceTo(pivot),158);
console.log('镜头避障通过 · 场景模型、隐藏层级、透明遮罩、移动机关、暂停转向与回看');
