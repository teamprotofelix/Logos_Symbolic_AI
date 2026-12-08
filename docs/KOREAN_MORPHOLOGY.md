# LOGOS-01 v0.1.5 — Korean morphology candidate engine

Base: `teamprotofelix/Logos_Symbolic_AI` main commit `9875a0db072079f50924e99f27f27e94392862f1` (merged PR #1). No dependency, API, external network, language model or weights. The 5,000-entry vocabulary source and attribution from PR #1 are unchanged.

## Architecture

`src/modules/korean-morphology.js` generates conjugated surface candidates forward from existing dictionary lemmas and indexes them by surface string. It uses Unicode Hangul syllable decomposition, batchim-aware allomorphs, a reviewed exception map, and a conservative policy for unreviewed irregular endings. It does not infer a lemma by arbitrary suffix deletion. The initial index covers 1,512 predicate headwords and 58,314 distinct generated surface strings (excluding unchanged headwords and separately recognized particles/copula). This count is index size, **not** a count of independently linguist-validated word forms. Different lemmas or rules can map to one surface; all candidates remain available in the structured result. The UI shows up to six candidates per token with an additional-count indicator.

- Nominal suffixes: topic, subject, object, place/time, direction, possession, comparison and others; up to two particles accepted by an explicit ordered-transition allowlist, including `학교에서는`; ㄹ exception for `로`; several pronoun contractions. Copula endings such as `학생입니다`, `친구예요` are separate candidates.
- Predicate forms: selected past, nonpast, prospective, polite/formal/casual, question, honorific, connective, and adnominal forms. The bare `아/어` ending is not proof of present tense. `겠` can indicate intention or conjecture; labels are candidate interpretations.
- Irregular/contraction examples: 걷다→걸어요, 돕다→도와요, 모르다→몰라요, 짓다→지어요, 하얗다→하얘요, 바쁘다→바빠요, 되다→돼요. `걸었어요` retains both 걸다 and 걷다. `묻다` keeps both regular and irregular 으-series and 아/어 forms without claiming sense resolution. Honorific formal present/past endings and `아니에요` are supported. No general irregular resolution.
- Multi-eojeol constructions: `-고 싶다`, `-지 않다`, `-지 못하다`, `-고 있다`, `-(으)ㄹ 수 있다/없다`, `-아/어야 하다`, `-지 말다`, `안/못 + 용언`. Whitespace adjacency required; no crossing punctuation boundaries. Candidate composition is local, not full syntactic analysis.
- All ordinary engine responses include a structured `morphology` object (tokens, candidates, groups, offsets, question and truncation flags). Inspector displays its candidates; original rule/trace remains separate. NFC normalized offsets refer to normalized text. Maximum 1,200 UTF-16 code units, 100 tokens; 80 Hangul syllables per analyzed token. Non-Hangul tokens are not interpreted as Korean predicates.
- Explicit `형태소 분석:`, `문법 분석:`, `어미 분석:` commands are routed before conversation state. `어휘 분석:` retains its older, simpler behavior. Existing dialogue, memory, math, inference and knowledge rules retain priority for ordinary questions. Only unmatched, narrow explicit first-person clauses with unambiguous nominal objects and selected verbs may receive the new fallback; it acknowledges the user's statement and never asserts external facts. No automatic modification of memory or code by morphology.

## Examples

| Input | Candidate |
|---|---|
| 학교에서 친구를 만났어요 | 학교+에서; 친구+를; 만나다 (past, polite) |
| 먹었니? | 먹다 (past, question) |
| 먹겠습니다 | 먹다 (겠, formal) |
| 먹고 싶어 | 먹다 + desire construction |
| 먹지 않았어 | 먹다 + negative, past |
| 먹을 수 있어 | 먹다 + ability |
| 먹어야 해 | 먹다 + obligation |
| 먹지 마 | 먹다 + prohibition |
| 서울로 / 집으로 | directional particle allomorphs |
| 걸었어요 | 걷다 and 걸다, ambiguous |
| 친구예요 | 친구 + copula, polite |

## Limits and next PR

This is an experimental candidate analyzer, not a production Korean morphological tagger. It does not resolve senses, reliably analyze arbitrary spacing/typos, nested clauses, multiword nouns, new proper names, all irregulars, all conjugation variants, or determine semantic roles. PR #1's representative POS and missing senses propagate to the candidate index. Productive rules may overgenerate or miss forms; the generated index is not a gold corpus. `형태소 분석:` is a diagnostic; candidate existence does not mean the bot knows the word's definition. Negation, ability and obligation can have scope ambiguities. The narrow conversational fallback is intentionally limited; many ordinary questions still produce unknown. Next: independently reviewed Korean gold corpus, contextual scoring, clause boundaries, semantic roles and a generalized response planner. Do not treat this engine as a linguistic authority.

## Verification

Node 22: 45 tests (36 existing, 9 new), `npm run build` and `npm run check`. Browser smoke test using exact generated HTML injected into headless Chromium: greeting, explicit morphology, desire/negative dialogue, logic, theme switching and new-chat reset. No JS page errors during that smoke test. WebGL initialized without the fallback visible in that environment; visual quality and physical GPU/mobile behavior not assessed. Actual file URL and routed HTTP navigation were blocked by administrator policy; GitHub Pages and CI runs have not been verified. CI configuration restored under `.github/workflows/ci.yml` (was absent on base main). GitHub Desktop or CLI is recommended to ensure the dot-directory is uploaded.

## PR #2 review patch

Review base (existing PR head): `03cf759a275f4647786d2484a4a7275db2dcafdb`. This patch restricts stacked particles to explicitly supported ordered pairs; checks allomorphs against the preceding surface; preserves both `묻으면` and `물으면`; adds formal honorific endings and `아니에요`. Four additional regression groups cover valid and invalid forms, ambiguity and engine integration. Current verification: 49 Node tests and regenerated bundle/HTML consistency checks. The prior browser test above applies to the original PR, not this patch; current browser, file URL, WebGL and remote CI are unverified. The two-particle allowlist intentionally omits uncommon or unreviewed sequences; it is not a complete grammar. The 58,314 generated surface strings remain candidates rather than independently validated forms.
