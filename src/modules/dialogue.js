import {result, exact, normalize} from '../core/text.js';
export function dialogueRule(input,ctx){const n=normalize(input);const r=(text,rule,trace=[])=>result(text,rule,trace,{module:'dialogue',confidence:'rule'});
 if(exact(n,['너는 누구야','너는 뭐야','자기소개','소개해줘','이름이 뭐야','넌 누구야','너는 어떻게 작동해','어떻게 학습해','어떻게 발전해','logos','로고스']))return r('저는 LOGOS-01, 코드 기반 기호주의 AI입니다. 외부 LLM API를 호출하지 않습니다. 입력을 분석하여 지식, 규칙, 계산 모듈을 선택합니다. 개발자가 GitHub PR로 코드를 추가하고 검증하면 공개 능력이 발전합니다. 현재 브라우저의 기억과 공개 지식은 분리되어 있습니다.','dialogue.identity',['정적 시스템 소개']);
 if(exact(n,['뭘 할 수 있어','무엇을 할 수 있어','도움말','help','사용법','기능']))return r('지원 기능: 한국어 생활 회화(식사, 취미, 날씨, 일상, 감정, 계획), 용어 설명, 관련 지식 이어 묻기, 산술 계산, 분류 관계 추론, 로컬 기억, 학습 제안.\n\n예: LLM이 뭐야? / 고래는 동물인가? / (12+8)*3 / 내 이름은 에온 / 내 이름이 뭐야? / 학습 제안: 양자 얽힘','dialogue.help');
 if(exact(n,['왜','왜 그래','근거','근거는','어떻게 알았어','추론 과정','근거 보여줘'])&&ctx.lastResult)return {...r(`직전 응답의 근거입니다.\n${ctx.lastResult.rule}\n${ctx.lastResult.trace.join('\n')||'명시적 대화 규칙'}`,'dialogue.explain',['직전 응답 기록 참조']),...(ctx.lastResult.reasoning?{reasoning:ctx.lastResult.reasoning}:{})};
 return null;
}
export function memoryRule(input,ctx){let m=input.match(/^내\s*이름은\s+(.{1,50}?)(?:이야|입니다|야)?[.!]?$/);if(m){ctx.memory['이름']=m[1].trim();return result(`이 브라우저에 이름을 ${ctx.memory['이름']}(으)로 기억했습니다. 공개 지식에는 반영되지 않습니다.`, 'memory.set',['로컬 기억: 이름'],{module:'memory',confidence:'rule'});}
 if(/^(?:내\s*이름이?\s*(?:뭐야|뭔가요|무엇이야)|내\s*이름\s*알아)[?？]?$/i.test(input))return result(ctx.memory['이름']?`기억된 이름은 ${ctx.memory['이름']}입니다.`:'아직 이름이 기억되어 있지 않습니다. “내 이름은 에온”처럼 알려주세요.','memory.get',['로컬 기억 조회'],{module:'memory',confidence:'rule'});
 m=input.match(/^기억\s*[:：]\s*([^=]{1,40})=(.{1,300})$/);if(m){const key=m[1].trim();if(!key||['__proto__','constructor','prototype'].includes(key))return null;if(!Object.hasOwn(ctx.memory,key)&&Object.keys(ctx.memory).length>=50)return result('기억 슬롯이 가득 찼습니다. 기억을 초기화해 주세요.','memory.limit',[],{module:'memory',confidence:'rule'});ctx.memory[key]=m[2].trim();return result(`로컬 기억에 “${key}” 항목을 저장했습니다.`, 'memory.set',[`키: ${key}`],{module:'memory',confidence:'rule'});}
 m=input.match(/^기억\s*조회\s*[:：]\s*(.{1,40})$/);if(m){const key=m[1].trim();return result(Object.hasOwn(ctx.memory,key)?`${key}: ${ctx.memory[key]}`:'해당 기억이 없습니다.','memory.get',['로컬 기억 조회'],{module:'memory',confidence:'rule'});}
 return null;}
