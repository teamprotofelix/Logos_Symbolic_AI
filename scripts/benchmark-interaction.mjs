import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {Engine} from '../src/core/engine.js';
import {interactionIntent} from '../src/interaction/policy.js';
const bytes=readFileSync(new URL('../benchmarks/fixtures/interaction-v034.json',import.meta.url));
const fixture=JSON.parse(bytes),rows=[],times=[];let turns=0,assertions=0,passedAssertions=0;
if(fixture.schemaVersion!=='1.0'||new Set(fixture.cases.map(c=>c.id)).size!==fixture.cases.length)throw Error('fixture-schema');
for(const c of fixture.cases){
 const failures=[];let n=0,p=0;
 const check=(ok,label)=>{n++;if(ok)p++;else failures.push(label);};
 if(c.classification)check(interactionIntent(c.classification.input).act===c.classification.act,'classification');
 else{
  let now=Date.parse('2026-12-13T00:00:00Z'),old='',previous=null;
  const e=new Engine({}, {clock:()=>new Date(now),timeZone:()=> 'UTC'});
  for(const [i,t] of c.steps.entries()){
   const req=e.interaction.view().pending?.id;if(req)old=req;
   now+=t.advanceMs??0;
   const input=t.input.replace('$request',req??'missing').replace('$old',old||'missing'),start=performance.now(),r=e.respond(input);
   times.push(performance.now()-start);turns++;
   const v=e.interaction.view(),a=v.recent.at(-1)?.action;
   check(a===t.action,i+':action expected '+t.action+' got '+a);
   if(Object.hasOwn(t,'unknown'))check(!!r.unknown===t.unknown,i+':unknown');
   if(Object.hasOwn(t,'pending'))check((v.pending?.kind??null)===t.pending,i+':pending');
   if(t.slots)check(JSON.stringify(v.pending?.requiredSlots)===JSON.stringify(t.slots),i+':slots');
   if(Object.hasOwn(t,'goal'))check((v.goal?.status??null)===t.goal,i+':goal');
   if(Object.hasOwn(t,'completed'))check(v.goal?.completedSteps.length===t.completed,i+':completed');
   if(t.contains)check(r.text.includes(t.contains),i+':text');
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
const report={schemaVersion:'1.0',fixtureSha256:createHash('sha256').update(bytes).digest('hex'),scenarios:rows.length,turns,assertions,passedAssertions,passed:rows.filter(r=>r.passed).length,latencyMs:{p50:times[Math.floor(times.length*.5)]??null,p95:times[Math.floor(times.length*.95)]??null},areas:Object.fromEntries([...new Set(rows.map(r=>r.area))].map(a=>[a,{total:rows.filter(r=>r.area===a).length,passed:rows.filter(r=>r.area===a&&r.passed).length}])),failures:rows.filter(r=>!r.passed)};
console.log(JSON.stringify(report,null,2));
if(report.passed!==report.scenarios)process.exitCode=1;
