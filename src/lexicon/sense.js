// Frame cues narrow definition candidates. A unique textual match is evidence
// for a suggestion, never a verified fact or a substitute for explicit selection.
const cues=new Map([
 ['먹다', {label:'섭취', pattern:/열매[.\s]|음식물|먹을 수 있/u}],
 ['마시다', {label:'음용', pattern:/마시는|마실 수 있|음료/u}],
 ['타다', {label:'이동 수단', pattern:/(?:운송|운반)\s*수단|물\s*위.{0,24}(?:이동|떠다니)/u}],
 ['아프다', {label:'신체 감각', pattern:/신체|몸의.{0,16}부분|배꼽|내장이 들어 있는/u}]
]);

export function resolveLexicalSense(lexicon,lemma,predicate,roles){
 const cue=cues.get(predicate);
 if(!cue||!lexicon?.lookup)return null;
 const senses=lexicon.lookup(lemma)?.senses??[];
 if(!senses.length)return null;
 const matches=senses.filter(s=>cue.pattern.test(s.definition));
 const choice=matches.length===1?matches[0]:null;
 return {
  status:choice?'suggested':'ambiguous',
  senseId:choice?.senseId??null,
  candidates:(matches.length?matches:senses).slice(0,8).map(s=>s.senseId),
  totalCandidates:senses.length,
  evidence:{predicate,role:roles.theme===lemma?'theme':null,cue:cue.label,sourcePath:choice?.sourcePath??null}
 };
}
