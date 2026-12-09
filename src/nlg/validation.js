// The analyzer and realizer share morphology, so agreement is bounded compatibility, not external fact verification.
import {normalizePlan} from './sentence-plan.js';
function equalSet(a,b){return a.length===b.length&&a.every(v=>b.includes(v));}
function modalSet(plan){return plan.tense==='prospective'&&!plan.modality.includes('prospective')?[...plan.modality,'prospective']:plan.modality;}
function semanticRef(binding,perspective){if(!binding)return 'unknown';if(binding.referent==='user')return perspective.speaker;if(binding.referent==='addressee')return perspective.addressee;if(binding.referent==='logos')return 'logos';return 'third_party';}
// In semantic schema 1.0, null denotes no explicit honorific feature, not a
// universal assertion of non-honorific speech. Require a recognized terminal
// predicate and speech ending before treating ordinary unmarked forms as false.
function honorificEvidence(frame){
 if(typeof frame.honorific==='boolean')return frame.honorific;
 if(frame.honorific!==null||!frame.predicate?.lemma||!['resolved','ambiguous','partial'].includes(frame.analysisStatus)||!['casual','polite','formal','plain'].includes(frame.speechLevel))return null;
 if(frame.unresolved?.some(x=>['unsupported-scope','analysis-limit','predicate-unresolved','unparsed-token','clause-scope-unresolved'].includes(x.code)))return null;
 // The prohibition group does not consistently encode -(으)시- (e.g. 마세요).
 if(frame.predicate.construction==='prohibition'||frame.predicate.features?.honorific===true)return null;
 if(frame.analysisStatus!=='resolved'&&frame.alternatives?.some(x=>x.kind==='predicate'&&x.features?.honorific===true))return null;
 return false;
}
// Match the marker, head AND role. An unresolved role is compatible only when
// the analyzer expressly retained that role as a candidate; a selected other
// role is a conflict, even if the same word and marker occur elsewhere.
function compareFocus(expected,actual,analysisStatus,check){
 const used=new Set(),matched=new Map();
 const sameMarker=(f,x)=>x.lemma===f.lemma&&x.type===f.type;
 const unresolved=x=>x.target==null||x.target==='unknown';
 const candidates=x=>Array.isArray(x.targetCandidates)?x.targetCandidates:[];
 const available=(f,predicate)=>actual.map((x,i)=>({x,i})).filter(({x,i})=>!used.has(i)&&sameMarker(f,x)&&predicate(x));
 const take=(f,entry,status)=>{used.add(entry.i);matched.set(f,{actual:[entry.x],status});};
 // Assign exact evidence first, irrespective of list order. Every observed
 // marker may satisfy at most one planned marker (the plan limit is two).
 for(const f of expected){const hit=available(f,x=>x.target===f.target)[0];if(hit)take(f,hit,'match');}
 const pending=expected.filter(f=>!matched.has(f));
 // Prefer the most constrained candidate set to avoid consuming the only
 // possible binding for another focus. With <=2 planned markers this suffices.
 pending.sort((a,b)=>available(a,x=>unresolved(x)&&candidates(x).includes(a.target)).length-available(b,x=>unresolved(x)&&candidates(x).includes(b.target)).length);
 for(const f of pending){const hit=available(f,x=>unresolved(x)&&candidates(x).includes(f.target))[0];if(hit)take(f,hit,'compatible');}
 for(const f of pending){
  if(matched.has(f))continue;
  const unknown=available(f,x=>unresolved(x)&&!candidates(x).length)[0];
  if(unknown){take(f,unknown,'unverified');continue;}
  const incompatible=available(f,()=>true)[0];
  if(incompatible){take(f,incompatible,'conflict');continue;}
  // An observed different marker/head contradicts the plan. If nothing was
  // recognized, distinguish missing evidence from a resolved missing marker.
  const other=actual.map((x,i)=>({x,i})).find(({i})=>!used.has(i));
  if(other){take(f,other,'conflict');continue;}
  matched.set(f,{actual:[],status:analysisStatus==='resolved'?'conflict':'unverified'});
 }
 for(const f of expected){const m=matched.get(f);check('focus:'+f.target,f,m.actual,m.status);}
 const extra=actual.filter((_,i)=>!used.has(i));
 if(extra.length)check('unexpected-focus',expected,extra,'conflict');
}
export function compareGeneration(plan,frame){
 const checks=[];
 function check(field,expected,actual,status){checks.push({field,expected,actual,status});}
 function scalar(field,expected,actual,unknown='unknown'){if(expected===unknown||expected==null){check(field,expected,actual,'unverified');return;}check(field,expected,actual,actual==null||actual===unknown?'unverified':expected===actual?'match':'conflict');}
 const normalized=normalizePlan(plan);if(!normalized.ok)return {status:'unverified',checks,reason:'invalid-plan'};const p=normalized.plan;
 if(!frame||frame.truncated)return {status:'unverified',checks,reason:'analysis-unavailable-or-truncated'};
 const pred=frame.predicate?.lemma;
 if(pred===p.predicate.lemma)check('predicate',p.predicate.lemma,pred,'match');
 else if(frame.analysisStatus!=='resolved'&&frame.alternatives?.some(x=>x.kind==='predicate'&&x.lemma===p.predicate.lemma))check('predicate',p.predicate.lemma,pred??null,'compatible');
 else check('predicate',p.predicate.lemma,pred??null,pred?'conflict':'unverified');
 if(p.predicate.complement)scalar('complement',p.predicate.complement,frame.predicate?.complement);
 scalar('tense',p.tense,frame.tense);
 scalar('temporalRelation',p.temporalRelation,frame.temporalRelation);
 scalar('polarity',p.polarity,frame.polarity);
 scalar('speechLevel',p.speechLevel,frame.speechLevel);
 scalar('honorific',p.honorific,honorificEvidence(frame));
 const expectedModal=modalSet(p),actualModal=frame.modality??[];
 const predicateCompatible=pred===p.predicate.lemma||frame.alternatives?.some(x=>x.kind==='predicate'&&x.lemma===p.predicate.lemma);
 check('modality',expectedModal,actualModal,pred&&frame.analysisStatus==='resolved'?equalSet(expectedModal,actualModal)?'match':'conflict':predicateCompatible&&equalSet(expectedModal,actualModal)?'match':'unverified');
 const type=p.purpose==='acknowledgement'?'statement':p.purpose;
 if(frame.sentenceType===type)check('sentenceType',type,frame.sentenceType,'match');
 else if(frame.alternatives?.some(x=>x.kind==='speech-act'&&x.candidates?.some(c=>c.sentenceType===type)))check('sentenceType',type,frame.sentenceType,'compatible');
 else scalar('sentenceType',type,frame.sentenceType);
 if(p.subject?.omit){check('subject',p.subject.referent,frame.subject?.lemma??null,frame.subject?'conflict':'compatible');}
 else if(!p.subject){check('subject','omitted',frame.subject?.lemma??null,frame.subject?'conflict':'match');}
 else{
  const actual=semanticRef(frame.subject,p.perspective),expected=p.subject.referent==='addressee'?p.perspective.addressee:p.subject.referent;
  if(expected!=='unknown')scalar('subjectReferent',expected,actual);
  if(['unknown','third_party'].includes(expected))scalar('subjectLemma',p.subject.lemma,frame.subject?.lemma);
 }
 const expectedRoles=[...p.arguments];if(p.time.expression)expectedRoles.push({role:'time',lemma:p.time.expression});
 for(const a of expectedRoles){
  if(p.requestedRole===a.role)continue;
  const list=(frame.roles?.[a.role]??(a.role==='object'?frame.components?.object:[])??[]).map(x=>x.lemma);
  check('role:'+a.role,a.lemma,list,list.includes(a.lemma)?list.length===1?'match':'compatible':list.length?'conflict':'unverified');
 }
 // A newly bound core object or participant must not be silently accepted as a match.
 for(const role of ['theme','path','source','destination','location','instrument','provider','recipient','companion','time','quantity','manner','reason']){
  const found=(frame.roles?.[role]??[]).filter(b=>!frame.subject||!Array.isArray(b.tokenRange)||b.tokenRange.join(':')!==frame.subject.tokenRange?.join(':'));
  if(found.length&&!expectedRoles.some(a=>a.role===role||(role==='theme'&&a.role==='object'))&&p.requestedRole!==role)check('unexpected-role:'+role,null,found.map(b=>b.lemma),'conflict');
 }
 compareFocus(p.focus,frame.focus??[],frame.analysisStatus,check);
 if(p.requestedRole){const roles=frame.query?.roles??frame.query?.requestedRoles??(frame.query?.role?[frame.query.role]:[]);check('questionRole',p.requestedRole,roles,roles.includes?.(p.requestedRole)?'match':roles.length?'conflict':'unverified');}
 if(frame.clauses?.length)check('clauseScope','single',frame.clauses.length,'conflict');
 if(p.eventStatus!=='example')scalar('eventStatus',p.eventStatus,frame.eventStatus,'undetermined');
 if(p.purpose==='acknowledgement')check('provenance',p.provenance,frame.epistemicStatus,'compatible');
 if(frame.analysisStatus!=='resolved')check('analysisStatus','resolved',frame.analysisStatus,frame.analysisStatus==='ambiguous'&&checks.some(x=>x.status==='compatible')?'compatible':'unverified');
 const status=checks.some(x=>x.status==='conflict')?'conflict':checks.some(x=>x.status==='unverified')?'unverified':checks.some(x=>x.status==='compatible')?'compatible':'verified';
 return {status,checks,reason:status==='conflict'?'core-meaning-conflict':status==='unverified'?'analysis-coverage-limit':status==='compatible'?'compatible-with-limited-analysis':'supported-fields-match',analysisStatus:frame.analysisStatus};
}
export function validateGeneration(plan,text,analyze){
 if(typeof text!=='string'||!text||text.length>600||typeof analyze!=='function')return {status:'unverified',checks:[],reason:'validation-input-unavailable'};
 try{return compareGeneration(plan,analyze(text));}catch{return {status:'unverified',checks:[],reason:'reanalysis-failed'};}
}
