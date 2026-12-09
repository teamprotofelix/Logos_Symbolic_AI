# Korean Natural Language Generation — LOGOS-01 v0.1.7 candidate

## Boundary and architecture

LOGOS generates text from bounded symbolic plans. It does not invoke an LLM, model weights, network service, or external asset. A generated example is not a user memory or a verified fact. Existing lexical, morphology, semantic, memory, math, logic and knowledge rules retain priority. New commands are dispatched explicitly; ordinary NLG is a fallback after the existing morphology and semantic conversation rules. No new automatic memory writes occur.

The pipeline is `analyzeMorphology` → `analyzeSemantics` → `planUtterance` / `planDialogue` → `normalizePlan` → `createRealizer.realize` → `validateGeneration` → `Engine.respond().generation` / inspector. Data files contain the generation inventory, rule IDs and dialogue strategy metadata. The morphology module exports a small read-only forward API sharing `ending`, `tail`, `vowelForms`, `irregular`, `regularFinal`, `particleOK` and the existing chain transitions. No candidate is added to the previous reverse index solely to inflate coverage. The existing builder bundles the named modules without external dependencies.

## Public API

From `src/modules/korean-nlg.js`:

- `planUtterance(frame, {speechLevel?, purpose?})`: returns `{ok, plan}` or structured failure. Use `purpose: 'acknowledgement'` only for an explicit first-person user report.
- `generateSentence(plan)`: returns `{ok, text, plan, rules, steps, omitted, validation, unsupported}`. A core conflict returns `ok:false`, an empty `text`, and the detected conflict. The analyzed frame is never mutated.
- `generateConjugation(lemma, features)`: produces a single conjugation; it does not claim sentence-level verification. `묻다` requires `sense: 'ask'` or `'bury'`. `이다` requires `complement`; `아니다` requires negative polarity.
- `selectParticle(noun, role, options)`: returns a surface, particle chain and rule or structured failure; optional focus or a restricted chain is checked using the morphology allowlist.
- `generateQuestion(plan, requestedRole, {detail?, asLogos?})`: asks for an unknown role; a known theme can be narrowed with `detail:true`. It refuses re-asking a known time/location and unknown scope.
- `generateCompound({relation, first, second})`: explicit two-clause example plans only. Uses `sequence`, `contrast`, `condition` or `cause_or_sequence` and checks the two clauses without inferring shared subjects or time. A condition is marked hypothetical in the resulting compound plan; cause-or-sequence is not resolved as verified causality.
- `planDialogue(frame, context)`: selects a strategy, with at most two planned utterances or a clarification. It does not synthesize unsupported factual explanations. Existing curated retrieval owns factual knowledge responses.
- `validateGeneration(plan, text)`: runs actual morphology and semantic analyzers once, then compares supported fields.
- `generationSupportedLemmas()`, `generationStats()`: compute current representative-form support and registered rule counts from the actual inventory; not the analysis surface count.

## Plan schema (example)

```json
{
  "schemaVersion": "1.0",
  "purpose": "statement",
  "perspective": {"speaker":"user", "addressee":"logos"},
  "subject": {"lemma":"나", "referent":"user", "particle":"는", "omit":false},
  "predicate": {"lemma":"읽다"},
  "arguments": [{"role":"theme","lemma":"책"}, {"role":"location","lemma":"도서관"}],
  "time": {"expression":"어제", "relation":"past"},
  "tense": "past",
  "polarity": "positive",
  "modality": [],
  "speechLevel": "polite",
  "honorific": false,
  "focus": [],
  "epistemicStatus": "example",
  "eventStatus": "example"
}
```

The surface is `저는 어제 도서관에서 책을 읽었어요.`. Source frames use `roles` arrays and token ranges. The adapter removes the subject-role duplicate by evidence span, preserves lexical role bindings, rejects competing bindings, and carries `tense`, `temporalRelation`, `temporalEvidence`, `eventStatus`, `epistemicStatus`, `provenance`, `polarity`, `modality` and `focus` separately. A speaker-relative pronoun is resolved from the supplied referent, not the input pronoun alone. An absent subject stays absent. An acknowledgement of an explicit user report changes the speaker to LOGOS, leaves the actor as the user and omits the subject, adding supported honorific recognition endings. It is not an independently verified fact. Unknown addressee titles are not invented.

## Realization and examples

The default order is subject/topic, time, source/destination/location, other participants, instrument, theme/path, quantity, manner, predicate. Reviewed case rules select 은/는, 이/가, 을/를, 과/와, 으로/로 (including ㄹ), source, destination, recipient and location particles. `나/저/너 + 가` contracts to `내가/제가/네가`. Focus replaces case markers or attaches to a compatible adposition. Negative focus scope is not guessed.

The realizer shares the base vowel candidate and irregular dictionary and derives a bounded consonant stem for prospective and honorific constructions. The checked representative forms include `먹어요`, `먹었습니다`, `걸어요`, `들었어요`, `도울 거예요`, `추웠어요`, `지어요`, `몰라요`, `써요`, `삽니다`, `됐어요`, `하얘요`, `학생입니다`, `의사였습니다`. The supported inventory is deliberately smaller than the 1,512 analysis lemmas. Representative generation does not certify every tense, purpose, modal, honorific or lexical combination.

Examples tested at the isolated realization layer:

