import {metaLabels} from '../meta/diagnosis.js';
const statuses={supported:'검증된 범위에서 지지',partial:'부분 검증 / 제한 범위',unknown:'판단 유보 / 근거 부족',conflict:'상충 / 확정 유보'};
const actions={approve:'검증 범위 내 승인',preserve:'기존 응답 유지 (범위 제한)',clarify:'확인 요청',withhold:'후보 답변 차단'};
const scopes={'registered-proof':'등록 명제와 증명','source-linked':'등록 지식팩·출처','typed-plan':'타입 계획과 표시된 결과','input-computation':'명시적 수식 입력','language-example':'문장 생성 및 의미 보존','analysis-only':'언어 분석 후보','user-report':'사용자 진술 / 세션 참조','memory-operation':'명시적 기억 작업','prior-response':'직전 응답의 근거','legacy-knowledge':'기존 등록 설명','dialogue-rule':'대화 규칙'};
// Presentation-only snapshot of a previous decision. It is not a new replay.
export function initMetaPanel(root){
 const doc=root.ownerDocument,$=id=>root.querySelector('#'+id);
 const item=(text)=>{const li=doc.createElement('li');li.textContent=text;return li;};
 function render(report=null,stale=false){
  const status=$('metaStatus'),summary=$('metaSummary'),checks=$('metaChecks'),issues=$('metaIssues'),evidence=$('metaEvidence');
  checks.replaceChildren();issues.replaceChildren();evidence.replaceChildren();
  if(!report||stale){status.textContent=stale?'근거 변경 · 다시 조회 필요':'입력을 기다리는 중';summary.textContent=stale?'이전 계획의 현재 근거가 달라졌습니다.':'아직 표시할 검증 결과가 없습니다.';return;}
  status.textContent=report.status+' · '+(statuses[report.status]??'미확정');
  summary.textContent=`${actions[report.action]??'미확정'} · ${scopes[report.scope]??'범위 제한'} · 증명/계획 추가 실행 ${report.replays}회. 응답 당시의 기록이며 현재 사실을 새로 인증하지 않습니다.`;
  for(const c of report.checks)checks.append(item(`${c.code} · ${c.outcome==='pass'?'PASS':c.outcome==='fail'?'FAIL':'제한'}`));
  for(const code of report.issues)issues.append(item(`${code} · ${metaLabels[code]??'추가 검증 필요'}`));
  if(!report.issues.length)issues.append(item('해당 검증에서 발견된 추가 제한 없음.'));
  for(const id of report.evidenceIds)evidence.append(item(id));
  if(!report.evidenceIds.length)evidence.append(item('표시할 독립 재실행 근거 ID 없음.'));
 }
 render();return {render};
}
