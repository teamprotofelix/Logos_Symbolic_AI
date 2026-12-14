# LOGOS-01 — implementation & evolution roadmap

## Vision
A publicly inspectable symbolic intelligence whose persistent public capability is the version-controlled program and knowledge corpus. An external LLM is a development tool, not the deployed inference engine. Avoid confusing contributions with gradient-based learning or claims of consciousness.

## Architecture and boundaries
Input → normalization and intent dispatch → registered module → structured result (answer, rule ID, evidence, category) → deterministic renderer. Explicit user memory is stored locally, session context holds previous topic/result, public knowledge is read-only deployed source. Unknown questions may become local proposals only with user action. No browser can write the GitHub repository without an authorized external workflow. No tokens embedded in static assets. Each public release is reproducible from the corresponding Git commit.

## Staged PR plan

| PR phase | Scope | Acceptance gates |
|---|---|---|
| Genesis (0.1) | Working chat, 3D embodiment, 30 seed concepts, 18 relations, safe arithmetic, explicit memory, growth proposals, CI | deterministic tests, unknown handling, browser smoke test, no external calls |
| PR 01 / Corpus | Split knowledge into domain modules; provenance, license, authors, validity dates, evidence IDs; schema validator | duplicate detection across modules, invalid links fail CI, source coverage tracked |
| PR 02 / Language | Korean morphology heuristics and English parser, intent slots, multi-concept queries, alias ambiguity and clarification | benchmark known/unknown inputs; no false claim from partial matching; paraphrase tests |
| PR 03 / Logic | Typed relations, transitivity whitelist, explicit negation, three-valued logic, proof trees, cycle and conflict controls | proof replay; contradictory premises return conflict; bounded steps/time |
| PR 04 / Composition | Plan-based multi-step question answering, typed intermediate results, safe math/units, templates composing facts | multi-hop tasks, refusal on missing premises, provenance for each claim |
| PR 05 / Memory | Separate session context, personal facts and public facts; local opt-in retention, deletion, export/import validation | XSS and prototype pollution checks; data isolation; no silent uploads |
| PR 06 / Growth | Reviewable proposal format, duplicate grouping, issue template, module version history, benchmark change report | no auto-execution or automatic PR merge; maintainer approval; opt-in redaction |
| PR 07 / Evaluation | Versioned benchmark corpus, negative tests, correctness and coverage metrics, latency and proof validity, regression dashboard | release gates: all critical tests pass; compare actual measured scores across versions |
| PR 08 / Scale | Lazy-load domain packs, inverted index, Web Worker for bounded inference, cache versioning, compatibility policy | load/performance tests and deterministic cross-browser checks; security review |
| PR 09 / Embodiment | More detailed original 3D geometry, facial states, accessibility, reduced-motion, optional browser TTS with explicit opt-in | no remote assets required; mobile performance; usable without WebGL or audio |
| PR 10+ / Governance | Reviewed domain experts, release tags, contributor roles, issue triage, evidence disputes, rollback | branch protection, tagged releases, reproducible test reports, verified attribution |

Phases are proposed, not actual GitHub PR numbers. A maintainer can split large phases into smaller changes. Prefer improving the engine's compositional rules to accumulating millions of brittle exact Q&A pairs.

## Evaluation plan
Build a public benchmark independent of training examples. Track in-scope answer accuracy, unknown/ambiguous rejection accuracy, rule/trace correctness, source coverage, regression count, local persistence isolation, and latency. Do not mistake increasing module or entry counts for increasing reasoning ability. Do not advertise performance before measured. Include counterexamples and holdout paraphrases; compare versions with fixed benchmark snapshots.

## Governance & threat model
The GitHub Pages runtime is static; it cannot securely hold API keys or independently authenticate users/modify repositories. Use normal GitHub contribution workflow outside runtime. All merged JS is trusted code, so enforce required reviews and least-privilege CI (read-only by default). No auto-merging generated patches. Reject prompt injection stored in proposals as instructions; treat proposals as untrusted data. Require licenses and citations for contributed data, no private user data. Preserve audit trails via Git, release tags, test artifacts. Scope high-stakes domains carefully and acknowledge unsupported questions.

