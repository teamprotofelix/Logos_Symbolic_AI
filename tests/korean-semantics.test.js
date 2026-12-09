import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {analyzeMorphology} from '../src/modules/korean-morphology.js';
import {vocabularyLookup} from '../src/modules/korean-vocabulary.js';
import {analyzeSemantics,semanticLines,semanticStats} from '../src/modules/korean-semantics.js';
import {predicateFrames} from '../src/data/korean-predicate-frames.js';

const analyze = analyzeSemantics;
const roles = (frame,role)=>frame.roles[role]?.map(v=>v.lemma) ?? [];
const hasIssue = (frame,code)=>frame.unresolved.some(x=>x.code===code);

test('schema and original token evidence survive NFC normalization and morphology reuse',()=>{
 const input='나는 어제 도서관에서 친구를 만났어.';
 const decomposed=input.normalize('NFD');
 const morphology=analyzeMorphology(decomposed);
 const frame=analyze(decomposed,morphology);
 assert.equal(frame.schemaVersion,'1.0');
 assert.deepEqual(frame,analyze(input));
 assert.deepEqual(frame,JSON.parse(JSON.stringify(frame)));
 assert.equal(frame.source,input);
 const place=frame.roles.location[0];
 assert.equal(place.text,'도서관에서');
 assert.equal(frame.source.slice(place.offset,place.end),place.text);
 assert.deepEqual(place.tokenRange,[2,3]);
 assert.equal(morphology.tokens[2].offset,place.offset);
 assert.equal(frame.predicate.lemma,'만나다');
 assert.equal(frame.subject.referent,'user');
 assert.equal(frame.topic.text,'나는');
 assert.equal(frame.epistemicStatus,'user_report');
 assert.equal(frame.analysisStatus,'resolved');
});

test('grammatical object, experiencer and theme are separate',()=>{
 const frame=analyze('나는 커피를 좋아해.');
 assert.equal(frame.components.object[0].lemma,'커피');
 assert.equal(frame.components.object[0].explicit,true);
 assert.equal(frame.roles.theme[0].explicit,false);
 assert.deepEqual(roles(frame,'experiencer'),['나']);
 assert.deepEqual(roles(frame,'agent'),[]);
 assert.equal(frame.predicate.type,'experience');
 assert.equal(frame.subject.explicit,false);
});

test('temporal topic cannot override explicit subject',()=>{
 const frame=analyze('오늘은 날씨가 좋다.');
 assert.equal(frame.subject.lemma,'날씨');
 assert.equal(frame.subject.explicit,true);
 assert.equal(frame.topic.lemma,'오늘');
 assert.deepEqual(roles(frame,'time'),['오늘']);
 assert.equal(frame.predicate.type,'state');
 assert.equal(analyze('동생은 학교에 갔어.').subject,null);
});

test('relative time is preserved alongside scheduling modality',()=>{
 const frame=analyze('다음 주에 부산으로 여행을 갈 거야.');
 assert.deepEqual(roles(frame,'time'),['다음 주']);
 assert.equal(frame.roles.time[0].text,'다음 주에');
 assert.equal(frame.tense,'prospective');
 assert.equal(frame.eventStatus,'prospective');
 assert.equal(frame.predicate.lemma,'가다');
 assert.equal(frame.roles.time[0].date,undefined);
 assert.deepEqual(roles(analyze('오늘 아침에 커피를 마셨어.'),'time'),['오늘 아침']);
 assert.deepEqual(roles(analyze('나는 오후 3시에 책을 읽었어.'),'time'),['오후 3 시']);
});

test('destination and source are grounded in motion frames',()=>{
 const frame=analyze('나는 서울에서 부산으로 갔어.');
 assert.deepEqual(roles(frame,'source'),['서울']);
 assert.deepEqual(roles(frame,'destination'),['부산']);
 assert.deepEqual(roles(frame,'mover'),['나']);
 const different=analyze('나는 서울에서 책을 읽었어.');
 assert.deepEqual(roles(different,'location'),['서울']);
 assert.deepEqual(roles(different,'source'),[]);
 const marginal=analyze('내가 공원에서 걸어.');
 assert.ok(marginal.alternatives.some(c=>c.kind==='predicate' || c.roles?.includes('location')));
});

