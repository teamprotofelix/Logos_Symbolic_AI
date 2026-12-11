import {canonicalReasoning,safeReasoningData} from '../reasoning/schema.js';
import {runSimulation,documentaryPlan} from '../experiment/simulation.js';
// Full replay: caller flags, hashes, row omission and changed goals are insufficient.
export function auditExperiment(raw,source,kind='simulation'){
 try{const actual=safeReasoningData(raw,{bytes:4000000,items:150000,depth:16}),expected=kind==='simulation'?runSimulation(source):kind==='documentary'?documentaryPlan(source):null;if(!expected?.ok||!actual.ok||canonicalReasoning(actual)!==canonicalReasoning(expected))return {ok:false,status:'withheld',reason:'experiment-replay-mismatch',confirmed:false};return {ok:true,status:'verified-structure-only',confirmed:false};}catch{return {ok:false,status:'withheld',reason:'experiment-invalid',confirmed:false};}
}
