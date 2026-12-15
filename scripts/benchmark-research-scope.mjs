import {runScopeEvaluation} from '../benchmarks/scope-comparison-evaluation.mjs';

const result=await runScopeEvaluation();
console.log(JSON.stringify(result,null,2));
if(result.passed!==result.caseCount)process.exitCode=1;
