import {analyzeMorphology} from '../modules/korean-morphology.js';
import {generateSentence,planUtterance} from '../modules/korean-nlg.js';
import {extractTime,resolveTime} from './time.js';
import {copy,instantOK} from './schema.js';
const states=new Set(['all','occurrence','memo','reported','negated','prospective','desire','queried','hypothetical','undetermined','requested','proposed','progress','ability','inability','obligation','prohibition','intention']);
const overlap=(a,b)=>a&&b&&a.start<b.end&&b.start<a.end;
export function occurrence(r){return r.origin==='local'&&r.occurrenceEligible===true;}
export function queryEpisodes(records,{text='',state='all',predicate=null,noun=null,actor=null,interval=null,occurrenceOnly=false,id=null,limit=50}={}){
 if(!states.has(state)||!Number.isInteger(limit)||limit<1||limit>200)return {matches:[],reason:'invalid-filter',total:0};
 if(interval&&(!instantOK(interval.start)||!instantOK(interval.end)||interval.start>=interval.end))return {matches:[],reason:'invalid-interval',total:0};
 const q=String(text).normalize('NFC').trim().toLocaleLowerCase('ko-KR');if(q.length>1200)return {matches:[],reason:'invalid-text-filter',total:0};
 const matches=records.filter(r=>{
  if(id!==null&&r.id!==id)return false;
  if((occurrenceOnly||state==='occurrence')&&!occurrence(r))return false;
  if(state==='memo'&&occurrence(r))return false;
  if(!['all','occurrence','memo'].includes(state)&&r.eventStatus!==state)return false;
  if(q&&!r.originalText.normalize('NFC').toLocaleLowerCase('ko-KR').includes(q))return false;
  if(interval&&!overlap(r.temporalAnchor.interval,interval))return false;
  if(predicate&&r.frameSnapshot?.predicate?.lemma!==predicate)return false;
  if(actor&&r.actor?.lemma!==actor&&r.actor?.referent!==actor)return false;
  if(noun&&!Object.values(r.frameSnapshot?.roles??{}).flat().some(x=>x.lemma===noun))return false;
  return true;
 }).sort((a,b)=>(b.temporalAnchor.interval?.start??b.createdAt).localeCompare(a.temporalAnchor.interval?.start??a.createdAt)||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
 return {matches:copy(matches.slice(0,limit)),total:matches.length,reason:matches.length?'matched':'not-in-memory',matchType:q?'literal-text':'structured-filter'};
}
export function parseEpisodeQuery(q,now,zone){
 const input=String(q).trim();if(!input||input.length>1200)return {error:'invalid-query'};
 // Explicit text/ID filters never imply occurrence. Natural occurrence queries
 // must match the entire bounded grammar, not silently discard unknown terms.
 let m=input.match(/^원문\s*[:：]\s*(.+)$/u);if(m)return {text:m[1]};
 m=input.match(/^ID\s*[:：]\s*([a-zA-Z0-9_-]+)$/i);if(m)return {id:m[1]};
 if(input==='전체')return {};
 const found=extractTime(input);let rest=input,interval=null;
 if(found.length){const t=resolveTime(input,now,zone);if(t.resolutionStatus!=='resolved')return {error:t.reason};interval=t.interval;rest=(input.slice(0,found[0].index)+input.slice(found[0].index+found[0].text.length)).trim().replace(/\s+/g,' ');}
 if(!rest&&interval)return {interval,occurrenceOnly:true};
 m=rest.match(/^(?:(나|저)\s+)?(?:(\S+)\s+)?(\S+)\s+것[?？]?$/u);
 if(!m)return {error:'unsupported-query: 원문: 검색어 또는 ID: 식별자, 날짜와 관형형 술어 + 것'};
 const token=analyzeMorphology(m[3]).tokens[0];const candidates=token?.candidates??[];
 const verbs=[...new Set(candidates.filter(c=>c.kind==='predicate'&&c.features?.connection==='adnominal').map(c=>c.lemma))];
 if(verbs.length!==1||candidates.some(c=>c.kind!=='predicate'))return {error:'ambiguous-predicate'};
 let noun=null;if(m[2]){const n=analyzeMorphology(m[2]).tokens[0]?.candidates??[];const nom=[...new Set(n.filter(c=>['nominal','dictionary'].includes(c.kind)&&/명사/.test(c.pos)).map(c=>c.lemma))];if(nom.length!==1||n.some(c=>c.kind==='predicate'))return {error:'ambiguous-noun'};noun=nom[0];}
 return {interval,predicate:verbs[0],noun,actor:m[1]?'user':null,occurrenceOnly:true};
}
export function recallEpisode(r,{generate=true}={}){
 const when=r.temporalAnchor.resolvedDate??(r.temporalAnchor.interval?`${r.temporalAnchor.interval.start} ~ ${r.temporalAnchor.interval.end}`:'날짜 미확정');
 const source=r.origin==='imported'?'가져온 사용자 진술 (이전 동의/출처 미인증)':'사용자 제공 진술 (외부 검증 없음)';
 let generation=null;
 // Keep original perspective in quotes. Only use fully verified re-expression,
 // never replace original evidence or claim NLG verification proves the event.
 if(generate&&occurrence(r)){try{const p=planUtterance(r.frameSnapshot,{speechLevel:'formal'});if(p.ok){const g=generateSentence(p.plan);if(g.ok&&g.validation.status==='verified')generation=g.text;}}catch{/* quote fallback */}}
 return {id:r.id,originalText:r.originalText,referenceInstant:r.temporalAnchor.referenceInstant,timeZone:r.temporalAnchor.timeZone,source,when,eventStatus:r.eventStatus,epistemicStatus:r.epistemicStatus,polarity:r.polarity,modality:copy(r.modality),occurrenceEligible:occurrence(r),reasons:r.origin==='imported'?[...r.reasons,'imported-untrusted']:copy(r.reasons),generation,display:`[${r.id}] ${when} · ${source} · ${r.eventStatus}/${r.polarity}\n기준: ${r.temporalAnchor.referenceInstant} (${r.temporalAnchor.timeZone}) · ${r.temporalAnchor.precision}\n원문: “${r.originalText}”${generation?'\n검증된 재표현(인용): “'+generation+'”':''}${occurrence(r)?'':'\n발생 미확정: '+(r.origin==='imported'?'가져온 기록':r.reasons.join(', '))}`};
}
