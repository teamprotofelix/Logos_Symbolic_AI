import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validateSnapshot,reasoningIncoming,reasoningOutgoing,reasoningDirect,reasoningMatches,largeSyntheticLimits} from '../src/reasoning/graph.js';
import {canonicalReasoning,reasoningFingerprint,reasoningLimits} from '../src/reasoning/schema.js';
import {prove,replayProof} from '../src/reasoning/proof.js';
import {publicReasoningSnapshot,sandboxReasoningSnapshot} from '../src/data/reasoning-knowledge.js';
import {createKnowledgeCatalog,clearKnowledgeCatalogCache,validateKnowledgePacks,bundledKnowledgePacks,packAlias} from '../src/knowledge/catalog.js';
import {createCatalogSearchIndex} from '../src/performance/search-index.js';
import {makeScaleFixture,scaleCases} from '../src/performance/fixture.js';
import {ScaleRunner} from '../src/performance/runner.js';
import {initPerformancePanel} from '../src/ui/performance-panel.js';
const opts={profile:'large-synthetic'},clone=x=>JSON.parse(JSON.stringify(x)),ids=xs=>xs.map(x=>x.id),date='2026-12-10';
let fixture=null;const graph=()=>fixture??(fixture=validateSnapshot(makeScaleFixture(1000),opts).snapshot);
const originalSearch=(list,query,limit)=>{const q=query.trim().normalize('NFKC').toLowerCase().replace(/\s+/gu,'');return list.map(e=>({e,rank:!q?1:[e.id,e.label,...e.aliases].some(a=>packAlias(a)===q)?3:[e.id,e.label,...e.aliases,e.category].some(a=>packAlias(a).includes(q))?2:0})).filter(x=>x.rank).sort((a,b)=>b.rank-a.rank||a.e.id.localeCompare(b.e.id)).slice(0,limit).map(x=>x.e);};
test('scale: default proof and import limits are unchanged; large profile is explicitly isolated',()=>{assert.equal(reasoningLimits.propositions,2000);assert.equal(reasoningLimits.bytes,4000000);assert.equal(largeSyntheticLimits.propositions,100000);const raw=makeScaleFixture(1000);raw.propositions.length=2001;assert.equal(validateSnapshot(raw).ok,false);raw.propositions.length=100001;assert.equal(validateSnapshot(raw,opts).ok,false);assert.equal(validateSnapshot(publicReasoningSnapshot,opts).ok,false);assert.equal(validateSnapshot(clone(publicReasoningSnapshot),opts).ok,false);assert.equal(validateSnapshot(graph()).snapshot,graph());});
test('scale: reject forged public, source-linked and cross-context provenance',()=>{for(const mutate of [r=>r.propositions[0].contextId='public',r=>r.propositions[0].contextId='pack',r=>r.propositions[0].contextId='sandbox',r=>r.propositions[0].provenance='legacy_curated',r=>r.entities[0].provenance='legacy_curated',r=>{r.evidence[0].kind='legacy_curated';r.evidence[0].reviewStatus='external_unverified';}]){const r=makeScaleFixture(1000);mutate(r);assert.equal(validateSnapshot(r,opts).ok,false);}});
test('scale: legacy snapshot IDs and canonical SHA-256 stay compatible',()=>{assert.equal(publicReasoningSnapshot.snapshotId,'kg-0120c1bea4d07a1d39361317a72986ebe00c559f371e1a129adc78f872ebb103');assert.equal(sandboxReasoningSnapshot.snapshotId,'kg-c20ec397282a522f42f706f9a9b6cd7cb53a605896e1bb729ac74fd8966ba2ba');for(const s of [publicReasoningSnapshot,sandboxReasoningSnapshot,graph()]){const {snapshotId,...body}=s;assert.equal(snapshotId,'kg-'+reasoningFingerprint(body));assert.equal(snapshotId,'kg-'+createHash('sha256').update(canonicalReasoning(body)).digest('hex'));}});
test('scale: 120 expected judgments, time boundaries, scope and exact replays',()=>{const s=graph();assert.equal(s.propositions.length,1000);assert.equal(s.entities.length,200);for(const c of scaleCases(1000)){const p=prove(c.query,s);assert.equal(p.complete,true,c.id);assert.equal(p.status,c.expected,c.id);assert.equal(p.conflictDependent,c.conflictDependent,c.id);assert.equal(replayProof(p,s).ok,true,c.id);}});
test('scale: all three index directions match exact scans including dates and polarities',()=>{const s=graph();for(const c of scaleCases(1000,3)){const q=c.query,[a,b]=q.typedArguments;for(const pol of ['positive','negative']){const base=s.propositions.filter(p=>p.contextId===q.contextId&&p.scope===q.scope&&p.predicateId===q.predicateId&&p.polarity===pol);for(const [actual,expected] of [[reasoningIncoming(s,q,b,q.predicateId,pol),base.filter(p=>p.typedArguments[1]===b)],[reasoningOutgoing(s,q,a,q.predicateId,pol),base.filter(p=>p.typedArguments[0]===a)],[reasoningDirect(s,q,q.predicateId,a,b,pol),base.filter(p=>p.typedArguments[0]===a&&p.typedArguments[1]===b)]]){assert.deepEqual(ids(actual),ids(expected));assert.deepEqual(ids(actual.filter(p=>reasoningMatches(p,q))),ids(expected.filter(p=>reasoningMatches(p,q))));assert.equal(Object.isFrozen(actual),true);}}}});
test('scale: raw mutation creates new snapshot, never a stale cached proof or incoming index',()=>{const raw=makeScaleFixture(1000),a=validateSnapshot(raw,opts).snapshot,q=scaleCases(1000,1)[0].query,p=prove(q,a);const old=reasoningIncoming(a,q,q.typedArguments[1],'is_a','positive');raw.propositions[0].polarity='negative';const b=validateSnapshot(raw,opts).snapshot;assert.notEqual(a.snapshotId,b.snapshotId);assert.notEqual(a,b);assert.equal(prove(q,b).status,'refuted');assert.equal(replayProof(p,b).ok,false);assert.equal(replayProof(p,a).ok,true);assert.ok(ids(old).includes('p.g0.r000'));assert.ok(!ids(reasoningIncoming(b,q,q.typedArguments[1],'is_a','positive')).includes('p.g0.r000'));assert.throws(()=>old.push(null));});
test('scale: query budget still fails closed; no cached proof bypasses budget or tampering',()=>{const q=scaleCases(1000,1)[1].query,s=graph();const p=prove(q,s);assert.equal(p.complete,true);const limited=prove(q,s,{maxAttempts:1});assert.equal(limited.complete,false);assert.equal(limited.status,'unknown');const forged=clone(p);forged.positiveProof.premiseIds.pop();assert.equal(replayProof(forged,s).ok,false);assert.equal(replayProof(p,s,{maxNodes:1}).ok,false);});
test('scale: declared fixture and proof schema reject malformed arrays, accessor and profile',()=>{const a=makeScaleFixture(1000);let called=0;Object.defineProperty(a,'propositions',{get(){called++;return []},enumerable:true});assert.equal(validateSnapshot(a,opts).ok,false);assert.equal(called,0);const b=makeScaleFixture(1000);delete b.propositions[3];assert.equal(validateSnapshot(b,opts).ok,false);assert.equal(validateSnapshot(makeScaleFixture(1000),{profile:'invented'}).ok,false);assert.throws(()=>makeScaleFixture(100001));assert.throws(()=>scaleCases(1000,11));});
test('scale: bundled cache keyed by exact date and enabled set, not input order',()=>{clearKnowledgeCatalogCache();const a=createKnowledgeCatalog(undefined,{asOf:date,enabled:['astronomy','computing']}),b=createKnowledgeCatalog(undefined,{asOf:date,enabled:['computing','astronomy']});assert.equal(a,b);const c=createKnowledgeCatalog(undefined,{asOf:date,enabled:['computing']});assert.notEqual(a,c);assert.equal(c.resolve('astronomy.jupiter').status,'inactive');const d=createKnowledgeCatalog(undefined,{asOf:'2020-01-01',enabled:['astronomy','computing']});assert.notEqual(a,d);assert.equal(d.resolve('astronomy.jupiter').status,'inactive');assert.throws(()=>createKnowledgeCatalog(undefined,{asOf:date,enabled:['astronomy','astronomy']}));assert.throws(()=>createKnowledgeCatalog(undefined,{asOf:date,enabled:['unknown']}));});
test('scale: bounded LRU evicts and explicit clear invalidates bundled catalogs',()=>{clearKnowledgeCatalogCache();const a=createKnowledgeCatalog(undefined,{asOf:date});for(let i=11;i<15;i++)createKnowledgeCatalog(undefined,{asOf:'2026-12-'+i});const b=createKnowledgeCatalog(undefined,{asOf:date});assert.notEqual(a,b);assert.equal(a.snapshot.snapshotId,b.snapshot.snapshotId);clearKnowledgeCatalogCache();assert.notEqual(createKnowledgeCatalog(undefined,{asOf:date}),b);assert.equal(Object.isFrozen(validateKnowledgePacks(bundledKnowledgePacks)),true);});
test('scale: custom mutable packs never use the bundled identity cache',()=>{const raw=clone(bundledKnowledgePacks),a=createKnowledgeCatalog(raw,{asOf:date});const row=raw.find(p=>p.id==='astronomy').entries.find(e=>e.id==='astronomy.jupiter');row.validUntil='2026-12-10';const b=createKnowledgeCatalog(raw,{asOf:date});assert.notEqual(a,b);assert.notEqual(a.snapshot.snapshotId,b.snapshot.snapshotId);assert.equal(b.resolve('astronomy.jupiter').status,'inactive');assert.equal(a.resolve('astronomy.jupiter').status,'resolved');});
test('scale: normalized trigram search exact equivalence for all actual aliases, categories and substrings',()=>{const c=createKnowledgeCatalog(undefined,{asOf:date});const q=new Set(['',' ','  ＳＩ  ','없는정보','😀','ㄱ']);for(const e of c.list)for(const a of [e.id,e.label,...e.aliases,e.category]){q.add(a);const norm=packAlias(a);for(const n of [1,2,3,4])if(norm.length>=n){q.add(norm.slice(0,n));q.add(norm.slice(-n));}}for(const x of q)assert.deepEqual(ids(c.search(x,100)),ids(originalSearch(c.list,x,100)),x);assert.deepEqual(c.search('x',101),[]);assert.deepEqual(c.search('x'.repeat(121)),[]);});
test('scale: trigram intersections never imply a substring across different aliases',()=>{const entries=[{id:'a',label:'abcd',aliases:['cdef'],category:'one'},{id:'b',label:'abcdef',aliases:[],category:'two'},{id:'c',label:'nothing',aliases:[],category:'abcdef'}];const ix=createCatalogSearchIndex(entries,packAlias);assert.deepEqual(ids(ix.search('abcdef',10)),['b','c']);assert.deepEqual(ids(ix.search('abc',10)),['a','b','c']);});
test('scale: related concepts preserve full-scan semantics for active pack only',()=>{const c=createKnowledgeCatalog(undefined,{asOf:date,enabled:['astronomy']});for(const e of c.list){const expected=new Set();for(const p of c.snapshot.propositions)if(p.polarity==='positive'){const [a,b]=p.typedArguments;if(a===e.id)expected.add(b);if(b===e.id)expected.add(a);}assert.deepEqual(ids(c.related(e.id)),[...expected].sort());}assert.deepEqual(c.related('computing.array'),[]);});
test('scale: cooperative runner publishes only current generation; cancel/reset and copies',()=>{const r=new ScaleRunner(),queue=[],out=[],schedule=fn=>queue.push(fn);r.start(1000,x=>out.push(x),schedule);r.cancel();while(queue.length)queue.shift()();assert.equal(out.length,1);assert.equal(r.report(),null);r.start(1000,x=>out.push(x),schedule);queue.shift()();queue.shift()();assert.equal(out.at(-1).status,'running');r.start(1000,x=>out.push(x),schedule);while(queue.length)queue.shift()();const complete=out.filter(x=>x.status==='complete');assert.equal(complete.length,1);assert.equal(complete[0].passed,120);complete[0].rows.pop();assert.equal(r.report().rows.length,120);r.reset();assert.equal(r.report(),null);r.start(100000,x=>out.push(x),schedule);assert.equal(out.at(-1).reason,'browser-size-limit');});
function performancePanelHarness() {
  const elements = new Map();
  const queue = [];
  const downloads = [];
  const runner = new ScaleRunner();
  const get = id => {
    if (!elements.has(id)) {
      elements.set(id, {
        value: '', textContent: '', disabled: false, handlers: {},
        addEventListener(event, handler) { this.handlers[event] = handler; }
      });
    }
    return elements.get(id);
  };
  const panel = initPerformancePanel(
    {querySelector: selector => get(selector.slice(1))},
    (...download) => downloads.push(download),
    {
      cancel: () => runner.cancel(),
      report: () => runner.report(),
      start: (size, notify) => runner.start(size, notify, callback => queue.push(callback))
    }
  );
  const flush = () => {
    while (queue.length) queue.shift()();
  };
  return {get, queue, flush, downloads, runner, panel};
}

