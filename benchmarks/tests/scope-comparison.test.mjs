import test from 'node:test';
import assert from 'node:assert/strict';
import {scopeFixture,runScopeScenario,assessScopeScenario,runScopeEvaluation} from '../scope-comparison-evaluation.mjs';

const row=id=>scopeFixture.rows.find(x=>x.id===id);
test('source-derived scope regression runs all cases, bilingual invariant and cancellation',async()=>{
 const result=await runScopeEvaluation();
 assert.equal(result.caseCount,15);
 assert.equal(result.passed,15,JSON.stringify(result.cases.filter(x=>!x.passed)));
 assert.deepEqual(result.failedIds,[]);
 assert.equal(result.cases.filter(x=>x.kind==='fixed-expected').length,13);
 assert.ok(result.omissions.length>=3);
});

test('scope regression catches a side swap and incorrect negative inference',async()=>{
 const c=row('pack-removal-is-not-refutation'),actual=await runScopeScenario(c);
 assert.ok(assessScopeScenario(c,actual).passed);
 const swapped=structuredClone(actual);
 [swapped.result.left,swapped.result.right]=[swapped.result.right,swapped.result.left];
 assert.ok(assessScopeScenario(c,swapped).checks.some(x=>x.name==='right.judgment'&&!x.passed));
 const wrong=structuredClone(actual);
 wrong.result.right.judgment='refuted';
 assert.ok(assessScopeScenario(c,wrong).checks.some(x=>x.name==='right.judgment'&&!x.passed));
});

test('scope regression catches source smuggling, atom drift and empty proof binding',async()=>{
 const c=row('activation-inclusive'),actual=await runScopeScenario(c);
 assert.ok(assessScopeScenario(c,actual).passed);
 const wrong=structuredClone(actual);
 wrong.result.left.sources.push(wrong.result.right.sources[0]);
 wrong.result.right.proposition.polarity='negative';
 wrong.result.right.proofId='';
 const result=assessScopeScenario(c,wrong);
 for(const label of ['left.source-ids','right.canonical-proposition','right.proof-id']){
  assert.ok(result.checks.some(x=>x.name===label&&!x.passed));
 }
});

test('scope regression rejects a reported result from an invalid request',()=>{
 const c=row('identical-normalized-scope');
 const fake={response:{ok:false,reason:'comparison-same-scope'},result:{status:'same-judgment'}};
 assert.equal(assessScopeScenario(c,fake).passed,false);
});
