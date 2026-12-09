import {generationFailure,normalizePlan,planUtterance} from './sentence-plan.js';
import {dialogueStrategies} from '../data/korean-dialogue-strategies.js';
export function planQuestion(plan,requestedRole,options={}){
 const normalized=normalizePlan(plan);if(!normalized.ok)return normalized;
 const p=normalized.plan;
 if(p.purpose==='command'||p.modality.includes('prohibition'))return generationFailure('question-source-directive-unreviewed');
 if(p.subject?.referent==='user'&&p.perspective.speaker==='user'&&options.asLogos){p.perspective={speaker:'logos',addressee:'user'};p.subject={...p.subject,omit:true};p.honorific=true;}
 return normalizePlan({...p,purpose:'question',requestedRole,detailQuestion:options.detail===true,epistemicStatus:'query',provenance:p.provenance,eventStatus:'queried'});
}
export function planDialogue(frame,context={}){
 if(!frame||frame.truncated||frame.clauses?.length)return {strategy:'unknown',sentences:[],reason:'scope-unavailable'};
 if(frame.epistemicStatus==='query'&&context.curatedAnswer&&typeof context.curatedAnswer.text==='string'&&context.curatedAnswer.confidence==='curated')return {strategy:'knowledge',sentences:[],reason:'existing-retrieval-owns-response'};
 const issues=frame.unresolved??[];
 // No inferred word sense; only ask when a bounded ambiguity is actually recorded.
 if(issues.length&&issues.every(x=>['predicate-candidates','subject-unresolved','lexical-sense','nominal-candidates','role-candidates'].includes(x.code))){
  const candidates=[...new Set((frame.alternatives??[]).filter(a=>a.kind==='predicate'&&typeof a.lemma==='string'&&/^[가-힣]+다$/.test(a.lemma)).map(a=>a.lemma))].slice(0,3);
  if(!frame.predicate&&candidates.length>=2&&issues.some(x=>x.code==='predicate-candidates'))return {strategy:'clarify',sentences:[],clarification:{kind:'predicate',candidates},reason:'predicate-candidates'};
  if(frame.predicate&&frame.subject?.referent==='user'&&issues.some(x=>x.code==='lexical-sense'))return {strategy:'clarify',sentences:[],clarification:{kind:'lexical'},reason:'lexical-sense'};
 }
 const ack=planUtterance(frame,{purpose:'acknowledgement'});if(!ack.ok)return {strategy:'unknown',sentences:[],reason:ack.unsupported.join(', ')};
 const p=ack.plan,nonActual=['desire','ability','inability','prospective','obligation','progress'].includes(p.eventStatus);
 const sentences=[p];
 const theme=p.arguments.find(a=>a.role==='theme');
 let strategy=nonActual?'plan_followup':frame.predicate?.type==='state'?'state_response':'acknowledge';
 if(theme&&['책','글','음식','물건','선물','과일','사진','영화','음악','노래'].includes(theme.lemma)&&p.polarity==='positive'&&!p.focus.some(f=>f.target==='theme')&&!p.modality.includes('ability')){
  const question=planQuestion(p,'theme',{detail:true});if(question.ok){sentences.push(question.plan);if(!nonActual)strategy='ask_detail';}
 }else if(nonActual&&p.eventStatus==='desire'&&p.polarity==='positive'){
  const question=planQuestion(p,null);if(question.ok)sentences.push(question.plan);
 }
 return {strategy,sentences,reason:dialogueStrategies[strategy]};
}
export function clarificationText(dialogue){
 if(dialogue.strategy!=='clarify')return '';
 const c=dialogue.clarification;
 if(c?.kind==='predicate')return '술어 후보가 '+c.candidates.map(x=>'‘'+x+'’').join(', ')+'입니다. 어떤 뜻으로 말씀하셨나요?';
 return '말씀하신 단어에 여러 의미가 있을 수 있어요. 어떤 의미인지 조금 더 구체적으로 알려주시겠어요?';
}
