import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateEvaluationReport,parseEvaluationReport,summarize,compareRuns,gate,displaySummary,evaluationCategories,evaluationReportMaxBytes} from '../../src/evaluation/report.js';

const fixtureHash='a'.repeat(64),clone=structuredClone;
function row(id,category,kind,expected,extra={}){
 return {id,category,kind,critical:false,expectedDisposition:'answer',expected,actual:expected,disposition:'answer',passed:true,wrongCertainty:false,verification:'not-applicable',semantic:'not-applicable',storage:'not-applicable',error:null,latencyMs:1,...extra};
}
const rows=[row('language-001','language','morph',true),row('generation-001','generation','roundtrip','match',{semantic:'pass'}),row('memory-001','memory','episode',true,{critical:true,storage:'pass'}),row('reasoning-001','reasoning','logic','supported',{critical:true,verification:'pass'}),row('abstention-035','abstention','logic','unknown',{critical:true,expectedDisposition:'abstain',disposition:'abstain'})];
function run(rows,sha,release){return {sha,dirty:false,release,bundleBytes:10,htmlBytes:20,fixtureHash,summary:summarize(rows),categories:Object.fromEntries(evaluationCategories.map(k=>[k,summarize(rows.filter(r=>r.category===k))])),rows,coldStart:{n:5,p50Ms:10,p95Ms:20,maxMs:20}};}
function report(candidateRows=clone(rows),baselineRows=clone(rows),required=true){
 const candidate=run(candidateRows,'b'.repeat(40),'0.2.1'),baseline=baselineRows===null?null:run(baselineRows,'c'.repeat(40),'0.2.0');
 const comparison=compareRuns(candidate,baseline);
 return {schemaVersion:'1.0',generatedAt:'2026-12-09T10:00:00.000Z',targetRelease:'0.2.1',dataset:{version:'synthetic',split:'development-regression',sha256:fixtureHash,labeler:'Synthetic contract tests only',independentHumanReview:'not-performed',holdout:'not-available',caseCount:candidateRows.length},environment:{node:'v22',platform:'linux',architecture:'x64',warmupPasses:1,measuredPasses:1,coldSamples:5,latencyDefinition:'case',coldDefinition:'process'},candidate,baseline,comparison,gate:gate(candidate,comparison,required)};
}
test('report v1.0 uses same metrics as CLI and recomputes the gate',()=>{
 const r=report(),v=parseEvaluationReport(JSON.stringify(r));assert.equal(v.passed,true);assert.equal(v.c.summary.passed,5);assert.equal(v.b.release,'0.2.0');assert.deepEqual(displaySummary(v.c.rows).proof,{n:1,d:1});assert.deepEqual(displaySummary([]).accuracy,{n:0,d:0});
});
test('an actual failed gate report remains viewable, including wrong certainty',()=>{
 const bad=clone(rows);Object.assign(bad.at(-1),{disposition:'answer',passed:false,wrongCertainty:true});const r=report(bad);const v=validateEvaluationReport(r);
 assert.equal(v.passed,false);assert.deepEqual(v.regressions,['abstention-035']);assert.deepEqual(v.newWrong,['abstention-035']);assert.equal(v.critical,1);assert.equal(v.c.summary.wrongCertainty.numerator,1);
});
test('a legitimate execution error is visible and not scored as an abstention',()=>{
 const bad=clone(rows);Object.assign(bad[3],{actual:null,disposition:'error',error:'case-exception',passed:false,verification:'fail'});const v=validateEvaluationReport(report(bad));assert.equal(v.passed,false);assert.equal(v.errors,1);assert.equal(v.c.summary.total,5);assert.equal(v.c.summary.proofValidity.denominator,1);
});
test('no baseline is clearly represented; mandatory comparison fails',()=>{
 const v=validateEvaluationReport(report(clone(rows),null,false));assert.equal(v.b,null);assert.equal(v.passed,true);assert.equal(v.report.comparison.status,'not-run');assert.equal(validateEvaluationReport(report(clone(rows),null,true)).passed,false);
});
test('contradictory proof, semantics, storage and final-disposition pass flags are rejected',()=>{
 for(const mutate of [r=>r[3].verification='fail',r=>r[1].semantic='fail',r=>r[2].storage='not-applicable',r=>r[4].disposition='answer',r=>r[3].disposition='abstain',r=>r[0].wrongCertainty=true]){
  const bad=clone(rows);mutate(bad);assert.throws(()=>validateEvaluationReport(report(bad)));
 }
});
test('inconsistent summary, categories, comparison and gate are rejected',()=>{
 for(const mutate of [r=>r.candidate.summary.overallAccuracy.rate=0,r=>r.candidate.categories.memory.storageSafety.denominator=0,r=>r.comparison.regressions.push('language-001'),r=>r.gate.passed=false,r=>r.gate.reasons.push('made-up'),r=>r.candidate.summary.skipped=1]){const r=report();mutate(r);assert.throws(()=>validateEvaluationReport(r));}
});
test('reject duplicate IDs, mismatched label contracts, incompatible fixture and row kind',()=>{
 for(const mutate of [r=>r.candidate.rows[1].id=r.candidate.rows[0].id,r=>r.baseline.rows[3].expected='refuted',r=>r.candidate.fixtureHash='e'.repeat(64),r=>r.candidate.rows[0].kind='eval',r=>r.candidate.rows[0].kind='morph-group',r=>r.candidate.rows[0].category='reasoning']){const r=report();mutate(r);assert.throws(()=>validateEvaluationReport(r));}
});
test('reject invalid schema, null, excess file size, overlong metadata and unsafe extras',()=>{
 for(const mutate of [r=>r.schemaVersion='2.0',r=>r.generatedAt='yesterday',r=>r.candidate.coldStart.n=0,r=>r.dataset.labeler='a'.repeat(301),r=>r.candidate.rows[0].unexpected={raw:'private'},r=>Object.defineProperty(r.candidate,'__proto__',{value:{evil:true},enumerable:true})]){const r=report();mutate(r);assert.throws(()=>validateEvaluationReport(r));}
 for(const x of ['null','{broken',' '.repeat(evaluationReportMaxBytes+1),'한'.repeat(Math.ceil(evaluationReportMaxBytes/3)+1)])assert.throws(()=>parseEvaluationReport(x));
});
test('untrusted metadata is retained as bounded data, not executed',()=>{
 const r=report();r.dataset.labeler='<img src=x onerror="globalThis.evil=1">';const v=parseEvaluationReport(JSON.stringify(r));assert.equal(v.report.dataset.labeler,r.dataset.labeler);assert.equal(globalThis.evil,undefined);
});
test('app, registry, templates and generated assets use coordinated version and CSP',()=>{
 const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');const pkg=JSON.parse(read('package.json'));
 assert.equal(pkg.version,'0.5.0-preview.1');assert.ok(read('src/modules/registry.js').includes("export const release='0.5.0-preview.1'"));
 for(const p of ['index.template.html','index.html']){const html=read(p);assert.match(html,/V0\.5\.0-preview\.1 \/ GENESIS/);assert.match(html,/GENESIS 0\.5\.0-preview\.1/);assert.match(html,/id="evaluationPanel"/);}
 for(const p of ['index.html','benchmarks/dashboard.html']){const html=read(p);const js=html.match(/<script>([\s\S]*?)<\/script>/)[1],css=html.match(/<style>([\s\S]*?)<\/style>/)[1];for(const content of [js,css])assert.ok(html.includes('sha256-'+createHash('sha256').update(content).digest('base64')));assert.equal(html.match(/connect-src [^;]+/)[0],p==='index.html'?"connect-src 'self'":"connect-src 'none'");}
 const panel=read('src/ui/evaluation-panel.js');assert.doesNotMatch(panel,/\.innerHTML|\.outerHTML|insertAdjacentHTML|\beval\(|new Function|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage/);
});

// Minimal DOM adapter tests the actual UI controller without claiming a browser pass.
import {initEvaluationPanel} from '../../src/ui/evaluation-panel.js';
function mockPanel(){
 const doc={createElement:tag=>node(tag)};
 function node(tag){return {tag,ownerDocument:doc,textContent:'',children:[],dataset:{},value:'',hidden:false,disabled:false,files:[],handlers:{},append(...args){this.children.push(...args);},replaceChildren(...args){this.children=args;this.textContent='';},addEventListener(type,fn){this.handlers[type]=fn;},removeAttribute(k){if(k==='data-state')delete this.dataset.state;}};}
 const elements=new Map(),by=id=>{if(!elements.has(id))elements.set(id,node(id));return elements.get(id);};
 const root={ownerDocument:doc,querySelector:selector=>by(selector.slice(1))};
 initEvaluationPanel(root,'0.2.1');
 const select=async(raw)=>{const f=by('evaluationFile');f.files=[{size:raw.length,text:async()=>raw}];return f.handlers.change();};
 return {by,select};
}
test('Growth controller displays validated report, uses filter and clears stale data on failure',async()=>{
 const {by,select}=mockPanel();assert.equal(by('evaluationResults').hidden,true);
 await select(JSON.stringify(report()));assert.equal(by('evaluationResults').hidden,false);assert.match(by('evaluationGate').textContent,/통과/);assert.equal(by('evaluationCases').children.length,5);assert.equal(by('evaluationMetrics').children.length,16);
 by('evaluationCategory').value='memory';by('evaluationCategory').handlers.change();assert.equal(by('evaluationCases').children.length,1);
 await select('{broken');assert.equal(by('evaluationResults').hidden,true);assert.equal(by('evaluationMeta').children.length,0);assert.match(by('evaluationStatus').textContent,/손상된/);
});
test('Growth controller ignores a late file read after replacement or clear',async()=>{
 const {by,select}=mockPanel();let finish;const input=by('evaluationFile');input.files=[{size:100,text:()=>new Promise(resolve=>finish=resolve)}];const pending=input.handlers.change();
 await select(JSON.stringify(report()));const old=report();old.candidate.release='0.2.0';finish(JSON.stringify(old));await pending;assert.match(by('evaluationVersionNote').textContent,/동일 소스/);
 let finish2;input.files=[{size:100,text:()=>new Promise(resolve=>finish2=resolve)}];const pending2=input.handlers.change();by('evaluationClear').handlers.click();finish2(JSON.stringify(report()));await pending2;assert.equal(by('evaluationResults').hidden,true);assert.equal(by('evaluationCases').children.length,0);assert.equal(input.value,'');
});
test('Growth controller renders prior version and honest failed reports without persisting them',async()=>{
 const {by,select}=mockPanel(),bad=clone(rows);Object.assign(bad.at(-1),{disposition:'answer',passed:false,wrongCertainty:true});const r=report(bad);r.candidate.release='0.2.0';await select(JSON.stringify(r));assert.match(by('evaluationGate').textContent,/실패/);assert.match(by('evaluationVersionNote').textContent,/과거 또는 다른/);by('evaluationFilter').value='regressions';by('evaluationFilter').handlers.change();assert.equal(by('evaluationCases').children.length,1);assert.match(by('evaluationCases').children[0].children[0].textContent,/abstention-035/);by('evaluationClear').handlers.click();assert.equal(by('evaluationResults').hidden,true);
});

test('false assertion and false abstention have distinct denominators and exclude errors from numerators',()=>{const rs=[{...rows[0],expectedDisposition:'answer',disposition:'abstain'},{...rows[1],expectedDisposition:'answer',disposition:'error'},{...rows[4],expectedDisposition:'abstain',disposition:'answer'}];const v=displaySummary(rs);assert.deepEqual(v.falseAssertion,{n:1,d:1});assert.deepEqual(v.falseAbstention,{n:1,d:2});assert.deepEqual(displaySummary([]).falseAbstention,{n:0,d:0});});
