export const normalize = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[?!.,~…⋯。！？、，．～]/g,' ').replace(/\s+/g,' ').trim();
export const compact = s => normalize(s).replace(/\s/g,'');
export const result = (text, rule, trace=[], extra={}) => ({text,rule,trace,...extra});
export const exact = (s, choices) => choices.some(x => compact(s)===compact(x));

export function unknownResponse(input){return result('현재 등록된 코드와 지식만으로 이 질문에 정확히 답할 수 없습니다.\n\n질문을 핵심 개념 하나로 줄이거나 학습 제안을 남겨 주세요. 확인되지 않은 답을 생성하지 않습니다.','core.unknown',['대화·기억·계산·논리 규칙 검사','지식 별칭 일치 없음','미지원 질문으로 분류'],{module:'core',confidence:'unknown',unknown:true,proposal:input});}