test('instrument, companion, manner and quantity are grounded in their constructions',()=>{
 const frame=analyze('친구가 동생과 함께 연필로 편지를 천천히 썼어요.');
 assert.deepEqual(roles(frame,'companion'),['동생']);
 assert.deepEqual(roles(frame,'instrument'),['연필']);
 assert.deepEqual(roles(frame,'manner'),['천천히']);
 assert.deepEqual(roles(analyze('내가 잔을 두 개 샀어.'),'quantity'),['두 개']);
});

test('recipient and provider reverse across transfer and receipt',()=>{
 const give=analyze('친구가 나에게 선물을 줬어.');
 const receive=analyze('나는 친구에게서 선물을 받았어.');
 for (const frame of [give,receive]) {
  assert.deepEqual(roles(frame,'provider'),['친구']);
  assert.deepEqual(roles(frame,'recipient'),['나']);
  assert.deepEqual(roles(frame,'theme'),['선물']);
 }
 assert.deepEqual(roles(analyze('누나가 친구한테 편지를 보냈어.'),'recipient'),['친구']);
});

test('states, past tense, honorifics and speech levels are distinct',()=>{
 const frame=analyze('선생님께서 학교에 가셨습니다.');
 assert.equal(frame.honorific,true);
 assert.equal(frame.tense,'past');
 assert.equal(frame.speechLevel,'formal');
 assert.equal(frame.predicate.lemma,'가다');
 assert.equal(analyze('나는 오늘 피곤해.').tense,'unknown');
 assert.equal(analyze('나는 오늘 행복해.').predicate.type,'state');
 assert.deepEqual(roles(analyze('친구가 슬퍼해.'),'experiencer'),['친구']);
});

test('all eight event-status regression scenarios remain distinct',()=>{
 const examples=[
  ['나는 밥을 먹었어.','reported','positive','user_report'],
  ['나는 밥을 먹지 않았어.','negated','negative','user_report'],
  ['나는 밥을 먹고 싶어.','desire','positive','user_report'],
  ['나는 밥을 먹을 수 있어.','ability','positive','user_report'],
  ['나는 밥을 먹을 수 없어.','inability','negative','user_report'],
  ['밥을 먹었니?','queried','positive','query'],
  ['밥을 먹지 마.','prohibition','negative','directive'],
  ['밥을 먹으면 공부할 거야.','hypothetical','positive','conditional']
 ];
 for (const [input,event,polarity,epistemic] of examples) {
  const frame=analyze(input);
  assert.equal(frame.eventStatus,event,input);
  assert.equal(frame.polarity,polarity,input);
  assert.equal(frame.epistemicStatus,epistemic,input);
 }
});

test('short negation, inability, progress, obligation and proposals are bounded',()=>{
 const cases=[
  ['나는 편지를 안 썼어.','negated'],
  ['나는 편지를 못 썼어.','inability'],
  ['나는 책을 읽지 못했어.','inability'],
  ['나는 책을 읽고 있어.','progress'],
  ['나는 책을 읽어야 해.','obligation'],
  ['같이 가자.','proposed']
 ];
 for (const [input,event] of cases) assert.equal(analyze(input).eventStatus,event,input);
});

test('WH target follows the verb frame and the grammatical marker',()=>{
 const examples=[
  ['누가 밥을 먹었니?','agent'],['무엇을 먹었니?','object'],
  ['어디에 갔니?','destination'],['어디에서 공부했니?','location'],
  ['언제 출발했니?','time'],['왜 울었니?','reason'],['어떻게 만들었니?','manner'],
  ['누구에게 줬니?','recipient'],['몇 개 먹었니?','quantity'],['누구한테서 책을 받았니?','provider']
 ];
 for (const [input,role] of examples) {
  const frame=analyze(input);
  assert.equal(frame.query.type,'wh',input);
  assert.equal(frame.query.requestedRole,role,input);
  assert.equal(frame.epistemicStatus,'query',input);
  assert.ok(frame.query.evidence[0].text,input);
 }
 assert.equal(analyze('누가 무엇을 먹었니?').query.requestedRoles.length,2);
});

test('polar questions distinguish explicit LOGOS, user, third-party and omitted references',()=>{
 for (const [input,about] of [
  ['로고스는 밥을 먹었니?','logos'],['내가 밥을 먹었니?','user'],
  ['친구가 밥을 먹었니','third_party'],['너는 밥을 먹었어?','addressee'],['밥을 먹었니?','unknown']
 ]) {
  const frame=analyze(input);
  assert.equal(frame.query.type,'polar',input);
  assert.equal(frame.query.about,about,input);
 }
});

