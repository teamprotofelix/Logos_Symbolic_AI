// Comparative local timing. Run without concurrent benchmarks for comparable samples.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {arch,cpus,platform} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {packBytes} from './lexicon-pack.mjs';

if(typeof global.gc!=='function')throw Error('run with node --expose-gc');
const bytes=packBytes();
const queries=[
 '다람봉을 정돈했어요','그거 뭐였지?','다람봉이 아니라 조각상이었어','문맥 초기화',
 '누리봉을 읽지 않았지만 친구가 노래를 불렀고 동생이 라모벤을 만들었어',
 '배를 타고 바다에 갔어','사전: 배','형태소 분석: 정돈했어요',
 '누리봉을 읽고 싶지 않아','누리봉을 읽으면 친구가 라모벤을 만들 거야',
 '2+3','피타고라스 정리','형태소 분석: 걸었어요','책을 읽었어요'
];
const percentile=(sorted,fraction)=>sorted[Math.ceil(sorted.length*fraction)-1];
function summarize(samples){
 const sorted=samples.slice().sort((a,b)=>a-b);
 return {count:sorted.length,p50:percentile(sorted,.5),p95:percentile(sorted,.95),p99:percentile(sorted,.99)};
}
const mib=bytes=>bytes/1024/1024;
const load=(root,path)=>import(pathToFileURL(resolve(root,path)).href);
async function profile(root){
 const cwd=resolve(root);
 const changed=execFileSync('git',['status','--porcelain'],{cwd,encoding:'utf8'});
 const head=execFileSync('git',['rev-parse','HEAD'],{cwd,encoding:'utf8'}).trim();
 const cold=[];
 for(let i=0;i<10;i++){
  const start=performance.now();
  execFileSync(process.execPath,['scripts/benchmark-cold.mjs',cwd],{cwd});
  cold.push(performance.now()-start);
 }
 const {Engine}=await load(cwd,'src/core/engine.js');
 const tiers={};
 for(const tier of ['core','full','native']){
  global.gc();
  const before=process.memoryUsage();
  const e=new Engine();
  let installMs=null;
  if(tier==='native'){
   if(!e.lexicon?.installNative)continue;
   const data=Uint8Array.from(readFileSync(resolve(cwd,'language/ko.json'))).buffer;
   const started=performance.now();
   await e.lexicon.installNative(data);
   installMs=performance.now()-started;
  }
  if(tier==='full'){
   if(typeof e.lexicon?.install!=='function')continue;
   const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
   const started=performance.now();
   await e.lexicon.install(data);
   installMs=performance.now()-started;
  }
  for(let i=0;i<5;i++)for(const q of queries)e.respond(q);
  const samples=[],lookup=[];
  for(let i=0;i<1000;i++){
   const start=performance.now();
   e.respond(queries[i%queries.length]);
   samples.push(performance.now()-start);
   if(e.lexicon?.lookup){
    const from=performance.now();
    e.lexicon.lookup(['배','노래','정돈하다','조각상','도서관'][i%5]);
    lookup.push(performance.now()-from);
   }
  }
  global.gc();
  const after=process.memoryUsage();
  tiers[tier]={installMs,warmMs:summarize(samples),exactLookupMs:lookup.length?summarize(lookup):null,
   heapDeltaMiB:mib(after.heapUsed-before.heapUsed),rssDeltaMiB:mib(after.rss-before.rss)};
  if(tier==='full')e.lexicon.clear();
 }
 return {head,dirty:!!changed,coldProcessMs:summarize(cold),tiers,
  bundleBytes:readFileSync(resolve(cwd,'dist/app.js')).length,htmlBytes:readFileSync(resolve(cwd,'index.html')).length};
}
const profiles=[];
for(const root of process.argv.slice(2))profiles.push(await profile(root));
if(!profiles.length)throw Error('provide one or more paths to LOGOS checkouts');
console.log(JSON.stringify({node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model,profiles},null,2));
