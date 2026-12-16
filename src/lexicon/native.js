import {nativePin} from './pin.js';
import {coreData} from '../data/korean-lexical-core.js';

export function digest(bytes){
 return crypto.subtle.digest('SHA-256',bytes).then(buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join(''));
}
export function decodeNative(bytes){
 const {schema,rows}=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(schema!==nativePin.schema||!Array.isArray(rows)||rows.length!==nativePin.senses)throw Error('schema');
 const recognition=new Map(coreData.recognition),definitions=new Map(coreData.definitions);
 const forms=new Set(),paths=[...coreData.paths,'LOGOS / MIT'];
 rows.forEach((row,i)=>{
  if(!Array.isArray(row)||row.length!==3)throw Error('row');
  const [lemma,pos,text]=row;
  if(typeof lemma!=='string'||!/^[가-힣]{1,40}$/u.test(lemma)||!['동사','명사','형용사'].includes(pos)||
    typeof text!=='string'||!text.length||text.length>400||/[<>]/u.test(text))throw Error('entry');
  forms.add(lemma);
  const id='logos-'+(i+1);
  recognition.set(lemma,[...recognition.get(lemma)??[],id]);
  definitions.set(lemma,[...definitions.get(lemma)??[],[lemma,[pos],id,text,paths.length-1]]);
 });
 if(forms.size!==nativePin.forms)throw Error('forms');
 const sorted=m=>[...m].sort(([a],[b])=>a<b?-1:a>b?1:0);
 return {recognition:sorted(recognition),definitions:sorted(definitions),ranks:coreData.ranks,paths};
}
