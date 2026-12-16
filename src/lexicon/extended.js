import {nativePin} from './pin.js';
import {digest,decodeNative} from './native.js';
import {coreData} from '../data/korean-lexical-core.js';
// Pinned, local-only language data. Never executable or a proof premise.
export const lexicalPackPin=Object.freeze({bytes:10385519,sha256:'21ee17994bddf34af011fdd232fae4a3e633fadbf79c3710760481c775d0c70b',version:'2026-12-16'});
const word=/^[가-힣]+(?: [가-힣]+)*$/u;
const validWord=w=>typeof w==='string'&&w.length<=40&&word.test(w);
const lower=(rows,key)=>{let lo=0,hi=rows.length;while(lo<hi){const m=(lo+hi)>>>1;if(rows[m][0]<key)lo=m+1;else hi=m;}return lo;};
const find=(rows,key)=>{const i=lower(rows,key);return rows[i]?.[0]===key?rows[i][1]:null;};
const clone=v=>JSON.parse(JSON.stringify(v));
const countSenses=d=>d.definitions.reduce((n,r)=>n+r[1].length,0);
function validateRows(rows,count,check){if(!Array.isArray(rows)||rows.length!==count)throw Error('pack-count');let previous='';for(const row of rows){if(!Array.isArray(row)||row.length!==2||!validWord(row[0])||row[0]<=previous||!Array.isArray(row[1])||!row[1].length||!row[1].every(check))throw Error('pack-row');previous=row[0];}}
const coreSenseCount=countSenses(coreData);
export class ExtendedLexicon{
 #full=null; #epoch=0; #native=false;
 async installNative(bytes,epoch=this.cancelPending(),signal){
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==nativePin.bytes)throw Error('size');
  const copy=bytes.slice(0);
  if(await digest(copy)!==nativePin.sha256)throw Error('integrity');
  if(epoch!==this.#epoch||signal?.aborted)throw Error('stale');
  const candidate=decodeNative(copy);
  this.#full=candidate;
  this.#native=true;
  return this.stats();
 }
 search(q,mode,source){
  const hits=[];
  if(!q||q.length>80)return hits;
  for(const [word,rows] of (this.#full??coreData).definitions){
   if(mode==='exact'&&word!==q||mode==='prefix'&&!word.startsWith(q))continue;
   if(rows.some(([,tags,id,text])=>
    (!source||(source==='logos')===id.startsWith('logos-'))&&
    (mode==='definition'?text.includes(q):mode==='pos'?tags.includes(q):true)))hits.push(word);
   if(hits.length===30)break;
  }
  return hits;
 }
 get active(){return this.#full!==null;}
 get available(){return true;}
 get tier(){return this.#native?'native':this.active?'full':'core';}
 cancelPending(){return ++this.#epoch;}
 clear(){this.cancelPending();this.#full=null;this.#native=false;}
 async install(bytes){const epoch=++this.#epoch;if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==lexicalPackPin.bytes)throw Error('pack-size');const copy=bytes.slice(0);const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',copy))].map(x=>x.toString(16).padStart(2,'0')).join('');if(epoch!==this.#epoch)throw Error('pack-stale');if(hash!==lexicalPackPin.sha256)throw Error('pack-hash');const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(copy));if(d.schema!==1||d.meta?.recognition?.license!=='CC-BY-SA-2.0-KR'||d.meta?.definition?.license!=='CC-BY-SA-2.0-KR'||d.meta?.frequency?.license!=='KOGL-Type-1'||!Array.isArray(d.paths)||d.paths.length!==53||!d.paths.every(p=>typeof p==='string'&&/^out\/by-initial\/[가-힣]+\d*\.json$/u.test(p)))throw Error('pack-schema');const id=x=>typeof x==='string'&&/^\d{1,20}$/u.test(x);const str=x=>typeof x==='string'&&x.length>0&&x.length<=400;const seen=new Set();validateRows(d.recognition,198263,id);validateRows(d.definitions,20956,r=>Array.isArray(r)&&r.length===5&&str(r[0])&&Array.isArray(r[1])&&r[1].length>0&&r[1].every(str)&&id(r[2])&&!seen.has(r[2])&&!!seen.add(r[2])&&str(r[3])&&Number.isInteger(r[4])&&r[4]>=0&&r[4]<d.paths.length);validateRows(d.ranks,5541,r=>Array.isArray(r)&&r.length===4&&str(r[0])&&str(r[1])&&['A','B','C'].includes(r[2])&&(r[3]===null||Number.isSafeInteger(r[3])));if(seen.size!==30009||epoch!==this.#epoch)throw Error('pack-stale-or-count');this.#full=d;this.#native=false;return this.stats();}
 stats(){const d=this.#full??coreData;return {active:this.active,tier:this.tier,recognition:d.recognition.length,definitionHeadwords:d.definitions.length,senses:this.#native?coreSenseCount+nativePin.senses:this.active?30009:coreSenseCount,rankHeadwords:d.ranks.length,sha256:this.#native?nativePin.sha256:lexicalPackPin.sha256};}
 lookup(raw){const w=String(raw??'').normalize('NFC').trim();if(!validWord(w))return null;const d=this.#full??coreData,ids=find(d.recognition,w),senses=find(d.definitions,w),ranks=find(d.ranks,w);if(!ids&&!senses&&!ranks)return null;return {lemma:w,tier:this.tier,recognitionIds:ids?.slice()??[],senses:(senses??[]).map(r=>({sourceTerm:r[0],posCandidates:r[1].slice(),senseId:r[2],definition:r[3],sourcePath:d.paths[r[4]]})),ranks:clone(ranks??[])};}
 prefix(raw,limit=20){const q=String(raw??'').normalize('NFC').trim();if(!validWord(q))return [];limit=Math.min(30,Math.max(0,Number.isFinite(limit)?Math.floor(limit):0));const out=new Set(),d=this.#full??coreData;for(const rows of [d.definitions,d.recognition,d.ranks]){let i=lower(rows,q),n=0;while(i<rows.length&&rows[i][0].startsWith(q)&&n++<limit)out.add(rows[i++][0]);}return [...out].sort((a,b)=>Number(b===q)-Number(a===q)||(a<b?-1:a>b?1:0)).slice(0,limit);}
 // Bounded local lexicographic neighbourhood, not an exhaustive fuzzy index.
 fuzzy(raw){const q=String(raw??'').normalize('NFC').trim();if(!/^[가-힣]{2,12}$/u.test(q))return [];const d=this.#full??coreData,words=new Set();for(const rows of [d.definitions,d.recognition,d.ranks]){const k=lower(rows,q);for(let i=Math.max(0,k-64);i<Math.min(rows.length,k+64);i++)if(Math.abs(rows[i][0].length-q.length)<=1&&/^[가-힣]+$/u.test(rows[i][0]))words.add(rows[i][0]);}const a=q.normalize('NFD'),out=[];for(const w of words){if(w===q)continue;const n=editDistance(a,w.normalize('NFD'));if(n<=2)out.push({word:w,distance:n});}return out.sort((a,b)=>a.distance-b.distance||(a.word<b.word?-1:a.word>b.word?1:0)).slice(0,8);}
}
function editDistance(a,b){let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+Number(a[i-1]!==b[j-1]));row=next;}return row[b.length];}
function dictionaryResult(row,page=1,selected=null,focus=null){const offset=(page-1)*8;const senses=selected?row.senses.filter(x=>x.senseId===selected):row.senses.slice(offset,offset+8);if(selected&&!senses.length)return null;const lines=senses.map((x,i)=>(selected?'':(offset+i+1)+'. ')+x.definition+' ['+x.sourcePath+' · '+x.sourceTerm+' · 품사 후보 '+x.posCandidates.join('/')+' · 의미 ID '+x.senseId+']');
 const text='‘'+row.lemma+'’ · '+(selected?'선택한 의미 ID '+selected:'등록된 의미 후보 '+row.senses.length+'개')+'\n'+(lines.length?lines.join('\n'):'현재 활성 범위에 뜻풀이가 없습니다.')+(!selected&&row.senses.length>8?'\n다음 범위: 사전: '+row.lemma+' | 페이지 번호 (1~'+Math.ceil(row.senses.length/8)+')':'')+(!selected&&row.senses.length>1?'\n원하는 뜻을 선택하려면 의미 선택: ID 를 입력하세요.':'')+'\n출처: '+(senses.length?[...new Set(senses.map(x=>x.senseId.startsWith('logos-')?'LOGOS (MIT)':'국립국어원 표준국어대사전 (CC BY-SA 2.0 KR)'))].join(', '):'활성 사전 표기 목록')+'. 뜻풀이는 증명 명제가 아닙니다.';
 return {text,rule:selected?'extended-lexicon.select':'extended-lexicon.lookup',module:'extended-lexicon',confidence:senses.length?'rule':'unknown',unknown:!senses.length,trace:['표기: '+row.lemma,'활성 범위: '+(row.tier??'test'),'팩 SHA-256: '+(row.tier==='native'?nativePin.sha256:lexicalPackPin.sha256),'의미 ID: '+(senses.map(x=>x.senseId).join(', ')||'없음')],lexicalEvidence:{lemma:row.lemma,page,total:row.senses.length,senses,selectedSenseId:selected,sourceTurnId:focus?.turnId??null,tier:row.tier??'test',recognitionIds:row.recognitionIds.slice(0,40),rankRows:row.ranks}};}
export function extendedDefinition(input,lexicon,focus=null,explicitOnly=false){if(!lexicon?.available&&!lexicon?.active)return null;const s=String(input??'').normalize('NFC').trim().replace(/[?？.!！。]+$/u,'').trim();if(s.length>160)return null;
 const selection=s.match(/^의미\s*선택\s*[:：]\s*((?:logos-)?\d{1,20})$/u);
 if(selection){if(!focus||focus.tier!==(lexicon.tier??'test'))return null;const row=lexicon.lookup(focus.lemma);return row?dictionaryResult(row,1,selection[1],focus):null;}
 // Explicitly scoped lookup, then a narrow natural definition grammar.
 const explicit=s.match(/^사전\s*[:：]\s*([가-힣]+(?: [가-힣]+)*)(?:\s*\|\s*([1-9]\d?))?$/u);
 const m=explicit||(!explicitOnly&&(s.match(/^([가-힣]+(?: [가-힣]+)*?)\s*(?:의\s*뜻|의\s*의미|뜻)(?:\s*(?:이\s*)?(?:뭐야|뭐예요|알려줘|인가요|궁금해))?$/u)||s.match(/^([가-힣]+(?: [가-힣]+)*?)\s*(?:이란|란|이\s*뭐야|가\s*뭐야|은\s*뭐야|는\s*뭐야|이라는\s*말의\s*뜻이\s*궁금해|라는\s*말의\s*뜻이\s*궁금해|에\s*대해\s*알려줘)$/u)));
 if(!m||!validWord(m[1]))return null;const row=lexicon.lookup(m[1]);if(!row)return null;const page=Number(m[2]??1);if(page>Math.max(1,Math.ceil(row.senses.length/8)))return null;return dictionaryResult(row,page);
}
