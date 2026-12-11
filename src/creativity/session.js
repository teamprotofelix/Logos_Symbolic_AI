import {generateHypotheses,creativityVersion} from './hypotheses.js';
import {auditHypotheses} from '../meta/hypothesis-audit.js';
const key=(subject,predicate,object)=>[subject,predicate,object].join('|');
const clone=x=>JSON.parse(JSON.stringify(x));
const fail=reason=>({ok:false,status:'withheld',reason,candidates:[],complete:false,confirmed:false});
export class HypothesisSession{
 #options;#records=new Map();#selected=null;#ticket=null;#serial=0;#scope=null;
 constructor(options={}){this.#options={...options};this.reset();}
 reset(){this.#records.clear();this.#scope=null;this.invalidate();this.#serial++;}
 invalidate(){this.#selected=null;this.#ticket=null;}
 generate(raw,selection={}){
  this.invalidate();
  const asOf=selection.asOf??this.#options.asOf??new Date().toISOString().slice(0,10);
  if(this.#scope&&this.#scope.asOf!==asOf)this.reset();

  const options={...this.#options,asOf};
  const report=generateHypotheses(raw,options);
  if(!report.ok)return this.#failedGeneration(report);
  const audit=auditHypotheses(report,raw,options);
  if(!audit.ok)return this.#failedGeneration(fail(audit.reason));

  const signature=report.enabled.join(',')+'|'+report.snapshot;
  if(this.#scope&&this.#scope.signature!==signature)this.reset();
  this.#scope={asOf,signature};
  const additions=report.candidates.filter(h=>!this.#records.has(key(h.relation.subject,h.relation.predicate,h.relation.object)));
  if(this.#records.size+additions.length>40)return this.#failedGeneration(fail('session-limit'));
  const seen=[];for(const h of report.candidates){const k=key(h.relation.subject,h.relation.predicate,h.relation.object);if(this.#records.has(k)){seen.push(h.id);continue;}this.#records.set(k,{h,report,options,decision:'pending',reviewRevision:0});}
  return {...clone(report),audit,sessionDuplicates:seen};
 }
 #failedGeneration(report){
  for(const row of this.#records.values())if(row.decision==='review-approved')row.decision='pending';
  return report;
 }
 view(){return [...this.#records.values()].map(x=>({hypothesis:clone(x.h),decision:x.decision}));}
 select(id){this.invalidate();const row=[...this.#records.values()].find(x=>x.h.id===id);if(!row)return null;this.#selected=row;this.#ticket='review-'+(++this.#serial);return {ticket:this.#ticket,hypothesis:clone(row.h),decision:row.decision};}
 decide(ticket,decision,consent){const row=this.#selected;if(!row||!this.#ticket||ticket!==this.#ticket||consent!==true||!['held','rejected','review-approved'].includes(decision))return false;this.#ticket=null;if(row.h.status!=='unverified'&&decision==='review-approved')return false;if(!this.#fresh(row))return false;row.decision=decision;row.reviewRevision=++this.#serial;return true;}
 #fresh(row){
  if(auditHypotheses(row.report,row.report.request,row.options).ok)return true;
  if(row.decision==='review-approved')row.decision='pending';
  this.invalidate();
  return false;
 }
 // A read-only, current reviewed link for documentary experiment planning.
 researchLink(id){const row=[...this.#records.values()].find(x=>x.h.id===id);if(!row||row.decision!=='review-approved'||row.h.status!=='unverified'||!this.#fresh(row))return null;const {digest,relation,versions,missingPremises,expectedObservation,falsificationCondition}=row.h;return clone({id,digest,relation,versions,missingPremises,expectedObservation,falsificationCondition,reviewRevision:row.reviewRevision});}
 exportSelected(id,consent){const row=this.#selected;if(consent!==true||!row||row.h.id!==id||row.decision!=='review-approved'||!this.#fresh(row))return null;this.invalidate();return {schemaVersion:creativityVersion,kind:'hypothesis-review-only',confirmed:false,hypothesis:clone(row.h),review:{status:'review-approved',authenticated:false,automaticApply:false,publicSubmission:false,requiresIndependentEvidence:true}};}
}