## Current limitations
v0.1 supports limited, mostly single-intent Korean phrases and English concept aliases. No full natural language parsing, universal reasoning, source citation database, web access, autonomous code learning, cross-device synchronization, server-side persistence, speech synthesis, or full-body rigged 3D character. 3D is a procedural bust with orbit and state lighting. Arithmetic uses JavaScript floating point; not suitable for exact financial computation. Knowledge content is introductory seed data and needs independent source review. GitHub Pages publishing/branch protection requires repository setup. Browser storage may be cleared or unavailable. The implementation is experimental.

## Korean foundation milestone 04 (v0.1.4)
Implemented: 5,000 unique headwords with representative POS/grade, 40 initial definitions, 138 typed conversation-tag mappings, search and limited particle analysis. See [KOREAN_VOCABULARY.md](KOREAN_VOCABULARY.md). Next: full morphology and semantic coverage; a word registry alone is not language understanding.

## Korean foundation milestone 05 (v0.1.5)
Implemented a bounded morphology candidate engine, nominal particles and copula, reviewed irregular forms, and multi-eojeol auxiliary patterns. Existing chat rules keep priority; new narrow first-person dialogue fallback and inspector traces expose selected analyses. Next: sentence-level disambiguation, semantic roles and clause structure.

## Korean language PR sequence

The language implementation PRs use the following sequence. The broader phases above describe project goals.

| PR | Deliverable | Integration |
|---|---|---|
| #1 · v0.1.4 | Korean Vocabulary 5K | Reviewed headwords and representative parts of speech |
| #2 · v0.1.5 | Korean Morphology Intelligence | Candidate conjugations, particles and auxiliary groups |
| #3 · v0.1.6 | [Korean Semantic Intelligence](KOREAN_SEMANTICS.md) | Versioned clauses, predicate frames, role evidence and event status |
| #4 · v0.1.7 | [Natural Language Generation](KOREAN_NLG.md) | Compose Korean text from the frame, with reviewed particle, tense, speech level, omission and question rules |
| #5 | Episodic Memory & Context | Add opt-in event storage, scope, temporal anchors and referent resolution with provenance |
| #6 · v0.1.9 candidate | [Typed Knowledge & Symbolic Reasoning I](SYMBOLIC_REASONING.md) | Typed propositions, open-world proof, replay, read-only lab |
| #7 · v0.2.0 local candidate | [Compositional Reasoning & Query Planning](COMPOSITIONAL_REASONING.md) | Typed DAG, six operators, four-state composition, exact units, read-only memory, replay and lab |

PR #4 can use resolved frame fields for realization and preserve ambiguity by asking for clarification. PR #5 needs explicit consent and separate provenance for user reports and verified facts. Before reasoning over clause links, add an independently annotated Korean evaluation set with negation, reported speech and ambiguous markers.

The v0.1.7 candidate adds bounded generation and validation. Unsupported semantics remain withheld; the planned PR #5 may call the generation API without changing provenance or silently writing memory.

## PR #5 / v0.1.8 (Episodic Memory & Context)

Implemented explicit preview and single-use approval, bounded user-reported episode records, civil-time anchors, occurrence/memo search, revision/deletion, selected backup/import, and session context with a Memory Lab. PR #5 merged on 2026-12-09 (main 324be7d9384fa25deaecf36cce44dbb0b7b6622e). Referent support is limited to explicit actor evidence and recent candidates; general resolution remains future work. See [EPISODIC_MEMORY.md](EPISODIC_MEMORY.md) and [PR_V018.md](PR_V018.md). The historical local candidate Node/build verification passed and its browser attempt was blocked; these historical results do not describe the later remote CI. PR #6 may use the read-only memory contract while keeping user reports separate from proof/public knowledge.


## PR #6 / v0.1.9 candidate (Typed Knowledge & Symbolic Reasoning I)

Implemented 18 legacy public propositions, 20 typed entities, five relation signatures, two fixed inference rules, independent positive/negative witnesses, scoped/time-bounded proof DAGs, replay and a read-only lab with synthetic counterexamples. No general causal inference, arbitrary rules, personal-fact promotion or multi-step executor. See [SYMBOLIC_REASONING.md](SYMBOLIC_REASONING.md) and [PR_V019.md](PR_V019.md). The local candidate remains unmerged; browser and independent review gates remain open.

