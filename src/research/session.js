import {normalizeResearch,researchError} from './schema.js';
import {makeResearchPlan} from './planner.js';
import {researchIterator} from './orchestrator.js';
import {auditResearch} from '../meta/research-audit.js';
import {researchMarkdown,researchSummaryLines} from './report.js';
import {interactionIntent} from '../interaction/policy.js';
let serial=0;
const clone=x=>JSON.parse(JSON.stringify(x));
export class ResearchSession{
 #id=++serial;#revision=0;#generation=0;#request=null;#plan=null;#report=null;#approval=null;#export=null;#progress=[];#audit=null;#status='draft';#reason=null;#ticketSerial=0;#clock;#expires=0;
 constructor(clock=()=>Date.now()){this.#clock=clock;}
 #ticket(kind){return kind+'-'+this.#id+'-'+this.#revision+'-'+this.#generation+'-'+(++this.#ticketSerial);}
 #clear(status){this.#generation++;this.#expires=0;this.#approval=null;this.#export=null;this.#report=null;this.#audit=null;this.#progress=[];this.#reason=null;this.#status=status;}
 reset(){this.#clear('draft');this.#revision++;this.#request=null;this.#plan=null;}
 cancel(){this.#clear('cancelled');this.#request=null;this.#plan=null;}
 prepare(raw){this.reset();try{this.#request=normalizeResearch(raw);this.#plan=makeResearchPlan(this.#request);this.#status='ready-for-review';this.#approval=this.#ticket('run');this.#expires=this.#clock()+300000;}catch(e){this.#status='clarification-required';this.#reason=researchError(e);}return this.view();}
 view(){return clone({sessionId:this.#id,revision:this.#revision,status:this.#status,reason:this.#reason,plan:this.#plan,approval:this.#approval,progress:this.#progress,report:this.#report,audit:this.#audit});}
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
     this.#report=r.report;this.#audit=audit;this.#status=r.report.status;return {ok:true,reportId:r.report.id};
    }
    this.#progress.push(step.value);onProgress(this.view());
   }
  }catch(e){if(active()){this.#clear('failed');this.#reason=researchError(e);}return {ok:false,reason:'research-execution-failed'};}
 }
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
 prepareExport(reportId){this.#export=null;if(!this.#report||reportId!==this.#report.id||!this.#audit?.ok||!['completed','limited','withheld'].includes(this.#status))return null;return {...(this.#export={ticket:this.#ticket('export'),reportId,expires:this.#clock()+300000})};}
 exportSelected(ticket,consent,format='json'){
  const x=this.#export;this.#export=null;
  if(consent!==true||!x||x.ticket!==ticket||this.#clock()>=x.expires||this.#report?.id!==x.reportId||!['json','markdown'].includes(format)||!this.replay(x.reportId).ok)return null;
  return format==='json'?clone(this.#report):researchMarkdown(this.#report);
 }
}
