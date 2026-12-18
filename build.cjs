// A Windows native host embedding only the player and explicitly selected media.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const {productName,version}=require('./src/package.json');
const publicBuild=process.argv.includes('--public');
if(publicBuild)assert(fs.existsSync(path.join(__dirname,'LICENSE')),'公开构建需要项目 LICENSE');
assert(process.argv.slice(2).every(arg=>arg==='--public'),'支持的参数为 --public');
process.chdir(__dirname);
const run=(bin,args,cwd=__dirname,env={},capture=false)=>execFileSync(bin,args,{
 cwd,env:{...process.env,GOWORK:'off',...env},encoding:'utf8',stdio:capture?['ignore','pipe','inherit']:'inherit',windowsHide:true});
const node=(...args)=>run(process.execPath,args);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const tags='desktop,production,wv2runtime.browser';
const win={CGO_ENABLED:'0',GOARCH:'amd64',GOOS:'windows',GOAMD64:'v1'};
const build=path.resolve('build'),exe=path.join(build,'UKD.exe');
assert(/^\d+\.\d+$/.test(version));
console.log('检查 '+productName+' V'+version+' · Windows x64');
const web=fs.readdirSync('src').filter(n=>/^[a-zA-Z0-9_-]+(?:\.min)?\.(js|css|html|png|svg)$/.test(n)).sort();
const html=fs.readFileSync('src/index.html','utf8');
for(const [,f] of html.matchAll(/(?:src|href)="([^"]+)"/g))assert(web.includes(f),'缺少界面文件 '+f);
for(const f of web.filter(f=>f.endsWith('.js')))node('--check','src/'+f);
const tests=fs.readdirSync('qa').filter(n=>n.endsWith('.test.cjs')).sort();
for(const n of ['desktop','dem','bsp','dynamics','compare','camera','studio-model','audio','scenery','link','archive'])
 assert(tests.includes(n+'.test.cjs'),'缺少回归测试 '+n);
for(const f of tests)node('qa/'+f);
const game=publicBuild?[]:require('./import-game.cjs').files();
fs.mkdirSync(build,{recursive:true});
fs.rmSync(path.join(build,'licenses'),{recursive:true,force:true});
fs.rmSync(path.join(build,'embedded.json'),{force:true});
fs.rmSync(path.join(build,'README.txt'),{force:true});
const tmp=fs.mkdtempSync(path.join(build,'ukd-host-'));
try{
 const embed=path.join(tmp,'assets'),files={};
 const copy=(src,dest)=>{fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(src,dest)};
 for(const name of fs.readdirSync('desktop').filter(n=>/^(?:[a-z0-9_]+\.go|go\.(mod|sum))$/.test(n)))
  copy('desktop/'+name,path.join(tmp,name));
 node('desktop/resources.cjs',tmp);
 for(const [dir,names] of [['web',web],['game',game]]){
  for(const n of names){
   const key=dir+'/'+n,src=(dir==='web'?'src/':'game/')+n;
   assert(fs.lstatSync(src).isFile());
   copy(src,path.join(embed,key));files[key]=sha(fs.readFileSync(src))
  }
 }
 fs.mkdirSync(path.join(embed,'game'),{recursive:true});
 const manifest=JSON.stringify({productName,version,publicBuild,files});
 fs.writeFileSync(path.join(embed,'game','manifest.json'),manifest);
 const go=(...args)=>run('go',args,tmp,win);
 run('go',['test','-mod=readonly','-count=1','.'],tmp);
 const deps=run('go',['list','-mod=readonly','-deps','-tags',tags,'-f','{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}}|{{.Dir}}{{end}}{{end}}','.'],tmp,win,true);
 const modules=[...new Set(deps.trim().split(/\r?\n/).filter(Boolean))].sort();
 const notices=[];
 for(const entry of modules){
  const [name,dir]=entry.split('|');
  const docs=fs.readdirSync(dir).filter(f=>/^(?:license|copying|notice|patents)(?:\.(?:md|txt))?$/i.test(f)).sort();
  if(name.startsWith('github.com/wailsapp/go-webview2 '))docs.push('webviewloader/LICENSE');
  assert(docs.length,name+' 缺少第三方许可信息');
  for(const doc of docs)notices.push(name+' · '+doc+'\n\n'+fs.readFileSync(path.join(dir,doc),'utf8').trim());
 }
 assert(notices.some(n=>n.includes('github.com/wailsapp/wails/v2')));
 const target=path.join(tmp,'UKD.exe');
 go('build','-mod=readonly','-tags',tags,'-trimpath','-buildvcs=false','-ldflags','-s -w -buildid= -H=windowsgui -X main.version='+version,'-o',target,'.');
 const binary=fs.readFileSync(target);
 assert(binary.includes(Buffer.from(manifest))&&binary.includes(Buffer.from('github.com/wailsapp/go-webview2')));
 assert(!binary.includes(Buffer.from('UKD-Desktop.exe')));
 const out=path.join(build,'licenses');
 fs.mkdirSync(out,{recursive:true});
 for(const n of ['Go-LICENSE.txt','Go-PATENTS.txt','Three-LICENSE.txt','Kenney-Impact-Sounds.txt'])copy('licenses/'+n,path.join(out,n));
 if(fs.existsSync('LICENSE'))copy('LICENSE',path.join(build,'LICENSE'));
 copy('THIRD_PARTY_NOTICES.md',path.join(build,'THIRD_PARTY_NOTICES.md'));
 fs.writeFileSync(path.join(out,'ThirdParty-Go.txt'),notices.join('\n\n'+'='.repeat(72)+'\n\n')+'\n');
 fs.writeFileSync(path.join(build,'embedded.json'),manifest);
 copy('README.txt',path.join(build,'README.txt'));
 fs.copyFileSync(target,exe);
 console.log('已生成 '+exe+' · '+tests.length+' 组 JS 测试 · '+game.length+' 个本地资源 · '+modules.length+' 个 Go 依赖');
 console.log(binary.length+' bytes · SHA-256 '+sha(binary))
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
