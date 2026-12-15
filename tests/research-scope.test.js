import test from 'node:test';
import assert from 'node:assert/strict';
import {ScopeComparisonSession} from '../src/research/scope-comparison.js';
import {ResearchSession} from '../src/research/session.js';
import {runResearch} from '../src/research/orchestrator.js';
import {diagnosePackOperands} from '../src/research/adapters.js';
import {createKnowledgeCatalog,bundledKnowledgePacks} from '../src/knowledge/catalog.js';

const earth='지식 논리: astronomy.earth | instance_of | astronomy.planet';
const pluto='지식 논리: astronomy.pluto | instance_of | astronomy.planet';
const ceres='지식 논리: astronomy.ceres | instance_of | astronomy.planet';
const later='2026-12-10',start='2026-12-09';
const scopes=(left={asOf:start},right={asOf:later},question=earth)=>({question,left,right});
async function compare(req,s=new ScopeComparisonSession()){
 const x=await s.run(req);assert.equal(x.ok,true,x.reason);return s.view();
}

test('same audited classification at two UTC dates compares verdicts, not proof IDs',async()=>{
 const r=await compare(scopes());
 assert.equal(r.status,'same-judgment');
 assert.equal(r.externalValidation,false);
 assert.equal(r.left.judgment,'supported');
 assert.equal(r.right.judgment,'supported');
 assert.notEqual(r.left.proofId,r.right.proofId);
 assert.notEqual(r.left.reportId,r.right.reportId);
 assert.deepEqual(r.left.proposition,r.right.proposition);
 for(const side of [r.left,r.right]){
  const expected=runResearch({type:'claim',asOf:side.asOf,question:earth});
  assert.equal(side.reportId,expected.report.id);
  assert.equal(side.proofId,expected.report.steps.find(x=>x.outputType==='VerifiedProof').value.proofId);
  assert.deepEqual(side.sources.map(x=>x.ledgerId),expected.report.ledger.filter(x=>x.kind==='public-source').map(x=>x.id));
 }
});

test('day before activation and expired registration are unavailable, not negative',async()=>{
 const r=await compare(scopes({asOf:'2026-12-08'},{asOf:start}));
 assert.equal(r.status,'unavailable');
 assert.equal(r.left.reason,'unresolved-scope');
 assert.equal(r.left.judgment,null);
 assert.equal(r.left.reportId,null);
 assert.deepEqual(r.left.sources,[]);
 assert.equal(r.right.judgment,'supported');
 const expired=await compare(scopes({asOf:start},{asOf:'2028-12-10'}));
 assert.equal(expired.status,'unavailable');
 assert.equal(expired.right.reportId,null);
});

test('one deselected knowledge pack cannot turn local support into refutation',async()=>{
 const r=await compare(scopes({asOf:start,enabled:['astronomy']},{asOf:start,enabled:['computing']}));
 assert.equal(r.status,'unavailable');
 assert.equal(r.left.judgment,'supported');
 assert.equal(r.right.judgment,null);
 assert.equal(r.right.proposition,null);
 assert.deepEqual(r.right.sources,[]);
});

test('local refutation, reverse polarity, and unknown stay distinct',async()=>{
 const no=await compare(scopes(undefined,undefined,pluto));
 const yes=await compare(scopes(undefined,undefined,pluto.replace('| instance_of','| not instance_of')));
 const unknown=await compare(scopes(undefined,undefined,ceres));
 assert.equal(no.status,'same-judgment');assert.equal(no.left.judgment,'refuted');
 assert.equal(yes.left.judgment,'supported');assert.equal(yes.left.proposition.polarity,'negative');
 assert.equal(unknown.status,'inconclusive');
 assert.equal(unknown.left.judgment,'unknown');assert.equal(unknown.right.judgment,'unknown');
});

test('input provides one shared question only and rejects identical normalized scopes',async()=>{
 const s=new ScopeComparisonSession();
 assert.equal((await s.run(scopes({asOf:start,enabled:['astronomy','computing']},{asOf:start,enabled:['computing','astronomy']}))).reason,'comparison-same-scope');
 for(const invalid of [
  scopes({asOf:start},{asOf:later,question:pluto}),
  scopes({asOf:'2026-02-30'},{asOf:later}),
  scopes({asOf:start,enabled:['missing']},{asOf:later}),
  {...scopes(),secondQuestion:pluto}
 ]){
  assert.equal((await s.run(invalid)).ok,false);assert.equal(s.view(),null);
 }
});

