# Interactive Intelligence — v0.3.4 candidate

## Contract
An explicit, bounded dialogue-act parser and deterministic interaction policy wraps the existing Engine. Normal questions and existing memory/context/knowledge commands remain owned by the prior dispatch. Each managed turn invalidates the episodic approval before handling a new request; no interaction request can be interpreted as a memory approval. The legacy context owns goals; the optional workflow field adds progress to that same goal. No separate persistent goal database, network, external LLM, arbitrary code, knowledge edit or autonomous execution.

## Supported behavior
- Exact Korean/English utterances listed in policy.js; other input is delegated. Incomplete conversion asks only for missing units, and a narrowly typed magnitude-comparison request asks for both quantities and criterion.
- An explicit request ID plus answer or choice consumes a pending request once, within two minutes; unrelated turns revoke it. A new Engine is a new session. Session diagnostics are bounded to 24 entries and 30 minutes. Underlying conversation expiry and ownership remain in force.
- Length conversion is the first predefined collaborative goal. It requires explicit numbered approval, supports status, pause, resume, cancel, end and next step. Two read-only conversion steps complete only after an audited typed result. The last exercise is checked against the exact verified rational quantity. General goals remain the existing context's text-only feature; arbitrary multi-step goals are not synthesized.
- Explanation, summary and feedback use a fresh isolated read-only replay of the immediately preceding supported public result. The original claim is retained verbatim; evidence/detailed mode adds verified rule and evidence IDs. This is not unrestricted summarization or translation; it cannot simplify an arbitrary claim without losing meaning. Existing cross-lingual follow-up and public pack date binding remain authoritative. Unavailable, private, unknown or changed evidence is withheld rather than guessed.
- Explicit feedback/rejection never mutates knowledge, approves memory, or changes a conclusion on user assertion alone. A generic yes/no is not an authorization. No personal profile or automatic proposal write.
- The lab executes only fixed, synthetic scenarios in fresh in-memory Engines and exposes a JSON trace; it cannot mutate live session state. The UI uses textContent/textarea and request-bound choices. Existing UI and CSP retained.

## Safety and limits
Policy identifiers describe deterministic rule selection, not probabilities or a consciousness claim. The trace contains session/turn IDs, actions, states, rule IDs, slots, expiry, and scoped validation status; it does not contain raw input or personal records. Audit status 'bounded-rule' is not a proof of objective truth. The structured result of an existing public module is revalidated before display. The first version provides bounded bilingual grammar and one collaborative workflow, not broad intent recognition, general multi-step task synthesis, unrestricted adaptive NLG, voice, or autonomous external actions. Existing context resolves its own named references and supplies its own proof contract.

## Review hardening

The existing DialogueState reference epoch now invalidates interaction pending state and public replay targets on expiry, reset or storage-driven reference removal. Managed responses are checked by a separate structural transition validator (request binding, goal changes, action/response correspondence and replayed source binding); failed transitions restore the prior goal and withhold the candidate. An exercise answer is checked against a fresh exact calculation, not only the pending expected value. The UI provides request-bound answer controls and preserves the language of explicit choices. The expanded developer-authored fixture distinguishes scenarios, turns and assertions; it is not independent human evaluation.

## Regression correction

The legacy general Korean request `쉽게 설명해줘` retains its original conversational clarification if there is no replay target. If a verified target exists, the managed replay is used; explicit interaction commands do not bypass verification. Pruning or reference removal also clears the original Engine's cached topic, response and cross-lingual reference so that a wrapper cannot accidentally preempt the legacy expiry check. The release header, footer and explicit version assertion are coordinated at 0.3.4.

## Expanded interaction evaluation

All ten original primary evaluation areas now have explicit minimum scenario gates. The fixture is authored before execution and reports unique scenarios, multi-turn scenarios, classification-only cases, turns, assertions and test-only fault operations separately. Exact duplicate cases are excluded. Positive and negative claims, exact quantity/unit preservation, bilingual output preference, goal lifecycle and resume, request ownership, memory approval revocation, and isolated replay/quiz corruption are evaluated. The tests are developer-authored, not independent human evaluation. Browser storage-lock and delayed callback behavior are covered by the existing browser regression suite, not counted as new fixture cases. The bounded one-workflow runtime is unchanged by this evaluation-only commit.
