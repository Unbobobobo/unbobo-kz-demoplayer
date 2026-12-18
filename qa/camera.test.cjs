'use strict';
// Exercise the actual input handlers and Three.js camera. Only the drawing
// backend and its DOM surface are replaced, so this test runs without a GPU.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const T=require('../src/three.min.js');
let snapshot;
class Recorder {
  setPixelRatio(){}
  setSize(){}
  render(_scene,camera){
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
console.log('摄像机通过 · 环绕和自由视角灵敏度、录制视角不变、飞行速度、斜向移动、Shift 加速和失焦复位');
