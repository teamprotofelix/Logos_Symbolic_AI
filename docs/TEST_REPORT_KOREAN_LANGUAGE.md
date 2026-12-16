# Korean language verification — Draft PR #35
Initial head 970c7f781de33fceee9db2291df972a9d2ec2be9: GitHub regression and evaluation succeeded; original full Chromium workflow not yet confirmed at previous report. Local ZIP hash 66/66 and Python data tests 3/3 passed, exact loader roundtrip over full data and seven boundaries passed.
This revision adds checked-in pack fragments, default core and actual-pack Engine/browser tests plus a synthetic composition benchmark. Each of the 14 Git blob IDs matched the original locally computed Git object hash. Full-pack SHA pin and core reproduction are independently checked by CI. Results of new head must be inspected; no claim of pass before execution.
The user-provided broad 60-session/127-turn holdout remains required for release acceptance, as do human usefulness ratings and performance and licensing gates described in the original kit. Synthetic benchmark is a limited diagnostic, not a broad accuracy score.

## 후속 구현과 검증 (2026-12-16)

### 기준 및 공개 평가

제공 키트의 SHA-256 목록 66건과 데이터 unittest 3건을 확인했다. 원본 60세션·127턴 공개 평가와 기존 합성 50세션·200턴은 변경하지 않았다.

| 측정 | main | 개선 전 기본팩 | 개선 전 전체팩 | 후보 기본팩 | 후보 전체팩 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 공개 평가 화행 일치 | 17/127 | 26/127 | 27/127 | 29/127 | 30/127 |
| 공개 평가 세션의 모든 화행 일치 | 5/60 | 5/60 | 5/60 | 6/60 | 6/60 |
| 기존 합성 평가 구조 비교 | 0/200 | 200/200 | 200/200 | 200/200 | 200/200 |

신규 합성 진단은 160세션·1,280턴의 구조를 검사한다. 화행 외 주어, 대상, 시제, 부정, 양태, 명시 정정, 조건의 기억 격리, 산술 우선순위를 검사한다. 두 어휘팩에서 각각 1,280/1,280턴 및 160/160세션을 통과했다. 별도 언어 검증 표본이 없으므로 사람의 응답 유용성, 봉인 평가, 일반 말뭉치의 형태소·의미역·다의어 정확도는 미측정이다.

### 실제 엔진 재현 입력

- `누리봉을 읽지 않았지만 친구가 노래를 불렀고 동생이 라모벤을 만들었어`는 원문 세 절을 표시하고 두 연결 및 첫 절의 부정을 추적한다.
- `친구가 누리봉을 보고 싶지 않아`에서 부정 범위는 보고 싶은 바람이다.
- `동생이 친구에게 조각상을 보냈어` 뒤에 `조각상이 아니라 꽃병이었어`, `그거 뭐였지?`를 입력하면 원문 턴을 보존하면서 최신 대상 꽃병을 회상한다.
- `배를 먹었어`, `배를 타고 바다에 갔어`, `배가 아파요`의 어휘 근거는 각각 의미 ID 167958, 167957, 11038을 제안한다. 명시적 사용자 선택과 별도로 다룬다.
- 여러 절에서 서로 다른 대상을 언급한 뒤 `그거 뭐였지?`를 입력하면 현재 근거에서 하나로 좁히기 어렵다고 응답한다. 복합 관형절과 인용절의 일반 분석 범위는 남아 있다.

### 로컬 재현과 검토

```bash
npm test
npm run test:evaluation
npm run check
npm run benchmark:multilingual
npm run benchmark:research
npm run benchmark:research-scope
npm run benchmark:scale
node scripts/lexicon-pack.mjs --check
node scripts/benchmark-korean-scenarios.mjs
node scripts/benchmark-korean-holdout.mjs --baseline ../logos-main --out /tmp/logos-holdout.json
node scripts/benchmark-korean-holdout.mjs --require-targets
node --expose-gc scripts/benchmark-korean-runtime.mjs ../logos-main ../logos-pr-start .
```

