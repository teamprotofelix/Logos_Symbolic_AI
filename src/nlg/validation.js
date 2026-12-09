// The analyzer and realizer share morphology, so agreement is bounded compatibility, not external fact verification.
import {normalizePlan} from './sentence-plan.js';
function equalSet(a,b){return a.length===b.length&&a.every(v=>b.includes(v));}
function modalSet(plan){return plan.tense==='prospective'&&!plan.modality.includes('prospective')?[...plan.modality,'prospective']:plan.modality;}
function semanticRef(binding,perspective){if(!binding)return 'unknown';if(binding.referent==='user')return perspective.speaker;if(binding.referent==='addressee')return perspective.addressee;if(binding.referent==='logos')return 'logos';return 'third_party';}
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
 const focus=frame.focus??[];
 for(const f of p.focus){const matching=focus.filter(x=>x.lemma===f.lemma&&x.type===f.type);check('focus:'+f.target,f,matching,matching.some(x=>x.target===f.target)?'match':matching.length?'compatible':pred&&frame.analysisStatus==='resolved'?'conflict':'unverified');}
 if(focus.length>p.focus.length)check('unexpected-focus',p.focus,focus,'conflict');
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
