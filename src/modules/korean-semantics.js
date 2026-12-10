import {result} from '../core/text.js';
import {analyzeMorphology,particleOK} from './korean-morphology.js';
import {predicateFrames,predicateCollocations} from '../data/korean-predicate-frames.js';
import {grammaticalLabels,roleLabels,sentenceLabels,timeWords,timeUnits,timeModifiers,mannerWords,counters,numeralWords,placeWords,instrumentWords,unresolvedSenses} from '../data/korean-semantic-roles.js';

const limit = {input:1200, tokens:100, candidates:24, clauses:4};
const rules = Object.freeze({
 'sem.predicate.final':'종결형·기본형 술어 후보',
 'sem.predicate.group':'형태소 보조 용언 구문의 범위와 양태',
 'sem.predicate.future':'관형형과 예정 표현의 결합',
 'sem.predicate.frame':'등록 술어의 문장 성분과 역할 대응',
 'sem.predicate.case':'이동 도착점과 조사에 따른 후보 우선',
 'sem.collocation.walk':'경로 목적어와 걷다의 결합',
 'sem.collocation.call':'전화 목적어와 걸다의 결합',
 'sem.collocation.trip':'이동 목적을 나타내는 명사와 가다의 결합',
 'sem.collocation.visit':'마중과 가다의 결합',
 'sem.nominal.domain':'의미 사전의 한정 표제어와 형태소 조사 검증',
 'sem.nominal.case':'형태소 분석의 조사와 문장 성분',
 'sem.subject.topic':'명시 주어가 없는 개인 대명사 화제의 주체 후보',
 'sem.subject.contraction':'사람이 수행하는 술어와 대명사 축약 주격형',
 'sem.subject.omitted':'생략 주체나 화제의 문법 역할 유보',
 'sem.argument.bare':'목적격 조사가 생략된 단독 명사 후보',
 'sem.argument.ambiguity':'동형 어휘·경합하는 문장 성분과 역할',
 'sem.role.adposition':'조사와 술어 구조를 결합한 역할',
 'sem.role.time':'상대 시간 및 시간 구문',
 'sem.time.relation':'시간 표현과 술어 시제를 대조한 사건 시점',
 'sem.time.scope':'연결된 절 사이의 시간 범위',
 'sem.role.quantity':'수량 표현과 단위 명사',
 'sem.role.manner':'방법·정도 부사',
 'sem.role.companion':'연결 조사와 함께/같이',
 'sem.focus.particle':'보조사의 한정·포함과 의미 초점',
 'sem.query.wh':'의문 표현이 요청하는 역할',
 'sem.query.polar':'의문형 어미 또는 의문 부호',
 'sem.scope.clauses':'접속 어미 및 제한된 절 분리',
 'sem.scope.connective':'명사 조사와 용언 접속 어미의 경합',
 'sem.scope.matrix':'종결절의 양태나 지시가 앞 절에 적용될 가능성',
 'sem.mood.ambiguous':'해체·해요체의 서술과 명령 경합',
 'sem.scope.unsupported':'인용·관계절·불완전 범위의 확정 유보',
 'sem.scope.limits':'입력·토큰·후보·절 제한'
});

const predicates = new Set(['동사','형용사','보조 용언']);
const nominal = new Set(['명사','고유 명사','대명사','의존명사','수사']);
const clauseRelations = {고:'sequence', '지만':'contrast', 'cause/sequence':'cause_or_sequence', conditional:'condition'};
const groupModals = {desire:'desire', progress:'progress', ability:'ability', inability:'inability', obligation:'obligation', prohibition:'prohibition'};
const negativeGroups = new Set(['negative','inability','prohibition']);
const focusParticles = new Map([['만','exclusive'],['도','additive']]);
const focusLabels = {exclusive:'한정',additive:'포함'};
const nonActualEvents = new Set(['requested','proposed','prospective','intention','desire','ability',
 'inability','progress','obligation','prohibition']);
const temporalLabels = {past:'과거',future:'미래',conflict:'시간 표현과 시제 경합',unknown:'미확정'};
const dayParts = new Set(['오전','오후','아침','점심','저녁','밤','새벽','낮']);
const subjectParticles = new Set(['이','가','께서']);
const objectParticles = new Set(['을','를']);
const topicParticles = new Set(['은','는']);
const recipientParticles = new Set(['에게','한테','께']);
const sourceParticles = new Set(['에게서','한테서','으로부터']);
const conjunctionParticles = new Set(['와','과','하고','이랑','랑']);
const futureEndings = /^(?:거(?:야|예요|니)|건가요|것(?:이다|이야|이에요|입니다|입니까|이니|인가요))$/;
const referents = new Map([['나','user'],['저','user'],['너','addressee'],['당신','addressee'],['로고스','logos']]);
const whWords = new Map([['언제','time'],['왜','reason'],['어떻게','manner']]);
const scopeSensitiveAuxiliaries = new Set(['싶다','않다','못하다','말다','보다','주다','버리다','두다','놓다','내다']);
const semanticParticles = ['에게서','한테서','으로부터','에게','한테','에서','으로','께서','까지','부터','에','로','이','가','은','는','을','를','께','와','과'];
const statusLabels = {resolved:'규칙 내 분석 완료', ambiguous:'후보 경합', partial:'부분 분석', unknown:'분석 불가'};
const epistemicLabels = {user_report:'사용자 진술', query:'질문', directive:'지시', conditional:'조건', undetermined:'판단 유보'};
const modalLabels = {desire:'희망', progress:'진행', ability:'가능', inability:'불가능', obligation:'의무', prohibition:'금지', prospective:'예정', intention:'의지·추측'};

function evidence(state, start, end, ruleId) {
 const from = state.tokens[start].offset;
 const to = state.tokens[end - 1].end;
 return {text:state.input.slice(from, to), tokenRange:[start,end], offset:from, end:to, ruleId};
}

function note(frame, id) {
 if (!frame.appliedRules.includes(id)) frame.appliedRules.push(id);
}

function issue(frame, code, detail={}) {
 frame.unresolved.push({code,...detail});
}

function binding(frame, state, unit, ruleId, explicit=true) {
 note(frame, ruleId);
 return {lemma:unit.lemma, referent:referents.get(unit.lemma) ?? null, explicit, ...evidence(state, unit.start, unit.end, ruleId)};
}

function addRole(frame, state, role, unit, ruleId, explicit=true) {
 const value = binding(frame,state,unit,ruleId,explicit);
 (frame.roles[role] ??= []).push(value);
 return value;
}

function addComponent(frame, state, role, unit) {
 (frame.components[role] ??= []).push(binding(frame,state,unit,'sem.nominal.case'));
}

