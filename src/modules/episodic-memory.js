import {result} from '../core/text.js';
import {EpisodeStore} from '../memory/store.js';
import {DialogueState} from '../memory/context.js';
import {analyzeEpisode,assertMemory,copy,makeConsent,newId} from '../memory/schema.js';
import {parseEpisodeQuery,queryEpisodes,recallEpisode} from '../memory/query.js';
const command=/^(사건\s*기억\s*[:：]|사건\s*조회\s*[:：]|기억\s*정정\s*[:：]|기억\s*삭제\s*[:：]|기억\s*승인\s*[:：]|기억\s*취소\s*[:：]|기억\s*목록$|기억해[.!]?$)/u;
export const isEpisodeCommand=input=>command.test(input);
const response=(text,rule,extra={})=>result(text,'episode.'+rule,['명시적 사건 기억 · 공개 지식과 분리'],{module:'episodes',confidence:rule==='error'?'unknown':'rule',...extra});
export class EpisodicMemory{
 constructor({store=new EpisodeStore(),clock=()=>new Date(),timeZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone,id=newId,ttl=120000}={}){this.store=store;this.clock=clock;this.zone=timeZone;this.id=id;this.ttl=ttl;this.state=new DialogueState(id,clock);this.epoch=0;this.pending=null;}
 now(){return new Date(+this.clock()).toISOString();}
 invalidate(){this.epoch++;this.pending=null;this.state.pendingConfirmation=null;}
 reset(){this.invalidate();this.state.removeReferences();}
 pendingView(){if(this.pending&&+this.clock()>=this.pending.expiresAt)this.invalidate();if(!this.pending)return null;const {operation,requestId,expiresAt}=this.pending;return {operation:copy(operation),requestId,expiresAt};}
 prepare(kind,data={}){
  this.invalidate();const ticket=this.store.ticket();const now=this.now();const requestId=this.id();const op={kind};
  if(kind==='store'||kind==='revise'){
   const originalText=String(data.text??'').trim();op.id=kind==='store'?this.id():data.id;op.originalText=originalText;op.sourceTurnId=data.turnId??this.id();op.analysis=analyzeEpisode(originalText,data.referenceInstant??now,data.timeZone??this.zone());
  }
  if(kind==='revise'||kind==='delete'){const record=this.store.view().records.find(r=>r.id===data.id);assertMemory(record,'unknown-id');if(data.expectedRevision!==undefined)assertMemory(record.revision===data.expectedRevision,'stale-record-selection');op.id=record.id;op.expectedRevision=record.revision;op.previous=record;}
  if(kind==='import'){const p=this.store.previewImport(data.raw,makeConsent('import',now,requestId,this.state.sessionId));assertMemory(!p.conflicts,`import-conflict: 신규 ${p.newCount}, 중복 ${p.duplicates}, 충돌 ${p.conflicts}, 오류 ${p.errors}`);op.envelope=p.envelope;op.summary={new:p.newCount,duplicates:p.duplicates,conflicts:p.conflicts,errors:p.errors};}
  if(kind==='clear')op.count=this.store.view().count;
  assertMemory(['store','revise','delete','clear','import'].includes(kind),'invalid-operation');
  this.pending={requestId,operation:op,ticket,expiresAt:+this.clock()+this.ttl,sessionId:this.state.sessionId};this.state.pendingConfirmation={requestId,expiresAt:this.pending.expiresAt};return this.pendingView();
 }
 describe(p){const o=p.operation,a=o.analysis;let details=o.kind==='import'?JSON.stringify(o.summary):o.kind==='clear'?`${o.count}개 및 전체 개정 이력`:o.kind==='delete'?`${o.id} r${o.expectedRevision}\n${o.previous.originalText}`:`${o.originalText}\n행위자: ${a.actor?.lemma??'미확정'} · ${a.eventStatus}/${a.epistemicStatus}/${a.polarity} · 양태: ${a.modality.join(', ')||'없음'}\n분석: ${a.frameSnapshot?.analysisStatus??'unknown'}\n시간: ${a.temporalAnchor.originalExpression??'미지원'} → ${a.temporalAnchor.resolvedDate??a.temporalAnchor.interval?.start??'미확정'} (${a.temporalAnchor.timeZone})\n기준: ${a.temporalAnchor.referenceInstant} · ${a.temporalAnchor.reason??a.temporalAnchor.precision}\n출처: 사용자 진술 · ${a.occurrenceEligible?'발생 조회 후보':a.reasons.join(', ')}${o.previous?'\n이전 원문: '+o.previous.originalText+' / '+(o.previous.temporalAnchor.resolvedDate??o.previous.temporalAnchor.originalExpression??'미확정')+' / '+o.previous.eventStatus+' / '+(o.previous.actor?.lemma??'미확정'):''}`;return `미리보기 (${o.kind}) · ${this.store.adapter.mode==='persistent'?'브라우저 로컬 지속 저장':'세션 전용'}\n${details}\n아직 변경되지 않았습니다. 2분 이내 기억 승인: ${p.requestId} 또는 기억 취소: ${p.requestId}`;}
 async approve(requestId){
  const p=this.pending;const epoch=this.epoch;const valid=p&&p.requestId===requestId&&p.sessionId===this.state.sessionId&&+this.clock()<p.expiresAt;
  if(!valid){this.invalidate();return response('유효한 승인 대상이 없습니다. 다시 미리보기 하세요.','error');}
  this.pending=null;this.state.pendingConfirmation=null;
  const guard=()=>epoch===this.epoch&&p.sessionId===this.state.sessionId&&+this.clock()<p.expiresAt;
  try{const kind=p.operation.kind;const c=makeConsent(kind,this.now(),requestId,p.sessionId);const view=await this.store.commit(p.ticket,p.operation,c,guard);if(['delete','clear','revise'].includes(kind))this.state.removeReferences();return response(`${kind} 완료 · ${view.mode==='persistent'?'로컬 지속 저장':'세션 전용'} · ${view.count}개${kind==='delete'||kind==='clear'?'\n기존 대화 화면/내보낸 사본은 자동 삭제되지 않습니다.':''}`,'committed');}catch(e){return response('변경하지 못했습니다. 다시 조회·확인하세요. ('+e.message+')','error');}
 }
 cancel(id){const ok=this.pendingView()?.requestId===id;this.invalidate();return response(ok?'승인을 취소했습니다. 저장하지 않았습니다.':'유효한 승인 대상이 없습니다.','cancel');}
 run(input,turnId,metadata={}){
  let m;try{
   if((m=input.match(/^기억\s*승인\s*[:：]\s*([a-zA-Z0-9_-]+)$/u))){if(this.pendingView()?.requestId!==m[1]){this.invalidate();return response('유효한 승인 대상이 없습니다.','error');}return response('이 명령은 비동기 승인 경로 또는 기억 실험실에서 실행하세요.','async-required');}
   if((m=input.match(/^기억\s*취소\s*[:：]\s*([a-zA-Z0-9_-]+)$/u)))return this.cancel(m[1]);
   if((m=input.match(/^사건\s*기억\s*[:：]\s*([\s\S]+)$/u))){const p=this.prepare('store',{text:m[1],turnId,...metadata});return response(this.describe(p),'preview',{semantics:p.operation.analysis.frameSnapshot,memoryPreview:p.requestId});}
   if((m=input.match(/^기억\s*정정\s*[:：]\s*([a-zA-Z0-9_-]+)\s*\|\s*([\s\S]+)$/u))){const p=this.prepare('revise',{id:m[1],text:m[2],turnId,...metadata});return response(this.describe(p),'preview',{semantics:p.operation.analysis.frameSnapshot,memoryPreview:p.requestId});}
   if((m=input.match(/^기억\s*삭제\s*[:：]\s*([a-zA-Z0-9_-]+)$/u))){const p=this.prepare('delete',{id:m[1]});return response(this.describe(p),'preview',{memoryPreview:p.requestId});}
   this.invalidate();
   if(/^기억해[.!]?$/.test(input)){this.state.prune();const candidates=this.state.recentTurns.filter(t=>t.episodeCandidate).slice(-3);return response('대상이 불명확합니다. 사건 기억: 원문 을 입력하여 미리보기 및 명시적 승인을 진행하세요.'+(candidates.length?'\n최근 사용자 진술 후보:\n'+candidates.map(t=>t.input).join('\n'):''),'needs-target');}
   const view=this.store.refresh();assertMemory(!view.error,'storage-unavailable: '+view.error);
   if(/^기억\s*목록$/.test(input)||(m=input.match(/^사건\s*조회\s*[:：]\s*(.+)$/u))){const filters=/^기억\s*목록$/.test(input)?{}:parseEpisodeQuery(m[1],this.now(),this.zone());assertMemory(!filters.error,filters.error);const q=queryEpisodes(view.records,filters);const rows=q.matches.map(recallEpisode);return response(rows.length?`기억에서 ${q.total}개 찾음 (최대 50개)\n`+rows.map(r=>r.display).join('\n\n'):'기억에서 찾지 못했습니다. 실제 사건의 부재를 의미하지 않습니다.','query',{memoryMatches:rows});}
   return response('지원하지 않는 사건 기억 명령입니다.','error');
  }catch(e){this.invalidate();return response('기억 요청을 처리하지 못했습니다. ('+e.message+')','error');}
 }
}
