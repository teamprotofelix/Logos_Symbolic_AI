# Research Scope Comparison · v0.4.2

Base: PR #26 merge commit `fc4a187bd4cc644a5a8b2a1a3ee2a635d3477bc9`.

## Plan and acceptance prompt

Compare the same registered classification question at two user-selected civil dates (UTC) or pack selections. Each side has a new isolated ResearchSession and its own local reconstruction audit. Compare determinate verdicts only when typed arguments, predicate, requested polarity, reasoning context and scope match. The user supplies one shared question; the two date-dependent proof identifiers are preserved rather than tested for equality. Inactive or unavailable scope, lack of conclusive evidence, and a changed typed proposition do not count as a changed verdict. Local differences are differences in the registered evidence used by the app, not proof that any external fact changed.

Display the two dates and selections, interpreted proposition, judgment, report and proof IDs, and source IDs/titles/locators when available. Ledger IDs are shown in the original side's scope; the panel never infers evidence changes from snapshot-dependent IDs. For the separate v0.4.3 comparison of registered records, see [the evidence record contract](RESEARCH_EVIDENCE_DELTA.md). The comparison is deliberately independent of the normal research report and export flow. There was no export in v0.4.2; v0.4.6 adds the separate local summary below. There is no network access, persistence, or public write. Input edits, New Chat, cancel and reset discard comparison output and block late responses.

Acceptance: same Earth classification at two active dates, the day before the pack activates and date after expiration, disabled astronomy, Pluto positive and negated queries, Ceres unproven, invalid and identical conditions, clear/replacement race, and no change to the separate report/export. Browser smoke covers actual A/B panels, source isolation and edits. Changed-judgment and changed-proposition states are defensive branches, not claims that the bundled pack demonstrates those changes. Run ordinary build, manifest, regression, evaluation and Chromium checks on the final PR head. Roll back by reverting the merge commit; no data migration or stored settings are involved.

## v0.4.4: pack selection and date coverage

Each scope shows the requested selection and the existing catalog's three disjoint groups: selected packs with at least one active registered concept, unselected packs, and selected packs with no active registered concept on that UTC date. Selection exclusion takes priority, so an unselected pack is never also labeled inactive. This is a pack-level availability summary; it does not assert every row is eligible or that a listed pack participated in any particular proof. Both columns can show this catalog summary even if the proposition has no auditable proof. The existing evidence comparison remains separate.

Equivalent same-date active pack lists are labeled, not treated as new validation or as identical input. Identical normalized requests remain rejected. Different dates never receive the equivalence label, even when their active pack names match. No normal research report, proof, export, knowledge record, or persistence changes.

## v0.4.5: explicit concept lookup diagnostics

For the explicit pack grammar only, an unresolved side can show independent lookup statuses for the subject and object. The shared grammar and date/selection-bound catalog classify valid aliases as unregistered, registered but unavailable, or matching multiple active concepts. The display does not speculate why a record is inactive, echo free text or candidate lists, change the existing verdict, or alter normal research/export, proofs, or data. Malformed or non-explicit questions and audited-but-inconclusive proofs retain their original guidance. Ambiguity tests use an isolated copy of bundled data with synthetic aliases; those aliases are not shipped.

## v0.4.6: local comparison summary export

The separate download `logos-research-scope-summary.json` is explicitly requested via its own button and only available once the current comparison has completed. It includes `schema: logos.research-scope-summary`, `schemaVersion: 1.0`, separate left/right dates, requested and active pack options, typed output or withholding reason, proof/report/source references and evidence comparison. No raw question, alias text, chat, full proof, or network/clipboard injection. Exports preserve distinct unavailable and inconclusive states and cannot be imported or replayed. The summary is not an attestation. Editing the question, dates or packs, a new run, clearing or New Chat invalidate the pending download. Ordinary research JSON and Markdown exports are unchanged.

## Isolated time-transition test

The shipped catalog still does not assert a dated reversal for a real proposition. The regression suite copies only the implementation into a disposable directory, substitutes a two-row synthetic pack only in that copy, and invokes the same session and reconstruction audit. It checks that opposite dated witnesses for the same typed proposition reverse both judgments and evidence on A/B swap, that query negation changes the verdict without swapping source provenance, and that edited reports fail audit. The empty-relation gap has active concepts but no auditable proof: the comparison is unavailable and its export has no right-side verdict, rather than claiming refutation or removed evidence. A control invokes the shipped runtime and confirms the synthetic concept IDs cannot resolve. No shipped source logic, knowledge pack, report schema, or public evaluation fixture changes. Generated bundles update only the displayed test count and associated script hash.

## v0.4.7: typed operand requirements

An explicit knowledge-pack classification with resolved operands but an incompatible kind keeps the same unavailable result and underlying type guard. Its scope panel names the offending role and expected kind using `expected-class` or `expected-individual`; the separate comparison summary retains these codes in `operands`. Both codes are hints, not proof results. Missing/ambiguous/inactive operands take the existing lookup-failure path without a type conclusion. Ordinary report/export, other grammars, evidence gates, and proof/replay rules are unchanged.
