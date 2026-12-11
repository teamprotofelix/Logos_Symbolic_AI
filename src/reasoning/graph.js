import {safeReasoningData,deepFreezeReasoning,reasoningFields,reasoningId,reasoningString,reasoningAlias,reasoningInterval,reasoningPolarity,reasoningList,reasoningLimits,reasoningSchemaVersion,reasoningFingerprint,fingerprintCanonicalJSON,canonicalReasoning} from './schema.js';
import {reasoningRules,reasoningRuleVersion,reasoningValidAt} from './rules.js';
const indexes=new WeakMap(),empty=Object.freeze([]);
// Large graphs are explicitly opt-in, isolated synthetic fixtures only. Ordinary
// proof, query, pack and import byte/count limits are NOT widened.
export const largeSyntheticLimits=Object.freeze({entities:25000,propositions:100000,evidence:4000,relations:32,depth:16,items:3000000,bytes:64000000});
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sortIds=xs=>xs.sort((a,b)=>cmp(a.id,b.id));
const kind=v=>v==='class'||v==='individual';
const key=(...parts)=>JSON.stringify(parts);
function unique(rows){const map=new Map();for(const row of rows){reasoningId(row.id);if(map.has(row.id))throw Error('duplicate-id');map.set(row.id,row);}return map;}
function references(ids,map){reasoningList(ids,32,1);if(new Set(ids).size!==ids.length||ids.some(id=>!map.has(reasoningId(id))))throw Error('missing-reference');ids.sort(cmp);}
function put(map,k,v){if(!map.has(k))map.set(k,[]);map.get(k).push(v);}
function freezeLists(map){for(const v of map.values())Object.freeze(v);}
function validateRelation(r){reasoningFields(r,['id','arity','domain','range','directed','inverseOf','transitive']);reasoningId(r.id);
 if(r.arity!==2||!kind(r.domain)||!kind(r.range)||r.directed!==true||typeof r.transitive!=='boolean')throw Error('relation-type');if(r.inverseOf!==null)reasoningId(r.inverseOf);
 if(r.id==='is_a'&&(r.domain!=='class'||r.range!=='class'||!r.transitive||r.inverseOf!==null))throw Error('is-a-type');
 if(r.id==='instance_of'&&(r.domain!=='individual'||r.range!=='class'||r.transitive||r.inverseOf!==null))throw Error('instance-type');
}
export function validateSnapshot(raw,{profile='standard'}={}){
 try{
  if(!['standard','large-synthetic'].includes(profile))throw Error('snapshot-profile');
  if(indexes.has(raw)){if(profile==='large-synthetic'&&indexes.get(raw).profile!==profile)throw Error('snapshot-profile-mismatch');return {ok:true,snapshot:raw};}
  const large=profile==='large-synthetic',limits=large?largeSyntheticLimits:reasoningLimits;
  // Reject oversized array lengths before traversing or allocating a copy. Do
  // not invoke accessors while inspecting untrusted properties.
  for(const field of ['entities','propositions','evidence','relationTypes']){const d=raw&&Object.getOwnPropertyDescriptor(raw,field);if(d&&Object.hasOwn(d,'value')&&Array.isArray(d.value)&&d.value.length>limits[field==='relationTypes'?'relations':field])throw Error('invalid-list');}
  const data=safeReasoningData(raw,limits);reasoningFields(data,['schemaVersion','knowledgeVersion','ruleVersion','entities','relationTypes','propositions','evidence','rules'],['snapshotId']);
  if(data.schemaVersion!==reasoningSchemaVersion||data.ruleVersion!==reasoningRuleVersion||canonicalReasoning(data.rules)!==canonicalReasoning(reasoningRules))throw Error('rule-version-or-definition');
  reasoningId(data.knowledgeVersion);const supplied=data.snapshotId;delete data.snapshotId;
  const ev=unique(sortIds(reasoningList(data.evidence,limits.evidence)));
  const ents=unique(sortIds(reasoningList(data.entities,limits.entities)));
  const rel=unique(sortIds(reasoningList(data.relationTypes,limits.relations,1)));
  const props=unique(sortIds(reasoningList(data.propositions,limits.propositions)));
  for(const e of ev.values()){
   reasoningFields(e,['id','kind','sourceRef','sourceVersion','locator','retrievedAt','license','excerptOrDigest','reviewStatus']);
   for(const k of ['kind','sourceRef','sourceVersion','locator','license','excerptOrDigest','reviewStatus'])reasoningString(e[k],512);
   if(e.retrievedAt!==null)reasoningString(e.retrievedAt,64);
   if(!Object.hasOwn({legacy_curated:'external_unverified',synthetic_fixture:'synthetic',source_linked:'developer_checked'},e.kind)||({legacy_curated:'external_unverified',synthetic_fixture:'synthetic',source_linked:'developer_checked'})[e.kind]!==e.reviewStatus)throw Error('evidence-kind');
   if(large&&e.kind!=='synthetic_fixture')throw Error('large-synthetic-isolation');
   if(e.kind==='source_linked'&&(!/^https:\/\//u.test(e.sourceRef)||!/^sha256-local:[a-f0-9]{64}$/u.test(e.excerptOrDigest)))throw Error('pack-evidence-format');
  }
  const aliasSets=new Map();
  for(const e of ents.values()){
   reasoningFields(e,['id','label','aliases','kind','provenance','evidenceIds']);reasoningString(e.label,120);reasoningList(e.aliases,32);if(!kind(e.kind))throw Error('entity-kind');reasoningString(e.provenance,80);references(e.evidenceIds,ev);if(large&&e.provenance!=='synthetic_fixture')throw Error('large-synthetic-isolation');
   const aliases=[...new Set([e.id,e.label,...e.aliases].map(reasoningAlias))];e.aliases=[...new Set(e.aliases.map(reasoningAlias))].sort(cmp);
   for(const a of aliases){if(!aliasSets.has(a))aliasSets.set(a,new Set());aliasSets.get(a).add(e.id);}
  }
  for(const r of rel.values()){validateRelation(r);if(r.inverseOf!==null){const inv=rel.get(r.inverseOf);if(!inv||inv.inverseOf!==r.id||inv.domain!==r.range||inv.range!==r.domain)throw Error('inverse-reference');}}
  const direct=new Map(),outgoing=new Map(),contexts=new Set();
  for(const p of props.values()){
   reasoningFields(p,['id','schemaVersion','predicateId','typedArguments','polarity','scope','contextId','validInterval','provenance','evidenceIds','status']);
   if(p.schemaVersion!==reasoningSchemaVersion||p.status!=='registered')throw Error('proposition-state');
   reasoningId(p.predicateId);reasoningList(p.typedArguments,2,2);p.typedArguments.forEach(reasoningId);reasoningPolarity(p.polarity);reasoningId(p.scope);reasoningId(p.contextId);reasoningInterval(p.validInterval);reasoningString(p.provenance,80);references(p.evidenceIds,ev);
   if(large&&(p.contextId!=='scale'||p.provenance!=='synthetic_fixture'))throw Error('large-synthetic-isolation');
   const r=rel.get(p.predicateId),a=ents.get(p.typedArguments[0]),b=ents.get(p.typedArguments[1]);if(!r||!a||!b||a.kind!==r.domain||b.kind!==r.range)throw Error('argument-type-or-reference');
   // The public context accepts only curated source records; synthetic records never cross it.
   if(p.contextId==='public'&&(p.provenance!=='legacy_curated'||p.evidenceIds.some(id=>ev.get(id).kind!=='legacy_curated')||[a,b].some(e=>e.provenance!=='legacy_curated'||e.evidenceIds.some(id=>ev.get(id).kind!=='legacy_curated'))))throw Error('public-provenance');
   const linked=p.provenance==='source_linked'||p.evidenceIds.some(id=>ev.get(id).kind==='source_linked')||[a,b].some(e=>e.provenance==='source_linked'||e.evidenceIds.some(id=>ev.get(id).kind==='source_linked'));
   if(p.contextId==='pack'){if(p.provenance!=='source_linked'||p.evidenceIds.some(id=>ev.get(id).kind!=='source_linked')||[a,b].some(e=>e.provenance!=='source_linked'||e.evidenceIds.some(id=>ev.get(id).kind!=='source_linked')))throw Error('pack-provenance');}
   else if(linked)throw Error('pack-context-isolation');
   const [x,y]=p.typedArguments;contexts.add(key(p.contextId,p.scope));put(direct,key(p.contextId,p.scope,p.predicateId,x,y,p.polarity),p);put(outgoing,key(p.contextId,p.scope,p.predicateId,x,p.polarity),p);
  }
  // Preserve the original standard-profile canonicalization and its second size check.
  // The large profile owns recursively key-sorted data; validation only replaces
  // existing values or sorts arrays, so its digest needs no second deep copy.
  const snapshotId='kg-'+(large?fingerprintCanonicalJSON(JSON.stringify(data)):reasoningFingerprint(data));if(supplied!==undefined&&supplied!==snapshotId)throw Error('snapshot-id-mismatch');data.snapshotId=snapshotId;
  deepFreezeReasoning(data);freezeLists(direct);freezeLists(outgoing);indexes.set(data,{ev,ents,rel,props,aliasSets,direct,outgoing,contexts,incoming:null,profile});return {ok:true,snapshot:data};
 }catch(e){return {ok:false,error:String(e?.message||'invalid-snapshot').slice(0,120)};}
}
export function reasoningEntity(snapshot,id){return indexes.get(snapshot)?.ents.get(id)||null;}
export function reasoningRelation(snapshot,id){return indexes.get(snapshot)?.rel.get(id)||null;}
export function reasoningProposition(snapshot,id){return indexes.get(snapshot)?.props.get(id)||null;}
export function reasoningEvidence(snapshot,id){return indexes.get(snapshot)?.ev.get(id)||null;}
export function reasoningScopeExists(snapshot,contextId,scope){return indexes.get(snapshot)?.contexts.has(key(contextId,scope))||false;}
export function resolveEntity(alias,snapshot){
 const v=validateSnapshot(snapshot);if(!v.ok)return {status:'unknown',reason:v.error,candidates:[]};
 try{const ix=indexes.get(v.snapshot),a=reasoningAlias(alias),ids=[...(ix.aliasSets.get(a)||[])].sort(cmp);return ids.length===1?{status:'resolved',entity:ix.ents.get(ids[0]),candidates:ids}: {status:'unknown',reason:ids.length?'ambiguous-alias':'unknown-entity',candidates:ids};}catch{return {status:'unknown',reason:'invalid-alias',candidates:[]};}
}
export function reasoningOutgoing(snapshot,query,from,predicateId,polarity){return indexes.get(snapshot)?.outgoing.get(key(query.contextId,query.scope,predicateId,from,polarity))||empty;}
// Lazily build the reverse adjacency index only for snapshots that need it.
// All keys include context, scope, predicate and polarity. Dates are still
// filtered by the caller using reasoningMatches (half-open validity interval).
export function reasoningIncoming(snapshot,query,to,predicateId,polarity){const ix=indexes.get(snapshot);if(!ix)return empty;if(!ix.incoming){const reverse=new Map();for(const p of snapshot.propositions)put(reverse,key(p.contextId,p.scope,p.predicateId,p.typedArguments[1],p.polarity),p);freezeLists(reverse);ix.incoming=reverse;}return ix.incoming.get(key(query.contextId,query.scope,predicateId,to,polarity))||empty;}
export function reasoningDirect(snapshot,query,predicateId,a,b,polarity){return indexes.get(snapshot)?.direct.get(key(query.contextId,query.scope,predicateId,a,b,polarity))||empty;}
export function reasoningMatches(p,q){return p.contextId===q.contextId&&p.scope===q.scope&&reasoningValidAt(p.validInterval,q.at);}
export function normalizeReasoningQuery(raw,snapshot){
 const q=safeReasoningData(raw,{bytes:reasoningLimits.queryBytes,items:128,depth:5});reasoningFields(q,['predicateId','typedArguments','polarity','contextId','scope','at']);reasoningId(q.predicateId);reasoningList(q.typedArguments,2,2);q.typedArguments.forEach(reasoningId);reasoningPolarity(q.polarity);reasoningId(q.contextId);reasoningId(q.scope);if(q.at!==null&&!Number.isSafeInteger(q.at))throw Error('invalid-time');
 const r=reasoningRelation(snapshot,q.predicateId),a=reasoningEntity(snapshot,q.typedArguments[0]),b=reasoningEntity(snapshot,q.typedArguments[1]);if(!r)throw Error('unknown-relation');if(!a||!b)throw Error('unknown-entity');if(a.kind!==r.domain||b.kind!==r.range)throw Error('argument-type');if(!reasoningScopeExists(snapshot,q.contextId,q.scope))throw Error('unknown-context-scope');return deepFreezeReasoning(q);
}