function isPredicate(candidate) {
 return candidate.kind === 'predicate' || candidate.kind === 'copula' ||
  candidate.kind === 'dictionary' && predicates.has(candidate.pos);
}

function nominalOptions(token) {
 const options = token.candidates.filter(c => c.kind === 'nominal');
 if (options.length) return options;
 if (token.surface === '누가') return [{lemma:'누구', particles:[{surface:'가'}]}];
 const dictionary = token.candidates.filter(c => c.kind === 'dictionary' && nominal.has(c.pos));
 if (dictionary.length) return dictionary;
 for (const particle of semanticParticles) {
  if (!token.surface.endsWith(particle)) continue;
  const lemma=token.surface.slice(0,-particle.length);
  if ((lemma==='로고스' || placeWords.has(lemma) || instrumentWords.has(lemma)) && particleOK(lemma,particle)) {
   return [{lemma,particles:[{surface:particle}], features:{semanticDomain:true}}];
  }
 }
 return [];
}

function primaryNominal(token) {
 const options = nominalOptions(token);
 return options.length === 1 ? options[0] : null;
}

function asUnit(index, end, lemma) {
 return {start:index,end,lemma};
}

function particleOf(candidate) {
 const particles = candidate?.particles ?? [];
 return particles.find(p => !focusParticles.has(p.surface))?.surface;
}

function temporalUnit(state, index, end) {
 const token = state.tokens[index];
 const current = primaryNominal(token);
 const head = current?.lemma ?? token.surface;
 const particle = particleOf(current);
 const next = index + 1 < end ? primaryNominal(state.tokens[index+1]) : null;
 if (next && (!particleOf(next) || ['에','은','는','부터','까지'].includes(particleOf(next)))) {
  if (/^\d{1,4}$/.test(token.surface) && timeUnits.has(next.lemma) ||
      timeModifiers.has(head) && timeUnits.has(next.lemma) ||
      ['오늘','어제','내일','모레','그제'].includes(head) && dayParts.has(next.lemma)) {
   return {...asUnit(index,index+2,`${head} ${next.lemma}`),particle:particleOf(next),particles:next.particles,kind:'time'};
  }
 }
 if (['오전','오후'].includes(head) && index+2<end && /^\d{1,2}$/.test(state.tokens[index+1].surface)) {
  const unit = primaryNominal(state.tokens[index+2]);
  if (unit?.lemma === '시' && (!particleOf(unit) || particleOf(unit)==='에')) {
   return {...asUnit(index,index+3,`${head} ${state.tokens[index+1].surface} 시`),particle:particleOf(unit),particles:unit.particles,kind:'time'};
  }
 }
 if (timeWords.has(head) && (head!=='밤' || particle) &&
     (!particle || ['에','은','는','부터','까지'].includes(particle))) {
  return {...asUnit(index,index+1,head),particle,particles:current?.particles,kind:'time'};
 }
 return null;
}

function extractUnits(state, start, end) {
 const units = [];
 for (let i=start; i<end;) {
  const token = state.tokens[i];
  const n = primaryNominal(token);
  const next = i+1<end ? state.tokens[i+1] : null;
  const nextNominal = next && primaryNominal(next);
  const nextHead = nextNominal?.lemma ?? next?.surface;
  const lastParticle = particleOf(nextNominal);
  let unit = temporalUnit(state,i,end);
  if (!unit && next && counters.has(nextHead) &&
      (numeralWords.has(token.surface) || /^\d{1,6}$/.test(token.surface))) {
   unit = {...asUnit(i,i+2,`${token.surface} ${nextHead}`),kind:'quantity',wh:token.surface==='몇'?'quantity':null,particle:lastParticle,particles:nextNominal?.particles};
  }
  const companionParticle = particleOf(n);
  if (!unit && next && conjunctionParticles.has(companionParticle) && ['함께','같이'].includes(next.surface)) {
   unit = {...asUnit(i,i+2,n.lemma),kind:'companion'};
  }
  if (!unit) {
   const options = nominalOptions(token);
   const wh = whWords.get(token.surface);
   if (wh) unit = {...asUnit(i,i+1,token.surface),kind:'wh',wh};
   else if (token.status === 'punctuation') unit = {...asUnit(i,i+1,token.surface),kind:'punctuation'};
   else if (options.length > 1) unit = {...asUnit(i,i+1,token.surface),kind:'ambiguous',options};
   else if (n?.particles?.length || n && !mannerWords.has(token.surface)) {
    unit = {...asUnit(i,i+1,n.lemma),kind:'nominal',particle:particleOf(n),particles:n.particles ?? [],semanticDomain:n.features?.semanticDomain};
   } else if (mannerWords.has(token.surface)) unit = {...asUnit(i,i+1,token.surface),kind:'manner'};
   else unit = {...asUnit(i,i+1,token.surface),kind:'unknown'};
  }
  units.push(unit);
  i=unit.end;
 }
 return units;
}

function candidateOf(candidate, start, end, ruleId) {
 return {lemma:candidate.kind==='copula'?'이다':candidate.lemma,
  complement:candidate.kind==='copula'?candidate.lemma:null, pos:candidate.pos,
  features:candidate.features, start,end,ruleId, groupId:null};
}

function collectHeads(state, start, end, connective) {
 const last = state.tokens[end-1];
 const choices = [];
 for (const group of state.groups) {
  if (group.end !== end-1 || group.start < start) continue;
  if (connective ? group.features.connection !== connective : group.features.connection) continue;
  choices.push({...candidateOf({lemma:group.lemma, features:group.features},group.start,end,'sem.predicate.group'),groupId:group.id});
 }
 if (!connective && end-start>1 && futureEndings.test(last.surface) &&
     /^\s+$/.test(state.input.slice(state.tokens[end-2].end,last.offset))) {
  const final = last.candidates.find(c=>c.kind==='copula' && ['거','것'].includes(c.lemma));
  for (const candidate of state.tokens[end-2].candidates) {
   if (isPredicate(candidate) && candidate.features.connection==='prospective') {
    const features = {...final?.features,tense:'prospective'};
    if (last.surface==='건가요') Object.assign(features,{speech:'polite',mood:'question'});
    if (!features.speech) features.speech='casual';
    if (last.surface.endsWith('니')) features.mood='question';
    choices.push({...candidateOf({...candidate,features},end-2,end,'sem.predicate.future'),groupId:'prospective'});
   }
  }
 }
 if (!choices.length) {
  for (const candidate of last.candidates) {
   if (!isPredicate(candidate)) continue;
   if (connective ? candidate.features.connection !== connective : candidate.features.connection) continue;
   choices.push(candidateOf(candidate,end-1,end,'sem.predicate.final'));
  }
 }
 const distinct = [...new Map(choices.map(c=>[JSON.stringify([c.lemma,c.complement,c.start,c.groupId,c.features]),c])).values()];
 if (distinct.length > limit.candidates) state.limited = true;
 return distinct.slice(0,limit.candidates);
}

