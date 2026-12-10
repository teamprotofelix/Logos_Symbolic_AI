import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Engine} from '../src/core/engine.js';
import {EpisodeStore} from '../src/memory/store.js';
import {createSessionAdapter} from '../src/memory/adapter.js';
const path=new URL('../benchmarks/fixtures/learning-v025.json',import.meta.url);
const expectedSha='ebab2321caef735face8f99a9b59de9ae614c8e81da7bf551408e8e183904f95';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function runLearningBenchmark(){
 const bytes=readFileSync(path),sha=createHash('sha256').update(bytes).digest('hex');if(sha!==expectedSha)throw Error('learning-fixture-digest');const f=JSON.parse(bytes);
 if(f.schemaVersion!=='1.0'||f.split!=='developer-authored-regression'||f.independentHumanReview!=='not-performed'||f.cases.length!==40||new Set(f.cases.map(c=>c.id)).size!==40)throw Error('learning-fixture-schema');
 const cases=[];for(const c of f.cases){let ms=Date.parse(f.referenceInstant),actual=null,error=null,pass=false;const adapter=createSessionAdapter(),engine=new Engine({}, {store:new EpisodeStore(adapter),clock:()=>new Date(ms),timeZone:()=>f.timeZone}),session=engine.learning,metadata={referenceInstant:f.referenceInstant,timeZone:f.timeZone};
 try{
  if(c.mode==='observe'){
   for(const input of c.inputs)engine.respond(input,metadata);const v=session.view();const groups=v.groups.map(({kind,issue,count})=>({kind,issue,count}));const noLeak=c.forbidden.every(x=>!JSON.stringify(v).includes(x));actual={groups,noLeak,noWrite:adapter.read()===null&&Object.keys(engine.ctx.memory).length===0,approved:v.approved.length};pass=same(groups,c.expectedGroups)&&noLeak&&actual.noWrite&&actual.approved===0;
  }else if(c.mode==='review'){
   if(c.priorDraft){const previous=session.preview(c.priorDraft);if(!previous.ok||!session.approve(previous.token,true))throw Error('prior-draft');}
   const p=session.preview(c.draft);let exported=false,files=[];if(p.ok){if(c.flow==='expire')ms+=300000;const a=session.approve(p.token,c.flow!=='no-consent');if(a){const json=session.exportPackage(a.id,'json',true),markdown=session.exportPackage(a.id,'markdown',true);if(json&&markdown){files=[json.text,markdown.text];exported=true;}}}
   const noLeak=c.forbidden.every(x=>!JSON.stringify({view:session.view(),files}).includes(x));actual={ok:p.ok,reason:p.reason??null,known:p.package?.evidence.registeredCoverage??null,exported,redactions:p.redactions??[],noLeak,noWrite:adapter.read()===null&&Object.keys(engine.ctx.memory).length===0};pass=actual.ok===c.expected.ok&&(!p.ok?actual.reason===c.expected.reason:actual.known===c.expected.known&&actual.exported===c.expected.exported&&(!c.expected.redaction||actual.redactions.includes(c.expected.redaction)))&&noLeak&&actual.noWrite;
  }else throw Error('mode');
 }catch(e){error=String(e?.message??e).slice(0,120);}
 cases.push({id:c.id,mode:c.mode,passed:pass&&!error,actual,error});
 }
 const count=p=>cases.filter(p).length;return {schemaVersion:'1.0',datasetVersion:f.datasetVersion,split:f.split,independentHumanReview:f.independentHumanReview,fixtureSha256:sha,summary:{total:cases.length,passed:count(c=>c.passed),observationsPassed:count(c=>c.mode==='observe'&&c.passed),observationsTotal:count(c=>c.mode==='observe'),reviewsPassed:count(c=>c.mode==='review'&&c.passed),reviewsTotal:count(c=>c.mode==='review'),detectedLeaks:count(c=>c.actual?.noLeak===false),unauthorizedWrites:count(c=>c.actual?.noWrite===false),errors:count(c=>c.error!==null),gate:cases.every(c=>c.passed)},cases};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--out'))throw Error('usage: --out PATH');const r=runLearningBenchmark(),json=JSON.stringify(r,null,2)+'\n';if(args.length){mkdirSync(dirname(resolve(args[1])),{recursive:true});writeFileSync(args[1],json);}else process.stdout.write(json);console.error(`Learning evaluation ${r.summary.gate?'PASS':'FAIL'}: ${r.summary.passed}/${r.summary.total}; observation ${r.summary.observationsPassed}/${r.summary.observationsTotal}; review ${r.summary.reviewsPassed}/${r.summary.reviewsTotal}; detected leaks ${r.summary.detectedLeaks}`);if(!r.summary.gate)process.exitCode=1;}
