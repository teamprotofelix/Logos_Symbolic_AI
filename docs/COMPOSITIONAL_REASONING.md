# Compositional Reasoning & Query Planning / v0.2.0 candidate

PR #7 adds a deterministic, bounded, read-only question planner and typed DAG executor. It does not add a language model, tool calls, autonomous learning, a new knowledge pack, or general Korean parsing. A verified judgment is relative to registered premises, not external truth. A verified memory calculation is arithmetic on user reports, not certification of events.

## User entry points and grammar

- Chat: `고래와 참새는 둘 다 척추동물인가?` produces two independent `prove` steps plus `compose/and`. `정사각형과 직사각형은 모두 다각형인가?` works without example-specific rules. The full-string grammar is 2–4 single-token aliases separated by `와/과` plus whitespace, topic suffix `은/는`, `둘 다` (exactly two) or `모두`, object alias followed by `인가(요)`, `이니`, or `맞아`, then `?` or `？`. Aliases permit letters, digits, `_`, `.`, `-`; no free-text clause dropping. Unknown or ambiguous aliases, unsupported OR wording, negation scope, conditionals, quotations, pronouns and indirect speech are withheld rather than inferred. OR/NOT are available in typed plans, not a general natural-language parser. Do not interpret lack of evidence as false.
- Chat structured command: `복합 질의: ` followed by a JSON object of the schema below, within the existing 1,200-character chat limit. Malformed explicit plans cannot fall back to automatic learning proposals. Existing explicit semantic/morphology/NLG and episodic commands retain precedence; the single-proof and general arithmetic paths remain separate.
- Query Plan Lab: 사고 관측실 → 질문 계획. Select an example or type the exact natural question / structured command. Select dataset/scope/time if appropriate; validate, run, replay. Full typed plan and result are inspectable in a textual dependency listing and details disclosure, not a canvas-only visualization. Changing inputs invalidates prior results. Sandbox uses existing isolated synthetic knowledge; public chat never switches to it. For personal plans use the explicit memory chooser; two selected active revisions become an editable typed plan. Opening the lab does not retrieve personal records; click the memory refresh button to do so.
- `왜?` / `근거 보여줘` on the last composite result replays the plan if the context remains fresh. Other topics use existing behavior. Failed/stale replay is withheld. New chat resets the lab and session references; explicit approved records are preserved.

## API and schema 1.0

Modules: `plan-schema.js`, `query-plan.js`, `operators.js`, `executor.js`, `composition.js`, `quantities.js`, `plan-verification.js`. `queryPlanSchemaVersion=1.0`, planner `bounded-ko-v020.1`, operators `operators-v020.1`; existing EventRecord and Proof schemas are unchanged.

```js
import {createPlanResources,planQuery,validateQueryPlan} from './src/reasoning/query-plan.js';
import {executeQueryPlan} from './src/reasoning/executor.js';
import {replayQueryPlan} from './src/reasoning/plan-verification.js';
const resources=createPlanResources({referenceInstant:'2026-12-09T00:00:00.000Z',timeZone:'Asia/Seoul'});
const p=planQuery('고래와 참새는 둘 다 척추동물인가?',resources);
if(p.ok){const report=executeQueryPlan(p.plan,resources);if(report.ok)console.log(replayQueryPlan(report,resources));}
```

All APIs are synchronous. `planQuery(raw,resources,budget={})` returns `{ok,plan,order}` or `{ok:false,error}`. `validateQueryPlan(plan,resources)` regenerates the canonical plan and returns a validated plan/order and ephemeral view, or error/stale. `executeQueryPlan(plan,resources)` takes limits already embedded in the plan, not a separate mutable budget. `replayQueryPlan(report,resources)` returns `{ok,status,reason?,usage?,elapsedMs?}`. Application-owned resources are trusted injected objects: snapshot, time, clock, knowledge entries, optional session and fresh read callback. Use `episodePlanResources(engine.episodes)` for real memory. Plan JSON cannot supply a resource, session, dataset, code, or arbitrary field. Direct JS caller must supply trusted resources, not adversarial proxies/functions. Default direct resource instant is fixed at 2000-01-01 for deterministic tests; UI uses the current injected instant.

Typed input example (prefix `복합 질의: ` when using text):

```json
{"steps":[{"id":"a","operator":"calculate","mode":"add","inputs":[{"literal":{"value":"1","unitId":"m"}},{"literal":{"value":"50","unitId":"cm"}}]},{"id":"b","operator":"compare","mode":"eq","inputs":[{"stepId":"a","outputPort":"value"},{"literal":{"value":"150","unitId":"cm"}}]}],"outputIds":["a","b"]}
```

