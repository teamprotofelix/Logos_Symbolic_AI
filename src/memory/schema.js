import {analyzeMorphology} from '../modules/korean-morphology.js';
import {analyzeSemantics} from '../modules/korean-semantics.js';
import {resolveTime} from './time.js';
export const EPISODE_KEY='logos01.v1.episodes';
export const EPISODE_SCHEMA='1.0';
export const MAX_RECORDS=200;
export const MAX_BYTES=512*1024;
const forbidden=new Set(['__proto__','prototype','constructor']);
export const bytes=s=>new TextEncoder().encode(s).length;
export const copy=v=>JSON.parse(JSON.stringify(v));
export function sameJson(a,b){if(a===b)return true;if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameJson(a[k],b[k]));}
export const newId=()=>globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
export function assertMemory(ok,code){if(!ok)throw Error(code);}
const idOK=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const textOK=v=>typeof v==='string'&&v.trim()===v&&v.length>=1&&v.length<=1200;
export const instantOK=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
function exactKeys(v,keys){assertMemory(object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k)),'invalid-fields');}
export function safeGraph(v,depth=0,state={nodes:0}){
 assertMemory(depth<=32&&++state.nodes<=100000,'graph-limit');
 if(v===null||typeof v==='boolean')return;
 if(typeof v==='number'){assertMemory(Number.isFinite(v),'invalid-number');return;}
 if(typeof v==='string'){assertMemory(v.length<=12000,'field-limit');return;}
 if(Array.isArray(v)){assertMemory(v.length<=1000,'array-limit');for(const x of v)safeGraph(x,depth+1,state);return;}
 assertMemory(object(v)&&Object.keys(v).length<=100,'invalid-object');
 for(const k of Object.keys(v)){assertMemory(!forbidden.has(k)&&k.length<=100,'unsafe-key');safeGraph(v[k],depth+1,state);}
}
export function parseBounded(raw){assertMemory(typeof raw==='string'&&bytes(raw)<=MAX_BYTES,'byte-limit');let v;try{v=JSON.parse(raw);}catch{throw Error('invalid-json');}safeGraph(v);return v;}
export function analyzeEpisode(originalText,referenceInstant,timeZone){
 assertMemory(textOK(originalText)&&instantOK(referenceInstant)&&typeof timeZone==='string'&&timeZone.length<=100,'invalid-input');
 let frame=null;try{frame=analyzeSemantics(originalText,analyzeMorphology(originalText));safeGraph(frame);}catch{frame=null;}
 const temporalAnchor=resolveTime(originalText,referenceInstant,timeZone,frame?.temporalRelation);
 const actor=frame?.subject?{lemma:frame.subject.lemma,referent:frame.subject.referent??null,evidence:frame.subject.text,ruleId:frame.subject.ruleId}:null;
 const reasons=[];
 if(!frame||frame.analysisStatus!=='resolved'||frame.truncated||frame.unresolved.length)reasons.push('analysis-unresolved');
 if(!actor||actor.referent!=='user')reasons.push('actor-not-explicit-user');
 if(frame?.clauses.length||/["“”‘’「」『』]|(?:라고|다고|냐고|자고)\s|(?:다면|라면|으면|면)(?:\s|$)/u.test(originalText))reasons.push('scope-or-quotation');
 if(frame?.sentenceType!=='statement'||frame?.eventStatus!=='reported'||frame?.epistemicStatus!=='user_report'||frame?.polarity!=='positive'||frame?.modality.length||['future','conflict'].includes(frame?.temporalRelation))reasons.push('non-occurrence-status');
 // Occurrence requires an explicit past or current completed event with a resolved anchor.
 if(temporalAnchor.resolutionStatus!=='resolved'||frame?.predicate?.features?.tense!=='past'||!frame?.roles?.time?.length)reasons.push('time-or-completion-unresolved');
 return {frameSnapshot:frame,actor,eventStatus:frame?.eventStatus??'undetermined',epistemicStatus:frame?.epistemicStatus??'undetermined',polarity:frame?.polarity??'unknown',modality:frame?.modality??[],temporalAnchor,occurrenceEligible:reasons.length===0,reasons};
}
export function makeConsent(kind,approvedAt,requestId,sessionId){const c={kind,approvedAt,requestId,sessionId};validateConsent(c);return c;}
export function validateConsent(c){exactKeys(c,['kind','approvedAt','requestId','sessionId']);assertMemory(['store','revise','import','delete','clear'].includes(c.kind)&&instantOK(c.approvedAt)&&idOK(c.requestId)&&idOK(c.sessionId),'invalid-consent');}
const derivedKeys=['frameSnapshot','actor','eventStatus','epistemicStatus','polarity','modality','temporalAnchor','occurrenceEligible','reasons'];
export function makeRecord({id,originalText,sourceTurnId,analysis,consent,createdAt,revision=1}){
 const r={id,schemaVersion:EPISODE_SCHEMA,originalText,sourceTurnId,provenance:'user_report',origin:'local',...copy(analysis),consent,importConsent:null,createdAt,revision,status:'active'};validateRecord(r);return r;
}
export function validateRecord(r){
 exactKeys(r,['id','schemaVersion','originalText','sourceTurnId','provenance','origin',...derivedKeys,'consent','importConsent','createdAt','revision','status']);
 assertMemory(idOK(r.id)&&idOK(r.sourceTurnId)&&r.schemaVersion===EPISODE_SCHEMA&&textOK(r.originalText)&&r.provenance==='user_report'&&['local','imported'].includes(r.origin)&&instantOK(r.createdAt)&&Number.isInteger(r.revision)&&r.revision>=1&&r.revision<=MAX_RECORDS&&r.status==='active','invalid-record');
 validateConsent(r.consent);assertMemory(r.consent.kind===(r.revision===1?'store':'revise'),'invalid-consent-kind');
 if(r.origin==='imported'){validateConsent(r.importConsent);assertMemory(r.importConsent.kind==='import','invalid-import-consent');}else assertMemory(r.importConsent===null,'invalid-origin');
 assertMemory(r.temporalAnchor&&instantOK(r.temporalAnchor.referenceInstant)&&typeof r.temporalAnchor.timeZone==='string'&&r.temporalAnchor.timeZone.length<=100,'invalid-anchor');
 assertMemory(r.createdAt===r.consent.approvedAt&&Date.parse(r.createdAt)>=Date.parse(r.temporalAnchor.referenceInstant),'invalid-record-time');
 // Recompute derived evidence instead of trusting forged frame/status/role fields.
 const expected=analyzeEpisode(r.originalText,r.temporalAnchor.referenceInstant,r.temporalAnchor.timeZone);
 for(const k of derivedKeys)assertMemory(sameJson(r[k],expected[k]),'invalid-derived-'+k);
 return r;
}
export function validateEntries(entries){
 assertMemory(Array.isArray(entries)&&entries.length<=MAX_RECORDS,'record-limit');const ids=new Set();let count=0;
 for(const e of entries){exactKeys(e,['active','history']);assertMemory(Array.isArray(e.history)&&e.history.length<MAX_RECORDS,'history-limit');validateRecord(e.active);assertMemory(!ids.has(e.active.id),'duplicate-id');ids.add(e.active.id);const all=[...e.history,e.active];count+=all.length;assertMemory(count<=MAX_RECORDS,'record-limit');all.forEach((r,i)=>{if(i<all.length-1)validateRecord(r);assertMemory(r.id===e.active.id&&r.revision===i+1,'invalid-revision-chain');if(i)assertMemory(Date.parse(r.createdAt)>=Date.parse(all[i-1].createdAt),'invalid-revision-time');});}
 return count;
}
export function validateSnapshot(s){safeGraph(s);exactKeys(s,['schemaVersion','version','entries']);assertMemory(s.schemaVersion===EPISODE_SCHEMA&&Number.isSafeInteger(s.version)&&s.version>=0&&s.version<Number.MAX_SAFE_INTEGER,'invalid-snapshot');validateEntries(s.entries);assertMemory(bytes(JSON.stringify(s))<=MAX_BYTES,'byte-limit');return s;}
export const emptySnapshot=()=>({schemaVersion:EPISODE_SCHEMA,version:0,entries:[]});
export function validateEnvelope(v){safeGraph(v);exactKeys(v,['schemaVersion','kind','entries']);assertMemory(v.schemaVersion===EPISODE_SCHEMA&&v.kind==='logos-episodic-backup','invalid-backup-schema');validateEntries(v.entries);assertMemory(bytes(JSON.stringify(v))<=MAX_BYTES,'byte-limit');return v;}