test('predicate ambiguity preserves both readings and explains a favored reading',()=>{
 const uncertain=analyze('걸었어요.');
 assert.equal(uncertain.predicate,null);
 assert.equal(uncertain.eventStatus,'undetermined');
 assert.deepEqual(new Set(uncertain.alternatives.map(a=>a.lemma)),new Set(['걷다','걸다']));
 for (const [input,lemma,other] of [['길을 걸었어요.','걷다','걸다'],['전화를 걸었어요.','걸다','걷다']]) {
  const frame=analyze(input);
  assert.equal(frame.predicate.lemma,lemma);
  assert.ok(frame.appliedRules.some(id=>id.startsWith('sem.collocation.')));
  assert.ok(frame.alternatives.some(a=>a.lemma===other));
 }
});

test('homonyms retain unresolved senses and independent grammatical structure',()=>{
 const eye=analyze('눈이 좋아요.');
 const pear=analyze('나는 배를 좋아해요.');
 assert.equal(eye.analysisStatus,'ambiguous');
 assert.equal(pear.analysisStatus,'ambiguous');
 assert.ok(hasIssue(eye,'lexical-sense'));
 assert.ok(hasIssue(pear,'lexical-sense'));
 assert.equal(pear.components.object[0].lemma,'배');
});

test('omitted subject and bare noun do not become established slots',()=>{
 for (const text of ['밥 먹었어.','어제 학교에 갔어.','피곤해.','책 읽고 싶어.']) {
  const frame=analyze(text);
  assert.equal(frame.subject,null,text);
  assert.equal(frame.analysisStatus,'partial',text);
  assert.ok(hasIssue(frame,'subject-unresolved'),text);
 }
 const frame=analyze('밥 먹었어.');
 assert.equal(frame.components.object,undefined);
 assert.ok(frame.alternatives.some(a=>a.kind==='implicit-case' && a.lemma==='밥'));
});

test('limited clauses preserve local negation and do not invent a causal link',()=>{
 const negative=analyze('나는 먹지 않고 학교에 갔어.');
 assert.deepEqual(negative.clauses.map(c=>[c.predicate.lemma,c.polarity]),[['먹다','negative'],['가다','positive']]);
 const causal=analyze('비가 와서 집에 있었어.');
 assert.equal(causal.clauses[0].relation,'cause_or_sequence');
 assert.ok(causal.alternatives.some(a=>a.relations?.includes('reason')));
 assert.deepEqual(roles(causal,'reason'),[]);
 const conditional=analyze('시간이 있으면 책을 읽을 거야.');
 assert.ok(conditional.clauses.every(c=>c.eventStatus==='hypothetical'));
 assert.deepEqual(conditional.clauses.map(c=>c.conditionalRole),['antecedent','consequent_candidate']);
 assert.equal(analyze('피곤하지만 공부했어.').clauses[0].relation,'contrast');
});

test('nested auxiliaries, embedded clauses and multiple sentences stay partial',()=>{
 for (const input of [
  '나는 먹고 싶지 않아.','나는 안 먹고 싶어.','친구는 내가 읽은 책을 샀어요.',
  '친구가 먹었다고 했어.','친구가 “이겼어”라고 말했어.','나는 학교에 갔어. 밥을 먹었어.'
 ]) {
  const frame=analyze(input);
  assert.equal(frame.analysisStatus,'partial',input);
  assert.notEqual(frame.eventStatus,'reported',input);
  assert.ok(hasIssue(frame,'unsupported-scope'),input);
 }
});

test('invalid case chains, unknown words and unregistered verbs remain conservative',()=>{
 const bad=analyze('나는 사과를가 먹었어.');
 assert.equal(bad.components.object,undefined);
 assert.equal(bad.eventStatus,'undetermined');
 assert.ok(hasIssue(bad,'unparsed-token'));
 assert.equal(analyze('나는 뽀로뚱했다.').analysisStatus,'unknown');
 const unregistered=analyze('사람이 공을 찼다.');
 assert.equal(unregistered.predicate?.lemma,'차다');
 assert.equal(unregistered.predicate?.type,'unknown');
 assert.deepEqual(roles(unregistered,'theme'),[]);
 assert.ok(hasIssue(unregistered,'predicate-frame-unavailable'));
});