PR #7 may consume `prove` and `replayProof` with their snapshot, scope, point-in-time, provenance, completeness and budget fields. Consume memory through its read-only query/view API only, with explicit user-report labeling and fresh successful reads. Never use an occurrence candidate as external evidence. Carry per-step budgets, uncertainty and source references forward; withhold final certainty if any required step is unresolved, incomplete, conflicting or unverified. The planner and executor are future work.

## PR #7 / v0.2.0 local candidate

Builds on merged PR #6 (`a64574df2d0f217bd9758e5cd28bda058d365234`). The historical v0.1.9 local report describes its then-unmerged state; this is not the current upstream state. Six typed operators, strict question grammar, shared budgets, exact-rational quantities, provenance and full replay, plus Query Plan Lab. No knowledge pack or general discourse planning. See [contract](COMPOSITIONAL_REASONING.md) and [local verification](PR_V020.md). The PR #8 evaluation stage may consume fixture IDs, expected/actual values, judgment/completeness, scope, evidence/usage and replay state; no automated evaluation dashboard yet. Remote CI and independent review remain gates.


## Actual PR #9–12 / v0.2.1 evaluation milestone

PR #9 introduced the development benchmark, #10 added CI, #11 corrected false-certainty classification and merged (`5aea6b66b4ac7b82f588dc5aa57effc19941861f`, 2026-12-09). The merged engine version remained 0.2.0. Fixed 200 development/regression cases, 89 critical, 21 harness tests, actual CI evaluation 200/200 and both app/viewer Chromium checks passed on PR #11.

Actual PR #12 candidate completes Growth integration, synchronizes version 0.2.1, shares report validation and aggregation across CLI and both offline viewers, and adds regression/Chromium gates for the integrated viewer. The fixed fixture and inference behavior remain unchanged. [Benchmark contract](BENCHMARK.md) · [candidate verification](PR_V021.md). Independent human review and a hidden holdout are not completed.

After this release passes remote CI and review, the next roadmap capability is **Knowledge Intelligence (v0.2.2)**: provenance-backed reviewed domain packs, typed propositions, source/validity/license validation, and regression evaluation. Actual GitHub PR numbers are not identical to the original roadmap phases.


## Actual PR #13 / v0.2.2 Knowledge Intelligence candidate

PR #12 merged on 2026-12-09 at `8517b1becd5c5963427aa421a058f171a4ca02b2`, completing v0.2.1 and all three Chromium gates. The PR #13 candidate adds three source-linked packs (100 concepts, 93 typed statements), review-date/rights/source validation, exact lookup and bounded search, an isolated typed proof context with four-state conclusions/replay, and inspector source cards. The legacy public graph, personal memory, existing DAG and fixed evaluation fixture remain unchanged. See [KNOWLEDGE_PACKS.md](KNOWLEDGE_PACKS.md) and [candidate verification](PR_V022.md). This is not a complete external corpus, live lookup service or independent evaluation. The next intended milestone after PR #13 validation and merge is Dialogue State & Context Intelligence (v0.2.3).

## Actual PR #14 / v0.2.3 candidate — Dialogue State & Context Intelligence

Builds on merged PR #13 (`ed89bc698847b94218d678a66045539921779a71`). Bounded session dialogue state, role references, explicit clarification, original civil-time anchors, session-only corrections, user goals and context inspector. See [contract](CONTEXT_INTELLIGENCE.md) and [candidate verification](PR_V023.md). Remote browser gate and independent review remain. Next roadmap milestone: metacognition v0.2.4.

## Actual PR #15 / v0.2.4 candidate — Metacognition & Verification

PR #14 merged on 2026-12-10 at `dbebfe6adb0f852e6d0a977f1ea0f0bac6bff3e2`, including the stale-correction-authority fix and all remote gates. PR #15 adds bounded candidate-response auditing, proof/plan replay, source and claim matching, generation and analysis checks, diagnostic/withholding policy, inspector, fixed fault-injection suite and two disposition metrics in the existing evaluation UI. See [contract](METACOGNITION.md) and [candidate verification](PR_V024.md). Independent external fact checking, general semantic entailment, independent evaluation and remote CI are not complete. After validation and merge, the next capability is Learning Intelligence (v0.2.5).


