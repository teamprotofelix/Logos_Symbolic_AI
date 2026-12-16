import {analyzeMorphology,morphologyToken,particleOK} from '../modules/korean-morphology.js';
// Conservative compositional fallback. No evaluation phrases or proof premises.
const families=new Map([
 ['먹다','event'],['마시다','event'],['만나다','event'],['사다','event'],['기다리다','event'],
 ['읽다','activity'],['쓰다','activity'],['만들다','creation'],['보다','perception'],['듣다','perception'],
 ['배우다','learning'],['공부하다','learning'],['연습하다','learning'],['시작하다','phase'],['끝내다','phase'],
 ['준비하다','plan'],['계획하다','plan'],['좋아하다','preference'],['싫어하다','preference']
]);
const subject=/^(?:나는|난|저는|전|내가|제가)$/u;
const time=/^(?:오늘|어제|아까|방금|지난주|아침|점심|저녁|주말)(?:에|에는|부터)?$/u;
const noun=/^[가-힣]{1,40}$/u;
const questionWords=/^(?:왜|뭐|무엇|어디|어떤|무슨|언제|어떻게|누가|얼마나|혹시|안|못)$/u;
function response(text,act,frame,trace){return {text,module:'extended-dialogue',rule:'extended-dialogue.'+act,confidence:'rule',trace,languageConversation:{act,frame}};}
export function extendedDialogue(input,lexicon,prior=null){
 if(!lexicon?.active)return null;
 const source=String(input??'').normalize('NFC').trim(),s=source.replace(/[.。]$/u,'').trim();
 if(prior&&/^(?:그거|그것|아까 말한 대상)(?:는|은)?\s*(?:뭐였지|무엇이었지|뭐였어)[?？]?$/u.test(source))
  return response('앞서 말씀하신 대상은 ‘'+prior.theme+'’입니다. 이 대화의 진술만 참조했습니다.','recall',prior,['직전 대화 프레임의 대상 참조','사용자 보고 · 외부 사실 아님']);
 if(!/^[가-힣 ]{3,180}$/u.test(s)||/[?？]/u.test(source))return null;
 const parts=s.split(/ +/u);if(parts.length<2||parts.length>6||parts.some(x=>questionWords.test(x)))return null;
 const verb=parts.at(-1),surface=verb.endsWith('었거든요')||verb.endsWith('았거든요')?verb.slice(0,-3)+'어요':verb;
 const candidates=morphologyToken(surface).candidates.filter(x=>x.kind==='predicate'&&!x.features.mood&&!x.features.connection&&!x.features.modal&&!x.features.honorific&&families.has(x.lemma)&&(x.features.tense==='past'||families.get(x.lemma)==='preference'));
 const distinct=[...new Map(candidates.map(x=>[x.lemma+'|'+(x.features.tense??'present'),x])).values()];if(distinct.length!==1)return null;
 const p=distinct[0],themeToken=parts.at(-2),particle=themeToken.slice(-1),theme=themeToken.slice(0,-1);
 if(!['을','를'].includes(particle)||!noun.test(theme)||!particleOK(theme,particle)||['그것','그거','이것','저것','무엇','뭐'].includes(theme))return null;
 const prefix=parts.slice(0,-2),explicit=prefix.length&&subject.test(prefix[0]);
 if(explicit)prefix.shift();
 if(prefix.length>2||prefix.some(x=>!time.test(x)))return null;
 const analysis=analyzeMorphology(s);if(analysis.truncated||analysis.groups.length)return null;
 const family=families.get(p.lemma),row=lexicon.lookup(theme),known=row?.senses?.length?'definition-candidate':row?'registered-form':'literal';
 const frame={source,actor:explicit?'user':'unspecified-speaker',theme,predicate:p.lemma,tense:p.features.tense??'present',polarity:'positive',modality:'asserted',epistemicStatus:'utterance-report',time:prefix.join(' ')||null,lexicalStatus:known};
 const lead='‘'+theme+'’에 대한 '+(family==='preference'?'취향':frame.tense==='past'?'과거 행동':'행동')+' 이야기로 이해했어요.';
 const question=known==='literal'?' ‘'+theme+'’은 어떤 대상인가요?':family==='preference'?' 어떤 점이 그렇게 느껴지세요?':family==='learning'?' 어떤 부분이 가장 기억에 남았나요?':family==='creation'?' 어떤 목적으로 만드셨나요?':' 어떤 경험이었나요?';
 return response(lead+question,'report',frame,['형태소 활용 후보: '+p.lemma,'목적격 조사: '+particle,'어휘 근거: '+known,'주체: '+frame.actor,'시제: '+frame.tense,'사용자 발화만 반영 · 사전 의미 확정/공개 지식 승격 없음']);
}
