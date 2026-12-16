import {InteractionSession} from '../interaction/session.js';
import {LearningSession} from '../learning/proposals.js';
import {modules,entries} from '../modules/registry.js';
import {auditResponse} from '../meta/audit.js';
import {applyAudit} from '../meta/policy.js';
import {normalize,compact,result,unknownResponse} from './text.js';
import {analyzeMorphology,morphologyRule,morphologyDialogue,morphologyTarget} from '../modules/korean-morphology.js';
import {analyzeSemantics,semanticTarget,semanticRule,semanticDialogue} from '../modules/korean-semantics.js';
import {vocabularyRule} from '../modules/korean-vocabulary.js';
import {nlgRule,nlgTarget,nlgDialogue} from '../modules/korean-nlg.js';
import {logicRule,isExplicitReasoning} from '../modules/logic.js';
import {EpisodicMemory,isEpisodeCommand} from '../modules/episodic-memory.js';
import {isPackCommand,knowledgePackRule,packDefinition,packRelated} from '../modules/knowledge-packs.js';
import {compositionalRule,compositionalFollowup,isCompositeFollowup} from '../modules/compositional-reasoning.js';
import {analyzeLanguage,languageResponse,languageWithholding,contextMeaning} from '../multilingual/semantic-interface.js';
import {ExtendedLexicon,extendedDefinition} from '../lexicon/extended.js';
import {extendedDialogue} from '../lexicon/conversation.js';
const defSuffix=/(?:이란무엇인가요|이란무엇인가|란무엇인가|은무엇인가|는무엇인가|이뭐야|가뭐야|은뭐야|는뭐야|이란|란|이란무엇|뜻이뭐야|뜻|의미|설명해줘|설명해|알려줘|알려주세요|무엇인가요|무엇인가|뭐야|이뭐지|뭐지|에대해설명해줘|에대해알려줘|에대해|정의|이란뭐야|란뭐야)$/;
export function matchKnowledge(input){const q=compact(input);const stripped=q.replace(defSuffix,'');const candidates=[];for(const e of entries){for(const alias of e.aliases){const a=compact(alias);if(q===a||stripped===a){candidates.push({e,score:q===a?100:95,alias});}}}candidates.sort((a,b)=>b.score-a.score||b.alias.length-a.alias.length||a.e.id.localeCompare(b.e.id));return candidates[0]||null;}
function knowledgeResult(e,rule,trace){return result(`${e.title}\n\n${e.answer}`,rule,trace,{module:'knowledge',confidence:'curated',topic:e.id,related:e.related.map(id=>entries.find(x=>x.id===id)?.title).filter(Boolean)});}
export class Engine{
 constructor(memory={},options={}){this.lexicon=options.lexicon??new ExtendedLexicon();this.ctx={memory:Object.assign(Object.create(null),memory),topic:null,lastResult:null};this.episodes=new EpisodicMemory(options);this.ctx.dialogueState=this.episodes.state;this.learning=new LearningSession({clock:options.clock});this.interaction=new InteractionSession(this.episodes.state,{run:(q,m)=>this.respondWithoutInteraction(q,m),replay:(q,m)=>new Engine({}, {clock:this.episodes.clock,timeZone:this.episodes.zone,lexicon:this.lexicon}).respondWithoutInteraction(q,m),invalidate:()=>this.episodes.invalidate(),clearPrior:()=>{this.ctx.lastResult=null;this.ctx.topic=null;this.ctx.crossLingual=null;},audit:(q,r,m)=>applyAudit(r,auditResponse(q,r,{episodes:this.episodes,metadata:m,lexicon:this.lexicon}))});}
 contextView(){if(this.ctx.dialogueState.prune()){this.ctx.topic=null;this.ctx.lastResult=null;}return this.ctx.dialogueState.conversation.view();}
 audit(raw,r,previous,priorTopic,metadata,languageContext=null){metadata.mark?.('audit-start');const report=auditResponse(raw,r,{episodes:this.episodes,previous,priorTopic,definitionAlternative:compact(raw).replace(defSuffix,''),metadata,lexicon:this.lexicon,languageContext});const out=applyAudit(r,report);metadata.mark?.('audit-end');if(report.action==='withhold'){this.ctx.lastResult=null;this.ctx.topic=null;this.ctx.dialogueState.conversation.clearThread('meta-withheld');}else if(this.ctx.lastResult===r)this.ctx.lastResult=out;let hint=null;try{hint=this.learning.observe(String(raw??''),out,{module:r.module,privatePlan:!!r.queryPlan?.plan?.context?.memory,privateContext:!!r.contextEvidence||!!r.languageConversation||r.semantics?.epistemicStatus==='user_report'});}catch{/* Optional learning diagnostics cannot block chat. */}return hint?{...out,learningHint:hint}:out;}
 async respondAsync(raw,metadata={}){const input=String(raw??'').trim(),m=input.match(/^기억\s*승인\s*[:：]\s*([a-zA-Z0-9_-]{1,100})$/u);if(!m)return this.respond(raw,metadata);this.interaction.revoke();this.ctx.crossLingual=null;const previous=this.ctx.lastResult,priorTopic=this.ctx.topic;this.ctx.dialogueState.conversation.clearThread('memory-command');const r=await this.episodes.approve(m[1]);this.ctx.lastResult=r;return this.audit(raw,r,previous,priorTopic,metadata);}
 respond(raw,metadata={}){return this.interaction.dispatch(raw,metadata);}
 respondWithoutInteraction(raw,metadata={}){
  const previous=this.ctx.lastResult,priorTopic=this.ctx.topic,state=this.ctx.dialogueState;
  const fresh=state.expiry!==null&&+state.clock()<state.expiry;
  const prior=fresh?this.ctx.crossLingual??null:null;
  const frame=analyzeLanguage(raw,prior),preference=metadata.outputLanguage??'auto';
  const validPreference=['auto','ko','en'].includes(preference);
  // Preserve exact legacy English greetings and commands. New English grammar
  // is intercepted only when it resolves or would otherwise risk partial matching.
  const legacyEnglish=/^(?:how are you(?: doing)?|are you there)[?!.]?$/i.test(String(raw??'').trim());
  const managed=frame.status==='withheld'&&frame.diagnostic!=='invalid-input'&&!legacyEnglish;
  if(!validPreference||managed){
   this.episodes.invalidate();state.removeReferences();this.ctx.lastResult=null;this.ctx.topic=null;this.ctx.crossLingual=null;
   const f=validPreference?frame:{...frame,status:'withheld',diagnostic:'invalid-language-setting',canonical:null,route:null};
   const withheld=languageWithholding(f,validPreference?preference:'ko');
   return this.audit(raw,withheld,previous,priorTopic,metadata);
  }
  const routed=frame.status==='resolved'&&frame.routeRequired;
  const source=routed?frame.route:raw;
  const languageContext=state.conversation.languageView();
  const out=this.audit(source,this.respondCandidate(source,metadata),previous,priorTopic,metadata,languageContext);
  if(frame.status!=='resolved'||!routed&&preference!=='en'){this.ctx.crossLingual=contextMeaning(frame,out,prior);return out;}
  const visible=languageResponse(frame,out,preference);
  this.ctx.crossLingual=contextMeaning(frame,visible,prior);
  if(visible.rule==='multilingual.withheld'||visible.metaAudit?.action==='withhold'){this.ctx.crossLingual=null;this.ctx.lastResult=null;this.ctx.topic=null;state.conversation.clearThread('language-withheld');}
  return visible;
 }
 respondCandidate(raw,metadata={}){const state=this.ctx.dialogueState;if(state.prune()){this.ctx.topic=null;this.ctx.lastResult=null;}const input=String(raw??'').trim();const turnId=this.episodes.id();if(!input||input.length>1200){this.episodes.invalidate();state.conversation.clearThread('invalid-input');return this.respondLegacy(raw);}
 if(isEpisodeCommand(input)){state.conversation.clearThread('memory-command');const r=this.episodes.run(input,turnId,metadata);this.ctx.lastResult=r;return r;}
 this.episodes.invalidate();
 // Explicit memory/analysis/knowledge commands retain their original dispatch.
 metadata.mark?.('context-start');
 const languageContext=state.conversation.languageView();
 const extendedOwner=languageContext.report&&extendedDialogue(input,this.lexicon,languageContext,true);
 const contextual=extendedOwner?null:state.conversation.handle(input,turnId);
 metadata.mark?.('context-end');
 if(contextual){if(contextual.rule==='context.reset'){state.removeReferences();this.ctx.topic=null;this.ctx.lastResult=null;}else{this.ctx.lastResult=contextual;this.ctx.topic=null;state.track('[문맥 명령]',contextual,turnId);}return contextual;}
 let r=this.respondLegacy(raw,metadata);r=state.conversation.observe(input,r,turnId,metadata,this.episodes.zone());state.track(r.module==='composition'?'[복합 질의]':input,r,turnId);if(r.contextEvidence&&r.rule!=='dialogue.explain')this.ctx.lastResult=r;return r;}
 respondLegacy(raw,metadata={}){const input=String(raw??'').trim();if(!input||input.length>1200)return result('1~1200자 이내의 질문을 입력해 주세요.','input.invalid',[],{module:'core',confidence:'unknown'});
 metadata.mark?.('analysis-start');
 const target=semanticTarget(input);
 let r=nlgRule(input)||morphologyRule(input,this.lexicon);
 // A question in a memory command is data. Keep the legacy parser responsible
 // for validating the command and handling its payload.
 metadata.mark?.('analysis-end');
 const legacyMemoryCommand=/^(?:기억(?:\s*조회)?\s*[:：]|내\s*이름은\s+)/u.test(input);
 if(target===null&&!r&&isPackCommand(input)){
  metadata.mark?.('catalog-start');r=knowledgePackRule(input);metadata.mark?.('catalog-end');
 }
 if(target===null&&!r&&!legacyMemoryCommand&&!/^학습\s*제안\s*[:：]/.test(input)){
  const prior=this.ctx.lastResult?.queryPlan;
  if(prior&&isCompositeFollowup(input)){r=compositionalFollowup(this.episodes,prior);if(r.rule!=='dialogue.explain')this.ctx.lastResult=r;return r;}
  metadata.mark?.('composite-start');
  r=compositionalRule(input,this.episodes,metadata);metadata.mark?.('composite-end');if(r){this.ctx.lastResult=r;this.ctx.topic=null;return r;}
 }
 if(target===null&&!r&&isExplicitReasoning(input)){
  metadata.mark?.('logic-start');r=logicRule(input);metadata.mark?.('logic-end');
 }
 if(/^학습\s*제안\s*[:：]/.test(input)){const question=input.replace(/^학습\s*제안\s*[:：]\s*/,'').trim();if(question)r=result('학습 제안을 작성할 수 있습니다. 제안을 저장해 GitHub 이슈 또는 PR 검토에 활용하세요. 이 요청만으로 코드나 공개 지식은 변경되지 않습니다.','learning.proposal',['학습 후보 생성 · 자동 실행 없음'],{module:'core',confidence:'rule',unknown:true,proposal:question});}
 const languageContext=this.ctx.dialogueState.conversation.languageView();
 if(target===null&&!r&&!legacyMemoryCommand){r=extendedDefinition(input,this.lexicon,languageContext.lexical,true)||extendedDialogue(input,this.lexicon,languageContext,true);}
 if(target===null&&!r)for(const mod of modules){if(!mod.run)continue;try{r=mod.run(input,this.ctx);if(r)break;}catch{r=result('모듈 처리 중 오류가 발생했습니다. 현재 질문의 응답을 확정하지 않습니다.','core.module-error',[mod.id],{module:mod.id,confidence:'unknown'});break;}}
 if(target===null&&!r&&/^(관련\s*(지식|개념|주제)|더\s*알려\s*줘|좀\s*더\s*알려\s*줘)[?？]?$/.test(input)&&this.ctx.topic){const e=entries.find(x=>x.id===this.ctx.topic);if(e){const related=e.related.map(id=>entries.find(x=>x.id===id)).filter(Boolean);r=result(related.length?related.map(x=>`${x.title}: ${x.answer}`).join('\n\n'):'등록된 관련 개념이 아직 없습니다.','knowledge.related',[`이전 주제: ${e.id}`,...related.map(x=>`관계: ${e.id} → ${x.id}`)],{module:'knowledge',confidence:'curated',topic:e.id,related:related.map(x=>x.title)});}}
 if(target===null&&!r&&/^(관련\s*(지식|개념|주제)|더\s*알려\s*줘|좀\s*더\s*알려\s*줘)[?？]?$/.test(input)&&this.ctx.topic)r=packRelated(this.ctx.topic);
 if(target===null&&!r){const m=matchKnowledge(input);if(m)r=knowledgeResult(m.e,'knowledge.lookup',[`별칭 일치: ${m.alias}`,`지식 ID: ${m.e.id}`,`분야: ${m.e.category}`]);}
 if(target===null&&!r){const q=compact(input);metadata.mark?.('catalog-start');r=packDefinition(input.replace(/[?？.!！。]+$/u,'').trim(),q.replace(defSuffix,''));metadata.mark?.('catalog-end');}
 if(target===null&&!r&&this.lexicon.tier==='native'){
  const candidate=extendedDefinition(input,this.lexicon,languageContext.lexical);
  r=candidate&&!candidate.unknown?candidate:vocabularyRule(input)||candidate;
 }else if(target===null&&!r)r=this.lexicon.active?extendedDefinition(input,this.lexicon,languageContext.lexical)||vocabularyRule(input):vocabularyRule(input)||extendedDefinition(input,this.lexicon,languageContext.lexical);
 const analysisInput=target??morphologyTarget(input)??nlgTarget(input)??input;
 const morphology=r?.morphology||analyzeMorphology(analysisInput);
 let semantics=null;
 try {
  semantics=r?.semantics||analyzeSemantics(analysisInput,morphology);
  if(target!==null)r=semanticRule(semantics);
 } catch {
  if(target!==null)r=result('이 문장의 의미 분석을 완료하지 못했습니다.','semantics.unavailable',
   ['의미 분석 결과 유보'],{module:'semantics',confidence:'unknown'});
 }
 // Preserve the original conversation owner's report path (even if its surface response is unknown).
 const legacyReport=this.ctx.dialogueState.conversation.ownsLegacyReport(input,semantics);
 if(!r)r=morphologyDialogue(input,morphology);
 if(!r&&semantics)r=semanticDialogue(input,semantics);
 let extended=(!r&&target===null&&!legacyReport)?extendedDialogue(input,this.lexicon,languageContext):null;
 let extendedFrame=extended?.languageConversation?.frame;
 if(extendedFrame&&!extendedFrame.clauses.length&&semantics?.temporalRelation==='conflict'){
  extended=null;
  extendedFrame=null;
 }
 if(extendedFrame&&(extendedFrame.lexicalStatus==='literal'||extendedFrame.clauses.length>1))r=extended;
 if(!r&&semantics){
  metadata.mark?.('nlg-start');r=nlgDialogue(input,semantics,this.ctx);metadata.mark?.('nlg-end');
 }
 if(!r)r=extended;
 if(!r)r=unknownResponse(input);
 r.morphology=morphology;
 r.semantics=semantics;
 if(r.topic)this.ctx.topic=r.topic;if(r.rule!=='dialogue.explain')this.ctx.lastResult=r;return r;
 }
}
