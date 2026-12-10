// Pure shared evaluation report contract (Node runner and offline browsers).
// The input is a report, not trusted evidence of actual execution.
function requireValue(condition,code){if(!condition)throw new Error(code);}
export function latencyStats(samples){
  const sorted=[...samples].filter(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0).sort((a,b)=>a-b);
  const percentile=p=>sorted.length?+sorted[Math.max(0,Math.ceil(sorted.length*p)-1)].toFixed(4):null;
  return {n:sorted.length,p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:sorted.length?+sorted.at(-1).toFixed(4):null};
}
const ratio=(numerator,denominator)=>({numerator,denominator,rate:denominator?+(numerator/denominator).toFixed(6):null});
export function summarize(rows){
  const count=predicate=>rows.filter(predicate).length;
  const expectedAnswer=count(r=>r.expectedDisposition==='answer'),expectedAbstain=count(r=>r.expectedDisposition==='abstain');
  const checks=key=>ratio(count(r=>r[key]==='pass'),count(r=>r[key]!=='not-applicable'));
  return {total:rows.length,passed:count(r=>r.passed),failed:count(r=>!r.passed),errors:count(r=>r.error!==null),skipped:0,
    overallAccuracy:ratio(count(r=>r.passed),rows.length),inScopeAccuracy:ratio(count(r=>r.passed&&r.expectedDisposition==='answer'),expectedAnswer),
    abstentionAccuracy:ratio(count(r=>r.passed&&r.expectedDisposition==='abstain'),expectedAbstain),
    coverage:ratio(count(r=>r.disposition==='answer'),rows.length),wrongCertainty:ratio(count(r=>r.wrongCertainty),rows.length),
    proofValidity:checks('verification'),semanticPreservation:checks('semantic'),storageSafety:checks('storage'),
    critical:ratio(count(r=>r.critical&&r.passed),count(r=>r.critical)),latency:latencyStats(rows.map(r=>r.latencyMs))};
}
export function compareRuns(candidate,baseline){
  if(!baseline)return {status:'not-run',regressions:[],improvements:[],newWrongCertainty:[],delta:null};
  requireValue(candidate.fixtureHash===baseline.fixtureHash&&candidate.rows.length===baseline.rows.length,'comparison-fixture-mismatch');
  const old=new Map(baseline.rows.map(r=>[r.id,r]));
  requireValue(old.size===baseline.rows.length&&new Set(candidate.rows.map(r=>r.id)).size===candidate.rows.length,'comparison-duplicate-id');
  const regressions=[],improvements=[],newWrongCertainty=[];
  for(const row of candidate.rows){
    const prev=old.get(row.id);requireValue(prev&&prev.expected===row.expected&&prev.expectedDisposition===row.expectedDisposition&&prev.critical===row.critical,'comparison-case-mismatch');
    if(prev.passed&&!row.passed)regressions.push(row.id);
    if(!prev.passed&&row.passed)improvements.push(row.id);
    if(!prev.wrongCertainty&&row.wrongCertainty)newWrongCertainty.push(row.id);
  }
  return {status:'compared',regressions,improvements,newWrongCertainty,delta:{passed:candidate.summary.passed-baseline.summary.passed,wrongCertainty:candidate.summary.wrongCertainty.numerator-baseline.summary.wrongCertainty.numerator}};
}
export function gate(candidate,comparison,requireBaseline=false){
  const failedCritical=candidate.rows.filter(r=>r.critical&&!r.passed).map(r=>r.id);
  const errors=candidate.rows.filter(r=>r.error).map(r=>r.id);
  const reasons=[];
  if(failedCritical.length)reasons.push('critical-case-failure');
  if(errors.length)reasons.push('case-execution-error');
  if(comparison.regressions.length)reasons.push('baseline-passed-case-regression');
  if(comparison.newWrongCertainty.length)reasons.push('new-wrong-certainty');
  if(requireBaseline&&comparison.status!=='compared')reasons.push('baseline-required');
  return {passed:reasons.length===0,reasons,failedCritical,errors,baselineRequired:requireBaseline};
}

