import {vocabularyEntries,vocabularyLookup} from './korean-vocabulary.js';
import {result} from '../core/text.js';
// Forward inflection of dictionary lemmas; matches are candidates, never inferred facts.
const predicatePOS=new Set(['동사','형용사','보조 용언']);
const nounPOS=new Set(['명사','고유 명사','대명사','의존명사','수사']);
const ending=(s)=>{const n=s.charCodeAt(s.length-1)-0xac00;return n>=0&&n<11172?n%28:-1;};
const vowel=s=>Math.floor((s.charCodeAt(s.length-1)-0xac00)/28)%21;
const tail=(s,n)=>s.slice(0,-1)+String.fromCharCode(s.charCodeAt(s.length-1)-ending(s)+n);
const medial=(s,n)=>s.slice(0,-1)+String.fromCharCode(s.charCodeAt(s.length-1)-vowel(s)*28+n*28);
const bright=s=>[0,8].includes(vowel(s));
// Reviewed exceptions. Values are the actual 아/어 surface, not suffix stripping guesses.
const irregular={걷다:'걸어',듣다:'들어',묻다:'물어',깨닫다:'깨달아',싣다:'실어',긷다:'길어',돕다:'도와',곱다:'고와',춥다:'추워',덥다:'더워',어렵다:'어려워',쉽다:'쉬워',아름답다:'아름다워',고맙다:'고마워',맵다:'매워',귀엽다:'귀여워',무겁다:'무거워',가볍다:'가벼워',즐겁다:'즐거워',부럽다:'부러워',무섭다:'무서워',반갑다:'반가워',슬프다:'슬퍼',바쁘다:'바빠',아프다:'아파',크다:'커',쓰다:'써',끄다:'꺼',모르다:'몰라',부르다:'불러',다르다:'달라',빠르다:'빨라',고르다:'골라',오르다:'올라',흐르다:'흘러',자르다:'잘라',기르다:'길러',누르다:'눌러',마르다:'말라',이르다:'이르러',푸르다:'푸르러',낫다:'나아',짓다:'지어',붓다:'부어',잇다:'이어',젓다:'저어',긋다:'그어',하얗다:'하얘',그렇다:'그래',이렇다:'이래',저렇다:'저래',어떻다:'어때',빨갛다:'빨개',노랗다:'노래',파랗다:'파래',까맣다:'까매',푸다:'퍼',주다:'줘',되다:'돼',뵈다:'봬',가다:'가',오다:'와',보다:'봐',마시다:'마셔',피다:'펴',기다리다:'기다려',배고프다:'배고파',고프다:'고파',예쁘다:'예뻐'};
const regularFinal=new Set('받다 닫다 믿다 얻다 묻다 쏟다 입다 잡다 뽑다 씹다 좁다 넓다 접다 업다 벗다 웃다 씻다 빗다 솟다 빼앗다 좋다 놓다 넣다 많다 않다 괜찮다 싫다'.split(' '));
const regularReu=new Set(['따르다','치르다']);
function vowelForms(word,stem){
 const out=[];if(Object.hasOwn(irregular,word))out.push(irregular[word]);
 // 묻다 has both regular and irregular senses; dictionary collapsed senses in PR1.
 if(out.length&&!regularFinal.has(word))return out;
 const f=ending(stem),v=vowel(stem);
 if(stem.endsWith('하'))out.push(stem.slice(0,-1)+'해',stem+'여');
 else if((f===7||f===17||f===19||f===27)&&!regularFinal.has(word))return out;
 else if(f!==0)out.push(stem+(bright(stem)?'아':'어'));
 else if(stem.endsWith('르')&&!regularReu.has(word))return out;
 else if(v===18){const prev=stem.slice(0,-1);out.push(medial(stem,prev&&bright(prev)?0:4));}
 else if(v===0||v===4||v===1||v===5||v===6)out.push(stem);
 else if(v===8)out.push(medial(stem,9));
 else if(v===13)out.push(medial(stem,14));
 else if(v===20)out.push(medial(stem,6));
 else if(v===11)out.push(medial(stem,10));
 else out.push(stem+'어');
 return [...new Set(out)];
}
const particles=[['에게서','출처'],['한테서','출처'],['으로부터','출처'],['에서','장소/출발'],['에게','대상'],['한테','대상'],['께','대상'],['까지','범위'],['부터','시작'],['으로','방향/수단'],['처럼','비교'],['보다','비교'],['하고','연결'],['이랑','연결'],['랑','연결'],['이라도','선택'],['라도','선택'],['만','한정'],['도','포함'],['은','화제'],['는','화제'],['이','주격'],['가','주격'],['께서','주격'],['을','목적격'],['를','목적격'],['에','장소/시간'],['로','방향/수단'],['와','연결'],['과','연결'],['의','관형격']].sort((a,b)=>b[0].length-a[0].length);
export function particleOK(base,p){const f=ending(base);if(f<0)return false;if(['은','이','을','과','이랑','이라도'].includes(p))return f!==0;if(['는','가','를','와','랑','라도'].includes(p))return f===0;if(p==='으로')return f!==0&&f!==8;if(p==='로')return f===0||f===8;return true;}
// Conservative allowlist of two-particle sequences (not a complete Korean grammar).
// Subject/object/topic and final additive markers cannot precede arbitrary markers.
const topicAdditive=['은','는','도','만'];
const chainTransitions=new Map([
 ...['에서','에','에게','한테','께','에게서','한테서','으로부터','으로','로','처럼','보다'].map(p=>[p,new Set(topicAdditive)]),
 ['까지',new Set(['는','도','만'])],['부터',new Set(['는','도','만'])],
 ['만',new Set(['은','도','이','을','의'])],
 ['이라도',new Set(['는'])],['라도',new Set(['는'])]
]);
for(const p of ['에서','에','으로','로'])chainTransitions.get(p).add('부터');
for(const p of ['에서','에','에게','한테','께','으로','로'])chainTransitions.get(p).add('까지');
function compatibleChain(chain){return chain.length===1||chain.length===2&&!!chainTransitions.get(chain[0].surface)?.has(chain[1].surface);}
const index=new Map();let built=false,lemmaCount=0;
function add(surface,entry,parts,features){if(!surface||surface===entry.word)return;const row=Object.freeze({lemma:entry.word,pos:entry.pos,kind:'predicate',parts:Object.freeze(parts),features:Object.freeze(features)});const list=index.get(surface)||[];if(!list.some(x=>x.lemma===row.lemma&&x.parts.join('|')===parts.join('|')&&JSON.stringify(x.features)===JSON.stringify(features))){list.push(row);index.set(surface,list);}}
function inflect(e,emit){
 const s=e.word.slice(0,-1),f=ending(s),drop=f===8?tail(s,0):s;
 const put=(form,parts,features={})=>emit(form,e,[s,...parts],features);
 // Consonant-initial endings unaffected by most vowel-stem irregularities.
 for(const [end,features] of [['고',{connection:'고'}],['지',{connection:'지'}],['지만',{connection:'지만'}],['거나',{connection:'거나'}],['겠다',{tense:'prospective',modal:'intention',speech:'plain'}],['겠어요',{tense:'prospective',modal:'intention',speech:'polite'}],['겠습니다',{tense:'prospective',modal:'intention',speech:'formal'}],['니',{mood:'question',speech:'casual'}],['나요',{mood:'question',speech:'polite'}],['자',{mood:'proposal',speech:'casual'}]])put((['니','나요'].includes(end)?drop:s)+end,[end],features);
 const formal=ending(drop)===0?tail(drop,17):drop;
 put(formal+(ending(drop)===0?'니다':'습니다'),['ㅂ/습니다'],{speech:'formal'});
 put(formal+(ending(drop)===0?'니까':'습니까'),['ㅂ/습니까'],{speech:'formal',mood:'question'});
 if(e.pos==='동사')put((ending(drop)===0?tail(drop,4):drop+'는')+'다',[ending(drop)===0?'ㄴ다':'는다'],{tense:'present',speech:'plain'});
 // Consonant and vowel-initial endings use distinct, explicitly reviewed stems.
 const ul=[];
 if(f===0||f===8)ul.push([s,f===8?s:tail(s,8)]);
 else {
  if(regularFinal.has(e.word)||![7,17,19,27].includes(f))ul.push([s+'으',s+'을']);
  if(Object.hasOwn(irregular,e.word)){
   const a=irregular[e.word];
   if(f===17&&(a.endsWith('워')||a.endsWith('와'))){const u=a.slice(0,-1)+'우';ul.push([u,tail(u,8)]);}
   else if(f===7){const d=tail(s,8);ul.push([d+'으',d+'을']);}
   else if(f===19){const d=tail(s,0);ul.push([d+'으',d+'을']);}
   else if(f===27){const u=tail(s,0);ul.push([u,tail(u,8)]);}
  }
 }
 // 아니다 is a predicate, not a noun+copula spelling. 아니에요 is conventional.
 if(e.word==='아니다')put('아니에요',['에요'],{speech:'polite'});
 for(const [u,l] of ul){
  put(u+'면',['(으)면'],{connection:'conditional'});
  put(l,['(으)ㄹ'],{connection:'prospective'});
  const h=f===8?drop:u;
  for(const [suffix,parts,features] of [
   ['세요',['(으)시','어요'],{speech:'polite'}],
   ['시다',['(으)시','다'],{speech:'plain'}],
   ['십니다',['(으)시','ㅂ니다'],{speech:'formal'}],
   ['십니까',['(으)시','ㅂ니까'],{speech:'formal',mood:'question'}],
   ['셨어요',['(으)시','었','어요'],{tense:'past',speech:'polite'}],
   ['셨습니다',['(으)시','었','습니다'],{tense:'past',speech:'formal'}],
   ['셨습니까',['(으)시','었','습니까'],{tense:'past',speech:'formal',mood:'question'}]
  ])put(h+suffix,parts,{honorific:true,...features});
  const n=f===0||f===8?tail(drop,4):ending(u)===0?tail(u,4):null;
  if(n)put(n,['(으)ㄴ'],{connection:'adnominal'});
 }
 if(e.pos==='동사')put(drop+'는',['는'],{connection:'adnominal'});
 for(const a of vowelForms(e.word,s)){
  const ae='아/어';put(a,[ae],{speech:'casual'});put(a+'요',[ae,'요'],{speech:'polite'});put(a+'서',[ae,'서'],{connection:'cause/sequence'});put(a+'야',[ae,'야'],{connection:'아야/어야'});
  const past=ending(a)===0?tail(a,20):null;if(past)for(const [fin,feat] of [['다',{speech:'plain'}],['어',{speech:'casual'}],['어요',{speech:'polite'}],['습니다',{speech:'formal'}],['니',{speech:'casual',mood:'question'}],['나요',{speech:'polite',mood:'question'}],['습니까',{speech:'formal',mood:'question'}],['지만',{connection:'지만'}]])put(past+fin,['았/었',fin],{tense:'past',...feat});
 }
}
function build(){
 if(built)return;
 for(const entry of vocabularyEntries){
  if(!predicatePOS.has(entry.pos)||!entry.word.endsWith('다')||entry.word.length<2)continue;
  lemmaCount++;
  inflect(entry,add);
 }
 built=true;
}
// Reverse only a bounded set of stems, then require lexical POS evidence and an
// exact round trip through the same inflector as the legacy dictionary.
export function lexicalPredicateCandidates(surface,lexicon){
 if(!lexicon?.lookup||!/^[가-힣]{2,40}$/u.test(surface))return [];
 const stems=new Set();
 for(const suffix of ['어요','아요','여요','습니다','십시오','네요','어','아','요','니다','다','지만','고','지','서','면','어야','아야','려고','으려고','겠어요','겠다','는','자','니','나요','']){
  if(suffix&&!surface.endsWith(suffix))continue;
  const stem=suffix?surface.slice(0,-suffix.length):surface;
  if(stem.length<1)continue;
  stems.add(stem);
  const final=ending(stem);
  if(final===20||final===17||final===4||final===8)stems.add(tail(stem,0));
 }
 const lemmas=new Set();
 const uncontracted=new Map([[9,8],[14,13],[6,20],[10,11]]);
 for(const stem of stems){
  lemmas.add(stem+'다');
  const v=vowel(stem);
  if(ending(stem)!==0)continue;
  if(stem.endsWith('해'))lemmas.add(stem.slice(0,-1)+'하다');
  if(stem.endsWith('여'))lemmas.add(stem.slice(0,-1)+'하다');
  if(uncontracted.has(v))lemmas.add(medial(stem,uncontracted.get(v))+'다');
  if(v===0||v===4)lemmas.add(medial(stem,18)+'다');
 }
 for(const [lemma,form] of Object.entries(irregular)){
  if(stems.has(form))lemmas.add(lemma);
 }
 const rows=[];
 for(const lemma of lemmas){
  const legacy=vocabularyLookup(lemma);
  if(legacy&&predicatePOS.has(legacy.pos))continue;
  const entry=lexicon.lookup(lemma);
  const tags=new Set((entry?.senses??[]).flatMap(sense=>sense.posCandidates));
  for(const pos of ['동사','형용사']){
   if(!tags.has(pos))continue;
   const emit=(form,_entry,parts,features)=>{
    if(form===surface)rows.push({lemma,pos,kind:'predicate',parts,features,origin:'lexicon-pos-candidate'});
   };
   if(lemma===surface)emit(lemma,null,[lemma],{speech:'plain'});
   inflect({word:lemma,pos},emit);
  }
 }
 return rows.slice(0,24);
}

