import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {interactionIntent,validInteractionPlan} from '../src/interaction/policy.js';
function action(e){return e.interaction.view().recent.at(-1)?.action;}
function pending(e){return e.interaction.view().pending?.id;}
function answer(e,id,value){return e.respond('상호작용 답변: '+id+' | '+value);}
function choose(e,id,value){return e.respond('상호작용 선택: '+id+' | '+value);}
function goal(e){e.respond('길이 단위 환산을 공부하고 싶어');choose(e,pending(e),'1');}
test('whole utterance acts and owner boundary',()=>{
 for(const [q,act,a] of [['취소라는 단어의 뜻은?','ask','DELEGATE'],['"상호작용 취소"','ask','DELEGATE'],['기억 승인: x','ask','DELEGATE'],['좋아','ask','DELEGATE'],['yes','ask','DELEGATE'],['100을 환산해줘','ask','CLARIFY'],['Convert 1 cm','ask','CLARIFY'],['Explain that in more detail.','expand','EXPLAIN'],['대화 목표: 수학','set-goal','DELEGATE'],['그 근거가 잘못된 것 같아','feedback','RECOVER']]){
  const p=interactionIntent(q);assert.equal(p.act,act,q);assert.equal(p.action,a,q);
 }
});
test('ordinary proof and memory stay in original modules',()=>{const e=new Engine();const r=e.respond('고래는 동물인가?');assert.equal(r.module,'logic');assert.equal(action(e),'ANSWER');assert.equal(e.respond('기억: key=value').rule,'memory.set');assert.equal(e.ctx.memory.key,'value');});
test('missing units ask only missing typed slots; actual conversion',()=>{const e=new Engine();e.respond('100을 환산해줘');assert.deepEqual(e.interaction.view().pending.requiredSlots,['source-unit','target-unit']);const id=pending(e);const r=answer(e,id,'cm | m');assert.equal(action(e),'ANSWER',r.text);assert.match(r.text,/1\s*m\b/);assert.equal(pending(e),undefined);assert.equal(action(e),'ANSWER');});
test('one known unit remains bound',()=>{const e=new Engine();e.respond('Convert 250 cm');assert.deepEqual(e.interaction.view().pending.requiredSlots,['target-unit']);const r=answer(e,pending(e),'m');assert.equal(action(e),'ANSWER',r.text);assert.match(r.text,/2\.5/);});
test('dimension mismatch is withheld; request consumed',()=>{const e=new Engine();e.respond('Convert 100');const id=pending(e);assert.ok(answer(e,id,'cm | kg').unknown);assert.equal(pending(e),undefined);assert.ok(answer(e,id,'cm | m').unknown);});
test('unrelated input invalidates clarification',()=>{const e=new Engine();e.respond('Convert 100');const id=pending(e);e.respond('고래는 동물인가?');assert.ok(answer(e,id,'cm | m').unknown);});
test('request expiry is exclusive and session isolated',()=>{let now=Date.parse('2026-12-13T00:00:00Z');const e=new Engine({}, {clock:()=>new Date(now)}),b=new Engine();e.respond('Convert 100');const id=pending(e);assert.ok(answer(b,id,'cm | m').unknown);now+=120000;assert.ok(answer(e,id,'cm | m').unknown);});
test('malformed and injected answers cannot execute',()=>{const e=new Engine();e.respond('Convert 100');const id=pending(e);assert.ok(answer(e,id,'cm | 기억: x=y').unknown);assert.deepEqual(Object.keys(e.ctx.memory),[]);assert.equal(e.episodes.store.view().count,0);});
test('comparison requires criteria and compatible exact quantities',()=>{const e=new Engine();e.respond('두 가지 중 뭐가 더 좋아?');assert.deepEqual(e.interaction.view().pending.requiredSlots,['left-quantity','right-quantity','criterion']);const r=answer(e,pending(e),'2 m | 150 cm | 크기');assert.equal(action(e),'COMPARE',r.text);});
test('generic confirmation cannot approve goal or memory',()=>{const e=new Engine();e.respond('길이 단위 환산을 공부하고 싶어');e.respond('좋아');assert.equal(e.interaction.view().goal,null);e.respond('사건 기억: 나는 어제 도서관에서 책을 읽었어.');assert.ok(e.episodes.pendingView());e.respond('상호작용 확인');assert.equal(e.episodes.pendingView(),null);assert.equal(e.episodes.store.view().count,0);});
test('goal approval single-use and existing context is owner',()=>{const e=new Engine();e.respond('길이 단위 환산을 공부하고 싶어');const id=pending(e);choose(e,id,'1');assert.equal(e.ctx.dialogueState.conversation.goal.workflow.status,'active');assert.ok(choose(e,id,'1').unknown);assert.equal(e.interaction.view().goal.completedSteps.length,0);});
test('goal pause resume and exact checked exercise',()=>{const e=new Engine();goal(e);e.respond('상호작용 목표 중단');assert.equal(e.interaction.view().goal.status,'paused');assert.ok(e.respond('상호작용 계속').unknown);e.respond('상호작용 목표 재개');for(let i=0;i<3;i++)e.respond('상호작용 계속');assert.equal(e.interaction.view().goal.completedSteps.length,2);assert.equal(e.interaction.view().pending.kind,'quiz');answer(e,pending(e),'30 m');assert.equal(e.interaction.view().goal.completedSteps.length,2);e.respond('상호작용 계속');answer(e,pending(e),'3000 m');assert.equal(e.interaction.view().goal.status,'completed');});
test('goal expires under the context owner',()=>{let now=Date.parse('2026-12-13T00:00:00Z');const e=new Engine({}, {clock:()=>new Date(now)});goal(e);now+=1800000;assert.ok(e.respond('상호작용 계속').unknown);assert.equal(e.interaction.view().goal,null);});
test('explicit existing context goal end revokes workflow',()=>{const e=new Engine();goal(e);e.respond('대화 목표 종료');assert.equal(e.interaction.view().goal,null);assert.ok(e.respond('상호작용 계속').unknown);});
test('style uses audited independent replay and preserves original claim',()=>{const e=new Engine();const original=e.respond('Is a whale an animal?');const simple=e.respond('좀 더 쉽게 설명해줘');assert.equal(action(e),'EXPLAIN',simple.text);assert.ok(simple.text.includes(original.text));const detailed=e.respond('Explain that in more detail.');assert.equal(action(e),'EXPLAIN',detailed.text);assert.ok(detailed.text.includes(original.text));assert.ok(detailed.text.length>simple.text.length);});
test('negative polarity and exact units unchanged on replay',()=>{const e=new Engine();const r=e.respond('Is a whale not an animal?');if(!r.unknown){const x=e.respond('상호작용 요약');assert.ok(x.text.includes(r.text));}const q=e.respond('Convert 250 cm to m');const x=e.respond('상호작용 설명: 간결');assert.ok(x.text.includes(q.text));assert.equal(action(e),'EXPLAIN');});
test('private or unknown result cannot be replayed as public',()=>{const e=new Engine();e.respond('기억: 비밀=secret');assert.ok(e.respond('상호작용 설명: 상세').unknown);e.respond('Does a frobnicator exist?');assert.ok(e.respond('상호작용 요약').unknown);assert.equal(e.ctx.memory.비밀,'secret');});
test('feedback rechecks but does not rewrite knowledge or memories',()=>{const e=new Engine();const r=e.respond('Convert 1 m to cm');const f=e.respond('Review your previous answer.');assert.equal(action(e),'RECOVER',f.text);assert.ok(f.text.includes(r.text));assert.equal(e.episodes.store.view().count,0);assert.deepEqual(Object.keys(e.ctx.memory),[]);});
test('trace is bounded, sanitized and plan IDs are checked',()=>{const e=new Engine();e.respond('기억: 비밀=PRIVATE_TOKEN');for(let i=0;i<30;i++)e.respond('2+2');const v=e.interaction.view();assert.ok(v.recent.length<=24);assert.ok(!JSON.stringify(v).includes('PRIVATE_TOKEN'));const p=v.recent.at(-1);assert.ok(validInteractionPlan(p,v.sessionId,p.interactionId));assert.equal(validInteractionPlan(p,'wrong',p.interactionId),false);});
test('new unrelated query cannot reuse previous proof',()=>{const e=new Engine();e.respond('Is a whale an animal?');e.respond('안녕하세요');assert.ok(e.respond('Explain that in more detail.').unknown);});
test('reject and stale buttons cannot activate a goal',()=>{const e=new Engine();e.respond('길이 단위 환산을 공부하고 싶어');const id=pending(e);e.respond('상호작용 거부');assert.ok(choose(e,id,'1').unknown);assert.equal(e.interaction.view().goal,null);});

