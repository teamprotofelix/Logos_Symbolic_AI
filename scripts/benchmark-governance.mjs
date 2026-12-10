import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {governanceBase,governanceDependencies,sealContribution,evaluateContribution,appendGovernanceReview,evaluatePortfolio,createLearningContribution,parseGovernanceJson} from '../src/governance/contribution.js';
import {reasoningFingerprint} from '../src/reasoning/schema.js';
import {bundledKnowledgePacks} from '../src/knowledge/catalog.js';
import {LearningSession} from '../src/learning/proposals.js';
const fixturePath=new URL('../benchmarks/fixtures/governance-v026.json',import.meta.url);
const fixtureDigest='c79b321ab0129eee7e15fa6c35bcdc519015dd3deffb340811052799de9d8807';
export const fixedDate='2026-12-10';
const opts={asOf:fixedDate};
const clone=x=>JSON.parse(JSON.stringify(x));
const checks=['source','rights','privacy','tests','rollback'];
const source={title:'Synthetic regression case',url:null,locator:'Developer test example',license:'unverified',verification:'unverified'};
const testCase={id:'case-whale',dataset:'public',subject:'고래',predicate:'is_a',object:'동물',polarity:'positive',expected:'supported'};
export function exampleBody(changes={}){return {schemaVersion:'1.0',id:'sample-contribution',revision:1,previousRevision:null,reviewDate:fixedDate,base:governanceBase(),kind:'benchmark',author:{id:'author-a',role:'ai'},reason:'Synthetic public regression example',source:clone(source),dependencies:clone(governanceDependencies()),impact:['Review-only benchmark proposal'],rollback:'Discard candidate; restore the prior reviewed Git revision',payload:{suite:'typed-proof-regression',operation:'add'},tests:[clone(testCase)],...changes};}
const bundle=b=>({revisions:[sealContribution(b)]});
const evalCase=b=>evaluateContribution(b,opts);
const review=(b,who,role,decision,checks0=[])=>appendGovernanceReview(b,{id:who,role},decision,'Synthetic review record',checks0,opts);
function add(b,who,role,decision,checks0=[]){const r=review(b,who,role,decision,checks0);if(!r.ok)throw Error('test-review-failed:'+r.report.error);return r.bundle;}
function packBody(operation='replace',mutate=()=>{}){const p=clone(bundledKnowledgePacks.find(x=>x.id==='astronomy'));const s=p.sources[0];if(operation==='replace')p.version='1.0.1';mutate(p);return exampleBody({kind:'knowledge-pack',source:{title:s.title,url:s.url,locator:'Synthetic structural check only',license:s.rights,verification:'unverified'},payload:{operation,pack:operation==='retire'?{id:p.id,version:p.version}:p},tests:[{id:'earth',dataset:'pack',subject:'astronomy.earth',predicate:'instance_of',object:'astronomy.planet',polarity:'positive',expected:operation==='retire'?'unknown':'supported'}]});}
function learned(){const s=new LearningSession({clock:()=>new Date(fixedDate+'T00:00:00Z')}),p=s.preview({groupId:'manual',kind:'knowledge',example:'지식팩: 공개 가상 개념',expected:'출처가 없으면 판단을 유보한다.',judgment:'review',source:'',license:'unverified'});const a=s.approve(p.token,true);return JSON.parse(s.exportPackage(a.id,'json',true).text);}
const cases={
 'benchmark-valid':()=>evalCase(bundle(exampleBody())),
 'rule-valid':()=>evalCase(bundle(exampleBody({kind:'rule',payload:{ruleId:'is_a.transitive',operation:'revise',rationale:'Review the typed transitive rule'}}))),
 'unknown-preserved':()=>evalCase(bundle(exampleBody({tests:[{...testCase,object:'식물',expected:'unknown'}]}))),
 'wrong-expected':()=>evalCase(bundle(exampleBody({tests:[{...testCase,expected:'refuted'}]}))),
 'duplicate-test-id':()=>evalCase(bundle(exampleBody({tests:[testCase,testCase]}))),
 'duplicate-test-target':()=>evalCase(bundle(exampleBody({tests:[testCase,{...testCase,id:'another'}]}))),
 'learning-import':()=>evalCase({revisions:[createLearningContribution(learned(),{id:'learn-example',author:{id:'author-a',role:'human'},reason:'Synthetic example',source,reviewDate:fixedDate})]}),
 'learning-raw-chat':()=>evalCase(bundle(exampleBody({kind:'learning',payload:{...learned(),chat:['private']},tests:[]}))),
 'learning-fake-fact':()=>{const p=learned();p.expectation.status='verified';return evalCase(bundle(exampleBody({kind:'learning',payload:p,tests:[]})));},
 'learning-misleading-count':()=>{const p=learned();p.observation.count=3;return evalCase(bundle(exampleBody({kind:'learning',payload:p,tests:[]})));},
 'body-tamper':()=>{const b=bundle(exampleBody());b.revisions[0].body.reason='Modified';return evalCase(b);},
 'stale-base':()=>evalCase(bundle(exampleBody({base:{...governanceBase(),release:'0.2.5'}}))),
 'stale-dependency':()=>{const b=exampleBody();b.dependencies[0].sha256='0'.repeat(64);return evalCase(bundle(b));},
 'missing-dependency':()=>{const b=exampleBody();b.dependencies.pop();return evalCase(bundle(b));},
 'unsafe-reason':()=>evalCase(bundle(exampleBody({reason:'<img src=x onerror=evil()>'}))),
 'unsafe-email':()=>evalCase(bundle(exampleBody({reason:'fake@example.invalid'}))),
 'source-forged':()=>evalCase(bundle(exampleBody({source:{...source,verification:'verified'}}))),
 'source-url':()=>evalCase(bundle(exampleBody({source:{...source,url:'javascript:alert(1)'}}))),
 'rule-code':()=>evalCase(bundle(exampleBody({kind:'rule',payload:{ruleId:'is_a.transitive',operation:'revise',rationale:'Proposed review',code:'return true;'}}))),
 'rule-invalid-id':()=>evalCase(bundle(exampleBody({kind:'rule',payload:{ruleId:'arbitrary',operation:'revise',rationale:'Proposed review'}}))),
 'ai-recommend':()=>evalCase(add(bundle(exampleBody()),'reviewer-ai','ai','recommend')),
 'ai-approve':()=>review(bundle(exampleBody()),'reviewer-ai','ai','approve',checks).report,
 'self-approve':()=>review(bundle(exampleBody()),'author-a','ai','approve',checks).report,
 'one-human':()=>evalCase(add(bundle(exampleBody()),'reviewer-a','human','approve',checks)),
 'two-human':()=>evalCase(add(add(bundle(exampleBody()),'reviewer-a','human','approve',checks),'reviewer-b','human','approve',checks)),
 'same-human-twice':()=>evalCase(add(add(bundle(exampleBody()),'reviewer-a','human','approve',checks),'reviewer-a','human','approve',checks)),
 'incomplete-approval':()=>review(bundle(exampleBody()),'reviewer-a','human','approve',['source']).report,
 'role-change':()=>review(add(bundle(exampleBody()),'reviewer-a','ai','recommend'),'reviewer-a','human','approve',checks).report,
 'objection':()=>evalCase(add(add(add(bundle(exampleBody()),'reviewer-a','human','approve',checks),'reviewer-b','human','approve',checks),'reviewer-c','human','reject')),
 'appeal':()=>evalCase(add(add(bundle(exampleBody()),'reviewer-a','human','request-changes'),'author-a','ai','appeal')),
 'withdrawal':()=>evalCase(add(add(add(bundle(exampleBody()),'reviewer-a','human','approve',checks),'reviewer-b','human','approve',checks),'reviewer-a','human','withdraw')),
 'review-tamper':()=>{const b=add(bundle(exampleBody()),'reviewer-a','human','approve',checks);b.revisions[0].reviews[0].event.note='Modified';return evalCase(b);},
 'revision-reset':()=>{const b=add(add(bundle(exampleBody()),'reviewer-a','human','approve',checks),'reviewer-b','human','approve',checks),prior=b.revisions[0];b.revisions.push(sealContribution({...clone(prior.body),revision:2,previousRevision:reasoningFingerprint(prior),reason:'Revised synthetic proposal'}));return evalCase(b);},
 'revision-tamper':()=>{const b=bundle(exampleBody());b.revisions.push(sealContribution({...exampleBody(),revision:2,previousRevision:'0'.repeat(64)}));return evalCase(b);},
 'portfolio-duplicate':()=>{const b=bundle(exampleBody());return evaluatePortfolio({cases:[b,b]},opts);},
 'portfolio-conflict':()=>evaluatePortfolio({cases:[bundle(exampleBody()),bundle(exampleBody({id:'other',tests:[{...testCase,expected:'refuted'}]}))]},opts),
 'pack-valid':()=>evalCase(bundle(packBody())),
 'pack-version':()=>evalCase(bundle(packBody('replace',p=>{p.version='1.0.0';}))),
 'pack-dangling':()=>evalCase(bundle(packBody('replace',p=>{p.propositions[0].object='astronomy.absent';}))),
 'pack-rights':()=>evalCase(bundle(packBody('replace',p=>{p.sources[0].rights='MIT';}))),
 'pack-source-mismatch':()=>{const b=packBody();b.source.url='https://example.invalid/fake';return evalCase(bundle(b));},
 'pack-alias':()=>evalCase(bundle(packBody('replace',p=>{p.entries[0].aliases.push(p.entries[1].label); }))),
 'pack-opposite':()=>evalCase(bundle(packBody('replace',p=>{const original=p.propositions.find(x=>x.subject==='astronomy.earth'&&x.object==='astronomy.planet')??p.propositions[0];p.propositions.push({...clone(original),id:'astronomy.synthetic-opposite',polarity:original.polarity==='positive'?'negative':'positive',locator:'SYNTHETIC TEST ONLY'});}))),
 'pack-retire':()=>evalCase(bundle(packBody('retire'))),
 'proto-json':()=>parseGovernanceJson('{"__proto__":{"polluted":true}}'),
};
export function runGovernanceBenchmark(){const bytes=readFileSync(fixturePath),hash=createHash('sha256').update(bytes).digest('hex');if(hash!==fixtureDigest)throw Error('governance-fixture-digest');const f=JSON.parse(bytes);if(f.schemaVersion!=='1.0'||f.split!=='developer-authored-regression'||f.independentHumanReview!=='not-performed'||f.cases.length!==45||new Set(f.cases.map(x=>x.id)).size!==45)throw Error('governance-fixture-schema');const rows=f.cases.map(c=>{try{const r=cases[c.id]();const actual=r.ok?(r.status??'valid'):(r.error??'invalid');return {id:c.id,expected:c.expected,actual,passed:actual===c.expected&&r.automaticApply!==true&&r.mergeAuthorized!==true&&r.authenticated!==true};}catch{return {id:c.id,expected:c.expected,actual:'exception',passed:false};}});const passed=rows.filter(x=>x.passed).length;return {schemaVersion:'1.0',fixtureSha256:hash,split:f.split,independentHumanReview:f.independentHumanReview,summary:{total:rows.length,passed,gate:passed===rows.length},rows};}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--out'))throw Error('usage: --out PATH');const r=runGovernanceBenchmark(),json=JSON.stringify(r,null,2)+'\n';if(args.length)writeFileSync(args[1],json);else console.log(json);console.error(`Governance ${r.summary.passed}/${r.summary.total}`);if(!r.summary.gate)process.exitCode=1;}
