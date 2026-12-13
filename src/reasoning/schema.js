// Bounded, JSON-only data contracts. No executable rules or inherited fields.
export const reasoningSchemaVersion='1.0';
export const reasoningLimits=Object.freeze({entities:3000,propositions:2000,evidence:4000,relations:32,depth:16,items:150000,bytes:4000000,proofBytes:262144,queryBytes:8192});
const forbidden=new Set(['__proto__','constructor','prototype']);
const encoder=new TextEncoder();
export function safeReasoningData(value,{bytes=reasoningLimits.bytes,items=reasoningLimits.items,depth=reasoningLimits.depth}={}){
 let used=0,count=0;const active=new Set();
 function charge(n){used+=n;if(used>bytes)throw Error('size-limit');}
 function visit(v,d){
  if(++count>items||d>depth)throw Error('structure-limit');
  if(v===null){charge(4);return null;}
  if(typeof v==='string'){if(v.length>bytes)throw Error('size-limit');charge(encoder.encode(v).length+2);return v;}
  if(typeof v==='boolean'){charge(5);return v;}
  if(typeof v==='number'){if(!Number.isSafeInteger(v))throw Error('invalid-number');charge(20);return v;}
  if(typeof v!=='object'||active.has(v))throw Error('invalid-object');
  const array=Array.isArray(v),proto=Object.getPrototypeOf(v);
  if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)throw Error('invalid-prototype');
  const keys=Reflect.ownKeys(v);if(keys.length>items-count+1)throw Error('structure-limit');
  active.add(v);const out=array?[]:Object.create(null);charge(2);
  if(array){if(v.length>items-count||keys.length!==v.length+1)throw Error('invalid-array');for(let i=0;i<v.length;i++){const desc=Object.getOwnPropertyDescriptor(v,String(i));if(!desc||!Object.hasOwn(desc,'value')||!desc.enumerable)throw Error('invalid-array');out.push(visit(desc.value,d+1));charge(1);}}
  else for(const k of keys.sort((a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0)){
   if(typeof k!=='string'||forbidden.has(k)||k.length>128)throw Error('unsafe-key');const desc=Object.getOwnPropertyDescriptor(v,k);
   if(!desc.enumerable||!Object.hasOwn(desc,'value'))throw Error('invalid-descriptor');charge(encoder.encode(k).length+4);out[k]=visit(desc.value,d+1);
  }
  active.delete(v);return out;
 }
 return visit(value,0);
}
export function deepFreezeReasoning(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const v of Object.values(value))deepFreezeReasoning(v);Object.freeze(value);}return value;}
export function reasoningFields(obj,required,optional=[]){if(!obj||typeof obj!=='object'||Array.isArray(obj)||required.some(k=>!Object.hasOwn(obj,k))||Object.keys(obj).some(k=>!required.includes(k)&&!optional.includes(k)))throw Error('invalid-fields');}
export function reasoningId(v){if(typeof v!=='string'||! /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/.test(v)||forbidden.has(v))throw Error('invalid-id');return v;}
export function reasoningString(v,max=240){if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\u007f]/u.test(v)||forbidden.has(v))throw Error('invalid-string');return v;}
export function reasoningAlias(v){return reasoningString(v,120).normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');}
export function reasoningInterval(v){if(v===null)return;reasoningFields(v,['start','end']);if(!Number.isSafeInteger(v.start)||!Number.isSafeInteger(v.end)||v.start>=v.end)throw Error('invalid-interval');}
export function reasoningPolarity(v){if(v!=='positive'&&v!=='negative')throw Error('invalid-polarity');return v;}
export function reasoningList(v,max,min=0){if(!Array.isArray(v)||v.length<min||v.length>max)throw Error('invalid-list');return v;}
export function canonicalReasoning(value){return JSON.stringify(safeReasoningData(value));}
// Synchronous SHA-256 over bounded UTF-8 canonical JSON (FIPS 180-4).
// Digest identifies snapshot contents, not authenticity or external truth.
const shaK=Object.freeze([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const rotate=(n,b)=>(n>>>b)|(n<<(32-b));
export function reasoningFingerprint(value){return fingerprintCanonicalJSON(canonicalReasoning(value));}
// Only call with already validated, canonical JSON. Ordinary inputs must use reasoningFingerprint.
export function fingerprintCanonicalJSON(text){
 const bytes=encoder.encode(text),n=bytes.length,size=Math.ceil((n+9)/64)*64,data=new Uint8Array(size);data.set(bytes);data[n]=0x80;
 const view=new DataView(data.buffer);view.setUint32(size-4,n*8);const h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),w=new Uint32Array(64);
 for(let offset=0;offset<size;offset+=64){for(let i=0;i<16;i++)w[i]=view.getUint32(offset+i*4);for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=w[i-16]+(rotate(a,7)^rotate(a,18)^(a>>>3))+w[i-7]+(rotate(b,17)^rotate(b,19)^(b>>>10));}
  let [a,b,c,d,e,f,g,z]=h;for(let i=0;i<64;i++){const t1=(z+(rotate(e,6)^rotate(e,11)^rotate(e,25))+((e&f)^(~e&g))+shaK[i]+w[i])>>>0,t2=((rotate(a,2)^rotate(a,13)^rotate(a,22))+((a&b)^(a&c)^(b&c)))>>>0;z=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}
  for(const [i,v] of [a,b,c,d,e,f,g,z].entries())h[i]+=v;
 }return Array.from(h,n=>n.toString(16).padStart(8,'0')).join('');
}
