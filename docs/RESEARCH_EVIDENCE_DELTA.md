# Registered evidence comparison · v0.4.3

Base: main after PR #28 (`931c4290091f1bf3690dda505d9fdff9285570f4`).

Compare whatever registered source records were actually used by each locally audited side only when the canonical proposition and proof scope match and both results are determinate. Do not compare the snapshot-dependent proof/ledger IDs. Use a stable evidence record ID and the catalog digest (registered source metadata, pack version and contents), or a canonical digest of a verified legacy record. The compare operation applies only to the data already available in the shipped records. There is no live source audit.

An exact match means both the record ID and digest match. A record present only on one side is labeled as used on that side only, not new or removed from the catalog. The same ID with a changed digest is a changed registered record, not a claim of contradiction. A missing record, unavailable proof, or incomplete/duplicate record digest makes the comparison unavailable, with no partial classification. This comparison never changes either verdict, the canonical research report, exports, pack contents or user data. There is no new storage or network access.

Acceptance: Earth compared across two active UTC dates has different proof/ledger IDs but the same registered records. The dated-out or excluded pack cannot look like a source deletion. The registered public whale case exercises legacy digest handling. Changed, side-only, duplicate-ID and incomplete cases are tested using isolated synthetic records, not invented public facts. Browser smoke verifies matching and unavailable cases and removes stale output after editing. Keep the independent #28 gate intact. Roll back by reverting the PR; no migrations.
