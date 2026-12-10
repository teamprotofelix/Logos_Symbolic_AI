// Read-only session inspector; buttons issue ordinary explicit chat commands.
// All text uses textContent, never HTML interpolation or storage.
export function initContextPanel(root,getView,submit){
 const doc=root.ownerDocument,$=id=>root.querySelector('#'+id);
 const make=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=String(text);return e;};
 const labels={idle:'대기',answered:'응답',clarification:'확인 요청',followup:'후속 대화',ended:'종료'};
 const roles={theme:'대상',location:'장소',source:'출발지',destination:'목적지',time:'시간',person:'사람'};
 function render(){
  const v=getView();
  $('contextStatus').textContent=`${labels[v.phase]??v.phase} · 참조 발언 ${v.reports.length}개 · 세션 전용`;
  $('contextGoal').textContent=v.goal?`${v.goal.text} (원문 턴 ${v.goal.turnId})`:'설정된 목표 없음';
  const pending=$('contextPending');pending.replaceChildren();const p=v.pendingQuestion;
  if(p){pending.append(make('p',`확인 요청: ${roles[p.requestedRole]} · ${p.expectedResponseType} · 요청 ID ${p.id}`),make('p',`유효 기한: ${new Date(p.expiresAt).toISOString()} · 원문 턴 ${p.sourceTurnIds.join(', ')}`));
   if(p.kind==='reference')p.candidateIds.forEach((id,i)=>{const ref=v.reports.flatMap(r=>r.refs).find(x=>x.id===id);if(!ref)return;const b=make('button',`${i+1}. ${ref.value} · ${roles[ref.role]} · ${ref.turnId}`);b.type='button';b.className='widebtn';b.addEventListener('click',()=>submit(`문맥 선택: ${p.id} | ${i+1}`));pending.append(b);});
   else pending.append(make('p','책 종류만 답변하세요. 예: 과학책 (또는 문맥 답변: 요청 ID | 과학책)'));
  }else pending.append(make('p','진행 중인 확인 요청 없음'));
  const reports=$('contextReports');reports.replaceChildren();for(const r of v.reports.slice().reverse()){
   const li=make('li');li.append(make('strong',r.input),make('p',`원문 턴 ${r.turnId} · 행위자 ${r.actor??'미확정'} · 사용자 진술 (사실 인증 아님)`));
   for(const ref of r.refs){const time=ref.anchor?.resolvedDate?` · ${ref.anchor.resolvedDate} (${ref.anchor.timeZone})`:ref.role==='time'?' · 정확한 날짜 미확정':'';li.append(make('p',`${roles[ref.role]}: ${ref.value}${time}${ref.id===v.selectedReferent?' · 선택됨':''}`));for(const a of ref.amendments)li.append(make('p',`세션 ${a.kind==='correction'?'정정':'상세'}: ${a.from} → ${a.to} (턴 ${a.turnId})`));}reports.append(li);
  }
  if(!v.reports.length)reports.append(make('li','참조 발언 없음'));
  $('contextCancel').disabled=!p;
 }
 $('contextCancel').addEventListener('click',()=>submit('문맥 취소'));
 $('contextClear').addEventListener('click',()=>submit('문맥 초기화'));
 return {render};
}