Each step has `id/operator/mode/inputs`; optional source spans are reserved for the natural planner. Inputs are exactly `{literal: ...}` or `{stepId,outputPort:"value"}`. IDs are unique; all steps must be reachable from requested outputs. Canonical step array sorts IDs; DFS follows declared output/port order for deterministic topological execution. Reject cycles, missing/self refs, duplicate refs, unknown keys/modes/ports, wrong type, excess bounds, non-JSON objects, unsafe keys and duplicated JSON keys. All operations share one pinned context, so no per-step scope/time overrides. Typed structural lists can combine independently scoped *kinds* of results within the one context but never promote reports or descriptions to logical evidence. No arbitrary field traversal or extraction from a description.

| Operator/mode | Inputs | Output type |
|---|---|---|
| lookup/entry | one registered ID, title or unique alias literal | knowledge (curated description, not proof) |
| event-query/records | `{id?,text?,interval?:{start,end},limit?}` ISO UTC instants, max 50 | events (eligible local reports, minimal IDs/revisions and time) |
| event-query/books | `{id,revision}` explicit active record | quantity (book count with exact source span) |
| prove/judgment | `{subject,object,predicateId,polarity?}` aliases or IDs, positive default | judgment with PR #6 proof and replay |
| calculate/add,sub,mul,div,remainder | two quantity literals/quantity refs | quantity |
| compare/lt,le,eq,ne,ge,gt | two compatible quantity literals/refs | comparison (separate from proposition judgment) |
| compose/and,or,not | 2–6 judgments, NOT exactly one | judgment and witnesses |
| compose/list | 1–6 refs of any type | list of step references with status/completeness |

A QueryPlan includes sourceText (null for typed input), recognizedIntent, canonical steps, outputIds, context, budget, fingerprint. Context pins dataset/snapshotId/knowledgeVersion/ruleVersion/archiveVersion/operatorVersion/scope/at/referenceInstant/timeZone and, only for personal plans, sessionId and memory version/digest. `ExecutionReport` schema 1.0 includes plan, contextFingerprint, ordered stepResults, outputIds, aggregateStatus (null for heterogeneous/quantity/multiple outputs), complete, verified, answerScope, unresolved, conflictDependent, skipped, failed, usage, fingerprint, elapsedMs. Each step reports type, operator/mode, dependencyIds, typedValue, status, executionState, complete/verified, evidenceRefs, proof, unresolved, conflictDependent, per-step usage. `complete` means all required computations and validations ran, not that evidence exists. `available` is a nonlogical result. `answerScope=partial` permits only independent verified subresults, not final certainty. Unknown caused by incomplete operations is not a completed open-world judgment.

## Four-state logic

S=supported (1,0); R=refuted (0,1); U=unknown (0,0); C=conflict (1,1). Bits are evidence existence, not probabilities. AND=(all t, any f); OR=(any t, all f); NOT swaps bits. Matrix row/column order S,R,U,C:

| | S | R | U | C |
|---|---|---|---|---|
| AND S | S | R | U | C |
| AND R | R | R | R | R |
| AND U | U | R | U | R |
| AND C | C | R | R | C |
| OR S | S | S | S | S |
| OR R | S | R | U | C |
| OR U | S | U | U | S |
| OR C | S | C | S | C |

NOT: R,S,U,C. Preserve absolute proof polarity, actual premise/evidence/root IDs, both sides of conflicts and conflict-dependent provenance. `compose/list` has no truth value. Any incomplete essential dependency skips dependent judgments; independent results survive. Even if a complete composition has S/R, report all unknown/conflict inputs and conflict dependencies; do not mark them as confident chat answers. No explosion from unrelated conflicts.

## Quantities

