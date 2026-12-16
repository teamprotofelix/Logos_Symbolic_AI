# Korean lexical data attribution and redistribution notice

The 14 files in src/data/lexicon-pack are exact contiguous UTF-8 fragments of the supplied 2026-12-16 compact JSON (10,385,519 bytes; SHA-256 21ee17994bddf34af011fdd232fae4a3e633fadbf79c3710760481c775d0c70b). They are not standalone JSON. Reassemble with node scripts/lexicon-pack.mjs --output <path>. src/data/korean-lexical-core.js is a deterministic subset selected by historical rank membership; it is data, not a grant of MIT rights.

- Recognition and definitions: 국립국어원 표준국어대사전 https://kdict.korean.go.kr/standard ; copyright policy https://kdict.korean.go.kr/info/copyright . Intermediate dahlia/gukhanmun commit 46f4feb6bb852747d1b077f15e38a4c916d980fa (2026-11-06 snapshot), RickCarlino/kr-dict-json commit 80f743e123bfe18dbead2c841c4a0b2927065163 (53 selected files; original archive date not independently established). Filtered, normalized, deduplicated and compacted for LOGOS. Creative Commons Attribution-ShareAlike 2.0 Korea: https://creativecommons.org/licenses/by-sa/2.0/kr/ ; legalcode https://creativecommons.org/licenses/by-sa/2.0/kr/legalcode . Examples, media, third-party quotations excluded by the kit's filtering process; independent source/exception audit remains necessary.
- Historical ranks: 국립국어원 2003 한국어 학습용 어휘 목록, https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70 ; KOGL Type 1 https://www.kogl.or.kr/info/licenseType1.do ; intermediate julienshim/combined_korean_vocabulary_list at 4af92f804c827a4cf0102ffb4edcdcff3c8c466e. NIKL rows only, not modern frequency. Original official bytes not independently verified.
- The dictionary data retains its respective data licenses even when included in generated JS/HTML. Original project code remains MIT. No raw examples, media, external translations or conversation logs are distributed.
- 한국어기초사전 공식 원본은 별도의 오프라인 검토 자료다. 기존 배포팩의 재배포 및 출처별 예외 검토는 아직 필요하다.

### 추가 확인 (2026-12-16)

- 원본 키트의 SHA-256 목록 66개를 확인했다. 키트의 데이터 검증 테스트 3건이 통과했다. PR 확장팩의 합계와 해시는 기존과 같다. 원본 출처와 파생물의 개별 저작권 허락을 정하는 자료는 아니다.
- 국립국어원 [국어사전 활용 안내서](https://www.korean.go.kr/common/download.do?c_file_name=f14f88f2-fe95-4c3a-b580-05f32d404319.pdf&file_path=etcData) pp.58–59에서 표준국어대사전의 일반 저작권 조건과 예외를 확인했다. 파생 데이터의 원본 레코드별 대조, 인용 용례의 예외 확인, 학습용 순위 목록 공식 bytes 대조는 남아 있다.
- 국립국어원 [한국어기초사전 전체 내려받기](https://krdict.korean.go.kr/download/downloadPopup)의 2026-11 XML 항목을 사용했다. 2026-12-16 첫 시도는 HTTP 503, 재시도는 HTTP 200이었다. 파일명은 `전체 내려받기_한국어기초사전_xml_20261119.zip`이며 원본 크기는 63,329,139바이트, SHA-256은 `1ca3f7127e0addf8cbd3d84cda15c7a239d510e44d4a173c2d735d9a5d3084ae`다. 2026-11-19 생성된 LMF 16 XML 11개를 확인했다.
- [한국어기초사전 저작권 정책](https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo)은 별도 표시가 없는 자료에 CC BY-SA 2.0 KR을 적용한다. 출처 표시와 동일조건변경허락이 필요하고, 멀티미디어에는 별도 조건이 적용될 수 있다. 오프라인 변환은 표기, 뜻풀이와 제한된 메타데이터를 추출하며 예문, 번역 및 멀티미디어는 출력에 포함하지 않는다.
- `python scripts/import-krdict-lmf.py <원본 XML 디렉터리> --out <검토용 JSON>`으로 47,979개 표기와 의미 71,543개를 검증했다. 원본 항목 번호와 의미 번호가 같아도 표제어와 관용구가 나뉘므로 NFC 표기를 식별자에 포함한다. 입력 XML별 해시는 검토용 JSON에 기록한다. JSON의 SHA-256은 `30e12dd1bc9a238d4fadea88a62fa00354f1ea057f80e375b561773e5fd4101a`다. 검토용 JSON은 사전 출처 및 예외 검토와 배포용 스키마 작업을 위해 로컬에 격리했다.

### LOGOS 0.5.0-preview.1

The additional 116 forms and 118 definitions in language/ko.json were written for LOGOS (MIT). No entries from the historical full pack or KRdict XML were copied into that file. Core attributions and licenses above continue to apply separately. The local 14-part archive remains for manual research. Do not serve that archive as an automatic dataset. The official [KRdict policy](https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo) and [download page](https://krdict.korean.go.kr/download/downloadPopup) were revisited. The XML could not be retrieved again in this environment. Prior offline counts are excluded from active statistics. Source matching, exceptions and distribution review remain on #36.
