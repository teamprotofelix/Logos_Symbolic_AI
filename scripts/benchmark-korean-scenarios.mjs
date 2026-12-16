// Synthetic development scenarios. Expected propositions are specified here
// independently of the parser. These are not a sealed holdout or human ratings.
import {Engine} from '../src/core/engine.js';
import {ExtendedLexicon} from '../src/lexicon/extended.js';
import {packBytes} from './lexicon-pack.mjs';

const objects=['누리봉','단오빛','모라진','아렌솔','비오람','오린봄','다뷰쟌','토리벨','메리솔','솜누리',
 '하루빈','솔레밤','해리온','가리솜','마루셀','베르솜','라비솔','누아진','파리벨','노리찬'];
const templates=[
 ['읽었어','읽다','asserted','positive','past'],
 ['만들지 않았어','만들다','asserted','negative','past'],
 ['들을 수 없어','듣다','inability','negative','present'],
 ['보고 싶지 않아','보다','desire','negative','present'],
 ['읽고 싶었어','읽다','desire','positive','past'],
 ['만들고 있어','만들다','asserted','positive','present','progressive'],
 ['기다릴 거야','기다리다','prospective','positive','prospective'],
 ['샀지만 친구가 연필을 잃었어','사다','asserted','positive','past',null,'지만']
];
const particle=w=>(w.charCodeAt(w.length-1)-0xac00)%28?'을':'를';
const bytes=packBytes(),full=new ExtendedLexicon();
await full.install(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
for(const [tier,options] of [['core',{}],['full',{lexicon:full}]]){
 const counts=new Map();
 let sessions=0,passedSessions=0,turns=0,passedTurns=0;
 for(const [surface,predicate,modality,polarity,tense,aspect=null,relation=null] of templates){
  for(const value of objects){
   sessions++;
   const engine=new Engine({},options),query='친구가 '+value+particle(value)+' '+surface;
   let passed=true;
   const checks=[
    ['frame',query,(r)=>{
     const frame=r.languageConversation?.frame,clause=relation?frame?.clauses[0]:frame;
     return clause?.actor==='친구'&&clause.theme===value&&clause.predicate===predicate&&clause.modality===modality&&
      clause.polarity===polarity&&clause.tense===tense&&clause.aspect===aspect&&
      (!relation||frame.relations[0]?.relation===relation);
    }],
    ['recall','그거 뭐였지?',r=>relation?r.rule==='extended-dialogue.clarify':
     r.rule==='extended-dialogue.recall'&&r.languageConversation.frame.theme===value&&!!r.languageConversation.sourceTurnId],
    ['correction','정정: 대상 | 조각상',r=>relation||modality!=='asserted'||polarity!=='positive'?
     r.rule!=='extended-dialogue.correct':r.rule==='extended-dialogue.correct'&&r.languageConversation.frame.theme==='조각상'],
    ['conditional',value+particle(value)+' 읽으면 동생이 연필을 살 거야',r=>r.languageConversation?.act==='conditional'&&
     r.languageConversation.frame.clauses.every(c=>c.epistemicStatus==='conditional')&&!engine.contextView().extendedFrame],
    ['conditional-supported',value+particle(value)+' 읽으면 동생이 조각상을 만들 거야',r=>r.languageConversation?.act==='conditional'&&
     r.languageConversation.frame.clauses[1].modality==='prospective'&&!engine.contextView().extendedFrame],
    ['isolation','그거 뭐였지?',r=>r.rule!=='extended-dialogue.recall'],
    ['protected','2+3',r=>r.module==='math'],
    ['reset','문맥 초기화',r=>r.rule==='context.reset'&&!engine.contextView().extendedFrame]
   ];
   for(const [kind,input,check] of checks){
    const response=engine.respond(input);
    const healthy=response.metaAudit?.action!=='withhold';
    const ok=healthy&&!!check(response);
    const count=counts.get(kind)??{total:0,pass:0,examples:[]};
    count.total++;
    count.pass+=Number(ok);
    if(!ok&&count.examples.length<3)count.examples.push({query,input,actualRule:response.rule});
    counts.set(kind,count);
    turns++;
    passedTurns+=Number(ok);
    passed&&=ok;
   }
   passedSessions+=Number(passed);
  }
 }
 console.log(JSON.stringify({tier,sessions,passedSessions,turns,passedTurns,checks:Object.fromEntries(counts)}));
}
