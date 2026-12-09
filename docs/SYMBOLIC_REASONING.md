# LOGOS-01 v0.1.9 — Typed Knowledge & Symbolic Reasoning I

## Scope and data model

The runtime uses reviewed, fixed code and a read-only snapshot; it has no network, arbitrary executable rule language, user knowledge promotion, new storage keys or multi-step planner. Public data is the original 18 directed class edges represented once in `src/data/reasoning-knowledge.js`: 20 class entities, 18 propositions, 18 evidence rows, five relation signatures and two fixed rules. `facts` is generated from the same pairs; legacy `pathBetween` retains its identity-path behavior for compatibility, but the proof engine does not infer reflexivity. Knowledge description `related` links are not propositions. All 18 evidence rows point to the actual baseline `src/modules/logic.js`, fact index and SHA; external sources/review remain unverified. The separate synthetic lab (7 entities, 13 propositions) is not public or personal knowledge.

| Record | Contract |
|---|---|
| Entity | ID, label, aliases, class/individual kind, provenance, evidence IDs |
| RelationType | ID, binary arity, domain/range kinds, directed, inverseOf, transitive metadata |
| Proposition | ID, schema 1.0, ordered typedArguments, predicateId, positive/negative polarity, contextId/scope, validInterval, provenance, evidenceIds, registered status |
| Evidence | ID, kind, sourceRef/version, locator, retrievedAt, license, excerptOrDigest, reviewStatus |
| Rule | ID, version, symbolic premises/conclusion, constraints; fixed whitelist, no code or user expressions |
| Snapshot | schemaVersion, knowledgeVersion, ruleVersion, entities, relationTypes, propositions, evidence, rules; canonical SHA-256 snapshotId |
| Query | predicateId, two ordered entity IDs, polarity, contextId, scope, at (null or safe integer timestamp) |
| Result | query, status, positiveProof/negativeProof, conflictDependent, completeness, budgets, unresolved and snapshot/version IDs |

`validateSnapshot(raw)` returns `{ok:true,snapshot}` or `{ok:false,error}`. Inputs are defensively copied, sorted by ID, canonicalized and deeply frozen; private indexes use Map/WeakMap. IDs, binary type signatures, reciprocal inverse metadata, evidence references, rule version/definitions and public provenance are checked. Aliases normalize NFKC, case and whitespace; `resolveEntity(alias,snapshot)` returns one resolved entity or unknown/candidate IDs, never guesses. Snapshot IDs hash canonical JSON, not a digital signature or evidence of authenticity. Only bundled public/synthetic snapshots are available in production UI. A new contributor-supplied snapshot is not independently trusted just because it passes validation.

## Inference and proof semantics

For the requested polarity, `supported` means its witness exists and the opposite has no witness within completed search; `refuted` is the reverse; `conflict` means both; `unknown` means no witnesses or unresolved/incomplete/invalid search. `unknown` is not false. Direct explicitly registered positive and negative propositions are eligible. Only positive `is_a(A,B) + is_a(B,C) -> is_a(A,C)` and `instance_of(X,A) + is_a(A,B) -> instance_of(X,B)` are inferred; metadata alone does not add rules. No converse, contraposition, negative chaining, arbitrary transitivity, implicit exclusivity, explosion or implicit reflexivity. A direct self-proposition may be used if registered. Deterministic breadth-first traversal with sorted IDs, visited nodes and direct matching returns one witness per polarity, not all possible proofs. A conflict in a selected positive premise is retained as a conflict dependency and the UI cautions against definitive wording. No unrelated conclusions are derived from conflicts.

Context and scope must match exactly. `validInterval` is null (timeless) or `{start,end}` (safe integer timestamps, half-open `[start,end)`). `at:null` only admits timeless premises; a point admits timeless and valid interval premises. Composed intervals are intersections. Different scopes/contexts or nonoverlapping times do not mix. Interval queries are not implemented.

`prove(query,snapshot,budget={})` searches explicit negative and positive witnesses separately within a shared budget. Default depth 8, nodes 500, attempts 2,000, time 150 ms; hard caps 16/2,000/10,000/250 ms. Time is checked at bounded work steps via monotonic/wall-clock checks and a test-injectable clock. Size caps: 3,000 entities, 2,000 propositions, 4,000 evidence rows, 32 relations, 4 MB bounded snapshot input, 8 KiB query, 256 KiB proof, bounded structure/strings. Snapshot validation and canonical hashing are separately bounded, not included in search time. When either search or verification cannot complete, the adapter returns unknown and shows any candidate only as unverified. Incomplete results have explicit reason and usage counts.

