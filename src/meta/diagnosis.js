// Fixed diagnostic vocabulary; these are coverage/verification states, not probabilities.
export const metaLabels=Object.freeze({
 'lexical-gap':'등록 어휘 또는 지식 별칭이 부족합니다.',
 'morphology-gap':'형태소 후보가 불충분하거나 분석 범위를 초과했습니다.',
 'semantic-ambiguity':'의미 또는 지시 대상의 확정에 추가 정보가 필요합니다.',
 'knowledge-gap':'현재 등록 지식으로 결론을 확정할 수 없습니다.',
 'proof-conflict':'서로 충돌하는 근거 또는 충돌 의존 전제가 있습니다.',
 'proof-invalid':'증명 또는 계획을 실제 스냅샷에서 재실행하지 못했습니다.',
 'claim-mismatch':'응답 문구 또는 구조가 원래 질문과 검증된 결과에 일치하지 않습니다.',
 'source-invalid':'출처, 유효 기간 또는 실제 사용된 근거 목록이 일치하지 않습니다.',
 'generation-conflict':'생성 문장, 계획 또는 의미 재분석 결과가 일치하지 않습니다.',
 'generation-limit':'지원된 생성 후보이나 모든 의미 항목이 검증된 것은 아닙니다.',
 'budget-exhausted':'제한된 재검증 작업 예산 안에서 완료하지 못했습니다.',
 'context-boundary':'사용자 진술 및 세션 참조는 외부 사실 인증이 아닙니다.',
 'memory-boundary':'명시적 기억 명령의 결과이며 메타인지에서 재실행하거나 저장하지 않습니다.',
 'rule-boundary':'등록 대화 규칙 또는 기존 지식 설명이며 독립 사실 검증 대상이 아닙니다.',
 'analysis-boundary':'분석 후보/예문이며 원문 밖의 사실을 단정하지 않습니다.',
 'partial-plan':'부분 실행은 전체 계획의 독립 재실행 성공을 뜻하지 않습니다.',
 'scope-mismatch':'사용자 진술, 기억, 가정과 공개 증명의 경계가 일치하지 않습니다.',
 'verification-error':'검증기에 오류가 발생해 응답 후보를 확정하지 않았습니다.'
});
export function diagnosticForReason(reason=''){
 const s=String(reason).toLowerCase();
 if(/budget|incomplete|limit|timeout/.test(s))return 'budget-exhausted';
 if(/ambiguous|ambiguity|candidate|unresolved-role/.test(s))return 'semantic-ambiguity';
 if(/stale|snapshot|source|version/.test(s))return 'source-invalid';
 return 'knowledge-gap';
}
