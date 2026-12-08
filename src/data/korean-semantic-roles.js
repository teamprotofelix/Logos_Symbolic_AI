export const grammaticalLabels = Object.freeze({subject:'주어', topic:'화제', object:'목적어', predicate:'술어'});

export const roleLabels = Object.freeze({
 agent:'행위자', experiencer:'경험자', theme:'대상·내용', participant:'참여자',
 mover:'이동자', provider:'제공자', recipient:'수신자', time:'시간',
 location:'장소', source:'출발점', destination:'도착점', instrument:'도구',
 companion:'동반자', manner:'방법', reason:'이유', quantity:'수량', path:'이동 경로'
});

export const sentenceLabels = Object.freeze({
 statement:'서술문', question:'의문문', command:'명령문', proposal:'청유문', unknown:'미확정'
});

export const timeWords = new Set('오늘 어제 그제 내일 모레 방금 지금 아까 오전 오후 아침 점심 저녁 밤 새벽 낮 주말 금요일 월요일 화요일 수요일 목요일 토요일 일요일'.split(' '));
export const timeUnits = new Set('주 달 해 날 월 일 시 분 초'.split(' '));
export const timeModifiers = new Set('지난 다음 이번 매'.split(' '));
export const mannerWords = new Set('천천히 빨리 열심히 조용히 크게 작게 혼자 직접 함께 같이 다시 잘 많이 조금 너무 아주 매우 몰래 우연히 갑자기 급히 꼼꼼히'.split(' '));
export const counters = new Set('개 권 명 마리 잔 병 대 장 번 그릇 켤레 송이 줄 자루 벌 상자'.split(' '));
export const numeralWords = new Set('한 두 세 네 다섯 여섯 일곱 여덟 아홉 열 몇 여러'.split(' '));

export const placeWords = new Set('서울 부산 인천 대전 광주 대구 제주 한국 일본 중국 미국 집 학교 회사 도서관 공원 병원 식당 카페 역 공항 시장 바다 산 방 교실 사무실 고향 여기 저기 거기 어디'.split(' '));
export const instrumentWords = new Set('연필 펜 볼펜 붓 칼 가위 망치 젓가락 숟가락 포크 컴퓨터 키보드 전화 자동차 버스 지하철 기차 택시 자전거 배 비행기 도구'.split(' '));
// The representative-POS dictionary does not distinguish senses of these heads.
export const unresolvedSenses = new Set(['눈', '배', '말', '밤', '다리', '차']);
