import {compareRegisteredEvidence} from './evidence-delta.js';
import {diagnosePackOperands,researchResources} from './adapters.js';
import {ResearchSession} from './session.js';
import {normalizeResearch,canonicalResearch,researchDigest,requireResearch,researchError} from './schema.js';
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
 // Reuse the same validated, date/selection-filtered catalog as research.
 // This is eligibility, not a list of records cited by the proof.
 const catalog=researchResources(request).catalog(),{packInfo}=catalog;
 const packScope={active:[],excluded:[],inactive:[]};
 for(const pack of packInfo){
  packScope[!pack.enabled?'excluded':pack.active>0?'active':'inactive'].push(pack.id);
 }
 for(const group of Object.values(packScope))group.sort();
 const scope={asOf:request.asOf,enabled:request.enabled,packScope};
 const r=view.report;
 if(!r||view.audit?.ok!==true||view.audit.reportId!==r.id){
  const reason=researchFailureCode(view.status,view.reason)??'execution-withheld';
  const operands=reason==='unresolved-scope'?diagnosePackOperands(request.question,catalog):
   view.reason==='concept-type'?diagnosePackOperands(request.question,catalog,{types:true}):[];
  return {side:{...scope,status:'unavailable',reason,operands,reportId:null,proofId:null,proposition:null,judgment:null,sources:[]},records:[]};
 }
 const c=r.claims[0],step=r.steps.find(s=>s.outputType==='VerifiedProof');
 requireResearch(r.claims.length===1&&c.kind==='classification'&&step?.value.proofId,'comparison-proof-missing');
 const {typedArguments,predicateId,polarity,contextId,scope:proofScope}=c.value;
 const entries=r.ledger.filter(e=>e.kind==='public-source'&&c.evidenceIds.includes(e.id));
 const sources=entries.map(e=>{
  const data=e.value.card??e.value.record;
  return {ledgerId:e.id,id:e.value.id,title:data?.title??null,locator:data?.locator??null};
 });
 // Pack records are pinned by the catalog; legacy records use their
 // canonical public record, excluding the enclosing snapshot and ledger ID.
 const records=entries.map(({value:{id,card,record}})=>({id,digest:card?card.contentDigest:record?.kind==='legacy_curated'?researchDigest(record):null}));
 const side={...scope,status:c.disposition==='locally-supported'?'determinate':'inconclusive',reason:null,operands:[],reportId:r.id,proofId:step.value.proofId,proposition:{typedArguments,predicateId,polarity,contextId,scope:proofScope},judgment:c.judgment,sources};
 return {side,records};
}

function compareSides(left,right){
 if(!left.proposition||!right.proposition)return 'unavailable';
 if(canonicalResearch(left.proposition)!==canonicalResearch(right.proposition))return 'different-proposition';
 if(left.status!=='determinate'||right.status!=='determinate')return 'inconclusive';
 return left.judgment===right.judgment?'same-judgment':'different-judgment';
}

// Deliberately project each field from the completed internal snapshot.
// This file does not carry enough information to replay or verify a proof.
function comparisonSummary(result){
 function sideSummary(side){
  const p=side.proposition,d=side.packScope;
  return {asOf:side.asOf,requestedPacks:side.enabled===null?null:[...side.enabled],
   packScope:{active:[...d.active],excluded:[...d.excluded],inactive:[...d.inactive]},
   status:side.status,reason:side.reason,judgment:side.judgment,
   proposition:p?{typedArguments:[...p.typedArguments],predicateId:p.predicateId,polarity:p.polarity,contextId:p.contextId,scope:p.scope}:null,
   reportId:side.reportId,proofId:side.proofId,
   operands:side.operands.map(({role,status})=>({role,status})),
   sources:side.sources.map(({id,ledgerId,locator})=>({id,ledgerId,locator}))};
 }
 const d=result.evidenceDelta;
 return {schema:'logos.research-scope-summary',schemaVersion:'1.0',externalValidation:false,replayable:false,
  status:result.status,sameDateActivePacks:result.sameDateActivePacks,left:sideSummary(result.left),right:sideSummary(result.right),
  evidenceDelta:{status:d.status,unchanged:[...d.unchanged],revised:[...d.revised],leftOnly:[...d.leftOnly],rightOnly:[...d.rightOnly]}};
}

export class ScopeComparisonSession {
 #generation=0;#active=null;#result=null;
 clear(){
  this.#generation++;this.#active?.cancel();this.#active=null;this.#result=null;
 }
 view(){return this.#result?clone(this.#result):null;}
 exportSummary(){return this.#result?comparisonSummary(this.#result):null;}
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
   const [a,b]=sides,{side:left}=a,{side:right}=b;
   const status=compareSides(left,right);
   const comparable=status==='same-judgment'||status==='different-judgment';
   const evidenceDelta=comparable?compareRegisteredEvidence(a.records,b.records):compareRegisteredEvidence(null,null);
   const sameDateActivePacks=left.asOf===right.asOf&&
    canonicalResearch(left.packScope.active)===canonicalResearch(right.packScope.active);
   this.#result=deepFreezeReasoning({sameDateActivePacks,question:requests[0].question,status,left,right,evidenceDelta,externalValidation:false});
   return {ok:true};
  }catch(e){
   if(!current())return {ok:false,reason:'cancelled'};
   this.#active?.cancel();this.#active=null;
   return {ok:false,reason:researchError(e)};
  }
 }
}
