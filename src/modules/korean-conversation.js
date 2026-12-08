import {compact,result} from '../core/text.js';
import {koreanFind,koreanWith} from './korean-lexicon.js';
// Ordered, anchored patterns. The grammar works on compact Korean text, not arbitrary substring matches.
// Each rule yields a typed intent, optional lexical slots and a deterministic response.
const reply=(id,text,trace,followup)=>result(text,'korean.'+id,trace,{module:'korean',confidence:'rule',...(followup?{followup}:{})});
const yes=/^(?:응|네|예|그래|맞아|맞아요|그렇지|그렇습니다|좋아|좋아요)$/;
const no=/^(?:아니|아니요|아직|아직이야|아직요|별로|아니야|아니에요)$/;
const direct=[
 ['hunger',/^(?:나(?:는|도)?|저(?:는|도)?)?(?:지금|너무|좀|조금)?(?:배고파(?:요)?|배가고파(?:요)?|배고프다|배가고픕니다|배고픈데)$/,'배가 고프시군요. 식사할 시간이 되셨나요?','ko.meal'],
 ['thirst',/^(?:나(?:는|도)?|저(?:는|도)?)?(?:지금|너무|좀)?(?:목말라(?:요)?|목이말라(?:요)?|목마르다|목이마릅니다)$/,'목이 마르시군요. 물 한 잔 어떠세요?','ko.offer'],
 ['meal-question',/^(?:너(?:는|도)?|로고스(?:는|야)?)?(?:아침|점심|저녁|밥|식사)(?:은|는|을|를)?(?:먹었(?:어|니|어요|나요|습니까)|했(?:어|니|어요|나요)|드셨어요)$/,'저는 식사를 하지 않는 프로그램이에요. 사용자님은 식사하셨어요?','ko.meal'],
 ['meal-done',/^(?:나(?:는|도)?|저(?:는|도)?)?(?:방금|이미|아까|오늘)?(?:밥|아침|점심|저녁|식사)(?:은|는|을|를)?(?:먹었(?:어|어요|습니다)|했(?:어|어요|습니다))$/,'식사하셨군요. 무엇을 드셨어요?','ko.food'],
 ['meal-not',/^(?:나(?:는|도)?|저(?:는|도)?)?아직(?:밥|아침|점심|저녁|식사)(?:은|는|을|를)?(?:안먹었(?:어|어요|습니다)|못먹었(?:어|어요)|안했(?:어|어요))$/,'아직 식사 전이군요. 무엇을 드시고 싶으세요?','ko.food-want'],
 ['hello-checkin',/^(?:안녕(?:하세요)?|반가워(?:요)?)(?:로고스(?:야)?|너)?(?:잘지냈어(?:요)?|잘지내(?:요)?|어떻게지내(?:요)?)$/,'안녕하세요! 대화할 준비가 되어 있어요. 오늘 하루는 어떠셨어요?','day'],
 ['hobby-question',/^(?:너(?:는|의)?|로고스(?:는|의)?)?(?:취미(?:가|는)?(?:뭐야|뭐예요|무엇인가요|뭔데|있어)|뭐(?:를)?좋아해(?:요)?|무슨일을좋아해(?:요)?)$/,'저는 개인적인 취미가 없지만, 지식과 논리 이야기를 나눌 수 있어요. 사용자님의 취미는 무엇인가요?','ko.hobby'],
 ['weather-question',/^(?:오늘|지금|내일)?날씨(?:가|는)?(?:어때(?:요)?|어떤가요|어떻습니까)$/,'실시간 날씨 데이터에는 연결되어 있지 않아요. 지금 계신 곳의 날씨는 어떤가요?','ko.weather'],
 ['weather-warm',/^(?:오늘|지금|밖에|날씨가)?(?:너무|정말|좀|많이)?(?:더워(?:요)?|덥다|덥네요|따뜻해(?:요)?|따뜻하다)$/,'기온이 따뜻하거나 높은가 보네요. 실내에 계세요, 아니면 밖에 계세요?','ko.location'],
 ['weather-cold',/^(?:오늘|지금|밖에|날씨가)?(?:너무|정말|좀|많이)?(?:추워(?:요)?|춥다|춥네요|쌀쌀해(?:요)?|쌀쌀하네(?:요)?)$/,'날씨가 쌀쌀하군요. 따뜻하게 입고 계신가요?','ko.offer'],
 ['weather-rain',/^(?:오늘|지금|밖에)?비(?:가)?(?:와(?:요)?|온다|오네요|내려(?:요)?)$/,'비가 오는군요. 밖에 나갈 일이 있다면 우산을 챙기세요.'],
 ['weather-snow',/^(?:오늘|지금|밖에)?눈(?:이)?(?:와(?:요)?|온다|오네요|내려(?:요)?)$/,'눈이 오는군요. 길이 미끄러울 수 있으니 조심하세요.'],
 ['weather-good',/^(?:오늘|지금)?날씨(?:가|는)?(?:너무|정말|참)?(?:좋아(?:요)?|좋네요|맑아(?:요)?|맑네요|화창해(?:요)?)$/,'날씨가 좋군요. 산책 같은 활동을 계획하고 계신가요?','ko.plan'],
 ['tired',/^(?:나(?:는|도)?|저(?:는|도)?)?(?:오늘|지금|요즘)?(?:너무|정말|많이|조금|좀)?(?:피곤해(?:요)?|피곤하다|지쳤어(?:요)?|힘들어(?:요)?|기운이없어(?:요)?)$/,'오늘 많이 힘드셨나 봐요. 무슨 일이 있었나요?','ko.feeling'],
 ['happy',/^(?:나(?:는|도)?|저(?:는|도)?)?(?:오늘|지금|요즘)?(?:너무|정말|많이|아주)?(?:기분(?:이)?좋아(?:요)?|행복해(?:요)?|기뻐(?:요)?|신나(?:요)?|즐거워(?:요)?)$/,'기분 좋은 일이 있었군요! 어떤 일이 있었나요?','ko.feeling'],
 ['bored',/^(?:나(?:는|도)?|저(?:는|도)?)?(?:오늘|지금|너무|좀)?(?:심심해(?:요)?|심심하다|할일이없어(?:요)?|지루해(?:요)?)$/,'심심하신가 봐요. 영화, 음악, 게임, 산책 중 관심 있는 것이 있나요?','ko.hobby'],
 ['sleepy',/^(?:나(?:는|도)?|저(?:는|도)?)?(?:지금|너무|좀)?(?:졸려(?:요)?|졸리다|잠이와(?:요)?|자고싶어(?:요)?)$/,'졸리시군요. 여유가 있다면 잠시 쉬어도 좋겠어요.'],
 ['plan-question',/^(?:너(?:는|도)?)?(?:오늘|내일|주말에?|이번주말에?)(?:뭐(?:할거야|할거예요|해|해요)|무슨계획(?:이|은)?있어(?:요)?|계획(?:이|은)?뭐야)$/,'저는 따로 일정을 갖고 있지 않아요. 사용자님은 어떤 계획이 있으세요?','ko.plan'],
 ['time-question',/^(?:지금)?(?:몇시(?:야|예요|인가요)|시간이몇시야)$/,'기기에서 읽은 현재 시각은 {CLOCK}입니다. 기기의 시계와 시간대를 기준으로 합니다.'],
 ['date-question',/^(?:오늘)?(?:며칠(?:이야|이에요|인가요)|몇월며칠(?:이야|이에요)?|무슨요일(?:이야|이에요|인가요)|요일이뭐야)$/,'기기에서 읽은 오늘 날짜는 {DATE}입니다. 기기의 시간대를 기준으로 합니다.'],
 ['choice-food',/^(?:뭐(?:를)?먹을까(?:요)?|뭐먹지|메뉴추천해줘|뭘먹으면좋을까|(?:오늘)?(?:아침|점심|저녁)뭐먹을까(?:요)?)$/,'간단한 식사라면 김밥이나 비빔밥, 따뜻한 음식이라면 국이나 찌개도 괜찮겠어요. 어떤 음식이 당기세요?','ko.food-want'],
 ['work-hard',/^(?:오늘|요즘)?(?:일(?:이|은)?|업무(?:가|는)?|회사일(?:이|은)?)(?:너무|정말|좀)?(?:많아(?:요)?|힘들어(?:요)?|바빠(?:요)?|많았어(?:요)?)$/,'일 때문에 바쁘시군요. 잠깐이라도 쉴 시간이 있으면 좋겠어요.'],
 ['work-done',/^(?:오늘|방금|이제)?(?:퇴근|출근)(?:했어(?:요)?|했습니다|하는중이야|하고있어(?:요)?)$/,'일상 일정을 알려주셨군요. 오늘 하루는 어떠세요?','day'],
 ['good-event',/^(?:오늘|방금)?좋은일(?:이)?(?:있었어(?:요)?|생겼어(?:요)?|있어(?:요)?)$/,'좋은 일이 있었군요! 어떤 일이었나요?','ko.feeling'],
 ['rest',/^(?:나(?:는|도)?|저(?:는|도)?)?(?:오늘|지금|좀)?(?:쉬고싶어(?:요)?|휴식하고싶어(?:요)?|쉴래(?:요)?)$/,'잠시 쉬고 싶으시군요. 여유를 갖고 편하게 보내세요.'],
 ['friend',/^(?:친구가되고싶어(?:요)?|친구할래(?:요)?|우리친구하자|나랑친구할래|친구가되어줘)$/,'좋아요. 대화 상대가 되어 드릴게요. 어떤 이야기를 나누고 싶으세요?'],
 ['chat',/^(?:같이|나랑)?(?:이야기하자|얘기하자|대화하자|수다떨자|말좀하자|일상대화하자|한국어로대화하자)$/,'좋아요! 오늘 하루는 어떠셨어요?','day'],
 ['humor',/^(?:농담해줘|재미있는이야기해줘|웃긴이야기해줘|아재개그해줘)$/,'컴퓨터가 추울 때는 무엇을 할까요? 창문(Windows)을 닫습니다!'],
 ['food-question',/^(?:너(?:는|도)?|로고스(?:는|야)?)?(?:좋아하는음식(?:이|은)?(?:뭐야|뭐예요|있어)|무슨음식좋아해(?:요)?)$/,'저는 음식을 맛볼 수 없지만 음식 이야기는 할 수 있어요. 어떤 음식을 좋아하세요?','ko.preference-food'],
 ['location-question',/^(?:너(?:는|도)?|로고스(?:는|야)?)?(?:어디(?:에)?있어(?:요)?|어디살아(?:요)?|어디에살고있어(?:요)?)$/,'저는 지금 이 웹 브라우저에서 실행되는 프로그램이에요. 사용자님은 어디에 계세요?','ko.location'],
 ['capability',/^(?:한국어(?:를)?(?:할수있어|알아|잘해)|한국말(?:을)?할수있어|한국어로말해줘)(?:요)?$/,'네, 한국어로 인사와 기본적인 생활 회화를 나눌 수 있어요. 아직 등록되지 않은 표현도 있습니다.']
];
function slotReply(id,kind,raw,format,followup){const value=koreanFind(kind,raw);return value?reply(id,format(value),[`문장 구조: ${id}`,`어휘 슬롯(${kind}): ${value}`],followup):null;}
export function koreanConversationRule(input,ctx,contextOnly=false){
 const key=compact(input);if(!key||key.length>160)return null;
 const prev=ctx.lastResult?.followup;
 // Context can fill only a recognized slot; unrelated questions fall through.
 if(prev==='ko.meal' || (ctx.lastResult?.rule==='smalltalk.meal')){
  if(yes.test(key)||/^(?:먹었어(?:요)?|먹었습니다|했어(?:요)?)$/.test(key))return reply('meal-yes','식사하셨군요! 무엇을 드셨어요?',['직전 질문: 식사 여부','긍정 응답'],'ko.food');
  if(no.test(key)||/^(?:안먹었어(?:요)?|못먹었어(?:요)?)$/.test(key))return reply('meal-no','아직 식사 전이군요. 무엇을 드시고 싶으세요?',['직전 질문: 식사 여부','부정 응답'],'ko.food-want');
 }
 if(prev==='ko.offer'&&(yes.test(key)||no.test(key)))return reply('offer-reply',yes.test(key)?'좋아요. 편하게 챙기세요.':'알겠습니다. 편한 대로 하세요.',['직전 제안','긍정/부정 응답']);
 if(['ko.food','ko.food-want','ko.preference-food','ko.hobby','ko.location','ko.plan'].includes(prev)){
  const kind=({'ko.food':'food','ko.food-want':'food','ko.preference-food':'food','ko.hobby':'hobby','ko.location':'place','ko.plan':'activity'})[prev];
  const raw=key.replace(/(?:이야|이에요|예요|입니다|요)$/,'');const value=koreanFind(kind,raw);
  if(value){const text=prev==='ko.food'?`${koreanWith(value,['을','를'])} 드셨군요. 맛있었나요?`:prev==='ko.food-want'?`${value} 좋지요. 맛있는 식사 하세요.`:prev==='ko.preference-food'?`${koreanWith(value,['을','를'])} 좋아하시는군요.`:prev==='ko.hobby'?`${koreanWith(value,['을','를'])} 즐기시는군요. 자주 하세요?`:prev==='ko.location'?`${value}에 계시는군요.`:`${value} 계획이군요. 즐거운 시간 보내세요.`;return reply('context-slot',text,[`직전 질문: ${prev}`,`어휘 슬롯(${kind}): ${value}`],prev==='ko.food'?'ko.taste':prev==='ko.hobby'?'ko.frequency':undefined);}
 }
 if(prev==='ko.taste'){if(yes.test(key)||/^(?:맛있었어(?:요)?|맛있어(?:요)?|맛있더라)$/.test(key))return reply('taste-positive','맛있는 식사였다니 좋네요.',['직전 질문: 맛','긍정 응답']);if(no.test(key)||/^(?:맛없었어(?:요)?|별로였어(?:요)?)$/.test(key))return reply('taste-negative','입맛에 맞지 않았군요. 다음에는 더 맛있는 식사를 하시길 바라요.',['직전 질문: 맛','부정 응답']);}
 if(prev==='ko.frequency'&&(yes.test(key)||no.test(key)||/^(?:매일|매주|자주|가끔|일주일에한번|일주일에두번|주말마다)(?:해(?:요)?)?$/.test(key)))return reply('frequency',`그렇군요. 여유가 될 때 즐기시면 좋겠어요.`,['직전 질문: 활동 빈도','빈도 또는 긍정/부정 응답']);
 if(prev==='ko.weather'&&/^(?:맑아(?:요)?|흐려(?:요)?|좋아(?:요)?|별로야|비와(?:요)?|눈와(?:요)?)$/.test(key))return reply('weather-report','날씨를 알려주셔서 고마워요. 오늘도 편안하게 보내세요.',['직전 질문: 날씨','사용자 보고']);
 if(prev==='ko.feeling'&&/^(?:그냥|별일없어(?:요)?|모르겠어(?:요)?|괜찮아(?:요)?)$/.test(key))return reply('feeling-reply','그렇군요. 편한 만큼만 이야기하셔도 괜찮아요.',['직전 질문: 감정','짧은 응답']);
 if(contextOnly)return null;
 // Exact smalltalk rules have already been tried by the registry.
 for(const [id,pattern,text,followup] of direct){if(pattern.test(key)){if(id==='meal-question'&&!/[?？]$/.test(input.trim())&&!/^(?:너|로고스)/.test(key)&&!/(?:니|나요|습니까|드셨어요)$/.test(key))continue;let answer=text;if(id==='time-question'||id==='date-question'){const now=new Date();answer=answer.replace('{CLOCK}',now.toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})).replace('{DATE}',now.toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'}));}return reply(id,answer,[`문장 구조: ${id}`,...(id.endsWith('-question')&&['time-question','date-question'].includes(id)?['데이터: 기기 시계']:[])],followup);}}
 let m,r;
 // A question about the robot's preferences is not a report about the user.
 m=key.match(/^(?:너(?:는|도)?|로고스(?:는|야)?)(.+?)(?:좋아해(?:요)?|좋아하니|좋아하나요)$/);
 if(!m&&/[?？]$/.test(input.trim()))m=key.match(/^(.+?)(?:좋아해(?:요)?|좋아하니|좋아하나요)$/);
 if(m){for(const kind of ['hobby','food'])if((r=slotReply('ask-preference-'+kind,kind,m[1],v=>`저는 개인적인 취향은 없지만 ${v}에 관해 대화할 수 있어요. 사용자님은 좋아하세요?`,'ko.offer')))return r;}
 // Do not reinterpret unhandled explicit questions as first-person reports.
 if(/[?？]$/.test(input.trim()))return null;
 m=key.match(/^(?:나는|난|나|저는|전|저)?(?:오늘|어제|지금)?(.+?)에서(.+?)(?:했어(?:요)?|했습니다|하고있어(?:요)?)$/);
 if(m){const place=koreanFind('place',m[1]),activity=koreanFind('activity',m[2]);if(place&&activity)return reply('place-activity',`${place}에서 ${koreanWith(activity,['을','를'])} ${/하고있어/.test(key)?'하고 계시는군요':'하셨군요'}. 어떠세요?`,[`장소: ${place}`,`활동: ${activity}`],'day');}
 m=key.match(/^(?:나는|난|나|저는|전|저|나도|저도)?(?:오늘|방금|아까|어제)?(?:아침에|점심에|저녁에)?(.+?)(?:먹었어(?:요)?|먹었습니다|먹었지|먹는중이야|먹고있어(?:요)?)$/);if(m&&(r=slotReply('food-report','food',m[1],v=>`${koreanWith(v,['을','를'])} ${/먹는중|먹고있어/.test(key)?'드시고 계시는군요':'드셨군요'}. 맛은 어때요?`,'ko.taste')))return r;
 m=key.match(/^(?:나는|난|나|저는|전|저|나도|저도)?(?:지금|오늘)?(.+?)(?:먹고싶어(?:요)?|먹을래(?:요)?|먹을거야|먹을거예요)$/);if(m&&(r=slotReply('food-want','food',m[1],v=>`${koreanWith(v,['을','를'])} 드시고 싶으시군요. 맛있게 드세요.`)))return r;
 m=key.match(/^(?:나는|난|나|저는|전|저|나도|저도)?(?:정말|아주|너무)?(.+?)(?:좋아해(?:요)?|좋아합니다|좋아한다|즐겨(?:요)?)$/);if(m){for(const kind of ['hobby','food'])if((r=slotReply('preference-'+kind,kind,m[1],v=>`${koreanWith(v,['을','를'])} 좋아하시는군요. ${kind==='hobby'?'자주 즐기세요?':'언제 주로 드세요?'}`,kind==='hobby'?'ko.frequency':undefined)))return r;}
 m=key.match(/^(?:내|제)?취미(?:는|가)?(.+?)(?:이야|이에요|예요|입니다|야)$/);if(m&&(r=slotReply('hobby-report','hobby',m[1],v=>`${koreanWith(v,['을','를'])} 취미로 즐기시는군요. 자주 하세요?`,'ko.frequency')))return r;
 m=key.match(/^(?:나는|난|나|저는|전|저|나도|저도)?(?:지금|오늘|방금|아까|내일|주말에)?(.+?)(?:에|에서)(?:있어(?:요)?|있습니다|가는중이야|가고있어(?:요)?|갈거야|갈거예요|갔어(?:요)?|왔어(?:요)?)$/);if(m&&(r=slotReply('place-report','place',m[1],v=>`${v}에 관한 이야기를 해 주셨군요. 무엇을 하실 예정인가요?`,'ko.plan')))return r;
 m=key.match(/^(?:나는|난|나|저는|전|저)?(오늘|내일|주말에|이번주말에|지금|어제|방금)?(.+?)(?:을|를)?(?:할거야|할거예요|하려고해(?:요)?|할예정이야|하고싶어(?:요)?|하고있어(?:요)?|했어(?:요)?|했습니다|해(?:요)?)$/);if(m&&(r=slotReply('activity-report','activity',m[2],v=>`${m[1]==='어제'||m[1]==='방금'?'하신 활동': '말씀하신 활동'}은 ${koreanWith(v,['이',''])}군요. ${/했어|했습니다/.test(key)?'어떠셨어요?':'좋은 시간 보내세요.'}`,/했어|했습니다/.test(key)?'day':undefined)))return r;
 return null;
}
