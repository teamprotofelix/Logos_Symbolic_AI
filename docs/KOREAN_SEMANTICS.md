# Korean Semantic Intelligence Engine

LOGOS v0.1.6 converts Korean morphology candidates into a versioned representation of utterances. The engine runs in the browser using explicit rules and reviewed predicate-slot mappings. Each selected predicate and binding carries evidence from the supplied sentence.

## Run an analysis

`Engine.respond(input)` returns `morphology` and `semantics` alongside the previous response fields. The commands `의미 분석:`, `문장 분석:` and `문장 구조:` target the remainder of the input. Conversation, explicit memory, arithmetic, logic, knowledge, vocabulary and morphology replies keep their existing priority. The secondary conversation fallback uses eligible first-person reports with simple syntax, preserving the actual report and limiting follow-up to supported contexts.

For direct use, call `analyzeSemantics(text, morphology?)`. Pass the morphology computed for the identical NFC text to reuse its tokens, offsets, candidate forms, auxiliary groups and question flag. If omitted, the module computes morphology once. After separating possible clause boundaries, it identifies terminal predicates, considers eligible auxiliary spans and prospective forms, extracts nominal units, and fills grammatical and lexical roles. Inspect the rendered rows with `semanticLines(frame)` or the data-derived counts with `semanticStats()`.

## Schema 1.0

| Field | Representation |
|---|---|
| `schemaVersion`, `source`, `truncated` | Schema version, NFC analysis text and a flag for any analysis cap |
| `sentenceType` | `statement`, `question`, `command`, `proposal`, or `unknown` |
| `components` | Grammatical bindings by name, with arrays for competing or repeated constituents |
| `subject`, `topic` | Selected bindings or null. Personal-pronoun topics can suggest a subject with `explicit: false`. |
| `predicate` | Base lemma, frame type, optional copula complement, construction, morphology features and selection rule, or null |
| `roles` | Arrays of semantic bindings by role. `object` belongs to `components`, while a frame may map it to `theme` or `path` in `roles`. |
| `tense`, `speechLevel`, `honorific`, `polarity`, `modality` | Features extracted from the terminal form or a supported auxiliary group. Unmarked present tense stays unknown. |
| `temporalRelation`, `temporalEvidence` | Relative event time (`future`, `past`, `conflict`, or `unknown`) and source spans from explicit time expressions, predicate tense, or inherited time |
| `query` | WH or polar, requested role(s), WH evidence and explicit referent of the question when available |
| `analysisStatus` | `resolved` within the supported rules, `ambiguous` for competing readings, `partial` for missing analysis or scope, `unknown` when a frame cannot be built |
| `epistemicStatus` | `user_report`, `query`, `directive`, `conditional` or `undetermined` |
| `eventStatus` | `reported`, `negated`, `hypothetical`, `queried`, `requested`, `proposed`, `undetermined` or a supported modality such as `desire` |
| `focus` | Clause-local `exclusive` (만) and `additive` (도) markers with source evidence, selected `target`, or `targetCandidates` when the role is unclear |
| `alternatives`, `unresolved`, `appliedRules` | Surviving readings, unresolved items and rule IDs used on this frame |
| `clauses` | Up to four local clause frames, each with its span and relation. A simple sentence has an empty array. |

Evidence includes `text`, a zero-based half-open `tokenRange`, UTF-16 `offset` and `end` relative to NFC `source`, and `ruleId`. Bindings also include a lemma, an optional referent, and whether the binding follows an explicit grammatical marker or a meaning-based inference. Quoted or otherwise unsupported scopes can still expose an alternative terminal predicate without resolving the sentence.

`user_report` describes the provenance of an utterance. Interpret it together with `eventStatus`, scope and unresolved fields. For example, a desire is a reported desire whose embedded action is prospective. This module emits no verified-fact status, performs no calendar conversion, and writes no long-term memory.

## Add a frame or rule

1. In [korean-predicate-frames.js](../src/data/korean-predicate-frames.js), check that the lemma is available to morphology. Assign it to a reviewed profile, or add a profile with the predicate type and its supported subject/object mappings and instrumental capability. Use a null slot where the role is unknown or variable.
2. Add closed-class expressions and shared semantic categories in [korean-semantic-roles.js](../src/data/korean-semantic-roles.js). Keep named-place and instrument supplements narrow. Their particle suffixes pass the morphology allomorph check.
3. In [korean-semantics.js](../src/modules/korean-semantics.js), give each new rule a stable ID and attach it to evidence when used. Ensure a preferred candidate retains competing candidates and the reason for selection. A predicate should generalize across independently chosen nouns and constructions.
4. Add tests covering a supported paraphrase and a conflicting or unsupported reading. Run `npm run build`, `npm test` and `npm run check`, and commit the regenerated bundle and standalone HTML. The bundle counts top-level `test(...)` declarations in test files for the Growth tab.

## Supported constructions and limits

The initial inventory covers actions, movement, transfer, receipt, experience, perception and state. It supports explicit case/topic marking, relative times, bare-noun candidates, quantities, WH and polar questions, and the morphology engine's reviewed auxiliary constructions. `길을 걸었어요` prefers 걷다, `전화를 걸었어요` prefers 걸다 and `걸었어요` retains both. The registry for unresolved senses identifies selected ambiguous headwords such as 눈 and 배 without choosing a sense.

Morphological `tense` and semantic `temporalRelation` are independent. Recognized expressions such as 내일, 모레, 다음 주 and 다음 달 can make an event prospective even when the ending has present or unmarked tense. Future negation is represented as `eventStatus: prospective` with `polarity: negative`. A conflict such as 내일 alongside 먹었어 retains both spans, sets `temporalRelation: conflict`, and withholds a report's occurrence status. Questions, directives, conditions, and lexical modalities retain their prior event classifications. The relative-time rules do not resolve calendar dates, contextual reference times, durations or unsupported rhetorical uses of tense.

Clause support covers simple sequential, contrastive, causal-or-sequential and conditional links. A causal-or-sequential link is a candidate. The engine does not treat it as proof of causation. Conditional branches retain hypothetical status, alongside their local predicates, polarity and modality. A terminal future, modality or directive may also scope over preceding clauses. In a supported sequence, an initial explicit future expression can apply to later events with no new subject or time anchor. A competing scope is recorded as a `temporal-scope` alternative. An explicit earlier time inside the clause need not apply to later clauses. When scope is unresolved, the earlier clause retains local and matrix readings under `clause-scope` and uses `eventStatus: undetermined`. An explicitly past contrasting clause can retain its own report status.

A bare or second-person action ending in 해체 or 해요체 can carry statement and command readings. The `speech-act` alternative records both without resolving the event. An explicit first-person report or a non-emphatic third-person subject can support a report. If -하고 supports a predicate and nominal coordination, the analyzer preserves the competing reading and withholds event status when the nominal coordination is plausible. Focus markers survive even when their role remains uncertain. Nested auxiliaries, incompatible overlaps, quotations, many relative clauses, multiple sentences, unfamiliar words and honorific statement/request ambiguity may remain partial or unknown. General reference resolution, full dependency parsing and general word-sense disambiguation are future work.

Analysis is bounded to 1,200 UTF-16 units, 100 morphology tokens, 24 candidates per token and per selected predicate span, and four clauses. When truncation is detected, the frame withholds resolution. Runtime dependencies, API calls and model weights are absent. See [PR verification](PR_V016.md) for executed checks.