test('input, token, candidates and clause limits prevent a resolved frame',()=>{
 for (const input of [
  '나는 '.repeat(101)+'밥을 먹었어.',
  '나'.repeat(1250),
  '나는 먹고 읽고 자고 웃고 울었어.'
 ]) {
  const frame=analyze(input);
  assert.equal(frame.truncated,true,input.slice(0,50));
  assert.equal(frame.predicate,null);
  assert.ok(hasIssue(frame,'analysis-limit'));
 }
 const morphology=analyzeMorphology('먹었어');
 morphology.tokens[0].candidates=Array(30).fill(morphology.tokens[0].candidates[0]);
 const capped=analyze('먹었어',morphology);
 assert.equal(capped.truncated,true);
 assert.ok(capped.alternatives.length<=24);
 assert.equal(new Engine().respond('나'.repeat(1201)).rule,'input.invalid');
});

test('semantic and morphology commands analyze the body and preserve original routing',()=>{
 const engine=new Engine();
 for (const command of ['의미 분석:','문장 분석：','문장 구조:']) {
  const response=engine.respond(command+' 나는 서울에서 부산으로 갔어.');
  assert.equal(response.rule,'semantics.analyze');
  assert.equal(response.morphology.tokens[0].offset,0);
  assert.equal(response.morphology.tokens[0].surface,'나는');
  assert.equal(response.semantics.predicate.lemma,'가다');
 }
 assert.equal(engine.respond('의미 분석:').semantics.analysisStatus,'unknown');
 const morphology=engine.respond('형태소 분석: 나는 책을 읽었어.');
 assert.equal(morphology.rule,'morphology.analyze');
 assert.equal(morphology.semantics.source,'나는 책을 읽었어.');
 assert.equal(engine.respond('어휘 분석: 사과를').module,'vocabulary');
});

test('existing rules retain priority and semantic outputs never write memory',()=>{
 const engine=new Engine();
 assert.equal(engine.respond('안녕').module,'smalltalk');
 assert.equal(engine.respond('2+3*4').module,'math');
 assert.equal(engine.respond('LLM이 뭐야?').module,'knowledge');
 assert.equal(engine.respond('기억: 색=파랑').rule,'memory.set');
 for (const input of ['밥을 먹었니?','나는 어제 공원에서 달렸어.','나는 오늘 외계인이 아니야.']) {
  assert.ok(engine.respond(input).semantics);
 }
 assert.deepEqual(Object.entries(engine.ctx.memory),[['색','파랑']]);
 assert.equal(engine.respond('이것으로 암흑에너지를 측정할 수 있을까?').unknown,true);
});

test('semantic response quotes a supported report without inventing a fact',()=>{
 const e=new Engine();
 const statement=e.respond('나는 어제 도서관에서 책을 읽었어.');
 assert.equal(statement.rule,'semantics.dialogue');
 assert.match(statement.text,/어제 도서관에서 책을 읽었어/);
 const desire=e.respond('나는 내일 친구를 만나고 싶어.');
 assert.equal(desire.semantics.eventStatus,'desire');
 assert.match(desire.text,/만나고 싶어/);
 const negated=e.respond('나는 오늘 밥을 먹지 않았어.');
 assert.equal(negated.semantics.polarity,'negative');
 assert.match(negated.text,/먹지 않/);
});

test('holdout combinations derive roles from familiar patterns with new arguments',()=>{
 const cases=[
  ['할머니께서 아침에 대구에서 인천으로 오셨습니다.',{source:'대구',destination:'인천',time:'아침',mover:'할머니'}],
  ['아버지가 어제 딸에게 우산을 건넸어요.',{time:'어제',provider:'아버지',recipient:'딸',theme:'우산'}],
  ['내가 병원에서 환자에게 음료를 줬어.',{location:'병원',provider:'나',recipient:'환자',theme:'음료'}],
  ['학생이 카페에서 펜으로 이름을 썼어요.',{location:'카페',instrument:'펜',agent:'학생',theme:'이름'}]
 ];
 for (const [input,expected] of cases) {
  const frame=analyze(input);
  for (const [role,value] of Object.entries(expected)) assert.deepEqual(roles(frame,role),[value],input);
 }
});