대조된 소스에서 원문 및 역할의 분리, 확장팩 분석의 감사 재현성, 절 분할 예산, 다의어 후보 렌더링, 조건·목적의 세션 진입 차단을 재검토했다. 포괄적인 전체 시스템을 대상으로 한 외부 보안 평가 또는 사람 평가로 해석할 수 없다. Chromium은 브라우저 작업의 산출물을 확인한다.


### 런타임 비교

Linux x64, AMD EPYC 9V74, Node v24.24.0. 배치 워밍업 5회 후 1,000 응답, cold 프로세스 10회를 측정했다. Heap 증분은 유형별 측정 시작점 대비 GC 이후의 값이다. 공유 프로세스 RSS는 이전 유형의 할당과 메모리 재사용에 영향을 받으므로 독립적인 실장치 메모리 증거로 사용하지 않는다.

| 측정 | main | 개선 전 기본팩 | 개선 전 전체팩 | 후보 기본팩 | 후보 전체팩 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold 프로세스 p50 (ms) | 221.9 | 315.6 | 미측정 | 233.0 | 미측정 |
| Warm 응답 p95 (ms) | 0.973 | 1.278 | 0.643 | 0.999 | 0.937 |
| 정확 일치 어휘 검색 p95 (ms) | 해당 없음 | 0.020 | 0.014 | 0.009 | 0.011 |
| 전체팩 설치 (ms) | 해당 없음 | 해당 없음 | 201.2 | 해당 없음 | 141.2 |
| GC 이후 heap 증분 (MiB) | 35.1 | 34.8 | 49.5 | 35.4 | 49.3 |

기본팩 warm p95 및 설치 지연은 절대 목표 이내였다. 전체팩 warm p95는 기존 PR 전체팩 대비 +46%를 기록했다. 20% 상대 예산 판정은 초과다. 브라우저 메인 스레드 구간, 장시간 메모리 증가, 모바일 실장치 성능은 미측정이다.


### 한국어기초사전 공식 원본 검증

공식 LMF 16 스냅샷 전체를 확인했다. 원본 키트의 변환기는 하나의 표제어 번호 아래에 표제어와 관용구가 같은 의미 번호를 사용할 때 중단됐다. 개선 변환기는 원본 항목·의미 번호와 NFC 표기를 결합해 11개 XML을 처리했다. 원본 번호와 링크를 보존하는 검토용 JSON은 반복 실행에서 동일 해시로 생성됐다.

| 항목 | 검토용 데이터 |
| --- | ---: |
| 뜻풀이 표기 | 47,979 |
| 뜻풀이 의미 | 71,543 |
| 품사 후보가 있는 표기 | 45,976 |
| 의미 범주가 있는 표기 | 40,873 |
| 기존 5K와 일치하는 뜻풀이 | 4,968/5,000 |
| 기존 전체팩과 뜻풀이 합집합 | 65,936개 표기 |

합집합은 표기 기준 예상 가능 범위다. 공식 자료는 현행 기본팩이나 확장팩 입력과 분리되어 있고, 현재 앱에서 접근 가능한 뜻풀이 수치는 기존 472개/20,956개다. 원본 및 결과 해시와 재현 명령은 [데이터 고지](THIRD_PARTY_NOTICES.md)에 기록했다.


### 독립 코드 리뷰 후 재검증

별도의 코드 검토에서 확인한 무구두점 의문 발화의 진술 저장, 화제어의 목적어 오인, 짧은 부정 어절의 그룹 선택, 절별 시간·시제 불일치, 명시 미래 시간의 현재 사건 분류, 전송 목적지 및 정보 제공 주체와 실제 출발지의 혼동을 수정했다. 해당 경로를 실제 Engine 진입점의 회귀 케이스로 재검증했다. 검토한 범위에서 P0은 발견되지 않았다. 공개 언어 품질 기준 미달, 재배포 승인 및 봉인·사람 평가에 관한 출시 차단 사유는 별도로 관리한다.
