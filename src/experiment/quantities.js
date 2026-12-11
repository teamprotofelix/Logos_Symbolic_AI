// Exact bounded rational arithmetic in SI base units. No coercion, eval or
// executable user formulas. K below means a temperature difference, never Celsius.
const MAX=10n**12n,PART=10n**42n;
const abs=n=>n<0n?-n:n;
function gcd(a,b){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b];}return a||1n;}
function rational(n,d=1n){if(!d)throw Error('division-by-zero');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);n/=g;d/=g;if(abs(n)>MAX*d||abs(n)>PART||d>PART)throw Error('numeric-range');return [n,d];}
const definitions={
 '1':[[0,0,0,0],1n,1n],mm:[[1,0,0,0],1n,1000n],cm:[[1,0,0,0],1n,100n],m:[[1,0,0,0],1n,1n],km:[[1,0,0,0],1000n,1n],
 g:[[0,1,0,0],1n,1000n],kg:[[0,1,0,0],1n,1n],s:[[0,0,1,0],1n,1n],min:[[0,0,1,0],60n,1n],h:[[0,0,1,0],3600n,1n],deltaK:[[0,0,0,1],1n,1n],
 m2:[[2,0,0,0],1n,1n],'m/s':[[1,0,-1,0],1n,1n],J:[[2,1,-2,0],1n,1n],W:[[2,1,-3,0],1n,1n],'W/m/K':[[1,1,-3,-1],1n,1n]
};
export const experimentUnits=Object.freeze(Object.keys(definitions));
function unit(id){if(typeof id!=='string'||!Object.hasOwn(definitions,id))throw Error('unknown-unit');return definitions[id];}
export function dimension(id){return [...unit(id)[0]];}
export function sameDimension(a,b){return a.length===b.length&&a.every((x,i)=>x===b[i]);}
export function combineDimensions(op,a,b){if(op==='add'||op==='sub'){if(!sameDimension(a,b))throw Error('dimension-mismatch');return [...a];}if(op!=='mul'&&op!=='div')throw Error('unsupported-operator');const d=a.map((x,i)=>x+(op==='mul'?1:-1)*b[i]);if(d.some(x=>Math.abs(x)>8))throw Error('dimension-range');return d;}
function decimal(raw){if(typeof raw==='number'&&Number.isSafeInteger(raw))raw=String(raw);if(typeof raw!=='string'||! /^-?(?:0|[1-9]\d{0,12})(?:\.\d{1,9})?$/.test(raw))throw Error('invalid-quantity');const [a,b='']=raw.replace(/^-/,'').split('.');return rational(BigInt(a+b)*(raw.startsWith('-')?-1n:1n),10n**BigInt(b.length));}
function q(n,d,dim){const [a,b]=rational(n,d);return {n:a,d:b,dim};}
export function quantity(value,id){const [dim,a,b]=unit(id),[n,d]=decimal(value);return q(n*a,d*b,[...dim]);}
export function operate(op,a,b){const dim=combineDimensions(op,a.dim,b.dim);if(op==='add'||op==='sub')return q(a.n*b.d+(op==='add'?1n:-1n)*b.n*a.d,a.d*b.d,dim);if(op==='mul')return q(a.n*b.n,a.d*b.d,dim);return q(a.n*b.d,a.d*b.n,dim);}
export function compare(op,a,b){if(!sameDimension(a.dim,b.dim))throw Error('dimension-mismatch');const d=a.n*b.d-b.n*a.d;switch(op){case 'lt':return d<0n;case 'le':return d<=0n;case 'eq':return d===0n;case 'ne':return d!==0n;case 'ge':return d>=0n;case 'gt':return d>0n;default:throw Error('unsupported-comparison');}}
function display(n,d){let v=d,two=0,five=0;while(v%2n===0n){v/=2n;two++;}while(v%5n===0n){v/=5n;five++;}const places=Math.max(two,five);if(v!==1n||places>12)return `${n}/${d}`;const s=(abs(n)*10n**BigInt(places)/d).toString().padStart(places+1,'0');return (n<0n?'-':'')+(places?s.slice(0,-places)+'.'+s.slice(-places):s);}
export function serializeQuantity(a,id){const [dim,x,y]=unit(id);if(!sameDimension(a.dim,dim))throw Error('dimension-mismatch');const [n,d]=rational(a.n*y,a.d*x);return {value:display(n,d),unit:id,numerator:String(n),denominator:String(d),exact:true};}
// Used only for previously generated, replay-verified quantities.
export function restoreQuantity(raw){const [dim,x,y]=unit(raw.unit);if(typeof raw.numerator!=='string'||typeof raw.denominator!=='string'||! /^-?\d{1,43}$/.test(raw.numerator)||! /^\d{1,43}$/.test(raw.denominator))throw Error('invalid-quantity');return q(BigInt(raw.numerator)*x,BigInt(raw.denominator)*y,[...dim]);}