function preference(choices, units) {
 if (choices.length<2) return null;
 const lemmas = new Set(choices.map(c=>c.lemma));
 const objects = units.filter(u=>objectParticles.has(u.particle));
 for (const rule of predicateCollocations) {
  if (lemmas.size===rule.lemmas.length && rule.lemmas.every(lemma=>lemmas.has(lemma)) &&
      objects.length===1 && rule.heads.includes(objects[0].lemma)) return rule;
 }
 if (!objects.length && units.some(u=>['에','으로','로'].includes(u.particle) &&
      placeWords.has(u.lemma) && !instrumentWords.has(u.lemma))) {
  const moving = choices.filter(c=>predicateFrames.get(c.lemma)?.type==='motion');
  if (moving.length===1 && choices.every(c=>c.start===moving[0].start && c.groupId===moving[0].groupId)) {
   return {prefer:moving[0].lemma,ruleId:'sem.predicate.case'};
  }
 }
 return null;
}

function describeHead(state, head, selectionRule=head.ruleId) {
 const profile = predicateFrames.get(head.lemma);
 return {lemma:head.lemma, type:profile?.type ?? 'unknown', complement:head.complement,
  features:{...head.features}, construction:head.groupId, selectionRule,
  ...evidence(state,head.start,head.end,head.ruleId)};
}

function frameBase() {
 return {sentenceType:'unknown',subject:null,topic:null,predicate:null,components:{},roles:{},
  tense:'unknown',temporalRelation:'unknown',temporalEvidence:[],polarity:'unknown',modality:[],speechLevel:'unknown',honorific:null, focus:[],
  query:null,analysisStatus:'unknown',epistemicStatus:'undetermined',eventStatus:'undetermined',
  alternatives:[],unresolved:[],appliedRules:[]};
}

function adpositionRoles(frame, profile, unit, units) {
 const {particle,lemma} = unit;
 if (recipientParticles.has(particle)) {
  if (profile?.type==='transfer') return ['recipient'];
  if (profile?.type==='receipt') return ['provider'];
  return [];
 }
 if (sourceParticles.has(particle)) {
  if (profile?.type==='receipt') return ['provider'];
  if (profile?.type==='motion') return ['source'];
  return [];
 }
 if (particle==='에서') {
  if (!profile) return ['location','source'];
  if (profile.type!=='motion') return ['location'];
  const hasEndpoint = units.some(u=>u!==unit && ['에','으로','로','까지'].includes(u.particle) && placeWords.has(u.lemma));
  if (hasEndpoint || ['출발하다','떠나다','가다','오다','돌아가다','돌아오다','도착하다'].includes(frame.predicate.lemma)) return ['source'];
  return ['source','location'];
 }
 if (particle==='에' && (placeWords.has(lemma) || profile?.type==='motion')) {
  return profile?.type==='motion'?['destination']:profile?['location']:['location','destination'];
 }
 if (['로','으로'].includes(particle)) {
  if (profile?.type==='motion' && placeWords.has(lemma) && !instrumentWords.has(lemma)) return ['destination'];
  if (instrumentWords.has(lemma) && !placeWords.has(lemma) && (profile?.instruments || profile?.type==='motion')) {
   return unresolvedSenses.has(lemma) ? ['instrument','manner'] : ['instrument'];
  }
  return profile?.type==='motion' ? ['destination','instrument','manner'] : ['instrument','manner'];
 }
 if (particle==='까지' && profile?.type==='motion' && placeWords.has(lemma)) return ['destination'];
 return [];
}

function classifyArguments(frame, state, units, profile) {
 const queries = [];
 for (const original of units) {
  let unit=original;
  if (unit.kind==='ambiguous' && profile?.subjectRole && profile.subjectRole!=='theme') {
   const contracted=unit.options.find(option=>option.features?.contracted && subjectParticles.has(particleOf(option)));
   if (contracted) {
    const details=evidence(state,unit.start,unit.end,'sem.subject.contraction');
    note(frame,'sem.subject.contraction');
    frame.alternatives.push({kind:'nominal',...details,candidates:unit.options.filter(option=>option!==contracted)
     .map(option=>({lemma:option.lemma,particles:option.particles.map(p=>p.surface)}))});
    unit={...unit,kind:'nominal',lemma:contracted.lemma,particle:particleOf(contracted),particles:contracted.particles};
   }
  }
  const {kind,particle,lemma} = unit;
  if (unit.semanticDomain) note(frame,'sem.nominal.domain');
  const topic = topicParticles.has(particle) || unit.particles?.some(p=>topicParticles.has(p.surface));
  if (topic) addComponent(frame,state,'topic',unit);
  if (subjectParticles.has(particle)) addComponent(frame,state,'subject',unit);
  if (objectParticles.has(particle)) addComponent(frame,state,'object',unit);

  let requestedRole = unit.wh;
  if (lemma==='누구' && subjectParticles.has(particle)) requestedRole = profile?.subjectRole ?? 'subject';
  if (['무엇','뭐','누구'].includes(lemma) && objectParticles.has(particle)) requestedRole = 'object';
  if (lemma==='누구' && recipientParticles.has(particle)) requestedRole = profile?.type==='receipt'?'provider':'recipient';
  if (lemma==='누구' && sourceParticles.has(particle) && profile?.type==='receipt') requestedRole = 'provider';
  if (lemma==='어디') {
   const choices = adpositionRoles(frame,profile,unit,units);
   requestedRole = choices.length===1 ? choices[0] : 'location';
   if (choices.length>1) {
    frame.alternatives.push({kind:'query-role',roles:choices,...evidence(state,unit.start,unit.end,'sem.query.wh')});
    issue(frame,'role-candidates',evidence(state,unit.start,unit.end,'sem.query.wh'));
   }
  }
  if (requestedRole && frame.sentenceType==='question') {
   queries.push({requestedRole,...binding(frame,state,unit,'sem.query.wh')});
   continue;
  }
  if (requestedRole || ['누구','무엇','뭐','어디','언제','왜','몇'].includes(lemma)) {
   issue(frame,'unresolved-interrogative',evidence(state,unit.start,unit.end,'sem.query.wh'));
   continue;
  }
  if (kind==='time') addRole(frame,state,'time',unit,'sem.role.time');
  else if (kind==='quantity') addRole(frame,state,'quantity',unit,'sem.role.quantity');
  else if (kind==='companion') addRole(frame,state,'companion',unit,'sem.role.companion');
  else if (kind==='manner') addRole(frame,state,'manner',unit,'sem.role.manner');
  else if (kind==='ambiguous') {
   note(frame,'sem.argument.ambiguity');
   issue(frame,'nominal-candidates',evidence(state,unit.start,unit.end,'sem.argument.ambiguity'));
   frame.alternatives.push({kind:'nominal',...evidence(state,unit.start,unit.end,'sem.argument.ambiguity'),
    candidates:unit.options.map(c=>({lemma:c.lemma,particles:c.particles?.map(p=>p.surface) ?? []}))});
  } else if (kind==='unknown') issue(frame,'unparsed-token',evidence(state,unit.start,unit.end,'sem.scope.unsupported'));
  else if (kind==='nominal' && unresolvedSenses.has(lemma)) {
   note(frame,'sem.argument.ambiguity');
   issue(frame,'lexical-sense', {lemma,...evidence(state,unit.start,unit.end,'sem.argument.ambiguity')});
  }
  if (kind!=='nominal' || subjectParticles.has(particle) || objectParticles.has(particle) ||
      topicParticles.has(particle)) continue;

  const choices = adpositionRoles(frame,profile,unit,units);
  if (choices.length===1) addRole(frame,state,choices[0],unit,'sem.role.adposition',false);
  else if (choices.length>1) {
   note(frame,'sem.role.adposition');
   frame.alternatives.push({kind:'role',roles:choices,...evidence(state,unit.start,unit.end,'sem.role.adposition')});
   issue(frame,'role-candidates',evidence(state,unit.start,unit.end,'sem.role.adposition'));
  } else if (particle) {
   issue(frame,'unmapped-particle',evidence(state,unit.start,unit.end,'sem.nominal.case'));
  }
 }
 if (frame.sentenceType==='question') {
  if (!queries.length) note(frame,'sem.query.polar');
  frame.query = {type:queries.length?'wh':'polar', requestedRole:queries[0]?.requestedRole ?? 'event_occurrence',
   requestedRoles:queries.map(q=>q.requestedRole), evidence:queries, about:'unknown'};
 }
}

