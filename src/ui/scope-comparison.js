import {ScopeComparisonSession} from '../research/scope-comparison.js';
import {researchExplanationLabel} from '../research/explanation.js';

const resultLabels={
 'same-judgment':'두 범위의 로컬 판정이 같습니다.',
 'different-judgment':'두 범위의 로컬 판정이 다릅니다. 실제 사실이 변했다는 뜻은 아닙니다.',
 unavailable:'한쪽 이상의 명제를 확인하지 못해 판정을 비교할 수 없습니다.',
 inconclusive:'한쪽 이상에서 근거가 부족하거나 상충해 확정 판정을 비교할 수 없습니다.',
 'different-proposition':'두 범위에서 해석된 명제가 달라 판정을 비교할 수 없습니다.'
};
const operandLabels={
 unknown:'등록된 이름이나 별칭을 찾지 못했습니다.',
 inactive:'등록된 이름이지만 이 기준일과 팩 선택에서는 조회할 수 없습니다.',
 ambiguous:'여러 등록 개념과 일치합니다. 정확한 개념 ID를 입력해 주세요.',
 'expected-class':'이 관계에는 분류 개념이 필요합니다.',
 'expected-individual':'이 관계에는 개별 대상이 필요합니다.'
};
const verdictLabels={supported:'지지',refuted:'반박',unknown:'근거 부족',conflict:'상충'};

export function initScopeComparison(root,download){
 const $=id=>root.querySelector('#'+id),engine=new ScopeComparisonSession();
 const question=$('researchScopeQuestion'),aDate=$('researchScopeDateA'),bDate=$('researchScopeDateB');
 const aPacks=$('researchScopePacksA'),bPacks=$('researchScopePacksB');
 const status=$('researchScopeStatus'),run=$('researchScopeRun'),clear=$('researchScopeClear'),exportBtn=$('researchScopeExport');
 const columns=[$('researchScopeResultA'),$('researchScopeResultB')],evidence=$('researchScopeEvidence');
 let epoch=0;
 const readPacks=field=>field.value.trim()?field.value.split(',').map(v=>v.trim()):null;
 function reset(){
  epoch++;engine.clear();run.disabled=false;exportBtn.disabled=true;status.textContent='';evidence.replaceChildren();evidence.hidden=true;
  for(const col of columns){col.replaceChildren();col.hidden=true;}
 }
 function add(parent,tag,content){const e=document.createElement(tag);e.textContent=content;parent.append(e);return e;}
 function renderDelta(delta){
  evidence.hidden=false;
  add(evidence,'h5','판정에 사용한 등록 근거 비교');
  if(delta.status==='not-comparable'){
   add(evidence,'p','두 범위의 등록 근거를 비교할 수 없습니다. 한쪽에 자료가 없는 경우 근거가 제외됐다고 판단하지 않습니다.');
   return;
  }
  add(evidence,'p',delta.status==='same'?'사용한 등록 근거가 같습니다.':'사용한 등록 근거의 목록 또는 등록 내용이 다릅니다.');
  add(evidence,'p','양쪽 동일 '+delta.unchanged.length+'건 · A에서만 사용 '+delta.leftOnly.length+'건 · B에서만 사용 '+delta.rightOnly.length+'건 · 같은 ID의 등록 내용 변경 '+delta.revised.length+'건');
  const changes=add(evidence,'ul','');
  for(const [label,ids] of [['A에서만 사용',delta.leftOnly],['B에서만 사용',delta.rightOnly],['같은 ID의 등록 내용 변경',delta.revised]]){
   for(const id of ids)add(changes,'li',label+': '+id);
  }
  if(!changes.children.length)changes.remove();
  add(evidence,'p','앱의 등록 기록을 비교한 결과입니다. 외부 자료 자체의 변경이나 사실의 변화를 확인한 것은 아닙니다.');
 }
 function render(result){
  exportBtn.disabled=false;
  status.textContent=resultLabels[result.status]+(result.sameDateActivePacks?' 같은 기준일에 활성인 지식팩 목록도 같습니다.':'');
  renderDelta(result.evidenceDelta);
  [result.left,result.right].forEach((side,i)=>{
   const col=columns[i];col.hidden=false;
   add(col,'h5',i===0?'범위 A':'범위 B');
   const packs=side.enabled===null?'전체 (자동)':side.enabled.join(', ')||'선택한 팩 없음';
   add(col,'p','UTC '+side.asOf+' · 팩 선택: '+packs);
   const packList=add(col,'ul','');
   for(const [label,ids] of [['기준일에 활성',side.packScope.active],['선택에서 제외',side.packScope.excluded],['선택했으나 기준일에 비활성',side.packScope.inactive]]){
    add(packList,'li',label+': '+(ids.join(', ')||'없음'));
   }
   add(col,'p','활성 팩은 조회 가능한 등록 개념이 있는 팩이며, 판정에 사용한 근거 목록과는 다릅니다.');
   if(!side.proposition){
    add(col,'p',researchExplanationLabel(side.reason));
    for(const {role,status} of side.operands)add(col,'p',(role==='subject'?'주어: ':'목적어: ')+operandLabels[status]);
    return;
   }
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
 exportBtn.addEventListener('click',()=>{
  const summary=engine.exportSummary();
  if(summary)download('logos-research-scope-summary.json',JSON.stringify(summary,null,2),'application/json');
 });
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
