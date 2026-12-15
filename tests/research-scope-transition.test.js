import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ScopeComparisonSession as ShippedSession} from '../src/research/scope-comparison.js';

// The catalog validates a permitted URL shape but never fetches it. This
// placeholder is not a citation: all rows, identifiers and locators are test data.
const source={id:'test.scope',url:'https://science.nasa.gov/logos-synthetic-test-only/',
 title:'Synthetic scope-transition fixture (not external evidence)',publisher:'LOGOS test fixture',
 sourceVersion:'synthetic-v1',retrievedAt:'2027-01-01',rights:'original-facts-only',
 rightsUrl:'https://www.nasa.gov/',reviewer:'Test fixture only',reviewStatus:'developer_checked'};
const entity=(suffix,kind)=>({id:'astronomy.test-'+suffix,label:'Synthetic '+suffix,aliases:[],
 kind,summary:'Synthetic concept, not public knowledge.',sourceId:source.id,locator:'registry/'+suffix,
 validFrom:'2027-01-01',validUntil:null});
const subject='astronomy.test-unit',object='astronomy.test-class';
const row=(id,polarity,validFrom,validUntil)=>({id:'astronomy.test-'+id,subject,object,
 predicate:'instance_of',polarity,sourceId:source.id,locator:'fixture/'+id,validFrom,validUntil});
const fixture={id:'astronomy',version:'1.0.0',category:'Synthetic scope test',
 sources:[source],entries:[entity('unit','individual'),entity('class','class')],
 propositions:[row('positive','positive','2027-01-01','2027-01-03'),row('negative','negative','2027-01-04','2027-01-06')]};
const question='지식 논리: '+subject+' | instance_of | '+object;
const enabled=['astronomy'];
const positiveDate='2027-01-02',gapDate='2027-01-03',negativeDate='2027-01-04';
const positiveId='e.astronomy.test-positive',negativeId='e.astronomy.test-negative';
const side=asOf=>({asOf,enabled});
let directory,Session,runResearch,auditResearch;
before(async()=>{
 directory=await mkdtemp(join(tmpdir(),'logos-scope-transition-'));
 // Copy only implementation files for a separate module graph. Never replace
 // the checkout's shipped catalog or expose a runtime pack-override interface.
 await cp(new URL('../src/',import.meta.url),join(directory,'src'),{recursive:true});
 await writeFile(join(directory,'package.json'),'{"type":"module"}\n');
 await writeFile(join(directory,'src/knowledge/packs/astronomy.js'),
  'export const astronomyPack = '+JSON.stringify(fixture)+';\n');
 const load=path=>import(pathToFileURL(join(directory,'src',path)).href);
 ({ScopeComparisonSession:Session}=await load('research/scope-comparison.js'));
 ({runResearch}=await load('research/orchestrator.js'));
 ({auditResearch}=await load('meta/research-audit.js'));
});
after(async()=>{if(directory)await rm(directory,{recursive:true,force:true});});

async function compare(session,a,b,q=question){
 assert.deepEqual(await session.run({question:q,left:side(a),right:side(b)}),{ok:true});
 return session.view();
}

test('opposite dated witnesses produce audited verdict changes and correct exported evidence deltas',async()=>{
 const session=new Session();
 const forward=await compare(session,positiveDate,negativeDate);
 assert.equal(forward.status,'different-judgment');
 assert.deepEqual(forward.left.proposition,forward.right.proposition);
 assert.deepEqual([forward.left.judgment,forward.right.judgment],['supported','refuted']);
 assert.notEqual(forward.left.proofId,forward.right.proofId);
 assert.deepEqual(forward.evidenceDelta,{status:'changed',unchanged:[],revised:[],leftOnly:[positiveId],rightOnly:[negativeId]});
 for(const [item,id] of [[forward.left,positiveId],[forward.right,negativeId]]){
  const request={type:'claim',question,...side(item.asOf)};
  const run=runResearch(request);
  assert.equal(run.ok,true,run.reason);
  assert.deepEqual(auditResearch(request,run.report),{ok:true,status:'verified-local-replay',reportId:item.reportId,externalValidation:false});
  assert.equal(run.report.steps.find(s=>s.outputType==='VerifiedProof').value.proofId,item.proofId);
  assert.deepEqual(item.sources.map(s=>s.id),[id]);
  const edited=structuredClone(run.report);
  edited.claims[0].judgment=item.judgment==='supported'?'refuted':'supported';
  assert.equal(auditResearch(request,edited).ok,false);
 }
 const saved=session.exportSummary();
 assert.equal(saved.status,'different-judgment');
 assert.equal(saved.replayable,false);
 assert.equal(saved.externalValidation,false);
 assert.equal(Object.hasOwn(saved,'question'),false);
 assert.deepEqual(saved.evidenceDelta,forward.evidenceDelta);
 const reverse=await compare(session,negativeDate,positiveDate);
 assert.deepEqual(reverse.left,forward.right);
 assert.deepEqual(reverse.right,forward.left);
 assert.deepEqual(reverse.evidenceDelta,{...forward.evidenceDelta,leftOnly:[negativeId],rightOnly:[positiveId]});
 assert.deepEqual(session.exportSummary().evidenceDelta,reverse.evidenceDelta);
});

test('the exclusive date gap with concepts still active is withheld, not refuted or source deletion',async()=>{
 const session=new Session(),r=await compare(session,positiveDate,gapDate);
 // This isolated gap has no active relation rows. No auditable proof is
 // produced; do not turn that into either a refutation or a fabricated proof.
 assert.equal(r.status,'unavailable');
 assert.equal(r.left.judgment,'supported');
 assert.equal(r.right.judgment,null);
 assert.equal(r.right.status,'unavailable');
 assert.equal(r.right.reason,'execution-withheld');
 assert.equal(r.right.proofId,null);
 assert.deepEqual(r.right.packScope.active,['astronomy']);
 assert.deepEqual(r.right.sources,[]);
 assert.deepEqual(r.evidenceDelta,{status:'not-comparable',unchanged:[],revised:[],leftOnly:[],rightOnly:[]});
 assert.equal(session.exportSummary().right.judgment,null);
 assert.equal(session.exportSummary().right.proofId,null);
});

test('query negation reverses judgments but does not swap dated source provenance',async()=>{
 const session=new Session(),r=await compare(session,positiveDate,negativeDate,question.replace('| instance_of','| not instance_of'));
 assert.equal(r.status,'different-judgment');
 assert.deepEqual([r.left.judgment,r.right.judgment],['refuted','supported']);
 assert.equal(r.left.proposition.polarity,'negative');
 assert.equal(r.right.proposition.polarity,'negative');
 assert.deepEqual([r.evidenceDelta.leftOnly,r.evidenceDelta.rightOnly],[[positiveId],[negativeId]]);
});

test('the shipped runtime cannot resolve the test-only synthetic IDs',async()=>{
 const session=new ShippedSession(),r=await compare(session,positiveDate,negativeDate);
 assert.equal(r.status,'unavailable');
 assert.deepEqual([r.left.proofId,r.right.proofId],[null,null]);
 assert.deepEqual(r.left.operands,[{role:'subject',status:'unknown'},{role:'object',status:'unknown'}]);
});
