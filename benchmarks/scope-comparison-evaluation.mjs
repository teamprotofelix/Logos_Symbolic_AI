import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ScopeComparisonSession} from '../src/research/scope-comparison.js';

export const scopeFixture=JSON.parse(readFileSync(new URL('./fixtures/scope-comparison-v1.json',import.meta.url),'utf8'));
const equivalent=(a,b)=>{
 try{assert.deepStrictEqual(a,b);return true;}catch{return false;}
};
const identity=(id,prefix='')=>typeof id==='string'&&id.startsWith(prefix)&&/^[a-f0-9]{64}$/.test(id.slice(prefix.length));
const sortIds=ids=>[...ids].sort();

export async function runScopeScenario(row){
 const session=new ScopeComparisonSession();
 const response=await session.run(row.input);
 return {response,result:session.view()};
}

export function assessScopeScenario(row,actual){
 const expected=row.expected,checks=[];
 const add=(name,want,got)=>checks.push({name,expected:want,actual:got,passed:equivalent(want,got)});
 if(Object.hasOwn(expected,'error')){
  add('rejection',{ok:false,reason:expected.error},actual.response);
  add('no-rejected-result',null,actual.result);
 }else{
  const result=actual.result;
  add('completed',{ok:true},actual.response);
  add('status',expected.status,result?.status??null);
  add('local-only',false,result?.externalValidation??null);
  add('question-binding',row.input.question.trim(),result?.question??null);
  for(const name of ['left','right']){
   const scope=row.input[name],want=expected[name],got=result?.[name];
   add(name+'.utc',scope.asOf,got?.asOf??null);
   add(name+'.packs',Array.isArray(scope.enabled)?sortIds(scope.enabled):null,got?.enabled??null);
   add(name+'.state',want.status,got?.status??null);
   add(name+'.judgment',want.judgment,got?.judgment??null);
   add(name+'.reason',want.reason,got?.reason??null);
   const hasReport=want.status!=='unavailable';
   add(name+'.proof-id',hasReport,identity(got?.proofId));
   add(name+'.report-id',hasReport,identity(got?.reportId,'research-'));
   if(!hasReport){
    add(name+'.withheld-ids',[null,null],[got?.proofId??null,got?.reportId??null]);
    add(name+'.withheld-proposition',null,got?.proposition??null);
   }else if(expected.proposition)add(name+'.canonical-proposition',expected.proposition,got?.proposition??null);
   const sources=Array.isArray(got?.sources)?got.sources:null;
   add(name+'.source-ids',sortIds(want.sourceIds),sources?sortIds(sources.map(s=>s.id)):null);
   add(name+'.unique-ledger-ids',true,!!sources&&sources.every(s=>typeof s.ledgerId==='string'&&/^e-[a-f0-9]{32}$/.test(s.ledgerId))&&new Set(sources.map(s=>s.ledgerId)).size===sources.length);
  }
 }
 return {id:row.id,kind:'fixed-expected',rationale:row.rationale,passed:checks.every(c=>c.passed),checks};
}

function bilingualCheck(pair,actuals){
 const a=actuals.get(pair.left)?.result,b=actuals.get(pair.right)?.result;
 const got=['left','right'].map(side=>{
  const x=a?.[side],y=b?.[side];
  return !!x?.proofId&&x.proofId===y?.proofId&&equivalent(x.proposition,y?.proposition)&&equivalent(x.sources,y?.sources);
 });
 const expected=[true,true],passed=equivalent(expected,got);
 return {id:pair.left+'--'+pair.right,kind:'paired-invariant',passed,checks:[{name:'shared-canonical-proof-per-scope',expected,actual:got,passed}]};
}

async function checkCancellation(){
 const s=new ScopeComparisonSession();
 const a=scopeFixture.rows.find(r=>r.id==='same-active-claim').input;
 const b=scopeFixture.rows.find(r=>r.id==='pluto-explicit-negative-evidence').input;
 let release;
 const stale=s.run(a,{yieldTask:()=>new Promise(resume=>{release=resume;})});
 const before=s.view();
 const fresh=await s.run(b);
 release();
 const old=await stale;
 const current=s.view();
 const expected=[null,true,'cancelled','refuted','refuted'];
 const actual=[before,fresh.ok,old.reason??null,current?.left?.judgment??null,current?.right?.judgment??null];
 const passed=equivalent(expected,actual);
 return {id:'cancelled-run-cannot-replace-live-pair',kind:'lifecycle',passed,checks:[{name:'stale-result-discarded',expected,actual,passed}]};
}

export async function runScopeEvaluation(){
 const f=scopeFixture;
 assert.ok(f.rows.length>0&&new Set(f.rows.map(x=>x.id)).size===f.rows.length,'fixture item identity');
 const actuals=new Map(),cases=[];
 for(const row of f.rows){
  const actual=await runScopeScenario(row);
  actuals.set(row.id,actual);cases.push(assessScopeScenario(row,actual));
 }
 for(const pair of f.bilingualPairs)cases.push(bilingualCheck(pair,actuals));
 cases.push(await checkCancellation());
 const passed=cases.filter(x=>x.passed).length;
 return {version:f.version,basis:f.basis,caseCount:cases.length,passed,failedIds:cases.filter(x=>!x.passed).map(x=>x.id),omissions:f.omissions,cases};
}
