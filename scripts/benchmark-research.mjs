import {readFileSync} from 'node:fs';
import {evaluateResearchCase} from '../src/research/evaluation.js';
const fixture=JSON.parse(readFileSync(new URL('../benchmarks/fixtures/research-v040.json',import.meta.url),'utf8'));
const results=fixture.cases.map(evaluateResearchCase),assertions=results.flatMap(r=>r.checks),failures=results.filter(r=>r.checks.some(c=>!c.pass)),times=results.map(r=>r.ms).sort((a,b)=>a-b);
const report={scenarios:results.length,assertions:assertions.length,passed:assertions.filter(x=>x.pass).length,multiModule:results.filter(r=>r.multiModule).length,failedCases:failures,p50Ms:times[Math.ceil(times.length*.5)-1],p95Ms:times[Math.ceil(times.length*.95)-1],maxMs:times.at(-1),independence:'Developer fixture; existing proof/hypothesis/experiment replay reused; not external truth or human evaluation'};
console.log(JSON.stringify(report,null,2));if(failures.length||report.assertions<440||report.multiModule<40)process.exitCode=1;
