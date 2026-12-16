# LOGOS-01 · Open Code Intelligence

> Intelligence as inspectable, versioned source code. / 가중치가 아닌 공개 코드로 성장하는 AI.

**Genesis v0.5.0-preview.1** — A browser-native symbolic AI experiment. The runtime uses no LLM, API key, model weights, CDN or backend; the checked-in browser bundle requires no build step for end users. Humans and external coding LLMs contribute reviewed knowledge and algorithms via GitHub pull requests. This is a bounded symbolic chatbot, not a general-purpose language model or autonomous self-modifying AI.

웹에서는 LOGOS 한국어 보충 어휘가 자동 활성화됩니다. [배포 조건](docs/DEPLOYMENT.md) · [지원 범위와 검증 결과](docs/NATIVE_PREVIEW.md)

## Quick start / 실행

- GitHub Pages: ZIP 압축을 풀고 **내부 파일과 숨김 폴더(.github)**를 저장소 루트에 올린다. Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save. 실제 배포는 저장소 관리자가 수행한다. 모든 URL은 상대 경로를 사용한다.
- Local: ZIP 전체를 압축 해제하고 `index.html`을 더블클릭한다. `index.html` 자체에 CSS와 JavaScript가 포함되어 있으므로 파일 간 스크립트 로딩이나 모듈 CORS 제한을 피하도록 설계했다. 브라우저 정책이 로컬 파일을 막는 경우 `python -m http.server 8000`을 이 디렉터리에서 실행하고 `http://localhost:8000`을 연다. `file://`에서 localStorage 유지 여부는 브라우저별로 다르다.
- Developers: `src/`를 수정한 뒤 `npm run build`로 `dist/app.js`, `index.html`, `benchmarks/dashboard.html`을 재생성하고 함께 커밋한다. UI 변경은 `index.template.html`, `style.css`에서 한다. `npm run manifest:write`로 검토된 릴리스 파일 목록과 SHA-256을 갱신한다. `npm run check`는 생성 파일 및 manifest를 검증한다. Node.js는 개발/검사에만 필요하다.
- Tests: Node.js 20+에서 `npm test` and `npm run check`. 설치할 패키지 없음.

상단 오른쪽 테마 메뉴에서 Light / Dark / System을 선택한다. 기본값은 System이며 저장이 허용되는 브라우저에서 선택을 유지한다.

## Try / 질문 예시

| Input | Actual capability |
|---|---|
| 너는 누구니? / 안녕하세요... / 점심은 뭐 먹었니? | foundation dialogue and greeting |
| 안녕! / 좋은 아침 / 고마워 / 잘 자 | everyday conversation |
| 잘 지내? → 좋아 | one-turn contextual reply |
| 너는 점심 먹었어? → 아니 → 김치찌개 | meal dialogue with context |
| 저는 골프를 좋아합니다 → 매주 해 | compositional Korean grammar and follow-up |
| 오늘 날씨 어때? → 비가 와 | user-reported weather, no live weather feed |
| 지금 몇 시야? | device local clock |
| 너는 어떻게 작동해 | deterministic dialogue rule |
| LLM이 뭐야? → 더 알려줘 → 근거는? | explicit lookup, related concepts, previous trace |
| 고래는 동물인가? | Typed transitive classification, 3 edges and replayable proof |
| 고래는 식물인가? | unknown (not a proof of falsehood) |
| 논리 질의: 고래 \| is_a \| 생물 | Typed query with proof, provenance and replay |
| 고래와 참새는 둘 다 척추동물인가? | Two independent proof steps and evidence composition |
| (12+8)*3 | arithmetic parser (no eval) |
| 내 이름은 에온 → 내 이름이 뭐야? | explicit local memory |
| 기억: 색=파랑 → 기억 조회: 색 | key/value local memory |
| 학습 제안: 양자 얽힘 | anonymous learning category; explicit review/export in Learning Lab |

## Structure

