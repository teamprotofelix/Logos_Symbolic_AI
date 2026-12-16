import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Engine} from '../src/core/engine.js';
import {decodeNative} from '../src/lexicon/native.js';
import {nativePin} from '../src/lexicon/pin.js';
import {coreData} from '../src/data/korean-lexical-core.js';
const bytes=()=>Uint8Array.from(readFileSync(new URL('../language/ko.json',import.meta.url))).buffer;
test('approved overlay derives union and preserves core and provenance',async()=>{
 const e=new Engine(),p=e.lexicon;
 assert.equal(p.lookup('교차검증'),null);
 const stats=await p.installNative(bytes());
 const words=JSON.parse(new TextDecoder().decode(bytes())).rows.map(r=>r[0]);
 for(const [key,rows] of [['recognition',coreData.recognition],['definitionHeadwords',coreData.definitions]])
  assert.equal(stats[key],new Set([...rows.map(r=>r[0]),...words]).size);
 assert.equal(stats.senses,2581+nativePin.senses);
 assert.match(e.respond('사전: 교차검증').text,/LOGOS/);
 assert.match(e.respond('형태소 분석: 정규화했어요').text,/정규화하다/);
 assert.equal(e.respond('나는 유자차를 마셨어').languageConversation.frame.lexicalSense.evidence.sourcePath,'LOGOS / MIT');
 const r=e.respond('사전: 책갈피');
 const id=r.lexicalEvidence.senses[1].senseId;
 assert.equal(e.respond('의미 선택: '+id).lexicalEvidence.selectedSenseId,id);
 assert.ok(p.search('음료','definition','logos').includes('유자차'));
 assert.ok(!p.search('음료','definition','nikl').includes('유자차'));
});
test('activation retains user reports and 5K definitions',async()=>{
 const e=new Engine(),prior=e.respond('걷다 뜻').text;
 e.respond('나는 누리봉을 읽었어');
 await e.lexicon.installNative(bytes());
 e.ctx.dialogueState.conversation.invalidateLexicalEvidence();
 assert.match(e.respond('그거 뭐였지?').text,/누리봉/);
 assert.equal(e.respond('걷다 뜻').text,prior);
});
test('bad hash, oversize, hostile schema and stale install cannot replace active data',async()=>{
 const p=new Engine().lexicon;
 const stats=await p.installNative(bytes());
 const bad=bytes();new Uint8Array(bad)[3]^=1;
 await assert.rejects(p.installNative(bad),/integrity/);
 await assert.rejects(p.installNative(new ArrayBuffer(1+bad.byteLength)),/size/);
 const raw=JSON.parse(new TextDecoder().decode(bytes()));
 raw.rows[0][2]='<script>';
 assert.throws(()=>decodeNative(new TextEncoder().encode(JSON.stringify(raw))),/entry/);
 const stale=p.installNative(bytes());p.cancelPending();
 await assert.rejects(stale,/stale/);
 assert.deepEqual(p.stats(),stats);
});
