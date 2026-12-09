// Profiles encode grammatical-slot mappings shared by a group of predicates.
// Individual entries may narrow the profile with a lexical collocation below.
const profiles = [
 ['action','agent','theme',true,'먹다 마시다 읽다 사다 만들다 배우다 가르치다 쓰다 공부하다 요리하다 청소하다 씻다 입다 벗다 열다 닫다 자르다 접다 그리다 부르다 켜다 끄다 고치다 정리하다 치우다 옮기다 놓다 넣다 꺼내다 던지다 잡다 버리다 팔다 찾다 가져가다 가져오다 찍다 선택하다 준비하다 주문하다 연습하다 설명하다 말하다 묻다 대답하다 전하다 걸다'],
 ['action','agent',null,false,'자다 일어나다 웃다 울다 쉬다 놀다 운동하다 일하다 기다리다 앉다 서다 눕다 멈추다 시작하다 끝나다 춤추다 달리다 뛰다 노래하다'],
 ['motion','mover',null,false,'가다 오다 출발하다 도착하다 떠나다 돌아가다 돌아오다 이동하다 이사하다 내려가다 올라가다 들어가다 나오다 나가다 건너다 걷다'],
 ['transfer','provider','theme',true,'주다 건네다 제공하다 전달하다 선물하다 보내다'],
 ['receipt','recipient','theme',true,'받다 얻다 빌리다'],
 ['experience','experiencer','theme',false,'듣다 좋아하다 싫어하다 느끼다 기억하다 잊다 알다 모르다 생각하다 믿다 이해하다 바라다'],
 ['experience','experiencer',null,false,'슬퍼하다 기뻐하다 걱정하다 놀라다'],
 ['state','experiencer',null,false,'행복하다 피곤하다 슬프다 기쁘다 아프다 배고프다 무섭다 즐겁다'],
 ['state','theme',null,false,'좋다 나쁘다 크다 작다 많다 적다 춥다 덥다 있다 없다 아니다 이다'],
 ['action','participant','theme',false,'만나다'],
 ['perception',null,'theme',false,'보다']
];

export const predicateFrames = new Map();
for (const [type, subjectRole, objectRole, instruments, words] of profiles) {
 for (const lemma of words.split(' ')) {
  predicateFrames.set(lemma, Object.freeze({type, subjectRole, objectRole, instruments}));
 }
}

export const predicateCollocations = Object.freeze([
 {ruleId:'sem.collocation.walk', heads:['길','거리','산책로','도로','코스'], lemmas:['걷다','걸다'], prefer:'걷다'},
 {ruleId:'sem.collocation.call', heads:['전화'], lemmas:['걷다','걸다'], prefer:'걸다'},
 {ruleId:'sem.collocation.trip', heads:['여행','출장','산책','등산'], lemmas:['가다','갈다'], prefer:'가다'},
 {ruleId:'sem.collocation.visit', heads:['마중'], lemmas:['가다','갈다'], prefer:'가다'}
]);
