// Exact rational arithmetic. JSON numbers are accepted only as safe integers;
// decimals are explicit strings, never implicitly coerced from arbitrary data.
import {reasoningFields} from './schema.js';
import {calculate} from '../modules/math.js';
const units=Object.freeze({'1':['dimensionless',1],mm:['length',1],cm:['length',10],m:['length',1000],km:['length',1000000],g:['mass',1],kg:['mass',1000],s:['time',1],min:['time',60],h:['time',3600],'권':['count:book',1],'개':['count:item',1],'명':['count:person',1]});
const max=1000000000000n, maxPart=10n**30n;
const abs=n=>n<0n?-n:n;
function gcd(a,b){a=abs(a);b=abs(b);while(b){const t=a%b;a=b;b=t;}return a||1n;}
function rational(n,d){if(!d)throw Error('division-by-zero');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);n/=g;d/=g;if(abs(n)>max*d||abs(n)>maxPart||d>maxPart)throw Error('quantity-range');return [n,d];}
function unit(u){if(typeof u!=='string'||!Object.hasOwn(units,u))throw Error('unknown-unit');return units[u];}
function parse(v){if(typeof v==='number'&&Number.isSafeInteger(v))v=String(v);if(typeof v!=='string'||! /^-?(?:0|[1-9]\d{0,12})(?:\.\d{1,9})?$/.test(v))throw Error('invalid-quantity-number');const neg=v.startsWith('-'),[a,b='']=v.replace(/^-/,'').split('.');return rational(BigInt(a+b)*(neg?-1n:1n),10n**BigInt(b.length));}
function display(n,d){let x=d,two=0,five=0;while(x%2n===0n){x/=2n;two++;}while(x%5n===0n){x/=5n;five++;}const places=Math.max(two,five);if(x!==1n||places>12)return `${n}/${d}`;const v=abs(n)*10n**BigInt(places)/d;const s=v.toString().padStart(places+1,'0');return (n<0n?'-':'')+(places?s.slice(0,-places)+'.'+s.slice(-places):s);}
function make(n,d,u){[n,d]=rational(n,d);const [dimensionId]=unit(u);if(dimensionId.startsWith('count:')&&(n<0n||d!==1n))throw Error('invalid-count');return {value:display(n,d),unitId:u,dimensionId,exact:true,numerator:String(n),denominator:String(d)};}
export function parseQuantity(raw){reasoningFields(raw,['value','unitId']);const [n,d]=parse(raw.value);return make(n,d,raw.unitId);}
function pair(q){return [BigInt(q.numerator),BigInt(q.denominator)];}
function compatible(a,b){if(a.dimensionId!==b.dimensionId)throw Error('dimension-mismatch');}
function converted(b,a){compatible(a,b);const [n,d]=pair(b);return [n*BigInt(unit(b.unitId)[1]),d*BigInt(unit(a.unitId)[1])];}
export function quantityCalculate(op,a,b){const [n,d]=pair(a),[m,e]=pair(b);if(op==='add'||op==='sub'){const [x,y]=converted(b,a);return make(n*y+(op==='add'?1n:-1n)*x*d,d*y,a.unitId);}
 if(op==='mul'){if(a.dimensionId!=='dimensionless'&&b.dimensionId!=='dimensionless')throw Error('unsupported-dimension');return make(n*m,d*e,a.dimensionId==='dimensionless'?b.unitId:a.unitId);}
 if(op==='div'){if(!m)throw Error('division-by-zero');if(b.dimensionId==='dimensionless')return make(n*e,d*m,a.unitId);const [x,y]=converted(b,a);return make(n*y,d*x,'1');}
 if(op==='remainder'){if(a.unitId!=='1'||b.unitId!=='1'||d!==1n||e!==1n||!m)throw Error('invalid-remainder');const r=calculate(`${n}%${m}`);return make(BigInt(r.value),1n,'1');}
 throw Error('unsupported-calculation');}
export function quantityCompare(op,a,b){const [n,d]=pair(a),[m,e]=converted(b,a);const diff=n*e-m*d;const relation=diff<0n?'lt':diff>0n?'gt':'eq';if(!['lt','le','eq','ne','ge','gt'].includes(op))throw Error('invalid-comparison');const truth=op==='eq'?diff===0n:op==='ne'?diff!==0n:op==='lt'?diff<0n:op==='le'?diff<=0n:op==='ge'?diff>=0n:diff>0n;return {status:truth?'supported':'refuted',relation,op,left:a,right:b};}
