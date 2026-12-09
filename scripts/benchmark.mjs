// Candidate and baseline use the same evaluator and frozen case labels.
import {readFileSync,writeFileSync,mkdirSync,statSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {loadDataset,loadRuntime,evaluateDataset,compareRuns,gate,latencyStats} from './evaluation-core.mjs';
import {validateEvaluationReport} from '../src/evaluation/report.js';
const project=fileURLToPath(new URL('..',import.meta.url));
const flags=new Map();
for(let i=2;i<process.argv.length;i++){
  const arg=process.argv[i];
  if(!['--root','--baseline','--out','--expected-baseline-sha','--require-baseline'].includes(arg)||flags.has(arg))throw Error('invalid-argument: '+arg);
  if(arg==='--require-baseline')flags.set(arg,true);
  else {const value=process.argv[++i];if(!value||value.startsWith('--'))throw Error('missing-value: '+arg);flags.set(arg,value);}
}
const root=resolve(flags.get('--root')??project),base=flags.has('--baseline')?resolve(flags.get('--baseline')):null;
if(flags.has('--expected-baseline-sha')&&!/^[0-9a-f]{40}$/.test(flags.get('--expected-baseline-sha')))throw Error('invalid-baseline-sha');
if(flags.has('--require-baseline')&&!base)throw Error('baseline-required');
if(flags.has('--expected-baseline-sha')&&!base)throw Error('baseline-required');
if(base===root)throw Error('candidate-and-baseline-must-be-distinct-checkouts');
const {manifest,fixture,fixtureHash}=loadDataset(resolve(project,'benchmarks'));
function git(root,...args){const p=spawnSync('git',['-C',root,...args],{encoding:'utf8',timeout:10000});return p.status===0?p.stdout.trim():null;}
function metadata(root){
  const sha=git(root,'rev-parse','HEAD');
  const status=git(root,'status','--porcelain','--untracked-files=normal');
  return {sha:sha&&/^[0-9a-f]{40}$/.test(sha)?sha:null,dirty:status===null?null:status.length>0,release:JSON.parse(readFileSync(resolve(root,'package.json'),'utf8')).version,
    bundleBytes:statSync(resolve(root,'dist/app.js')).size,htmlBytes:statSync(resolve(root,'index.html')).size};
}
function cold(root){
  const samples=[];
  for(let i=0;i<5;i++){
    const start=performance.now(),p=spawnSync(process.execPath,[fileURLToPath(new URL('./benchmark-cold.mjs',import.meta.url)),root],{encoding:'utf8',timeout:30000});
    if(p.status!==0)throw Error('cold-start-process-failed');
    samples.push(performance.now()-start);
  }
  return latencyStats(samples);
}
async function run(root,meta){
  const runtime=await loadRuntime(root);
  // Warmup is a single whole-suite pass, deliberately discarded. The measured
  // pass still uses fresh engines and isolated stores for every case.
  await evaluateDataset(fixture,runtime);
  const measured=await evaluateDataset(fixture,runtime);
  return {...meta,fixtureHash,...measured,coldStart:cold(root)};
}
const candidateMetadata=metadata(root),baselineMetadata=base?metadata(base):null;
if(flags.has('--require-baseline')&&(!candidateMetadata.sha||!baselineMetadata?.sha||candidateMetadata.dirty||baselineMetadata.dirty))throw Error('clean-git-checkouts-required');
if(flags.has('--expected-baseline-sha')&&baselineMetadata.sha!==flags.get('--expected-baseline-sha'))throw Error('baseline-sha-mismatch');
const baseline=base?await run(base,baselineMetadata):null;
const candidate=await run(root,candidateMetadata);
const comparison=compareRuns(candidate,baseline),decision=gate(candidate,comparison,flags.has('--require-baseline'));
const report={schemaVersion:'1.0',generatedAt:new Date().toISOString(),targetRelease:manifest.targetRelease,dataset:{version:fixture.datasetVersion,split:fixture.split,sha256:fixtureHash,labeler:fixture.labeler,independentHumanReview:fixture.independentHumanReview,holdout:manifest.holdout,caseCount:fixture.cases.length},
  environment:{node:process.version,platform:process.platform,architecture:process.arch,warmupPasses:1,measuredPasses:1,coldSamples:5,latencyDefinition:'per-case wall time including setup, operation, independent replay and storage assertions; nearest-rank percentile',coldDefinition:'fresh Node process, module import, Engine initialization and first greeting'},
  candidate,baseline,comparison,gate:decision};
validateEvaluationReport(report);
const out=flags.get('--out');
if(out){const path=resolve(out);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,JSON.stringify(report,null,2)+'\n');}
else console.log(JSON.stringify(report,null,2));
console.error(`Evaluation ${decision.passed?'PASS':'FAIL'}: ${candidate.summary.passed}/${candidate.summary.total}; critical ${candidate.summary.critical.numerator}/${candidate.summary.critical.denominator}; ${candidate.summary.errors} errors; ${comparison.regressions.length} regressions.`);
if(!decision.passed)process.exitCode=1;
