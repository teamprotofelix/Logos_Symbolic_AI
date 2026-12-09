import {safeReasoningData,reasoningFields,reasoningId,reasoningFingerprint,deepFreezeReasoning,canonicalReasoning} from './schema.js';
import {parseQuantity} from './quantities.js';
import {instantOK} from '../memory/schema.js';
export const queryPlanSchemaVersion='1.0';
export const plannerVersion='bounded-ko-v020.1';
export const operatorVersion='operators-v020.1';
export const planLimits=Object.freeze({maxSteps:12,maxDepth:6,maxProves:4,maxEvents:4,maxNodes:2000,maxAttempts:8000,maxMillis:500});
export const planBytes=32768;
export const reportBytes=524288;
const registry=deepFreezeReasoning({lookup:{modes:['entry'],output:'knowledge'},'event-query':{modes:['records','books'],output:'events'},prove:{modes:['judgment'],output:'judgment'},compare:{modes:['lt','le','eq','ne','ge','gt'],output:'comparison'},calculate:{modes:['add','sub','mul','div','remainder'],output:'quantity'},compose:{modes:['and','or','not','list'],output:'judgment'}});
export const queryOperatorRegistry=registry;
export function planBudget(raw={}){const v=safeReasoningData(raw,{bytes:1024,items:32,depth:2});reasoningFields(v,[],Object.keys(planLimits));const b={...planLimits,...v};for(const k of Object.keys(planLimits))if(!Number.isSafeInteger(b[k])||b[k]<1||b[k]>planLimits[k])throw Error('invalid-plan-budget');return b;}
export function planData(raw){return safeReasoningData(raw,{bytes:planBytes,items:1800,depth:12});}
// Duplicate keys are ambiguous, even if JSON.parse would silently choose one.
// Recursive descent accepts only JSON data and imposes bounds before allocation.
export function parsePlanJSON(raw){if(typeof raw!=='string'||new TextEncoder().encode(raw).length>planBytes)throw Error('plan-size');let i=0,items=0;const ws=()=>{while(i<raw.length&&/[ \t\r\n]/.test(raw[i]))i++;};
 function str(){const m=/^"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/.exec(raw.slice(i));if(!m)throw Error('invalid-json');i+=m[0].length;return JSON.parse(m[0]);}
 function val(d){if(++items>1800||d>12)throw Error('structure-limit');ws();const ch=raw[i];if(ch==='"')return str();if(ch==='{'||ch==='['){i++;ws();const obj=ch==='{'?Object.create(null):[],end=ch==='{'?'}':']';if(raw[i]===end){i++;return obj;}while(i<raw.length){ws();if(ch==='{'){const k=str();if(Object.hasOwn(obj,k)||['__proto__','prototype','constructor'].includes(k))throw Error('duplicate-or-unsafe-key');ws();if(raw[i++]!==':')throw Error('invalid-json');obj[k]=val(d+1);}else obj.push(val(d+1));ws();if(raw[i]===end){i++;return obj;}if(raw[i++]!==',')throw Error('invalid-json');}throw Error('invalid-json');}
 const m=/^(?:true|false|null|-?(?:0|[1-9]\d*))/.exec(raw.slice(i));if(!m)throw Error('invalid-json');i+=m[0].length;return JSON.parse(m[0]);}
 const v=val(0);ws();if(i!==raw.length)throw Error('invalid-json');return planData(v);}
const alias=/^[\p{L}\p{N}_. -]{1,120}$/u;
const eventId=/^[A-Za-z0-9_-]{1,100}$/;
function checkAlias(v){if(typeof v!=='string'||!alias.test(v)||!v.trim())throw Error('invalid-alias');}
function checkFilter(f){reasoningFields(f,[],['id','text','interval','limit']);if(f.id!==undefined&&(typeof f.id!=='string'||!eventId.test(f.id)))throw Error('invalid-record-id');if(f.text!==undefined&&(typeof f.text!=='string'||!f.text.trim()||f.text.length>1200))throw Error('invalid-text-filter');if(f.limit!==undefined&&(!Number.isSafeInteger(f.limit)||f.limit<1||f.limit>50))throw Error('invalid-return-limit');if(f.interval!==undefined){reasoningFields(f.interval,['start','end']);if(!instantOK(f.interval.start)||!instantOK(f.interval.end)||f.interval.start>=f.interval.end)throw Error('invalid-interval');}}
function checkLiteral(s,x){if(s.operator==='lookup')checkAlias(x);else if(s.operator==='prove'){reasoningFields(x,['subject','object','predicateId'],['polarity']);checkAlias(x.subject);checkAlias(x.object);reasoningId(x.predicateId);if(x.polarity!==undefined&&!['positive','negative'].includes(x.polarity))throw Error('invalid-polarity');}
 else if(s.operator==='event-query'){if(s.mode==='books'){reasoningFields(x,['id','revision']);if(typeof x.id!=='string'||!eventId.test(x.id)||!Number.isSafeInteger(x.revision)||x.revision<1||x.revision>200)throw Error('invalid-record-selection');}else checkFilter(x);}
 else if(s.operator==='calculate'||s.operator==='compare')parseQuantity(x);else throw Error('literal-not-allowed');}
export function outputType(s){return s.operator==='compose'&&s.mode==='list'?'list':s.operator==='event-query'&&s.mode==='books'?'quantity':registry[s.operator].output;}
export function validatePlanSpec(raw,budget=planLimits){const b=planBudget(budget),spec=planData(raw);reasoningFields(spec,['steps','outputIds']);if(!Array.isArray(spec.steps)||!spec.steps.length||spec.steps.length>b.maxSteps||!Array.isArray(spec.outputIds)||!spec.outputIds.length||spec.outputIds.length>6||new Set(spec.outputIds).size!==spec.outputIds.length)throw Error('plan-size-or-outputs');
 const map=new Map(),selectedBooks=new Set();let proves=0,events=0;
 for(const s of spec.steps){reasoningFields(s,['id','operator','mode','inputs'],['sourceSpan']);reasoningId(s.id);if(s.id.length>48||map.has(s.id))throw Error('duplicate-step-id');if(typeof s.operator!=='string'||typeof s.mode!=='string'||!Object.hasOwn(registry,s.operator)||!registry[s.operator].modes.includes(s.mode))throw Error('unknown-operator-or-mode');if(!Array.isArray(s.inputs)||!s.inputs.length||s.inputs.length>6)throw Error('invalid-arity');if(s.sourceSpan!==undefined){reasoningFields(s.sourceSpan,['start','end']);if(!Number.isSafeInteger(s.sourceSpan.start)||!Number.isSafeInteger(s.sourceSpan.end)||s.sourceSpan.start<0||s.sourceSpan.end<=s.sourceSpan.start||s.sourceSpan.end>planBytes)throw Error('invalid-source-span');}
 const unary=['lookup','prove','event-query'].includes(s.operator);if(unary&&s.inputs.length!==1||['compare','calculate'].includes(s.operator)&&s.inputs.length!==2||s.operator==='compose'&&(s.mode==='not'?s.inputs.length!==1:s.mode!=='list'&&s.inputs.length<2))throw Error('invalid-arity');
 if(s.operator==='prove')proves++;if(s.operator==='event-query')events++;const refs=new Set();
 for(const x of s.inputs){if(x&&Object.hasOwn(x,'literal')){reasoningFields(x,['literal']);checkLiteral(s,x.literal);if(s.operator==='event-query'&&s.mode==='books'){if(selectedBooks.has(x.literal.id))throw Error('duplicate-record-selection');selectedBooks.add(x.literal.id);}}else{reasoningFields(x,['stepId','outputPort']);reasoningId(x.stepId);if(unary||x.outputPort!=='value'||refs.has(x.stepId))throw Error('invalid-input-reference');refs.add(x.stepId);}}
 map.set(s.id,s);}
 if(proves>b.maxProves||events>b.maxEvents)throw Error('operator-budget');
 const outgoing=new Map();for(const s of map.values())for(const x of s.inputs){if(!Object.hasOwn(x,'stepId'))continue;const p=map.get(x.stepId);if(!p||p===s)throw Error('missing-or-self-reference');const fan=(outgoing.get(p.id)??0)+1;outgoing.set(p.id,fan);if(fan>6)throw Error('fan-out-limit');const t=outputType(p);if(['calculate','compare'].includes(s.operator)&&t!=='quantity'||s.operator==='compose'&&s.mode!=='list'&&t!=='judgment')throw Error('type-mismatch');}
 const visiting=new Set(),depth=new Map(),order=[];function walk(id){if(depth.has(id))return depth.get(id);if(visiting.has(id))throw Error('plan-cycle');const s=map.get(id);if(!s)throw Error('unknown-output');visiting.add(id);let d=1;for(const x of s.inputs)if(Object.hasOwn(x,'stepId'))d=Math.max(d,1+walk(x.stepId));if(d>b.maxDepth)throw Error('plan-depth');visiting.delete(id);depth.set(id,d);order.push(id);return d;}
 for(const id of spec.outputIds){reasoningId(id);walk(id);}if(order.length!==map.size)throw Error('unreachable-step');
 // Canonical step ordering is independent of supplied array order, while input
 // ports and requested output order are semantically significant.
 const canonical={steps:[...map.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),outputIds:spec.outputIds};return {spec:canonical,order,personal:events>0};}
export function makePlanFingerprint(plan){return reasoningFingerprint(plan);}
export function planEqual(a,b){return canonicalReasoning(a)===canonicalReasoning(b);}
