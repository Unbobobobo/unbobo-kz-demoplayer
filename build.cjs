// No npm packages or platform SDK needed. The Windows runtime is pinned in packager/main.go.
'use strict';
const {spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {productName,version,main}=require('./src/package.json');
const root=__dirname;
process.chdir(root);
const [major,minor]=process.versions.node.split('.').map(Number);
assert(major>22||major===22&&minor>=2,'Node.js 22.2 or newer is required.');
assert(process.argv.slice(2).every(arg=>arg==='--public'),'Use node build.cjs [--public]');
const publicBuild=process.argv.includes('--public');
assert.equal(productName,'Unbobo KZ Demoplayer');
assert.match(version,/^\d+\.\d+$/);
assert.equal(main,'main.cjs');
const host={...process.env,GOWORK:'off',CGO_ENABLED:'0',GOENV:'off',GOTOOLCHAIN:'local'};
for(const k of Object.keys(host)){
 if(/_API_KEY$|^UK[DS]_|^ELECTRON_|^(GOOS|GOARCH|GOFLAGS|GOAMD64|GOEXPERIMENT|NODE_OPTIONS|NODE_PATH)$/i.test(k))delete host[k];
}
const win={...host,GOOS:'windows',GOARCH:'amd64',GOAMD64:'v1'};
const run=(executable,args,env=host,cwd=root)=>{
 const proc=spawnSync(executable,args,{cwd,env,stdio:'inherit',shell:false});
 if(proc.error)throw proc.error;
 if(proc.status!==0)throw Error(path.basename(executable)+' failed. '+args.join(' '));
};
const out=path.join(root,'build'),launch=path.join(root,'launcher');
const exe=path.join(out,'UKD.exe'),title=productName+' V'+version;
const licenses=['Electron-LICENSE.txt','Go-LICENSE.txt','Go-PATENTS.txt','LICENSES.chromium.html','Three-LICENSE.txt','Kenney-Impact-Sounds.txt'];
const buffer=f=>fs.readFileSync(f),hex=b=>crypto.createHash('sha256').update(b).digest('hex');
function regular(f){assert(fs.lstatSync(f).isFile()&&fs.statSync(f).size>0,'Missing or invalid file: '+f)}
console.log('[1/5] Checking application files and generating UKD resources for '+title);
run(process.execPath,['launcher/resources.cjs']);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'game-files.json'),JSON.stringify(publicBuild?[]:require('./import-game.cjs').files()));
for(const f of ['scenery.js','masked.js','media.js','studio-model.js','audio.js','footsteps.js'])regular(path.join('src',f));
for(const f of ['jump-review.js','timeline.js','timeline.css','review.js','review.css'])regular(path.join('src',f));
for(const f of ['main.cjs','preload.cjs','desktop-io.cjs','preferences.cjs','settings.js','settings.css','mini.svg','studio-art.svg','uks.png','index.html','dem.js','bsp.js','motion.js','runner.js','link.js','zip.js','three.min.js','logo.svg','ukd.png','package.json'])regular(path.join('src',f));
for(const f of ['README.txt',...licenses.map(f=>'licenses/'+f)])regular(f);
for(const f of fs.readdirSync('src')){
 if(f.startsWith('.'))continue;
 const src=path.join('src',f);
 regular(src);
 assert(/^[a-z0-9][a-z0-9_.-]*\.(?:html|js|cjs|css|json|svg|png)$/i.test(f),'Unexpected file in src: '+f);
 if(/\.(?:c?js)$/i.test(f))run(process.execPath,['--check',src]);
}
console.log('[2/5] Running parser, renderer, movement, file and project tests');
const tests=fs.readdirSync('qa').filter(f=>/^[\w.-]+\.test\.cjs$/.test(f)).sort();
for(const module of ['dem','bsp','scenery','link','desktop-io','motion','keys','preferences','camera','runner','audio','studio-model','example','jump-review','timeline'])assert(tests.includes(module+'.test.cjs'),'Missing suite: '+module);
regular('qa/skyline.cjs');
run(process.execPath,['--check','qa/skyline.cjs']);
regular('qa/review.cjs');
run(process.execPath,['--check','qa/review.cjs']);
for(const f of tests)run(process.execPath,[path.join('qa',f)]);
console.log('[3/5] Verifying and packaging Electron for Windows x64');
assert(fs.existsSync('LICENSE')&&fs.existsSync('THIRD_PARTY_NOTICES.md'),'Missing publication licenses');
run('go',['run','packager/main.go']);
console.log('[4/5] Verifying first launch, cache integrity and reuse');
run('go',['test','-count=1','-v','.'],host,launch);
console.log('[5/5] Linking the Windows x64 graphical launcher');
fs.mkdirSync(out,{recursive:true});
run('go',['build','-trimpath','-buildvcs=false','-ldflags=-s -w -buildid= -H=windowsgui -X "main.releaseTitle='+title+'"','-o',exe,'.'],win,launch);
const program=buffer(exe),pe=program.readUInt32LE(60);
assert(program.toString('ascii',0,2)==='MZ'&&program.readUInt32LE(pe)===0x4550&&program.readUInt16LE(pe+4)===0x8664&&
 program.readUInt16LE(pe+24)===0x20b&&program.readUInt16LE(pe+24+68)===2,'Unexpected PE target');
for(const val of [Buffer.from(title),Buffer.from(productName,'utf16le'),Buffer.from(version+'\0','utf16le'),buffer('launcher/manifest.json')])
 assert(program.includes(val),'The executable lacks an expected embedded resource.');
fs.mkdirSync(path.join(out,'licenses'),{recursive:true});
for(const file of ['README.txt',...licenses.map(f=>'licenses/'+f)])fs.copyFileSync(file,path.join(out,file));
for(const file of ['LICENSE','THIRD_PARTY_NOTICES.md'])fs.copyFileSync(file,path.join(out,file));
console.log('Ready: '+exe+'\nSHA-256 '+hex(program));
