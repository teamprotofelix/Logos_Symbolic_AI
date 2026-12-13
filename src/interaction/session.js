import {interactionIntent,interactionLanguage,validInteractionPlan,validateManagedTransition} from './policy.js';
import {analyzeLanguage,proofSignature} from '../multilingual/semantic-interface.js';
import {parseQuantity} from '../reasoning/quantities.js';
import {result} from '../core/text.js';
const ttl=120000,sessionTtl=1800000,maxTrace=24;
const readIntents=new Set(['classification','supertype','definition','conversion','comparison','arithmetic']);
const unit=/^(?:mm|cm|m|km|g|kg|s|min|h)$/u;
const quantity=/^(-?(?:0|[1-9]\d{0,11})(?:\.\d{1,9})?)\s+(mm|cm|m|km|g|kg|s|min|h)$/u;
const clone=x=>JSON.parse(JSON.stringify(x));
const say=(lang,ko,en)=>lang==='en'?en:ko;
const goalSteps=Object.freeze([
 Object.freeze({id:'relation',query:'Convert 1 m to cm',ko:'기본 단위 관계',en:'Basic unit relation'}),
 Object.freeze({id:'example',query:'Convert 250 cm to m',ko:'환산 예제',en:'Conversion example'}),
 Object.freeze({id:'exercise',query:'Convert 3 km to m',ko:'연습문제와 검증',en:'Exercise and verification'})
]);
function publicFrame(input){
 const f=analyzeLanguage(input,null);
 return f.status==='resolved'&&readIntents.has(f.canonical?.intent)&&['public','pack','archive'].includes(f.canonical.contextId)?f:null;
}
function audited(r){return !!r&&r.metaAudit?.action!=='withhold'&&r.metaAudit?.status==='supported'&&!r.unknown&&r.confidence!=='unknown'&&!r.memoryPreview&&!r.contextEvidence&&!r.queryPlan?.plan?.context?.memory;}
function signature(r){
 const plan=r.queryPlan;
 return JSON.stringify({rule:r.rule,text:r.text,confidence:r.confidence,unknown:!!r.unknown,proof:proofSignature(r),canonical:r.language?.canonical??null,
  output:plan?plan.stepResults.map(s=>({stepId:s.stepId,status:s.status,value:s.typedValue,verified:s.verified,complete:s.complete})):null,
  evidence:r.metaAudit?.evidenceIds??[],audit:r.metaAudit?.status??null});
}
function canReplay(input,r){
 if(!audited(r))return false;
 return !!publicFrame(input)||r.module==='math'&&/^(?:calculate\s*[:：]?\s*)?[0-9.()+\-*/%×÷−\s]+[?=]?$/iu.test(input);
}
function validQuantity(s){
 const m=quantity.exec(s);if(!m)return null;
 try{return parseQuantity({value:m[1],unitId:m[2]});}catch{return null;}
}
export class InteractionSession{
 constructor(state,{run,replay,invalidate,audit,clearPrior}){
  this.state=state;this.run=run;this.replay=replay;this.invalidate=invalidate;this.audit=audit;this.clearPrior=clearPrior;
  this.sequence=0;this.referenceEpoch=state.referenceEpoch;this.pending=null;this.target=null;this.style='default';this.history=[];this.lastAt=null;this.phase='idle';
 }
 now(){return +this.state.clock();}
 revoke(){this.sequence++;this.pending=null;this.target=null;this.phase='idle';}
 prune(){
  this.state.prune();
  if(this.referenceEpoch!==this.state.referenceEpoch){this.referenceEpoch=this.state.referenceEpoch;this.revoke();this.clearPrior();this.history=[];this.style='default';this.lastAt=null;}
  const now=this.now();
  if(this.lastAt!==null&&now>=this.lastAt+sessionTtl){this.revoke();this.style='default';this.history=[];this.lastAt=null;}
  if(this.pending&&(now>=this.pending.expiresAt||this.pending.sessionId!==this.state.sessionId)){this.pending=null;if(['clarification-required','awaiting-selection','awaiting-feedback'].includes(this.phase))this.phase='withheld';}
 }
 getGoal(){return this.state.conversation.goal?.workflow??null;}
 publicGoal(){
  const g=this.getGoal();
  if(!g||this.state.expiry===null||this.now()>=this.state.expiry)return null;
  return {goalId:g.id,status:g.status,currentStep:g.index<goalSteps.length?goalSteps[g.index].id:null,completedSteps:goalSteps.slice(0,g.index).map(s=>s.id),totalSteps:goalSteps.length};
 }
 view(){
  this.prune();
  const p=this.pending;
  return clone({schemaVersion:'1.0',sessionId:this.state.sessionId,phase:this.phase,responseStyle:this.style,goal:this.publicGoal(),
   pending:p?{id:p.id,kind:p.kind,expiresAt:p.expiresAt,sourceTurnId:p.sourceTurnId,requiredSlots:p.requiredSlots,choices:p.choices??[]}:null,
   recent:this.history});
 }
 isPending(id){this.prune();return !!this.pending&&this.pending.id===id&&this.pending.sessionId===this.state.sessionId;}
 request(kind,id,slots,extra={}){
  this.pending={id,kind,sessionId:this.state.sessionId,sourceTurnId:id,expiresAt:this.now()+ttl,requiredSlots:slots,...extra};
  return this.pending;
 }
 hold(lang,ko,en){return result(say(lang,ko,en),'interaction.withheld',['interaction-policy: withheld'],{module:'interaction',confidence:'unknown',unknown:true});}
 reply(lang,ko,en,action){return result(say(lang,ko,en),'interaction.'+action.toLowerCase(),['interaction-policy: '+action],{module:'interaction',confidence:'rule'});}
 record(intent,action,id,before,lang,r,ruleId=intent.ruleId,slots=intent.requiredSlots??[],targetResultId=null){
  const plan={schemaVersion:'1.0',sessionId:this.state.sessionId,interactionId:id,turnId:id,dialogueAct:intent.act,action,ruleId,requiredSlots:slots,sourceTurnIds:targetResultId?[targetResultId]:[],targetResultId,responseLanguage:lang,responseStyle:this.style,verificationStatus:r.metaAudit?.action==='withhold'?'withheld':r.metaAudit?.status==='supported'?'verified':r.unknown?'withheld':'bounded-rule',before,after:this.phase,expiresAt:this.now()+sessionTtl};
  if(!validInteractionPlan(plan,this.state.sessionId,id))throw Error('interaction-plan-invalid');
  this.history.push(plan);this.history=this.history.slice(-maxTrace);this.lastAt=this.now();return clone(plan);
 }
 observe(raw,r,metadata,intent,id,before,lang){
  this.prune();
  let action=r.metaAudit?.action==='clarify'||r.rule==='context.clarify'||r.rule==='context.ask-detail'?'DISAMBIGUATE':r.unknown||r.confidence==='unknown'?'ABSTAIN':intent.act==='explain'?'EXPLAIN':'ANSWER';
  if(r.rule==='context.goal-set')action='CONFIRM';
  if(r.rule==='context.goal-end'||r.rule==='context.cancel'||r.rule==='context.reset')action='CANCEL';
  if(r.rule==='context.selected')action='ANSWER';
  if(r.rule==='context.reset'){this.history=[];this.style='default';}
  this.phase=action==='DISAMBIGUATE'?'clarification-required':action==='ABSTAIN'?'withheld':action==='CANCEL'?'cancelled':this.publicGoal()?.status==='active'?'goal-active':'completed';
  if(canReplay(raw,r)){
   const f=publicFrame(raw);
   this.target={id,input:raw,signature:signature(r),lexiconDigest:f?.lexiconDigest??null,canonical:JSON.stringify(f?.canonical??null),
    metadata:{outputLanguage:metadata.outputLanguage??'auto',...(metadata.referenceInstant?{referenceInstant:metadata.referenceInstant}:{}),...(metadata.timeZone?{timeZone:metadata.timeZone}:{})}};
  }else if(intent.act==='explain'&&r.rule==='dialogue.explain'&&audited(r)&&this.target){
   const prior=this.revalidate(),a=proofSignature(prior),b=proofSignature(r);
   if(!a||!b||JSON.stringify(a)!==JSON.stringify(b))this.target=null;
  }else this.target=null;
  this.record(intent,action,id,before,lang,r,action==='DISAMBIGUATE'?'I18.context':action==='ABSTAIN'?'I19.withhold':intent.ruleId);
  return r;
 }
 revalidate(){
  const t=this.target;if(!t)return null;
  const f=publicFrame(t.input);
  if(t.lexiconDigest!==null&&(f?.lexiconDigest!==t.lexiconDigest||JSON.stringify(f?.canonical??null)!==t.canonical))return null;
  try{const r=this.replay(t.input,t.metadata);return canReplay(t.input,r)&&signature(r)===t.signature?r:null;}catch{return null;}
 }
 verifiedQuery(query,metadata){
  if(!publicFrame(query))return null;
  try{const r=this.replay(query,metadata);return audited(r)?r:null;}catch{return null;}
 }
 startGoal(id){
  const conversation=this.state.conversation;
  conversation.goal={text:'길이 단위 환산 / Length conversion',turnId:id,workflow:{id,status:'active',index:0}};
 }
 dispatch(raw,metadata={}){
  this.prune();
  const input=String(raw??'').trim(),intent=interactionIntent(input),lang=interactionLanguage(intent,metadata.outputLanguage),before=this.phase;
  const id=this.state.sessionId+'-i'+(++this.sequence),previous=this.pending,oldTarget=this.target;
  this.pending=null;
  // Preserve the preexisting conversational fallback if the user has not
  // supplied a replayable target. Explicit interaction commands still abstain.
  if(intent.action==='DELEGATE'||intent.legacyFallback&&!oldTarget||!['auto','ko','en',undefined].includes(metadata.outputLanguage)){
   const r=this.run(raw,metadata);
   return this.observe(input,r,metadata,intent,id,before,lang);
  }
  // The sole existing context and memory owners remain authoritative.
  // Every new managed turn revokes pending memory approval before dispatch.
  this.invalidate();
  if(this.state.prune()){this.target=null;this.clearPrior();this.history=[];this.style='default';}
  this.state.conversation.clearThread('interaction-command');
  const priorGoal=this.state.conversation.goal?clone(this.state.conversation.goal):null;
  const preserve=['EXPLAIN','SUMMARIZE','RECOVER','SUGGEST'].includes(intent.action)&&intent.ruleId!=='I06.propose-goal';
  if(!preserve){this.clearPrior();this.target=null;}
  let r,action=intent.action,ruleId=intent.ruleId,slots=intent.requiredSlots??[],targetId=null,evidence=null;
  const bindEvidence=(out,rendered)=>{evidence={sourceModule:out.module,rule:out.rule,status:out.metaAudit.status,sourceText:out.text,renderedText:rendered,canonical:out.language?.canonical??null,outputs:out.queryPlan?.stepResults.map(s=>({id:s.stepId,status:s.status,verified:s.verified,complete:s.complete,value:s.typedValue}))??[],evidenceIds:out.metaAudit.evidenceIds??[]};};
  const hold=(ko,en)=>{action='ABSTAIN';this.phase='withheld';return this.hold(lang,ko,en);};
  const reply=(ko,en)=>this.reply(lang,ko,en,action);
  const showRequest=p=>say(lang,'\n상호작용 답변: ','\ninteraction answer: ')+p.id+' | ';
  const live=previous&&previous.sessionId===this.state.sessionId&&previous.id===intent.requestId&&this.now()<previous.expiresAt;
  if(action==='CLARIFY'){
   const p=this.request(ruleId==='I02.missing-unit'?'conversion':'comparison',id,slots,{amount:intent.amount??null,from:intent.from??null});
   this.phase='clarification-required';
   r=p.kind==='conversion'?reply((p.from?'환산하려는 단위를 알려주세요.':'원래 단위와 환산하려는 단위를 알려주세요.')+showRequest(p)+(p.from?'대상단위':'원래단위 | 대상단위'),
    (p.from?'What is the target unit?':'What are the source and target units?')+showRequest(p)+(p.from?'target-unit':'source-unit | target-unit')):
    reply('비교할 두 수량과 기준을 알려주세요. 현재는 정확한 크기 비교만 지원합니다.'+showRequest(p)+'수량 단위 | 수량 단위 | 크기',
     'Provide the two quantities and criterion. Only exact magnitude comparison is supported.'+showRequest(p)+'quantity unit | quantity unit | magnitude');
  }else if(action==='SELECT'){
   if(!live)r=hold('현재 세션에 유효한 확인 요청이 없습니다. 다시 질문해 주세요.','No live request in this session. Ask again.');
   else if(previous.kind==='goal'&&intent.mode==='choice'){
    if(intent.value==='1'&&!this.state.conversation.goal){this.startGoal(id);action='CONFIRM';this.phase='goal-active';r=reply('길이 단위 환산 목표를 활성화했습니다. 상호작용 계속으로 첫 단계를 진행할 수 있습니다.','Length conversion goal activated. Use continue current goal to start.');}
    else if(intent.value==='2'){action='CANCEL';this.phase='cancelled';r=reply('목표 제안을 거절했습니다.','Goal proposal rejected.');}
    else r=hold('표시된 선택지 번호를 사용해 주세요. 요청은 소비되었습니다.','Choose a displayed option. The request has been consumed.');
   }else if(intent.mode==='answer'&&previous.kind==='conversion'){
    const fields=intent.value.split('|').map(x=>x.trim().toLowerCase()),from=previous.from??fields[0],to=previous.from?fields[0]:fields[1];
    if(fields.length!==(previous.from?1:2)||!unit.test(from??'')||!unit.test(to??''))r=hold('등록된 단위 형식만 지원합니다. 새 환산 요청을 입력해 주세요.','Unsupported unit format. Start a new conversion request.');
    else {
     const q='Convert '+previous.amount+' '+from+' to '+to;
     const out=this.verifiedQuery(q,{...metadata,outputLanguage:lang});
     if(!out)r=hold('환산 조건을 검증하지 못했습니다. 단위의 차원과 수치를 확인해 주세요.','Conversion could not be verified. Check dimensions and quantities.');
     else{action='ANSWER';this.phase='completed';r=reply(out.text,out.text);bindEvidence(out,r.text);targetId=previous.sourceTurnId;this.target={id,input:q,signature:signature(out),lexiconDigest:publicFrame(q).lexiconDigest,canonical:JSON.stringify(publicFrame(q).canonical),metadata:{outputLanguage:lang,...(metadata.referenceInstant?{referenceInstant:metadata.referenceInstant}:{}),...(metadata.timeZone?{timeZone:metadata.timeZone}:{})}};}
    }
   }else if(intent.mode==='answer'&&previous.kind==='comparison'){
    const fields=intent.value.split('|').map(x=>x.trim()),a=validQuantity(fields[0]??''),b=validQuantity(fields[1]??'');
    if(fields.length!==3||!a||!b||!['크기','magnitude'].includes(fields[2].toLowerCase())||a.dimensionId!==b.dimensionId)r=hold('동일 차원의 수량과 크기 기준이 필요합니다.','Two quantities of the same dimension and magnitude criterion are required.');
    else{
     const q='Compare '+fields[0]+' and '+fields[1],out=this.verifiedQuery(q,{...metadata,outputLanguage:lang});
     if(!out)r=hold('비교 결과를 검증하지 못했습니다.','The comparison could not be verified.');
     else{action='COMPARE';this.phase='completed';r=reply(out.text,out.text);bindEvidence(out,r.text);targetId=previous.sourceTurnId;}
    }
   }else if(intent.mode==='answer'&&previous.kind==='quiz'){
    const g=this.getGoal(),actual=validQuantity(intent.value),checkResult=this.verifiedQuery(goalSteps[2].query,{...metadata,outputLanguage:lang}),fresh=checkResult?.queryPlan?.stepResults?.at(-1)?.typedValue,expected=previous.expected;
    if(!g||g.id!==previous.goalId||g.status!=='active'||g.index!==2||!actual||!expected||!fresh?.exact||fresh.unitId!==expected.unitId||fresh.numerator!==expected.numerator||fresh.denominator!==expected.denominator)r=hold('현재 목표와 연습 답안의 연결을 검증하지 못했습니다.','The answer is not bound to the current goal.');
    else if(actual.unitId!==expected.unitId||actual.numerator!==expected.numerator||actual.denominator!==expected.denominator){
     action='RECOVER';ruleId='I20.goal-check';this.phase='goal-active';r=reply('답안이 검증된 수량과 일치하지 않습니다. 다음 단계로 다시 연습할 수 있습니다.','The answer does not match the verified quantity. Continue to retry the exercise.');
    }else{g.index=3;g.status='completed';action='ANSWER';ruleId='I20.goal-check';this.phase='completed';r=reply('답안 '+actual.value+' '+actual.unitId+'을 검증했습니다. 세 단계의 목표를 완료했습니다.','Verified '+actual.value+' '+actual.unitId+'. All three goal steps are complete.');bindEvidence(checkResult,r.text);targetId=previous.sourceTurnId;}
   }else r=hold('요청 유형이 일치하지 않습니다.','The request type does not match.');
  }else if(ruleId==='I06.propose-goal'){
   if(this.state.conversation.goal)r=hold('이미 명시적 목표가 있습니다. 먼저 종료해 주세요.','An explicit goal already exists. End it first.');
   else{
    const p=this.request('goal',id,[],{choices:[{value:'1',ko:'승인',en:'Approve'},{value:'2',ko:'거절',en:'Reject'}]});action='SUGGEST';this.phase='awaiting-selection';
    r=reply('길이 단위 환산의 세 단계: 기본 단위 관계 → 예제 → 연습 및 검증. 승인하면 시작합니다.\n상호작용 선택: '+p.id+' | 1 또는 2',
     'Three steps: unit relation → example → verified exercise. Approve to start.\ninteraction select: '+p.id+' | 1 or 2');
   }
  }else if(ruleId==='I07.goal-view'){
   const g=this.publicGoal();
   this.phase=g?.status==='active'?'goal-active':'completed';
   r=reply(g?'목표 상태: '+g.status+' · 완료 '+g.completedSteps.length+'/'+g.totalSteps:'등록된 협력적 목표가 없습니다.',
    g?'Goal: '+g.status+' · completed '+g.completedSteps.length+'/'+g.totalSteps:'No cooperative goal is registered.');
  }else if(['PAUSE','RESUME','CONTINUE'].includes(action)){
   const g=this.getGoal();
   if(!g||g.status==='completed')r=hold('진행 가능한 협력적 목표가 없습니다.','There is no unfinished cooperative goal.');
   else if(action==='PAUSE'&&g.status==='active'){g.status='paused';this.phase='idle';r=reply('목표를 일시 중단했습니다.','Goal paused.');}
   else if(action==='RESUME'&&g.status==='paused'){g.status='active';this.phase='goal-active';r=reply('목표를 재개했습니다.','Goal resumed.');}
   else if(action!=='CONTINUE'||g.status!=='active')r=hold('현재 목표 상태에서 해당 행동을 실행할 수 없습니다.','That action is not valid for the current goal state.');
   else{
    const step=goalSteps[g.index],out=step&&this.verifiedQuery(step.query,{...metadata,outputLanguage:lang});
    const value=out?.queryPlan?.stepResults?.at(-1)?.typedValue;
    if(!out||!value?.exact||!out.queryPlan?.stepResults.every(s=>s.verified&&s.complete))r=hold('단계 결과의 검증에 실패했습니다. 완료로 기록하지 않습니다.','Step verification failed; it is not recorded as complete.');
    else if(g.index===2){const p=this.request('quiz',id,['quantity'],{goalId:g.id,expected:{unitId:value.unitId,numerator:value.numerator,denominator:value.denominator}});action='CLARIFY';slots=['quantity'];this.phase='awaiting-feedback';r=reply('연습: 3 km는 몇 m인가요?'+showRequest(p)+'수치 m','Exercise: convert 3 km to m.'+showRequest(p)+'number m');}
    else {g.index++;this.phase='goal-active';r=reply(step.ko+'\n'+out.text+'\n완료 '+g.index+'/3',step.en+'\n'+out.text+'\nCompleted '+g.index+'/3');bindEvidence(out,r.text);targetId=g.id;}
   }
  }else if(action==='CANCEL'){
   if(ruleId==='I10.goal-end'||ruleId==='I15.cancel')this.state.conversation.goal=null;
   this.phase='cancelled';r=reply('현재 '+(ruleId==='I16.reject'?'제안':'상호작용 작업')+'을 종료했습니다. 기억과 공개 지식은 변경하지 않았습니다.','The interaction '+(ruleId==='I16.reject'?'suggestion':'task')+' was ended. Memory and public knowledge are unchanged.');
  }else if(action==='CONFIRM'){
   r=hold('일반 확인은 실행 권한이 아닙니다. 표시된 요청 ID와 선택지를 사용해 주세요.','General confirmation is not execution authority. Use the displayed request ID and choice.');
  }else if(['EXPLAIN','SUMMARIZE','RECOVER','SUGGEST'].includes(action)){
   const replay=this.revalidate();targetId=oldTarget?.id??null;
   if(!replay){this.target=null;this.clearPrior();r=hold('다시 검증할 수 있는 직전 공개 응답이 없습니다. 원래 질문을 다시 입력해 주세요.','No re-verifiable preceding public answer. Ask the original question again.');}
   else{
    this.style=intent.style??this.style;this.phase='explaining';
    const evidence=replay.metaAudit?.evidenceIds??[],trace=replay.trace??[];
    const heading=action==='RECOVER'?say(lang,'독립 재검증에서 기존 결과와 일치했습니다. 정정이 필요한 구체적인 근거를 알려주세요.','Independent replay matched the previous result. Identify a specific disputed premise.'):
     action==='SUGGEST'?say(lang,'다음 단계로 근거 확인 또는 새로운 수량·개념 질문을 진행할 수 있습니다. 자동 실행하지 않습니다.','You can request evidence or ask a new quantity or concept question. Nothing runs automatically.'):
     say(lang,'검증된 핵심 결과 (의미 및 단위 유지)','Verified result (meaning and units retained)');
    const detail=['detailed','evidence'].includes(this.style)?'\n\n'+say(lang,'검증 규칙: ','Verified rule: ')+replay.rule+'\n'+trace.slice(0,12).join('\n')+'\n'+say(lang,'증거 ID: ','Evidence IDs: ')+(evidence.join(', ')||'—'):'';
    r=reply(heading+'\n'+replay.text+detail,heading+'\n'+replay.text+detail);bindEvidence(replay,r.text);
   }
  }else r=hold('지원하지 않는 상호작용 요청입니다.','Unsupported interaction request.');
  // The interaction report is diagnostic only; it never contains raw turns,
  // personal records or approval tokens from another owner.
  if(!r)r=hold('상호작용 결과를 검증할 수 없습니다.','Interaction result cannot be verified.');
  const validation=validateManagedTransition({intent,action,ruleId,id,sessionId:this.state.sessionId,
   now:this.now(),previous,pending:this.pending,priorGoal,nextGoal:this.state.conversation.goal,evidence,result:r});
  let auditedResult=this.audit(input,r,metadata);
  if(!validation.ok||auditedResult.metaAudit?.action==='withhold'){
   this.state.conversation.goal=priorGoal;this.pending=null;this.target=null;this.clearPrior();action='ABSTAIN';ruleId='I19.withhold';this.phase='withheld';evidence=null;
   auditedResult=this.audit(input,this.hold(lang,'상호작용 검증에 실패했습니다. 요청을 다시 입력해 주세요.','Interaction validation failed. Please ask again.'),metadata);
  }
  this.state.track('[interaction]',auditedResult,id);
  const plan=this.record(intent,action,id,before,lang,auditedResult,ruleId,slots,targetId);
  const verification={status:validation.ok?(evidence?'source-replayed':'policy-checked'):'withheld',checks:validation.checks,
    source:evidence?{module:evidence.sourceModule,rule:evidence.rule,status:evidence.status,canonical:evidence.canonical,outputs:evidence.outputs,evidenceIds:evidence.evidenceIds}:null};
  return {...auditedResult,interaction:{...plan,verificationStatus:verification.status,verification}};
 }
}
