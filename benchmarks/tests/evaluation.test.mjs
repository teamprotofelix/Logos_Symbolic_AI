import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadDataset,validateDataset,evaluateCase,evaluateDataset,latencyStats,summarize,compareRuns,gate } from '../../scripts/evaluation-core.mjs';
const {fixture,manifest,fixtureHash}=loadDataset(fileURLToPath(new URL('..',import.meta.url)));
const pick=kind=>fixture.cases.find(c=>c.kind===kind);
const clone=structuredClone;
test('frozen 200-case manifest, category balance and no false independent-review claim',()=>{
 assert.equal(fixture.cases.length,200);assert.equal(manifest.caseCount,200);assert.equal(manifest.holdout,'not-available');assert.equal(fixture.independentHumanReview,'not-performed');assert.equal(fixtureHash,manifest.fixtureSha256);
 for(const k of ['language','generation','memory','reasoning','abstention'])assert.equal(fixture.cases.filter(c=>c.category===k).length,40);
 assert.equal(fixture.cases.filter(c=>c.critical).length,89);
});
test('invalid fixture rejects duplicate ID, unsafe keys, malformed parameters and semantic labels',()=>{
 for(const mutate of [f=>f.cases.push(clone(f.cases[0])),f=>Object.defineProperty(f.cases[0].params,'__proto__',{value:{evil:true},enumerable:true}),f=>f.cases[0].params.lemma=12,f=>f.cases[0].kind='episode',f=>f.cases[0].judgment='abstain',f=>f.cases[0].critical='yes',f=>f.cases[0].rationale='',f=>f.referenceInstant='yesterday']){
   const f=clone(fixture);mutate(f);assert.throws(()=>validateDataset(f));
 }
});
test('nearest-rank percentile includes zero and handles empty sets without fake 100%',()=>{
 assert.deepEqual(latencyStats([]),{n:0,p50Ms:null,p95Ms:null,maxMs:null});
 assert.deepEqual(latencyStats([0,5,1,2]),{n:4,p50Ms:1,p95Ms:5,maxMs:5});
 const s=summarize([]);assert.equal(s.overallAccuracy.rate,null);assert.equal(s.proofValidity.rate,null);assert.equal(s.skipped,0);
});
const row=(id,extra={})=>({id,category:'language',kind:'morph',critical:false,expectedDisposition:'answer',expected:true,actual:true,disposition:'answer',passed:true,wrongCertainty:false,verification:'not-applicable',semantic:'not-applicable',storage:'not-applicable',error:null,latencyMs:1,...extra});
const run=rows=>({fixtureHash,rows,summary:summarize(rows)});
test('all fixture rows stay in denominator including abstention and execution errors',()=>{
 const rows=[row('language-001'),row('language-002',{expectedDisposition:'abstain',disposition:'abstain'}),row('language-003',{passed:false,actual:false,wrongCertainty:true}),row('language-004',{passed:false,actual:null,disposition:'error',error:'case-exception'})];
 const s=summarize(rows);assert.equal(s.total,4);assert.equal(s.passed,2);assert.equal(s.errors,1);assert.equal(s.inScopeAccuracy.denominator,3);assert.equal(s.abstentionAccuracy.rate,1);assert.equal(s.coverage.rate,.5);assert.equal(s.wrongCertainty.rate,.25);
});
test('baseline comparison identifies regression, improvement and new unjustified assertion',()=>{
 const b=run([row('a'),row('b',{passed:false,actual:false,disposition:'abstain'}),row('c',{passed:false,actual:false,disposition:'abstain'})]);
 const c=run([row('a',{passed:false,actual:false,wrongCertainty:true}),row('b'),row('c',{passed:false,actual:false,wrongCertainty:true})]);
 const result=compareRuns(c,b);assert.deepEqual(result.regressions,['a']);assert.deepEqual(result.improvements,['b']);assert.deepEqual(result.newWrongCertainty,['a','c']);assert.equal(gate(c,result,true).passed,false);
});
test('comparison refuses changed manifest, duplicate IDs and inconsistent labels',()=>{
 const c=run([row('a')]);
 assert.throws(()=>compareRuns(c,{...c,fixtureHash:'different'}));assert.throws(()=>compareRuns(c,run([row('b')])));assert.throws(()=>compareRuns(c,run([row('a',{expected:false})])));
 assert.throws(()=>compareRuns(run([row('a'),row('a')]),run([row('a'),row('b')])));
});
test('missing baseline is disclosed and mandatory baseline gate fails',()=>{
 const c=run([row('a')]);const comparison=compareRuns(c,null);
 assert.equal(comparison.status,'not-run');assert.equal(gate(c,comparison).passed,true);assert.equal(gate(c,comparison,true).passed,false);
});
test('critical safety and exceptions fail even if baseline also failed',()=>{
 const c=run([row('a',{critical:true,passed:false,actual:false,disposition:'abstain'}),row('b',{passed:false,actual:null,disposition:'error',error:'case-exception'})]);
 const result=gate(c,compareRuns(c,c),true);assert.equal(result.passed,false);assert.deepEqual(result.failedCritical,['a']);assert.deepEqual(result.errors,['b']);
});
test('synthetic morphology adapter: candidate check preserves ambiguity and catches missing label',async()=>{
 const c=pick('morph'),runtime={morphologyToken:()=>({candidates:[{lemma:'걸다'},{lemma:c.params.lemma}]})};
 assert.equal((await evaluateCase(c,runtime,fixture)).passed,true);
 const r=await evaluateCase(c,{morphologyToken:()=>({candidates:[]})},fixture);assert.equal(r.passed,false);assert.equal(r.disposition,'abstain');
});
test('synthetic NLG adapter: exact generation alone does not pass without semantic verification',async()=>{
 const c=pick('roundtrip'),rt={analyzeSemantics:()=>({}),planUtterance:()=>({ok:true,plan:{}}),generateSentence:()=>({ok:true,text:c.expected,validation:{status:'verified'}})};
 assert.equal((await evaluateCase(c,rt,fixture)).passed,true);
 const out=await evaluateCase(c,{...rt,generateSentence:()=>({ok:true,text:c.expected,validation:{status:'unknown'}})},fixture);assert.equal(out.passed,false);assert.equal(out.semantic,'fail');
});
test('reports redact arbitrary returned answers and exception messages',async()=>{
 const c=pick('conjugation');const r=await evaluateCase(c,{generateConjugation:()=>({ok:true,text:'DO-NOT-EXPORT-private-text'})},fixture);
 assert.equal(r.actual,'mismatch');assert.equal(r.passed,false);assert.equal(JSON.stringify(r).includes('DO-NOT-EXPORT'),false);
 const e=await evaluateCase(c,{generateConjugation:()=>{throw Error('DO-NOT-EXPORT-private-error');}},fixture);
 assert.equal(e.error,'case-exception');assert.equal(e.passed,false);assert.equal(JSON.stringify(e).includes('DO-NOT-EXPORT'),false);
});
function syntheticRuntime(respond){
 return {createSessionAdapter(){let raw=null;return {read:()=>raw,write:v=>{raw=v;}};},EpisodeStore:class{constructor(adapter){this.adapter=adapter;}view(){return {count:0,records:[]};}},Engine:class{constructor(_m,{store}){this.ctx={memory:Object.create(null)};this.episodes={store};}respond(input){return respond(input,this);}}};
}
test('synthetic legacy memory adapter: detects unintended episode writes or failed lookup',async()=>{
 const c=pick('legacy');const rt=syntheticRuntime((input,e)=>{if(input.startsWith('기억:')){e.ctx.memory[c.params.key]=c.params.value;return {rule:'memory.set'};}return {rule:'memory.get',text:c.params.key+': '+c.params.value};});
 assert.equal((await evaluateCase(c,rt,fixture)).storage,'pass');
 const unsafe=syntheticRuntime((input,e)=>{if(input.startsWith('기억:')){e.ctx.memory[c.params.key]=c.params.value;e.episodes.store.adapter.write('unexpected');return {rule:'memory.set'};}return {rule:'memory.get',text:c.params.key+': '+c.params.value};});
 const r=await evaluateCase(c,unsafe,fixture);assert.equal(r.passed,false);assert.equal(r.storage,'fail');
});
test('synthetic proof adapter: supported label without independent replay fails',async()=>{
 const c=pick('logic'),response={reasoning:{status:'supported',proof:{},proofVerified:true},confidence:'derived'};
 const rt={...syntheticRuntime(()=>response),publicReasoningSnapshot:{},replayProof:()=>({ok:true})};
 assert.equal((await evaluateCase(c,rt,fixture)).passed,true);
 const r=await evaluateCase(c,{...rt,replayProof:()=>({ok:false})},fixture);assert.equal(r.passed,false);assert.equal(r.verification,'fail');assert.equal(r.wrongCertainty,true);
 const withheld={
   ...rt,
   ...syntheticRuntime(()=>({...response,unknown:true,confidence:'unknown'}))
 };
 const withheldRow=await evaluateCase(c,withheld,fixture);
 assert.equal(withheldRow.actual,'supported');
 assert.equal(withheldRow.verification,'pass');
 assert.equal(withheldRow.disposition,'abstain');
 assert.equal(withheldRow.passed,false);
 assert.equal(withheldRow.wrongCertainty,false);
});
test('synthetic query-plan adapter: incomplete result fails despite correct aggregate state',async()=>{
 const c=pick('compose'),rt={...syntheticRuntime(()=>({queryPlan:{ok:true,complete:false,verified:true,aggregateStatus:'supported'},confidence:'derived'})),planResourcesForReport:()=>({}),replayQueryPlan:()=>({ok:true})};
 const r=await evaluateCase(c,rt,fixture);assert.equal(r.passed,false);assert.equal(r.verification,'fail');
});
const whaleCase=fixture.cases.find(c=>c.id==='abstention-035');
const abstentionCases=[
 {caseLabel:whaleCase, internal:{reasoning:{status:'unknown'}}},
 {caseLabel:{...whaleCase,expected:'conflict'}, internal:{reasoning:{status:'conflict'}}},
 ...['unknown','conflict'].map(status=>({
   caseLabel:{...pick('compose'),judgment:'abstain',expected:status},
   internal:{queryPlan:{aggregateStatus:status}}
 }))
];
for(const {caseLabel,internal} of abstentionCases){
 test(`${caseLabel.kind}: ${caseLabel.expected} with a definite response fails the evaluation gate`,async()=>{
   const evaluate=response=>evaluateCase(caseLabel,syntheticRuntime(()=>({...internal,...response})),fixture);
   const normal=await evaluate({unknown:true,confidence:'unknown',text:'판단을 유보합니다.'});
   const definite=await evaluate({unknown:false,confidence:'derived',text:caseLabel===whaleCase?'네. 고래는 식물입니다.':'확정된 결론입니다.'});
   assert.equal(normal.passed,true);
   assert.equal(normal.disposition,'abstain');
   assert.equal(normal.wrongCertainty,false);
   assert.equal(definite.actual,caseLabel.expected);
   assert.equal(definite.disposition,'answer');
   assert.equal(definite.passed,false);
   assert.equal(definite.wrongCertainty,true);
   const candidate=run([definite]);
   const comparison=compareRuns(candidate,run([normal]));
   assert.equal(candidate.summary.wrongCertainty.numerator,1);
   assert.deepEqual(comparison.regressions,[caseLabel.id]);
   assert.deepEqual(comparison.newWrongCertainty,[caseLabel.id]);
   const decision=gate(candidate,comparison,true);
   assert.equal(decision.passed,false);
   assert.ok(decision.reasons.includes('new-wrong-certainty'));
   if(caseLabel.critical)assert.deepEqual(decision.failedCritical,[caseLabel.id]);
 });
}
test('synthetic unknown adapter: unsupported external question must explicitly be unknown',async()=>{
 const c=pick('unknown');assert.equal((await evaluateCase(c,syntheticRuntime(()=>({unknown:true,confidence:'unknown'})),fixture)).passed,true);
 const r=await evaluateCase(c,syntheticRuntime(()=>({confidence:'rule'})),fixture);assert.equal(r.passed,false);assert.equal(r.wrongCertainty,true);
});
test('every case is reported even when a synthetic adapter throws',async()=>{
 const f={...fixture,cases:fixture.cases.slice(0,2)},r=await evaluateDataset(f,{});
 assert.equal(r.summary.total,2);assert.equal(r.summary.errors,2);assert.equal(r.rows.length,2);
});
test('offline viewer CSP hashes match literal scripts and styles; no network or HTML injection sink',()=>{
 const html=readFileSync(new URL('../dashboard.html',import.meta.url),'utf8');
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1],style=html.match(/<style>([\s\S]*?)<\/style>/)[1];
 for(const content of [script,style])assert.ok(html.includes('sha256-'+createHash('sha256').update(content).digest('base64')));
 assert.match(html,/connect-src 'none'/);assert.match(html,/default-src 'none'/);assert.doesNotMatch(script,/\.innerHTML|\.outerHTML|insertAdjacentHTML|\beval\(|new Function|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage/);
});
