import test from 'node:test';
import assert from 'node:assert/strict';
import {ResearchSession} from '../src/research/session.js';
import {auditResearch} from '../src/meta/research-audit.js';
import {projectAuditedResearch,researchExplanationLabel,researchFailureCode} from '../src/research/explanation.js';
import {runResearch} from '../src/research/orchestrator.js';
import {canonicalResearch} from '../src/research/schema.js';

const day='2026-12-15';
const whale='Is a whale an animal?';
const planet=(id,negative=false)=>'지식 논리: astronomy.'+id+' | '+(negative?'not ':'')+'instance_of | astronomy.planet';
const input=(question,options={})=>({type:'claim',question,asOf:day,...options});
async function run(request,s=new ResearchSession()){
 const v=s.prepare(request);assert.ok(v.approval,v.reason);
 assert.ok((await s.run(v.approval,true)).ok,s.view().reason);
 return s;
}

test('explanation derives different local results without changing canonical bytes',async()=>{
 for(const [question,code] of [[planet('earth'),'supported'],[planet('pluto'),'refuted'],[planet('pluto',true),'supported'],[planet('ceres'),'insufficient-evidence']]){
  const req=input(question),s=await run(req),report=s.view().report,result=s.explain();
  assert.equal(result.reportId,report.id);
  assert.equal(result.items[0].code,code);
  assert.deepEqual(result.items[0].evidenceIds,report.claims[0].evidenceIds);
  assert.equal(canonicalResearch(report),canonicalResearch(runResearch(req).report));
  assert.ok(auditResearch(req,report).ok);
  const ticket=s.prepareExport(report.id);
  assert.deepEqual(s.exportSelected(ticket.ticket,true),report);
 }
});

test('translations change presentation only, not canonical proof or linked ledger',async()=>{
 const a=await run(input(whale)),b=await run(input('고래는 동물인가?'));
 assert.deepEqual(a.explain().items,b.explain().items);
 const code=a.explain().items[0].code;
 assert.match(researchExplanationLabel(code,'ko'),/지지/);
 assert.match(researchExplanationLabel(code,'en'),/supports/);
});

test('a mixed conjunction names both individual claims without upgrading the whole answer',async()=>{
 const s=await run({type:'compound',question:whale,secondQuestion:planet('ceres'),asOf:day});
 const x=s.explain();
 assert.deepEqual(x.subjects,[whale,planet('ceres')]);
 assert.deepEqual(x.items.map(i=>i.code),['supported','insufficient-evidence','partial-conjunction']);
 assert.deepEqual(x.items.at(-1).related,['proof','proof2']);
 assert.equal(s.view().report.claims.at(-1).disposition,'withheld');
});

test('pack deselection and inactive history explain scope without fabricating a proof',async()=>{
 for(const req of [input(planet('earth'),{enabled:['computing']}),input(planet('earth'),{asOf:'1900-01-01'})]){
  const s=new ResearchSession(),v=s.prepare(req),r=await s.run(v.approval,true);
  assert.equal(r.ok,false);
  assert.equal(researchFailureCode(s.view().status,s.view().reason),'unresolved-scope');
  assert.equal(s.explain(),null);
  assert.equal(s.view().report,null);
 }
 assert.equal(researchFailureCode('clarification-required','reference-date'),'invalid-input');
 assert.equal(researchFailureCode('withheld','arbitrary-error'),'execution-withheld');
 assert.equal(researchFailureCode('cancelled','arbitrary-error'),null);
});

test('model explanation never copies an observation; changing explanations cannot mutate the report',async()=>{
 const req={type:'quantitative',asOf:day,model:{preset:'conduction',values:{thickness:'3',conductivity:'1',area:'1',delta_t:'1'},goalOp:'gt',threshold:'33.34',seed:999}};
 const s=await run(req),before=s.explain(),r=s.view().report;
 assert.equal(before.items[0].code,'conditional-model');
 assert.equal(before.items[0].detail,'100/3 W');
 const t=s.prepareObservation(r.id);
 assert.equal(s.recordObservation(t,{trial:1,value:'31',unit:'W',sameConditions:true},true).ok,true);
 assert.deepEqual(s.explain(),before);
 const detached=s.explain();detached.items[0].code='supported';detached.items[0].evidenceIds.length=0;
 assert.deepEqual(s.explain(),before);
 assert.deepEqual(s.view().report,r);
});

test('reset, cancellation, rerun and expiration cannot expose a stale explanation',async()=>{
 let now=0;const s=new ResearchSession(()=>now);
 assert.equal(s.explain(),null);
 await run(input(whale),s);
 s.reset();assert.equal(s.explain(),null);
 await run(input(whale),s);
 const prep=s.prepare(input(planet('pluto')));
 assert.equal(s.explain(),null);
 now=300000;
 assert.equal((await s.run(prep.approval,true)).reason,'approval-expired');
 assert.equal(s.explain(),null);
 assert.equal(researchFailureCode(s.view().status,s.view().reason),'stale-approval');
 await run(input(whale),s);
 s.cancel();assert.equal(s.explain(),null);
});

test('a proof relying on a conflicted premise says conflict, not support or absence',()=>{
 const source=runResearch(input(whale)).report;
 const synthetic=JSON.parse(JSON.stringify(source));
 // Exercise the projection with a synthetic module result, not a trusted public fact.
 synthetic.claims[0].disposition='withheld';
 synthetic.ledger.find(e=>e.kind==='logical-proof').value.conflictDependent=true;
 assert.equal(projectAuditedResearch(synthetic).items[0].code,'conflicting-evidence');
 assert.equal(auditResearch(input(whale),synthetic).ok,false);
});
