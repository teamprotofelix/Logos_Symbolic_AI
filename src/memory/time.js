// Gregorian civil dates; convert day boundaries using the actual IANA zone.
const day=86400000;
const isoDate=d=>d.toISOString().slice(0,10);
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||s>'9998-12-31')return false;const n=new Date(s+'T00:00:00.000Z');return Number.isFinite(+n)&&isoDate(n)===s;}
export function shiftDate(s,n){if(!validDate(s))throw Error('invalid-date');return isoDate(new Date(+new Date(s+'T00:00:00Z')+n*day));}
function formatter(zone){return new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});}
function localDate(ms,f){const p=Object.fromEntries(f.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return `${p.year.padStart(4,'0')}-${p.month}-${p.day}`;}
export function civilDate(instant,zone){return localDate(+new Date(instant),formatter(zone));}
function boundary(date,f){const center=+new Date(date+'T00:00:00Z');let a=center-2*day,b=center+2*day;while(b-a>1){const m=Math.floor((a+b)/2);if(localDate(m,f)<date)a=m;else b=m;}return b;}
export function dateInterval(start,end,zone){if(!validDate(start)||!validDate(end)||start>=end)throw Error('invalid-date-range');const f=formatter(zone),a=boundary(start,f),b=boundary(end,f);if(localDate(a,f)!==start||a>=b)throw Error('nonexistent-civil-date');return {start:new Date(a).toISOString(),end:new Date(b).toISOString()};}
export function extractTime(text){const matches=[];const re=/(?<![\p{L}\p{N}])(?:\d{4}-\d{1,2}-\d{1,2}|\d{4}년\s*\d{1,2}월\s*\d{1,2}일|지난\s*주|오늘|어제|내일)(?![\p{L}\p{N}])/gu;for(const m of text.matchAll(re))matches.push({text:m[0],index:m.index});return matches;}
export function resolveTime(text,referenceInstant,timeZone,relation='unknown'){
 const found=extractTime(text),unsupported=text.match(/그때|며칠\s*전|언젠가|방금|그저께|엊그제|모레|지난\s*달|이번\s*(?:주|달)|다음\s*(?:주|달)/u)?.[0]??null,out={originalExpression:found.length?found.map(x=>x.text).concat(unsupported?[unsupported]:[]).join(' / '):unsupported,referenceInstant,timeZone,resolvedDate:null,interval:null,precision:'unknown',resolutionStatus:'unresolved',reason:'no-supported-date'};
 try{
  const today=civilDate(referenceInstant,timeZone);if(!validDate(today))throw Error('invalid-reference');
  if(found.length!==1||unsupported){out.reason=found.length>1?'multiple-date-expressions':'unsupported-or-ambiguous-date';return out;}
  const s=found[0].text;let start,end,precision='day';
  if(s==='오늘'||s==='어제'||s==='내일')start=shiftDate(today,({오늘:0,어제:-1,내일:1})[s]);
  else if(/^지난\s*주$/.test(s)){const weekday=new Date(today+'T00:00:00Z').getUTCDay();end=shiftDate(today,-((weekday+6)%7));start=shiftDate(end,-7);precision='week';}
  else {const parts=s.match(/\d+/g);start=`${parts[0]}-${parts[1].padStart(2,'0')}-${parts[2].padStart(2,'0')}`;}
  if(!validDate(start))throw Error('invalid-date');end=end??shiftDate(start,1);
  if((relation==='future'&&end<=today)||(relation==='past'&&start>today)){out.reason='tense-date-conflict';return out;}
  return {...out,resolvedDate:precision==='day'?start:null,interval:dateInterval(start,end,timeZone),precision,resolutionStatus:'resolved',reason:null};
 }catch(e){out.reason=['invalid-date','nonexistent-civil-date','invalid-date-range','invalid-reference'].includes(e.message)?e.message:'invalid-zone-or-reference';return out;}
}
