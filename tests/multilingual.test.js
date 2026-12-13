import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {analyzeLanguage,detectLanguage,sameMeaning,proofSignature,lexiconStats,renderEnglish,validateRealization,languageResponse} from '../src/multilingual/semantic-interface.js';
import {evaluateMultilingual} from '../scripts/benchmark-multilingual.mjs';
test('multilingual: exact registered concept IDs and bounded language detection',()=>{
 const a=analyzeLanguage('고래는 동물인가?'),b=analyzeLanguage('Are whales animals?');
 assert.equal(sameMeaning(a,b),true);assert.deepEqual(a.canonical.typedArguments,['class.whale','class.animal']);
 assert.equal(detectLanguage('CPU는 무엇인가?').code,'ko');assert.equal(detectLanguage('2 + 3 * 4').code,'und');assert.equal(detectLanguage('AI').code,'und');
 assert.equal(detectLanguage('What is 이진 탐색?').code,'mixed');assert.equal(detectLanguage('鲸是动物吗？').code,'unsupported');
 assert.ok(lexiconStats().bilingual>=100);assert.match(lexiconStats().digest,/^[a-f0-9]{64}$/);
});
test('multilingual: existing proof, replay and output language preservation',()=>{
 const a=new Engine().respond('고래는 동물인가?',{outputLanguage:'en'}),b=new Engine().respond('Is a whale an animal?',{outputLanguage:'ko'});
 assert.deepEqual(proofSignature(a),proofSignature(b));assert.equal(a.reasoning.proofVerified,true);
 assert.match(a.text,/Registered evidence supports/);assert.match(b.text,/분류 관계/);
 assert.equal(a.language.validation.status,'verified-structure');
});
test('multilingual: surface fault injection rejects polarity, role, judgment, evidence and scope drift',()=>{
 const e=new Engine(),f=analyzeLanguage('Is a whale an animal?'),r=e.respond(f.route),s=renderEnglish(f,r);
 assert.equal(validateRealization(f,r,s).ok,true);
 for(const bad of [s.replace('is classified','is not classified'),s.replace('"whale"','"cat"'),s.replace('"animal"','"plant"'),s.replace('supports','refutes'),s.replace('Context: public','Context: pack'),s.replace('Evidence IDs:','Evidence IDs: fabricated,')])assert.equal(validateRealization(f,r,bad).ok,false,bad);
 const q=analyzeLanguage('Convert 2 km to meters.'),v=e.respond(q.route),t=renderEnglish(q,v);assert.equal(validateRealization(q,v,t).ok,true);assert.equal(validateRealization(q,v,t.replace('2000 m','20 m')).ok,false);assert.equal(validateRealization(q,v,t.replace('2000 m','2000 kg')).ok,false);
});
test('multilingual: immediate context switching and reset',()=>{
 const e=new Engine();e.respond('고래는 동물인가?');assert.match(e.respond('Why?').rule,/dialogue.explain/);
 e.respond('고래는 동물인가?');const r=e.respond('What about dolphins?');assert.equal(r.reasoning?.status,'supported');assert.deepEqual(r.reasoning.proof.query.typedArguments,['class.dolphin','class.animal']);
 assert.equal(e.respond('What about unicorns?').unknown,true);assert.equal(e.respond('Why?').unknown,true);
 assert.equal(new Engine().respond('What about dolphins?').unknown,true);
});
test('multilingual: no memory authority and language-setting validation',()=>{
 const e=new Engine();e.respond('사건 기억: 나는 어제 책을 읽었어.');const before=e.episodes.store.view().count;
 e.respond('Is a whale an animal?');assert.equal(e.episodes.pendingView(),null);
 assert.equal(e.respond('Remember my name is Eve.').unknown,true);assert.equal(e.ctx.memory['이름'],undefined);assert.equal(e.episodes.store.view().count,before);
 assert.equal(e.respond('Is a whale an animal?',{outputLanguage:'fr'}).unknown,true);
});
test('multilingual: fixed developer-written fixture gates',()=>{
 const r=evaluateMultilingual();assert.equal(r.summary.failed,0,JSON.stringify(r.rows.filter(x=>!x.ok)));assert.ok(r.summary.total>=100);
});

