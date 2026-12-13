import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {Engine} from '../src/core/engine.js';
import {analyzeLanguage,sameMeaning,proofSignature,lexiconStats} from '../src/multilingual/semantic-interface.js';
import {canonicalReasoning} from '../src/reasoning/schema.js';
import {currentKnowledgeCatalog} from '../src/knowledge/catalog.js';
export function evaluateMultilingual(){
 const bytes=readFileSync(new URL('../benchmarks/fixtures/multilingual-v033.json',import.meta.url));
 const fixture=JSON.parse(bytes),rows=[],latencies={ko:[],en:[]};
 const run=(input,outputLanguage)=>{const t=performance.now(),r=new Engine().respond(input,{outputLanguage});latencies[outputLanguage]?.push(performance.now()-t);return r;};
 for(const x of fixture.pairs){
  const a=analyzeLanguage(x.ko),b=analyzeLanguage(x.en),ra=run(x.ko,'ko'),rb=run(x.en,'en'),pa=proofSignature(ra),pb=proofSignature(rb);
  let ok=sameMeaning(a,b)===true&&a.canonical?.intent===x.intent&&(!x.args||canonicalReasoning(a.canonical.typedArguments)===canonicalReasoning(x.args));
  if(x.intent==='classification')ok&&=a.canonical.polarity===x.polarity&&a.canonical.predicateId===x.predicateId&&pa?.verified===true&&pb?.verified===true&&pa.status===x.status&&pb.status===x.status&&canonicalReasoning(pa)===canonicalReasoning(pb)&&(['unknown','conflict'].includes(x.status)?ra.unknown===true&&rb.unknown===true:ra.confidence==='derived'&&rb.confidence==='derived'&&!ra.unknown&&!rb.unknown);
  else if(x.intent==='definition')ok&&=ra.topic===x.args[0]&&rb.topic===x.args[0]&&!rb.unknown;
  else {const va=ra.queryPlan?.stepResults.find(s=>s.stepId==='answer')?.typedValue,vb=rb.queryPlan?.stepResults.find(s=>s.stepId==='answer')?.typedValue;ok&&=!!va&&!!vb&&canonicalReasoning(va)===canonicalReasoning(vb)&&(x.intent==='comparison'?vb.relation===x.value:vb.value===x.value&&vb.unitId===x.unit)&&ra.queryPlan.verified&&rb.queryPlan.verified;}
  if(x.intent==='classification'){
   const expectedAt=a.canonical?.contextId==='pack'?currentKnowledgeCatalog().queryTime:null;
   ok&&=a.canonical?.at===expectedAt&&b.canonical?.at===expectedAt&&pa?.query.at===expectedAt&&pb?.query.at===expectedAt;
   if(expectedAt!==null)ok&&=ra.packEvidence?.asOf===currentKnowledgeCatalog().asOf&&rb.packEvidence?.asOf===currentKnowledgeCatalog().asOf;
  }
  ok&&=rb.language?.validation?.ok===true;
  rows.push({id:x.id,category:x.intent,ok:!!ok,koRule:ra.rule,enRule:rb.rule,koStatus:pa?.status??null,enStatus:pb?.status??null,diagnostic:b.diagnostic??rb.language?.validation?.diagnostic??null});
 }
 for(const x of fixture.mixed){const f=analyzeLanguage(x.input),r=run(x.input,'en');rows.push({id:x.id,category:'mixed',ok:f.language==='mixed'&&f.status==='resolved'&&f.canonical.intent===x.intent&&canonicalReasoning(f.canonical.typedArguments)===canonicalReasoning(x.args)&&r.language?.validation?.ok===true&&!r.unknown,rule:r.rule});}
 for(const x of fixture.reject){const r=run(x.input,'en');rows.push({id:x.id,category:'withhold',ok:(r.unknown===true||r.confidence==='unknown')&&!['derived','curated'].includes(r.confidence)&&r.metaAudit?.action!=='approve',rule:r.rule});}
 const summary={total:rows.length,passed:rows.filter(r=>r.ok).length,failed:rows.filter(r=>!r.ok).length};
 const stats=x=>{const s=[...x].sort((a,b)=>a-b);return {count:s.length,p50:s[Math.floor((s.length-1)*.5)]??null,p95:s[Math.floor((s.length-1)*.95)]??null};};
 return {schemaVersion:'1.0',fixtureSha256:createHash('sha256').update(bytes).digest('hex'),authorship:fixture.authorship,summary,lexicon:lexiconStats(),latencyMs:{ko:stats(latencies.ko),en:stats(latencies.en)},rows};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){const r=evaluateMultilingual();console.log(JSON.stringify(r,null,2));if(r.summary.failed)process.exitCode=1;}
