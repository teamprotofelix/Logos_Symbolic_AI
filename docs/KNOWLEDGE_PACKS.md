# LOGOS-01 v0.2.2 — Evidence-grounded Knowledge Packs

Actual GitHub PR #13 candidate, based on the merged v0.2.1 main `8517b1becd5c5963427aa421a058f171a4ca02b2`. The original master roadmap called this capability PR #9; actual numbering includes corrective PRs. This is a bounded knowledge subsystem, not a web search service, a factual-certification service, or an unrestricted knowledge graph.

## Initial pack inventory

| Pack / version | Domain | Entries | Typed statements | Source pages |
|---|---|---:|---:|---:|
| `measurement` / 1.0.0 | SI units and prefixes | 68 | 66 | 2 |
| `astronomy` / 1.0.0 | Solar-system classifications | 20 | 18 | 2 |
| `computing` / 1.0.0 | Basic data structures and search | 12 | 9 | 8 |
| Total | | 100 | 93 | 12 |

Counts are registered local objects, not independent measures of intelligence. The existing 30 legacy descriptions and 18 legacy public classification statements remain in their original modules, with their existing provenance; the new packs do not silently upgrade those old records. The original 5,000-word dictionary remains a separate language resource. The active count can shrink when a review period ends or a pack is excluded.

## User interface and commands

- `지식팩: 미터` or `지식 출처: measurement.meter` — exact concept lookup and provenance. Natural definition questions such as `이진 탐색이 뭐야?` use a bounded exact-alias fallback after the existing rules and legacy knowledge lookup. A plain question never enables partial keyword guessing.
- `지식 검색: 이진` — deterministic exact-then-substring search, maximum 30 displayed candidates; the rank is relevance, not a truth probability. Unknown concepts remain unknown. Case-sensitive unit symbols such as `m`/`M` are displayed but deliberately not registered as case-folded aliases.
- `지식 논리: 미터 | instance_of | SI 단위` — positive inheritance through the SI base-unit class; `지식 논리: 이진 탐색 | is_a | 알고리즘 분류` — class transitivity.
- `지식 논리: 명왕성 | instance_of | 태양계 행성` — refuted by the explicitly registered negative classification statement. `지식 논리: 명왕성 | not instance_of | 태양계 행성` — supported by the same witness. A missing statement is **unknown**, not a refutation.
- Inspector → **지식팩**: exact/keyword search, source cards, current UTC date and applied pack version, typed proof and evidence. The lab can select one pack, all packs or none. This selection is session-only for the lab, not a change to chat defaults or a repository write. Chat trace displays the source-linked proof separately from the legacy proof panel. Source links are user-initiated navigation only; the app never downloads or checks them in the background.

## Source and rights review (2026-12-09)

The following source pages were inspected during development. Only original Korean explanations and factual data (names, units, decimal powers, classifications, relations) are stored. No third-party pictures, raw article text, complete dictionary definitions, downloaded protected tables, or external scripts are bundled. Source metadata records the specific section/table or entry, publication/update version where visible, access date, rights policy and reviewer label. `developer_checked` means the AI-assisted developer checked the relevant source; **independent human verification has not occurred**. Do not present this as a publisher endorsement or an independently reviewed corpus.

