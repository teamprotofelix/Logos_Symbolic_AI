import {validateSnapshot} from '../reasoning/graph.js';
import {prove,replayProof} from '../reasoning/proof.js';
import {makeScaleFixture,scaleCases,scaleFixtureVersion} from './fixture.js';
const clock=()=>globalThis.performance?.now()??Date.now();
const summary=xs=>{const s=[...xs].sort((a,b)=>a-b);return {count:s.length,p50:s[Math.floor((s.length-1)*.5)]??0,p95:s[Math.floor((s.length-1)*.95)]??0};};
// Cooperative batch scheduler: only the latest generation can publish results.
// The synchronous validation phase itself cannot be interrupted in this runtime.
export class ScaleRunner{
 #token=0;#state=null;
 cancel(){this.#token++;this.#state=null;}
 reset(){this.cancel();}
 start(n,notify,schedule=fn=>setTimeout(fn,0)){
  this.cancel();const token=this.#token;const active=()=>token===this.#token;
  if(![1000,10000].includes(n)){notify({status:'withheld',reason:'browser-size-limit'});return;}
  notify({status:'building',n});schedule(()=>{
   if(!active())return;
   try{const start=clock(),v=validateSnapshot(makeScaleFixture(n),{profile:'large-synthetic'});if(!v.ok)throw Error(v.error);const buildMs=clock()-start,cases=scaleCases(n,10),rows=[],times=[];let i=0;
    const run=()=>{if(!active())return;try{for(let end=Math.min(i+5,cases.length);i<end;i++){const c=cases[i],t=clock(),p=prove(c.query,v.snapshot),replay=p.complete&&replayProof(p,v.snapshot).ok;times.push(clock()-t);rows.push({id:c.id,expected:c.expected,actual:p.status,replay,passed:replay&&p.status===c.expected&&p.conflictDependent===c.conflictDependent});}if(!active())return;if(i<cases.length){notify({status:'running',n,done:i,total:cases.length});if(active())schedule(run);return;}const result={status:'complete',kind:'synthetic-performance-only',fixtureVersion:scaleFixtureVersion,n,snapshotId:v.snapshot.snapshotId,buildMs,latencyMs:summary(times),passed:rows.filter(r=>r.passed).length,total:rows.length,rows,confirmed:false};this.#state=result;notify(structuredClone(result));}catch{if(active())notify({status:'withheld',reason:'scale-run-failed'});}};
    if(active())schedule(run);
   }catch(e){if(active())notify({status:'withheld',reason:String(e?.message||'scale-build-failed').slice(0,120)});}
  });
 }
 report(){return this.#state?structuredClone(this.#state):null;}
}
