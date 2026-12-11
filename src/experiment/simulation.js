import {safeReasoningData,reasoningFields,reasoningList,reasoningFingerprint,deepFreezeReasoning} from '../reasoning/schema.js';
import {dimension,sameDimension,combineDimensions,quantity,operate,compare,serializeQuantity} from './quantities.js';
export const experimentVersion='1.0.0';
export const simulationRule='bounded-rational-grid-v1';
const requireOK=(x,code)=>{if(!x)throw Error(code);};
const comparisons=['lt','le','eq','ne','ge','gt'];
const fail=(reason,extra={})=>deepFreezeReasoning({ok:false,status:'withheld',reason,confirmed:false,rows:[],...extra});
const code=e=>/^[a-z0-9-]{1,80}$/.test(String(e?.message))?e.message:'invalid-model';
const id=x=>{requireOK(typeof x==='string'&&/^[a-z][a-z0-9_]{0,31}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x),'invalid-variable-id');return x;};
const budget=n=>{let steps=0;return {tick(){if(steps>=n)throw Error('step-limit');steps++;},used:()=>steps};};
const reference=(v)=>({var:v});
const constant=(value,unit)=>({value,unit});
const pair=(op,left,right)=>({op,left,right});
// Frozen illustrative models: assumptions, not measurements or verified physical laws.
const models={
 motion:{schemaVersion:experimentVersion,variables:[{id:'speed',role:'independent',unit:'m/s',value:'2',spread:'1'},{id:'duration',role:'control',unit:'s',value:'5'}],outputs:[{id:'distance',unit:'m',expr:pair('mul',reference('speed'),reference('duration'))}],constraints:[{phase:'premise',op:'ge',left:reference('speed'),right:constant('0','m/s')},{phase:'premise',op:'gt',left:reference('duration'),right:constant('0','s')}],goal:{output:'distance',op:'ge',threshold:constant('10','m')},seed:42,trials:12,maxSteps:10000},
 conduction:{schemaVersion:experimentVersion,variables:[{id:'thickness',role:'independent',unit:'cm',value:'4',spread:'1'},{id:'conductivity',role:'control',unit:'W/m/K',value:'0.04'},{id:'area',role:'control',unit:'m2',value:'0.1'},{id:'delta_t',role:'control',unit:'deltaK',value:'10'}],outputs:[{id:'heat_rate',unit:'W',expr:pair('div',pair('mul',pair('mul',reference('conductivity'),reference('area')),reference('delta_t')),reference('thickness'))}],constraints:[{phase:'premise',op:'gt',left:reference('thickness'),right:constant('0','m')},{phase:'premise',op:'ge',left:reference('conductivity'),right:constant('0','W/m/K')},{phase:'premise',op:'gt',left:reference('area'),right:constant('0','m2')},{phase:'premise',op:'ge',left:reference('delta_t'),right:constant('0','deltaK')},{phase:'result',op:'ge',left:reference('heat_rate'),right:constant('0','W')}],goal:{output:'heat_rate',op:'le',threshold:constant('1','W')},seed:42,trials:12,maxSteps:10000}
};
export const experimentPresets=deepFreezeReasoning(models);
// A closed AST grammar: {var}, {value,unit}, or {op,left,right}. Compile all
// expressions and units before evaluation, including constraints and dead branches.
function compile(raw){
 const m=safeReasoningData(raw,{bytes:48000,items:3000,depth:16});
 reasoningFields(m,['schemaVersion','variables','outputs','constraints','goal','seed','trials','maxSteps']);
 requireOK(m.schemaVersion===experimentVersion,'model-version');
 requireOK(Number.isSafeInteger(m.seed)&&m.seed>=1&&m.seed<=0xffffffff,'invalid-seed');
 requireOK(Number.isSafeInteger(m.trials)&&m.trials>=1&&m.trials<=128,'trial-limit');
 requireOK(Number.isSafeInteger(m.maxSteps)&&m.maxSteps>=1&&m.maxSteps<=50000,'invalid-budget');
 reasoningList(m.variables,12,1);reasoningList(m.outputs,8,1);reasoningList(m.constraints,12);
 const inputs=new Map(),outputs=new Map(),all=new Map(),compiled=new Map(),visiting=new Set(),order=[];
 for(const v of m.variables){reasoningFields(v,['id','role','unit','value'],['spread']);id(v.id);requireOK(!all.has(v.id),'duplicate-variable');requireOK(['independent','control'].includes(v.role),'invalid-role');requireOK(v.role==='independent'||!Object.hasOwn(v,'spread'),'control-variation');const base=quantity(v.value,v.unit),spread=quantity(v.spread??'0',v.unit);requireOK(compare('ge',spread,quantity('0',v.unit)),'negative-spread');const x={...v,base,spread,dim:base.dim};inputs.set(v.id,x);all.set(v.id,x);}
 requireOK([...inputs.values()].some(v=>v.role==='independent'),'no-independent-variable');
 for(const o of m.outputs){reasoningFields(o,['id','unit','expr']);id(o.id);requireOK(!all.has(o.id),'duplicate-variable');const x={...o,dim:dimension(o.unit)};outputs.set(o.id,x);all.set(o.id,x);}
 function expression(e,level=0,onlyInputs=false){requireOK(level<=8,'expression-depth');requireOK(e&&typeof e==='object'&&!Array.isArray(e),'invalid-expression');if(Object.hasOwn(e,'var')){reasoningFields(e,['var']);id(e.var);requireOK(all.has(e.var),'unknown-variable');requireOK(!onlyInputs||inputs.has(e.var),'premise-depends-on-output');if(outputs.has(e.var))visit(e.var);return {kind:'var',id:e.var,dim:all.get(e.var).dim,refs:[e.var]};}if(Object.hasOwn(e,'value')){reasoningFields(e,['value','unit']);const q=quantity(e.value,e.unit);return {kind:'constant',q,dim:q.dim,refs:[]};}reasoningFields(e,['op','left','right']);const left=expression(e.left,level+1,onlyInputs),right=expression(e.right,level+1,onlyInputs);return {kind:'operation',op:e.op,left,right,dim:combineDimensions(e.op,left.dim,right.dim),refs:[...new Set([...left.refs,...right.refs])].sort()};}
 function visit(name){if(compiled.has(name))return;requireOK(!visiting.has(name),'dependency-cycle');visiting.add(name);const o=outputs.get(name),expr=expression(o.expr);requireOK(sameDimension(o.dim,expr.dim),'output-dimension-mismatch');compiled.set(name,{...o,compiled:expr});visiting.delete(name);order.push(name);}
 for(const name of [...outputs.keys()].sort())visit(name);
 const constraints=m.constraints.map((c,i)=>{reasoningFields(c,['phase','op','left','right']);requireOK(['premise','result'].includes(c.phase)&&comparisons.includes(c.op),'invalid-constraint');const left=expression(c.left,0,c.phase==='premise'),right=expression(c.right,0,c.phase==='premise');requireOK(sameDimension(left.dim,right.dim),'dimension-mismatch');return {id:'constraint-'+(i+1),phase:c.phase,op:c.op,left,right,refs:[...new Set([...left.refs,...right.refs])].sort()};});
 reasoningFields(m.goal,['output','op','threshold']);requireOK(outputs.has(m.goal.output)&&comparisons.includes(m.goal.op),'invalid-goal');reasoningFields(m.goal.threshold,['value','unit']);const threshold=quantity(m.goal.threshold.value,m.goal.threshold.unit);requireOK(sameDimension(threshold.dim,outputs.get(m.goal.output).dim),'goal-dimension-mismatch');
 return {m,inputs,outputs:compiled,order,constraints,threshold};
}
function plan(c){
 const premises=c.constraints.filter(x=>x.phase==='premise'),results=c.constraints.filter(x=>x.phase==='result');
 const p=[{id:'model',kind:'premise',depends:[],expected:'Valid bounded declarative model and unit-compatible formulas.'},{id:'sample',kind:'action',depends:['model'],expected:'Seeded grid varies independent variables only; controls stay fixed.'},...premises.map(x=>({id:x.id,kind:'premise',depends:['sample'],expected:'Input constraint must hold in every trial.'}))];
 const pre=['sample',...premises.map(x=>x.id)];
 for(const name of c.order)p.push({id:'compute-'+name,kind:'action',depends:[...new Set([...pre,...c.outputs.get(name).compiled.refs.filter(r=>c.outputs.has(r)).map(r=>'compute-'+r)])],expected:'Evaluate exact rational formula in declared output unit.'});
 const computed=c.order.map(x=>'compute-'+x);for(const x of results)p.push({id:x.id,kind:'constraint',depends:computed,expected:'Output constraint must hold in every trial.'});
 p.push({id:'goal',kind:'goal',depends:[...computed,...results.map(x=>x.id)],expected:'Compare the simulated output with the declared threshold, not empirical truth.'},{id:'report',kind:'expected-result',depends:['goal'],expected:'Simulation-only report; empirical observation requires separate user input.'});
 return {schemaVersion:experimentVersion,goal:c.m.goal,rule:simulationRule,nodes:p};
}
function evaluate(e,env,b){b.tick();if(e.kind==='var'){requireOK(env.has(e.id),'missing-variable');return env.get(e.id);}if(e.kind==='constant')return e.q;return operate(e.op,evaluate(e.left,env,b),evaluate(e.right,env,b));}
function seeded(seed){let x=seed>>>0;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0;};}
// No time-based randomness. Each varied input draws a grid point from -1..1,
// at 0.001 intervals. Grid sampling is not a confidence interval/distribution fit.
export function runSimulation(raw){
 let c;try{c=compile(raw);}catch(e){return fail(code(e));}
 const graph=plan(c),b=budget(c.m.maxSteps),next=seeded(c.m.seed),rows=[];let trial=0,stage='sample';
 try{
  const inputOrder=[...c.inputs.keys()].sort();for(trial=1;trial<=c.m.trials;trial++){
   stage='sample';b.tick();const env=new Map(),conditions=Object.create(null),values=Object.create(null);
   for(const name of inputOrder){b.tick();const v=c.inputs.get(name);let q=v.base;if(v.role==='independent'&&v.spread.n!==0n){const offset=String((next()%2001)-1000);q=operate('add',q,operate('mul',v.spread,operate('div',quantity(offset,'1'),quantity(1000,'1'))));}env.set(name,q);conditions[name]=serializeQuantity(q,v.unit);}
   for(const x of c.constraints.filter(x=>x.phase==='premise')){stage=x.id;requireOK(compare(x.op,evaluate(x.left,env,b),evaluate(x.right,env,b)),'premise-failed');}
   for(const name of c.order){stage='compute-'+name;const o=c.outputs.get(name),q=evaluate(o.compiled,env,b);env.set(name,q);values[name]=serializeQuantity(q,o.unit);}
   for(const x of c.constraints.filter(x=>x.phase==='result')){stage=x.id;requireOK(compare(x.op,evaluate(x.left,env,b),evaluate(x.right,env,b)),'constraint-failed');}
   stage='goal';b.tick();rows.push({trial,conditions,values,goalMet:compare(c.m.goal.op,env.get(c.m.goal.output),c.threshold)});
  }
  stage='report';b.tick();const modelDigest=reasoningFingerprint(c.m),body={schemaVersion:experimentVersion,kind:'simulation-report',status:'simulation_only',confirmed:false,rule:simulationRule,model:c.m,modelDigest,plan:graph,modelHypothesis:{kind:'model-assumption',id:'model-'+modelDigest,goal:c.m.goal,confirmed:false,scope:'under-declared-assumptions-only'},rows,summary:{trials:rows.length,goalMet:rows.filter(r=>r.goalMet).length,goalNotMet:rows.filter(r=>!r.goalMet).length,observedCount:0,steps:b.used(),complete:true},authority:{empiricalValidation:false,publicKnowledgeWrite:false,memoryWrite:false,automaticApply:false}};
  return deepFreezeReasoning({ok:true,...body,id:'simulation-'+reasoningFingerprint(body)});
 }catch(e){return fail(code(e),{plan:graph,failure:{trial:Math.min(trial,c.m.trials),stage,completedTrials:rows.length,steps:b.used()},complete:false});}
}
// A public classification hypothesis has no quantitative bridge in current packs.
// The supplied link must be obtained from the trusted session resolver in the UI.
export function documentaryPlan(raw){try{const link=safeReasoningData(raw,{bytes:16000,items:300,depth:8});reasoningFields(link,['id','digest','relation','versions','missingPremises','expectedObservation','falsificationCondition','reviewRevision']);requireOK(Number.isSafeInteger(link.reviewRevision)&&link.reviewRevision>0,'invalid-hypothesis-review');requireOK(/^h-[a-f0-9]{40}$/.test(link.id)&&/^[a-f0-9]{64}$/.test(link.digest),'invalid-hypothesis-link');reasoningFields(link.relation,['subject','predicate','object','polarity']);requireOK(['is_a','instance_of'].includes(link.relation.predicate)&&link.relation.polarity==='positive','invalid-hypothesis-link');const body={schemaVersion:experimentVersion,kind:'documentary-plan',status:'planning_only',confirmed:false,hypothesis:link,plan:{schemaVersion:experimentVersion,goal:link.relation,nodes:[{id:'scope',kind:'premise',depends:[],expected:'Replay the selected local classification hypothesis; review approval is not truth.'},{id:'criteria',kind:'action',depends:['scope'],expected:'Obtain independent public class definitions and defining criteria.'},{id:'opposition',kind:'action',depends:['criteria'],expected:'Look for contrary classifications and counterexamples.'},{id:'compare',kind:'goal',depends:['criteria','opposition'],expected:'Compare the target against defining criteria using reviewed sources.'},{id:'record',kind:'expected-result',depends:['compare'],expected:'Record reviewed documentary evidence separately; withhold until available.'}]},simulation:null,observations:[],missingQuantitativeBridge:true,authority:{empiricalValidation:false,publicKnowledgeWrite:false,memoryWrite:false,automaticApply:false}};return deepFreezeReasoning({ok:true,...body,id:'documentary-'+reasoningFingerprint(body)});}catch(e){return fail(code(e));}}
