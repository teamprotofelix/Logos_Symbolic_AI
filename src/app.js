import {nativePin} from './lexicon/pin.js';
import {loadNative,clearNativeCache} from './lexicon/loader.js';
import {lexicalPredicateCandidates,morphologyToken} from './modules/korean-morphology.js';
import {buildIdentity} from './identity.js';
import {Engine} from './core/engine.js';
import {ExtendedLexicon,lexicalPackPin} from './lexicon/extended.js';
import {entries,modules,relations,release} from './modules/registry.js';
import {vocabularyCount,vocabularySearch,vocabularyDefinitionCount} from './modules/korean-vocabulary.js';
import {morphologyLines,morphologyStats} from './modules/korean-morphology.js';
import {semanticLines,semanticStats} from './modules/korean-semantics.js';
import {initRobot} from './ui/robot.js';
import {initTheme} from './ui/theme.js';
import {initNlgUI} from './ui/nlg-lab.js';
import {EpisodeStore} from './memory/store.js';
import {createBrowserAdapter} from './memory/adapter.js';
import {EPISODE_KEY} from './memory/schema.js';
import {initMemoryUI} from './ui/memory-lab.js';
import {initReasoningUI} from './ui/reasoning-lab.js';
import {initQueryPlanUI} from './ui/query-plan-lab.js';
import {currentQueryReport} from './modules/compositional-reasoning.js';
import {currentKnowledgeCatalog} from './knowledge/catalog.js';
import {initKnowledgePanel} from './ui/knowledge-panel.js';
import {initContextPanel} from './ui/context-panel.js';
import {initMetaPanel} from './ui/meta-panel.js';
import {initLearningPanel} from './ui/learning-panel.js';
import {initPerformancePanel} from './ui/performance-panel.js';
import {initExperimentLab} from './ui/experiment-lab.js';
import {initHypothesisLab} from './ui/hypothesis-lab.js';
import {initGovernancePanel} from './ui/governance-panel.js';
import {initEvaluationPanel} from './ui/evaluation-panel.js';
import {initInteractionPanel} from './ui/interaction-panel.js';
import {initMultilingualLab} from './ui/multilingual-lab.js';
import {initResearchLab} from './ui/research-lab.js';
let nlgUi=null,memoryUi=null,reasoningUi=null,queryPlanUi=null,knowledgeUi=null,contextUi=null,metaUi=null,learningUi=null,governanceUi=null,hypothesisUi=null,experimentUi=null,performanceUi=null,multilingualUi=null,interactionUi=null,researchUi=null;
const episodeStore=new EpisodeStore(createBrowserAdapter());
const $=id=>document.getElementById(id),el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const prefix='logos01.v1.';let storageOK=true;function read(key,fallback){try{const d=localStorage.getItem(prefix+key);return d?JSON.parse(d):fallback;}catch{storageOK=false;return fallback;}}function save(key,v){try{localStorage.setItem(prefix+key,JSON.stringify(v));return true;}catch{storageOK=false;return false;}}
initTheme($('themeMode'),document.documentElement,read,save,window.matchMedia('(prefers-color-scheme: dark)'));
let legacyStamp=null,legacyValid=true,safe=Object.create(null);
try{legacyStamp=localStorage.getItem(prefix+'memory');const raw=legacyStamp===null?{}:JSON.parse(legacyStamp);if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>50)throw Error('invalid-memory');for(const [k,v] of Object.entries(raw)){if(!k||k.length>40||typeof v!=='string'||v.length>300||['__proto__','constructor','prototype'].includes(k))throw Error('invalid-memory');safe[k]=v;}}catch{legacyValid=false;storageOK=false;}
async function saveLegacy(value){try{if(!legacyValid)throw Error('legacy-storage-invalid');const write=()=>{if(localStorage.getItem(prefix+'memory')!==legacyStamp)throw Error('legacy-stale');const raw=JSON.stringify(value);localStorage.setItem(prefix+'memory',raw);legacyStamp=raw;};if(navigator.locks?.request)await navigator.locks.request(prefix+'memory',write);else write();return true;}catch{storageOK=false;return false;}}
const languagePack=new ExtendedLexicon();
let rp=read('proposals',[]),proposals=Array.isArray(rp)?rp.filter(p=>p&&typeof p.question==='string'&&p.question.length<=1200&&typeof p.id==='string').slice(0,100):[],engine=new Engine(safe,{store:episodeStore,lexicon:languagePack}),chat=[],generation=0,chatTimer,toastTimer,stateTimer;const welcome=$('welcome'),robot=(()=>{try{return initRobot($('robot'),$('fallback'));}catch{$('fallback').hidden=false;return {setState(){},reset(){},toggle(){return false;},motion:false};}})();$('motion').setAttribute('aria-pressed',String(!!robot.motion));$('motion').textContent=robot.motion?'Ⅱ':'▶';$('conceptCount').textContent=entries.length+currentKnowledgeCatalog().list.length;$('relationCount').textContent=relations.length+currentKnowledgeCatalog().snapshot.propositions.length;$('moduleCount').textContent=modules.length;$('vocabSummary').textContent=`${vocabularyCount.toLocaleString('ko-KR')}개 표제어 · 뜻풀이 ${vocabularyDefinitionCount}개 · 최대 30개 표시`;
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2600);}function updateMemory(){$('memoryStatus').textContent=`${Object.keys(engine.ctx.memory).length}개 기억 · ${storageOK?'이 브라우저 전용':'저장소 사용 불가 · 세션 전용'}`;}function setState(s,t){clearTimeout(stateTimer);robot.setState(s);$('robotState').textContent=t;}
function showTab(n){for(const x of ['trace','modules','growth','memory','reasoning','plan','knowledgePack','context','meta','learning','governance','hypothesis','experiment','performance','multilingual','interaction','research']){$(x).hidden=x!==n;$('tab-'+x).setAttribute('aria-selected',String(x===n));}
 const button=$('tab-'+n),bar=button.parentElement;
 const offset=button.getBoundingClientRect().left-bar.getBoundingClientRect().left;
 if(offset<0||offset+button.offsetWidth>bar.clientWidth)bar.scrollLeft+=offset-(bar.clientWidth-button.offsetWidth)/2;
}for(const x of ['trace','modules','growth','memory','reasoning','plan','knowledgePack','context','meta','learning','governance','hypothesis','experiment','performance','multilingual','interaction','research'])$('tab-'+x).addEventListener('click',()=>{showTab(x);if(x==='memory')memoryUi?.render();if(x==='knowledgePack')knowledgeUi?.refresh();if(x==='context')contextUi?.render();if(x==='learning')learningUi?.render();if(x==='experiment')experimentUi?.refresh();if(x==='interaction')interactionUi?.render();if(x==='research')researchUi?.render();});
function renderSemantics(frame) {
 const list=$('semanticList');
 list.replaceChildren();
 for (const line of frame ? semanticLines(frame) : ['입력을 기다리는 중']) list.append(el('li','',line));
 const panel=$('semanticJsonPanel');
 panel.hidden=!frame;
 if (!frame) panel.open=false;
 $('semanticJson').value=frame ? JSON.stringify(frame,null,2) : '';
}
$('copySemantics').addEventListener('click',async()=>{
 const field=$('semanticJson');
 if (!field.value) return;
 try {
  await navigator.clipboard.writeText(field.value);
  toast('의미 프레임 JSON을 복사했습니다.');
 } catch {
  field.focus();
  field.select();
  toast('선택한 JSON을 기기의 복사 기능으로 복사할 수 있습니다.');
 }
});
function trace(r){interactionUi?.render();multilingualUi?.render(r?.language??null);contextUi?.render();const stalePlan=queryPlanUi?.render(r)===false;metaUi?.render(r?.metaAudit,stalePlan);if(stalePlan)r={...r,queryPlan:null,confidence:'unknown',rule:'composition.stale',trace:['기록 또는 범위가 변경되었습니다. 이전 근거를 다시 조회하세요.']};reasoningUi?.render(r?.reasoning);knowledgeUi?.renderTrace(r);nlgUi?.render(r?.generation);renderSemantics(r?.semantics);const area=$('morphList');area.replaceChildren();const lines=r?.morphology?morphologyLines(r.morphology):[];for(const line of lines)area.append(el('li','',line));if(!lines.length)area.append(el('li','','분석 후보 없음')); const labels={derived:'DERIVED',curated:'CURATED',rule:'RULE MATCH',unknown:'UNKNOWN'};$('traceStatus').textContent=r?labels[r.confidence]||'RESULT':'READY';$('ruleId').textContent=r?.rule||'—';$('sourceId').textContent=r?(modules.find(m=>m.id===r.module)?.source||'src/core/engine.js'):'—';$('traceList').replaceChildren();for(const s of r?(r.trace.length?r.trace:['등록된 대화 규칙']):['입력을 기다리는 중'])$('traceList').append(el('li','',s));const languageTrace=$('languageTrace');languageTrace.textContent=r?.languageConversation?JSON.stringify(r.languageConversation,null,2):r?.lexicalEvidence?JSON.stringify(r.lexicalEvidence,null,2):'확장 언어 근거 없음';}
function renderKnowledge(q=''){const root=$('knowledgeList');root.replaceChildren();for(const e of entries.filter(e=>[e.title,...e.aliases,e.category].some(v=>v.toLowerCase().includes(q.toLowerCase())))){const b=el('button','',e.title);b.addEventListener('click',()=>submit(e.aliases[0]));root.append(b);}if(!root.children.length)root.append(el('p','micro','검색 결과 없음'));}for(const m of modules){const e=el('div','module-card');e.append(el('strong','',m.name),el('small','',`${m.description} · v${m.version}`),el('code','',m.source));$('moduleList').append(e);}renderKnowledge();$('searchKnowledge').addEventListener('input',e=>renderKnowledge(e.target.value));
const tabs=Array.from(document.querySelectorAll('.tabs button'));
tabs.forEach((button,i)=>button.addEventListener('keydown',e=>{
 const next={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key];
 if(!Number.isInteger(next))return;
 e.preventDefault();
 const target=tabs[(next+tabs.length)%tabs.length];
 target.focus();target.click();
}));
function renderVocabulary(){
 const q=$('searchVocab').value.normalize('NFC').trim();
 const root=$('vocabList'),mode=$('lookupMode').value,source=$('lookupSource').value;
 root.replaceChildren();
 if(!q){root.append(el('p','micro','단어 또는 검색할 내용을 입력하세요.'));return;}
 const add=(label,input)=>{
  const b=el('button','',label);
  b.addEventListener('click',()=>submit(input));
  root.append(b);
 };
 if(mode==='learning'){
  for(const e of vocabularySearch(q,30))add(e.word+' · '+e.pos+' · '+e.level,'단어: '+e.word);
  if(!root.childElementCount)root.append(el('p','micro','일치하는 학습 어휘 없음'));
  return;
 }
 const combined=mode==='all'&&!source;
 let words;
 if(mode==='lemma'){
  const candidates=[...morphologyToken(q).candidates,...lexicalPredicateCandidates(q,languagePack)];
  words=[...new Set(candidates.map(c=>c.lemma))].filter(w=>w&&languagePack.search(w,'exact',source).length);
 }else if(combined||mode==='prefix'&&!source){
  words=languagePack.prefix(q,30);
  if(combined&&!words.length)words=languagePack.fuzzy(q).map(x=>x.word);
 }else if(mode==='exact'&&!source)words=languagePack.lookup(q)?[q]:[];
 else words=languagePack.search(q,mode==='all'?'prefix':mode,source);
 for(const w of words.slice(0,30))add('사전 · '+w,'사전: '+w);
 if(combined&&words.length<30)for(const e of vocabularySearch(q,30-words.length))add(e.word+' · '+e.pos+' · '+e.level,'단어: '+e.word);
 if(!root.childElementCount)root.append(el('p','micro','일치하는 표제어 없음'));
}
let lexicalTimer;
$('searchVocab').addEventListener('input',()=>{
 clearTimeout(lexicalTimer);lexicalTimer=setTimeout(renderVocabulary,90);
});
for(const id of ['lookupMode','lookupSource'])$(id).addEventListener('change',()=>{$('lookupSource').disabled=$('lookupMode').value==='learning';renderVocabulary();});
let loadTicket=0,controller,lastTier;
function packStatus(message){
 const s=engine.lexicon.stats();
 if(lastTier!==s.tier){
  if(lastTier){
   const state=engine.ctx.dialogueState.conversation;
   state.invalidateLexicalEvidence();
  }
  lastTier=s.tier;
 }
 const label={core:'기본팩 활성',native:'기본팩 활성 + LOGOS 자동팩',full:'로컬 전체팩 활성'}[s.tier];
 for(const [id,count] of [['vocabCount',s.recognition],['headwords',s.definitionHeadwords],['senses',s.senses]])$(id).textContent=count.toLocaleString('ko-KR');
 $('tier').textContent=label+' · '+message;
 $('lexicalStatus').textContent=label+' · '+message+' · 의미 '+s.senses.toLocaleString('ko-KR')+' · 학습 순위 '+s.rankHeadwords.toLocaleString('ko-KR')+(s.active?' · SHA-256 확인 '+s.sha256:'');
 $('languageInfo').textContent='GENESIS '+release+' · 소스 '+buildIdentity.commit+' · 빌드 '+buildIdentity.date+' · 데이터 '+(s.tier==='native'?nativePin.version:lexicalPackPin.version)+' · '+label+' · 국립국어원'+(s.tier==='native'?' + LOGOS MIT · '+nativePin.senses+'개 의미':'')+' · '+message;
 renderVocabulary();
}
async function startLanguage(){
 if(location.protocol==='file:'||!globalThis.crypto?.subtle){packStatus('자동팩은 HTTPS 또는 localhost에서 이용 가능');return;}
 const ticket=++loadTicket;
 controller?.abort();
 controller=new AbortController();
 const current=controller;
 const timer=setTimeout(()=>current.abort(),15000);
 const show=msg=>{if(ticket===loadTicket)packStatus(msg);};
 show('자동팩 준비 중');
 try{show(await loadNative(languagePack,show,current.signal));}
 catch{show('자동팩 로드 실패 · 현재 팩 유지');}
 finally{clearTimeout(timer);}
}
$('reloadNative').onclick=startLanguage;
$('resetNative').onclick=async()=>{
 controller?.abort();
 const ticket=++loadTicket;
 languagePack.cancelPending();
 try{await clearNativeCache();if(ticket===loadTicket)packStatus('캐시 초기화 완료');}
 catch{if(ticket===loadTicket)packStatus('캐시 사용 불가');}
};
$('lexicalFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;controller?.abort();const ticket=++loadTicket;languagePack.cancelPending();try{if(file.size!==lexicalPackPin.bytes)throw Error('size');const bytes=await file.arrayBuffer();if(ticket!==loadTicket)return;await languagePack.install(bytes);if(ticket!==loadTicket)return;packStatus('검증된 로컬 확장팩 활성');}catch{if(ticket===loadTicket)packStatus('팩 설치 실패 · 기존 활성팩 유지');}finally{if(ticket===loadTicket)e.target.value='';}});
$('lexicalRemove').addEventListener('click',()=>{loadTicket++;languagePack.clear();controller?.abort();$('lexicalFile').value='';packStatus('전체팩 제거 · 기본팩 유지');});
packStatus('준비 완료');
function updateProposals(){const root=$('proposalList');root.replaceChildren();$('proposalCount').textContent=proposals.length;if(!proposals.length)root.append(el('p','micro','아직 저장된 제안이 없습니다.'));for(const p of [...proposals].reverse()){const e=el('div','proposal');e.append(el('div','',p.question));const b=el('button','','삭제');b.addEventListener('click',()=>{proposals=proposals.filter(x=>x.id!==p.id);const ok=save('proposals',proposals);updateProposals();if(!ok)toast('저장소 오류 · 세션에서만 삭제');});e.append(b);root.append(e);}}
const chatForm = $('chatForm');
const question = $('question');
const sendButton = chatForm.querySelector('button[type=submit]');
const messages = $('messages');
const timeChat = new URLSearchParams(location.search).get('chatTiming') === '1';

function setChatBusy(busy) {
 chatForm.setAttribute('aria-busy', String(busy));
 sendButton.disabled = busy;
 $('responseLanguage').disabled = busy;
}

function appendMessage(role, text, r, ticket) {
 welcome.remove();
 const msg = el('article', 'msg '+role);
 msg.dataset.chatRequest = String(ticket);
 const meta = el('div', 'msg-meta');
 if (role === 'ai') meta.append(el('span', 'msg-icon', '◈'));
 meta.append(el('span', '', role === 'ai' ? 'LOGOS-01 / '+(r?.confidence || 'rule').toUpperCase() : 'YOU'));
 msg.append(meta, el('div', 'bubble', text));
 if (r?.trace) {
  const tools = el('div', 'msg-tools');
  const b = el('button', '', '추론 근거');
  b.addEventListener('click', () => { trace(r); showTab('trace'); });
  tools.append(b);
  for (const title of r.related || []) {
   const c = el('button', '', title+' ↗');
   c.addEventListener('click', () => submit(entries.find(e => e.title === title)?.aliases[0] || title));
   tools.append(c);
  }
  if (r.learningHint || (r.unknown && r.proposal)) {
   const c = el('button', '', '+ 학습 제안 검토');
   c.addEventListener('click', () => { learningUi?.open(r.learningHint?.groupId); showTab('learning'); });
   tools.append(c);
  }
  if(r.interaction){const p=engine.interaction.view().pending;if(p?.id===r.interaction.interactionId){for(const choice of p.choices){const c=el('button','',r.interaction.responseLanguage==='en'?choice.en:choice.ko);c.type='button';c.addEventListener('click',()=>{if(engine.interaction.isPending(p.id))submit((r.interaction.responseLanguage==='en'?'interaction select: ':'상호작용 선택: ')+p.id+' | '+choice.value);else toast('만료되거나 사용된 선택입니다.');});tools.append(c);}if(!p.choices.length){const field=el('input');field.type='text';field.maxLength=120;field.setAttribute('aria-label','상호작용 확인 답변');const submitAnswer=el('button','','확인 답변 전송');submitAnswer.type='button';submitAnswer.addEventListener('click',()=>{if(engine.interaction.isPending(p.id)&&field.value.trim())submit((r.interaction.responseLanguage==='en'?'interaction answer: ':'상호작용 답변: ')+p.id+' | '+field.value.trim());else toast('유효한 요청과 답변이 필요합니다.');});tools.append(field,submitAnswer);}}const c=el('button','','상호작용 근거');c.type='button';c.addEventListener('click',()=>{interactionUi?.render(r.interaction);showTab('interaction');});tools.append(c);}
  msg.append(tools);
 }
 messages.append(msg);
}

function submit(raw, fromForm = false) {
 const input = String(raw).trim();
 if (!input || input.length > 1200 || sendButton.disabled) return;
 const ticket = ++generation;
 const active = engine;
 const mark = timeChat ? stage => performance.mark(`logos-chat:${ticket}:${stage}`) : undefined;
 mark?.('accepted');
 setChatBusy(true);
 try {
  // A pending write can acquire its lock before deferred inference runs.
  const invalidatesApproval = !/^기억\s*(?:승인|취소)\s*[:：]/u.test(input);
  if (invalidatesApproval) active.episodes.invalidate();
  const receivedAt = new Date();
  if (fromForm || !question.value.trim()) question.value = '';
  appendMessage('user', input, null, ticket);
  messages.scrollTop = messages.scrollHeight;
  chat.push({role:'user', text:input});
  if (invalidatesApproval) memoryUi?.render();
  const metadata = {
   referenceInstant:receivedAt.toISOString(),
   timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,
   outputLanguage:$('responseLanguage').value,
   mark
  };
  setState('thinking', 'PROCESSING · 규칙 선택');
  // Defer inference to let the input event finish and keep reset able to cancel queued work.
  chatTimer = setTimeout(() => finishChat(input, active, ticket, metadata), 0);
 } catch {
  try {
   recoverChat(input, ticket, mark, false);
  } finally {
   completeChat(mark);
  }
 }
}

async function finishChat(input, active, ticket, metadata) {
 if (ticket !== generation) return;
 const {mark} = metadata;
 const current = () => ticket === generation;
 let rendered = false;
 try {
  mark?.('start');
  const before = JSON.stringify(active.ctx.memory);
  const r = await active.respondAsync(input, metadata);
  mark?.('engine-end');
  if (!current()) return;
  if (r.rule === 'episode.committed') queryPlanUi?.invalidatePersonal();
  if (before !== JSON.stringify(active.ctx.memory)) {
   const ok = await saveLegacy(active.ctx.memory);
   if (!ok) r.text += '\n저장소 오류 또는 다른 탭 변경 · 현재 세션에서만 기억합니다.';
  } else if (r.rule === 'memory.set') {
   let persisted = false;
   try {
    persisted = legacyValid && localStorage.getItem(prefix+'memory') === legacyStamp &&
     JSON.stringify(JSON.parse(legacyStamp ?? '{}')) === before;
   } catch {}
   if (!persisted) r.text += '\n지속 저장을 확인하지 못했습니다 · 현재 세션 전용';
  }
  if (!current()) return;
  if (r.queryPlan && !currentQueryReport(active.episodes, r.queryPlan)) {
   r.text = '개인 기록 또는 계획 범위가 변경되어 이전 답변을 표시하지 않습니다. 다시 조회해 주세요.';
   r.confidence = 'unknown';
   r.unknown = true;
   r.rule = 'composition.stale';
   r.trace = ['stale-plan-context'];
   r.queryPlan = null;
   r.metaAudit = null;
   active.ctx.lastResult = null;
  }
  appendMessage('ai', r.text, r, ticket);
  rendered = true;
  mark?.('message-inserted');
  // Conversation export retains visible text and omits private plan payloads.
  const {queryPlan,contextEvidence,metaAudit,learningHint,interaction,...exportable} = r;
  if (queryPlan?.plan.context.memory) exportable.trace = ['개인 복합 질의 상세 근거는 내보내지 않습니다.'];
  chat.push({role:'assistant', ...exportable});
  trace(r);
  learningUi?.render();
  showTab(r.memoryPreview ? 'memory' : r.module === 'interaction' ? 'interaction' : r.module === 'context' ? 'context' : r.module === 'meta' ? 'meta' : 'trace');
  memoryUi?.render();
  updateMemory();
  setState(r.unknown ? 'unknown' : 'speaking', r.interaction?.action==='CLARIFY'||r.interaction?.action==='SUGGEST'&&engine.interaction.view().pending?'AWAITING INPUT · 추가 정보 필요':r.unknown ? 'KNOWLEDGE GAP · 학습 필요' : 'RESPONSE READY · 응답 완료');
  stateTimer = setTimeout(() => setState('idle', 'STANDBY · 입력 대기'), 2300);
 } catch {
  if (current()) recoverChat(input, ticket, mark, rendered);
 } finally {
  if (current()) completeChat(mark);
 }
}

function recoverChat(input, ticket, mark, rendered) {
 mark?.('error');
 if (!rendered) {
  const text = '응답을 완료하지 못했습니다. 질문을 다시 보내 주세요.';
  appendMessage('ai', text, {confidence:'unknown'}, ticket);
  chat.push({role:'assistant', text, confidence:'unknown'});
  // Keep any newer draft the user typed while the conversation was busy.
  if (!question.value) question.value = input;
 } else {
  toast('응답의 상세 화면을 갱신하지 못했습니다.');
 }
 setState('idle', 'STANDBY · 입력 대기');
}

function completeChat(mark) {
 setChatBusy(false);
 mark?.('dom-end');
 messages.scrollTop = messages.scrollHeight;
 if (document.activeElement === sendButton || document.activeElement === document.body) {
  question.focus({preventScroll:true});
 }
}

chatForm.addEventListener('submit', event => {
 event.preventDefault();
 submit(question.value, true);
});
question.addEventListener('keydown', event => {
 if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
  event.preventDefault();
  chatForm.requestSubmit(sendButton);
 }
});
$('prompts').addEventListener('click', event => {
 const button = event.target.closest('button[data-prompt]');
 if (button) submit(button.dataset.prompt);
});
$('newChat').addEventListener('click', () => {
 generation++;
 clearTimeout(chatTimer);
 engine.episodes.reset();
 engine = new Engine(engine.ctx.memory, {store:episodeStore,lexicon:languagePack});
 learningUi?.reset();
 governanceUi?.reset();
 hypothesisUi?.reset();
 experimentUi?.reset();
 performanceUi?.reset();
 multilingualUi?.reset();
 interactionUi?.reset();
  researchUi?.reset();
 memoryUi?.reset();
 chat = [];
 messages.replaceChildren(welcome);
 question.value = '';
 trace(null);
 nlgUi?.reset();
 reasoningUi?.reset();
 queryPlanUi?.reset();
 knowledgeUi?.reset();
 showTab('trace');
 setState('idle', 'STANDBY · 입력 대기');
 setChatBusy(false);
 toast('새 대화 · 명시적 기억은 유지됩니다.');
});
function download(name,data,compact=false){const blob=new Blob([JSON.stringify(data,null,compact?0:2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}$('exportChat').addEventListener('click',()=>download('logos-conversation.json',{schema:1,release,messages:chat}));$('exportProposals').addEventListener('click',()=>{learningUi?.render();showTab('learning');});$('clearMemory').addEventListener('click',async()=>{if(!confirm('이 브라우저의 이름·키값 기억만 지울까요? 사건 기억은 유지됩니다.'))return;engine.episodes.invalidate();engine.ctx.memory=Object.create(null);const ok=await saveLegacy({});memoryUi?.render();updateMemory();toast(ok?'로컬 기억 초기화 완료':'세션 기억 초기화 · 저장소 접근 오류');});$('clearProposals').addEventListener('click',()=>{if(!confirm('저장된 학습 제안을 모두 지울까요?'))return;proposals=[];const ok=save('proposals',[]);updateProposals();toast(ok?'학습 제안 초기화 완료':'세션 제안 초기화 · 저장소 접근 오류');});$('resetRobot').addEventListener('click',()=>robot.reset());$('motion').addEventListener('click',()=>{const on=robot.toggle();$('motion').textContent=on?'Ⅱ':'▶';$('motion').setAttribute('aria-pressed',String(on));});$('info').addEventListener('click',()=>$('about').showModal());$('closeInfo').addEventListener('click',()=>$('about').close());updateMemory();updateProposals();

const ms=morphologyStats();$('morphStats').textContent=`${ms.lemmas.toLocaleString('ko-KR')}개 용언 기본형 · ${ms.surfaces.toLocaleString('ko-KR')}개 활용 표면형 후보`;

multilingualUi=initMultilingualLab($('multilingual'));
interactionUi=initInteractionPanel($('interaction'),()=>engine.interaction.view());interactionUi.render();
const semanticMetrics=semanticStats();
const buildMetrics=/* BUILD_TEST_METRICS */ {testCount:null};
initEvaluationPanel($('evaluationPanel'),release);
contextUi=initContextPanel($('context'),()=>engine.contextView(),submit);contextUi.render();
metaUi=initMetaPanel($('meta'));
learningUi=initLearningPanel($('learning'),()=>engine.learning,(name,text,mime)=>{const url=URL.createObjectURL(new Blob([text],{type:mime})),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);},toast);
governanceUi=initGovernancePanel($('governance'),(name,text,mime)=>{const url=URL.createObjectURL(new Blob([text],{type:mime})),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
knowledgeUi=initKnowledgePanel($('knowledgePack'),$('trace'),$('languageStats'),submit);
const languageMetrics=[
 ['한국어 표제어',vocabularyCount],['용언 기본형',ms.lemmas],['활용 표면형 후보',ms.surfaces],
 ['의미 역할 유형',semanticMetrics.roles],['술어 프레임',semanticMetrics.frames],
 ['의미 분석 규칙',semanticMetrics.rules],['지원 문장 유형',semanticMetrics.sentenceTypes],
 ['자동 테스트',buildMetrics.testCount]
];
for (const [label,count] of languageMetrics) {
 if (count!==null) $('languageStats').append(el('li','',`${label} · ${count.toLocaleString('ko-KR')}개`));
}

nlgUi=initNlgUI($('trace'),$('languageStats'),toast);

reasoningUi=initReasoningUI($('reasoning'),$('trace'),$('languageStats'));
memoryUi=initMemoryUI($('memory'),()=>engine,()=>{queryPlanUi?.invalidatePersonal();updateMemory();if(!engine.ctx.lastResult)trace(null);},download);memoryUi.render();
queryPlanUi=initQueryPlanUI($('plan'),$('trace'),()=>engine,()=>{engine.episodes.invalidate();memoryUi?.render();});
window.addEventListener('storage',e=>{if(e.key===EPISODE_KEY||e.key===null){memoryUi.externalChange();queryPlanUi?.invalidatePersonal();}});
$('trace').addEventListener('input',e=>{if(e.target.closest('.nlg-section')){engine.episodes.invalidate();memoryUi.render();}});
$('trace').addEventListener('click',e=>{if(e.target.closest('.nlg-section button')){engine.episodes.invalidate();memoryUi.render();}});

hypothesisUi=initHypothesisLab($('hypothesis'),(name,text,mime)=>{const url=URL.createObjectURL(new Blob([text],{type:mime})),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);},draft=>{learningUi.open('manual');$('learningKind').value='knowledge';$('learningExample').value=draft.example;$('learningExpected').value=draft.expected;showTab('learning');},()=>showTab('governance'),undefined,id=>{experimentUi?.openHypothesis(id);showTab('experiment');});
experimentUi=initExperimentLab($('experiment'),download,id=>hypothesisUi?.researchLink(id));

performanceUi=initPerformancePanel($('performance'),download);
researchUi=initResearchLab($('research'),(name,text,mime)=>{const url=URL.createObjectURL(new Blob([text],{type:mime})),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);},()=>{learningUi.open('manual');showTab('learning');});

setChatBusy(false);
$('engineStatus').textContent = 'LOCAL ENGINE ONLINE';

startLanguage();