test('multilingual P1: wrong proof must never retain confidence, proof, evidence or context in either language',()=>{
 const frame=analyzeLanguage('Is a whale an animal?'),e=new Engine();
 const genuine=e.respond('고래는 동물인가?'),wrong=e.respond('고양이는 동물인가?');
 const validText=renderEnglish(frame,genuine);
 assert.equal(validateRealization(frame,genuine,validText).ok,true);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const injected=[wrong,{...genuine,reasoning:{...genuine.reasoning,proofVerified:false}},{...genuine,reasoning:{...genuine.reasoning,status:'refuted'}},
  {...genuine,reasoning:{...genuine.reasoning,proof:{...genuine.reasoning.proof,complete:false}}},
  {...genuine,reasoning:{...genuine.reasoning,proof:{...genuine.reasoning.proof,snapshotId:'stale-snapshot'}}}];
 for(const field of ['typedArguments','polarity','predicateId','contextId','scope','at']){
  const x=clone(genuine);x.reasoning.proof.query[field]=({typedArguments:['class.cat','class.animal'],polarity:'negative',predicateId:'part_of',contextId:'private',scope:'other',at:42})[field];injected.push(x);
 }
 for(const field of ['premiseIds','evidenceIds','ruleIds','conflictPremiseIds','conflictEvidenceIds']){
  const x=clone(genuine);x.reasoning.proof.positiveProof[field]=['fabricated'];injected.push(x);
 }
 for(const bad of injected){
  assert.equal(validateRealization(frame,bad,validText).ok,false);
  for(const lang of ['en','ko']){
   const out=languageResponse(frame,bad,lang);
   assert.equal(out.unknown,true);assert.equal(out.confidence,'unknown');assert.equal(out.language.validation.ok,false);
   assert.equal(out.reasoning,undefined);assert.equal(out.packEvidence,undefined);assert.equal(out.queryPlan,undefined);
   assert.equal(out.metaAudit.action,'withhold');assert.deepEqual(out.metaAudit.evidenceIds,[]);
   assert.doesNotMatch(out.text,/p\.cat|e\.cat|Registered evidence supports/);
  }
 }
});
test('multilingual P1: four-state result and wrong pack proof boundaries',()=>{
 const frame=analyzeLanguage('Is a whale a fish?'),r=new Engine().respond(frame.route);
 const v=languageResponse(frame,r,'en');assert.equal(v.unknown,true);assert.equal(v.confidence,'unknown');assert.match(v.text,/insufficient/);assert.equal(v.language.validation.ok,true);
 const f=analyzeLanguage('Is a binary search a search algorithm?'),p=new Engine().respond(f.route),q=new Engine().respond('지식 논리: 스택 | is_a | 추상 자료형');
 assert.equal(languageResponse(f,p,'en').unknown,undefined);
 for(const bad of [q,{...p,packEvidence:{...p.packEvidence,asOf:'2000-01-01'}},{...p,packEvidence:{...p.packEvidence,snapshotId:'stale'}}]){
  const out=languageResponse(f,bad,'en');assert.equal(out.unknown,true);assert.equal(out.packEvidence,undefined);assert.equal(out.language.validation.ok,false);
 }
});
test('multilingual P2: Calculate detection, mixed unsupported scripts, agreement, legacy math',()=>{
 const e=new Engine();
 for(const [input,expected] of [['Calculate 7 minus 10.', '-3'],['Calculate 12 multiplied by 4.', '48'],['Calculate 10 divided by 4.', '2.5']]){
  assert.equal(detectLanguage(input).code,'en');const r=e.respond(input);assert.equal(r.queryPlan?.stepResults[0].typedValue.value,expected);assert.equal(r.language.validation.ok,true);
 }
 assert.equal(e.respond('calculate 2+3').rule,'math.arithmetic');
 for(const input of ['고래は動物ですか?','고래是动物吗?','고래 кит?','Is a whale animals?','Is a whale a animal?','Are whales animal?']){
  assert.equal(analyzeLanguage(input).status,'withheld',input);assert.equal(e.respond(input).unknown,true,input);
 }
});
test('multilingual P2: a supertype question reports the first verified classification, not merely yes/no',()=>{
 const a=analyzeLanguage('고래는 어떤 동물인가?'),b=analyzeLanguage('What kind of animal is a whale?');
 assert.equal(sameMeaning(a,b),true);assert.equal(a.canonical.intent,'supertype');
 const e=new Engine(),en=e.respond('What kind of animal is a whale?'),ko=e.respond('고래는 어떤 동물인가?');
 assert.match(en.text,/Verified path first classification: "mammal"/);assert.match(ko.text,/검증된 경로의 첫 분류: 포유류/);
 assert.deepEqual(proofSignature(en),proofSignature(ko));
 const raw=new Engine().respond(b.route),bad=renderEnglish(b,raw).replace('first classification: "mammal"','first classification: "fish"');
 assert.equal(validateRealization(b,raw,bad).ok,false);
});
test('multilingual P1: output withholding invalidates stale references; same meaning in both languages',()=>{
 const e=new Engine();e.respond('고래는 동물인가?');
 assert.equal(e.respond('고래は動物ですか?').unknown,true);
 assert.equal(e.respond('Why?').unknown,true);
 assert.equal(e.respond('What about dolphins?').unknown,true);
 e.respond('Is a whale an animal?');assert.match(e.respond('그 근거를 알려줘.').text,/고래/);
 e.respond('Is a whale a fish?');assert.equal(e.respond('What about dolphins?').unknown,true);
});
