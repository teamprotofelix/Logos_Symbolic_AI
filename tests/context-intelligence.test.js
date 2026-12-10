import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {EpisodeStore} from '../src/memory/store.js';
import {createSessionAdapter} from '../src/memory/adapter.js';
import {initContextPanel} from '../src/ui/context-panel.js';
import {runContextBenchmark} from '../scripts/benchmark-context.mjs';
const report='나는 어제 도서관에서 책을 읽었어.';
function setup(prefix='ctx',adapter=createSessionAdapter()){
 let i=0,ms=Date.parse('2026-12-09T14:59:00.000Z');const e=new Engine({}, {store:new EpisodeStore(adapter),clock:()=>new Date(ms),id:()=>`${prefix}-${++i}`,timeZone:()=> 'Asia/Seoul'});
 return {e,adapter,advance:n=>ms+=n,view:()=>e.contextView()};
}
test('context: all 30 frozen multistep development scenarios pass without writes or proof promotion',async()=>{const r=await runContextBenchmark();assert.equal(r.independentHumanReview,'not-performed');assert.equal(r.summary.total,30);assert.equal(r.summary.turnsTotal,97);assert.equal(r.summary.errors,0);assert.equal(r.summary.gate,true,JSON.stringify(r.cases.filter(x=>!x.passed)));});
test('context: explicit role, request expiry and source IDs are bounded and unique',()=>{const {e,view}=setup();e.respond('나는 서울에서 부산으로 갔어.');const r=e.respond('거기는 어디야?'),p=view().pendingQuestion;assert.equal(r.rule,'context.clarify');assert.equal(r.unknown,true);assert.equal(p.requestedRole,'location');assert.equal(p.expectedResponseType,'candidate-selection');assert.equal(p.candidateIds.length,2);assert.equal(p.sourceTurnIds.length,1);assert.equal(p.expiresAt-Date.parse('2026-12-09T14:59:00.000Z'),120000);assert.notEqual(p.requestTurnId,p.sourceTurnIds[0]);assert.equal(e.respond(`문맥 선택: ${p.id} | 2`).rule,'context.selected');assert.equal(view().pendingQuestion,null);assert.equal(e.respond(`문맥 선택: ${p.id} | 1`).rule,'context.stale');});
test('context: identical surface names are not evidence of identical people',()=>{const {e,view}=setup();e.respond('나는 친구를 만났어.');e.respond('나는 친구를 만났어.');e.respond('그 사람은 누구야?');const p=view().pendingQuestion;assert.equal(p.candidateIds.length,2);assert.equal(p.sourceTurnIds.length,2);assert.notEqual(p.candidateIds[0],p.candidateIds[1]);});
test('context: corrections preserve original text, role and source; never alter approved records',async()=>{const {e,adapter,view}=setup();const p=e.respond('사건 기억: '+report);assert.equal((await e.respondAsync('기억 승인: '+p.memoryPreview)).rule,'episode.committed');const before=adapter.read();e.respond(report);e.respond('거기는 어디야?');e.respond('아니, 학교였어');const r=view().reports[0],ref=r.refs.find(x=>x.role==='location');assert.equal(r.input,report);assert.equal(ref.originalValue,'도서관');assert.equal(ref.value,'학교');assert.deepEqual(ref.amendments.map(x=>[x.from,x.to,x.kind]),[['도서관','학교','correction']]);assert.equal(adapter.read(),before);assert.equal(e.episodes.store.view().records[0].originalText,report);});
test('context: ordinary detail input cancels outstanding memory approval and never implicitly approves',async()=>{const {e,adapter}=setup();const p=e.respond('사건 기억: '+report);e.respond('과학책');assert.equal((await e.respondAsync('기억 승인: '+p.memoryPreview)).rule,'episode.error');assert.equal(adapter.read(),null);e.respond(report);e.respond('과학책');assert.equal(adapter.read(),null);});
test('context: two engines sharing store have isolated pending request, goal and references',()=>{const a=createSessionAdapter(),left=setup('left',a),right=setup('right',a);left.e.respond('대화 목표: 독서');left.e.respond(report);const p=left.view().pendingQuestion;assert.ok(p);assert.equal(right.view().goal,null);assert.equal(right.view().reports.length,0);assert.equal(right.e.respond(`문맥 답변: ${p.id} | 과학책`).rule,'context.stale');assert.equal(left.view().pendingQuestion.id,p.id);assert.equal(left.e.respond('과학책').rule,'context.detail-linked');assert.equal(right.e.respond('거기는 어디야?').rule,'context.withheld');assert.equal(a.read(),null);});
test('context: expiry is exact, and viewing expired context also clears old topic and result',()=>{const {e,advance,view}=setup();e.respond(report);const p=view().pendingQuestion;advance(119999);assert.equal(view().pendingQuestion.id,p.id);advance(1);assert.equal(view().pendingQuestion,null);assert.equal(e.respond(`문맥 답변: ${p.id} | 과학책`).rule,'context.stale');e.respond('LLM이 뭐야?');advance(1800000);view();assert.equal(e.ctx.topic,null);assert.equal(e.ctx.lastResult,null);});
test('context: explicit memory and composite command payloads do not become context answers',()=>{const {e,view}=setup();e.respond(report);assert.equal(e.respond('기억: 제목=과학책').rule,'memory.set');assert.equal(e.ctx.memory.제목,'과학책');assert.equal(view().pendingQuestion,null);assert.equal(view().reports.length,0);assert.equal(e.respond('기억 조회: 제목').text,'제목: 과학책');});
test('context: reference dates use original civil anchor across midnight and preserve omitted actor',()=>{const {e,advance,view}=setup();e.respond('어제 도서관에서 책을 읽었어.');assert.equal(view().reports[0].actor,null);advance(60000);const r=e.respond('그때는 언제야?');assert.match(r.text,/2026-12-08/);assert.equal(view().reports[0].actor,null);});
test('context: unknown, query, negation, future and desire never become positive report candidates',()=>{const {e,view}=setup();for(const q of ['나는 도서관에서 책을 읽고 싶어.','나는 도서관에서 책을 읽지 않았어.','나는 내일 도서관에서 책을 읽을 거야.','나는 도서관에서 책을 읽었어?','나는 어제와 오늘 책을 읽었어?']){e.respond(q);assert.equal(view().reports.length,0,q);}});
test('context: returned snapshots cannot mutate live state',()=>{const {e,view}=setup();const r=e.respond(report);r.contextEvidence.reports[0].refs[0].value='forged';const v=view();v.reports.length=0;assert.ok(view().reports.length);assert.notEqual(view().reports[0].refs[0].value,'forged');});
test('context: bounded reference history and session-only goal reset',()=>{const {e,view}=setup();e.respond('대화 목표: 독서');for(let i=0;i<24;i++)e.respond(report);assert.equal(view().reports.length,3);assert.equal(e.ctx.dialogueState.recentTurns.length,20);assert.equal(view().goal.text,'독서');e.episodes.reset();assert.equal(view().reports.length,0);assert.equal(view().goal,null);assert.equal(view().pendingQuestion,null);});
test('context: known theme does not generate an unnecessary generic question',()=>{const {e,view}=setup();const r=e.respond('나는 학교에서 소설을 읽었어.');assert.doesNotMatch(r.text,/어떤 글/);assert.equal(view().pendingQuestion,null);});
test('context: hostile content is inert; view controller only uses text and dispatches explicit command',()=>{
 const {e,view}=setup();e.respond('대화 목표: <img src=x onerror=evil()>');e.respond('나는 서울에서 부산으로 갔어.');e.respond('거기는 어디야?');
 class Element{constructor(){this.children=[];this.textContent='';this.listeners={};this.disabled=false;}append(...x){this.children.push(...x);}replaceChildren(){this.children=[];this.textContent='';}addEventListener(name,fn){this.listeners[name]=fn;}}
 const by=new Map(['contextStatus','contextGoal','contextPending','contextReports','contextCancel','contextClear'].map(x=>[x,new Element()]));const root=new Element();root.ownerDocument={createElement:()=>new Element()};root.querySelector=s=>by.get(s.slice(1));const submitted=[];const ui=initContextPanel(root,view,s=>submitted.push(s));ui.render();assert.match(by.get('contextGoal').textContent,/<img/);assert.equal(by.get('contextPending').children.length,4);by.get('contextPending').children[3].listeners.click();assert.equal(submitted[0],`문맥 선택: ${view().pendingQuestion.id} | 2`);assert.equal(globalThis.evil,undefined);by.get('contextClear').listeners.click();assert.equal(submitted[1],'문맥 초기화');});

