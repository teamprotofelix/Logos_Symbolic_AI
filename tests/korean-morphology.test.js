import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {analyzeMorphology,morphologyToken,morphologyStats,morphologyLines} from '../src/modules/korean-morphology.js';
const candidates=(s,lemma)=>morphologyToken(s).candidates.filter(c=>c.lemma===lemma);
const has=(s,lemma,features={})=>assert.ok(candidates(s,lemma).some(c=>Object.entries(features).every(([k,v])=>c.features[k]===v)),`${s} -> ${lemma} ${JSON.stringify(features)}`);
const group=(s,lemma,id,features={})=>assert.ok(analyzeMorphology(s).groups.some(g=>g.lemma===lemma&&g.id===id&&Object.entries(features).every(([k,v])=>g.features[k]===v)),s);
test('dictionary-derived index and stable counts',()=>{const s=morphologyStats();assert.equal(s.lemmas,1512);assert.equal(s.surfaces,58314);assert.deepEqual(s,morphologyStats());});
test('particle allomorphs and stacked particles, contractions',()=>{
 for(const [s,w,p] of [['학교에서','학교','에서'],['책을','책','을'],['친구를','친구','를'],['서울로','서울','로'],['집으로','집','으로'],['학교에서는','학교','는'],['제가','저','가'],['난','나','는'],['친구에게도','친구','도']])assert.ok(candidates(s,w).some(c=>c.particles?.at(-1).surface===p),s);
 for(const [s,w] of [['학교을','학교'],['책를','책'],['서울으로','서울'],['친구이','친구']])assert.ok(!candidates(s,w).some(c=>c.kind==='nominal'),s);
});
test('tense, question, speech level, honorific and condition',()=>{
 for(const [s,w,f] of [['먹어요','먹다',{speech:'polite'}],['먹었니','먹다',{tense:'past',mood:'question'}],['먹겠습니다','먹다',{modal:'intention',speech:'formal'}],['먹으셨어요','먹다',{honorific:true,tense:'past'}],['만났어요','만나다',{tense:'past'}],['먹으면','먹다',{connection:'conditional'}],['읽습니다','읽다',{speech:'formal'}],['갑니다','가다',{speech:'formal'}],['삽니다','살다',{speech:'formal'}],['먹는다','먹다',{tense:'present'}],['사세요','살다',{honorific:true}],['읽는','읽다',{connection:'adnominal'}],['먹은','먹다',{connection:'adnominal'}]])has(s,w,f);
});
test('reviewed irregulars and contractions',()=>{
 for(const [s,w] of [['걸었어요','걷다'],['들어요','듣다'],['추워요','춥다'],['도와요','돕다'],['몰라요','모르다'],['지었어요','짓다'],['하얘요','하얗다'],['파래요','파랗다'],['바빠요','바쁘다'],['써요','쓰다'],['해요','하다'],['돼요','되다'],['와요','오다'],['마셔요','마시다'],['봐요','보다'],['추우면','춥다'],['걸으면','걷다'],['지으면','짓다'],['말랐어요','마르다']])has(s,w);
 for(const [s,w] of [['걷어요','걷다'],['춥어요','춥다'],['모르어요','모르다'],['살세요','살다'],['학교을','학교']])assert.equal(candidates(s,w).length,0,s);
});
test('multi-eojeol construction candidates',()=>{
 for(const [s,l,id,f] of [['먹고 싶어','먹다','desire',{}],['먹지 않았어','먹다','negative',{tense:'past'}],['먹을 수 있어','먹다','ability',{}],['먹을 수 없어요','먹다','inability',{}],['먹어야 해','먹다','obligation',{}],['먹지 마','먹다','prohibition',{mood:'command'}],['읽고 있어','읽다','progress',{}],['안 먹었어','먹다','negative',{tense:'past'}],['못 먹었어','먹다','inability',{tense:'past'}],['먹지 못했어요','먹다','inability',{tense:'past'}]])group(s,l,id,f);
 assert.equal(analyzeMorphology('먹고. 싶어').groups.length,0);assert.equal(analyzeMorphology('먹을 수, 있어').groups.length,0);
});
test('ambiguity, unknown, punctuation, bounds and immutable shared candidates',()=>{
 assert.equal(morphologyToken('걸었어요').status,'ambiguous');has('걸었어요','걷다');has('걸었어요','걸다');assert.equal(morphologyToken('쿼잉뿌엥').status,'unknown');assert.equal(morphologyToken('?').status,'punctuation');assert.equal(analyzeMorphology('먹었니?').question,true);assert.equal(analyzeMorphology('학교 '.repeat(101)).truncated,true);assert.equal(analyzeMorphology('학교 '.repeat(100)).truncated,false);assert.equal(analyzeMorphology('가'.repeat(1201)).truncated,true);has('먹었어요'.normalize('NFD'),'먹다');assert.ok(Object.isFrozen(candidates('먹었어요','먹다')[0].features));
});
test('commands and ordinary replies expose morphology, existing rule precedence preserved',()=>{
 const e=new Engine();for(const q of ['형태소 분석: 학교에서 친구를 만났어요','문법 분석: 먹지 않았어','어미 분석: 먹었니?']){const r=e.respond(q);assert.equal(r.rule,'morphology.analyze');assert.ok(r.morphology.tokens.length);assert.match(r.text,/후보/);}
 assert.equal(e.respond('안녕하세요').rule,'smalltalk.greeting');assert.ok(e.respond('너는 누구니?').morphology.tokens.length);assert.ok(e.respond('학교에서 친구를 만났어요').morphology.tokens.some(t=>t.candidates.some(c=>c.lemma==='만나다')));assert.match(morphologyLines(analyzeMorphology('걸었어요')).join(' '),/중의적/);
});
test('bounded dialogue using first-person constructions; negation not treated as positive',()=>{
 for(const [q,rule] of [['나는 책을 읽고 싶어','desire'],['나는 책을 읽지 않았어','negative'],['저는 책을 읽고 있어요','progress'],['나는 책을 읽을 수 있어','ability'],['나는 책을 읽을 수 없어','inability'],['나는 책을 읽었어요.','past']])assert.equal(new Engine().respond(q).rule,'morphology.'+rule,q);
 for(const q of ['너는 책을 읽고 싶어','나는 책을 읽었어요?','나는 책을 읽고 싶어, 그리고 잤어','나는 책을 읽고 싶었어','나는 쿼잉뿌엥을 읽고 싶어','나는 책을 읽지 마','나는 책을 읽을 수 있어?'])assert.ok(!new Engine().respond(q).rule.startsWith('morphology.'),q);
});
test('copula endings after nouns with and without final consonants',()=>{
 for(const [s,w,f] of [['학생입니다','학생',{speech:'formal'}],['학생이에요','학생',{speech:'polite'}],['친구예요','친구',{speech:'polite'}],['학생이었어요','학생',{tense:'past'}],['친구였어요','친구',{tense:'past'}],['학생인가요','학생',{mood:'question'}]])assert.ok(candidates(s,w).some(c=>c.kind==='copula'&&Object.entries(f).every(([k,v])=>c.features[k]===v)),s);
 assert.ok(!candidates('학생예요','학생').some(c=>c.kind==='copula'));assert.ok(!candidates('친구이에요','친구').some(c=>c.kind==='copula'));
});

