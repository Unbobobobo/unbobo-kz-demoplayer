// Read-only GoldSrc BSP v30 scene loader. Coordinates stay in GoldSrc space.
// No path in a map or WAD is opened. Only the byte arrays provided by the caller
// are used. Bind VHLT light samples to a second UV channel, leaving base UVs tiled.
(function(root) {
'use strict';
const MiB = 1024 * 1024;
const dynamics=root.UKDDynamics||(typeof module==='object'&&module.exports?require('./dynamics.js'):null);
const hiddenTex = /^(?:SKY|CLIP|PLAYERCLIP|MONSTERCLIP|AAATRIGGER|ORIGIN|NULL|HINT|SOLIDHINT|SKIP|BEVEL|BEVELBRUSH|BOUNDINGBOX|CONTENT[A-Z]*|CURRENT_?\d+)$/i;
const hiddenEntity = /^(?:trigger_.*|func_(?:ladder|monsterclip|buyzone|bomb_target|hostage_rescue|vip_safetyzone|escapezone|grenadecatch|weaponcheck|friction))$/i;
const fail = message => {throw new Error(message)};
function buffer(bytes,kind) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > 128*MiB) fail(kind+' 必须是 128 MiB 以内的本地文件。');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return {bytes, i:p=>d.getInt32(p,true), u:p=>d.getUint16(p,true), f:p=>d.getFloat32(p,true)};
}
function name16(b,p) {
  let s='';
  for(let k=0;k<16 && b[p+k];k++)s+=String.fromCharCode(b[p+k]);
  return s.toUpperCase();
}
function vector(s,otherwise) {
  if(!s)return otherwise;
  const a=s.trim().split(/\s+/).map(Number);
  return a.length===3 && a.every(x=>Number.isFinite(x)&&Math.abs(x)<=65536)?a:otherwise;
}
function sceneryItem(ent) {
  if(!/^(?:cycler|cycler_sprite|cycler_wreckage|env_model|env_static|monster_generic|item_generic|env_sprite)$/i.test(ent.classname||''))return null;
  const path=(ent.model||'').trim().replace(/\\/g,'/'),origin=vector(ent.origin,null);
  if(!origin||path.length>240||!/^models\/(?:[^/]+\/){0,7}[^/]+\.mdl$/i.test(path)||
     path.split('/').some(s=>/^[.]{1,2}$|[. ]$|[\x00-\x1f\x7f:*?"<>|]/.test(s)))return null;
  const number=(field,max=65535,def=0)=>Number.isFinite(+field)&&+field>=0&&+field<=max?+field:def;
  const mode=number(ent.rendermode,5),alpha=mode?number(ent.renderamt,255,255):255;
  if(!alpha||(+ent.effects&128))return null;
  const yaw=Number(ent.angle)||0;
  const angles=vector(ent.angles,yaw===-1?[-90,0,0]:yaw===-2?[90,0,0]:[0,Number.isFinite(yaw)?yaw%360:0,0]);
  return {path,origin,angles,skin:Math.floor(number(ent.skin)),body:Math.floor(number(ent.body,2147483647)),
    sequence:Math.floor(number(ent.sequence)),frame:number(ent.frame,255),alpha,mode,
    ...(ent.framerate==null?{}:{framerate:number(ent.framerate,100,1)})};
}
function entities(data) {
  if(data.length>8*MiB) fail('BSP 实体数据过多。');
  const text=new TextDecoder().decode(data).split('\0',1)[0];
  const brush=new Map(), wads=new Set(),props=[],markers=[];
  let ent=null, key=null, world=null, count=0;
  for(const m of text.matchAll(/"([^"]*)"|[{}]/g)) {
    if(++count>500000 || m[0].length>131072) fail('BSP 实体字段过多或过长。');
    if(m[0]==='{'){ent=Object.create(null);key=null}
    else if(m[0]==='}'){
      if(ent?.classname==='worldspawn') world=ent;
      else if(/^\*\d+$/.test(ent?.model)) brush.set(+ent.model.slice(1),ent);
      else if(ent&&markers.length<4096&&dynamics?.isPoint(ent))markers.push(ent);
      else if(ent&&props.length<4096){
        const prop=sceneryItem(ent);if(prop)props.push(prop);
      }
      ent=null;
    } else if(ent){
      if(key===null) key=m[1].toLowerCase();
      else {ent[key]=m[1];key=null}
    }
  }
  if(!world)fail('BSP 世界实体缺失。');
  for(const path of (world.wad||'').split(';')) {
    const filename=path.trim().split(/[\\/]/).pop();
    if(/^[^:\x00-\x1f]{1,180}\.wad$/i.test(filename))wads.add(filename);
  }
  return {brush,props,markers, wads:[...wads], skyName:world.skyname||''};
}
function header(bytes) {
  const file=buffer(bytes,'BSP'), {i}=file;
  if(bytes.length<124 || i(0)!==30)fail('只支持 GoldSrc BSP v30 地图。');
  const lumps=Array.from({length:15},(_,n)=>{
    const at=i(4+n*8), size=i(8+n*8);
    if(at<0 || size<0 || (size && at<124) || at+size>bytes.length)fail('BSP 数据段越界，请检查地图是否损坏。');
    return {at,size};
  });
  const spans=lumps.filter(l=>l.size).sort((a,b)=>a.at-b.at);
  if(spans.some((l,k)=>k && spans[k-1].at+spans[k-1].size>l.at)) fail('BSP 数据段发生重叠。');
  for(const [n,stride,limit] of [[3,12,65536],[6,40,65536],[7,20,65536],[12,4,1048576],[13,4,1048576],[14,64,4096]]) {
    const total=lumps[n].size/stride;
    if(!Number.isInteger(total)||total<1||total>limit)fail('BSP 几何段 '+n+' 的大小不受支持。');
    lumps[n].count=total;
  }
  const e=lumps[0];
  return {file,lumps,...entities(bytes.subarray(e.at,e.at+e.size))};
}
// The last mip level is followed by the number of palette entries and RGB data.
function mip(file,at,end,fallback) {
  const {i,u,bytes}=file;
  if(at<0||end>bytes.length||at+40>end)fail('纹理头超出数据范围。');
  const name=name16(bytes,at)||fallback;
  let w=i(at+16),h=i(at+20);
  const first=i(at+24);
  if(!first && !w && !h)w=h=64;
  if(w<8||h<8||w>4096||h>4096||w%8||h%8)fail('纹理 '+name+' 的尺寸无效。');
  if(!first)return {name,w,h};
  let tail=40;
  for(let k=0;k<4;k++){
    const ofs=i(at+24+k*4);
    if(ofs<tail)fail('纹理 '+name+' 的多级贴图偏移无效。');
    tail=ofs+(w>>k)*(h>>k);
  }
  const pal=at+tail;
  if(pal+2>end||u(pal)!==256||pal+770>end)fail('纹理 '+name+' 的调色板不完整。');
  return {name,w,h,bytes,base:at+first,pal:pal+2};
}
function textures(file,lump,wads) {
  if(!Array.isArray(wads)||wads.length>32)fail('一次最多载入 32 个 WAD3 贴图库。');
  const {i}=file, top=lump.at, end=top+lump.size;
  if(lump.size<4)fail('地图缺少纹理表。');
  const n=i(top);
  if(n<1||n>8192||4+n*4>lump.size)fail('BSP 纹理数量无效。');
  const list=[], external=new Map();
  for(let k=0;k<n;k++){
    const p=i(top+4+4*k), fallback='#'+k;
    if(p!==-1&&p<4+n*4)fail('BSP 纹理偏移无效。');
    const t=p===-1?{name:fallback,w:64,h:64}:mip(file,top+p,end,fallback);
    list.push(t);
    if(!t.bytes)external.set(t.name,null);
  }
  let total=0,entries=0;
  for(const bytes of wads){
    const wad=buffer(bytes,'WAD');
    if((total+=bytes.length)>384*MiB)fail('所选 WAD 总量超过 384 MiB。');
    if(bytes.length<12||wad.i(0)!==0x33444157)fail('需要 GoldSrc WAD3 贴图库。');
    const count=wad.i(4), at=wad.i(8);
    if(count<0||(entries+=count)>131072||at<12||at+count*32>bytes.length)fail('WAD3 索引超出范围。');
    for(let j=0;j<count;j++) {
      const p=at+32*j;
      if(bytes[p+12]!==67||bytes[p+13])continue;
      const name=name16(bytes,p+16);
      if(!external.has(name)||external.get(name))continue;
      const pos=wad.i(p),len=wad.i(p+4);
      if(pos<12||len<40||pos+len>bytes.length)fail('WAD3 纹理数据不完整。');
      const item=mip(wad,pos,pos+len,name);
      if(item.name===name&&item.bytes)external.set(name,item);
    }
  }
  return list.map(t=>t.bytes?t:external.get(t.name)||t);
}
function colorTexture(T,t,missing) {
  const cut=t.name[0]==='{', data=t.bytes;
  const w=data?t.w:64,h=data?t.h:64;
  const rgba=new Uint8Array(w*h*4);
  if(data){
    for(let j=0;j<w*h;j++) {
      const id=data[t.base+j], p=t.pal+id*3, q=j*4;
      rgba[q]=data[p];rgba[q+1]=data[p+1];rgba[q+2]=data[p+2];rgba[q+3]=cut&&id===255?0:255;
    }
  }else{
    missing.add(t.name);
    // A restrained blueprint grid keeps silhouettes readable without a WAD.
    for(let y=0;y<64;y++)for(let x=0;x<64;x++) {
      const k=(y*64+x)*4,a=!x||!y?34:!(x%16)||!(y%16)?9:0;
      rgba[k]=84+a;rgba[k+1]=104+a;rgba[k+2]=120+a;rgba[k+3]=255;
    }
  }
  const tex=new T.DataTexture(rgba,w,h);
  tex.name=t.name;tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  if(cut&&data)(root.UKDMasked||require('./masked.js')).prepare(tex);
  tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}
// One-pixel replicated gutters prevent bilinear light leaking from the next face.
// No mipmapping on the atlas. Style 0 is preferred over an animated style.
function lightPages(T,source) {
  const size=source.length<384*1024?512:source.length<1750*1024?1024:2048;
  const pages=[], curve=Uint8Array.from({length:256},(_,v)=>Math.round(7+248*Math.pow(v/255,1.35)));
  let page;
  function alloc(w,h) {
    const bucket=Math.ceil((h+2)/4)*4;
    if(w+2>size || bucket>size)fail('BSP 光照面过大。');
    let row=page?.rows.get(bucket);
    if(!row||row.x+w+2>size){
      if(!page || page.bottom+bucket>size){
        if((pages.length+1)*size*size>24*1024*1024)fail('BSP 光照贴图总量超限。');
        const pixels=new Uint8Array(size*size*4);
        const tex=new T.DataTexture(pixels,size,size);
        tex.channel=1;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
        page={pixels,tex,rows:new Map(),bottom:0,id:pages.length};pages.push(page);
      }
      row={x:0,y:page.bottom};page.bottom+=bucket;page.rows.set(bucket,row);
    }
    const slot={x:row.x+1,y:row.y+1,page};row.x+=w+2;
    return slot;
  }
  function tile(offset,w,h) {
    if(offset<0||offset+w*h*3>source.length)fail('BSP 光照索引超出范围。');
    const slot=alloc(w,h), data=slot.page.pixels;
    for(let y=-1;y<=h;y++) {
      const row=offset+Math.max(0,Math.min(y,h-1))*w*3;
      let target=((slot.y+y)*size+slot.x-1)*4;
      for(let x=-1;x<=w;x++){
        const p=row+Math.max(0,Math.min(x,w-1))*3;
        data[target++]=curve[source[p]];data[target++]=curve[source[p+1]];data[target++]=curve[source[p+2]];data[target++]=255;
      }
    }
    return slot;
  }
  return {size,tile,pages};
}
function load(bytes,wads=[]) {
  const T=root.THREE||(typeof module==='object'&&module.exports?require('./three.min.js'):null);
  if(!T)fail('3D 渲染库未就绪。');
  const {file,lumps:L,brush,props,markers,skyName,wads:wadNames}=header(bytes);
  const {i,u,f}=file, table=textures(file,L[2],wads);
  const group=new T.Group(), missing=new Set(), albedos=new Map(), batches=new Map();
  group.name='GoldSrc BSP v30';
  const atlas=lightPages(T,bytes.subarray(L[8].at,L[8].at+L[8].size));
  const stats={faces:0,triangles:0,textures:0,litFaces:0,missing:[],skyName,wads:wadNames,models:0};
  const actors=[],sensors=[],lighting=new Map();
  // Light samples of nearby world surfaces supply a local ambient tint per
  // prop. Keep at most eight representatives per cell and never retain BSP
  // data after the mesh has been built.
  function lightCell(x,y,z){return x+','+y+','+z}
  function rememberLight(xy,light){
    let x=0,y=0,z=0;
    for(let n=0;n<xy.length;n+=5){x+=xy[n];y+=xy[n+1];z+=xy[n+2]}
    const count=xy.length/5;x/=count;y/=count;z/=count;
    const id=lightCell(Math.floor(x/192),Math.floor(y/192),Math.floor(z/192));
    if(!lighting.has(id))lighting.set(id,[]);
    const list=lighting.get(id);
    if(list.length>=8)return;
    const p=4*((light.y+(light.h>>1))*atlas.size+light.x+(light.w>>1));
    const d=light.page.pixels;
    list.push([x,y,z,d[p],d[p+1],d[p+2]])
  }
  function propLight([x,y,z]){
    const sum=[0,0,0];let weight=0;
    const i=Math.floor(x/192),j=Math.floor(y/192),k=Math.floor(z/192);
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)for(let c=k-1;c<=k+1;c++){
      const list=lighting.get(lightCell(a,b,c));if(!list)continue;
      for(const q of list){
        const d=(x-q[0])**2+(y-q[1])**2+(z-q[2])**2;
        if(d>256**2)continue;
        const w=1/(d+1024);weight+=w;
        for(let n=0;n<3;n++)sum[n]+=w*q[n+3]
      }
    }
    return weight?sum.map(v=>Math.min(1.24,.35+v/weight/132)):null
  }
  let pixels=0,points=0,closed=false;
  function dispose() {
    if(closed)return;
    closed=true;
    for(const obj of group.children){obj.geometry.dispose();obj.material.dispose()}
    group.clear();
    for(const tex of albedos.values())tex.dispose();
    for(const page of atlas.pages)page.tex.dispose();
    albedos.clear();atlas.pages.length=0;batches.clear();
  }
  function drawFace(index,origin,mode,alpha,tint,actor,worldFace) {
    const p=L[7].at+20*index, first=i(p+4), n=u(p+8), ti=u(p+10);
    if(ti>=L[6].count || first<0 || n<3 || n>4096 || first+n>L[13].count)fail('BSP 面或边的索引无效。');
    const a=L[6].at+40*ti, mid=i(a+32), t=table[mid];
    if(!t)fail('BSP 面引用了无效的纹理编号。');
    if(hiddenTex.test(t.name)||((i(a+36)&1)&&/^SKY/i.test(t.name)))return;
    if((points+=n)>1048576)fail('地图绘制顶点数超出支持范围。');
    const xy=[];
    let minS=Infinity,minT=Infinity,maxS=-Infinity,maxT=-Infinity;
    for(let j=0;j<n;j++) {
      const edge=i(L[13].at+4*(first+j));
      if(Math.abs(edge)>=L[12].count)fail('BSP 边索引越界。');
      const id=u(L[12].at+4*Math.abs(edge)+(edge<0?2:0));
      if(id>=L[3].count)fail('BSP 顶点索引越界。');
      const b=L[3].at+id*12, x=f(b),y=f(b+4),z=f(b+8);
      // The compiler evaluates the dot product in double precision and rounds
      // once to float. Matching that rounding is important for sloping faces.
      const s=Math.fround(x*f(a)+y*f(a+4)+z*f(a+8)+f(a+12));
      const v=Math.fround(x*f(a+16)+y*f(a+20)+z*f(a+24)+f(a+28));
      if(!(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))<=65536 && Math.max(Math.abs(s),Math.abs(v))<=16777216))fail('BSP 顶点或纹理坐标无效。');
      xy.push(x+origin[0],y+origin[1],z+origin[2],s,v);
      minS=Math.min(minS,s);maxS=Math.max(maxS,s);minT=Math.min(minT,v);maxT=Math.max(maxT,v);
    }
    const loS=Math.floor(minS/16),loT=Math.floor(minT/16),ofs=i(p+16);
    let light=null;
    if(ofs>=0 && L[8].size && bytes[p+12]!==255 && !(i(a+36)&1)){
      const w=Math.ceil(maxS/16)-loS+1,h=Math.ceil(maxT/16)-loT+1;
      let style=0;
      for(let s=0;s<4&&bytes[p+12+s]!==255;s++)if(bytes[p+12+s]===0)style=s;
      light=atlas.tile(ofs+w*h*3*style,w,h);stats.litFaces++;
      if(worldFace&&props.length)rememberLight(xy,{...light,w,h});
    }
    if(!albedos.has(mid)) {
      if((pixels+=t.bytes?t.w*t.h:4096)>48*1024*1024)fail('纹理像素总量过大，请使用较小的地图。');
      albedos.set(mid,colorTexture(T,t,missing));
    }
    const key=[mid,light?.page.id??-1,mode,alpha,tint,actor?.id||0].join('/');
    let batch=batches.get(key);
    if(!batch){
      if(batches.size>=8192)fail('地图所需的材质批次过多。');
      batch={mid,light:light?.page.tex||null,mode,alpha,tint,actor,position:[],uv:[],uv1:[],indices:[]};
      batches.set(key,batch);
    }
    const start=batch.position.length/3;
    for(let j=0;j<n;j++){
      const k=5*j, s=xy[k+3], v=xy[k+4];
      batch.position.push(xy[k],xy[k+1],xy[k+2]);
      batch.uv.push(s/t.w,v/t.h);
      if(light)batch.uv1.push((light.x+s/16-loS+.5)/atlas.size,(light.y+v/16-loT+.5)/atlas.size);
      if(j>1)batch.indices.push(start,start+j-1,start+j);
    }
    stats.faces++;stats.triangles+=n-2;
  }
  try{
    const seen=new Uint8Array(L[7].count);
    for(let model=0;model<L[14].count;model++) {
      const p=L[14].at+64*model, first=i(p+56), n=i(p+60);
      if(first<0||n<0||first+n>L[7].count)fail('BSP 模型的面范围越界。');
      const e=brush.get(model);
      const origin=model?vector(e?.origin,[0,0,0]):[0,0,0];
      let actor=null;
      if(model&&e&&dynamics&&(dynamics.isMover(e)||dynamics.isSensor(e))){
        const lo=origin.map((v,j)=>v+f(p+j*4)),hi=origin.map((v,j)=>v+f(p+12+j*4));
        if(lo.every((v,j)=>Math.abs(v)<=131072&&Math.abs(hi[j])<=131072&&hi[j]>=v)){
          const item={id:model,ent:e,lo,hi,origin,meshes:[]};
          if(dynamics.isSensor(e))sensors.push(item);
          else if(actors.length<1024)actor=item
        }
      }
      if(model&&(!e||hiddenEntity.test(e.classname)))continue;
      const mode=Number(e?.rendermode)||0;
      const alpha=mode&&Number.isFinite(+e?.renderamt)?Math.min(255,Math.max(0,Math.round(+e.renderamt))):255;
      if(!alpha)continue;
      const rgb=mode===1?vector(e.rendercolor,[255,255,255]):[255,255,255];
      const tint=rgb.reduce((c,v)=>c*256+Math.min(255,Math.max(0,Math.round(v))),0);
      const before=stats.faces;
      for(let j=first;j<first+n;j++){
        if(seen[j])fail('地图模型重复引用同一组面。');
        seen[j]=1;drawFace(j,origin,mode,alpha,tint,actor,!model);
      }
      if(stats.faces!==before){stats.models++;if(actor)actors.push(actor)}
    }
    if(!stats.faces)fail('没有找到可显示的地图表面。');
    for(const batch of batches.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(batch.position,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(batch.uv,2));
      if(batch.light)g.setAttribute('uv1',new T.Float32BufferAttribute(batch.uv1,2));
      g.setIndex(batch.indices);g.computeBoundingSphere();
      const tex=albedos.get(batch.mid), additive=batch.mode===3||batch.mode===5;
      const transparent=batch.alpha<255||additive;
      const mat=new T.MeshBasicMaterial({
        side:T.DoubleSide,color:batch.tint,map:batch.mode===1?null:tex,
        lightMap:batch.light,lightMapIntensity:Math.PI*2,
        transparent,opacity:batch.alpha/255,depthWrite:!transparent,
        blending:additive?T.AdditiveBlending:T.NormalBlending,
        alphaTest:tex.name.startsWith('{')?.5:0,toneMapped:false
      });
      const mesh=new T.Mesh(g,mat);mesh.name=tex.name;group.add(mesh);
      if(batch.actor){
        batch.actor.meshes.push(mesh);
        mesh.userData.dynamic=true;mesh.userData.brushModel=batch.actor.id
      }
    }
    batches.clear();
    stats.textures=albedos.size;stats.missing=[...missing].sort();
    const world={group,stats,props,dispose};
    if(props.length)world.propLights=props.map(p=>propLight(p.origin));
    lighting.clear();
    dynamics?.attach(world,{actors,sensors,points:markers},T);
    return world;
  }catch(e){dispose();throw e}
}
const api=Object.freeze({load});
root.UKDBSP=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
