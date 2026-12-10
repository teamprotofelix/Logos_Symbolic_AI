import {evaluateContribution,evaluatePortfolio,appendGovernanceReview,parseGovernanceJson,createLearningContribution} from '../governance/contribution.js';
// Input stays in a user-selected, ephemeral lab. No localStorage, network,
// executable imports or actual merge/authorization actions.
export function initGovernancePanel(root,download){
 const $=id=>root.querySelector('#'+id);let bundle=null,report=null;
 const opts=()=>({asOf:$('govDate').value});
 function clear(){bundle=null;report=null;$('govReport').value='';$('govStatus').textContent='검토 대기';$('govConsent').checked=false;$('govExport').disabled=true;$('govReview').disabled=true;}
 function render(r){report=r;$('govReport').value=JSON.stringify(r,null,2);$('govStatus').textContent=r.ok?`검토 상태: ${r.status} · 인증/자동 반영 없음`:`검증 실패: ${r.error}`;$('govConsent').checked=false;$('govExport').disabled=true;$('govReview').disabled=!(r.ok&&bundle?.revisions);}
 function read(){clear();const parsed=parseGovernanceJson($('govInput').value);if(!parsed.ok){render(parsed);return;}const x=parsed.value;const r=Object.hasOwn(x??{},'cases')?evaluatePortfolio(x):evaluateContribution(x);if(r.ok){bundle=x;if(x.revisions)$('govDate').value=r.asOf;}render(r);}
 $('govDate').value=new Date().toISOString().slice(0,10);
 for(const k of ['govInput','govDate'])for(const ev of ['input','change'])$(k).addEventListener(ev,clear);
 $('govValidate').addEventListener('click',read);
 $('govLearning').addEventListener('click',()=>{clear();const p=parseGovernanceJson($('govInput').value);if(!p.ok){render(p);return;}try{const e=createLearningContribution(p.value,{id:$('govId').value,author:{id:$('govActor').value,role:$('govRole').value},reason:'Learning proposal for developer review',reviewDate:$('govDate').value,source:{title:'Contributor declared learning example',url:null,locator:'Manual review required',license:'unverified',verification:'unverified'}});const x={revisions:[e]},r=evaluateContribution(x,opts());if(r.ok){bundle=x;$('govInput').value=JSON.stringify(x,null,2);}render(r);}catch{render({ok:false,error:'invalid-learning-package'});}});
 $('govReview').addEventListener('click',()=>{if(!bundle?.revisions)return;const decision=$('govDecision').value,checks=decision==='approve'&&$('govChecks').checked?['source','rights','privacy','tests','rollback']:[];const result=appendGovernanceReview(bundle,{id:$('govActor').value,role:$('govRole').value},decision,$('govNote').value,checks,opts());if(result.ok){bundle=result.bundle;$('govInput').value=JSON.stringify(bundle,null,2);$('govChecks').checked=false;render(result.report);}else{const r=result.report;$('govStatus').textContent='검토 기록 거부: '+(r.error??'invalid');}});
 $('govConsent').addEventListener('change',()=>{$('govExport').disabled=!(bundle&&report?.ok&&$('govConsent').checked);});
 $('govExport').addEventListener('click',()=>{if(!bundle||!report?.ok||!$('govConsent').checked)return;const r=bundle.revisions?evaluateContribution(bundle,opts()):evaluatePortfolio(bundle);$('govConsent').checked=false;$('govExport').disabled=true;if(r.ok)download('logos-governance-review.json',JSON.stringify(bundle,null,2)+'\n','application/json');else render(r);});
 function reset(){clear();$('govInput').value='';$('govActor').value='';$('govId').value='';$('govNote').value='';$('govChecks').checked=false;}
 reset();return {reset};
}