```
index.template.html / style.css UI source (edit these)
index.html                   generated self-contained entrypoint
src/app.js                   UI, local persistence, exports
src/core/engine.js           ordered dispatch, retrieval, topic context
src/core/text.js             deterministic normalization and result contract
src/modules/registry.js      explicit module registry and release
src/modules/knowledge.js     30 introductory knowledge entries
src/modules/logic.js         Legacy-compatible classification and typed query routing
src/data/reasoning-knowledge.js 18 typed public propositions; separate synthetic lab
src/reasoning/               Schema, graph, fixed rules, proof/replay and query
src/ui/reasoning-lab.js       Read-only proof laboratory
src/modules/math.js          safe bounded arithmetic grammar
src/modules/dialogue.js      dialogue and local-memory rules
src/modules/smalltalk.js     everyday phrase groups, short context
src/modules/korean-lexicon.js 123 vocabulary aliases in four categories
src/modules/korean-conversation.js Korean sentence patterns, slots and follow-ups
src/modules/korean-foundations.js 46 foundation intent families, phrase dictionary, bounded grammar
src/ui/theme.js              Light/Dark/System selector and persistence
scripts/build.mjs            dependency-free packer; hash-protected self-contained HTML
dist/app.js                  generated classic browser script
src/ui/robot.js              procedural interactive WebGL robot bust
tests/*.test.js              regression suite
docs/ROADMAP.md              staged development plan
CONTRIBUTING.md               contribution contract and review rules
.github/                     PR template, issue form, CI checks
```

## Development philosophy

- Knowledge, logic, language, memory and presentation are separate. The runtime is deterministic for the same normalized input and context, except explicit device clock/date queries.
- Public knowledge changes only after an audited source change is deployed. Local memory and proposals are not public training.
- The observation panel reports actual rule IDs, module paths and rule execution evidence. It does not claim probabilistic confidence, external fact-checking, or general reasoning ability.
- Unsupported questions are declined. Introductory facts in v0.1 are authored seed content, not an independently reviewed citation-backed corpus; add primary sources in future PRs.
- All chat text is rendered with textContent. No eval or remote code loading. Explicit memory and legacy proposals can use localStorage; new learning proposals are session-only and require preview/approval and selected file export. Chat remains in session unless explicitly exported. Treat exports as private and review before sharing.
- A static site's approved JavaScript has browser-origin privileges: review all PRs, especially new executable modules. Never embed secrets. GitHub branch protection and maintainer permissions must be configured separately.

See [roadmap](docs/ROADMAP.md), [contribution guide](CONTRIBUTING.md), and [license](LICENSE). Proposed initial source license: MIT; confirm before public release.

## Korean Vocabulary 5K (v0.1.4)

5,000 unique written Korean headwords with representative POS and source learning grades A/B/C, plus independently authored starter definitions and explicitly tagged conversation vocabulary. The headword registry is not a full dictionary or a general morphological analyzer. Type `어휘 통계`, `단어: 학교`, `어휘 검색: 학교`, or `어휘 분석: 학교에서 친구를 만났다`. Data attribution and review policy: [docs/KOREAN_VOCABULARY.md](docs/KOREAN_VOCABULARY.md).

## Korean morphology (v0.1.5)

Dictionary-backed candidate analysis of particles, conjugations and auxiliary constructions. Try `형태소 분석: 학교에서 친구를 만났어요`, `문법 분석: 먹지 않았어` or `나는 책을 읽고 싶어`. The inspector displays candidates for ordinary chat inputs too. See [morphology documentation](docs/KOREAN_MORPHOLOGY.md) for limitations.

## Korean semantic intelligence (v0.1.6)

Try `의미 분석: 나는 서울에서 부산으로 갔어.`, `문장 분석: 나는 친구에게 책을 줬어.` or `문장 구조: 누구에게 줬니?`. The **사고 관측실** shows grammatical components, frame-specific roles, ambiguity, and the applied rules. Open **의미 프레임 JSON** to inspect or copy the result. Normal conversation also supplies this result alongside morphology.

The release starts with 129 predicate frames and preserves the distinction between a user's report, a question, a directive, and a conditional. It retains relative time in the input and leaves omitted participants and unsupported readings unresolved. See [schema, rules and contribution guide](docs/KOREAN_SEMANTICS.md) and [PR verification](docs/PR_V016.md).

## Korean natural language generation (v0.1.7)

The generation engine separates source analysis, utterance planning, reviewed realization and bounded round-trip validation. Try `활용 생성: 걷다`, `문장 생성: 먹다`, `문장 재구성: 나는 어제 도서관에서 책을 읽었어.` or `말투 변환: 격식체 | 나는 책을 읽었어.`. The NLG Laboratory and inspector expose the real generator and validation state. The system preserves existing reply priorities, does not convert unknown meanings into facts, and stores no lab inputs in memory. See [KOREAN_NLG.md](docs/KOREAN_NLG.md) and [PR verification](docs/PR_V017.md).

