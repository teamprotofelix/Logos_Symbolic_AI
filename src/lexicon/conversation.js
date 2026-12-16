import {morphologyToken,particleOK,analyzeMorphology} from '../modules/korean-morphology.js';
import {vocabularyLookup} from '../modules/korean-vocabulary.js';
// Reviewed subset of supplied predicate frame families; no holdout text.
const families=new Map([
 ['먹다','event'],['마시다','event'],['만나다','event'],['사다','event'],['기다리다','event'],
 ['읽다','activity'],['쓰다','activity'],['만들다','creation'],['보다','perception'],['듣다','perception'],['쉬다','activity'],
 ['배우다','learning'],['공부하다','learning'],['연습하다','learning'],['시작하다','phase'],['끝내다','phase'],
 ['준비하다','plan'],['계획하다','plan'],['좋아하다','preference'],['싫어하다','preference'],
 ['가다','movement'],['오다','movement'],['다니다','movement'],['피곤하다','state'],['힘들다','state'],['기쁘다','emotion'],
 ['걱정하다','emotion'],['재미있다','evaluation'],['어렵다','evaluation'],['필요하다','need'],['원하다','desire'],
 ['알다','knowledge_state'],['모르다','knowledge_state'],['고르다','choice'],['바꾸다','correction']
]);
const user=/^(?:나는|난|저는|전|내가|제가)$/u;
const time=/^(?:오늘|어제|내일|모레|아까|방금|지난주|이번주|다음주|아침|점심|저녁|주말|요즘)(?:에|에는|부터|은|는)?$/u;
const noun=/^[가-힣]{1,40}$/u;
const interrogative=/^(?:왜|뭐|무엇|어디|어떤|무슨|언제|어떻게|누가|얼마나|혹시|아마|만약)$/u;
const reference=/^(?:그거|그것|이것|저것|그곳|거기)$/u;
const stateFamilies=new Set(['state','emotion','evaluation','need','knowledge_state']);
const nominalPos=new Set(['명사','고유 명사','대명사','의존 명사','의존명사','수사']);
const particles=['에게서','한테서','으로부터','에서는','에서도','에는','에도','에서','에게','한테','께서','으로','이랑','랑','하고','와','과','을','를','이','가','은','는','에','로'];
function info(w,lexicon){const base=vocabularyLookup(w),row=lexicon?.lookup(w),pos=new Set([...(base?[base.pos]:[]),...(row?.senses??[]).flatMap(x=>x.posCandidates)]);return {known:row?.senses?.length?'definition-candidate':base?'legacy-lemma':row?'registered-form':'literal',nominal:[...pos].some(p=>nominalPos.has(p))};}
function splitParticle(token){for(const p of particles){if(token.length<=p.length||!token.endsWith(p))continue;const w=token.slice(0,-p.length);if(noun.test(w)&&particleOK(w,p))return {word:w,particle:p};}return null;}
function unique(list){const rows=[...new Map(list.map(x=>[x.lemma+'|'+(x.features.tense??'present')+'|'+(x.features.connection??''),x])).values()];return rows.length===1?rows[0]:null;}
const candidates=s=>morphologyToken(s).candidates.filter(x=>x.kind==='predicate'&&families.has(x.lemma)&&!x.features.mood&&!x.features.modal);
function predicate(tokens,linked=false){
 let last=tokens.at(-1),prefix=tokens.slice(0,-1),p=null,polarity='positive',modality='asserted';
 if(!last)return null;
 // Use forward-index attestation after normalizing a discourse ending; do not guess a lemma.
 if(last.endsWith('거든요')){const stem=last.slice(0,-3);p=unique([...candidates(stem+'어요'),...candidates(stem+'요')].filter(x=>!x.features.connection));}
 if(!p&&/(?:으)?려고요?$/u.test(last)){const stem=last.replace(/려고요?$/u,'');const stems=[stem,...(stem.endsWith('으')?[stem.slice(0,-1)]:[])];p=unique(stems.flatMap(s=>candidates(s+'고')).filter(x=>x.features.connection==='고'));if(p)modality='intention';}
 if(!p&&prefix.length){const two=analyzeMorphology(prefix.at(-1)+' '+last),g=two.groups.filter(x=>x.start===0&&x.end===1&&families.has(x.lemma)&&['negative','inability','desire','progress'].includes(x.id)&&!x.features?.mood);if(g.length===1){const v=g[0];p={lemma:v.lemma,features:v.features??{}};prefix.pop();if(v.id==='negative'||v.id==='inability')polarity='negative';if(v.id!=='negative')modality=v.id;}}
 if(!p)p=unique(candidates(last).filter(x=>linked?['고','지만','cause/sequence','conditional'].includes(x.features.connection):!x.features.connection));
 if(!p)return null;
 if(!linked&&modality==='asserted'&&prefix.length&&['안','못'].includes(prefix.at(-1))){if(prefix.pop()==='못')modality='inability';polarity='negative';}
 if(!linked&&p.features.connection&&modality!=='intention')return null;
 const tense=modality==='intention'||modality==='desire'?'prospective':p.features.tense??'present';
 // Bare unmarked imperative-like action forms are deliberately withheld.
 if(!linked&&modality==='asserted'&&tense==='present'&&!stateFamilies.has(families.get(p.lemma))&&!['preference','desire'].includes(families.get(p.lemma)))return null;
 return {lemma:p.lemma,prefix,tense,polarity,modality,connection:linked?p.features.connection??null:null};
}
function clause(tokens,lexicon,previous,linked=false){
 const p=predicate(tokens,linked);if(!p)return null;const family=families.get(p.lemma),roles={actor:null,theme:null,location:null,destination:null,companion:null,source:null},times=[];let lexicalStatus=null,explicitActor=false;
 const assign=(k,v)=>{if(roles[k]!==null)return false;roles[k]=v;return true;};
 for(const token of p.prefix){
  // No assertion about the AI's or the addressee's preferences/actions.
  if(/^(?:넌|네가|너는|너가|너도|당신은|당신이|로고스는|로고스가|그대는|그대가)$/u.test(token))return null;
  if(user.test(token)){if(!assign('actor','user'))return null;explicitActor=true;continue;}
  if(time.test(token)){if(times.length>=2)return null;times.push(token);continue;}
  if(interrogative.test(token)||['안','못','아직','아닌','아니'].includes(token))return null;
  if(token==='거기서'||token==='그곳에서'){const v=previous?.location??previous?.destination;if(!v||!assign('location',v))return null;continue;}
  const x=splitParticle(token);
  if(!x){const v=info(token,lexicon);if(p.prefix.length!==1||!v.nominal||!['event','activity','learning','perception','creation','preference'].includes(family)||!assign('theme',token))return null;lexicalStatus=v.known;continue;}
  let w=x.word;if(['너','당신','로고스','그대'].includes(w)&&['이','가','께서','은','는'].includes(x.particle))return null;if(reference.test(w)){if(!previous?.theme||!['을','를','은','는'].includes(x.particle))return null;w=previous.theme;}
  const v=info(w,lexicon);let role;
  if(['을','를'].includes(x.particle))role='theme';
  else if(['에서','에서는','에서도'].includes(x.particle))role=family==='movement'&&p.lemma==='오다'?'source':'location';
  else if(['에','에는','에도','으로','로'].includes(x.particle))role=family==='movement'?'destination':'location';
  else if(['에게서','한테서','으로부터'].includes(x.particle))role='source';
  else if(['이랑','랑','하고','와','과','에게','한테'].includes(x.particle))role='companion';
  else if(['이','가','께서','은','는'].includes(x.particle)){if(stateFamilies.has(family)&&!['께서'].includes(x.particle))role='theme';else if(['은','는'].includes(x.particle)&&!v.nominal)return null;else {role='actor';explicitActor=true;}}
  else return null;
  if(!assign(role,w))return null;if(role==='theme')lexicalStatus=v.known;
 }
 if(!roles.actor)roles.actor='unspecified-speaker';
 const required=family==='movement'?(roles.destination||roles.source||roles.location):stateFamilies.has(family)||p.lemma==='쉬다'?true:roles.theme||roles.companion;
 if(!required)return null;
 // Unknown preference objects cannot establish a known preference slot. Preserve the legacy abstention boundary.
 if(family==='preference'&&lexicalStatus==='literal')return null;
 if(!p.prefix.length&&!stateFamilies.has(family)&&p.lemma!=='쉬다')return null;
 return {predicate:p.lemma,family,...roles,explicitActor,time:times.join(' ')||null,tense:p.tense,polarity:p.polarity,modality:p.modality,connection:p.connection,epistemicStatus:linked&&p.connection==='conditional'?'conditional':'utterance-report',lexicalStatus};
}
function analyze(source,lexicon,previous){
 const s=source.replace(/[.。]$/u,'').trim();if(!/^[가-힣 ]{2,180}$/u.test(s)||/[?？]/u.test(source))return null;const tokens=s.split(/ +/u);if(tokens.length>24)return null;
 const full=clause(tokens,lexicon,previous);if(full)return {...full,source,clauses:[]};
 // At most two clauses, and each independently parseable. Never infer the
 // second clause's subject, or assert the antecedent of a condition.
 const splits=[];
 for(let i=1;i<tokens.length-1;i++){const a=clause(tokens.slice(0,i+1),lexicon,previous,true);if(!a?.connection)continue;const b=clause(tokens.slice(i+1),lexicon,null);if(!b)continue;splits.push([a,b]);}
 if(splits.length!==1)return null;
 const [a,b]=splits[0],conditional=a.connection==='conditional';
 return {...b,source,clauses:[a,{...b,epistemicStatus:conditional?'conditional':'utterance-report'}],epistemicStatus:conditional?'conditional':'utterance-report',theme:a.theme&&b.theme&&a.theme!==b.theme?null:b.theme??a.theme,location:a.location&&b.location&&a.location!==b.location?null:b.location??a.location,destination:a.destination&&b.destination&&a.destination!==b.destination?null:b.destination??a.destination};
}
function make(text,act,frame,question=null,sourceTurnId=null,unknown=false){
 const trace=['화행: '+act,'사용자 진술/질문만 반영 · 공개 사실 아님'];
 if(frame)trace.push('술어 후보: '+frame.predicate,'주체: '+frame.actor,'시제: '+frame.tense+' · 극성: '+frame.polarity+' · 양태: '+frame.modality,'어휘: '+(frame.lexicalStatus??'해당 없음'));
 if(sourceTurnId)trace.push('참조 원문 턴: '+sourceTurnId);
 return {text:text+(question?' '+question:''),module:'extended-dialogue',rule:'extended-dialogue.'+act,confidence:unknown?'unknown':'rule',...(unknown?{unknown:true}:{}),trace,languageConversation:{act,frame,sourceTurnId,responsePlan:{act,question,provenance:'session-utterance',validation:'bounded-source-replay'}}};
}
function uniqueReference(frame,role){const clauses=frame?.clauses?.length?frame.clauses:[frame],values=[...new Set(clauses.map(c=>c?.[role]).filter(Boolean))];return values.length===1?values[0]:null;}
export function extendedDialogue(input,lexicon,context=null,followupOnly=false){
 const source=String(input??'').normalize('NFC').trim(),s=source.replace(/[?？.!！。]+$/u,'').trim();if(!source||source.length>180)return null;
 const prior=context?.report??(context?.frame?context:context?.predicate?{frame:context}:null),f=prior?.frame??null,quiet=context?.quiet===true;
 if(/^(?:질문하지\s*마(?:세요)?|질문하지\s*말고\s*한마디만\s*해줘|후속\s*질문은\s*하지\s*마세요)$/u.test(s))return make('알겠습니다. 추가 질문 없이 답하겠습니다.','stop',null);
 if(/^(?:다시\s*질문해도\s*돼|후속\s*질문\s*허용)$/u.test(s))return make('필요한 경우에만 확인하겠습니다.','resume',null);
 if(f){
  const req=/^(?:그거|그것|아까 말한 대상)(?:는|은)?\s*(?:뭐였지|무엇이었지|뭐였어)$/u.test(s)?'theme':/^(?:거기|그곳)(?:는|가)?\s*(?:어디였지|어디였어|어디야)$/u.test(s)?'location':null;
  if(req){const value=uniqueReference(f,req)??(req==='location'?uniqueReference(f,'destination'):null);if(!value||f.epistemicStatus==='conditional')return make('어느 대상을 말씀하시는지 현재 근거만으로 확정할 수 없습니다.','clarify',null,quiet?null:'대상을 하나만 지정해 주세요.',prior.turnId??null,true);return make('앞서 말씀하신 '+(req==='theme'?'대상':'장소')+'은(는) ‘'+value+'’입니다. '+(f.modality==='intention'||f.modality==='desire'?'계획 또는 희망에 대한 진술입니다. ':'')+'현재 대화의 진술만 참조했습니다.','recall',f,null,prior.turnId??null);}
  const correction=s.match(/^정정\s*[:：]\s*대상\s*\|\s*([가-힣]{1,40})$/u);
  if(correction&&!f.clauses?.length&&f.theme&&f.epistemicStatus==='utterance-report'){const theme=correction[1],next={...f,theme,source,lexicalStatus:info(theme,lexicon).known};return make('이 대화에서 참조할 대상을 ‘'+theme+'’(으)로 정정했습니다. 기존 사실을 새로 확정한 것은 아닙니다.','correct',next,null,prior.turnId??null);}
 }
 if(followupOnly)return null;
 const frame=analyze(source,lexicon,f);if(!frame)return null;
 const act=frame.epistemicStatus==='conditional'?'conditional':frame.modality==='intention'||frame.modality==='desire'?'plan':frame.family==='preference'?'preference':frame.family==='evaluation'?'evaluation':frame.family==='emotion'?'emotion':'report';
 if(frame.clauses.length){const kind=frame.epistemicStatus==='conditional'?'조건과 결과':frame.clauses[0].connection==='지만'?'대조되는 두 내용':'연결된 두 내용';return make(kind+'으로 구분해 이해했습니다. 각 절의 주체·시제·부정은 따로 유지하며 실제 사실로 확정하지 않습니다.',act,frame,quiet?null:'어느 부분을 이어서 이야기할까요?');}
 const label=frame.theme??frame.destination??frame.location??frame.companion,quote=label?'‘'+label+'’에 관한 ':'';
 let lead=quote+(act==='plan'?'계획이나 희망으로':frame.polarity==='negative'?'하지 않았거나 할 수 없다는 내용으로':act==='preference'?'취향에 관한 이야기로':act==='emotion'?'느끼신 감정에 관한 진술로':act==='evaluation'?'평가에 관한 이야기로':frame.tense==='past'?'과거의 경험에 관한 이야기로':'말씀하신 상태로')+' 이해했습니다.';
 if(frame.actor!=='user'&&frame.actor!=='unspecified-speaker')lead='‘'+frame.actor+'’에 대해 말씀하신 내용입니다. '+lead;
 const question=quiet?null:frame.lexicalStatus==='literal'?'‘'+frame.theme+'’은 어떤 대상인가요?':act==='plan'?'어떤 조건이나 준비가 필요할까요?':frame.polarity==='negative'?'그와 관련해 어떤 점을 이야기하고 싶으세요?':act==='preference'?'어떤 점이 그렇게 느껴지세요?':frame.family==='learning'?'어떤 부분이 가장 기억에 남았나요?':frame.family==='creation'?'어떤 목적으로 만드셨나요?':frame.family==='movement'?'그곳에 대해 더 이야기해 주시겠어요?':act==='emotion'?'괜찮으시면 어떤 일이 있었는지 말씀해 주세요.':act==='evaluation'?'어떤 부분에서 그렇게 느끼셨나요?':'어떤 경험이었나요?';
 return make(lead,act,frame,question);
}
