# LOGOS-01 Evaluation Intelligence & Benchmark

- Target milestone: v0.2.1, actual GitHub PR #9 candidate (the original roadmap called this PR #8; actual #8 was the v0.2.0 corrective PR).
- Source baseline verified through GitHub API: `teamprotofelix/Logos_Symbolic_AI`, `main` at `644e366541803e689a3aa10ba24f1f5083e504ce`.
- This is a **partial, additive PR candidate**, not a verified v0.2.1 release. The application engine, registry release string, generated bundle, and embedded HTML remain v0.2.0. The viewer is a separate offline page; the Growth tab is not integrated in this candidate. Finish that integration and release bump after actual remote validation, not by editing generated artifacts manually.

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

Open `benchmarks/dashboard.html` directly or locally served, then explicitly choose the generated `report.json`. The viewer recomputes metrics from row-level values and baseline matching, presents SHA/version/date/dataset/environment and gate status, and provides category/failure/critical/regression filters. It does not validate the authenticity of the uploaded report itself; trust only reports from the intended CI run or a controlled local measurement. No results are pre-filled. JSON export is provided by the CLI, not by reading browser state.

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

`.github/workflows/evaluation.yml` adds a separate read-only GitHub Actions workflow for pull requests, pushes to `main`, and manual runs. The PR base SHA is used for PR comparisons; main/manual runs use the pinned manifest SHA. The candidate is the actual checked-out commit (including the PR merge test commit where GitHub provides one). The base is a detached worktree. The workflow runs harness tests, actual engine benchmark/comparison, then real Chromium desktop HTTP, mobile HTTP and file:// viewer tests using the actual generated report. It uploads the report/viewer artifact, even if a benchmark gate fails and generated a report. No PR write or auto-merge permission is granted.

A nonzero exit blocks a candidate when any critical case fails, any execution error is observed, any previously passed fixed case regresses, any new wrong-certainty result appears, or a mandatory comparison is absent. A failed workflow must be reviewed before merging. Noncritical baseline failures are reported rather than hidden or silently relaxed. There is no fabricated absolute accuracy target. Existing regression and application Chromium checks are additional independent required gates. Repository administrators must configure required status checks if branch protection is desired; this candidate cannot configure repository policy.

## Security

The evaluator reads version-controlled fixtures only, validates schema/digest/size, imports fixed repository module paths and uses synthetic isolated adapters. It exports only case identifiers, bounded comparison labels, status flags, metrics and timing; raw engine responses, prompts, private records and raw exceptions are excluded. The report viewer has SHA-256 inline script/style CSP, `connect-src 'none'`, bounded local JSON selection, textContent-based rendering, no external dependency, no eval, no localStorage and no network fetch. Reports are not authenticated by the viewer. Running a candidate in CI executes candidate code as with the existing unit-test workflow: review untrusted code and do not grant secrets or write permissions.

## Local verification record (2026-12-09)

| Check | Observed outcome |
|---|---|
| GitHub main SHA, repository file list and relevant module contracts | Verified using GitHub API |
| Fixture manifest and category counts | 200 cases, 40 per category, 89 critical; digest verified |
| New harness tests | 17/17 PASS (unit/synthetic adapter tests, not actual LOGOS engine scores) |
| New JavaScript syntax | PASS (`node --check` on three new scripts and viewer inline script) |
| Viewer CSP and static safety checks | PASS in harness test |
| New Python smoke syntax | PASS (`py_compile`) |
| Full checkout | BLOCKED: `git ls-remote` failed with `Could not resolve host: github.com` |
| Existing 213 tests / full app build check on candidate / actual 200-case benchmark / timing comparison | NOT RUN locally: full checkout unavailable. The prior PR #8 results are not new candidate results. |
| Actual browser viewer test | BLOCKED before first navigation (`net::ERR_BLOCKED_BY_ADMINISTRATOR` at local HTTP). No completed Chromium checks. No policy bypass attempted. |
| Independent human review / hidden holdout | NOT RUN / not available |

Therefore this ZIP is an uploadable **evaluation subsystem candidate**, not a fully validated release. Before merging, review actual CI outputs (new evaluation workflow plus existing Node and Chromium workflows), fix any failed label or code contract without weakening safety tests, integrate the dashboard with the Growth tab and regenerate/verify official build assets for a coordinated v0.2.1 release. The exact fixture count and harness unit tests must not be presented as engine accuracy. No push, PR creation, merge or deployment has been performed for this candidate.