test('stats derive active data and applied-rule labels stay inspectable',()=>{
 const stats=semanticStats();
 assert.equal(stats.frames,predicateFrames.size);
 assert.ok(stats.frames>=100);
 for (const lemma of predicateFrames.keys()) {
  assert.ok(lemma==='이다' || ['동사','형용사','보조 용언'].includes(vocabularyLookup(lemma)?.pos),lemma);
 }
 assert.ok(semanticLines(analyze('내가 길을 걸었어요.')).some(line=>line.includes('sem.collocation.walk')));
});

test('the domain lexicon supplements morphology without accepting wrong allomorphs',()=>{
 const valid=analyze('내가 붓으로 그림을 그렸어.');
 assert.deepEqual(roles(valid,'instrument'),['붓']);
 assert.ok(valid.appliedRules.includes('sem.nominal.domain'));
 const invalid=analyze('내가 붓로 그림을 그렸어.');
 assert.deepEqual(roles(invalid,'instrument'),[]);
 assert.notEqual(invalid.analysisStatus,'resolved');
});

test('ambiguous honorific requests are not reported events',()=>{
 const frame=analyze('선생님께서 책을 읽으세요.');
 assert.equal(frame.honorific,true);
 assert.equal(frame.eventStatus,'undetermined');
 assert.ok(hasIssue(frame,'honorific-mood-ambiguous'));
});

test('explicit forward time puts both linked clauses in the future',()=>{
 const frame=analyze('나는 내일 밥을 먹고 학교에 갈 거야.');
 assert.deepEqual(frame.clauses.map(c=>[c.predicate.lemma,c.eventStatus]),[
  ['먹다','prospective'],['가다','prospective']
 ]);
 assert.equal(frame.clauses[0].roles.time[0].lemma,'내일');
 assert.ok(frame.clauses[0].appliedRules.includes('sem.time.relation'));
});

test('earlier unmarked events preserve uncertain future, modal and directive scope',()=>{
 const cases=[
  ['밥을 먹고 학교에 갈 거야','prospective'],
  ['밥을 먹고 갈 거야','prospective'],
  ['밥을 먹고 학교에 가고 싶어','desire'],
  ['밥을 먹고 학교에 갈 수 있어','ability'],
  ['밥을 먹고 학교에 갈 수 없어','inability'],
  ['밥을 먹고 학교에 가지 마','prohibition'],
  ['밥을 먹고 학교에 가!','requested'],
  ['밥을 먹고 걸어!','requested']
 ];
 for (const [input,scope] of cases) {
  const frame=analyze(input);
  const [before,after]=frame.clauses;
  assert.equal(before.eventStatus,'undetermined',input);
  assert.equal(before.polarity,'positive',input);
  assert.ok(hasIssue(before,'matrix-scope-ambiguous'),input);
  assert.equal(before.alternatives.find(a=>a.kind==='clause-scope').candidates[1].eventStatus,scope,input);
  assert.notEqual(after.eventStatus,'reported',input);
 }
});

test('explicit past contrast and independent local negation survive scope analysis',()=>{
 const contrast=analyze('어제 밥을 먹었지만 학교에는 가고 싶어.');
 assert.deepEqual(contrast.clauses.map(c=>c.eventStatus),['reported','desire']);
 const sequence=analyze('나는 밥을 먹지 않고 학교에 갈 거야.');
 assert.equal(sequence.clauses[0].eventStatus,'undetermined');
 assert.equal(sequence.clauses[0].polarity,'negative');
 assert.equal(sequence.clauses[1].polarity,'positive');
 const conditional=analyze('공부하고 밥을 먹으면 나는 학교에 갈 거야.');
 assert.ok(conditional.clauses.every(c=>c.eventStatus==='hypothetical'));
});

test('casual and polite endings keep statement and command candidates',()=>{
 for (const input of ['너는 밥을 먹어!','책을 읽어.','내일 학교에 가!','조용히 하세요.','밥을 먹어요.','친구가 책을 읽어!']) {
  const frame=analyze(input);
  assert.equal(frame.eventStatus,'undetermined',input);
  assert.equal(frame.epistemicStatus,'undetermined',input);
  assert.deepEqual(frame.alternatives.find(a=>a.kind==='speech-act').candidates.map(c=>c.sentenceType),
   ['statement','command'],input);
 }
 for (const text of ['나는 밥을 먹어.','친구가 책을 읽어요.','책을 읽었어요.']) {
  assert.equal(analyze(text).eventStatus,'reported',text);
 }
 assert.equal(analyze('책을 읽어요?').sentenceType,'question');
 assert.equal(analyze('밥을 먹지 마.').eventStatus,'prohibition');
});

