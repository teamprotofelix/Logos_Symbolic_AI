// Developer-authored independent expected values; no runtime dependency.
import {performance} from 'node:perf_hooks';
import {statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {evaluateCompositionalCases,resources,lit,ref,step,spec,q,proof,sum,makeEngine,approveRecord,booksPlan} from './compositional-oracle.mjs';
import {planQuery,episodePlanResources} from '../src/reasoning/query-plan.js';
import {executeQueryPlan} from '../src/reasoning/executor.js';
import {replayQueryPlan} from '../src/reasoning/plan-verification.js';
const warmup=20,samples=120;
function stats(xs){xs.sort((a,b)=>a-b);return {n:xs.length,p50_ms:+xs[Math.floor((xs.length-1)*.5)].toFixed(3),p95_ms:+xs[Math.floor((xs.length-1)*.95)].toFixed(3),max_ms:+xs.at(-1).toFixed(3)};}
function measure(fn,n=samples){for(let i=0;i<warmup;i++){const r=fn();if(!r.ok||r.complete===false)throw Error('warmup-withheld');}const ms=[];let success=0;for(let i=0;i<n;i++){const t=performance.now(),r=fn();ms.push(performance.now()-t);if(r.ok&&r.complete!==false)success++;}if(success!==n)throw Error('benchmark-withheld');return {...stats(ms),success,withheld:n-success};}
function cold(root){const url=pathToFileURL(resolve(root,'src/core/engine.js')).href;const ms=[];for(let i=0;i<8;i++){const t=performance.now(),r=spawnSync(process.execPath,['--input-type=module','-e',`import {Engine} from ${JSON.stringify(url)};new Engine().respond('안녕');`],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);ms.push(performance.now()-t);}return stats(ms);}
function profile(raw,r){const p=planQuery(raw,r);if(!p.ok)throw Error(p.error);const report=executeQueryPlan(p.plan,r);if(!report.ok||!report.complete||!replayQueryPlan(report,r).ok)throw Error('benchmark-incomplete');return {planning:measure(()=>planQuery(raw,r)),execution:measure(()=>executeQueryPlan(p.plan,r)),replay:measure(()=>replayQueryPlan(report,r)),steps:report.stepResults.length,plan_bytes:Buffer.byteLength(JSON.stringify(p.plan)),report_bytes:Buffer.byteLength(JSON.stringify(report)),usage:report.usage,status:report.aggregateStatus,complete:report.complete};}
const r=resources(),e=makeEngine(),a=await approveRecord(e,'나는 어제 책을 두 권 읽었어.'),b=await approveRecord(e,'나는 오늘 책을 세 권 읽었어.');
const ps=[proof('a','고래','생물'),proof('b','참새','생물'),proof('c','정사각형','다각형'),proof('d','직사각형','다각형')];const nums=Array.from({length:6},(_,i)=>sum(q(String(i),'1'),q('1','1'),'n'+i));const max=spec([...ps,...nums,step('and','compose','and',ps.map(s=>ref(s.id))),step('out','compose','list',[ref('and'),...nums.slice(0,5).map(s=>ref(s.id))])],['out','n5']);
const cases=await evaluateCompositionalCases();const root=fileURLToPath(new URL('..',import.meta.url)),base=process.argv[2];const report={node:process.version,platform:process.platform,warmup,samples,baseline:base?{cold_process_start_and_first_greeting:cold(base),bundle_bytes:statSync(resolve(base,'dist/app.js')).size,html_bytes:statSync(resolve(base,'index.html')).size}:null,candidate:{cold_process_start_and_first_greeting:cold(root),bundle_bytes:statSync(resolve(root,'dist/app.js')).size,html_bytes:statSync(resolve(root,'index.html')).size},profiles:{classification:profile('고래와 참새는 둘 다 척추동물인가?',r),quantity:profile(spec([sum(q('1','m'),q('50','cm'))]),r),memory:profile(booksPlan([a,b]),episodePlanResources(e.episodes)),max12Steps4Proves:profile(max,r)},fixtures:cases};console.log(JSON.stringify(report,null,2));if(cases.pass!==cases.n||cases.wrongCertainty)process.exitCode=1;
