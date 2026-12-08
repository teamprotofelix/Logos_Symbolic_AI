import {result} from '../core/text.js';
export const facts = [ ['고래','포유류'],['돌고래','포유류'],['사람','포유류'],['고양이','포유류'],['개','포유류'],['포유류','척추동물'],['참새','조류'],['펭귄','조류'],['조류','척추동물'],['상어','어류'],['어류','척추동물'],['척추동물','동물'],['동물','생물'],['장미','식물'],['식물','생물'],['정사각형','직사각형'],['직사각형','사각형'],['사각형','다각형'] ];
export function pathBetween(a,b,edges=facts){
 const q=[[a]], seen=new Set([a]);
 while(q.length){const p=q.shift(), last=p.at(-1); if(last===b)return p; for(const [x,y] of edges){if(x===last&&!seen.has(y)){seen.add(y);q.push([...p,y]);}}}return null;
}
export function logicRule(input){
 const t=input.trim().replace(/[?.!？。]+$/,'');
 const nodes=new Set(facts.flat());
 const m=t.match(/^(.+?)(?:은|는|이|가)\s+(.+?)(?:인가요|인가|이니|니|입니까|이야|야|맞아)$/);
 let a,b;if(m){a=m[1].trim();b=m[2].trim();}else{for(const node of [...nodes].sort((x,y)=>y.length-x.length)){if(!t.startsWith(node))continue;const rest=t.slice(node.length).match(/^(?:은|는|이|가)\s*(.+?)(?:인가요|인가|이니|니|입니까|이야|야|맞아)$/);if(rest){a=node;b=rest[1].trim();break;}}}if(!a||!b)return null;
 if(!nodes.has(a)&&!nodes.has(b))return null;
 const p=pathBetween(a,b);
 if(p)return result(`네. ${a} → ${b}의 분류 관계가 성립합니다.\n\n${p.join(' → ')}\n\n등록된 분류 규칙의 ${p.length-1}개 연결을 이용했습니다.`, 'logic.is-a', p.slice(1).map((v,i)=>`${p[i]} → ${v}`),{module:'logic',confidence:'derived'});
 return result(`현재 지식 그래프에는 ${a}에서 ${b}(으)로 이어지는 분류 경로가 없습니다. 이것은 거짓이라는 증명이 아니라 지식이 부족하다는 뜻입니다.`, 'logic.unknown', ['분류 경로 탐색','경로 없음 · 열린 세계 가정'],{module:'logic',confidence:'unknown',unknown:true,proposal:input});
}
