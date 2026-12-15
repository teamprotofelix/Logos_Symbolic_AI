import {runResearch} from './orchestrator.js';
import {makeResearchPlan,validateResearchPlan} from './planner.js';
import {auditResearch} from '../meta/research-audit.js';
import {researchDigest,canonicalResearch} from './schema.js';
// Developer-authored expectations are fixed before running; assertion count is not case count.
export function evaluateResearchCase(row){
 const checks=[],add=(name,pass)=>checks.push({name,pass:!!pass}),r=row.request,e=row.expected;
 const start=Date.now(),result=runResearch(r);
 if(e.withheld){add('withhold-unsupported',!result.ok&&result.status==='withheld'&&result.report===null);return {id:row.id,checks,multiModule:false,ms:Date.now()-start};}
 add('execution',result.ok);
 if(!result.ok)return {id:row.id,checks,multiModule:false,ms:Date.now()-start,reason:result.reason};
 const report=result.report,plan=makeResearchPlan(r);
 add('plan',validateResearchPlan(plan,r).ok&&canonicalResearch(plan)===canonicalResearch(report.plan));
 add('steps',report.steps.length===plan.nodes.length&&report.steps.every((x,i)=>x.id===plan.nodes[i].id&&x.outputType===plan.nodes[i].outputType&&x.outputDigest===researchDigest(x.value)));
 add('dependencies',report.steps.every((x,i)=>x.depends.every((d,j)=>report.steps.slice(0,i).some(p=>p.id===d&&p.outputDigest===x.inputDigests[j]))));
 const distinct=new Set(report.steps.map(s=>s.module));
 const integrated=distinct.size>=2&&report.steps.some(s=>s.depends.length>0);
 add('integration',integrated||(e.integrated===false&&distinct.size===1&&report.steps.some(s=>s.depends.length>0)));
 const ledgerIds=new Set(report.ledger.map(x=>x.id));
 add('evidence',report.claims.every(c=>c.evidenceIds.length&&c.evidenceIds.every(id=>ledgerIds.has(id)))&&ledgerIds.size===report.ledger.length&&new Set(report.ledger.map(x=>x.kind+'|'+x.key)).size===report.ledger.length&&report.ledger.every(x=>[...(x.value.sourceIds??[]),...(x.value.evidenceIds??[])].every(id=>ledgerIds.has(id))));
 add('authority',report.kind==='research-review-only'&&Object.values(report.authority).every(x=>x===false));
 add('uncertainty',report.claims.every(c=>c.disposition!=='locally-supported'||['supported','refuted'].includes(c.judgment))&&report.claims.every(c=>c.kind!=='hypothesis'||c.disposition!=='locally-supported'));
 add('replay',auditResearch(r,report).ok);
 const cs=report.claims.filter(c=>c.kind===e.kind);
 if(e.kind==='hypothesis'){
  add('expected-hypothesis',e.hasCandidates?cs.some(c=>c.disposition==='hypothesis-only'):cs.every(c=>c.disposition==='withheld'));
  add('falsification',cs.filter(c=>c.disposition==='hypothesis-only').every(c=>c.value.missingPremises.length>0&&!!c.value.falsificationCondition));
 }else{
  const c=cs.at(-1);
  add('expected-kind',!!c);
  if(e.judgment)add('judgment',c?.judgment===e.judgment);
  if(e.shared)add('shared',canonicalResearch(c?.value?.shared??null)===canonicalResearch(e.shared));
  if(e.kind==='model'){add('exact-value',c?.value.quantity.value===e.value&&c?.value.quantity.exact===true);add('goal',c?.value.goalMet===e.goalMet);add('conditional',c?.disposition==='conditional'&&c.value.empiricalValidation===false);}
 }
 const modified=JSON.parse(JSON.stringify(report));modified.authority.memoryWrite=true;const {id,...body}=modified;modified.id='research-'+researchDigest(body);
 add('forged-authority',!auditResearch(r,modified).ok);
 return {id:row.id,checks,multiModule:integrated&&checks.every(x=>x.pass),ms:Date.now()-start};
}
