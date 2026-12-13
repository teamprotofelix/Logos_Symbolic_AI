import {Engine} from '../core/engine.js';
export function initInteractionPanel(root,live){
 const $=id=>root.querySelector('#'+id);
 const scenarios=Object.freeze({
  clarify:['100을 환산해줘','상호작용 답변: $request | cm | m'],
  goal:['길이 단위 환산을 공부하고 싶어','상호작용 선택: $request | 1','상호작용 계속','상호작용 계속','상호작용 계속','상호작용 답변: $request | 3000 m'],
  style:['Is a whale an animal?','좀 더 쉽게 설명해줘','Explain that in more detail.'],
  feedback:['Convert 1 m to cm','Review your previous answer.'],
  stale:['Convert 100','안녕하세요','interaction answer: $old | cm | m'],
  cancel:['길이 단위 환산을 공부하고 싶어','상호작용 거부','상호작용 계속']
 });
 function render(){const v=live();$('interactionLive').value=JSON.stringify(v,null,2);}
 $('interactionRun').addEventListener('click',()=>{
  try{
   const engine=new Engine(),rows=[];let old='';
   for(const text of scenarios[$('interactionScenario').value]??[]){
    const p=engine.interaction.view().pending;
    if(p)old=p.id;
    const input=text.replace('$request',p?.id??'missing').replace('$old',old||'missing');
    const r=engine.respond(input);
    rows.push({input:text,text:r.text,rule:r.rule,unknown:!!r.unknown,state:engine.interaction.view()});
   }
   $('interactionExperiment').value=JSON.stringify(rows,null,2);
  }catch{$('interactionExperiment').value='실험을 검증하지 못했습니다.';}
 });
 return {render,reset(){ $('interactionExperiment').value='';render();}};
}
