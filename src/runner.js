// UKD runner. The recording supplies a hull, view direction and velocity, not a
// skeleton. All poses below are procedural and time-addressable for seeking.
(function(root) {
'use strict';
function create(color=0x63f3be) {
  const T=root.THREE, group=new T.Group(), meshes=[];
  const pi=Math.PI, deg=pi/180, clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));

  const ghost=color===0xffaf61,accent=new T.Color(color).multiplyScalar(ghost?.88:.51);
  const ink=0x171b20,night=0x242c32;
  const [navy,slate,fabric]=ghost?[0x634a38,0x84624b,0x956e50]:[0x394755,0x4a5d6c,0x526676];
  const iron=0x394044,vest=0x303939,web=0x545952,trim=0x72786e;
  const skin=0xbc8868,shadow=0xa57255,stubble=0x815941,hair=0x49392f,darkHair=0x302923;
  // Subtle woven grain in local space. A single tile and one material serve
  // all body segments and the purely decorative handheld silhouette.
  const size=64,pixels=new Uint8Array(size*size*4);
  let seed=183173;
  for(let i=0;i<size*size;i++){
    seed=(seed*16807)%2147483647;
    const u=i%size,v=Math.floor(i/size),n=Math.floor(197+41*(seed/2147483647)+10*((u+v)&1)+7*((u>>1)&1));
    pixels.set([n,n,n,255],i*4);
  }
  const weave=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.generateMipmaps=true;
  weave.magFilter=T.LinearFilter;weave.minFilter=T.LinearMipmapLinearFilter;weave.needsUpdate=true;
  const mat=new T.MeshBasicMaterial({map:weave,vertexColors:true,side:T.DoubleSide,toneMapped:false});
  group.name='UKD · 城市跑者';
  const pieces=[];
  function bone(parent,name,x=0,y=0,z=0){
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
  }
  // All panels on a rigid segment share one vertex-coloured geometry. Baked
  // directional shading also works in a scene with only BSP lightmaps.
  function part(g,build){
    const xyz=[],rgb=[],uv=[],edge1=new T.Vector3(),edge2=new T.Vector3(),tone=new T.Color();
    function tri(a,b,c,pigment,exposure){
      edge1.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      edge2.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
      edge1.cross(edge2).normalize();
      const ax=Math.abs(edge1.x),ay=Math.abs(edge1.y),az=Math.abs(edge1.z);
      for(const p of [a,b,c])uv.push((ax>=ay&&ax>=az?p[1]:p[0])/17,(az>ax&&az>ay?p[1]:p[2])/17);
      if(exposure==null){
        const key=.39*edge1.x-.52*edge1.y+.76*edge1.z;
        exposure=.79+.47*Math.max(0,key)+.21*edge1.z+.22*Math.max(0,-edge1.x);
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
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.computeBoundingSphere();
    const mesh=new T.Mesh(geometry,mat);mesh.name=g.name;g.add(mesh);meshes.push(mesh);
  }
  const pelvis=bone(group,'腰胯'), body=bone(group,'背心与背包'), head=bone(body,'头部',.25,0,23.4);
  part(pelvis,loft=>{
    loft([navy,slate,night,ink,web],[
      [-3.7,3.7,6.6],[-1.5,5.25,7.4],[.9,5.65,7.75],[1.6,5.68,7.72],[2.9,5.6,7.75],[3.2,5.35,7.55]
    ],12);
    // Belt buckle, small utility pouches and their flaps.
    loft([iron,trim],[[1.05,.33,1.35,5.56],[2.6,.4,1.36,5.56],[2.88,.34,1.26,5.54]],8,.4);
    for(const s of [-1,1]){
      loft([night,web,ink,trim],[
        [-1.05,1.25,1.33,-4.27,s*5.14],[-.45,1.68,1.67,-4.42,s*5.1],[1.72,1.62,1.75,-4.31,s*5.15],
        [2.05,1.79,1.79,-4.4,s*5.15],[3.45,1.59,1.73,-4.34,s*5.08]
      ],8,.43);
    }
  });
  part(body,(loft,panel)=>{
    loft([night,slate,navy,fabric,slate,fabric,navy,navy],[
      [.34,5.3,7.2],[2.6,5.4,7.5],[4,5.5,7.7],[5,5.12,7.2],
      [14,6.08,8.33],[17.9,6.25,9.1],[20.8,5.55,9.4],[22.1,4.2,7.1],[22.7,3.6,4.7]
    ],12);
    loft([ink,iron,night,vest,iron,vest,night],[
      [3.48,5.57,7.67],[4.14,5.85,7.94],[6.5,5.76,7.87],[7.45,5.92,7.83],
      [12.7,6.83,8.6],[13.5,6.95,8.75],[18.74,6.67,8.68],[20,5.86,7.66]
    ],12,.71);
    for(const s of [-1,1]){
      // Wide webbing lies over the actual shoulder. The small lower bags
      // sit proud of the front panel and throw a baked shadow on the vest.
      loft([iron,web,trim,web,night],[
        [13.7,1.06,1.02,5.75,4.78*s],[17.55,1.1,1.34,5.53,5.02*s],
        [18.27,1.16,1.41,5.52,5.03*s],[20.1,1.05,1.39,5,5.38*s],
        [22.2,3.22,1.31,1.27,5.4*s],[22.57,2.8,1.25,.38,5.19*s]
      ],8,.6);
      loft([ink,web,night,trim,web],[
        [4.6,.79,1.98,5.48,s*3.25],[5.2,1.44,2.2,5.68,s*3.25],[9.28,1.52,2.2,6.05,s*3.25],
        [9.57,1.69,2.28,6.11,s*3.25],[10.25,1.59,2.28,6.14,s*3.25],[11.34,1.32,2.18,6.13,s*3.25]
      ],8,.42);
      panel(ink,[[7.23,3.61*s,6.17],[7.12,2.87*s,6.17],[7.84,2.87*s,9.69],[7.84,3.61*s,9.69]]);
      panel(iron,[[6.98,.45*s,13.45],[6.75,.45*s,17.32],[6.61,3.42*s,17.32],[6.86,3.42*s,13.45]]);
    }
    loft([night,web,iron],[[3.77,.32,.33,5.6],[12.9,.3,.3,6.83],[18.6,.27,.27,6.55],[20,.23,.22,5.75]],6);
    // A compact rucksack, stitched offset front flap and two compression straps.
    loft([ink,night,vest,iron,night,web,iron],[
      [4.9,1.25,4.04,-5.55],[5.74,2.36,5.76,-5.89],[7.68,2.67,6.07,-6.1],
      [14.67,2.86,6.22,-6.08],[15.15,2.96,6.19,-6.1],[18.62,2.82,5.93,-5.95],
      [19.73,2.27,5.16,-5.8],[20.67,1.4,3.82,-5.31]
    ],12,.55);
    loft([night,web,ink,trim,web],[
      [7.14,.57,4.32,-8.42],[7.96,1.08,4.8,-8.42],[12.54,1.21,4.8,-8.52],
      [12.84,1.26,4.9,-8.57],[13.26,1.25,4.85,-8.58],[14.55,.83,4.55,-8.57]
    ],8,.4);
    const stripe=(x,y,w,z,h,c)=>panel(c,[[x,y-w,z],[x,y+w,z],[x,y+w,z+h],[x,y-w,z+h]]);
    stripe(-9.79,0,2.61,9.5,1.94,night);
    stripe(-9.83,0,2.27,10.05,.86,accent);
    for(const s of [-1,1]){
      const y=s*3.67;
      stripe(-9.87,y,.52,7.8,5.74,night);stripe(-9.94,y,.34,8.04,5.28,iron);
      stripe(-9.99,y,.62,11.06,.9,ink);stripe(-10.03,y,.43,11.35,.26,trim);
      stripe(-9.04,s*2.68,.56,15.4,3.16,night);
      stripe(-9.1,s*2.68,.39,15.64,2.92,web);
      loft([ink,iron,night],[[5.4,1.33,.72,-5.57,6.13*s],[6.8,1.84,.98,-5.97,6.18*s],
        [12.28,1.64,.96,-6.13,6.17*s],[12.65,1.36,.83,-6.02,6.03*s]],8,.55);
    }
    // Small carry handle with a slate webbing wrap.
    for(const s of [-1,1])loft(night,[[18.72,.51,.5,-6.11,s*2.27],[20.98,.58,.48,-6.1,s*2.12]],8);
    loft(web,[[20.7,.47,2.51,-6.11],[21.38,.53,2.42,-6.09]],8,.43);
    // Raised collar and neck.
    loft([night,navy,slate,night],[[19.57,3.45,4.96,-1.24],[21.38,4.8,5.1,-1.2],
      [22.6,4.73,4.98,-1.11],[23.52,4.58,4.71,-.76],[23.91,4.5,4.59,-.66]],12);
    loft([shadow,skin],[[21.8,3.5,3.24],[24.16,3.41,3.1],[26.8,3,3.25]],10);
  });
  part(head,(loft,panel)=>{
    // Cheekbones, ears, jaw, cropped hair and a cloth cap. No brand or logo.
    loft([stubble,stubble,shadow,skin,skin,shadow,skin],[
      [1.21,1.59,1.96,2.27],[1.62,2.78,2.76,1.61],[3.48,3.73,3.63,.9],
      [4.96,4.53,4.02,.16],[6.24,4.71,4.31,.03],[7.75,4.7,4.26,-.06],
      [9.96,4.43,4.13,-.11],[11.14,3.93,3.94,-.17]
    ],12,.81);
    loft([darkHair,hair,darkHair],[[2.66,1.46,2.69,-2.17],[4.22,2.73,3.61,-1.91],
      [7.13,3.24,4.4,-1.7],[9.55,3.35,4.42,-1.43]],12);
    loft([shadow,skin],[[4.75,.79,.83,4.61],[5.31,.92,.65,4.81],[7.33,.43,.38,4.54]],8);
    panel(0x714c3b,[[4.71,-1.04,3.7],[4.77,.93,3.7],[4.77,.89,3.93],[4.71,-.9,3.93]]);
    for(const s of [-1,1]){
      loft([shadow,skin,shadow],[[4.31,.48,.33,-.42,4.11*s],[5.81,.8,.59,-.28,4.26*s],
        [6.86,.79,.57,-.22,4.16*s],[7.32,.43,.46,-.29,4.08*s]],8);
      loft([ink,0x26383c,0x4b6263,ink],[[5.92,.42,1.56,4.16,s*2.1],
        [6.31,.65,1.81,4.18,s*2.06],[7.34,.74,1.88,4.18,s*2.04],
        [7.56,.76,1.83,4.13,s*2.1],[7.92,.59,1.81,4.01,s*2.12]],8,.48);
      panel(ink,[[4.16,3.79*s,6.81],[4.16,3.79*s,7.64],[-.22,4.52*s,7.69],[-.5,4.44*s,7.05]]);
    }
    loft(ink,[[7.11,.21,.79,4.98],[7.59,.33,.79,4.98]],6);
    loft([night,iron,navy,slate,navy],[
      [8.03,5.01,4.61,-.19],[8.48,5.15,4.76,-.19],[8.93,5.22,4.81,-.23],
      [10.99,4.77,4.41,-.38],[12.46,3.65,3.44,-.39],[13.44,1.48,1.49,-.35]
    ],12,.87);
    loft([ink,night,slate],[[8.17,2.67,3.68,5.15],[8.42,3.01,4.37,4.96],
      [8.66,3.05,4.49,4.87],[8.93,2.66,4.41,4.48]],12,.74);
    loft(iron,[[13.42,.53,.53,-.45],[13.74,.38,.38,-.45]],8);
    panel(night,[[-5.48,-1.93,8.24],[-5.48,1.93,8.24],[-5.34,1.74,9.34],[-5.34,-1.74,9.34]]);
    panel(trim,[[-5.52,-1.41,8.36],[-5.52,-.62,8.36],[-5.47,-.62,9.15],[-5.47,-1.41,9.15]]);
  });
  const upper=16.35, lower=16.05, ankleH=3.15;
  for(const s of [-1,1]){
    const thigh=bone(pelvis,'大腿',0,s*3.94,0), calf=bone(thigh,'小腿',0,0,-upper), shoe=bone(calf,'靴子',0,0,-lower);
    const arm=bone(body,'肩袖',0,s*9.27,18.91), elbow=bone(arm,'前臂与手套',0,0,-11.55);
    part(thigh,(loft,panel)=>{
      loft([night,navy,slate,navy,slate,fabric,navy],[
        [-17.65,2.44,2.27],[-15.81,3.08,2.97],[-14.05,3.04,2.96],[-13.68,3.42,3.09,-.05],
        [-12.21,3.31,3.27,.18],[-10.25,3.62,3.32],[-3.38,4.52,3.74],[1.45,4.42,3.83]
      ]);
      loft([night,slate,iron,fabric,navy],[
        [-11.47,1.91,.65,-.2,s*3.23],[-10.94,2.45,.91,-.23,s*3.27],[-7.62,2.41,.98,-.27,s*3.43],
        [-7.27,2.6,1.04,-.26,s*3.4],[-6.08,2.52,1.02,-.26,s*3.45],[-5.65,2.11,.83,-.24,s*3.39]
      ],8,.45);
      panel(night,[[-1.15,4.53*s,-8.01],[.48,4.53*s,-8.01],[.64,4.53*s,-6.91],[-1.24,4.53*s,-6.91]]);
      loft([night,iron,vest,night],[[ -17.91,.66,1.68,2.2],[-16.81,1.34,2.51,2.35],
        [-14.8,1.35,2.58,2.46],[-13.73,1.18,2.47,2.52],[-13.27,.65,1.62,2.39]],8,.66);
      loft(ink,[[-14.39,3.29,3.21],[-13.39,3.48,3.28]],10);
    });
    part(calf,loft=>{
      loft([night,iron,night,navy,slate,fabric,navy,slate,iron,night],[
        [-16.71,1.94,1.88],[-11.16,2.56,2.3],[-10.4,2.68,2.42],[-9.57,2.69,2.5],
        [-9.28,2.9,2.65,-.47],[-7.41,2.79,2.62,-.38],[-6.89,3.12,2.87,-.56],
        [-5.8,2.96,2.66,-.47],[-3.31,3.05,2.67,-.35],[-2.21,3.05,2.8,-.26],[1.35,2.55,2.53]
      ]);
    });
    part(shoe,(loft,panel)=>{
      loft([ink,iron,ink,night,vest,night,iron],[
        [-ankleH,5.13,2.44,2.18],[-2.8,5.38,2.61,2.2],[-2.26,5.54,2.74,2.21],
        [-1.79,5.52,2.72,2.22],[.27,5.11,2.59,1.91],[1,4.31,2.35,1.21],[2.39,3.09,2.26,.42],[4.83,2.48,2.13,.04]
      ],10,.68);
      loft(iron,[[-1.65,.45,1.95,-2.88],[.25,.57,1.94,-2.65],[1.38,.51,1.62,-2.39]],8,.56);
      for(let i=0;i<3;i++){
        const x=5.02-i*.77,z=1.28+i*.61;
        panel(trim,[[x,-1.45,z],[x,1.45,z],[x-.29,1.45,z+.24],[x-.29,-1.45,z+.24]],.64);
      }
    });
    part(arm,(loft,panel)=>{
      loft([navy,slate,navy,fabric,slate,navy,fabric,slate],[
        [-12.69,2.28,2.31],[-10.5,2.71,2.57],[-9.75,2.91,2.85,.16],[-8.82,2.74,2.64,-.19],
        [-7.61,3.14,2.8],[-5.5,3.16,2.93],[-2.71,3.42,3.13],[.87,3.49,3.18],[2.81,2.34,2.61,0,-.68*s]
      ]);
      loft([night,accent,iron],[[-6.4,3.33,3.08],[-6.1,3.35,3.1],[-4.48,3.39,3.19],[-4.16,3.37,3.17]],10);
      loft([ink,web,night],[[-3.71,1.58,.46,.04,s*2.93],[-3.19,2.02,.51,0,s*2.99],
        [-.35,1.89,.52,0,s*3.04],[.05,1.45,.43,0,s*2.99]],8,.47);
      panel(trim,[[-1.21,3.62*s,-1.49],[1.07,3.62*s,-1.49],[1.07,3.62*s,-1.03],[-1.21,3.62*s,-1.03]]);
    });
    part(elbow,loft=>{
      loft([ink,night,iron,night,ink,trim,night,slate,navy,slate,fabric,navy],[
        [-15.7,1.33,1.24,.24],[-15.23,2.19,1.57,.23],[-14.36,2.21,1.72,.24],
        [-12.18,2.14,1.89],[-11.34,1.73,1.62],[-10.79,1.84,1.76],[-10.31,1.97,1.94],
        [-9.38,2.07,1.98],[-8.56,2.22,2.14,.12],[-7.27,2.15,2.01],[-6.58,2.33,2.23],
        [-3.3,2.65,2.48],[1.36,2.17,2.16]
      ]);
      for(let i=0;i<3;i++){
        const h=-15.49+i*.86;
        loft(i===1?vest:iron,[[h,.51,1.16,1.85,.13*s],[h+.66,.56,1.24,1.86,.12*s]],7,.74);
      }
      loft(ink,[[-14.87,.69,.84,1.75,-.75*s],[-12.57,.99,1.02,2.01,-.8*s],[-11.54,.51,.75,1.55,-.72*s]],7);
    });
    if(s<0){
      // A single original, solid silhouette attached to the right glove.
      // No controls, mechanics or separate animation track.
      const prop=bone(elbow,'手持道具',.24,0,-13.53);
      prop.rotation.y=pi*.5;
      part(prop,(_loft,panel)=>{
        const profile=[[-2.6,-3.45],[.26,-3.45],[1.03,.11],[3.66,.11],
          [4.11,1.21],[7.67,1.21],[7.97,1.61],[7.97,3.68],
          [7.59,4.04],[-1.68,4.04],[-2.07,3.57],[-2.07,1.84],[-1.47,1.15]];
        const point=([x,z],side)=>[x,side*.94,z];
        for(let i=0;i<profile.length;i++){
          const a=profile[i],b=profile[(i+1)%profile.length];
          panel(b[0]<a[0]?0x48555e:ink,[point(a,-1),point(b,-1),point(b,1),point(a,1)]);
        }
        for(const side of [-1,1]){
          const face=(color,points,offset=0)=>panel(color,points.map(([x,z])=>[x,side*(.94+offset),z]));
          face(0x151a20,[profile[0],profile[1],[1.5,1.78],profile[12]]);
          face(0x1e2429,[[.23,.11],profile[3],profile[4],[4.44,2.13],[.13,2.13]]);
          face(0x1b2026,[profile[12],profile[11],[-1.87,2.65],[7.97,2.65],profile[6],profile[5]]);
          face(0x303942,[profile[11],profile[10],profile[9],profile[8],profile[7],[7.97,2.24],[-1.97,2.24]],.03);
          face(0x5e6d77,[[-1.78,3.67],[-1.57,3.94],[7.47,3.94],[7.75,3.67]],.05);
          face(0x13181d,[[-2.61,-3.45],[.26,-3.45],[.36,-2.99],[-2.5,-2.99]],.05);
        }
      });
    }
    pieces.push({s,thigh,calf,shoe,arm,elbow});
  }
  function update(f,time=f?.t||0,motion) {
    if(!f)return;
    const yaw=(motion?.yaw??f.yaw??0)*deg, pitch=clamp((motion?.pitch??(((f.pitch||0)%360+540)%360-180))*deg,-1.45,1.45);
    const duck=Number(f.viewHeight<=12.5), air=f.onground===false||f.onground===0;
    group.position.set(f.ox??f.x,f.oy??f.y,motion?.floor??((f.oz??(f.z-(f.viewHeight??17)))-(duck?18:36)));
    group.rotation.z=yaw;
    const vx=f.vx||0,vy=f.vy||0,vz=f.vz||0,speed=Math.hypot(vx,vy), amplitude=clamp(speed/180), sprint=clamp((speed-90)/160);
    const ground=air?0:amplitude, swing=motion?2*pi*motion.travel:time*11.85, breath=Math.sin(time*3.3);
    const forward=vx*Math.cos(yaw)+vy*Math.sin(yaw), side=vy*Math.cos(yaw)-vx*Math.sin(yaw);
    const drive=clamp(forward/(speed*.66+1),-1,1), strafe=clamp(side/(speed+.01),-1,1);
    const steering=Math.atan2(side,Math.abs(forward)+15)*amplitude*.34;
    const hipX=duck?-7.4:air?-1.62:-.85*ground;
    const hipH=duck?12.4+ground*.5*Math.sin(2*swing):air?33.8:35.29-(3.05+1.17*sprint)*ground+ground*1.17*Math.sin(2*swing-.57);
    const lean=duck?1.09:air?.38:.05+ground*(.105+.135*sprint);
    const turn=air?.09:Math.sin(swing)*ground*.136;
    pelvis.position.set(hipX,0,hipH);pelvis.rotation.z=steering+turn*.5;
    body.position.copy(pelvis.position);body.position.z+=.105*breath*(1-ground);
    body.rotation.set(-clamp(side/255,-1,1)*.087,lean,-turn+steering*.19,'ZYX');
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
      const clearance=(toe<0?-3.07:7.65)*Math.sin(toe)+ankleH*(Math.cos(toe)-1);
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
      const shoulder=air?(s===1?(duck?.03:.29+.66*up):-.38-.62*up):duck?-.71-.34*pumping:.16+ground*.07-pumping*(.68+.15*sprint);
      if(s<0){
        // Limit the loaded arm's swing while keeping the elbow and wrist
        // linked to the same deterministic pose when seeking and scrubbing.
        const carry=(duck?-.51:air?-.38-.17*up:-.11)-pumping*.26;
        arm.rotation.set(-.16-.06*ground-(air?.09:0),carry-lean,0,'YXZ');
        elbow.rotation.y=(duck?-.87:air?-.96:-.94-.11*ground)+.11*pumping;
      }else{
        arm.rotation.set(s*(.095+.068*ground+(air?.21:0)),shoulder-lean,0,'YXZ');
        elbow.rotation.y=air?(duck?-1.41:-1.05):duck?-1.04:-.52-.74*ground+.19*pumping;
      }
    }
  }
  let closed=false;
  function dispose(){
    if(closed)return;
    closed=true;for(const m of meshes)m.geometry.dispose();
    mat.dispose();weave.dispose();group.clear();meshes.length=0;pieces.length=0;
  }
  update({ox:0,oy:0,oz:36,viewHeight:17,onground:true},0);
  return {group,update,dispose};
}
root.UKDRunner=Object.freeze({create});
})(globalThis);
