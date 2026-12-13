import {Engine} from '../core/engine.js';
import {analyzeLanguage,sameMeaning,proofSignature,lexiconStats} from '../multilingual/semantic-interface.js';
import {canonicalReasoning} from '../reasoning/schema.js';
export function initMultilingualLab(root){
 const $=id=>root.querySelector('#'+id),a=$('languageKo'),b=$('languageEn'),out=$('languageReport'),recent=$('languageRecent'),mode=$('languageLabOutput');
 const stats=lexiconStats();$('languageLexicon').textContent=stats.bilingual+' bilingual concepts / '+stats.concepts+' existing IDs · '+stats.aliases+' alias keys · '+stats.collisions.length+' collisions · '+stats.digest.slice(0,16);
 function run(){
  try{
   const fa=analyzeLanguage(a.value),fb=analyzeLanguage(b.value);
   // Only resolved public read-only grammar may execute. Never dispatch an
   // arbitrary lab string through the normal memory-capable chat engine.
   const readOnly=f=>f.status==='resolved'&&['classification','supertype','definition','conversion','comparison','arithmetic'].includes(f.canonical.intent);
   const execute=(input,f)=>readOnly(f)?new Engine().respond(input,{outputLanguage:mode.value}):null;
   const ra=execute(a.value,fa),rb=execute(b.value,fb),pa=proofSignature(ra),pb=proofSignature(rb);
   const summary=r=>r?{text:r.text,rule:r.rule,confidence:r.confidence,unknown:!!r.unknown,language:r.language??null,proof:proofSignature(r),plan:r.queryPlan?{verified:r.queryPlan.verified,outputs:r.queryPlan.stepResults.map(s=>({id:s.stepId,status:s.status,typedValue:s.typedValue,verified:s.verified}))}:null,meta:r.metaAudit}:null;
   out.value=JSON.stringify({meaningEqual:sameMeaning(fa,fb),proofEqual:pa&&pb?canonicalReasoning(pa)===canonicalReasoning(pb):null,first:{analysis:fa,result:summary(ra)},second:{analysis:fb,result:summary(rb)}},null,2);
  }catch{out.value='분석을 완료하지 못했습니다. 판단 유보.';}
 }
 $('languageCompare').addEventListener('click',run);
 return {render(frame){recent.value=frame?JSON.stringify(frame,null,2):'';},reset(){out.value='';recent.value='';a.value='고래는 동물인가?';b.value='Is a whale an animal?';mode.value='auto';}};
}
