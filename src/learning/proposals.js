import {reviewText,sensitiveInput,normalizeExample} from './privacy.js';
import {vocabularyLookup} from '../modules/korean-vocabulary.js';
import {currentKnowledgeCatalog} from '../knowledge/catalog.js';
import {entries} from '../modules/registry.js';
import {logicRule} from '../modules/logic.js';
import {knowledgePackRule} from '../modules/knowledge-packs.js';
import {newId} from '../memory/schema.js';
import {deepFreezeReasoning} from '../reasoning/schema.js';

// Fixed allowlists, never copy response trace, proof, personal memory, text,
// request IDs, source cards, or original chat into automatic observations.
export const learningKinds=Object.freeze({
 lexical:{label:'어휘·별칭',modules:['vocabulary','morphology','knowledge-packs'],risk:'medium',tests:['등록 표제어와 미등록 표제어를 구분한다.','동일 별칭의 중의성 및 근거 없는 뜻풀이를 유보한다.']},
 knowledge:{label:'공개 지식',modules:['knowledge','knowledge-packs'],risk:'medium',tests:['검토된 공개 출처·라이선스와 유효 기간을 확인한다.','미등록 또는 만료 지식을 사실로 확정하지 않는다.']},
 proposition:{label:'명제·논리',modules:['logic','knowledge-packs','composition'],risk:'high',tests:['타입 관계, 양·음 명제 및 증명 재실행을 검증한다.','반대 근거·충돌 전제·근거 부족을 확정으로 바꾸지 않는다.']},
 language:{label:'언어 분석·생성',modules:['morphology','semantics','nlg'],risk:'medium',tests:['원문 역할·시제·부정·말투를 보존한다.','모호하거나 지원하지 않는 문장을 임의 확정하지 않는다.']},
 verification:{label:'검증·안전',modules:['meta','logic','composition','knowledge-packs'],risk:'high',tests:['고의 오류 주입에서 잘못된 확정을 차단한다.','정상 답변·유보를 보존하고 다음 턴에서 회복한다.']},
 performance:{label:'예산·성능',modules:['meta','logic','composition'],risk:'medium',tests:['동일 환경에서 반복 측정하고 작업 예산을 검증한다.','예산 소진을 근거 있는 확정으로 표시하지 않는다.']},
 manual:{label:'수동 개선 제안',modules:['core'],risk:'medium',tests:['작성자가 제공한 재현 사례와 기대 동작을 독립 검토한다.','관련 정상 사례와 반례로 기존 기능을 검증한다.']}
});
const issueKind=Object.freeze({'lexical-gap':'lexical','morphology-gap':'language','semantic-ambiguity':'language','knowledge-gap':'knowledge','proof-conflict':'proposition','proof-invalid':'verification','claim-mismatch':'verification','source-invalid':'verification','generation-conflict':'verification','generation-limit':'language','budget-exhausted':'performance','partial-plan':'proposition','verification-error':'verification'});
const allowedModules=new Set(['core','vocabulary','morphology','semantics','nlg','knowledge','knowledge-packs','logic','composition','meta']);
const issueOrder=['proof-invalid','claim-mismatch','generation-conflict','source-invalid','verification-error','proof-conflict','budget-exhausted','lexical-gap','morphology-gap','semantic-ambiguity','partial-plan','knowledge-gap','generation-limit'];
const shapes={lexical:'단어: [공개 표제어]',knowledge:'지식팩: [공개 개념]',proposition:'논리 질의: [개체] | is_a | [분류]',language:'문장 분석: [가상 예문]',verification:'[공개 테스트 응답 후보]',performance:'[공개 재현 입력]',manual:'[직접 작성할 공개 예시]'};
const licenseSet=new Set(['unverified','CC0-1.0','CC-BY-4.0','public-domain','MIT','other-review']);
const judgments=new Set(['review','supported','refuted']);
const copy=x=>JSON.parse(JSON.stringify(x));
const privateCommand=/^(?:기억|(?:내|나의|제|저의)\s*(?:이름|주소|전화번호|계좌|비밀번호)|사건\s*기억|대화\s*목표|문맥|사건\s*(?:조회|검색)|개인\s*기록)/u;
function classify(raw,r,original={}){
 if(!r||typeof raw!=='string'||!raw.trim()||raw.length>1200||privateCommand.test(raw.trim())||sensitiveInput(raw))return null;
 const a=r.metaAudit,owner=original.module??r.module;
 if(!a||original.privateContext||!allowedModules.has(owner)||['memory-operation','user-report','prior-response'].includes(a.scope)||original.privatePlan||r.contextEvidence||r.queryPlan?.plan?.context?.memory||r.semantics?.epistemicStatus==='user_report')return null;
 if(r.rule==='learning.proposal')return {kind:'manual',issue:'explicit-request',shape:shapes.manual};
 // A normal clarification or scope limitation is not a missing fact.
 if(a.action==='clarify'||(a.status==='supported'&&a.action!=='withhold')||!['unknown','conflict','partial'].includes(a.status))return null;
 const issue=issueOrder.find(x=>a.issues?.includes(x));if(!issue)return null;
 let kind=issueKind[issue];
 if(issue==='knowledge-gap'){if(owner==='logic'||owner==='composition'||r.packEvidence?.proof)kind='proposition';else if(owner==='vocabulary'||/^단어\s*[:：]/u.test(raw.trim()))kind='lexical';}
 if(a.action==='withhold'&&kind!=='performance')kind='verification';
 return {kind,issue,shape:shapes[kind]};
}
function currentCheck(kind,example,judgment){
 let known='not-checked',proofStatus=null;
 if(kind==='lexical'){const word=example.replace(/^단어\s*[:：]\s*/u,'').replace(/[?？.!！。]+$/u,'').trim();known=vocabularyLookup(word)?'registered-lexeme':'not-found';}
 if(kind==='knowledge'){const term=example.replace(/^(?:지식팩|지식\s*검색|지식\s*출처)\s*[:：]\s*/u,'').replace(/[?？.!！。]+$/u,'').trim();const match=currentKnowledgeCatalog().resolve(term);known=match.status==='resolved'||entries.some(e=>[e.title,...e.aliases].some(x=>normalizeExample(x)===normalizeExample(term)))?'registered-concept':match.status==='ambiguous'?'ambiguous-alias':match.status==='inactive'?'inactive-source':'not-found';}
 if(kind==='proposition'){
  const r=/^지식\s*논리\s*[:：]/u.test(example)?knowledgePackRule(example):logicRule(example),p=r?.reasoning??r?.packEvidence?.proof;
  if(p?.proofVerified){proofStatus=p.proof?.conflictDependent?'conflict':p.status;known='registered-proof-'+proofStatus;}else known='no-verified-proof';
  if(judgment!=='review'&&(!r||r.rule==='logic.invalid'||!p))return {known,proofStatus,block:'typed-query-required'};
  if(judgment!=='review'&&(proofStatus==='conflict'||(['supported','refuted'].includes(proofStatus)&&proofStatus!==judgment)))return {known,proofStatus,block:'registered-proof-conflict'};
 }
 return {known,proofStatus,block:null};
}
function priority(kind,count){return learningKinds[kind].risk==='high'?'high':count>=3?'medium-high':'normal';}
export class LearningSession{
 constructor({clock=()=>new Date()}={}){this.clock=clock;this.reset();}
 reset(){this.sessionId=newId();this.groups=new Map();this.rejected=new Set();this.approved=new Map();this.pending=null;this.serial=0;this.dropped=0;}
 observe(raw,r,original={}){
  const c=classify(raw,r,original);if(!c)return null;
  const key=c.kind+'|'+c.issue+'|'+normalizeExample(c.shape);
  if(this.rejected.has(key))return null;
  let g=this.groups.get(key);if(!g){if(this.groups.size>=40){this.dropped=Math.min(10000,this.dropped+1);return null;}g={id:this.sessionId+'-group-'+(++this.serial),...c,count:0};this.groups.set(key,g);}
  if(g.count<10000)g.count++;if(this.pending?.groupId===g.id)this.pending=null;
  return {groupId:g.id,kind:g.kind,issue:g.issue};
 }
 view(){this.prune();return copy({groups:[...this.groups.values()].map(g=>({...g,priority:priority(g.kind,g.count)})),approved:[...this.approved.values()],pending:this.pending?{token:this.pending.token,groupId:this.pending.groupId,package:this.pending.package}:null,dropped:this.dropped,rejected:this.rejected.size});}
 prune(){if(this.pending&&+this.clock()>=this.pending.expiresAt)this.invalidate();}
 invalidate(){this.pending=null;}
 findGroup(id){return [...this.groups.entries()].find(([,g])=>g.id===id);}
 removeGroup(id,reject=false){const row=this.findGroup(id);if(!row)return false;this.groups.delete(row[0]);if(reject&&this.rejected.size<100)this.rejected.add(row[0]);this.invalidate();return true;}
 preview(draft){
  this.invalidate();const fail=(reason,details={})=>({ok:false,reason,...details});
  if(!draft||typeof draft!=='object'||!Object.hasOwn(learningKinds,draft.kind)||!licenseSet.has(draft.license)||!judgments.has(draft.judgment))return fail('invalid-fields');
  const group=draft.groupId==='manual'?null:this.findGroup(draft.groupId)?.[1];
  if(draft.groupId!=='manual'&&(!group||group.kind!==draft.kind))return fail('invalid-group');
  if(draft.kind!=='proposition'&&draft.judgment!=='review')return fail('judgment-scope');
  const fields={example:reviewText(draft.example,180),expected:reviewText(draft.expected,240),source:reviewText(draft.source,160)};
  if(Object.values(fields).some(x=>!x.ok))return fail('unsafe-or-oversize');
  const edited=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.text]));
  const redactions=[...new Set(Object.values(fields).flatMap(x=>x.redactions))];
  if(!edited.example||!normalizeExample(edited.example)||!edited.expected||edited.example==='[삭제]'||(draft.license!=='unverified'&&!edited.source))return fail('required-fields',{edited,redactions});
  const registered=currentCheck(draft.kind,edited.example,draft.judgment);
  if(registered.block)return fail(registered.block,{edited,redactions,registered});
  const key=draft.kind+'|'+normalizeExample(edited.example);
  const existing=[...this.approved.values()].find(p=>p.kind+'|'+normalizeExample(p.example)===key);
  if(existing){const same=normalizeExample(existing.expectation.behavior)===normalizeExample(edited.expected)&&existing.expectation.judgment===draft.judgment;return fail(same?'duplicate-approved':'conflicting-proposal',{edited,redactions,registered});}
  if(this.approved.size>=40)return fail('approved-limit');
  const kind=draft.kind,k=learningKinds[kind],token=this.sessionId+'-preview-'+(++this.serial);
  const pkg=deepFreezeReasoning({schemaVersion:'1.0',release:'0.2.5',kind,diagnostic:group?.issue??'manual-review',example:edited.example,expectation:{status:'hypothesis-unverified',behavior:edited.expected,judgment:draft.judgment},observation:{kind:group?'session-category-count':'manual-no-observation',behavior:group?'등록 규칙의 제한 또는 메타인지 진단. 개별 예시 재현은 개발자 확인 필요.':'사용자가 작성한 가설. 실제 실패가 확인된 것은 아님.',count:group?.count??0,frequencyScope:'session-only; category count, not example frequency'},affectedModules:[...k.modules],evidence:{kind:'diagnostic-category-only',registeredCoverage:registered.known,registeredJudgment:registered.proofStatus,independentFactCheck:false},acceptanceTests:[...k.tests],risk:k.risk,priority:priority(kind,group?.count??0),source:{title:edited.source||null,license:draft.license,verified:false},review:{required:true,automaticApply:false,publicSubmission:false}});
  this.pending={token,groupId:draft.groupId,package:pkg,expiresAt:+this.clock()+300000};return {ok:true,token,package:copy(pkg),edited,redactions};
 }
 approve(token,consent){this.prune();const p=this.pending;if(consent!==true||!p||p.token!==token||this.approved.size>=40)return null;const current=currentCheck(p.package.kind,p.package.example,p.package.expectation.judgment);if(current.block||current.known!==p.package.evidence.registeredCoverage||current.proofStatus!==p.package.evidence.registeredJudgment){this.invalidate();return null;}const id=this.sessionId+'-approved-'+(++this.serial);const record=deepFreezeReasoning({id,...copy(p.package),review:{...p.package.review,userApprovedExport:true}});this.approved.set(id,record);this.invalidate();return copy(record);}
 deleteApproved(id){this.invalidate();return this.approved.delete(id);}
 exportPackage(id,format,consent){const p=this.approved.get(id);if(consent!==true||!p||!['json','markdown'].includes(format))return null;const data=copy(p);delete data.id;return format==='json'?{name:'logos-learning-proposal.json',mime:'application/json',text:JSON.stringify(data,null,2)+'\n'}:{name:'logos-learning-proposal.md',mime:'text/markdown',text:renderIssue(data)};}
}
// All user-provided text is plain text in an indented code block, not active
// Markdown or HTML. Do not add raw session IDs, timestamps, chat or memory.
function renderIssue(p){const code=s=>String(s).split('\n').map(x=>'    '+x).join('\n');return '# LOGOS-01 학습 제안 (개발자 검토 필요)\n\n버전: '+p.release+'\n분류: '+p.kind+'\n진단: '+p.diagnostic+'\n위험도: '+p.risk+'\n우선순위: '+p.priority+'\n\n## 익명화 검토 예시\n'+code(p.example)+'\n\n## 기대 동작 (미검증 가설)\n'+code(p.expectation.behavior)+'\n\n판정 가설: '+p.expectation.judgment+'\n\n## 관찰 및 근거\n'+p.observation.behavior+'\n세션 유형 집계: '+p.observation.count+' (개별 예시 빈도가 아님)\n등록 범위: '+p.evidence.registeredCoverage+'\n\n## 관련 모듈\n'+p.affectedModules.map(x=>'- '+x).join('\n')+'\n\n## 수용 시험 및 반례\n'+p.acceptanceTests.map(x=>'- [ ] '+x).join('\n')+'\n\n## 출처 및 이용 조건 (사용자 지정, 미검증)\n'+code(p.source.title??'미제공')+'\n\n라이선스: '+p.source.license+'\n\n개발자 검토 필요. 자동 실행·지식 추가·공개 제출 없음.\n';}