| Source | Location | Rights policy |
|---|---|---|
| [NIST SI Units](https://www.nist.gov/pml/owm/metric-si/si-units) | Base and Derived Units / Prefixes | [NIST Copyrights & Disclaimers](https://www.nist.gov/copyrights-disclaimers); NIST public information, excluding specifically marked copyrighted material |
| [NIST Guide to the SI, Chapter 4](https://www.nist.gov/pml/special-publication-811/nist-guide-si-chapter-4-two-classes-si-units-and-si-prefixes) | Tables 1–5 (including the 2022 prefixes); no pre-2019 appendix base-unit definitions used | same; independently written factual descriptions |
| [NASA About Planets](https://science.nasa.gov/solar-system/planets/) and [Solar System Facts](https://science.nasa.gov/solar-system/solar-system-facts/) | Introduction / Structure | factual classification summaries only, no NASA images or third-party materials; [NASA usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) |
| [NISTIR 8318, DADS](https://www.nist.gov/publications/dads-line-dictionary-algorithms-and-data-structures) | Abstract, 2020 | original factual overview only |
| NIST DADS entries: [binary search](https://xlinux.nist.gov/dads/HTML/binarySearch.html), [linear search](https://xlinux.nist.gov/dads/HTML/linearSearch.html), [stack](https://xlinux.nist.gov/dads/HTML/stack.html), [queue](https://xlinux.nist.gov/dads/HTML/queue.html), [binary search tree](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html), [linked list](https://xlinux.nist.gov/dads/HTML/linkedList.html), [array](https://xlinux.nist.gov/dads/HTML/array.html) | Definition / type / generalization | [DADS Citation and Credit Notice](https://xlinux.nist.gov/dads/Other/creditNotice.html): public domain apart from CRC Press exceptions; no CRC definitions included |

The source-access check was a web-source review, not a bulk automated HTTP status crawl. The content digest is SHA-256 over the **local authored row, source metadata and pack version**, not the original external page bytes or a signature. Rights codes in the schema are explicit permitted handling policies, not a blanket declaration that every item on an external website is MIT-licensed. Source URLs and the allowed rights/host combinations are validated locally; human review is still required when contributing facts.

### Vocabulary provenance recheck

The [official NIKL 2003 vocabulary list (text)](https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70) was checked again: 5,965 source words (982/2,111/2,872 by level), with a stated KOGL Type 1 attribution condition. Existing LOGOS 5K data was selected through the previously documented intermediate TSV, not from directly verified original bytes. Neither the official binary attachment nor the intermediate transformation was independently reconciled in this PR. No vocabulary bytes, existing grade/lemma counts or license attribution were changed. See [KOREAN_VOCABULARY.md](KOREAN_VOCABULARY.md). An original-source byte-level audit and homonym/part-of-speech reconciliation remain pending; do not count the 5K words as source-reviewed knowledge pack propositions.

## Schema, review periods and validation

Version-controlled `src/knowledge/packs/*.js` export plain JSON-compatible objects with pack id/version/category, `sources`, `entries`, and `propositions`. An entry has a globally unique namespaced ID, label, aliases, kind (`class` or `individual`), summary, source reference, locator, `validFrom`, and `validUntil`. Propositions separately record subject, predicate, object, polarity, source reference and review period. No inference is extracted automatically from a prose description. Alternative claims are distinct positive/negative typed statements (the initial corpus includes the explicit negative Pluto classification); synthetic opposition is exercised in tests only.

`validateKnowledgePacks` checks bounded JSON shape, IDs, source provenance, safe HTTPS URLs, rights-policy/host pairing, reviewer state, valid date bounds, references, duplicate normalized aliases within entries, explicit-ID collisions and relation types. Globally distinct entries sharing a normalized alias stay ambiguous and require their exact ID. Input is not executable. `createKnowledgeCatalog` first validates the whole pack set, then filters the chosen packs and active rows; a proposition is removed if either endpoint, its own review period, or its pack is inactive. These periods are the **developer's review eligibility**, not an assertion that an astronomical or mathematical fact became true on the review date. They are half-open UTC date ranges; astronomy classifications have a review deadline of 2028-12-09, other stable concept definitions have no scheduled end yet. A date before 2026-12-09 does not retroactively claim that the source was reviewed then.

`source_linked` evidence records map to the new isolated `pack/default` proof context. Only `is_a` and `instance_of` with the existing two fixed inference rules are supported. The existing public legacy graph and sandbox remain unchanged. The graph validator prohibits source-linked pack evidence in public/sandbox/non-pack propositions and forbids legacy/synthetic provenance in pack propositions. Proofs use the selected snapshot, date and scope. Both sides are searched and replayed. Only evidence from verified proof sides (including explicitly verified conflict evidence) is cited; no source cards are attached to an unsupported proof. `conflict`, `unknown`, unverified, incomplete or conflict-dependent results are withheld. No lack of a proposition is promoted to a negative statement. Existing Query Plan Lab, public legacy natural classifications and personal episode storage remain separate; cross-context proof composition and arbitrary natural-language relation parsing are not implemented in this release.

## Evaluation and safety

- `npm run benchmark:knowledge -- --out /tmp/knowledge.json` runs the fixed 40 developer-authored cases (12 lookup/source, 20 proof, 8 refusal/exclusion/expiry) at a pinned date. The fixture's SHA-256 is checked; it is not an independent holdout. The same test is mandatory in `npm test`.
- Unit tests check all 93 direct statements and their replay, multi-hop proof and actual evidence, source integrity, malformed metadata, missing/invalid references, date expiry, cross-pack alias ambiguity and conflicting statements, pack exclusion and fallback, legacy command precedence, and synthetic UI-controller behavior. `scripts/browser-smoke.py` adds an actual browser check in every existing CI viewport: source links, proof/refusal, pack search/exclusion and no personal storage writes.
- The fixed v0.2.1 200-case regression benchmark and 89 critical cases remain byte-identical and separate from the new 40 cases. Reports retain the historical dataset target release v0.2.1 while the measured candidate release is v0.2.2. Earlier logical and compositional fixtures also stay separate.
- No automatic external retrieval, CDN, API key, personal-memory promotion, arbitrary graph import, real-time data or high-risk advice. Unknown/high-risk/time-sensitive queries outside the explicitly registered static concepts remain withheld. Public knowledge growth requires reviewed source-code changes through PRs.

## Contribution checklist

1. Confirm the source and its rights; write a new factual summary with an exact locator. Record source access date and known source version. Do not invent dates, source hashes or human review status.
2. Use a namespaced ID and bounded aliases; check collisions. Distinguish explanations from statements; add only typed, justified relations, including explicit opposition where warranted. Use a review deadline for revisable knowledge and record the rationale.
3. Increase the pack version when data changes. Review the independent meaning of every new row and relation; update deliberately versioned fixture expectations separately from engine code. Run `npm test`, `npm run test:evaluation`, `npm run benchmark:knowledge`, `npm run build`, `npm run check`, the existing baseline benchmark, and the actual Chromium CI. Do not hard-code fixture strings in inference code.
