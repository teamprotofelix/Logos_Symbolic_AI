// Explicit, conservative generation inventory. The analysis vocabulary is not a generation whitelist.
export const generationLemmas=Object.freeze(('먹다 마시다 읽다 사다 만들다 배우다 가르치다 쓰다 공부하다 요리하다 청소하다 씻다 입다 벗다 열다 닫다 자르다 그리다 부르다 켜다 끄다 고치다 정리하다 놓다 넣다 잡다 찾다 준비하다 설명하다 말하다 묻다 대답하다 걸다 자다 일어나다 웃다 울다 쉬다 놀다 운동하다 일하다 기다리다 앉다 서다 달리다 뛰다 가다 오다 출발하다 도착하다 떠나다 돌아가다 돌아오다 이동하다 이사하다 들어가다 나오다 나가다 건너다 걷다 주다 건네다 제공하다 전달하다 선물하다 보내다 받다 얻다 빌리다 듣다 좋아하다 싫어하다 느끼다 알다 모르다 생각하다 이해하다 행복하다 피곤하다 슬프다 기쁘다 아프다 배고프다 무섭다 즐겁다 좋다 나쁘다 크다 작다 많다 적다 춥다 덥다 있다 없다 아니다 이다 만나다 보다 하다 돕다 짓다 살다 되다 하얗다 그렇다 빨갛다 싶다 않다 말다').split(' '));
export const generationSpeechLevels=Object.freeze(['casual','polite','formal','plain']);
export const generationPurposes=Object.freeze(['statement','question','command','acknowledgement']);
export const generationRoles=Object.freeze(['agent','experiencer','theme','participant','mover','provider','recipient','time','location','source','destination','instrument','companion','manner','reason','quantity','path','subject','topic','object']);
export const generationModals=Object.freeze(['desire','progress','ability','inability','obligation','prohibition','prospective']);
export const generationRules=Object.freeze({
 'nlg.plan.frame':'Frame adapter preserves source, scope and epistemic state',
 'nlg.plan.order':'Subject, time, source, destination, location, participant, object, manner, predicate',
 'nlg.plan.perspective':'Speaker-relative pronouns; no invented referents',
 'nlg.plan.focus':'Clause-local focus remains attached to its target',
 'nlg.plan.question':'WH binding replacement or a narrower theme question',
 'nlg.plan.scope':'Unsupported and uncertain scope is withheld',
 'nlg.particle.topic':'은/는', 'nlg.particle.subject':'이/가', 'nlg.particle.object':'을/를',
 'nlg.particle.companion':'과/와', 'nlg.particle.direction':'으로/로; ㄹ exception',
 'nlg.particle.location':'에/에서', 'nlg.particle.source':'에서/에게서',
 'nlg.particle.recipient':'에게/께', 'nlg.particle.focus':'만/도 and checked chain',
 'nlg.particle.pronoun':'내가/제가/네가', 'nlg.particle.zero':'time, quantity, manner',
 'nlg.particle.honorific':'께서', 'nlg.particle.copula':'이에요/예요',
 'nlg.verb.vowels':'Reviewed 아/어 candidate from shared morphology',
 'nlg.verb.irregular':'Reviewed shared exception or regular-final classification',
 'nlg.verb.present':'Speech-level-specific present ending', 'nlg.verb.past':'았/었 and ending',
 'nlg.verb.future':'(으)ㄹ + prospective construction', 'nlg.verb.honorific':'(으)시 and ㄹ deletion',
 'nlg.verb.question':'Interrogative ending', 'nlg.verb.ack':'Recognition ending 군요',
 'nlg.verb.copula':'Nominal predicate', 'nlg.verb.negative':'지 않다',
 'nlg.verb.desire':'고 싶다', 'nlg.verb.progress':'고 있다', 'nlg.verb.ability':'(으)ㄹ 수 있다/없다',
 'nlg.verb.obligation':'아/어야 하다', 'nlg.verb.prohibition':'지 말다',
 'nlg.verb.connective':'Restricted clause connective', 'nlg.validate.roundtrip':'Independent reanalysis of generated surface',
 'nlg.dialogue.clarify':'Bounded clarification of unresolved reading',
 'nlg.dialogue.unknown':'No unsupported knowledge claim'
});
