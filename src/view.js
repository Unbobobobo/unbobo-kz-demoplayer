((root)=>{
 'use strict';
 const T=root.THREE,rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const foot=f=>f.oz-(f.viewHeight>=0&&f.viewHeight<=12.5?18:36);
 function direction(yaw,pitch){const a=yaw*rad,p=pitch*rad;return new T.Vector3(Math.cos(a)*Math.cos(p),Math.sin(a)*Math.cos(p),-Math.sin(p))}
 function remove(g){
  if(!g)return;
  g.removeFromParent();g.traverse(m=>{m.geometry?.dispose();if(Array.isArray(m.material))m.material.forEach(a=>a.dispose());else m.material?.dispose()});
 }
 function trail(replay,analysis,color,single=false){
  const group=new T.Group(),positions=[],cuts=new Set(analysis.cuts),frames=replay.frames;
  // On a short jump draw the line and ribbon through the same observed
  // samples. Fixed-time thinning can otherwise fork the line on a duck.
  const precise=single&&frames.length<=2048,stepsCount=precise?frames.length:72;
  const pos=f=>[f.ox,f.oy,foot(f)+3];
  let prev=null;
  for(let j=0;j<frames.length;j++){
   const f=frames[j];if(cuts.has(j))prev=null;
   if(!precise&&prev&&j!==frames.length-1&&!cuts.has(j+1)&&f.t-prev.t<.04)continue;
   if(prev)positions.push(...pos(prev),...pos(f));
   prev=f
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const mat=new T.LineBasicMaterial({color,transparent:true,opacity:.98});
  group.add(new T.LineSegments(geo,mat));
  // Small beacons keep each landing legible at a distance.
  const cnt=Math.min(6000,analysis.jumps.length);
  if(cnt){
   const circle=new T.InstancedMesh(new T.RingGeometry(6,8,24),new T.MeshBasicMaterial({color,side:T.DoubleSide}),cnt);
   const center=new T.InstancedMesh(new T.CircleGeometry(2,12),circle.material,cnt);
   const matrix=new T.Matrix4();
   for(let i=0;i<cnt;i++){
    const f=Motion.sample(replay,analysis.jumps[i].end);matrix.makeTranslation(f.ox,f.oy,foot(f)+1.2);
    circle.setMatrixAt(i,matrix);center.setMatrixAt(i,matrix)
   }
   group.add(circle,center)
  }
  // Local flight arc is thicker than the background route.
  const segments=new Uint32Array(frames.length),steps=new Uint32Array(stepsCount);
  for(let i=1;i<frames.length;i++)segments[i]=segments[i-1]+(cuts.has(i)?1:0);
  const coords=new Float32Array(stepsCount*3*2),buf=new T.BufferGeometry(),attr=new T.BufferAttribute(coords,3);
  buf.setAttribute('position',attr);
  const mesh=new T.Mesh(buf,new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.91,depthWrite:false}));
  mesh.frustumCulled=false;group.add(mesh);
  const idx=[];for(let j=0;j<stepsCount-1;j++){const a=2*j;idx.push(a,a+1,a+2,a+2,a+1,a+3)}buf.setIndex(idx);
  let last=NaN,wasPOV=false;
  function update(t,eye){
   if(t===last&&!eye&&!wasPOV)return;
   last=t;wasPOV=!!eye;
   let o=0;
   for(let j=0;j<stepsCount;j++){
    const at=precise?frames[j].t:clamp(t-.4+j*.03,frames[0].t,replay.duration);
    const a=precise?frames[j]:Motion.sample(replay,at);
    steps[j]=segments[precise?j:Motion.index(replay,at)];
    const dx=a.oy-(coords[o-5]||0),dy=(coords[o-6]||0)-a.ox,len=Math.hypot(dx,dy);
    const s=Motion.speed(a),u=s>.5?a.vy/s:len?dx/len:0,v=s>.5?-a.vx/s:len?dy/len:1;
    const h=foot(a)+(precise?3:3.3);
    let r=precise?1.58:Math.min(1,(stepsCount-1-j)/12,j/6)*1.58;
    // Keep the thin world route visible, but taper the highlight near the POV
    // camera and limit its projected width to roughly three CSS pixels.
    if(eye){
     const {position:p,forward:d,focal}=eye;
     const depth=(a.ox-p.x)*d.x+(a.oy-p.y)*d.y+(h-p.z)*d.z;
     r=depth<=32?0:Math.min(r,1.6*depth/focal)*T.MathUtils.smoothstep(depth,32,100)
    }
    for(const k of [-1,1]){coords[o++]=a.ox+k*u*r;coords[o++]=a.oy+k*v*r;coords[o++]=h}
   }
   let n=0;
   for(let j=0;j<stepsCount-1;j++){
    const a=j*2,b=j*6;
    if(!precise&&(steps[j]!==steps[j+1]||Math.hypot(coords[b+6]-coords[b],coords[b+7]-coords[b+1],coords[b+8]-coords[b+2])>Math.min(100,Math.max(44,Motion.speed(frames[Motion.index(replay,Math.max(0,t-.4+j*.03))]) * .05+16))))continue;
    for(const q of [a,a+1,a+2,a+2,a+1,a+3])buf.index.array[n++]=q
   }
   buf.setDrawRange(0,n);buf.index.needsUpdate=true;attr.needsUpdate=true
  }
  return {group,update,dispose(){for(const m of group.children)if(m.isInstancedMesh)m.dispose();remove(group)}}
 }
 function create(canvas,callbacks){
  const ren=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}),scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,1,32000);
  cam.up.set(0,0,1);ren.outputColorSpace=T.SRGBColorSpace;
  let runner=UKDRunner.create(),ghost=UKDRunner.create(0xffaf61);
  scene.add(runner.group,ghost.group);ghost.group.visible=false;
  const foreground=new T.Scene(),overlayCamera=new T.PerspectiveCamera(73.74,1,.5,128);
  let hands=null,showHands=true;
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
  let turn=.24,flightSpeed=480;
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
   map=m;example=isSample;
   if(m)scene.add(m.group);
   sky.visible=!!map;scene.background=new T.Color(map?0xaed5e4:0x172329);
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
  function load(r,a,m){review(null);main?.dispose();main=trail(r,a,0x75ffcf);scene.add(main.group);compare(null);changeMap(m,r.example,r);setMode(r.example||!m?'follow':'pov')}
  function compare(r,a){cmp?.dispose();cmp=r?trail(r,a,0xffaa67):null;if(cmp)scene.add(cmp.group);ghost.group.visible=false;callbacks.dirty()}
  function setMode(m){
   if(m==='free'&&mode!=='free'){
    const v=cam.getWorldDirection(new T.Vector3());yaw=Math.atan2(v.y,v.x)/rad;pitch=-Math.asin(clamp(v.z,-1,1))/rad;

   }else if(m==='follow'){orbit=-21;elev=17;zoom=158}
   mode=m;keys.clear();callbacks.mode(m);callbacks.dirty()
  }
  function render(f,t,b,bt,dt){
   runner.group.visible=mode!=='pov';if(runner.group.visible)runner.update(f,t);
   if(b)ghost.update(b,bt);ghost.group.visible=!!b&&!(mode==='pov'&&Math.hypot(f.x-b.x,f.y-b.y,f.z-b.z)<26);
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
     const hit=ray.intersectObjects(map.group.children,false)[0];
     if(hit)distance=Math.max(2,hit.distance-4);
    }
    runner.group.visible=distance>24;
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
   const eye=mode==='pov'?trailEye:null;
   if(show&&eye){
    cam.getWorldDirection(eye.forward);
    eye.focal=Math.max(1,.5*canvas.clientHeight*cam.projectionMatrix.elements[5])
   }
   if(main)main.group.visible=show&&!isolated;
   if(isolated)isolated.group.visible=show;
   if(show)(isolated||main)?.update(t,eye);
   if(cmp){cmp.group.visible=show;if(show)cmp.update(bt,eye)}
   sky.position.copy(cam.position);
   ren.render(scene,cam);
   if(mode==='pov'&&hands&&showHands){
    hands.update(f,t);overlayCamera.aspect=cam.aspect;overlayCamera.updateProjectionMatrix();
    ren.autoClear=false;
    try{ren.clearDepth();ren.render(foreground,overlayCamera)}finally{ren.autoClear=true}
   }
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.onpointerdown=e=>{if(mode==='pov')return;drag={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId);canvas.classList.add('looking')};
  canvas.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;
   const dx=(e.clientX-drag.x)*turn,dy=(e.clientY-drag.y)*turn;drag.x=e.clientX;drag.y=e.clientY;
   if(mode==='free'){yaw-=dx;pitch=clamp(pitch+dy,-89.5,89.5)}
   if(mode==='follow'){orbit-=dx;elev=clamp(elev+dy,-32,83)}callbacks.dirty()
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null;canvas.classList.remove('looking')};
  canvas.onwheel=e=>{if(mode==='follow'){e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.00125),42,900);callbacks.dirty()}};
  return {load,review,compare,changeMap,render,setMode,setModel,setHands,showHands(v){showHands=v;callbacks.dirty()},configure,get mode(){return mode},get moving(){return mode==='free'&&keys.size>0},
   track(v){show=v;callbacks.dirty()},key(code,down){if(!down)keys.delete(code);if(mode!=='free'||!/^(Key[WASDQE]|ShiftLeft|ShiftRight)$/.test(code))return false;if(down)keys.add(code);callbacks.dirty();return true},blur(){keys.clear()}}
 }
 root.SceneView={create}
})(globalThis);
