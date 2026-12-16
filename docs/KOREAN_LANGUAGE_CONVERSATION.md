# Korean language conversation — v0.5.0 development track
Base v0.4.7: 1cecaa330b24a5e436618e9cfb77004c6413dc9e. Same Draft PR #35.

## Data and build
The actual supplied 10,385,519-byte pack is now checked in as 14 exact contiguous text fragments, each Git blob cross-checked against the local original. Run node scripts/lexicon-pack.mjs --check to reassemble/hash the whole pack and compare the generated default core. To install the full pack offline: node scripts/lexicon-pack.mjs --output LOGOS_ko_lexicon.json, open index.html, select Modules → Korean lexical pack and select the JSON. No runtime network. Default core is selected solely by historical-rank membership: 5,541 ranked forms (legacy 5K included), 3,338 recognition forms, 472 definition headwords/2,581 sense records. Full pack: 198,263 recognition forms; 20,956 defined forms, 30,009 senses; 5,541 ranked forms; 209,899 union with legacy. These are data coverage, not understood concepts. See THIRD_PARTY_NOTICES.md for distinct data licenses and source pins.

## Conversation
The default engine can use bounded source-grounded composition without requiring manual installation. Existing explicit analysis, math, logic, memory, research and knowledge owners remain authoritative. A limited grammar consumes attested predicate inflection, subject/object/location/companion particles, bounded time, negation and desire/intention; up to two independent parseable clauses with explicit polarity and scope. Unregistered nouns remain literals. Quoted, ambiguous, and unsupported constructions are withheld or routed to existing logic. Session recall, explicit object correction and dictionary sense selection use existing ConversationContext with 120s expiry, no automatic persistent memory. A stop/resume follow-up setting applies to the new response path. ResponsePlan and source IDs are exposed in the inspector; the meta auditor recomputes the candidate from original input and pre-turn context. This is bounded generation, not general LLM understanding.

## Verification
See tests/extended-language.test.js for real shipped data roundtrip, engine integration and safety. scripts/lexicon-browser-smoke.py exercises actual full-pack import, rejection, source selection and removal in offline file:// and loopback HTTP, mobile viewport. scripts/benchmark-korean-language.mjs measures a 200-turn/50-session compositional OOV probe against the actual base; it is intentionally narrow and not the original broad holdout. Existing CI and manifest checks remain enabled.

## Limitations and merge blockers
Official KRdict download failed due DNS; actual kit defines only 434 of the legacy 5K headwords. The original 127-turn holdout is now pinned and executed by scripts/benchmark-korean-holdout.mjs. Its automatic act-route diagnostic is not semantic acceptance; invariant and human usefulness review, full linguistic scope, general multi-clause/reference/short-answer handling, full NLG roundtrip for new templates, controlled cold/heap/mobile budget and independent redistribution review remain required. No version bump, merge or deployment. Do not infer release readiness from green legacy CI alone.

## 후속 개선

- 어휘팩 용언은 제한된 수의 역분석 후보 가운데 뜻풀이에 용언 품사 후보가 있고 기존 활용 생성기가 입력을 재현할 때 분석에 추가한다. 인식용 표기만으로 품사를 배정하지 않는다. 기본 형태소 인덱스는 유지한다.
- 최대 4개의 절과 연결 관계를 분석한다. 180자, 24어절, 128회 탐색 예산 내에서 유일한 절 분할만 채택한다. 조건과 목적 절은 세션 보고로 저장하지 않는다. 절마다 주체와 명시 시제, 부정, 양태를 기록하고 생략 주체는 유보한다.
- 수신자와 출발지를 구별한다. 계획, 의향, 가능과 불가능, 바람 자체에 걸린 부정을 구별한다. 미래 표면형의 용언 후보가 여러 개이면 검토된 문형과 조사 근거를 적용한다. 후보가 여전히 여러 개면 유보한다.
- 다의어는 술어와 뜻풀이 단서로 의미 ID를 제안할 수 있다. 근거와 대안 수를 관측실에 표시하며 명시적 뜻 선택을 별도로 지원한다. 복합문에서도 절별 제안의 출처를 유지한다.
- 직전 보고의 문맥에서 대상, 장소, 시간, 사람이 한 가지로 좁혀질 때 원문 턴을 제시한다. 자연어 정정은 사용자가 명시한 이전 값이 단일 절의 한 역할과 일치할 때만 적용한다. 정정 이전 원문을 보존하고 최대 12회의 정정을 허용한다. 새로운 세션과 만료 시에는 기존 세션 문맥을 사용할 수 없다.
- 응답은 술어 활용과 조사 선택이 충분히 검증된 경로에서 시제에 맞게 실현한다. 복합이나 모호한 범위에서는 원문 발화를 인용한다. 감사 단계는 실제 입력, 현재 어휘팩과 관측된 세션 상태를 이용해 응답을 재검증한다.

남은 지원 범위에는 관형절과 인용절의 의미 합성, 다중 세션을 이용한 장기 대화, 합성어 및 띄어쓰기의 포괄적 복원, 일반 다의어 판별, 근거 기반 비교 및 추천의 확대가 있다.
