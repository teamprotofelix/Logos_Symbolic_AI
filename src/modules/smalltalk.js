import {compact,result} from '../core/text.js';
// Reviewed, bounded phrase groups. No substring fallback that swallows real questions.
const groups = [
 {id:'greeting', phrases:['안녕','안녕하세요','안녕하십니까','하이','헬로','hello','hi','hey','반가워','반갑습니다','반가워요','처음 뵙겠습니다','처음 만나서 반가워','만나서 반가워','만나서 반갑습니다','안녕 로고스','로고스 안녕','안녕 logos','로고스야 안녕','로고스 안녕하세요','안녕 로고스야'], answer:'안녕하세요{NAME}! 만나서 반갑습니다. 오늘은 어떤 이야기를 나눌까요?'},
 {id:'morning',phrases:['좋은 아침','좋은 아침이야','좋은 아침입니다','굿모닝','good morning','잘 잤어','잘 잤니','잘 잤어요'],answer:'좋은 아침입니다{NAME}! 저는 잠을 자지는 않지만, 언제든 대화할 준비가 되어 있습니다.'},
 {id:'evening',phrases:['좋은 저녁','좋은 저녁이야','좋은 저녁입니다','good evening','안녕 좋은 저녁'],answer:'좋은 저녁입니다{NAME}. 오늘 하루는 어떠셨나요?',followup:'day'},
 {id:'checkin',phrases:['잘 지내','잘 지내니','잘 지냈어','잘 지냈니','잘 지내요','잘 지내고 있어','어떻게 지내','요즘 어때','기분 어때','기분이 어때','오늘 기분 어때','괜찮아','안녕 잘 지내','안녕하세요 잘 지내세요','how are you','how are you doing'],answer:'대화 엔진은 응답할 준비가 되어 있습니다. 실제 감정을 느끼지는 않지만, 이야기를 나누고 싶습니다. {USER}은 오늘 어떠신가요?',followup:'day'},
 {id:'thanks',phrases:['고마워','고마워요','감사','감사해','감사해요','감사합니다','고맙다','고맙습니다','정말 고마워','정말 감사합니다','도움이 됐어','도움이 되었어','thanks','thank you','땡큐'],answer:'천만에요{NAME}. 도움이 되었다니 다행입니다. 언제든 다시 질문해 주세요.'},
 {id:'farewell',phrases:['잘 가','안녕히 가세요','안녕히 계세요','또 봐','나중에 봐','다음에 봐','내일 봐','이따 봐','바이','bye','goodbye','see you','see you later','수고했어','수고하세요'],answer:'다음에 또 만나요{NAME}. 좋은 시간 보내세요!'},
 {id:'goodnight',phrases:['잘 자','잘 자요','잘 자라','굿나잇','good night','나 이제 잘게','이제 자야겠다'],answer:'편안한 밤 보내세요{NAME}. 푹 쉬고 다음에 다시 이야기해요.'},
 {id:'apology',phrases:['미안','미안해','미안해요','죄송합니다','죄송해요','sorry'],answer:'괜찮습니다. 편하게 이야기해 주세요.'},
 {id:'praise',phrases:['잘했어','잘했어요','대단해','멋지다','멋져','똑똑하네','좋은 답변이야','최고야','good job'],answer:'감사합니다{NAME}. 앞으로도 코드와 테스트를 통해 더 나은 답변을 할 수 있도록 발전할 수 있습니다.'},
 {id:'availability',phrases:['있어','거기 있어','로고스야','뭐 해','뭐하고 있어','뭐하니','바빠','are you there'],answer:'여기 있습니다{NAME}. 입력을 기다리고 있었어요. 어떤 이야기를 할까요?'},
 {id:'positive',phrases:['오늘 기분 좋아','오늘 기분이 좋아','기분 좋아','좋은 하루였어','오늘 좋은 일이 있었어','행복해','기뻐'],answer:'좋은 일이 있었군요{NAME}! 무슨 일이 있었는지 이야기해 주실래요?'},
 {id:'negative',phrases:['오늘 힘들어','오늘 좀 힘들어','힘들어','피곤해','오늘 피곤해','슬퍼','기분이 안 좋아','기분 안 좋아','우울해'],answer:'오늘은 조금 힘든 시간이었군요. 괜찮다면 무슨 일이 있었는지 이야기해 주세요. 쉬어 가셔도 좋습니다.'},
 {id:'meal',phrases:['밥 먹었어','밥 먹었니','식사했어','점심 먹었어','저녁 먹었어'],answer:'저는 프로그램이라 식사를 하지는 않습니다. {USER}은 식사하셨나요?'},
 {id:'ack',phrases:['응','네','예','알겠어','알겠습니다','오케이','ok','okay','좋아'],answer:'좋습니다. 이어서 궁금한 것이 있으면 말씀해 주세요.'}
];
export const smalltalkGroups=groups;
const phraseIndex=new Map();
for(const g of groups)for(const p of g.phrases){const key=compact(p);if(phraseIndex.has(key))throw Error('Duplicate smalltalk phrase: '+p);phraseIndex.set(key,g);}
export function smalltalkRule(input,ctx){
 const key=compact(input);const name=ctx.memory['이름'];
 const fill=s=>s.replaceAll('{NAME}',name?`, ${name}님`:'').replaceAll('{USER}',name?`${name}님`:'사용자님');
 const reply=(text,id,phrase,followup)=>result(fill(text),`smalltalk.${id}`,[`표현 일치: ${phrase}`,`의도: ${id}`],{module:'smalltalk',confidence:'rule',...(followup?{followup}:{})});
 // A single turn of context; an unrelated question clears the invitation naturally.
 if(ctx.lastResult?.followup==='day'){
   if(['좋아','좋았어','좋아요','잘지내','잘지내요','괜찮아','괜찮아요','나도잘지내','잘지냈어','아주좋아'].includes(key))return reply('다행입니다{NAME}! 좋은 하루가 이어지길 바랍니다.','day-positive',input);
   if(['별로','별로야','그저그래','그냥그래','보통이야','그냥그래요'].includes(key))return reply('그런 날도 있지요. 편하게 대화를 나누고 싶다면 여기 있습니다.','day-neutral',input);
 }
 const g=phraseIndex.get(key);return g?reply(g.answer,g.id,input,g.followup):null;
}
