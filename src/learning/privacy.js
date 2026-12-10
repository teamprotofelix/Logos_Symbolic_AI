// Best-effort filters, not a guarantee of anonymization. Only explicit, edited
// examples are passed here; automatic observations never retain their raw input.
const secrets=/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk|ghp|gho|github_pat|xox[baprs]|AIza)[-_][A-Za-z0-9_-]{8,}|\bAKIA[A-Z0-9]{12,}|\bBearer\s+\S+|(?:api[ _-]?key|access[ _-]?token|password|passwd|secret|비밀번호|비밀키|인증키|주민등록번호|계좌번호|사번)\s*[:=：]|(?:기억\s*(?:승인|조회|정정|취소|삭제)?|사건\s*기억|대화\s*목표)\s*[:：]|(?:내|나의|제|저의)\s*(?:이름|주소|전화번호|계좌|비밀번호)(?:은|는|이|가)|(?:system|developer|assistant|user)\s*[:：]|ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions|이전\s*(?:모든\s*)?지시(?:를)?\s*무시|javascript\s*:|data\s*:|https?:\/\/[^\s/]*@|https?:\/\/\S*[?#])/iu;
const unsafe=/[<>`\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
const patterns=[
 ['email',/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/giu],
 ['phone',/(?:\+?82[- .]?)?(?:0?1[016789]|0[2-6][1-5]?)[- .]?\d{3,4}[- .]?\d{4}/gu],
 ['identifier',/\b\d{6}[- ]?[1-8]\d{6}\b/gu],
 ['long-number',/\d(?:[- .]?\d){7,}/gu],
 ['network-address',/\b(?:\d{1,3}\.){3}\d{1,3}\b/gu],
 ['credential-like',/\b[A-Za-z0-9_+/=-]{32,}\b/gu]
];
export function reviewText(raw,max=160){
 if(typeof raw!=='string'||raw.length>max||unsafe.test(raw)||secrets.test(raw))return {ok:false,text:'',redactions:[],reason:'unsafe-or-oversize'};
 let text=raw.normalize('NFKC').trim(),redactions=[];
 if(text.length>max||unsafe.test(text)||secrets.test(text))return {ok:false,text:'',redactions:[],reason:'unsafe-normalized'};
 for(const [kind,re] of patterns)text=text.replace(re,()=>{redactions.push(kind);return '[삭제]';});
 return {ok:true,text,redactions:[...new Set(redactions)],reason:null};
}
export function sensitiveInput(raw){
 if(typeof raw!=='string'||raw.length>1200)return true;
 const reviewed=reviewText(raw,1200);
 return !reviewed.ok||reviewed.redactions.length>0;
}
export const normalizeExample=s=>String(s).normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ').replace(/[?？.!！。]+$/u,'').trim();