function bindCoreRoles(frame, state, units, profile) {
 frame.topic = frame.components.topic?.length===1 ? frame.components.topic[0] : null;
 const subjects = frame.components.subject ?? [];
 const objects = frame.components.object ?? [];
 const bare = units.filter(u=>u.kind==='nominal' && !u.particles.length && !u.particle);
 if (subjects.length===1 && subjects[0].lemma!=='누구') frame.subject=subjects[0];
 else if (!subjects.length && frame.topic && referents.has(frame.topic.lemma) &&
          units.some(u=>topicParticles.has(u.particle) && u.start===frame.topic.tokenRange[0])) {
  const [start,end] = frame.topic.tokenRange;
  frame.subject = binding(frame,state,asUnit(start,end,frame.topic.lemma),'sem.subject.topic',false);
 }
 if (!frame.subject && !subjects.some(s=>s.lemma==='누구')) {
  note(frame,'sem.subject.omitted');
  issue(frame,subjects.length>1?'multiple-subjects':'subject-unresolved');
 }
 if (profile && frame.subject) {
  const [start,end] = frame.subject.tokenRange;
  if (profile.subjectRole) {
   addRole(frame,state,profile.subjectRole,asUnit(start,end,frame.subject.lemma),'sem.predicate.frame',false);
  } else if (profile.type==='perception') {
   const details = evidence(state,start,end,'sem.predicate.frame');
   frame.alternatives.push({kind:'role',roles:['agent','experiencer'],...details});
   issue(frame,'role-candidates',details);
  }
 }

 if (objects.length===1 && profile?.objectRole && !['누구','무엇','뭐'].includes(objects[0].lemma)) {
  const [start,end] = objects[0].tokenRange;
  addRole(frame,state,profile.objectRole,asUnit(start,end,objects[0].lemma),'sem.predicate.frame',false);
 } else if (objects.length>1) issue(frame,'multiple-objects');
 else if (objects.length===1 && !profile?.objectRole && profile?.type==='motion') {
  const [start,end] = objects[0].tokenRange;
  const object = objects[0];
  if (frame.predicate.lemma==='걷다' || frame.predicate.lemma==='건너다') {
   addRole(frame,state,'path',asUnit(start,end,object.lemma),'sem.predicate.frame',false);
  } else if (['가다','오다'].includes(frame.predicate.lemma) && placeWords.has(object.lemma)) {
   addRole(frame,state,'destination',asUnit(start,end,object.lemma),'sem.predicate.frame',false);
  } else if (!['여행','출장','산책','등산','마중'].includes(object.lemma)) issue(frame,'motion-object-unresolved');
 }
 if (bare.length===1 && !objects.length && profile?.objectRole &&
     !['누구','무엇','뭐','어디'].includes(bare[0].lemma)) {
  const details = evidence(state,bare[0].start,bare[0].end,'sem.argument.bare');
  note(frame,'sem.argument.bare');
  frame.alternatives.push({kind:'implicit-case',component:'object',role:profile.objectRole,lemma:bare[0].lemma,...details});
  issue(frame,'implicit-case',details);
 } else for (const unit of bare) issue(frame,'unattached-nominal',evidence(state,unit.start,unit.end,'sem.argument.bare'));

 if (frame.query && frame.subject) {
  frame.query.about = frame.subject.referent ?? 'third_party';
 }
}

function bindFocus(frame, state, units, profile) {
 const focusedUnits = units.filter(unit=>unit.particles?.some(p=>focusParticles.has(p.surface)));
 for (const unit of focusedUnits) {
  const matchesUnit = value=>value.tokenRange[0]===unit.start && value.tokenRange[1]===unit.end;
  const roles = Object.keys(frame.roles).filter(role=>frame.roles[role].some(matchesUnit));
  const components = Object.keys(frame.components).filter(role=>frame.components[role].some(matchesUnit));
  const candidateRoles = frame.alternatives.filter(item=>item.kind==='role' &&
   item.tokenRange[0]===unit.start && item.tokenRange[1]===unit.end).flatMap(item=>item.roles);
  if (!roles.length && !components.length && !unit.particle && unit.kind==='nominal' && profile) {
   if (!frame.subject && profile.subjectRole) candidateRoles.push(profile.subjectRole);
   if (!frame.components.object?.length && !frame.roles[profile.objectRole]?.length && profile.objectRole) {
    candidateRoles.push(profile.objectRole);
   }
   if (profile.type==='transfer' && !frame.roles.recipient?.length) candidateRoles.push('recipient');
   if (profile.type==='receipt' && !frame.roles.provider?.length) candidateRoles.push('provider');
   if (profile.instruments && instrumentWords.has(unit.lemma)) candidateRoles.push('instrument');
   if (placeWords.has(unit.lemma)) candidateRoles.push(profile.type==='motion'?'destination':'location');
   if (candidateRoles.length===1 && candidateRoles[0]===profile.objectRole &&
       frame.subject && focusedUnits.length===1 && !units.some(u=>u.kind==='nominal' && !u.particles.length)) {
    roles.push(profile.objectRole);
    addRole(frame,state,profile.objectRole,unit,'sem.focus.particle',false);
   }
  }
  const target = roles.length===1 ? roles[0] : !roles.length && !candidateRoles.length && components.length===1 ? components[0] : null;
  const targetCandidates = target ? [] : [...new Set([...roles,...candidateRoles,...components])];
  const details = evidence(state,unit.start,unit.end,'sem.focus.particle');
  note(frame,'sem.focus.particle');
  for (const {surface:marker} of unit.particles) {
   if (focusParticles.has(marker)) {
    frame.focus.push({type:focusParticles.get(marker),marker,target,targetCandidates,lemma:unit.lemma,...details});
   }
  }
  if (!target) issue(frame,'focus-target-unresolved',details);
 }
}

