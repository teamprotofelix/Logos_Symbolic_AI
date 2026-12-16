// Offline, review-only contribution contracts. No imported data is executed or
// registered. Digests bind bytes/structure, not identity, rights or truth.
import {safeReasoningData,reasoningFields,reasoningId,reasoningList,reasoningFingerprint,canonicalReasoning,deepFreezeReasoning} from '../reasoning/schema.js';
import {bundledKnowledgePacks,validateKnowledgePacks,createKnowledgeCatalog,packAlias} from '../knowledge/catalog.js';
import {reasoningRules,reasoningRuleVersion} from '../reasoning/rules.js';
import {publicReasoningSnapshot} from '../data/reasoning-knowledge.js';
import {reasoningByAliases} from '../reasoning/query.js';
import {reviewText} from '../learning/privacy.js';
import {learningKinds} from '../learning/proposals.js';
import {release} from '../modules/registry.js';

export const governanceSchema='1.0';
const kinds=['learning','knowledge-pack','rule','benchmark'];
const approvals=['source','rights','privacy','tests','rollback'];
const verdicts=['supported','refuted','unknown','conflict'];
const licenses=['unverified','CC0-1.0','CC-BY-4.0','public-domain','MIT','original-facts-only','us-government-information','dads-public-domain-non-crc','other-review'];
const decisions=['recommend','approve','reject','request-changes','withdraw','appeal'];
const hex=/^[0-9a-f]{64}$/;
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
const semver=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const copy=x=>safeReasoningData(x,{bytes:1000000,items:60000,depth:16});
const fail=code=>{throw Error(code);};
const requireOK=(v,code)=>{if(!v)fail(code);};
const same=(a,b)=>canonicalReasoning(a)===canonicalReasoning(b);
function id(v){reasoningId(v);requireOK(/^[a-z][a-z0-9_.-]{0,63}$/.test(v),'invalid-id');return v;}
function digest(v){requireOK(typeof v==='string'&&hex.test(v),'invalid-digest');return v;}
function date(v){requireOK(typeof v==='string'&&datePattern.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v,'invalid-date');return v;}
function version(v){requireOK(typeof v==='string'&&semver.test(v),'invalid-version');return v;}
function greater(a,b){const av=a.split('.').map(Number),bv=b.split('.').map(Number);for(let i=0;i<3;i++)if(av[i]!==bv[i])return av[i]>bv[i];return false;}
function text(v,n=240){requireOK(typeof v==='string'&&!!v.trim()&&v.length<=n,'invalid-text');const reviewed=reviewText(v,n);requireOK(reviewed.ok&&!reviewed.redactions.length,'unsafe-text');return v;}
function actor(v){reasoningFields(v,['id','role']);id(v.id);requireOK(['human','ai'].includes(v.role),'actor-role');}
function safeSourceUrl(v){requireOK(typeof v==='string'&&v.length<=512,'source-url');if(!v.startsWith('https://')){text(v,512);fail('source-url');}requireOK(/^https:\/\/[a-zA-Z0-9.-]+(?:\/[a-zA-Z0-9._~!$&'()+,;=:@-]*)*$/u.test(v),'source-url');let u;try{u=new URL(v);}catch{fail('source-url');}requireOK(u.protocol==='https:'&&u.hostname.includes('.')&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&!/^\d+(?:\.\d+)+$/.test(u.hostname),'source-url');for(const label of u.hostname.split('.'))text(label,63);for(const segment of v.slice(8).split('/').slice(1).filter(Boolean)){requireOK(segment!=='.'&&segment!=='..','source-url');text(segment,160);}}
function source(v){reasoningFields(v,['title','url','locator','license','verification']);text(v.title,160);text(v.locator,160);requireOK(licenses.includes(v.license)&&v.verification==='unverified','source-declaration');if(v.url!==null)safeSourceUrl(v.url);}
function safePackStrings(p,old){
 if(!old||p.category!==old.category)text(p.category,100);
 // Existing trusted unchanged rows need not pass the new text filter. Dates in
 // source version strings are explicit provenance metadata, not arbitrary text.
 for(const s of p.sources){if(old?.sources.some(x=>same(x,s)))continue;for(const k of ['title','publisher','reviewer'])text(s[k],240);safeSourceUrl(s.url);safeSourceUrl(s.rightsUrl);text(s.sourceVersion.replace(/\d{4}-\d{2}-\d{2}/g,'[date]'),240);date(s.retrievedAt);}
 for(const e of p.entries){if(old?.entries.some(x=>same(x,e)))continue;for(const k of ['label','summary','locator'])text(e[k],700);for(const a of e.aliases)text(a,120);}
 for(const p0 of p.propositions){if(old?.propositions.some(x=>same(x,p0)))continue;text(p0.locator,240);}
}
export function governanceDependencies(packs=bundledKnowledgePacks){return deepFreezeReasoning([{id:'public-graph',version:publicReasoningSnapshot.knowledgeVersion,sha256:reasoningFingerprint(publicReasoningSnapshot)},{id:'reasoning-rules',version:reasoningRuleVersion,sha256:reasoningFingerprint(reasoningRules)},...packs.map(p=>({id:'pack.'+p.id,version:p.version,sha256:reasoningFingerprint(p)}))].sort((a,b)=>a.id.localeCompare(b.id)));}
export function governanceBase(packs=bundledKnowledgePacks){return {release,catalogSha256:reasoningFingerprint(governanceDependencies(packs))};}
function aliasConflicts(packs){const aliases=new Map();for(const p of packs)for(const e of p.entries)for(const a of [e.label,...e.aliases]){const k=packAlias(a);if(!aliases.has(k))aliases.set(k,new Set());aliases.get(k).add(e.id);}return [...aliases].filter(([,s])=>s.size>1).map(([a,s])=>a+'|'+[...s].sort().join('|')).sort();}
function directConflicts(packs){const by=new Map(),found=[];for(const p of packs)for(const row of p.propositions){const key=[row.subject,row.predicate,row.object].join('|');const other=by.get(key)??[];for(const r of other)if(r.polarity!==row.polarity&&r.validFrom<(row.validUntil??'9999-12-31')&&row.validFrom<(r.validUntil??'9999-12-31'))found.push([r.id,row.id].sort().join('|'));other.push(row);by.set(key,other);}return [...new Set(found)].sort();}
function typedCases(cases,catalog){reasoningList(cases,16,1);const seen=new Set(),targets=new Set();return cases.map(c=>{reasoningFields(c,['id','dataset','subject','predicate','object','polarity','expected']);id(c.id);requireOK(!seen.has(c.id),'duplicate-test-id');seen.add(c.id);requireOK(['public','pack'].includes(c.dataset)&&['is_a','instance_of'].includes(c.predicate)&&['positive','negative'].includes(c.polarity)&&verdicts.includes(c.expected),'typed-test');for(const k of ['subject','object']){text(c[k],120);requireOK(/^[\p{L}\p{N}_. -]{1,120}$/u.test(c[k]),'typed-test-alias');}const key=[c.dataset,packAlias(c.subject),c.predicate,packAlias(c.object),c.polarity].join('|');requireOK(!targets.has(key),'duplicate-test-target');targets.add(key);const r=c.dataset==='pack'?catalog.reason(c.subject,c.predicate,c.object,c.polarity):reasoningByAliases({subject:c.subject,object:c.object,predicateId:c.predicate,polarity:c.polarity,contextId:'public',scope:'default',at:null});const actual=r.proofVerified?(r.proof?.conflictDependent?'conflict':r.status):'unknown';return {id:c.id,expected:c.expected,actual,proofVerified:r.proofVerified===true,match:actual===c.expected&&(!r.proof||r.proofVerified===true)};});}
function learningPayload(p){
 // Strict allowlisted PR16/17 export. Never trust its approval or frequency as
 // authenticated review, and never ingest raw chat or personal evidence fields.
 reasoningFields(p,['schemaVersion','release','kind','diagnostic','example','expectation','observation','affectedModules','evidence','acceptanceTests','risk','priority','source','review']);
 requireOK(p.schemaVersion==='1.0'&&['0.2.5','0.2.6','0.3.0','0.3.1','0.3.2','0.3.3','0.3.4','0.4.0','0.4.1','0.4.2','0.4.3','0.4.4','0.4.5','0.4.6','0.4.7',release].includes(p.release)&&['lexical','knowledge','proposition','language','verification','performance','manual'].includes(p.kind),'learning-schema');
 requireOK(['manual-review','explicit-request','lexical-gap','morphology-gap','semantic-ambiguity','knowledge-gap','proof-conflict','proof-invalid','claim-mismatch','source-invalid','generation-conflict','generation-limit','budget-exhausted','partial-plan','verification-error'].includes(p.diagnostic),'learning-diagnostic');text(p.example,180);reasoningFields(p.expectation,['status','behavior','judgment']);requireOK(p.expectation.status==='hypothesis-unverified'&&['review','supported','refuted'].includes(p.expectation.judgment)&&(p.kind==='proposition'||p.expectation.judgment==='review'),'learning-hypothesis');text(p.expectation.behavior,240);
 reasoningFields(p.observation,['kind','behavior','count','frequencyScope']);requireOK(['session-category-count','manual-no-observation'].includes(p.observation.kind)&&Number.isSafeInteger(p.observation.count)&&p.observation.count>=0&&p.observation.count<=10000&&(p.observation.kind==='manual-no-observation'?p.observation.count===0:p.observation.count>0)&&p.observation.frequencyScope==='session-only; category count, not example frequency','learning-frequency');requireOK(p.observation.behavior===(p.observation.kind==='manual-no-observation'?'사용자가 작성한 가설. 실제 실패가 확인된 것은 아님.':'등록 규칙의 제한 또는 메타인지 진단. 개별 예시 재현은 개발자 확인 필요.'),'learning-observation');
 reasoningList(p.affectedModules,8,1);for(const x of p.affectedModules)requireOK(['core','vocabulary','morphology','semantics','nlg','knowledge','knowledge-packs','logic','composition','meta'].includes(x),'learning-module');requireOK(new Set(p.affectedModules).size===p.affectedModules.length,'learning-module');reasoningFields(p.evidence,['kind','registeredCoverage','registeredJudgment','independentFactCheck']);requireOK(p.evidence.kind==='diagnostic-category-only'&&p.evidence.independentFactCheck===false&&(p.evidence.registeredJudgment===null||verdicts.includes(p.evidence.registeredJudgment)),'learning-evidence');requireOK(['not-checked','registered-lexeme','not-found','registered-concept','ambiguous-alias','inactive-source','registered-proof-supported','registered-proof-refuted','registered-proof-unknown','registered-proof-conflict','no-verified-proof'].includes(p.evidence.registeredCoverage),'learning-coverage');
 reasoningList(p.acceptanceTests,8,1);for(const x of p.acceptanceTests)text(x,240);const k=learningKinds[p.kind];requireOK(same(p.affectedModules,k.modules)&&same(p.acceptanceTests,k.tests)&&p.risk===k.risk&&p.priority===(k.risk==='high'?'high':p.observation.count>=3?'medium-high':'normal'),'learning-risk');reasoningFields(p.source,['title','license','verified']);requireOK(licenses.includes(p.source.license)&&p.source.verified===false,'learning-source');if(p.source.title!==null)text(p.source.title,160);
 reasoningFields(p.review,['required','automaticApply','publicSubmission','userApprovedExport']);requireOK(p.review.required===true&&p.review.automaticApply===false&&p.review.publicSubmission===false&&p.review.userApprovedExport===true,'learning-review');
}
function bodyCheck(b,packs){
 reasoningFields(b,['schemaVersion','id','revision','previousRevision','reviewDate','base','kind','author','reason','source','dependencies','impact','rollback','payload','tests']);requireOK(b.schemaVersion===governanceSchema&&kinds.includes(b.kind),'contribution-schema');id(b.id);date(b.reviewDate);requireOK(Number.isSafeInteger(b.revision)&&b.revision>=1&&b.revision<=8,'revision');if(b.revision===1)requireOK(b.previousRevision===null,'revision-link');else digest(b.previousRevision);
 reasoningFields(b.base,['release','catalogSha256']);requireOK(same(b.base,governanceBase(packs)),'stale-base');actor(b.author);text(b.reason,240);source(b.source);text(b.rollback,240);reasoningList(b.impact,12,1);for(const i of b.impact)text(i,120);
 const deps=governanceDependencies(packs),seen=new Set();reasoningList(b.dependencies,16,1);for(const d of b.dependencies){reasoningFields(d,['id','version','sha256']);id(d.id);digest(d.sha256);requireOK(!seen.has(d.id)&&deps.some(x=>same(d,x)),'dependency-mismatch');seen.add(d.id);}requireOK(seen.has('reasoning-rules')&&seen.has('public-graph'),'dependency-required');for(const p of packs)requireOK(seen.has('pack.'+p.id),'dependency-required');
}
function payloadCheck(b,packs,asOf){const warnings=[],blocks=[];let candidatePacks=packs;let effect=null;
 if(b.kind==='learning'){learningPayload(b.payload);warnings.push('learning-hypothesis-not-reproduced');}
 else if(b.kind==='knowledge-pack'){
  reasoningFields(b.payload,['operation','pack']);requireOK(['add','replace','retire'].includes(b.payload.operation),'pack-operation');const p=b.payload.pack;let old=null;
  if(b.payload.operation==='retire'){reasoningFields(p,['id','version']);id(p.id);version(p.version);old=packs.find(x=>x.id===p.id);requireOK(!!old&&p.version===old.version,'pack-retire-version');candidatePacks=packs.filter(x=>x.id!==p.id);}
  else {requireOK(p&&typeof p==='object','pack-schema');id(p.id);version(p.version);old=packs.find(x=>x.id===p.id);requireOK(b.payload.operation==='add'?!old:!!old&&greater(p.version,old.version),'pack-version-conflict');candidatePacks=[...packs.filter(x=>x.id!==p.id),p].sort((a,b)=>a.id.localeCompare(b.id));}
  const v=validateKnowledgePacks(candidatePacks);requireOK(v.ok,'pack-'+(v.error??'invalid'));if(b.payload.operation!=='retire')safePackStrings(p,old);
  const linked=(b.payload.operation==='retire'?old.sources:p.sources).some(s=>s.url===b.source.url&&s.rights===b.source.license&&s.title===b.source.title);if(!linked)blocks.push('pack-source-declaration-mismatch');
  const before=aliasConflicts(packs),after=aliasConflicts(candidatePacks);if(after.some(x=>!before.includes(x)))blocks.push('new-alias-conflict');
  const directBefore=directConflicts(packs),directAfter=directConflicts(candidatePacks);if(directAfter.some(x=>!directBefore.includes(x)))blocks.push('new-opposing-propositions');
  const priorRows=new Map((old?.propositions??[]).map(x=>[x.id,x]));const changed=b.payload.operation==='retire'?[]:p.propositions.filter(x=>!priorRows.has(x.id)||!same(x,priorRows.get(x.id)));requireOK(changed.length<=32,'pack-change-budget');
  effect={packId:p.id,operation:b.payload.operation,previousVersion:old?.version??null,candidateVersion:b.payload.operation==='retire'?null:p.version,changedPropositions:changed.length,removedPropositions:(old?.propositions??[]).filter(x=>b.payload.operation==='retire'||!p.propositions.some(y=>x.id===y.id)).length,candidateSha256:v.fingerprint};
  warnings.push('external-source-truth-unverified','historical-indirect-conflict-review-required');
  // At the declared review date check all active negative assertions against
  // the candidate graph, plus changed assertions. Direct overlaps are checked
  // over all dates above. Do not claim exhaustive temporal entailment.
  const catalog=createKnowledgeCatalog(candidatePacks,{asOf});const negatives=catalog.snapshot.propositions.filter(x=>x.polarity==='negative');requireOK(negatives.length<=32,'conflict-check-budget');
  const oldCatalog=createKnowledgeCatalog(packs,{asOf});
  for(const n of negatives){const [a,z]=n.typedArguments;const r=catalog.reason(a,n.predicateId,z,'negative'),prev=oldCatalog.reason(a,n.predicateId,z,'negative');if(!r.proofVerified)blocks.push('conflict-check-incomplete');else if((r.status==='conflict'||r.proof?.conflictDependent)&&!(prev.status==='conflict'||prev.proof?.conflictDependent))blocks.push('new-derived-conflict');}
 }else if(b.kind==='rule'){reasoningFields(b.payload,['ruleId','operation','rationale']);requireOK(reasoningRules.some(x=>x.id===b.payload.ruleId)&&['revise','retire'].includes(b.payload.operation),'rule-id-operation');text(b.payload.rationale,240);warnings.push('rule-proposal-not-executable');}
 else {reasoningFields(b.payload,['suite','operation']);requireOK(b.payload.suite==='typed-proof-regression'&&b.payload.operation==='add','benchmark-contract');}
 const catalog=createKnowledgeCatalog(candidatePacks,{asOf});let results=[];
 if(b.kind==='learning'){reasoningList(b.tests,16);if(b.tests.length)results=typedCases(b.tests,catalog);}
 else results=typedCases(b.tests,catalog);
 if(results.some(x=>!x.match))blocks.push('test-expectation-mismatch');
 if(b.source.license==='unverified'||b.source.license==='other-review'||b.source.url===null)warnings.push('source-rights-review-required');
 return {blocks:[...new Set(blocks)].sort(),warnings:[...new Set(warnings)].sort(),tests:results,effect};
}
function reviewCheck(events,b,bodySha){reasoningList(events,32);let prev=null;const latest=new Map();let appealed=false;
 for(const e of events){reasoningFields(e,['event','sha256']);digest(e.sha256);const x=e.event;reasoningFields(x,['sequence','previous','bodySha256','reviewer','decision','note','checks']);requireOK(x.sequence===latestSequence(events,e)&&x.previous===prev&&x.bodySha256===bodySha&&reasoningFingerprint(x)===e.sha256,'review-chain');actor(x.reviewer);requireOK(decisions.includes(x.decision),'review-decision');text(x.note,240);reasoningList(x.checks,5);requireOK(new Set(x.checks).size===x.checks.length&&x.checks.every(c=>approvals.includes(c)),'review-checks');
  const old=latest.get(x.reviewer.id);requireOK(!old||old.reviewer.role===x.reviewer.role,'reviewer-role-change');
  if(x.decision==='appeal'){requireOK(x.reviewer.id===b.author.id&&x.reviewer.role===b.author.role&&[...latest.values()].some(y=>['reject','request-changes'].includes(y.decision))&&!x.checks.length,'appeal-contract');appealed=true;}
  else {requireOK(x.reviewer.id!==b.author.id,'self-review');if(x.decision==='approve')requireOK(x.reviewer.role==='human'&&approvals.every(c=>x.checks.includes(c)),'human-approval-required');else requireOK(!x.checks.length,'review-check-scope');if(x.decision==='withdraw')requireOK(!!old&&old.decision!=='withdraw','withdraw-contract');latest.set(x.reviewer.id,x);}
  prev=e.sha256;
 }
 const votes=[...latest.values()];return {approvals:votes.filter(x=>x.decision==='approve').length,recommendations:votes.filter(x=>x.decision==='recommend').length,objections:votes.filter(x=>['reject','request-changes'].includes(x.decision)).length,appealed,events:events.length,head:prev};
}
function latestSequence(events,event){return events.indexOf(event)+1;}
export function sealContribution(body){const b=copy(body);return {body:b,bodySha256:reasoningFingerprint(b),reviews:[]};}
export function createLearningContribution(pkg,{id:contributionId,author,reason,source:declaredSource,impact=['Learning proposal review only'],rollback='Discard the proposal without applying changes',tests=[],reviewDate=new Date().toISOString().slice(0,10)}={}){return sealContribution({schemaVersion:governanceSchema,id:contributionId,revision:1,previousRevision:null,reviewDate,base:governanceBase(),kind:'learning',author,reason,source:declaredSource,dependencies:governanceDependencies(),impact,rollback,payload:pkg,tests});}
export function evaluateContribution(raw,{packs=bundledKnowledgePacks,asOf=null}={}){
 try{if(asOf!==null)date(asOf);const bundle=copy(raw);reasoningFields(bundle,['revisions']);reasoningList(bundle.revisions,8,1);let previous=null,summary=null;
 for(const [i,e] of bundle.revisions.entries()){reasoningFields(e,['body','bodySha256','reviews']);digest(e.bodySha256);requireOK(reasoningFingerprint(e.body)===e.bodySha256,'body-digest');const b=e.body;bodyCheck(b,packs);requireOK(b.revision===i+1&&(!previous?b.previousRevision===null:b.previousRevision===reasoningFingerprint(previous)&&b.id===previous.body.id&&b.kind===previous.body.kind&&same(b.author,previous.body.author)),'revision-chain');if(i===bundle.revisions.length-1&&asOf!==null)requireOK(asOf===b.reviewDate,'review-date-mismatch');const checked=payloadCheck(b,packs,b.reviewDate),votes=reviewCheck(e.reviews,b,e.bodySha256);const status=checked.blocks.length?'blocked':votes.objections?(votes.appealed?'appealed':'changes-required'):votes.approvals>=2?'review-ready':'human-review-required';summary={asOf:b.reviewDate,id:b.id,revision:b.revision,kind:b.kind,bodySha256:e.bodySha256,status,...checked,reviews:votes};previous=e;}
 return {ok:true,...summary,revisionCount:bundle.revisions.length,authenticated:false,externalSourceVerified:false,automaticApply:false,mergeAuthorized:false};
 }catch(e){const message=String(e?.message??'invalid');return {ok:false,error:/^[a-z0-9-]{1,120}$/.test(message)?message:'invalid-contribution',authenticated:false,automaticApply:false,mergeAuthorized:false};}
}
export function appendGovernanceReview(raw,reviewer,decision,note,checks=[],options={}){const before=evaluateContribution(raw,options);if(!before.ok)return {ok:false,report:before};try{const bundle=copy(raw),current=bundle.revisions.at(-1),event={sequence:current.reviews.length+1,previous:current.reviews.at(-1)?.sha256??null,bodySha256:current.bodySha256,reviewer,decision,note,checks};current.reviews.push({event,sha256:reasoningFingerprint(event)});const report=evaluateContribution(bundle,options);return report.ok?{ok:true,bundle,report}:{ok:false,report};}catch{return {ok:false,report:{ok:false,error:'review-invalid'}};}}
// A portfolio never applies changes or counts repeated copies as votes. A second
// contribution aimed at the same normalized target is explicitly held for review.
export function evaluatePortfolio(raw,options={}){
 try{const p=copy(raw);reasoningFields(p,['cases']);reasoningList(p.cases,16,1);const reports=p.cases.map(c=>evaluateContribution(c,options));requireOK(reports.every(r=>r.ok),'portfolio-invalid-case');
 const targets=new Map(),issues=[];const add=(key,index,fingerprint)=>{const old=targets.get(key);if(old&&old.index!==index)issues.push({code:old.fingerprint===fingerprint?'duplicate-target':'conflicting-target',cases:[old.index,index]});else if(!old)targets.set(key,{index,fingerprint});};
 p.cases.forEach((c,i)=>{const e=c.revisions.at(-1),b=e.body;add('id|'+b.id,i,e.bodySha256);if(b.kind==='knowledge-pack')add('pack|'+b.payload.pack.id,i,reasoningFingerprint(b.payload));if(b.kind==='rule')add('rule|'+b.payload.ruleId,i,reasoningFingerprint(b.payload));if(b.kind==='learning')add('learning|'+b.payload.kind+'|'+b.payload.example.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').replace(/[?？.!！。]+$/u,'').trim(),i,reasoningFingerprint(b.payload.expectation));for(const t of b.tests)add('test|'+t.dataset+'|'+packAlias(t.subject)+'|'+t.predicate+'|'+packAlias(t.object)+'|'+t.polarity,i,t.expected);});
 const packs=options.packs??bundledKnowledgePacks,staged=new Map(packs.map(x=>[x.id,x]));const packChanges=p.cases.map(c=>c.revisions.at(-1).body).filter(b=>b.kind==='knowledge-pack');
 if(packChanges.length&&new Set(packChanges.map(b=>b.payload.pack.id)).size===packChanges.length){for(const b of packChanges){if(b.payload.operation==='retire')staged.delete(b.payload.pack.id);else staged.set(b.payload.pack.id,b.payload.pack);}const combined=[...staged.values()];const v=validateKnowledgePacks(combined);if(!v.ok)issues.push({code:'combined-pack-schema-or-dependency'});else{if(aliasConflicts(combined).some(x=>!aliasConflicts(packs).includes(x)))issues.push({code:'combined-alias-conflict'});if(directConflicts(combined).some(x=>!directConflicts(packs).includes(x)))issues.push({code:'combined-opposing-propositions'});}}
 return {ok:true,status:issues.length?'portfolio-conflict':reports.some(r=>r.status==='blocked')?'portfolio-blocked':'separate-review-required',reports,issues,authenticated:false,automaticApply:false,mergeAuthorized:false};
 }catch{return {ok:false,error:'invalid-portfolio',authenticated:false,automaticApply:false,mergeAuthorized:false};}
}
export function parseGovernanceJson(raw){try{requireOK(typeof raw==='string'&&new TextEncoder().encode(raw).length<=1000000,'input-size');return {ok:true,value:copy(JSON.parse(raw))};}catch{return {ok:false,error:'invalid-json-or-size'};}}
