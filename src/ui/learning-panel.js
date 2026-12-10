import {learningKinds} from '../learning/proposals.js';
const reasons={
 'unsafe-or-oversize':'비밀키·개인 기록 명령·악성 문구·제어문자 또는 길이 제한이 감지되었습니다. 공개용 가상 예시로 다시 작성하세요.',
 'required-fields':'예시, 기대 동작 및 필요한 출처 제목을 입력하세요.',
 'invalid-fields':'제안 유형과 이용 조건을 확인하세요.',
 'invalid-group':'세션 후보가 변경되었습니다. 다시 선택하세요.',
 'judgment-scope':'명제 유형에서만 지지·반박 가설을 지정할 수 있습니다.',
 'typed-query-required':'지원되는 공개 논리 질의 형식으로 작성하세요.',
 'registered-proof-conflict':'현재 등록 증명과 가설이 충돌합니다. 가설 대신 검토 필요로 변경하세요.',
 'duplicate-approved':'동일 유형·정규화 예시·가설의 승인 제안이 있습니다.',
 'conflicting-proposal':'같은 예시의 다른 가설이 이미 승인되었습니다. 기존 제안을 검토하세요.',
 'approved-limit':'현재 세션 승인 제안 한도에 도달했습니다.'
};
export function initLearningPanel(root,getSession,download,notify=()=>{}){
 const doc=root.ownerDocument,$=id=>root.querySelector('#'+id),make=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=String(text);return e;};
 let groupId='manual',selected=null,token=null;
 const draftFields=['learningKind','learningExample','learningExpected','learningJudgment','learningSource','learningLicense'];
 function clearPreview(){token=null;$('learningPreview').value='';$('learningConsent').checked=false;$('learningApprove').disabled=true;$('learningPreviewStatus').textContent='';}
 function clearExport(){selected=null;$('learningApprovedPreview').value='';$('learningExportConsent').checked=false;$('learningExportJson').disabled=true;$('learningExportMd').disabled=true;}
 function updateJudgment(){const b=$('learningKind').value!=='proposition';$('learningJudgment').disabled=b;if(b)$('learningJudgment').value='review';}
 function start(id='manual'){
  const session=getSession(),g=session.view().groups.find(x=>x.id===id);session.invalidate();groupId=g?.id??'manual';
  $('learningKind').disabled=!!g;$('learningKind').value=g?.kind??'manual';$('learningDraftLabel').textContent=g?`${learningKinds[g.kind].label} · ${g.issue} · 세션 유형 집계 ${g.count}`:'수동 공개 예시 작성';
  $('learningExample').value='';$('learningExpected').value='';$('learningSource').value='';$('learningLicense').value='unverified';$('learningJudgment').value='review';updateJudgment();clearPreview();
 }
 function render(){
  const s=getSession(),v=s.view();$('learningSummary').textContent=`세션 유형 ${v.groups.length}개 · 승인 제안 ${v.approved.length}개 · 거부 유형 ${v.rejected}개`+(v.dropped?` · 한도 초과 ${v.dropped}회`:'');
  if(groupId!=='manual'){const g=v.groups.find(g=>g.id===groupId);if(!g)start();else $('learningDraftLabel').textContent=`${learningKinds[g.kind].label} · ${g.issue} · 세션 유형 집계 ${g.count}`;}
  if(token&&v.pending?.token!==token){clearPreview();$('learningPreviewStatus').textContent='미리보기가 변경 또는 만료되었습니다. 다시 검토하세요.';}
  const list=$('learningGroups');list.replaceChildren();
  for(const g of v.groups.slice().sort((a,b)=>Number(b.priority==='high')-Number(a.priority==='high')||b.count-a.count)){
   const li=make('li'),label=make('strong',`${learningKinds[g.kind].label} · ${g.issue}`);li.append(label,make('p',`${g.shape} · 유형 관찰 ${g.count}회 · ${g.priority}`));
   const open=make('button','작성');open.type='button';open.addEventListener('click',()=>{start(g.id);render();});
   const reject=make('button','거부');reject.type='button';reject.addEventListener('click',()=>{s.removeGroup(g.id,true);render();});
   const remove=make('button','삭제');remove.type='button';remove.addEventListener('click',()=>{s.removeGroup(g.id);render();});li.append(open,reject,remove);list.append(li);
  }
  if(!v.groups.length)list.append(make('li','관찰된 학습 유형 없음'));
  const approved=$('learningApproved');approved.replaceChildren();
  if(selected&&!v.approved.some(x=>x.id===selected))clearExport();
  for(const p of v.approved){const li=make('li'),choose=make('button',`${learningKinds[p.kind].label} · ${p.example}`),remove=make('button','삭제');choose.type=remove.type='button';choose.addEventListener('click',()=>{clearExport();selected=p.id;const copy={...p};delete copy.id;$('learningApprovedPreview').value=JSON.stringify(copy,null,2);});remove.addEventListener('click',()=>{s.deleteApproved(p.id);render();});li.append(choose,remove);approved.append(li);}
  if(!v.approved.length)approved.append(make('li','승인된 세션 제안 없음'));
 }
 for(const field of draftFields)for(const event of ['input','change'])$(field).addEventListener(event,()=>{getSession().invalidate();clearPreview();if(field==='learningKind')updateJudgment();});
 $('learningManual').addEventListener('click',()=>{start();render();});
 $('learningMakePreview').addEventListener('click',()=>{
  const p=getSession().preview({groupId,kind:$('learningKind').value,example:$('learningExample').value,expected:$('learningExpected').value,judgment:$('learningJudgment').value,source:$('learningSource').value,license:$('learningLicense').value});clearPreview();
  if(p.edited){$('learningExample').value=p.edited.example;$('learningExpected').value=p.edited.expected;$('learningSource').value=p.edited.source;}
  if(!p.ok){$('learningPreviewStatus').textContent=reasons[p.reason]??'제안을 검토할 수 없습니다.';return;}
  token=p.token;$('learningPreview').value=JSON.stringify(p.package,null,2);$('learningPreviewStatus').textContent=(p.redactions.length?'감지된 값 마스킹: '+p.redactions.join(', ')+' · ':'')+'미리보기 생성 · 이름 등 미탐지 값은 직접 확인하세요. 5분 안에 승인하세요.';
 });
 $('learningConsent').addEventListener('change',()=>{$('learningApprove').disabled=!(token&&$('learningConsent').checked);});
 $('learningApprove').addEventListener('click',()=>{
  const record=getSession().approve(token,$('learningConsent').checked);clearPreview();if(!record){$('learningPreviewStatus').textContent='승인 실패: 미리보기·동의·유효성을 다시 확인하세요.';return;}
  $('learningPreviewStatus').textContent='현재 세션에 승인됨 · 자동 저장/공개/코드 변경 없음';render();notify('학습 제안 승인 완료 · 세션 전용');
 });
 $('learningCancel').addEventListener('click',()=>{getSession().invalidate();clearPreview();$('learningPreviewStatus').textContent='미리보기 취소';});
 $('learningExportConsent').addEventListener('change',()=>{const ok=!!selected&&$('learningExportConsent').checked;$('learningExportJson').disabled=!ok;$('learningExportMd').disabled=!ok;});
 function doExport(format){const output=getSession().exportPackage(selected,format,$('learningExportConsent').checked);$('learningExportConsent').checked=false;$('learningExportJson').disabled=$('learningExportMd').disabled=true;if(output){download(output.name,output.text,output.mime);notify('선택한 학습 제안 파일 생성');}}
 $('learningExportJson').addEventListener('click',()=>doExport('json'));$('learningExportMd').addEventListener('click',()=>doExport('markdown'));
 start();clearExport();render();return {render,open(id){start(id);render();},reset(){start();clearExport();render();}};
}
