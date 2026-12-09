import {validateSnapshot} from '../reasoning/graph.js';
import {deepFreezeReasoning,reasoningSchemaVersion} from '../reasoning/schema.js';
import {reasoningRules,reasoningRuleVersion} from '../reasoning/rules.js';
export const classificationBaseSha='324be7d9384fa25deaecf36cce44dbb0b7b6622e';
const labels={whale:'고래',dolphin:'돌고래',human:'사람',cat:'고양이',dog:'개',mammal:'포유류',vertebrate:'척추동물',sparrow:'참새',penguin:'펭귄',bird:'조류',shark:'상어',fish:'어류',animal:'동물',life:'생물',rose:'장미',plant:'식물',square:'정사각형',rectangle:'직사각형',quadrilateral:'사각형',polygon:'다각형'};
// One canonical source for the original 18 directed classification edges.
const pairs=[['whale','mammal'],['dolphin','mammal'],['human','mammal'],['cat','mammal'],['dog','mammal'],['mammal','vertebrate'],['sparrow','bird'],['penguin','bird'],['bird','vertebrate'],['shark','fish'],['fish','vertebrate'],['vertebrate','animal'],['animal','life'],['rose','plant'],['plant','life'],['square','rectangle'],['rectangle','quadrilateral'],['quadrilateral','polygon']];
export const classificationFacts=deepFreezeReasoning(pairs.map(([a,b])=>[labels[a],labels[b]]));
export const reasoningRelationTypes=deepFreezeReasoning([
 {id:'is_a',arity:2,domain:'class',range:'class',directed:true,inverseOf:null,transitive:true},
 {id:'instance_of',arity:2,domain:'individual',range:'class',directed:true,inverseOf:null,transitive:false},
 {id:'likes',arity:2,domain:'individual',range:'individual',directed:true,inverseOf:null,transitive:false},
 {id:'part_of',arity:2,domain:'class',range:'class',directed:true,inverseOf:null,transitive:false},
 {id:'causes',arity:2,domain:'class',range:'class',directed:true,inverseOf:null,transitive:false}
]);
function checked(raw){const v=validateSnapshot(raw);if(!v.ok)throw Error('Reasoning knowledge: '+v.error);return v.snapshot;}
const legacyId=(a,b)=>'e.'+a+'_'+b;
const publicEvidence=pairs.map(([a,b],i)=>({id:legacyId(a,b),kind:'legacy_curated',sourceRef:'src/modules/logic.js',sourceVersion:classificationBaseSha,locator:`line 2, facts[${i}]`,retrievedAt:'2026-12-09',license:'Repository MIT; external provenance not verified',excerptOrDigest:`${labels[a]} → ${labels[b]}`,reviewStatus:'external_unverified'}));
export const publicReasoningSnapshot=checked({schemaVersion:reasoningSchemaVersion,knowledgeVersion:'public-v019',ruleVersion:reasoningRuleVersion,rules:reasoningRules,relationTypes:reasoningRelationTypes,evidence:publicEvidence,
 entities:Object.entries(labels).map(([id,label])=>({id:'class.'+id,label,aliases:[],kind:'class',provenance:'legacy_curated',evidenceIds:pairs.filter(([a,b])=>a===id||b===id).map(([a,b])=>legacyId(a,b))})),
 propositions:pairs.map(([a,b])=>({id:'p.'+a+'_'+b,schemaVersion:reasoningSchemaVersion,predicateId:'is_a',typedArguments:['class.'+a,'class.'+b],polarity:'positive',scope:'default',contextId:'public',validInterval:null,provenance:'legacy_curated',evidenceIds:[legacyId(a,b)],status:'registered'}))});
// Explicit synthetic lab only; no personal data, no imported evidence or public context.
const sandboxRows=[['ab','is_a','a','b'],['bc','is_a','b','c'],['ba','is_a','b','a'],['not_ab','is_a','a','b','negative'],['not_cd','is_a','c','d','negative'],['xa','instance_of','x','a'],['xy','likes','x','y'],['yz','likes','y','z'],['part_ab','part_of','a','b'],['part_bc','part_of','b','c'],['dc','is_a','d','c','positive',{start:1000,end:2000}],['not_dc','is_a','d','c','negative',{start:2000,end:3000}],['other_not_ab','is_a','a','b','negative',null,'other']];
const sandboxEntityId=id=>('xyz'.includes(id)?'individual.':'class.')+id;
const sandboxEvidence=[{id:'e.fixture',kind:'synthetic_fixture',sourceRef:'src/data/reasoning-knowledge.js',sourceVersion:'sandbox-v019',locator:'sandboxRows',retrievedAt:null,license:'Synthetic local example (not a real-world source)',excerptOrDigest:'Explicit sandbox assumptions only',reviewStatus:'synthetic'}];
export const sandboxReasoningSnapshot=checked({schemaVersion:reasoningSchemaVersion,knowledgeVersion:'sandbox-v019',ruleVersion:reasoningRuleVersion,rules:reasoningRules,relationTypes:reasoningRelationTypes,evidence:sandboxEvidence,
 entities:[...'abcdxyz'].map(id=>({id:sandboxEntityId(id),label:'abcd'.includes(id)?id.toUpperCase():id,aliases:'ab'.includes(id)?['ambiguous']:[],kind:'xyz'.includes(id)?'individual':'class',provenance:'synthetic_fixture',evidenceIds:['e.fixture']})),
 propositions:sandboxRows.map(([id,predicateId,a,b,polarity='positive',validInterval=null,scope='default'])=>({id:'s.'+id,schemaVersion:reasoningSchemaVersion,predicateId,typedArguments:[sandboxEntityId(a),sandboxEntityId(b)],polarity,scope,contextId:'sandbox',validInterval,provenance:'synthetic_fixture',evidenceIds:['e.fixture'],status:'registered'}))});
