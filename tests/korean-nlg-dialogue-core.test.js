import test from 'node:test';
import assert from 'node:assert/strict';
import {planDialogue,planQuestion,clarificationText} from '../src/nlg/dialogue-plan.js';
import {planUtterance} from '../src/nlg/sentence-plan.js';
const subject={lemma:'나',referent:'user',tokenRange:[0,1],text:'나는'};
const theme={lemma:'책',tokenRange:[2,3],text:'책을'};
const frame={schemaVersion:'1.0',source:'나는 내일 책을 읽고 싶어.',subject,topic:subject,predicate:{lemma:'읽다',type:'action'},components:{topic:[subject],object:[theme]},roles:{agent:[subject],time:[{lemma:'내일',tokenRange:[1,2],text:'내일'}],theme:[theme]},tense:'unknown',temporalRelation:'future',temporalEvidence:[],speechLevel:'casual',honorific:null,polarity:'positive',modality:['desire'],sentenceType:'statement',epistemicStatus:'user_report',eventStatus:'desire',analysisStatus:'resolved',focus:[],alternatives:[],unresolved:[],clauses:[],truncated:false};
test('NLG dialogue plans an acknowledgement and nonactual follow-up, not a past fact',()=>{
 const d=planDialogue(frame);assert.equal(d.strategy,'plan_followup');assert.equal(d.sentences.length,2);const [a,q]=d.sentences;assert.equal(a.perspective.speaker,'logos');assert.equal(a.subject.referent,'user');assert.equal(a.subject.omit,true);assert.equal(a.eventStatus,'desire');assert.equal(q.purpose,'question');assert.deepEqual(q.modality,['desire']);assert.equal(q.temporalRelation,'future');assert.equal(q.provenance,'user_report');
});
test('NLG no perspective inference for omitted actor or third party',()=>{
 for(const f of [{...frame,subject:null,topic:null,roles:{theme:[theme]},unresolved:[{code:'subject-unresolved'}],analysisStatus:'partial'},{...frame,subject:{...subject,referent:null}},{...frame,sentenceType:'question',epistemicStatus:'query',eventStatus:'queried'}])assert.equal(planDialogue(f).sentences.length,0);
});
test('NLG ambiguity requests only documented candidates',()=>{
 const f={...frame,predicate:null,analysisStatus:'ambiguous',unresolved:[{code:'predicate-candidates'},{code:'subject-unresolved'}],alternatives:[{kind:'predicate',lemma:'걷다'},{kind:'predicate',lemma:'걸다'}]};const d=planDialogue(f);assert.equal(d.strategy,'clarify');assert.match(clarificationText(d),/걷다/);assert.match(clarificationText(d),/걸다/);assert.equal(d.sentences.length,0);
 const lexical=planDialogue({...frame,analysisStatus:'ambiguous',unresolved:[{code:'lexical-sense'}]});assert.equal(lexical.strategy,'clarify');assert.doesNotMatch(clarificationText(lexical),/과일|선박/);
});
test('NLG unsupported or nested scope abstains, rather than inventing knowledge',()=>{
 for(const f of [{...frame,unresolved:[{code:'unsupported-scope'}],analysisStatus:'partial'},{...frame,temporalRelation:'conflict'},{...frame,modality:['ability','desire']},{...frame,polarity:'negative'},{...frame,clauses:[frame,frame]}])assert.equal(planDialogue(f).strategy,'unknown');
});
test('NLG question plan preserves source and blocks directive conversion',()=>{
 const p=planUtterance(frame,{purpose:'acknowledgement'}).plan;const q=planQuestion(p,'theme',{detail:true});assert.equal(q.ok,true);assert.equal(q.plan.eventStatus,'queried');assert.equal(q.plan.provenance,'user_report');assert.equal(q.plan.temporalRelation,'future');
});
