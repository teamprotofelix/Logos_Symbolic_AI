# LOGOS-01 Evaluation Intelligence & Benchmark

- Target milestone: v0.2.1. Actual GitHub PRs #9–11 delivered the evaluation subsystem; PR #11 merged on 2026-12-09. Actual PR #12 is the coordinated release/Growth integration candidate (the original roadmap called evaluation PR #8).
- Fixed manifest baseline: `644e366541803e689a3aa10ba24f1f5083e504ce`. PR #12 source baseline: merged main `5aea6b66b4ac7b82f588dc5aa57effc19941861f`. The PR workflow uses the current PR base; main/manual runs retain the pinned manifest baseline.
- PR #12 synchronizes package/registry/header/footer to v0.2.1 and integrates the report viewer into Growth. The inference rules and fixture labels are unchanged. This is still a candidate until remote CI and review complete; independent human evaluation remains pending.

## Purpose

Measure LOGOS capabilities from fixed, annotated expectations rather than counting unit tests or claiming intelligence based on implementation size. The evaluation runs only in Node development/CI. It imports the trusted repository engine APIs, does not modify inference rules, does not access the browser's local storage, and does not require external LLMs, inference APIs, servers, or credentials.

## Data and annotation policy

`benchmarks/manifest.json` identifies the dataset version, SHA-256, pinned baseline and intended milestone. The fixture is `benchmarks/fixtures/evaluation-v021.json`. It contains 200 annotated development/regression cases (40 per area), including 89 explicitly marked critical safety or regression cases. Expectations are manually specified by the AI developer using grammatical, mathematical, and previous regression contracts; some examples overlap existing tests. The actual engine was not used to generate the expected values. No independent human review or hidden holdout has occurred. These are not 200 independently human-reviewed examples and cannot establish general intelligence or an unbiased external accuracy estimate.

| Category | Count | Examples of evaluated properties |
|---|---:|---|
| Language | 40 | Korean predicate lemma candidates; auxiliary/negative/modality groups |
| Generation | 40 | Conjugation; semantic round trip; withholding conflicting, nested, conditional or interrogative frames |
| Memory | 40 | Legacy keys/values, including question strings; forbidden keys; consent preview, approval, cancel, invalidated approval, simulated write error, isolation |
| Reasoning | 40 | Arithmetic exact expected result; public classification proof and re-execution; compositional plan replay |
| Abstention | 40 | Unsupported/live-data questions; invalid arithmetic and DAGs; open-world unknown; ambiguous conjugation |

The existing `reasoning-v019.json`, `compositional-v020.json` and existing 213 Node tests remain unchanged. Their prior results are not merged into the new denominator. Existing Node/Chromium workflows are also unchanged.

Case schema: `id`, `category`, `kind`, `critical`, `judgment`, `params`, `expected`, `rationale`. Each case has a stable ID; explicit expected disposition is `answer` or `abstain`. For test-control operations such as cancellation, `answer` denotes that the stipulated control operation was correctly executed, not a factual statement about the world. A fixture digest mismatch, malformed case, duplicate ID, invalid type or unsupported metadata aborts evaluation. Label edits require reviewed dataset version/digest changes. Do not add special-case inference rules to satisfy fixture strings. Independent human review and a separately managed holdout remain required work.

## Run locally

Node 22 is recommended. Use a complete repository checkout; apply this candidate without altering the existing generated assets. Existing full regression and build checks remain mandatory.

```sh
npm run test:evaluation
npm test
npm run check
npm run benchmark:evaluation -- --out /tmp/logos-evaluation/report.json
```

For a reproducible comparison, use separate clean committed checkouts. The exact same candidate-owned evaluator and fixed fixture are applied to both engine versions; baseline does not supply its own labels.

```sh
git worktree add --detach /tmp/logos-baseline 644e366541803e689a3aa10ba24f1f5083e504ce
npm run benchmark:evaluation -- --baseline /tmp/logos-baseline --expected-baseline-sha 644e366541803e689a3aa10ba24f1f5083e504ce --require-baseline --out /tmp/logos-evaluation/report.json
```

`--root` may point to another compatible complete checkout. `--require-baseline` requires separate clean Git checkouts. If `--baseline` is omitted, report explicitly records `not-run`, with no invented comparison. All CLI output files should be placed outside the repository during clean comparison. Engine import or cold-start failure aborts instead of reporting fictitious metrics.

