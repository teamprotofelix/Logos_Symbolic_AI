import {safeReasoningData,reasoningFields,reasoningLimits,reasoningSchemaVersion,canonicalReasoning,deepFreezeReasoning} from './schema.js';
import {validateSnapshot,normalizeReasoningQuery,reasoningDirect,reasoningOutgoing,reasoningMatches,reasoningProposition} from './graph.js';
import {reasoningCombine} from './rules.js';
export const defaultReasoningBudget=Object.freeze({maxDepth:8,maxNodes:500,maxAttempts:2000,maxMillis:150});
const hard=Object.freeze({maxDepth:16,maxNodes:2000,maxAttempts:10000,maxMillis:250});
const now=()=>globalThis.performance?.now()??Date.now();
class Stop extends Error{}
function budgetState(raw={},clock=now){
 const cfg=safeReasoningData(raw,{bytes:1024,items:32,depth:2});reasoningFields(cfg,[],Object.keys(hard));
 const limits={...defaultReasoningBudget,...cfg};for(const k of Object.keys(hard))if(!Number.isSafeInteger(limits[k])||limits[k]<1||limits[k]>hard[k])throw Error('invalid-budget');
 const start=now(),tick=clock();let nodes=0,attempts=0;
 function time(){if(now()-start>=limits.maxMillis||clock()-tick>=limits.maxMillis)throw new Stop('time-limit');}
 return {limits,time,node(){time();if(nodes>=limits.maxNodes)throw new Stop('node-limit');nodes++;},attempt(){time();if(attempts>=limits.maxAttempts)throw new Stop('attempt-limit');attempts++;},stats(){return {limits:{...limits},used:{nodes,attempts}};}};
}
const shape=p=>({predicateId:p.predicateId,typedArguments:[...p.typedArguments],polarity:p.polarity,scope:p.scope,contextId:p.contextId,validInterval:p.validInterval===null?null:{...p.validInterval}});
function firstDirect(snapshot,q,predicate,a,b,polarity,budget){for(const p of reasoningDirect(snapshot,q,predicate,a,b,polarity)){budget.attempt();if(reasoningMatches(p,q))return p;}return null;}
// One witness per polarity suffices. For a missing witness, exhaust the reachable
// frontier. No negative, reverse, symmetric, or self inference is permitted.
function searchPositive(snapshot,q,budget){
 const [a,b]=q.typedArguments;
 const direct=firstDirect(snapshot,q,q.predicateId,a,b,'positive',budget);
 if(direct){budget.node();return [direct];}
 if(!['is_a','instance_of'].includes(q.predicateId)||a===b)return null;
 const queue=[{id:a,path:[]}],visited=new Set([a]);budget.node();let head=0,truncated=false;
 while(head<queue.length){budget.time();const current=queue[head++];const predicate=current.path.length?'is_a':q.predicateId;
  for(const p of reasoningOutgoing(snapshot,q,current.id,predicate,'positive')){
   budget.attempt();if(!reasoningMatches(p,q))continue;const next=p.typedArguments[1];if(visited.has(next))continue;
   if(current.path.length>=budget.limits.maxDepth){truncated=true;continue;}
   budget.node();const path=[...current.path,p];visited.add(next);if(next===b)return path;queue.push({id:next,path});
  }
 }
 // BFS visits by shortest depth. A frontier edge first seen beyond the depth
 // bound is not a completed absence proof (even if the other polarity exists).
 if(truncated)throw new Stop('depth-limit');return null;
}
function makeSide(path,snapshot,q,budget){
 if(!path)return null;
 const nodes=[],edges=[],premiseIds=[],ruleIds=new Set(),evidenceIds=new Set(),conflictPremiseIds=new Set(),conflictEvidenceIds=new Set();
 const add=node=>{const id='n'+(nodes.length+1);nodes.push({id,...node});for(const parent of node.premiseNodeIds)edges.push({from:parent,to:id});return nodes.at(-1);};
 let root=null;
 for(const p of path){budget.time();premiseIds.push(p.id);p.evidenceIds.forEach(id=>evidenceIds.add(id));const direct=add({kind:'direct',propositionId:p.id,ruleId:null,bindings:null,premiseNodeIds:[],evidenceIds:[...p.evidenceIds],conclusion:shape(p)});
  if(!root)root=direct;else{const step=reasoningCombine(root.conclusion,direct.conclusion);if(!step)throw Error('invalid-rule-application');ruleIds.add(step.ruleId);root=add({kind:'inference',propositionId:null,ruleId:step.ruleId,bindings:step.bindings,premiseNodeIds:[root.id,direct.id],evidenceIds:[],conclusion:step.conclusion});}
 }
 // For every intermediate positive premise (including derived prefixes), detect
 // explicit opposite evidence. Do not silently turn a conflicted premise into truth.
 for(const n of nodes){if(n.id===root.id||n.conclusion.polarity!=='positive')continue;const c=n.conclusion;const opposing=firstDirect(snapshot,q,c.predicateId,...c.typedArguments,'negative',budget);if(opposing){conflictPremiseIds.add(opposing.id);opposing.evidenceIds.forEach(id=>conflictEvidenceIds.add(id));}}
 return {rootId:root.id,conclusion:root.conclusion,nodes,edges,premiseIds,ruleIds:[...ruleIds].sort(),evidenceIds:[...evidenceIds].sort(),conflictPremiseIds:[...conflictPremiseIds].sort(),conflictEvidenceIds:[...conflictEvidenceIds].sort()};
}
function baseResult(snapshot,query,budgets,positiveProof,negativeProof,unresolved,complete){
 const support=query?.polarity==='negative'?negativeProof:positiveProof,opposition=query?.polarity==='negative'?positiveProof:negativeProof;
 const status=!complete?'unknown':support&&opposition?'conflict':support?'supported':opposition?'refuted':'unknown';
 const conflictDependent=!!(positiveProof?.conflictPremiseIds.length||negativeProof?.conflictPremiseIds.length);
 return deepFreezeReasoning({schemaVersion:reasoningSchemaVersion,snapshotId:snapshot?.snapshotId??null,knowledgeVersion:snapshot?.knowledgeVersion??null,ruleVersion:snapshot?.ruleVersion??null,query,status,positiveProof,negativeProof,conflictDependent,budgets,complete,unresolved:unresolved.length?unresolved:status==='unknown'?['no-proof-open-world']:[]});
}
export function prove(rawQuery,rawSnapshot,rawBudget={},options={}){
 const v=validateSnapshot(rawSnapshot);if(!v.ok)return baseResult(null,null,null,null,null,[v.error],false);
 const snapshot=v.snapshot;let q=null,budget=null,positiveProof=null,negativeProof=null;
 try{q=normalizeReasoningQuery(rawQuery,snapshot);budget=budgetState(rawBudget,options.clock??now);
  // Opposite direct search is independent of the positive traversal. Failure on
  // either side always withholds the final state, even with a partial witness.
  const neg=firstDirect(snapshot,q,q.predicateId,...q.typedArguments,'negative',budget);if(neg){budget.node();negativeProof=makeSide([neg],snapshot,q,budget);}
  const pos=searchPositive(snapshot,q,budget);positiveProof=makeSide(pos,snapshot,q,budget);budget.time();
  return baseResult(snapshot,q,budget.stats(),positiveProof,negativeProof,[],true);
 }catch(e){return baseResult(snapshot,q,budget?.stats()??null,positiveProof,negativeProof,[e instanceof Stop?e.message:String(e?.message||'invalid-query').slice(0,120)],false);}
}
function equal(a,b){return canonicalReasoning(a)===canonicalReasoning(b);}
function replaySide(side,snapshot,q,polarity,budget){
 if(side===null)return;
 reasoningFields(side,['rootId','conclusion','nodes','edges','premiseIds','ruleIds','evidenceIds','conflictPremiseIds','conflictEvidenceIds']);
 if(!Array.isArray(side.nodes)||side.nodes.length<1||side.nodes.length>2*hard.maxDepth-1||!Array.isArray(side.edges)||side.edges.length>2*hard.maxDepth)throw Error('proof-size');
 const seen=new Map(),edges=[];
 for(let i=0;i<side.nodes.length;i++){
  budget.node();const n=side.nodes[i];reasoningFields(n,['id','kind','propositionId','ruleId','bindings','premiseNodeIds','evidenceIds','conclusion']);
  if(n.id!=='n'+(i+1)||!Array.isArray(n.premiseNodeIds)||n.premiseNodeIds.some(id=>!seen.has(id)))throw Error('dag-order-or-cycle');
  if(n.kind==='direct'){
   budget.attempt();const p=reasoningProposition(snapshot,n.propositionId);if(!p||!reasoningMatches(p,q)||n.ruleId!==null||n.bindings!==null||n.premiseNodeIds.length!==0||!equal(n.evidenceIds,p.evidenceIds)||!equal(n.conclusion,shape(p)))throw Error('direct-premise-mismatch');
  }else if(n.kind==='inference'){
   budget.attempt();if(n.propositionId!==null||n.premiseNodeIds.length!==2||!equal(n.evidenceIds,[]))throw Error('rule-premise-shape');
   const step=reasoningCombine(seen.get(n.premiseNodeIds[0]),seen.get(n.premiseNodeIds[1]));if(!step||step.ruleId!==n.ruleId||!equal(step.bindings,n.bindings)||!equal(step.conclusion,n.conclusion)||!reasoningMatches(n.conclusion,q))throw Error('rule-replay-mismatch');
  }else throw Error('unknown-node-kind');
  for(const parent of n.premiseNodeIds)edges.push({from:parent,to:n.id});seen.set(n.id,n.conclusion);
 }
 const root=seen.get(side.rootId);if(!root||side.rootId!==side.nodes.at(-1).id||!equal(root,side.conclusion)||root.polarity!==polarity||root.predicateId!==q.predicateId||!equal(root.typedArguments,q.typedArguments)||!equal(edges,side.edges))throw Error('proof-root-or-edge-mismatch');
}
export function replayProof(rawProof,rawSnapshot,rawBudget=undefined,options={}){
 const v=validateSnapshot(rawSnapshot);if(!v.ok)return {ok:false,status:'invalid',reason:v.error};const snapshot=v.snapshot;
 try{
  const p=safeReasoningData(rawProof,{bytes:reasoningLimits.proofBytes,items:10000,depth:14});
  reasoningFields(p,['schemaVersion','snapshotId','knowledgeVersion','ruleVersion','query','status','positiveProof','negativeProof','conflictDependent','budgets','complete','unresolved']);
  if(p.schemaVersion!==reasoningSchemaVersion||p.snapshotId!==snapshot.snapshotId||p.knowledgeVersion!==snapshot.knowledgeVersion||p.ruleVersion!==snapshot.ruleVersion)return {ok:false,status:'stale',reason:'snapshot-or-version-mismatch'};
  if(!p.complete||!p.query||!p.budgets)return {ok:false,status:'incomplete',reason:'incomplete-proof'};
  const q=normalizeReasoningQuery(p.query,snapshot),b=budgetState(rawBudget??defaultReasoningBudget,options.clock??now);
  replaySide(p.positiveProof,snapshot,q,'positive',b);replaySide(p.negativeProof,snapshot,q,'negative',b);b.time();
  // Replay independently re-runs the query to check omitted opposite witnesses,
  // conflict dependencies, exact premise/edge lists, state and search completeness.
  const claimedLimits=budgetState(p.budgets.limits).limits;
  for(const k of Object.keys(hard))if(claimedLimits[k]>b.limits[k])throw new Stop('replay-budget-limit');
  const remainNodes=b.limits.maxNodes-b.stats().used.nodes,remainAttempts=b.limits.maxAttempts-b.stats().used.attempts;
  // The replay phase has its own bounded work and the re-search uses the claimed
  // bounded limits. Both are counted and reported separately; do not truncate a
  // valid canonical proof merely because replay nodes differ from search nodes.
  if(remainNodes<0||remainAttempts<0)throw new Stop('replay-budget-limit');
  const recomputed=prove(q,snapshot,claimedLimits,options);if(!recomputed.complete)return {ok:false,status:'incomplete',reason:recomputed.unresolved[0]};
  if(!equal(p,recomputed))return {ok:false,status:'invalid',reason:'canonical-result-mismatch'};
  return {ok:true,status:'verified',judgment:recomputed.status,replayBudget:b.stats(),searchBudget:recomputed.budgets};
 }catch(e){return {ok:false,status:e instanceof Stop?'incomplete':'invalid',reason:String(e?.message||'invalid-proof').slice(0,120)};}
}
