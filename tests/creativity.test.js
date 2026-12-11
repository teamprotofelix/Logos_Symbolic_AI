import test from 'node:test';
import assert from 'node:assert/strict';
import {generateHypotheses} from '../src/creativity/hypotheses.js';
import {HypothesisSession} from '../src/creativity/session.js';
import {auditHypotheses} from '../src/meta/hypothesis-audit.js';
import {bundledKnowledgePacks,createKnowledgeCatalog} from '../src/knowledge/catalog.js';
import {reasoningFingerprint} from '../src/reasoning/schema.js';
import {Engine} from '../src/core/engine.js';
import {runCreativityBenchmark} from '../scripts/benchmark-creativity.mjs';
const date='2026-12-10',opts={asOf:date},q={source:'astronomy.jupiter',target:'astronomy.earth',predicate:'instance_of',purpose:'classification'},copy=x=>JSON.parse(JSON.stringify(x));
const generate=(changes={},options={})=>generateHypotheses({...q,...changes},{...opts,...options});
function synthetic(...relations){const p=copy(bundledKnowledgePacks),a=p.find(p=>p.id==='astronomy'),template=a.propositions[0];for(let i=0;i<relations.length;i++){const [subject,object,polarity]=relations[i];a.propositions.push({...template,id:'astronomy.test-'+i,subject,object,polarity,predicate:'instance_of',locator:'Synthetic fixture only'});}return p;}
test('creativity: active typed relation composition and exact shared class',()=>{const r=generate(),h=r.candidates[0];assert.equal(r.ok,true);assert.equal(h.relation.object,'astronomy.gasgiant');assert.equal(h.combination.sharedClass.id,'astronomy.planet');assert.ok(h.mapping.differences.includes('astronomy.terrestrial'));assert.equal(h.status,'unverified');assert.equal(h.confirmed,false);assert.equal(h.premises.length,3);assert.ok(h.supportSources.length>3);assert.equal(auditHypotheses(r,q,opts).ok,true);});
test('creativity: same-kind class composition',()=>{const r=generate({source:'computing.bst',target:'computing.array',predicate:'is_a'});assert.equal(r.candidates[0].relation.object,'computing.tree');assert.equal(r.candidates[0].combination.sharedClass.id,'computing.structure');});
test('creativity: rejects incompatible types and self mapping',()=>{assert.equal(generate({target:'astronomy.planet'}).reason,'type-mismatch');assert.equal(generate({target:q.source}).reason,'distinct-concepts-required');});
test('creativity: unrelated domains, missing shared premise withhold',()=>{const r=generate({target:'measurement.ampere'});assert.equal(r.candidates.length,0);assert.equal(r.rejected.noSharedClass,1);assert.equal(r.confirmed,false);});
test('creativity: duplicate already derived relation is not a hypothesis',()=>{const r=generate({target:'astronomy.saturn'});assert.equal(r.candidates.length,0);assert.equal(r.rejected.duplicate,2);});
test('creativity: explicit target opposition blocks review approval',()=>{const packs=synthetic(['astronomy.earth','astronomy.gasgiant','negative']),s=new HypothesisSession({...opts,packs}),r=s.generate(q),h=r.candidates[0];assert.equal(h.status,'refuted');assert.equal(h.counterexamples[0].kind,'target-opposition');assert.ok(h.counterexamples[0].sources.length);const sel=s.select(h.id);assert.equal(s.decide(sel.ticket,'review-approved',true),false);assert.equal(s.exportSelected(h.id,true),null);});
test('creativity: positive and negative target evidence is not novelty or truth',()=>{const packs=synthetic(['astronomy.earth','astronomy.gasgiant','negative'],['astronomy.earth','astronomy.gasgiant','positive']),r=generate({}, {packs});assert.equal(r.candidates[0].status,'conflict');assert.equal(r.candidates[0].novelty.status,'opposing-evidence');assert.equal(r.confirmed,false);});
test('creativity: peer counterexample disproves transfer heuristic, not target',()=>{const packs=synthetic(['astronomy.mars','astronomy.gasgiant','negative']),h=generate({}, {packs}).candidates[0];assert.equal(h.status,'unverified');assert.ok(h.counterexamples.some(x=>x.kind==='peer-counterexample'&&x.relation.subject==='astronomy.mars'));});
test('creativity: inconsistent source premise is not a supporting relation',()=>{const packs=synthetic(['astronomy.jupiter','astronomy.gasgiant','negative']),r=generate({}, {packs});assert.equal(r.candidates.length,0);assert.ok(r.rejected.unverifiedPremise>0);});
test('creativity: excluded or inactive knowledge is never a premise',()=>{assert.equal(generate({}, {enabled:['computing']}).reason,'inactive-or-unknown-concept');assert.equal(generate({}, {asOf:'2020-01-01'}).reason,'inactive-or-unknown-concept');const packs=copy(bundledKnowledgePacks),p=packs.find(x=>x.id==='astronomy').entries.find(x=>x.id==='astronomy.jupiter');p.validUntil='2027-01-01';assert.equal(generate({}, {packs,asOf:'2027-01-01'}).reason,'inactive-or-unknown-concept');});
test('creativity: malformed request, private free text, and prototype injection fail closed',()=>{for(const r of [{...q,purpose:'private@example.invalid'},{...q,source:'<script>'},{...q,chat:'private memory'},JSON.parse('{"__proto__":{},"source":"astronomy.jupiter"}'),{...q,predicate:'causes'}])assert.equal(generateHypotheses(r,opts).ok,false);});
test('creativity: explicit scan/depth/candidate caps and incomplete search withholding',()=>{assert.equal(generate({}, {limits:{maxSteps:1}}).reason,'step-limit');assert.equal(generate({}, {limits:{maxDepth:1}}).reason,'depth-limit');assert.equal(generate({}, {limits:{maxCandidates:999}}).reason,'invalid-budget');const r=generate({target:'all'},{limits:{maxCandidates:1}});assert.equal(r.status,'limited');assert.equal(r.complete,false);assert.equal(r.candidates.length,1);assert.equal(r.confirmed,false);});
test('creativity: deterministic ordered report, hypothesis identity and digest',()=>{const a=generate({target:'all'}),b=generate({target:'all'});assert.deepEqual(a,b);assert.equal(a.candidates.length,6);for(const h of a.candidates){const {id,digest,...body}=h;assert.equal(digest,reasoningFingerprint(body));}});
test('creativity: omission, injected evidence, changed conclusion, and fake certainty fail exact replay',()=>{const original=generate();for(const mutate of [r=>r.candidates.pop(),r=>r.candidates[0].premises[0].proof.positiveProof.nodes[0].propositionId='forged',r=>r.candidates[0].relation.object='astronomy.star',r=>r.candidates[0].confirmed=true,r=>r.candidates[0].supportSources.pop(),r=>r.candidates[0].status='supported',r=>r.steps++]){const a=copy(original);mutate(a);assert.equal(auditHypotheses(a,q,opts).ok,false);}assert.equal(auditHypotheses(original,q,{...opts,enabled:['computing']}).ok,false);});
test('creativity: no mutation of public graph, legacy memory or learning state',()=>{const e=new Engine({private:'synthetic'}),c=createKnowledgeCatalog(undefined,opts),hash=reasoningFingerprint(c.snapshot),before=JSON.stringify(e.ctx.memory);const s=new HypothesisSession(opts),h=s.generate(q).candidates[0],sel=s.select(h.id);assert.equal(s.decide(sel.ticket,'review-approved',true),true);assert.ok(s.exportSelected(h.id,true));assert.equal(reasoningFingerprint(createKnowledgeCatalog(undefined,opts).snapshot),hash);assert.equal(JSON.stringify(e.ctx.memory),before);assert.equal(e.learning.view().approved.length,0);assert.equal(c.reason('astronomy.earth','instance_of','astronomy.gasgiant').status,'unknown');});
test('creativity: review/export explicitly separate, one selected package at a time',()=>{const s=new HypothesisSession(opts),h=s.generate(q).candidates[0],a=s.select(h.id);assert.equal(s.exportSelected(h.id,true),null);assert.equal(s.decide(a.ticket,'review-approved',false),false);assert.equal(s.decide(a.ticket,'review-approved',true),true);assert.equal(s.decide(a.ticket,'rejected',true),false);assert.equal(s.exportSelected(h.id,false),null);const e=s.exportSelected(h.id,true);assert.equal(e.confirmed,false);assert.equal(e.review.automaticApply,false);assert.equal(e.review.authenticated,false);assert.equal(s.exportSelected(h.id,true),null);});
test('creativity: old ticket invalidated on edits, re-generation, reset',()=>{const s=new HypothesisSession(opts),h=s.generate(q).candidates[0],a=s.select(h.id);s.invalidate();assert.equal(s.decide(a.ticket,'review-approved',true),false);const b=s.select(h.id),r=s.generate(q);assert.equal(r.sessionDuplicates.length,1);assert.equal(s.view().length,1);assert.equal(s.decide(b.ticket,'review-approved',true),false);const c=s.select(h.id);s.reset();assert.equal(s.view().length,0);assert.equal(s.decide(c.ticket,'review-approved',true),false);assert.equal(s.exportSelected(h.id,true),null);});
test('creativity: stale underlying evidence blocks subsequent approval and export',()=>{const packs=copy(bundledKnowledgePacks),s=new HypothesisSession({...opts,packs}),h=s.generate(q).candidates[0],a=s.select(h.id);packs.find(x=>x.id==='astronomy').version='1.0.1';assert.equal(s.decide(a.ticket,'review-approved',true),false);assert.equal(s.exportSelected(h.id,true),null);});
test('creativity: fixed developer-authored benchmark gate',()=>{const r=runCreativityBenchmark();assert.equal(r.summary.gate,true,JSON.stringify(r.rows.filter(x=>!x.passed)));});
test('creativity: returned UI copies cannot mutate canonical decisions or evidence',()=>{const s=new HypothesisSession(opts),r=s.generate(q),h=r.candidates[0],a=s.select(h.id);a.hypothesis.confirmed=true;a.hypothesis.relation.object='astronomy.star';r.candidates[0].status='supported';assert.equal(s.decide(a.ticket,'review-approved',true),true);const e=s.exportSelected(h.id,true);assert.equal(e.hypothesis.confirmed,false);assert.equal(e.hypothesis.relation.object,'astronomy.gasgiant');});
test('creativity: date change clears prior approved scope and old tickets',()=>{const s=new HypothesisSession(opts),h=s.generate(q).candidates[0],a=s.select(h.id);assert.equal(s.decide(a.ticket,'review-approved',true),true);const r=s.generate(q,{asOf:'2026-12-11'});assert.equal(r.ok,true);assert.equal(s.view()[0].decision,'pending');assert.equal(s.select(h.id),null);assert.equal(s.exportSelected(h.id,true),null);});
test('creativity: a failed date change removes old approvals and candidates',()=>{
 const session=new HypothesisSession(opts);
 const {id}=session.generate(q).candidates[0];
 const {ticket}=session.select(id);
 assert.equal(session.decide(ticket,'review-approved',true),true);

 assert.equal(session.generate(q,{asOf:'2020-01-01'}).reason,'inactive-or-unknown-concept');
 assert.deepEqual(session.view(),[]);
 assert.equal(session.select(id),null);
 assert.equal(session.exportSelected(id,true),null);
 assert.equal(session.generate(q).candidates[0].id,id);
 assert.equal(session.select(id).decision,'pending');
 assert.equal(session.exportSelected(id,true),null);
});
test('creativity: a failed generation on the same date revokes approval',()=>{
 const session=new HypothesisSession(opts);
 const {id}=session.generate(q).candidates[0];
 assert.equal(session.decide(session.select(id).ticket,'review-approved',true),true);
 assert.equal(session.generate(q).sessionDuplicates.length,1);
 assert.equal(session.select(id).decision,'review-approved');

 assert.equal(session.generate({...q,target:q.source}).ok,false);
 assert.equal(session.select(id).decision,'pending');
 assert.equal(session.exportSelected(id,true),null);
});
for(const action of ['review','export']){
 test(`creativity: failed ${action} replay revokes approval after evidence is restored`,()=>{
  const packs=copy(bundledKnowledgePacks);
  const astronomy=packs.find(pack=>pack.id==='astronomy');
  const version=astronomy.version;
  const session=new HypothesisSession({...opts,packs});
  const {id}=session.generate(q).candidates[0];
  assert.equal(session.decide(session.select(id).ticket,'review-approved',true),true);
  const {ticket}=session.select(id);

  astronomy.version='99.0.0';
  if(action==='review')assert.equal(session.decide(ticket,'held',true),false);
  else assert.equal(session.exportSelected(id,true),null);

  astronomy.version=version;
  assert.equal(session.decide(ticket,'review-approved',true),false);
  assert.equal(session.select(id).decision,'pending');
  assert.equal(session.exportSelected(id,true),null);
  assert.equal(session.decide(session.select(id).ticket,'review-approved',true),true);
  assert.ok(session.exportSelected(id,true));
 });
}
test('creativity: actual UI controller consent, safe selection, learning handoff and reset (DOM adapter)',async()=>{
 const {initHypothesisLab}=await import('../src/ui/hypothesis-lab.js');
 class El{constructor(tag='div'){this.tag=tag;this.children=[];this.handlers={};this.value='';this.textContent='';this.checked=false;this.disabled=false;this.attrs={};}append(...x){this.children.push(...x);if(this.tag==='select'&&!this.value&&x[0]?.tag==='option')this.value=x[0].value;}replaceChildren(...x){this.children=x;if(this.tag==='select')this.value=x[0]?.value??'';}get options(){return this.children;}addEventListener(e,fn){this.handlers[e]=fn;}setAttribute(k,v){this.attrs[k]=v;}querySelector(){return this.approvalOption??(this.approvalOption=new El('option'));}}
 const fields=new Map(),get=id=>{if(!fields.has(id))fields.set(id,new El(['hypSource','hypTarget','hypPredicate','hypPurpose','hypDecision'].includes(id)?'select':'div'));return fields.get(id);};const doc={createElement:t=>new El(t),createTextNode:t=>({textContent:t})};const exports=[],drafts=[];const ui=initHypothesisLab({ownerDocument:doc,querySelector:s=>get(s.slice(1))},(...a)=>exports.push(a),d=>drafts.push(d),()=>{},new HypothesisSession(opts));get('hypDate').value=date;get('hypDate').handlers.change();get('hypSource').value=q.source;get('hypTarget').value=q.target;get('hypGenerate').handlers.click();assert.match(get('hypStatus').textContent,/verified-structure-only/);get('hypList').children[0].children[0].handlers.click();assert.equal(get('hypExport').disabled,true);get('hypDecision').value='review-approved';get('hypReviewConsent').checked=true;get('hypReviewConsent').handlers.change();get('hypReview').handlers.click();assert.match(get('hypStatus').textContent,/검토 결정 기록/);get('hypLearning').handlers.click();assert.equal(drafts.length,1);assert.match(drafts[0].example,/astronomy.gasgiant/);get('hypExportConsent').checked=true;get('hypExportConsent').handlers.change();assert.equal(get('hypExport').disabled,false);get('hypExport').handlers.click();assert.equal(exports.length,1);assert.equal(JSON.parse(exports[0][1]).confirmed,false);get('hypExport').handlers.click();assert.equal(exports.length,1);ui.reset();assert.equal(get('hypList').children[0].children.length,0);assert.equal(get('hypExport').disabled,true);
});
