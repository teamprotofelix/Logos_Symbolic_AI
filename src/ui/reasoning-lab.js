import {publicReasoningSnapshot,sandboxReasoningSnapshot} from '../data/reasoning-knowledge.js';
import {reasoningByAliases,reasoningStatement,reasoningLabel} from '../reasoning/query.js';
import {reasoningEvidence} from '../reasoning/graph.js';
import {replayProof} from '../reasoning/proof.js';
const e=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
const statusText={supported:'지지 (supported)',refuted:'반박 (refuted)',unknown:'판단 유보 (unknown)',conflict:'상충 (conflict)'};
function line(root,text){root.append(e('p',text,'micro'));}
function statement(c,snapshot){return reasoningStatement(c,snapshot)+(c.validInterval?` · [${c.validInterval.start}, ${c.validInterval.end})`:'');}
function renderSide(root,title,side,snapshot){
 const h=e('h4',title);root.append(h);if(!side){line(root,'등록된 증명 없음');return;}
 line(root,'결론: '+statement(side.conclusion,snapshot));
 const list=e('ol',undefined,'trace-list');root.append(list);
 for(const n of side.nodes){const prefix=n.kind==='direct'?`직접 명제 ${n.propositionId}`:`${n.ruleId} · 전제 ${n.premiseNodeIds.join(', ')} · 결합 ${JSON.stringify(n.bindings)}`;list.append(e('li',`${n.id}: ${prefix}\n${statement(n.conclusion,snapshot)}`));}
 line(root,'연결: '+(side.edges.map(x=>`${x.from} → ${x.to}`).join(', ')||'직접 증명'));
 for(const id of [...new Set([...side.evidenceIds,...side.conflictEvidenceIds])]){const src=reasoningEvidence(snapshot,id);if(src)line(root,`근거 ${id} · ${src.kind} · ${src.sourceRef} @ ${src.sourceVersion} · ${src.locator} · ${src.excerptOrDigest} · ${src.reviewStatus} · ${src.license}`);}
 if(side.conflictPremiseIds.length)line(root,'충돌 전제(반대 명제 ID): '+side.conflictPremiseIds.join(', ')+' · 단정 유보');
}
function renderResult(root,r,snapshot){
 root.replaceChildren();if(!r){line(root,'입력을 기다리는 중');return;}
 const badge=e('strong',statusText[r.status]||statusText.unknown,'reasoning-status');badge.dataset.state=r.status;root.append(badge);
 line(root,'증명 재실행: '+(r.proofVerified?'verified':'유보')+' · 등록 지식과 규칙에 한한 판단');
 if(r.reason)line(root,'유보/안내: '+r.reason);if(r.candidates?.length)line(root,'별칭 후보: '+r.candidates.map(id=>reasoningLabel(snapshot,id)+' ('+id+')').join(', '));
 const p=r.proof;if(!p)return;
 if(p.query)line(root,`질의: ${reasoningStatement(p.query,snapshot)} · ${p.query.contextId}/${p.query.scope} · 시점 ${p.query.at??'시간 없는 근거만'}`);
 line(root,`스냅샷 ${p.snapshotId} · 지식 ${p.knowledgeVersion} · 규칙 ${p.ruleVersion}`);
 if(p.budgets)line(root,`탐색 완료 ${p.complete?'예':'아니오'} · 노드 ${p.budgets.used.nodes}/${p.budgets.limits.maxNodes} · 시도 ${p.budgets.used.attempts}/${p.budgets.limits.maxAttempts} · 깊이 ${p.budgets.limits.maxDepth} · 시간 한도 ${p.budgets.limits.maxMillis}ms`);
 if(p.conflictDependent)line(root,'충돌 전제에 의존하는 증명 · 결론 단정 금지');
 if(!r.proofVerified)line(root,'아래 근거는 미완료 또는 검증 실패 후보이며 확정 증명이 아닙니다.');
 const negative=p.query?.polarity==='negative';renderSide(root,'지지 증명',negative?p.negativeProof:p.positiveProof,snapshot);renderSide(root,'반박 증명',negative?p.positiveProof:p.negativeProof,snapshot);
}
export function initReasoningUI(root,traceRoot,growthRoot){
 const $=id=>root.querySelector('#'+id),dataset=$('reasoningDataset'),subject=$('reasoningSubject'),object=$('reasoningObject'),relation=$('reasoningRelation'),polarity=$('reasoningPolarity'),scope=$('reasoningScope'),at=$('reasoningAt'),list=$('reasoningEntities'),run=$('reasoningRun'),replay=$('reasoningReplay'),output=$('reasoningOutput'),notice=$('reasoningReplayStatus');let current=null;
 const trace=traceRoot.querySelector('#reasoningTraceOutput');
 function snapshot(){return dataset.value==='sandbox'?sandboxReasoningSnapshot:publicReasoningSnapshot;}
 function clear(){current=null;replay.disabled=true;notice.textContent='';renderResult(output,null,snapshot());}
 function options(){const s=snapshot();list.replaceChildren();for(const ent of s.entities){const opt=e('option');opt.value=ent.label;opt.label=`${ent.kind} · ${ent.id}`;list.append(opt);}relation.replaceChildren();for(const r of s.relationTypes){const opt=e('option',`${r.id} (${r.domain} → ${r.range})`);opt.value=r.id;relation.append(opt);}relation.value='is_a';const isSandbox=dataset.value==='sandbox';subject.value=isSandbox?'A':'고래';object.value=isSandbox?'B':'생물';scope.value='default';scope.disabled=!isSandbox;at.value='';at.disabled=!isSandbox;polarity.value='positive';$('reasoningDatasetNote').textContent=isSandbox?'가상 실험 전용: A/B/C/D, x/y/z. 공개 지식 및 개인 기억과 분리됩니다.':'기존 공개 분류 18개. 외부 사실 검증을 의미하지 않으며 개인 기억을 참조하지 않습니다.';clear();}
 dataset.addEventListener('change',options);
 for(const field of [subject,object,relation,polarity,scope,at]){field.addEventListener('input',clear);field.addEventListener('change',clear);}
 run.addEventListener('click',()=>{clear();const s=snapshot();const time=at.value.trim(),timeValue=time===''?null:/^-?\d{1,16}$/.test(time)&&Number.isSafeInteger(Number(time))?Number(time):'invalid';current=reasoningByAliases({subject:subject.value.trim(),object:object.value.trim(),predicateId:relation.value,polarity:polarity.value,contextId:dataset.value==='sandbox'?'sandbox':'public',scope:scope.value,at:timeValue},s);renderResult(output,current,s);replay.disabled=!current.proof?.complete;});
 replay.addEventListener('click',()=>{if(!current?.proof)return;const checked=replayProof(current.proof,snapshot());notice.textContent=checked.ok?'재실행 검증 완료 · verified · '+checked.judgment:'재실행 유보 · '+checked.status+' · '+checked.reason;});
 options();for(const [name,count] of [['타입 개체',publicReasoningSnapshot.entities.length],['등록 논리 명제',publicReasoningSnapshot.propositions.length],['제한 추론 규칙',publicReasoningSnapshot.rules.length],['관계 타입',publicReasoningSnapshot.relationTypes.length]])growthRoot.append(e('li',`${name} · ${count.toLocaleString('ko-KR')}개`));
 return {render(r){renderResult(trace,r,publicReasoningSnapshot);clear();},reset(){dataset.value='public';options();renderResult(trace,null,publicReasoningSnapshot);}};
}
