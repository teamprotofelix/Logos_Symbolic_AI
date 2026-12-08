import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/core/engine.js';
import {koreanLexicon,koreanFind,koreanWith} from '../src/modules/korean-lexicon.js';
const check=(engine,input,rule)=>{const r=engine.respond(input);assert.equal(r.rule,rule,input);assert.ok(r.text.length);return r;};
test('Korean conversation: every food and hobby lexical alias composes with multiple endings',()=>{
 for(const kind of ['food','hobby'])for(const alias of Object.keys(koreanLexicon[kind])){
  for(const suffix of ['좋아해','좋아합니다','좋아해요'])assert.equal(new Engine().respond(`저는 ${koreanWith(alias,['을','를'])} ${suffix}`).rule,`korean.preference-${kind}`,alias);
  if(kind==='food')assert.equal(new Engine().respond(`저는 점심에 ${koreanWith(alias,['을','를'])} 먹었어요`).rule,'korean.food-report',alias);
 }
});
test('Korean particles and safe lexical lookup',()=>{assert.equal(koreanWith('골프',['을','를']),'골프를');assert.equal(koreanWith('음악',['을','를']),'음악을');assert.equal(koreanFind('food','김밥을'),'김밥');assert.equal(koreanFind('food','constructor'),null);});
test('meal dialogue supports negative and positive answers and flavor',()=>{const e=new Engine();check(e,'너는 점심 먹었어?','korean.meal-question');check(e,'아니','korean.meal-no');assert.match(check(e,'김치찌개','korean.context-slot').text,/김치찌개/);check(e,'밥 먹었어?','smalltalk.meal');check(e,'응','korean.meal-yes');check(e,'김밥','korean.context-slot');check(e,'맛있었어','korean.taste-positive');});
test('hobby dialogue supports followups and spoken variants',()=>{const e=new Engine();check(e,'너는 취미가 뭐야?','korean.hobby-question');assert.match(check(e,'골프예요','korean.context-slot').text,/골프/);check(e,'매주 해','korean.frequency');check(e,'저는 독서를 좋아합니다','korean.preference-hobby');check(e,'가끔','korean.frequency');check(e,'내 취미는 골프야','korean.hobby-report');});
test('weather responses never invent live weather',()=>{const e=new Engine();assert.match(check(e,'오늘 날씨 어때?','korean.weather-question').text,/실시간 날씨 데이터에는 연결되어 있지/);check(e,'비가 와','korean.weather-rain');check(e,'오늘 날씨 좋아','korean.weather-good');check(e,'너무 추워','korean.weather-cold');});
test('everyday activities and common needs',()=>{const e=new Engine();for(const [q,r] of [['나 지금 배고파','hunger'],['목이 말라요','thirst'],['오늘 점심 뭐 먹을까?','choice-food'],['나 오늘 회사에서 일했어','place-activity'],['내일 운동할 거야','activity-report'],['지금 집에 있어','place-report'],['오늘 일 많았어','work-hard'],['너무 졸려','sleepy'],['나 너무 심심해','bored'],['오늘 너무 피곤해','tired'],['한국말 할 수 있어?','capability'],['우리 친구하자','friend']])check(e,q,'korean.'+r);});
test('device time and date clearly labeled',()=>{const e=new Engine();assert.match(check(e,'지금 몇 시야?','korean.time-question').text,/기기.*시각/);assert.match(check(e,'오늘 무슨 요일이야?','korean.date-question').text,/기기.*날짜/);});
test('question/report distinction and no false first-person attribution',()=>{const e=new Engine();check(e,'너는 골프 좋아해?','korean.ask-preference-hobby');check(e,'골프 좋아해?','korean.ask-preference-hobby');check(e,'나는 골프 좋아해','korean.preference-hobby');assert.equal(e.respond('골프를 좋아하는 사람이 얼마나 많아?').unknown,true);});
test('context resets and technical queries are not intercepted',()=>{const e=new Engine();check(e,'너는 취미가 뭐야?','korean.hobby-question');check(e,'LLM이 뭐야?','knowledge.lookup');assert.equal(e.respond('가끔').unknown,true);assert.equal(e.respond('서울 현재 날씨 알려줘').unknown,true);assert.equal(e.respond('내일 삼성전자 주가 어때?').unknown,true);assert.equal(e.respond('골프 좋아해, 그런데 오늘 주가는?').unknown,true);check(e,'(12+8)*3','math.arithmetic');check(e,'고래는 동물인가?','logic.is-a');});
test('a new engine has no conversational context',()=>{const e=new Engine();check(e,'너는 취미가 뭐야?','korean.hobby-question');assert.equal(new Engine().respond('골프').unknown,true);});
