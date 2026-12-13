import {safeReasoningData,reasoningFields,reasoningId,reasoningString,reasoningList,reasoningFingerprint,deepFreezeReasoning,reasoningSchemaVersion} from '../reasoning/schema.js';
import {validateSnapshot,reasoningOutgoing,reasoningIncoming} from '../reasoning/graph.js';
import {createCatalogSearchIndex} from '../performance/search-index.js';
import {reasoningRules,reasoningRuleVersion} from '../reasoning/rules.js';
import {reasoningByAliases} from '../reasoning/query.js';
import {measurementPack} from './packs/measurement.js';
import {astronomyPack} from './packs/astronomy.js';
import {computingPack} from './packs/computing.js';

// Version-controlled, bounded input only. No fetching or importing user data.
const rights=new Set(['us-government-information','dads-public-domain-non-crc','original-facts-only']);
const fields=reasoningFields;
function assert(v,code){if(!v)throw Error(code);}
function text(v,n=240){return reasoningString(v,n);}
function date(v){assert(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v),'pack-date');const n=Date.parse(v+'T00:00:00Z');assert(Number.isSafeInteger(n)&&new Date(n).toISOString().slice(0,10)===v,'pack-date');return n;}
export function packAlias(v){return text(v,120).normalize('NFKC').toLowerCase().replace(/\s+/gu,'').trim();}
function version(v){assert(typeof v==='string'&&/^\d+\.\d+\.\d+$/.test(v)&&v.length<=24,'pack-version');}
function https(v){text(v,512);let u;try{u=new URL(v);}catch{throw Error('pack-url');}assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&!/\s/u.test(v),'pack-url');return u;}
function rightsMatch(s){const host=https(s.url).hostname;const policy=https(s.rightsUrl).hostname;return s.rights==='us-government-information'&&host==='www.nist.gov'&&policy==='www.nist.gov'||s.rights==='dads-public-domain-non-crc'&&host==='xlinux.nist.gov'&&policy==='xlinux.nist.gov'||s.rights==='original-facts-only'&&((host==='science.nasa.gov'&&policy==='www.nasa.gov')||(host==='www.nist.gov'&&policy==='xlinux.nist.gov'));}
function addUnique(map,key,value){assert(!map.has(key),'pack-duplicate-id');map.set(key,value);}
function aliasPut(map,alias,id){const a=packAlias(alias);assert(a.length>0,'pack-alias');if(!map.has(a))map.set(a,new Set());map.get(a).add(id);}
function period(row){const from=date(row.validFrom),until=row.validUntil===null?null:date(row.validUntil);assert(until===null||from<until,'pack-period');return {from,until};}
function active(row,at){const {from,until}=period(row);return from<=at&&(until===null||at<until);}
function sourceFor(sources,row){assert(sources.has(row.sourceId),'pack-source-missing');const src=sources.get(row.sourceId);assert(date(row.validFrom)>=date(src.retrievedAt),'pack-before-source');return src;}
export const bundledKnowledgePacks=deepFreezeReasoning(safeReasoningData([measurementPack,astronomyPack,computingPack]));
// The digest is the local authored content, never a hash of an unarchived web page.
let bundledValidation=null;
export function validateKnowledgePacks(raw){
 if(raw===bundledKnowledgePacks&&bundledValidation)return bundledValidation;
 try{
  const packs=safeReasoningData(raw,{bytes:1500000,items:40000,depth:10});reasoningList(packs,16,1);
  const ids=new Map(),entities=new Map(),props=new Map(),allAliases=new Map(),packSources=new Map();
  for(const p of packs){
   fields(p,['id','version','category','sources','entries','propositions']);reasoningId(p.id);assert(/^[a-z][a-z0-9-]{0,29}$/.test(p.id),'pack-id');version(p.version);text(p.category,100);addUnique(ids,p.id,p);
   const sources=new Map();reasoningList(p.sources,200,1);
   for(const s of p.sources){fields(s,['id','url','title','publisher','sourceVersion','retrievedAt','rights','rightsUrl','reviewer','reviewStatus']);reasoningId(s.id);https(s.url);https(s.rightsUrl);for(const k of ['title','publisher','sourceVersion','reviewer'])text(s[k],240);date(s.retrievedAt);assert(rights.has(s.rights)&&rightsMatch(s),'pack-rights');assert(s.reviewStatus==='developer_checked','pack-review');addUnique(sources,s.id,s);}
   packSources.set(p.id,sources);reasoningList(p.entries,500,1);reasoningList(p.propositions,1000);
   for(const row of p.entries){fields(row,['id','label','aliases','kind','summary','sourceId','locator','validFrom','validUntil']);reasoningId(row.id);assert(row.id.startsWith(p.id+'.')&&/^[a-z][a-z0-9.-]+$/.test(row.id)&&row.id.length<=76,'pack-entry-id');text(row.label,120);text(row.summary,700);text(row.locator,240);assert(['class','individual'].includes(row.kind),'pack-kind');period(row);sourceFor(sources,row);reasoningList(row.aliases,16);const aliases=[row.label,...row.aliases];const seen=new Set();for(const alias of aliases){const key=packAlias(alias);assert(!seen.has(key),'pack-duplicate-alias-in-entry');seen.add(key);aliasPut(allAliases,alias,row.id);}aliasPut(allAliases,row.id,row.id);addUnique(entities,row.id,{pack:p,row});}
   for(const row of p.propositions){fields(row,['id','subject','predicate','object','polarity','sourceId','locator','validFrom','validUntil']);reasoningId(row.id);assert(row.id.startsWith(p.id+'.')&&/^[a-z][a-z0-9.-]+$/.test(row.id)&&row.id.length<=76,'pack-proposition-id');reasoningId(row.subject);reasoningId(row.object);assert(row.subject!==row.object,'pack-self');assert(['is_a','instance_of'].includes(row.predicate),'pack-predicate');assert(['positive','negative'].includes(row.polarity),'pack-polarity');period(row);sourceFor(sources,row);text(row.locator,240);addUnique(props,row.id,{pack:p,row});}
  }
  assert(entities.size<=1000&&props.size<=2000,'pack-count');
  for(const id of props.keys())assert(!entities.has(id),'pack-duplicate-evidence-id');
  for(const id of entities.keys()){const aliases=allAliases.get(packAlias(id));assert(aliases.size===1&&aliases.has(id),'pack-id-alias-collision');}
  for(const {row} of props.values()){const a=entities.get(row.subject)?.row,b=entities.get(row.object)?.row;assert(a&&b,'pack-dangling-relation');assert(b.kind==='class'&&a.kind===(row.predicate==='is_a'?'class':'individual'),'pack-relation-type');}
  const fingerprint=reasoningFingerprint(packs),result=Object.freeze({ok:true,packs:deepFreezeReasoning(packs),fingerprint});if(raw===bundledKnowledgePacks)bundledValidation=result;return result;
 }catch(e){return {ok:false,error:String(e?.message||'invalid-pack').slice(0,120)};}
}
const signatures=deepFreezeReasoning([{id:'is_a',arity:2,domain:'class',range:'class',directed:true,inverseOf:null,transitive:true},{id:'instance_of',arity:2,domain:'individual',range:'class',directed:true,inverseOf:null,transitive:false}]);
function card(pack,row){const src=pack.sources.find(s=>s.id===row.sourceId);return deepFreezeReasoning({id:'e.'+row.id,packId:pack.id,packVersion:pack.version,sourceId:src.id,url:src.url,title:src.title,publisher:src.publisher,sourceVersion:src.sourceVersion,retrievedAt:src.retrievedAt,rights:src.rights,rightsUrl:src.rightsUrl,reviewer:src.reviewer,reviewStatus:src.reviewStatus,locator:row.locator,validFrom:row.validFrom,validUntil:row.validUntil,contentDigest:reasoningFingerprint({packId:pack.id,packVersion:pack.version,row,source:src})});}
function graphEvidence(c){return {id:c.id,kind:'source_linked',sourceRef:c.url,sourceVersion:c.sourceVersion,locator:c.locator,retrievedAt:c.retrievedAt,license:c.rights,excerptOrDigest:'sha256-local:'+c.contentDigest,reviewStatus:c.reviewStatus};}
// Build independent immutable indexes for a date and a set of enabled packs.
// Filtering happens before proof; neither stale entries nor disabled endpoints can be premises.
const bundledCatalogCache=new Map(),catalogCacheLimit=4;
export function createKnowledgeCatalog(raw=bundledKnowledgePacks,{enabled=null,asOf=new Date().toISOString().slice(0,10)}={}){
 const check=validateKnowledgePacks(raw);if(!check.ok)throw Error(check.error);const packs=check.packs,at=date(asOf);
 const selected=enabled===null?new Set(packs.map(p=>p.id)):new Set(enabled);
 assert(enabled===null||Array.isArray(enabled)&&enabled.length===selected.size&&enabled.every(id=>packs.some(p=>p.id===id)),'pack-selection');
 const cacheKey=raw===bundledKnowledgePacks?JSON.stringify([asOf,packs.filter(p=>selected.has(p.id)).map(p=>p.id)]):null;
 if(cacheKey!==null&&bundledCatalogCache.has(cacheKey)){const hit=bundledCatalogCache.get(cacheKey);bundledCatalogCache.delete(cacheKey);bundledCatalogCache.set(cacheKey,hit);return hit;}
 const all=new Map(),entries=new Map(),aliases=new Map(),allAliases=new Map(),cards=new Map(),evidence=[],entities=[],propositions=[];
 for(const p of packs)for(const row of p.entries){const c=card(p,row),value=deepFreezeReasoning({...row,packId:p.id,packVersion:p.version,category:p.category,source:c});all.set(row.id,value);for(const name of [row.id,row.label,...row.aliases])aliasPut(allAliases,name,row.id);if(!selected.has(p.id)||!active(row,at))continue;entries.set(row.id,value);for(const name of [row.id,row.label,...row.aliases])aliasPut(aliases,name,row.id);cards.set(c.id,c);evidence.push(graphEvidence(c));entities.push({id:row.id,label:row.label,aliases:row.aliases,kind:row.kind,provenance:'source_linked',evidenceIds:[c.id]});}
 for(const p of packs){if(!selected.has(p.id))continue;for(const row of p.propositions){if(!active(row,at)||!entries.has(row.subject)||!entries.has(row.object))continue;const c=card(p,row);assert(!cards.has(c.id),'pack-evidence-id');cards.set(c.id,c);evidence.push(graphEvidence(c));propositions.push({id:'p.'+row.id,schemaVersion:reasoningSchemaVersion,predicateId:row.predicate,typedArguments:[row.subject,row.object],polarity:row.polarity,scope:'default',contextId:'pack',validInterval:{start:date(row.validFrom),end:row.validUntil===null?date('9999-12-31'):date(row.validUntil)},provenance:'source_linked',evidenceIds:[c.id],status:'registered'});}}
 const graph=validateSnapshot({schemaVersion:reasoningSchemaVersion,knowledgeVersion:'packs-v022',ruleVersion:reasoningRuleVersion,rules:reasoningRules,relationTypes:signatures,entities,propositions,evidence});if(!graph.ok)throw Error('pack-graph:'+graph.error);
 const list=deepFreezeReasoning([...entries.values()]);
 function resolve(alias){let key;try{key=packAlias(alias);}catch{return {status:'unknown',candidates:[]};}const found=[...(aliases.get(key)||[])].sort();if(found.length===1)return {status:'resolved',entry:entries.get(found[0]),candidates:found};if(found.length>1)return {status:'ambiguous',candidates:found.map(id=>entries.get(id).label+' ('+id+')')};const inactive=[...(allAliases.get(key)||[])];return {status:inactive.length?'inactive':'unknown',candidates:inactive};}
 let searchIndex=null;function search(query='',limit=30){if(typeof query!=='string'||query.length>120||!Number.isSafeInteger(limit)||limit<1||limit>100)return [];const q=query.trim().normalize('NFKC').toLowerCase().replace(/\s+/gu,'');searchIndex??=createCatalogSearchIndex(list,packAlias);return searchIndex.search(q,limit);}
 function reason(subject,predicate,object,polarity='positive'){
  const a=resolve(subject),b=resolve(object);if(a.status!=='resolved'||b.status!=='resolved'||!['is_a','instance_of'].includes(predicate)||!['positive','negative'].includes(polarity))return {status:'unknown',reason:a.status+'/'+b.status,proofVerified:false,proof:null,sources:[],candidates:[...(a.candidates||[]),...(b.candidates||[])]};
  const r=reasoningByAliases({subject:a.entry.id,object:b.entry.id,predicateId:predicate,polarity,contextId:'pack',scope:'default',at},graph.snapshot);
  // Only evidence actually used by a replay-verified proof or its verified opposing witness.
  const ids=new Set();if(r.proofVerified)for(const side of [r.proof?.positiveProof,r.proof?.negativeProof])if(side)for(const id of [...side.evidenceIds,...side.conflictEvidenceIds])ids.add(id);
  return {...r,sources:[...ids].sort().map(id=>cards.get(id)).filter(Boolean)};
 }
 function related(id){const ids=new Set(),q={contextId:'pack',scope:'default'};for(const pred of ['is_a','instance_of']){for(const p of reasoningOutgoing(graph.snapshot,q,id,pred,'positive'))ids.add(p.typedArguments[1]);for(const p of reasoningIncoming(graph.snapshot,q,id,pred,'positive'))ids.add(p.typedArguments[0]);}return [...ids].sort().map(i=>entries.get(i));}
 const catalog=Object.freeze({asOf,queryTime:at,sourceCard:id=>cards.get(id)??null,packFingerprint:check.fingerprint,packInfo:deepFreezeReasoning(packs.map(p=>({id:p.id,version:p.version,category:p.category,enabled:selected.has(p.id),total:p.entries.length,active:p.entries.filter(e=>entries.has(e.id)).length}))),list,snapshot:graph.snapshot,resolve,search,reason,related,get:id=>entries.get(id)||null});
 if(cacheKey!==null){bundledCatalogCache.set(cacheKey,catalog);while(bundledCatalogCache.size>catalogCacheLimit)bundledCatalogCache.delete(bundledCatalogCache.keys().next().value);}
 return catalog;
}
let current=null;
export function clearKnowledgeCatalogCache(){bundledCatalogCache.clear();current=null;bundledValidation=null;}
export function currentKnowledgeCatalog(){const today=new Date().toISOString().slice(0,10);if(!current||current.asOf!==today)current=createKnowledgeCatalog(bundledKnowledgePacks,{asOf:today});return current;}
