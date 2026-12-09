import {generationLemmas,generationSpeechLevels,generationPurposes,generationRoles,generationModals} from '../data/korean-generation-rules.js';
const maxArguments=12;
const badKeys=new Set(['__proto__','constructor','prototype']);
const referents=['user','logos','addressee','third_party','unknown'];
const relations=['past','future','unknown','present'];
const ten=['present','past','prospective','unknown'];
const epistemic=['user_report','query','directive','conditional','undetermined','example','curated'];
const events=['reported','negated','hypothetical','queried','requested','proposed','undetermined','desire','ability','inability','progress','obligation','prohibition','prospective','intention','example'];
const bareRoles=new Set(['time','quantity','manner','reason']);
export function generationFailure(code,details=[]){return {ok:false,text:'',plan:null,rules:[],steps:[],omitted:[],validation:{status:'unverified',checks:[],reason:code},unsupported:[code,...details]};}
function fail(code){throw new Error(code);}
function plain(v){return v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);}
function safeTree(v,depth=0,budget={count:0}){
 if(++budget.count>600||depth>8)fail('plan-size-limit');
 if(v===undefined||v===null||typeof v==='boolean')return;
 if(typeof v==='string'){if(v.length>1200)fail('field-size-limit');return;}
 if(typeof v==='number'){if(!Number.isFinite(v))fail('invalid-number');return;}
 if(Array.isArray(v)){if(v.length>32)fail('array-limit');for(const x of v)safeTree(x,depth+1,budget);return;}
 if(!plain(v))fail('invalid-object');
 for(const [k,d] of Object.entries(Object.getOwnPropertyDescriptors(v))){if(badKeys.has(k)||!('value'in d))fail('unsafe-field');safeTree(d.value,depth+1,budget);}
}
function pick(v,allowed,code){if(!allowed.includes(v))fail(code);return v;}
function word(v,spaces=false){if(typeof v!=='string'||!(spaces?/^[가-힣]+(?: [가-힣]+){0,4}$/:/^[가-힣]+$/).test(v)||v.length>60)fail('unsupported-lexical-surface');return v.normalize('NFC');}
function optionalWord(v,spaces=false){return v===undefined||v===null||v===''?null:word(v,spaces);}
function bool(v,def=false){if(v===undefined)return def;if(typeof v!=='boolean')fail('invalid-boolean');return v;}
const particleByRole={subject:['이','가','께서','은','는'],topic:['은','는'],object:['을','를'],theme:['을','를','은','는'],path:['을','를'],location:['에','에서'],source:['에서','에게서','한테서'],destination:['에','로','으로','까지'],provider:['에게서','에게','한테서','한테'],recipient:['에게','께','한테'],instrument:['으로','로'],companion:['과','와'],time:['에'],agent:['이','가','은','는','께서'],mover:['이','가','은','는','께서'],experiencer:['이','가','은','는','께서'],participant:['이','가','은','는','께서']};
function checkedParticle(p,role){if(p===undefined||p===null||p==='')return null;if(!particleByRole[role]?.includes(p))fail('invalid-role-particle');return p;}
export function normalizePlan(input){
 try{
  safeTree(input);if(!plain(input)||!plain(input.predicate))fail('invalid-plan');
  const fields=['schemaVersion','purpose','perspective','subject','predicate','arguments','time','tense','temporalRelation','temporalEvidence','polarity','modality','speechLevel','honorific','focus','epistemicStatus','eventStatus','provenance','requestedRole','detailQuestion'];
  if(Object.keys(input).some(k=>!fields.includes(k)))fail('unknown-plan-field-or-scope');
  if(input.schemaVersion!==undefined&&input.schemaVersion!=='1.0')fail('unsupported-schema');
  const purpose=pick(input.purpose??'statement',generationPurposes,'unsupported-purpose');
  const speechLevel=pick(input.speechLevel??'polite',generationSpeechLevels,'unsupported-speech-level');
  const perspective=input.perspective??{speaker:'user',addressee:'logos'};
  if(!plain(perspective))fail('invalid-perspective');
  const speaker=pick(perspective.speaker,['user','logos'],'invalid-speaker');
  const addressee=pick(perspective.addressee??(speaker==='user'?'logos':'user'),['user','logos'],'invalid-addressee');if(speaker===addressee)fail('same-speaker-addressee');
  let subject=null;
  if(input.subject!=null){if(!plain(input.subject))fail('invalid-subject');const referent=pick(input.subject.referent??'unknown',referents,'invalid-referent');const omit=bool(input.subject.omit);subject={lemma:optionalWord(input.subject.lemma,true),referent,omit,particle:checkedParticle(input.subject.particle,'subject')};if(!subject.lemma&&!omit&&!['user','logos','addressee'].includes(referent))fail('unresolved-subject');}
  const lemma=word(input.predicate.lemma);if(!generationLemmas.includes(lemma))fail('unsupported-predicate');
  const complement=optionalWord(input.predicate.complement,true);
  if(complement&&!['이다','아니다'].includes(lemma))fail('unexpected-complement');
  if(lemma==='이다'&&!complement)fail('missing-copula-complement');
  const sense=input.predicate.sense??null;if(sense!==null&&!(lemma==='묻다'&&['ask','bury'].includes(sense)))fail('invalid-predicate-sense');
  const args=input.arguments??[];if(!Array.isArray(args)||args.length>maxArguments)fail('argument-limit');
  const arguments_=args.map(a=>{if(!plain(a))fail('invalid-argument');const role=pick(a.role,generationRoles,'invalid-role');if(['subject','topic','agent','mover','experiencer','participant'].includes(role))fail('subject-must-use-subject-field');return {role,lemma:word(a.lemma,bareRoles.has(role)||role==='theme'||role==='object'),particle:checkedParticle(a.particle,role)};});
  if(new Set(arguments_.map(a=>a.role)).size!==arguments_.length)fail('multiple-role-bindings-unresolved');
  const time=input.time??{};if(!plain(time))fail('invalid-time');
  const temporalRelation=pick(input.temporalRelation??time.relation??'unknown',relations,'temporal-conflict-or-unsupported');
  const timeExpression=optionalWord(time.expression,true);
  if(timeExpression&&arguments_.some(a=>a.role==='time'))fail('duplicate-time');
  const tense=pick(input.tense??'present',ten,'unsupported-tense');
  const polarity=pick(input.polarity??'positive',['positive','negative'],'unsupported-polarity');
  const rawModality=input.modality??[];const modality=purpose==='command'&&polarity==='negative'&&Array.isArray(rawModality)&&rawModality.length===0?['prohibition']:rawModality;if(!Array.isArray(modality)||modality.length>1)fail('nested-modality-unresolved');for(const m of modality)pick(m,generationModals,'unsupported-modality');
  const honorific=bool(input.honorific);
  if(honorific&&subject?.referent===speaker)fail('self-honorific');
  const rawFocus=input.focus??[];if(!Array.isArray(rawFocus)||rawFocus.length>2)fail('focus-limit');
  const focus=rawFocus.map(f=>{if(!plain(f))fail('invalid-focus');return {type:pick(f.type,['exclusive','additive'],'invalid-focus-type'),target:pick(f.target,generationRoles,'focus-target-unresolved'),lemma:word(f.lemma,true)};});
  if(new Set(focus.map(f=>f.target+'|'+f.lemma)).size!==focus.length)fail('stacked-focus-unresolved');
  if(focus.length&&polarity==='negative')fail('negative-focus-scope-unresolved');
  if(polarity==='negative'&&modality.length&&!['inability','prohibition','prospective'].includes(modality[0]))fail('negative-modal-scope-unresolved');
  if(polarity==='positive'&&['inability','prohibition'].includes(modality[0]))fail('modal-polarity-conflict');
  if(tense==='prospective'&&modality.length&&!['prospective'].includes(modality[0]))fail('nested-future-modality-unresolved');
  if(modality[0]==='prospective'&&tense!=='prospective')fail('prospective-tense-mismatch');
  if((temporalRelation==='future'&&tense==='past')||(temporalRelation==='past'&&tense==='prospective'))fail('temporal-conflict');
  const temporalWords=[timeExpression,...arguments_.filter(a=>a.role==='time').map(a=>a.lemma)].filter(Boolean).map(s=>s.split(' ')[0]);
  const hasFuture=temporalWords.some(s=>['내일','모레','다음'].includes(s)),hasPast=temporalWords.some(s=>['어제','그제','방금','아까','지난'].includes(s));
  if((hasFuture&&(hasPast||tense==='past'||temporalRelation==='past'))||(hasPast&&(tense==='prospective'||temporalRelation==='future')))fail('temporal-conflict');
  const effectiveTime=temporalRelation==='unknown'?(hasFuture||tense==='prospective'?'future':hasPast||tense==='past'?'past':'unknown'):temporalRelation;
  const epistemicStatus=pick(input.epistemicStatus??input.provenance??(purpose==='question'?'query':purpose==='command'?'directive':'example'),epistemic,'unsupported-provenance');
  const eventStatus=pick(input.eventStatus??(purpose==='question'?'queried':purpose==='command'?(modality[0]==='prohibition'?'prohibition':'requested'):modality[0]??(effectiveTime==='future'?'prospective':polarity==='negative'?'negated':'example')),events,'unsupported-event-status');
  if(['conditional','undetermined'].includes(epistemicStatus)||eventStatus==='hypothetical'||eventStatus==='undetermined')fail('unresolved-event-scope');
  if(purpose==='acknowledgement'&&(epistemicStatus!=='user_report'||!subject||subject.referent!=='user'||speaker!=='logos'||!subject.omit))fail('ack-requires-user-report');
  if(purpose==='statement'&&['query','directive'].includes(epistemicStatus))fail('speech-act-conflict');
  if(purpose==='statement'&&['queried','requested','proposed','prohibition'].includes(eventStatus))fail('speech-act-conflict');
  if(purpose==='question'&&['conditional','directive'].includes(epistemicStatus))fail('question-scope-conflict');
  if(purpose==='command'&&(tense==='past'||tense==='prospective'||modality.some(m=>m!=='prohibition')))fail('command-scope-conflict');
  if(modality[0]==='prohibition'&&purpose!=='command')fail('prohibition-requires-command');
  if(['desire','ability','inability','progress','obligation','prohibition'].includes(eventStatus)&&eventStatus!==modality[0])fail('event-modality-conflict');
  if(eventStatus==='prospective'&&effectiveTime!=='future')fail('event-time-conflict');
  if(purpose==='question'&&eventStatus!=='queried')fail('question-event-conflict');
  if(purpose==='command'&&!['requested','prohibition'].includes(eventStatus))fail('command-event-conflict');
  if(['reported','negated'].includes(eventStatus)&&(modality.length||effectiveTime==='future'))fail('event-modality-conflict');
  if(eventStatus==='reported'&&polarity==='negative'||eventStatus==='negated'&&polarity==='positive')fail('event-polarity-conflict');
  if(lemma==='아니다'&&polarity!=='negative')fail('negative-copula-polarity');
  if(lemma==='이다'&&polarity==='negative')fail('use-negative-copula');
  const provenance=pick(input.provenance??epistemicStatus,epistemic,'unsupported-provenance');
  const requestedRole=input.requestedRole??null;if(requestedRole!==null&&purpose!=='question')fail('wh-requires-question');if(requestedRole!==null)pick(requestedRole,generationRoles,'unsupported-wh-role');
  const detailQuestion=bool(input.detailQuestion);
  if(detailQuestion&&requestedRole!=='theme')fail('unsupported-detail-question');
  return {ok:true,plan:{schemaVersion:'1.0',purpose,perspective:{speaker,addressee},subject,predicate:{lemma,complement,sense},arguments:arguments_,time:{expression:timeExpression,relation:effectiveTime},tense,temporalRelation:effectiveTime,polarity,modality:[...modality],speechLevel,honorific,focus,epistemicStatus,eventStatus,provenance,requestedRole,detailQuestion,temporalEvidence:Array.isArray(input.temporalEvidence)?input.temporalEvidence.map(e=>({text:typeof e?.text==='string'?e.text.slice(0,120):'',relation:typeof e?.relation==='string'?e.relation:'unknown',source:typeof e?.source==='string'?e.source:'unknown'})):[]}};
 }catch(e){return generationFailure(e.message);}
}
function sameSpan(a,b){return Array.isArray(a?.tokenRange)&&Array.isArray(b?.tokenRange)&&a.tokenRange[0]===b.tokenRange[0]&&a.tokenRange[1]===b.tokenRange[1];}
function inferParticle(b,role){const raw=typeof b.text==='string'?b.text:'';const suffix=raw.startsWith(b.lemma)?raw.slice(b.lemma.length):'';return (particleByRole[role]??[]).find(p=>suffix===p||suffix===p+'만'||suffix===p+'도')??null;}
export function planUtterance(frame,options={}){
 if(!plain(frame)||!frame.predicate?.lemma||frame.truncated||frame.clauses?.length)return generationFailure('frame-or-clause-scope-unresolved');
 const issues=Array.isArray(frame.unresolved)?frame.unresolved:[];
 // An omitted actor can be kept omitted. All other unresolved core meanings are withheld.
 if(!['resolved','partial'].includes(frame.analysisStatus)||issues.some(i=>i.code!=='subject-unresolved'))return generationFailure('frame-meaning-unresolved',issues.map(i=>i.code).slice(0,8));
 if(frame.temporalRelation==='conflict'||!['statement','question','command'].includes(frame.sentenceType))return generationFailure('frame-speech-or-time-unresolved');
 if(frame.query?.type==='wh')return generationFailure('source-wh-scope-unresolved');
 const ack=options.purpose==='acknowledgement';
 if(ack&&(frame.epistemicStatus!=='user_report'||frame.subject?.referent!=='user'||frame.sentenceType!=='statement'))return generationFailure('ack-perspective-unresolved');
 if(frame.subject&&frame.subject.referent==='user'&&frame.honorific===true&&!ack)return generationFailure('self-honorific-source-unresolved');
 if(frame.topic&&frame.subject&&!sameSpan(frame.topic,frame.subject))return generationFailure('independent-topic-unresolved');
 if(frame.topic&&!frame.subject)return generationFailure('topic-role-unresolved');
 const subject=frame.subject?{lemma:frame.subject.lemma,referent:frame.subject.referent??'third_party',omit:ack||false,particle:frame.topic?'는':null}:null;
 const roles=frame.roles??{},args=[],seen=new Set();
 for(const [role,bindings] of Object.entries(roles)){
  if(!Array.isArray(bindings))return generationFailure('invalid-frame-role');
  for(const b of bindings){if(sameSpan(b,frame.subject))continue;if(!b?.lemma||!b.tokenRange)return generationFailure('unresolved-binding');const key=b.tokenRange.join(':');if(seen.has(key))return generationFailure('competing-role-binding');seen.add(key);args.push({role,lemma:b.lemma,particle:inferParticle(b,role)});}
 }
 for(const obj of frame.components?.object??[])if(!seen.has(obj.tokenRange?.join(':')))return generationFailure('unmapped-object');
 const focus=(frame.focus??[]).map(f=>({type:f.type,target:f.target,lemma:f.lemma}));
 const plan={schemaVersion:'1.0',purpose:ack?'acknowledgement':frame.sentenceType,perspective:ack?{speaker:'logos',addressee:'user'}:{speaker:'user',addressee:'logos'},subject,predicate:{lemma:frame.predicate.lemma,complement:frame.predicate.complement??null},arguments:args,tense:frame.tense,temporalRelation:frame.temporalRelation,temporalEvidence:frame.temporalEvidence??[],polarity:frame.polarity,modality:frame.modality??[],speechLevel:options.speechLevel??(generationSpeechLevels.includes(frame.speechLevel)?frame.speechLevel:'polite'),honorific:ack?true:frame.honorific===true,focus,epistemicStatus:frame.epistemicStatus,eventStatus:frame.eventStatus};
 // Honorific acknowledgement uses polite style; never silently turn a question into a fact.
 if(ack)plan.speechLevel='polite';
 return normalizePlan(plan);
}
