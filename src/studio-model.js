// Local GoldSrc Studio v10 viewer. Binary field layout and coordinate conventions:
// https://github.com/ValveSoftware/halflife/blob/master/engine/studio.h
// Only geometry, skin pixels and motion curves are read. No embedded paths, events
// or scripts are resolved. All resources must be supplied by the caller.
(function(root){
'use strict';
const MiB=1024*1024,rad=Math.PI/180,clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
function check(ok,message='MDL 数据越界或不完整。'){if(!ok)throw Error(message)}
function reader(input){
  const data=input instanceof ArrayBuffer?new Uint8Array(input):input;
  check(data instanceof Uint8Array&&data.length>=244,'请选择完整的 GoldSrc 人物 MDL 文件。');
  check(data.length<=32*MiB,'单个 MDL 文件不能超过 32 MiB。');
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
  let end=data.length;
  function range(p,n){
    check(Number.isSafeInteger(p)&&p>=0&&n>=0&&p+n<=end);
    return p;
  }
  const int=p=>view.getInt32(range(p,4),true),short=p=>view.getInt16(range(p,2),true);
  const ushort=p=>view.getUint16(range(p,2),true);
  function float(p){
    const f=view.getFloat32(range(p,4),true);
    check(Number.isFinite(f)&&Math.abs(f)<1e6,'模型含异常骨骼、动画或顶点数值。');return f;
  }
  function text(p,n){
    range(p,n);let k=p;while(k<p+n&&data[k])k++;
    return String.fromCharCode(...data.subarray(p,k)).replace(/[\x00-\x1f\x7f]/g,'').trim();
  }
  check(text(0,4)==='IDST'&&int(4)===10,'仅支持 CS 1.6 的 GoldSrc Studio MDL v10 模型。');
  const length=int(72);
  check(length>=244&&length<=end,'MDL 文件长度与文件头不符。');end=length;
  function table(p,n,stride,max,minimum=0){
    check(n>=minimum&&n<=max,'MDL 表项数量无效或超限。');
    if(n)check(p>=244,'MDL 数据表偏移无效。');
    range(p,n*stride);
    return {p,n};
  }
  return {data,int,short,ushort,float,text,range,table};
}

function skeleton(r,withProp=false,sequence=null){
  const {int:i,float:f,text,table}=r;
  const bones=table(i(144),i(140),112,128,1);
  const rig=Array.from({length:bones.n},(_,k)=>{
    const p=bones.p+112*k,parent=i(p+32);
    check(parent>=-1&&parent<bones.n&&parent!==k,'MDL 骨骼父节点无效。');
    return {name:text(p,32).toLowerCase(),parent,base:Array.from({length:6},(_,j)=>f(p+64+4*j)),scale:Array.from({length:6},(_,j)=>f(p+88+4*j))};
  });
  const order=[],seen=new Uint8Array(rig.length);
  function visit(k){
    if(seen[k]===2)return;
    check(!seen[k],'MDL 骨骼存在循环引用。');seen[k]=1;
    if(rig[k].parent>=0)visit(rig[k].parent);
    order.push(k);seen[k]=2;
  }
  for(let k=0;k<rig.length;k++)visit(k);
  const seqs=table(i(168),i(164),176,2048);
  const local=[];
  for(let k=0;k<seqs.n;k++){
    const p=seqs.p+176*k;
    if(i(p+156)!==0)continue; // External animation groups have their own byte offsets.
    const label=text(p,32).toLowerCase();
    local.push({label,activity:i(p+40),p,index:k});
  }
  const pick=(names,activities=[])=>{
    for(const label of names){
      const s=local.find(a=>a.label===label);if(s)return s;
    }
    return local.find(a=>activities.includes(a.activity));
  };
  const idle=pick(['idle','idle1','deep_idle','idle01','idle_1','stand'],[1])||local[0];
  const walk=pick(['walk','walk1','walk01','ref_walk'],[3]);
  const run=pick(['run','run1','run01','ref_run'],[4]);
  const duck=pick(['crouch_idle','crouchidle','crouching_wait','duck_idle','duck','crouch'],[18]);
  const low=pick(['crouch_walk','crouchwalk','crouch_run','crouchrun','crouch_move','duckwalk','duck_walk']);
  const jump=pick(['jump','hop','leap','jump1','jump_up'],[7,8,9]);
  const clips={idle,walk:walk||run||idle,run:run||walk||idle,duck:duck||low||idle,
    low:low||duck||walk||idle,jump:jump||idle};
  if(sequence!==null){
    const pose=local.find(s=>s.index===sequence)||local[0];
    for(const k of Object.keys(clips))clips[k]=pose;
  }
  if(withProp){
    clips.upper=pick(['ref_aim_onehanded']);
    clips.crouchedUpper=pick(['crouch_aim_onehanded'])||clips.upper;
  }
  // Decode only the selected gestures, with an aggregate cap on expanded RLE.
  let budget=4*MiB;
  for(const s of new Set(Object.values(clips))){
    if(!s)continue;
    const p=s.p,frames=i(p+56),blends=i(p+120),base=i(p+124);
    const fps=f(p+32);
    check(frames>=1&&frames<=8192&&blends>=1&&blends<=32&&fps>=0&&fps<=1000,'MDL 动画参数无效。');
    table(base,blends*rig.length,12,32*128,1);
    s.frames=frames;s.fps=fps||1;s.motion=i(p+68);s.motionBone=i(p+72);
    // Player gait sequences normally have one blend. For aim grids use the
    // central sample; for an even grid interpolate the central neighbours.
    s.pitchGrid=blends===9&&(s===clips.upper||s===clips.crouchedUpper);
    const selected=s.pitchGrid?[1,4,7]:blends===4?[0,1,2,3]:blends%2?[(blends-1)/2]:[blends/2-1,blends/2];
    s.tracks=selected.map(blend=>rig.map((bone,b)=>{
      const anim=base+12*(blend*rig.length+b);
      return Array.from({length:6},(_,axis)=>{
        const offset=r.ushort(anim+2*axis);
        if(!offset)return null;
        budget-=frames;check(budget>=0,'MDL 展开后的骨骼动画过大。');
        let q=anim+offset,k=0;
        const curve=new Int16Array(frames);
        while(k<frames){
          r.range(q,2);
          const valid=r.data[q],total=r.data[q+1];
          check(valid>0&&valid<=total,'MDL 动画压缩段无效。');q+=2;
          r.range(q,valid*2);
          for(let n=0;n<valid&&k+n<frames;n++)curve[k+n]=r.short(q+2*n);
          if(valid<total)curve.fill(r.short(q+2*valid-2),k+valid,Math.min(frames,k+total));
          q+=2*valid;k+=total;
        }
        return curve;
      });
    }));
  }
  return {rig,order,clips,sequences:seqs.n,external:seqs.n-local.length};
}

function skins(r,family=0){
  const tex=r.table(r.int(184),r.int(180),80,256,1);
  const refs=r.int(192),families=r.int(196),mappings=r.int(200);
  check(refs>0&&refs<=256&&families>0&&families<=256,'MDL 皮肤索引无效。');
  r.table(mappings,refs*families,2,65536);
  const used=new Map();
  let pixels=0;
  function get(index){
    check(index>=0&&index<refs,'MDL 网格引用了不存在的皮肤。');
    const id=r.ushort(mappings+((family<families?family:0)*refs+index)*2);
    check(id<tex.n,'MDL 贴图编号越界。');
    if(used.has(id))return used.get(id);
    const h=tex.p+id*80,w=r.int(h+68),height=r.int(h+72),flags=r.int(h+64),p=r.int(h+76);
    const n=w*height;
    check(w>0&&height>0&&w<=4096&&height<=4096&&p>=244&&(pixels+=n)<=12*MiB,'模型贴图尺寸无效或总像素超限。');
    r.range(p,n+768);
    const skin={slot:used.size,w,height,flags,p};
    used.set(id,skin);return skin;
  }
  function material(T,skin,ghost,resources){
    const {w,height,flags,p}=skin,n=w*height,palette=p+n,bytes=r.data;
    const rgba=new Uint8Array(n*4),masked=(flags&64)!==0;
    for(let j=0;j<n;j++){
      const index=bytes[p+j],q=palette+index*3,o=4*j;
      rgba[o]=bytes[q];rgba[o+1]=bytes[q+1];rgba[o+2]=bytes[q+2];rgba[o+3]=masked&&index===255?0:255;
    }
    const map=new T.DataTexture(rgba,w,height,T.RGBAFormat);
    resources.push(map);map.colorSpace=T.SRGBColorSpace;
    map.flipY=false;map.wrapS=map.wrapT=T.RepeatWrapping;
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
    if(masked)(root.UKDMasked||require('./masked.js')).prepare(map);
    map.needsUpdate=true;
    const mat=new T.MeshBasicMaterial({map,vertexColors:true,color:ghost?0xffb36e:0xffffff,
      transparent:ghost,opacity:ghost?.76:1,alphaTest:masked?.48:0,side:T.DoubleSide,toneMapped:false,depthWrite:!ghost});
    resources.push(mat);return mat;
  }
  return {get,used,material};
}

function surface(r,skin,rig,body=0){
  const {int:i,short:h,float:f,data,table}=r;
  const parts=table(i(208),i(204),76,32,1);
  const anchors=[],normalBones=[],xyz=[],normals=[],points=[],lit=[],uv=[],indices=[],groups=[];
  for(let k=0;k<parts.n;k++){
    const part=parts.p+76*k;
    const choices=table(i(part+72),i(part+64),112,64,1);
    const model=choices.p+112*(Math.floor(body/Math.max(1,i(part+68)))%choices.n);
    const meshes=table(i(model+76),i(model+72),20,256);
    if(!meshes.n)continue;
    const vertices=table(i(model+84),i(model+80),1,65536,1);
    const vectors=table(i(model+96),i(model+92),1,65536,1);
    const vbase=anchors.length,nbase=normalBones.length;
    check(vbase+vertices.n<=65536&&nbase+vectors.n<=65536&&groups.length+meshes.n<=512,'MDL 网格过大。');
    function readVec(info,p,out,bones){
      table(p,info.n,12,65536,1);
      for(let j=0;j<info.n;j++){
        const bone=data[info.p+j];check(bone<rig.length,'MDL 顶点引用了不存在的骨骼。');
        bones.push(bone);
        const q=p+12*j;out.push(f(q),f(q+4),f(q+8));
      }
    }
    readVec(vertices,i(model+88),xyz,anchors);readVec(vectors,i(model+100),normals,normalBones);
    for(let j=0;j<meshes.n;j++){
      const mesh=meshes.p+j*20,material=skin.get(i(mesh+8)),first=indices.length,expected=i(mesh);
      let cursor=i(mesh+4);
      check(cursor>=244&&expected>=0&&expected<=65536,'MDL 三角面参数无效。');
      while(true){
        const cmd=h(cursor);cursor+=2;
        if(!cmd)break;
        const length=Math.abs(cmd),base=points.length;
        check(length>=3&&indices.length+3*(length-2)<=3*65536,'MDL 三角面数量异常或超限。');
        r.range(cursor,length*8);
        for(let n=0;n<length;n++,cursor+=8){
          const v=r.ushort(cursor),normal=r.ushort(cursor+2);
          check(v<vertices.n&&normal<vectors.n,'MDL 三角面顶点或法线编号越界。');
          points.push(vbase+v);lit.push(material.flags&4?-1:nbase+normal);
          uv.push(h(cursor+4)/material.w,h(cursor+6)/material.height);
          if(n<2)continue;
          const tip=base+n;
          if(cmd<0)indices.push(base,tip-1,tip);
          else if(n&1)indices.push(tip-1,tip-2,tip);
          else indices.push(tip-2,tip-1,tip);
        }
      }
      const count=indices.length-first;
      check(count===3*expected,'MDL 三角面记录与网格不符。');
      if(count)groups.push({first,count,slot:material.slot});
    }
  }
  check(indices.length>0,'没有找到可显示的 MDL 网格，请选择人物主模型。');
  return {anchors,normalBones,xyz,normals,points,lit,uv,indices,groups};
}

function build(input,{textureBytes,ghost=false,propBytes,entity}={},mode='body',shared=null){
  const T=root.THREE;
  check(T,'当前无法使用三维渲染。');
  const r=reader(input);
  check(r.int(140)>0&&r.int(204)>0,'请选择人物主模型，不能单独打开贴图文件。');
  if(r.int(180)===0)check(textureBytes,'这个模型另有贴图，请同时提供同目录的同名 T.mdl 文件。');
  const skin=skins(r.int(180)===0?reader(textureBytes):r,entity?.skin);
  const {rig,order,clips,sequences,external}=skeleton(r,!!propBytes,entity?.sequence);
  const model=surface(r,skin,rig,entity?.body);
  const name=r.text(8,64).split(/[\\/]/).pop().replace(/\.mdl$/i,'')||'GoldSrc';
  const info={name,bones:rig.length,triangles:model.indices.length/3,textures:skin.used.size,sequences,external,
    clips:Object.fromEntries(Object.entries(clips).map(([key,s])=>[key,s?.label||'']))};
  const group=new T.Group(),resources=[];
  group.name='UKD · '+name;
  let closed=false,prop=null;
  function dispose(){
    if(closed)return;
    closed=true;prop?.dispose();group.removeFromParent();group.clear();
    for(const r of resources)r.dispose();
    resources.length=0;
  }
  try{
    const geo=new T.BufferGeometry();resources.push(geo);
    const n=model.points.length,position=new T.BufferAttribute(new Float32Array(n*3),3),
      color=new T.BufferAttribute(new Float32Array(n*3),3);
    position.setUsage(T.DynamicDrawUsage);color.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',position);geo.setAttribute('color',color);
    geo.setAttribute('uv',new T.Float32BufferAttribute(model.uv,2));geo.setIndex(model.indices);
    for(const g of model.groups)geo.addGroup(g.first,g.count,g.slot);
    const mats=Array.from(skin.used.values(),s=>skin.material(T,s,ghost,resources));
    const mesh=new T.Mesh(geo,mats);mesh.frustumCulled=false;group.add(mesh);
    const matrices=rig.map(()=>new T.Matrix4()),posed=new Float32Array(model.xyz.length),light=new Float32Array(model.normalBones.length);
    const merged=rig.map(b=>shared?.get(b.name));
    if(mode==='prop')check(rig.some((b,i)=>b.name==='bip01 r hand'&&merged[i]),'当前人物没有匹配的右手骨骼。');
    if(propBytes){
      const bones=new Map(rig.map((b,i)=>[b.name,matrices[i]]));
      if(bones.has('bip01 r hand')){
        prop=build(propBytes,{ghost},'prop',bones);
        group.add(prop.group);info.prop=prop.info.name;
      }
    }
    const spine=rig.findIndex(b=>b.name==='bip01 spine');
    const upper=new Uint8Array(rig.length);
    if(prop&&spine>=0)for(const b of order)upper[b]=+(b===spine||!!upper[rig[b].parent]);
    const reference=prop&&spine>=0?rig.map(()=>new T.Matrix4()):null;
    const xyz=new T.Vector3(),scale=new T.Vector3(1,1,1),rot=new T.Quaternion(),from=new T.Quaternion(),to=new T.Quaternion();
    const angles=new T.Euler(0,0,0,'ZYX'),v=new T.Vector3();
    // Bone-local angles are radians. Interpolate quaternions across angle wraps.
    function pose(s,phase,out=matrices,pitch=0){
      const t0=Math.floor(phase),alpha=phase-t0,t1=s?Math.min(s.frames-1,t0+1):0;
      for(const b of order){
        const bone=rig[b],base=bone.base,m=out[b];
        if(merged[b]){m.copy(merged[b]);continue}
        if(!s){
          xyz.set(base[0],base[1],base[2]);rot.setFromEuler(angles.set(base[3],base[4],base[5]));
        }else{
          xyz.set(0,0,0);
          const blend=s.pitchGrid?1+clamp(pitch/90,-1,1):0;
          const start=Math.floor(blend),end=s.pitchGrid?Math.ceil(blend):s.tracks.length-1;
          for(let j=start;j<=end;j++){
            const axes=s.tracks[j][b];
            const at=(a,t)=>base[a]+(axes[a]?axes[a][t]*bone.scale[a]:0);
            v.set(at(0,t0),at(1,t0),at(2,t0));
            if(alpha){v.x+=(at(0,t1)-v.x)*alpha;v.y+=(at(1,t1)-v.y)*alpha;v.z+=(at(2,t1)-v.z)*alpha}
            const w=!s.pitchGrid?1/s.tracks.length:start===end?1:j===start?end-blend:blend-start;
            xyz.addScaledVector(v,w);
            from.setFromEuler(angles.set(at(3,t0),at(4,t0),at(5,t0)));
            if(alpha){
              to.setFromEuler(angles.set(at(3,t1),at(4,t1),at(5,t1)));
              from.slerp(to,alpha);
            }
            if(j===start)rot.copy(from);else rot.slerp(from,s.pitchGrid?w:1/(j+1));
          }
          if(b===s.motionBone){
            if(s.motion&1)xyz.x=0;if(s.motion&2)xyz.y=0;if(s.motion&4)xyz.z=0;
          }
        }
        m.compose(xyz,rot,scale);
        if(bone.parent>=0)m.premultiply(out[bone.parent]);
      }
    }
    const offset=new T.Vector3();
    function drawPose(s,phase,yaw,overlay,pitch){
      pose(s,phase);
      // The leg cycle determines the spine pivot. Preserve the supplied
      // upper-body posture independently of the swinging pelvis.
      if(reference&&overlay){
        pose(overlay,0,reference,pitch);
        offset.setFromMatrixPosition(matrices[spine]).sub(v.setFromMatrixPosition(reference[spine]));
        for(const b of order)if(upper[b]){
          matrices[b].copy(reference[b]);const e=matrices[b].elements;
          e[12]+=offset.x;e[13]+=offset.y;e[14]+=offset.z;
        }
      }
      for(let k=0;k<model.anchors.length;k++){
        const j=k*3;v.fromArray(model.xyz,j).applyMatrix4(matrices[model.anchors[k]]).toArray(posed,j);
      }
      const lx=-.48*Math.cos(yaw)-.28*Math.sin(yaw),ly=.48*Math.sin(yaw)-.28*Math.cos(yaw);
      for(let k=0;k<light.length;k++){
        v.fromArray(model.normals,k*3).transformDirection(matrices[model.normalBones[k]]);
        light[k]=.63+.48*Math.max(0,lx*v.x+ly*v.y+.82*v.z)+.11*v.z;
      }
      let floor=Infinity;
      for(let k=0;k<n;k++){
        const value=model.lit[k]<0?1:light[model.lit[k]],p=3*model.points[k];
        position.setXYZ(k,posed[p],posed[p+1],posed[p+2]);color.setXYZ(k,value,value,value);
        floor=Math.min(floor,posed[p+2]);
      }
      position.needsUpdate=color.needsUpdate=true;
      return floor;
    }
    if(mode==='scenery'){
      const clip=clips.idle;
      drawPose(clip,clip?(clip.frames-1)*entity.frame/255:0,0);
      geo.computeBoundingSphere();mesh.frustumCulled=true;
      for(const m of mats){
        if(entity.alpha<255||entity.mode===5){
          m.transparent=true;m.opacity=entity.alpha/255;m.depthWrite=false;
          if(entity.mode===5)m.blending=T.AdditiveBlending;
        }
      }
      info.pixels=Array.from(skin.used.values()).reduce((n,s)=>n+s.w*s.height,0);
      return {group,dispose,info};
    }
    const standing=drawPose(clips.idle,0,0),crouching=drawPose(clips.duck,0,0);
    if(mode==='view'){
      // The right-handed camera looks down -Z. Keep authored model units and
      // reflect the lateral axis so a stock left-hand view is on screen right.
      new T.Matrix4().set(0,1,0,0, 0,0,1,0, -1,0,0,0, 0,0,0,1)
        .decompose(group.position,group.quaternion,group.scale);
    }
    const viewBase=mode==='view'?group.quaternion.clone():null;
    function update(f,time=f?.t||0,recordedBob){
      if(!f||closed)return;
      const yaw=(f.yaw||0)*rad,duck=f.viewHeight>=0&&f.viewHeight<=12.5;
      const speed=Math.hypot(f.vx||0,f.vy||0),air=f.onground===false||f.onground===0;
      if(mode!=='body'){
        const seq=clips.idle,phase=seq?.frames>1?Math.max(0,time)*seq.fps%(seq.frames-1):0;
        drawPose(seq,phase,mode==='view'?0:yaw);
        if(mode==='view'){
          // Recover the residual recorded in the eye position. An absolute
          // clock would keep inventing footsteps on a jump, seek or pause.
          const diff=recordedBob??(f.z-f.oz-f.viewHeight-1/32);
          const bob=Number.isFinite(diff)&&Math.abs(diff)<=5?clamp(diff,-3,4):0;
          group.position.set(0,0,-.4*bob);
          group.quaternion.copy(viewBase);
          group.rotateZ(-.3*rad*bob);group.rotateY(.5*rad*bob);group.rotateX(-rad*bob);
        }
        return;
      }
      const key=duck?(air||speed<8?'duck':'low'):air?'jump':speed>145?'run':speed>8?'walk':'idle';
      const s=clips[key],last=s?s.frames-1:0;
      let phase=0;
      if(last){
        if(key==='jump'&&s!==clips.idle)phase=last*clamp(.5-(f.vz||0)/540,0,1);
        else{
          phase=Math.max(0,time)*s.fps%last;
          if((key==='walk'||key==='run'||key==='low')&&(f.vx||0)*Math.cos(yaw)+(f.vy||0)*Math.sin(yaw)<-10)
            phase=last-phase;
        }
      }
      const pitch=((f.pitch||0)%360+540)%360-180;
      const floor=drawPose(s,phase,yaw,duck?clips.crouchedUpper:clips.upper,pitch);
      // During flight, retain leg tuck but clamp extensions below the hull
      // so the shoes cannot pierce the landing while the jump clip unwinds.
      mesh.position.z=-(air?Math.min(floor,duck?crouching:standing):floor);
      if(prop){prop.update(f,time);prop.group.position.z=mesh.position.z}
      group.position.set(f.ox??f.x??0,f.oy??f.y??0,(f.oz??((f.z??53)-(f.viewHeight??17)))-(duck?18:36));
      group.rotation.z=yaw;group.userData.pose=key;group.userData.sequence=s?.label||'';
    }
    update({ox:0,oy:0,oz:36,viewHeight:17,onground:true},0);
    return {group,update,dispose,info};
  }catch(e){dispose();throw e}
}
const api=Object.freeze({create:(bytes,options)=>build(bytes,options),createView:bytes=>build(bytes,{},'view'),
  createScenery:(bytes,entity,textureBytes)=>build(bytes,{entity,textureBytes},'scenery')});
root.UKDStudio=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
