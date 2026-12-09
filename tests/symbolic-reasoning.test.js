import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Engine} from '../src/core/engine.js';
import {facts,pathBetween,logicRule} from '../src/modules/logic.js';
import {publicReasoningSnapshot as pub,sandboxReasoningSnapshot as box,reasoningRelationTypes} from '../src/data/reasoning-knowledge.js';
import {validateSnapshot,resolveEntity} from '../src/reasoning/graph.js';
import {reasoningByAliases,parseReasoningCommand,reasoningGeneration} from '../src/reasoning/query.js';
import {prove,replayProof} from '../src/reasoning/proof.js';
import {canonicalReasoning,reasoningFingerprint,safeReasoningData} from '../src/reasoning/schema.js';
import {EpisodeStore} from '../src/memory/store.js';
import {createSessionAdapter} from '../src/memory/adapter.js';
import {occurrence} from '../src/memory/query.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const raw=x=>{const v=copy(x);delete v.snapshotId;return v;};
const alias=(subject,object,predicateId='is_a',extra={})=>({subject,object,predicateId,contextId:'sandbox',...extra});
const q=(a,b,extra={})=>({predicateId:'is_a',typedArguments:['class.'+a,'class.'+b],contextId:'sandbox',scope:'default',polarity:'positive',at:null,...extra});
const vq=(a,b,extra={})=>({...q(a,b,extra),contextId:'public'});
const ok=s=>{const r=validateSnapshot(s);assert.equal(r.ok,true,r.error);return r.snapshot;};
const bad=(fn,s=box)=>{const v=raw(s);fn(v);const result=validateSnapshot(v);assert.equal(result.ok,false,JSON.stringify(result));return result.error;};
const fixture=JSON.parse(readFileSync(new URL('../benchmarks/fixtures/reasoning-v019.json',import.meta.url),'utf8'));
const p1=()=>prove(q('a','c'),box);
function premiseIds(r){return [...new Set([...(r.proof?.positiveProof?.premiseIds??[]),...(r.proof?.negativeProof?.premiseIds??[])])].sort();}
function fixtureResult(c){return reasoningByAliases(c.query,c.dataset==='public'?pub:box);}
function assertFixture(c){const r=fixtureResult(c);assert.equal(r.status,c.expected,c.id+' '+c.description+' '+r.reason);assert.deepEqual(premiseIds(r),[...c.expectedPremiseIds].sort(),c.id);if(c.conflictDependent!==undefined)assert.equal(r.proof.conflictDependent,c.conflictDependent,c.id);if(r.proof?.complete)assert.equal(r.proofVerified,true,c.id);if(c.expected!=='unknown')assert.equal(r.proofVerified,true,c.id);}
// Expectations authored before implementation; one top-level test per group,
// with 76 independently specified records (not 76 additional Node tests).
test('manual public seed: all expected typed proofs and open-world counterexamples',()=>{for(const c of fixture.cases.filter(x=>x.dataset==='public'))assertFixture(c);});
test('manual synthetic seed: polarity, scopes, conflicts, instances, cycles and time',()=>{for(const c of fixture.cases.filter(x=>x.dataset==='sandbox'))assertFixture(c);});
test('legacy 18 edges exactly equal original directed data, no self proof from legacy API',()=>{
 const old=[['고래','포유류'],['돌고래','포유류'],['사람','포유류'],['고양이','포유류'],['개','포유류'],['포유류','척추동물'],['참새','조류'],['펭귄','조류'],['조류','척추동물'],['상어','어류'],['어류','척추동물'],['척추동물','동물'],['동물','생물'],['장미','식물'],['식물','생물'],['정사각형','직사각형'],['직사각형','사각형'],['사각형','다각형']];
 assert.deepEqual(facts,old);const ids=new Map(pub.entities.map(e=>[e.id,e.label]));assert.deepEqual(pub.propositions.map(p=>p.typedArguments.map(id=>ids.get(id)).join('|')).sort(),old.map(x=>x.join('|')).sort());assert.deepEqual(pathBetween('unregistered','unregistered'),['unregistered']);assert.equal(prove(vq('whale','whale'),pub).status,'unknown');assert.equal(prove(vq('fake','fake'),pub).complete,false);
});
test('snapshot SHA-256 matches Node crypto, immutable canonical reorder and input copy',()=>{
 for(const v of [null,{},[1,2,'한글'],raw(pub),raw(box)])assert.equal(reasoningFingerprint(v),createHash('sha256').update(canonicalReasoning(v)).digest('hex'));
 const data=raw(box);for(const k of ['entities','propositions','evidence','relationTypes'])data[k].reverse();const s=ok(data);assert.equal(s.snapshotId,box.snapshotId);data.entities[0].label='changed';assert.notEqual(s.entities.at(-1).label,'changed');assert.throws(()=>s.propositions[0].typedArguments.push('bad'));assert.throws(()=>pub.entities[0].label='bad');
});
test('snapshot rejects duplicate IDs, missing entities, relations, evidence and mismatched arity',()=>{
 assert.match(bad(s=>s.entities.push(copy(s.entities[0]))),/duplicate/);assert.match(bad(s=>s.propositions.push(copy(s.propositions[0]))),/duplicate/);assert.match(bad(s=>s.evidence.push(copy(s.evidence[0]))),/duplicate/);assert.match(bad(s=>s.relationTypes.push(copy(s.relationTypes[0]))),/duplicate/);
 assert.match(bad(s=>s.propositions[0].typedArguments[0]='unknown'),/reference/);assert.match(bad(s=>s.propositions[0].predicateId='unknown'),/reference/);assert.match(bad(s=>s.propositions[0].evidenceIds=['e.fake']),/reference/);assert.match(bad(s=>s.propositions[0].typedArguments.push('class.a')),/list/);assert.match(bad(s=>s.relationTypes[0].arity=3),/relation/);
});
test('snapshot rejects wrong class/instance, inverse, provenance, scope, time, rule and version',()=>{
 assert.match(bad(s=>s.propositions[0].typedArguments[0]='individual.x'),/type/);assert.match(bad(s=>s.relationTypes.find(r=>r.id==='likes').inverseOf='is_a'),/inverse/);assert.match(bad(s=>s.propositions[0].contextId='public'),/public-provenance/);assert.match(bad(s=>s.propositions[0].scope='bad scope'),/id/);assert.match(bad(s=>s.propositions[0].validInterval={start:2,end:2}),/interval/);assert.match(bad(s=>s.rules[0].conclusion='anything'),/rule/);assert.match(bad(s=>s.ruleVersion='2.0'),/rule/);assert.match(bad(s=>s.evidence[0].reviewStatus='verified'),/evidence/);assert.match(bad(s=>s.entities[0].kind='event'),/kind/);
});
test('alias normalization and ambiguity do not choose a candidate',()=>{
 assert.equal(resolveEntity('  고래  ',pub).entity.id,'class.whale');assert.equal(resolveEntity('Ａ',box).entity.id,'class.a');const r=resolveEntity('ambiguous',box);assert.equal(r.reason,'ambiguous-alias');assert.deepEqual(r.candidates,['class.a','class.b']);assert.equal(reasoningByAliases(alias('ambiguous','B'),box).proofVerified,false);
});
test('unknown data types and invalid query shape are withheld, no inherited or magic keys',()=>{
 for(const x of [null,[],{},JSON.parse('{"__proto__":{"x":1}}'),Object.create({subject:'A'}),{...alias('A','B'),extra:true},{...alias('A','B'),subject:'x'.repeat(20000)}])assert.equal(reasoningByAliases(x,box).status,'unknown');
 for(const x of [null,{},q('a','b',{polarity:'no'}),q('a','b',{at:1.5}),q('a','b',{at:Infinity}),q('a','b',{at:'1000'}),q('a','b',{contextId:'missing'}),q('a','b',{typedArguments:['class.a','class.b','class.c']})])assert.equal(prove(x,box).complete,false);
});
test('strict input validator rejects accessors without running them, cycles and dangerous keys',()=>{
 let ran=0;const x={};Object.defineProperty(x,'danger',{enumerable:true,get(){ran++;return 'evil';}});assert.throws(()=>safeReasoningData(x),/descriptor/);assert.equal(ran,0);const cycle={};cycle.self=cycle;assert.throws(()=>safeReasoningData(cycle),/object/);for(const k of ['__proto__','constructor','prototype'])assert.throws(()=>safeReasoningData(JSON.parse(`{"${k}":1}`)),/unsafe-key/);assert.throws(()=>safeReasoningData(new Array(4)),/array/);assert.throws(()=>safeReasoningData({v:'한'.repeat(5000)},{bytes:4096}),/size/);assert.throws(()=>safeReasoningData({n:2**53}),/number/);
});
test('proof replay recomputes each DAG node, variable bindings, actual evidence and opposite state',()=>{
 const p=p1();assert.equal(p.status,'supported');assert.equal(p.conflictDependent,true);assert.deepEqual(p.positiveProof.premiseIds,['s.ab','s.bc']);assert.deepEqual(p.positiveProof.conflictPremiseIds,['s.not_ab']);assert.deepEqual(p.positiveProof.conflictEvidenceIds,['e.fixture']);assert.equal(p.positiveProof.nodes.length,3);assert.equal(p.positiveProof.edges.length,2);assert.deepEqual(copy(p.positiveProof.nodes.at(-1).bindings),{A:'class.a',B:'class.b',C:'class.c'});assert.equal(replayProof(p,box).ok,true);assert.equal(replayProof(prove(q('a','b'),box),box).judgment,'conflict');assert.equal(replayProof(prove(q('a','d'),box),box).judgment,'unknown');
});
test('tampered proof nodes, cycles, omission, status, evidence, scope, rule and variables never verify',()=>{
 const variants=[p=>p.positiveProof.nodes[0].propositionId='s.bc',p=>p.positiveProof.nodes[0].evidenceIds=['e.bad'],p=>p.positiveProof.nodes[0].conclusion.polarity='negative',p=>p.positiveProof.nodes[0].conclusion.scope='other',p=>p.positiveProof.nodes[2].ruleId='evil',p=>p.positiveProof.nodes[2].bindings.B='class.d',p=>p.positiveProof.nodes[2].premiseNodeIds=['n3','n2'],p=>p.positiveProof.nodes[2].premiseNodeIds=['n2','n1'],p=>p.positiveProof.nodes[1].id='n1',p=>p.positiveProof.nodes.pop(),p=>p.positiveProof.edges.pop(),p=>p.positiveProof.edges[0].from='n3',p=>p.positiveProof.conclusion.typedArguments[1]='class.d',p=>p.positiveProof.evidenceIds=[],p=>p.positiveProof.premiseIds=[],p=>p.positiveProof.conflictPremiseIds=[],p=>p.conflictDependent=false,p=>p.status='refuted',p=>p.query.polarity='negative',p=>p.positiveProof=null,p=>p.budgets.used.nodes++,p=>p.unresolved=['other']];
 for(const mutate of variants){const p=copy(p1());mutate(p);assert.equal(replayProof(p,box).ok,false,mutate.toString());}
 const both=copy(prove(q('a','b'),box));both.negativeProof=null;both.status='supported';assert.equal(replayProof(both,box).ok,false);assert.equal(replayProof(p1(),pub).status,'stale');const stale=copy(p1());stale.ruleVersion='2.0';assert.equal(replayProof(stale,box).status,'stale');const changed=raw(box);changed.evidence[0].excerptOrDigest='different';assert.equal(replayProof(p1(),ok(changed)).status,'stale');assert.equal(replayProof({bad:true},box).ok,false);assert.equal(replayProof(JSON.parse('{"__proto__":{}}'),box).ok,false);
});
test('deterministic repeated path proof and returned objects cannot mutate trusted inputs',()=>{
 const input=q('a','c'),before=copy(input);const a=prove(input,box),b=prove(input,box);assert.deepEqual(a,b);assert.deepEqual(input,before);assert.throws(()=>a.positiveProof.nodes[0].conclusion.typedArguments[0]='oops');assert.deepEqual(prove(input,box),b);
});
test('budget exhaustion with an opposite witness is unknown, not a refuted certainty',()=>{
 const s=raw(box);s.propositions.push({...copy(s.propositions.find(p=>p.id==='s.not_cd')),id:'s.not_ac',typedArguments:['class.a','class.c']});const k=ok(s);for(const budget of [{maxDepth:1},{maxNodes:1},{maxAttempts:1}]){const r=prove(q('a','c'),k,budget);assert.equal(r.status,'unknown');assert.equal(r.complete,false);assert.ok(r.negativeProof);assert.match(r.unresolved[0],/limit/);assert.equal(replayProof(r,k).ok,false);}
 let n=0;const timed=prove(q('a','c'),box,{maxMillis:1},{clock:()=>n+=2});assert.equal(timed.status,'unknown');assert.equal(timed.unresolved[0],'time-limit');for(const budget of [{maxDepth:0},{maxNodes:2001},{maxMillis:251},{maxAttempts:1.1},{unbounded:true}])assert.equal(prove(q('a','c'),box,budget).complete,false);assert.equal(prove(q('a','c'),box).status,'supported');
});
test('time intersections are half-open, different scope and context never combine',()=>{
 const s=raw(box);const a=s.propositions.find(p=>p.id==='s.ab'),b=s.propositions.find(p=>p.id==='s.bc');a.validInterval={start:1000,end:2000};b.validInterval={start:1500,end:2500};const k=ok(s);assert.equal(prove(q('a','c',{at:1499}),k).status,'unknown');const hit=prove(q('a','c',{at:1500}),k);assert.equal(hit.status,'supported');assert.deepEqual(copy(hit.positiveProof.conclusion.validInterval),{start:1500,end:2000});assert.equal(prove(q('a','c',{at:2000}),k).status,'unknown');b.contextId='alternate';assert.equal(prove(q('a','c',{at:1600}),ok(s)).status,'unknown');b.contextId='sandbox';b.scope='other';assert.equal(prove(q('a','c',{at:1600}),ok(s)).status,'unknown');
});
test('inverse metadata and flags do not grant unsupported rules',()=>{
 const s=raw(box);const r=s.relationTypes.find(x=>x.id==='likes');r.transitive=true;r.inverseOf='liked_by';s.relationTypes.push({...r,id:'liked_by',inverseOf:'likes'});const k=ok(s);assert.equal(prove(q('x','z',{predicateId:'likes',typedArguments:['individual.x','individual.z']}),k).status,'unknown');assert.equal(prove(q('y','x',{predicateId:'liked_by',typedArguments:['individual.y','individual.x']}),k).status,'unknown');
});
test('separate reference closure over sandbox agrees for every class pair and both polarities',()=>{
 const names=['a','b','c','d'];const edges=[['a','b'],['b','c'],['b','a']],negative=[['a','b'],['c','d']];const reach=new Set(edges.map(x=>x.join('|')));for(const k of names)for(const i of names)for(const j of names)if(i!==j&&reach.has(i+'|'+k)&&reach.has(k+'|'+j))reach.add(i+'|'+j);const neg=new Set(negative.map(x=>x.join('|')));
 for(const a of names)for(const b of names)for(const polarity of ['positive','negative']){const pos=reach.has(a+'|'+b),n=neg.has(a+'|'+b),s=polarity==='positive'?pos:n,o=polarity==='positive'?n:pos;assert.equal(prove(q(a,b,{polarity}),box).status,s&&o?'conflict':s?'supported':o?'refuted':'unknown',a+b+polarity);}
});
test('large fan-out/cycle bounded, after failure fresh query succeeds',()=>{
 const s=raw(box);s.entities=[];s.propositions=[];for(let i=0;i<=1001;i++)s.entities.push({id:'class.v'+i,label:'V'+i,aliases:[],kind:'class',provenance:'synthetic_fixture',evidenceIds:['e.fixture']});
 const add=(i,j,id)=>s.propositions.push({id:'p.'+id,schemaVersion:'1.0',predicateId:'is_a',typedArguments:['class.v'+i,'class.v'+j],polarity:'positive',scope:'default',contextId:'sandbox',validInterval:null,provenance:'synthetic_fixture',evidenceIds:['e.fixture'],status:'registered'});for(let i=1;i<=1000;i++){add(0,i,'out'+i);add(i,0,'in'+i);}const k=ok(s);const query=q('v1','v1');assert.equal(prove(query,k).status,'unknown');const unreachable=q('v1','v1001');const r=prove(unreachable,k,{maxNodes:100});assert.equal(r.complete,false);assert.equal(r.status,'unknown');assert.equal(prove(q('v1','v0'),k).status,'supported');assert.match(bad(x=>x.propositions.push(copy(x.propositions[0])),k),/list/);
});
test('Korean command priority, restricted negative and no ungrounded facts',()=>{
 const e=new Engine();for(const [text,expected] of [['고래는 생물인가?','supported'],['고래는동물인가?','supported'],['고래는 조류인가?','unknown'],['고래는 조류가 아닌가?','unknown'],['논리 질의: 고래 | not is_a | 생물','refuted'],['논리 질의: 고래 | is_a | 고래','unknown'],['논리 질의: 고래 | is_a | 없는개체','unknown'],['논리 질의: 고래 | is_a | 조류 | x','unknown'],['논리 질의: 고래 | eval(alert(1)) | 생물','unknown']])assert.equal(e.respond(text).reasoning?.status,expected,text);
 assert.equal(e.respond('의미 분석: 고래는 동물인가?').rule,'semantics.analyze');assert.equal(e.respond('계산: 2+3').module,'math');assert.equal(e.respond('말투 변환: 격식체 | 나는 책을 읽었어.').module,'nlg');
 for(const input of ['고래는 조류이다.','"고래는 생물인가?"','고래는 동물이라면 생물인가?','고래는 동물인가? 그리고 장미는 동물인가?','그것은 동물인가?'])assert.notEqual(e.respond(input).reasoning?.status,'supported',input);assert.equal(e.respond('논리 질의: 고래 | is_a | 조류').reasoning.status,'unknown');
});
test('legacy spaced 맞아 classification questions resolve to verified typed proofs',()=>{
 const e=new Engine();
 const cases=[['고래는 동물 맞아?','whale','animal'],['정사각형은 직사각형 맞아?','square','rectangle'],['장미는 식물 맞아?','rose','plant'],['고래는동물맞아?','whale','animal'],['고래는 동물맞아?','whale','animal'],['고래는 동물  맞아?','whale','animal'],['장미는 식물\t맞아?','rose','plant'],['고래는 동물인가?','whale','animal']];
 for(const [text,subject,object] of cases){const r=e.respond(text);assert.equal(r.rule,'logic.is-a',text);assert.equal(r.reasoning.status,'supported',text);assert.equal(r.reasoning.proofVerified,true,text);assert.deepEqual(r.reasoning.proof.query.typedArguments,['class.'+subject,'class.'+object],text);assert.equal(r.reasoning.proof.query.polarity,'positive',text);assert.equal(replayProof(r.reasoning.proof,pub).ok,true,text);}
});
test('spaced 맞아 preserves open-world and strict single-clause boundaries',()=>{
 const e=new Engine();
 for(const text of ['고래는 조류 맞아?','동물은 고래 맞아?','고래는 미등록대상 맞아?','미등록주체는 동물 맞아?']){const r=e.respond(text);assert.equal(r.rule,'logic.unknown',text);assert.equal(r.reasoning.status,'unknown',text);}
 for(const text of ['고래는 동물이라면 생물 맞아?','고래가 동물이라면 고래는 생물 맞아?','고래는 동물인가? 그리고 장미는 식물 맞아?','"고래는 동물 맞아?"','고래는 동물 맞아? 라고 물었어','고래는 동물\n맞아?','고래는 동물 인가?','고래는 동물 맞아? 그리고 장미는 식물 맞아?']){assert.equal(logicRule(text),null,text);assert.equal(e.respond(text).reasoning,undefined,text);}
 assert.equal(e.respond('의미 분석: 고래는 동물 맞아?').rule,'semantics.analyze');
 assert.equal(e.respond('고래는 조류가 아닌가?').reasoning.status,'unknown');
});
test('verified logical result stays separate from NLG validation and explanation session',()=>{
 const e=new Engine();const r=e.respond('고래는 생물인가?');assert.equal(r.reasoning.proofVerified,true);assert.equal(r.generation.plan.predicate.complement,'생물');if(r.generation.validation.status!=='verified'){assert.equal(r.generation.fallback,true);assert.equal(r.generation.text,'');assert.match(r.text,/분류 관계/);}const exp=e.respond('근거는?');assert.equal(exp.rule,'dialogue.explain');assert.deepEqual(exp.reasoning,r.reasoning);e.respond('계산: 2+3');assert.equal(e.respond('근거는?').reasoning,undefined);assert.equal(new Engine().respond('근거는?').reasoning,undefined);assert.equal(reasoningGeneration(reasoningByAliases(alias('A','B'),box),box),null);
});
test('personal occurrence, prospective, negation, wish, query, conditional and import cannot enter public proof',async()=>{
 const store=new EpisodeStore(createSessionAdapter());let seq=0;const opts={store,id:()=>`id-${++seq}`,clock:()=>new Date('2026-12-09T03:00:00Z'),timeZone:()=> 'Asia/Seoul'};const e=new Engine({},opts);const original=e.respond('논리 질의: 고래 | is_a | 조류').reasoning;
 const texts=['나는 어제 책을 읽었어.','나는 내일 친구에게 책을 줄 거야','나는 어제 책을 읽지 않았어.','책을 읽고 싶어.','밥을 먹었니?','시간이 있으면 책을 읽을 거야.','고래는 조류이다.'];
 for(const t of texts){const p=e.respond('사건 기억: '+t);assert.equal(p.rule,'episode.preview',t);assert.equal((await e.respondAsync('기억 승인: '+p.memoryPreview)).rule,'episode.committed',t);}
 const view=store.view();assert.equal(view.count,texts.length);assert.ok(view.records.some(occurrence));const before=JSON.stringify(view);e.respond('기억: 고래=조류');assert.deepEqual(e.respond('논리 질의: 고래 | is_a | 조류').reasoning,original);assert.equal(JSON.stringify(store.view()),before);
 const backup=store.exportSelected([view.records[0].id]);const otherStore=new EpisodeStore(createSessionAdapter());const other=new Engine({}, {...opts,store:otherStore});const preview=other.episodes.prepare('import',{raw:JSON.stringify(backup)});assert.equal((await other.episodes.approve(preview.requestId)).rule,'episode.committed');assert.equal(otherStore.view().records[0].origin,'imported');assert.equal(occurrence(otherStore.view().records[0]),false);assert.deepEqual(other.respond('논리 질의: 고래 | is_a | 조류').reasoning,original);
 const pending=e.respond('사건 기억: 나는 어제 밥을 먹었어.');e.respond('논리 질의: 고래 | is_a | 생물');assert.equal((await e.respondAsync('기억 승인: '+pending.memoryPreview)).rule,'episode.error');assert.equal(JSON.stringify(store.view()),before);assert.equal(pub.propositions.length,18);
});
test('invalid or hostile input cannot create executable rules or mutate public knowledge',()=>{
 const before=canonicalReasoning(pub);const e=new Engine();for(const s of ['논리 질의: <img src=x onerror=alert(1)> | is_a | 생물','논리 질의: __proto__ | is_a | 생물','논리 질의: 고래 | constructor | 생물','논리 질의: 고래 | is_a | javascript:alert(1)','논리 질의: '+'a'.repeat(1300)])assert.notEqual(e.respond(s).reasoning?.status,'supported');assert.equal(parseReasoningCommand('논리 질의: 고래 | not is_a | 생물').polarity,'negative');assert.equal(canonicalReasoning(pub),before);assert.equal({}.polluted,undefined);assert.equal(Object.keys(e.ctx.memory).length,0);
});
