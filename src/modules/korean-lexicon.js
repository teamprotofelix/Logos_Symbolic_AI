import {vocabularyLookup} from './korean-vocabulary.js';
// Explicit vocabulary. Add reviewed entries, not executable user input.
export const koreanLexicon={
 food:{'밥':'밥','김치찌개':'김치찌개','된장찌개':'된장찌개','라면':'라면','국수':'국수','냉면':'냉면','비빔밥':'비빔밥','불고기':'불고기','삼겹살':'삼겹살','치킨':'치킨','피자':'피자','햄버거':'햄버거','떡볶이':'떡볶이','초밥':'초밥','샌드위치':'샌드위치','샐러드':'샐러드','빵':'빵','커피':'커피','차':'차','물':'물','우유':'우유','주스':'주스','과일':'과일','사과':'사과','고기':'고기','김밥':'김밥','파스타':'파스타','돈까스':'돈가스','돈가스':'돈가스','아이스크림':'아이스크림','국밥':'국밥','쌀국수':'쌀국수','짜장면':'짜장면','만두':'만두','떡국':'떡국','순두부찌개':'순두부찌개','제육볶음':'제육볶음','스테이크':'스테이크','도시락':'도시락'},
 hobby:{'독서':'독서','책읽기':'독서','책':'독서','영화':'영화','영화보기':'영화','음악':'음악','음악듣기':'음악 감상','노래':'노래','게임':'게임','운동':'운동','골프':'골프','수영':'수영','산책':'산책','등산':'등산','여행':'여행','요리':'요리','그림':'그림','그림그리기':'그림','사진':'사진','사진찍기':'사진','코딩':'코딩','프로그래밍':'프로그래밍','자전거':'자전거','달리기':'달리기','축구':'축구','야구':'야구','농구':'농구','테니스':'테니스','배드민턴':'배드민턴','피아노':'피아노','기타':'기타','애니메이션':'애니메이션','드라마':'드라마','낚시':'낚시','공부':'공부','뜨개질':'뜨개질','정원가꾸기':'정원 가꾸기','쇼핑':'쇼핑','춤':'춤'},
 place:{'집':'집','회사':'회사','학교':'학교','카페':'카페','공원':'공원','도서관':'도서관','식당':'식당','마트':'마트','병원':'병원','헬스장':'헬스장','영화관':'영화관','친구집':'친구 집','시장':'시장','백화점':'백화점','바다':'바다','산':'산','서울':'서울','부산':'부산','대전':'대전','제주도':'제주도','일본':'일본','한국':'한국'},
 activity:{'일':'일','공부':'공부','운동':'운동','산책':'산책','독서':'독서','요리':'요리','청소':'청소','회의':'회의','출근':'출근','퇴근':'퇴근','등산':'등산','여행':'여행','쇼핑':'쇼핑','게임':'게임','휴식':'휴식','코딩':'코딩','숙제':'숙제','수영':'수영','달리기':'달리기','골프':'골프','빨래':'빨래','장보기':'장보기','친구만나기':'친구 만나기'}
};
export function koreanParticle(word,pair){const last=word.charCodeAt(word.length-1);const final=last>=0xac00&&last<=0xd7a3?(last-0xac00)%28:0;return final?pair[0]:pair[1];}
export function koreanWith(word,pair){return word+koreanParticle(word,pair);}
// Reviewed conversation tags: only known, explicitly tagged nouns fill a typed slot.
const supplementary = {
 food:'감자 고구마 토마토 오이 상추 양배추 당근 새우 오징어 멸치 콩 두부 콩나물 달걀 갈비탕 설렁탕 볶음밥 국 국물 반찬 카레 소시지 포도 딸기 바나나 수박 귤 레몬 오렌지 참외 땅콩 호박 버섯 옥수수 떡 송편 사탕 초콜릿 과자 치즈 버터 녹차 홍차 인삼차 콜라 소금 설탕 된장 고추장 식빵 생선 닭고기 돼지고기 쇠고기 고추 피망',
 hobby:'배구 권투 무용 발레 태권도 스키 스케이트 체조 바이올린 악기 재즈 오페라 글쓰기 회화 바둑',
 place:'박물관 미술관 서점 교회 극장 기숙사 운동장 수영장 골프장 노래방 공항 항구 정류장 주차장 목욕탕 거실 부엌 침실 옥상 사무실 연구실 호텔 숙소 약국 우체국 놀이터 동물원 슈퍼마켓 중국집 레스토랑 해안 산속 강변 교실 캠퍼스 시골 바닷가 시장 관공서',
 activity:'설거지 복습 학습 목욕 세수 샤워 주차 저축 훈련 상담 토론 인터뷰 번역 계산 관찰 공연 수업 낚시 외출 출장 방문 취업 연습 기도 통화 조깅 체조 무용 배구 스키 스케이트 식사 쇼핑 독서 발표 회화 운동 휴가'
};
export const vocabularySlotTags=Object.freeze(Object.fromEntries(Object.entries(supplementary).map(([k,v])=>[k,Object.freeze([...new Set(v.split(' '))].filter(w=>vocabularyLookup(w)&&!Object.hasOwn(koreanLexicon[k],w)))])));
// Check whole lexical items first, then optional Korean object/topic particles.
export function koreanFind(kind,raw){const lex=koreanLexicon[kind];if(!lex||typeof raw!=='string')return null;const extra=vocabularySlotTags[kind];const find=w=>Object.hasOwn(lex,w)?lex[w]:extra.includes(w)?w:null;return find(raw)||find(raw.replace(/[을를은는이가도]$/,''));}
