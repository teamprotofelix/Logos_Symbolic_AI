// Bounded language access to the existing public symbolic engine. No facts are added.
import {publicReasoningSnapshot} from '../data/reasoning-knowledge.js';
import {bundledKnowledgePacks,currentKnowledgeCatalog} from '../knowledge/catalog.js';
import {replayProof} from '../reasoning/proof.js';
import {knowledge} from '../modules/knowledge.js';
import {logicQuery} from '../modules/logic.js';
import {canonicalReasoning,reasoningFingerprint,deepFreezeReasoning} from '../reasoning/schema.js';
export const languageVersion='1.0.2';
const publicWords={
 whale:['whale','whales'],dolphin:['dolphin','dolphins'],human:['human','humans','person','people'],cat:['cat','cats'],dog:['dog','dogs'],mammal:['mammal','mammals'],vertebrate:['vertebrate','vertebrates'],sparrow:['sparrow','sparrows'],penguin:['penguin','penguins'],bird:['bird','birds'],shark:['shark','sharks'],fish:['fish','fishes'],animal:['animal','animals'],life:['living thing','living things','life'],rose:['rose','roses'],plant:['plant','plants'],square:['square','squares'],rectangle:['rectangle','rectangles'],quadrilateral:['quadrilateral','quadrilaterals'],polygon:['polygon','polygons']
};
const extraPlural={'computing.binarysearch':['binary searches'],'computing.search':['search algorithms'],'computing.algorithm':['algorithm classes'],'computing.tree':['binary trees'],'computing.bst':['binary search trees'],'computing.structure':['data structures'],'computing.stack':['stacks'],'computing.queue':['queues'],'computing.array':['arrays'],'computing.linear':['linear searches'],'computing.list':['linked lists'],'astronomy.planet':['solar system planets'],'astronomy.terrestrial':['terrestrial planets'],'astronomy.gasgiant':['gas giants'],'astronomy.icegiant':['ice giants'],'astronomy.dwarf':['dwarf planets'],'measurement.si':['si units'],'measurement.base':['si base units'],'measurement.derived':['si derived units']};
const key=s=>s.normalize('NFC').toLowerCase().trim().replace(/ +/g,' ');
const englishAlias=s=>/^[A-Za-z][A-Za-z0-9 ._-]{0,119}$/.test(s);
const cleanAlias=s=>typeof s==='string'&&s.length<=120&&/^[\p{L}\p{N} ._()-]+$/u.test(s);
let lexicon=null;
function dictionary(){
 if(lexicon)return lexicon;
 const rows=[],byId=new Map(),byAlias=new Map();
 function add(id,domain,kind,ko,en,aliases,plurals=[]){
  const names=[...new Set([id,ko,...aliases,...en,...plurals].filter(cleanAlias).map(key))].sort();
  const row=deepFreezeReasoning({id,domain,kind,ko,en:en[0]??null,aliases:names,plurals:plurals.map(key)});
  if(byId.has(id))throw Error('duplicate-language-id');
  rows.push(row);byId.set(id,row);
  for(const a of names){if(!byAlias.has(a))byAlias.set(a,[]);byAlias.get(a).push(row);}
 }
 for(const e of publicReasoningSnapshot.entities){const w=publicWords[e.id.slice(6)]??[];add(e.id,'public',e.kind,e.label,w.slice(0,1),[...e.aliases,...w],w.slice(1).filter(x=>x!=='person'&&x!=='life'));}
 for(const p of bundledKnowledgePacks)for(const e of p.entries){const en=e.aliases.filter(englishAlias);add(e.id,'pack',e.kind,e.label,en,e.aliases,extraPlural[e.id]??[]);}
 for(const e of knowledge){const en=[e.title,...e.aliases].filter(englishAlias);add(e.id,'archive','description',e.title,en,e.aliases);}
 const digest=reasoningFingerprint({version:languageVersion,rows});
 lexicon={rows,byId,byAlias,digest};return lexicon;
}
export function lexiconStats(){const d=dictionary();return {version:languageVersion,digest:d.digest,concepts:d.rows.length,bilingual:d.rows.filter(r=>r.en).length,aliases:d.byAlias.size,collisions:[...d.byAlias].filter(([,v])=>v.length>1).map(([alias,rows])=>({alias,ids:rows.map(r=>r.id)}))};}
function lookup(alias,purpose){if(!cleanAlias(alias))return [];return (dictionary().byAlias.get(key(alias))??[]).filter(r=>purpose==='classification'?r.domain!=='archive':purpose==='definition'?r.domain!=='public':true);}
function label(id){const r=dictionary().byId.get(id);return r?.en??id;}
const legacyCommand=/^(?:기억|사건|문맥|학습\s*제안|단어|어휘|형태소|형태|의미|문장\s*생성|논리\s*질의|지식\s*(?:팩|검색|출처|논리)|복합\s*질의|계산)\s*[:：]/u;
const englishStart=/^(?:what|which|who|when|where|how|is|are|was|were|do|does|did|can|could|may|might|should|would|will|why|tell|define|convert|compare|calculate|remember|forget|delete|save|store|search|explain|if|all|every|some|no|not|please)\b/i;
const unsafe=/[\p{Cc}\p{Cf}\p{Cs}]/u;
export function detectLanguage(raw){
 const s=typeof raw==='string'?raw:'',t=s.trim().normalize('NFC'),hangul=/\p{Script=Hangul}/u.test(t),latin=/[A-Za-z]/.test(t);
 const info=(code,candidates,reason,uncertain=false)=>({code,candidates,reason,uncertain,supported:code!=='unsupported'});
 if(!t)return info('und',[],'empty',true);
 // Explicit legacy Korean commands may contain names, code, or foreign-language data.
 if(legacyCommand.test(t)||/^[가-힣][가-힣 ]{0,24}\s*[:：]/u.test(t)||/^내\s*이름은\s/u.test(t))return info('ko',['ko'],'registered Korean command');
 if([...t].some(c=>/\p{L}/u.test(c)&&!/\p{Script=Hangul}|\p{Script=Latin}/u.test(c)))return info('unsupported',[],'unsupported-script',true);
 if(hangul&&!englishStart.test(t))return info('ko',['ko'],'Korean syntax');
 if(hangul&&latin)return info('mixed',['ko','en'],'English question syntax with Korean terms');
 if(/^[0-9.+\-*/()%×÷− ]+$/.test(t))return info('und',['ko','en'],'language-neutral arithmetic');
 if(englishStart.test(t))return info('en',['en'],'bounded English intent marker');
 if(/^[A-Za-z][A-Za-z0-9 ._?!-]*$/.test(t))return info('und',['en'],'Latin token or legacy alias; language not established',true);
 return info('und',[],'unrecognized-language',true);
}
function tokens(s){return Array.from(s.matchAll(/[\p{L}\p{N}_.-]+|[^\s]/gu),m=>({text:m[0],start:m.index,end:m.index+m[0].length}));}
function core(intent,fields){return deepFreezeReasoning({schemaVersion:'1.0',intent,...fields});}
function baseFrame(raw,d){return {version:languageVersion,language:d.code,languageDetection:d,tokens:tokens(raw),status:'legacy',diagnostic:null,canonical:null,route:null,routeRequired:false,lexiconDigest:null};}
function resolved(frame,canonical,route,routeRequired=false){return {...frame,status:'resolved',canonical,route,routeRequired,lexiconDigest:dictionary().digest};}
function held(frame,diagnostic,candidates=[]){return {...frame,status:'withheld',diagnostic,candidates};}
function classification(frame,a,b,polarity,routeRequired=false,intent='classification'){
 if(a.domain!==b.domain||b.kind!=='class'||!['class','individual'].includes(a.kind))return held(frame,'scope-or-type-mismatch');
 const predicateId=a.kind==='individual'?'instance_of':'is_a',contextId=a.domain==='pack'?'pack':'public';
 // Public facts are timeless; active pack facts are evaluated at the exact
 // immutable catalog query time, not a guessed local clock or proof field.
 const at=contextId==='pack'?currentKnowledgeCatalog().queryTime:null;
 const canonical=core(intent,{predicateId,typedArguments:[a.id,b.id],polarity,modality:'assertion-query',contextId,scope:'default',at});
 const prefix=contextId==='pack'?'지식 논리: ':'논리 질의: ';
 return resolved(frame,canonical,prefix+a.id+' | '+(polarity==='negative'?'not ':'')+predicateId+' | '+b.id,routeRequired);
}
function definition(frame,term,routeRequired=false){
 const rows=lookup(term,'definition');
 if(rows.length!==1)return held(frame,rows.length?'ambiguous-alias':'unknown-concept',rows.map(r=>r.id));
 const a=rows[0],canonical=core('definition',{typedArguments:[a.id],contextId:a.domain,scope:'default',at:a.domain==='pack'?currentKnowledgeCatalog().queryTime:null});
 return resolved(frame,canonical,a.domain==='pack'?'지식팩: '+a.id:a.ko,routeRequired);
}
function articleOK(article,term){
 if(!['a','an'].includes(article)||!englishAlias(term))return true;
 // Bounded reviewed pronunciation exceptions for registered technical aliases.
 const startsVowel=/^[aeiou]/.test(term)&&!/^(?:uni(?:t|vers)|use|user|euro|one)/.test(term)||/^(?:si(?: |$)|hbm(?: |$)|html(?: |$)|llm(?: |$)|hour(?: |$))/.test(term);
 return article===(startsVowel?'an':'a');
}
function noun(text){
 const m=/^(?:(a|an|the) )?(.+)$/.exec(text);
 if(!m||!cleanAlias(m[2])||/\b(?:all|every|some|no|not|any|if|may|can|could|must|or|and|except|only)\b/.test(m[2]))return null;
 if(!articleOK(m[1],m[2]))return null;
 return {article:m[1]??null,term:m[2]};
}
function classificationEnglish(frame,s){
 const m=/^(is|are) (.+)$/.exec(s);
 if(!m)return null;
 const words=m[2].split(' '),hits=[];
 for(let i=1;i<words.length;i++){
  const left=noun(words.slice(0,i).join(' ')),rightWords=words.slice(i),negative=rightWords[0]==='not';
  const right=noun((negative?rightWords.slice(1):rightWords).join(' '));
  if(!left||!right)continue;
  for(const a of lookup(left.term,'classification'))for(const b of lookup(right.term,'classification')){
   const plural=a.plurals.includes(key(left.term)),objectPlural=b.plurals.includes(key(right.term));
   // English plurals are explicitly registered; fish is a reviewed invariant.
   if(a.domain!==b.domain||b.kind!=='class'||(left.article==='a'||left.article==='an')&&plural||(right.article==='a'||right.article==='an')&&objectPlural)continue;
   if(a.kind==='individual'&&m[1]!=='is')continue;
   if(a.kind==='class'&&englishAlias(left.term)&&left.term!=='fish'&&((m[1]==='are')!==plural))continue;
   if(m[1]==='are'&&(right.article==='a'||right.article==='an'))continue;
   if(englishAlias(right.term)&&right.term!=='fish'&&right.term!=='life'&&((m[1]==='are')!==objectPlural))continue;
   hits.push({a,b,negative});
  }
 }
 if(hits.length!==1)return held(frame,hits.length?'ambiguous-alias':'unknown-concept-or-grammar',hits.map(x=>x.a.id+'|'+x.b.id));
 const {a,b,negative}=hits[0];return classification(frame,a,b,negative?'negative':'positive',true);
}
const units=new Map(Object.entries({mm:'mm',millimeter:'mm',millimeters:'mm',cm:'cm',centimeter:'cm',centimeters:'cm',m:'m',meter:'m',meters:'m',metre:'m',metres:'m',km:'km',kilometer:'km',kilometers:'km',kilometre:'km',kilometres:'km',g:'g',gram:'g',grams:'g',kg:'kg',kilogram:'kg',kilograms:'kg',s:'s',second:'s',seconds:'s',min:'min',minute:'min',minutes:'min',h:'h',hour:'h',hours:'h'}));
const number='-?(?:0|[1-9]\\d{0,12})(?:\\.\\d{1,9})?';
const quantity='('+number+')\\s*([a-z]+)';
const qty=(value,unitId)=>({value,unitId});
function planFrame(frame,intent,mode,inputs,fields={}){
 const canonical=core(intent,{operator:intent==='comparison'?'compare':'calculate',mode,inputs,contextId:'public',scope:'default',at:null,...fields});
 const steps=[{id:'answer',operator:canonical.operator,mode,inputs:inputs.map(literal=>({literal}))}];
 return resolved(frame,canonical,'복합 질의: '+JSON.stringify({steps,outputIds:['answer']}),true);
}
function convert(frame,v,from,to){const a=units.get(from),b=units.get(to);if(!a||!b)return held(frame,'unsupported-unit');return planFrame(frame,'conversion','add',[qty('0',b),qty(v,a)],{targetUnit:b});}
function mathEnglish(frame,s){
 let m=new RegExp('^convert '+quantity+' to ([a-z]+)$').exec(s);
 if(m)return convert(frame,m[1],m[2],m[3]);
 m=new RegExp('^how many ([a-z]+) (?:are|is) in '+quantity+'$').exec(s);
 if(m)return convert(frame,m[2],m[3],m[1]);
 m=new RegExp('^(?:which is larger,? '+quantity+' or '+quantity+'|compare '+quantity+' (?:and|with) '+quantity+')$').exec(s);
 if(m){const [a,au,b,bu]=m[1]!==undefined?m.slice(1,5):m.slice(5,9),u=units.get(au),v=units.get(bu);if(!u||!v)return held(frame,'unsupported-unit');return planFrame(frame,'comparison','gt',[qty(a,u),qty(b,v)]);}
 m=new RegExp('^(?:what is |calculate )('+number+') (plus|minus|times|multiplied by|divided by) ('+number+')$').exec(s);
 if(m){const modes={plus:'add',minus:'sub',times:'mul','multiplied by':'mul','divided by':'div'};return planFrame(frame,'arithmetic',modes[m[2]],[qty(m[1],'1'),qty(m[3],'1')]);}
 return null;
}
function korean(frame,s,prior){
 let m=new RegExp('^'+quantity+'(?:은|는) 몇 ([a-z]+)(?:인가(?:요)?|입니까)$','u').exec(s);
 if(m)return convert(frame,m[1],m[2],m[3]);
 m=new RegExp('^'+quantity+'(?:와|과) '+quantity+' 중 (?:어느 것이|무엇이) 더 큰가(?:요)?$','u').exec(s);
 if(m){const a=units.get(m[2]),b=units.get(m[4]);return a&&b?planFrame(frame,'comparison','gt',[qty(m[1],a),qty(m[3],b)]):held(frame,'unsupported-unit');}
 m=new RegExp('^('+number+') (더하기|빼기|곱하기|나누기) ('+number+')(?:은|는)? (?:얼마인가(?:요)?|얼마야)$','u').exec(s);
 if(m)return planFrame(frame,'arithmetic',{'더하기':'add','빼기':'sub','곱하기':'mul','나누기':'div'}[m[2]],[qty(m[1],'1'),qty(m[3],'1')]);
 if(/^그 근거를 알려줘$/.test(s))return follow(frame,prior,'explanation');
 m=/^(.+?)(?:은|는|이|가) 어떤 (.+?)(?:인가(?:요)?|입니까)$/u.exec(s);
 if(m){const a=lookup(m[1],'classification'),b=lookup(m[2],'classification');if(a.length===1&&b.length===1)return classification(frame,a[0],b[0],'positive',true,'supertype');return held(frame,'unknown-concept-or-grammar');}
 const raw=s+'?';let q=logicQuery(raw);
 if(/^지식\s*논리\s*[:：]/u.test(s)){
  const fields=s.replace(/^지식\s*논리\s*[:：]\s*/u,'').split('|').map(x=>x.trim());
  const p=/^(not )?(is_a|instance_of)$/.exec(fields[1]??'');
  if(fields.length===3&&p){
   const a=lookup(fields[0],'classification').filter(r=>r.domain==='pack'),b=lookup(fields[2],'classification').filter(r=>r.domain==='pack');
   if(a.length===1&&b.length===1&&p[2]===(a[0].kind==='individual'?'instance_of':'is_a'))return classification(frame,a[0],b[0],p[1]?'negative':'positive');
  }
  return frame;
 }
 if(q&&!q.error&&q.predicateId==='is_a'){
  const a=lookup(q.subject,'classification').filter(r=>r.domain==='public'),b=lookup(q.object,'classification').filter(r=>r.domain==='public');
  if(a.length===1&&b.length===1)return classification(frame,a[0],b[0],q.polarity);
 }
 m=/^(.+?)(?:은|는|이|가) (.+?)(?:이|가) 아닌가(?:요)?$/u.exec(s);
 let polarity='negative';
 if(!m){m=/^(.+?)(?:은|는|이|가) (.+?)(?:인가(?:요)?|입니까)$/u.exec(s);polarity='positive';}
 if(m){
  const a=lookup(m[1],'classification'),b=lookup(m[2],'classification');
  if(a.length===1&&b.length===1&&a[0].domain==='pack'&&b[0].domain==='pack')return classification(frame,a[0],b[0],polarity,true);
 }
 m=/^(.+?)(?:이란|란|은|는|이|가)\s*(?:무엇인가(?:요)?|뭐야|무엇이야|무엇입니까)$/u.exec(s);
 if(m){const f=definition(frame,m[1]);return f.status==='resolved'?f:frame;}
 m=/^지식팩\s*[:：]\s*(.+)$/u.exec(s);
 if(m){const f=definition(frame,m[1]);return f.status==='resolved'&&f.canonical.contextId==='pack'?f:frame;}
 return frame;
}
function follow(frame,prior,intent,term=null){
 if(!prior||prior.lexiconDigest!==dictionary().digest||!prior.canonical)return held(frame,'stale-language-context');
 const c=prior.canonical;
 // A new UTC day is a different pack query, even if snapshot IDs coincide.
 if(c.contextId==='pack'&&c.at!==currentKnowledgeCatalog().queryTime)return held(frame,'stale-language-context');
 if(intent==='explanation')return resolved(frame,core('explanation',{referencedMeaning:c}), '근거는?',true);
 if(intent==='related'&&c.intent==='definition')return resolved(frame,core('related',{typedArguments:c.typedArguments,contextId:c.contextId,scope:c.scope,at:c.at}), '더 알려줘',true);
 if(intent==='followup'&&['classification','supertype'].includes(c.intent)){
  const a=lookup(term,'classification'),b=dictionary().byId.get(c.typedArguments[1]);
  if(a.length!==1||!b)return held(frame,a.length?'ambiguous-alias':'unknown-concept',a.map(r=>r.id));
  return classification(frame,a[0],b,c.polarity,true,c.intent);
 }
 return held(frame,'unresolved-reference');
}
function english(frame,s,prior){
 const math=mathEnglish(frame,s);if(math)return math;
 if(/^(?:why|why is that true|explain the reasoning)$/.test(s))return follow(frame,prior,'explanation');
 if(/^(?:tell me more about it|tell me more)$/.test(s))return follow(frame,prior,'related');
 let m=/^what about (.+)$/.exec(s);
 if(m){const n=noun(m[1]);return n?follow(frame,prior,'followup',n.term):held(frame,'unsupported-grammar');}
 m=/^what kind of (.+) is (.+)$/.exec(s);
 if(m){const a=noun(m[2]),b=noun(m[1]);if(a&&b){const aa=lookup(a.term,'classification'),bb=lookup(b.term,'classification');if(aa.length===1&&bb.length===1)return classification(frame,aa[0],bb[0],'positive',true,'supertype');}return held(frame,'unknown-concept-or-grammar');}
 const c=classificationEnglish(frame,s);if(c)return c;
 m=/^(?:what (?:is|are)|define) (.+)$/.exec(s);
 if(m){const n=noun(m[1]);return n?definition(frame,n.term,true):held(frame,'unsupported-grammar');}
 return held(frame,'unsupported-grammar');
}
// Explicit registry. Korean legacy grammar is not replaced.
export const languageAdapters=Object.freeze({
 ko:Object.freeze({languageCode:'ko',version:languageVersion,analyze:korean}),
 en:Object.freeze({languageCode:'en',version:languageVersion,analyze:english}),
 mixed:Object.freeze({languageCode:'mixed',version:languageVersion,analyze:english})
});
export function analyzeLanguage(input,prior=null){
 const raw=typeof input==='string'?input:'',d=detectLanguage(raw);
 const f=baseFrame(raw.slice(0,1200),d);
 if(!raw.trim()||raw.length>1200)return held(f,'invalid-input');
 if(d.code==='unsupported')return held(f,'unsupported-language');
 if(d.code==='ko'){
  // Do not reinterpret the payload of memory, user reports, or other legacy commands.
  if(unsafe.test(raw)||legacyCommand.test(raw)&&!/^논리\s*질의|^지식\s*(?:팩|논리)/u.test(raw.trim()))return f;
  return korean(f,raw.trim().normalize('NFC').toLowerCase().replace(/ +/g,' ').replace(/[?？.!。]+$/u,''),prior);
 }
 if(d.code==='und')return f;
 // Preserve the original exact arithmetic command for symbolic expressions.
 if(/^calculate\s*[:：]?\s*[0-9.()+\-*/%×÷−\s]+[?=]?$/i.test(raw.trim()))return f;
 if(unsafe.test(raw)||/[<>{}\[\]\\;"'“”‘’]/u.test(raw)||/[^\p{Script=Hangul}A-Za-z0-9 .?,_+\-*/()%]/u.test(raw))return held(f,'unsafe-or-unsupported-input');
 const s=raw.trim().normalize('NFC').toLowerCase().replace(/ +/g,' ').replace(/[?.]$/,'');
 if(/[?]/.test(s)||/\b(?:if|unless|every|all|some|any|may|might|can|could|must|would|or|and|except|only)\b/.test(s)&&!/^which is larger,? |^compare /.test(s))return held(f,'unsupported-grammar');
 return languageAdapters[d.code].analyze(f,s,prior);
}
export function sameMeaning(a,b){return a?.status==='resolved'&&b?.status==='resolved'?canonicalReasoning(a.canonical)===canonicalReasoning(b.canonical):null;}
export function proofSignature(r){
 const rr=r?.reasoning??r?.packEvidence?.proof,p=rr?.proof;if(!p)return null;
 const side=s=>s?{premiseIds:s.premiseIds,ruleIds:s.ruleIds,evidenceIds:s.evidenceIds,conflictPremiseIds:s.conflictPremiseIds,conflictEvidenceIds:s.conflictEvidenceIds}:null;
 return {query:p.query,status:rr.status,verified:rr.proofVerified,complete:p.complete,snapshotId:p.snapshotId??null,knowledgeVersion:p.knowledgeVersion,ruleVersion:p.ruleVersion,conflictDependent:p.conflictDependent,positive:side(p.positiveProof),negative:side(p.negativeProof)};
}
const classificationIntent=c=>['classification','supertype'].includes(c?.intent);
const proofResult=r=>r?.reasoning??r?.packEvidence?.proof;
const same=(a,b)=>canonicalReasoning(a)===canonicalReasoning(b);
function matchesProof(c,r){
 try{
  const rr=proofResult(r),p=rr?.proof,q=p?.query;
  if(!classificationIntent(c)||!rr||!q||!rr.proofVerified||!p.complete||rr.status!==p.status||!['supported','refuted','unknown','conflict'].includes(rr.status)||r.metaAudit?.action==='withhold')return false;
  if(c.contextId==='public'&&(!r.reasoning||r.packEvidence)||c.contextId==='pack'&&(!r.packEvidence?.proof||r.reasoning))return false;
  if(!['public','pack'].includes(c.contextId)||!['positive','negative'].includes(c.polarity)||c.scope!=='default')return false;
  if(c.contextId==='public'?c.at!==null:!Number.isSafeInteger(c.at)||c.at!==currentKnowledgeCatalog().queryTime)return false;
  if(!same(q,{predicateId:c.predicateId,typedArguments:c.typedArguments,polarity:c.polarity,contextId:c.contextId,scope:c.scope,at:c.at}))return false;
  // A genuine open-world or conflict result is allowed, but never a certain
  // disposition with an unknown/conflicted judgment.
  if((rr.status==='unknown'||rr.status==='conflict'||p.conflictDependent)&&!r.unknown&&r.confidence!=='unknown'&&r.rule!=='dialogue.explain')return false;
  return true;
 }catch{return false;}
}
function packMetadataMatches(c,r,catalog=currentKnowledgeCatalog()){
 const e=r?.packEvidence;
 return c?.contextId==='pack'&&c.at===catalog.queryTime&&!!e&&e.asOf===catalog.asOf&&e.snapshotId===catalog.snapshot.snapshotId&&e.packFingerprint===catalog.packFingerprint;
}
function verifiedPackSources(r,catalog){
 const rr=proofResult(r),p=rr?.proof;
 if(!p)return false;
 const ids=proofLines(r).evidence,expected=ids.map(id=>catalog.sourceCard(id));
 return expected.every(Boolean)&&same(r.packEvidence.sources,expected)&&same(rr.sources,expected);
}
function verifyProofBinding(c,r){
 if(!matchesProof(c,r))return false;
 try{
  const rr=proofResult(r),p=rr.proof;
  let snapshot=publicReasoningSnapshot;
  if(c.contextId==='pack'){
   const catalog=currentKnowledgeCatalog();
   if(!packMetadataMatches(c,r,catalog)||!verifiedPackSources(r,catalog))return false;
   snapshot=catalog.snapshot;
  }
  // Reuse the existing independent bounded verifier, not a self-reported flag.
  // Never widen the original proof's limits or accept a different snapshot.
  const replay=replayProof(p,snapshot,p.budgets?.limits);
  return replay.ok&&replay.judgment===rr.status;
 }catch{return false;}
}
function statusOf(c,r){
 if(!matchesProof(c,r))return 'unknown';
 const rr=proofResult(r);
 if(rr.status==='conflict')return 'conflict';
 if(rr.proof.conflictDependent||r.unknown)return 'unknown';
 return ['supported','refuted'].includes(rr.status)?rr.status:'unknown';
}
const statusText={supported:'Registered evidence supports this claim.',refuted:'Registered evidence refutes this claim.',conflict:'The available evidence is conflicting; no conclusion is asserted.',unknown:'The available evidence is insufficient to determine this claim.'};
const timeLine=c=>c.contextId==='pack'?'\nAs of UTC: '+new Date(c.at).toISOString().slice(0,10)+'.':'';
const claim=c=>'Claim: "'+label(c.typedArguments[0])+'" is '+(c.polarity==='negative'?'not ':'')+'classified as "'+label(c.typedArguments[1])+'".';
function proofLines(r){const sig=proofSignature(r),sides=[sig?.positive,sig?.negative].filter(Boolean);return {premises:[...new Set(sides.flatMap(s=>[...(s.premiseIds??[]),...(s.conflictPremiseIds??[])]))].sort(),evidence:[...new Set(sides.flatMap(s=>[...(s.evidenceIds??[]),...(s.conflictEvidenceIds??[])]))].sort()};}
function supertypeDetail(c,r){
 if(c.intent!=='supertype'||statusOf(c,r)!=='supported')return null;
 const path=proofResult(r).proof.positiveProof?.nodes.filter(n=>n.kind==='direct');
 const first=path?.[0]?.conclusion;
 if(!first||first.typedArguments[0]!==c.typedArguments[0]||first.polarity!=='positive'||first.predicateId!==c.predicateId)return null;
 return first.typedArguments[1];
}
function supertypeLine(c,r){
 if(c.intent!=='supertype')return '';
 const detail=supertypeDetail(c,r);
 return '\n'+(detail?'Verified path first classification: "'+label(detail)+'".':'No more specific verified classification is available.');
}
const englishGlosses=Object.freeze({
 'computing.binarysearch':'Binary search repeatedly compares the middle value of a sorted array and halves the remaining candidate range.',
 'computing.search':'Search algorithms are a category of algorithms that locate a target in stored data.',
 'computing.tree':'A binary tree is a tree in which each node has at most two children.',
 'computing.stack':'A stack is a data structure in which the last item inserted is the first item removed.',
 'computing.queue':'A queue is a data structure in which the first item inserted is the first item removed.',
 'computing.algorithm':'This is the category of computational procedures for solving problems.',
 'computing.structure':'Data structures organize data items for access and modification.',
 'computing.adt':'An abstract data type describes a type through its operations and their behavior rather than its implementation.',
 'measurement.meter':'The meter is the SI base unit of length, with symbol m.',
 'measurement.kilogram':'The kilogram is the SI base unit of mass, with symbol kg.',
 'measurement.second':'The second is the SI base unit of time, with symbol s.',
 'measurement.ampere':'The ampere is the SI base unit of electric current, with symbol A.',
 'measurement.si':'An SI unit is a measurement unit defined by the International System of Units.',
 'measurement.base':'SI base units are units for the seven base quantities, including length, mass and time.',
 'measurement.derived':'SI derived units are expressed as products and powers of base units.',
 'measurement.prefix':'An SI prefix represents a decimal multiple or fraction placed before a unit.',
 'astronomy.terrestrial':'Terrestrial planets are inner Solar System planets with solid rocky surfaces.',
 'astronomy.gasgiant':'Gas giants are a category of giant planets that includes Jupiter and Saturn.',
 'astronomy.icegiant':'Ice giants are a category of giant planets that includes Uranus and Neptune.',
 'astronomy.dwarf':'A dwarf planet is a category of Solar System object classified separately from planets.',
 'astronomy.star':'A star is a celestial body that emits its own light, such as the Sun.',
 'algorithm':'An algorithm is a clear, finite procedure for solving a problem. It takes an input and computes an output through specified steps.',
 'graph':'A knowledge graph represents entities as nodes and relationships as links.',
 'gravity':'Gravity is an interaction related to mass and energy. Newtonian mechanics describes it as attraction between masses, and general relativity describes it through spacetime curvature.',
 'token':'A token is a unit of text processed by a language model; depending on the tokenizer, it may be a word, part of a word, or a character.',
 'sql':'SQL is a declarative language used to define, query and modify data in relational databases.',
 'git':'Git is a distributed version control system that records file changes and supports branch-based collaboration.',
 'html':'HTML is a markup language expressing the structure and meaning of web documents.',
 'css':'CSS specifies the visual appearance of HTML elements, including colors, fonts, layout and animation.'
});
function quantityOutput(c,r){
 const p=r.queryPlan;if(!p?.ok||!p.complete||!p.verified||r.unknown||r.metaAudit?.action==='withhold')return null;
 const s=p.stepResults.find(x=>x.stepId==='answer');if(!s?.verified||!s.complete||s.operator!==c.operator||s.mode!==c.mode)return null;
 const step=p.plan.steps.find(x=>x.id==='answer');
 if(!step||canonicalReasoning(step.inputs.map(x=>x.literal))!==canonicalReasoning(c.inputs))return null;
 return s.typedValue;
}
const notVerified='The requested result could not be verified. No conclusion is asserted.';
export function renderEnglish(frame,r){
 const c=frame.canonical;if(!c||r.metaAudit?.action==='withhold')return notVerified;
 if(classificationIntent(c)){
  if(!matchesProof(c,r))return notVerified;
  const status=statusOf(c,r),p=proofLines(r);
  return statusText[status]+'\n'+claim(c)+'\nContext: '+c.contextId+'; scope: '+c.scope+'.'+timeLine(c)+'\nPremises: '+(p.premises.join(', ')||'none')+'\nEvidence IDs: '+(p.evidence.join(', ')||'none')+supertypeLine(c,r);
 }
 if(['arithmetic','conversion','comparison'].includes(c.intent)){
  const v=quantityOutput(c,r);if(!v)return notVerified;
  if(c.intent==='comparison')return 'Comparison: '+v.left.value+' '+v.left.unitId+' '+({gt:'>',lt:'<',eq:'='}[v.relation])+' '+v.right.value+' '+v.right.unitId+'.\nExact rational comparison.';
  return 'Result: '+v.value+(v.unitId==='1'?'':' '+v.unitId)+'.\nExact rational calculation.';
 }
 if(c.intent==='definition'&&definitionBinding(c,r)){
  const id=r.topic,g=englishGlosses[id];
  return 'Registered concept: '+label(id)+' ('+id+').\n'+(g?'Developer-authored English gloss: '+g:'A reviewed English definition is not available.')+'\nOriginal registered description and source:\n'+r.text;
 }
 if(c.intent==='explanation'||c.intent==='related'){
  if(!contextBinding(c,r))return notVerified;
  return 'Registered result details (original language retained):\n'+r.text;
 }
 return notVerified;
}
// Independent surface parsing for the supported claim and quantity grammar.
// The bilingual glossary is only developer-authored: retain the original source,
// never call this independent semantic entailment verification.
export function validateRealization(frame,r,text){
 const c=frame.canonical;if(typeof text!=='string'||!c)return {ok:false,status:'unverified',diagnostic:'unverified-realization'};
 const fail=()=>({ok:false,status:'failed',diagnostic:'semantic-drift'});
 if(text===notVerified)return {ok:false,status:'withheld',diagnostic:'unverified-realization'};
 if(classificationIntent(c)){
  if(!verifyProofBinding(c,r))return {ok:false,status:'failed',diagnostic:'proof-query-mismatch'};
  const suffix=supertypeLine(c,r);
  if(suffix&&!text.endsWith(suffix))return fail();
  const main=suffix?text.slice(0,-suffix.length):text;
  const m=/^([^\n]+)\nClaim: "([^"\n]+)" is (not )?classified as "([^"\n]+)"\.\nContext: (public|pack); scope: (default)\.(?:\nAs of UTC: (\d{4}-\d{2}-\d{2})\.)?\nPremises: ([^\n]+)\nEvidence IDs: ([^\n]+)$/.exec(main);
  if(!m)return fail();
  const a=lookup(m[2],'classification').filter(x=>x.domain===(c.contextId==='pack'?'pack':'public')),b=lookup(m[4],'classification').filter(x=>x.domain===(c.contextId==='pack'?'pack':'public'));
  const status=Object.keys(statusText).find(k=>statusText[k]===m[1]),p=proofLines(r),ids=x=>x==='none'?[]:x.split(', ');
  if(a.length!==1||b.length!==1||a[0].id!==c.typedArguments[0]||b[0].id!==c.typedArguments[1]||(m[3]?'negative':'positive')!==c.polarity||m[5]!==c.contextId||m[6]!==c.scope||m[7]!== (c.contextId==='pack'?new Date(c.at).toISOString().slice(0,10):undefined)||status!==statusOf(c,r)||canonicalReasoning(ids(m[8]))!==canonicalReasoning(p.premises)||canonicalReasoning(ids(m[9]))!==canonicalReasoning(p.evidence))return fail();
  return {ok:true,status:'verified-structure',diagnostic:null};
 }
 if(['arithmetic','conversion','comparison'].includes(c.intent)){
  const v=quantityOutput(c,r);if(!v)return fail();
  if(c.intent==='comparison'){const m=/^Comparison: ([^ ]+) ([a-z]+) ([<>=]) ([^ ]+) ([a-z]+)\.\nExact rational comparison\.$/.exec(text);if(!m||m[1]!==v.left.value||m[2]!==v.left.unitId||m[4]!==v.right.value||m[5]!==v.right.unitId||({'<':'lt','>':'gt','=':'eq'}[m[3]])!==v.relation)return fail();}
  else {const m=/^Result: ([^ \n]+?)(?: ([a-z]+))?\.\nExact rational calculation\.$/.exec(text);if(!m||m[1]!==v.value||(m[2]??'1')!==v.unitId||c.intent==='conversion'&&v.unitId!==c.targetUnit)return fail();}
  return {ok:true,status:'verified-structure',diagnostic:null};
 }
 if(c.intent==='definition'){
  const id=c.typedArguments[0],prefix='Registered concept: '+label(id)+' ('+id+').\n',separator='\nOriginal registered description and source:\n';
  if(!definitionBinding(c,r)||!text.startsWith(prefix)||!text.endsWith(separator+r.text))return fail();
  const gloss=text.slice(prefix.length,text.length-separator.length-r.text.length);
  if(gloss!==(englishGlosses[id]?'Developer-authored English gloss: '+englishGlosses[id]:'A reviewed English definition is not available.'))return fail();
  return {ok:true,status:'source-retained-not-independent',diagnostic:'gloss-not-independently-verified'};
 }
 if(['related','explanation'].includes(c.intent)&&contextBinding(c,r)&&(!classificationIntent(c.referencedMeaning)||verifyProofBinding(c.referencedMeaning,r))&&text==='Registered result details (original language retained):\n'+r.text)return {ok:true,status:'source-retained-not-independent',diagnostic:null};
 return fail();
}
function definitionBinding(c,r){
 try{
  if(r.topic!==c.typedArguments[0]||r.unknown||r.metaAudit?.action==='withhold')return false;
  if(c.contextId!=='pack')return c.contextId==='archive'&&!r.packEvidence;
  const catalog=currentKnowledgeCatalog(),entry=catalog.get(c.typedArguments[0]);
  return packMetadataMatches(c,r,catalog)&&!!entry&&r.packEvidence.proof===null&&same(r.packEvidence.sources,[entry.source]);
 }catch{return false;}
}
function contextBinding(c,r){
 if(r.metaAudit?.action==='withhold'||r.unknown)return false;
 const target=c.intent==='explanation'?c.referencedMeaning:c;
 if(target?.contextId==='pack'&&!packMetadataMatches(target,r))return false;
 if(c.intent==='related')return ['knowledge.related','knowledge.pack.related'].includes(r.rule)&&r.topic===c.typedArguments[0];
 if(c.intent==='explanation')return r.rule==='dialogue.explain'&&(!classificationIntent(c.referencedMeaning)||matchesProof(c.referencedMeaning,r));
 return false;
}
export function contextMeaning(frame,r,previous=null){
 if(frame.status!=='resolved'||r.unknown||r.metaAudit?.action==='withhold')return null;
 const c=frame.canonical;
 if(classificationIntent(c)&&matchesProof(c,r)&&statusOf(c,r)==='supported')return frame;
 if(c.intent==='definition'&&definitionBinding(c,r))return frame;
 if(['explanation','related'].includes(c.intent)&&contextBinding(c,r))return previous;
 return null;
}
function rejectedBinding(frame,outputLanguage,diagnostic){
 // Fail closed: do not spread a rejected candidate. It may contain unrelated
 // proof, evidence cards, a derived confidence flag or an unsafe prior claim.
 const r=languageWithholding({...frame,status:'withheld',diagnostic},outputLanguage);
 return {...r,metaAudit:{schemaVersion:'1.0',status:'unknown',scope:'cross-lingual-binding',action:'withhold',checks:[{code:'language-binding',outcome:'fail',diagnosis:'claim-mismatch'}],issues:['claim-mismatch'],evidenceIds:[],replays:0,independentFactCheck:false},language:{...r.language,validation:{ok:false,status:'failed',diagnostic}}};
}
export function languageResponse(frame,r,preference='auto'){
 const outputLanguage=preference==='auto'?(['en','mixed'].includes(frame.language)?'en':'ko'):preference;
 if(!['ko','en'].includes(outputLanguage)||!frame.canonical)return rejectedBinding(frame,'ko','invalid-language-setting');
 try{
  const c=frame.canonical;
  // The source and proof binding gate precedes BOTH language realizations.
  // Rendering a valid-looking UNKNOWN string cannot rescue a wrong proof.
  if(r.metaAudit?.action==='withhold'||classificationIntent(c)&&!matchesProof(c,r)||classificationIntent(c.referencedMeaning)&&!matchesProof(c.referencedMeaning,r))return rejectedBinding(frame,outputLanguage,'proof-query-mismatch');
  let text=r.text,validation={ok:true,status:'original-engine-output',diagnostic:null};
  if(outputLanguage==='en'){
   text=renderEnglish(frame,r);validation=validateRealization(frame,r,text);
   if(!validation.ok||validation.status==='withheld')return rejectedBinding(frame,outputLanguage,validation.diagnostic??'unverified-realization');
  }else{
   if(classificationIntent(c)&&!verifyProofBinding(c,r)||classificationIntent(c.referencedMeaning)&&!verifyProofBinding(c.referencedMeaning,r))return rejectedBinding(frame,outputLanguage,'proof-query-mismatch');
   if(['arithmetic','conversion','comparison'].includes(c.intent)&&!quantityOutput(c,r))return rejectedBinding(frame,outputLanguage,'quantity-binding-mismatch');
   if(c.intent==='definition'&&!definitionBinding(c,r))return rejectedBinding(frame,outputLanguage,'definition-binding-mismatch');
   if(['related','explanation'].includes(c.intent)&&!contextBinding(c,r))return rejectedBinding(frame,outputLanguage,'stale-language-context');
   if(c.intent==='supertype'){const detail=supertypeDetail(c,r);text+='\n'+(detail?'검증된 경로의 첫 분류: '+(dictionary().byId.get(detail)?.ko??detail)+'.':'더 구체적인 분류를 검증하지 못했습니다.');}
   if(classificationIntent(c))validation={ok:true,status:'verified-binding-original-output',diagnostic:null};
  }
  const metaAudit=r.metaAudit?{...r.metaAudit,checks:[...r.metaAudit.checks,{code:'language-binding',outcome:'pass',diagnosis:null},{code:'language-realization',outcome:validation.status==='source-retained-not-independent'?'limited':'pass',diagnosis:validation.status==='source-retained-not-independent'?'generation-limit':null}]}:undefined;
  return {...r,text,...(metaAudit?{metaAudit}:{}),language:{...frame,outputLanguage,validation},trace:[...r.trace,'language: '+frame.language+' → '+outputLanguage+' · '+validation.status]};
 }catch{return rejectedBinding(frame,outputLanguage,'unverified-realization');}
}
export function languageWithholding(frame,preference='auto'){
 const outputLanguage=preference==='en'||preference==='auto'&&['en','mixed'].includes(frame.language)?'en':'ko';
 const text=outputLanguage==='en'?'I cannot establish the meaning within the supported grammar and registered concepts. No conclusion is asserted.':'지원 문법과 등록 개념에서 의미를 확정하지 못했습니다. 판단을 유보합니다.';
 return {text:text+'\n'+(frame.diagnostic??'unverified-language'),rule:'multilingual.withheld',module:'multilingual',confidence:'unknown',unknown:true,trace:[frame.diagnostic??'unverified-language'],language:{...frame,outputLanguage,validation:{ok:true,status:'withheld',diagnostic:frame.diagnostic}}};
}