test('noun plus 하고 does not suppress a competing connective verb',()=>{
 const cases=[
  ['나는 공부하고 학교에 갔어.',['공부하다','가다']],
  ['운동하고 집에 갔어.',['운동하다','가다']],
  ['청소하고 밥을 먹었어.',['청소하다','먹다']],
  ['요리하고 친구를 만났어.',['요리하다','만나다']],
  ['공부하고 책을 읽었어.',['공부하다','읽다']]
 ];
 for (const [text,lemmas] of cases) {
  const frame=analyze(text);
  assert.deepEqual(frame.clauses.map(c=>c.predicate?.lemma),lemmas,text);
  assert.ok(frame.clauses[0].alternatives.find(a=>a.kind==='connective').candidates.some(c=>c.kind==='nominal'),text);
 }
 const coordinated=analyze('공부하고 운동이 중요해.');
 assert.equal(coordinated.clauses[0].eventStatus,'undetermined');
 assert.ok(hasIssue(coordinated.clauses[0],'connective-ambiguity'));
 const companion=analyze('친구하고 같이 학교에 갔어.');
 assert.deepEqual(companion.clauses,[]);
 assert.deepEqual(roles(companion,'companion'),['친구']);
});

test('exclusive and additive particles survive in focus with role and source evidence',()=>{
 const plain=analyze('나는 사과를 먹었어.');
 assert.deepEqual(plain.focus,[]);
 const cases=[
  ['나는 사과만을 먹었어.','exclusive','theme','만','사과만을','사과'],
  ['나는 사과도 먹었어.','additive','theme','도','사과도','사과'],
  ['나는 학교에서만 공부해.','exclusive','location','만','학교에서만','학교'],
  ['나는 내일도 학교에 가.','additive','time','도','내일도','내일']
 ];
 for (const [input,type,target,marker,evidence,lemma] of cases) {
  const frame=analyze(input);
  const [focus]=frame.focus;
  assert.deepEqual([focus.type,focus.target,focus.marker,focus.text,focus.lemma],[type,target,marker,evidence,lemma],input);
  assert.equal(input.slice(focus.offset,focus.end),evidence);
  assert.deepEqual(roles(frame,target),[lemma],input);
  assert.ok(semanticLines(frame).some(line=>line.startsWith('초점 · ')&&line.includes(evidence)));
 }
 assert.equal(analyze('나는 사과만을 먹지 않았어.').polarity,'negative');
});

test('focus with underspecified case keeps candidate roles and stays clause-local',()=>{
 const omitted=analyze('나만 읽어.');
 assert.equal(omitted.focus[0].target,null);
 assert.deepEqual(omitted.focus[0].targetCandidates,['agent','theme']);
 assert.ok(hasIssue(omitted,'focus-target-unresolved'));
 const transfer=analyze('나는 친구도 줬어.');
 assert.equal(transfer.focus[0].target,null);
 assert.ok(transfer.focus[0].targetCandidates.includes('recipient'));
 const clause=analyze('나는 사과만을 먹고 학교에 갔어.');
 assert.equal(clause.clauses[0].focus[0].target,'theme');
 assert.deepEqual(clause.clauses[1].focus,[]);
 assert.deepEqual(clause.focus,[]);
});

test('relative future time sets a prospective event independently of morphology tense',()=>{
 for (const input of [
  '나는 내일 밥을 먹어.','나는 내일 학교에 가.','나는 내일 책을 읽어요.',
  '나는 다음 주에 부산으로 갑니다.','나는 모레 편지를 써요.','나는 다음 달에 출발해.'
 ]) {
  const frame=analyze(input);
  assert.equal(frame.tense,'unknown',input);
  assert.equal(frame.temporalRelation,'future',input);
  assert.equal(frame.eventStatus,'prospective',input);
  assert.equal(frame.epistemicStatus,'user_report',input);
  assert.deepEqual(frame.modality,[],input);
  const [evidence]=frame.temporalEvidence;
  assert.equal(evidence.source,'time-expression',input);
  assert.equal(frame.source.slice(evidence.offset,evidence.end),evidence.text,input);
  assert.ok(frame.appliedRules.includes('sem.time.relation'),input);
  assert.ok(semanticLines(frame).includes('사건 시점 · 미래'),input);
 }
 const presentForm=analyze('나는 내일 학교에 간다.');
 assert.deepEqual([presentForm.tense,presentForm.temporalRelation,presentForm.eventStatus],
  ['present','future','prospective']);
});

