import {normalizeResearch,researchError} from './schema.js';
import {makeResearchPlan} from './planner.js';
import {researchIterator} from './orchestrator.js';
import {auditResearch} from '../meta/research-audit.js';
import {projectAuditedResearch} from './explanation.js';
import {researchMarkdown,researchSummaryLines} from './report.js';
import {interactionIntent} from '../interaction/policy.js';
import {ExperimentSession} from '../experiment/session.js';
import {HypothesisSession} from '../creativity/session.js';
import {canonicalResearch,researchLimits} from './schema.js';
let serial=0;
const clone=x=>JSON.parse(JSON.stringify(x));
export class ResearchSession{
 #id=++serial;#revision=0;#generation=0;#request=null;#plan=null;#report=null;#approval=null;#export=null;#progress=[];#audit=null;#explanation=null;#status='draft';#reason=null;#ticketSerial=0;#clock;#expires=0;#sideTicket=null;#documentary=null;#observationSession=null;
 constructor(clock=()=>Date.now()){this.#clock=clock;}
 #ticket(kind){return kind+'-'+this.#id+'-'+this.#revision+'-'+this.#generation+'-'+(++this.#ticketSerial);}
 #clear(status){this.#generation++;this.#expires=0;this.#sideTicket=null;this.#documentary=null;this.#observationSession?.reset();this.#observationSession=null;this.#approval=null;this.#export=null;this.#report=null;this.#audit=null;this.#explanation=null;this.#progress=[];this.#reason=null;this.#status=status;}
 reset(){this.#clear('draft');this.#revision++;this.#request=null;this.#plan=null;}
 cancel(){this.#clear('cancelled');this.#request=null;this.#plan=null;}
 prepare(raw){this.reset();try{this.#request=normalizeResearch(raw);this.#plan=makeResearchPlan(this.#request);this.#status='ready-for-review';this.#approval=this.#ticket('run');this.#expires=this.#clock()+300000;}catch(e){this.#status='clarification-required';this.#reason=researchError(e);}return this.view();}
 view(){return clone({sessionId:this.#id,revision:this.#revision,status:this.#status,reason:this.#reason,plan:this.#plan,approval:this.#approval,progress:this.#progress,report:this.#report,audit:this.#audit,documentary:this.#documentary,observations:this.#observationSession?.view()?.observations??[]});}
 async run(ticket,consent,{yieldTask=()=>Promise.resolve(),onProgress=()=>{}}={}){
  if(consent!==true||!ticket||ticket!==this.#approval||this.#status!=='ready-for-review')return {ok:false,reason:'run-not-authorized'};
  if(this.#clock()>=this.#expires){this.#clear('stale');this.#reason='approval-expired';return {ok:false,reason:this.#reason};}
  this.#approval=null;this.#status='running';const generation=++this.#generation,request=this.#request,plan=this.#plan;
  const active=()=>generation===this.#generation&&this.#status==='running';
  const it=researchIterator(request,plan);
  try{
   while(true){await yieldTask();if(!active()){it.return();return {ok:false,reason:'cancelled'};}
    const step=it.next();
    if(step.done){const r=step.value;if(!r.ok){this.#status='withheld';this.#reason=r.reason;return {ok:false,reason:r.reason};}
     const audit=auditResearch(request,r.report);
     await yieldTask();if(!active())return {ok:false,reason:'cancelled'};
     if(!audit.ok){this.#status='withheld';this.#reason=audit.reason;return {ok:false,reason:audit.reason};}
     const explanation=projectAuditedResearch(r.report);
     this.#report=r.report;this.#audit=audit;this.#explanation=explanation;this.#status=r.report.status;return {ok:true,reportId:r.report.id};
    }
    this.#progress.push(step.value);onProgress(this.view());
   }
  }catch(e){if(active()){this.#clear('failed');this.#reason=researchError(e);}return {ok:false,reason:'research-execution-failed'};}
 }
 explain(){return this.#audit?.ok&&this.#explanation?clone(this.#explanation):null;}
 replay(reportId){if(!this.#report||reportId!==this.#report.id)return {ok:false,reason:'no-current-report'};const a=auditResearch(this.#request,this.#report);if(!a.ok){this.#clear('stale');this.#reason=a.reason;}return a;}
 // Read-only follow-up is bound to the current report, not a general "yes".
 followup(reportId,text){
  if(!this.#report||reportId!==this.#report.id)return null;
  const intent=interactionIntent(text);
  const reportRequest=/^그 근거를 연구 보고서 형태로 보여줘[.!?？]?$/u.test(String(text??'').trim());
  if(!reportRequest&&!['EXPLAIN','SUMMARIZE'].includes(intent.action))return null;
  if(!this.replay(reportId).ok)return null;
  const language=reportRequest?'ko':intent.language;return {language,summary:researchSummaryLines(this.#report,language),report:clone(this.#report)};
 }
 // Sidecars never change the canonical research report or its authority.
 #side(kind,reportId,subject=null){
  this.#sideTicket=null;
  if(!this.#report||this.#report.id!==reportId||!this.#audit?.ok)return null;
  const ticket=this.#ticket(kind);this.#sideTicket={ticket,kind,reportId,subject,expires:this.#clock()+300000};return ticket;
 }
 #take(kind,ticket,consent){
  const x=this.#sideTicket;this.#sideTicket=null;
  if(!x||x.kind!==kind||x.ticket!==ticket||consent!==true||this.#clock()>=x.expires||this.#report?.id!==x.reportId||!this.replay(x.reportId).ok)return null;
  return x;
 }
 prepareHypothesisReview(reportId,hypothesisId){
  this.#sideTicket=null;
  const h=this.#report?.steps.find(s=>s.outputType==='HypothesisReview')?.value.report.candidates.find(c=>c.id===hypothesisId);
  if(!h||h.status!=='unverified')return null;
  return this.#side('hypothesis-review',reportId,hypothesisId);
 }
 reviewHypothesis(ticket,consent){
  const x=this.#take('hypothesis-review',ticket,consent);if(!x)return {ok:false,reason:'hypothesis-review-not-authorized'};
  this.#documentary=null;
  try{
   const r=this.#request,stored=this.#report.steps.find(s=>s.outputType==='HypothesisReview').value.report;
   const hs=new HypothesisSession({asOf:r.asOf,enabled:r.enabled,limits:{maxCandidates:researchLimits.candidates}});
   const fresh=hs.generate(stored.request,{asOf:r.asOf});
   if(!fresh.ok||!fresh.audit?.ok||canonicalResearch(fresh)!==canonicalResearch(stored))return {ok:false,reason:'hypothesis-replay-mismatch'};
   const selected=hs.select(x.subject);if(!selected||!hs.decide(selected.ticket,'review-approved',true))return {ok:false,reason:'hypothesis-review-rejected'};
   const es=new ExperimentSession(id=>hs.researchLink(id)),record=es.planHypothesis(x.subject);
   if(!record?.ok||record.report.kind!=='documentary-plan'||record.report.missingQuantitativeBridge!==true||record.confirmed!==false)return {ok:false,reason:'documentary-plan-withheld'};
   this.#documentary={kind:'research-documentary-review-only',researchId:x.reportId,confirmed:false,record};
   return {ok:true,documentary:clone(this.#documentary)};
  }catch(e){return {ok:false,reason:researchError(e)};}
 }
 prepareObservation(reportId){
  this.#sideTicket=null;
  if(!this.#report?.steps.some(s=>s.outputType==='SimulationReview'))return null;
  return this.#side('observation',reportId);
 }
 recordObservation(ticket,raw,consent){
  const x=this.#take('observation',ticket,consent);if(!x)return {ok:false,reason:'observation-not-authorized'};
  try{
   if(!this.#observationSession){
    const sim=this.#report.steps.find(s=>s.outputType==='SimulationReview').value,es=new ExperimentSession(),record=es.run(sim.model);
    if(!record?.ok||record.report.id!==sim.record.report.id||canonicalResearch(record.report)!==canonicalResearch(sim.record.report))return {ok:false,reason:'observation-simulation-mismatch'};
    this.#observationSession=es;
   }
   const result=this.#observationSession.recordObservation(raw,true);
   return result.ok?{ok:true,confirmed:false,observations:clone(result.record.observations)}:{ok:false,reason:result.reason};
  }catch(e){return {ok:false,reason:researchError(e)};}
 }
 clearObservations(reportId){this.#sideTicket=null;if(this.#report?.id!==reportId)return false;this.#observationSession?.reset();this.#observationSession=null;return true;}
 prepareObservationExport(reportId){this.#sideTicket=null;if(!this.#observationSession?.view()?.observations.length)return null;return this.#side('observation-export',reportId);}
 exportObservations(ticket,consent){
  const x=this.#take('observation-export',ticket,consent);if(!x)return null;
  const es=this.#observationSession,record=es?.view();if(!record?.observations.length)return null;
  const exportTicket=es.prepareExport(record.recordId),value=es.exportSelected(exportTicket,true,true);
  return value?{kind:'research-observation-review-only',researchId:x.reportId,confirmed:false,record:value}:null;
 }
 prepareExport(reportId){this.#export=null;if(!this.#report||reportId!==this.#report.id||!this.#audit?.ok||!['completed','limited','withheld'].includes(this.#status))return null;return {...(this.#export={ticket:this.#ticket('export'),reportId,expires:this.#clock()+300000})};}
 exportSelected(ticket,consent,format='json'){
  const x=this.#export;this.#export=null;
  if(consent!==true||!x||x.ticket!==ticket||this.#clock()>=x.expires||this.#report?.id!==x.reportId||!['json','markdown'].includes(format)||!this.replay(x.reportId).ok)return null;
  return format==='json'?clone(this.#report):researchMarkdown(this.#report);
 }
}