test('existing state owner reset revokes pending interaction in the same engine',()=>{
 const e=new Engine();e.respond('Convert 100');const id=pending(e);e.episodes.reset();
 assert.equal(pending(e),undefined);assert.ok(answer(e,id,'cm | m').unknown);
 e.respond('Is a whale an animal?');e.episodes.state.removeReferences();
 assert.ok(e.respond('Explain that in more detail.').unknown);
});
test('managed exact calculation exposes separately checked source binding',()=>{
 const e=new Engine();e.respond('Convert 250 cm');const r=answer(e,pending(e),'m');
 assert.equal(r.interaction.verification.status,'source-replayed',r.text);
 assert.ok(r.interaction.verification.checks.every(c=>c.ok));
 assert.equal(r.interaction.verification.source.outputs.at(-1).value.value,'2.5');
 assert.equal(r.interaction.verification.source.outputs.at(-1).value.unitId,'m');
 assert.ok(!JSON.stringify(e.interaction.view()).includes('Convert 250'));
});
test('goal quiz rejects a modified expected rational without advancing',()=>{
 const e=new Engine();goal(e);for(let i=0;i<3;i++)e.respond('상호작용 계속');
 const id=pending(e);assert.ok(id);e.interaction.pending.expected.numerator='30';
 assert.ok(answer(e,id,'30 m').unknown);assert.equal(e.interaction.view().goal.completedSteps.length,2);
});

