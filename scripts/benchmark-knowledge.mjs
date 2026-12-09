// Fixed development labels, separate from the existing 200-case evaluator.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {performance} from 'node:perf_hooks';
import {bundledKnowledgePacks,createKnowledgeCatalog} from '../src/knowledge/catalog.js';
import {knowledgePackRule} from '../src/modules/knowledge-packs.js';
import {replayProof} from '../src/reasoning/proof.js';
const expectedSha='deeedf15b84510a585c079373a283545d50035f7e0a83c1f6168d680b4a926c0';
const fixturePath=new URL('../benchmarks/fixtures/knowledge-v022.json',import.meta.url);
export function runKnowledgeBenchmark(){
 const bytes=readFileSync(fixturePath);const digest=createHash('sha256').update(bytes).digest('hex');if(digest!==expectedSha)throw Error('knowledge-fixture-digest-mismatch');const f=JSON.parse(bytes);if(f.schemaVersion!=='1.0'||f.split!=='developer-authored-regression'||f.independentHumanReview!=='not-performed'||f.cases.length!==40||new Set(f.cases.map(c=>c.id)).size!==40)throw Error('knowledge-fixture-schema');
 const catalogs=new Map();const rows=[];
 for(const c of f.cases){const options={asOf:c.asOf??f.referenceDate,enabled:c.enabled??null},key=JSON.stringify(options);if(!catalogs.has(key))catalogs.set(key,createKnowledgeCatalog(bundledKnowledgePacks,options));const k=catalogs.get(key);const started=performance.now();let passed=false,actual=null,error=null;
  try{const r=knowledgePackRule(c.query,k),sources=r?.packEvidence?.sources??[];if(c.kind==='lookup'){actual={entry:r?.topic??null,source:sources[0]?.sourceId??null};passed=r.rule==='knowledge.pack.lookup'&&r.confidence==='curated'&&!r.unknown&&actual.entry===c.expectedEntry&&actual.source===c.expectedSource&&sources.length===1&&r.text.includes(c.expectedText);}
   else if(c.kind==='proof'){const p=r?.packEvidence?.proof;actual={status:p?.status??null,sourceIds:sources.map(s=>s.id).sort(),replayed:p?.proofVerified===true&&replayProof(p.proof,k.snapshot).ok};const certain=c.expectedStatus==='supported'||c.expectedStatus==='refuted';passed=actual.status===c.expectedStatus&&JSON.stringify(actual.sourceIds)===JSON.stringify(c.expectedEvidence)&&(certain?actual.replayed&&r.confidence==='derived'&&!r.unknown:r.unknown===true&&r.confidence==='unknown');}
   else if(c.kind==='withheld'){actual={unknown:r?.unknown===true,sourceCount:sources.length};passed=actual.unknown&&r.confidence==='unknown'&&sources.length===0&&r.text.includes(c.expectedText);}
   else throw Error('unknown-case-kind');
  }catch(e){error=String(e?.message??'case-error').slice(0,120);}rows.push({id:c.id,kind:c.kind,passed,actual,error,elapsedMs:+(performance.now()-started).toFixed(4)});
 }
 const byKind=Object.fromEntries(['lookup','proof','withheld'].map(kind=>[kind,{passed:rows.filter(r=>r.kind===kind&&r.passed).length,total:rows.filter(r=>r.kind===kind).length}]));const passed=rows.filter(r=>r.passed).length;return {schemaVersion:'1.0',datasetVersion:f.datasetVersion,split:f.split,independentHumanReview:f.independentHumanReview,fixtureSha256:digest,referenceDate:f.referenceDate,packFingerprint:createKnowledgeCatalog(bundledKnowledgePacks,{asOf:f.referenceDate}).packFingerprint,summary:{passed,total:rows.length,errors:rows.filter(r=>r.error!==null).length,byKind,gate:passed===rows.length},rows};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--out'))throw Error('usage: --out PATH');const result=runKnowledgeBenchmark(),json=JSON.stringify(result,null,2)+'\n';if(args.length){mkdirSync(dirname(resolve(args[1])),{recursive:true});writeFileSync(args[1],json);}else process.stdout.write(json);console.error(`Knowledge evaluation ${result.summary.gate?'PASS':'FAIL'}: ${result.summary.passed}/${result.summary.total}`);if(!result.summary.gate)process.exitCode=1;}