## Episodic Memory & Context (v0.1.8)

Open **기억 실험실 / Memory Lab** or try `사건 기억: 나는 어제 도서관에서 책을 읽었어.` and approve the exact displayed request ID. Try `사건 조회: 어제 읽은 것`, `기억 목록`, or `사건 조회: 원문: 도서관`. Ordinary conversation is not saved as episodes. Explicit approval is required for storing, revising, deleting, clearing and importing records. User reports, plans, negation and unresolved analyses are not verified facts. Persistent episode storage is separate from existing key/value memory, uses localStorage and Web Locks where available, and is session-only for file:// or without Web Locks. Selected backups are plaintext and may contain personal information. No network learning or cloud synchronization. See [EPISODIC_MEMORY.md](docs/EPISODIC_MEMORY.md) and [candidate verification](docs/PR_V018.md). PR #5 was merged on 2026-12-09; its historical local verification report is preserved.


## Typed Knowledge & Symbolic Reasoning I (v0.1.9 candidate)

Try `논리 질의: 고래 | is_a | 생물` or `논리 질의: 고래 | not is_a | 조류`. A typed, immutable public snapshot retains the original 18 classification propositions with source references. The engine distinguishes supported, refuted, unknown and conflict, and checks independently replayable proof DAGs. The **논리 추론 실험실** exposes proof premises, rules, bindings, evidence, scope, time and limits; a separate synthetic graph demonstrates explicit negative facts and conflicts without changing public knowledge or personal memory. No proof of external truth is implied. See [SYMBOLIC_REASONING.md](docs/SYMBOLIC_REASONING.md), [candidate verification](docs/PR_V019.md) and `npm run benchmark:reasoning`. PR #6 was merged; its original candidate verification remains a historical record.

## Compositional Reasoning / Query Planning (v0.2.0 candidate)

- 사고 관측실 → **질문 계획**: validate/run/replay an inspectable typed DAG. Natural-language support is deliberately bounded; six static operators, exact rational unit calculations, four-state evidence composition and partial answers.
- Explicit `복합 질의: {"steps":...,"outputIds":...}` supports typed plans; choose examples in the lab. Personal memory is opt-in read-only and user-reported, never a public proof.
- [Contract and examples](docs/COMPOSITIONAL_REASONING.md) · [Verification and remaining gates](docs/PR_V020.md). Run `npm run benchmark:compositional`; previous logic and memory schemas are retained. PR #7 and corrective PR #8 were merged on 2026-12-09. Historical local verification limitations are preserved in the original record.

## Evaluation Intelligence (v0.2.1 candidate)

- 사고 관측실 → **성장(Growth) → 평가 지능**: CI에서 내려받거나 CLI로 생성한 `report.json`을 직접 선택한다. 결과를 자동으로 다운로드하거나 저장하지 않는다. 미선택 상태에는 측정값을 표시하지 않는다.
- 5개 영역, 고정 개발·회귀 사례 200개(중요 89개). 전체/지원 영역/유보 정확도, 커버리지, 잘못 확정, 증명·의미·저장 검증, 지연 p50/p95 및 기준판 비교. 날짜, SHA, 엔진 버전, 평가 범위와 작업 트리 상태를 함께 표시한다. 기존 앱 버전과 다른 보고서는 경고하며, 같은 버전도 동일 커밋을 인증하지 않는다.
- `npm run test:evaluation`, `npm run benchmark:evaluation -- --out /tmp/report.json`. [독립 대시보드](benchmarks/dashboard.html), [평가 계약](docs/BENCHMARK.md), [v0.2.1 후보 검증](docs/PR_V021.md). CLI와 두 뷰어는 공통 보고서 계약을 사용한다.
- 평가 서브시스템은 PR #9~11을 거쳐 PR #11에서 병합되었다. 실제 PR #12는 Growth 통합 및 일관된 v0.2.1 후보 버전을 제공하며, 원격 CI와 독립 코드 리뷰가 병합 전 게이트다. 개발용 200개 사례는 독립 평가자나 비공개 holdout으로 검증된 정확도가 아니다.


