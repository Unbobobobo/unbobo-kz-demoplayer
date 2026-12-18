((root)=>{
 'use strict';
 const T=root.THREE,rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const foot=f=>f.oz-(f.viewHeight>=0&&f.viewHeight<=12.5?18:36);
 function direction(yaw,pitch){const a=yaw*rad,p=pitch*rad;return new T.Vector3(Math.cos(a)*Math.cos(p),Math.sin(a)*Math.cos(p),-Math.sin(p))}
 function remove(g){
  if(!g)return;
  g.removeFromParent();g.traverse(m=>{m.geometry?.dispose();if(Array.isArray(m.material))m.material.forEach(a=>a.dispose());else m.material?.dispose()});
 }
 // Fading in view space also covers segments that cross the near plane
 // between two samples. The map and runner still occlude the route.
 function routeMaterial(material){
  material.transparent=true;material.depthWrite=false;material.forceSinglePass=true;
  material.onBeforeCompile=shader=>{
   shader.vertexShader='varying float routeDepth;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nrouteDepth = -mvPosition.z;');
   shader.fragmentShader='varying float routeDepth;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a *= smoothstep(16.0, 68.0, routeDepth);');
  };
  return material
 }
 function trail(replay,analysis,color,single=false){
  const group=new T.Group(),positions=[],cuts=new Set(analysis.cuts),frames=replay.frames;
  const precise=single&&frames.length<=2048,order=color===0xffaa67?30:20;
  // Immutable sample times keep the ribbon registered with the thin line,
  // including on a duck. Restart on both sides of a discontinuity.
  const samples=[],starts=new Set();
  const height=f=>foot(f)+3;
  let prev=null;
  for(let j=0;j<frames.length;j++){
   const f=frames[j],next=frames[j+1];if(cuts.has(j))prev=null;
   const transition=(prev&&Math.abs((f.oz-foot(f))-(prev.oz-foot(prev)))>1)||
    (next&&Math.abs((f.oz-foot(f))-(next.oz-foot(next)))>1);
   if(!precise&&prev&&next&&!cuts.has(j+1)&&!transition&&f.t-prev.t<.025)continue;
   if(prev&&!precise){
    const travel=Math.hypot(f.ox-prev.ox,f.oy-prev.oy,height(f)-height(prev));
    if(travel>Math.max(44,Math.min(256,(f.t-prev.t)*Math.max(1100,Motion.speed(f)*1.6)+20)))prev=null
   }
   if(prev)positions.push(prev.ox,prev.oy,height(prev),f.ox,f.oy,height(f));
   else starts.add(samples.length);
   samples.push(f);prev=f
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const mat=routeMaterial(new T.LineBasicMaterial({color,opacity:.84}));
  const line=new T.LineSegments(geo,mat);line.renderOrder=order;group.add(line);
  const cnt=Math.min(6000,analysis.jumps.length);
  if(cnt){
   const circle=new T.InstancedMesh(new T.RingGeometry(6,8,24),routeMaterial(new T.MeshBasicMaterial({color,side:T.DoubleSide})),cnt);
   const center=new T.InstancedMesh(new T.CircleGeometry(2,12),circle.material,cnt);
   const matrix=new T.Matrix4();
   for(let i=0;i<cnt;i++){
    const f=Motion.sample(replay,analysis.jumps[i].end);matrix.makeTranslation(f.ox,f.oy,foot(f)+1.2);
    circle.setMatrixAt(i,matrix);center.setMatrixAt(i,matrix)
   }
   circle.renderOrder=center.renderOrder=order+1;group.add(circle,center)
  }
  const capacity=precise?frames.length:Math.min(1024,samples.length);
  const coords=new Float32Array(capacity*6),buf=new T.BufferGeometry(),attr=new T.BufferAttribute(coords,3);
  buf.setAttribute('position',attr.setUsage(T.DynamicDrawUsage));
  const mesh=new T.Mesh(buf,routeMaterial(new T.MeshBasicMaterial({color,side:T.DoubleSide,opacity:.87})));
  mesh.renderOrder=order+2;mesh.frustumCulled=false;group.add(mesh);
  const idx=new T.BufferAttribute(new Uint16Array(Math.max(0,capacity-1)*6),1);
  buf.setIndex(idx.setUsage(T.DynamicDrawUsage));buf.setDrawRange(0,0);
  const path={frames:samples};
  function update(t,eye){
   const first=precise?0:Math.max(0,Motion.index(path,t-.4));
   const end=precise?samples.length:Math.min(samples.length,first+capacity,Motion.index(path,t+1.73)+2);
   let o=0,n=0;
   for(let i=first;i<end;i++){
    const a=samples[i],h=height(a);
    const before=!starts.has(i)?samples[i-1]:a,after=!starts.has(i+1)&&samples[i+1]||a;
    const dx=after.oy-before.oy,dy=before.ox-after.ox,len=Math.hypot(dx,dy);
    const u=len?dx/len:0,v=len?dy/len:1;
    let r=precise?1.58:1.58*T.MathUtils.smoothstep(a.t-t,-.4,-.22)*(1-T.MathUtils.smoothstep(a.t-t,1.37,1.73));
    if(eye){
     const {position:p,forward:d,focal}=eye;
     const depth=(a.ox-p.x)*d.x+(a.oy-p.y)*d.y+(h-p.z)*d.z;
     r=Math.min(r,(eye.pov?1.6:3.2)*Math.max(0,depth)/focal)*T.MathUtils.smoothstep(depth,18,78)
    }
    for(const k of [-1,1]){coords[o++]=a.ox+k*u*r;coords[o++]=a.oy+k*v*r;coords[o++]=h}
    if(i===first||starts.has(i))continue;
    const b=(i-first-1)*2;
    for(const q of [b,b+1,b+2,b+2,b+1,b+3])idx.array[n++]=q
   }
   buf.setDrawRange(0,n);idx.needsUpdate=true;attr.needsUpdate=true
  }
  return {group,update,dispose(){for(const m of group.children)if(m.isInstancedMesh)m.dispose();remove(group)}}
 }
 // Filter the recorded eye offset once in DEM time. Rewinding, looping and
 // changing playback speed must reproduce the same hand pose at the same time.
 function eyeMotion(replay,analysis){
  const frames=replay.frames,cuts=new Set(analysis.cuts),values=new Float32Array(frames.length);
  for(let i=0;i<frames.length;i++){
   const f=frames[i],v=f.z-f.oz-f.viewHeight-1/32;
   const valid=Number.isFinite(v)&&Math.abs(v)<=5;
   const init=!i||cuts.has(i),old=init?0:values[i-1];
   const alpha=init?1:1-Math.exp(-Math.max(0,f.t-frames[i-1].t)/.024);
   values[i]=old+alpha*((valid?clamp(v,-3,4):0)-old)
  }
  return t=>{
   const i=Motion.index(replay,t),a=frames[i],b=frames[i+1];
   if(!b||cuts.has(i+1)||!(b.t>a.t))return values[i]||0;
   return values[i]+(values[i+1]-values[i])*clamp((t-a.t)/(b.t-a.t),0,1)
  }
 }
 // Raycaster includes invisible children and alpha-cut holes by default.
 // Only visible geometry in the map/prop trees can obstruct this camera.
 function cameraSolids(world){
  const meshes=[];
  for(const group of [world?.group,world?.scenery]){
   if(!group)continue;
   group.updateMatrixWorld(true);
   group.traverse(m=>{
    if(!m.isMesh)return;
    if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
    meshes.push(m)
   })
  }
  return meshes
 }
 function obstructs(hit){
  for(let m=hit.object;m;m=m.parent)if(!m.visible)return false;
  const mats=hit.object.material,mat=Array.isArray(mats)?mats[hit.face?.materialIndex??0]:mats;
  if(!mat?.visible||mat.blending===T.AdditiveBlending||mat.opacity<.18)return false;
  const tex=mat.map,img=tex?.image;
  if(mat.alphaTest>0&&hit.uv&&img?.data?.length===img.width*img.height*4){
   const uv=tex.transformUv(hit.uv.clone());
   const x=clamp(Math.floor(uv.x*img.width),0,img.width-1),y=clamp(Math.floor(uv.y*img.height),0,img.height-1);
   if(img.data[4*(y*img.width+x)+3]*mat.opacity<mat.alphaTest*255)return false
  }
  return true
 }
 function create(canvas,callbacks){
  const ren=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}),scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,1,32000);
  cam.up.set(0,0,1);ren.outputColorSpace=T.SRGBColorSpace;
  let runner=UKDRunner.create(),ghost=UKDRunner.create(0xffaf61);
  scene.add(runner.group,ghost.group);ghost.group.visible=false;
  const foreground=new T.Scene(),overlayCamera=new T.PerspectiveCamera(73.74,1,.5,128);
  let hands=null,showHands=true,bobAt=null,mainPose=null,cmpPose=null,followRange=0,followTime=-1,bodyVisible=true;
  function setHands(bytes){
   const next=bytes?UKDStudio.createView(bytes):null;
   if(hands){hands.group.removeFromParent();hands.dispose()}
   hands=next;if(hands)foreground.add(hands.group);callbacks.dirty()
  }
  function setModel(file,propBytes){
   let next,other;
   try{
    next=file?UKDStudio.create(file.bytes,{textureBytes:file.textureBytes,propBytes}):UKDRunner.create();
    other=file?UKDStudio.create(file.bytes,{textureBytes:file.textureBytes,propBytes,ghost:true}):UKDRunner.create(0xffaf61)
   }catch(e){next?.dispose();other?.dispose();throw e}
   for(const current of [runner,ghost]){current.group.removeFromParent();current.dispose()}
   runner=next;ghost=other;scene.add(runner.group,ghost.group);ghost.group.visible=false;callbacks.dirty();
   return next.info
  }
  const keys=new Set(),ray=new T.Raycaster(),target=new T.Vector3();
  const trailEye={position:cam.position,forward:new T.Vector3(),focal:1};
  let turn=.24,flightSpeed=480,solids=[],lastPivot=null;
  function configure(settings){
   turn=.24*clamp(settings.lookSensitivity,25,300)/100;
   flightSpeed=clamp(settings.flightSpeed,60,1920)
  }
  let map=null,main=null,isolated=null,cmp=null,yaw=0,pitch=0,zoom=158,orbit=-21,elev=17,mode='follow',show=true,drag=null,grid=null,example=false;
  function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(w&&h){ren.setPixelRatio(Math.min(devicePixelRatio,1.65));ren.setSize(w,h,false);cam.aspect=w/h;callbacks.dirty()}}
  new ResizeObserver(resize).observe(canvas);resize();
  const sky=new T.Mesh(new T.SphereGeometry(17000,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sun:{value:new T.Vector3(1,.36,.31).normalize()}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v;uniform vec3 sun;void main(){vec3 n=normalize(v);float h=pow(clamp(n.z*1.55,0.,1.),0.52);float d=max(dot(n,sun),0.);vec3 col=mix(vec3(.86,.9,.86),vec3(.24,.57,.77),h);col+=vec3(.15,.075,.025)*pow(d,8.)+vec3(.18,.15,.09)*pow(d,80.);col=mix(col,vec3(1.,.98,.84),smoothstep(.9989,.99915,d));gl_FragColor=vec4(col,1.);}' }));
  sky.renderOrder=-10;scene.add(sky);
  function changeMap(m,isSample=false,replay){
   if(map){map.group.removeFromParent();map.dispose()}
   if(grid){remove(grid);grid=null}
   map=m;example=isSample;m?.bindReplay?.(replay);
   if(m)scene.add(m.group);
   if(m?.scenery)scene.add(m.scenery);
   if(m?.sky)scene.add(m.sky);
   solids=isSample?[]:cameraSolids(m);lastPivot=null;
   followRange=0;followTime=-1;bodyVisible=true;
   sky.visible=!!map&&!m?.sky;scene.background=new T.Color(map?0xaed5e4:0x172329);
   scene.fog=map?(example?new T.FogExp2(0xb9d0d1,.00052):null):new T.FogExp2(0x172329,.0009);
   if(!map){
    let z=Infinity;for(const f of replay.frames)z=Math.min(z,foot(f));
    grid=new T.GridHelper(12288,192,0x50736d,0x2e4348);grid.rotation.x=Math.PI/2;grid.position.z=z-8;scene.add(grid)
   }
   callbacks.dirty()
  }
  function review(clip){
   isolated?.dispose();isolated=null;
   if(clip){
    const jumps=[{end:clip.frames[0].t},{end:clip.frames.at(-1).t}];
    isolated=trail(clip,{cuts:[],jumps},0x75ffcf,true);scene.add(isolated.group)
   }
   callbacks.dirty()
  }
  function load(r,a,m){mainPose=root.UKDStudio?.motionTrack?.(r,a);bobAt=eyeMotion(r,a);review(null);main?.dispose();main=trail(r,a,0x75ffcf);scene.add(main.group);compare(null);changeMap(m,r.example,r);setMode(r.example||!m?'follow':'pov')}
  function compare(r,a){cmpPose=r?root.UKDStudio?.motionTrack?.(r,a):null;cmp?.dispose();cmp=r?trail(r,a,0xffaa67):null;if(cmp)scene.add(cmp.group);ghost.group.visible=false;callbacks.dirty()}
  function setMode(m){
   if(m==='free'&&mode!=='free'){
    const v=cam.getWorldDirection(new T.Vector3());yaw=Math.atan2(v.y,v.x)/rad;pitch=-Math.asin(clamp(v.z,-1,1))/rad;

   }else if(m==='follow'){orbit=-21;elev=17;zoom=158;followRange=0;followTime=-1;bodyVisible=true}
   mode=m;keys.clear();callbacks.mode(m);callbacks.dirty()
  }
  function render(f,t,b,bt,dt){
   map?.update?.(t);
   const pose=mainPose?.(t);
   runner.group.visible=mode!=='pov';if(runner.group.visible)runner.update(f,t,pose);
   if(b)ghost.update(b,bt,cmpPose?.(bt));ghost.group.visible=!!b&&!(mode==='pov'&&Math.hypot(f.x-b.x,f.y-b.y,f.z-b.z)<26);
   let vFov=57;
   if(mode==='pov'){
    cam.position.set(f.x,f.y,f.z);target.copy(cam.position).add(direction(f.yaw,f.pitch));
    const hfov=clamp(f.fov||90,20,145);
    vFov=2*Math.atan(Math.tan(hfov*rad/2)*.75)/rad
   }else if(mode==='follow'){
    target.set(f.ox,f.oy,foot(f)+(f.viewHeight<=12.5?21:38));
    const away=direction(f.yaw+orbit,elev).negate();
    let distance=zoom;
    if(map&&!example){
     ray.set(target,away);ray.far=zoom;
     const hit=ray.intersectObjects(solids,false).find(obstructs);
     if(hit)distance=Math.max(2,hit.distance-4);
    }
    // Obstructions pull in immediately. Ease back out after a wall edge,
    // with a small dead band at the close-up visibility threshold.
    const delta=lastPivot&&lastPivot.distanceToSquared(target)<96*96?t-followTime:-1;
    if(!lastPivot)lastPivot=new T.Vector3();
    lastPivot.copy(target);
    if(followRange&&delta>0&&delta<.12&&distance>followRange)
     distance=followRange+(distance-followRange)*(1-Math.exp(-delta/.085));
    else if(delta===0&&followRange&&distance>followRange&&map&&!example&&!drag)distance=followRange;
    followRange=distance;followTime=t;
    bodyVisible=distance>(bodyVisible?21:27);runner.group.visible=bodyVisible;
    cam.position.copy(target).addScaledVector(away,distance);
    target.addScaledVector(direction(f.yaw+orbit,0),zoom*.3);target.z+=8;
   }else{
    const k=code=>keys.has(code)?1:0,forward=direction(yaw,pitch),right=direction(yaw-90,0);
    const move=forward.clone().multiplyScalar(k('KeyW')-k('KeyS')).addScaledVector(right,k('KeyD')-k('KeyA'));move.z+=k('KeyE')-k('KeyQ');
    if(move.lengthSq())cam.position.addScaledVector(move.normalize(),dt*flightSpeed*(k('ShiftLeft')||k('ShiftRight')?3:1));
    target.copy(cam.position).add(forward);
   }
   cam.fov=vFov;cam.updateProjectionMatrix();cam.lookAt(target);
   if(mode==='pov'&&f.roll)cam.rotateZ(-f.roll*rad);
   const eye=trailEye;eye.pov=mode==='pov';
   if(show){
    cam.getWorldDirection(eye.forward);
    eye.focal=Math.max(1,.5*canvas.clientHeight*cam.projectionMatrix.elements[5])
   }
   if(main)main.group.visible=show&&!isolated;
   if(isolated)isolated.group.visible=show;
   if(show)(isolated||main)?.update(t,eye);
   if(cmp){cmp.group.visible=show;if(show)cmp.update(bt,eye)}
   (map?.sky||sky).position.copy(cam.position);
   ren.render(scene,cam);
   if(mode==='pov'&&hands&&showHands){
    hands.update(f,t,bobAt?.(t),pose);overlayCamera.fov=vFov;overlayCamera.aspect=cam.aspect;overlayCamera.updateProjectionMatrix();
    ren.autoClear=false;
    try{ren.clearDepth();ren.render(foreground,overlayCamera)}finally{ren.autoClear=true}
   }
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.onpointerdown=e=>{if(mode==='pov')return;drag={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId);canvas.classList.add('looking')};
  canvas.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;
   const dx=(e.clientX-drag.x)*turn,dy=(e.clientY-drag.y)*turn;drag.x=e.clientX;drag.y=e.clientY;
   if(mode==='free'){yaw-=dx;pitch=clamp(pitch+dy,-89.5,89.5)}
   if(mode==='follow'){followRange=0;orbit-=dx;elev=clamp(elev+dy,-32,83)}callbacks.dirty()
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null;canvas.classList.remove('looking')};
  canvas.onwheel=e=>{if(mode==='follow'){e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.00125),42,900);followRange=0;callbacks.dirty()}};
  return {load,review,compare,changeMap,render,setMode,setModel,setHands,showHands(v){showHands=v;callbacks.dirty()},configure,get mode(){return mode},get moving(){return mode==='free'&&keys.size>0},
   track(v){show=v;callbacks.dirty()},key(code,down){if(!down)keys.delete(code);if(mode!=='free'||!/^(Key[WASDQE]|ShiftLeft|ShiftRight)$/.test(code))return false;if(down)keys.add(code);callbacks.dirty();return true},blur(){keys.clear()}}
 }
 root.SceneView={create}
})(globalThis);
