'use strict';
// Exercise the production WebView2 adapter in an isolated renderer. Native
// dialog paths are deliberately absent from both the IPC and fetch stubs.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../src/desktop.js'), 'utf8');
const MiB = 2 ** 20;
function renderer(context) {
  vm.runInNewContext(source, context, { filename: 'desktop.js' });
  return context.nativeUKD;
}

(async () => {
  const events = new Map(), calls = [], chunks = [], entries = new Map();
  let seq = 0, full = false, dropRegistered = false, saveMode = '', prefsActive = 0;
  let downloadMode = '';
  function ticket(bytes) {
    const key = (++seq).toString(16).padStart(36, '0');
    entries.set(key, { bytes, cursor: 0 });
    return { key, length: bytes.length };
  }
  const main = Buffer.alloc(8 * MiB + 137, 0x96);
  main[4 * MiB] = 0x44;
  main[8 * MiB] = 0x82;
  const file = (name, text) => ({name, bytes:ticket(Buffer.from(text))});
  const runtime = {
    WindowIsFullscreen: async () => full,
    WindowFullscreen() { full = true; },
    WindowUnfullscreen() { full = false; },
    CanResolveFilePaths: () => true,
    OnFileDrop(handler, targetOnly) {
      assert.equal(typeof handler,'function'); assert.equal(targetOnly,false);
      dropRegistered = true;
    },
    EventsOn(name, cb) { events.set(name, cb); }
  };
  const context = {runtime, go:{main:{Desktop:{
    async Call(op, json) {
      const q=JSON.parse(json);
      calls.push({op, ...q});
      switch(op) {
        case 'start': return { version:'0.7', files:[{name:'主路线.dem', bytes:ticket(main)}], warning:'' };
        case 'pick':
          if (q.kind === 'map') return null;
          if (q.kind === 'invalid') return [{name:'bad.dem', bytes:{key:'../bad',length:5}}];
          if (q.kind === 'huge') return [{name:'bad.zip', bytes:{key:'1'.repeat(36),length:300000001}}];
          return [file('test.dem','demo')];
        case 'drop': assert.deepEqual(q,{key:'drop-ticket'}); return [file('other.dem','drop')];
        case 'models': return [{id:'urban',name:'urban'}];
        case 'player': return [{...file(q.name+'.mdl','model'),textureBytes:ticket(Buffer.from('texture'))}];
        case 'appearance': return [file('viewBytes','view'),file('propBytes','prop')];
        case 'sceneFiles': case 'sounds': return q.names.map(name=>file(name,name));
        case 'chooseDir': return '本地游戏';
        case 'lookup': return (q.names || [q.name+'.bsp']).map(name=>file(name,name));
        case 'savePreferences':
          assert.equal(++prefsActive,1);
          await new Promise(resolve=>setImmediate(resolve));
          prefsActive--;
          if (q.data.theme==='invalid') throw '设置无效';
          return q.data;
        case 'save': return saveMode==='skip' ? '' : 'export-ticket';
        case 'write':
          assert.equal(q.key,'export-ticket');
          assert.ok(q.text.length<=256*1024);
          assert.equal(q.text,Buffer.from(q.text,'utf8').toString('utf8'),'split surrogate pair');
          if(saveMode==='fail') throw '写入失败';
          return q.last ? '分段.csv' : '';
        case 'cancel': assert.equal(q.key,'export-ticket');return null;
        default: assert.fail('Unexpected operation '+op);
      }
    }
  }}}, async fetch(url, options) {
    assert.equal(options.cache,'no-store'); assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
    const m = /^\/_ukd\/([a-f0-9]{36})\?at=(\d+)$/.exec(url);
    assert.ok(m);
    const row = entries.get(m[1]);
    assert.equal(Number(m[2]),row.cursor);
    chunks.push(row.cursor);
    const part = row.bytes.subarray(row.cursor, row.cursor + 4*MiB);
    row.cursor += part.length;
    if(row.cursor===row.bytes.length)entries.delete(m[1]);
    return {
      ok:downloadMode!=='fail',
      arrayBuffer:async()=>Uint8Array.from(downloadMode==='short'?part.subarray(1):part).buffer
    };
  }};
  const api = renderer(context), text = bytes=>Buffer.from(bytes).toString('utf8');
  assert.ok(Object.isFrozen(api));
  const state = await api.start();
  assert.equal(state.version,'0.7');
  assert.deepEqual(chunks,[0,4*MiB,8*MiB]);
  assert.equal(state.files[0].name,'主路线.dem');
  assert.ok(Buffer.from(state.files[0].bytes).equals(main));
  assert.equal((await api.pick('map')).length,0);
  assert.equal(text((await api.pick('demo'))[0].bytes),'demo');
  const seen = chunks.length;
  await assert.rejects(api.pick('invalid'),/索引无效/);
  await assert.rejects(api.pick('huge'),/索引无效/);
  assert.equal(chunks.length,seen);
  downloadMode='short';await assert.rejects(api.pick('demo'),/大小/);
  downloadMode='fail';await assert.rejects(api.pick('demo'),/中断/);
  downloadMode='';
  assert.equal(await api.chooseDir(),'本地游戏');
  assert.equal((await api.lookup('kz_a'))[0].name,'kz_a.bsp');
  assert.deepEqual(calls.at(-1),{op:'lookup',name:'kz_a',names:null});
  assert.equal((await api.lookup('kz_a',['wall.wad']))[0].name,'wall.wad');
  assert.equal((await api.models())[0].id,'urban');
  const player = await api.player('urban');
  assert.equal(text(player.bytes),'model');assert.equal(text(player.textureBytes),'texture');
  const appearance = await api.appearance();
  assert.equal(text(appearance.viewBytes),'view');assert.equal(text(appearance.propBytes),'prop');
  assert.equal(text((await api.sceneFiles(['gfx/env/testup.tga']))[0].bytes),'gfx/env/testup.tga');
  assert.equal(text((await api.sounds(['player/step.wav']))[0].bytes),'player/step.wav');
  await api.fullscreen(); assert.equal(full,true);await api.fullscreen();assert.equal(full,false);
  let load;
  api.nativeDrop(task=>{load=task;});
  assert.ok(dropRegistered);
  events.get('ukd:drop-ready')('drop-ticket');
  assert.equal(calls.some(v=>v.op==='drop'),false);
  assert.equal(text((await load())[0].bytes),'drop');
  assert.equal(entries.size,0);

  const invalid=api.savePreferences({theme:'invalid'}), green=api.savePreferences({theme:'green'});
  await assert.rejects(invalid,/设置无效/);assert.equal((await green).theme,'green');
  const report='测'.repeat(256*1024-1)+'🚀'+('中文,1.23\r\n').repeat(46000);
  assert.equal(await api.save('csv','分段.csv',report),'分段.csv');
  const writes=calls.filter(v=>v.op==='write');
  assert.ok(writes.length>=3);
  assert.equal(writes.map(v=>v.text).join(''),report);
  assert.equal(writes.filter(v=>v.last).length,1); assert.equal(writes.at(-1).last,true);
  saveMode='skip'; assert.equal(await api.save('csv','分段.csv','x'),null);
  saveMode='fail'; await assert.rejects(api.save('project','copy.uks.json','{}'),/写入失败/);
  assert.equal(calls.at(-1).op,'cancel');
  const before=calls.length;
  await assert.rejects(api.save('csv','empty.csv',''),/为空/);assert.equal(calls.length,before);

  const fallback=renderer({...context,nativeUKD:null,runtime:{...runtime,CanResolveFilePaths:()=>false}});
  assert.equal(fallback.nativeDrop,undefined);
  const dropped={name:'slide.DEM',size:3,arrayBuffer:async()=>Uint8Array.of(65,66,67).buffer};
  assert.equal(text((await fallback.drop([dropped]))[0].bytes),'ABC');
  for (const bad of [{name:'fake.exe'},{size:0},{size:256*MiB+1},{name:'bad.wav',size:16*MiB+1}]) {
    await assert.rejects(fallback.drop([{...dropped,...bad}]),/不支持/);
  }
  await assert.rejects(fallback.drop(Array(33).fill(dropped)),/32/);
  await assert.rejects(fallback.drop(Array(2).fill({...dropped,size:200*MiB})),/384/);
  assert.equal(renderer({nativeUKD:api}),api);
  let warning;
  renderer({location:{hostname:'wails.localhost'},document:{
    body:{append(o){warning=o.textContent;}},
    createElement(){return {setAttribute(){},style:{}};}
  }});
  assert.match(warning,/WebView2/);
  console.log('WebView2 adapter passed: chunk reassembly, drag/drop, media, settings queue, UTF-8 CSV/UKS export, fallback and errors');
})().catch(e=>{console.error(e);process.exitCode=1});
