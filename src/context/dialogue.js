import {result} from '../core/text.js';
import {resolveTime} from '../memory/time.js';

// Deliberately bounded session-only resolver. Never use a conversational report
// as a proposition, memory record, executable command or external fact.
const ttl=120000, maxReports=3;
const names=Object.freeze({theme:'대상',location:'장소',source:'출발지',destination:'목적지',time:'시간',person:'사람'});
const places=['location','source','destination'];
// A selected referent is a correction authority only for the latest successful
// resolution. Viewing state is read-only; issuing another command is a new turn.
const resolutionActions=new Set(['resolved','selected','detail-linked','corrected']);
const roleMatches=(r,role)=>role==='location'?places.includes(r.role):r.role===role;
const person=/^(친구|선생님|학생|의사|동료|부모님|어머니|아버지|형|누나|언니|오빠|동생|할머니|할아버지|사람)$/u;
const noun=/^[가-힣A-Za-z0-9][가-힣A-Za-z0-9 .·-]{0,59}$/u;
const book=/^[가-힣A-Za-z0-9 ]{1,55}책$/u;
const safeValue=v=>typeof v==='string'&&noun.test(v)&&!/[.!]$/.test(v)&&!/(?:했어|갔어|입니다|인가|이야|뭐야|알려줘|보여줘|해줘|할래|먹어|읽어|좋아|싫어)$/u.test(v);
const clean=s=>s.trim().replace(/[?？.!！。]+$/u,'').trim();
const clone=v=>JSON.parse(JSON.stringify(v));
function describe(r){return `${r.value} (${names[r.role]??r.role}, 원문 턴 ${r.turnId}${r.anchor?.resolvedDate?' · '+r.anchor.resolvedDate+' '+r.anchor.timeZone:''}${r.anchor?.interval&&!r.anchor.resolvedDate?' · '+r.anchor.interval.start+' ~ '+r.anchor.interval.end:''})`;}
const referencePatterns=[[/^(?:거기|그곳)(?:는|가)?\s*(?:어디야|어디였어|어디인가요|어디였지|어디)$/u,'location'],[/^(?:그때)(?:는|가)?\s*(?:언제야|언제였어|언제였지|언제인가요|언제)$/u,'time'],[/^(?:그\s*사람)(?:은|이)?\s*(?:누구야|누구였어|누구였지|누구인가요|누구)$/u,'person'],[/^(?:그\s*책)(?:은|이)?\s*(?:뭐야|무엇이야|어떤 책이야|어떤 책이었어|뭐였지)$/u,'theme']];
const bookQuestion=/^(?:어떤\s*책|무슨\s*책)(?:을 읽었어|이야)?$/u;
const contextTrace='세션 문맥 · 사용자 진술만 참조 · 공개 지식/저장 기록 아님';
function clarificationText(p,refs){
 if(p.kind==='detail')return `앞서 말씀하신 대상은 '${refs[0].value}'입니다. 어떤 책인지 종류만 알려주세요. 예: 과학책\n문맥 답변: ${p.id} | 과학책`;
 return (p.requestedRole==='theme'?'책 후보가 여러 개입니다.\n':'참조 후보가 여러 개입니다. 어느 것을 말씀하시는지 선택해 주세요.\n')+refs.map((x,i)=>`${i+1}. ${describe(x)}`).join('\n')+`\n문맥 선택: ${p.id} | 번호`;
}
// Pure contract: derive the displayed question from the live request and the
// original input, not from candidate text, audit flags or a second stateful turn.
export function contextClarificationContract(raw,v){
 const p=v?.pendingQuestion,s=clean(String(raw??''));
 if(!p||v.phase!=='clarification'||v.selectedReferent!==null||!Array.isArray(v.reports)||!Array.isArray(p.candidateIds)||!Array.isArray(p.sourceTurnIds)||!(/^[a-zA-Z0-9_-]{1,100}$/u.test(p.id??''))||!Number.isFinite(p.expiresAt)||typeof p.requestTurnId!=='string')return null;
 const shortBook=bookQuestion.test(s),role=shortBook?'theme':referencePatterns.find(([re])=>re.test(s))?.[1];
 if(!role||role!==p.requestedRole)return null;
 const refs=(shortBook?(v.reports.at(-1)?.refs??[]):v.reports.slice().reverse().flatMap(r=>r.refs)).filter(x=>roleMatches(x,role)).slice(0,12).filter(x=>role!=='theme'||(shortBook?x.originalValue==='책':x.originalValue==='책'||book.test(x.value)));
 const detail=role==='theme'&&refs.length===1&&refs[0].value==='책';
 if(!(detail||!shortBook&&refs.length>1)||p.kind!==(detail?'detail':'reference')||p.expectedResponseType!==(detail?'book-detail':'candidate-selection')||v.lastAction!==(detail?'ask-detail':'clarify'))return null;
 if(new Set(refs.map(x=>x.id)).size!==refs.length||JSON.stringify(p.candidateIds)!==JSON.stringify(refs.map(x=>x.id))||JSON.stringify(p.sourceTurnIds)!==JSON.stringify([...new Set(refs.map(x=>x.turnId))]))return null;
 return {text:clarificationText(p,refs),rule:detail?'context.ask-detail':'context.clarify',module:'context',confidence:detail?'rule':'unknown',unknown:detail?undefined:true,trace:[contextTrace]};
}
function reportFrame(input,r){
 const f=r.semantics;
 if(!f||['memory','episodes','composition','knowledge','knowledge-packs','vocabulary','logic'].includes(r.module)||f.source!==input.normalize('NFC')||/[:：!?！？]/u.test(input)||f.truncated||f.clauses?.length||f.epistemicStatus!=='user_report'||f.polarity!=='positive'||f.modality?.length||f.eventStatus!=='reported'||!f.predicate||f.temporalRelation==='future'||f.temporalRelation==='conflict')return null;
 if(f.analysisStatus!=='resolved'&&!(f.analysisStatus==='partial'&&!f.subject&&f.unresolved?.length&&f.unresolved.every(x=>x.code==='subject-unresolved')))return null;
 return f;
}
export function contextReferenceText(ref){
  const time=ref.role==='time'?(ref.anchor?.resolutionStatus==='resolved'?' · 원문 기준 시간: '+(ref.anchor.resolvedDate??`${ref.anchor.interval.start} ~ ${ref.anchor.interval.end}`)+' ('+ref.anchor.timeZone+')':' · 정확한 날짜는 미확정'):'';
 return `앞서 말씀하신 ${names[ref.role]}: ${ref.value}${time}\n사용자 진술에 한정한 참조입니다. 실제 사실이나 위치를 별도로 검증하지 않았습니다.`;
}
export class ConversationContext{
 constructor(id,clock){this.id=id;this.clock=clock;this.clear();}
 clear(){this.lexicalFocus=null;this.quiet=false;this.extendedFrame=null;this.phase='idle';this.reports=[];this.pending=null;this.selected=null;this.goal=null;this.lastAction='reset';}
 clearThread(action='topic-change'){this.lexicalFocus=null;this.extendedFrame=null;this.reports=[];this.pending=null;this.selected=null;this.phase='idle';this.lastAction=action;}
 beginReference(){this.pending=null;this.selected=null;this.phase='followup';}
 prune(){if(this.lexicalFocus&&+this.clock()>=this.lexicalFocus.expiresAt)this.lexicalFocus=null;if(this.extendedFrame&&+this.clock()>=this.extendedFrame.expiresAt)this.extendedFrame=null;if(this.pending&&+this.clock()>=this.pending.expiresAt){this.beginReference();this.lastAction='clarification-expired';}}
 ownsLegacyReport(input,semantics){return !!reportFrame(input,{module:'core',semantics});}
 invalidateLexicalEvidence(){
  this.lexicalFocus=null;
  if(!this.extendedFrame)return;
  const frame=clone(this.extendedFrame.frame);
  for(const part of [frame,...(frame.clauses??[])]){
   part.lexicalSense=null;
   part.lexicalStatus=null;
  }
  this.extendedFrame={...this.extendedFrame,frame};
 }
 languageView(){this.prune();return clone({report:this.extendedFrame,lexical:this.lexicalFocus,quiet:this.quiet});}
 view(){this.prune();return clone({schemaVersion:'1.0',phase:this.phase,lastAction:this.lastAction,goal:this.goal,pendingQuestion:this.pending,selectedReferent:this.selected,reports:this.reports,...(this.extendedFrame?{extendedFrame:this.extendedFrame}: {}),...(this.lexicalFocus?{lexicalFocus:this.lexicalFocus}: {}),...(this.quiet?{quiet:true}: {})});}
 answer(text,action,extra={}){if(!resolutionActions.has(action))this.selected=null;this.lastAction=action;return result(text,'context.'+action,[contextTrace,...extra.trace??[]],{module:'context',confidence:extra.unknown?'unknown':'rule',...(extra.unknown?{unknown:true}:{}),contextEvidence:this.view()});}
 hold(text,action='withheld'){return this.answer(text,action,{unknown:true});}
 candidates(role){return this.reports.slice().reverse().flatMap(r=>r.refs.filter(x=>roleMatches(x,role))).slice(0,12);}
 find(id){for(const r of this.reports){const x=r.refs.find(v=>v.id===id);if(x)return x;}return null;}
 newest(role){const r=this.reports.at(-1);return r?.refs.filter(x=>roleMatches(x,role))??[];}
 request(role,candidates,turnId,kind='reference'){
  this.selected=null;
  this.pending={id:this.id(),kind,requestedRole:role,expectedResponseType:kind==='reference'?'candidate-selection':'book-detail',candidateIds:candidates.map(x=>x.id),sourceTurnIds:[...new Set(candidates.map(x=>x.turnId))],requestTurnId:turnId,expiresAt:+this.clock()+ttl};this.phase='clarification';
  return this.pending;
 }
 detail(ref,turnId){const p=this.request('theme',[ref],turnId,'detail');return this.answer(clarificationText(p,[ref]),'ask-detail');}
 resolved(ref,action='resolved'){
  this.selected=ref.id;this.pending=null;this.phase='followup';
  return this.answer(contextReferenceText(ref),action,{trace:[describe(ref)]});
 }
 choose(role,turnId){this.beginReference();const refs=this.candidates(role);if(!refs.length){return this.hold('현재 대화에서 해당 참조의 근거를 찾지 못했습니다. 대상을 다시 말씀해 주세요.');}if(refs.length===1)return this.resolved(refs[0]);
  const p=this.request(role,refs,turnId);return this.answer(clarificationText(p,refs),'clarify',{unknown:true});
 }
 observe(input,r,turnId,metadata={},zone='UTC'){
  this.prune();
  if(r.module==='extended-lexicon'&&r.lexicalEvidence){const x=r.lexicalEvidence;this.clearThread('dictionary');if(!r.unknown&&!x.selectedSenseId)this.lexicalFocus={lemma:x.lemma,tier:x.tier,turnId,expiresAt:+this.clock()+ttl};return r;}
  if(r.module==='extended-dialogue'){const x=r.languageConversation;if(x?.act==='stop'||x?.act==='resume'){this.quiet=x.act==='stop';this.lexicalFocus=null;return r;}if(x?.act==='recall'||x?.act==='clarify'){return r;}if(x?.frame?.epistemicStatus==='utterance-report'){this.clearThread('extended-report');this.extendedFrame={frame:x.frame,turnId,expiresAt:+this.clock()+ttl};return r;}this.clearThread('extended-withheld');return r;}
  const f=reportFrame(input,r);
  if(!f){this.clearThread();return r;}
  // Preserve exact source turns, even if the surface name is identical.
  const refs=[];const add=(role,v,anchor=null)=>{if(typeof v?.lemma!=='string'||!safeValue(v.lemma))return;refs.push({id:`${turnId}.${refs.length+1}`,role,value:v.lemma,originalValue:v.lemma,turnId,anchor,amendments:[]});};
  for(const [role,values] of Object.entries(f.roles??{}))for(const v of values){
   if(places.includes(role))add(role,v);else if(role==='theme'){add('theme',v);if(person.test(v.lemma)&&f.predicate.lemma==='만나다')add('person',v);}
   else if(['recipient','participant','agent','provider','experiencer','mover'].includes(role)&&v.referent!=='user'&&v.referent!=='logos'&&person.test(v.lemma))add('person',v);
   else if(role==='time'){let anchor=null;try{anchor=resolveTime(input,metadata.referenceInstant??new Date(+this.clock()).toISOString(),metadata.timeZone??zone,f.temporalRelation);}catch{}add('time',v,anchor);}
  }
  if(!refs.length){this.clearThread();return r;}
  this.extendedFrame=null;this.lexicalFocus=null;
  this.pending=null;this.selected=null;this.phase='answered';this.lastAction='user-report';this.reports.push({turnId,input,actor:f.subject?.referent==='user'?'user':f.subject?.lemma??null,epistemicStatus:'user_report',predicate:f.predicate.lemma,refs});this.reports=this.reports.slice(-maxReports);
  // The existing NLG/semantic reply has actually asked about a generic book.
  // Never interpret a reply to a different question as an implicit confirmation.
  const themes=refs.filter(x=>x.role==='theme');
  if(themes.length===1&&themes[0].value==='책'&&/어떤 (?:글|책)을 읽으셨나요\?/u.test(r.text)){
   this.request('theme',themes,turnId,'detail');this.lastAction='ask-detail';
  }
  return {...r,contextEvidence:this.view()};
 }
 handle(raw,turnId){
  this.prune();const s=clean(raw);let m;
  if(s==='문맥 조회')return this.answer(`현재 세션 · ${this.reports.length}개 참조 발언 · ${this.phase}\n${this.reports.map(r=>r.input).join('\n')||'참조 발언 없음'}\n${this.pending?'확인 요청 진행 중: '+this.pending.id:'확인 요청 없음'}\n목표: ${this.goal?.text??'없음'}`,'inspect');
  if(s==='문맥 초기화'){this.clear();return this.answer('세션 문맥을 초기화했습니다. 명시적 기억은 변경하지 않았습니다.','reset');}
  if(s==='문맥 취소'){this.extendedFrame=null;this.lexicalFocus=null;this.beginReference();return this.answer('문맥 확인 요청을 취소했습니다.','cancel');}
  if(s==='대화 목표 조회')return this.answer('현재 세션의 사용자 지정 목표: '+(this.goal?.text??'없음'),'goal-view');
  if(s==='대화 목표 종료'){this.goal=null;this.clearThread('goal-end');this.phase='ended';return this.answer('사용자 지정 대화 목표를 종료했습니다.','goal-end');}
  if((m=raw.match(/^대화\s*목표\s*[:：]\s*([^\r\n]{1,160})$/u))){const value=m[1].trim();if(!value)return this.hold('목표를 입력해 주세요.');this.clearThread('goal-set');this.goal={text:value,turnId};return this.answer('현재 세션의 목표로만 설정했습니다: '+value,'goal-set');}
  if((m=s.match(/^문맥\s*선택\s*[:：]\s*([a-zA-Z0-9_-]{1,100})\s*\|\s*(\d{1,2})$/u))){const p=this.pending;if(!p||p.kind!=='reference'||p.id!==m[1])return this.hold('유효한 문맥 확인 요청이 없습니다. 다시 질문해 주세요.','stale');const ref=this.find(p.candidateIds[Number(m[2])-1]);if(!ref)return this.hold('표시된 후보 번호를 선택해 주세요.','invalid-choice');return this.resolved(ref,'selected');}
  const p=this.pending;
  const reply=s.match(/^문맥\s*답변\s*[:：]\s*([a-zA-Z0-9_-]{1,100})\s*\|\s*(.+)$/u);
  const natural=p?.kind==='detail'&&book.test(s)&&!/[?？!！]/u.test(raw)&&!/[：:]/u.test(raw);
  if(reply||natural){
   if(!p||p.kind!=='detail'||(reply&&reply[1]!==p.id))return this.hold('유효한 상세 확인 요청이 없습니다. 다시 질문해 주세요.','stale');
   const value=reply?reply[2].trim():s,ref=this.find(p.candidateIds[0]);if(!ref||!book.test(value)||value==='책'||!safeValue(value))return this.hold('책 종류를 짧게 입력해 주세요. 예: 과학책','invalid-detail');
   if(ref.amendments.length>=12)return this.hold('정정 이력 한도에 도달했습니다. 원문을 다시 말씀해 주세요.','amendment-limit');ref.amendments.push({turnId,from:ref.value,to:value,kind:'detail'});ref.value=value;return this.resolved(ref,'detail-linked');
  }
  if(/^문맥\s*(?:선택|답변|정정)\s*[:：]/u.test(raw)&&!/^문맥\s*정정\s*[:：]/u.test(raw))return this.hold('문맥 요청 ID와 입력 형식을 확인해 주세요.','invalid-command');
  if(bookQuestion.test(s)){
   this.beginReference();const refs=this.newest('theme').filter(x=>x.originalValue==='책');if(refs.length===1)return refs[0].value==='책'?this.detail(refs[0],turnId):this.resolved(refs[0]);return this.hold('어느 책인지 현재 발언만으로 알 수 없습니다.');}

  for(const [re,role] of referencePatterns)if(re.test(s)){if(role==='theme'){this.beginReference();const refs=this.candidates(role).filter(x=>x.originalValue==='책'||book.test(x.value));if(refs.length===1)return refs[0].value==='책'?this.detail(refs[0],turnId):this.resolved(refs[0]);if(!refs.length)return this.hold('현재 대화에서 책의 근거를 찾지 못했습니다.');const req=this.request(role,refs,turnId);return this.answer(clarificationText(req,refs),'clarify',{unknown:true});}return this.choose(role,turnId);}
  const naturalCorrection=s.match(/^아니\s*,\s*(.+?)(?:이었어|였어)$/u);const correction=naturalCorrection||s.match(/^문맥\s*정정\s*[:：]\s*장소\s*\|\s*(.+)$/u);
  if(correction){
   const value=correction[1].trim();
   // Natural corrections never fall back to an old or merely unique place.
   // A new reference request, failed resolution, or any other context command
   // has revoked that authority. An explicit role command can still target a
   // unique latest place, but must not bypass an unresolved place choice.
   const selected=!this.pending&&resolutionActions.has(this.lastAction)?this.find(this.selected):null;
   const place=selected&&places.includes(selected.role)?selected:null;
   const refs=this.pending?.requestedRole==='location'?[]:place?[place]:naturalCorrection?[]:this.newest('location');
   const incompatible=naturalCorrection&&(/[?？]/u.test(raw)||book.test(value)||person.test(value));
   if(!safeValue(value)||incompatible||refs.length!==1)return this.hold('정정할 장소를 하나로 확인해야 합니다. 먼저 장소를 선택해 주세요.','correction-withheld');
   const ref=refs[0];if(ref.amendments.length>=12)return this.hold('정정 이력 한도에 도달했습니다. 원문을 다시 말씀해 주세요.','amendment-limit');ref.amendments.push({turnId,from:ref.value,to:value,kind:'correction'});ref.value=value;return this.resolved(ref,'corrected');}
  if(/^문맥\s*정정\s*[:：]/u.test(raw))return this.hold('지원 형식: 문맥 정정: 장소 | 새 장소','invalid-command');
  if(/^(?:문맥|대화\s*목표)\s*[:：]/u.test(raw))return this.hold('지원하는 문맥 명령 형식을 확인해 주세요.','invalid-command');
  return null;
 }
}
