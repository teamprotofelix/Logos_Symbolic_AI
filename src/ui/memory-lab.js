import {MAX_BYTES} from '../memory/schema.js';
import {queryEpisodes,recallEpisode} from '../memory/query.js';
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function initMemoryUI(root,getEngine,onChange,download){
 const $=id=>root.querySelector('#'+id);let busy=false,selected=null,selectedRevision=null,checked=new Map(),checkedTicket=null,timer=null,serial=0;
 const controller=()=>getEngine().episodes;
 const status=t=>{$('episodeNotice').textContent=t;};
 const sameTicket=(a,b)=>!!a&&!!b&&a.version===b.version&&a.stamp===b.stamp;
 function clearBackupSelection(){checked.clear();checkedTicket=null;}
 function pending(){const p=controller().pendingView();$('episodePreview').textContent=p?controller().describe(p):'승인 대기 중인 변경 없음';$('episodeCandidateEvidence').textContent=p?JSON.stringify(p.operation.analysis??p.operation.summary??{id:p.operation.id,count:p.operation.count},null,2):'승인 대기 없음';$('episodeApprove').disabled=busy||!p;$('episodeCancel').disabled=busy||!p;clearTimeout(timer);if(p)timer=setTimeout(()=>{pending();status('승인 요청이 만료되었습니다.');},Math.max(0,p.expiresAt-+controller().clock()+10));}
 function render(){const c=controller(),v=c.store.view(),renderedTicket=v.error?null:c.store.snapshotTicket();$('episodeStorage').textContent=`${v.count}개 활성 기억 (개정 포함 ${v.recordCount}/200) · ${v.mode==='persistent'?'지속 저장 (이 브라우저 전용)':'세션 전용 (새로고침 시 소멸)'} · schema 1.0 · ${v.bytes.toLocaleString('ko-KR')} / ${MAX_BYTES.toLocaleString('ko-KR')} UTF-8 bytes${v.error?' · 오류: '+v.error:''}`;
  document.getElementById('episodeGrowth').textContent=$('episodeStorage').textContent;
  const selectedRecord=v.records.find(r=>r.id===selected);if(selected&&(!selectedRecord||selectedRecord.revision!==selectedRevision)){selected=null;selectedRevision=null;$('episodeText').value='';}
  // Never rebind an existing checkmark to a newer or replaced snapshot.
  if(checked.size&&!sameTicket(checkedTicket,renderedTicket)){clearBackupSelection();const previous=$('episodeNotice').textContent;status((previous?previous+' · ':'')+'기억이 변경되었습니다. 백업 대상을 다시 조회·선택하세요.');}
  if(!checked.size)checkedTicket=null;
  const rows=queryEpisodes(v.records,{text:$('episodeSearch').value,state:$('episodeFilter').value,limit:200});const list=$('episodeList');list.replaceChildren();
  if(!rows.matches.length)list.append(node('p','기억에서 찾지 못했습니다. 실제 사건의 부재를 의미하지 않습니다.','micro'));
  for(const r of rows.matches){const row=node('div',undefined,'episode-row');const choice=node('button',r.originalText,'widebtn');choice.type='button';choice.setAttribute('aria-pressed',String(selected===r.id));choice.addEventListener('click',()=>{if(busy)return;controller().invalidate();pending();selected=r.id;selectedRevision=r.revision;const detail=$('episodeDetail');detail.textContent=JSON.stringify(c.store.entry(r.id),null,2);$('episodeText').value=r.originalText;selection();});
   const exportLabel=node('label',undefined,'episode-check');const cb=node('input');cb.type='checkbox';cb.checked=checked.has(r.id);cb.setAttribute('aria-label','백업 선택 '+r.id);cb.addEventListener('change',()=>{if(cb.checked){if(!renderedTicket||busy){cb.checked=false;return;}if(checked.size&&!sameTicket(checkedTicket,renderedTicket)){clearBackupSelection();render();status('기억이 변경되었습니다. 백업 대상을 다시 선택하세요.');return;}checkedTicket=renderedTicket;checked.set(r.id,r.revision);}else{checked.delete(r.id);if(!checked.size)checkedTicket=null;}selection();});exportLabel.append(cb,node('span','백업 선택'));
   const rr=recallEpisode(r,{generate:false});row.append(choice,node('p',`${rr.when} · ${r.eventStatus} · ${rr.occurrenceEligible?'발생 조회 후보':'원문 메모/비발생'} · ${rr.source} · r${r.revision}`,'micro'),node('code',r.id),exportLabel);list.append(row);
  }
  $('episodeDetail').textContent=selected?JSON.stringify(c.store.entry(selected),null,2):'선택한 기록 없음';selection();pending();
  for(const id of ['episodePreviewButton','episodeClear','episodeImport'])$(id).disabled=busy||!!v.error;
  $('episodeRefresh').disabled=busy;
 }
 function selection(){const usable=!busy&&!controller().store.view().error;for(const id of ['episodeRevise','episodeDelete'])$(id).disabled=!selected||!usable;$('episodeExport').disabled=!checked.size||!checkedTicket||!usable;for(const b of $('episodeList').querySelectorAll('button')){const row=b.parentElement;const id=row.querySelector('code')?.textContent;b.setAttribute('aria-pressed',String(id===selected));}}
 function prepare(kind,data){if(busy)return;serial++;try{const p=controller().prepare(kind,data);status('변경 내용을 검토한 뒤 승인하세요.');render();return p;}catch(e){status('처리하지 못했습니다: '+e.message);render();}}
 $('episodePreviewButton').addEventListener('click',()=>prepare('store',{text:$('episodeText').value}));
 $('episodeRevise').addEventListener('click',()=>prepare('revise',{id:selected,expectedRevision:selectedRevision,text:$('episodeText').value}));
 $('episodeDelete').addEventListener('click',()=>prepare('delete',{id:selected,expectedRevision:selectedRevision}));
 $('episodeClear').addEventListener('click',()=>prepare('clear'));
 $('episodeApprove').addEventListener('click',async()=>{if(busy)return;const engine=getEngine(),c=engine.episodes,p=c.pendingView();if(!p)return;busy=true;render();const t=++serial;try{const r=await c.approve(p.requestId);if(engine!==getEngine()||t!==serial)return;if(r.rule==='episode.committed'&&['revise','delete','clear'].includes(p.operation.kind)){engine.ctx.lastResult=null;clearBackupSelection();selected=null;selectedRevision=null;$('episodeText').value='';}status(r.text);onChange();}finally{if(t===serial){busy=false;render();}}});
 $('episodeCancel').addEventListener('click',()=>{const p=controller().pendingView();if(p)status(controller().cancel(p.requestId).text);render();});
 $('episodeText').addEventListener('input',()=>{serial++;controller().invalidate();busy=false;pending();selection();for(const id of ['episodePreviewButton','episodeClear','episodeImport'])$(id).disabled=!!controller().store.view().error;$('episodeRefresh').disabled=false;});
 $('episodeSearch').addEventListener('input',render);$('episodeFilter').addEventListener('change',render);
 $('episodeRefresh').addEventListener('click',()=>{controller().invalidate();controller().store.refresh();status('다시 조회했습니다.');render();});
 $('episodeExport').addEventListener('click',()=>{if(busy||!checked.size||!checkedTicket)return;try{const data=controller().store.exportSelected([...checked.keys()],{ticket:checkedTicket,revisions:[...checked]});download('logos-episodes.json',data,true);status('선택 기록과 해당 개정 이력만 내보냈습니다. 개인 정보가 포함될 수 있습니다.');}catch(e){clearBackupSelection();render();status('내보내기 오류: '+e.message+' · 다시 조회·선택하세요.');}});
 $('episodeImport').addEventListener('change',async e=>{if(busy)return;const file=e.target.files?.[0];e.target.value='';if(!file)return;const c=controller();c.invalidate();const t=++serial;pending();if(file.size>MAX_BYTES){status('가져오기 오류: 파일 512 KiB 초과');return;}try{const raw=await file.text();if(c!==controller()||t!==serial)return;prepare('import',{raw});}catch(e){if(c===controller()&&t===serial)status('가져오기 오류: '+e.message);}});
 return {render,reset(){serial++;busy=false;selected=null;selectedRevision=null;clearBackupSelection();$('episodeText').value='';$('episodeSearch').value='';$('episodeFilter').value='all';$('episodeImport').value='';status('새 대화 · 승인 대기 및 선택 초기화');render();},externalChange(){serial++;busy=false;controller().invalidate();controller().state.removeReferences();if(getEngine().ctx.lastResult?.module==='episodes')getEngine().ctx.lastResult=null;selected=null;selectedRevision=null;clearBackupSelection();$('episodeText').value='';controller().store.refresh();status('다른 탭의 변경 감지 · 다시 확인하세요.');render();}};
}