function resolveSpeechAmbiguity(frame, state, head, relation, emphatic) {
 if ((relation && relation!=='main') || frame.sentenceType!=='statement') return;
 const honorificEnding = head.features.honorific && state.tokens[head.end-1].surface.endsWith('세요');
 const profile = predicateFrames.get(head.lemma);
 const action = head.pos==='동사' || profile && !['state','experience'].includes(profile.type);
 const flexibleEnding = action && !head.features.tense && !head.features.modal &&
  (!head.groupId || head.groupId==='negative') && ['casual','polite'].includes(head.features.speech);
 const explicitReport = frame.subject && (frame.subject.referent==='user' ||
  frame.subject.explicit && !emphatic && !['addressee','logos'].includes(frame.subject.referent));
 if (!honorificEnding && (!flexibleEnding || explicitReport)) return;
 const details = evidence(state,head.start,head.end,'sem.mood.ambiguous');
 frame.alternatives.push({kind:'speech-act',...details,candidates:[
  {sentenceType:'statement',epistemicStatus:'user_report',eventStatus:frame.eventStatus},
  {sentenceType:'command',epistemicStatus:'directive',eventStatus:'requested'}
 ]});
 frame.sentenceType='unknown';
 frame.epistemicStatus='undetermined';
 frame.eventStatus='undetermined';
 note(frame,'sem.mood.ambiguous');
 issue(frame,honorificEnding?'honorific-mood-ambiguous':'speech-act-ambiguous',details);
}

function classifySpeech(frame, head, hasQuestion, relation) {
 const features = head.features;
 const modal = groupModals[head.groupId] ?? (head.groupId==='prospective'?'prospective':features.modal);
 frame.tense = features.tense ?? 'unknown';
 frame.speechLevel = features.speech ?? 'unknown';
 frame.honorific = features.honorific ?? null;
 frame.polarity = negativeGroups.has(head.groupId) || head.lemma==='아니다' ? 'negative':'positive';
 frame.modality = modal ? [modal] : [];
 if (hasQuestion || features.mood==='question') frame.sentenceType='question';
 else if (head.groupId==='prohibition' || features.mood==='command') frame.sentenceType='command';
 else if (features.mood==='proposal') frame.sentenceType='proposal';
 else frame.sentenceType='statement';

 if (relation==='condition') frame.epistemicStatus='conditional';
 else if (frame.sentenceType==='question') frame.epistemicStatus='query';
 else if (['command','proposal'].includes(frame.sentenceType)) frame.epistemicStatus='directive';
 else frame.epistemicStatus='user_report';

 if (relation==='condition') frame.eventStatus='hypothetical';
 else if (frame.sentenceType==='question') frame.eventStatus='queried';
 else if (frame.sentenceType==='proposal') frame.eventStatus='proposed';
 else if (frame.sentenceType==='command' && modal!=='prohibition') frame.eventStatus='requested';
 else if (modal) frame.eventStatus=modal;
 else if (frame.polarity==='negative') frame.eventStatus='negated';
 else frame.eventStatus='reported';
}

function analyzeClause(state, start, end, {connective,relation,question=false,emphatic=false}={}) {
 const frame = frameBase();
 const choices = collectHeads(state,start,end,connective);
 if (!choices.length) {
  frame.sentenceType=question?'question':'unknown';
  frame.epistemicStatus=relation==='condition'?'conditional':question?'query':'undetermined';
  frame.eventStatus=relation==='condition'?'hypothetical':question?'queried':'undetermined';
  issue(frame,'predicate-unresolved',evidence(state,start,end,'sem.predicate.final'));
  return frame;
 }
 const units = extractUnits(state,start,Math.min(...choices.map(c=>c.start)));
 const favored = preference(choices,units);
 const remaining = favored ? choices.filter(c=>c.lemma===favored.prefer) : choices;
 const head = remaining.length===1 ? remaining[0] : null;
 const exemplar = head ?? remaining[0];
 note(frame,exemplar.ruleId);
 if (favored) note(frame,favored.ruleId);
 if (head) frame.predicate=describeHead(state,head,favored?.ruleId ?? head.ruleId);
 for (const candidate of choices) {
  if (head!==candidate) frame.alternatives.push({kind:'predicate',...describeHead(state,candidate)});
 }
 if (!head) {
  issue(frame,'predicate-candidates');
  const interpretations = remaining.map(c=>{
   const candidateFrame = frameBase();
   classifySpeech(candidateFrame,c,question,relation);
   return candidateFrame;
  });
  for (const key of ['sentenceType','tense','polarity','modality','speechLevel','honorific','epistemicStatus','eventStatus']) {
   if (interpretations.every(c=>JSON.stringify(c[key])===JSON.stringify(interpretations[0][key]))) frame[key]=interpretations[0][key];
  }
  if (frame.eventStatus==='reported') frame.eventStatus='undetermined';
 } else {
  classifySpeech(frame,head,question,relation);
  frame.components.predicate=[frame.predicate];
 }

 const profile = head && predicateFrames.get(head.lemma);
 if (profile) note(frame,'sem.predicate.frame');
 else if (head) issue(frame,'predicate-frame-unavailable',{lemma:head.lemma});
 classifyArguments(frame,state,units,profile);
 bindCoreRoles(frame,state,units,profile);
 bindFocus(frame,state,units,profile);
 for (const candidate of head?[head]:remaining) resolveSpeechAmbiguity(frame,state,candidate,relation,emphatic);
 if (frame.query?.type==='wh' && frame.query.about==='unknown' && frame.components.subject?.some(s=>s.lemma==='누구')) {
  frame.query.about='requested_subject';
 }

 const scopeUnknown = units.some(u=>u.kind==='unknown'||u.kind==='punctuation') ||
  state.tokens.slice(start,exemplar.start).some(t=>!primaryNominal(t) &&
   t.candidates.some(c=>isPredicate(c)&&c.features.connection==='adnominal') &&
   !t.candidates.some(c=>c.kind==='dictionary'));
 if (scopeUnknown) {
  note(frame,'sem.scope.unsupported');
  if (frame.eventStatus==='reported') frame.eventStatus='undetermined';
 }
 const ambiguity = ['predicate-candidates','role-candidates','lexical-sense','nominal-candidates','multiple-subjects','multiple-objects','speech-act-ambiguous','honorific-mood-ambiguous'];
 if (scopeUnknown || frame.unresolved.some(u=>!ambiguity.includes(u.code))) {
  frame.analysisStatus='partial';
 } else frame.analysisStatus=frame.unresolved.length?'ambiguous':'resolved';
 return frame;
}