- `저는 서울에서 부산으로 갔어요.` / `저는 학교에 도착했어요.`
- `저는 친구에게 우산을 줬어요.` / `저는 친구에게서 우산을 받았어요.`
- `저는 연필로 글을 천천히 썼어요.` / `저는 책 두 권을 읽었어요.`
- `책을 읽고 싶어요.` / `책을 읽을 수 없어요.` / `책을 읽지 않을 거예요.` / `책을 읽지 마세요.`
- `저는 사과만 먹었어요.` / `저는 사과도 먹었어요.`
- `책을 읽으셨군요.` (explicit user report and acknowledgement purpose)

These are realizer outputs; the actual analyzer may withhold an output or return an unverified status. The dialogue layer does not display a conflict.

## Validation and safety

`verified` means the supported planned fields match a resolved reanalysis; it is not linguistic correctness across all Korean, or factual verification. `compatible` is a candidate-compatible or intentionally omitted-reference result; `unverified` means the available analysis is insufficient; `conflict` means a known core field differs. The comparison checks predicate, complement, actor and perspective, roles, time/tense, polarity, modality, speech act, **speech level and subject honorific**, event state, focus and clause scope. A known speech-level mismatch or known honorific mismatch is a conflict, not a verified paraphrase. The analyzer uses `null` for ordinary unmarked honorific features; the verifier treats this as `false` only with a recognized predicate and speech ending and without a relevant analysis gap (including the prohibition group). Unknown evidence remains unverified. Focus comparison requires the same marker type, lexical head and selected role; an explicitly different role is a conflict. An unresolved role is compatible at the field level only if the expected role is explicitly present in `targetCandidates`. An empty candidate list is unverified, and an excluding candidate list is a conflict. Distinct planned markers must match distinct observed markers. The aggregate result may remain unverified when the analyzer is partial. For the limited compound generator, the matrix clause carries the speech level; a connective is not assigned an independent speech ending. Provenance remains in the generation plan; the analyzer cannot independently establish truth or actual speaker identity. A lexical assertion may not be produced from a question, request, desire, condition, conflicting time, nested modality or unresolved focus. The original frame and its evidence are kept in the inspector for generated chat results.

Input plans are bounded to 12 arguments, two focus markers, one modal, 600 traversed values, depth eight, 60 Hangul characters per lexical field, and 600 output characters. The actual analyzer retains its existing 1,200 input / 100 token / 24 candidate / four-clause caps. There is no unbounded regeneration, eval, executable user code, HTML injection, networking or storage in the new generation code. Unsafe property names and unsupported plan fields are refused. DOM rendering uses `textContent`, `.value` and safe element creation. A generated lab plan is never sent to `Engine.respond` and never stored in long-term memory.

## UI

Open the existing 사고 관측실 → 추론 tab, then `NLG LABORATORY`. Select/search a predicate, choose a subject, theme/complement, time, place and its role, tense, polarity, modality, speech level, purpose, honorific and optional focus. The button calls the real generator. The output exposes chosen rules and steps, omissions, validation checks, and JSON copy; a failed clipboard access selects the text for manual copying. Starting a new chat clears both trace and lab output. Existing theme, robot, persistence and inspector are not replaced. The growth view adds data-derived support metrics.

Explicit chat commands: `문장 생성: 먹다`, `활용 생성: 걷다`, `문장 재구성: 나는 어제 도서관에서 책을 읽었어.`, `말투 변환: 격식체 | 나는 책을 읽었어.`. `문장 생성: {JSON plan}` accepts a bounded valid JSON object, including explicit compound input with `kind: "compound"` and first/second plans. The lab supports example composition even when source frame reconstruction is withheld.

## Extend safely

Add a lemma to the generation inventory only after reviewing actual forms with the shared morphology exception map and the predicate profile. Add one or more independent expected examples, negative and alternate senses, and real roundtrip tests. Register any new rule ID in `korean-generation-rules.js`. Dialogue strategies in `korean-dialogue-strategies.js` are descriptive; implementation belongs in `dialogue-plan.js`. Add a supported generated role only when it maps without ambiguity to the semantic frame. Preserve existing rule ordering, old tests and build script. Run `npm run build`, `npm test`, `npm run check`, and review browser smoke checks before proposing a merge.

## Known limits and PR #5

The analyzer does not yet reliably recognize many generated honorific recognition endings, questions, future and compound combinations. Such surfaces are not automatically considered verified; conflicts are suppressed. The source-frame adapter conservatively withholds all multi-clause frames, WH reconstruction, independent topic scope, nested auxiliaries, unresolved senses, subject/address uncertainty that cannot be preserved, and negative focus scope. Two-clause generation is available only through explicit reviewed example plans, not arbitrary analysis reconstruction. Some regular/irregular lexical alternations need finer sense data; numeric or foreign-word final sound and unreviewed particles are withheld. Plain/formal command and copula coverage is limited. Existing conversation rules may answer before NLG, including the existing vocabulary preference rule; no existing response is overwritten merely to demonstrate new capabilities. The seven registered strategy categories include delegated curated retrieval and abstention, not seven universal autonomous response engines.

PR #5 may call `planUtterance` and `generateSentence` directly from an explicitly authorized event record, using the perspective, temporal evidence and provenance fields. Do not map a remembered user report to a verified fact. No episodic memory, general context resolution, general reasoning or independent fact verification is implemented here.
