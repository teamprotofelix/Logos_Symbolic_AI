// Local development-only benchmark; no network, no real user data.
// Usage: node scripts/benchmark-memory.mjs /path/to/verified/base
import {performance} from 'node:perf_hooks';
import {statSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Engine} from '../src/core/engine.js';
import {EpisodeStore} from '../src/memory/store.js';
import {createSessionAdapter} from '../src/memory/adapter.js';
import {analyzeEpisode,emptySnapshot,makeConsent,makeRecord} from '../src/memory/schema.js';
import {queryEpisodes} from '../src/memory/query.js';
const root=process.argv[2];if(!root)throw Error('Provide verified base root');
const {Engine:Base}=await import(pathToFileURL(resolve(root,'src/core/engine.js')).href);
const now='2026-12-09T03:00:00.000Z',zone='Asia/Seoul',clock=()=>new Date(now);
const cases=['2+3*2','LLM이 뭐야?','고래는 동물인가?','의미 분석: 나는 어제 도서관에서 책을 읽었어.','말투 변환: 격식체 | 나는 어제 도서관에서 책을 읽었어.'];
const base=new Base(),candidate=new Engine({}, {clock,timeZone:()=>zone});
const samples=(fn,n)=>{for(let i=0;i<3;i++)fn();const out=[];for(let i=0;i<n;i++){const t=performance.now();fn();out.push(performance.now()-t);}return out;};
const summary=arr=>{const a=[...arr].sort((x,y)=>x-y),q=p=>Math.round(a[Math.ceil(a.length*p)-1]*1000)/1000;return {n:a.length,p50_ms:q(.5),p95_ms:q(.95)};};
for(let i=0;i<10;i++)for(const e of [base,candidate])for(const s of cases)e.respond(s);
const results={base:[],candidate:[]};for(let i=0;i<80;i++){for(const [name,e] of i%2?[['candidate',candidate],['base',base]]:[['base',base],['candidate',candidate]]){const start=performance.now();e.respond(cases[i%cases.length]);results[name].push(performance.now()-start);}}
const s=emptySnapshot();const analysis=analyzeEpisode('합성 메모',now,zone);for(let i=0;i<200;i++)s.entries.push({active:makeRecord({id:'bench-'+i,sourceTurnId:'turn-'+i,originalText:'합성 메모',analysis,consent:makeConsent('store',now,'req-'+i,'bench'),createdAt:now}),history:[]});
const adapter=createSessionAdapter();adapter.write(JSON.stringify(s));const store=new EpisodeStore(adapter),dest=new EpisodeStore();const records=store.view().records,ids=records.map(r=>r.id),backup=JSON.stringify(store.exportSelected(ids));
const result={node:process.version,ordinary:{base:summary(results.base),candidate:summary(results.candidate)},memory:{active:records.length,snapshot_bytes:Buffer.byteLength(JSON.stringify(s)),backup_bytes:Buffer.byteLength(backup),query_200:summary(samples(()=>queryEpisodes(records,{text:'합성',limit:200}),40)),export_200:summary(samples(()=>store.exportSelected(ids),12)),import_preview_200:summary(samples(()=>dest.previewImport(backup),12))},build_bytes:{base_bundle:statSync(resolve(root,'dist/app.js')).size,candidate_bundle:statSync(new URL('../dist/app.js',import.meta.url)).size,base_html:statSync(resolve(root,'index.html')).size,candidate_html:statSync(new URL('../index.html',import.meta.url)).size}};
console.log(JSON.stringify(result,null,2));
