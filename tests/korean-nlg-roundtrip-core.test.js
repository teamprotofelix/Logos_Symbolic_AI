import test from 'node:test';
import assert from 'node:assert/strict';
import {compareGeneration,validateGeneration} from '../src/nlg/validation.js';
import {planUtterance} from '../src/nlg/sentence-plan.js';
const b=(lemma,tokenRange,extra={})=>({lemma,tokenRange,...extra});
const subject=b('나',[0,1],{referent:'user',text:'나는'});
const theme=b('책',[2,3],{text:'책을'});
const frame={schemaVersion:'1.0',source:'나는 어제 책을 읽었어.',subject,topic:subject,predicate:{lemma:'읽다',type:'action'},components:{topic:[subject],object:[theme]},roles:{agent:[subject],time:[b('어제',[1,2],{text:'어제'})],theme:[theme]},tense:'past',speechLevel:'casual',honorific:null,polarity:'positive',modality:[],temporalRelation:'past',temporalEvidence:[{text:'어제',relation:'past',source:'time-expression'}],sentenceType:'statement',epistemicStatus:'user_report',eventStatus:'reported',analysisStatus:'resolved',focus:[],alternatives:[],unresolved:[],clauses:[],truncated:false};
test('NLG frame adapter retains source roles, tense, time, provenance without mutation',()=>{
 const before=JSON.stringify(frame),out=planUtterance(frame,{speechLevel:'formal'});assert.equal(out.ok,true);assert.equal(out.plan.subject.referent,'user');assert.equal(out.plan.tense,'past');assert.equal(out.plan.temporalRelation,'past');assert.equal(out.plan.provenance,'user_report');assert.deepEqual(out.plan.arguments.map(a=>a.role),['time','theme']);assert.equal(JSON.stringify(frame),before);
});
test('NLG frame adapter defers unresolved lexical sense, conditional and contradictory time',()=>{
 for(const f of [{...frame,analysisStatus:'ambiguous',unresolved:[{code:'lexical-sense'}]},{...frame,clauses:[frame,frame]},{...frame,temporalRelation:'conflict'},{...frame,sentenceType:'unknown'},{...frame,epistemicStatus:'conditional',eventStatus:'hypothetical'},{...frame,unresolved:[{code:'unsupported-scope'}]}])assert.equal(planUtterance(f).ok,false);
});
test('NLG roundtrip distinguishes verified, unverified, and actual conflicts',()=>{
 const p=planUtterance(frame).plan;assert.equal(compareGeneration(p,frame).status,'verified');
 assert.equal(compareGeneration(p,{...frame,analysisStatus:'partial',predicate:null,modality:[]}).status,'unverified');
 for(const changed of [{predicate:{lemma:'먹다'}},{polarity:'negative'},{tense:'present'},{temporalRelation:'future'},{modality:['desire']},{roles:{...frame.roles,theme:[b('신문',[2,3])]}},{sentenceType:'question',eventStatus:'queried'},{subject:b('친구',[0,1],{referent:null})}])assert.equal(compareGeneration(p,{...frame,...changed}).status,'conflict',JSON.stringify(changed));
});
test('NLG compatible candidates are never marked verified',()=>{
 const p=planUtterance(frame).plan;const candidate={...frame,predicate:null,alternatives:[{kind:'predicate',lemma:'읽다'}],analysisStatus:'ambiguous'};assert.notEqual(compareGeneration(p,candidate).status,'verified');
 const v=validateGeneration(p,'저는 어제 책을 읽었어요.',()=>{throw Error('limited');});assert.equal(v.status,'unverified');
});
test('NLG focus target change is a conflict',()=>{
 const f={...frame,focus:[{type:'exclusive',target:'theme',lemma:'책'}]};const p=planUtterance(f).plan;assert.equal(compareGeneration(p,f).status,'verified');assert.equal(compareGeneration(p,{...f,focus:[]}).status,'conflict');
});
