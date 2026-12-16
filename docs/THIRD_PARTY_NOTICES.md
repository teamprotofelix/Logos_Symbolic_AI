# Korean lexical data attribution and redistribution notice

The 14 files in src/data/lexicon-pack are exact contiguous UTF-8 fragments of the supplied 2026-12-16 compact JSON (10,385,519 bytes; SHA-256 21ee17994bddf34af011fdd232fae4a3e633fadbf79c3710760481c775d0c70b). They are not standalone JSON. Reassemble with node scripts/lexicon-pack.mjs --output <path>. src/data/korean-lexical-core.js is a deterministic subset selected by historical rank membership; it is data, not a grant of MIT rights.

- Recognition and definitions: 국립국어원 표준국어대사전 https://kdict.korean.go.kr/standard ; copyright policy https://kdict.korean.go.kr/info/copyright . Intermediate dahlia/gukhanmun commit 46f4feb6bb852747d1b077f15e38a4c916d980fa (2026-11-06 snapshot), RickCarlino/kr-dict-json commit 80f743e123bfe18dbead2c841c4a0b2927065163 (53 selected files; original archive date not independently established). Filtered, normalized, deduplicated and compacted for LOGOS. Creative Commons Attribution-ShareAlike 2.0 Korea: https://creativecommons.org/licenses/by-sa/2.0/kr/ ; legalcode https://creativecommons.org/licenses/by-sa/2.0/kr/legalcode . Examples, media, third-party quotations excluded by the kit's filtering process; independent source/exception audit remains necessary.
- Historical ranks: 국립국어원 2003 한국어 학습용 어휘 목록, https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70 ; KOGL Type 1 https://www.kogl.or.kr/info/licenseType1.do ; intermediate julienshim/combined_korean_vocabulary_list at 4af92f804c827a4cf0102ffb4edcdcff3c8c466e. NIKL rows only, not modern frequency. Original official bytes not independently verified.
- The dictionary data retains its respective data licenses even when included in generated JS/HTML. Original project code remains MIT. No raw examples, media, external translations or conversation logs are distributed.
- Official KRdict whole archive was not acquired (network DNS restriction); no invented source or coverage claim. Maintainer must approve redistribution and any source-specific exceptions before release.

### 추가 확인 (2026-12-16)

- 원본 키트의 SHA-256 목록 66개를 확인했다. 키트의 데이터 검증 테스트 3건이 통과했다. PR 확장팩의 합계와 해시는 기존과 같다. 원본 출처와 파생물의 개별 저작권 허락을 정하는 자료는 아니다.
- 국립국어원 [국어사전 활용 안내서](https://www.korean.go.kr/common/download.do?c_file_name=f14f88f2-fe95-4c3a-b580-05f32d404319.pdf&file_path=etcData) pp.58–59에서 표준국어대사전의 일반 저작권 조건과 예외를 확인했다. 파생 데이터의 원본 레코드별 대조, 인용 용례의 예외 확인, 학습용 순위 목록 공식 bytes 대조는 남아 있다.
- 한국어기초사전 공식 다운로드 화면의 2026-11 XML 항목을 확인했다. 실제 아카이브 다운로드가 HTTP 503으로 실패해 공식 파일의 해시와 스키마를 검증하지 못했다. 이번 변경에서 사전 공급원이나 데이터 레코드를 추가하지 않았다.
