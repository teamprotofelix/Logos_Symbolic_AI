import {result} from '../core/text.js';
import {currentKnowledgeCatalog} from '../knowledge/catalog.js';
import {reasoningSummary} from '../reasoning/query.js';

const prefix=/^(지식팩|지식\s*검색|지식\s*출처|지식\s*논리)\s*[:：]/u;
export function isPackCommand(input){return prefix.test(input);}
const notice='출처 대조 개발 자료 · 독립 검토 미실시 · 외부 실시간 검증 없음';
const meta=(catalog,sources,proof=null)=>({asOf:catalog.asOf,snapshotId:catalog.snapshot.snapshotId,packFingerprint:catalog.packFingerprint,sources,proof});
const citation=c=>`${c.publisher} · ${c.title} · ${c.locator}\n${c.url}\n팩 ${c.packId} v${c.packVersion} · 조회 ${c.retrievedAt} · 검토 유효 기간 ${c.validFrom} ~ ${c.validUntil??'종료일 미지정'} (종료일 제외)`;
function withhold(catalog,reason,candidates=[]){const suffix=candidates.length?'\n후보: '+candidates.slice(0,10).join(', '):'';return result('지식팩 판단 유보: '+reason+suffix,'knowledge.pack.unknown',['지식팩 조회 · '+reason,`기준일 UTC ${catalog.asOf}`],{module:'knowledge-packs',confidence:'unknown',unknown:true,packEvidence:meta(catalog,[])});}
function explain(catalog,e){return result(`${e.label}\n\n${e.summary}\n\n[출처]\n${citation(e.source)}\n${notice}`,'knowledge.pack.lookup',[`정확 별칭 · ${e.id}`,citation(e.source),notice],{module:'knowledge-packs',confidence:'curated',topic:e.id,related:catalog.related(e.id).slice(0,5).map(x=>x.label),packEvidence:meta(catalog,[e.source])});}
export function packDefinition(input,alternative=input,catalog=currentKnowledgeCatalog()){
 let m=catalog.resolve(input);if(m.status==='unknown'&&alternative!==input)m=catalog.resolve(alternative);
 if(m.status==='unknown')return null;if(m.status==='ambiguous')return withhold(catalog,'별칭이 중의적입니다. 지식팩 ID로 지정하세요.',m.candidates);if(m.status==='inactive')return withhold(catalog,'검토 유효 기간 밖이거나 제외된 팩입니다.',m.candidates);return explain(catalog,m.entry);
}
export function packRelated(topic,catalog=currentKnowledgeCatalog()){
 if(typeof topic!=='string'||!catalog.packInfo.some(p=>topic.startsWith(p.id+'.')))return null;
 const e=catalog.get(topic);if(!e)return withhold(catalog,'직전 지식의 유효 기간 또는 팩 선택이 변경되었습니다.');const related=catalog.related(topic).slice(0,8),sources=related.map(x=>x.source);
 return result(related.length?'등록된 관련 개념 (연결 자체를 추가 증명으로 해석하지 않습니다)\n\n'+related.map(x=>`${x.label}: ${x.summary}\n${citation(x.source)}`).join('\n\n'):'등록된 관련 개념이 없습니다.','knowledge.pack.related',['직전 지식 '+topic,...sources.map(citation)],{module:'knowledge-packs',confidence:'curated',topic,related:related.map(x=>x.label),packEvidence:meta(catalog,sources)});
}
export function packReasoningResult(catalog,subject,predicate,object,polarity='positive'){
 const r=catalog.reason(subject,predicate,object,polarity);const certain=r.proofVerified&&['supported','refuted'].includes(r.status)&&!r.proof?.conflictDependent;
 const evidence=r.sources??[];const summary=reasoningSummary(r,catalog.snapshot);
 return result(`출처 기반 지식팩 · UTC ${catalog.asOf}\n${summary}\n${r.proof?.conflictDependent?'충돌 전제에 의존하므로 확정 유보.\n':''}${evidence.length?'\n[증명에 사용된 근거]\n'+evidence.map(citation).join('\n\n')+'\n':''}\n${notice}`,'knowledge.pack.reasoning',[`내부 판단 ${r.status} · 증명 재실행 ${r.proofVerified?'verified':'유보'}`,`스냅샷 ${catalog.snapshot.snapshotId}`,...evidence.map(citation)],{module:'knowledge-packs',confidence:certain?'derived':'unknown',...(!certain?{unknown:true}:{}),packEvidence:meta(catalog,evidence,r)});
}
export function knowledgePackRule(input,catalog=currentKnowledgeCatalog()){
 const m=input.match(prefix);if(!m)return null;const key=m[1].replace(/\s/g,''),query=input.slice(m[0].length).trim();if(!query||query.length>380)return withhold(catalog,'입력 형식을 확인하세요.');
 if(key==='지식논리'){
  const parts=query.split('|').map(x=>x.trim());if(parts.length!==3||parts.some(x=>!x||x.length>120))return withhold(catalog,'형식: 지식 논리: 개체 | is_a 또는 instance_of | 분류');const pred=parts[1].match(/^(not )?(is_a|instance_of)$/);if(!pred)return withhold(catalog,'등록된 분류 관계만 지원합니다.');return packReasoningResult(catalog,parts[0],pred[2],parts[2],pred[1]?'negative':'positive');
 }
 if(key==='지식검색'){const rows=catalog.search(query,30);return rows.length?result('일치 후보 (관련성 검색이며 사실 확정이 아닙니다)\n'+rows.map(e=>`${e.label} · ${e.id} · ${e.packId} v${e.packVersion}`).join('\n'),'knowledge.pack.search',['정확 별칭 / 부분 키워드 검색 · 최대 30개'],{module:'knowledge-packs',confidence:'rule',packEvidence:meta(catalog,[])}):withhold(catalog,'등록된 검색 후보 없음');}
 return packDefinition(query,query,catalog)||withhold(catalog,'등록된 개념 없음');
}
