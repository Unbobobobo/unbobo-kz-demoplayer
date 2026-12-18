// UKD • GoldSrc protocol 5, local POV camera samples. All offsets are little-endian.
// Format reference: github.com/cgdangelo/talent/blob/main/libraries/parser-goldsrc/docs/demo-structure.md
// No DEM text is executed. From type 3 we retain only the evidence for an
// instantaneous duck, never the command text or an input binding.
((root) => {
  'use strict';
  const HEADER=544, ENTRY=92, PACKET=468, MAX_SAMPLES=600000, MAX_SPAN=86400;
  const fail=message=>{throw new Error(message)};
  // Keep a relative lookup key only. No URLs, device names, drive letters,
  // parent components, leading separators or control bytes may reach the UI.
  function soundName(value){
    if(typeof value!=='string'||value.length>240)return '';
    const name=value.toLowerCase().replaceAll('\\','/').replace(/^sound\//,'');
    const parts=name.split('/');
    if(!name.endsWith('.wav')||parts.length>9||parts.some(part=>
      !/^[a-z0-9_-][a-z0-9 _.-]{0,79}$/.test(part)||/[. ]$/.test(part)||
      /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/.test(part)))return '';
    return name;
  }
  // Valve HL SDK public/keydefs.h: K_MWHEELUP = 240, K_MWHEELDOWN = 239.
  // Accept only a complete ASCII duck command. Never infer a key from a bind.
  function duckEdge(bytes,p){
    if(bytes[p]!==43&&bytes[p]!==45)return null;
    let n=p;
    while(n<p+64&&bytes[n])n++;
    const cmd=String.fromCharCode(...bytes.subarray(p,n));
    if(!/^[+-]duck\b/i.test(cmd))return null;
    const match=/^([+-])duck(?:[ \t]+(240|MWHEELUP))?[ \t\r\n]*$/i.exec(cmd);
    return match?{down:match[1]==='+',source:match[2]?'wheelUp':'unkeyed'}:{source:'other'};
  }
  const lut=Uint32Array.from({length:256},(_,x)=>{
    for(let i=0;i<8;i++) x=(x>>>1)^((x&1)?0xedb88320:0);
    return x>>>0;
  });
  function view(bytes) {
    if(bytes instanceof ArrayBuffer) bytes=new Uint8Array(bytes);
    if(!(bytes instanceof Uint8Array)) fail('请提供 DEM 或 BSP 文件的二进制数据。');
    return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  }
  // GoldSrc hashes the fifteen BSP lumps in index order, leaving out the
  // entity text (lump zero). The header stores the unfinalized accumulator.
  function bspCRC(bytes) {
    const d=view(bytes);
    if(d.byteLength<124 || d.getInt32(0,true)!==30) fail('需要 GoldSrc BSP v30 地图。');
    const data=new Uint8Array(d.buffer,d.byteOffset,d.byteLength);
    let hash=0xffffffff,total=0;
    for(let i=1;i<15;i++){
      const start=d.getUint32(4+i*8,true),size=d.getUint32(8+i*8,true);
      if(!size) continue;
      total+=size;
      if(start<124 || start+size>data.length || total>data.length) fail('BSP 数据段越界，无法核对地图版本。');
      for(let j=start;j<start+size;j++) hash=(hash>>>8)^lut[(hash^data[j])&255];
    }
    return hash>>>0;
  }
  // Read the optional protocol-48 signon list, at a known type-0 packet
  // boundary only. Never infer resource IDs from map-specific ordering or
  // search arbitrarily through the payload. No resource path leaves this code.
  // Layout: talent demo-structure.md, NetworkMessages and SVC_RESOURCELIST.
  function viewResources(bytes,start,end){
    const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let p=start;
    for(let k=0;k<256&&p+9<=end;k++){
      const kind=bytes[p];p+=9;
      if(kind===2)continue;
      if(kind!==0||p+PACKET>end)return null;
      const len=d.getUint32(p+464,true);p+=PACKET;
      if(p+len>end)return null;
      const stop=p+len;
      // SVC_RESOURCEREQUEST carries two 32-bit fields.
      let q=bytes[p]===45?p+9:p;
      if(q+3<=stop&&bytes[q]===43){
        let bit=(q+1)*8;
        const read=n=>{
          if(bit+n>stop*8)throw Error('short list');
          let v=0;
          for(let j=0;j<n;j++,bit++)v|=((bytes[bit>>>3]>>>(bit&7))&1)<<j;
          return v;
        };
        try{
          const count=read(12);
          let model=0,action=0;
          const models=new Set(),events=new Set();
          for(let j=0;j<count;j++){
            const type=read(4);
            let name='',c;
            while((c=read(8))){
              if(name.length>=255)return null;
              name+=String.fromCharCode(c);
            }
            const index=read(12);bit+=24;
            if(read(3)&4)bit+=128;
            if(read(1))bit+=256;
            if(bit>stop*8)return null;
            if(type!==2&&type!==5)continue;
            const keys=type===2?models:events;
            if(keys.has(index))return null;
            keys.add(index);
            name=name.toLowerCase().replaceAll('\\','/');
            if(type===2&&name==='models/v_usp.mdl'){
              if(model)return null;
              model=index;
            }
            if(type===5&&name==='events/usp.sc'){
              if(action)return null;
              action=index;
            }
          }
          return model?{model,action}:null;
        }catch{return null}
      }
      p=stop;
    }
    return null;
  }
  function parse(bytes) {
    const d=view(bytes),size=d.byteLength;
    const i=p=>d.getInt32(p,true),u=p=>d.getUint32(p,true),f=p=>d.getFloat32(p,true);
    const data=new Uint8Array(d.buffer,d.byteOffset,size);
    const text=(start,length)=>{
      let end=start;
      while(end<start+length && data[end]) end++;
      const chars=data.subarray(start,end);
      let s;
      try{s=new TextDecoder('utf-8',{fatal:true}).decode(chars)}
      catch{try{s=new TextDecoder('gb18030').decode(chars)}catch{s=new TextDecoder().decode(chars)}}
      return s.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim();
    };
    const magic=text(0,Math.min(size,8));
    if(/^HL2DEMO|^PBDEMS2|^HLDEMO2|^GMODEMO/.test(magic)) fail('这是 Source 或 Source 2 录像。请打开 CS 1.6 的 GoldSrc 第一人称 DEM。');
    if(magic!=='HLDEMO'||data[6]!==0) fail('文件头不符，无法识别为 GoldSrc DEM 录像。');
    if(size<HEADER) fail('DEM 文件头不完整，请重新复制录像。');
    const protocol=u(8),network=u(12),mapCRC=u(536),directory=u(540);
    if(protocol!==5) fail('暂不支持 DEM 协议 '+protocol+'。请使用协议 5 的 GoldSrc 个人视角录像。');
    const basename=s=>s.split(/[\\/]/).pop().trim();
    const map=basename(text(16,260)).replace(/\.bsp$/i,''),game=basename(text(276,260));
    if(!map||map==='.'||map==='..'||/[:*?"<>|]/.test(map)) fail('DEM 中的地图名称无效。');
    const warnings=[],frames=[],sounds=[],viewEvents=[];
    let resourceTable=null,viewLimit=false,viewModelKnown=false;
    let audioLimit=false;
    if(network!==48) warnings.push('网络协议 '+network+' 的录像仅尝试读取标准协议 5 视角数据。');
    if(game.toLowerCase()!=='cstrike') warnings.push('此录像的游戏目录并非 cstrike，部分移动参数可能有差异。');
    let samples=0,empty=0,duplicates=0,sections=0,records=0,duration=0;
    const sectionsToRead=[];
    if(directory){
      if(directory<HEADER || directory+4>size) fail('DEM 目录位置越界，文件可能已截断。');
      const count=u(directory);
      if(!count||count>1024||directory+4+count*ENTRY>size) fail('DEM 分段目录不完整或数量无效。');
      let last=HEADER;
      for(let n=0;n<count;n++){
        const row=directory+4+n*ENTRY,kind=i(row),start=u(row+84),len=u(row+88);
        if(!len)continue;
        if(start<last||start+len>directory) fail('DEM 分段重叠或超出文件范围。');
        last=start+len;
        // LOADING contains signon snapshots, often on the previous engine clock.
        if(kind===0&&count>1){
          if(network===48&&game.toLowerCase()==='cstrike')resourceTable=viewResources(data,start,last);
          continue;
        }
        sectionsToRead.push({start,end:last,resources:resourceTable});
      }
    }else{
      // A stream without a directory can be walked at known frame boundaries
      // only. Never scan ahead within message payloads to guess a frame start.
      sectionsToRead.push({start:HEADER,end:size});
      warnings.push('录像缺少尾部目录，已顺序读取完整记录。');
    }
    function section(start,end,resources) {
      let p=start,fov=90,ended=false,firstTime=NaN,lastTime=-Infinity,base=0,stop=NaN;
      let press=null,pulse=null,ambiguous=false;
      const pending=[];
      // The event often precedes the view sample with the same timestamp.
      // Match after deduplicating the packets, never to the previous model.
      function queueView(event){
        if(pending.length+viewEvents.length>=80000)viewLimit=true;
        else pending.push(event);
      }
      const check=n=>{if(p+n>end)fail('DEM 记录不完整，偏移 '+p+'。请检查文件是否被截断。')};
      const before=frames.length,soundStart=sounds.length;
      while(p<end){
        if(++records>6500000)fail('录像记录过多，请分段打开。');
        check(9);
        const kind=data[p],time=f(p+1),number=u(p+5);p+=9;
        if(kind===5){ended=true;stop=time;break}
        switch(kind){
          case 0: case 1: {
            check(PACKET);
            const length=u(p+464);
            check(PACKET+length);
            if(kind===1){
              if(++samples>MAX_SAMPLES)fail('录像超过 60 万个视角样本，请分段查看。');
              // Four-byte timestamp, then ref_params_t, followed by usercmd_t.
              // vieworg includes camera bob. simorg is the player's hull center.
              const x=f(p+4),y=f(p+8),z=f(p+12),pitch=f(p+16),yaw=f(p+20),roll=f(p+24);
              const vx=f(p+92),vy=f(p+96),vz=f(p+100),ox=f(p+104),oy=f(p+108),oz=f(p+112);
              const ground=i(p+84),viewHeight=f(p+124),buttons=d.getUint16(p+266,true);
              if(!Number.isFinite(time)||Math.abs(time)>1e7 ||
                 ![x,y,z,pitch,yaw,roll,vx,vy,vz,ox,oy,oz,viewHeight].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e6))
                fail('DEM 含无效的时间、坐标或视角，帧号 '+number+'。');
              // HLTV frequently has an all-zero recorder block despite many
              // non-empty server packets. Do not display it as a stationary run.
              if(x===0&&y===0&&z===0&&pitch===0&&yaw===0&&roll===0&&
                 ox===0&&oy===0&&oz===0&&vx===0&&vy===0&&vz===0&&!buttons&&!viewHeight){
                empty++;pulse=press=null;ambiguous=false;p+=PACKET+length;continue;
              }
              if(!Number.isFinite(firstTime)){
                firstTime=time;
                if(frames.length){
                  const last=frames[frames.length-1].t;
                  base=Math.max(duration,last+.001);
                }
              }
              if(time<lastTime) fail('DEM 分段内时间倒退，无法确定播放顺序。');
              const t=base+(time-firstTime);
              if(t>MAX_SPAN)fail('录像时间范围超过 24 小时，或时间戳异常。');
              const frame={t,x,y,z,pitch,yaw,roll,buttons,vx,vy,vz,ground,onground:ground>0,
                ox,oy,oz,viewHeight,fov,number,section:sections};
              if(resources){
                const viewIndex=i(p+432),localIndex=i(p+180);
                frame.viewModel=viewIndex===resources.model?'v_usp':'';
                if(localIndex>=1&&localIndex<=32)frame.viewEntity=localIndex;
              }
              if(!ambiguous&&pulse&&pulse.number===number&&pulse.time===time)frame.duckPulse=pulse.source;
              pulse=press=null;ambiguous=false;
              if(time===lastTime){frames[frames.length-1]=frame;duplicates++}
              else frames.push(frame);
              lastTime=time;
            }
            p+=PACKET+length;
            break;
          }
          case 2:break;
          case 3:{
            check(64);
            const edge=duckEdge(data,p);
            if(edge){
              if(edge.source==='other'||pulse||edge.down&&press)ambiguous=true;
              else if(edge.down)press={time,number,source:edge.source};
              else{
                if(press&&press.time===time&&press.number===number&&press.source===edge.source)
                  pulse=press;
                else ambiguous=true;
                press=null;
              }
            }
            p+=64;break;
          }
          case 4:{
            check(32);
            const v=f(p+28);fov=v>=1&&v<=179?v:90;p+=32;break;
          }
          case 6:{
            check(84);
            // Only the local animation cue is retained; never evaluate scripts.
            if(resources?.action&&i(p+4)===resources.action&&Number.isFinite(time)&&i(p+16)>0&&i(p+16)<=32)
              queueView({time,number,entity:i(p+16),sequence:null});
            p+=84;break;
          }
          case 7:{
            check(8);
            if(resources&&Number.isFinite(time)&&i(p)>=0&&i(p)<16)
              queueView({time,number,sequence:i(p)});
            p+=8;break;
          }
          case 8:{
            check(8);
            const len=u(p+4),tail=p+8+len;check(24+len);
            // CS 1.6 POV files store gain first, then attenuation (typically
            // ATTN_NORM = .8). Some protocol notes label these in reverse.
            const volume=f(tail),attenuation=f(tail+4),flags=i(tail+8),pitch=i(tail+12);
            if(len>0&&len<=241&&Number.isFinite(time)&&Number.isFinite(volume)&&
               Number.isFinite(attenuation)&&volume>=0&&pitch>=0&&pitch<=255){
              if(sounds.length>=80000)audioLimit=true;
              else{
                const z=data[tail-1]===0?tail-1:tail;
                const name=soundName(String.fromCharCode(...data.subarray(p+8,z)));
                if(name)sounds.push({t:time,name,volume:Math.min(1,volume),attenuation,
                  flags,pitch:pitch||100,channel:i(p)});
              }
            }
            p=tail+16;break;
          }
          case 9:{check(4);const n=4+u(p);check(n);p+=n;break}
          default:fail('不支持的 DEM 记录类型 '+kind+'，偏移 '+(p-9)+'。');
        }
      }
      if(frames.length>before){
        if(resources)viewModelKnown=true;
        sections++;
        duration=frames[frames.length-1].t;
        // Keep the tail only if the end marker is on the same clock as the POV.
        if(Number.isFinite(stop)&&stop>lastTime&&stop-lastTime<=1)duration+=stop-lastTime;
        if(!ended)warnings.push('录像结尾缺少结束标记，末尾播放时间以最后一个完整样本为准。');
        let write=soundStart;
        for(let k=soundStart;k<sounds.length;k++){
          const event=sounds[k],t=base+(event.t-firstTime);
          if(t>=base-.0001&&t<=duration+.0001){
            event.t=Math.max(base,Math.min(duration,t));
            sounds[write++]=event;
          }
        }
        sounds.length=write;
        for(const event of pending){
          const t=base+(event.time-firstTime);
          if(t<base-.0001||t>duration+.0001)continue;
          let lo=before,hi=frames.length;
          while(lo<hi){
            const m=(lo+hi)>>>1;
            if(frames[m].t<t)lo=m+1;else hi=m;
          }
          const frame=frames[lo];
          if(!frame||frame.t!==t||frame.number!==event.number||frame.viewModel!=='v_usp'||
             (event.entity&&event.entity!==frame.viewEntity))continue;
          viewEvents.push({t,sequence:event.sequence,model:frame.viewModel,section:frame.section});
        }
      }else sounds.length=soundStart;
      return p;
    }
    for(const {start,end,resources} of sectionsToRead){
      let next=section(start,end,resources);
      if(!directory){
        while(next<end){
          if(sections>1024)fail('DEM 分段过多。');
          next=section(next,end);
        }
      }
    }
    if(!frames.length&&empty)fail('缺少本机第一人称视角，可能是 HLTV 录像。当前版本只支持 POV 个人录像。');
    if(frames.length<2)fail('找不到足够的第一人称记录。请检查是否为完整的 POV 录像。');
    if(sections>1)warnings.push('已按录制顺序连接 '+sections+' 个回放片段。');
    if(empty)warnings.push('已跳过 '+empty+' 个空视角记录。');
    if(audioLimit)warnings.push('声音事件过多，已限制为前 8 万条。');
    if(viewLimit)warnings.push('第一人称动作事件过多，已限制为前 8 万条。');
    viewEvents.sort((a,b)=>a.t-b.t);
    sounds.sort((a,b)=>a.t-b.t);
    return {map,game,protocol,network,mapCRC,duration,frames,sounds,viewEvents,viewModelKnown,warnings,sections,duplicates};
  }
  const api=Object.freeze({parse,bspCRC,soundName});
  root.Dem=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
