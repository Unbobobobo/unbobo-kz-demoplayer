// Tideway is a synthetic control run. All platforms, scenery and poses are original.
((root)=>{
'use strict';
const pads=[
 [0,0,0],[240,24,24],[480,-64,48],[712,-112,64],[960,-42,88],[1184,42,104],
 [1408,116,132],[1640,68,140],[1872,-32,156],[2112,-56,180],[2352,8,208],[2576,96,224],
 [2800,140,240],[3040,86,232],[3272,0,252],[3504,-44,280],[3744,8,304]
];
const sizes=pads.map((_,i)=>i===0||i===pads.length-1?[196,202]:i%4===0?[152,164]:[128,138]);
function replay(){
 const frames=[],sway=[],ticks=[92,91,87,89,82,85,83,82,86,90,82,89,81,80,86,92];
 const hz=100,flight=60,seconds=flight/hz,groundSpeed=250;
 // One tangent per pad keeps the landing and next run-up on the same line.
 // This affects the simulated route only. A POV replay supplies velocities.
 const ground=pads.map((p,k)=>{
  const a=pads[k-1]||p,b=pads[k+1]||p,dx=b[0]-a[0],dy=b[1]-a[1];
  const scale=groundSpeed/Math.hypot(dx,dy);
  return [dx*scale,dy*scale]
 });
 for(const [k,duration] of ticks.entries()){
  const a=pads[k],b=pads[k+1],v=ground[k],w=ground[k+1];
  const lead=k===0?19:Math.floor((duration-flight)/2),tail=duration-flight-lead;
  // Cubic Hermite flight joins the two straight runs. Derive the actual
  // velocities from the same curve used for the camera and hull position.
  const start=v.map((speed,j)=>a[j]+speed*lead/hz);
  const delta=w.map((speed,j)=>b[j]-speed*tail/hz-start[j]-(speed+v[j])*seconds/2);
  for(let m=k?1:0;m<=duration;m++){
   const air=(m-lead)/flight,f=Math.max(0,Math.min(1,air)),onground=air<=0||air>=1;
   const dist=j=>air<=0?a[j]+v[j]*m/hz:air>=1?b[j]+w[j]*(m-duration)/hz:
    start[j]+seconds*f*(v[j]+.5*f*(w[j]-v[j]))+delta[j]*f*f*(3-2*f);
   const speed=j=>(1-f)*v[j]+f*w[j]+delta[j]*6*f*(1-f)/seconds;
   const i=frames.length,x=dist(0),y=dist(1),dz=b[2]-a[2],floor=a[2]+dz*f+144*f*(1-f);
   const vz=onground?0:(dz+144*(1-2*f))/seconds;
   // Alternate the simulated inputs so the built-in route demonstrates
   // review without touching any imported recording or its camera.
   const sign=k%2?1:-1,phase=4*Math.PI*f;
   const side=air<0||air>=1?0:sign*Math.cos(phase+Math.PI*2/flight)>0?512:1024;
   sway.push(5*sign*Math.sin(phase));
   frames.push({x,y,z:floor+53,ox:x,oy:y,oz:floor+36,viewHeight:17,vx:speed(0),vy:speed(1),vz,onground,ground:+onground,
    t:i/hz,buttons:8|(Math.abs(air)<.045?2:0)|side,fov:90,roll:0,pitch:8+4*Math.cos(m/duration*Math.PI*2),number:i,section:0})
  }
 }
 for(let i=0;i<frames.length;i++){
  const a=frames[Math.max(0,i-1)],f=frames[i];
  const see=frames[Math.min(i+21,frames.length-1)];
  f.yaw=Math.atan2(see.y-a.y,see.x-a.x)*180/Math.PI+4*Math.sin(i*.09)+sway[i];
 }
 return {map:'ukd_tideway',frames,duration:frames.at(-1).t,game:'cstrike',example:true,warnings:[]}
}
// A separate UKS practice project only contains the traversable blocks.
function project(){
 const solid=([x,y,z],k)=>{
  const [w,d]=sizes[k],a=x-w/2,b=y-d/2,c=z-32,X=x+w/2,Y=y+d/2;
  return '{\n'+[
   [X,Y,z,X,b,z,a,b,z],[a,b,c,X,b,c,X,Y,c],[a,b,z,X,b,z,X,b,c],
   [X,b,z,X,Y,z,X,Y,c],[X,Y,z,a,Y,z,a,Y,c],[a,Y,z,a,b,z,a,b,c]
  ].map((p,i)=>[0,3,6].map(j=>'( '+p.slice(j,j+3).join(' ')+' )').join(' ')+(i?' KB_SIDE ':' KB_TILE ')+(i<2?'[ 1 0 0 0 ] [ 0 -1 0 0 ]':(i%2?'[ 0 1 0 0 ]':'[ 1 0 0 0 ]')+' [ 0 0 -1 0 ]')+' 0 1 1').join('\n')+'\n}'
 };
 return JSON.stringify({name:'ukd_tideway',editor:'UKS',schemaVersion:2,meta:{},library:'',
  source:'{\n"classname" "worldspawn"\n"mapversion" "220"\n'+pads.map(solid).join('\n')+'\n}\n'})
}
function scene(){
 const T=root.THREE,g=new T.Group(),colors=new Map(),cube=new T.BoxGeometry(1,1,1),geometries=new Set([cube]),maps=[];
 let rand=38493;const rnd=()=>((rand=rand*16807%2147483647)/2147483647);
 function add(x,y,z,w,d,h,c,geo=cube,r=0){
  if(!colors.has(c))colors.set(c,new T.MeshStandardMaterial({color:c,roughness:.88,flatShading:true}));
  const m=new T.Mesh(geo,colors.get(c));m.scale.set(w,d,h);m.position.set(x,y,z);m.rotation.z=r;g.add(m);return m
 }
 function geo(v){geometries.add(v);return v}
 const rock=geo(new T.DodecahedronGeometry(1,0)),cone=geo(new T.ConeGeometry(1,1,7).rotateX(Math.PI/2)),slate=0x273c47,iron=0x394d56,paint=0xe69a52,linen=0xdad7c7,teal=0x297e76;
 const sun=new T.DirectionalLight(0xffebc4,2.4);sun.position.set(660,840,1300);
 g.add(sun,new T.HemisphereLight(0xfff8ed,0x95a6bf,1.68));g.children.at(-1).position.set(0,0,1);
 const water=add(1400,0,-245,16000,14000,4,0x47828b);
 for(let i=0;i<150;i++)add(-1000+rnd()*6800,(rnd()-.5)*4000,-242,1+rnd()*2,24+rnd()*188,.2,rnd()<.5?0x6fa2a6:0x578e94);
 for(let side of [-1,1]){
  for(let i=0;i<36;i++){
   const x=-2100+i*242,y=side*(1600+rnd()*1040),h=680+1100*rnd();
   const m=add(x,y,-220,250+rnd()*500,520+rnd()*420,h,[0x668b93,0x8299a1,0x708d98][i%3],rock,rnd());m.rotation.y=.3*rnd()
  }
  for(let i=0;i<43;i++){
   const x=-1200+i*148+rnd()*54,y=side*(670+420*rnd()),h=260+480*rnd();
   const m=add(x,y,-216,130+rnd()*235,198+rnd()*100,h,[0x506773,0x496067,0x61797c][i%3],rock,rnd());m.rotation.y=rnd()*.46;
   const top=h*.77-216;
   add(x,y,top,104,106,40,0x517e70,rock);
   for(let j=0;j<2;j++){
    const px=x+(rnd()-.5)*120,py=y+(rnd()-.5)*96,s=40+rnd()*135;
    add(px,py,top+s*.25,9,9,s*.48,iron);
    add(px,py,top+s*.46,s*.26,s*.26,s*.74,0x245659,cone);
    add(px,py,top+s*.78,s*.21,s*.21,s*.65,0x357065,cone)
   }
  }
 }
 for(let i=0;i<20;i++)add(5100+rnd()*1400,(rnd()-.5)*5200,-220,500,700,670+rnd()*1500,0x8097a0,rock,rnd());
 // A weathered concrete surface, generated once for every tread.
 const canv=document.createElement('canvas');canv.width=canv.height=256;const ctx=canv.getContext('2d');
 ctx.fillStyle='#bbbdb4';ctx.fillRect(0,0,256,256);
 for(let i=0;i<17500;i++){ctx.fillStyle=rnd()<.5?'#434c5015':'#fcf8ee20';ctx.fillRect(rnd()*256,rnd()*256,1+rnd()*2,rnd()*2.5)}
 for(let i of [3,127,252]){ctx.fillStyle='#656b6b77';ctx.fillRect(i,0,1,256);ctx.fillRect(0,i,256,1)}
 const tex=new T.CanvasTexture(canv);tex.colorSpace=T.SRGBColorSpace;maps.push(tex);
 colors.set('deck',new T.MeshStandardMaterial({map:tex,roughness:.95}));
 pads.forEach(([x,y,z],i)=>{
  const [w,d]=sizes[i];
  add(x,y,(z-282)/2, w*.54,d*.62,z+206,iron);
  add(x,y,z-47,w*.8,d*.86,26,slate);
  add(x,y,z-26,w,d,28,i%4?0x637177:teal);
  add(x,y,z-12,w+3,d+3,6,slate);
  add(x,y,z-4.5,w,d,9,'deck');
  for(const side of [-1,1]){
   add(x+side*(w*.5-6),y,z+.36,4,d-10,.69,i%4?linen:paint);
   add(x,y+side*(d*.5-5),z+.35,w-11,5,.7,teal);
   add(x-w*.5-1,y+side*(d*.5-19),z-25,3,11,22,paint);
   for(const j of [-1,1])add(x+side*(w*.5-14),y+j*(d*.5-14),z+.3,3.4,3.4,.7,iron)
  }
  if(i%4===0){
   for(const sy of [-1,1]){
    add(x,y+sy*(d/2-3),z+23,w,3,3,teal);
    for(const sx of [-1,0,1])add(x+sx*(w/2-6),y+sy*(d/2-3),z+12,3,3,24,slate)
   }
  }
 });
 const panel=geo(new T.PlaneGeometry(1,1));
 function sign(x,y,z,label){
  const c=document.createElement('canvas');c.width=256;c.height=320;const v=c.getContext('2d');
  v.fillStyle='#1d5255';v.fillRect(0,0,256,320);v.fillStyle='#efbb78';v.fillRect(0,0,256,13);
  v.fillStyle='#e9eee3';v.textAlign='center';v.font='bold 34px Arial';v.fillText('TIDEWAY',128,70);
  v.font='bold 150px Arial';v.fillText(label,128,217);v.fillStyle='#9ae8c9';
  v.beginPath();v.moveTo(75,280);v.lineTo(128,247);v.lineTo(181,280);v.lineTo(158,280);v.lineTo(128,263);v.lineTo(98,280);v.fill();
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;maps.push(t);
  const mat=new T.MeshBasicMaterial({map:t,side:T.DoubleSide});colors.set(label,mat);
  const m=new T.Mesh(panel,mat);m.position.set(x,y,z);m.scale.set(88,110,1);m.rotation.order='ZXY';m.rotation.set(Math.PI/2,0,-Math.PI/2,'ZXY');g.add(m)
 }
 for(let i=0;i<5;i++){
  const [x,y,z]=pads[Math.min(16,i*4+2)],k=i%2?-1:1,py=y+k*188;
  add(x,py,(z-108)/2,26,32,z+376,slate);
  add(x,py,z+146,29,35,18,paint);
  sign(x-14,py,z+78,String(i+1).padStart(2,'0'));
  const by=-375;
  add(x,by,(z-40)/2,46,42,z+446,iron);
  add(x,by,z+204,57,54,14,paint);
  add(x,by,z+180,28,100,10,slate)
 }
 // Batch repeated scenery so the sample also runs on integrated graphics.
 const batches=new Map();
 for(const m of g.children.slice()){
  if(m.geometry!==cube&&m.geometry!==rock&&m.geometry!==cone)continue;
  const key=m.geometry.uuid+m.material.uuid;if(!batches.has(key))batches.set(key,[]);batches.get(key).push(m);g.remove(m)
 }
 for(const a of batches.values()){
  const m=new T.InstancedMesh(a[0].geometry,a[0].material,a.length);
  a.forEach((v,i)=>{v.updateMatrix();m.setMatrixAt(i,v.matrix)});g.add(m)
 }
 return {group:g,dispose(){for(const m of g.children)if(m.isInstancedMesh)m.dispose();for(const x of [...geometries,...colors.values(),...maps])x.dispose()}}
}
root.Tideway={scene,replay,project,pads};
if(typeof module!=='undefined')module.exports=root.Tideway;
})(globalThis);