test('clearing an in-flight comparison or replacing it blocks late results',async()=>{
 const s=new ScopeComparisonSession();let resume;
 const old=s.run(scopes(),{yieldTask:()=>new Promise(r=>{resume=r;})});
 const latest=await compare(scopes(undefined,undefined,pluto),s);
 resume();assert.equal((await old).reason,'cancelled');
 assert.deepEqual(s.view(),latest);
 let pause;
 const pending=s.run(scopes(),{yieldTask:()=>new Promise(r=>{pause=r;})});
 s.clear();pause();assert.equal((await pending).reason,'cancelled');
 assert.equal(s.view(),null);
});

test('detached comparison views cannot modify either side or a separate research export',async()=>{
 const s=new ScopeComparisonSession(),single=new ResearchSession();
 const q={type:'claim',question:earth,asOf:start};
 assert.ok((await single.run(single.prepare(q).approval,true)).ok);
 const record=single.view().report;
 const data=await compare(scopes(),s);
 data.left.sources.length=0;data.right.proposition.polarity='forged';
 assert.ok(s.view().left.sources.length>0);assert.equal(s.view().right.proposition.polarity,'positive');
 const ticket=single.prepareExport(record.id);assert.deepEqual(single.exportSelected(ticket.ticket,true),record);
});

test('catalog summary separates activation date, selected, and intentionally excluded packs',async()=>{
 const r=await compare(scopes({asOf:'2028-12-08',enabled:['astronomy']},{asOf:'2028-12-09',enabled:['astronomy']}));
 assert.deepEqual(r.left.packScope,{active:['astronomy'],excluded:['computing','measurement'],inactive:[]});
 assert.deepEqual(r.right.packScope,{active:[],excluded:['computing','measurement'],inactive:['astronomy']});
 assert.equal(r.status,'unavailable');
 assert.equal(r.right.proofId,null);
 assert.equal(r.evidenceDelta.status,'not-comparable');
 const before=await compare(scopes({asOf:'2026-12-08',enabled:['astronomy']},{asOf:start,enabled:[]}));
 assert.deepEqual(before.left.packScope.inactive,['astronomy']);
 assert.deepEqual(before.right.packScope,{active:[],excluded:['astronomy','computing','measurement'],inactive:[]});
});

test('same-date automatic and explicit selections may have the same active packs',async()=>{
 const ids=['astronomy','computing','measurement'];
 const equivalent=await compare(scopes({asOf:start},{asOf:start,enabled:[...ids].reverse()}));
 assert.deepEqual(equivalent.left.packScope.active,ids);
 assert.equal(equivalent.left.enabled,null);
 assert.deepEqual(equivalent.right.enabled,ids);
 assert.equal(equivalent.sameDateActivePacks,true);
 assert.equal(equivalent.left.proofId,equivalent.right.proofId);
 assert.equal((await compare(scopes())).sameDateActivePacks,false);
 const different=await compare(scopes({asOf:start},{asOf:start,enabled:['astronomy']}));
 assert.equal(different.sameDateActivePacks,false);
 assert.equal(different.evidenceDelta.status,'same');
});

test('unregistered and registered-but-unavailable operands remain separate',async()=>{
 const r=await compare(scopes({asOf:start,enabled:['computing']},{asOf:later,enabled:['astronomy']},
  earth.replace('astronomy.earth','astronomy.unregistered-test')));
 assert.equal(r.status,'unavailable');
 assert.deepEqual(r.left.operands,[{role:'subject',status:'unknown'},{role:'object',status:'inactive'}]);
 assert.deepEqual(r.right.operands,[{role:'subject',status:'unknown'}]);
 assert.equal(r.left.judgment,null);
 assert.equal(r.evidenceDelta.status,'not-comparable');
 const unavailable=await compare(scopes({asOf:'2028-12-09',enabled:['astronomy']},{asOf:later,enabled:['astronomy']}));
 assert.deepEqual(unavailable.left.operands,[{role:'subject',status:'inactive'},{role:'object',status:'inactive'}]);
 assert.deepEqual(unavailable.right.operands,[]);
 assert.deepEqual((await compare(scopes(undefined,undefined,ceres))).left.operands,[]);
});

test('diagnostic reports ambiguity from a synthetic real catalog, without echoing input or guessing',()=>{
 const packs=structuredClone(bundledKnowledgePacks),astronomy=packs.find(p=>p.id==='astronomy');
 for(const id of ['astronomy.earth','astronomy.ceres'])astronomy.entries.find(e=>e.id===id).aliases.push('synthetic shared alias');
 const catalog=createKnowledgeCatalog(packs,{enabled:['astronomy'],asOf:start});
 assert.deepEqual(diagnosePackOperands(earth.replace('astronomy.earth','synthetic shared alias'),catalog),
  [{role:'subject',status:'ambiguous'}]);
 assert.deepEqual(diagnosePackOperands(earth.replace('astronomy.earth','x'.repeat(121)),catalog),[]);
 assert.deepEqual(diagnosePackOperands('Is a whale an animal?',catalog),[]);
 assert.deepEqual(diagnosePackOperands(earth.replace('instance_of','unsupported'),catalog),[]);
});

