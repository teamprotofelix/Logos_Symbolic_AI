import {EPISODE_SCHEMA,MAX_BYTES,assertMemory,bytes,copy,emptySnapshot,makeRecord,parseBounded,validateSnapshot,validateEnvelope,validateConsent,sameJson} from './schema.js';
import {createSessionAdapter} from './adapter.js';
// Import consent is local metadata, not part of the original revision identity.
function entryIdentity(e){const strip=r=>{const {origin,importConsent,...original}=r;return original;};return {active:strip(e.active),history:e.history.map(strip)};}
export class EpisodeStore{
 constructor(adapter=createSessionAdapter()){this.adapter=adapter;this.snapshot=emptySnapshot();this.stamp=null;this.error=null;this.refresh();}
 refresh(){try{const raw=this.adapter.read();if(raw===this.stamp&&!this.error)return this.view();const next=raw===null?emptySnapshot():validateSnapshot(parseBounded(raw));this.snapshot=next;this.stamp=raw;this.error=null;}catch(e){this.error=e.message||'read-failed';}return this.view();}
 view(){return {mode:this.adapter.mode,reason:this.adapter.reason??null,error:this.error,version:this.snapshot.version,count:this.snapshot.entries.length,recordCount:this.snapshot.entries.reduce((n,e)=>n+1+e.history.length,0),records:copy(this.snapshot.entries.map(e=>e.active)),bytes:bytes(this.stamp??'')};}
 entry(id){const e=this.snapshot.entries.find(x=>x.active.id===id);return e?copy(e):null;}
 // Bind a UI selection to the snapshot actually rendered, without refreshing it.
 snapshotTicket(){assertMemory(!this.error,'storage-unavailable: '+this.error);return {version:this.snapshot.version,stamp:this.stamp};}
 ticket(){this.refresh();return this.snapshotTicket();}
 async commit(ticket,operation,consent,guard=()=>true){
  return this.adapter.exclusive(()=>{
   assertMemory(guard(),'approval-invalidated');validateConsent(consent);assertMemory(consent.kind===operation.kind,'consent-operation-mismatch');this.refresh();assertMemory(!this.error,'storage-unavailable: '+this.error);
   assertMemory(ticket.version===this.snapshot.version&&ticket.stamp===this.stamp,'stale-snapshot');
   const next=copy(this.snapshot);const index=next.entries.findIndex(e=>e.active.id===operation.id);
   if(operation.kind==='store'){
    assertMemory(index<0,'duplicate-id');
    next.entries.push({active:makeRecord({...operation,consent,createdAt:consent.approvedAt}),history:[]});
   }else if(operation.kind==='revise'){
    assertMemory(index>=0&&next.entries[index].active.revision===operation.expectedRevision,'stale-record');const e=next.entries[index];
    const active=makeRecord({...operation,consent,createdAt:consent.approvedAt,revision:e.active.revision+1});next.entries[index]={active,history:[...e.history,e.active]};
   }else if(operation.kind==='delete'){assertMemory(index>=0&&next.entries[index].active.revision===operation.expectedRevision,'stale-record');next.entries.splice(index,1);}
   else if(operation.kind==='clear'){next.entries=[];}
   else if(operation.kind==='import'){
    const plan=this.previewImport(operation.envelope);assertMemory(!plan.conflicts&&!plan.errors,'import-conflict');
    for(const e of plan.additions){const mark=r=>({...r,origin:'imported',importConsent:consent});next.entries.push({active:mark(e.active),history:e.history.map(mark)});}
    if(!plan.additions.length)return this.view();
   }else throw Error('invalid-operation');
   next.version++;validateSnapshot(next);const raw=JSON.stringify(next);assertMemory(bytes(raw)<=MAX_BYTES,'byte-limit');assertMemory(guard(),'approval-invalidated');
   // On failure leave the last validated snapshot intact. setItem is atomic per spec.
   this.adapter.write(raw);this.snapshot=next;this.stamp=raw;this.error=null;return this.view();
  });
 }
 // A supplied selection must match both the exact displayed snapshot and every
 // checked revision. A bare ID list is the trusted current-snapshot API.
 exportSelected(ids,selection){
  this.refresh();assertMemory(!this.error,'storage-unavailable');assertMemory(Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length,'select-records');
  if(selection!==undefined){const t=selection?.ticket;assertMemory(t&&t.version===this.snapshot.version&&t.stamp===this.stamp,'stale-backup-selection');}
  const entries=this.snapshot.entries.filter(e=>ids.includes(e.active.id));assertMemory(entries.length===ids.length,'unknown-id');
  if(selection!==undefined){const revisions=selection.revisions;assertMemory(Array.isArray(revisions)&&revisions.length===ids.length&&entries.every(e=>revisions.some(pair=>Array.isArray(pair)&&pair.length===2&&pair[0]===e.active.id&&pair[1]===e.active.revision)),'stale-backup-selection');}
  return validateEnvelope({schemaVersion:EPISODE_SCHEMA,kind:'logos-episodic-backup',entries:copy(entries)});
 }
 previewImport(value,anticipatedConsent=null){
  const envelope=validateEnvelope(typeof value==='string'?parseBounded(value):value);const additions=[];let duplicates=0,conflicts=0;
  for(const e of envelope.entries){const old=this.snapshot.entries.find(x=>x.active.id===e.active.id);if(!old)additions.push(e);else if(sameJson(entryIdentity(old),entryIdentity(e)))duplicates++;else conflicts++;}
  // Validate aggregate capacity before approval, including histories and UTF-8.
  const provisional=copy(this.snapshot);const mark=r=>anticipatedConsent?{...r,origin:'imported',importConsent:anticipatedConsent}:r;
  provisional.entries.push(...copy(additions).map(e=>({active:mark(e.active),history:e.history.map(mark)})));provisional.version++;validateSnapshot(provisional);
  return {envelope:copy(envelope),additions:copy(additions),newCount:additions.length,duplicates,conflicts,errors:0};
 }
}
