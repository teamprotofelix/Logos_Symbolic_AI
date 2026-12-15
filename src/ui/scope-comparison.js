import {ScopeComparisonSession} from '../research/scope-comparison.js';
import {researchExplanationLabel} from '../research/explanation.js';

const resultLabels={
 'same-judgment':'두 범위의 로컬 판정이 같습니다.',
 'different-judgment':'두 범위의 로컬 판정이 다릅니다. 실제 사실이 변했다는 뜻은 아닙니다.',
 unavailable:'한쪽 이상의 명제를 확인하지 못해 판정을 비교할 수 없습니다.',
 inconclusive:'한쪽 이상에서 근거가 부족하거나 상충해 확정 판정을 비교할 수 없습니다.',
 'different-proposition':'두 범위에서 해석된 명제가 달라 판정을 비교할 수 없습니다.'
};
const verdictLabels={supported:'지지',refuted:'반박',unknown:'근거 부족',conflict:'상충'};

export function initScopeComparison(root){
 const $=id=>root.querySelector('#'+id),engine=new ScopeComparisonSession();
 const question=$('researchScopeQuestion'),aDate=$('researchScopeDateA'),bDate=$('researchScopeDateB');
 const aPacks=$('researchScopePacksA'),bPacks=$('researchScopePacksB');
 const status=$('researchScopeStatus'),run=$('researchScopeRun'),clear=$('researchScopeClear');
 const columns=[$('researchScopeResultA'),$('researchScopeResultB')];
 let epoch=0;
 const readPacks=field=>field.value.trim()?field.value.split(',').map(v=>v.trim()):null;
 function reset(){
  epoch++;engine.clear();run.disabled=false;status.textContent='';
  for(const col of columns){col.replaceChildren();col.hidden=true;}
 }
 function add(parent,tag,content){const e=document.createElement(tag);e.textContent=content;parent.append(e);return e;}
 function render(result){
  status.textContent=resultLabels[result.status];
  [result.left,result.right].forEach((side,i)=>{
   const col=columns[i];col.hidden=false;
   add(col,'h5',i===0?'범위 A':'범위 B');
   const packs=side.enabled===null?'전체 중 기준일에 활성인 팩':side.enabled.join(', ')||'선택한 팩 없음';
   add(col,'p','UTC '+side.asOf+' · 팩 선택: '+packs);
   if(!side.proposition){add(col,'p',researchExplanationLabel(side.reason));return;}
   const q=side.proposition;
   add(col,'p',q.typedArguments.join(' / ')+' · '+q.polarity+' '+q.predicateId+' · '+q.contextId+'/'+q.scope);
   add(col,'p','증명 판정: '+(verdictLabels[side.judgment]??'판정 없음')+(side.status==='inconclusive'?' · 최종 판단 유보':''));
   add(col,'p','보고서 ID: '+side.reportId);add(col,'p','증명 ID: '+side.proofId);
   if(!side.sources.length){add(col,'p','연결된 출처 없음');return;}
   const list=add(col,'ul','');
   for(const source of side.sources)add(list,'li',[source.title,source.locator,source.id,source.ledgerId].filter(Boolean).join(' · '));
  });
 }
 const now=new Date();bDate.value=now.toISOString().slice(0,10);
 now.setUTCDate(now.getUTCDate()-1);aDate.value=now.toISOString().slice(0,10);
 for(const input of [question,aDate,bDate,aPacks,bPacks])for(const event of ['input','change'])input.addEventListener(event,reset);
 clear.addEventListener('click',reset);
 run.addEventListener('click',async()=>{
  reset();const id=epoch;run.disabled=true;status.textContent='두 범위를 각각 검증 중입니다.';
  const r=await engine.run({question:question.value,left:{asOf:aDate.value,enabled:readPacks(aPacks)},right:{asOf:bDate.value,enabled:readPacks(bPacks)}},{yieldTask:()=>new Promise(resolve=>setTimeout(resolve,0))});
  if(id!==epoch)return;
  run.disabled=false;
  if(r.ok)render(engine.view());
  else status.textContent=r.reason==='comparison-same-scope'?'기준일 또는 팩 선택을 다르게 지정해 주세요.':'질문, 기준일 또는 팩 선택을 확인해 주세요.';
 });
 return {reset};
}