Each proof side contains direct nodes referencing proposition/evidence IDs, derived nodes with fixed rule ID, bindings and parent IDs, edges, root, conclusion, actual premise/rule/evidence IDs and conflicting premise/evidence IDs. `replayProof(result,snapshot,budget)` checks bounded JSON, snapshot/rule versions, direct records, derived steps, dependency ordering and root, then independently re-searches both polarities and compares the canonical result. Replay and re-search each have bounded work/time; their counters are separate. Stale, altered, cyclic, incomplete, oversized, or mismatched proofs cannot verify. `proofVerified` is separate from Korean generation validation; a verified classification can be rendered via a validated NLG plan, otherwise a precise structural template is used. Refutation/conflict/unknown never become an unsupported affirmative sentence.

## API and usage

```js
import {publicReasoningSnapshot} from '../src/data/reasoning-knowledge.js';
import {prove,replayProof} from '../src/reasoning/proof.js';
const q={predicateId:'is_a',typedArguments:['class.whale','class.life'],
  polarity:'positive',contextId:'public',scope:'default',at:null};
const p=prove(q,publicReasoningSnapshot);
const verification=replayProof(p,publicReasoningSnapshot);
```

The public adapter `reasoningByAliases` resolves subject/object and supplies `status`, `reason`, `proof`, `proofVerified`, `replay`, `candidates`. Chat supports `고래는 생물인가?`, `고래는 동물 맞아?` (optional ASCII spaces/tabs before `맞아`, including the original compact form), `고래는 조류가 아닌가?`, `논리 질의: 고래 | is_a | 생물`, `논리 질의: 고래 | not is_a | 조류`. Unknown relation, alias collision, wrong type, unsupported compound language or missing proof does not establish a fact. No unrestricted Korean-to-logic conversion. Semantic analysis, memory consent/commands, vocabulary, math, generation and other legacy routing remain separate. `result.reasoning` accompanies legacy response/trace; explanation uses the current session result only.

The lab has independent public/synthetic selection, searchable entity labels, relation signature, polarity, scope and timestamp (synthetic only). It displays both proofs, DAG as ordered steps/edges, evidence source/version, limits, conflict warning and replay status. The synthetic graph includes A/B/C/D classes, x/y/z individuals, ambiguous alias, explicit conflicts, scoped temporal propositions and nontransitive predicates. Editing or new chat clears stale output. No dataset editor, import or persistence is available.

## Memory and next-stage contract

PR #5 storage, consent, revision, deletion, import/export, Web Locks, session fallback and existing keys are unchanged. Public inference never reads episodes, session history, key/value memory, imported backups or user reports. A user event occurrence is only an eligible user-reported query candidate, not an external fact. PR #7 should use the memory read-only query API against a successful fresh `EpisodeStore.refresh()/view()`; on error, don't use stale records. Keep record ID, revision, time, origin, scope and user-report provenance. Do not index or promote personal memory into public knowledge. Consume proof query/result, versions, source IDs, separate budgets, scope, time, verified/completed and conflict flags as above. No multi-step executor in this PR.

## Security, testing and rollback

The validator accepts bounded plain JSON data, rejects prototype keys, accessors, symbols, cycles and invalid values; the trust boundary is data, not untrusted executable JavaScript or Proxy objects. UI uses safe text DOM. No dynamic rule execution, new network API, new storage key or CSP relaxation. Built-in data, rules and generated bundle require normal code review. `npm test`, `npm run check`, `npm run build`, `npm run benchmark:reasoning` and `python scripts/browser-smoke.py` are the local gates; see [PR_V019.md](PR_V019.md). Seed cases have developer-authored expected answers, not a third-party review; remote Chromium and independent review remain mandatory. Roll back the PR as a unit, including both generated files, with existing memory left intact. No migration is introduced.

## Downstream consumer: PR #7

The bounded [compositional planner](COMPOSITIONAL_REASONING.md) consumes only complete, replay-verified PR #6 proofs, preserving request polarity, absolute positive/negative witnesses, context/scope/time and conflict dependency. It accounts for search, DAG replay and replay-internal search in one execution ledger. A failed/incomplete proof cannot become a verified composed conclusion. It does not modify the proof schema, inference rules, registered public facts or sandbox isolation.