// PR #14 review P1: an old location selection is not authority to mutate a
// reference after a new role, unresolved query or clarification transition.
function selectPlace(e,view,label){
 const r=e.respond('거기는 어디야?');
 if(r.rule==='context.resolved')return r;
 assert.equal(r.rule,'context.clarify');const v=view(),p=v.pendingQuestion;
 const index=p.candidateIds.findIndex(id=>v.reports.flatMap(x=>x.refs).some(ref=>ref.id===id&&ref.value===label));
 assert.ok(index>=0);return e.respond(`문맥 선택: ${p.id} | ${index+1}`);
}
function assertCorrectionWithheld(e,view,input,adapter){
 const before=view(),stored=adapter.read(),legacy=JSON.stringify(e.ctx.memory);
 const r=e.respond(input),after=view();
 assert.equal(r.rule,'context.correction-withheld',JSON.stringify({input,text:r.text}));
 assert.equal(r.unknown,true);assert.equal(r.confidence,'unknown');
 assert.deepEqual(after.reports,before.reports,'failed correction must not mutate any reference or amendment');
 assert.equal(after.selectedReferent,null);assert.deepEqual(after.pendingQuestion,before.pendingQuestion);
 assert.equal(adapter.read(),stored);assert.equal(JSON.stringify(e.ctx.memory),legacy);
 assert.equal(r.reasoning,undefined);assert.equal(r.memoryPreview,undefined);assert.equal(r.queryPlan,undefined);
}
test('context P1: new book clarification revokes earlier place selection; correction cannot replace location with book',()=>{
 const {e,adapter,view}=setup();e.respond(report);selectPlace(e,view,'도서관');assert.equal(e.respond('그 책은 뭐야?').rule,'context.ask-detail');
 assertCorrectionWithheld(e,view,'아니, 과학책이었어.',adapter);
 assert.equal(e.respond('과학책').rule,'context.detail-linked');assert.equal(e.respond('거기는 어디야?').rule,'context.resolved');
 const refs=view().reports[0].refs;assert.equal(refs.find(x=>x.role==='location').value,'도서관');assert.equal(refs.find(x=>x.role==='theme').value,'과학책');assert.equal(adapter.read(),null);
});
test('context P1: missing person reference revokes earlier place selection; a fresh place resolution permits normal correction',()=>{
 const {e,adapter,view}=setup();e.respond(report);selectPlace(e,view,'도서관');assert.equal(e.respond('그 사람은 누구야?').rule,'context.withheld');
 assertCorrectionWithheld(e,view,'아니, 친구였어',adapter);assert.equal(selectPlace(e,view,'도서관').rule,'context.resolved');
 assert.equal(e.respond('아니, 학교였어').rule,'context.corrected');assert.equal(view().reports[0].refs.find(x=>x.role==='location').value,'학교');assert.equal(adapter.read(),null);
});
test('context P1: a renewed ambiguous place request blocks natural and explicit corrections until a candidate is selected',()=>{
 const {e,adapter,view}=setup();e.respond('나는 서울에서 부산으로 갔어.');assert.equal(selectPlace(e,view,'부산').rule,'context.selected');
 assert.equal(e.respond('거기는 어디야?').rule,'context.clarify');
 assertCorrectionWithheld(e,view,'아니, 대전이었어',adapter);assertCorrectionWithheld(e,view,'문맥 정정: 장소 | 대전',adapter);
 const p=view().pendingQuestion,v=view();const index=p.candidateIds.findIndex(id=>v.reports[0].refs.some(ref=>ref.id===id&&ref.value==='부산'));
 assert.ok(index>=0);assert.equal(e.respond(`문맥 선택: ${p.id} | ${index+1}`).rule,'context.selected');assert.equal(e.respond('아니, 대전이었어').rule,'context.corrected');
 const refs=view().reports[0].refs;assert.equal(refs.find(x=>x.role==='source').value,'서울');assert.equal(refs.find(x=>x.role==='destination').value,'대전');assert.equal(adapter.read(),null);
});
test('context P1: cancellation and exact request expiry never revive the old location correction authority',()=>{
 for(const expire of [false,true]){const {e,adapter,view,advance}=setup();e.respond(report);selectPlace(e,view,'도서관');e.respond('그 책은 뭐야?');const p=view().pendingQuestion;
  if(expire){advance(120000);assert.equal(view().pendingQuestion,null);}else assert.equal(e.respond('문맥 취소').rule,'context.cancel');
  assertCorrectionWithheld(e,view,'아니, 학교였어',adapter);assert.equal(e.respond(`문맥 답변: ${p.id} | 과학책`).rule,'context.stale');
  assert.equal(view().reports[0].refs.find(x=>x.role==='location').value,'도서관');assert.equal(adapter.read(),null);
 }
});
test('context P1: inspection, unrelated context commands and failed selection revoke implicit correction authority',()=>{
 for(const input of ['문맥 조회','대화 목표 조회','문맥 취소','문맥 선택: missing | 1','문맥 답변: missing | 과학책','문맥 선택: invalid','어떤 책?']){
  const {e,adapter,view}=setup();e.respond('나는 도서관에서 소설을 읽었어.');assert.equal(selectPlace(e,view,'도서관').rule,'context.resolved');e.respond(input);assertCorrectionWithheld(e,view,'아니, 학교였어',adapter);
 }
});
test('context P1: an unsupported new reference cancels the previous live clarification even when no candidate exists',()=>{
 for(const input of ['그 책은 뭐야?','어떤 책?','그 사람은 누구야?','그때는 언제야?']){
  const {e,adapter,view}=setup();e.respond('나는 서울에서 부산으로 갔어.');e.respond('거기는 어디야?');const p=view().pendingQuestion;
  assert.equal(e.respond(input).rule,'context.withheld');assert.equal(view().pendingQuestion,null);assert.equal(view().selectedReferent,null);
  assert.equal(e.respond(`문맥 선택: ${p.id} | 1`).rule,'context.stale');assert.equal(adapter.read(),null);
 }
});
test('context P1: explicit place correction still works for a unique latest place during unrelated book clarification',()=>{
 const {e,adapter,view}=setup();e.respond(report);assert.equal(view().pendingQuestion.kind,'detail');
 assert.equal(e.respond('문맥 정정: 장소 | 학교').rule,'context.corrected');assert.equal(view().pendingQuestion,null);assert.equal(view().reports[0].refs.find(x=>x.role==='location').value,'학교');assert.equal(adapter.read(),null);
});
test('context P1: a question or clearly book/person label is not an implicit place correction',()=>{
 for(const input of ['아니, 학교였어?','아니, 과학책이었어','아니, 친구였어']){
  const {e,adapter,view}=setup();e.respond(report);selectPlace(e,view,'도서관');assertCorrectionWithheld(e,view,input,adapter);
 }
});
