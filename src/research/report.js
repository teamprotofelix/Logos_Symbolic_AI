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
 function source(snapshotId,s,stepId){
  const card=s.card??(s.packId?s:null),record=card?null:s.record;
  requireResearch(card||record,'source-missing');
  return put('public-source',snapshotId+'|'+s.id,{id:s.id,record,card},stepId);
 }
 function proof(p,stepId){
  const raw=p.proof,proofId=researchDigest(raw),snapshotId=raw.snapshotId;
  const sides=[['positive',raw.positiveProof],['negative',raw.negativeProof]];
  const sourceIds=(p.sources??[]).map(s=>source(snapshotId,s,stepId)).sort();
  const directions=sides.filter(x=>x[1]).map(x=>({polarity:x[0],premiseIds:x[1].premiseIds,evidenceIds:x[1].evidenceIds,conflictEvidenceIds:x[1].conflictEvidenceIds}));
  const id=put('logical-proof',proofId,{proofId,query:raw.query,snapshotId,judgment:raw.status,conflictDependent:raw.conflictDependent,directions,sourceIds},stepId);
  const related=[id,...sourceIds];
  if(raw.status==='unknown'||raw.status==='conflict'||raw.conflictDependent)related.push(put('missing-evidence',proofId,{reason:raw.status==='unknown'?'open-world-no-proof':'conflicting-witness-or-premise'},stepId));
  return related;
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
   const ids=[v.pair.left,v.pair.right].map(x=>source(v.pair.snapshotId,x.source,s.id));
   // A concept-card may also be a proof source, but concept cards are not
   // independent deductive witnesses. Class comparisons refer to proof claims.
   claim(s.id,'comparison',null,'planning-only',{shared:v.shared,leftOnlyRegistered:v.leftOnlyRegistered,rightOnlyRegistered:v.rightOnlyRegistered,limitation:v.limitation},[...ids,...claims.filter(x=>x.id.startsWith(s.id+'-')).flatMap(x=>x.evidenceIds)]);
  }else if(s.outputType==='HypothesisReview'){
   for(const h of v.report.candidates){
    const id=put('hypothesis',h.id,{id:h.id,digest:h.digest,status:h.status,relation:h.relation,versions:h.versions,confirmed:false},s.id);
    const supporting=h.supportSources.map(x=>source(h.versions.snapshot,x,s.id));
    const premises=h.premises.flatMap(p=>proof(p,s.id));
    const target=proof(h.targetCheck,s.id);
    const opposing=h.counterexamples.flatMap((x,i)=>{
     const refs=[...proof(x,s.id),...(x.sharedClassProof?proof(x.sharedClassProof,s.id):[])];
     return [put('counterevidence',h.id+'|'+i,{kind:x.kind,relation:x.relation,proofId:researchDigest(x.proof),evidenceIds:refs},s.id),...refs];
    });
    claim(h.id,'hypothesis',h.status==='conflict'?'conflict':h.status==='refuted'?'refuted':'unknown','hypothesis-only',{relation:h.relation,missingPremises:h.missingPremises,falsificationCondition:h.falsificationCondition},[id,...supporting,...premises,...target,...opposing]);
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

export function researchSummaryLines(r,language='ko'){
 const ko=language==='ko',labels={supported:'지지',refuted:'반박',conflict:'상충',unknown:'근거 부족','locally-supported':'로컬 근거',conditional:'조건부','hypothesis-only':'가설만','planning-only':'계획만',withheld:'판단 유보'};
 const name=(id)=>r.steps.flatMap(s=>s.outputType==='ConceptPair'?[s.value.left,s.value.right]:[]).find(x=>x.id===id)?.label??id;
 const lines=[ko?'연구 검토 전용 · 외부 검증 아님':'Research review only · not externally verified',ko?'UTC 기준일: '+r.request.asOf:'UTC reference date: '+r.request.asOf];
 for(const c of r.claims){let content;
  if(c.kind==='classification'){const q=c.value;content=q.typedArguments.map(name).join(' → ')+' | '+(q.polarity==='negative'?'not ':'')+q.predicateId;}
  else if(c.kind==='model'){const q=c.value.quantity;content=q.value+' '+q.unit+' · '+(ko?(c.value.goalMet?'가정상 목표 충족':'가정상 목표 미충족'):(c.value.goalMet?'goal met under assumptions':'goal not met under assumptions'));}
  else if(c.kind==='comparison')content=(ko?'공통 등록 분류: ':'Shared registered classes: ')+(c.value.shared.join(', ')||'—');
  else if(c.kind==='hypothesis'&&c.value.relation){const q=c.value.relation;content=q.subject+' '+q.predicate+' '+q.object+' · '+(ko?'독립 근거 필요':'independent evidence required');}
  else if(c.kind==='followup-plan')content=ko?'후속 문헌 및 반증 조건 검토':'Review documentary evidence and falsification conditions';
  else content=c.kind;
  lines.push(content+' · '+(ko?labels[c.disposition]??c.disposition:c.disposition)+(c.judgment?' / '+(ko?labels[c.judgment]??c.judgment:c.judgment):'')+' ['+c.evidenceIds.join(', ')+']');
 }
 return lines;
}
