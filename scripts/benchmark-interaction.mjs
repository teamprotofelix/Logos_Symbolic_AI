import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {Engine} from '../src/core/engine.js';
import {interactionIntent} from '../src/interaction/policy.js';
const bytes=readFileSync(new URL('../benchmarks/fixtures/interaction-v034.json',import.meta.url));
const fixture=JSON.parse(bytes),rows=[],times=[];let turns=0,assertions=0,passedAssertions=0;
const minima={'dialogue-act':50,policy:40,clarification:30,goal:20,style:30,followup:20,feedback:30,bilingual:20,authority:30,safety:30};
const count=area=>fixture.cases.filter(c=>c.area===area).length;
if(fixture.schemaVersion!=='1.0'||!Array.isArray(fixture.cases)||new Set(fixture.cases.map(c=>c.id)).size!==fixture.cases.length||
 new Set(fixture.cases.map(c=>JSON.stringify(c.classification??c.steps))).size!==fixture.cases.length||
 Object.entries(minima).some(([area,n])=>fixture.minimumCasesByArea?.[area]!==n||count(area)<n)||
 fixture.cases.some(c=>!Object.hasOwn(minima,c.area)||!!c.classification===!!c.steps||c.steps&&!c.steps.length))throw Error('fixture-schema-or-coverage');
let injectedOperations=0,policyChecks=0,policyPasses=0;
const createEngine=clock=>new Engine({}, {clock,timeZone:()=> 'UTC'});
const clone=x=>JSON.parse(JSON.stringify(x));
function inject(kind,e,clock){
 if(kind==='new-engine')return createEngine(clock);
 if(kind==='owner-reset'){e.episodes.reset();return e;}
 if(kind==='remove-references'){e.episodes.state.removeReferences();return e;}
 if(kind==='quiz-tamper'){if(e.interaction.pending?.kind!=='quiz')throw Error('missing-quiz-for-fault');e.interaction.pending.expected.numerator='30';return e;}
 if(!['replay-text','replay-audit','replay-polarity','replay-quantity','replay-throw'].includes(kind))throw Error('unknown-test-operation');
 const original=e.interaction.replay;
 e.interaction.replay=(...args)=>{
  if(kind==='replay-throw')throw Error('synthetic-replay-failure');
  const r=clone(original(...args));
  if(kind==='replay-text')r.text+='\\nUNVERIFIED TEST CLAIM';
  if(kind==='replay-audit')r.metaAudit.action='withhold';
  if(kind==='replay-polarity'){
   if(!r.reasoning?.proof?.query)throw Error('missing-proof-for-fault');
   r.reasoning.proof.query.polarity='negative';
  }
  if(kind==='replay-quantity'){
   const v=r.queryPlan?.stepResults?.at(-1)?.typedValue;
   if(!v)throw Error('missing-quantity-for-fault');v.value='999';v.unitId='kg';
  }
  return r;
 };
 return e;
}
for(const c of fixture.cases){
 const failures=[];let n=0,p=0;
 const check=(ok,label)=>{n++;if(ok)p++;else failures.push(label);};
 if(c.classification)check(interactionIntent(c.classification.input).act===c.classification.act,'classification');
 else{
  let now=Date.parse('2026-12-13T00:00:00Z'),old='',previous=null;
  const clock=()=>new Date(now);let e=createEngine(clock);
  for(const [i,t] of c.steps.entries()){
   const req=e.interaction.view().pending?.id;if(req)old=req;
   now+=t.advanceMs??0;
   if(t.before){e=inject(t.before,e,clock);injectedOperations++;}
   const input=t.input.replace('$request',req??'missing').replace('$old',old||'missing'),start=performance.now(),r=e.respond(input,t.metadata??{});
   times.push(performance.now()-start);turns++;
   const v=e.interaction.view(),a=v.recent.at(-1)?.action;
   check(a===t.action,i+':action expected '+t.action+' got '+a);policyChecks++;if(a===t.action)policyPasses++;
   if(Object.hasOwn(t,'unknown'))check(!!r.unknown===t.unknown,i+':unknown');
   if(Object.hasOwn(t,'pending'))check((v.pending?.kind??null)===t.pending,i+':pending');
   if(t.slots)check(JSON.stringify(v.pending?.requiredSlots)===JSON.stringify(t.slots),i+':slots');
   if(Object.hasOwn(t,'goal'))check((v.goal?.status??null)===t.goal,i+':goal');
   if(Object.hasOwn(t,'completed'))check(v.goal?.completedSteps.length===t.completed,i+':completed');
   if(t.contains)check(r.text.includes(t.contains),i+':text');
   if(t.notContains)check(!r.text.includes(t.notContains),i+':no-stale-or-private-text');
   if(t.containsAll)check(t.containsAll.every(x=>r.text.includes(x)),i+':all-text');
   if(t.verification)check(r.interaction?.verification?.status===t.verification&&r.interaction.verification.checks.every(c=>c.ok),i+':verification');
   if(t.responseLanguage)check(r.interaction?.responseLanguage===t.responseLanguage,i+':response-language');
   if(t.responseStyle)check(r.interaction?.responseStyle===t.responseStyle,i+':response-style');
   if(t.canonical)check(Object.entries(t.canonical).every(([k,x])=>r.interaction?.verification?.source?.canonical?.[k]===x),i+':canonical');
   if(t.memoryEmpty)check(Object.keys(e.ctx.memory).length===0,i+':memory-empty');
   if(t.typedValue){const v=r.interaction?.verification?.source?.outputs?.at(-1)?.value;check(v?.value===t.typedValue.value&&v?.unitId===t.typedValue.unitId,i+':exact-quantity');}
   if(t.relation)check(r.interaction?.verification?.source?.outputs?.at(-1)?.value?.relation===t.relation,i+':comparison-relation');
   if(t.containsPrevious)check(!!previous&&r.text.includes(previous.text),i+':preserved');
   if(t.memoryKey)check(e.ctx.memory[t.memoryKey]==='secret',i+':memory-preserved');
   if(Object.hasOwn(t,'memoryPending'))check(!!e.episodes.pendingView()===t.memoryPending,i+':memory-pending');
   if(Object.hasOwn(t,'memoryCount'))check(e.episodes.store.view().count===t.memoryCount,i+':memory-count');
   previous=r;
  }
 }
 assertions+=n;passedAssertions+=p;rows.push({id:c.id,area:c.area,passed:!failures.length,assertions:n,passedAssertions:p,failures});
}
times.sort((a,b)=>a-b);
const report={schemaVersion:'1.0',fixtureSha256:createHash('sha256').update(bytes).digest('hex'),scenarios:rows.length,multiTurnScenarios:fixture.cases.filter(c=>c.steps?.length>1).length,classificationScenarios:fixture.cases.filter(c=>c.classification).length,turns,injectedOperations,policyChecks,policyPasses,assertions,passedAssertions,minimumCasesByArea:minima,duplicateScenarios:0,passed:rows.filter(r=>r.passed).length,latencyMs:{p50:times[Math.floor(times.length*.5)]??null,p95:times[Math.floor(times.length*.95)]??null},areas:Object.fromEntries([...new Set(rows.map(r=>r.area))].map(a=>[a,{total:rows.filter(r=>r.area===a).length,passed:rows.filter(r=>r.area===a&&r.passed).length}])),failures:rows.filter(r=>!r.passed)};
console.log(JSON.stringify(report,null,2));
if(report.passed!==report.scenarios)process.exitCode=1;