function clauseBoundaries(state, end) {
 const boundaries = [];
 let unsupported = false;
 const spans = new Map();
 for (const group of state.groups) {
  for (let index=group.start; index<=group.end; index++) {
   const span = `${group.start}:${group.end}`;
   if (spans.has(index) && spans.get(index)!==span) unsupported=true;
   spans.set(index,span);
  }
 }
 for (let index=0; index<end-1; index++) {
  const token = state.tokens[index];
  if (state.groups.some(g=>g.start<=index && g.end>index)) continue;
  const nominalReading=nominalOptions(token).filter(c=>c.particles?.length);
  const connections = [...new Set(token.candidates.filter(isPredicate).map(c=>c.features.connection)
   .filter(c=>Object.hasOwn(clauseRelations,c)))];
  if (connections.length===1) {
   const connection=connections[0];
   const next=state.tokens[index+1];
   const hasFollowingAuxiliary=state.tokens[index+1].candidates.some(c=>
    isPredicate(c) && scopeSensitiveAuxiliaries.has(c.lemma));
   if (connection==='고' && hasFollowingAuxiliary) unsupported=true;
   boundaries.push({end:index+1,connective:connection,relation:clauseRelations[connection],
    nominalReading, competingCoordination:nominalReading.length>0 && (['함께','같이'].includes(next.surface) || nominalOptions(next).some(c=>{
     const particle=particleOf(c);
     return subjectParticles.has(particle) || objectParticles.has(particle) || topicParticles.has(particle);
    }))});
  }
  if (nominalReading.length && !connections.length) continue;
  if (token.candidates.some(c=>isPredicate(c) && ['지','아야/어야'].includes(c.features.connection))) unsupported=true;
  if (connections.length>1 || token.candidates.some(c=>isPredicate(c) && c.features.connection==='adnominal' &&
      !token.candidates.some(other=>other.kind==='dictionary') &&
      !(index===end-2 && futureEndings.test(state.tokens[end-1].surface)))) unsupported = true;
  if (token.status==='punctuation') unsupported = true;
 }
 return {boundaries,unsupported};
}

function recordConnectiveAmbiguity(frame, state, boundary) {
 if (!boundary.nominalReading?.length) return;
 const details = evidence(state,boundary.end-1,boundary.end,'sem.scope.connective');
 note(frame,'sem.scope.connective');
 frame.alternatives.push({kind:'connective',...details,candidates:[
  {kind:'predicate',lemma:frame.predicate?.lemma ?? null,relation:boundary.relation},
  ...boundary.nominalReading.map(c=>({kind:'nominal',lemma:c.lemma,particles:c.particles.map(p=>p.surface)}))
 ]});
 if (boundary.competingCoordination) {
  if (frame.analysisStatus==='resolved') frame.analysisStatus='ambiguous';
  if (frame.epistemicStatus==='user_report') {
   frame.epistemicStatus='undetermined';
   frame.eventStatus='undetermined';
  }
  issue(frame,'connective-ambiguity',details);
 }
}

function relativeTime(lemma) {
 const head = lemma.split(' ')[0];
 if (['내일','모레','다음'].includes(head)) return 'future';
 if (['어제','그제','방금','아까','지난'].includes(head)) return 'past';
 return null;
}

function applyTemporalRelation(frame) {
 const ruleId = 'sem.time.relation';
 const times = (frame.roles.time ?? []).flatMap(value=>{
  const relation = relativeTime(value.lemma);
  return relation ? [{...value,ruleId,source:'time-expression',relation}] : [];
 });
 const tenseRelation = {past:'past',prospective:'future'}[frame.tense];
 const predicate = frame.predicate ?? frame.alternatives.find(item=>item.kind==='predicate');
 if (tenseRelation && predicate) {
  const {text,tokenRange,offset,end} = predicate;
  times.push({text,tokenRange,offset,end,ruleId,source:'predicate-tense',relation:tenseRelation});
 }
 if (!times.length) return;
 frame.temporalEvidence = times;
 note(frame,ruleId);
 if (times.some(time=>time.relation!==times[0].relation)) {
  frame.temporalRelation = 'conflict';
  if (['reported','negated','prospective'].includes(frame.eventStatus)) frame.eventStatus = 'undetermined';
  frame.analysisStatus = 'partial';
  issue(frame,'temporal-conflict',times[0]);
 } else {
  frame.temporalRelation = times[0].relation;
  if (frame.temporalRelation==='future' && ['reported','negated'].includes(frame.eventStatus)) {
   frame.eventStatus = 'prospective';
  }
 }
}

function applyTemporalScope(clauses) {
 const ruleId = 'sem.time.scope';
 for (let i=1; i<clauses.length; i++) {
  const before = clauses[i-1], after = clauses[i];
  if (after.temporalRelation!=='unknown' || !after.predicate) continue;
  const sharedCandidate = before.relation==='sequence' && before.alternatives.find(item=>item.kind==='temporal-scope');
  const localAnchor = before.temporalRelation==='future' && before.eventStatus==='prospective' &&
   before.temporalEvidence.find(item=>['time-expression','inherited-time'].includes(item.source));
  const anchor = localAnchor || sharedCandidate;
  if (!anchor) continue;
  const beforeActor = before.subject ?? before.topic;
  const afterActor = after.subject ?? after.topic;
  const sharedActor = !afterActor || afterActor.lemma===beforeActor?.lemma;
  const prefixTime = anchor.source==='inherited-time' || anchor.tokenRange[0]===before.span.tokenRange[0] ||
   beforeActor?.tokenRange[0]===before.span.tokenRange[0] && beforeActor.tokenRange[1]===anchor.tokenRange[0];
  const {text,tokenRange,offset,end} = anchor;
  const details = {text,tokenRange,offset,end,ruleId,source:'inherited-time',relation:'future'};
  note(after,ruleId);
  if (localAnchor && before.relation==='sequence' && sharedActor && prefixTime && !after.roles.time?.length) {
   after.temporalRelation = 'future';
   after.temporalEvidence.push(details);
   if (['reported','negated'].includes(after.eventStatus)) after.eventStatus = 'prospective';
   continue;
  }
  after.alternatives.push({kind:'temporal-scope',...details,candidates:[
   {scope:'local',temporalRelation:'unknown'},
   {scope:'shared',temporalRelation:'future'}
  ]});
  if (['reported','negated'].includes(after.eventStatus)) after.eventStatus = 'undetermined';
  if (after.analysisStatus==='resolved') after.analysisStatus = 'ambiguous';
  issue(after,'temporal-scope-ambiguous',details);
 }
}

