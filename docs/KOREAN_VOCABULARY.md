# LOGOS-01 · Korean Vocabulary 5K (v0.1.4)

## Scope and provenance

This PR targets `teamprotofelix/Logos_Symbolic_AI`, main at `96203e035e4baad4aa183580b05ff41f2c6e2346` (v0.1.3 sources). It introduces 5,000 unique written Korean headwords, not 5,000 fully defined concepts. No external calls at runtime. The existing 123 conversation aliases, foundation patterns, theme, inference and memory stay in place.

* Original source: 국립국어원(당시 국립국어연구원), 「한국어 학습용 어휘 목록」, 2003년 5월 발표, 2003-06-04 등록, https://m.korean.go.kr/front/etcData/etcDataView.do?etc_seq=70&mn_id=208 — 공공누리 제1유형(출처 표시). Original list: 5,965 rows with A/B/C grades, frequency ranks and POS.
* Intermediate TSV: https://github.com/julienshim/combined_korean_vocabulary_list/blob/4af92f804c827a4cf0102ffb4edcdcff3c8c466e/results.tsv — used only rows explicitly carrying NIKL grades; no TOPIK-only rows or third-party explanations copied. Official download was inaccessible in the build environment; the intermediate data was checked, not independently compared with official source bytes.
* Changes: keep rows with NIKL grades A/B/C and words matching Hangul syllables with optional trailing sense digits; sort by grade then source frequency rank ascending (missing last; stable source order for ties), strip homonym digits, keep first row per written headword, take first 5,000. Group by grade and representative POS; sort within groups. A/B/C are the 2003 source levels, not modern frequency estimates or all beginner-level vocabulary. Multiple senses and multiple POS are not preserved in this version. Selected source rows' canonical sorted `word<TAB>grade<TAB>POS` joined with LF have FNV-1a over UTF-16 code units `681402f6` (a transfer fingerprint, not a cryptographic signature).
* License: original data in `src/data/korean-vocab-*.js` is attributed under KOGL Type 1, https://www.kogl.or.kr/info/licenseType1.do. Project-authored code and 40 starter definitions use the repository MIT license. Do not remove source attribution. No automatic claims of definition completeness.

## Structure

- `src/data/korean-vocab-a.js`: A 894; `-b.js`: B 1,992; `-c.js`: C 2,114.
- `src/modules/korean-vocabulary.js`: exact lookup, bounded search, conservative candidate particle splitting, stats, 40 project-authored definitions, generic noun preference pattern; unknown meanings produce a proposal, not a fabricated definition.
- `src/modules/korean-lexicon.js`: adds 138 typed conversation-tag mappings (food 55, hobby 14, place 35, activity 34), drawn from registered headwords; some words can have multiple conversation tags. Existing aliases remain unchanged.
- `src/core/engine.js`: dictionary fallback after existing knowledge/logic/conversation, preserving established response precedence.
- `src/app.js` and template: actual vocabulary metric, bounded interactive dictionary search in Modules. Static build embeds all code and data; no requests to a dictionary API.

## Try it

`어휘 통계`, `단어: 학교`, `학교는 뭐야?`, `어휘 검색: 학교`, `어휘 분석: 학교에서 친구를 만났다`, `오늘 점심에 볶음밥을 먹었어`, `나는 배구를 좋아해`, `나는 우주를 좋아해`, `단어: 산업` (meaning gap). Particle analysis is only a heuristic: `만났다` is unparsed, not an inferred lemma. Exact matches win; future PRs should implement ambiguity and conjugation handling.

## Verification

Run `npm run build`, `npm test`, `npm run check` using Node.js 20+. 36 automated tests passed (30 previous, 6 new), including 5,000 exact lookups, source selection fingerprint, 138 slot tags, prior greetings and 480 meal question combinations. Chromium test with the generated HTML supplied unchanged verified startup, displayed word count, all three theme selections, chat, and dictionary search/click. File-URL navigation was blocked by administrator policy; WebGL fell back, so direct file navigation and 3D were not independently validated. GitHub Pages deployment and mobile devices are untested. Individual definitions and POS ambiguities still need human review.

## Further PRs

1. Add multiple senses/POS and original-source verification; review/expand definitions and semantic tags.
2. Add conjugation, irregular verbs, particles, endings, segmentation and ambiguity handling; add holdout regression tests.
3. Add semantic roles and compositional responses. Measure new conversation coverage independently of dictionary size.


## v0.2.2 source-policy recheck (2026-12-09)

The official NIKL [text-list page](https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70) again confirms the 2003 list of 5,965 headwords and KOGL Type 1 attribution. The official attachment bytes and the intermediate TSV selection were not reconciled in this PR; the previously documented provenance limitation remains. No source word files or attribution were changed. The 5K headwords are not counted as externally verified knowledge-pack entries. See [KNOWLEDGE_PACKS.md](KNOWLEDGE_PACKS.md).
