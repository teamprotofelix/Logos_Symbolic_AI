import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {smalltalkGroups} from '../src/modules/smalltalk.js';
test('every registered smalltalk phrase maps to its intended rule',()=>{for(const g of smalltalkGroups)for(const p of g.phrases){const r=new Engine().respond(p);assert.equal(r.rule,'smalltalk.'+g.id,p);assert.equal(r.module,'smalltalk');}});
test('normalization and personalization',()=>{const e=new Engine();e.respond('내 이름은 에온');assert.match(e.respond('안녕, 로고스!').text,/에온님/);assert.equal(e.respond('HELLO!').rule,'smalltalk.greeting');assert.equal(e.respond('잘 지내?').rule,'smalltalk.checkin');});
test('short contextual replies and context expiration',()=>{const e=new Engine();assert.equal(e.respond('잘 지내?').followup,'day');assert.equal(e.respond('좋아').rule,'smalltalk.day-positive');assert.equal(e.respond('좋아').rule,'smalltalk.ack');e.respond('좋은 저녁');assert.equal(e.respond('별로야').rule,'smalltalk.day-neutral');e.respond('잘 지내?');e.respond('LLM이 뭐야?');assert.equal(e.respond('별로야').unknown,true);});
test('unsupported composite questions are not swallowed',()=>{const e=new Engine();assert.equal(e.respond('안녕, 오늘 주가는?').unknown,true);assert.equal(e.respond('감사라는 단어의 어원이 뭐야?').unknown,true);assert.equal(e.respond('LLM이 뭐야?').rule,'knowledge.lookup');assert.equal(e.respond('고래는 동물인가?').confidence,'derived');});
