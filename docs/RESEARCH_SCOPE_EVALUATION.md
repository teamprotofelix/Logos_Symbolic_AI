# Source-derived scope comparison evaluation

Base: PR #27 merge commit `efc72ab4189f3ca35758363a6dc8fcf3e3b3ddfd`. Evaluation-only milestone after v0.4.2: no change to runtime code, user UI, packs or app version.

## Acceptance and how to run

Use `npm run benchmark:research-scope` for the report; a nonzero exit on a failed case blocks regression CI. The runner separates a fixed expectation from the runtime result and prints a case count, critical failure IDs, expected/actual details and explicit omissions. The matrix contains 13 fixed cases, one Korean/English consistency pair and one stale comparison test. Evaluator self-tests mutate returned results to verify that side swaps, missing proof IDs, source leakage, wrong polarity, wrong judgments and a fake result after rejection are caught.

Expectations come from the repository's registered premises, not an output snapshot: astronomy pack `astronomy.earth-type` and `astronomy.terrestrial-planet` support Earth; `astronomy.pluto-not-planet` opposes Pluto's planet classification; `astronomy.ceres-type` does not support or explicitly oppose the tested planet relation. `catalog.js` uses UTC start-inclusive/end-exclusive validity. The legacy public graph in `src/data/reasoning-knowledge.js` is exercised separately with the registered whale question in Korean and English. This checks local registered behavior and identity only, not the current content of a cited web page or arbitrary translations.

No sample asserts there is a bundled catalog case where two determinate judgments flip. The matrix is developer-authored, not blinded, and is independent of the preexisting 66-case research fixture. To update it after an intended catalog change, inspect and cite the changed premise, polarity or valid interval; review expected changes in the PR rather than overwriting them from actual outputs. Removing the evaluation-only PR restores the prior CI behavior without a data migration.
