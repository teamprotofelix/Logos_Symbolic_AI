import {morphologyToken,particleOK,analyzeMorphology,lexicalPredicateCandidates} from '../modules/korean-morphology.js';
import {dialogueLanguage,quotedTopic} from './dialogue-language.js';
import {resolveLexicalSense} from './sense.js';
import {vocabularyLookup} from '../modules/korean-vocabulary.js';
// Reviewed subset of supplied predicate frame families; no holdout text.
const families=new Map([
 ['먹다','event'],['마시다','event'],['만나다','event'],['사다','event'],['기다리다','event'],
 ['읽다','activity'],['쓰다','activity'],['만들다','creation'],['보다','perception'],['듣다','perception'],['쉬다','activity'],
 ['배우다','learning'],['공부하다','learning'],['연습하다','learning'],['시작하다','phase'],['끝내다','phase'],
 ['준비하다','plan'],['계획하다','plan'],['좋아하다','preference'],['싫어하다','preference'],
 ['가다','movement'],['오다','movement'],['다니다','movement'],['피곤하다','state'],['힘들다','state'],['기쁘다','emotion'],
 ['걱정하다','emotion'],['재미있다','evaluation'],['어렵다','evaluation'],['필요하다','need'],['원하다','desire'],
 ['주다','transfer'],['보내다','transfer'],['건네다','transfer'],['받다','receipt'],
 ['살다','residence'],['아프다','state'],['타다','activity'],['걷다','motion'],['달리다','motion'],['도착하다','movement'],['출발하다','movement'],['돌아가다','movement'],
 ['찍다','creation'],['그리다','creation'],['빌리다','receipt'],['돕다','activity'],['속상하다','emotion'],
 ['알다','knowledge_state'],['모르다','knowledge_state'],['고르다','choice'],['바꾸다','correction']
]);
const user=/^(?:나는|난|저는|전|내가|제가)$/u;
const time=/^(?:오늘|어제|그제|내일|모레|아까|방금|지난주|이번주|다음주|아침|점심|저녁|주말|요즘)(?:에|에는|부터|은|는)?$/u;
const pastAnchor=/^(?:어제|그제|지난주|아까|방금)(?:에|에는|부터|은|는)?$/u;
const futureAnchor=/^(?:내일|모레|다음주)(?:에|에는|부터|은|는)?$/u;
const noun=/^[가-힣]{1,40}$/u;
const interrogative=/^(?:왜|뭐|뭘|무엇|어디|어디서|어디로|어딜|어떤|무슨|언제|언제쯤|어떻게|누가|누구|누굴|얼마나|혹시|아마|만약)$/u;
const reference=/^(?:그거|그것|이것|저것|그곳|거기)$/u;
const stateFamilies=new Set(['state','emotion','evaluation','need','knowledge_state']);
const nominalPos=new Set(['명사','고유 명사','대명사','의존 명사','의존명사','수사']);
const particles=['에게서','한테서','으로부터','에서는','에서도','에는','에도','에서','에게','한테','께서','께','으로','이랑','랑','하고','와','과','을','를','이','가','은','는','에','로'];
function info(w,lexicon){const base=vocabularyLookup(w),row=lexicon?.lookup(w),pos=new Set([...(base?[base.pos]:[]),...(row?.senses??[]).flatMap(x=>x.posCandidates)]);return {known:row?.senses?.length?'definition-candidate':base?'legacy-lemma':row?'registered-form':'literal',nominal:[...pos].some(p=>nominalPos.has(p))};}
function splitParticle(token){for(const p of particles){if(token.length<=p.length||!token.endsWith(p))continue;const w=token.slice(0,-p.length);if(noun.test(w)&&particleOK(w,p))return {word:w,particle:p};}return null;}
function unique(list){
 const rows=new Map(list.map(x=>[JSON.stringify([x.lemma,x.pos,x.features.tense??null,x.features.connection??null,x.features.modal??null]),x]));
 return rows.size===1?rows.values().next().value:null;
}
const connections=new Set(['고','지만','cause/sequence','conditional','려고']);
const modalConstructions=new Set(['negative','inability','ability','desire','negative-desire','progress','obligation','prospective']);
function predicateFamily(candidate){
 return families.get(candidate.lemma)??(candidate.pos==='형용사'?'descriptive':'general-action');
}
function candidates(surface,lexicon){
 const rows=morphologyToken(surface).candidates.filter(x=>x.kind==='predicate'||x.kind==='dictionary'&&['동사','형용사'].includes(x.pos));
 return [...rows,...lexicalPredicateCandidates(surface,lexicon)].filter(x=>!x.features.mood&&!x.features.honorific);
}
const residenceObjects=new Set(['삶','인생','생','세상','한평생','하루','이틀','사흘','평생']);
function prospectiveFits(lemma,prefix,lexicon){
 const roles=prefix.map(splitParticle).filter(Boolean);
 const object=roles.find(role=>['을','를'].includes(role.particle));
 if(lemma==='살다'&&object){
  // Literal residence and the licensed duration/life constructions differ.
  // Unattested, multiword, and idiomatic objects are insufficient to prune.
  return residenceObjects.has(object.word)||!info(object.word,lexicon).nominal;
 }
 if(lemma==='사다'&&!object&&roles.some(role=>['에','에는','에도'].includes(role.particle)))return false;
 return true;
}
function modalGroups(analysis){
 const {tokens}=analysis,groups=analysis.groups.slice(),i=tokens.length-1;
 const last=tokens[i],before=tokens[i-1],first=tokens[i-2];
 if(!last||!before)return groups;
 if(/^(?:거야|거예요|겁니다|것이다|것입니다)$/u.test(last.surface)){
  for(const p of before.candidates.filter(c=>c.features.connection==='prospective')){
   groups.push({start:i-1,end:i,lemma:p.lemma,id:'prospective',features:{tense:'prospective'}});
  }
 }
 const wants=before.candidates.some(c=>c.lemma==='싶다'&&c.features.connection==='지');
 if(wants&&first){
  let nested=false;
  for(const p of first.candidates.filter(c=>c.features.connection==='고')){
   for(const aux of last.candidates.filter(c=>c.lemma==='않다')){
    groups.push({start:i-2,end:i,lemma:p.lemma,id:'negative-desire',features:aux.features});
    nested=true;
   }
  }
  if(nested)return groups.filter(g=>!(g.start===i-1&&g.end===i&&g.lemma==='싶다'&&g.id==='negative'));
 }
 return groups;
}
function predicate(tokens,lexicon,linked){
 const last=tokens.at(-1),prefix=tokens.slice(0,-1);
 if(!last)return null;
 let rows=candidates(last,lexicon).filter(x=>linked?connections.has(x.features.connection):!x.features.connection);
 if(linked&&last.endsWith('고')){
  const stem=last.slice(0,-1);
  rows.push(...candidates(stem+'지만',lexicon).filter(x=>x.features.tense==='past').map(x=>({
   ...x,features:{...x.features,connection:'고'}
  })));
 }
 let polarity='positive',modality=null,aspect=null;
 if(!linked&&last.endsWith('거든요')){
  const stem=last.slice(0,-3);
  rows=[...candidates(stem+'어요',lexicon),...candidates(stem+'요',lexicon)].filter(x=>!x.features.connection);
 }
 if(/려고$/u.test(last)||!linked&&/려고요$/u.test(last)){
  const stem=last.replace(/려고요?$/u,'');
  const stems=[stem,...(stem.endsWith('으')?[stem.slice(0,-1)]:[])];
  rows=stems.flatMap(s=>candidates(s+'고',lexicon)).filter(x=>x.features.connection==='고');
  if(linked)rows=rows.map(row=>({...row,features:{...row.features,connection:'려고'}}));
  modality='intention';
 }
 const auxiliary=/^(?:안|못|수|거야|거예요|겁니다|것이다|것입니다)$/u;
 const head=prefix.at(-1);
 if(head&&(auxiliary.test(head)||auxiliary.test(last)||/(?:고|지|야)$/u.test(head))){
  const span=tokens.slice(-3);
  const analysis=analyzeMorphology(span.join(' '),lexicon);
  const groups=modalGroups(analysis).filter(g=>g.end===span.length-1&&modalConstructions.has(g.id)&&
   !g.features.mood&&!g.features.honorific&&(linked?connections.has(g.features.connection):!g.features.connection));
  if(groups.length){
   const eligible=groups.filter(g=>g.id!=='prospective'||
    prospectiveFits(g.lemma,tokens.slice(0,tokens.length-span.length+g.start),lexicon));
   const meanings=new Map(eligible.map(g=>[JSON.stringify([g.start,g.lemma,g.id,g.features]),g]));
   if(meanings.size!==1)return null;
   const g=[...meanings.values()][0];
   const first=analysis.tokens[g.start];
   const token=['안','못'].includes(first.surface)?analysis.tokens[g.start+1]:first;
   const base=token.candidates.find(c=>c.lemma===g.lemma);
   if(!base)return null;
   prefix.splice(prefix.length-(span.length-g.start-1));
   rows=[{...base,features:g.features}];
   if(['negative','inability','negative-desire'].includes(g.id))polarity='negative';
   if(g.id==='progress')aspect='progressive';
   else if(g.id!=='negative')modality=g.id==='negative-desire'?'desire':g.id;
  }
 }
 const p=unique(rows);
 if(!p)return null;
 if(['안','못'].includes(prefix.at(-1))){
  if(polarity==='negative'||modality||p.features.modal||aspect)return null;
  if(prefix.pop()==='못')modality='inability';
  polarity='negative';
 }
 modality=modality??(p.features.modal==='intention'?'tentative-intention':'asserted');
 const tense=p.features.tense??(modality==='intention'?'prospective':linked?'unspecified':'present');
 const family=predicateFamily(p);
 const state=stateFamilies.has(family)||family==='descriptive';
 // A bare casual action can be an instruction. Plain declarative morphology is sufficient.
 if(!linked&&modality==='asserted'&&tense==='present'&&!aspect&&!state&&
    !['preference','desire'].includes(family)&&!['plain','formal'].includes(p.features.speech))return null;
 return {lemma:p.lemma,family,prefix,tense,polarity,modality,aspect,connection:linked?p.features.connection:null};
}
function clause(tokens,lexicon,previous,linked=false){
 const p=predicate(tokens,lexicon,linked);
 if(!p)return null;
 const family=p.family,state=stateFamilies.has(family)||family==='descriptive';
 const roles={actor:null,theme:null,location:null,destination:null,companion:null,sourceLocation:null,sourceEntity:null,recipient:null};
 const times=[];
 let lexicalStatus=null,explicitActor=false;
 const assign=(key,value)=>{
  if(roles[key]!==null)return false;
  roles[key]=value;
  return true;
 };
 for(const token of p.prefix){
  // Keep the addressee and the user separate.
  if(/^(?:넌|네가|너는|너가|너도|당신은|당신이|로고스는|로고스가|그대는|그대가)$/u.test(token))return null;
  if(user.test(token)){if(!assign('actor','user'))return null;explicitActor=true;continue;}
  if(time.test(token)){if(times.length>=2)return null;times.push(token);continue;}
  if(interrogative.test(token)||['안','못','아직','아닌','아니'].includes(token))return null;
  if(token==='거기서'||token==='그곳에서'){
   const value=uniquePlace(previous);
   if(!value||!assign('location',value))return null;
   continue;
  }
  const x=splitParticle(token);
  const raw=x?.word??token;
  if(!noun.test(raw)||interrogative.test(raw))return null;
  const ref=reference.test(raw);
  const isPlace=ref&&['거기','그곳'].includes(raw);
  const word=ref?(isPlace?uniquePlace(previous):uniqueReference(previous,'theme')):raw;
  if(!word)return null;
  const evidence=info(word,lexicon);
  let role;
  if(!x){
   if(isPlace&&family==='movement')role='destination';
   else if((evidence.nominal||ref)&&!state&&!['movement','motion'].includes(family))role='theme';
   else return null;
  }else if(['을','를'].includes(x.particle))role='theme';
  else if(['에서','에서는','에서도'].includes(x.particle))role=family==='movement'&&['오다','출발하다'].includes(p.lemma)?'sourceLocation':'location';
  else if(['에','에는','에도','으로','로'].includes(x.particle)){
   if(['으로','로'].includes(x.particle)&&!['movement','transfer'].includes(family))return null;
   role=family==='movement'||p.lemma==='보내다'?'destination':'location';
  }else if(['에게서','한테서'].includes(x.particle))role='sourceEntity';
  else if(x.particle==='으로부터')role=family==='movement'?'sourceLocation':'sourceEntity';
  else if(['이랑','랑','하고','와','과'].includes(x.particle))role='companion';
  else if(['에게','한테','께'].includes(x.particle)){
   if(family==='transfer')role='recipient';
   else if(family==='receipt')role='sourceEntity';
   else return null;
  }else if(['이','가','께서','은','는'].includes(x.particle)){
   const topic=x.particle==='은'||x.particle==='는';
   if(topic&&!roles.actor&&['knowledge_state','need'].includes(family))return null;
   if(family==='knowledge_state'&&x.particle!=='께서'&&!topic){
    role='actor';explicitActor=true;
   }else if(state&&x.particle!=='께서'&&family!=='descriptive')role='theme';
   else if(!evidence.nominal&&topic)return null;
   else{role='actor';explicitActor=true;}
  }else return null;
  if(ref&&(isPlace?!['location','destination','sourceLocation'].includes(role):role!=='theme'))return null;
  if(role==='actor'&&['너','당신','로고스','그대'].includes(word))return null;
  if(!assign(role,word))return null;
  if(role==='theme')lexicalStatus=evidence.known;
 }
 const pastTime=times.some(value=>pastAnchor.test(value));
 const futureTime=times.some(value=>futureAnchor.test(value));
 if(futureTime&&(pastTime||p.tense==='past')||pastTime&&p.tense==='prospective')return null;
 const explicitFuture=futureTime&&p.modality==='asserted';
 const tense=explicitFuture?'prospective':p.tense;
 const modality=explicitFuture?'prospective':p.modality;
 if(!roles.actor)roles.actor='unspecified-speaker';
 const required=family==='movement'?(roles.destination||roles.sourceLocation||roles.location):
  family==='residence'?(roles.location||roles.theme):
  state||family==='motion'||p.lemma==='쉬다'?true:
  family==='transfer'?roles.theme&&(roles.recipient||roles.location||roles.destination):roles.theme||roles.companion;
 if(!required||family==='preference'&&lexicalStatus==='literal')return null;
 if(!p.prefix.length&&!state&&p.lemma!=='쉬다')return null;
 const lexicalSense=roles.theme?resolveLexicalSense(lexicon,roles.theme,p.lemma,roles):null;
 return {predicate:p.lemma,family,...roles,explicitActor,time:times.join(' ')||null,tense,
  polarity:p.polarity,modality,aspect:p.aspect,connection:p.connection,
  epistemicStatus:p.connection==='conditional'?'conditional':'utterance-report',lexicalStatus,lexicalSense,
  sourceSpan:tokens.join(' ')};
}
function analyze(source,lexicon,previous){
 const s=source.replace(/[.。]$/u,'').trim();
 if(!/^[가-힣 ,，]{2,180}$/u.test(s))return null;
 const tokens=s.replace(/[,，]/gu,' , ').split(/ +/u);
 if(tokens.length>24)return null;
 const memo=new Map();
 const parse=(start,end,linked)=>{
  const key=start+':'+end+':'+linked;
  if(!memo.has(key))memo.set(key,clause(tokens.slice(start,end),lexicon,start===0?previous:null,linked));
  return memo.get(key);
 };
 const full=parse(0,tokens.length,false);
 if(full)return {...full,source,clauses:[],relations:[]};
 // Only attested connective endings can open a new clause. Two successful
 // segmentations are enough to detect ambiguity; cap both clauses and work.
 let budget=128,exhausted=false;
 function paths(start,remaining){
  const results=[];
  if(--budget<0){exhausted=true;return results;}
  const last=parse(start,tokens.length,false);
  if(last)results.push([last]);
  if(remaining===1)return results;
  for(let end=start+1;end<tokens.length;end++){
   if(--budget<0){exhausted=true;break;}
   if(!/(?:고|지만|서|면|려고)$/u.test(tokens[end-1]))continue;
   const head=parse(start,end,true);
   if(!head?.connection)continue;
   const next=tokens[end]===','?end+1:end;
   for(const rest of paths(next,remaining-1)){
    results.push([head,...rest]);
    if(results.length>1)return results;
   }
  }
  return results;
 }
 const matches=paths(0,4);
 if(exhausted||matches.length!==1||matches[0].length<2)return null;
 const chain=matches[0],conditional=chain.some(c=>c.connection==='conditional');
 const hypothetical=conditional||chain.some(c=>c.connection==='려고');
 const status=conditional?'conditional':hypothetical?'hypothetical':'utterance-report';
 const clauses=chain.map(c=>({...c,epistemicStatus:status}));
 const frame={...clauses.at(-1),source,clauses,epistemicStatus:status,lexicalSense:null,
  relations:clauses.slice(0,-1).map((c,from)=>({from,to:from+1,relation:c.connection}))};
 for(const role of ['theme','location','destination','sourceLocation','sourceEntity','recipient','time','companion'])frame[role]=uniqueReference(frame,role);
 return frame;
}
function make(text,act,frame,question=null,sourceTurnId=null,unknown=false){
 const trace=['화행: '+act,'사용자 진술/질문만 반영 · 공개 사실 아님'];
 if(frame)trace.push('술어 후보: '+frame.predicate,'주체: '+frame.actor,'시제: '+frame.tense+' · 극성: '+frame.polarity+' · 양태: '+frame.modality,'어휘: '+(frame.lexicalStatus??'해당 없음'));
 if(sourceTurnId)trace.push('참조 원문 턴: '+sourceTurnId);
 return {text:text+(question?' '+question:''),module:'extended-dialogue',rule:'extended-dialogue.'+act,confidence:unknown?'unknown':'rule',...(unknown?{unknown:true}:{}),trace,languageConversation:{act,frame,sourceTurnId,responsePlan:{act,question,provenance:'session-utterance',validation:'bounded-source-replay'}}};
}
function uniquePlace(frame){
 const clauses=frame?.clauses?.length?frame.clauses:[frame];
 const values=[...new Set(clauses.flatMap(c=>[c?.location,c?.destination,c?.sourceLocation]).filter(Boolean))];
 return values.length===1?values[0]:null;
}
function uniqueReference(frame,role){const clauses=frame?.clauses?.length?frame.clauses:[frame],values=[...new Set(clauses.map(c=>c?.[role]).filter(Boolean))];return values.length===1?values[0]:null;}
const references=[
 [/^(?:그거|그것|아까 말한 대상)(?:는|은)?\s*(?:뭐였지|무엇이었지|뭐였어|뭐였나요)$/u,'theme','대상'],
 [/^(?:거기|그곳)(?:는|가)?\s*(?:어디였지|어디였어|어디야|어디였나요)$/u,'place','장소'],
 [/^(?:그때)(?:는|가)?\s*(?:언제였지|언제였어|언제야|언제였나요)$/u,'time','시점'],
 [/^(?:그 사람)(?:은|이)?\s*(?:누구였지|누구였어|누구야|누구였나요)$/u,'actor','사람']
];
function correctionFor(source,frame,lexicon){
 if(/[?？]/u.test(source)||frame.clauses?.length||frame.epistemicStatus!=='utterance-report'||
    frame.polarity!=='positive'||frame.modality!=='asserted'||(frame.amendmentCount??0)>=12)return null;
 const s=source.replace(/[.。]$/u,'').trim();
 const explicit=s.match(/^정정\s*[:：]\s*(대상|장소|목적지|출발지)\s*\|\s*([가-힣]{1,40})$/u);
 const natural=s.match(/^(?:아니[,]?\s+)?([가-힣]{1,40})(이|가)\s*아니라\s*([가-힣]{1,40}?)(이었어요|이었어|였어요|였어|이에요|이야|예요|야)$/u);
 const labels=new Map([['대상','theme'],['장소','location'],['목적지','destination'],['출발지','sourceLocation']]);
 let role,value;
 if(explicit){role=labels.get(explicit[1]);value=explicit[2];}
 else if(natural){
  const [,old,particle,replacement,suffix]=natural;
  if(!particleOK(old,particle)||!particleOK(replacement,suffix.startsWith('이')?'이':'가'))return null;
  const roles=[...labels.values()].filter(key=>frame[key]===old);
  if(roles.length!==1)return null;
  [role]=roles;
  value=replacement;
 }else return null;
 if(!frame[role]||frame[role]===value||reference.test(value)||interrogative.test(value))return null;
 const next={...frame,[role]:value,source,amendmentCount:(frame.amendmentCount??0)+1,correction:{role,from:frame[role],to:value}};
 if(role==='theme'){
  next.lexicalStatus=info(value,lexicon).known;
  next.lexicalSense=resolveLexicalSense(lexicon,value,frame.predicate,next);
 }
 return {frame:next,label:[...labels].find(([,key])=>key===role)[0],value};
}
export function extendedDialogue(input,lexicon,context=null,followupOnly=false){
 const source=String(input??'').normalize('NFC').trim(),s=source.replace(/[?？.!！。]+$/u,'').trim();
 if(!source||source.length>180)return null;
 const prior=context?.report??(context?.frame?context:context?.predicate?{frame:context}:null),f=prior?.frame??null,quiet=context?.quiet===true;
 if(/^(?:질문하지\s*마(?:세요)?|질문하지\s*말고\s*한마디만\s*해줘|후속\s*질문은\s*하지\s*마세요)$/u.test(s))return make('알겠습니다. 추가 질문 없이 답하겠습니다.','stop',null);
 if(/^(?:다시\s*질문해도\s*돼|후속\s*질문\s*허용)$/u.test(s))return make('필요한 경우에만 확인하겠습니다.','resume',null);
 if(f){
  const request=references.find(([pattern])=>pattern.test(s));
  if(request){
   const [,role,label]=request;
   const value=role==='place'?uniquePlace(f):uniqueReference(f,role);
   if(!value||['user','unspecified-speaker'].includes(value)||f.epistemicStatus!=='utterance-report'){
    return make('앞서 말씀하신 '+label+'의 후보를 하나로 좁히기 어렵습니다.','clarify',null,
     quiet?null:label+(particleOK(label,'을')?'을':'를')+' 다시 알려주시겠어요?',prior.turnId??null,true);
   }
   const prefix=f.modality==='asserted'?'앞서 말씀하신 ':f.modality==='desire'?'앞서 바람을 표현하실 때 언급하신 ':'앞서 가능성이나 계획을 말씀하실 때 언급하신 ';
   return make(prefix+quotedTopic(label)+' ‘'+value+'’입니다.','recall',f,null,prior.turnId??null);
  }
  const correction=correctionFor(source,f,lexicon);
  if(correction)return make('이 대화에서 '+quotedTopic(correction.label)+' ‘'+correction.value+'’로 정정해 둘게요.',
   'correct',correction.frame,null,prior.turnId??null);
 }
 if(followupOnly)return null;
 const frame=analyze(source,lexicon,f?.epistemicStatus==='utterance-report'?f:null);
 if(!frame)return null;
 const act=frame.epistemicStatus==='conditional'?'conditional':
  frame.epistemicStatus==='hypothetical'||['intention','tentative-intention','desire','prospective'].includes(frame.modality)?'plan':
  frame.family==='preference'?'preference':frame.family==='evaluation'?'evaluation':frame.family==='emotion'?'emotion':'report';
 const {text,question}=dialogueLanguage(frame,act,quiet);
 return make(text,act,frame,question);
}
