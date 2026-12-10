import {result} from '../core/text.js';
import {classificationFacts,publicReasoningSnapshot} from '../data/reasoning-knowledge.js';
import {parseReasoningCommand,reasoningByAliases,reasoningSummary,reasoningPath,reasoningGeneration} from '../reasoning/query.js';
// Legacy callers retain the historical BFS API (including identity path), but
// chat conclusions are obtained only from the typed proof engine.
export const facts=classificationFacts;
export function pathBetween(a,b,edges=facts){
 const q=[[a]],seen=new Set([a]);while(q.length){const p=q.shift(),last=p.at(-1);if(last===b)return p;for(const [x,y] of edges){if(x===last&&!seen.has(y)){seen.add(y);q.push([...p,y]);}}}return null;
}
const nodes=new Set(facts.flat());
export function isExplicitReasoning(input){return /^논리\s*질의\s*[:：]/u.test(input);}
function naturalQuery(input){
 const t=input.trim().replace(/[?.!？。]+$/u,'');if(t.length>250||/[:：,;"'“”‘’|]/u.test(t))return null;
 // Only simple nominal questions. No nested clauses, quotation, guessing or
 // automatic conversion of user assertions into knowledge.
 const nom='[\\p{L}\\p{N}_.-]{1,120}',ending='(?:인가요|인가|이니|니|입니까|이야|야|[ \\t]*맞아)';
 let a,b,polarity='positive';
 for(const node of [...nodes].sort((x,y)=>y.length-x.length)){
  if(!t.startsWith(node))continue;const tail=t.slice(node.length);
  let m=tail.match(new RegExp('^(?:은|는|이|가)\\s*('+nom+')(?:이|가)\\s*아닌가(?:요)?$','u'));
  if(m){a=node;b=m[1];polarity='negative';break;}
  m=tail.match(new RegExp('^(?:은|는|이|가)\\s*('+nom+')'+ending+'$','u'));if(m){a=node;b=m[1];break;}
 }
 if(!a){const m=t.match(new RegExp('^('+nom+')(?:은|는|이|가)\\s+('+nom+')'+ending+'$','u'));if(m){a=m[1];b=m[2];}}
 if(!a||(!nodes.has(a)&&!nodes.has(b)))return null;
 return {subject:a,object:b,predicateId:'is_a',polarity};
}
export function logicQuery(input){return isExplicitReasoning(input)?parseReasoningCommand(input):naturalQuery(input);}
export function logicRule(input){
 const q=logicQuery(input);if(!q)return null;
 const r=q.error?{status:'unknown',reason:q.error,proof:null,proofVerified:false,candidates:[]}:reasoningByAliases(q);
 return logicResponse(input,q,r);
}
export function logicResponse(input,q,r){
 const explicit=isExplicitReasoning(input);
 const p=r.proof,status=r.status,positive=p?.positiveProof,negative=p?.negativeProof;
 const chosen=p?.query?.polarity==='negative'?(status==='supported'?negative:positive):(status==='supported'?positive:negative);
 const path=reasoningPath(chosen,publicReasoningSnapshot);
 const trace=[`판단: ${status}`,`증명 재실행: ${r.proofVerified?'verified':'유보'}`];
 if(path.length>1)trace.push(...path.slice(1).map((v,i)=>`${path[i]} → ${v}`));
 for(const side of [positive,negative])if(side){trace.push(...side.premiseIds.map(id=>'명제: '+id),...side.ruleIds.map(id=>'규칙: '+id),...side.evidenceIds.map(id=>'근거: '+id),...side.conflictPremiseIds.map(id=>'충돌 전제: '+id));}
 if(r.reason)trace.push(r.reason);
 let text=reasoningSummary(r,publicReasoningSnapshot);const generation=reasoningGeneration(r,publicReasoningSnapshot);
 if(generation&&!generation.fallback)text+='\n등록 지식의 분류 문장: '+generation.text;
 const rule=status==='supported'?'logic.is-a':status==='refuted'?'logic.refuted':status==='conflict'?'logic.conflict':q.error?'logic.invalid':'logic.unknown';
 return result(text,rule,trace,{module:'logic',confidence:status==='supported'||status==='refuted'?'derived':'unknown',reasoning:r,...(generation?{generation}:{}),...(status==='unknown'||status==='conflict'?{unknown:true,...(!explicit?{proposal:input}:{})}:{})});
}
