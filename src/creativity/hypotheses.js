import {createKnowledgeCatalog,bundledKnowledgePacks} from '../knowledge/catalog.js';
import {safeReasoningData,reasoningFields,reasoningFingerprint,deepFreezeReasoning} from '../reasoning/schema.js';
import {replayProof} from '../reasoning/proof.js';

export const creativityVersion='1.0.0';
export const creativityRule='shared-class-transfer-v1';
export const creativityPurposes=Object.freeze({classification:'분류 관계 탐색',comparison:'개념 비교',knowledgeGap:'공개 지식의 공백 탐색'});
const defaults=Object.freeze({maxDepth:6,maxSteps:3000,maxCandidates:8});
const caps=Object.freeze({maxDepth:8,maxSteps:6000,maxCandidates:12});
const sorted=xs=>[...xs].sort((a,b)=>a<b?-1:a>b?1:0);
const fail=code=>({ok:false,status:'withheld',reason:code,candidates:[],complete:false,confirmed:false});
const requireOK=(x,code)=>{if(!x)throw Error(code);};
const key=(subject,predicate,object)=>[subject,predicate,object].join('|');
function budget(raw={}){const b=safeReasoningData(raw,{bytes:1024,items:16,depth:2});reasoningFields(b,[],Object.keys(caps));const limits={...defaults,...b};for(const k of Object.keys(caps))requireOK(Number.isSafeInteger(limits[k])&&limits[k]>0&&limits[k]<=caps[k],'invalid-budget');let steps=0;return {limits,tick(){if(++steps>limits.maxSteps)throw Error('step-limit');},used:()=>steps};}
function request(raw){const r=safeReasoningData(raw,{bytes:2048,items:20,depth:3});reasoningFields(r,['source','target','predicate','purpose']);requireOK(['is_a','instance_of'].includes(r.predicate)&&Object.hasOwn(creativityPurposes,r.purpose),'unsupported-purpose-or-relation');for(const x of [r.source,r.target])requireOK(typeof x==='string'&&/^[a-z][a-z0-9.-]{0,75}$/.test(x),'invalid-concept-id');requireOK(r.source!=='all'&&r.source!==r.target,'distinct-concepts-required');return r;}
function summary(c,subject,predicate,object,b){b.tick();const result=c.reason(subject,predicate,object);requireOK(result.proofVerified&&result.proof?.complete&&replayProof(result.proof,c.snapshot).ok,'proof-incomplete');return {relation:{subject,predicate,object,polarity:'positive'},status:result.status,conflictDependent:result.proof.conflictDependent,proof:result.proof,sources:result.sources};}
function sourceValid(r){return r.status==='supported'&&!r.conflictDependent&&r.sources.length>0;}
// Closed input vocabulary: only active public pack IDs and two typed relations.
// No user chat, memory, free text, executable rules, experimental instructions or network.
export function generateHypotheses(raw,{packs=bundledKnowledgePacks,asOf=new Date().toISOString().slice(0,10),enabled=null,limits={}}={}){
 try{
  const r=request(raw),b=budget(limits),c=createKnowledgeCatalog(packs,{asOf,enabled});
  const source=c.get(r.source),target=r.target==='all'?null:c.get(r.target),kind=r.predicate==='is_a'?'class':'individual';
  requireOK(source&& (r.target==='all'||target),'inactive-or-unknown-concept');requireOK(source.kind===kind&&(!target||target.kind===kind),'type-mismatch');
  const adjacency=new Map(),negative=[];for(const p of c.snapshot.propositions){b.tick();if(p.polarity!=='positive'){negative.push(p);continue;}const [a,z]=p.typedArguments,k=a+'|'+p.predicateId;if(!adjacency.has(k))adjacency.set(k,[]);adjacency.get(k).push(z);}
  function ancestors(id,predicate){const result=new Map(),queue=[{id,depth:0}],seen=new Set([id]);for(let i=0;i<queue.length;i++){const q=queue[i];for(const z of sorted(adjacency.get(q.id+'|'+(q.depth?'is_a':predicate))||[])){b.tick();if(seen.has(z))continue;requireOK(q.depth<b.limits.maxDepth,'depth-limit');seen.add(z);result.set(z,q.depth+1);queue.push({id:z,depth:q.depth+1});}}return result;}
  const src=ancestors(source.id,r.predicate);const targets=target?[target]:c.list.filter(e=>e.kind===kind&&e.id!==source.id).sort((a,z)=>a.id<z.id?-1:a.id>z.id?1:0);
  const candidates=[],rejected={noSharedClass:0,duplicate:0,refuted:0,conflict:0,unverifiedPremise:0},seen=new Set();let truncated=false;
  outer:for(const t of targets){b.tick();const dst=ancestors(t.id,r.predicate),shared=sorted([...src.keys()].filter(x=>dst.has(x))).sort((a,z)=>src.get(a)+dst.get(a)-src.get(z)-dst.get(z));if(!shared.length){rejected.noSharedClass++;continue;}
   let bridge=null;for(const common of shared){const left=summary(c,source.id,r.predicate,common,b),right=summary(c,t.id,r.predicate,common,b);if(sourceValid(left)&&sourceValid(right)){bridge={common,left,right};break;}}
   if(!bridge){rejected.unverifiedPremise++;continue;}
   for(const obj of sorted(src.keys())){if(obj===t.id||obj===source.id)continue;const id=key(t.id,r.predicate,obj);if(seen.has(id))continue;seen.add(id);
    // Existing derived classifications are duplicates, not newly invented concepts.
    const transferred=summary(c,source.id,r.predicate,obj,b);if(!sourceValid(transferred)){rejected.unverifiedPremise++;continue;}
    const proposed=summary(c,t.id,r.predicate,obj,b);
    if(proposed.status==='supported'&&!proposed.conflictDependent){rejected.duplicate++;continue;}
    if(candidates.length>=b.limits.maxCandidates){truncated=true;break outer;}
    const status=proposed.status==='conflict'||proposed.conflictDependent?'conflict':proposed.status==='refuted'?'refuted':'unverified';
    if(status==='conflict')rejected.conflict++;if(status==='refuted')rejected.refuted++;
    const classEntry=c.get(obj),commonEntry=c.get(bridge.common);
    const premises=[bridge.left,bridge.right,transferred];
    const relation={subject:t.id,predicate:r.predicate,object:obj,polarity:'positive'};
    const version={schemaVersion:creativityVersion,rule:creativityRule,knowledge:c.snapshot.knowledgeVersion,reasoning:c.snapshot.ruleVersion,catalog:c.packFingerprint,snapshot:c.snapshot.snapshotId,asOf:c.asOf,packs:c.packInfo.filter(p=>p.enabled).map(p=>({id:p.id,version:p.version}))};
    const differences=sorted([...dst.keys()].filter(x=>!src.has(x)));
    const counterexamples=[];
    if(proposed.proof.negativeProof)counterexamples.push({kind:'target-opposition',relation:{...relation,polarity:'negative'},sources:proposed.sources,proof:proposed.proof});
    // An explicit negative witness on another member of the common class
    // disproves the general transfer heuristic, not necessarily this target.
    for(const p of negative){b.tick();if(p.predicateId!==r.predicate||p.typedArguments[1]!==obj||[source.id,t.id].includes(p.typedArguments[0]))continue;const peer=p.typedArguments[0];const peerBridge=summary(c,peer,r.predicate,bridge.common,b);if(!sourceValid(peerBridge))continue;const peerOpposition=summary(c,peer,r.predicate,obj,b);if(peerOpposition.proof.negativeProof)counterexamples.push({kind:'peer-counterexample',relation:{subject:peer,predicate:r.predicate,object:obj,polarity:'negative'},sources:peerOpposition.sources,proof:peerOpposition.proof,sharedClassProof:peerBridge});if(counterexamples.length>=4)break;}

    const body={schemaVersion:creativityVersion,kind:'hypothesis-only',confirmed:false,purpose:r.purpose,relation,
     combination:{source:{id:source.id,label:source.label,kind:source.kind},target:{id:t.id,label:t.label,kind:t.kind},sharedClass:{id:commonEntry.id,label:commonEntry.label},transferredClass:{id:classEntry.id,label:classEntry.label}},
     mapping:{rule:creativityRule,original:transferred.relation,proposed:relation,shared:bridge.common,differences,limitation:'Shared classification is not a deductive implication; distinct subclass membership may be incompatible.'},
     premises,supportSources:[...new Map([...premises.flatMap(p=>p.sources),source.source,t.source,classEntry.source,commonEntry.source].map(s=>[s.id,s])).values()].sort((a,z)=>a.id<z.id?-1:a.id>z.id?1:0),
     targetCheck:proposed,counterexamples,
     missingPremises:['Independent public evidence that the target satisfies the transferred class definition','Evidence that source/target subclass differences do not invalidate this transfer'],
     expectedObservation:'A reviewed public classification source explicitly supports the target relation and its required defining criteria.',
     verificationMethod:'Compare source and target class definitions in licensed public sources; verify defining criteria and replay positive and negative typed proofs. No physical experiment is proposed.',
     falsificationCondition:'A reliable source contradicts the target classification or a necessary defining criterion fails.',
     additionalKnowledge:['Target class definition and classification criteria','Independent source with explicit target classification or counterexample'],
     consistency:status==='unverified'?'no-registered-witness-either-way':status,novelty:{scope:'active LOGOS catalog only; not patent novelty or world-first',status:status==='unverified'?'not-registered-or-proven':'opposing-evidence',duplicate:false},
     uncertainty:'unverified-analogy; no probability or truth claim',status,versions:version,authority:{publicKnowledgeWrite:false,memoryWrite:false,automaticApply:false,mergeAuthorized:false}};
    candidates.push(deepFreezeReasoning({...body,id:'h-'+reasoningFingerprint({relation,version}).slice(0,40),digest:reasoningFingerprint(body)}));
   }
  }
  return deepFreezeReasoning({ok:true,status:truncated?'limited':candidates.length?'review-only':'withheld',reason:candidates.length?null:'no-new-compatible-relation',complete:!truncated,confirmed:false,request:r,asOf,snapshot:c.snapshot.snapshotId,enabled:c.packInfo.filter(p=>p.enabled).map(p=>p.id),limits:b.limits,steps:b.used(),rejected,candidates});
 }catch(e){const code=String(e?.message??'invalid');return fail(/^[a-z0-9-]{1,70}$/.test(code)?code:'invalid');}
}
