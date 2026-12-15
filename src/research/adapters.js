import {analyzeLanguage} from '../multilingual/semantic-interface.js';
import {publicReasoningSnapshot} from '../data/reasoning-knowledge.js';
import {createKnowledgeCatalog,bundledKnowledgePacks,packAlias} from '../knowledge/catalog.js';
import {reasoningByAliases,parseReasoningCommand} from '../reasoning/query.js';
import {resolveEntity} from '../reasoning/graph.js';
import {auditExperiment} from '../meta/experiment-audit.js';
import {replayProof} from '../reasoning/proof.js';
import {combineEvidence} from '../reasoning/composition.js';
import {HypothesisSession} from '../creativity/session.js';
import {ExperimentSession} from '../experiment/session.js';
import {experimentPresets} from '../experiment/simulation.js';
import {quantity,operate,compare,serializeQuantity} from '../experiment/quantities.js';
import {canonicalResearch,researchDigest,researchLimits,requireResearch} from './schema.js';

const clone=x=>JSON.parse(JSON.stringify(x));
export function researchResources(request){
 let catalog=null;
 return {catalog(){catalog??=createKnowledgeCatalog(bundledKnowledgePacks,{asOf:request.asOf,enabled:request.enabled});return catalog;}};
}
function resolve(c,alias){const m=c.resolve(alias);requireResearch(m.status==='resolved','inactive-ambiguous-or-unknown-concept');return m.entry;}
function proposition(subject,predicateId,object,polarity,contextId,at){return {typedArguments:[subject,object],predicateId,polarity,contextId,scope:'default',at};}
function analyzePublic(q){
 const p=parseReasoningCommand(q);requireResearch(p&&!p.error&&['is_a','instance_of'].includes(p.predicateId),'unsupported-classification-grammar');
 const a=resolveEntity(p.subject,publicReasoningSnapshot),b=resolveEntity(p.object,publicReasoningSnapshot);
 requireResearch(a.status==='resolved'&&b.status==='resolved'&&b.entity.kind==='class'&&a.entity.kind===(p.predicateId==='is_a'?'class':'individual'),'concept-type');
 return {language:'ko',lexiconDigest:null,query:proposition(a.entity.id,p.predicateId,b.entity.id,p.polarity,'public',null)};
}
const explicitPackClassification=q=>/^지식\s*논리\s*[:：]\s*([^|]+)\|\s*(not )?(is_a|instance_of)\s*\|\s*([^|]+)$/u.exec(q);
const packOperandKinds=predicate=>({subject:predicate==='instance_of'?'individual':'class',object:'class'});
// Classify only what the same local resolver can establish. No candidates or
// user-entered text are carried into this read-only diagnostic.
export function diagnosePackOperands(q,catalog,{types=false}={}){
 const match=explicitPackClassification(q);
 if(!match)return [];
 const items=[];
 for(const [role,term] of [['subject',match[1].trim()],['object',match[4].trim()]]){
  try{if(!packAlias(term))continue;}catch{continue;}
  const {status,entry}=catalog.resolve(term);
  if(types){
   const expected=packOperandKinds(match[3])[role];
   if(status==='resolved'&&entry.kind!==expected)items.push({role,status:'expected-'+expected});
   continue;
  }
  if(status==='inactive'||status==='ambiguous'||status==='unknown')items.push({role,status});
 }
 return items;
}
function analyzePack(q,resources){
 // Explicit pack queries are bound to the selected historical UTC catalog.
 const explicit=explicitPackClassification(q);
 requireResearch(explicit,'unsupported-classification-grammar');const c=resources.catalog(),a=resolve(c,explicit[1].trim()),b=resolve(c,explicit[4].trim());requireResearch(b.kind===packOperandKinds(explicit[3]).object&&a.kind===packOperandKinds(explicit[3]).subject,'concept-type');return {language:'ko',lexiconDigest:null,query:proposition(a.id,explicit[3],b.id,explicit[2]?'negative':'positive','pack',c.queryTime)};
}
function analyze(q,resources){
 const f=analyzeLanguage(q),p=f.canonical;
 requireResearch(f.status==='resolved'&&['classification','supertype'].includes(p?.intent)&&['is_a','instance_of'].includes(p.predicateId)&&['public','pack'].includes(p.contextId),'unsupported-classification-grammar');
 let at=null;
 if(p.contextId==='pack'){const c=resources.catalog();requireResearch(p.typedArguments.every(id=>c.get(id)),'inactive-ambiguous-or-unknown-concept');at=c.queryTime;}
 return {language:f.language,lexiconDigest:f.lexiconDigest,query:proposition(p.typedArguments[0],p.predicateId,p.typedArguments[1],p.polarity,p.contextId,at)};
}
function checkedProof(query,resources){
 const pack=query.contextId==='pack',c=pack?resources.catalog():null,snapshot=c?.snapshot??publicReasoningSnapshot;
 const [subject,object]=query.typedArguments;
 const r=pack?c.reason(subject,query.predicateId,object,query.polarity):reasoningByAliases({subject,object,predicateId:query.predicateId,polarity:query.polarity,contextId:query.contextId,scope:query.scope,at:query.at},snapshot);
 requireResearch(r.proofVerified&&r.proof?.complete&&replayProof(r.proof,snapshot).ok&&canonicalResearch(r.proof.query)===canonicalResearch(query),'proof-not-verified');
 const proof=r.proof,ids=new Set();
 for(const side of [proof.positiveProof,proof.negativeProof])if(side)for(const id of [...side.evidenceIds,...side.conflictEvidenceIds])ids.add(id);
 const sources=[...ids].sort().map(id=>{const e=snapshot.evidence.find(x=>x.id===id);requireResearch(e,'source-missing');return {id,record:e,card:c?.sourceCard(id)??null};});
 return {query,judgment:r.status,conflictDependent:proof.conflictDependent,proofId:researchDigest(proof),proof,sources,snapshotId:snapshot.snapshotId,disposition:['supported','refuted'].includes(r.status)&&!proof.conflictDependent&&sources.length?'locally-supported':'withheld'};
}
function conceptPair(r,res){
 const c=res.catalog(),a=resolve(c,r.source),b=resolve(c,r.target);
 requireResearch(a.id!==b.id&&a.kind===b.kind&&['class','individual'].includes(a.kind),'distinct-compatible-concepts-required');
 return {left:{id:a.id,label:a.label,kind:a.kind,source:a.source},right:{id:b.id,label:b.label,kind:b.kind,source:b.source},predicate:a.kind==='individual'?'instance_of':'is_a',snapshotId:c.snapshot.snapshotId,asOf:c.asOf};
}
// Select potential classification targets from registered edges only. The
// existing proof engine, including negative witnesses, decides every claim.
function candidates(c,id,predicate){
 const found=new Set(),queue=[{id,predicate,depth:0}],seen=new Set([id]);
 for(let i=0;i<queue.length;i++){
  const q=queue[i];
  for(const p of c.snapshot.propositions){if(p.contextId!=='pack'||p.scope!=='default'||p.predicateId!==q.predicate||p.typedArguments[0]!==q.id)continue;
   const target=p.typedArguments[1];if(p.polarity==='negative'){if(q.depth===0){found.add(target);requireResearch(found.size<=researchLimits.classes,'comparison-budget');}continue;}if(seen.has(target))continue;
   requireResearch(q.depth<8&&found.size<researchLimits.classes,'comparison-budget');seen.add(target);found.add(target);queue.push({id:target,predicate:'is_a',depth:q.depth+1});}
 }
 return [...found].sort();
}
function comparePair(pair,res){
 const c=res.catalog();requireResearch(pair.snapshotId===c.snapshot.snapshotId,'snapshot-mismatch');
 const targets=[...new Set([...candidates(c,pair.left.id,pair.predicate),...candidates(c,pair.right.id,pair.predicate)])].sort();
 requireResearch(targets.length<=researchLimits.classes,'comparison-budget');
 const rows=targets.map(id=>{
  const left=checkedProof(proposition(pair.left.id,pair.predicate,id,'positive','pack',c.queryTime),res),right=checkedProof(proposition(pair.right.id,pair.predicate,id,'positive','pack',c.queryTime),res);
  return {classId:id,label:c.get(id)?.label??id,left,right};
 });
 const yes=x=>x.judgment==='supported'&&x.disposition==='locally-supported';
 return {pair,rows,shared:rows.filter(x=>yes(x.left)&&yes(x.right)).map(x=>x.classId),leftOnlyRegistered:rows.filter(x=>yes(x.left)&&!yes(x.right)).map(x=>x.classId),rightOnlyRegistered:rows.filter(x=>yes(x.right)&&!yes(x.left)).map(x=>x.classId),limitation:'One-sided registered support does not prove absence on the other side; classification is not physical equivalence.'};
}
function hypothesis(comparison,r){
 const p=comparison.pair,session=new HypothesisSession({asOf:r.asOf,enabled:r.enabled,limits:{maxCandidates:researchLimits.candidates}});
 const result=session.generate({source:p.left.id,target:p.right.id,predicate:p.predicate,purpose:'comparison'},{asOf:r.asOf});
 requireResearch(result.ok&&result.audit?.ok&&result.snapshot===p.snapshotId,'hypothesis-replay-failed');
 for(const h of result.candidates){requireResearch(h.relation.subject===p.right.id&&h.relation.predicate===p.predicate&&h.relation.polarity==='positive'&&comparison.shared.includes(h.combination.sharedClass.id),'hypothesis-comparison-binding');}
 return {kind:'hypothesis-only',confirmed:false,report:result,shared:comparison.shared};
}
function opposition(h){
 return {kind:'planning-only',confirmed:false,complete:h.report.complete,items:h.report.candidates.map(x=>({id:x.id,status:x.status,relation:x.relation,missingPremises:x.missingPremises,counterexamples:x.counterexamples.map(y=>({kind:y.kind,relation:y.relation,sources:y.sources,proof:y.proof,sharedClassProof:y.sharedClassProof??null})),falsificationCondition:x.falsificationCondition,verificationMethod:x.verificationMethod})),limitation:'Independent documentary review required; no external search, experiment or quantitative bridge.'};
}
function calculate(r){
 const m=r.model,v=m.values;
 let exact,unit;
 if(m.preset==='motion'){exact=operate('mul',quantity(v.speed,'m/s'),quantity(v.duration,'s'));unit='m';}
 else{exact=operate('div',operate('mul',operate('mul',quantity(v.conductivity,'W/m/K'),quantity(v.area,'m2')),quantity(v.delta_t,'deltaK')),quantity(v.thickness,'cm'));unit='W';}
 return {kind:'conditional',quantity:serializeQuantity(exact,unit),goalMet:compare(m.goalOp,exact,quantity(m.threshold,unit)),assumptions:clone(m)};
}
function simulate(exact,r){
 requireResearch(canonicalResearch(exact.assumptions)===canonicalResearch(r.model),'model-binding');
 const m=clone(experimentPresets[r.model.preset]);
 for(const v of m.variables){v.value=r.model.values[v.id];if(v.role==='independent')v.spread='0';}
 m.seed=r.model.seed;m.trials=1;m.goal.op=r.model.goalOp;m.goal.threshold.value=r.model.threshold;
 const session=new ExperimentSession(),record=session.run(m);
 requireResearch(record?.ok&&record.report?.kind==='simulation-report'&&record.observations.length===0&&record.report.rows.length===1,'simulation-withheld');
 return {model:m,record};
}
function verifyModel(exact,sim){
 const report=sim.record.report,row=report.rows[0],v=row.values[sim.model.goal.output];
 requireResearch(auditExperiment(report,sim.model).ok&&canonicalResearch(v)===canonicalResearch(exact.quantity)&&row.goalMet===exact.goalMet,'calculation-simulation-mismatch');
 return {kind:'conditional',quantity:exact.quantity,goalMet:exact.goalMet,simulationId:report.id,modelDigest:report.modelDigest,empiricalValidation:false};
}
export function executeResearchOperation(node,inputs,r,res){
 switch(node.op){
  case 'analyze':return analyze(r[node.slot],res);
  case 'analyzePublic':return analyzePublic(r[node.slot]);
  case 'analyzePack':return analyzePack(r[node.slot],res);
  case 'prove':return checkedProof(inputs[0].query,res);
  case 'resolve':return conceptPair(r,res);
  case 'compare':return comparePair(inputs[0],res);
  case 'hypothesize':return hypothesis(inputs[0],r);
  case 'counterexample':return opposition(inputs[0]);
  case 'calculate':return calculate(r);
  case 'simulate':return simulate(inputs[0],r);
  case 'verifyModel':return verifyModel(inputs[0],inputs[1]);
  case 'compose':{const judgment=combineEvidence('and',inputs.map(x=>x.judgment));return {judgment,proofIds:inputs.map(x=>x.proofId),disposition:inputs.every(x=>x.disposition==='locally-supported')&&['supported','refuted'].includes(judgment)?'locally-supported':'withheld'};}
  default:throw Error('unregistered-operation');
 }
}
