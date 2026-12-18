// UKD runner. The recording supplies a hull, view direction and velocity, not a
// skeleton. All poses below are procedural and time-addressable for seeking.
(function(root) {
'use strict';
function create(color=0x63f3be) {
  const T=root.THREE, group=new T.Group(), meshes=[];
  const pi=Math.PI, deg=pi/180, clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const ink=0x0c1724, night=0x19293b, navy=0x263d54, slate=0x405b70, trim=0x8399a8, white=0xdfeeea;
  const bright=new T.Color(color), deep=bright.clone().multiplyScalar(.4), ice=bright.clone().lerp(new T.Color(0xecfffa),.47);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  group.name='UKD · 跑者';
  const pieces=[];
  function bone(parent,name,x=0,y=0,z=0){
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
  }
  // All panels on a rigid segment share one vertex-coloured geometry. Baked
  // directional shading also works in a scene with only BSP lightmaps.
  function part(g,build){
    const xyz=[],rgb=[],edge1=new T.Vector3(),edge2=new T.Vector3(),tone=new T.Color();
    function tri(a,b,c,pigment,exposure){
      if(exposure==null){
        edge1.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
        edge2.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
        edge1.cross(edge2).normalize();
        const key=.39*edge1.x-.52*edge1.y+.76*edge1.z;
        exposure=.58+.49*Math.max(0,key)+.18*edge1.z+.22*Math.max(0,-edge1.x);
      }
      tone.set(pigment).multiplyScalar(exposure);
      xyz.push(...a,...b,...c);
      for(let j=0;j<3;j++)rgb.push(tone.r,tone.g,tone.b);
    }
    const panel=(pigment,points,exposure=1)=>{for(let j=2;j<points.length;j++)tri(points[0],points[j-1],points[j],pigment,exposure)};
    // Each ring is [height, longitudinal radius, lateral radius, X, Y].
    function loft(pigment,rings,N=10,squareness=.78) {
      const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),squareness);
      const vertices=rings.map(([z,rx,ry,x=0,y=0])=>Array.from({length:N},(_,i)=>{
        const a=(i+.5)*2*pi/N;
        return [x+rx*curve(Math.cos(a)),y+ry*curve(Math.sin(a)),z];
      }));
      for(let k=0;k<vertices.length-1;k++){
        const a=vertices[k],b=vertices[k+1],base=Array.isArray(pigment)?pigment[k]:pigment;
        for(let i=0;i<N;i++){
          const j=(i+1)%N;
          tri(a[i],a[j],b[j],base);tri(a[i],b[j],b[i],base);
        }
      }
      const lo=vertices[0],hi=vertices.at(-1);
      for(let j=2;j<N;j++){
        tri(lo[0],lo[j],lo[j-1],Array.isArray(pigment)?pigment[0]:pigment);
        tri(hi[0],hi[j-1],hi[j],Array.isArray(pigment)?pigment.at(-1):pigment);
      }
    }
    build(loft,panel);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.computeBoundingSphere();
    const mesh=new T.Mesh(geometry,mat);mesh.name=g.name;g.add(mesh);meshes.push(mesh);
  }
  const pelvis=bone(group,'腰胯'), body=bone(group,'防风外套'), head=bone(body,'兜帽',.45,0,23.1);
  part(pelvis,loft=>{
    loft([ink,night,navy,ink],[
      [-3.4,3.7,6.6],[-1,5.1,7.3],[1.3,5.2,7.15],[2.4,5.1,7.1],[3.1,4.6,6.9]
    ]);
  });
  part(body,(loft,panel)=>{
    loft([ink,deep,navy,navy,slate,bright,deep,night],[
      [.7,5.3,7.2],[2.2,5.45,7.45],[2.8,5.5,7.55],[6.4,5.15,7.05],
      [14,6.08,8.35],[17.9,6.25,9.1],[20.8,5.55,9.3],[22.1,4.2,6.95],[22.8,3.55,4.7]
    ],12);
    // Front zip and diagonal pockets.
    for(const s of [-1,1]){
      panel(ink,[[5.94,.25*s,14],[6.25,.25*s,17.9],[5.5,.25*s,20.8],[5.15,3*s,20.8],[5.86,3.5*s,17.9],[5.62,3*s,14]]);
      panel(night,[[5.23,.3*s,6.4],[5.99,.3*s,14],[5.6,3*s,14],[4.96,2.45*s,6.4]]);
      panel(trim,[[4.55,3.8*s,8.6],[3.6,5.8*s,5.3],[3.32,6.04*s,5.3],[4.35,4.08*s,8.8]]);
      panel(bright,[[5.1,3.9*s,14],[4.8,5.9*s,16.4],[4.25,6.68*s,16.4],[4.74,4.9*s,14]]);
    }
    panel(ice,[[5.48,-.14,2.7],[5.48,.14,2.7],[5.19,.14,6.4],[5.19,-.14,6.4]]);
    panel(ice,[[5.19,-.14,6.4],[5.19,.14,6.4],[6.22,.14,17.9],[6.22,-.14,17.9]]);
    // A contrasting, bevelled back panel and the UKD play symbol.
    loft([night,ink,navy],[[5.2,.55,3,-4.8],[7,1,4.65,-5],[16.6,1.35,5.3,-5.5],[18.8,1.05,4.5,-5.55]],8,.54);
    const logo=(c,pts)=>panel(c,pts.map(([y,z])=>[-6.13-(z-7)*.084,y,z]));
    logo(deep,[[3.28,15.5],[1.78,14.7],[1.78,10.1],[3.28,9.3]]);
    logo(bright,[[1.12,15.5],[-3.32,12.4],[-1.02,12.4],[1.12,13.83]]);
    logo(bright,[[1.12,9.3],[1.12,10.97],[-1.02,12.4],[-3.32,12.4]]);
    logo(white,[[1.12,13.1],[.05,12.4],[1.12,11.7]]);
    for(const s of [-1,1]){
      panel(ice,[[-5.8,3.8*s,7.9],[-5.1,5.95*s,9.2],[-5.16,5.95*s,9.86],[-5.89,3.8*s,8.53]]);
    }
    // Loose hood around the neck.
    loft([night,slate,deep,navy],[[18.8,3.1,5.15,-3.58],[21.1,4.4,6.46,-2.72],
      [22.25,4.8,6.4,-2.25],[23.1,4.95,6.18,-1.64],[24.5,4.2,5.42,-1.5]],12);
  });
  part(head,(loft,panel)=>{
    loft([ink,night,navy,slate,navy],[[0,3.6,3.4],[1.9,4.25,4.36,-.18],[5.15,5.56,5.13,-.5],
      [9.6,5.62,5.06,-.56],[12.36,4.26,4.1,-.55],[13.65,2,2.03,-.8]],12,.89);
    // Face opening, high collar, reflective visor, and the short peak.
    loft([ink,deep,ink],[[1.45,1.2,2.51,3.05],[3.95,1.78,3.8,3.52],
      [5.1,1.85,3.98,3.58],[9.4,1.63,4.04,3.33]]);
    loft([night,bright,ice],[[5.2,1.22,3.9,4.11],[6.1,1.25,4.16,4.22],
      [7.63,1.29,4.08,4.1],[7.9,1.22,3.94,4.1]],10);
    loft([ink,bright,navy],[[8.88,1.77,4.33,3.85],[9.41,2.27,4.81,4.28],
      [9.89,2.48,4.71,4.04],[10.22,2.19,4.03,3.61]],10);
    for(const s of [-1,1]){
      panel(bright,[[-2.02,4.98*s,5.2],[-1.35,5.08*s,5.2],[.75,5.01*s,9],[.02,5.1*s,9]]);
      panel(ice,[[-6.04,.31*s,5.2],[-6.1,.31*s,9.6],[-4.78,.31*s,12.36],[-2.85,.31*s,13.65],[-2.85,0,13.65],[-4.78,0,12.36],[-6.1,0,9.6],[-6.04,0,5.2]]);
    }
  });
  const upper=16.35, lower=16.05, ankleH=3.15;
  for(const s of [-1,1]){
    const thigh=bone(pelvis,'大腿',0,s*3.94,0), calf=bone(thigh,'小腿',0,0,-upper), shoe=bone(calf,'跑鞋',0,0,-lower);
    const arm=bone(body,'肩袖',0,s*9.23,18.91), elbow=bone(arm,'前臂',0,0,-11.55);
    part(thigh,(loft,panel)=>{
      loft([night,slate,navy,night,night],[
        [-17.65,2.18,2.1],[-15.81,2.89,2.78],[-14.05,3,2.8],[-10.25,3.25,3],
        [-3.38,4.34,3.59],[.85,4.02,3.51]
      ]);
      loft([ink,navy],[[ -11,1.58,.6,-.26,s*2.9],[-7,2.24,.88,-.35,s*3.01],[-6.33,2.09,.68,-.35,s*3.1]],8);
      panel(bright,[[-1.85,3.99*s,-7],[1.15,3.99*s,-7],[1.55,3.99*s,-7.62],[-1.45,3.99*s,-7.62]]);
      loft([ink,slate,night],[[ -17.1,.6,1.64,2],[-15.8,1.51,2.25,2.05],[-13.9,1.21,2.3,2.25],[-13.1,.72,1.54,2.34]],8);
    });
    part(calf,(loft,panel)=>{
      loft([ink,deep,bright,navy,night,navy],[
        [-16.71,1.74,1.65],[-14.36,1.93,1.78],[-13.82,1.97,1.85],[-12.98,2,1.86],
        [-7.16,2.6,2.29,-.5],[-4.3,2.89,2.55,-.45],[1.25,2.46,2.27]
      ]);
      panel(trim,[[-2.81,.66*s,-7.1],[-3.3,.55*s,-4.4],[-3.32,-.55*s,-4.4],[-2.81,-.66*s,-7.1]]);
      panel(bright,[[-.64,2.28*s,-6.85],[-.12,2.2*s,-6.85],[.43,1.93*s,-11.64],[-.18,1.96*s,-11.64]]);
    });
    part(shoe,(loft,panel)=>{
      loft([ink,white,deep,navy,night],[
        [-ankleH,4.86,2.35,2.22],[-2.8,5.36,2.64,2.23],[-1.91,5.49,2.71,2.24],
        [-1.39,5.27,2.64,2.19],[.16,4.86,2.44,1.86],[1.95,2.91,2.06,.21]
      ],10,.69);
      panel(bright,[[.04,2.56*s,-1.55],[2.1,2.72*s,-1.55],[4.81,2.33*s,.16],[3.3,2.52*s,.16]]);
      loft(bright,[[-1.72,.47,1.67,-2.66],[.68,.55,1.73,-2.56],[1.43,.42,1.4,-2.35]],8);
    });
    part(arm,(loft,panel)=>{
      loft([night,slate,navy,deep,bright,slate],[
        [-12.69,2.16,2.1],[-10.5,2.57,2.37],[-9.75,2.7,2.51],[-5.47,3.07,2.78],
        [-4.76,3.14,2.79],[.86,3.55,3.08],[2.67,2.21,1.76,0,-.48*s]
      ]);
      panel(ice,[[-1.97,2.79*s,-4.47],[-.87,2.98*s,-4.47],[1.62,3.04*s,-.45],[.41,3.09*s,-.45]]);
    });
    part(elbow,(loft,panel)=>{
      loft([ink,night,deep,bright,ink,slate,navy,night],[
        [-15.12,1.45,1.39,.21],[-14.69,1.99,1.67,.21],[-11.35,2.01,1.85],
        [-10.29,1.78,1.77],[-9.38,1.87,1.88],[-7.26,2.07,2.03],[-6.58,2.13,2.03],
        [-3.3,2.44,2.13],[1.36,2.07,1.97]
      ]);
      loft(ink,[[-14.43,.57,.8,1.81,-.77*s],[-12.17,.69,.88,2.01,-.8*s],[-11.54,.46,.7,1.55,-.72*s]],7);
      panel(ice,[[.9,2.02*s,-7.64],[1.32,1.83*s,-8.36],[-.93,1.92*s,-8.36],[-1.27,1.91*s,-7.64]]);
    });
    pieces.push({s,thigh,calf,shoe,arm,elbow});
  }
  function update(f,time=f?.t||0) {
    if(!f)return;
    const yaw=(f.yaw||0)*deg, pitch=clamp((((f.pitch||0)%360+540)%360-180)*deg,-1.45,1.45);
    const duck=Number(f.viewHeight<=12.5), air=f.onground===false||f.onground===0;
    group.position.set(f.ox??f.x,f.oy??f.y,(f.oz??(f.z-(f.viewHeight??17)))-(duck?18:36));
    group.rotation.z=yaw;
    const vx=f.vx||0,vy=f.vy||0,vz=f.vz||0,speed=Math.hypot(vx,vy), amplitude=clamp(speed/180), sprint=clamp((speed-90)/160);
    const ground=air?0:amplitude, swing=time*11.85, breath=Math.sin(time*3.3);
    const forward=vx*Math.cos(yaw)+vy*Math.sin(yaw), side=vy*Math.cos(yaw)-vx*Math.sin(yaw);
    const drive=clamp(forward/(speed*.66+1),-1,1), strafe=clamp(side/(speed+.01),-1,1);
    const steering=Math.atan2(side,Math.abs(forward)+15)*amplitude*.34;
    const hipX=duck?-7.6:air?-1.91:-.85*ground;
    const hipH=duck?12.4+ground*.5*Math.sin(2*swing):air?33.8:35.29-(3.05+1.17*sprint)*ground+ground*1.17*Math.sin(2*swing-.57);
    const lean=duck?1.12:air?.43:.035+ground*(.125+.17*sprint);
    const turn=air?.09:Math.sin(swing)*ground*.136;
    pelvis.position.set(hipX,0,hipH);pelvis.rotation.z=steering+turn*.5;
    body.position.copy(pelvis.position);body.position.z+=.105*breath*(1-ground);
    body.rotation.set(-clamp(side/255,-1,1)*.086,lean,-turn+steering*.19,'ZYX');
    head.rotation.set(0,-lean*.81+pitch*.45,turn-steering*.19,'ZYX');
    for(const {s,thigh,calf,shoe,arm,elbow} of pieces) {
      const wave=s*Math.cos(swing), rise=Math.max(0,s*Math.sin(swing)), up=clamp(.5+vz/480);
      let dx=-wave*(drive+.22*Math.abs(strafe))*(duck?6.4:11.4+3.1*sprint)*ground;
      const roll=s*(duck?.135:.026)-wave*strafe*ground*(duck?.16:.22);
      let lift=rise*rise*ground*(duck?3.12:5.5+6.8*sprint);
      let toe=ground*rise*clamp(-dx/10,-.32,.62);
      if(air){
        dx=s===1?(duck?6:11.5+up*4):(duck?-2:-9);
        lift=duck?(s===1?5:1.5):s===1?9+5.5*up:6.1+2.2*up;
        toe=s===1?-.18:.48;
      }
      if(duck)dx+=4.75;
      // Solve a two-bone chain from the ankle target; keep planted soles level.
      const clearance=(toe<0?-2.64:7.15)*Math.sin(toe)+ankleH*(Math.cos(toe)-1);
      lift=Math.max(lift,clearance);
      const dz=(hipH-ankleH-lift)/Math.cos(roll);
      const reach=Math.sqrt(Math.max(0,(upper+lower-.001)**2-dz*dz));
      dx=clamp(dx,-reach,reach);
      const d=clamp(Math.hypot(dx,dz),2.5,upper+lower-.001);
      const hipAngle=-(Math.atan2(dx,dz)+Math.acos(clamp((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1)));
      const knee=Math.acos(clamp((d*d-upper*upper-lower*lower)/(2*upper*lower),-1,1));
      thigh.rotation.set(roll,hipAngle,0,'ZXY');
      calf.rotation.y=knee;
      shoe.rotation.set(-roll,-knee-hipAngle,s*.073,'YXZ');
      if(toe)shoe.rotateY(toe);
      const pumping=(drive+.55*Math.abs(strafe))*wave*ground;
      const shoulder=air?(s===1?(duck?.03:.48+.36*up):-.69-.24*up):duck?-.71-.34*pumping:.08+ground*.05-pumping*(.68+.15*sprint);
      arm.rotation.set(s*(.095+.068*ground+(air?.21:0)),shoulder-lean,0,'YXZ');
      elbow.rotation.y=air?(duck?-1.41:-1.05):duck?-1.04:-.37-.83*ground+.19*pumping;
    }
  }
  let closed=false;
  function dispose(){
    if(closed)return;
    closed=true;for(const m of meshes)m.geometry.dispose();
    mat.dispose();group.clear();meshes.length=0;pieces.length=0;
  }
  update({ox:0,oy:0,oz:36,viewHeight:17,onground:true},0);
  return {group,update,dispose};
}
root.UKDRunner=Object.freeze({create});
})(globalThis);