export const evaluationCategories=Object.freeze(['language','generation','memory','reasoning','abstention']);
export const evaluationNames=Object.freeze({language:'언어',generation:'생성',memory:'기억',reasoning:'추론',abstention:'유보'});
export const evaluationReportMaxBytes=5_000_000;
const domain=Object.freeze({language:['morph','morph-group'],generation:['conjugation','roundtrip','plan-refusal','conjugation-refusal'],memory:['legacy','legacy-reject','episode'],reasoning:['math','logic','compose'],abstention:['unknown','rule','logic','conjugation-refusal','plan-refusal']});
const booleanKinds=['morph','morph-group','legacy','legacy-reject','episode','unknown','plan-refusal','conjugation-refusal'];
const reasoningKinds=['logic','compose'];
const labels=['supported','refuted','unknown','conflict'];
const checkStates=['pass','fail','not-applicable'];
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const str=(x,n=200)=>typeof x==='string'&&x.length<=n;
const hex=(x,n)=>typeof x==='string'&&new RegExp('^[0-9a-f]{'+n+'}$').test(x);
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const keys=(x,expected)=>record(x)&&Object.keys(x).length===expected.length&&expected.every(k=>Object.hasOwn(x,k));
function insist(condition){requireValue(condition,'invalid-evaluation-report');}
// Follow only the bounded expected shape. Untrusted nested extras are never rendered.
function same(actual,expected){
 if(expected===null||typeof expected!=='object')return actual===expected;
 if(Array.isArray(expected))return Array.isArray(actual)&&actual.length===expected.length&&expected.every((v,i)=>same(actual[i],v));
 return keys(actual,Object.keys(expected))&&Object.entries(expected).every(([k,v])=>same(actual[k],v));
}
function validateRow(r){
 insist(keys(r,['id','category','kind','critical','expectedDisposition','expected','actual','disposition','passed','wrongCertainty','verification','semantic','storage','error','latencyMs']));
 insist(evaluationCategories.includes(r.category)&&domain[r.category].includes(r.kind)&&str(r.id,40)&&new RegExp('^'+r.category+'-[0-9]{3,4}$').test(r.id));
 insist(typeof r.critical==='boolean'&&typeof r.passed==='boolean'&&typeof r.wrongCertainty==='boolean'&&['answer','abstain'].includes(r.expectedDisposition)&&['answer','abstain','error'].includes(r.disposition)&&finite(r.latencyMs));
 const logic=reasoningKinds.includes(r.kind),boolean=booleanKinds.includes(r.kind);
 insist(logic?labels.includes(r.expected):boolean?typeof r.expected==='boolean':r.expected==='match');
 if(logic)insist(r.expectedDisposition===(['supported','refuted'].includes(r.expected)?'answer':'abstain'));
 if(r.expectedDisposition==='abstain')insist(['unknown','rule','logic','compose','legacy-reject','plan-refusal','conjugation-refusal'].includes(r.kind));
 const failed=r.error==='case-exception';
 insist(r.error===null||failed);
 insist(failed?(r.disposition==='error'&&r.actual===null):(r.disposition!=='error'&&(logic?[...labels,'available','unavailable'].includes(r.actual):boolean?typeof r.actual==='boolean':['match','mismatch'].includes(r.actual))));
 const proof=logic&&['supported','refuted'].includes(r.expected),sem=r.kind==='roundtrip',storage=r.category==='memory';
 for(const [field,required] of [['verification',proof],['semantic',sem],['storage',storage]]){
  insist(checkStates.includes(r[field]));
  insist(required?(failed?r[field]==='fail':r[field]!=='not-applicable'):r[field]==='not-applicable');
 }
 const passed=!failed&&r.expected===r.actual&&r.expectedDisposition===r.disposition&&(!proof||r.verification==='pass')&&(!sem||r.semantic==='pass')&&(!storage||r.storage==='pass');
 insist(r.passed===passed&&r.wrongCertainty===(!passed&&r.disposition==='answer'));
}
function validateRun(run,data,environment){
 insist(keys(run,['sha','dirty','release','bundleBytes','htmlBytes','fixtureHash','summary','categories','rows','coldStart']));
 insist(Array.isArray(run.rows)&&run.rows.length===data.caseCount&&run.fixtureHash===data.sha256&&(run.sha===null||hex(run.sha,40))&&str(run.release,40)&&run.release.length>0&&[true,false,null].includes(run.dirty));
 insist(int(run.bundleBytes,1,Number.MAX_SAFE_INTEGER)&&int(run.htmlBytes,1,Number.MAX_SAFE_INTEGER));
 const cold=run.coldStart;
 insist(keys(cold,['n','p50Ms','p95Ms','maxMs'])&&int(cold.n,1,50)&&cold.n===environment.coldSamples&&[cold.p50Ms,cold.p95Ms,cold.maxMs].every(finite)&&cold.p50Ms<=cold.p95Ms&&cold.p95Ms<=cold.maxMs);
 const seen=new Set();for(const row of run.rows){validateRow(row);insist(!seen.has(row.id));seen.add(row.id);}
 const summary=summarize(run.rows),categories=Object.fromEntries(evaluationCategories.map(k=>[k,summarize(run.rows.filter(r=>r.category===k))]));
 insist(same(run.summary,summary)&&same(run.categories,categories));
 return run;
}
export function validateEvaluationReport(report){
 insist(keys(report,['schemaVersion','generatedAt','targetRelease','dataset','environment','candidate','baseline','comparison','gate'])&&report.schemaVersion==='1.0');
 insist(str(report.generatedAt,40)&&Number.isFinite(Date.parse(report.generatedAt))&&new Date(report.generatedAt).toISOString()===report.generatedAt&&str(report.targetRelease,40)&&report.targetRelease.length>0);
 const d=report.dataset,e=report.environment;
 insist(keys(d,['version','split','sha256','labeler','independentHumanReview','holdout','caseCount'])&&str(d.version,100)&&d.version.length>0&&d.split==='development-regression'&&hex(d.sha256,64)&&str(d.labeler,300)&&d.independentHumanReview==='not-performed'&&d.holdout==='not-available'&&int(d.caseCount,1,1000));
 insist(keys(e,['node','platform','architecture','warmupPasses','measuredPasses','coldSamples','latencyDefinition','coldDefinition'])&&[e.node,e.platform,e.architecture].every(v=>str(v,50)&&v.length>0)&&int(e.warmupPasses,0,100)&&int(e.measuredPasses,1,100)&&int(e.coldSamples,1,50)&&str(e.latencyDefinition,500)&&str(e.coldDefinition,500));
 const c=validateRun(report.candidate,d,e),b=report.baseline===null?null:validateRun(report.baseline,d,e);
 const prev=new Map(b?.rows.map(r=>[r.id,r])??[]);
 if(b)for(const r of c.rows){const p=prev.get(r.id);insist(p&&p.category===r.category&&p.kind===r.kind);}
 const comparison=compareRuns(c,b);insist(same(report.comparison,comparison));
 insist(record(report.gate)&&typeof report.gate.baselineRequired==='boolean');
 const decision=gate(c,comparison,report.gate.baselineRequired);insist(same(report.gate,decision));
 return {report,c,b,regressions:comparison.regressions,improvements:comparison.improvements,newWrong:comparison.newWrongCertainty,passed:decision.passed,errors:decision.errors.length,critical:decision.failedCritical.length,prev};
}
export function parseEvaluationReport(raw){
 insist(typeof raw==='string'&&raw.length<=evaluationReportMaxBytes&&new TextEncoder().encode(raw).length<=evaluationReportMaxBytes);
 return validateEvaluationReport(JSON.parse(raw));
}
// A presentation adapter shared by the embedded panel and standalone viewer.
export function displaySummary(rows){
 const s=summarize(rows),ratio=v=>({n:v.numerator,d:v.denominator});
 return {accuracy:ratio(s.overallAccuracy),inScope:ratio(s.inScopeAccuracy),abstention:ratio(s.abstentionAccuracy),coverage:ratio(s.coverage),wrong:ratio(s.wrongCertainty),falseAssertion:{n:rows.filter(r=>r.expectedDisposition==='abstain'&&r.disposition==='answer').length,d:rows.filter(r=>r.expectedDisposition==='abstain').length},falseAbstention:{n:rows.filter(r=>r.expectedDisposition==='answer'&&r.disposition==='abstain').length,d:rows.filter(r=>r.expectedDisposition==='answer').length},proof:ratio(s.proofValidity),semantic:ratio(s.semanticPreservation),storage:ratio(s.storageSafety),critical:ratio(s.critical),errors:s.errors,p50:s.latency.p50Ms,p95:s.latency.p95Ms};
}