## Evidence-grounded Knowledge Packs (v0.2.2 candidate)

Open the inspector **지식팩** tab or try `지식팩: 미터`, `지식 검색: 이진`, `지식 논리: 이진 탐색 | is_a | 알고리즘 분류`. Three static packs contain 100 original concept descriptions and 93 separately typed statements, with NIST/NASA source cards, access dates, review periods, rights metadata, and proof replay. Legacy public reasoning and personal memory stay isolated. No live web search or independently authenticated facts are implied; ambiguous, expired and unsupported inputs are withheld. [Knowledge pack contract](docs/KNOWLEDGE_PACKS.md) · [candidate verification](docs/PR_V022.md). `npm run benchmark:knowledge` runs a separate 40-case development regression suite; actual Chromium CI remains required before merge.

## Dialogue State & Context Intelligence (v0.2.3 candidate)

Try `나는 어제 도서관에서 책을 읽었어.` then `과학책`, `그 책은 뭐야?`, `거기는 어디야?`. Open the **문맥** inspector for source turns, role-compatible candidates, time anchors, two-minute clarification requests and session corrections. Ambiguous references require selection; the session context and explicitly stated goals are separate from approved memory and public proofs. See [context contract](docs/CONTEXT_INTELLIGENCE.md) and [candidate verification](docs/PR_V023.md). `npm run benchmark:context` runs 30 fixed developer-authored dialogues.

## Metacognition / v0.2.4

The chat engine now audits its candidate response before presenting it. The **메타인지** inspector distinguishes `supported`, `partial`, `unknown`, and `conflict`, shows bounded replay/recomputation checks and diagnostic codes, and withholds candidates whose evidence or surface response fails validation. User reports, remembered data, dialogue rules and legacy descriptions are not independently verified facts. Explicit memory operations are not replayed.

Try `고래는 동물인가?`, `고래는 식물인가?`, `고래와 없는개체는 모두 동물인가?`, `지식팩: 이진 탐색`, and `말투 변환: 존댓말 | 나는 책을 읽었어.`. Open the 메타인지 tab. Run `npm run benchmark:meta` for the separate fixed developer-authored 68-case gate (56 original + 12 clarification regressions); `npm test` includes it. See [verification contract](docs/METACOGNITION.md) and [PR evidence](docs/PR_V024.md).


## Learning Proposal Intelligence / v0.2.5

Ask `지식팩: 가상개념` or `단어: 미등록가상표제어`, then open **학습**. The learning observer groups bounded meta diagnostics by an anonymized template, never raw chat or personal memory. Enter a public/synthetic example and an unverified expectation, inspect privacy masking and registered coverage/conflicts, explicitly approve the preview, then separately select and consent to a single JSON or Markdown export. Approved drafts are session-only; a file download is the only new persistent copy. Old raw proposals remain viewable/deletable under Growth and are not bulk exported. No automatic learning, code changes, source verification, GitHub submission or network calls. See [contract](docs/LEARNING_INTELLIGENCE.md) and [verification](docs/PR_V025.md).

`npm run benchmark:learning -- --out /tmp/learning-report.json` checks a fixed 40-case developer-authored dataset; `npm test` includes the gate.

## Collaborative Knowledge Governance / v0.2.6

The offline **협업** lab and CLI validate sealed contribution JSON, exact local dependency versions, source declarations, typed tests, duplicate/conflicting targets, and declared review history. They never install contributed data or execute submitted code. Two distinct declared human approvals produce only `review-ready`, not identity verification or merge permission. Review the exact repository diff with authenticated maintainers. See [governance policy](docs/GOVERNANCE.md), [synthetic example](governance/examples/benchmark-contribution.json), and [PR verification](docs/PR_V026.md). After reviewed source changes: `npm run build`, `npm run manifest:write`, `npm test`, `npm run test:evaluation`, `npm run check`.

## Hypothesis & Concept Composition / v0.3.0
Open **창조** to select two public concepts (or a bounded set), a typed relation, date and structured purpose. LOGOS proposes unverified classification transfers from replay-verified shared classes and source relationships. It filters registered duplicate relations, marks explicit opposition/conflicts, shows counterexamples and differences, and audits the complete bounded search. Hypotheses are never facts or physical experimental results. All review decisions are session-only; an individually reviewed hypothesis can be exported with separate consent. A public learning-draft handoff is optional, with separate approval and governance review. No automatic promotion or code/GitHub changes. See [contract](docs/CREATIVITY_INTELLIGENCE.md), [verification](docs/PR_V030.md), and `npm run benchmark:creativity`.