function applyMatrixScope(state, clauses) {
 const main = clauses.at(-1);
 const directiveCandidate = main.alternatives.some(a=>a.kind==='speech-act');
 const matrixEvent = nonActualEvents.has(main.eventStatus) ? main.eventStatus :
  directiveCandidate ? 'requested' : null;
 if (!matrixEvent) return;
 const bounds = main.predicate?.tokenRange ?? main.span.tokenRange;
 const details = evidence(state,...bounds,'sem.scope.matrix');
 for (const clause of clauses.slice(0,-1)) {
  if (!['reported','negated'].includes(clause.eventStatus)) continue;
  if (clause.temporalRelation==='past' && clause.relation!=='sequence') continue;
  note(clause,'sem.scope.matrix');
  clause.alternatives.push({kind:'clause-scope',...details,candidates:[
   {scope:'local',eventStatus:clause.eventStatus,temporalRelation:clause.temporalRelation},
   {scope:'matrix',eventStatus:matrixEvent,temporalRelation:matrixEvent==='prospective'?'future':'unknown'}
  ]});
  clause.eventStatus='undetermined';
  clause.epistemicStatus='undetermined';
  if (clause.analysisStatus==='resolved') clause.analysisStatus='ambiguous';
  issue(clause,'matrix-scope-ambiguous',details);
 }
}

export function semanticTarget(input) {
 const match = String(input??'').match(/^\s*(?:의미\s*분석|문장\s*(?:분석|구조))\s*[:：]\s*([\s\S]*)$/);
 return match ? match[1].trim() : null;
}

