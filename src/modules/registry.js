import {knowledge} from './knowledge.js';
import {facts,logicRule} from './logic.js';
import {mathRule} from './math.js';
import {dialogueRule,memoryRule} from './dialogue.js';
import {smalltalkRule} from './smalltalk.js';
import {koreanConversationRule} from './korean-conversation.js';
import {foundationsRule} from './korean-foundations.js';
// Explicit registration is required. Ordering defines rule priority; reviewed in PRs.
export const release='0.5.0-preview.1';
export const modules=[
 {id:'extended-lexicon',name:'Local Korean lexical core + full pack',description:'기본팩 · 검증된 전체팩 · 뜻풀이/출처 · 제한적 검색',version:'0.1.0',source:'src/lexicon/extended.js'},
 {id:'extended-dialogue',name:'Compositional conversation',description:'활용·역할·절·시제·극성·양태·세션 보고',version:'0.1.0',source:'src/lexicon/conversation.js'},
 {id:'research',name:'Integrated Intelligence Research Lab',description:'타입 DAG · 다중 모듈 연구 · 근거 원장 · 전체 재실행',version:'1.0.0',source:'src/research/orchestrator.js'},
 {id:'interaction',name:'Interactive intelligence',description:'세션 정책 · 확인 요청 · 협력 목표 · 공개 결과 재검증',version:'1.0.0',source:'src/interaction/session.js'},
 {id:'multilingual',name:'Cross-lingual semantic interface',description:'공통 개념 ID · 제한된 영어 문법 · 기존 증명 및 수량 검증',version:'1.0.2',source:'src/multilingual/semantic-interface.js'},
 {id:'performance',name:'Scalability & performance',description:'격리 합성 그래프·역색인·범위 캐시·취소 가능 질의 배치',version:'1.0.0',source:'src/performance/runner.js'},
 {id:'experiment',name:'Planning, simulation & experiment',description:'선언형 모형·단위 검증·결정론적 계산·사용자 관찰 격리',version:'1.0.0',source:'src/experiment/simulation.js'},
 {id:'creativity',name:'Hypothesis & concept composition',description:'공개 타입 분류 유추·가설 재검증 및 검토 전용',version:'1.0.0',source:'src/creativity/hypotheses.js'},
 {id:'governance',name:'Collaborative knowledge governance',description:'기여 구조·해시·충돌·검토 이력 검증 (검토 전용)',version:'1.0.0',source:'src/governance/contribution.js'},
 {id:'learning',name:'Learning proposal intelligence',description:'메타인지 진단 기반 세션 유형 집계·익명화·검토 승인',version:'1.0.0',source:'src/learning/proposals.js'},
 {id:'meta',name:'Metacognition & verification',description:'응답 근거·증명 재실행·출처·생성 검증 및 판단 유보',version:'1.0.0',source:'src/meta/audit.js'},
 {id:'context',name:'Dialogue context',description:'세션 문맥·역할 참조·확인 요청·정정·대화 목표',version:'1.0.0',source:'src/context/dialogue.js'},
 {id:'episodes',name:'Episodic memory',description:'명시적 동의·사건 회상·시간 앵커',version:'1.0.0',source:'src/modules/episodic-memory.js'},
 {id:'memory',name:'Local memory',description:'브라우저 기억 저장·조회',version:'1.0.0',source:'src/modules/dialogue.js',run:memoryRule},
 {id:'smalltalk',name:'Everyday conversation',description:'일상 인사·안부·감정 표현과 짧은 문맥 응답',version:'1.0.0',source:'src/modules/smalltalk.js',run:(input,ctx)=>koreanConversationRule(input,ctx,true)||foundationsRule(input,ctx,true)||smalltalkRule(input,ctx)},
 {id:'korean',name:'Korean daily conversation',description:'한국어 생활 회화·문장 패턴·어휘 슬롯·후속 질문',version:'1.0.0',source:'src/modules/korean-conversation.js',run:koreanConversationRule},
 {id:'dialogue',name:'Dialogue protocol',description:'대화 규칙과 시스템 소개',version:'1.0.0',source:'src/modules/dialogue.js',run:dialogueRule},
 {id:'foundations',name:'Korean foundations',description:'기초 회화 의도 사전·의문사·식사 질문·말투 변형',version:'1.0.0',source:'src/modules/korean-foundations.js',run:foundationsRule},
 {id:'math',name:'Arithmetic engine',description:'수식 파싱·우선순위·연산',version:'1.0.0',source:'src/modules/math.js',run:mathRule},
 {id:'composition',name:'Compositional reasoning',description:'타입 DAG · 복합 질문 · 정확 단위 계산 · 계획 재검증',version:'1.0.0',source:'src/modules/compositional-reasoning.js'},
 {id:'logic',name:'Typed symbolic reasoning',description:'타입 명제·네 상태·증명 DAG 및 재실행',version:'1.1.0',source:'src/modules/logic.js',run:logicRule},
 {id:'vocabulary',name:'Korean vocabulary 5K',description:'5,000개 표제어·품사·등급·제한적 조사 분석',version:'1.0.0',source:'src/modules/korean-vocabulary.js'},
 {id:'morphology',name:'Korean morphology',description:'기본형·조사·어미·시제·보조 용언 분석 후보',version:'1.0.1',source:'src/modules/korean-morphology.js'},
 {id:'semantics',name:'Korean semantic intelligence',description:'술어 프레임·문장 성분·의미 역할·진술 상태',version:'1.0.0',source:'src/modules/korean-semantics.js'},
 {id:'nlg',name:'Korean natural language generation',description:'생성 계획·조사·활용·대화 전략·재분석 검증',version:'1.0.0',source:'src/modules/korean-nlg.js'},
 {id:'knowledge-packs',name:'Evidence-grounded knowledge packs',description:'출처·검토 상태·유효 기간·격리된 타입 증명',version:'1.0.0',source:'src/modules/knowledge-packs.js'},
 {id:'knowledge',name:'Knowledge archive',description:'검토된 개념과 연관 지식',version:'1.0.0',source:'src/modules/knowledge.js'}
];
export const entries=knowledge;
export const relations=facts;
