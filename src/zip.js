// Read-only inspection of local GoldSrc maps and standard ZIPs.
// No filesystem paths are opened and archive entries never become scripts.
const UKDArchive=(()=>{
'use strict';
const MiB=1048576,ZIP_LIMIT=300000000,ENTRY_LIMIT=256*MiB,SELECT_LIMIT=192*MiB;
const fail=m=>{throw Error(m)};
const checkSignal=s=>{if(s?.aborted)throw new DOMException('操作已取消。','AbortError')};
const td=new TextDecoder('utf-8'),strict=new TextDecoder('utf-8',{fatal:true});
const base=p=>p.split('/').pop(),norm=p=>p.replace(/\\/g,'/').replace(/^\.\//,'').replace(/\/{2,}/g,'/'),low=p=>norm(p).toLowerCase(),num=v=>parseFloat(v)||0;
const count=(a,fn)=>a.reduce((n,x)=>n+Number(!!fn(x)),0),uniq=a=>[...new Set(a)],freq=a=>{let m=new Map();for(let v of a)m.set(v,(m.get(v)||0)+1);return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
const lut=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function pathOf(bytes,flag){
 let name;try{name=strict.decode(bytes)}catch{
   if(flag&2048)fail('ZIP 的 UTF-8 路径编码无效。');
   try{name=new TextDecoder('gb18030',{fatal:true}).decode(bytes)}catch{fail('无法识别 ZIP 中的文件名编码，请重新压缩为 UTF-8。')}
 }
 const p=norm(name).normalize('NFC');
 if(!p||p.length>1024||/^(?:\/|[a-z]:)|[:\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|(?:^|\/)\.{1,2}(?:\/|$)|[. ](?:\/|$)/i.test(p))fail('ZIP 中含绝对路径、上级目录或无效文件名。');
 return p
}
function openZip(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<22)fail('文件过短，无法读取 ZIP。');
 if(bytes.length>ZIP_LIMIT)fail('ZIP 超过 300 MB，请精简地图包。');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),uint=i=>v.getUint32(i,true),short=i=>v.getUint16(i,true);
 let end=bytes.length-22,min=Math.max(0,bytes.length-65557);
 while(end>=min&&(uint(end)!==0x06054b50||end+22+short(end+20)!==bytes.length))end--;
 if(end<min)fail('未找到完整 ZIP 目录，请检查压缩包是否损坏。');
 let n=short(end+10),ptr=uint(end+16),cdSize=uint(end+12);
 if(n===65535||ptr===0xffffffff||cdSize===0xffffffff||short(end+4)||short(end+6)||short(end+8)!==n||n>15000)fail('不支持 ZIP64、分卷或超过 15000 个条目的压缩包。');
 if(ptr+cdSize!==end)fail('ZIP 中央目录的边界无效。');
 const files=[],entries=new Set(),used=new Set(),spans=[],cd=ptr;
 let total=0;
 for(let i=0;i<n;i++){
   if(ptr+46>end||uint(ptr)!==0x02014b50)fail('ZIP 中央目录结构损坏。');
   const len=short(ptr+28),next=ptr+46+len+short(ptr+30)+short(ptr+32),flags=short(ptr+8);
   if(!len||len>4096||next>end||short(ptr+34))fail('ZIP 条目信息无效或文件名过长。');
   if(flags&0x2041)fail('压缩包包含加密条目，请先取消密码保护。');
   if(((uint(ptr+38)>>>16)&0xf000)===0xa000)fail('不读取带符号链接的 ZIP。');
   const p=pathOf(bytes.subarray(ptr+46,ptr+46+len),flags),id=low(p);
   if(used.has(id)&&!p.endsWith('/'))fail('ZIP 中存在重名文件，请先整理重复路径。');
   used.add(id);
   const f={p,flag:flags,method:short(ptr+10),size:uint(ptr+24),compressed:uint(ptr+20),offset:uint(ptr+42),crc:uint(ptr+16)};
   const h=f.offset;
   if(h+30>cd||uint(h)!==0x04034b50||short(h+6)!==flags||short(h+8)!==f.method||short(h+26)!==len)fail('ZIP 中央目录与本地文件头不匹配。');
   f.start=h+30+len+short(h+28);
   if(f.start+f.compressed>cd||f.size===0xffffffff)fail('ZIP 文件长度异常或不支持 ZIP64。');
   if(!(flags&8)&&(uint(h+14)!==f.crc||uint(h+18)!==f.compressed||uint(h+22)!==f.size))fail('ZIP 文件头与目录中的长度或校验值不一致。');
   for(let j=0;j<len;j++)if(bytes[h+30+j]!==bytes[ptr+46+j])fail('ZIP 中出现不一致的文件路径。');
   if(f.method===0&&f.size!==f.compressed)fail('ZIP 未压缩条目的长度不一致。');
   total+=f.size;if(total>1024*MiB)fail('ZIP 声明的解压总量超过 1 GiB，请精简后重试。');
   spans.push([h,f.start+f.compressed]);
   if(!p.endsWith('/')&&!/(^|\/)(__MACOSX|\.DS_Store|\._[^/]*)($|\/)/i.test(p)){
    entries.add(f);files.push(Object.freeze(f))
   }
   ptr=next
 }
 if(ptr!==end)fail('ZIP 条目数与目录记录不符。');
 spans.sort((a,b)=>a[0]-b[0]);for(let i=1;i<spans.length;i++)if(spans[i][0]<spans[i-1][1])fail('ZIP 中存在相互重叠的数据。');
 async function read(f,limit=ENTRY_LIMIT,signal){
   checkSignal(signal);
   if(!entries.has(f))fail('无法识别所选 ZIP 条目。');
   if(f.size>Math.min(limit,ENTRY_LIMIT))fail(base(f.p)+' 超过读取上限，请缩小文件。');
   const raw=bytes.subarray(f.start,f.start+f.compressed);
   let data=raw;
   if(f.method===8){
     if(typeof DecompressionStream==='undefined')fail('当前环境不支持 ZIP 解压。请先解压，再单独打开文件。');
     let reader;
     try{reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()}
     catch{fail('当前环境不支持此压缩格式。请先解压，再单独打开文件。')}
     data=new Uint8Array(f.size);let pos=0;
     const stop=()=>reader.cancel().catch(()=>{});
     signal?.addEventListener('abort',stop,{once:true});
     try{
       while(true){
         const {value,done}=await reader.read();checkSignal(signal);if(done)break;
         if(pos+value.length>data.length){stop();fail('解压数据超出条目声明长度。')}
         data.set(value,pos);pos+=value.length
       }
     }catch(e){checkSignal(signal);fail('解压失败，请检查 '+base(f.p)+' 是否损坏。')}
     finally{signal?.removeEventListener('abort',stop);reader.releaseLock()}
     if(pos!==f.size)fail('解压数据长度不一致。')
   }else if(f.method!==0)fail('所选条目的压缩方式不受支持，仅支持 Store 和 Deflate。');
   let crc=0xffffffff;
   for(let pos=0;pos<data.length;){
     const next=Math.min(data.length,pos+4*MiB);
     for(;pos<next;pos++)crc=lut[(crc^data[pos])&255]^(crc>>>8);
     if(pos<data.length){await new Promise(resolve=>setTimeout(resolve,0));checkSignal(signal)}
   }
   checkSignal(signal);
   if(((crc^0xffffffff)>>>0)!==f.crc)fail('CRC 校验失败，请重新下载或压缩 '+base(f.p)+'。');
   return data
 }
 return {files:Object.freeze(files),read,size:bytes.length}
}
return {openZip}
})();
if(typeof module!=="undefined")module.exports=UKDArchive;