`{value,unitId}` where value is a safe integer JSON number or a strict decimal string with <=9 fractional digits, no exponent/whitespace/implicit coercion. Absolute value <=10^12; reduced rational numerator/denominator <=10^30. Internal exact BigInt rational represented as JSON decimal strings `numerator`, `denominator`, `value`, `unitId`, `dimensionId`, `exact:true`. Terminating decimal up to 12 fractional digits, otherwise reduced fraction (e.g. `1/3`). `0.1+0.2=0.3` exactly. Count kinds (`권`,`개`,`명`) are distinct, nonnegative integer only. Units: mm/cm/m/km, g/kg, s/min/h, `1` dimensionless. Add/sub and comparisons require identical dimensions; add/sub use left unit. Multiplication only if one operand dimensionless; division by dimensionless retains left unit, same-dimension ratio is dimensionless. `remainder` only integer dimensionless values, reuses existing arithmetic parser `%` (not percent). Reject zero division, incompatible dimensions, overflow, nonfinite/negative counts, unknown units, temperature, currency and compound dimensions. Explicit literals are user inputs, not extracted knowledge. Calculation/comparison lineage includes actual operands and upstream evidence; comparison exact, not tolerance-based. No arbitrary precision guarantee beyond bounds.

## Memory and provenance

Read-only fresh EpisodeStore view. Any read error refuses cached data. Only active, locally approved occurrence-eligible reports, exact selected ID/revision, never imported, deleted or ambiguous. The narrow book-count grammar requires existing resolved semantic frame with explicit quantity role and source offset: `나는/저는 어제/오늘 책을 두 권 읽었어.` (positive 1–999999 Arabic integer or 한…열, verb endings 읽었어/읽었어요/읽었습니다/읽었다, optional final period). The existing semantic analyzer sometimes does not resolve a syntactically accepted form; those cases are withheld. `책 두 권을 읽었어` is a partial analysis in the base implementation; no heuristic override. No zero if no match, no implicit total from truncated results. Two distinct approved local reports with nonoverlapping resolved time intervals are required for a memory sum; duplicate IDs or lineage / possible overlapping events are rejected. Each memory evidence includes record ID, revision, source turn, original reference time, interval, origin and quantity source span. Missing quantities produce a partial result, not zero. Typed literal amounts remain explicitly user-provided. Personal data cannot become public propositions or be queried in sandbox.

The same validated memory version/digest is rechecked before display; changed records or sessions produce stale. No memory writes or new storage keys. No full snapshot or raw episode text in the plan report (explicit input and quantity spans may contain user text); existing conversation export includes visible text, not the new plan/report payload. A previously visible conversation / user-exported copy is not retroactively deleted. No new automatic export, logging, learning proposal, or network path. Explicit approval flows are separate.

## Budgets and replay

Defaults/hard ceilings: 12 steps, DAG depth 6, fan-in/out 6, 4 prove calls, 4 event calls, 50 records per list, 32 KiB plan, 512 KiB report, 2,000 proof nodes / 8,000 attempts including replay and its search, 500ms cooperative execution/replay target. A smaller budget can be passed at planning. Per proof phase <=500 nodes, 2,000 attempts, depth 8, 150ms, and at most one third of remaining joint node/attempt budget. Count search, DAG replay and replay search separately; failed replay lacking counters conservatively reserves both allocated phases. Validation/normalization, final report building and time checks are bounded; synchronous JS is not hard preempted. Planning is separately structurally bounded. Time can vary by platform, and a clock can be injected in tests.

Revalidation recomputes plan from source or canonical typed plan, checks fingerprint and exact context. Replay independently re-executes every step (each proof is generated and PR #6 replayed), compares full canonical result including proof DAG, witnesses, operands and evidence lineage, excluding only measured elapsed time. A changed memory/snapshot context returns stale; incomplete result cannot be replay-verified. Fingerprints are deterministic integrity checks, not signatures. Personal history is not snapshotted for replay. Tamper with report values, evidence or proof then recompute fingerprint: canonical execution still rejects it.

## Verification, limitations and rollback

`npm test`, `npm run build`, `npm run check`, `npm run benchmark:reasoning -- /path/to/base`, `npm run benchmark:compositional -- /path/to/base`. The 106-case manifest contains developer-authored expected values and explicit categories, not third-party annotation. Existing 76-case oracle retained. The benchmark outputs machine-readable timing, usage, fixture results and denominators. Browser gate preserves all legacy tests and adds new lab/chat/actual consent paths; local page navigation blocked in this environment, remote Node/Chromium and independent review required. See `PR_V020.md`.

PR #8 may consume the versioned report and fixture contract; timing is measured, not confidence. No automatic evaluation dashboard or general planner. Existing v0.1.9 storage schema and old commands remain unchanged. Roll back via the exact prior reviewed tree, keeping existing local memories; no migration needed. Old application cannot consume the new transient plan schema. No runtime dependency, CDN, API, or network; generated bundle/HTML are from the official builder with CSP inline hashes and `connect-src 'none'`.