test('legacy generic explanation remains concrete without a replay target',()=>{
 for(const q of ['쉽게 설명해줘','쉽게 설명해줘?','쉽게 설명해줘。']){
  const legacy=new Engine().respondWithoutInteraction(q),actual=new Engine().respond(q);
  assert.equal(actual.rule,legacy.rule);assert.equal(actual.text,legacy.text);assert.ok(!actual.unknown);
 }
 const e=new Engine();const original=e.respond('Is a whale an animal?');
 const explained=e.respond('쉽게 설명해줘');
 assert.ok(explained.text.includes(original.text));assert.equal(action(e),'EXPLAIN');
 assert.equal(explained.interaction.verification.status,'source-replayed');
});
test('legacy clarification does not disclose private response or approve memory',()=>{
 const e=new Engine();e.respond('기억: 비밀=PRIVATE_TOKEN');const r=e.respond('쉽게 설명해줘');
 assert.ok(!r.unknown);assert.ok(!r.text.includes('PRIVATE_TOKEN'));
 e.respond('사건 기억: 나는 어제 도서관에서 책을 읽었어.');assert.ok(e.episodes.pendingView());
 e.respond('쉽게 설명해줘');assert.equal(e.episodes.pendingView(),null);assert.equal(e.episodes.store.view().count,0);
 assert.ok(e.respond('상호작용 설명: 간결').unknown);
});
test('interaction pruning clears expired legacy topic and response before dispatch',()=>{
 let now=Date.parse('2026-12-13T00:00:00Z');
 const e=new Engine({}, {clock:()=>new Date(now)});
 e.respond('LLM이 뭐야?');assert.ok(e.ctx.lastResult);assert.ok(e.ctx.topic);
 now+=1800000;e.interaction.view();assert.equal(e.ctx.lastResult,null);assert.equal(e.ctx.topic,null);assert.equal(e.ctx.crossLingual,null);
 e.respond('고래는 동물인가?');now+=1800000;
 const r=e.respond('왜?');assert.notEqual(r.rule,'dialogue.explain');
});
