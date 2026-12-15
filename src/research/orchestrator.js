import {normalizeResearch,canonicalResearch,researchDigest,researchLimits,requireResearch,researchError} from './schema.js';
import {makeResearchPlan,validateResearchPlan} from './planner.js';
import {executeResearchOperation,researchResources} from './adapters.js';
import {buildResearchReport} from './report.js';
import {deepFreezeReasoning} from '../reasoning/schema.js';
export function researchIterator(raw,rawPlan){
 return (function*(){
  try{
   const request=normalizeResearch(raw),checked=validateResearchPlan(rawPlan??makeResearchPlan(request),request);
   requireResearch(checked.ok,checked.reason??'invalid-plan');
   const plan=checked.plan,res=researchResources(request),steps=[],byId=new Map(),start=Date.now();
   for(const n of plan.nodes){
    requireResearch(Date.now()-start<=researchLimits.maxMillis,'research-time-limit');
    const parents=n.depends.map(id=>byId.get(id)),inputDigests=parents.map(p=>p.outputDigest);
    const v=executeResearchOperation(n,parents.map(p=>p.value),request,res);
    const step=deepFreezeReasoning({id:n.id,op:n.op,module:n.module,outputType:n.outputType,depends:n.depends,inputDigests,inputDigest:researchDigest({request:plan.requestDigest,node:n.id,parents:inputDigests}),value:v,outputDigest:researchDigest(v)});
    steps.push(step);byId.set(n.id,step);canonicalResearch(steps);
    yield {id:n.id,module:n.module,outputType:n.outputType,outputDigest:step.outputDigest};
   }
   requireResearch(Date.now()-start<=researchLimits.maxMillis,'research-time-limit');
   const report=buildResearchReport(request,plan,steps);canonicalResearch(report);return {ok:true,report};
  }catch(e){return {ok:false,status:'withheld',reason:researchError(e),report:null};}
 })();
}
export function runResearch(raw,plan){
 const it=researchIterator(raw,plan);let x=it.next();while(!x.done)x=it.next();return x.value;
}
