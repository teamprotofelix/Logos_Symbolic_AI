import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRegisteredEvidence} from '../src/research/evidence-delta.js';
import {ScopeComparisonSession} from '../src/research/scope-comparison.js';
import {ResearchSession} from '../src/research/session.js';

const earth='지식 논리: astronomy.earth | instance_of | astronomy.planet';
const ceres='지식 논리: astronomy.ceres | instance_of | astronomy.planet';
const query=(question=earth,left={asOf:'2026-12-09'},right={asOf:'2026-12-10'})=>({question,left,right});
async function compare(input,s=new ScopeComparisonSession()){
 const r=await s.run(input);assert.equal(r.ok,true,r.reason);return s.view();
}
const record=(id,digest)=>({id,digest:digest.repeat(64)});

test('date and snapshot changes are not mistaken for different registered evidence',async()=>{
 const v=await compare(query(earth,{asOf:'2026-12-09'},{asOf:'2026-12-10',enabled:['astronomy']}));
 assert.notEqual(v.left.proofId,v.right.proofId);
 assert.notDeepEqual(v.left.sources.map(s=>s.ledgerId),v.right.sources.map(s=>s.ledgerId));
 assert.deepEqual(v.evidenceDelta,{status:'same',unchanged:['e.astronomy.earth-type','e.astronomy.terrestrial-planet'],revised:[],leftOnly:[],rightOnly:[]});
});

test('public legacy records compare canonically without an active optional pack',async()=>{
 const v=await compare(query('Is a whale an animal?',{asOf:'1900-01-01',enabled:[]},{asOf:'2099-01-01',enabled:[]}));
 assert.equal(v.evidenceDelta.status,'same');
 assert.deepEqual(v.evidenceDelta.unchanged,['e.mammal_vertebrate','e.vertebrate_animal','e.whale_mammal']);
});

test('side-only records and revised records are disjoint and sort by stable ID',()=>{
 const a=[record('left','a'),record('revised','b'),record('same','c'),record('another-left','d')];
 const b=[record('same','c'),record('right','b'),record('revised','e')];
 assert.deepEqual(compareRegisteredEvidence(a,b),{status:'changed',unchanged:['same'],revised:['revised'],leftOnly:['another-left','left'],rightOnly:['right']});
 assert.deepEqual(compareRegisteredEvidence(b,a),{status:'changed',unchanged:['same'],revised:['revised'],leftOnly:['right'],rightOnly:['another-left','left']});
});

test('empty side, incomplete hash, or duplicate ID fails closed without partial classification',()=>{
 const ok=[record('one','a')];
 const closed={status:'not-comparable',unchanged:[],revised:[],leftOnly:[],rightOnly:[]};
 for(const side of [null,[],[{id:'one',digest:'metadata-only'}],[{id:'',digest:'a'.repeat(64)}],[ok[0],ok[0]]]){
  assert.deepEqual(compareRegisteredEvidence(ok,side),closed);
  assert.deepEqual(compareRegisteredEvidence(side,ok),closed);
 }
});

test('inactive pack and inconclusive report do not imply evidence exclusion',async()=>{
 const excluded=await compare(query(undefined,{asOf:'2026-12-09',enabled:['astronomy']},{asOf:'2026-12-09',enabled:['computing']}));
 assert.equal(excluded.status,'unavailable');
 assert.equal(excluded.evidenceDelta.status,'not-comparable');
 assert.deepEqual(excluded.evidenceDelta.leftOnly,[]);
 const unknown=await compare(query(ceres));
 assert.equal(unknown.status,'inconclusive');
 assert.equal(unknown.evidenceDelta.status,'not-comparable');
});

test('comparisons are session-local and never change the normal report or default export',async()=>{
 const cmp=new ScopeComparisonSession(),normal=new ResearchSession();
 const ticket=normal.prepare({type:'claim',question:earth,asOf:'2026-12-09'}).approval;
 assert.ok((await normal.run(ticket,true)).ok);
 const before=normal.view().report;
 const detached=await compare(query(),cmp);
 detached.evidenceDelta.unchanged.length=0;
 assert.equal(cmp.view().evidenceDelta.unchanged.length,2);
 cmp.clear();assert.equal(cmp.view(),null);
 const download=normal.prepareExport(before.id);
 assert.deepEqual(normal.exportSelected(download.ticket,true),before);
 assert.equal(Object.hasOwn(before,'evidenceDelta'),false);
});
