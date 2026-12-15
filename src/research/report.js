import {researchDigest,researchLimits,requireResearch,canonicalResearch,researchVersion} from './schema.js';
import {modules} from '../modules/registry.js';
import {deepFreezeReasoning} from '../reasoning/schema.js';
// The ledger contains references to actual module results. Same source and
// scope are deduplicated; counts never contribute to a confidence score.
export function buildResearchReport(request,plan,steps){
 const evidence=new Map(),claims=[];
 function put(kind,key,value,stepId){
  const id='e-'+researchDigest({kind,key}).slice(0,32),old=evidence.get(id);
  if(old){requireResearch(canonicalResearch(old.value)===canonicalResearch(value),'evidence-collision');if(!old.stepIds.includes(stepId))old.stepIds.push(stepId);}
  else{requireResearch(evidence.size<researchLimits.ledger,'ledger-limit');evidence.set(id,{id,kind,key,value,stepIds:[stepId]});}
  return id;
 }
 function proof(p,stepId){
  const sides=[['positive',p.proof.positiveProof],['negative',p.proof.negativeProof]],sourceIds=[];
  for(const s of p.sources)sourceIds.push(put('public-source',p.snapshotId+'|'+s.id,s,stepId));
  const id=put('logical-proof',p.proofId,{proofId:p.proofId,query:p.query,snapshotId:p.snapshotId,judgment:p.judgment,conflictDependent:p.conflictDependent,directions:sides.filter(x=>x[1]).map(x=>({polarity:x[0],premiseIds:x[1].premiseIds,evidenceIds:x[1].evidenceIds,conflictEvidenceIds:x[1].conflictEvidenceIds})),sourceIds:[...sourceIds]},stepId);
  if(p.judgment==='unknown'||p.judgment==='conflict'||p.conflictDependent)sourceIds.push(put('missing-evidence',p.proofId,{reason:p.judgment==='unknown'?'open-world-no-proof':'conflicting-witness-or-premise'},stepId));
  return [id,...sourceIds];
 }
 function claim(id,kind,judgment,disposition,value,evidenceIds){
  requireResearch(evidenceIds.length>0&&evidenceIds.every(x=>evidence.has(x)),'claim-without-evidence');
  claims.push({id,kind,judgment,disposition,value,evidenceIds:[...new Set(evidenceIds)]});
 }
 const proofById=new Map();
 for(const s of steps){
  const v=s.value;
  if(s.outputType==='VerifiedProof'){const ids=proof(v,s.id);proofById.set(v.proofId,ids);claim(s.id,'classification',v.judgment,v.disposition,v.query,ids);}
  else if(s.outputType==='VerifiedComparison'){
   for(const row of v.rows){for(const side of ['left','right']){const p=row[side];claim(s.id+'-'+side+'-'+row.classId,'classification',p.judgment,p.disposition,p.query,proof(p,s.id));}}
   const ids=[v.pair.left,v.pair.right].map(x=>put('public-source',v.pair.snapshotId+'|concept|'+x.source.id,{id:x.source.id,record:null,card:x.source},s.id));
   // A concept-card may also be a proof source, but concept cards are not
   // independent deductive witnesses. Class comparisons refer to proof claims.
   claim(s.id,'comparison',null,'planning-only',{shared:v.shared,leftOnlyRegistered:v.leftOnlyRegistered,rightOnlyRegistered:v.rightOnlyRegistered,limitation:v.limitation},[...ids,...claims.filter(x=>x.id.startsWith(s.id+'-')).flatMap(x=>x.evidenceIds)]);
  }else if(s.outputType==='HypothesisReview'){
   for(const h of v.report.candidates){
    const id=put('hypothesis',h.id,{id:h.id,digest:h.digest,status:h.status,relation:h.relation,versions:h.versions,confirmed:false},s.id);
    const supporting=h.supportSources.map(x=>put('public-source',h.versions.snapshot+'|card|'+x.id,{id:x.id,card:x},s.id));
    const premises=h.premises.map(p=>put('logical-proof',h.versions.snapshot+'|premise|'+researchDigest(p.proof),{proofId:researchDigest(p.proof),query:p.proof.query,judgment:p.status,sourceIds:p.sources.map(x=>put('public-source',h.versions.snapshot+'|card|'+x.id,{id:x.id,card:x},s.id))},s.id));
    const opposing=h.counterexamples.map((x,i)=>put('counterevidence',h.id+'|'+i,{kind:x.kind,relation:x.relation,sources:x.sources,proofId:researchDigest(x.proof)},s.id));
    const target=put('logical-proof',h.versions.snapshot+'|target|'+researchDigest(h.targetCheck.proof),{proofId:researchDigest(h.targetCheck.proof),query:h.targetCheck.proof.query,judgment:h.targetCheck.status,sourceIds:h.targetCheck.sources.map(x=>put('public-source',h.versions.snapshot+'|card|'+x.id,{id:x.id,card:x},s.id))},s.id);
    claim(h.id,'hypothesis',h.status==='conflict'?'conflict':h.status==='refuted'?'refuted':'unknown','hypothesis-only',{relation:h.relation,missingPremises:h.missingPremises,falsificationCondition:h.falsificationCondition},[id,...supporting,...premises,target,...opposing]);
   }
   if(!v.report.candidates.length){const id=put('missing-evidence',s.id,{reason:v.report.reason},s.id);claim(s.id,'hypothesis','unknown','withheld',{reason:v.report.reason},[id]);}
  }else if(s.outputType==='CounterexampleReview'){
   const ids=claims.filter(c=>c.kind==='hypothesis').flatMap(c=>c.evidenceIds);
   const missing=put('missing-evidence',s.id,{reason:'independent-documentary-evidence-required',complete:v.complete},s.id);
   claim(s.id,'followup-plan',null,'planning-only',{items:v.items.map(x=>({id:x.id,status:x.status,missingPremises:x.missingPremises,falsificationCondition:x.falsificationCondition,verificationMethod:x.verificationMethod})),limitation:v.limitation},[...ids,missing]);
  }else if(s.outputType==='ComposedJudgment'){
   claim(s.id,'conjunction',v.judgment,v.disposition,{operator:'and',proofIds:v.proofIds},v.proofIds.flatMap(id=>proofById.get(id)??[]));
  }else if(s.outputType==='ConditionalResult'){
   const ex=steps.find(x=>x.id==='exact').value,sim=steps.find(x=>x.id==='simulation').value;
   const a=put('hypothetical-assumption','model',ex.assumptions,'exact');
   const b=put('exact-calculation',researchDigest(ex),ex,'exact');
   const c=put('simulated-result',v.simulationId,{id:v.simulationId,modelDigest:v.modelDigest,goalMet:v.goalMet,rows:sim.record.report.rows,empiricalValidation:false},'simulation');
   claim(s.id,'model',null,'conditional',v,[a,b,c]);
  }
 }
 requireResearch(claims.length>0,'no-research-claims');
 const chosen=[...new Set(steps.map(x=>x.module).concat('meta','research'))].sort();
 const status=claims.every(x=>x.disposition==='withheld')?'withheld':claims.some(x=>x.disposition==='withheld'||x.disposition==='hypothesis-only'||x.disposition==='planning-only')?'limited':'completed';
 const body={schemaVersion:researchVersion,kind:'research-review-only',request,plan,steps,claims,ledger:[...evidence.values()],status,modules:chosen.map(id=>({id,version:modules.find(m=>m.id===id)?.version??researchVersion})),limits:['Local registered knowledge only; no external source authentication.','Open-world unknown is not false.','Hypotheses are not facts; simulations are not observations.','Research execution is read-only.'],authority:{authenticated:false,empiricalValidation:false,publicKnowledgeWrite:false,memoryWrite:false,automaticApply:false,publicSubmission:false}};
 return deepFreezeReasoning({...body,id:'research-'+researchDigest(body)});
}
export function researchMarkdown(r){
 const lines=['# LOGOS-01 Research Report','research-review-only','UTC '+r.request.asOf,'Type: '+r.request.type,'Status: '+r.status,'Report: '+r.id,'','## Request',JSON.stringify(r.request),'','## Plan and modules',...r.plan.nodes.map(x=>'- '+x.id+' / '+x.module+' / '+x.outputType+' <- '+x.depends.join(', ')),'','## Claims',...r.claims.map(c=>'- '+c.id+' | '+c.disposition+' | '+(c.judgment??'not-applicable')+' | '+JSON.stringify(c.value)+' | evidence: '+c.evidenceIds.join(', ')),'','## Evidence ledger',...r.ledger.map(e=>'- '+e.id+' | '+e.kind+' | '+JSON.stringify(e.value)),'','## Limits and further review',...r.limits.map(x=>'- '+x),'','## Reproduction','Plan digest: '+r.plan.digest,...r.steps.map(s=>'- '+s.id+': '+s.outputDigest),'Modules: '+JSON.stringify(r.modules)];
 return lines.join('\n')+'\n';
}
