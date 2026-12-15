import {normalizeResearch,canonicalResearch,researchDigest,researchVersion,researchLimits,requireResearch,researchError} from './schema.js';
import {safeReasoningData,reasoningFields,deepFreezeReasoning} from '../reasoning/schema.js';
// Closed operation registry. User input never supplies executable modules or paths.
export const researchOperations=deepFreezeReasoning({
 analyze:{module:'multilingual',in:[],out:'TypedProposition'},
 analyzePublic:{module:'logic',in:[],out:'TypedProposition'},
 analyzePack:{module:'knowledge-packs',in:[],out:'TypedProposition'},
 prove:{module:'logic',in:['TypedProposition'],out:'VerifiedProof'},
 resolve:{module:'knowledge-packs',in:[],out:'ConceptPair'},
 compare:{module:'logic',in:['ConceptPair'],out:'VerifiedComparison'},
 hypothesize:{module:'creativity',in:['VerifiedComparison'],out:'HypothesisReview'},
 counterexample:{module:'creativity',in:['HypothesisReview'],out:'CounterexampleReview'},
 calculate:{module:'experiment',in:[],out:'ExactQuantity'},
 simulate:{module:'experiment',in:['ExactQuantity'],out:'SimulationReview'},
 verifyModel:{module:'meta',in:['ExactQuantity','SimulationReview'],out:'ConditionalResult'},
 compose:{module:'composition',in:['VerifiedProof','VerifiedProof'],out:'ComposedJudgment'}
});
export function makeResearchPlan(raw){
 const request=normalizeResearch(raw),nodes=[];
 function add(id,op,depends=[],slot=null){const a=researchOperations[op];nodes.push({id,op,module:a.module,inputTypes:a.in,outputType:a.out,depends,slot});}
 function analyzer(q){return /^논리\s*질의\s*[:：]/u.test(q)?'analyzePublic':/^지식\s*논리\s*[:：]/u.test(q)?'analyzePack':'analyze';}
 if(request.type==='claim'||request.type==='compound'){
  add('meaning',analyzer(request.question),[],'question');add('proof','prove',['meaning']);
  if(request.type==='compound'){add('meaning2',analyzer(request.secondQuestion),[],'secondQuestion');add('proof2','prove',['meaning2']);add('combined','compose',['proof','proof2']);}
 }else if(request.type==='comparison'||request.type==='hypothesis'){
  add('concepts','resolve');add('comparison','compare',['concepts']);
  if(request.type==='hypothesis'){add('hypotheses','hypothesize',['comparison']);add('opposition','counterexample',['hypotheses']);}
 }else{add('exact','calculate');add('simulation','simulate',['exact']);add('model-check','verifyModel',['exact','simulation']);}
 const body={schemaVersion:researchVersion,requestDigest:researchDigest(request),nodes,budget:{nodes:researchLimits.nodes,edges:researchLimits.edges,depth:researchLimits.depth,maxMillis:researchLimits.maxMillis}};
 return deepFreezeReasoning({...body,digest:researchDigest(body)});
}
export function validateResearchPlan(raw,request){
 try{
  const p=safeReasoningData(raw,{bytes:30000,items:1000,depth:8});
  reasoningFields(p,['schemaVersion','requestDigest','nodes','budget','digest']);
  requireResearch(Array.isArray(p.nodes)&&p.nodes.length>0&&p.nodes.length<=researchLimits.nodes,'node-limit');
  const seen=new Map();let edges=0;
  for(const n of p.nodes){
   reasoningFields(n,['id','op','module','inputTypes','outputType','depends','slot']);
   requireResearch(typeof n.id==='string'&&/^[a-z0-9-]{1,40}$/.test(n.id)&&!seen.has(n.id),'node-id');
   const a=Object.hasOwn(researchOperations,n.op)?researchOperations[n.op]:null;
   requireResearch(a&&n.module===a.module&&n.outputType===a.out&&canonicalResearch(n.inputTypes)===canonicalResearch(a.in),'operation-type');
   requireResearch(Array.isArray(n.depends)&&n.depends.length===a.in.length&&new Set(n.depends).size===n.depends.length,'dependency-count');
   const parents=n.depends.map(id=>seen.get(id));
   requireResearch(parents.every((x,i)=>x&&x.type===a.in[i]),'dependency-order-or-type');
   edges+=parents.length;const depth=1+Math.max(0,...parents.map(x=>x.depth));
   requireResearch(edges<=researchLimits.edges&&depth<=researchLimits.depth,'dag-budget');
   seen.set(n.id,{type:a.out,depth});
  }
  const expected=makeResearchPlan(request);
  requireResearch(canonicalResearch(p)===canonicalResearch(expected),'plan-request-mismatch');
  return {ok:true,plan:expected};
 }catch(e){return {ok:false,reason:researchError(e)};}
}