test('scale: UI controller resets stale result and export on input change', () => {
  const {get, flush, downloads, panel} = performancePanelHarness();
  get('scaleRun').handlers.click();
  flush();
  assert.match(get('scaleStatus').textContent, /120\/120/);
  get('scaleExport').handlers.click();
  assert.equal(downloads.length, 1);
  get('scaleSize').value = '10000';
  get('scaleSize').handlers.change();
  assert.equal(get('scaleReport').value, '');
  assert.equal(get('scaleExport').disabled, true);
  get('scaleExport').handlers.click();
  assert.equal(downloads.length, 1);
  panel.reset();
  assert.equal(get('scaleSize').value, '1000');
});

test('scale: completed result can be discarded from the report, runner and export', () => {
  const {get, flush, downloads, runner} = performancePanelHarness();
  get('scaleRun').handlers.click();
  flush();
  assert.equal(runner.report().passed, 120);
  assert.equal(JSON.parse(get('scaleReport').value).passed, 120);
  assert.equal(get('scaleCancel').disabled, false);
  assert.equal(get('scaleExport').disabled, false);

  get('scaleCancel').handlers.click();

  assert.match(get('scaleStatus').textContent, /이전 결과 폐기/);
  assert.equal(get('scaleReport').value, '');
  assert.equal(runner.report(), null);
  assert.equal(get('scaleCancel').disabled, true);
  assert.equal(get('scaleExport').disabled, true);
  get('scaleExport').handlers.click();
  assert.equal(downloads.length, 0);
});

test('scale: cancelling during replay ignores the final queued batch', () => {
  const {get, queue, flush, downloads, runner} = performancePanelHarness();
  get('scaleRun').handlers.click();
  queue.shift()(); // Build the graph.
  for (let batch = 0; batch < 23; batch++) queue.shift()();
  assert.match(get('scaleStatus').textContent, /검증 중 · 115\/120/);
  assert.equal(get('scaleCancel').disabled, false);
  assert.equal(queue.length, 1);

  get('scaleCancel').handlers.click();
  flush();

  assert.match(get('scaleStatus').textContent, /취소/);
  assert.equal(get('scaleReport').value, '');
  assert.equal(runner.report(), null);
  assert.equal(get('scaleCancel').disabled, true);
  assert.equal(get('scaleExport').disabled, true);
  get('scaleExport').handlers.click();
  assert.equal(downloads.length, 0);
});
