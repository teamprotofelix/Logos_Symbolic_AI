# Korean language conversation preview — v0.5.0 development track

Base: 1cecaa330b24a5e436618e9cfb77004c6413dc9e (v0.4.7). This is a partial Draft, not a release.
The uploaded kit was compiled locally, with 66/66 manifest hashes and three
Python data tests passing. The compact pack has 10,385,519 bytes, SHA-256
21ee17994bddf34af011fdd232fae4a3e633fadbf79c3710760481c775d0c70b.
It retains 198,263 recognition forms, 20,956 definition headwords, 30,009
sense records, and 5,541 historical rank headwords (209,899 combined
with baseline). These are NOT understood concepts or conversation success.

## Local pack
Run `python scripts/compact-language-kit.py /path/to/logos_language_pr /path/to/LOGOS_ko_lexicon_2026-12-16.json` using the verified extracted kit; review the kit provenance and notices before executing its compiler. Select the resulting file in the Modules panel. The import is explicit, memory-only, SHA-pinned, size-bounded and atomic. Removal clears the active pack. Legacy 5K is unchanged. Prefix search is binary-search bounded; sense retrieval is exact and paged. Definitions remain separate from proof. No API, CDN, model or runtime fetch.

## Data attribution
Recognition/definitions: 국립국어원 표준국어대사전 https://kdict.korean.go.kr/standard, CC BY-SA 2.0 KR https://creativecommons.org/licenses/by-sa/2.0/kr/; upstream dahlia/gukhanmun at 46f4feb6bb852747d1b077f15e38a4c916d980fa and RickCarlino/kr-dict-json at 80f743e123bfe18dbead2c841c4a0b2927065163. Historical rank: 국립국어원 2003 학습용 어휘, KOGL Type 1, julienshim/combined_korean_vocabulary_list at 4af92f804c827a4cf0102ffb4edcdcff3c8c466e. Data licenses are not MIT. Refer to kit NOTICE and per-source manifests. The full pack is not committed because the current connector cannot transfer local bytes. Final redistribution audit pending.

## Conversation preview
Conservative fallback after existing routes: recognized predicate inflection, explicit object particle, bounded time and speaker candidate, literal/recognized/definition candidate tiers, an optional session-scoped reference. Negative, quoted, complex and interrogative clauses are deliberately not intercepted. No new memory write, proof, or asserted dictionary sense. Meta audit reconstructs the response from the input and the active pack. This is a narrow first step, not the requested broad language engine.

## Merge blockers
Default pack distribution, broader morphology/semantic lattice, compound/negative/plan context, clarification/definition disambiguation, NLG validation, independent holdout and before/after regression/benchmark/browser measurements remain required. Official KRdict download was attempted but DNS failed in the local environment. Only 434 of legacy 5K overlap with provided definitions. No v0.5.0 release/version bump, main merge or deployment.