test('future negation, past negation and past reports retain their distinctions',()=>{
 const future=analyze('나는 내일 밥을 먹지 않아.');
 const past=analyze('나는 어제 밥을 먹지 않았어.');
 assert.deepEqual([future.eventStatus,future.temporalRelation,future.polarity],['prospective','future','negative']);
 assert.deepEqual([past.eventStatus,past.temporalRelation,past.polarity],['negated','past','negative']);
 const report=analyze('나는 어제 밥을 먹었어.');
 assert.equal(report.eventStatus,'reported');
 assert.equal(report.temporalRelation,'past');
 assert.equal(report.tense,'past');
});

test('conflicting time and tense withhold occurrence and preserve both evidence spans',()=>{
 const frame=analyze('나는 내일 밥을 먹었어.');
 assert.equal(frame.tense,'past');
 assert.equal(frame.temporalRelation,'conflict');
 assert.equal(frame.eventStatus,'undetermined');
 assert.equal(frame.analysisStatus,'partial');
 assert.ok(hasIssue(frame,'temporal-conflict'));
 assert.deepEqual(frame.temporalEvidence.map(e=>[e.source,e.relation,e.text]),[
  ['time-expression','future','내일'],['predicate-tense','past','먹었어']
 ]);
 assert.equal(analyze('나는 어제 밥을 먹을 거야.').temporalRelation,'conflict');
 assert.equal(analyze('나는 어제 내일 밥을 먹어.').eventStatus,'undetermined');
 assert.equal(analyze('너는 내일 밥을 먹었니?').eventStatus,'queried');
});

test('temporal evidence leaves desire, ability, questions, directives and conditions intact',()=>{
 for (const [input,status] of [
  ['나는 내일 밥을 먹고 싶어.','desire'],['나는 내일 밥을 먹을 수 있어.','ability'],
  ['너는 내일 학교에 가니?','queried'],['내일 학교에 가!','undetermined'],
  ['내일 밥을 먹지 마.','prohibition'],['내일 시간이 있으면 책을 읽을 거야.','hypothetical']
 ]) {
  const frame=analyze(input);
  assert.equal(frame.temporalRelation,'future',input);
  assert.equal(frame.eventStatus,status,input);
 }
 assert.ok(analyze('내일 시간이 있으면 책을 읽을 거야.').clauses.every(c=>c.eventStatus==='hypothetical'));
});

test('initial time of a simple sequence does not require final prospective morphology',()=>{
 const frame=analyze('나는 내일 밥을 먹고 학교에 갑니다.');
 assert.deepEqual(frame.clauses.map(c=>[c.temporalRelation,c.eventStatus,c.tense]),[
  ['future','prospective','unknown'],['future','prospective','unknown']
 ]);
 assert.equal(frame.temporalEvidence[0].source,'inherited-time');
 assert.equal(frame.temporalEvidence[0].text,'내일');
 assert.ok(frame.appliedRules.includes('sem.time.scope'));
});

test('ambiguous interclausal temporal scope keeps local and shared candidates',()=>{
 for (const input of [
  '나는 밥을 내일 먹고 학교에 갑니다.',
  '나는 내일 밥을 먹고 친구는 학교에 갑니다.'
 ]) {
  const frame=analyze(input);
  assert.equal(frame.temporalRelation,'unknown',input);
  assert.equal(frame.eventStatus,'undetermined',input);
  assert.ok(hasIssue(frame,'temporal-scope-ambiguous'),input);
  assert.deepEqual(frame.alternatives.find(a=>a.kind==='temporal-scope').candidates,[
   {scope:'local',temporalRelation:'unknown'},{scope:'shared',temporalRelation:'future'}
  ],input);
 }
 const reverse=analyze('나는 밥을 먹고 내일 학교에 갑니다.');
 assert.equal(reverse.clauses[0].eventStatus,'undetermined');
 assert.equal(reverse.clauses[0].alternatives.find(a=>a.kind==='clause-scope').candidates[1].temporalRelation,'future');
});