test('summary exports a detached allowlist, not the question, proof, or normal report',async()=>{
 const session=new ScopeComparisonSession();
 assert.equal(session.exportSummary(),null);
 const word='astronomy.unregistered-test';
 const result=await compare(scopes({asOf:start,enabled:['computing']},{asOf:later,enabled:['astronomy']},
  earth.replace('astronomy.earth',word)),session);
 const x=session.exportSummary();
 assert.equal(x.schema,'logos.research-scope-summary');
 assert.equal(x.schemaVersion,'1.0');
 assert.equal(x.replayable,false);
 assert.equal(x.externalValidation,false);
 assert.equal(x.status,'unavailable');
 assert.equal(x.right.judgment,null);
 assert.equal(x.right.reportId,null);
 assert.deepEqual(x.left.operands,result.left.operands);
 assert.equal(JSON.stringify(x).includes(word),false);
 assert.equal(Object.hasOwn(x,'question'),false);
 assert.equal(x.evidenceDelta.status,'not-comparable');
 x.left.operands[0].status='forged';
 x.left.packScope.active.length=0;
 assert.equal(session.exportSummary().left.operands[0].status,'unknown');
 assert.deepEqual(session.exportSummary().left.packScope.active,['computing']);
});

test('summary keeps typed evidence separate and cannot export stale results during a rerun',async()=>{
 const session=new ScopeComparisonSession();
 const r=await compare(scopes(),session),x=session.exportSummary();
 assert.deepEqual(x.left.proposition,r.left.proposition);
 assert.deepEqual(x.left.sources,r.left.sources.map(({id,ledgerId,locator})=>({id,ledgerId,locator})));
 assert.equal(x.left.proofId,r.left.proofId);
 assert.equal(x.right.reportId,r.right.reportId);
 assert.equal(Object.hasOwn(x.left,'proof'),false);
 assert.deepEqual(x.evidenceDelta,r.evidenceDelta);
 let resume;
 const pending=session.run(scopes(),{yieldTask:()=>new Promise(ok=>{resume=ok;})});
 assert.equal(session.exportSummary(),null);
 session.clear();
 resume();
 assert.equal((await pending).reason,'cancelled');
 assert.equal(session.exportSummary(),null);
 await compare(scopes(undefined,undefined,ceres),session);
 assert.equal(session.exportSummary().status,'inconclusive');
 assert.equal(session.exportSummary().left.judgment,'unknown');
 assert.equal((await session.run(scopes({asOf:start},{asOf:start}))).ok,false);
 assert.equal(session.exportSummary(),null);
});

test('resolved operands report relation-specific kinds without a judgment or proof',async()=>{
 const session=new ScopeComparisonSession();
 const earthIsA=earth.replace('instance_of','is_a');
 const a=await compare(scopes(undefined,undefined,earthIsA),session);
 assert.equal(a.status,'unavailable');
 assert.equal(a.left.reason,'unsupported-input');
 assert.equal(a.left.judgment,null);
 assert.equal(a.left.proofId,null);
 assert.deepEqual(a.left.operands,[{role:'subject',status:'expected-class'}]);
 const swapped='지식 논리: astronomy.planet | not instance_of | astronomy.earth';
 const b=await compare(scopes(undefined,undefined,swapped),session);
 const expected=[{role:'subject',status:'expected-individual'},{role:'object',status:'expected-class'}];
 assert.deepEqual(b.right.operands,expected);
 assert.deepEqual(session.exportSummary().right.operands,expected);
 assert.equal(session.exportSummary().right.proofId,null);
 assert.equal(b.evidenceDelta.status,'not-comparable');
});

test('missing concepts and other grammars do not produce a kind diagnosis',async()=>{
 const bad=earth.replace('astronomy.planet','astronomy.unknown-class').replace('instance_of','is_a');
 const r=await compare(scopes(undefined,undefined,bad));
 assert.deepEqual(r.left.operands,[{role:'object',status:'unknown'}]);
 const publicInput='논리 질의: whale | is_a | animal';
 const c=createKnowledgeCatalog(undefined,{enabled:['astronomy'],asOf:start});
 assert.deepEqual(diagnosePackOperands(publicInput,c,{types:true}),[]);
 const ready=await compare(scopes());
 assert.deepEqual(ready.left.operands,[]);
});
