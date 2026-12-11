import {ScaleRunner} from '../performance/runner.js';
// Synthetic-only observation panel. No knowledge, memory, or network access.
export function initPerformancePanel(root,download,runner=new ScaleRunner()){
 const $=id=>root.querySelector('#'+id);let selected=null;
 function clear(message){runner.cancel();selected=null;$('scaleStatus').textContent=message;$('scaleReport').value='';$('scaleCancel').disabled=true;$('scaleExport').disabled=true;}
 function render(r){const status=$('scaleStatus');if(r.status==='building'){status.textContent='합성 그래프 구축 중 · '+r.n+' 명제';return;}if(r.status==='running'){status.textContent=`검증 중 · ${r.done}/${r.total}`;return;} $('scaleCancel').disabled=true;if(r.status!=='complete'){status.textContent='검증 유보 · '+r.reason;return;}
 selected=r;status.textContent=`${r.passed===r.total?'검증 완료':'검증 실패 포함'} · ${r.passed}/${r.total} · 합성 데이터 전용`;const fmt=v=>v.toFixed(3);$('scaleReport').value=JSON.stringify({fixture:r.fixtureVersion,propositions:r.n,expectedCases:r.total,passed:r.passed,buildMs:fmt(r.buildMs),p50Ms:fmt(r.latencyMs.p50),p95Ms:fmt(r.latencyMs.p95),snapshotId:r.snapshotId,confirmed:false},null,2);$('scaleExport').disabled=false;}
 $('scaleRun').addEventListener('click',()=>{clear('새 실험');$('scaleCancel').disabled=false;runner.start(Number($('scaleSize').value),render);});
 $('scaleSize').addEventListener('change',()=>clear('규모 변경 · 이전 결과 폐기'));
 $('scaleCancel').addEventListener('click',()=>clear('취소 · 이전 결과 폐기'));
 $('scaleExport').addEventListener('click',()=>{if(selected){const r=runner.report();if(r&&r.snapshotId===selected.snapshotId)download('logos-scale-synthetic.json',r);}});
 function reset(){clear('새 세션 · 합성 데이터 전용');$('scaleSize').value='1000';}
 reset();return {reset};
}
