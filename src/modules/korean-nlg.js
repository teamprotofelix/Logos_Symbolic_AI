import {result} from '../core/text.js';
import {generationMorphology,analyzeMorphology} from './korean-morphology.js';
import {analyzeSemantics} from './korean-semantics.js';
import {predicateFrames} from '../data/korean-predicate-frames.js';
import {generationLemmas,generationRules,generationPurposes,generationSpeechLevels} from '../data/korean-generation-rules.js';
import {dialogueStrategies} from '../data/korean-dialogue-strategies.js';
import {normalizePlan,planUtterance as planFrame,generationFailure} from '../nlg/sentence-plan.js';
import {createRealizer} from '../nlg/realization.js';
import {compareGeneration,validateGeneration as validateSurface} from '../nlg/validation.js';
import {planDialogue as planConversation,planQuestion,clarificationText} from '../nlg/dialogue-plan.js';
const realizer=createRealizer(generationMorphology,predicateFrames);
const analyze=text=>analyzeSemantics(text,analyzeMorphology(text));
export function planUtterance(frame,options){return planFrame(frame,options);}
export function generateConjugation(lemma,features){return realizer.generateConjugation(lemma,features);}
export function selectParticle(noun,role,options){return realizer.selectParticle(noun,role,options);}
export function validateGeneration(plan,text){return validateSurface(plan,text,analyze);}
export function generateSentence(plan){
 const out=realizer.realize(plan);if(!out.ok)return out;
 const validation=validateGeneration(out.plan,out.text);
 return {...out,ok:validation.status!=='conflict',text:validation.status==='conflict'?'':out.text,validation,rules:[...out.rules,'nlg.validate.roundtrip'],unsupported:validation.status==='conflict'?['core-meaning-conflict']:[]};
}
export function generateQuestion(plan,requestedRole,options){const p=planQuestion(plan,requestedRole,options);return p.ok?generateSentence(p.plan):p;}
export function planDialogue(frame,context){return planConversation(frame,context);}
export function generateCompound(input){
 // Explicit example-only, at most two independently specified clauses. No automatic scope inference.
 if(!input||!['sequence','contrast','condition','cause_or_sequence'].includes(input.relation))return generationFailure('unsupported-clause-relation');
 const a=normalizePlan(input.first),b=normalizePlan(input.second);if(!a.ok)return a;if(!b.ok)return b;
 const p=a.plan,q=b.plan;
 if(p.purpose!=='statement'||q.purpose!=='statement'||p.epistemicStatus!=='example'||q.epistemicStatus!=='example'||p.focus.length||q.focus.length||p.modality.length||p.honorific||q.honorific||p.polarity!=='positive'||p.temporalRelation==='future'||p.perspective.speaker!==q.perspective.speaker)return generationFailure('compound-scope-unreviewed');
 // A condition is never rendered as an independently asserted statement.
 if(input.relation==='condition'&&p.tense==='past')return generationFailure('past-condition-unreviewed');
 const left=realizer.realize(p,input.relation),right=realizer.realize(q);if(!left.ok)return left;if(!right.ok)return right;
 const text=left.text+' '+right.text;if(text.length>600)return generationFailure('output-limit');
 let validation={status:'unverified',checks:[],reason:'compound-analysis-limit'};
 try{
  const f=analyze(text),checks=[];let conflict=false,unknown=f.clauses?.length!==2;
  if(f.clauses?.length===2){
   const [c,d]=f.clauses;
   for(const [expected,actual,field] of [[input.relation,c.relation,'relation'],[p.predicate.lemma,c.predicate?.lemma,'firstPredicate'],[q.predicate.lemma,d.predicate?.lemma,'secondPredicate'],[p.polarity,c.polarity,'firstPolarity'],[q.polarity,d.polarity,'secondPolarity']]){
    const status=actual==null||actual==='unknown'?'unverified':expected===actual?'match':'conflict';checks.push({field,expected,actual:actual??null,status});if(status==='conflict')conflict=true;if(status==='unverified')unknown=true;
   }
   if(input.relation==='condition'&&f.epistemicStatus!=='conditional')conflict=true;
   for(const [expected,actual,terminal] of [[p,c,false],[q,d,true]]){
    const checked=compareGeneration(expected,actual);
    for(const item of checked.checks.filter(x=>/^(role:|focus:|subject|unexpected-role:|unexpected-focus$)/.test(x.field)||(terminal&&['speechLevel','honorific'].includes(x.field))||(!terminal&&x.field==='honorific'&&typeof actual.honorific==='boolean'))){
     // Only the matrix clause carries the requested speech ending. A linked
     // clause may have explicit honorific evidence but no independent speech level.
     const field=item.field==='speechLevel'?'secondSpeechLevel':item.field==='honorific'?(terminal?'secondHonorific':'firstHonorific'):item.field;
     checks.push({...item,field});if(item.status==='conflict')conflict=true;if(item.status==='unverified')unknown=true;
    }
   }
  }
  validation={status:conflict?'conflict':unknown?'unverified':'compatible',checks,reason:conflict?'compound-core-conflict':'limited-clause-check'};
 }catch{}
 const plan={schemaVersion:'1.0',kind:'compound',relation:input.relation,clauses:[p,q].map(x=>input.relation==='condition'?{...x,epistemicStatus:'conditional',eventStatus:'hypothetical'}:x)};
 return {ok:validation.status!=='conflict',text:validation.status==='conflict'?'':text,plan,rules:[...new Set([...left.rules,...right.rules,'nlg.validate.roundtrip'])],steps:[...left.steps,...right.steps],omitted:[...left.omitted,...right.omitted],validation,unsupported:validation.status==='conflict'?['compound-core-conflict']:[]};
}
export function generationSupportedLemmas(){return generationLemmas.filter(lemma=>generateConjugation(lemma,lemma==='묻다'?{sense:'ask'}:lemma==='이다'?{complement:'학생'}:lemma==='아니다'?{polarity:'negative'}:{}).ok);}
export function generationStats(){const rules=Object.keys(generationRules);return {lemmas:generationSupportedLemmas().length,frameLemmas:generationSupportedLemmas().filter(l=>predicateFrames.has(l)).length,rules:rules.length,particleRules:rules.filter(x=>x.startsWith('nlg.particle.')).length,conjugationRules:rules.filter(x=>x.startsWith('nlg.verb.')).length,purposes:generationPurposes.length,speechLevels:generationSpeechLevels.length,strategies:Object.keys(dialogueStrategies).length};}
function display(out){return out.ok?out.text+'\n\n생성 검증: '+out.validation.status:'문장을 생성하지 않았습니다. ('+(out.unsupported.join(', ')||out.validation.reason)+')';}
function nlgResult(out,sourceFrame=null){return result(display(out),'nlg.generate',out.rules.length?out.rules:out.unsupported,{module:'nlg',confidence:out.ok?'rule':'unknown',generation:{...out,sourceFrame},...(!out.ok?{unknown:true}:{})});}
export function nlgTarget(input){const s=String(input);const m=s.match(/^\s*(문장\s*재구성|말투\s*변환)\s*[:：]\s*([\s\S]*)$/);if(!m)return null;return /^말투/.test(m[1])?m[2].split('|').slice(1).join('|').trim():m[2].trim();}
export function nlgRule(input){
 const m=String(input).match(/^\s*(문장\s*생성|활용\s*생성|문장\s*재구성|말투\s*변환)\s*[:：]\s*([\s\S]*)$/);if(!m)return null;
 try{
  const type=m[1].replace(/\s/g,''),body=m[2].trim();
  if(!body||body.length>1200)return nlgResult(generationFailure('invalid-generation-command'));
  if(type==='문장생성'){
   if(body.startsWith('{')){if(body.length>1000)return nlgResult(generationFailure('plan-size-limit'));let plan;try{plan=JSON.parse(body);}catch{return nlgResult(generationFailure('invalid-plan-json'));}return nlgResult(plan?.kind==='compound'?generateCompound(plan):generateSentence(plan));}
   return nlgResult(generateSentence({predicate:{lemma:body},speechLevel:'polite',tense:'present',polarity:'positive'}));
  }
  if(type==='활용생성'){
   const items=[];for(const tense of ['present','past','prospective'])for(const speechLevel of ['casual','polite','formal','plain']){
    const out=generateConjugation(body,{tense,speechLevel});items.push({tense,speechLevel,...out});
   }
   const supported=items.filter(x=>x.ok);if(!supported.length)return nlgResult(items[0]??generationFailure('unsupported-predicate'));
   return result(supported.map(x=>x.tense+' / '+x.speechLevel+' · '+x.text).join('\n')+'\n\n활용 후보: 문장 의미 재분석은 하지 않았습니다.','nlg.conjugate',[...new Set(supported.flatMap(x=>x.rules))],{module:'nlg',confidence:'rule',generation:{ok:true,text:supported.map(x=>x.text).join(' / '),items,validation:{status:'unverified',checks:[],reason:'conjugation-only'},rules:[...new Set(supported.flatMap(x=>x.rules))],unsupported:items.filter(x=>!x.ok).flatMap(x=>x.unsupported)}});
  }
  let text=body,speechLevel;
  if(type==='말투변환'){
   const parts=body.split('|');if(parts.length!==2)return nlgResult(generationFailure('style-command-format'));
   speechLevel=({'존댓말':'polite','해요체':'polite','격식체':'formal','하십시오체':'formal','반말':'casual','해체':'casual','문어체':'plain','해라체':'plain'})[parts[0].trim()];if(!speechLevel)return nlgResult(generationFailure('unsupported-speech-level'));text=parts[1].trim();
  }
  const frame=analyze(text),plan=planFrame(frame,{speechLevel});const r=nlgResult(plan.ok?generateSentence(plan.plan):plan,frame);r.semantics=frame;return r;
 }catch{return nlgResult(generationFailure('generation-command-error'));}
}
export function nlgDialogue(input,frame,context){
 try{
  if(!frame||frame.source!==String(input).normalize('NFC')||/[:：]/.test(input))return null;
  const dialogue=planConversation(frame,context);
  if(dialogue.strategy==='clarify')return result(clarificationText(dialogue),'nlg.clarify',['nlg.dialogue.clarify',dialogue.reason],{module:'nlg',confidence:'rule',generation:{ok:true,text:clarificationText(dialogue),strategy:dialogue.strategy,sourceFrame:frame,plans:[],rules:['nlg.dialogue.clarify'],validation:{status:'unverified',checks:[],reason:'clarification-not-fact'},unsupported:[]}});
  if(!dialogue.sentences.length)return null;
  const outcomes=dialogue.sentences.slice(0,2).map(generateSentence);
  if(!outcomes[0]?.ok)return null;
  const safe=outcomes.filter(x=>x.ok);const text=safe.map(x=>x.text).join(' ');
  const statuses=safe.map(x=>x.validation.status),status=statuses.includes('unverified')?'unverified':statuses.includes('compatible')?'compatible':'verified';
  return result(text,'nlg.dialogue',[dialogue.reason,...new Set(safe.flatMap(x=>x.rules))],{module:'nlg',confidence:'rule',generation:{ok:true,text,strategy:dialogue.strategy,sourceFrame:frame,plans:dialogue.sentences,items:outcomes,rules:[...new Set(safe.flatMap(x=>x.rules))],validation:{status,checks:safe.flatMap(x=>x.validation.checks),reason:'bounded-dialogue-roundtrip'},unsupported:outcomes.filter(x=>!x.ok).flatMap(x=>x.unsupported)}});
 }catch{return null;}
}
