import {generateSentence,generationSupportedLemmas,generationStats} from '../modules/korean-nlg.js';
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;}
function field(parent,title,input){const label=el('label',undefined,'nlg-field');input.setAttribute('aria-label',title);label.append(el('span',title),input);parent.append(label);return input;}
function select(rows,selected){const x=el('select');for(const [value,label] of rows){const o=el('option',label);o.value=value;x.append(o);}if(selected!==undefined)x.value=selected;return x;}
function input(value,placeholder=''){const x=el('input');x.type='text';x.value=value;x.maxLength=60;x.placeholder=placeholder;return x;}
function details(parent,title){const d=el('details',undefined,'nlg-section');d.append(el('summary',title,'subhead'));parent.append(d);return d;}
function button(text){const b=el('button',text,'widebtn');b.type='button';return b;}
function jsonPanel(parent,toast,title){const d=details(parent,title);const area=el('textarea');area.readOnly=true;area.rows=8;area.spellcheck=false;area.setAttribute('aria-label',title);const copy=button('JSON 복사');copy.addEventListener('click',async()=>{if(!area.value)return;try{await navigator.clipboard.writeText(area.value);toast('생성 JSON을 복사했습니다.');}catch{area.focus();area.select();toast('선택된 JSON을 복사해 주세요.');}});d.append(area,copy);return {set(value){area.value=value?JSON.stringify(value,null,2):'';d.hidden=!value;if(!value)d.open=false;}};}
function renderOutcome(target,output,planPanel){
 target.replaceChildren();if(!output){target.append(el('li','입력을 기다리는 중'));planPanel.set(null);return;}
 target.append(el('li','생성 상태: '+(output.ok?'성공':'유보')));
 if(output.strategy)target.append(el('li','대화 전략: '+output.strategy));
 if(output.text)target.append(el('li','생성 문장: '+output.text));
 if(output.plan?.purpose)target.append(el('li','발화 목적: '+output.plan.purpose+' / 말투: '+output.plan.speechLevel+' / 높임: '+output.plan.honorific));
 if(output.plan?.modality?.length)target.append(el('li','양태: '+output.plan.modality.join(', ')));
 target.append(el('li','재분석 검증: '+(output.validation?.status??'unverified')+' · '+(output.validation?.reason??'')));
 for(const item of output.items??[output]){
  for(const s of (item.steps??[]).slice(0,32))target.append(el('li',s.rule+' · '+s.input+' → '+s.output+(s.detail?' · '+s.detail:'')));
  for(const omit of item.omitted??[])target.append(el('li','생략: '+omit.role+' · '+omit.referent+' · '+omit.reason));
 }
 if(output.rules?.length)target.append(el('li','규칙 ID: '+output.rules.join(', ')));
 if(output.unsupported?.length)target.append(el('li','미지원: '+output.unsupported.join(', ')));
 for(const c of (output.validation?.checks??[]).slice(0,30))target.append(el('li',c.field+' · '+c.status+' · '+JSON.stringify(c.expected)+' / '+JSON.stringify(c.actual)));
 planPanel.set(output);
}
export function initNlgUI(traceRoot,growthRoot,toast){
 const trace=details(traceRoot,'NATURAL LANGUAGE GENERATION / 자연어 생성');trace.open=true;
 const traceList=el('ul',undefined,'trace-list');trace.append(traceList);const traceJSON=jsonPanel(trace,toast,'생성 계획 및 검증 JSON');renderOutcome(traceList,null,traceJSON);
 const lab=details(traceRoot,'NLG LABORATORY / 생성 실험실');
 lab.append(el('p','실험실 문장은 예문이며 사용자 경험이나 기억으로 저장되지 않습니다. 미지원 조합은 생성하지 않거나 재분석 미검증으로 표시합니다.','micro'));
 const form=el('div',undefined,'nlg-grid');lab.append(form);
 const words=generationSupportedLemmas();const predicates=select(words.map(x=>[x,x]),'읽다');
 const search=field(form,'술어 검색',input('','예: 읽다'));
 search.addEventListener('input',()=>{const current=predicates.value;predicates.replaceChildren();for(const lemma of words.filter(x=>x.includes(search.value.trim())).slice(0,words.length)){const o=el('option',lemma);o.value=lemma;predicates.append(o);}if([...predicates.options].some(x=>x.value===current))predicates.value=current;});
 field(form,'술어 기본형',predicates);
 const subject=field(form,'주어 (빈칸: 생략)',input('나','예: 나, 선생님'));
 const theme=field(form,'목적어 / 명사 서술어',input('책','예: 책, 학생'));
 const when=field(form,'시간',input('어제','예: 어제, 내일'));
 const location=field(form,'장소',input('도서관','예: 도서관'));
 const role=field(form,'장소 역할',select([['location','행동 장소'],['source','출발점'],['destination','도착점']],'location'));
 const tense=field(form,'문법적 시제',select([['present','현재'],['past','과거'],['prospective','미래 예정'],['unknown','무표지']],'past'));
 const polarity=field(form,'긍정 / 부정',select([['positive','긍정'],['negative','부정']],'positive'));
 const modal=field(form,'양태',select([['','없음'],['desire','희망'],['progress','진행'],['ability','가능'],['inability','불가능'],['obligation','의무'],['prohibition','금지'],['prospective','예정']],'') );
 const speech=field(form,'말투',select([['polite','해요체'],['formal','하십시오체'],['casual','해체'],['plain','해라체']],'polite'));
 const purpose=field(form,'문장 유형',select([['statement','서술'],['question','질문'],['command','명령']],'statement'));
 const honorific=field(form,'주체 높임',select([['false','아니오'],['true','예']],'false'));
 const focus=field(form,'목적어 초점',select([['','없음'],['exclusive','만'],['additive','도']],'') );
 const sense=field(form,'묻다 의미 (다른 술어는 자동)',select([['','미확정'],['ask','질문하다'],['bury','땅에 묻다']],'') );
 const run=button('문장 생성');lab.append(run);
 const resultList=el('ul',undefined,'trace-list');lab.append(resultList);const labJSON=jsonPanel(lab,toast,'실험실 생성 계획 JSON');renderOutcome(resultList,null,labJSON);
 run.addEventListener('click',()=>{
  const who=subject.value.trim(),obj=theme.value.trim(),loc=location.value.trim(),lemma=predicates.value;
  const isCopula=['이다','아니다'].includes(lemma);const args=[];if(obj&&!isCopula)args.push({role:'theme',lemma:obj});if(loc)args.push({role:role.value,lemma:loc});
  const referent=['나','저'].includes(who)?'user':who==='로고스'?'logos':['너','당신'].includes(who)?'addressee':'third_party';
  const p={predicate:{lemma,complement:isCopula?obj:null,sense:lemma==='묻다'?(sense.value||null):null},subject:who?{lemma:who,referent,particle:['나','저'].includes(who)?'는':null}:null,arguments:args,time:{expression:when.value.trim()||null},tense:tense.value,polarity:polarity.value,modality:modal.value?[modal.value]:[],speechLevel:speech.value,purpose:purpose.value,honorific:honorific.value==='true',focus:focus.value&&obj&&!isCopula?[{type:focus.value,target:'theme',lemma:obj}]:[]};
  const output=generateSentence(p);renderOutcome(resultList,output,labJSON);lab.open=true;
 });
 const stats=generationStats();for(const [label,count] of [['생성 지원 용언 (대표 활용 가능)',stats.lemmas],['술어 프레임 중 생성 지원',stats.frameLemmas],['생성 규칙 등록',stats.rules],['조사 생성 규칙',stats.particleRules],['활용 규칙',stats.conjugationRules],['발화 목적',stats.purposes],['지원 말투',stats.speechLevels],['대화 전략 등록',stats.strategies]])growthRoot.append(el('li',label+' · '+count.toLocaleString('ko-KR')+'개'));
 return {render(output){renderOutcome(traceList,output,traceJSON);},reset(){renderOutcome(traceList,null,traceJSON);renderOutcome(resultList,null,labJSON);}};
}
