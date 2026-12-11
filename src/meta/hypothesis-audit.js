import {safeReasoningData,canonicalReasoning} from '../reasoning/schema.js';
import {generateHypotheses} from '../creativity/hypotheses.js';
// Replay the complete bounded search from trusted public knowledge. Never trust
// caller-supplied approval flags, digests, proof payloads or omission of candidates.
export function auditHypotheses(raw,requestValue,options={}){
 try{const candidate=safeReasoningData(raw,{bytes:1500000,items:60000,depth:16});const expected=generateHypotheses(requestValue,options);if(!candidate.ok||!expected.ok||canonicalReasoning(candidate)!==canonicalReasoning(expected))return {ok:false,status:'withheld',reason:'hypothesis-replay-mismatch',confirmed:false};return {ok:true,status:'verified-structure-only',confirmed:false,count:expected.candidates.length};}catch{return {ok:false,status:'withheld',reason:'hypothesis-invalid',confirmed:false};}
}
