import {generationMorphology,particleOK} from '../modules/korean-morphology.js';

export function quotedTopic(noun){
 return noun+(particleOK(noun,'은')?'은':'는');
}

const followups=new Map([
 ['learning','어떤 부분이 가장 기억에 남았나요?'],
 ['creation','어떤 목적으로 만드셨나요?'],
 ['movement','그곳에 대해 더 이야기해 주시겠어요?'],
 ['preference','어떤 점이 그렇게 느껴지세요?'],
 ['emotion','괜찮으시면 어떤 일이 있었는지 말씀해 주세요.'],
 ['evaluation','어떤 부분에서 그렇게 느끼셨나요?']
]);
const linkLabels=new Map([['고','연결'],['지만','대조'],['cause/sequence','원인 또는 순서'],['conditional','조건'],['려고','목적']]);
const object=word=>word+(particleOK(word,'을')?'을':'를');

function reportContent(frame){
 const stem=frame.predicate.slice(0,-1);
 const vowel=generationMorphology.vowels(frame.predicate)[0];
 const scope=frame.modality==='desire'?'desire':frame.modality;
 let ending=null;
 if(scope==='asserted'&&frame.aspect===null&&vowel&&generationMorphology.final(vowel)===0&&frame.tense==='past'){
  const past=generationMorphology.tail(vowel,20);
  ending=frame.polarity==='negative'?stem+'지 않았다고':past+'다고';
 }else if(scope==='desire'){
  const want=frame.polarity==='negative'?'싶지 않':'싶';
  ending=stem+'고 '+want+(frame.tense==='past'?'었다고':'다고');
 }else if(scope==='asserted'&&frame.aspect==='progressive'){
  ending=stem+'고 '+(frame.tense==='past'?'있었다고':'있다고');
 }
 if(!ending)return null;
 const actor=frame.explicitActor&&frame.actor!=='user'?frame.actor+(particleOK(frame.actor,'이')?'이':'가'):null;
 const theme=frame.theme&&object(frame.theme);
 return [actor,frame.time,frame.sourceLocation&&frame.sourceLocation+'에서',
  frame.location&&frame.location+'에서',frame.destination&&frame.destination+'에',
  frame.companion&&frame.companion+(particleOK(frame.companion,'과')?'과':'와'),
  frame.recipient&&frame.recipient+'에게',theme,ending].filter(Boolean).join(' ')+' 하셨군요.';
}

export function dialogueLanguage(frame,act,quiet){
 if(frame.clauses.length){
  const parts=frame.clauses.map((clause,i)=>{
   const link=frame.relations[i];
   return '‘'+clause.sourceSpan+'’'+(link?' ('+linkLabels.get(link.relation)+')':'');
  });
  const intro=act==='conditional'?'조건이 붙은 말씀입니다.':frame.epistemicStatus==='hypothetical'?'목적이 포함된 말씀입니다.':'말씀하신 내용을 절별로 나누었습니다.';
  return {text:intro+' '+parts.join(' / '),question:null};
 }
 const topicFamilies=['descriptive','state','evaluation','emotion','knowledge_state','need'];
 const canRealize=!topicFamilies.includes(frame.family)&&!frame.location&&!frame.sourceLocation&&!frame.sourceEntity;
 const text=(canRealize?reportContent(frame):null)??('‘'+frame.sourceSpan+'’라고 하셨군요.');
 let question=null;
 if(!quiet&&frame.lexicalStatus==='literal'&&frame.theme)question='‘'+frame.theme+'’'+
  (particleOK(frame.theme,'은')?'은':'는')+' 어떤 대상인가요?';
 else if(!quiet&&frame.polarity==='positive'&&frame.modality==='asserted'&&!frame.explicitActor){
  question=followups.get(act)??followups.get(frame.family)??null;
 }
 return {text,question};
}
