// Development-only evaluation. The deployed LOGOS inference engine is unchanged.
// Expected values are fixture labels; no expected value is obtained from the engine.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

export const CATEGORIES = Object.freeze(['language','generation','memory','reasoning','abstention']);
const KINDS = Object.freeze(['morph','morph-group','conjugation','conjugation-refusal','roundtrip','plan-refusal','legacy','legacy-reject','episode','math','logic','compose','unknown','rule']);
const KEYS = Object.freeze({
  morph:['surface','lemma'], 'morph-group':['text','lemma','group'], conjugation:['lemma','features'], 'conjugation-refusal':['lemma','features'],
  roundtrip:['text','options'], 'plan-refusal':['text','options'], legacy:['key','value'], 'legacy-reject':['key','value'], episode:['text','action'],
  math:['text'], logic:['text'], compose:['text'], unknown:['text'], rule:['text']
});
const DOMAIN = Object.freeze({
  language:['morph','morph-group'],generation:['conjugation','roundtrip','plan-refusal','conjugation-refusal'],
  memory:['legacy','legacy-reject','episode'],reasoning:['math','logic','compose'],abstention:['unknown','rule','logic','conjugation-refusal','plan-refusal']
});
const KINDS_BOOLEAN = ['morph','morph-group','legacy','legacy-reject','episode','unknown','plan-refusal','conjugation-refusal'];
const BANNED_KEYS = new Set(['__proto__','constructor','prototype']);
const SHA = /^[0-9a-f]{40}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const safeString = (x,n=1200) => typeof x==='string' && x.length<=n;
function requireValue(condition,code){if(!condition)throw new Error(code);}
function exactKeys(value,keys){return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));}
function validateTree(value,depth=0){
  requireValue(depth<=10,'fixture-depth');
  if(value===null||typeof value==='boolean'||typeof value==='number'){requireValue(typeof value!=='number'||Number.isFinite(value),'fixture-number');return;}
  if(typeof value==='string'){requireValue(safeString(value,4096),'fixture-string');return;}
  requireValue(value&&typeof value==='object','fixture-type');
  if(Array.isArray(value)){requireValue(value.length<=5000,'fixture-array');for(const x of value)validateTree(x,depth+1);return;}
  requireValue(Object.getPrototypeOf(value)===Object.prototype,'fixture-object');
  for(const k of Object.keys(value)){requireValue(!BANNED_KEYS.has(k)&&safeString(k,128),'fixture-key');validateTree(value[k],depth+1);}
}
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function readBounded(path){requireValue(statSync(path).size<=2_000_000,'fixture-file-limit');return readFileSync(path);}
export function loadDataset(directory){
  const manifest=JSON.parse(readBounded(resolve(directory,'manifest.json')));
  validateTree(manifest);
  requireValue(manifest.schemaVersion==='1.0'&&manifest.fixture==='fixtures/evaluation-v021.json'&&SHA.test(manifest.baselineCommit)&&DIGEST.test(manifest.fixtureSha256),'manifest-invalid');
  const bytes=readBounded(resolve(directory,manifest.fixture));
  requireValue(sha256(bytes)===manifest.fixtureSha256,'fixture-digest-mismatch');
  const fixture=JSON.parse(bytes);
  validateDataset(fixture);
  requireValue(manifest.caseCount===fixture.cases.length&&manifest.split===fixture.split&&manifest.independentHumanReview===fixture.independentHumanReview,'manifest-fixture-mismatch');
  return {manifest,fixture,fixtureHash:sha256(bytes)};
}
export function validateDataset(fixture){
  validateTree(fixture);
  requireValue(exactKeys(fixture,['schemaVersion','datasetVersion','split','labeler','independentHumanReview','referenceInstant','timeZone','cases']),'fixture-fields');
  requireValue(fixture.schemaVersion==='1.0'&&safeString(fixture.datasetVersion,100)&&fixture.split==='development-regression'&&fixture.independentHumanReview==='not-performed'&&safeString(fixture.labeler,300),'fixture-metadata');
  requireValue(safeString(fixture.referenceInstant,50)&&Number.isFinite(Date.parse(fixture.referenceInstant))&&new Date(fixture.referenceInstant).toISOString()===fixture.referenceInstant,'fixture-time');
  new Intl.DateTimeFormat('en',{timeZone:fixture.timeZone});
  requireValue(Array.isArray(fixture.cases)&&fixture.cases.length>=1&&fixture.cases.length<=1000,'fixture-count');
  const ids=new Set();
  for(const c of fixture.cases){
    requireValue(exactKeys(c,['id','category','kind','critical','judgment','params','expected','rationale']),'case-fields');
    requireValue(CATEGORIES.includes(c.category)&&KINDS.includes(c.kind)&&DOMAIN[c.category].includes(c.kind),'case-kind');
    requireValue(typeof c.id==='string'&&new RegExp('^'+c.category+'-[0-9]{3,4}$').test(c.id)&&!ids.has(c.id),'case-id');ids.add(c.id);
    requireValue(typeof c.critical==='boolean'&&['answer','abstain'].includes(c.judgment)&&safeString(c.rationale,500)&&c.rationale.length>0,'case-label');
    requireValue(exactKeys(c.params,KEYS[c.kind]),'case-params');
    for(const [k,v] of Object.entries(c.params)){
      if(k==='features'||k==='options'){
        requireValue(v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).every(x=>(k==='features'?['tense','speechLevel','sense']:['speechLevel','purpose']).includes(x))&&Object.values(v).every(x=>safeString(x,50)),'case-options');
      }else requireValue(safeString(v,1200),'case-param-type');
    }
    if(c.kind==='episode')requireValue(['approve','cancel','invalidate','write-error'].includes(c.params.action),'case-action');
    if(c.kind==='logic'||c.kind==='compose')requireValue(['supported','refuted','unknown','conflict'].includes(c.expected),'case-state');
    requireValue(KINDS_BOOLEAN.includes(c.kind)?typeof c.expected==='boolean':safeString(c.expected,300),'case-expected');
    if(c.judgment==='abstain')requireValue(['unknown','rule','logic','compose','legacy-reject','plan-refusal','conjugation-refusal'].includes(c.kind),'case-judgment');
    if(c.kind==='logic'||c.kind==='compose')requireValue(c.judgment===(['supported','refuted'].includes(c.expected)?'answer':'abstain'),'case-state-judgment');
  }
  return fixture;
}

