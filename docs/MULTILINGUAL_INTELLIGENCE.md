# Cross-lingual Semantic Interface — v0.3.3 candidate

The lexical registry is a lazy, digest-bound view of the existing public graph, knowledge packs and archive. It never creates evidence or rewrites a graph. Aliases resolve by exact NFC/case/space normalization. Public class plurals and selected pack plurals are explicitly listed. Multiple IDs are not silently merged. Knowledge pack activity and validity remain controlled by the original catalog.

## Supported grammar and boundaries
- Existing Korean chat retains its original dispatch except newly recognized read-only quantity, pack classification and context forms.
- English: bounded whole-sentence is/are classifications, explicit negative classification, what-is/define, what-kind-of (registered classification only), exact two-operand arithmetic, unit conversion, comparison, and immediate verified classification/definition follow-ups.
- English-led mixed questions can reference a registered Korean term. Latin technical tokens within Korean syntax do not by themselves select English.
- Unsupported scripts, ambiguous aliases, unsafe controls, unresolved references, nested conditions/quantifiers, unsupported modality and malformed English are withheld. Existing legacy English greetings remain unchanged. General English conversation, unrestricted mixed syntax and English memory writes are not supported.
- English output is a bounded surface grammar, not machine translation. A small developer-authored glossary accompanies original registered Korean descriptions. Other definitions retain their original source text; glossary meaning is not independently verified. Related/explanation results retain original language.
- Korean natural language parsing is not replaced. Other Korean modules keep their normal output even if English is preferred.
- The public/pack classification routes use existing typed proof and audit; the quantity path uses the existing exact-rational DAG and audit. Input-language provenance is separate from core meaning. Existing context/scope and proof budgets are not configurable via language.
- The engine's canonical audited result is kept for follow-ups; the surface result is separate. A language-context reference requires the immediately preceding supported classification or registered definition and a current lexical digest. New unrelated questions, withheld input, new chat or expiry clear it.
- No personal memory write, external requests, code evaluation or CSP changes are introduced. Lab engines have session adapters and only run recognized read-only grammar. Output preference is captured on question submission; the selector is disabled during a pending turn.
- Surface validation parses claim polarity, subject/object labels, context, scope, judgment, premise and evidence IDs independently of the rendering expression; numeric output is checked against exact typed results. Glosses are source-retained, not independent semantic entailment.

## Modules and limits
The shared lexical view includes existing graph classes, knowledge pack entries, and archive IDs; exact number and collisions are available from lexiconStats(). The digest identifies contents, not authenticity. No general language identification, robust English morphology, unrestricted sentence syntax, general-purpose NLG, independent human evaluation, or multilingual memory operations are claimed. Proof/status equivalence is limited to supported semantic pairs. No other languages are implemented. This is a candidate; acceptance gates remain subject to actual test results.