export function analyzeSemantics(input, morphology) {
 const normalized = String(input??'').normalize('NFC');
 const source = normalized.slice(0,limit.input);
 const parsed = morphology ?? analyzeMorphology(source);
 const tokens = parsed.tokens.slice(0,limit.tokens).map(token=>({...token,candidates:token.candidates.slice(0,limit.candidates)}));
 const limited = normalized.length>limit.input || parsed.truncated || parsed.tokens.length>limit.tokens ||
  parsed.tokens.some(t=>t.candidates.length>limit.candidates);
 const state = {input:source,tokens,limited,
  groups:parsed.groups.filter(g=>g.start>=0 && g.end<tokens.length && g.end-g.start<=2)};
 let end=tokens.length;
 while (end>0 && /^[?!！？.。…~～]+$/.test(tokens[end-1].surface)) end--;
 const question=/[?？][?!！？.。…~～]*\s*$/.test(source);
 const emphatic=/[!！][?!！？.。…~～]*\s*$/.test(source);
 const empty=()=>({...frameBase(),schemaVersion:'1.0',source,clauses:[],truncated:state.limited});
 if (!end) return empty();

 const {boundaries,unsupported} = clauseBoundaries(state,end);
 const quoted = /["“”‘’「」『』`<>]/.test(source) ||
  tokens.slice(0,end-1).some(t=>/(?:다고|라고|냐고|자고|다는|라는)$/.test(t.surface) &&
    !primaryNominal(t)?.particles?.length);
 if (boundaries.length>=limit.clauses) state.limited=true;
 if (quoted || unsupported || state.limited) {
  const frame=empty();
  frame.analysisStatus=tokens.some(t=>t.candidates.length)?'partial':'unknown';
  const ruleId=state.limited?'sem.scope.limits':'sem.scope.unsupported';
  note(frame,ruleId);
  issue(frame,state.limited?'analysis-limit':'unsupported-scope',evidence(state,0,end,ruleId));
  const tail=collectHeads(state,0,end,null);
  frame.alternatives=tail.map(c=>({kind:'predicate',...describeHead(state,c)}));
  if (question || tail.some(c=>c.features.mood==='question')) {
   frame.sentenceType='question';
   frame.epistemicStatus='query';
   frame.eventStatus='queried';
  }
  if (boundaries.some(b=>b.relation==='condition')) {
   frame.epistemicStatus='conditional';
   frame.eventStatus='hypothetical';
  }
  frame.truncated=state.limited;
  return frame;
 }

 const conditional=boundaries.some(b=>b.relation==='condition');
 // Across a sentence-level question the status of preceding events is also uncertain.
 const sentenceQuestion=question || parsed.question && collectHeads(state,0,end,null).some(c=>c.features.mood==='question');
 let start=0;
 const clauses=[];
 for (const boundary of [...boundaries,{end,relation:'main'}]) {
  const clause=analyzeClause(state,start,boundary.end,{
   ...boundary,relation:conditional?'condition':boundary.relation,question:sentenceQuestion && boundary.relation==='main',emphatic
  });
  if (boundary.relation!=='main' && sentenceQuestion && !conditional) {
   clause.epistemicStatus='query';
   clause.eventStatus='undetermined';
  }
  recordConnectiveAmbiguity(clause,state,boundary);
  applyTemporalRelation(clause);
  const ruleId=boundaries.length?'sem.scope.clauses':'sem.predicate.final';
  const span=evidence(state,start,boundary.end,ruleId);
  clauses.push({...clause,span,relation:boundary.relation,
   conditionalRole:conditional?(boundary.relation==='condition'?'antecedent':'consequent_candidate'):null});
  start=boundary.end;
 }
 if (boundaries.length && !conditional && !sentenceQuestion) {
  applyTemporalScope(clauses);
  applyMatrixScope(state,clauses);
 }
 const {span,relation,conditionalRole,...main}=clauses.at(-1);
 if (boundaries.length) {
  note(main,'sem.scope.clauses');
  for (const ruleId of ['sem.scope.matrix','sem.scope.connective','sem.time.relation','sem.time.scope']) {
   if (clauses.some(c=>c.appliedRules.includes(ruleId))) note(main,ruleId);
  }
  for (const clause of clauses.filter(c=>c.relation==='cause_or_sequence')) {
   main.alternatives.push({kind:'clause-relation',relations:['reason','sequence'],...clause.span});
   issue(main,'cause-or-sequence',clause.span);
  }
  if (main.unresolved.some(u=>u.code==='cause-or-sequence') && main.analysisStatus==='resolved') main.analysisStatus='ambiguous';
  if (clauses.some(c=>['partial','unknown'].includes(c.analysisStatus))) main.analysisStatus='partial';
  else if (clauses.some(c=>c.analysisStatus==='ambiguous')) main.analysisStatus='ambiguous';
  if (clauses.some(c=>c.eventStatus==='undetermined')) {
   issue(main,'clause-scope-unresolved');
   if (main.eventStatus==='reported') main.eventStatus='undetermined';
  }
 }
 if (state.limited) {
  note(main,'sem.scope.limits');
  issue(main,'analysis-limit');
  main.analysisStatus='partial';
  if (main.eventStatus==='reported') main.eventStatus='undetermined';
 }
 return {...main,schemaVersion:'1.0',source,clauses:boundaries.length?clauses:[],truncated:state.limited};
}

export function semanticStats() {
 return {roles:Object.keys(roleLabels).length, frames:predicateFrames.size, rules:Object.keys(rules).length,
  sentenceTypes:Object.keys(sentenceLabels).filter(type=>type!=='unknown').length};
}

export function semanticLines(frame) {
 if (!frame) return [];
 const lines = [
  `분석 상태 · ${statusLabels[frame.analysisStatus]}`,
  `문장 유형 · ${sentenceLabels[frame.sentenceType]}`,
  `진술 유형 · ${epistemicLabels[frame.epistemicStatus]}`
 ];
 const add = (label,value)=>{if(value) lines.push(`${label} · ${value}`);};
 add('주어',frame.subject && `${frame.subject.lemma}${frame.subject.referent==='user'?' (사용자)':''}${frame.subject.explicit?'':' (화제에서 추정)'}`);
 add('화제',frame.topic?.lemma);
 add('핵심 술어',frame.predicate?.lemma);
 for (const [key,values] of Object.entries(frame.components)) {
  if (key==='predicate' || ['subject','topic'].includes(key) && values.length===1) continue;
  add(grammaticalLabels[key],values.map(v=>v.text).join(' / '));
 }
 for (const [key,values] of Object.entries(frame.roles)) add(roleLabels[key],values.map(v=>v.text).join(' / '));
 for (const focus of frame.focus) {
  const target=roleLabels[focus.target] ?? grammaticalLabels[focus.target] ?? '대상 미확정';
  add('초점',`${focusLabels[focus.type]} · ${focus.text} · ${target}`);
 }
 add('시제',{past:'과거',present:'현재',prospective:'예정',unknown:'미표시'}[frame.tense]);
 add('사건 시점',temporalLabels[frame.temporalRelation]);
 add('긍정/부정',{positive:'긍정',negative:'부정',unknown:'미확정'}[frame.polarity]);
 add('양태',frame.modality.map(m=>modalLabels[m]??m).join(' / '));
 add('말투', {casual:'해체',polite:'해요체',plain:'해라체',formal:'하십시오체'}[frame.speechLevel]);
 if (frame.honorific) add('주체 높임','표시됨');
 if (frame.query) add('질문 대상',frame.query.type==='polar'?'사건 발생 여부':
  frame.query.requestedRoles.map(role=>roleLabels[role]??grammaticalLabels[role]??role).join(' / '));
 const issueLabels = {'subject-unresolved':'주체 미확정','predicate-unresolved':'술어 미확정','predicate-candidates':'술어 후보 경합',
  'lexical-sense':'동음이의어 의미 미확정','predicate-frame-unavailable':'미등록 술어 프레임','unparsed-token':'미분석 어절',
  'implicit-case':'조사 생략 후보','unmapped-particle':'의미 역할을 결정할 수 없는 조사','unsupported-scope':'지원 범위 밖 문장 구조',
  'honorific-mood-ambiguous':'높임 서술과 명령 경합','speech-act-ambiguous':'서술과 명령 경합',
  'focus-target-unresolved':'초점 대상 미확정','matrix-scope-ambiguous':'종결절의 양태 범위 미확정',
  'temporal-conflict':'시간 근거 충돌','temporal-scope-ambiguous':'시간 범위 미확정',
  'connective-ambiguity':'명사 연결과 절 접속 경합','cause-or-sequence':'이유와 선후 관계 경합','analysis-limit':'분석 한도 적용','role-candidates':'의미 역할 경합','clause-scope-unresolved':'절 범위 미확정'};
 for (const item of frame.unresolved) add('미확정',`${issueLabels[item.code]??item.code}${item.text?' · '+item.text:''}`);
 for (const candidate of frame.alternatives) {
  add('대안',candidate.lemma ?? candidate.roles?.map(r=>roleLabels[r]).join(' / ') ??
   candidate.candidates?.map(c=>c.lemma ?? sentenceLabels[c.sentenceType] ?? temporalLabels[c.temporalRelation] ?? c.eventStatus).filter(Boolean).join(' / ') ?? candidate.relations?.join(' / '));
 }
 for (const clause of frame.clauses) {
  add('절',`${clause.span.text} · ${statusLabels[clause.analysisStatus]} · 시점 ${temporalLabels[clause.temporalRelation]}`);
  for (const item of clause.unresolved.filter(u=>['matrix-scope-ambiguous','connective-ambiguity','temporal-conflict','temporal-scope-ambiguous'].includes(u.code))) {
   add('절 미확정',`${clause.span.text} · ${issueLabels[item.code]}`);
  }
 }
 for (const id of frame.appliedRules) add('규칙',`${id} · ${rules[id]}`);
 return lines;
}

export function semanticRule(frame) {
 return result('한국어 의미 분석\n\n'+semanticLines(frame).join('\n'),'semantics.analyze',
  frame.appliedRules,{module:'semantics',confidence:'rule',semantics:frame});
}

export function semanticDialogue(input, frame) {
 if (frame.analysisStatus!=='resolved' || frame.epistemicStatus!=='user_report' ||
     frame.subject?.referent!=='user' || frame.clauses.length ||
     !['reported','negated','desire'].includes(frame.eventStatus)) return null;
 const subjects=frame.components.subject ?? [];
 const topics=frame.components.topic ?? [];
 const subject=subjects[0] ?? topics.find(t=>t.referent==='user');
 if (!subject || subject.tokenRange[0]!==0 || /[!?！？]/.test(input)) return null;
 const report=frame.source.slice(subject.end).trim().replace(/[.。]+$/,'');
 if (!report) return null;
 const followUp=frame.eventStatus==='desire'?' 어떤 계획을 세우고 계세요?' :
  frame.eventStatus==='reported' && frame.predicate.lemma==='읽다' && (frame.roles?.theme??[]).some(t=>['책','글'].includes(t.lemma)) ? ' 어떤 글을 읽으셨나요?' : '';
 return result(`말씀하신 내용은 “${report}”군요.${followUp}`,'semantics.dialogue',
  frame.appliedRules,{module:'semantics',confidence:'rule'});
}
