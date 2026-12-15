import {initScopeComparison} from './scope-comparison.js';
import {ResearchSession} from '../research/session.js';
import {researchSummaryLines} from '../research/report.js';
import {researchExplanationLabel,researchFailureCode} from '../research/explanation.js';
const examples={
 claim:{question:'고래는 동물인가?'},
 comparison:{source:'astronomy.earth',target:'astronomy.jupiter'},
 hypothesis:{source:'astronomy.earth',target:'astronomy.jupiter'},
 quantitative:{model:{preset:'motion',values:{speed:'2',duration:'30'},goalOp:'ge',threshold:'60',seed:42}},
 compound:{question:'Is a whale an animal?',secondQuestion:'참새는 동물인가?'}
};
export function initResearchLab(root,download,openLearning){
 const $=id=>root.querySelector('#'+id),session=new ResearchSession(),type=$('researchType'),date=$('researchDate'),fields=$('researchFields'),status=$('researchStatus'),plan=$('researchPlan'),progress=$('researchProgress'),output=$('researchReport'),summary=$('researchSummary');
 const scopeComparison=initScopeComparison($('researchScopePanel'),download);
 const candidate=$('researchHypothesisChoice'),observationValue=$('researchObservationValue'),observationUnit=$('researchObservationUnit');
 let shownReport=null,explanationError=null;
 function renderExplanation(v){
  const panel=$('researchExplanationPanel'),lang=$('researchExplanationLang').value;
  const title=$('researchExplanationTitle'),scope=$('researchExplanationScope'),notice=$('researchExplanationNotice'),items=$('researchExplanationItems');
  const english=lang==='en',data=session.explain();
  const failure=explanationError??(data?null:researchFailureCode(v.status,v.reason));
  panel.hidden=!data&&!failure;
  panel.lang=lang;
  title.textContent=english?'Why this result?':'판단 근거 설명';
  scope.textContent='';notice.textContent='';items.replaceChildren();
  if(failure){notice.textContent=researchExplanationLabel(failure,lang);return;}
  if(!data)return;
  const packText=data.enabled===null?(english?'Default pack selection':'기본 팩 선택'):data.enabled.join(', ')||(english?'No optional packs':'선택한 팩 없음');
  scope.textContent=data.subjects.join(' / ')+' · UTC '+data.asOf+' · '+packText;
  notice.textContent=english?'Results are based on local sources and the scope used by each proof.':'각 증명의 범위와 로컬 자료에 근거한 결과입니다.';
  for(const row of data.items){
   const li=document.createElement('li');li.dataset.explanationCode=row.code;li.dataset.claimId=row.id;
   const label=researchExplanationLabel(row.code,lang);
   const parts=[row.id,row.detail,label].filter(Boolean);
   if(row.related.length)parts.push((english?'Related claims: ':'관련 주장: ')+row.related.join(', '));
   if(row.evidenceIds.length)parts.push((english?'Ledger IDs: ':'원장 ID: ')+row.evidenceIds.join(', '));
   li.textContent=parts.join(' · ');items.append(li);
  }
 }
 const buttons=['researchRun','researchCancel','researchReplay','researchExport','researchMarkdown','researchFollowup','researchLearning'];
 function render(){
  const v=session.view();status.textContent=v.status+(v.reason?' / '+v.reason:'');
  plan.textContent=v.plan?v.plan.nodes.map(n=>n.id+' ['+n.module+'] '+n.inputTypes.join(' + ')+' → '+n.outputType+' ← '+(n.depends.join(', ')||'request')).join('\n'):'';
  progress.textContent=v.progress.map(n=>n.id+' · '+n.outputType+' · '+n.outputDigest.slice(0,12)).join('\n');
  const r=v.report;
  if(shownReport!==(r?.id??null)){shownReport=r?.id??null;candidate.replaceChildren();const candidates=r?.steps.find(s=>s.outputType==='HypothesisReview')?.value.report.candidates??[];for(const c of candidates.filter(c=>c.status==='unverified')){const option=document.createElement('option');option.value=c.id;option.textContent=c.relation.subject+' '+c.relation.predicate+' '+c.relation.object;candidate.append(option);}const model=r?.claims.find(c=>c.kind==='model');observationValue.value='';observationUnit.value=model?.value.quantity.unit??'';$('researchSameConditions').checked=false;$('researchHypothesisConsent').checked=false;}
  $('researchHypothesisReview').disabled=!r||!candidate.options.length;
  $('researchDocumentary').value=v.documentary?JSON.stringify(v.documentary,null,2):'';
  $('researchObservationPanel').hidden=!r?.steps.some(s=>s.outputType==='SimulationReview');
  $('researchObservationRecord').value=v.observations.length?JSON.stringify(v.observations,null,2):'';
  $('researchObservationExport').disabled=!v.observations.length;
  $('researchObservationClear').disabled=!v.observations.length;
  summary.textContent=r?researchSummaryLines(r).join('\n')+'\n로컬 근거 '+r.ledger.length+'개 · 외부 검증 아님':'';
  output.value=r?JSON.stringify(r,null,2):'';
  renderExplanation(v);
  for(const id of buttons)$(id).disabled=id==='researchRun'?!v.approval:id==='researchCancel'?!v.plan:!r;
 }
 function invalidate(){explanationError=null;session.reset();shownReport=null;candidate.replaceChildren();observationValue.value='';observationUnit.value='';$('researchSameConditions').checked=false;$('researchHypothesisConsent').checked=false;render();}
 function example(){fields.value=JSON.stringify(examples[type.value],null,2);invalidate();}
 date.value=new Date().toISOString().slice(0,10);type.addEventListener('change',example);
 for(const field of [date,fields,$('researchPacks')])for(const ev of ['input','change'])field.addEventListener(ev,invalidate);
 $('researchExplanationLang').addEventListener('change',()=>renderExplanation(session.view()));
 $('researchPrepare').addEventListener('click',()=>{
  explanationError=null;
  try{const raw=JSON.parse(fields.value),p=$('researchPacks').value.trim();if(!raw||typeof raw!=='object'||Array.isArray(raw)||['type','asOf','enabled','__proto__','constructor','prototype'].some(k=>Object.hasOwn(raw,k)))throw Error('invalid-research-fields');session.prepare({...raw,type:type.value,asOf:date.value,enabled:p?p.split(',').map(x=>x.trim()):null});render();}
  catch{invalidate();explanationError='invalid-input';status.textContent='clarification-required / invalid-json';renderExplanation(session.view());}
 });
 $('researchRun').addEventListener('click',async()=>{const ticket=session.view().approval;if(!ticket)return;const work=session.run(ticket,true,{yieldTask:()=>new Promise(resolve=>setTimeout(resolve,0)),onProgress:render});render();await work;render();});
 $('researchCancel').addEventListener('click',()=>{explanationError=null;session.cancel();render();});
 $('researchReset').addEventListener('click',()=>{scopeComparison.reset();session.reset();example();});
 $('researchReplay').addEventListener('click',()=>{const r=session.view().report;if(!r)return;const a=session.replay(r.id);render();status.textContent+=' / '+(a.ok?'verified-local-replay':a.reason);});
 $('researchFollowup').addEventListener('click',()=>{const r=session.view().report;if(!r)return;const v=session.followup(r.id,'그 근거를 연구 보고서 형태로 보여줘');render();if(v){status.textContent+=' / 동일 근거의 한국어 연구 보고서 · '+v.report.id;summary.textContent=v.summary.join('\n');}});
 function exportReport(format){
  const r=session.view().report;if(!r)return;const x=session.prepareExport(r.id);if(!x)return;
  const value=session.exportSelected(x.ticket,true,format);render();if(value)download(format==='json'?'logos-research.json':'logos-research.md',format==='json'?JSON.stringify(value,null,2):value,format==='json'?'application/json':'text/markdown');
 }
 $('researchExport').addEventListener('click',()=>exportReport('json'));
 $('researchMarkdown').addEventListener('click',()=>exportReport('markdown'));
 $('researchLearning').addEventListener('click',()=>{if(session.view().report)openLearning();});
 $('researchHypothesisReview').addEventListener('click',()=>{
  const r=session.view().report;if(!r||!$('researchHypothesisConsent').checked)return;
  const ticket=session.prepareHypothesisReview(r.id,candidate.value),x=session.reviewHypothesis(ticket,true);$('researchHypothesisConsent').checked=false;render();status.textContent+=' / '+(x.ok?'문헌 검토 계획만 생성 (실증 아님)':x.reason);
 });
 $('researchObservationAdd').addEventListener('click',()=>{
  const r=session.view().report;if(!r||!$('researchSameConditions').checked)return;
  const ticket=session.prepareObservation(r.id),x=session.recordObservation(ticket,{trial:1,value:observationValue.value,unit:observationUnit.value,sameConditions:true},true);
  $('researchSameConditions').checked=false;render();status.textContent+=' / '+(x.ok?'사용자 보고 관측값 (미검증)':x.reason);
 });
 $('researchObservationClear').addEventListener('click',()=>{const r=session.view().report;if(r)session.clearObservations(r.id);render();});
 $('researchObservationExport').addEventListener('click',()=>{const r=session.view().report;if(!r)return;const t=session.prepareObservationExport(r.id),v=session.exportObservations(t,true);if(v)download('logos-research-observation.json',JSON.stringify(v,null,2),'application/json');render();});
 candidate.addEventListener('change',()=>{$('researchHypothesisConsent').checked=false;});
 for(const input of [observationValue,observationUnit])input.addEventListener('input',()=>{$('researchSameConditions').checked=false;});
 example();return {reset(){scopeComparison.reset();invalidate();},render};
}
