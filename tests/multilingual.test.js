import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {analyzeLanguage,detectLanguage,sameMeaning,proofSignature,lexiconStats,renderEnglish,validateRealization} from '../src/multilingual/semantic-interface.js';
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
