import {deepFreezeReasoning} from '../reasoning/schema.js';

const labels={
 ko:{
  supported:'로컬 근거가 명제를 지지합니다.',
  refuted:'로컬 근거가 명제를 반박합니다.',
  'insufficient-evidence':'이 범위에서 결론을 뒷받침할 근거가 부족합니다.',
  'conflicting-evidence':'서로 상충하는 근거가 있거나 증명이 상충한 전제에 의존합니다.',
  'partial-conjunction':'개별 결과는 아래 근거 번호로 확인할 수 있습니다. 복합 명제의 결론은 유보했습니다.',
  'conditional-model':'입력한 가정과 모델에서 계산한 결과입니다. 실측값은 아닙니다.',
  'unverified-hypothesis':'검토할 가설입니다. 사실로 확정하지 않았습니다.',
  'plan-only':'비교 또는 후속 검토를 위한 결과입니다. 사실을 확정하지 않았습니다.',
  'review-withheld':'현재 범위에서 결론을 유보했습니다.',
  'unresolved-scope':'선택한 팩과 기준일에서 개념을 하나로 확인하지 못했습니다.',
  'unsupported-input':'현재 연구 유형에서 지원하지 않는 입력입니다.',
  'invalid-input':'입력 형식, 기준일 또는 팩 선택을 확인해 주세요.',
  'execution-withheld':'검증을 완료하지 못해 근거와 결론을 표시하지 않습니다.',
  'stale-approval':'이전 검토가 만료되었습니다. 계획을 다시 검토해 주세요.'
 },
 en:{
  supported:'Local evidence supports this proposition.',
  refuted:'Local evidence refutes this proposition.',
  'insufficient-evidence':'There is insufficient evidence to conclude within this scope.',
  'conflicting-evidence':'Evidence conflicts, or a proof depends on a conflicting premise.',
  'partial-conjunction':'See the individual findings below. The overall conclusion was withheld.',
  'conditional-model':'This result follows from the stated model and assumptions. It is not a measurement.',
  'unverified-hypothesis':'This hypothesis is for review and has not been confirmed.',
  'plan-only':'This supports comparison or follow-up only and does not establish a fact.',
  'review-withheld':'The conclusion was withheld within the current scope.',
  'unresolved-scope':'The concepts did not resolve uniquely for the selected packs and date.',
  'unsupported-input':'This input is not supported for the selected research type.',
  'invalid-input':'Check the input format, date, or pack selection.',
  'execution-withheld':'Verification did not finish. Evidence and conclusions are not displayed.',
  'stale-approval':'The previous review expired. Review the plan again.'
 }
};
const failureCodes={
 'inactive-ambiguous-or-unknown-concept':'unresolved-scope',
 'unsupported-classification-grammar':'unsupported-input',
 'concept-type':'unsupported-input',
 'distinct-compatible-concepts-required':'unsupported-input',
 'classification-question-required':'unsupported-input',
 'invalid-json':'invalid-input',
 'invalid-research':'invalid-input',
 'reference-date':'invalid-input',
 'pack-selection':'invalid-input',
 'research-type':'invalid-input',
 'model-options':'invalid-input',
 'explicit-decimal-required':'invalid-input',
 'distinct-questions-required':'invalid-input',
 'approval-expired':'stale-approval'
};

export function researchExplanationLabel(code,language='ko'){
 const table=language==='en'?labels.en:labels.ko;
 return Object.hasOwn(table,code)?table[code]:table['execution-withheld'];
}

export function researchFailureCode(status,reason){
 if(!['withheld','clarification-required','failed','stale'].includes(status))return null;
 return Object.hasOwn(failureCodes,reason)?failureCodes[reason]:'execution-withheld';
}

function classificationCode(claim,entries){
 if(claim.judgment==='conflict'||entries.some(e=>e.kind==='logical-proof'&&e.value.conflictDependent))return 'conflicting-evidence';
 if(claim.disposition==='locally-supported'&&['supported','refuted'].includes(claim.judgment))return claim.judgment;
 return claim.judgment==='unknown'?'insufficient-evidence':'review-withheld';
}

// Only project a report stored by ResearchSession after its full replay succeeds.
// This module neither authenticates external reports nor accepts separate evidence.
export function projectAuditedResearch(report){
 const byEvidence=new Map(report.ledger.map(e=>[e.id,e]));
 const request=report.request;
 const items=report.claims.map(c=>{
  const entries=c.evidenceIds.map(id=>byEvidence.get(id)).filter(Boolean);
  let code,related=[],detail='';
  if(c.kind==='classification'){
   code=classificationCode(c,entries);
   const q=c.value,[left,right]=q.typedArguments;
   detail=[left,q.polarity==='negative'?'not '+q.predicateId:q.predicateId,right].join(' · ');
  }else if(c.kind==='conjunction'){
   const stage=report.plan.nodes.find(n=>n.id===c.id);
   related=(stage?.depends??[]).filter(id=>report.claims.some(x=>x.id===id));
   code=c.disposition==='locally-supported'&&['supported','refuted'].includes(c.judgment)?c.judgment:'partial-conjunction';
  }else if(c.kind==='model'){
   code='conditional-model';detail=c.value.quantity.value+' '+c.value.quantity.unit;
  }else if(c.kind==='hypothesis'){
   code=c.disposition==='hypothesis-only'?'unverified-hypothesis':'review-withheld';
   if(c.value.relation){const q=c.value.relation;detail=[q.subject,q.predicate,q.object].join(' · ');}
  }else code='plan-only';
  return {id:c.id,kind:c.kind,code,detail,related,evidenceIds:entries.map(e=>e.id)};
 });
 const subjects=request.type==='compound'?[request.question,request.secondQuestion]:request.type==='claim'?[request.question]:request.type==='quantitative'?[request.model.preset]:[request.source,request.target];
 return deepFreezeReasoning({reportId:report.id,asOf:request.asOf,enabled:request.enabled===null?null:[...request.enabled],subjects,items});
}