function nounCandidates(token){
 const rows=[];
 // Walk backward at most two steps, then validate the full ordered chain.
 function walk(base,suffixes,depth){
  if(depth>=2)return;
  for(const [p,label] of particles){
   if(base.length<=p.length||!base.endsWith(p))continue;
   const w=base.slice(0,-p.length);
   if(!particleOK(w,p))continue;
   const chain=[{surface:p,label},...suffixes];
   if(!compatibleChain(chain))continue;
   const e=vocabularyLookup(w);
   if(e&&nounPOS.has(e.pos))rows.push({lemma:w,pos:e.pos,kind:'nominal',parts:[w,...chain.map(x=>x.surface)],particles:chain,features:{}});
   if(depth===0&&[...chainTransitions.values()].some(allowed=>allowed.has(p)))walk(w,chain,depth+1);
  }
 }
 walk(token,[],0);return rows;
}
// Copula endings attach to nominal heads; keep them distinct from ordinary particles.
const copulaEndings=[['입니다',null,{speech:'formal'}],['입니까',null,{speech:'formal',mood:'question'}],['인가요',null,{speech:'polite',mood:'question'}],['이니',null,{speech:'casual',mood:'question'}],['이다',null,{speech:'plain'}],['이에요',true,{speech:'polite'}],['예요',false,{speech:'polite'}],['이야',true,{speech:'casual'}],['야',false,{speech:'casual'}],['이었어요',true,{speech:'polite',tense:'past'}],['였어요',false,{speech:'polite',tense:'past'}],['이었어',true,{speech:'casual',tense:'past'}],['였어',false,{speech:'casual',tense:'past'}]];
function copulaCandidates(token){const rows=[];for(const [suffix,hasFinal,features] of copulaEndings){if(!token.endsWith(suffix)||token.length<=suffix.length)continue;const base=token.slice(0,-suffix.length),e=vocabularyLookup(base);if(!e||!nounPOS.has(e.pos)||hasFinal!==null&&(ending(base)!==0)!==hasFinal)continue;rows.push({lemma:base,pos:e.pos,kind:'copula',parts:[base,'이-','서술격 활용: '+suffix],features:{...features}});}return rows;}
export function morphologyToken(token){build();const s=String(token??'').normalize('NFC');if(!/^[가-힣]{1,80}$/.test(s))return {surface:s,candidates:[],status:/^[\p{P}\p{S}]+$/u.test(s)?'punctuation':'unknown'};const e=vocabularyLookup(s),candidates=[];const contracted={난:['나','는'],전:['저','는'],넌:['너','는'],날:['나','를'],널:['너','를'],내가:['나','가'],제가:['저','가'],네가:['너','가']};if(Object.hasOwn(contracted,s)){const [w,p]=contracted[s];candidates.push({lemma:w,pos:'대명사',kind:'nominal',parts:[w,p],particles:[{surface:p,label:['가'].includes(p)?'주격':p==='를'?'목적격':'화제'}],features:{contracted:true}});}if(e)candidates.push({lemma:s,pos:e.pos,kind:'dictionary',parts:[s],features:{}});if(['마','마요','마세요'].includes(s))candidates.push({lemma:'말다',pos:'보조 용언',kind:'predicate',parts:['말','아',...(s==='마요'?['요']:s==='마세요'?['(으)시','어요']:[])],features:{mood:'command',speech:s==='마'?'casual':'polite'}});candidates.push(...nounCandidates(s),...copulaCandidates(s),...(index.get(s)||[]));return {surface:s,candidates,status:candidates.length===0?'unknown':candidates.length===1?'candidate':'ambiguous'};}
const constructions=[
 {id:'desire',connection:'고',aux:'싶다',label:'희망'}, {id:'negative',connection:'지',aux:'않다',label:'부정'}, {id:'inability',connection:'지',aux:'못하다',label:'불가능/부정'}, {id:'progress',connection:'고',aux:'있다',label:'진행'}, {id:'prohibition',connection:'지',aux:'말다',label:'금지'},
];
function predicateCandidates(row){return row?.candidates.filter(c=>c.kind==='predicate'||(c.kind==='dictionary'&&predicatePOS.has(c.pos)))||[];}
export function analyzeMorphology(input,lexicon=null){const s=String(input??'').normalize('NFC').slice(0,1200);const allMatches=[...s.matchAll(/[가-힣]+|[^\s가-힣]+/g)];const matches=allMatches.slice(0,100);const tokens=matches.map(m=>{
 const row=morphologyToken(m[0]),extended=lexicalPredicateCandidates(m[0],lexicon);
 const candidates=extended.length?[...row.candidates,...extended]:row.candidates;
 return {...row,candidates,status:candidates.length>1?'ambiguous':candidates.length?'candidate':row.status,offset:m.index,end:m.index+m[0].length};
});const groups=[];const adjacent=(a,b)=>a&&b&&/^\s+$/.test(s.slice(a.end,b.offset));
 for(let i=0;i<tokens.length;i++){const t=tokens[i],n=tokens[i+1],third=tokens[i+2];if(!adjacent(t,n))continue;
  for(const p of predicateCandidates(t)){
   for(const rule of constructions){if(p.features.connection!==rule.connection)continue;const aux=predicateCandidates(n).filter(c=>c.lemma===rule.aux);if(aux.length)groups.push({start:i,end:i+1,lemma:p.lemma,id:rule.id,label:rule.label,features:{...aux[0].features}});else if(rule.id==='prohibition'&&['마','마요','마세요'].includes(n.surface))groups.push({start:i,end:i+1,lemma:p.lemma,id:rule.id,label:rule.label,features:{mood:'command'}});}
   if(p.features.connection==='prospective'&&n.surface==='수'&&adjacent(n,third))for(const a of predicateCandidates(third)){if(['있다','없다'].includes(a.lemma))groups.push({start:i,end:i+2,lemma:p.lemma,id:a.lemma==='있다'?'ability':'inability',label:a.lemma==='있다'?'가능':'불가능',features:a.features});}
   if(p.features.connection==='아야/어야')for(const a of predicateCandidates(n).filter(c=>c.lemma==='하다'))groups.push({start:i,end:i+1,lemma:p.lemma,id:'obligation',label:'의무',features:a.features});
  }
  if(['안','못'].includes(t.surface))for(const p of predicateCandidates(n))groups.push({start:i,end:i+1,lemma:p.lemma,id:t.surface==='안'?'negative':'inability',label:t.surface==='안'?'부정':'불가능/부정',features:p.features});
 }
 return {tokens,groups,question:/[?？]\s*$/.test(s)||tokens.some(t=>t.candidates.some(c=>c.features.mood==='question')),truncated:s.length!==String(input??'').normalize('NFC').length||allMatches.length>100};}
