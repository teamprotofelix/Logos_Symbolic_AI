import {safeReasoningData,fingerprintCanonicalJSON,reasoningFields,deepFreezeReasoning} from '../reasoning/schema.js';
import {quantity} from '../experiment/quantities.js';
export const researchVersion='1.0.0';
export const researchLimits=Object.freeze({nodes:32,edges:64,depth:12,bytes:1500000,items:80000,ledger:128,classes:16,candidates:4,maxMillis:15000});
export function canonicalResearch(x){return JSON.stringify(safeReasoningData(x,{bytes:researchLimits.bytes,items:researchLimits.items,depth:32}));}
export function researchDigest(x){return fingerprintCanonicalJSON(canonicalResearch(x));}
export function requireResearch(ok,code){if(!ok)throw Error(code);}
export function researchError(e){const s=String(e?.message??'invalid-research');return /^[a-z0-9-]{1,80}$/.test(s)?s:'invalid-research';}
const types=['claim','comparison','hypothesis','quantitative','compound'];
const alias=/^[\p{L}\p{N}_. -]{1,120}$/u;
const question=/^[\p{L}\p{N}_. ,?？:：|!-]{1,200}$/u;
const date=/^\d{4}-\d{2}-\d{2}$/;
const packs=['astronomy','computing','measurement'];
export function normalizeResearch(raw){
 const r=safeReasoningData(raw,{bytes:12000,items:100,depth:6});
 reasoningFields(r,['type','asOf'],['enabled','question','secondQuestion','source','target','model']);
 requireResearch(types.includes(r.type),'research-type');
 requireResearch(typeof r.asOf==='string'&&date.test(r.asOf)&&Number.isFinite(Date.parse(r.asOf+'T00:00:00Z'))&&new Date(r.asOf+'T00:00:00Z').toISOString().slice(0,10)===r.asOf,'reference-date');
 const enabled=Object.hasOwn(r,'enabled')?r.enabled:null;
 requireResearch(enabled===null||Array.isArray(enabled)&&enabled.length<=packs.length&&new Set(enabled).size===enabled.length&&enabled.every(x=>packs.includes(x)),'pack-selection');
 const out={type:r.type,asOf:r.asOf,enabled:enabled===null?null:[...enabled].sort()};
 if(r.type==='claim'||r.type==='compound'){
  const keys=r.type==='claim'?['question']:['question','secondQuestion'];
  for(const k of keys){requireResearch(typeof r[k]==='string'&&question.test(r[k].trim())&&!r[k].includes('://'),'classification-question-required');out[k]=r[k].trim();}
  requireResearch(r.type!=='compound'||out.question!==out.secondQuestion,'distinct-questions-required');
  reasoningFields(r,['type','asOf',...keys],['enabled']);
 }else if(r.type==='comparison'||r.type==='hypothesis'){
  reasoningFields(r,['type','asOf','source','target'],['enabled']);
  for(const k of ['source','target']){requireResearch(typeof r[k]==='string'&&alias.test(r[k].trim()),'concept-required');out[k]=r[k].trim();}
  requireResearch(out.source!==out.target,'distinct-concepts-required');
 }else{
  reasoningFields(r,['type','asOf','model'],['enabled']);
  const m=r.model;reasoningFields(m,['preset','values','goalOp','threshold','seed']);
  requireResearch(['motion','conduction'].includes(m.preset)&&['lt','le','eq','ne','ge','gt'].includes(m.goalOp)&&Number.isSafeInteger(m.seed)&&m.seed>=1&&m.seed<=0xffffffff,'model-options');
  const units=m.preset==='motion'?{speed:'m/s',duration:'s'}:{thickness:'cm',conductivity:'W/m/K',area:'m2',delta_t:'deltaK'};
  reasoningFields(m.values,Object.keys(units));
  const values={};for(const k of Object.keys(units)){requireResearch(typeof m.values[k]==='string','explicit-decimal-required');quantity(m.values[k],units[k]);values[k]=m.values[k];}
  requireResearch(typeof m.threshold==='string','explicit-decimal-required');quantity(m.threshold,m.preset==='motion'?'m':'W');
  out.model={preset:m.preset,values,goalOp:m.goalOp,threshold:m.threshold,seed:m.seed};
 }
 return deepFreezeReasoning(out);
}
