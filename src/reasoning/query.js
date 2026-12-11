import {resolveEntity,validateSnapshot} from './graph.js';
import {reasoningEntity} from './graph.js';
import {safeReasoningData,reasoningFields} from './schema.js';
import {generateSentence} from '../modules/korean-nlg.js';
import {prove,replayProof} from './proof.js';
import {publicReasoningSnapshot} from '../data/reasoning-knowledge.js';
const safeAlias=/^[\p{L}\p{N}_. -]{1,120}$/u;
export function reasoningByAliases(raw,snapshot=publicReasoningSnapshot,budget={}){
 let data;try{data=safeReasoningData(raw,{bytes:8192,items:32,depth:3});reasoningFields(data,['subject','object','predicateId'],['polarity','contextId','scope','at']);}catch{return {status:'unknown',reason:'invalid-query',proof:null,proofVerified:false,candidates:[]};}
 const {subject,object,predicateId,polarity='positive',contextId='public',scope='default',at=null}=data;
 if(typeof subject!=='string'||typeof object!=='string'||!safeAlias.test(subject)||!safeAlias.test(object))return {status:'unknown',reason:'invalid-alias',proof:null,proofVerified:false,candidates:[]};
 const checked=validateSnapshot(snapshot);if(!checked.ok)return {status:'unknown',reason:checked.error+', '+checked.error,proof:null,proofVerified:false,candidates:[]};snapshot=checked.snapshot;
 const a=resolveEntity(subject,snapshot),b=resolveEntity(object,snapshot);
 if(a.status!=='resolved'||b.status!=='resolved')return {status:'unknown',reason:[a,b].filter(v=>v.status!=='resolved').map(v=>v.reason).join(', '),proof:null,proofVerified:false,candidates:[...new Set([...a.candidates,...b.candidates])]};
 const proof=prove({predicateId,typedArguments:[a.entity.id,b.entity.id],polarity,contextId,scope,at},snapshot,budget);
 const replay=proof.complete?replayProof(proof,snapshot,proof.budgets?.limits):{ok:false,status:'incomplete',reason:proof.unresolved[0]};
 return {status:replay.ok?proof.status:'unknown',reason:replay.ok?proof.unresolved.join(', '):replay.reason,proof,proofVerified:replay.ok,replay,candidates:[]};
}
export function parseReasoningCommand(input){
 if(typeof input!=='string'||input.length>1200)return null;
 const prefix=/^논리\s*질의\s*[:：]/u;if(!prefix.test(input))return null;
 const fields=input.replace(prefix,'').split('|').map(s=>s.trim());if(fields.length!==3||!safeAlias.test(fields[0])||!safeAlias.test(fields[2]))return {error:'invalid-command'};
 const m=fields[1].match(/^(not\s+)?([a-z][a-z0-9_]{0,79})$/);if(!m)return {error:'invalid-predicate'};
 return {subject:fields[0],predicateId:m[2],object:fields[2],polarity:m[1]?'negative':'positive'};
}
export function reasoningLabel(snapshot,id){return reasoningEntity(snapshot,id)?.label??id;}
export function reasoningPath(side,snapshot){if(!side)return [];const direct=side.nodes.filter(n=>n.kind==='direct');if(!direct.length)return [];return [reasoningLabel(snapshot,direct[0].conclusion.typedArguments[0]),...direct.map(n=>reasoningLabel(snapshot,n.conclusion.typedArguments[1]))];}
export function reasoningStatement(q,snapshot){if(!q)return '질의 해석 유보';const [a,b]=q.typedArguments.map(id=>reasoningLabel(snapshot,id));return `${a} | ${q.polarity==='negative'?'not ':''}${q.predicateId} | ${b}`;}
export function reasoningSummary(r,snapshot){
 const p=r.proof,q=p?.query;
 if(!r.proofVerified||!q)return `판단 유보 (unknown) · ${r.reason||'검증된 증명 없음'}. 개인 사건은 사건 조회 명령을 사용하세요.`;
 const statement=reasoningStatement(q,snapshot),side=q.polarity==='negative'?p.negativeProof:p.positiveProof,opp=q.polarity==='negative'?p.positiveProof:p.negativeProof;
 if(r.status==='unknown')return `현재 지식 그래프에는 질의를 지지하거나 명시적으로 반박하는 증명이 없습니다. 이것은 거짓이라는 증명이 아니라 지식이 부족하다는 뜻입니다.\n${statement}`;
 if(r.status==='conflict')return `상충 (conflict): ${statement}\n동일 범위에 지지와 반박 증명이 모두 있습니다. 확정 표현을 유보합니다.`;
 const chosen=r.status==='supported'?side:opp,path=reasoningPath(chosen,snapshot);
 const caution=p.conflictDependent?'\n충돌 전제가 포함되어 확정 표현을 유보합니다.':'';
 if(r.status==='supported'&&q.predicateId==='is_a'&&q.polarity==='positive'&&!p.conflictDependent)return `네. ${path[0]} → ${path.at(-1)}의 분류 관계가 성립합니다.\n\n${path.join(' → ')}\n\n등록된 분류 규칙의 ${chosen.premiseIds.length}개 연결을 이용했습니다. (증명 재실행 검증 완료)`;
 return `${r.status==='supported'?'지지 (supported)':'반박 (refuted)'}: ${statement}\n등록된 근거에 한한 판단 · ${path.join(' → ')}${caution}`;
}

// NLG is optional and separate from logical verification. A class implication
// is rendered as an explicitly scoped classification statement, never a user report.
export function reasoningGeneration(r,snapshot){
 const p=r.proof,q=p?.query;if(!r.proofVerified||r.status!=='supported'||p.conflictDependent||q.contextId!=='public'||q.scope!=='default'||q.at!==null||q.polarity!=='positive'||q.predicateId!=='is_a')return null;
 const [a,b]=q.typedArguments.map(id=>reasoningLabel(snapshot,id));
 const plan={purpose:'statement',perspective:{speaker:'logos',addressee:'user'},subject:{lemma:a,referent:'third_party',particle:'은'},predicate:{lemma:'이다',complement:b},arguments:[],tense:'present',polarity:'positive',speechLevel:'formal',epistemicStatus:'curated',eventStatus:'example',provenance:'curated'};
 // Select the correct topic particle and allow only the round-trip verifier to
 // promote the generated wording; otherwise keep the structural template.
 const code=a.charCodeAt(a.length-1);plan.subject.particle=(code-0xac00)%28===0?'는':'은';
 try{const out=generateSentence(plan);const fallback=!out.ok||out.validation.status!=='verified';return {...out,sourceFrame:null,reasoningStatement:reasoningStatement(q,snapshot),fallback,...(fallback?{ok:false,text:'',unsupported:[...out.unsupported,'classification-nlg-unverified']}: {})};}catch{return null;}
}
