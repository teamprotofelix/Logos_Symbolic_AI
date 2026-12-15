// Inputs are projections of the two audited ledger views, not proof IDs or
// user-supplied references. This comparison does not authenticate sources.
function indexRecords(records){
 if(!Array.isArray(records)||records.length===0)return null;
 const indexed=new Map();
 for(const record of records){
  const id=record?.id,digest=record?.digest;
  if(typeof id!=='string'||!id||typeof digest!=='string'||!(/^[a-f0-9]{64}$/u.test(digest))||indexed.has(id))return null;
  indexed.set(id,digest);
 }
 return indexed;
}

export function compareRegisteredEvidence(a,b){
 const left=indexRecords(a),right=indexRecords(b);
 const delta={status:'not-comparable',unchanged:[],revised:[],leftOnly:[],rightOnly:[]};
 if(!left||!right)return delta;
 for(const id of [...left.keys()].sort()){
  if(!right.has(id))delta.leftOnly.push(id);
  else if(left.get(id)===right.get(id))delta.unchanged.push(id);
  else delta.revised.push(id);
 }
 for(const id of [...right.keys()].sort())if(!left.has(id))delta.rightOnly.push(id);
 delta.status=delta.revised.length||delta.leftOnly.length||delta.rightOnly.length?'changed':'same';
 return delta;
}
