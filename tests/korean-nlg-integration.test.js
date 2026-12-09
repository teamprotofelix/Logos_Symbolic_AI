// These checks require the actual v0.1.6 repository, not the isolated development fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {analyzeSemantics} from '../src/modules/korean-semantics.js';
import {generateSentence,generateConjugation,planUtterance,validateGeneration,generationStats,planDialogue} from '../src/modules/korean-nlg.js';
test('NLG actual analyzer: past report roundtrip preserves known core semantics',()=>{
 const f=analyzeSemantics('나는 어제 도서관에서 책을 읽었어.');const p=planUtterance(f,{speechLevel:'formal'});assert.equal(p.ok,true,JSON.stringify(p.unsupported));
 const out=generateSentence(p.plan);assert.equal(out.ok,true,JSON.stringify(out.validation));assert.equal(out.text,'저는 어제 도서관에서 책을 읽었습니다.');assert.equal(out.validation.status,'verified');
 assert.equal(validateGeneration(p.plan,'저는 어제 도서관에서 밥을 먹었습니다.').status,'conflict');
});
test('NLG actual analyzer: conflicting and nested inputs are not recast as reports',()=>{
 for(const text of ['나는 내일 밥을 먹었어.','읽고 싶지 않아.','읽지 않고 싶어.','시간이 있으면 책을 읽을 거야.','밥을 먹었니?']){
  const f=analyzeSemantics(text);const p=planUtterance(f,{purpose:'acknowledgement'});assert.equal(p.ok,false,text);
 }
});
test('NLG actual dialogue ambiguity retains predicate candidates and does not select one',()=>{
 const f=analyzeSemantics('걸었어요.');const d=planDialogue(f);assert.equal(d.strategy,'clarify');assert.ok(d.clarification.candidates.includes('걷다'));assert.ok(d.clarification.candidates.includes('걸다'));
});
test('NLG engine explicit commands, preserved old priority, and no memory write',()=>{
 const engine=new Engine();const old=engine.respond('안녕');assert.equal(old.module,'smalltalk');assert.equal(engine.respond('2+3*4').module,'math');
 const morph=engine.respond('형태소 분석: 나는 책을 읽었어.');assert.equal(morph.rule,'morphology.analyze');
 const generated=engine.respond('말투 변환: 격식체 | 나는 어제 도서관에서 책을 읽었어.');assert.equal(generated.module,'nlg');assert.equal(generated.generation.ok,true);assert.match(generated.text,/읽었습니다/);assert.equal(Object.keys(engine.ctx.memory).length,0);
 assert.equal(engine.respond('문장 생성: {invalid').generation.ok,false);
});
test('NLG actual registry metrics distinguish support from analysis candidates',()=>{
 const s=generationStats();assert.ok(s.lemmas>40&&s.lemmas<1512);assert.ok(s.frameLemmas<=129);assert.equal(s.speechLevels,4);assert.equal(s.strategies,7);assert.equal(generateConjugation('걷다',{tense:'past'}).text,'걸었어요');
});
