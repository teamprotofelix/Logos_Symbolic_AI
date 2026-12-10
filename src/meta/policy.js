import {deepFreezeReasoning} from '../reasoning/schema.js';
// Only a response candidate is changed. Never retry a state-changing command.
// Existing legitimate unknown/partial output is retained; invalid evidence is
// removed rather than allowing its proof or generated surface into the UI.
export function applyAudit(candidate,report){
 const metaAudit=deepFreezeReasoning(report);
 if(report.action!=='withhold')return {...candidate,metaAudit};
 return {text:'자기 검증에서 응답 근거를 확정하지 못했습니다. 답변을 유보합니다. 사고 관측실의 메타인지 탭에서 검증 항목을 확인하거나 질문을 다시 입력해 주세요.',rule:'meta.withheld',module:'meta',confidence:'unknown',unknown:true,trace:report.issues.map(x=>'자기 검증: '+x),metaAudit};
}
