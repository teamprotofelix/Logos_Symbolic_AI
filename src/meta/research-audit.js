import {canonicalResearch,normalizeResearch,researchError} from '../research/schema.js';
import {makeResearchPlan,validateResearchPlan} from '../research/planner.js';
import {runResearch} from '../research/orchestrator.js';
// Full reconstruction from the independently supplied request, never the
// candidate's self-asserted plan, status, evidence or re-computed digest.
export function auditResearch(rawRequest,report){
 try{
  const request=normalizeResearch(rawRequest),plan=makeResearchPlan(request);
  const candidate=JSON.parse(canonicalResearch(report));
  if(!candidate||!validateResearchPlan(candidate.plan,request).ok)return {ok:false,status:'withheld',reason:'plan-mismatch'};
  const fresh=runResearch(request,plan);
  if(!fresh.ok||canonicalResearch(candidate)!==canonicalResearch(fresh.report))return {ok:false,status:'withheld',reason:'research-replay-mismatch'};
  return {ok:true,status:'verified-local-replay',reportId:fresh.report.id,externalValidation:false};
 }catch(e){return {ok:false,status:'withheld',reason:researchError(e)};}
}
