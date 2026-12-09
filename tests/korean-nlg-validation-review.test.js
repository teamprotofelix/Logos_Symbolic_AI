import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeSemantics} from '../src/modules/korean-semantics.js';
import {planUtterance,validateGeneration,generateSentence,generateCompound} from '../src/modules/korean-nlg.js';
import {compareGeneration} from '../src/nlg/validation.js';

function from(text,options){const frame=analyzeSemantics(text);const result=planUtterance(frame,options);assert.equal(result.ok,true,JSON.stringify(result.unsupported));return {frame,plan:result.plan};}
function field(result,name,status){assert.equal(result.checks.find(c=>c.field===name)?.status,status,JSON.stringify(result));}
const ordinary='나는 어제 책을 읽었어.';
const ordinaryTeacher='선생님이 어제 책을 읽었어요.';
const honoredTeacher='선생님께서 어제 책을 읽으셨어요.';
const locationFocus='나는 학교에서만 학교를 공부했어.';
const objectFocus='나는 학교에서 학교만을 공부했어.';

test('review P1: real roundtrip detects all four speech levels independently',()=>{
 const surfaces={casual:'나는 어제 책을 읽었어.',polite:'저는 어제 책을 읽었어요.',formal:'저는 어제 책을 읽었습니다.',plain:'나는 어제 책을 읽었다.'};
 for(const requested of Object.keys(surfaces)){
  const {plan}=from(ordinary,{speechLevel:requested});
  for(const [actual,text] of Object.entries(surfaces)){
   const v=validateGeneration(plan,text);const same=requested===actual;
   field(v,'speechLevel',same?'match':'conflict');assert.equal(v.status,same?'verified':'conflict',requested+' / '+actual);
  }
 }
});
test('review P1: subject honorific addition and omission conflict, while unmarked ordinary predicates match false',()=>{
 const {plan:ordinaryPlan}=from(ordinaryTeacher),{plan:honoredPlan}=from(honoredTeacher);
 for(const [plan,text,expected] of [[ordinaryPlan,ordinaryTeacher,'match'],[honoredPlan,honoredTeacher,'match'],[ordinaryPlan,honoredTeacher,'conflict'],[honoredPlan,ordinaryTeacher,'conflict']]){
  const v=validateGeneration(plan,text);field(v,'honorific',expected);assert.equal(v.status,expected==='match'?'verified':'conflict');
 }
});
test('review P1: unresolved speech and honorific evidence must not be verified',()=>{
 const {frame,plan}=from(honoredTeacher);
 for(const actual of [{...frame,speechLevel:'unknown',honorific:null,predicate:null,analysisStatus:'partial'},{...frame,honorific:undefined},{...frame,speechLevel:undefined}]){
  const v=compareGeneration(plan,actual);assert.notEqual(v.status,'verified');
  if(actual.honorific==null)field(v,'honorific','unverified');
  if(!actual.speechLevel||actual.speechLevel==='unknown')field(v,'speechLevel','unverified');
 }
});
test('review P1: explicit boolean honorific evidence is compared even with a partial frame',()=>{
 const {frame,plan}=from(honoredTeacher);
 field(compareGeneration(plan,{...frame,analysisStatus:'partial',honorific:false}),'honorific','conflict');
 const {plan:nonhonored}=from(ordinaryTeacher);
 field(compareGeneration(nonhonored,{...frame,analysisStatus:'partial',honorific:true}),'honorific','conflict');
});
test('review P1: same noun and focus type on another resolved role is a conflict in both directions',()=>{
 for(const [source,wrong,target] of [[locationFocus,objectFocus,'location'],[objectFocus,locationFocus,'theme']]){
  const {plan}=from(source);const good=validateGeneration(plan,source),bad=validateGeneration(plan,wrong);
  assert.equal(good.status,'verified');field(good,'focus:'+target,'match');
  assert.equal(bad.status,'conflict');field(bad,'focus:'+target,'conflict');
 }
});
test('review P1: additive marker is not equivalent to exclusive and absent or extra focus is rejected',()=>{
 const {plan}=from(locationFocus);
 for(const text of ['나는 학교에서도 학교를 공부했어.','나는 학교에서 학교를 공부했어.'])assert.equal(validateGeneration(plan,text).status,'conflict',text);
 const {plan:plain}=from('나는 학교에서 학교를 공부했어.');assert.equal(validateGeneration(plain,locationFocus).status,'conflict');
});
test('review P1: only explicit unresolved candidates containing the expected target are compatible',()=>{
 const {frame,plan}=from(locationFocus);const original=frame.focus[0];
 for(const [actual,status] of [[{...original,target:'theme',targetCandidates:['location']},'conflict'],[{...original,target:null,targetCandidates:['theme','location']},'compatible'],[{...original,target:null,targetCandidates:['theme']},'conflict'],[{...original,target:null,targetCandidates:[]},'unverified'],[{...original,target:null,targetCandidates:undefined},'unverified']]){
  const v=compareGeneration(plan,{...frame,analysisStatus:'partial',focus:[actual]});field(v,'focus:location',status);assert.notEqual(v.status,'verified');if(status==='conflict')assert.equal(v.status,'conflict');
 }
});
test('review P1: two focus markers cannot reuse the same evidence and matching is order independent',()=>{
 const {frame,plan}=from(locationFocus);const f1=frame.focus[0],f2={...f1,target:'theme'};
 const both={...plan,focus:[...plan.focus,{type:'exclusive',target:'theme',lemma:'학교'}]};
 for(const focus of [[f1,f2],[f2,f1]])assert.equal(compareGeneration(both,{...frame,focus}).status,'verified');
 const missing=compareGeneration(both,{...frame,focus:[f1]});assert.equal(missing.status,'conflict');field(missing,'focus:theme','conflict');
 const duplicate=compareGeneration(both,{...frame,focus:[f1,{...f1}]});assert.equal(duplicate.status,'conflict');field(duplicate,'focus:theme','conflict');
 const candidates=[{...f1,target:null,targetCandidates:['location','theme']},{...f1,target:null,targetCandidates:['location']}];
 const limited=compareGeneration(both,{...frame,analysisStatus:'partial',focus:candidates});field(limited,'focus:location','compatible');field(limited,'focus:theme','compatible');assert.notEqual(limited.status,'verified');
});
test('review P1: real generation exposes speech and honorific checks, and does not certify unknown endings',()=>{
 for(const [text,options] of [[ordinary,{speechLevel:'formal'}],[honoredTeacher,{}]]){
  const {plan}=from(text,options);const result=generateSentence(plan);assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.validation.status,'verified');field(result.validation,'speechLevel','match');field(result.validation,'honorific','match');
 }
 const {plan}=from(honoredTeacher);const result=validateGeneration(plan,'책을 읽으셨군요.');assert.notEqual(result.status,'verified');field(result,'honorific','unverified');
});

