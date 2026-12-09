// Independent, developer-authored fixture values. Never derive expected values
// from the implementation. This is not an independent human assessment.
import {readFileSync} from 'node:fs';
import {Engine} from '../src/core/engine.js';
import {EpisodeStore} from '../src/memory/store.js';
import {createSessionAdapter} from '../src/memory/adapter.js';
import {combineEvidence} from '../src/reasoning/composition.js';
import {createPlanResources,episodePlanResources,planQuery} from '../src/reasoning/query-plan.js';
import {executeQueryPlan} from '../src/reasoning/executor.js';
import {replayQueryPlan} from '../src/reasoning/plan-verification.js';
export const fixture=JSON.parse(readFileSync(new URL('../benchmarks/fixtures/compositional-v020.json',import.meta.url),'utf8'));
export const baseTime=fixture.context.referenceInstant;
export const lit=literal=>({literal});
export const ref=stepId=>({stepId,outputPort:'value'});
export const step=(id,operator,mode,inputs)=>({id,operator,mode,inputs});
export const spec=(steps,outputIds=[steps.at(-1).id])=>({steps,outputIds});
export const q=(value,unitId)=>lit({value,unitId});
export const proof=(id,subject,object,polarity='positive')=>step(id,'prove','judgment',[lit({subject,object,predicateId:'is_a',polarity})]);
export const knowledge=id=>step(id,'lookup','entry',[lit('llm')]);
export const sum=(a,b,id='sum')=>step(id,'calculate','add',[a,b]);
export function resources(dataset='public',options={}){return createPlanResources({dataset,referenceInstant:baseTime,timeZone:fixture.context.timeZone,...options});}
export function run(raw,r=resources(),budget={}){const p=planQuery(raw,r,budget);return p.ok?executeQueryPlan(p.plan,r):p;}
export function makeEngine(adapter=createSessionAdapter(),idPrefix='test'){let n=0;return new Engine({}, {store:new EpisodeStore(adapter),clock:()=>new Date(baseTime),timeZone:()=>fixture.context.timeZone,id:()=>`${idPrefix}-${++n}`});}
export async function approveRecord(e,text){const p=e.respond('사건 기억: '+text);if(p.rule!=='episode.preview')throw Error('fixture-preview-failure');const v=await e.respondAsync('기억 승인: '+p.memoryPreview);if(v.rule!=='episode.committed')throw Error('fixture-approval-failure');return e.episodes.store.view().records.at(-1);}
export function booksPlan(records){const rows=records.map((r,i)=>step('r'+(i+1),'event-query','books',[lit({id:r.id,revision:r.revision})]));return spec([...rows,sum(ref(rows[0].id),ref(rows[1].id))]);}
export function invalidPlan(name){const a=knowledge('a'),b=knowledge('b'),list=step('list','compose','list',[ref('a'),ref('b')]);const obj=spec([a,b,list]);switch(name){case'duplicate-id':obj.steps[1].id='a';return obj;case'cycle':return spec([step('a','compose','list',[ref('b')]),step('b','compose','list',[ref('a')])]);case'missing-step':list.inputs[1]=ref('missing');return obj;case'unknown-port':list.inputs[1].outputPort='__private';return obj;case'unreachable':return spec([a,b],['a']);case'unknown-operator':a.operator='eval';return obj;case'extra-field':a.url='https://example.invalid';return obj;case'wrong-type':return spec([a,sum(ref('a'),q('2','m'))]);case'duplicate-json-key':return '복합 질의: {"steps":[],"steps":[],"outputIds":[]}';case'prototype-key':return '복합 질의: {"__proto__":{"polluted":true},"steps":[],"outputIds":[]}';case'oversize':return '복합 질의: '+' '.repeat(33000)+'{}';case'excess-depth':{const steps=[a];for(let i=0;i<7;i++)steps.push(step('x'+i,'compose','list',[ref(steps.at(-1).id)]));return spec(steps);}default:throw Error('unknown-fixture');}}
export async function evaluateCase(c){let actual=null,passed=false,replayed=null,details=null,wrongCertainty=false;try{if(c.category==='truth-table'){actual=combineEvidence(c.op,c.states);passed=actual===c.expected;wrongCertainty=!passed&&actual!=='unknown';}
 else if(c.category==='invalid-plan'||c.category==='withhold'){const r=planQuery(c.raw??invalidPlan(c.mutation),resources());actual=r.ok?'accepted':c.category==='withhold'?'withheld':'rejected';passed=actual===c.expected;wrongCertainty=r.ok;details=r.error??null;}
 else{let r=resources(),a;if(c.category==='natural-plan')a=run(c.raw,r);else if(c.category==='quantity'||c.category==='compare'){a=run(spec([step('answer',c.category==='quantity'?'calculate':'compare',c.op,[lit(c.a),lit(c.b)])]),r);}else if(c.category==='sandbox'){r=resources('sandbox');a=run(spec([proof('p',c.subject,c.object)]),r);}else if(c.category==='memory-books'){const e=makeEngine();const records=[];for(const text of c.records)records.push(await approveRecord(e,text));r=episodePlanResources(e.episodes);a=run(booksPlan(records),r);}else throw Error('unknown-category');
  const out=a.ok?a.stepResults.find(x=>x.stepId===a.outputIds[0]):null;details=a.ok?{complete:a.complete,scope:a.answerScope,unresolved:a.unresolved,steps:a.stepResults.length}:a.error;
  if(c.category==='quantity'||c.category==='memory-books'){actual=out?.complete?out.typedValue.value:null;passed=actual===c.expected&&(c.unit===undefined||c.unit===null||out.typedValue.unitId===c.unit)&&(!c.reason||JSON.stringify(a.unresolved).includes(c.reason));wrongCertainty=actual!==null&&!passed;}
  else if(c.category==='compare'){actual=out?.complete?out.status:'withheld';passed=actual===c.expected;wrongCertainty=actual!=='withheld'&&!passed;}
  else {actual=a.ok?a.aggregateStatus:'withheld';passed=actual===c.expected&&(c.steps===undefined||a.stepResults.length===c.steps)&&(c.expectedComplete===undefined||a.complete===c.expectedComplete);wrongCertainty=actual!=='unknown'&&actual!=='withheld'&&!passed;}
  if(a.ok&&a.complete){const replay=replayQueryPlan(a,r);replayed=replay.ok;passed=passed&&replayed;}
 }
 }catch(e){details=String(e.message);passed=false;}return {id:c.id,category:c.category,expected:c.expected,actual,passed,replayed,wrongCertainty,details};}
export async function evaluateCompositionalCases(){const results=[];for(const c of fixture.cases)results.push(await evaluateCase(c));const byCategory={};for(const r of results){const bucket=byCategory[r.category]??={total:0,pass:0};bucket.total++;if(r.passed)bucket.pass++;}return {n:results.length,pass:results.filter(r=>r.passed).length,wrongCertainty:results.filter(r=>r.wrongCertainty).length,replay:{n:results.filter(r=>r.replayed!==null).length,pass:results.filter(r=>r.replayed===true).length},byCategory,results,independentHumanReviewer:'NOT RUN'};}
