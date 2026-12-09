export const dialogueStrategies=Object.freeze({
 acknowledge:'Recognize an explicitly reported event without asserting independent verification',
 state_response:'Recognize a reported state, without inventing emotion or cause',
 ask_detail:'Request a missing role or a narrower description of a known theme',
 clarify:'Ask about a genuinely unresolved predicate or lexical sense',
 plan_followup:'Preserve a reported future, desire or ability as non-actual',
 knowledge:'Use only a supplied curated knowledge result from the existing retrieval engine',
 unknown:'Abstain when no supported generation plan exists'
});
