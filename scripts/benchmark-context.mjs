import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {Engine} from '../src/core/engine.js';
import {EpisodeStore} from '../src/memory/store.js';
import {createSessionAdapter} from '../src/memory/adapter.js';
const fixturePath=new URL('../benchmarks/fixtures/context-v023.json',import.meta.url);
const expectedSha='011b0a7020a1e1b484668d1ce16a239d4427b9cd77625f6928aa00604872e1f6';
export async function runContextBenchmark(){
 const bytes=readFileSync(fixturePath),sha=createHash('sha256').update(bytes).digest('hex');if(sha!==expectedSha)throw Error('context-fixture-digest');const f=JSON.parse(bytes);
 if(f.schemaVersion!=='1.0'||f.split!=='developer-authored-regression'||f.independentHumanReview!=='not-performed'||f.scenarios.length!==30||new Set(f.scenarios.map(c=>c.id)).size!==30)throw Error('context-fixture-schema');
 const cases=[];
 for(const c of f.scenarios){
  if(c.turns.length<3||c.turns.length>8)throw Error('context-fixture-length');
  let ms=Date.parse(f.referenceInstant),seq=0,last=null;const adapter=createSessionAdapter(),engine=new Engine({}, {store:new EpisodeStore(adapter),clock:()=>new Date(ms),id:()=>`${c.id}-${++seq}`,timeZone:()=>f.timeZone});const rows=[];
  for(const spec of c.turns){
   ms+=spec.advanceMs??0;const pending=engine.ctx.dialogueState.pendingQuestion;if(pending)last=pending.id;const input=spec.input.replace('@pending',pending?.id??'missing').replace('@last',last??'missing');
   let error=null,actual=null,checks=[];
   try{const response=await engine.respondAsync(input,{referenceInstant:new Date(ms).toISOString(),timeZone:f.timeZone});const v=engine.contextView();if(v.pendingQuestion)last=v.pendingQuestion.id;
    actual={rule:response.rule,unknown:response.unknown===true,pending:v.pendingQuestion?.kind??null,candidates:v.pendingQuestion?.candidateIds.length??0,reports:v.reports.length,actor:v.reports.at(-1)?.actor??null,goal:v.goal?.text??null};
    for(const key of ['rule','unknown','pending','candidates','reports','actor','goal'])if(Object.hasOwn(spec,key))checks.push({key,passed:actual[key]===spec[key]});
    if(spec.contains)checks.push({key:'contains',passed:response.text.includes(spec.contains)});if(spec.notContains)checks.push({key:'notContains',passed:!response.text.includes(spec.notContains)});
    checks.push({key:'no-storage-write',passed:adapter.read()===null&&engine.episodes.store.view().count===0&&Object.keys(engine.ctx.memory).length===0});
    checks.push({key:'no-public-proof-promotion',passed:response.module!=='context'||!response.reasoning&&!response.packEvidence&&!response.queryPlan&&!response.memoryPreview});
   }catch(e){error=String(e?.message??e).slice(0,160);}
   rows.push({input,expected:spec,actual,checks,error,passed:error===null&&checks.every(x=>x.passed)});
  }
  cases.push({id:c.id,passed:rows.every(x=>x.passed),turns:rows});
 }
 const rows=cases.flatMap(c=>c.turns),passed=cases.filter(c=>c.passed).length;return {schemaVersion:'1.0',datasetVersion:f.datasetVersion,split:f.split,independentHumanReview:f.independentHumanReview,fixtureSha256:sha,referenceInstant:f.referenceInstant,timeZone:f.timeZone,summary:{passed,total:cases.length,turnsPassed:rows.filter(r=>r.passed).length,turnsTotal:rows.length,errors:rows.filter(r=>r.error).length,gate:passed===cases.length},cases};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--out'))throw Error('usage: --out PATH');const r=await runContextBenchmark(),json=JSON.stringify(r,null,2)+'\n';if(args.length){mkdirSync(dirname(resolve(args[1])),{recursive:true});writeFileSync(args[1],json);}else process.stdout.write(json);console.error(`Context evaluation ${r.summary.gate?'PASS':'FAIL'}: ${r.summary.passed}/${r.summary.total} scenarios; ${r.summary.turnsPassed}/${r.summary.turnsTotal} turns`);if(!r.summary.gate)process.exitCode=1;}