test('review P1: additive focus moves between location and recipient in actual analyzer',()=>{
 const a='나는 학교에서도 학교에게 책을 줬어.',b='나는 학교에서 학교에게도 책을 줬어.';
 for(const [source,wrong,target] of [[a,b,'location'],[b,a,'recipient']]){
  const {plan}=from(source);assert.equal(validateGeneration(plan,source).status,'verified');
  const v=validateGeneration(plan,wrong);field(v,'focus:'+target,'conflict');assert.equal(v.status,'conflict');
 }
});
test('review P1: known prohibition analysis gap stays unverified, not falsely non-honorific',()=>{
 const text='책을 읽지 마세요.',{plan}=from(text);const v=validateGeneration(plan,text);
 field(v,'speechLevel','match');field(v,'honorific','unverified');assert.notEqual(v.status,'verified');
});
test('review P1: compound matrix clause checks style and honorific without imposing a style on its connective',()=>{
 const subject={lemma:'나',referent:'user',particle:'는'},common={subject,tense:'past',speechLevel:'formal'};
 const result=generateCompound({relation:'contrast',first:{...common,predicate:{lemma:'먹다'},arguments:[{role:'theme',lemma:'밥'}]},second:{...common,predicate:{lemma:'읽다'},arguments:[{role:'theme',lemma:'책'}]}});
 assert.equal(result.ok,true,JSON.stringify(result));assert.match(result.text,/읽었습니다\.$/);
 field(result.validation,'secondSpeechLevel','match');field(result.validation,'secondHonorific','match');assert.equal(result.validation.checks.some(x=>x.field==='firstSpeechLevel'),false);assert.notEqual(result.validation.status,'verified');
});
