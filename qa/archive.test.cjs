// Test ZIP ingestion with in-memory fixtures only. No extraction directory or network access.
'use strict';
const assert=require('node:assert/strict');
const zlib=require('node:zlib');
globalThis.UKDArchive=require('../src/zip.js');
const {catalog,materialize,merge,modelRows,soundRows}=require('../src/inputs.js');
const {openZip}=globalThis.UKDArchive;
const MiB=1048576;
const text=b=>Buffer.from(b).toString('utf8');
function zip(entries){
  const local=[],central=[];let at=0;
  for(const [name,body,mode=0,reported,flags=0x800] of entries){
    const n=Buffer.from(name),raw=Buffer.from(body);
    const data=mode===8?zlib.deflateRawSync(raw):raw;
    const h=Buffer.alloc(30),d=Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);
    h.writeUInt16LE(flags,6);h.writeUInt16LE(mode,8);
    h.writeUInt32LE(zlib.crc32(raw),14);h.writeUInt32LE(data.length,18);
    h.writeUInt32LE(reported??raw.length,22);h.writeUInt16LE(n.length,26);
    d.writeUInt32LE(0x02014b50);d.writeUInt16LE(20,4);h.copy(d,6,4,30);
    d.writeUInt32LE(at,42);
    local.push(h,n,data);central.push(d,n);at+=h.length+n.length+data.length;
  }
  const end=Buffer.alloc(22),dir=Buffer.concat(central);end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);
  end.writeUInt32LE(dir.length,12);end.writeUInt32LE(at,16);
  return Buffer.concat([...local,dir,end]);
}
const archive=bytes=>[{name:'runs.ZIP',bytes}];
(async()=>{
  const all=[
    ['maps/ukd_tideway.BSP','map'],['中文/首轮.dem','run A'],['中文/次轮.DEM','run B',8],
    ['x\\liDu.WaD','rock',8],['__MACOSX/._demo.dem','hidden'],['readme.txt','text'],['nested.zip','skip']
  ];
  const sample=zip(all);
  const list=await catalog(archive(sample));
  assert.deepEqual(list.map(v=>v.name),['ukd_tideway.BSP','首轮.dem','次轮.DEM','liDu.WaD']);
  assert.deepEqual(list.map(v=>v.kind),['bsp','dem','dem','wad']);
  assert.equal(list[1].label,'中文/首轮.dem');assert.equal(list[3].label,'x/liDu.WaD');
  assert.equal(text(await list[0].read()),'map');
  assert.equal(text(await list[1].read()),'run A');
  // Earlier Node releases can lack deflate-raw streams. The target Electron has them.
  let rawStreams=true;try{new DecompressionStream('deflate-raw')}catch{rawStreams=false}
  if(rawStreams){
    assert.equal(text(await list[2].read()),'run B');
    const bank=await materialize([list[3]]);
    assert.equal(text(bank[0].bytes),'rock');
    const replacement={name:'LIDU.wad',bytes:Buffer.from('new')};
    assert.deepEqual(merge(bank,[replacement]),[replacement]);
    assert.deepEqual(merge([replacement],bank),bank);
  }else{
    await assert.rejects(list[2].read(),/解压|压缩格式/);
  }
  const duplicate=await catalog(archive(zip([['a/first.dem','a'],['b/first.dem','b']])));
  assert.equal(duplicate.length,2);assert.notEqual(duplicate[0].label,duplicate[1].label);
  const plain=await catalog([{name:'abc.dem',bytes:Buffer.from('standalone')}]);
  assert.equal(text(await plain[0].read()),'standalone');
  const media=await catalog(archive(zip([
    ['cstrike/models/player/test/test.mdl',Buffer.alloc(244)],
    ['cstrike/models/player/test/testT.MDL','skin'],
    ['cstrike/models/scenery/tree.mdl','tree'],
    ['different/testT.mdl','wrong'],
    ['valve/SOUND/PLAYER/PL_STEP1.WAV','step'],
    ['sound/other/pl_step1.wav','wrong'],
    ['sound/player/pl_step2.wav','unrequested'],
    ['sound/player/pl_step3.wav','big',8,16*MiB+1]
  ])));
  const longWave=await catalog(archive(zip([['sound/ambient/water.wav',Buffer.alloc(5*MiB)]])));
  assert.equal((await soundRows(longWave,['ambient/water.wav']))[0].bytes.byteLength,5*MiB);
  const players=modelRows(media);assert.deepEqual(players.map(x=>x.name),['test.mdl']);
  assert.equal(text((await players[0].load()).textureBytes),'skin');
  const clips=await soundRows(media,['player/pl_step1.wav','player/pl_step3.wav']);
  assert.deepEqual(clips.map(x=>[x.name,text(x.bytes)]),[['player/pl_step1.wav','step']]);
  await assert.rejects(catalog(archive(zip([['again.zip','inside'],['other.txt','note']]))),/没有找到/);
  assert.throws(()=>openZip(zip([['../demo.dem','move']])),/上级目录/);
  assert.throws(()=>openZip(zip([['A.dem','same'],['a.DEM','same']])),/重名文件/);
  assert.throws(()=>openZip(zip([['a.dem','protected',0,undefined,1]])),/加密/);
  assert.throws(()=>openZip(sample.subarray(0,sample.length-1)),/完整 ZIP/);
  const data=zip([['r.dem','data']]),f=openZip(data).files[0];data[f.start]^=1;
  const corrupt=await catalog(archive(data));await assert.rejects(corrupt[0].read(),/CRC/);
  const badMode=await catalog(archive(zip([['r.dem','unsupported',14]])));
  await assert.rejects(badMode[0].read(),/压缩方式/);
  const large=await catalog(archive(zip([['huge.dem','a',8,256*MiB+1],['huge.wad','b',8,64*MiB+1]])));
  for(const row of large)await assert.rejects(row.read(),/读取上限/);
  const wadRows=Array.from({length:33},(_,i)=>({name:i+'.wad',size:1,bytes:Buffer.alloc(1)}));
  await assert.rejects(materialize(wadRows),/32/);assert.throws(()=>merge(wadRows),/WAD/);
  await assert.rejects(materialize([{size:192*MiB+1}]),/192/);
  assert.throws(()=>merge([{name:'too.wad',bytes:{byteLength:192*MiB+1}}]),/WAD/);
  const z=openZip(sample);await assert.rejects(z.read(z.files[0],128*MiB,AbortSignal.abort()),e=>e.name==='AbortError');
  console.log('ZIP 读取通过 · 独立录像、中文路径、多 DEM、贴图合并、CRC、大小限制、取消'+(rawStreams?'、Deflate 解压':'（本机 Node 无 deflate-raw，已检查回退提示）'));
})().catch(err=>{console.error(err);process.exitCode=1});
