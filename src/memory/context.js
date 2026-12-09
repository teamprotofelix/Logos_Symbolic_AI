import {newId} from './schema.js';
export class DialogueState{
 constructor(id=newId,clock=()=>new Date()){this.id=id;this.clock=clock;this.sessionId=id();this.recentTurns=[];this.focusEntities=[];this.pendingQuestion=null;this.pendingConfirmation=null;this.selectedReferents=[];this.expiry=null;}
 prune(){if(this.expiry!==null&&+this.clock()>=this.expiry){this.recentTurns=[];this.focusEntities=[];this.pendingQuestion=null;this.selectedReferents=[];this.expiry=null;return true;}return false;}
 track(input,r,turnId){this.prune();this.expiry=+this.clock()+30*60*1000;this.recentTurns.push({id:turnId,input,rule:r.rule,episodeCandidate:!/[：:]/.test(input)&&r.semantics?.epistemicStatus==='user_report'&&r.semantics?.subject?.referent==='user'});this.recentTurns=this.recentTurns.slice(-20);
  if(r.semantics?.subject?.lemma)this.focusEntities.push(r.semantics.subject.lemma);
  for(const v of Object.values(r.semantics?.roles??{}).flat())if(v.lemma)this.focusEntities.push(v.lemma);
  this.focusEntities=[...new Set(this.focusEntities.reverse())].slice(0,10).reverse();this.pendingQuestion=r.rule==='nlg.clarify'?r.text:null;
 }
 removeReferences(){this.recentTurns=[];this.focusEntities=[];this.pendingQuestion=null;this.selectedReferents=[];this.expiry=null;}
}