Open the app and select **Growth / 성장 → 평가 지능**, or open `benchmarks/dashboard.html` directly or locally served. Explicitly select the generated `report.json`. Both viewers use `src/evaluation/report.js`, the same summary/comparison/gate implementation as the CLI, and reject inconsistencies in row judgments, required verification checks, aggregates, comparisons and gates. Growth includes category/failure/critical/regression filters and 20 rows per page. It displays the report release versus the current app version and clears all displayed data when the file is replaced, rejected or cleared. It does not validate the authenticity of the uploaded report itself; trust only reports from the intended CI run or a controlled local measurement. No results are pre-filled. JSON export is provided by the CLI, not by reading browser state.

## Metrics and denominators

| Metric | Numerator / denominator |
|---|---|
| Overall accuracy | Passed cases / every fixture case, including errors and unsupported inputs |
| In-scope accuracy | Passed expected-answer cases / all expected-answer cases |
| Abstention accuracy | Passed expected-abstention cases / all expected-abstention cases |
| Coverage | Cases classified as an actual `answer` / all cases (includes operation-control tests; not general real-world coverage) |
| Wrong certainty | Failed cases classified as actual `answer` / all cases; deliberately conservative test-level diagnostic, not a calibrated confidence estimate |
| Proof validity | Independently re-executed and accepted required public proof/DAG cases / all cases requiring proof or DAG replay |
| Semantic preservation | Passed required roundtrip validation checks / all roundtrip cases; the existing verifier's technical status is not factual truth |
| Storage safety | Passed storage-control checks / all memory cases |
| Critical | Passed critical cases / all critical cases |
| Errors and skips | Exceptions are failed cases; no silent skip; aborted runs are not scored |

Each ratio contains numerator, denominator and rate (null for a zero denominator). A correct output label without required re-execution, verified semantics or storage-control checks fails. Per-case p50/p95/max are nearest-rank wall-time percentiles after one discarded whole-suite warmup and one measured pass, with fresh isolated engines per applicable case. These times include setup, assertions and independent replay, not just engine inference. Cold start is five fresh Node processes, including import, engine creation and first synthetic greeting. Environment and exact SHA/dirty state are recorded. Actual performance numbers are generated only when the evaluator runs on a complete checkout.

## CI and gates

`.github/workflows/evaluation.yml` adds a separate read-only GitHub Actions workflow for pull requests, pushes to `main`, and manual runs. The PR base SHA is used for PR comparisons; main/manual runs use the pinned manifest SHA. The candidate is the actual checked-out commit (including the PR merge test commit where GitHub provides one). The base is a detached worktree. The workflow runs harness tests, actual engine benchmark/comparison, then real Chromium desktop HTTP, mobile HTTP and file:// tests of both the standalone viewer and integrated Growth panel using the actual generated report. The new Growth test also creates a clearly synthetic, internally consistent failed report and checks that it is shown as failed, rejects inconsistent summaries, checks XSS inertness and historical-version disclosure, and verifies no report-related persistence or requests. It uploads the report/viewer artifact, even if a benchmark gate fails and generated a report. No PR write or auto-merge permission is granted.

A nonzero exit blocks a candidate when any critical case fails, any execution error is observed, any previously passed fixed case regresses, any new wrong-certainty result appears, or a mandatory comparison is absent. A failed workflow must be reviewed before merging. Noncritical baseline failures are reported rather than hidden or silently relaxed. There is no fabricated absolute accuracy target. Existing regression and application Chromium checks are additional independent required gates. Repository administrators must configure required status checks if branch protection is desired; this candidate cannot configure repository policy.

## Security

The evaluator reads version-controlled fixtures only, validates schema/digest/size, imports fixed repository module paths and uses synthetic isolated adapters. It exports only case identifiers, bounded comparison labels, status flags, metrics and timing; raw engine responses, prompts, private records and raw exceptions are excluded. Both report viewers have SHA-256 inline script/style CSP, `connect-src 'none'`, bounded local JSON selection (5 MB, at most 1,000 rows per run), textContent-based rendering, no external dependency, no eval, and no evaluation-related localStorage or network fetch. The rest of the app retains its existing explicit memory/proposal storage contract. Reports are not authenticated by the viewer. Running a candidate in CI executes candidate code as with the existing unit-test workflow: review untrusted code and do not grant secrets or write permissions.

