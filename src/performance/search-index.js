// Exact aliases and bounded trigram postings. Short queries and index saturation
// fall back to a pre-normalized scan; ranking and tie order are unchanged.
export function createCatalogSearchIndex(entries,normalize){
 const rows=entries.map(e=>({e,exact:[e.id,e.label,...e.aliases].map(normalize),partial:[e.id,e.label,...e.aliases,e.category].map(normalize)}));
 const exact=new Map();for(let i=0;i<rows.length;i++)for(const a of new Set(rows[i].exact)){if(!exact.has(a))exact.set(a,[]);exact.get(a).push(i);}
 let grams=null,attempted=false;const limit=250000;
 function build(){attempted=true;const map=new Map();let count=0;for(let i=0;i<rows.length;i++){const seen=new Set();for(const a of rows[i].partial)for(let j=0;j+3<=a.length;j++)seen.add(a.slice(j,j+3));for(const g of seen){if(++count>limit)return;if(!map.has(g))map.set(g,new Set());map.get(g).add(i);}}grams=map;}
 function search(q,n){if(q.length>=3&&!attempted)build();let ids=null;if(q.length>=3&&grams){const lists=[];for(const g of new Set(Array.from({length:q.length-2},(_,i)=>q.slice(i,i+3)))){const p=grams.get(g);if(!p)return [];lists.push(p);}lists.sort((a,b)=>a.size-b.size);ids=[...lists[0]].filter(i=>lists.every(p=>p.has(i)));}const exactSet=new Set(exact.get(q)||[]);const candidates=ids??rows.map((_,i)=>i);return candidates.map(i=>({e:rows[i].e,rank:!q?1:exactSet.has(i)?3:rows[i].partial.some(a=>a.includes(q))?2:0})).filter(x=>x.rank).sort((a,b)=>b.rank-a.rank||a.e.id.localeCompare(b.e.id)).slice(0,n).map(x=>x.e);}
 return Object.freeze({search});
}