## Planning, Simulation & Experiment Lab / v0.3.1
Open **실험** for a bounded declarative model: typed units, exact rational AST expressions, premise/result constraints, dependency-ordered plan, seeded repetitions and a threshold goal. The two illustrative presets (constant-speed motion and ideal steady one-dimensional conduction) are assumptions, not experimental evidence. The lab shows simulated rows, a separate user-reported observation series, and exact residuals. No input means `simulation_only`; reported observations remain unverified and are excluded from export by default. A currently reviewed public classification hypothesis can be sent from **창조** into a documentary verification plan, without inventing a numerical bridge. No LLM, executable formulas, network, persistent experiment data or automatic public knowledge registration. See [contract](docs/EXPERIMENT_INTELLIGENCE.md), [PR verification](docs/PR_V031.md), and `npm run benchmark:experiment`.

## Scalability & Performance / v0.3.2
Open **성능** to run isolated synthetic 1,000/10,000-proposition proofs with exact replay, cancellation and session-only report export. The Node benchmark (`npm run benchmark:scale`) tests 10,000 and 100,000 propositions. Public pack limits and proof budgets remain unchanged. Lazy reverse/substring indexes, bounded bundled-catalog caching and canonical digest improvements preserve old semantics. See [contract](docs/SCALABILITY_PERFORMANCE.md) and [PR notes](docs/PR_V032.md).

### Interactive intelligence (v0.3.4 candidate)

Read the [interaction contract](docs/INTERACTION_INTELLIGENCE.md). Try `100을 환산해줘`, `길이 단위 환산을 공부하고 싶어`, or an audited public query followed by `좀 더 쉽게 설명해줘`. The new Interaction Lab is isolated from actual conversation and storage. Run `npm run benchmark:interaction` for the scoped evaluation.

### Integrated research intelligence (v0.4.0 candidate)

The Research Lab orchestrates bounded public classification proofs, comparisons, hypothesis review, exact arithmetic and conditional model replay. Results and exports remain research-review-only. See [the research contract](docs/INTEGRATED_RESEARCH_INTELLIGENCE.md). This draft is not a verified release.

### Research explanation (v0.4.1 candidate)

In **연구**, the read-only **판단 근거 설명** panel separates local evidence, withheld conclusions, input/scope limitations and conditional models. It changes neither report contents nor export authority. See [the development plan and acceptance contract](docs/RESEARCH_EXPLANATION.md).

### Research scope comparison (v0.4.2 candidate)

The Research Lab can compare one registered classification question at two UTC dates or pack selections. The two locally audited proofs stay separate. Missing data is not refutation and a change in local judgment is not proof of a real-world change. See [the scope comparison contract](docs/RESEARCH_SCOPE_COMPARISON.md).

### Registered evidence comparison (v0.4.3 candidate)

For comparable locally audited scopes, the Research Lab distinguishes matching, side-only, and revised registered source records by stable ID and record digest. See [the registered evidence contract](docs/RESEARCH_EVIDENCE_DELTA.md).

### Applied knowledge packs (v0.4.4 candidate)

Research scope comparison shows requested selection separately from packs with active registered concepts, excluded packs, and selected packs without active concepts. This is catalog coverage, not proof evidence or external validation. See [the scope comparison contract](docs/RESEARCH_SCOPE_COMPARISON.md).

### Concept lookup diagnostics (v0.4.5 candidate)

For unresolved explicit knowledge-pack classifications in the scope comparison, the Research Lab separates absent registered names, names unavailable in the selected scope, and ambiguous aliases. No classification verdict is inferred from these lookup results.

### Scope comparison summary (v0.4.6 candidate)

Save the current comparison as a separate local JSON summary for later review, without storing the original question or changing the ordinary research export. A summary is not a replayable or independently verified proof.

### Typed operand guidance (v0.4.7 candidate)

The explicit knowledge-pack scope comparison explains when a resolved subject or object has the wrong kind for its relation, without turning a type error into a judgment.
