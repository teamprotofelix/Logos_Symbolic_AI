import test from 'node:test';
import assert from 'node:assert/strict';
import {generationMorphology} from '../src/modules/korean-morphology.js';
import {predicateFrames} from '../src/data/korean-predicate-frames.js';
import {createRealizer} from '../src/nlg/realization.js';
import {normalizePlan} from '../src/nlg/sentence-plan.js';
const g=createRealizer(generationMorphology,predicateFrames);
const base=(lemma='읽다',extra={})=>({predicate:{lemma},subject:{lemma:'나',referent:'user',particle:'는'},arguments:[{role:'theme',lemma:'책'}],speechLevel:'polite',tense:'past',...extra});
const text=(plan)=>{const r=g.realize(plan);assert.equal(r.ok,true,JSON.stringify(r.unsupported));return r.text;};
test('NLG particles: consonant, vowel, and rieul allomorphs',()=>{
 for(const [n,role,out] of [['책','object','책을'],['사과','object','사과를'],['학교','subject','학교가'],['학생','subject','학생이'],['서울','destination','서울로'],['부산','destination','부산으로'],['연필','instrument','연필로'],['친구','companion','친구와'],['학생','companion','학생과'],['나','subject','내가'],['저','subject','제가'],['너','subject','네가']])assert.equal(g.selectParticle(n,role).text,out);
});
test('NLG particle chains are shared and malformed combinations refused',()=>{
 assert.equal(g.selectParticle('학교','location',{chain:['에서','는']}).text,'학교에서는');
 assert.equal(g.selectParticle('학교','location',{focus:'exclusive'}).text,'학교에서만');
 assert.equal(g.selectParticle('친구','recipient',{focus:'additive'}).text,'친구에게도');
 assert.equal(g.selectParticle('책','object',{chain:['만','을']}).text,'책만을');
 for(const [n,role,opts] of [['서울','destination',{particle:'으로'}],['책','object',{particle:'를'}],['학교','topic',{chain:['는','도']}],['학교','object',{chain:['를','도']}],['AI','subject',{}],['3','object',{}],['책','object',{particle:'뭐야'}]])assert.equal(g.selectParticle(n,role,opts).ok,false,n);
});
test('NLG regular conjugation: independently authored expected surfaces',()=>{
 for(const [lemma,tense,speechLevel,expected] of [['먹다','present','casual','먹어'],['먹다','present','polite','먹어요'],['먹다','present','formal','먹습니다'],['먹다','past','plain','먹었다'],['먹다','past','polite','먹었어요'],['먹다','past','formal','먹었습니다'],['먹다','prospective','polite','먹을 거예요'],['먹다','prospective','formal','먹을 것입니다'],['하다','present','casual','해'],['하다','present','formal','합니다'],['하다','past','polite','했어요'],['가다','present','formal','갑니다'],['가다','past','formal','갔습니다'],['가다','prospective','polite','갈 거예요']])assert.equal(g.generateConjugation(lemma,{tense,speechLevel}).text,expected,lemma+' '+tense+' '+speechLevel);
});
test('NLG irregular, vowel reduction, and rieul deletion',()=>{
 for(const [lemma,present,past,future] of [['걷다','걸어요','걸었어요','걸을 거예요'],['듣다','들어요','들었어요','들을 거예요'],['돕다','도와요','도왔어요','도울 거예요'],['춥다','추워요','추웠어요','추울 거예요'],['짓다','지어요','지었어요','지을 거예요'],['모르다','몰라요','몰랐어요','모를 거예요'],['쓰다','써요','썼어요','쓸 거예요'],['살다','살아요','살았어요','살 거예요'],['되다','돼요','됐어요','될 거예요'],['보다','봐요','봤어요','볼 거예요'],['하얗다','하얘요','하얬어요','하얄 거예요']]){
  for(const [tense,expected] of [['present',present],['past',past],['prospective',future]])assert.equal(g.generateConjugation(lemma,{tense}).text,expected,lemma+' '+tense);
 }
 assert.equal(g.generateConjugation('살다',{speechLevel:'formal'}).text,'삽니다');
 assert.equal(g.generateConjugation('살다',{honorific:true}).text,'사세요');
});
test('NLG ambiguous 묻다 requires selected lexical sense',()=>{
 assert.equal(g.generateConjugation('묻다').ok,false);
 assert.equal(g.generateConjugation('묻다',{sense:'ask'}).text,'물어요');
 assert.equal(g.generateConjugation('묻다',{sense:'bury'}).text,'묻어요');
 assert.equal(g.generateConjugation('묻다',{sense:'ask',tense:'prospective'}).text,'물을 거예요');
});
test('NLG nominal copula and negated copula',()=>{
 for(const [complement,tense,speechLevel,expected] of [['학생','present','plain','학생이다'],['학생','present','polite','학생이에요'],['학생','present','formal','학생입니다'],['의사','present','polite','의사예요'],['의사','past','formal','의사였습니다']])assert.equal(g.generateConjugation('이다',{complement,tense,speechLevel}).text,expected);
 assert.equal(g.generateConjugation('아니다',{complement:'학생',polarity:'negative'}).text,'학생이 아니에요');
 assert.equal(g.generateConjugation('아니다',{polarity:'negative',tense:'past'}).text,'아니었어요');
});
test('NLG deterministic composition, topic, time, location, object',()=>{
 const p=base('읽다',{time:{expression:'어제'},arguments:[{role:'theme',lemma:'책'},{role:'location',lemma:'도서관'}]});
 const original=JSON.stringify(p);assert.equal(text(p),'저는 어제 도서관에서 책을 읽었어요.');assert.deepEqual(g.realize(p),g.realize(p));assert.equal(JSON.stringify(p),original);
 assert.equal(text({...p,speechLevel:'formal'}),'저는 어제 도서관에서 책을 읽었습니다.');assert.equal(text({...p,speechLevel:'casual'}),'나는 어제 도서관에서 책을 읽었어.');
});
test('NLG movement, transfer, receipt, instrument and manner',()=>{
 assert.equal(text(base('가다',{arguments:[{role:'source',lemma:'서울'},{role:'destination',lemma:'부산'}]})),'저는 서울에서 부산으로 갔어요.');
 assert.equal(text(base('도착하다',{arguments:[{role:'destination',lemma:'학교'}]})),'저는 학교에 도착했어요.');
 assert.equal(text(base('주다',{arguments:[{role:'recipient',lemma:'친구'},{role:'theme',lemma:'우산'}]})),'저는 친구에게 우산을 줬어요.');
 assert.equal(text(base('받다',{arguments:[{role:'provider',lemma:'친구'},{role:'theme',lemma:'우산'}]})),'저는 친구에게서 우산을 받았어요.');
 assert.equal(text(base('쓰다',{arguments:[{role:'instrument',lemma:'연필'},{role:'theme',lemma:'글'},{role:'manner',lemma:'천천히'}]})),'저는 연필로 글을 천천히 썼어요.');
});
test('NLG quantity attaches to object without duplicating particles',()=>{
 assert.equal(text(base('읽다',{arguments:[{role:'theme',lemma:'책'},{role:'quantity',lemma:'두 권'}]})),'저는 책 두 권을 읽었어요.');
});
test('NLG modality, negative, future negative, prohibition',()=>{
 for(const [fields,expected] of [[{tense:'present',modality:['desire']},'책을 읽고 싶어요.'],[{tense:'present',modality:['progress']},'책을 읽고 있어요.'],[{tense:'present',modality:['ability']},'책을 읽을 수 있어요.'],[{tense:'present',polarity:'negative',modality:['inability']},'책을 읽을 수 없어요.'],[{tense:'present',modality:['obligation']},'책을 읽어야 해요.'],[{tense:'past',polarity:'negative'},'책을 읽지 않았어요.'],[{tense:'prospective',polarity:'negative'},'책을 읽지 않을 거예요.'],[{tense:'present',purpose:'command',polarity:'negative',modality:['prohibition']},'책을 읽지 마세요.']])assert.equal(text(base('읽다',{subject:null,...fields})),expected);
});
test('NLG temporal relation and grammatical tense remain independent',()=>{
 const p=base('먹다',{tense:'unknown',time:{expression:'내일'},arguments:[{role:'theme',lemma:'밥'}]});const out=g.realize(p);assert.equal(out.text,'저는 내일 밥을 먹어요.');assert.equal(out.plan.tense,'unknown');assert.equal(out.plan.temporalRelation,'future');assert.equal(out.plan.eventStatus,'prospective');
 assert.equal(g.realize({...p,tense:'past'}).ok,false);
});
test('NLG rejects nested polarity, inconsistent event, and unsafe object input',()=>{
 for(const p of [base('읽다',{modality:['desire'],polarity:'negative'}),base('읽다',{modality:['ability','desire']}),base('읽다',{eventStatus:'desire'}),base('읽다',{epistemicStatus:'query'}),base('읽다',{eventStatus:'queried'}),base('읽다',{clauses:[]}),JSON.parse('{"predicate":{"lemma":"읽다"},"__proto__":{"polluted":true}}'),base('읽다',{arguments:[{role:'theme',lemma:'<img>'}]})])assert.equal(normalizePlan(p).ok,false);
 assert.equal({}.polluted,undefined);
});
test('NLG focus preserves exclusive and additive targets',()=>{
 assert.equal(text(base('먹다',{arguments:[{role:'theme',lemma:'사과'}],focus:[{type:'exclusive',target:'theme',lemma:'사과'}]})),'저는 사과만 먹었어요.');
 assert.equal(text(base('먹다',{arguments:[{role:'theme',lemma:'사과'}],focus:[{type:'additive',target:'theme',lemma:'사과'}]})),'저는 사과도 먹었어요.');
 assert.equal(g.realize(base('먹다',{focus:[{type:'exclusive',target:'location',lemma:'학교'}]})).ok,false);
 assert.equal(g.realize(base('먹다',{polarity:'negative',focus:[{type:'exclusive',target:'theme',lemma:'책'}]})).ok,false);
});
test('NLG perspective, honorific and omitted actor',()=>{
 assert.equal(text(base('읽다',{subject:{lemma:'나',referent:'user',omit:true},perspective:{speaker:'logos',addressee:'user'},purpose:'acknowledgement',epistemicStatus:'user_report',eventStatus:'reported',honorific:true})), '책을 읽으셨군요.');
 assert.equal(text(base('가다',{subject:{lemma:'선생님',referent:'third_party'},arguments:[{role:'destination',lemma:'학교',particle:'에'}],honorific:true})), '선생님께서 학교에 가셨어요.');
 assert.equal(text(base('읽다',{subject:null})),'책을 읽었어요.');
 assert.equal(g.realize(base('읽다',{honorific:true})).ok,false);
});
test('NLG interrogative endings and role selection',()=>{
 assert.equal(text(base('읽다',{purpose:'question',requestedRole:'theme',detailQuestion:true})),'저는 어떤 책을 읽었나요?');
 assert.equal(text(base('읽다',{purpose:'question',requestedRole:'location'})),'저는 어디에서 책을 읽었나요?');
 assert.equal(g.realize(base('읽다',{purpose:'question',requestedRole:'theme'})).ok,false);
});
test('NLG bounded combinations generalize beyond fixed replies',()=>{
 let cases=0;
 for(const lemma of ['읽다','먹다','마시다','쓰다','만들다'])for(const noun of ['책','사과','음료','글','물건'])for(const tense of ['past','present','prospective'])for(const speechLevel of ['casual','polite','formal','plain']){
  const p=base(lemma,{arguments:[{role:'theme',lemma:noun}],tense,speechLevel});const out=g.realize(p);assert.equal(out.ok,true,lemma+' '+noun);assert.ok(out.text.includes(noun));assert.deepEqual(out,g.realize(p));cases++;
 }
 assert.equal(cases,300);
});
test('NLG direct connective composition does not force a main assertion',()=>{
 assert.equal(g.realize(base('읽다',{subject:null,tense:'present'}),'condition').text,'책을 읽으면');
 assert.equal(g.realize(base('먹다',{subject:null,tense:'present',arguments:[{role:'theme',lemma:'밥'}]}),'sequence').text,'밥을 먹고');
 assert.equal(g.realize(base('읽다',{subject:null}),'contrast').text,'책을 읽었지만');
});
