import {generationFailure,normalizePlan} from './sentence-plan.js';
const roleOrder=['time','source','destination','location','provider','recipient','companion','instrument','path','object','theme','quantity','manner','reason'];
const allowedParticles=new Set(['은','는','이','가','을','를','과','와','로','으로','에','에서','에게','께','에게서','한테','한테서','까지','께서','만','도','의','부터']);
const allowedOverrides={subject:['이','가','께서','은','는'],topic:['은','는'],object:['을','를'],theme:['을','를','은','는'],path:['을','를'],companion:['과','와'],direction:['로','으로'],destination:['로','으로','에','까지'],instrument:['로','으로'],location:['에','에서'],source:['에서','에게서','한테서'],provider:['에게서','에게','한테서','한테'],recipient:['에게','께','한테'],time:['에']};
const whWords={theme:'무엇',object:'무엇',path:'어디',time:'언제',location:'어디',source:'어디',destination:'어디',provider:'누구',recipient:'누구',instrument:'무엇',companion:'누구',manner:'어떻게',reason:'왜',quantity:'몇'};
function reject(code){throw new Error(code);}
function step(steps,rule,input,output,detail=''){steps.push({rule,input,output,detail});return output;}
export function createRealizer(morphology,profiles){
 const M=morphology;
 const allomorph=(word,a,b)=>{const f=M.final(word);if(f<0)reject('particle-final-unresolved');return f?a:b;};
 function selectParticle(noun,role,options={}){
  try{
   if(typeof noun!=='string'||noun.length>60||!/^[가-힣]+(?: [가-힣]+){0,4}$/.test(noun))reject('particle-final-unresolved');
   let p='',id='zero';
   switch(role){
    case 'topic':p=allomorph(noun,'은','는');id='topic';break;
    case 'subject':p=options.honorific?'께서':allomorph(noun,'이','가');id=options.honorific?'honorific':'subject';break;
    case 'object':case 'theme':case 'path':p=allomorph(noun,'을','를');id='object';break;
    case 'companion':p=allomorph(noun,'과','와');id='companion';break;
    case 'direction':case 'destination':case 'instrument':p=[0,8].includes(M.final(noun))?'로':'으로';id='direction';break;
    case 'location':p=options.stative?'에':'에서';id='location';break;
    case 'source':p='에서';id='source';break;
    case 'provider':p='에게서';id='source';break;
    case 'recipient':p='에게';id='recipient';break;
    case 'copula':p=allomorph(noun,'이에요','예요');id='copula';break;
    case 'time':case 'quantity':case 'manner':case 'reason':break;
    default:reject('unsupported-particle-role');
   }
   if(options.particle!=null){if(!allowedOverrides[role]?.includes(options.particle))reject('invalid-role-particle');p=options.particle;}
   if(p&&role!=='copula'&&!M.particleOK(noun,p))reject('invalid-particle-allomorph');
   const focus=options.focus??null;
   if(focus!==null&&!['exclusive','additive'].includes(focus))reject('unsupported-focus');
   let chain=p?[p]:[];
   if(focus){const marker=focus==='exclusive'?'만':'도';if(['은','는','이','가','을','를'].includes(p))chain=[marker];else chain=[...chain,marker];id='focus';}
   if(options.chain!==undefined){if(!Array.isArray(options.chain)||options.chain.length<1||options.chain.length>2||options.chain.some(x=>!allowedParticles.has(x))||focus)reject('invalid-particle-chain');chain=[...options.chain];if(chain[0]!==p&&!(chain[0]==='만'&&['object','theme','subject','topic'].includes(role)))reject('invalid-role-particle');if(chain[0]==='만'&&chain.length===2&&!(role==='subject'&&chain[1]==='이'||role==='topic'&&chain[1]==='은'||['object','theme'].includes(role)&&chain[1]==='을'))reject('invalid-role-particle');id='focus';}
   if(chain.length>1&&!M.chainOK(noun,chain))reject('invalid-particle-chain');
   if(chain.length===1&&role!=='copula'&&!M.particleOK(noun,chain[0]))reject('invalid-particle-allomorph');
   const pronoun=chain.length===1&&chain[0]==='가'?({나:'내가',저:'제가',너:'네가',누구:'누가'}[noun]):null;
   const text=pronoun??noun+chain.join('');
   return {ok:true,text,particle:chain.join(''),rule:'nlg.particle.'+(pronoun?'pronoun':id),chain};
  }catch(e){return {ok:false,text:'',reason:e.message};}
 }
 function stemData(lemma,sense){
  const pos=M.pos(lemma);const s=lemma.slice(0,-1),f=M.final(s);
  if(!['동사','형용사','보조 용언'].includes(pos)||f<0||!lemma.endsWith('다'))reject('predicate-not-in-morphology');
  const vowels=M.vowels(lemma);const irregular=M.irregular(lemma),regular=M.regular(lemma);
  if(lemma==='묻다'&&!['ask','bury'].includes(sense))reject('predicate-sense-unresolved');
  const a=lemma==='묻다'&&sense==='bury'?vowels.find(v=>v!=='물어'):vowels[0];
  if(!a||M.final(a)!==0)reject('vowel-form-unreviewed');
  const useIrregular=!!irregular&&!(lemma==='묻다'&&sense==='bury');
  let u,l,drop=f===8?M.tail(s,0):s;
  if(f===0||f===8){u=drop;l=f===8?s:M.tail(s,8);}
  else if(useIrregular&&f===7){const d=M.tail(s,8);u=d+'으';l=d+'을';}
  else if(useIrregular&&f===17&&(a.endsWith('워')||a.endsWith('와'))){u=a.slice(0,-1)+'우';l=M.tail(u,8);}
  else if(useIrregular&&f===19){const d=M.tail(s,0);u=d+'으';l=d+'을';}
  else if(useIrregular&&f===27){u=M.tail(s,0);l=M.tail(u,8);}
  else if(![7,17,19,27].includes(f)||regular){u=s+'으';l=s+'을';}
  else reject('consonant-stem-unreviewed');
  return {lemma,s,f,drop,a,past:M.tail(a,20),u,l,pos,irregular:useIrregular};
 }
 function inflect(lemma,features,steps){
  const {speechLevel:speech,tense,purpose,honorific,sense}=features;
  const d=stemData(lemma,sense);const action=d.pos==='동사'||d.pos==='보조 용언'&&!['있다','싶다','않다'].includes(lemma);
  if(d.irregular)step(steps,'nlg.verb.irregular',lemma,d.a,'Reviewed shared irregular dictionary');
  step(steps,'nlg.verb.vowels',lemma,d.a,'First reviewed vowel form; ambiguous 묻다 requires sense');
  const h=d.u+'시';const hf=honorific?h:d.s;const past=honorific?d.u+'셨':d.past;
  if(honorific)step(steps,'nlg.verb.honorific',d.s,h);
  if(purpose==='command'){
   if(!action||tense==='past'||tense==='prospective')reject('unsupported-command');
   const form=speech==='formal'?d.u+'십시오':speech==='polite'?d.u+'세요':speech==='plain'?(lemma==='가다'?'가라':lemma==='오다'?'와라':d.a+'라'):d.a;
   return step(steps,'nlg.verb.present',lemma,form,'Directive, not assertion');
  }
  if(tense==='prospective'){
   const l=honorific?d.u+'실':d.l;
   const end=purpose==='acknowledgement'?' 예정이군요':purpose==='question'?(speech==='formal'?' 것입니까':speech==='casual'?' 거니':speech==='plain'?' 것인가':' 건가요'):(speech==='formal'?' 것입니다':speech==='casual'?' 거야':speech==='plain'?' 것이다':' 거예요');
   return step(steps,'nlg.verb.future',lemma,l+end);
  }
  if(purpose==='acknowledgement'){
   const end=tense==='past'?past+'군요':honorific?h+(action?'는군요':'군요'):(action?d.drop+'는군요':d.s+'군요');
   return step(steps,'nlg.verb.ack',lemma,end,'Reported perspective, not independently verified');
  }
  if(tense==='past'){
   const end=purpose==='question'?({formal:'습니까',polite:'나요',casual:'니',plain:'느냐'}[speech]):({formal:'습니다',polite:'어요',casual:'어',plain:'다'}[speech]);
   return step(steps,'nlg.verb.past',lemma,past+end);
  }
  if(purpose==='question'){
   const drop=honorific?h:d.drop;
   const out=speech==='formal'?(M.final(drop)===0?M.tail(drop,17)+'니까':drop+'습니까'):speech==='polite'?(action?drop+'나요':honorific?h+'나요':d.a+'요'):speech==='casual'?drop+'니':drop+(action?'느냐':'냐');
   return step(steps,'nlg.verb.question',lemma,out);
  }
  const drop=honorific?h:d.drop;
  let out;
  if(speech==='formal')out=M.final(drop)===0?M.tail(drop,17)+'니다':drop+'습니다';
  else if(speech==='polite')out=honorific?d.u+'세요':lemma==='아니다'?'아니에요':d.a+'요';
  else if(speech==='casual')out=honorific?d.u+'셔':d.a;
  else if(speech==='plain')out=action?(M.final(drop)===0?M.tail(drop,4)+'다':drop+'는다'):hf+'다';
  return step(steps,'nlg.verb.present',lemma,out);
 }
 function copula(p,steps){
  const n=p.predicate.complement;
  if(p.modality.length||p.purpose==='command'||p.honorific||p.tense==='prospective')reject('copula-combination-unreviewed');
  if(p.predicate.lemma==='아니다'){
   const prefix=n?selectParticle(n,'subject'):null;
   if(prefix&&!prefix.ok)reject(prefix.reason);
   const speech=p.speechLevel,q=p.purpose==='question';
   const form=p.tense==='past'?(q?({formal:'아니었습니까',polite:'아니었나요',casual:'아니었니',plain:'아니었느냐'}[speech]):({formal:'아니었습니다',polite:'아니었어요',casual:'아니었어',plain:'아니었다'}[speech])):q?({formal:'아닙니까',polite:'아닌가요',casual:'아니니',plain:'아닌가'}[speech]):({formal:'아닙니다',polite:'아니에요',casual:'아니야',plain:'아니다'}[speech]);
   return step(steps,'nlg.verb.copula',n??'아니다',(prefix?prefix.text+' ':'')+form);
  }
  const f=M.final(n),s=p.speechLevel,q=p.purpose==='question';if(f<0)reject('copula-final-unresolved');
  let end;
  if(p.purpose==='acknowledgement')end=p.tense==='past'?(f?'이었군요':'였군요'):'이군요';
  else if(p.tense==='past')end=(f?'이었':'였')+(q?({formal:'습니까',polite:'나요',casual:'니',plain:'느냐'}[s]):({formal:'습니다',polite:'어요',casual:'어',plain:'다'}[s]));
  else end=q?({formal:'입니까',polite:'인가요',casual:'이니',plain:'인가'}[s]):({formal:'입니다',polite:f?'이에요':'예요',casual:f?'이야':'야',plain:'이다'}[s]);
  return step(steps,'nlg.verb.copula',n,n+end);
 }
 function predicate(p,steps){
  const lemma=p.predicate.lemma;
  if(['이다','아니다'].includes(lemma))return copula(p,steps);
  const modal=p.modality[0],d=stemData(lemma,p.predicate.sense);
  if(modal==='prohibition'||p.purpose==='command'&&p.polarity==='negative'){
   if(d.pos==='형용사')reject('adjective-directive-unreviewed');
   return step(steps,'nlg.verb.prohibition',lemma,d.s+'지 '+({casual:'마',polite:'마세요',formal:'마십시오',plain:'마라'}[p.speechLevel]));
  }
  if(p.polarity==='negative'&&modal!=='inability')return step(steps,'nlg.verb.negative',lemma,d.s+'지 '+inflect('않다',p,steps));
  if(modal==='desire'||modal==='progress'){
   if(d.pos==='형용사')reject('state-modal-unreviewed');
   return step(steps,'nlg.verb.'+modal,lemma,d.s+'고 '+inflect(modal==='desire'?'싶다':p.honorific?'계시다':'있다',modal==='progress'&&p.honorific?{...p,honorific:false}:p,steps));
  }
  if(modal==='ability'||modal==='inability'){
   if(d.pos==='형용사')reject('state-modal-unreviewed');
   return step(steps,'nlg.verb.ability',lemma,d.l+' 수 '+inflect(modal==='ability'?'있다':'없다',p,steps));
  }
  if(modal==='obligation')return step(steps,'nlg.verb.obligation',lemma,d.a+'야 '+inflect('하다',p,steps));
  return inflect(lemma,{...p,sense:p.predicate.sense},steps);
 }
 function connective(p,relation,steps){
  if(!['sequence','contrast','condition','cause_or_sequence'].includes(relation)||p.honorific||p.modality.length||p.polarity!=='positive'||p.tense==='prospective'||['이다','아니다'].includes(p.predicate.lemma))reject('clause-connective-unreviewed');
  const d=stemData(p.predicate.lemma,p.predicate.sense);let text;
  if(relation==='condition'){if(p.tense==='past')reject('past-condition-unreviewed');text=(d.f===8?d.s:d.u)+'면';}
  else if(relation==='cause_or_sequence'){if(p.tense==='past')reject('causal-tense-unreviewed');text=d.a+'서';}
  else text=(p.tense==='past'?d.past:d.s)+(relation==='sequence'?'고':'지만');
  return step(steps,'nlg.verb.connective',p.predicate.lemma,text,relation);
 }
 function realize(input,connection=null){
  const normalized=normalizePlan(input);if(!normalized.ok)return normalized;const p=normalized.plan;
  const steps=[],omitted=[];try{
   const profile=profiles.get(p.predicate.lemma);const parts=[];const usedFocus=new Set();
   const focusFor=(role,lemma)=>{const i=p.focus.findIndex(f=>f.target===role&&f.lemma===lemma);if(i<0)return null;if(usedFocus.has(i))reject('focus-target-multiple');usedFocus.add(i);return p.focus[i].type;};
   const wh=p.requestedRole;let whUsed=false;
   function add(noun,role,original,opts={}){
    const focus=focusFor(role,original??noun);
    const particle=opts.particle;
    if(role==='destination'&&p.predicate.lemma==='도착하다'&&!particle)opts.particle='에';
    const q=selectParticle(noun,role,{...opts,focus});if(!q.ok)reject(q.reason);
    let text=q.text;if(role==='companion')text+=' 함께';
    parts.push(step(steps,q.rule,noun,text,role));
   }
   if(p.subject){
    const s=p.subject;
    const ref=s.referent==='addressee'?p.perspective.addressee:s.referent;
    let noun=s.lemma;
    if(ref===p.perspective.speaker)noun=['formal','polite'].includes(p.speechLevel)?'저':'나';
    else if(ref===p.perspective.addressee){if(!s.omit&&(p.perspective.speaker==='logos'||['formal','polite'].includes(p.speechLevel)))reject('address-form-unresolved');if(!s.omit)noun='너';}
    else if(!s.omit&&['나','저','너','당신'].includes(noun))reject('pronoun-referent-unresolved');
    if(s.omit){if(p.focus.some(f=>f.lemma===s.lemma&&['subject','topic',profile?.subjectRole].includes(f.target)))reject('focused-subject-omission');omitted.push({role:'subject',referent:s.referent,reason:'explicit-plan-omission'});}
    else{
     if(!noun)reject('unresolved-subject');
     if(wh&&(wh==='subject'||wh===profile?.subjectRole)){noun='누구';whUsed=true;}
     const topic=!!s.particle&&['은','는'].includes(s.particle);
     const focusRole=p.focus.some(f=>f.target===profile?.subjectRole&&f.lemma===s.lemma)?profile.subjectRole:topic?'topic':'subject';
     const focus=focusFor(focusRole,s.lemma);
     const q=selectParticle(noun,topic?'topic':'subject',{honorific:p.honorific&&ref!==p.perspective.speaker,focus});if(!q.ok)reject(q.reason);
     parts.push(step(steps,q.rule,noun,q.text,'subject'));
    }
   }else{omitted.push({role:'subject',referent:'unknown',reason:'no-source-binding'});if(wh&&(wh==='subject'||wh===profile?.subjectRole)){add('누구','subject',null);whUsed=true;}}
   const args=[...p.arguments];if(p.time.expression)args.push({role:'time',lemma:p.time.expression,particle:null});
   if(wh&&!whUsed){
    const existing=args.filter(a=>a.role===wh);
    if(existing.length>1)reject('question-target-multiple');
    if(p.focus.some(f=>f.target===wh))reject('question-focus-scope-unresolved');
    if(existing.length){if(!p.detailQuestion||wh!=='theme')reject('role-already-known');existing[0]={...existing[0]};const i=args.findIndex(a=>a.role===wh);args[i]={...args[i],lemma:'어떤 '+args[i].lemma};whUsed=true;}
    else{if(!whWords[wh]||wh==='quantity')reject('unsupported-wh-role');args.push({role:wh,lemma:whWords[wh],particle:null});whUsed=true;}
   }
   if(wh&&!whUsed)reject('question-role-unresolved');
   for(const a of args.sort((a,b)=>roleOrder.indexOf(a.role)-roleOrder.indexOf(b.role))){
    if(!roleOrder.includes(a.role))reject('argument-role-unreviewed');
    if(['theme','object'].includes(a.role)&&profile&&!profile.objectRole)reject('predicate-object-role-mismatch');
    if(['source','destination','path'].includes(a.role)&&profile?.type!=='motion')reject('predicate-motion-role-mismatch');
    if(a.role==='recipient'&&profile?.type!=='transfer'||a.role==='provider'&&profile?.type!=='receipt')reject('predicate-transfer-role-mismatch');
    if(a.role==='instrument'&&profile&&!profile.instruments&&profile.type!=='motion')reject('predicate-instrument-role-mismatch');
    if(a.role==='reason'&&a.lemma!=='왜')reject('reason-attachment-unreviewed');
    if(a.role==='quantity'&&!args.some(x=>['theme','object','path'].includes(x.role)))reject('quantity-target-unresolved');
    if(a.role==='quantity'){
     const idx=parts.length-1;
     if(idx<0)reject('quantity-target-unresolved');
     const targets=args.filter(x=>['theme','object','path'].includes(x.role));if(targets.length!==1)reject('quantity-target-unresolved');const target=targets[0];
     const last=parts[idx];
     // Quantity follows the noun; move its object particle onto the counter phrase.
     const q=selectParticle(target.lemma,'object');if(!q.ok||last!==q.text||p.focus.some(f=>f.target===target.role))reject('quantity-attachment-unreviewed');
     const count=selectParticle(a.lemma,'object');if(!count.ok)reject(count.reason);
     parts[idx]=step(steps,'nlg.plan.order',last,target.lemma+' '+count.text,'quantity modifies object');continue;
    }
    const stative=['있다','없다'].includes(p.predicate.lemma);
    add(a.lemma,a.role,a.lemma,{particle:a.particle,stative});
   }
   if(usedFocus.size!==p.focus.length)reject('focus-target-unresolved');
   parts.push(connection?connective(p,connection,steps):predicate(p,steps));
   const text=parts.join(' ')+(connection?'':p.purpose==='question'?'?':'.');if(text.length>600)reject('output-limit');
   return {ok:true,text,plan:p,rules:[...new Set(['nlg.plan.order','nlg.plan.perspective',...steps.map(s=>s.rule),...(p.focus.length?['nlg.plan.focus']:[])])],steps,omitted,validation:{status:'unverified',checks:[],reason:'roundtrip-not-run'},unsupported:[]};
  }catch(e){return {...generationFailure(e.message),plan:p,steps,omitted};}
 }
 function generateConjugation(lemma,features={}){
  const normalized=normalizePlan({predicate:{lemma,sense:features.sense,complement:features.complement},purpose:features.purpose??'statement',tense:features.tense??'present',speechLevel:features.speechLevel??'polite',polarity:features.polarity??'positive',modality:features.modality??[],honorific:features.honorific??false,epistemicStatus:features.purpose==='acknowledgement'?'user_report':undefined});
  if(!normalized.ok)return normalized;
  const p=normalized.plan,steps=[];
  try{const text=predicate(p,steps);return {ok:true,text,plan:p,steps,rules:[...new Set(steps.map(x=>x.rule))],omitted:[],validation:{status:'unverified',checks:[],reason:'conjugation-only'},unsupported:[]};}catch(e){return generationFailure(e.message);}
 }
 return Object.freeze({selectParticle,generateConjugation,realize});
}
