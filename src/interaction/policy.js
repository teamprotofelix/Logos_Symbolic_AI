// Bounded whole-utterance rules; recognized commands have no write authority.
const clean=s=>String(s??'').trim().normalize('NFC').replace(/[?？.!！。]+$/u,'').trim();
const number='-?(?:0|[1-9]\\d{0,11})(?:\\.\\d{1,9})?';
const units='mm|cm|m|km|g|kg|s|min|h';
const conversionKo=new RegExp('^('+number+')(?:\\s*('+units+'))?(?:을|를)?\\s*(?:환산해줘|환산해 주세요|변환해줘)$','u');
const conversionEn=new RegExp('^convert ('+number+')(?: ('+units+'))?(?: to)?$','i');
const full=/^상호작용\s*(선택|답변)\s*[:：]\s*([A-Za-z0-9_-]{1,120})\s*\|\s*([^\r\n]{1,120})$/u;
const english=/^interaction (select|answer):\s*([A-Za-z0-9_-]{1,120})\s*\|\s*([^\r\n]{1,120})$/i;
export const interactionRules=Object.freeze([
 'I01.delegate','I02.missing-unit','I03.missing-comparison','I04.selection','I05.invalid-request',
 'I06.propose-goal','I07.goal-view','I08.goal-pause','I09.goal-resume','I10.goal-end',
 'I11.goal-next','I12.explain','I13.review','I14.summarize','I15.cancel','I16.reject','I17.confirm',
 'I18.context','I19.withhold','I20.goal-check','I21.suggest','I22.invalid-input'
]);
export function interactionIntent(raw){
 const original=String(raw??'').trim(),s=clean(original),lower=s.toLowerCase();
 const language=/^[a-z]/i.test(s)&&!/[가-힣]/u.test(s)?'en':'ko';
 const p=(act,action,ruleId,extra={})=>({act,action,ruleId,language,...extra});
 if(!original||original.length>1200)return p('unsupported','DELEGATE','I22.invalid-input');
 // Do not normalize payloads or punctuation in explicit owner commands.
 let m=full.exec(original)||english.exec(original);
 if(m)return p(/선택|select/i.test(m[1])?'select':'clarify','SELECT','I04.selection',{requestId:m[2],value:m[3].trim(),mode:/선택|select/i.test(m[1])?'choice':'answer'});
 if(/^(?:상호작용\s*(?:선택|답변)\s*[:：]|interaction (?:select|answer):)/iu.test(original))return p('clarify','ABSTAIN','I05.invalid-request');
 if(/^(?:길이 단위 환산을 공부하고 싶어|길이 단위 환산을 공부하고 싶어요|상호작용 목표:\s*길이 단위 환산|i want to learn length conversion|interaction goal:\s*length conversion)$/iu.test(s))return p('set-goal','SUGGEST','I06.propose-goal');
 if(/^(?:상호작용 목표 조회|interaction goal status|show current goal)$/iu.test(s))return p('ask','ANSWER','I07.goal-view');
 if(/^(?:상호작용 목표 중단|목표를 잠시 중단해줘|pause current goal)$/iu.test(s))return p('cancel','PAUSE','I08.goal-pause');
 if(/^(?:상호작용 목표 재개|목표를 재개해줘|resume current goal)$/iu.test(s))return p('continue','RESUME','I09.goal-resume');
 if(/^(?:상호작용 목표 종료|end current goal)$/iu.test(s))return p('end-goal','CANCEL','I10.goal-end');
 if(/^(?:상호작용 계속|다음 단계로 진행해줘|아까 하던 걸 계속해줘|let's continue|continue current goal|next step)$/iu.test(s))return p('continue','CONTINUE','I11.goal-next');
 if(/^(?:상호작용 취소|현재 작업을 취소해줘|cancel current task)$/iu.test(s))return p('cancel','CANCEL','I15.cancel');
 if(/^(?:상호작용 거부|이 제안은 거절할게|reject this suggestion)$/iu.test(s))return p('reject','CANCEL','I16.reject');
 if(/^(?:상호작용 확인|confirm current interaction)$/iu.test(s))return p('confirm','CONFIRM','I17.confirm');
 if(/^(?:상호작용 요약|지금까지 정리해줘|summarize the previous answer)$/iu.test(s))return p('summarize','SUMMARIZE','I14.summarize',{style:'summary'});
 if(/^(?:이전 답변을 다시 검토해줘|그 근거가 잘못된 것 같아|그건 잘못된 것 같아|review your previous answer|recheck the previous answer)$/iu.test(s))return p('feedback','RECOVER','I13.review',{style:'evidence'});
 if(/^(?:상호작용 정정|이전 답변을 정정해줘|correct the previous answer)$/iu.test(s))return p('correct','RECOVER','I13.review',{style:'evidence'});
 if(/^(?:다른 방법은 없어|상호작용 다음 행동|suggest a next step|what else can we do)$/iu.test(s))return p('ask','SUGGEST','I21.suggest');
 const styles=[
  ['simple',/^(?:상호작용 설명:\s*(?:간결|쉽게|초보자)|좀 더 쉽게(?: 설명해줘)?|쉽게 설명해줘|좀 더 간단하게 설명해줘|explain that more simply|explain that in simple terms)$/iu],
  ['detailed',/^(?:상호작용 설명:\s*(?:상세|전문|단계별)|좀 더 자세히 설명해줘|explain that in more detail)$/iu],
  ['evidence',/^(?:상호작용 설명:\s*근거|근거를 보여줘|show the evidence)$/iu],
  ['default',/^(?:상호작용 설명:\s*기본|explain the previous answer)$/iu]
 ];
 for(const [style,re] of styles)if(re.test(s))return p(style==='detailed'?'expand':'explain','EXPLAIN','I12.explain',{style});
 m=conversionKo.exec(s)||conversionEn.exec(s);
 if(m)return p('ask','CLARIFY','I02.missing-unit',{amount:m[1],from:m[2]?.toLowerCase()??null,requiredSlots:m[2]?['target-unit']:['source-unit','target-unit']});
 if(/^(?:두 가지 중 뭐가 더 좋아|두 가지 중 뭐가 더 커|어느 것이 더 큰가|which is larger|which is better)$/iu.test(s))return p('compare','CLARIFY','I03.missing-comparison',{requiredSlots:['left-quantity','right-quantity','criterion']});
 // Existing owner routes stay authoritative: no generic yes/no, keyword
 // matching, quoted text, goal payload, memory or governance interception.
 if(/^(?:대화\s*목표\s*[:：]|대화 목표 종료|대화 목표 조회|문맥\s*(?:선택|답변|정정)\s*[:：]|문맥 (?:조회|초기화|취소))/u.test(original)){
  const act=/^대화\s*목표\s*[:：]/u.test(original)?'set-goal':s==='대화 목표 종료'?'end-goal':/^문맥\s*선택/u.test(original)?'select':/^문맥\s*정정/u.test(original)?'correct':s==='문맥 취소'?'cancel':'clarify';
  return p(act,'DELEGATE','I18.context');
 }
 if(/^(?:why|왜|왜 그런 거야|근거|근거는|그 근거를 알려줘)$/iu.test(s))return p('explain','DELEGATE','I01.delegate');
 return p('ask','DELEGATE','I01.delegate');
}
export function interactionLanguage(intent,preference){return preference==='ko'||preference==='en'?preference:intent.language;}
export function selectionCommand(id,value){return '상호작용 선택: '+id+' | '+value;}
export function validInteractionPlan(plan,sessionId,interactionId){
 return !!plan&&plan.sessionId===sessionId&&plan.interactionId===interactionId&&interactionRules.includes(plan.ruleId)&&['ko','en'].includes(plan.responseLanguage)&&Array.isArray(plan.requiredSlots)&&plan.requiredSlots.length<=3&&plan.requiredSlots.every(s=>typeof s==='string'&&s.length<=40)&&['ANSWER','CLARIFY','DISAMBIGUATE','EXPLAIN','SUMMARIZE','COMPARE','SUGGEST','CONFIRM','CONTINUE','RECOVER','CANCEL','ABSTAIN','PAUSE','RESUME'].includes(plan.action);
}
