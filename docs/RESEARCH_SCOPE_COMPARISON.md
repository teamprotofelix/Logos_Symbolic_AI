# Research Scope Comparison · v0.4.2

Base: PR #26 merge commit `fc4a187bd4cc644a5a8b2a1a3ee2a635d3477bc9`.

## Plan and acceptance prompt

Compare the same registered classification question at two user-selected civil dates (UTC) or pack selections. Each side has a new isolated ResearchSession and its own local reconstruction audit. Compare determinate verdicts only when typed arguments, predicate, requested polarity, reasoning context and scope match. The user supplies one shared question; the two date-dependent proof identifiers are preserved rather than tested for equality. Inactive or unavailable scope, lack of conclusive evidence, and a changed typed proposition do not count as a changed verdict. Local differences are differences in the registered evidence used by the app, not proof that any external fact changed.

Display the two dates and selections, interpreted proposition, judgment, report and proof IDs, and source IDs/titles/locators when available. Ledger IDs are shown in the original side's scope; the panel never infers evidence changes from snapshot-dependent IDs. For the separate v0.4.3 comparison of registered records, see [the evidence record contract](RESEARCH_EVIDENCE_DELTA.md). The comparison is deliberately independent of the normal research report and export flow. There is no added export, network access, persistence, or public write. Input edits, New Chat, cancel and reset discard comparison output and block late responses.

Acceptance: same Earth classification at two active dates, the day before the pack activates and date after expiration, disabled astronomy, Pluto positive and negated queries, Ceres unproven, invalid and identical conditions, clear/replacement race, and no change to the separate report/export. Browser smoke covers actual A/B panels, source isolation and edits. Changed-judgment and changed-proposition states are defensive branches, not claims that the bundled pack demonstrates those changes. Run ordinary build, manifest, regression, evaluation and Chromium checks on the final PR head. Roll back by reverting the merge commit; no data migration or stored settings are involved.
