import {unknownResponse} from '../core/text.js';
import {metaLabels,diagnosticForReason} from './diagnosis.js';
import {replayProof} from '../reasoning/proof.js';
import {publicReasoningSnapshot} from '../data/reasoning-knowledge.js';
import {resolveEntity} from '../reasoning/graph.js';
import {logicQuery,logicRule,logicResponse} from '../modules/logic.js';
import {mathRule} from '../modules/math.js';
import {morphologyRule,morphologyDialogue,analyzeMorphology,morphologyTarget} from '../modules/korean-morphology.js';
import {semanticTarget,semanticRule,semanticDialogue,analyzeSemantics} from '../modules/korean-semantics.js';
import {nlgRule,nlgDialogue} from '../modules/korean-nlg.js';
import {knowledgePackRule,packDefinition,packRelated,isPackCommand} from '../modules/knowledge-packs.js';
import {currentKnowledgeCatalog} from '../knowledge/catalog.js';
import {queryPlanSummary,queryPlanTrace,planResourcesForReport,compositionalRule} from '../modules/compositional-reasoning.js';
import {validateQueryPlan} from '../reasoning/query-plan.js';
import {replayQueryPlan} from '../reasoning/plan-verification.js';
import {reportPayload,executeQueryPlan} from '../reasoning/executor.js';
import {makePlanFingerprint,outputType} from '../reasoning/plan-schema.js';
import {canonicalReasoning} from '../reasoning/schema.js';
import {dialogueRule} from '../modules/dialogue.js';
import {contextReferenceText,contextClarificationContract} from '../context/dialogue.js';
import {extendedDefinition} from '../lexicon/extended.js';
import {extendedDialogue} from '../lexicon/conversation.js';
const isUnknown=r=>r?.unknown===true||r?.confidence==='unknown';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const canonicalSame=(a,b)=>canonicalReasoning(a)===canonicalReasoning(b);
const verdicts=['supported','refuted','unknown','conflict'];
const certain=s=>s==='supported'||s==='refuted';
const evidenceOf=p=>[...new Set([p?.positiveProof,p?.negativeProof].filter(Boolean).flatMap(s=>[...s.evidenceIds,...s.conflictEvidenceIds]))].sort();
const noClaim=r=>r?.rule==='dialogue.explain'||isUnknown(r);
function stableResponse(a,b){return !!b&&a.text===b.text&&a.rule===b.rule&&a.module===b.module&&a.confidence===b.confidence&&isUnknown(a)===isUnknown(b)&&same(a.trace,b.trace);}
function sameQuery(a,b){return !!a&&!!b&&canonicalSame(a,b);}
// Audit actual engine outputs against the input and trusted runtime resources.
// At most one candidate reconstruction per branch and one additional proof/DAG
// replay. Existing bounded verifier budgets apply; no recursive engine calls.
// Never treat a confidence string or a self-reported verification flag as proof.
export function auditResponse(raw,candidate,{episodes=null,previous=null,priorTopic=null,definitionAlternative=null,catalog=null,metadata={},lexicon=null}={}){
 const checks=[],ids=new Set();let status=isUnknown(candidate)?'unknown':'partial',scope='dialogue-rule',action='preserve',replays=0;
 const check=(code,outcome='pass',diagnosis=null)=>{checks.push({code,outcome,diagnosis});if(outcome==='fail')action='withhold';};
 const fail=(code,diagnosis)=>check(code,'fail',diagnosis);
 const limited=(code,diagnosis)=>check(code,'limited',diagnosis);
 const match=(code,ok,diagnosis='claim-mismatch')=>ok?check(code):fail(code,diagnosis);
 const state=(judgment,dependent=false)=>{status=dependent||judgment==='conflict'?'conflict':certain(judgment)?'supported':'unknown';if(status==='conflict')limited('opposing-evidence','proof-conflict');if(status==='unknown')limited('open-world','knowledge-gap');if((status==='unknown'||status==='conflict')&&!noClaim(candidate))fail('certainty-boundary',status==='conflict'?'proof-conflict':'knowledge-gap');};
 const proof=(r,snapshot,expectedContext)=>{
  if(!r||!verdicts.includes(r.status)){fail('proof-status','proof-invalid');return false;}
  state(r.status,r.proof?.conflictDependent===true);
  if(!r.proof){if(certain(r.status)||r.proofVerified)fail('proof-absent','proof-invalid');else limited('proof-absent',diagnosticForReason(r.reason));return false;}
  if(!r.proof.complete){if(certain(r.status)||r.proofVerified)fail('proof-incomplete','proof-invalid');else limited('proof-incomplete',diagnosticForReason(r.reason));return false;}
  if(r.proof.query?.contextId!==expectedContext){fail('proof-scope','scope-mismatch');return false;}
  replays++;const fresh=replayProof(r.proof,snapshot,r.proof.budgets?.limits);
  if(!fresh.ok){fail('proof-replay',fresh.status==='incomplete'?'budget-exhausted':fresh.status==='stale'?'source-invalid':'proof-invalid');return false;}
  if(!r.proofVerified||r.status!==r.proof.status){fail('proof-judgment','proof-invalid');return false;}
  check('proof-replay');for(const id of evidenceOf(r.proof))ids.add(id);return true;
 };
 try{
  const input=String(raw??'').trim(),r=candidate;
  if(!r||typeof r.text!=='string'||typeof r.rule!=='string'||typeof r.module!=='string'||!Array.isArray(r.trace)){fail('response-contract','verification-error');throw Error('candidate-contract');}
  // A live clarification for this input cannot be relabeled as another module
  // to bypass the context branch. Initial semantic reports are not commands.
  const liveClarification=contextClarificationContract(input,episodes?.state.conversation.view());
  if(liveClarification)match('context-clarification-route',r.rule===liveClarification.rule&&r.module===liveClarification.module,'scope-mismatch');
  if(['context','memory','episodes'].includes(r.module)&&(r.reasoning||r.packEvidence||r.queryPlan||r.generation)){fail('personal-provenance','scope-mismatch');}
  else if(r.module==='extended-lexicon'){scope='dictionary-candidate';const expected=extendedDefinition(input,lexicon);match('dictionary-replay',stableResponse(r,expected)&&same(r.lexicalEvidence,expected?.lexicalEvidence),'source-invalid');status=isUnknown(r)?'unknown':'partial';limited('dictionary-not-proof','analysis-boundary');}
  else if(r.module==='extended-dialogue'){scope='user-report';const prior=r.languageConversation?.act==='recall'?previous?.languageConversation?.frame??null:null;const expected=extendedDialogue(input,lexicon,prior);match('extended-dialogue-replay',stableResponse(r,expected)&&same(r.languageConversation,expected?.languageConversation),'claim-mismatch');status='partial';limited('utterance-not-fact','context-boundary');}
  else if(r.module==='composition'){
   scope='typed-plan';const p=r.queryPlan;
   if(!p){const expected=r.rule==='dialogue.explain'||r.rule==='composition.stale'||r.rule==='composition.replay-withheld'?null:episodes?compositionalRule(input,episodes,metadata):null;
    if(!isUnknown(r))fail('plan-absent','proof-invalid');else if(expected)match('plan-withholding',stableResponse(r,expected));else limited('plan-unavailable',diagnosticForReason(r.trace.join(' ')));status='unknown';}
   else if(!episodes)fail('plan-resource','proof-invalid');
   else{
    const resources=planResourcesForReport(episodes,p),checked=validateQueryPlan(p.plan,resources);
    match('plan-scope',p.plan.context.dataset==='public'&&p.plan.context.scope==='default'&&p.plan.context.at===null,'scope-mismatch');
    if(r.rule!=='dialogue.explain'){if(metadata.referenceInstant)match('plan-time-anchor',p.plan.context.referenceInstant===metadata.referenceInstant);if(metadata.timeZone)match('plan-zone-anchor',p.plan.context.timeZone===metadata.timeZone);}
    match('plan-source',checked.ok&&(r.rule==='dialogue.explain'?previous?.queryPlan?.fingerprint===p.fingerprint:p.plan.sourceText===input),checked.stale?'source-invalid':'claim-mismatch');
    match('plan-report-fingerprint',makePlanFingerprint(reportPayload(p))===p.fingerprint,'proof-invalid');
    const hasConflict=p.stepResults.some(s=>s.status==='conflict'||s.conflictDependent),hasUnknown=p.stepResults.some(s=>s.status==='unknown');
    status=hasConflict?'conflict':!p.complete?(p.answerScope==='partial'?'partial':'unknown'):hasUnknown?'unknown':'supported';
    if(hasConflict)limited('plan-conflict','proof-conflict');if(hasUnknown)limited('plan-open-world','knowledge-gap');
    const byId=new Map(p.plan.steps.map(s=>[s.id,s]));
    match('plan-step-contract',checked.ok&&same(p.stepResults.map(s=>s.stepId),checked.order)&&p.stepResults.every(s=>{const spec=byId.get(s.stepId);return !!spec&&s.operator===spec.operator&&s.mode===spec.mode&&s.type===outputType(spec)&&same(s.dependencyIds,spec.inputs.filter(x=>Object.hasOwn(x,'stepId')).map(x=>x.stepId))&&(s.complete&&s.verified?s.executionState==='completed':!s.complete&&!s.verified&&s.status==='unknown'&&s.typedValue===null&&!s.evidenceRefs.length&&!s.conflictDependent);})&&p.conflictDependent===hasConflict&&same(p.unresolved,p.stepResults.filter(s=>s.unresolved.length).map(s=>({stepId:s.stepId,reasons:s.unresolved})))&&same(p.skipped,p.stepResults.filter(s=>s.executionState==='skipped').map(s=>s.stepId))&&same(p.failed,p.stepResults.filter(s=>s.executionState==='failed').map(s=>s.stepId)),'proof-invalid');
    const usable=p.stepResults.filter(s=>s.complete&&s.verified),all=p.stepResults.every(s=>s.complete&&s.verified);
    const output=p.outputIds.length===1?p.stepResults.find(s=>s.stepId===p.outputIds[0]):null;
    match('plan-aggregate',p.complete===all&&p.verified===all&&p.answerScope===(all?'complete':usable.length?'partial':'withheld')&&p.aggregateStatus===(output&&['judgment','comparison'].includes(output.type)?output.status:null)&&same(p.outputIds,p.plan.outputIds),'proof-invalid');
    const expectedCertain=p.complete&&p.verified&&!hasConflict&&!hasUnknown;
    match('plan-certainty',expectedCertain===!isUnknown(r));
    const summary=queryPlanSummary(p)+(r.rule==='dialogue.explain'?'\n\n전체 계획 재실행: verified':'');match('plan-claim',r.text===summary&&same(r.trace,queryPlanTrace(p))&&(r.rule==='dialogue.explain'||r.rule==='composition.'+p.answerScope)&&r.confidence===(expectedCertain?'derived':'unknown'));
    if(p.complete){replays++;const v=replayQueryPlan(p,resources);if(v.ok){check('plan-replay');for(const s of p.stepResults)for(const e of s.evidenceRefs??[])if(e.kind!=='user-report')ids.add(e.id);}else fail('plan-replay',v.status==='incomplete'?'budget-exhausted':v.status==='stale'?'source-invalid':'proof-invalid');}
    else{limited('plan-incomplete','partial-plan');if(!isUnknown(r))fail('partial-certainty','proof-invalid');if(p.unresolved?.some(x=>x.reasons.some(y=>/budget|limit/.test(y))))limited('plan-budget','budget-exhausted');
     // A self-consistent hash is not evidence. Re-execute once and compare every
     // completed value, witness, dependency and provenance actually displayed.
     if(usable.length&&checked.ok&&action!=='withhold'){replays++;const fresh=executeQueryPlan(p.plan,resources);const payload=s=>{const {usage,...rest}=s;return rest;};const ok=fresh.ok&&usable.every(s=>{const t=fresh.stepResults.find(x=>x.stepId===s.stepId);return t?.complete&&t.verified&&canonicalSame(payload(s),payload(t));});match('partial-claims-replay',ok,'proof-invalid');if(ok)for(const s of usable)for(const e of s.evidenceRefs??[])if(e.kind!=='user-report')ids.add(e.id);}
    }
   }
  }else if(r.rule==='dialogue.explain'){
   scope='prior-response';// Explanations cite the previous response, not a fresh factual claim.
   match('prior-response',stableResponse(r,dialogueRule(input,{lastResult:previous})));if(r.reasoning){match('prior-proof',same(r.reasoning,previous?.reasoning),'proof-invalid');proof(r.reasoning,publicReasoningSnapshot,'public');}if(r.packEvidence){match('prior-pack',same(r.packEvidence,previous?.packEvidence),'source-invalid');const c=catalog??currentKnowledgeCatalog();match('source-current',r.packEvidence.asOf===c.asOf&&r.packEvidence.snapshotId===c.snapshot.snapshotId,'source-invalid');}
   status=previous?.metaAudit?.status??'partial';limited('explanation-scope','rule-boundary');
  }else if(r.module==='logic'||r.reasoning){
   scope='registered-proof';const rr=r.reasoning,q=logicQuery(input);
   if(rr?.proof?.complete){const p=rr.proof,subject=q&&!q.error?resolveEntity(q.subject,publicReasoningSnapshot):null,object=q&&!q.error?resolveEntity(q.object,publicReasoningSnapshot):null;
    match('proof-question',subject?.status==='resolved'&&object?.status==='resolved'&&sameQuery(p.query,{predicateId:q.predicateId,typedArguments:[subject.entity.id,object.entity.id],polarity:q.polarity??'positive',contextId:'public',scope:'default',at:null}));
    const valid=proof(rr,publicReasoningSnapshot,'public');if(valid){const expected=logicResponse(input,q,rr);match('proof-claim',stableResponse(r,expected));match('proof-generation',same(r.generation??null,expected.generation??null),'generation-conflict');match('proof-reason',rr.reason===p.unresolved.join(', '),'proof-invalid');match('proof-disposition',certain(rr.status)&&!p.conflictDependent?!isUnknown(r):isUnknown(r));}
    else if(isUnknown(r)){const expected=logicRule(input);match('withheld-claim',stableResponse(r,expected));}
   }else {const expected=logicRule(input);match('proofless-response',stableResponse(r,expected));match('proofless-judgment',same(rr,expected?.reasoning),'proof-invalid');if(rr?.reason&&diagnosticForReason(rr.reason)==='budget-exhausted')limited('proof-budget','budget-exhausted');if(!isUnknown(r))fail('proof-absent','proof-invalid');else limited('proof-absent',diagnosticForReason(rr?.reason));status='unknown';}
  }else if(r.module==='knowledge-packs'||r.packEvidence){
   scope='source-linked';const c=catalog??currentKnowledgeCatalog(),p=r.packEvidence;
   match('source-current',!!p&&p.asOf===c.asOf&&p.snapshotId===c.snapshot.snapshotId&&p.packFingerprint===c.packFingerprint,'source-invalid');
   const expected=isPackCommand(input)?knowledgePackRule(input,c):r.rule==='knowledge.pack.related'?packRelated(priorTopic,c):packDefinition(input.replace(/[?？.!！。]+$/u,'').trim(),definitionAlternative??input,c);
   match('source-claim',stableResponse(r,expected));match('source-cards',!!p&&!!expected?.packEvidence&&canonicalSame(p.sources,expected.packEvidence.sources),'source-invalid');
   match('source-proof-presence',!!p?.proof===!!expected?.packEvidence?.proof,'proof-invalid');
   if(p?.proof){match('source-proof-cards',canonicalSame(p.proof.sources??[],expected?.packEvidence?.proof?.sources??[]),'source-invalid');match('source-proof-question',p.proof.status===expected?.packEvidence?.proof?.status&&same(p.proof.proof?.query??null,expected?.packEvidence?.proof?.proof?.query??null),'proof-invalid');proof(p.proof,c.snapshot,'pack');}
   else if(isUnknown(r)){status='unknown';limited('source-gap','knowledge-gap');}
   else if(r.rule==='knowledge.pack.search'){status='partial';limited('search-is-not-proof','analysis-boundary');}
   else if(expected?.packEvidence){status='supported';for(const s of p.sources)ids.add(s.id);check('registered-source-match');}
  }else if(r.module==='math'){
   scope='input-computation';const expected=mathRule(input);match('arithmetic-recompute',stableResponse(r,expected));status=isUnknown(r)?'unknown':'supported';if(isUnknown(r))limited('calculation-unavailable','knowledge-gap');
  }else if(r.module==='nlg'||r.generation){
   scope='language-example';const frame=()=>analyzeSemantics(input,analyzeMorphology(input));const expected=nlgRule(input)??nlgDialogue(input,frame(),{});match('generation-surface',stableResponse(r,expected),'generation-conflict');match('generation-plan-and-roundtrip',same(r.generation,expected?.generation),'generation-conflict');
   const v=r.generation?.validation?.status;if(v==='conflict'||!r.generation?.ok){status=v==='conflict'?'conflict':'unknown';if(!isUnknown(r))fail('generation-certainty','generation-conflict');else limited('generation-withheld',v==='conflict'?'generation-conflict':'generation-limit');}
   else if(r.rule==='nlg.clarify'){status='unknown';action=action==='withhold'?action:'clarify';limited('generation-clarification','semantic-ambiguity');}
   else if(v==='verified'){status='supported';check('generation-roundtrip');}
   else {status='partial';limited('generation-coverage','generation-limit');}
  }else if(r.module==='semantics'||r.module==='morphology'){
   scope='analysis-only';const target=semanticTarget(input)??morphologyTarget(input),m=analyzeMorphology(target??input),f=analyzeSemantics(target??input,m);
   const expected=r.rule==='semantics.analyze'?semanticRule(f):r.module==='semantics'?semanticDialogue(input,f):morphologyRule(input)??morphologyDialogue(input,m);
   if(expected)match('analysis-recompute',stableResponse(r,expected));else if(!isUnknown(r))limited('analysis-coverage','morphology-gap');
   if(r.module==='semantics'&&r.semantics)match('semantic-frame',same(r.semantics,f));
   if(r.module==='morphology'&&expected?.morphology)match('morphology-frame',same(r.morphology,expected.morphology));
   scope=!['semantics.analyze','morphology.analyze'].includes(r.rule)||r.contextEvidence?'user-report':'analysis-only';status=isUnknown(r)?'unknown':scope==='analysis-only'&&f.analysisStatus==='resolved'?'supported':'partial';limited('analysis-scope',scope==='user-report'?'context-boundary':'analysis-boundary');if(f.analysisStatus!=='resolved')limited('analysis-uncertainty',r.module==='morphology'?'morphology-gap':'semantic-ambiguity');
  }else if(r.module==='context'||r.contextEvidence){scope='user-report';status=isUnknown(r)?'unknown':'partial';limited('user-report-boundary','context-boundary');if(r.module==='context'){match('context-state',!!r.contextEvidence&&!!episodes&&same(r.contextEvidence,episodes.state.conversation.view()),'scope-mismatch');if(['context.resolved','context.selected','context.detail-linked','context.corrected'].includes(r.rule)){const v=r.contextEvidence,ref=v?.reports.flatMap(x=>x.refs).find(x=>x.id===v.selectedReferent);match('context-reference-claim',!!ref&&r.text===contextReferenceText(ref),'scope-mismatch');}}if(r.module==='context'&&(r.rule==='context.clarify'||r.rule==='context.ask-detail'||['clarify','ask-detail'].includes(episodes?.state.conversation.view().lastAction))){const live=episodes?.state.conversation.view(),expected=contextClarificationContract(input,live);match('context-clarification-contract',stableResponse(r,expected)&&r.unknown===expected?.unknown,'claim-mismatch');if(action!=='withhold'){action='clarify';status='unknown';limited('reference-clarification','semantic-ambiguity');}}}
  else if(['memory','episodes'].includes(r.module)){scope='memory-operation';limited('no-memory-replay','memory-boundary');status=isUnknown(r)?'unknown':'partial';}
  else if(r.rule==='core.unknown'){status='unknown';match('unknown-response',stableResponse(r,unknownResponse(input))&&r.proposal===input);limited('registered-coverage','knowledge-gap');}
  else if(isUnknown(r)){status='unknown';limited('registered-coverage',r.rule==='core.unknown'?'knowledge-gap':diagnosticForReason(r.rule));if(r.semantics?.analysisStatus==='ambiguous')limited('semantic-ambiguity','semantic-ambiguity');if(r.morphology?.truncated)limited('morphology-truncated','morphology-gap');if(r.semantics?.unresolved?.some(x=>x.code==='lexical-sense'))limited('lexical-sense','lexical-gap');}
  else {scope=r.module==='knowledge'?'legacy-knowledge':'dialogue-rule';limited('no-independent-fact-check','rule-boundary');}
 }catch{fail('audit-exception','verification-error');}
 if(action==='withhold'){status=checks.some(x=>x.diagnosis==='proof-conflict'||x.diagnosis==='generation-conflict')?'conflict':'unknown';ids.clear();}
 else if(status==='supported'&&!isUnknown(candidate))action='approve';
 else if(status==='supported'&&isUnknown(candidate))status='unknown';
 return {schemaVersion:'1.0',status,scope,action,checks,issues:[...new Set(checks.map(x=>x.diagnosis).filter(x=>Object.hasOwn(metaLabels,x)))],evidenceIds:[...ids].sort().slice(0,100),replays,independentFactCheck:false};
}
