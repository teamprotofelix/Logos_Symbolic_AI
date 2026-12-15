import {ResearchSession} from './session.js';
import {normalizeResearch,canonicalResearch,requireResearch,researchError} from './schema.js';
import {researchFailureCode} from './explanation.js';
import {reasoningFields,safeReasoningData,deepFreezeReasoning} from '../reasoning/schema.js';

const clone=value=>JSON.parse(JSON.stringify(value));
function comparisonRequests(raw){
 const input=safeReasoningData(raw,{bytes:4000,items:40,depth:4});
 reasoningFields(input,['question','left','right']);
 function make(slot){
  reasoningFields(slot,['asOf'],['enabled']);
  return normalizeResearch({type:'claim',question:input.question,asOf:slot.asOf,enabled:slot.enabled??null});
 }
 const left=make(input.left),right=make(input.right);
 requireResearch(canonicalResearch(left)!==canonicalResearch(right),'comparison-same-scope');
 return [left,right];
}

function projectSide(request,view){
 const scope={asOf:request.asOf,enabled:request.enabled};
 const r=view.report;
 if(!r||view.audit?.ok!==true||view.audit.reportId!==r.id){
  return {...scope,status:'unavailable',reason:researchFailureCode(view.status,view.reason)??'execution-withheld',reportId:null,proofId:null,proposition:null,judgment:null,sources:[]};
 }
 const c=r.claims[0],step=r.steps.find(s=>s.outputType==='VerifiedProof');
 requireResearch(r.claims.length===1&&c.kind==='classification'&&step?.value.proofId,'comparison-proof-missing');
 const {typedArguments,predicateId,polarity,contextId,scope:proofScope}=c.value;
 const sources=r.ledger.filter(e=>e.kind==='public-source'&&c.evidenceIds.includes(e.id)).map(e=>{
  const data=e.value.card??e.value.record;
  return {ledgerId:e.id,id:e.value.id,title:data?.title??null,locator:data?.locator??null};
 });
 return {...scope,status:c.disposition==='locally-supported'?'determinate':'inconclusive',reason:null,reportId:r.id,proofId:step.value.proofId,proposition:{typedArguments,predicateId,polarity,contextId,scope:proofScope},judgment:c.judgment,sources};
}

function compareSides(left,right){
 if(!left.proposition||!right.proposition)return 'unavailable';
 if(canonicalResearch(left.proposition)!==canonicalResearch(right.proposition))return 'different-proposition';
 if(left.status!=='determinate'||right.status!=='determinate')return 'inconclusive';
 return left.judgment===right.judgment?'same-judgment':'different-judgment';
}

export class ScopeComparisonSession {
 #generation=0;#active=null;#result=null;
 clear(){
  this.#generation++;this.#active?.cancel();this.#active=null;this.#result=null;
 }
 view(){return this.#result?clone(this.#result):null;}
 async run(raw,{yieldTask=()=>Promise.resolve()}={}){
  this.clear();
  const runId=this.#generation;
  const current=()=>runId===this.#generation;
  try{
   const requests=comparisonRequests(raw),sides=[];
   for(const request of requests){
    await yieldTask();
    if(!current())return {ok:false,reason:'cancelled'};
    const session=new ResearchSession(),ready=session.prepare(request);
    this.#active=session;
    if(ready.approval)await session.run(ready.approval,true,{yieldTask});
    if(!current())return {ok:false,reason:'cancelled'};
    sides.push(projectSide(request,session.view()));
    this.#active=null;
   }
   const [left,right]=sides;
   this.#result=deepFreezeReasoning({question:requests[0].question,status:compareSides(left,right),left,right,externalValidation:false});
   return {ok:true};
  }catch(e){
   if(!current())return {ok:false,reason:'cancelled'};
   this.#active?.cancel();this.#active=null;
   return {ok:false,reason:researchError(e)};
  }
 }
}
