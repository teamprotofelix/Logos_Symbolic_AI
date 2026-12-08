import {result} from '../core/text.js';
export function calculate(expression){
 const s=expression.replace(/\s+/g,'').replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
 if(s.length>160 || !/^[0-9.+\-*/()%]+$/.test(s))throw Error('지원하지 않는 수식');
 const tokens=s.match(/\d+(?:\.\d*)?|\.\d+|[+\-*/()%]/g)||[];
 if(tokens.join('')!==s)throw Error('잘못된 수식');
 let i=0; const trace=[];
 function atom(depth){if(depth>40)throw Error('수식이 너무 복잡합니다');const x=tokens[i++];if(x==='+'||x==='-'){const a=atom(depth+1);return x==='-'?-a:a;}if(x==='('){const v=expr(0,depth+1);if(tokens[i++]!==')')throw Error('닫는 괄호가 필요합니다');return v;}if(x!==undefined&&/^\d|^\./.test(x))return Number(x);throw Error('숫자가 필요합니다');}
 const precedence={'+':1,'-':1,'*':2,'/':2,'%':2};
 function expr(min=0,depth=0){let a=atom(depth);while(i<tokens.length && (precedence[tokens[i]]||0)>min){const op=tokens[i++],b=expr(precedence[op],depth+1),before=a;if((op==='/'||op==='%')&&b===0)throw Error('0으로 나눌 수 없습니다');a=op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:op==='/'?a/b:a%b;if(!Number.isFinite(a))throw Error('유한한 결과 범위를 초과했습니다');trace.push(`${before} ${op} ${b} = ${a}`);}return a;}
 const value=expr();if(i!==tokens.length)throw Error('수식 형식이 올바르지 않습니다');return {value,trace};
}
export function mathRule(input){const s=input.trim().replace(/^(?:계산해줘|계산|calculate)\s*[:：]?\s*/i,'').replace(/\s*(?:계산해\s*줘|계산해|는 얼마야|얼마야|=|\?)\s*$/,'');if(!/^[\d.()+\-*/%×÷−\s]+$/.test(s)||!/[\d]/.test(s))return null;
 try{const {value,trace}=calculate(s);return result(`계산 결과: ${Number(value.toPrecision(14))}\n\n연산자 우선순위와 괄호를 적용했습니다. %는 나머지 연산입니다.`, 'math.arithmetic',trace.length?trace:[`숫자: ${value}`],{module:'math',confidence:'derived'});}catch(e){return result(`계산할 수 없습니다: ${e.message}`, 'math.invalid',[e.message],{module:'math',confidence:'unknown'});}}