export function morphologyStats(){build();return {lemmas:lemmaCount,surfaces:index.size};}
const featureLabels={past:'과거',present:'현재',prospective:'미래/예정',intention:'의지/추측',polite:'해요체',casual:'해체/반말',formal:'격식체',plain:'해라체',question:'의문',proposal:'청유',command:'명령',conditional:'조건','cause/sequence':'이유/순서'};
function featureText(f){return [...new Set(Object.entries(f).map(([k,v])=>k==='honorific'?'주체 높임':k==='contracted'?'축약':featureLabels[v]||v))].join(' · ');}
export function morphologyLines(a){const lines=a.tokens.map(t=>t.candidates.length?`${t.surface} → ${t.candidates.slice(0,6).map(c=>`${c.lemma} (${c.pos})${c.parts.length>1?' ['+c.parts.join(' + ')+']':''}${featureText(c.features)?' · '+featureText(c.features):''}`).join(' / ')}${t.candidates.length>6?' / 외 '+(t.candidates.length-6)+'개':''}${t.status==='ambiguous'?' [중의적 후보]':''}`:`${t.surface} → ${t.status==='punctuation'?'문장 부호':'미분석'}`);for(const g of a.groups)lines.push(`${a.tokens.slice(g.start,g.end+1).map(t=>t.surface).join(' ')} → ${g.lemma} · ${g.label}${featureText(g.features)?' · '+featureText(g.features):''} [구문 후보]`);if(a.truncated)lines.push('입력 분석 범위 제한 적용');return lines;}
export function morphologyTarget(input){return String(input).match(/^\s*(?:형태소\s*분석|문법\s*분석|어미\s*분석)\s*[:：]\s*([\s\S]+)$/)?.[1]??null;}
export function morphologyRule(input,lexicon=null){const target=morphologyTarget(input);if(target===null)return null;const a=analyzeMorphology(target,lexicon);return result('형태소 분석 후보 (문맥에 따라 달라질 수 있습니다)\n\n'+(morphologyLines(a).join('\n')||'분석할 어절이 없습니다.'),'morphology.analyze',['기본 표제어·활용 규칙 및 활성 어휘팩 품사 후보 조회','조사·어미·보조 용언 후보 표시','중의성은 확정하지 않음'],{module:'morphology',confidence:'rule',morphology:a});}
// Narrow, explicit first-person clauses only. Never execute a user request or infer facts from a candidate alone.
export function morphologyDialogue(input,a){
 if(a.question||/[,.!。！…;:\n]/.test(input.replace(/[.。]$/, ''))||a.truncated)return null;
 const t=['.','。'].includes(a.tokens.at(-1)?.surface)?a.tokens.slice(0,-1):a.tokens;if(t.length<3||t.length>5||!['나는','저는','난','전'].includes(t[0].surface))return null;
 const objects=t[1].candidates.filter(c=>c.kind==='nominal'&&c.particles.length===1&&['을','를'].includes(c.particles[0].surface)&&['명사','고유 명사'].includes(c.pos));
 if(objects.length!==1||t[1].candidates.length!==1)return null;
 const allowed=['먹다','마시다','읽다','보다','배우다','만나다','사다','듣다','만들다','쓰다'];
 const groups=a.groups.filter(g=>g.start===2&&g.end===t.length-1&&['desire','negative','progress','ability','inability'].includes(g.id)&&allowed.includes(g.lemma));
 let id,lemma;
 if(groups.length===1&&a.groups.length===1){const g=groups[0];const last=t.at(-1).surface;if(g.features.modal||g.features.connection||g.features.mood||!['싶어','싶어요','싶습니다','싶다','않았어','않았어요','않았습니다','않아','않아요','있어','있어요','있습니다','없어','없어요','없습니다','못했어','못했어요','못했습니다'].includes(last))return null;id=g.id;lemma=g.lemma;}
 else if(t.length===3&&!a.groups.length&&t[2].candidates.length===1){const p=t[2].candidates[0];if(p.kind!=='predicate'||p.features.tense!=='past'||p.features.mood||p.features.connection||!allowed.includes(p.lemma))return null;id='past';lemma=p.lemma;}
 else return null;
 const follow={desire:'어떤 계기로 그런 생각이 드셨나요?',negative:'그랬군요. 더 이야기해 주셔도 좋아요.',progress:'어떻게 진행되고 있나요?',ability:'그 능력을 어떻게 익히셨나요?',inability:'어떤 점이 어려우신가요?',past:'어떠셨어요?'};
 const meaning={desire:'바람',negative:'부정 표현',progress:'진행 중인 활동',ability:'가능하다는 말씀',inability:'어렵다는 말씀',past:'지나간 일'};
 return result(`‘${t.slice(1).map(x=>x.surface).join(' ')}’라고 말씀하셨군요. ${follow[id]}`,'morphology.'+id,['명시적 1인칭 주어',`목적어 후보: ${objects[0].lemma}`,`기본형: ${lemma}`,`문장 유형: ${meaning[id]}`],{module:'morphology',confidence:'rule',morphology:a});
}

// Forward realization shares the existing analyzed stems and particle chain allowlist.
// This API does not change the reverse index or its candidate counts.
export const generationMorphology=Object.freeze({
 final:ending,tail,
 vowels:lemma=>vowelForms(lemma,lemma.slice(0,-1)),
 irregular:lemma=>Object.hasOwn(irregular,lemma)?irregular[lemma]:null,
 regular:lemma=>regularFinal.has(lemma),
 pos:lemma=>vocabularyLookup(lemma)?.pos??null,
 particleOK,
 chainOK(base,chain){
  if(!Array.isArray(chain)||!compatibleChain(chain.map(surface=>({surface}))))return false;
  let word=base;
  for(const p of chain){if(!particles.some(row=>row[0]===p)||!particleOK(word,p))return false;word+=p;}
  return true;
 }
});
