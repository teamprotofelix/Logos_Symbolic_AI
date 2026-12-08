import {vocabA} from '../data/korean-vocab-a.js';
import {vocabB} from '../data/korean-vocab-b.js';
import {vocabC} from '../data/korean-vocab-c.js';
import {result} from '../core/text.js';
// One record per written headword, not per sense. POS is the selected source row's POS.
const index = new Map();
for (const [level,group] of [['A',vocabA],['B',vocabB],['C',vocabC]]) {
 for (const [pos,words] of Object.entries(group)) for (const word of words.split(' ')) {
  if(index.has(word)||! /^[가-힣]+$/.test(word)) throw Error('Invalid or duplicate vocabulary: '+word);
  index.set(word,Object.freeze({word,level,pos}));
 }
}
export const vocabularyEntries = Object.freeze([...index.values()]);
export const vocabularyCount = index.size;
export const vocabularyStats = Object.freeze(Object.fromEntries(['A','B','C'].map(level=>[level,vocabularyEntries.filter(e=>e.level===level).length])));
export function vocabularyLookup(word){return index.get(String(word??'').normalize('NFC').trim())||null;}
export function vocabularySearch(query,limit=30){const q=String(query??'').normalize('NFC').trim();if(!q)return [];return vocabularyEntries.filter(e=>e.word.includes(q)).sort((a,b)=>Number(b.word===q)-Number(a.word===q)||Number(b.word.startsWith(q))-Number(a.word.startsWith(q))||a.level.localeCompare(b.level)||a.word.localeCompare(b.word,'ko')).slice(0,Math.max(0,Math.min(100,Number(limit)||0)));}
const nominal=new Set(['명사','고유 명사','대명사','의존명사','수사']);
const particles=['에게서','한테서','으로부터','에서','에게','한테','까지','부터','으로','처럼','보다','하고','이랑','이라도','라도','만','도','은','는','이','가','을','를','에','로','와','과','의'];
function validParticle(word,particle){const final=(word.charCodeAt(word.length-1)-0xac00)%28; if(['은','이','을','과','이랑','이라도'].includes(particle))return final!==0;if(['는','가','를','와','라도'].includes(particle))return final===0;if(particle==='으로')return final!==0&&final!==8;if(particle==='로')return final===0||final===8;return true;}
// Conservative, non-generalized segmentation. Exact matches win; ambiguities are not resolved.
export function vocabularyAnalyze(input){const tokens=String(input??'').normalize('NFC').match(/[가-힣]+/g)||[];return tokens.slice(0,100).map(token=>{const exact=vocabularyLookup(token);if(exact)return {token,entry:exact,particle:null};for(const p of particles){if(token.length<=p.length||!token.endsWith(p))continue;const base=token.slice(0,-p.length),entry=vocabularyLookup(base);if(entry&&nominal.has(entry.pos)&&validParticle(base,p))return {token,entry,particle:p};}return {token,entry:null,particle:null};});}
// Definitions are separately authored, not extrapolated from POS or source guide words.
const definitions=Object.freeze({학교:'학생이 교육을 받는 기관이나 장소.',친구:'가깝게 지내며 정서적·사회적 관계를 맺는 사람.',사랑:'다른 존재를 소중하게 여기는 마음이나 태도.',행복:'만족감과 기쁨을 느끼는 상태.',약속:'앞으로 어떤 일을 하기로 서로 정하거나 다짐하는 것.',가족:'가족 관계를 이루는 사람들의 집단.',도서관:'자료를 모아 정리하고 열람 또는 대출을 제공하는 시설.',책상:'책을 읽거나 글을 쓰고 작업할 때 사용하는 가구.',커피:'커피나무의 씨앗을 볶아 만든 음료 또는 그 재료.',우산:'비나 눈을 피하기 위해 펴서 사용하는 도구.',산책:'휴식이나 기분 전환을 위해 가볍게 걷는 일.',요리:'재료를 손질하고 조리하여 음식을 만드는 일 또는 그 음식.',여행:'일상적으로 머무는 곳을 떠나 다른 장소를 방문하는 일.',운동:'건강이나 경기 등을 위해 몸을 움직이는 활동.',걱정:'앞으로 일어날 일이나 문제를 염려하는 마음.',용기:'어렵거나 두려운 상황에 맞서는 마음. (그릇이라는 다른 뜻도 있음.)',기억:'경험이나 정보를 보존하고 다시 떠올리는 일.',기쁨:'즐겁고 만족스러운 마음.',슬픔:'상실이나 불행 등으로 인해 마음이 아픈 감정.',시간:'사건의 순서와 지속을 나타내는 개념.',날씨:'어느 장소와 때의 대기 상태.',질문:'알고 싶은 것을 묻는 말이나 행위.',대답:'질문에 응하는 말이나 행위.',자유:'부당한 강제 없이 스스로 선택하고 행동할 수 있는 상태.',책임:'자신이 맡은 일이나 행동의 결과를 감당해야 하는 의무.',사과:'사과나무의 열매. 또는 자신의 잘못에 대해 용서를 구하는 일.',고양이:'고양잇과의 포유류로 흔히 반려동물로 기르는 동물.',강아지:'개의 새끼.',골프:'공을 채로 쳐서 정해진 구멍에 넣는 스포츠.',독서:'책을 읽는 활동.',공부:'지식이나 기술을 배우고 익히는 일.',먹다:'음식 등을 입으로 받아들여 삼키다.',마시다:'물이나 음료 등을 입으로 받아들여 삼키다.',걷다:'발을 번갈아 움직여 이동하다.',좋아하다:'어떤 사람이나 대상을 마음에 들어 하거나 즐기다.',기다리다:'어떤 사람이나 일이 오거나 일어나기를 바라며 시간을 보내다.',아름답다:'보거나 느끼기에 조화롭고 보기 좋다.',친절하다:'다른 사람을 다정하고 배려 깊게 대하다.',빠르다:'움직임이나 진행에 걸리는 시간이 짧다.',느리다:'움직임이나 진행에 걸리는 시간이 길다.'});
export const vocabularyDefinitionCount=Object.keys(definitions).length;
export function vocabularyDefinition(word){return Object.hasOwn(definitions,word)?definitions[word]:null;}
export function vocabularyRule(input){const s=String(input).normalize('NFC').trim().replace(/[?!？。！.]+$/g,'').trim();
 if(/^(?:한국어\s*)?(?:어휘|단어)(?:\s*(?:수|개수|통계|몇\s*개|몇개))(?:야|야요|예요|인가요|니|야|있어|입니까)?$/.test(s))return result(`한국어 표제어 ${vocabularyCount.toLocaleString('ko-KR')}개가 등록되어 있습니다. A ${vocabularyStats.A}개, B ${vocabularyStats.B}개, C ${vocabularyStats.C}개입니다. 뜻풀이가 별도 작성된 단어는 ${vocabularyDefinitionCount}개입니다.`, 'vocabulary.stats',['등록 표제어 집계','출처 학습 등급별 집계'],{module:'vocabulary',confidence:'rule'});
 let m=s.match(/^(?:어휘\s*검색|단어\s*검색)\s*[:：]\s*([가-힣]{1,30})$/);if(m){const rows=vocabularySearch(m[1],20);return result(rows.length?rows.map(e=>`${e.word} · ${e.pos} · ${e.level}`).join('\n'):'일치하는 표제어가 없습니다.','vocabulary.search',[`검색어: ${m[1]}`,`표시: ${rows.length}개`],{module:'vocabulary',confidence:'rule'});}
 m=s.match(/^어휘\s*분석\s*[:：]\s*(.{1,400})$/);if(m){const rows=vocabularyAnalyze(m[1]);return result(rows.length?rows.map(x=>x.entry?`${x.token} → ${x.entry.word} (${x.entry.pos}, ${x.entry.level})${x.particle?' + 조사 후보 '+x.particle:''}`:`${x.token} → 미분석`).join('\n'):'분석할 한글 어절이 없습니다.','vocabulary.analyze',['정확 일치 우선','제한적 조사 분리; 형태소 분석 전체 아님'],{module:'vocabulary',confidence:'rule'});}
 m=s.match(/^(?:단어|어휘)\s*[:：]\s*([가-힣]{1,30})$/)||s.match(/^([가-힣]{1,30}?)\s*(?:이라는\s*단어|이란\s*단어|라는\s*단어|의\s*뜻|뜻|의\s*의미|이란\s*무엇|란\s*무엇|이\s*뭐야|가\s*뭐야|은\s*뭐야|는\s*뭐야|이란|란)(?:\s*(?:뭐야|뭐예요|알아|알려줘|인가요|설명해줘))?$/);
 if(!m){
  // Generic noun preference, only for an explicit speaker and a supported narrow sentence form.
  const q=s.replace(/\s+/g,'');const pref=q.match(/^(나는|난|저는|전|너는|넌|당신은|로고스는)([가-힣]{1,30}?)(?:좋아해요|좋아합니다|좋아해|좋아하니|좋아하나요)$/);
  if(!pref)return null;
  const who=pref[1],raw=pref[2];const item=vocabularyAnalyze(raw)[0];
  if(!item?.entry||!['명사','고유 명사'].includes(item.entry.pos)||item.particle&&!['을','를'].includes(item.particle))return null;
  const w=item.entry.word, robot=['너는','넌','당신은','로고스는'].includes(who), question=/[?？]$/.test(String(input).trim())||/(?:하니|하나요)$/.test(q);
  if(!robot&&question)return null;
  if(robot&&!question)return null;
  return result(robot?`저는 개인적인 취향을 갖지 않지만, ‘${w}’에 관한 이야기를 나눌 수 있어요. 어떤 점이 좋으세요?`:`‘${w}’을(를) 좋아하시는군요. 어떤 점이 마음에 드세요?`.replace('을(를)',validParticle(w,'을')?'을':'를'),'vocabulary.preference',[`주체: ${robot?'AI':'사용자'}`,`명사 표제어: ${w}`,'범주를 추측하지 않는 일반 취향 규칙'],{module:'vocabulary',confidence:'rule'});
 }
 const e=vocabularyLookup(m[1]);if(!e)return null;const d=vocabularyDefinition(e.word);return result(`‘${e.word}’\n품사(대표): ${e.pos} · 학습 등급: ${e.level}\n${d||'표제어는 등록되어 있지만 뜻풀이는 아직 등록되지 않았습니다. 학습 제안으로 보완할 수 있어요.'}`,'vocabulary.lookup',[`표제어: ${e.word}`,`국립국어원 2003 학습용 어휘 목록`,d?'프로젝트 자체 뜻풀이':'뜻풀이 미등록'],{module:'vocabulary',confidence:'rule',...(!d?{unknown:true,proposal:`${e.word}의 뜻풀이 추가`}:{})});}
