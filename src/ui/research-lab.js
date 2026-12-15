import {ResearchSession} from '../research/session.js';
import {researchSummaryLines} from '../research/report.js';
const examples={
 claim:{question:'고래는 동물인가?'},
 comparison:{source:'astronomy.earth',target:'astronomy.jupiter'},
 hypothesis:{source:'astronomy.earth',target:'astronomy.jupiter'},
 quantitative:{model:{preset:'motion',values:{speed:'2',duration:'30'},goalOp:'ge',threshold:'60',seed:42}},
 compound:{question:'Is a whale an animal?',secondQuestion:'참새는 동물인가?'}
};
export function initResearchLab(root,download,openLearning){
 const $=id=>root.querySelector('#'+id),session=new ResearchSession(),type=$('researchType'),date=$('researchDate'),fields=$('researchFields'),status=$('researchStatus'),plan=$('researchPlan'),progress=$('researchProgress'),output=$('researchReport'),summary=$('researchSummary');
 const buttons=['researchRun','researchCancel','researchReplay','researchExport','researchMarkdown','researchFollowup','researchLearning'];
 function render(){
  const v=session.view();status.textContent=v.status+(v.reason?' / '+v.reason:'');
  plan.textContent=v.plan?v.plan.nodes.map(n=>n.id+' ['+n.module+'] '+n.inputTypes.join(' + ')+' → '+n.outputType+' ← '+(n.depends.join(', ')||'request')).join('\n'):'';
  progress.textContent=v.progress.map(n=>n.id+' · '+n.outputType+' · '+n.outputDigest.slice(0,12)).join('\n');
  const r=v.report;
  summary.textContent=r?researchSummaryLines(r).join('\n')+'\n로컬 근거 '+r.ledger.length+'개 · 외부 검증 아님':'';
  output.value=r?JSON.stringify(r,null,2):'';
  for(const id of buttons)$(id).disabled=id==='researchRun'?!v.approval:id==='researchCancel'?!v.plan:!r;
 }
 function invalidate(){session.reset();render();}
 function example(){fields.value=JSON.stringify(examples[type.value],null,2);invalidate();}
 date.value=new Date().toISOString().slice(0,10);type.addEventListener('change',example);
 for(const field of [date,fields,$('researchPacks')])for(const ev of ['input','change'])field.addEventListener(ev,invalidate);
 $('researchPrepare').addEventListener('click',()=>{
  try{const raw=JSON.parse(fields.value),p=$('researchPacks').value.trim();if(!raw||typeof raw!=='object'||Array.isArray(raw)||['type','asOf','enabled','__proto__','constructor','prototype'].some(k=>Object.hasOwn(raw,k)))throw Error('invalid-research-fields');session.prepare({...raw,type:type.value,asOf:date.value,enabled:p?p.split(',').map(x=>x.trim()):null});render();}
  catch{invalidate();status.textContent='clarification-required / invalid-json';}
 });
 $('researchRun').addEventListener('click',async()=>{const ticket=session.view().approval;if(!ticket)return;const work=session.run(ticket,true,{yieldTask:()=>new Promise(resolve=>setTimeout(resolve,0)),onProgress:render});render();await work;render();});
 $('researchCancel').addEventListener('click',()=>{session.cancel();render();});
 $('researchReset').addEventListener('click',()=>{session.reset();example();});
 $('researchReplay').addEventListener('click',()=>{const r=session.view().report;if(!r)return;const a=session.replay(r.id);render();status.textContent+=' / '+(a.ok?'verified-local-replay':a.reason);});
 $('researchFollowup').addEventListener('click',()=>{const r=session.view().report;if(!r)return;const v=session.followup(r.id,'그 근거를 연구 보고서 형태로 보여줘');render();if(v){status.textContent+=' / 동일 근거의 한국어 연구 보고서 · '+v.report.id;summary.textContent=v.summary.join('\n');}});
 function exportReport(format){
  const r=session.view().report;if(!r)return;const x=session.prepareExport(r.id);if(!x)return;
  const value=session.exportSelected(x.ticket,true,format);render();if(value)download(format==='json'?'logos-research.json':'logos-research.md',format==='json'?JSON.stringify(value,null,2):value,format==='json'?'application/json':'text/markdown');
 }
 $('researchExport').addEventListener('click',()=>exportReport('json'));
 $('researchMarkdown').addEventListener('click',()=>exportReport('markdown'));
 $('researchLearning').addEventListener('click',()=>{if(session.view().report)openLearning();});
 example();return {reset(){session.reset();render();},render};
}
