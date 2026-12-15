# Research Explanation and Withholding · v0.4.1

Base: PR #25 merged commit `2862f6499ee1690122bfe880607f27ccebdda400`.

## Plan and acceptance prompt

Implement a read-only explanation of what was established, withheld, or not run. Use the trusted current ResearchSession only after its full local audit. Preserve the canonical report, deterministic identifier, typed judgment, evidence ledger, JSON/Markdown exports, model assumptions and observation separation. Do not add facts, send data, or persist a research session.

Display the original query, UTC date and pack selection context. Distinguish a locally supported proposition from a locally refuted proposition and from insufficient evidence. Keep the full conjunction withheld when its gate has withheld a conclusion; name the individual claims without inventing an overall result. Distinguish a proof or premise conflict from an unresolved input. A scope failure may be caused by absent, inactive or ambiguous concepts; the UI does not guess which of these occurred. For unsupported or failed execution, display no evidence IDs. A conditional result remains a model output, not a measurement. Keep separate Korean and English labels tied to the same outcome codes and ledger IDs.

Acceptance includes same-proof bilingual labels, Pluto negative/positive and Ceres unknown, mixed conjunction, inactive/excluded scopes, exact fractional model quantity, detached-view mutation and stale-state rejection. The app Chromium gate opens the actual research panel, switches display language, verifies canonical output remains unchanged, and checks edits and invalid input clear old claims. Require existing build, manifest, regression, evaluation and Chromium checks on the actual candidate; do not treat developer fixtures or deterministic replay as external truth or an independent holdout.

The explanation is not a new inference engine, signed report format, external citation service, or evidence ranking. Revert the PR through the ordinary workflow to remove the projection and UI; no persisted user data or migration is involved.