// Independent review regressions: exact ordered chain, not just any suffix match.
test('review patch: compatible particle transitions and invalid stacking',()=>{
 for(const [surface,lemma,parts] of [
 ['학교에서는','학교',['학교','에서','는']],['학교에서만','학교',['학교','에서','만']],['학교에서부터','학교',['학교','에서','부터']],['학교에서까지','학교',['학교','에서','까지']],['친구에게도','친구',['친구','에게','도']],['집으로는','집',['집','으로','는']],['서울로만','서울',['서울','로','만']],['학교만이','학교',['학교','만','이']],['학교만을','학교',['학교','만','을']],['학교까지는','학교',['학교','까지','는']],['학교만은','학교',['학교','만','은']]
 ])assert.ok(candidates(surface,lemma).some(c=>c.kind==='nominal'&&JSON.stringify(c.parts)===JSON.stringify(parts)),surface);
 for(const surface of ['학교는도','학교를도','학교가도','학교의도','학교도는','학교만만','학교에서은','학교만가','학교까지은','학교에서에서','학교는만','학교로으로'])assert.ok(!candidates(surface,'학교').some(c=>c.kind==='nominal'),surface);
});
test('review patch: present and past honorific formal endings',()=>{
 for(const [surface,lemma] of [['먹으십니다','먹다'],['하십니다','하다'],['사십니다','살다'],['들으십니다','듣다'],['도우십니다','돕다'],['지으십니다','짓다']])has(surface,lemma,{honorific:true,speech:'formal'});
 has('먹으십니까','먹다',{honorific:true,speech:'formal',mood:'question'});
 has('먹으셨습니다','먹다',{honorific:true,speech:'formal',tense:'past'});
 has('먹으셨습니까','먹다',{honorific:true,speech:'formal',tense:'past',mood:'question'});
 for(const [s,l] of [['먹십니다','먹다'],['살십니다','살다'],['하으십니다','하다'],['듣으십니다','듣다'],['돕으십니다','돕다']])assert.equal(candidates(s,l).length,0,s);
});
test('review patch: preserve regular and irregular homograph forms',()=>{
 for(const s of ['물으면','묻으면'])has(s,'묻다',{connection:'conditional'});
 for(const s of ['물어요','묻어요'])has(s,'묻다',{speech:'polite'});
 for(const s of ['물을','묻을'])has(s,'묻다',{connection:'prospective'});
 for(const s of ['물으십니다','묻으십니다'])has(s,'묻다',{honorific:true,speech:'formal'});
 has('아니에요','아니다',{speech:'polite'});assert.equal(candidates('아니예요','아니다').length,0);
 has('걸었어요','걷다');has('걸었어요','걸다');
});
test('review patch: engine exposes corrected candidates in ordinary and explicit analysis',()=>{
 const engine=new Engine();
 const a=engine.respond('형태소 분석: 학교는도 먹으십니다 물으면 아니에요').morphology;
 assert.ok(!a.tokens[0].candidates.some(c=>c.lemma==='학교'&&c.kind==='nominal'));
 for(const [i,lemma] of [[1,'먹다'],[2,'묻다'],[3,'아니다']])assert.ok(a.tokens[i].candidates.some(c=>c.lemma===lemma));
 assert.equal(engine.respond('안녕하세요').rule,'smalltalk.greeting');
});