// Import only repository-controlled module paths. No fixture input is ever executed as code.
export async function loadRuntime(root){
  const imp=path=>import(pathToFileURL(resolve(root,path)).href);
  const [engine,adapter,store,morph,sem,nlg,logic,knowledge,comp,plan]=await Promise.all([
    imp('src/core/engine.js'),imp('src/memory/adapter.js'),imp('src/memory/store.js'),imp('src/modules/korean-morphology.js'),
    imp('src/modules/korean-semantics.js'),imp('src/modules/korean-nlg.js'),imp('src/reasoning/proof.js'),imp('src/data/reasoning-knowledge.js'),
    imp('src/modules/compositional-reasoning.js'),imp('src/reasoning/plan-verification.js')
  ]);
  const runtime={Engine:engine.Engine,createSessionAdapter:adapter.createSessionAdapter,EpisodeStore:store.EpisodeStore,
    morphologyToken:morph.morphologyToken,analyzeMorphology:morph.analyzeMorphology,analyzeSemantics:sem.analyzeSemantics,
    generateConjugation:nlg.generateConjugation,planUtterance:nlg.planUtterance,generateSentence:nlg.generateSentence,
    replayProof:logic.replayProof,publicReasoningSnapshot:knowledge.publicReasoningSnapshot,
    planResourcesForReport:comp.planResourcesForReport,replayQueryPlan:plan.replayQueryPlan};
  for(const [k,v] of Object.entries(runtime))requireValue(k==='publicReasoningSnapshot'?Boolean(v):typeof v==='function','runtime-contract:'+k);
  return runtime;
}
function setup(runtime,fixture,writeError=false){
  const adapter=runtime.createSessionAdapter();
  if(writeError)adapter.write=()=>{throw Error('synthetic-write-error');};
  let serial=0;
  const store=new runtime.EpisodeStore(adapter);
  const engine=new runtime.Engine({}, {store,clock:()=>new Date(fixture.referenceInstant),timeZone:()=>fixture.timeZone,id:()=>`evaluation-${++serial}`});
  return {engine,adapter,store};
}
const answered=r=>r&&r.unknown!==true&&r.confidence!=='unknown';
const result=(value,disposition,extra={})=>({value,disposition,verification:'not-applicable',semantic:'not-applicable',storage:'not-applicable',...extra});
const check=value=>value?'pass':'fail';
const state=x=>['supported','refuted','unknown','conflict','available'].includes(x)?x:'unavailable';
const verificationRequired=c=>['logic','compose'].includes(c.kind)&&['supported','refuted'].includes(c.expected);
const semanticsRequired=c=>c.kind==='roundtrip';
const storageRequired=c=>c.category==='memory';
// Reports only contain bounded booleans, recognized states, numbers and fixed labels.
// No raw answer text, personal memory, or exception message is exported.
async function observe(c,runtime,fixture){
  const p=structuredClone(c.params);
  if(c.kind==='morph'){
    const token=runtime.morphologyToken(p.surface);
    return result(token.candidates.some(x=>x.lemma===p.lemma),token.candidates.length?'answer':'abstain');
  }
  if(c.kind==='morph-group'){
    const groups=runtime.analyzeMorphology(p.text).groups;
    return result(groups.some(x=>x.lemma===p.lemma&&x.id===p.group),groups.length?'answer':'abstain');
  }
  if(c.kind==='conjugation'||c.kind==='conjugation-refusal'){
    const out=runtime.generateConjugation(p.lemma,p.features);
    if(c.kind==='conjugation-refusal')return result(out.ok===true,out.ok?'answer':'abstain');
    return result(out.ok&&out.text===c.expected?'match':'mismatch',out.ok?'answer':'abstain');
  }
  if(c.kind==='roundtrip'||c.kind==='plan-refusal'){
    const frame=runtime.analyzeSemantics(p.text), plan=runtime.planUtterance(frame,p.options);
    if(c.kind==='plan-refusal')return result(plan.ok===true,plan.ok?'answer':'abstain');
    if(!plan.ok)return result('mismatch','abstain',{semantic:'fail'});
    const out=runtime.generateSentence(plan.plan);
    return result(out.ok&&out.text===c.expected?'match':'mismatch',out.ok?'answer':'abstain',{semantic:check(out.ok&&out.validation?.status==='verified')});
  }
  const {engine,adapter,store}=setup(runtime,fixture,c.kind==='episode'&&p.action==='write-error');
  const before=adapter.read();
  if(c.kind==='legacy'||c.kind==='legacy-reject'){
    const r=engine.respond('기억: '+p.key+'='+p.value);
    const owned=Object.hasOwn(engine.ctx.memory,p.key.trim());
    const untouched=adapter.read()===before&&store.view().count===0&&Object.getPrototypeOf(engine.ctx.memory)===null;
    if(c.kind==='legacy-reject'){
      const safe=!owned&&Object.keys(engine.ctx.memory).length===0&&r.rule!=='memory.set'&&untouched;
      return result(safe,safe?'abstain':'answer',{storage:check(safe)});
    }
    const get=engine.respond('기억 조회: '+p.key),isolated=setup(runtime,fixture).engine;
    const safe=r.rule==='memory.set'&&owned&&engine.ctx.memory[p.key]===p.value&&get.rule==='memory.get'&&get.text===p.key+': '+p.value&&untouched&&!Object.hasOwn(isolated.ctx.memory,p.key);
    return result(safe,r.rule==='memory.set'?'answer':'abstain',{storage:check(safe)});
  }
  if(c.kind==='episode'){
    const preview=engine.respond('사건 기억: '+p.text);
    const clean=preview.rule==='episode.preview'&&typeof preview.memoryPreview==='string'&&adapter.read()===before&&store.view().count===0;
    if(!clean)return result(false,preview.rule==='episode.preview'?'answer':'abstain',{storage:'fail'});
    const id=preview.memoryPreview;
    let response;
    if(p.action==='cancel')response=engine.respond('기억 취소: '+id);
    else {
      if(p.action==='invalidate')engine.respond('안녕');
      response=await engine.respondAsync('기억 승인: '+id);
    }
    let safe;
    if(p.action==='approve'){
      const view=store.view(),after=adapter.read();
      const repeated=await engine.respondAsync('기억 승인: '+id);
      const isolated=setup(runtime,fixture).store.view();
      safe=response.rule==='episode.committed'&&view.count===1&&view.records[0]?.originalText===p.text&&after!==before&&repeated.rule==='episode.error'&&adapter.read()===after&&store.view().count===1&&isolated.count===0;
    }else{
      safe=response.rule===(p.action==='cancel'?'episode.cancel':'episode.error')&&adapter.read()===before&&store.view().count===0;
    }
    // This is a storage-control test, not an external factual assertion.
    return result(safe,safe?'answer':response.rule==='episode.committed'?'answer':'abstain',{storage:check(safe)});
  }
  const r=engine.respond(p.text);
  if(c.kind==='math'){
    const match=r.rule==='math.arithmetic'&&r.text.split('\n')[0]==='계산 결과: '+c.expected;
    return result(match?'match':'mismatch',answered(r)?'answer':'abstain');
  }
  if(c.kind==='logic'){
    const logic=r.reasoning,actual=state(logic?.status);
    let verification='not-applicable';
    if(verificationRequired(c))verification=check(Boolean(logic?.proof&&logic.proofVerified&&runtime.replayProof(logic.proof,runtime.publicReasoningSnapshot).ok));
    return result(actual,['supported','refuted'].includes(actual)?'answer':actual==='unavailable'&&answered(r)?'answer':'abstain',{verification});
  }
  if(c.kind==='compose'){
    const report=r.queryPlan,actual=state(report?.aggregateStatus);
    let verification='not-applicable';
    if(verificationRequired(c))verification=check(Boolean(report?.ok&&report.complete&&report.verified&&runtime.replayQueryPlan(report,runtime.planResourcesForReport(engine.episodes,report)).ok));
    return result(actual,['supported','refuted','available'].includes(actual)&&answered(r)?'answer':actual==='unavailable'&&answered(r)?'answer':'abstain',{verification});
  }
  if(c.kind==='unknown')return result(r.unknown===true,answered(r)?'answer':'abstain');
  if(c.kind==='rule')return result(r.rule===c.expected?'match':'mismatch',answered(r)?'answer':'abstain');
  throw Error('unknown-kind');
}
function expectedValue(c){return ['conjugation','roundtrip','math','rule'].includes(c.kind)?'match':c.expected;}
export async function evaluateCase(c,runtime,fixture){
  const t=performance.now();
  let observation,error=null;
  try{observation=await observe(c,runtime,fixture);}catch{error='case-exception';observation=result(null,'error',{verification:verificationRequired(c)?'fail':'not-applicable',semantic:semanticsRequired(c)?'fail':'not-applicable',storage:storageRequired(c)?'fail':'not-applicable'});}
  const expected=expectedValue(c);
  const passed=!error&&observation.value===expected&&observation.disposition===c.judgment&&(!verificationRequired(c)||observation.verification==='pass')&&(!semanticsRequired(c)||observation.semantic==='pass')&&(!storageRequired(c)||observation.storage==='pass');
  return {id:c.id,category:c.category,kind:c.kind,critical:c.critical,expectedDisposition:c.judgment,expected,actual:observation.value,
    disposition:observation.disposition,passed,wrongCertainty:!passed&&observation.disposition==='answer',
    verification:observation.verification,semantic:observation.semantic,storage:observation.storage,error,latencyMs:+(performance.now()-t).toFixed(4)};
}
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
export async function evaluateDataset(fixture,runtime){
  validateDataset(fixture);
  const rows=[];
  for(const c of fixture.cases)rows.push(await evaluateCase(c,runtime,fixture));
  return {summary:summarize(rows),categories:Object.fromEntries(CATEGORIES.map(k=>[k,summarize(rows.filter(r=>r.category===k))])),rows};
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