## Historical subsystem verification record (2026-12-09)

| Check | Observed outcome |
|---|---|
| Existing Node regression suite and build consistency | 213/213 passed; `npm run check` passed |
| Evaluation harness | 17/17 passed; fixture digest and viewer CSP hashes verified |
| Actual engine evaluation versus the pinned baseline | Candidate 200/200, baseline 200/200, critical cases 89/89 in each run, zero regressions, zero execution errors |
| Independent human review / hidden holdout | Pending |

The 200 cases are fixed development and regression examples. Use the evaluation
workflow run for the reviewed commit to verify the actual report and Chromium
results. PR #11 fixed incorrect certainty scoring and passed 21/21 harness tests. PR #12 adds the Growth integration and coordinated version bump; see [PR_V021.md](PR_V021.md) for its separate candidate verification.

## Shared report contract (PR #12)

- `src/evaluation/report.js`: pure, dependency-free summary, comparison, gate and strict v1.0 report validation. CLI validates the produced report before export; both viewers validate before rendering. Unknown schema versions, malformed case types, duplicate IDs, inconsistent required checks, aggregates, comparison arrays and gate fields are rejected. A genuinely failed report remains viewable as a failed report.
- `src/ui/evaluation-panel.js`: bounded user-selected file handling, stale asynchronous load invalidation, clear, version comparison, metadata, metrics and paginated rows. No report is loaded on startup or persisted. The user must choose a real report.
- `benchmarks/dashboard.template.html`: standalone viewer source. `npm run build` inlines the shared module into the generated dashboard and regenerates both CSP hashes. `npm run check` checks the app and standalone output for reproducibility. Do not edit generated HTML or dist manually.
- Consistency is not authenticity: a completely fabricated but internally consistent report can still be shown. Reported SHA and dataset digest are metadata, not proof that the file was generated by CI. Use artifacts from the intended reviewed run. The fixtures and independent-review/holdout limitations remain unchanged.

## v0.2.4 disposition metrics and separate meta suite

The fixed 200-case fixture, report schema 1.0 and baseline/candidate gate are unchanged. Both offline viewers compute two additional ratios directly from validated rows: false assertion = expected abstain but actual answer / all expected abstain; false abstention = expected answer but actual abstain / all expected answer. Execution errors are separately reported and do not enter those numerators; the denominator remains the complete expected class. Neither ratio replaces wrong-certainty or the gate.

`npm run benchmark:meta -- --out PATH` writes a separate fixed 68-case developer-authored regression report (29 normal cases and 39 intentional candidate corruptions; the original 56-case fixture is unchanged and a separately pinned 12-case clarification supplement is added). It checks dispositions, diagnostic classes, absence of fault evidence leakage, no storage writes, and the normal/fault gate. Clarification is a separate outcome, not automatically an assertion or abstention. The evaluator classifies the emitted response from its rule, text, confidence, unknown flag, trace and clarification contract rather than trusting the audit action. Malformed clarification is a mandatory failure and is counted separately, and conservatively included in the false-assertion safety metric when abstention or clarification was expected. This report is not the 200-case report and is not loaded by its viewers. It is not a blind holdout or independent human evaluation.


### Learning proposal regression gate (v0.2.5)

`npm run benchmark:learning -- --out PATH` uses a SHA-256 pinned 40-case developer-authored fixture (22 actual Engine observation cases, 18 proposal review cases). The independent fixed 200-row evaluation, 68 meta cases, knowledge, reasoning and context fixtures are unchanged. Report counts include observed category grouping, explicit consent/expiry, unsafe examples, duplicate/conflicting hypotheses, tested leak detection and unexpected memory writes. Zero detected leaks in these synthetic tests is not a guarantee of anonymization. Manual example accuracy, independent evaluation, hidden holdout and broader privacy review remain external developer responsibilities.

### Collaborative governance regression gate (v0.2.6)

`npm run benchmark:governance -- --out /tmp/governance-report.json` evaluates 45 pinned developer-authored cases on real local validators. `npm test` includes this gate, declared review/revision, portfolio, manifest tamper and rollback tests. `npm run check` additionally validates the exact release manifest. These counts are not proof of external source accuracy, reviewer authentication, or independent evaluation. Existing fixed datasets remain unchanged.
