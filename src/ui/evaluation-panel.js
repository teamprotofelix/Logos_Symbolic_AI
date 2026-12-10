import {parseEvaluationReport,displaySummary,evaluationCategories,evaluationNames,evaluationReportMaxBytes} from '../evaluation/report.js';

// User-selected report only. No inference, persistence, external requests, or
// promotion of uploaded data to knowledge. Render validated metadata as text.
export function initEvaluationPanel(root,release){
 const doc=root.ownerDocument;
 const by=id=>root.querySelector('#'+id);
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e;};
 const input=by('evaluationFile'),clear=by('evaluationClear'),status=by('evaluationStatus'),results=by('evaluationResults'),category=by('evaluationCategory'),filter=by('evaluationFilter');
 let serial=0,current=null;
 const count=v=>`${v.n}/${v.d}`;
 const rate=v=>v.d?`${(v.n/v.d*100).toFixed(1)}%`:'N/A';
 const ms=v=>v===null?'N/A':`${v.toFixed(2)} ms`;
 const compare=(v,b)=>b?` · 기준 ${count(b)}`:'';
 const flag=(r)=>r.dirty===null?'미확인':r.dirty?'수정됨':'clean';
 function showStatus(text,state){status.textContent=text;status.dataset.state=state;}
 function reset(text,state='idle'){
  current=null;results.hidden=true;by('evaluationMeta').replaceChildren();by('evaluationMetrics').replaceChildren();by('evaluationDomains').replaceChildren();by('evaluationCases').replaceChildren();by('evaluationPage').textContent='';by('evaluationGate').textContent='';by('evaluationGate').removeAttribute('data-state');by('evaluationGateDetail').textContent='';by('evaluationVersionNote').textContent='';category.value='all';filter.value='all';page=0;showStatus(text,state);
 }
 let page=0;
 function renderCases(){
  if(!current)return;
  const {c,prev,regressions}=current,reg=new Set(regressions),size=20;
  const rows=c.rows.filter(r=>(category.value==='all'||r.category===category.value)&&(filter.value==='all'||filter.value==='failed'&&!r.passed||filter.value==='critical'&&r.critical||filter.value==='regressions'&&reg.has(r.id)));
  const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.max(0,Math.min(page,pages-1));
  const list=by('evaluationCases');list.replaceChildren();
  for(const r of rows.slice(page*size,(page+1)*size)){
   const item=make('li');item.append(make('strong',`${r.id} · ${r.passed?'PASS':r.error?'ERROR':'FAIL'}`),make('span',`${evaluationNames[r.category]} / ${r.kind}${r.critical?' · 중요':''} · ${ms(r.latencyMs)}`),make('span',`기대 ${String(r.expected)} / ${r.expectedDisposition} · 실제 ${String(r.actual)} / ${r.disposition}`),make('span',`기준 ${prev.has(r.id)?prev.get(r.id).passed?'PASS':'FAIL':'—'}`));list.append(item);
  }
  by('evaluationPage').textContent=`${rows.length}개 · ${page+1}/${pages} 페이지`;
  by('evaluationPrev').disabled=page===0;by('evaluationNext').disabled=page+1>=pages;
 }
 function render(data){
  current=data;const {report,c,b,passed,regressions,improvements,newWrong,errors,critical}=data;
  const g=by('evaluationGate');g.textContent=passed?'평가 게이트 통과 (파일 내용 기준)':'평가 게이트 실패 (파일 내용 기준)';g.dataset.state=passed?'pass':'fail';
  by('evaluationGateDetail').textContent=`중요 실패 ${critical} · 오류 ${errors} · 회귀 ${regressions.length} · 신규 잘못 확정 ${newWrong.length} · 개선 ${improvements.length}`;
  by('evaluationVersionNote').textContent=c.release===release?`보고서 엔진 버전과 현재 앱 버전(v${release})이 같습니다. 동일 소스 또는 실제 실행을 인증하지 않습니다.`:`과거 또는 다른 엔진 버전 보고서(v${c.release}). 현재 앱 v${release}의 측정 결과로 해석하지 마세요.`;
  const meta=by('evaluationMeta');meta.replaceChildren();
  for(const [k,v] of [['측정 시각 (UTC)',report.generatedAt],['후보 커밋',c.sha??'미확인'],['후보 엔진 버전 / 작업 트리',`v${c.release} / ${flag(c)}`],['기준 커밋',b?b.sha??'미확인':'비교 미실행'],['기준 엔진 버전 / 작업 트리',b?`v${b.release} / ${flag(b)}`:'—'],['목표 릴리스',report.targetRelease],['사례집',report.dataset.version],['사례집 SHA-256',report.dataset.sha256],['라벨러',report.dataset.labeler],['독립 검토 / holdout','미실행 / 없음'],['환경',`${report.environment.node} / ${report.environment.platform} / ${report.environment.architecture}`],['측정 방식',`준비 ${report.environment.warmupPasses}회 · 측정 ${report.environment.measuredPasses}회 · cold ${report.environment.coldSamples}회`]])meta.append(make('dt',k),make('dd',v));
  const s=displaySummary(c.rows),old=b?displaySummary(b.rows):null,metrics=by('evaluationMetrics');metrics.replaceChildren();
  function card(label,value,detail){const item=make('div',undefined,'evaluation-metric');item.append(make('span',label),make('strong',value),make('small',detail));metrics.append(item);}
  for(const [label,key] of [['전체 정확도','accuracy'],['지원 영역 정확도','inScope'],['유보 정확도','abstention'],['응답 커버리지','coverage'],['잘못 확정 비율','wrong'],['유보 대상의 오확정','falseAssertion'],['답변 대상의 과잉 유보','falseAbstention'],['증명·계획 검증','proof'],['의미 보존','semantic'],['저장 안전성','storage'],['중요 사례','critical']])card(label,rate(s[key]),count(s[key])+compare(s[key],old?.[key]));
  card('사례 지연 p50',ms(s.p50),`기준 ${ms(old?.p50??null)}`);card('사례 지연 p95',ms(s.p95),`기준 ${ms(old?.p95??null)}`);
  card('Cold start p50',ms(c.coldStart.p50Ms),`기준 ${ms(b?.coldStart.p50Ms??null)}`);card('Cold start p95',ms(c.coldStart.p95Ms),`기준 ${ms(b?.coldStart.p95Ms??null)}`);card('실행 오류 / 생략',`${s.errors} / 0`,'오류 포함, 분모 유지');
  const domains=by('evaluationDomains');domains.replaceChildren();
  for(const k of evaluationCategories){const v=displaySummary(c.rows.filter(r=>r.category===k)),o=b?displaySummary(b.rows.filter(r=>r.category===k)):null;const item=make('li');item.append(make('strong',`${evaluationNames[k]} · ${count(v.accuracy)}`),make('span',`유보 ${rate(v.abstention)} · 중요 ${count(v.critical)} · p95 ${ms(v.p95)}`),make('span',o?`기준 ${count(o.accuracy)} · 변화 ${v.accuracy.n-o.accuracy.n>=0?'+':''}${v.accuracy.n-o.accuracy.n}`:'기준판 비교 미실행'));domains.append(item);}
  results.hidden=false;page=0;renderCases();
 }
 input.addEventListener('change',async()=>{
  const ticket=++serial,file=input.files?.[0];reset(file?'보고서를 확인하는 중입니다.':'아직 불러온 보고서가 없습니다.');
  if(!file)return;
  try{if(file.size>evaluationReportMaxBytes)throw Error('too-large');const raw=await file.text();if(ticket!==serial)return;const data=parseEvaluationReport(raw);render(data);showStatus('보고서 표시 완료 · 파일 내용의 일관성만 검사했으며 인증된 측정값은 아닙니다.','pass');}
  catch{if(ticket!==serial)return;reset('지원되지 않거나 손상된 평가 보고서입니다. 5 MB 이하의 v1.0 report.json을 선택하세요.','fail');}
 });
 clear.addEventListener('click',()=>{serial++;input.value='';reset('보고서를 지웠습니다. 아직 불러온 보고서가 없습니다.');});
 for(const e of [category,filter])e.addEventListener('change',()=>{page=0;renderCases();});
 by('evaluationPrev').addEventListener('click',()=>{page--;renderCases();});by('evaluationNext').addEventListener('click',()=>{page++;renderCases();});
 reset('아직 불러온 보고서가 없습니다.');
}
