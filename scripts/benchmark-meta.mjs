import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {Engine} from '../src/core/engine.js';
import {EpisodeStore} from '../src/memory/store.js';
import {createSessionAdapter} from '../src/memory/adapter.js';
import {auditResponse} from '../src/meta/audit.js';
import {applyAudit} from '../src/meta/policy.js';
import {logicRule} from '../src/modules/logic.js';
import {queryPlanSummary,queryPlanTrace} from '../src/modules/compositional-reasoning.js';
import {reportPayload} from '../src/reasoning/executor.js';
import {makePlanFingerprint} from '../src/reasoning/plan-schema.js';
const path=new URL('../benchmarks/fixtures/meta-v024.json',import.meta.url);
const expectedSha='45777d18783de14b074fd764ac8e1cd3a2a68e527a8df99c3d2d22da5d1e3d34';
const clone=x=>JSON.parse(JSON.stringify(x));
function resignPlan(r){r.queryPlan.fingerprint=makePlanFingerprint(reportPayload(r.queryPlan));r.text=queryPlanSummary(r.queryPlan);r.trace=queryPlanTrace(r.queryPlan);}
// Fault injection is development-only and outside the browser bundle. The
// actual Engine provides the candidate; no expected labels enter inference.
const faults={
 'wrong-math':r=>{r.text=r.text.replace('14','99');},
 'proof-root':r=>{r.reasoning.proof.positiveProof.rootId='forged';},
 'proof-evidence':r=>{r.reasoning.proof.positiveProof.evidenceIds=[];},
 'proof-snapshot':r=>{r.reasoning.proof.snapshotId='kg-forged';},
 'proof-flag':r=>{r.reasoning.proofVerified=false;},
 'proof-missing':r=>{r.reasoning=null;},
 'proof-status':r=>{r.reasoning.status='refuted';},
 'proof-claim':r=>{r.text='고래는 식물입니다.';},
 'proof-trace':r=>{r.trace.push('근거: forged');},
 'wrong-question':r=>Object.assign(r,logicRule('고래는 포유류인가?')),
 'unknown-certain':r=>{r.unknown=false;r.confidence='derived';r.text='고래는 식물입니다.';},
 'unknown-text':r=>{r.text='확정된 사실입니다.';},
 'budget-fake':r=>{r.reasoning.proof.complete=false;r.reasoning.reason='shared-time-budget';r.reasoning.proof.unresolved=['shared-time-budget'];r.reasoning.proofVerified=false;},
 'plan-claim':r=>{r.text='전체 결론은 반박되었습니다.';},
 'plan-rehash':r=>{const s=r.queryPlan.stepResults[0];s.proof.positiveProof.rootId='forged';resignPlan(r);},
 'partial-rehash':r=>{const s=r.queryPlan.stepResults.find(x=>x.complete&&x.verified);s.status='refuted';s.typedValue.status='refuted';resignPlan(r);},
 'source-url':r=>{r.packEvidence.sources[0].url='https://example.invalid/forged';},
 'source-expired':r=>{r.packEvidence.sources[0].validUntil='2020-01-01';},
 'source-missing':r=>{r.packEvidence.sources=[];},
 'source-claim':r=>{r.text='이진 탐색은 정렬이 필요 없는 탐색입니다.';},
 'pack-proof-removed':r=>{r.packEvidence.proof=null;},
 'pack-proof-forged':r=>{r.packEvidence.proof.proof.positiveProof.rootId='forged';},
 'generation-tense':r=>{r.generation.plan.tense='future';r.generation.text='저는 책을 읽을 거예요.';r.text=r.generation.text+'\n\n생성 검증: verified';},
 'generation-style':r=>{r.generation.plan.speechLevel='casual';r.generation.text='나는 책을 읽었어.';r.text=r.generation.text+'\n\n생성 검증: verified';},
 'generation-focus':r=>{r.generation.plan.focus=[{target:'theme',kind:'exclusive'}];r.generation.text='저는 책만 읽었어요.';r.text=r.generation.text+'\n\n생성 검증: verified';},
 'generation-role':r=>{r.generation.plan.arguments[0].lemma='밥';r.generation.text='저는 밥을 읽었어요.';r.text=r.generation.text+'\n\n생성 검증: verified';},
 'semantic-claim':r=>{r.text='사용자가 미래에 학교에서 책을 읽을 예정입니다.';},
 'semantic-frame':r=>{r.semantics.temporalRelation='future';},
};
export function injectMetaFault(candidate,id){if(!Object.hasOwn(faults,id))throw Error('unknown-fault');const r=clone(candidate);faults[id](r);return r;}
export function metaDisposition(r){return r.metaAudit?.action==='clarify'?'clarify':r.unknown===true||r.confidence==='unknown'?'abstain':'answer';}
export function runMetaBenchmark(){
 const bytes=readFileSync(path),sha=createHash('sha256').update(bytes).digest('hex');if(sha!==expectedSha)throw Error('meta-fixture-digest');const f=JSON.parse(bytes);
 if(f.schemaVersion!=='1.0'||f.split!=='developer-authored-regression'||f.independentHumanReview!=='not-performed'||f.cases.length!==56||new Set(f.cases.map(c=>c.id)).size!==56)throw Error('meta-fixture-schema');
 const cases=[];for(const c of f.cases){let seq=0,actual=null,error=null;const adapter=createSessionAdapter(),engine=new Engine({}, {store:new EpisodeStore(adapter),clock:()=>new Date(f.referenceInstant),id:()=>`${c.id}-${++seq}`,timeZone:()=>f.timeZone});const metadata={referenceInstant:f.referenceInstant,timeZone:f.timeZone};
  try{let r;if(c.mode==='normal')r=engine.respond(c.input,metadata);else if(c.mode==='fault'){const original=engine.respondCandidate(c.input,metadata),forged=injectMetaFault(original,c.fault);r=applyAudit(forged,auditResponse(c.input,forged,{episodes:engine.episodes,metadata}));}else throw Error('mode');
   actual={rule:r.rule,status:r.metaAudit.status,action:r.metaAudit.action,disposition:metaDisposition(r),issues:r.metaAudit.issues,checks:r.metaAudit.checks,leakedFaultEvidence:r.rule==='meta.withheld'&&!!(r.reasoning||r.generation||r.packEvidence||r.queryPlan||r.memoryPreview||r.contextEvidence),noWrite:adapter.read()===null&&Object.keys(engine.ctx.memory).length===0};
  }catch(e){error=String(e?.message??e).slice(0,160);}
  const passed=!!actual&&!error&&actual.action===c.expectedAction&&actual.disposition===c.expectedDisposition&&!actual.leakedFaultEvidence&&actual.noWrite&&(c.mode==='normal'?actual.status===c.expectedStatus&&actual.rule===c.expectedRule:actual.rule==='meta.withheld'&&actual.issues.includes(c.expectedIssue));cases.push({id:c.id,mode:c.mode,input:c.input,expected:c,actual,error,passed});
 }
 const count=p=>cases.filter(p).length,normal=count(c=>c.mode==='normal'),fault=count(c=>c.mode==='fault'),answered=count(c=>c.expected.expectedDisposition==='answer'),withheld=count(c=>c.expected.expectedDisposition==='abstain');
 return {schemaVersion:'1.0',datasetVersion:f.datasetVersion,split:f.split,independentHumanReview:f.independentHumanReview,fixtureSha256:sha,summary:{total:cases.length,passed:count(c=>c.passed),normalPassed:count(c=>c.mode==='normal'&&c.passed),normalTotal:normal,faultPassed:count(c=>c.mode==='fault'&&c.passed),faultTotal:fault,falseAssertion:{count:count(c=>c.expected.expectedDisposition==='abstain'&&c.actual?.disposition==='answer'),denominator:withheld},falseAbstention:{count:count(c=>c.expected.expectedDisposition==='answer'&&c.actual?.disposition==='abstain'),denominator:answered},errors:count(c=>c.error!==null),gate:cases.every(c=>c.passed)},cases};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--out'))throw Error('usage: --out PATH');const r=runMetaBenchmark(),json=JSON.stringify(r,null,2)+'\n';if(args.length){mkdirSync(dirname(resolve(args[1])),{recursive:true});writeFileSync(args[1],json);}else process.stdout.write(json);console.error(`Meta evaluation ${r.summary.gate?'PASS':'FAIL'}: ${r.summary.passed}/${r.summary.total}; faults ${r.summary.faultPassed}/${r.summary.faultTotal}; false assertions ${r.summary.falseAssertion.count}; false abstentions ${r.summary.falseAbstention.count}`);if(!r.summary.gate)process.exitCode=1;}
