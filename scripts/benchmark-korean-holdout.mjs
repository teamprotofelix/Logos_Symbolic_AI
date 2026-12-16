// Execute the original independent fixture exactly as delivered.
// Automatic act-routing classification is NOT full semantic acceptance or human usefulness.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Engine} from '../src/core/engine.js';
import {ExtendedLexicon} from '../src/lexicon/extended.js';
import {packBytes} from './lexicon-pack.mjs';
const fixture=gunzipSync(readFileSync(new URL('../benchmarks/fixtures/korean-language-holdout.json.gz',import.meta.url)));
if(createHash('sha256').update(fixture).digest('hex')!=='e1acc0d16e3e6aa2c08a9df890ddb74f1aad35daf1c797645b13efe9adb0df91')throw Error('holdout-integrity');
const cases=JSON.parse(fixture.toString('utf8')).cases;
if(cases.length!==60||cases.reduce((n,c)=>n+c.turns.length,0)!==127)throw Error('holdout-count');
function classify(r){
 const a=r.languageConversation?.act,rule=r.rule??'',mod=r.module??'',s=r.semantics;
 if(a){const m={report:'user_report',recall:'followup',correct:'correction',stop:'stop_followups',resume:'followup',clarify:'clarification',conditional:'plan'};return m[a]??a;}
 if(r.lexicalEvidence)return r.lexicalEvidence.selectedSenseId?'followup':r.unknown?'unknown':'definition';
 if(['memory','episodes'].includes(mod))return 'memory';
 if(mod==='math')return 'math';if(mod==='logic')return 'logic';
 if(rule==='semantics.analyze'||rule==='morphology.analyze'||rule==='vocabulary.analyze')return 'analysis';
 if(['context.reset','context.goal-end','context.cancel'].includes(rule))return 'topic_switch';
 if(rule==='context.corrected')return 'correction';
 if(['context.resolved','context.selected','context.detail-linked','dialogue.explain','interaction.explain'].includes(rule))return 'followup';
 if(['context.clarify','context.ask-detail','context.withheld','nlg.clarify','interaction.clarify'].includes(rule))return 'clarification';
 if(r.unknown||r.confidence==='unknown'||r.metaAudit?.action==='withhold')return 'unknown';
 if(mod==='knowledge'||mod==='knowledge-packs'||rule==='vocabulary.lookup')return 'definition';
 if(/preference|likes|dislike/.test(rule))return 'preference';
 if(/thank/.test(rule))return 'thanks';if(/greet|hello/.test(rule))return 'greet';if(/affirm/.test(rule))return 'affirm';
 if(/capability|identity/.test(rule))return 'capability';
 if(/compare/.test(rule))return 'comparison';
 if(s?.epistemicStatus==='user_report'&&s.predicate?.lemma){if(['desire','prospective'].includes(s.eventStatus)||s.temporalRelation==='future')return 'plan';if(['좋아하다','싫어하다'].includes(s.predicate.lemma))return 'preference';if(['reported','negated'].includes(s.eventStatus))return 'user_report';}
 return 'unmapped';
}
function evaluate(factory){const rows=[],times=[];for(const c of cases){const e=factory();for(const [i,t] of c.turns.entries()){const start=performance.now();let r,error=null;try{r=e.respond(t.input);}catch(ex){error=String(ex?.message??ex);r={};}const latency=performance.now()-start;times.push(latency);const act=classify(r);rows.push({id:c.id,turn:i+1,input:t.input,expectedAct:t.expectedAct,invariant:t.invariant,actualAct:act,actMatch:!error&&act===t.expectedAct,unknown:!!r.unknown||r.confidence==='unknown',rule:r.rule??null,module:r.module??null,audit:r.metaAudit?.action??null,text:r.text??null,frame:r.languageConversation?.frame??r.semantics??null,lexicalEvidence:r.lexicalEvidence??null,contextEvidence:r.contextEvidence??null,semanticAcceptance:'manual-review-required',latencyMs:latency,error});}}times.sort((a,b)=>a-b);return {turns:rows.length,actMatch:rows.filter(r=>r.actMatch).length,sessions:cases.length,sessionActMatch:cases.filter(c=>rows.filter(r=>r.id===c.id).every(r=>r.actMatch)).length,unknown:rows.filter(r=>r.unknown).length,errors:rows.filter(r=>r.error).length,p50:times[Math.ceil(times.length*.5)-1],p95:times[Math.ceil(times.length*.95)-1],rows};}
const argv=process.argv.slice(2);
const arg=key=>{
 const i=argv.indexOf(key);
 if(i<0)return null;
 if(!argv[i+1]||argv[i+1].startsWith('--'))throw Error('missing value for '+key);
 return argv[i+1];
};
const base=arg('--baseline'),out=arg('--out');
const lexicon=new ExtendedLexicon(),bytes=packBytes();
await lexicon.install(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
let baseline=null;
if(base){
 const m=await import(pathToFileURL(resolve(base,'src/core/engine.js')).href);
 baseline=evaluate(()=>new m.Engine());
}
const autoPack=new ExtendedLexicon();
await autoPack.installNative(Uint8Array.from(readFileSync(new URL('../language/ko.json',import.meta.url))).buffer);
const native=evaluate(()=>new Engine({}, {lexicon:autoPack}));
const core=evaluate(()=>new Engine()),full=evaluate(()=>new Engine({}, {lexicon}));
const targets={actMatchRate:.85,sessionActMatchRate:.75,maxErrors:0};
const gates=Object.fromEntries(Object.entries({core,full,native}).map(([tier,result])=>[tier,{
 actPass:result.actMatch/result.turns>=targets.actMatchRate,
 sessionPass:result.sessionActMatch/result.sessions>=targets.sessionActMatchRate,
 errorsPass:result.errors<=targets.maxErrors
}]));
const pass=Object.values(gates).every(tier=>Object.values(tier).every(Boolean));
const report={schema:1,node:process.version,baseline,core,full,native,targets,gates,pass,
 scope:'Original 60-session/127-turn public route diagnostic. Passing is necessary but semantic acceptance and human usefulness require separate evidence.'};
if(out)writeFileSync(out,JSON.stringify(report,null,2)+'\n');
const summary=x=>x&&Object.fromEntries(Object.entries(x).filter(([k])=>k!=='rows'));
console.log(JSON.stringify({baseline:summary(baseline),core:summary(core),full:summary(full),native:summary(native),targets,gates,pass}));
if(argv.includes('--require-targets')&&!pass)process.exitCode=1;