## Actual PR #16 / v0.2.5 candidate — Learning Proposal Intelligence

PR #15 merged at `4ff14a2bd945db7a04a58627c5e1f4d8b6870c66` on 2026-12-10 after the clarification-contract P1 fix and three successful remote CI workflows. PR #16 adds a final-audit diagnostic observer, bounded anonymous session groups, explicit public example review and redaction, registered coverage/contradiction and duplicate checks, one-use preview approval, and selected JSON/Markdown contribution exports. No auto-write to knowledge, memory, code or GitHub. See [contract](LEARNING_INTELLIGENCE.md) and [candidate verification](PR_V025.md). Remote Chromium and independent review remain. Next intended milestone: Collaborative Knowledge Governance (v0.2.6).

## Actual PR #17 / v0.2.6 candidate — Collaborative Knowledge Governance

PR #16 merged at `074b74082c719ace17ddf653dec6266c53eef714` on 2026-12-10. PR #17 adds bounded offline contribution review, digest-bound revisions and declared decisions, typed tests and pack/portfolio conflicts, governance lab and CLI, exact-byte release inventory and repository templates/policy. No authenticated approval or automatic application. See [governance](GOVERNANCE.md) and [candidate verification](PR_V026.md). Next intended milestone: Hypothesis & Concept Composition (v0.3.0).

## Actual PR #18 / v0.3.0 candidate — Hypothesis & Concept Composition

PR #17 merged at `c839a606a6590c8630ee85f90601499c82a5f540`. PR #18 introduces typed public-pack classification composition, bounded deterministic analogy search, source/opposition proof replay, local novelty and session-only review/export with learning/governance handoff. The current catalog only exposes classification relations; functional/physical design and measurements are not inferred. See [contract](CREATIVITY_INTELLIGENCE.md) and [verification](PR_V030.md). Next: Planning, Simulation & Experiment Lab (v0.3.1).

## Actual PR #19 / v0.3.1 candidate — Planning, Simulation & Experiment Lab

PR #18 was corrected and merged at `f24121981656210a03347bf177cadc1c57d5c028`. PR #19 introduces bounded exact arithmetic, typed declarative formulas, an explicit plan DAG, seed-reproducible trials, assumption/constraint failure withholding, distinct unverified observations, and reviewed-hypothesis documentary plans. No quantitative bridge is fabricated for classification relations. See [contract](EXPERIMENT_INTELLIGENCE.md) and [verification](PR_V031.md). Next: v0.3.2 Scalability & Performance.

## Actual PR #21 / v0.3.2 — Scalability & Performance

PR #20 merged at `904e24193dee79d361c24db9d46944da520bf9bb`. This candidate adds bounded synthetic 10k/100k graph verification, reverse and substring indexes, immutable catalog caching, cooperative browser lab, reproducible benchmark and isolation tests. Next: Cross-lingual Semantic Interface (v0.3.3).

## Actual PR #23 / v0.3.3 candidate — Cross-lingual Semantic Interface

Bounded Korean/English semantic access to the same registered concept IDs, typed public/pack proofs, exact quantity plans and prior audited result. New read-only language comparison lab and explicit answer-language preference. No runtime LLM, external translation or new propositions. See [contract](MULTILINGUAL_INTELLIGENCE.md) and [candidate verification](PR_V033.md). Merge remains blocked pending complete regression and browser evidence.

## Actual PR #24 / v0.3.4 candidate — Interactive Intelligence

Bounded Korean/English dialogue-act policy, single-use clarification, explicit collaborative length-conversion workflow, public-result replay and isolated lab. See [contract](INTERACTION_INTELLIGENCE.md) and [candidate verification](PR_V034.md). Merge requires final-SHA regression and browser evidence.

## PR #25 / v0.4.0 candidate — Integrated Intelligence Research Lab

A closed typed DAG links existing public proof, catalog, hypothesis and experiment modules. Explicit research review, evidence ledger, deterministic replay, cancellation and local export. No autonomous research or write authority. Candidate validation is separate from merge approval.
