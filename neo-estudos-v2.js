/* NEO 2 - study sequence, local question bank, real study journal */
(()=>{
const L=['Fácil','Médio','Difícil'], logKey='rpmNeoJournalV2', bankKey='rpmNeoQuestionsV2', planKey='rpmNeoPlanV2';
function read(k,f){try{return JSON.parse(localStorage.getItem(k)||'null')??f}catch{return f}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{alert('Não foi possível salvar no navegador. Exporte um backup antes de fechar.');return false}}
let journal=read(logKey,[]), imported=read(bankKey,[]), pref=read(planKey,{subjects:[],days:[1,2,3,4,5,6],review:0,minutes:25,time:'19:00'});if(!Array.isArray(journal))journal=[];if(!Array.isArray(imported))imported=[];
let reviewRun=null, reviewDate=null, reviewPhase='work', reviewPaused=false, reviewCompleted=0, reviewEnd=0, reviewLeft=0;
const discipline=s=>qcDisc(s)?.name||s;
function canonical(s,t){let d=discipline(s),x=norm(t);if(d==='Direito Administrativo'){if(x==='licitacoes')return 'Licitações e Lei nº 14.133 de 2021';if(x==='principios')return 'Princípios da Administração Pública'}return qcDisc(d)?.topics.find(a=>norm(a.label)===x)?.label||t}
const topicKey=(s,t)=>norm(discipline(s))+'|'+norm(canonical(s,t));
const qKey=(s,t,l,q)=>topicKey(s,t)+'|'+l+'|'+norm(q[1]);

function boardName(v){let n=norm(String(v||'')).replace(/[^a-z0-9]/g,'');if(['fcc','fundacaocarloschagas'].includes(n))return 'FCC';if(['fgv','fundacaogetuliovargas','fgvconhecimento'].includes(n))return 'FGV';if(['cespe','cesp','cebraspe','cespecebraspe','cespcebraspe','cebraspecespe','cespeunb'].includes(n))return 'CESPE/Cebraspe';return ''}
function shortString(v,max=300){return typeof v==='string'?v.trim().slice(0,max):''}
function safeSourceURL(v){try{let u=new URL(v);return u.protocol==='https:'?u.href:''}catch{return ''}}
function originMeta(x){x=x&&typeof x==='object'?x:{};let o=typeof x.origin==='object'&&x.origin?x.origin:x;let kind=norm(String(o.kind||o.type||o.origin||x.origin||''));let reference=shortString(o.reference||x.reference,1000);
 if(kind==='demo'||kind==='demonstrativa')return {kind:'demo',reference};
 if(kind==='ai'||kind==='ia'||kind.includes('ia assistida')||kind.includes('gerada por ia')||kind==='ai_generated')return {kind:'ai',reference,model:shortString(o.model||x.model,100),style:boardName(o.style||x.style),reviewed:!!(o.reviewed||x.reviewed||kind.includes('conferencia declarada')),audit:o.audit||x.audit||null};
 let board=boardName(o.board||o.banca||x.board||x.banca), year=Number(o.year||o.ano||x.year||x.ano),role=shortString(o.role||o.cargo||x.role||x.cargo),exam=shortString(o.exam||o.concurso||x.exam||x.concurso),sourceURL=safeSourceURL(o.sourceURL||o.sourceUrl||x.sourceURL||x.sourceUrl),sourceDocument=shortString(o.sourceDocument||x.sourceDocument,500),questionNumber=shortString(String(o.questionNumber??x.questionNumber??''),60);
 let fields={board,year:Number.isInteger(year)&&year>=1900&&year<=2100?year:null,role,exam,sourceURL,sourceDocument,questionNumber,reference};
 if(kind==='adapted'||kind==='adaptada')return {kind:'adapted',...fields};
 if(['official','oficial','exam','prova oficial'].includes(kind)&&board&&[2024,2025,2026].includes(year)&&role&&exam&&questionNumber&&(sourceURL||sourceDocument))return {kind:'official',...fields,reviewed:!!(o.reviewed||x.reviewed)};
 return {kind:'unknown',...fields};
}
function metaForQuestion(q){if(q?.[8])return originMeta(q[8]);if(q&&q.length===6)return {kind:'demo'};if(q&&q[6]&&q[7]){let found=imported.find(x=>x.level===q[7]&&topicKey(x.subject,x.topic)===topicKey(q[6],q[0])&&norm(x.question)===norm(q[1]));if(found)return originMeta(found);if(q[6]==='Direito Administrativo'&&banks[q[7]]?.some(b=>norm(b[1])===norm(q[1])))return {kind:'demo'}}return {kind:'unknown'}}
function originLabel(m){return m.kind==='ai'?'GERADA POR IA':m.kind==='official'?'QUESTÃO DE PROVA • ORIGEM INFORMADA':m.kind==='adapted'?'QUESTÃO ADAPTADA':m.kind==='demo'?'QUESTÃO DEMONSTRATIVA':'ORIGEM NÃO CONFIRMADA'}
function paintOrigin(q){let m=metaForQuestion(q),box=$('questionOrigin');if(!box)return;box.className='question-origin origin-'+m.kind;box.replaceChildren();let title=document.createElement('b');title.textContent=originLabel(m);box.append(title);let line=document.createElement('div');line.className='muted';if(m.kind==='ai'){line.textContent='Questão original produzida com IA'+(m.model?' · '+m.model:'')+(m.style?' · estilo '+m.style+' (não oficial)':'')+(auditOK(m.audit,q[3])?(m.audit.status==='reviewed_curated'?' · conferência editorial com fonte oficial':' · conferência automatizada com fontes oficiais'):' · sem conferência jurídica independente; referência informada no material')}else if(m.kind==='demo'){line.textContent='Material de demonstração do RPM, sem banca ou concurso.'}else{line.textContent=[m.board&&'Banca: '+m.board,m.year&&'Ano: '+m.year,m.role&&'Cargo: '+m.role].filter(Boolean).join(' · ')||'Banca, ano e cargo não comprovados.';if(m.kind==='official')line.textContent+=' · '+(m.reviewed?'conferência declarada':'metadados importados, não verificados automaticamente')}box.append(line);if(m.kind!=='ai'&&m.kind!=='demo'&&(m.exam||m.questionNumber||m.sourceDocument)){let details=document.createElement('small');details.textContent=[m.exam,m.questionNumber&&'Questão '+m.questionNumber,m.sourceDocument].filter(Boolean).join(' · ');box.append(details)}if(m.sourceURL){let a=document.createElement('a');a.href=m.sourceURL;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Consultar fonte informada ↗';box.append(a)}}

const rowQ=(x)=>[x.topic,x.question,x.options,x.correct,x.comments,x.memo||'',x.subject,x.level,originMeta(x)];
const oldBank=bankFor;
bankFor=function(e,l){let key=topicKey(e.subject,e.topic), b=imported.filter(x=>x.level===l&&topicKey(x.subject,x.topic)===key).map(rowQ);if(discipline(e.subject)==='Direito Administrativo')b=b.concat(oldBank({...e,subject:'Direito Administrativo',topic:canonical(e.subject,e.topic)},l).map(q=>[...q,discipline(e.subject),l,{kind:'demo'}]));return [...new Map(b.filter(q=>metaForQuestion(q).kind!=='demo').map(q=>[qKey(e.subject,e.topic,l,q),q])).values()]};
function attempts(s,t,l,kind='study'){let key=topicKey(s,t);return journal.filter(x=>x.kind===kind&&x.key===key&&x.level===l)}
function uniqueStudy(s,t,l){let a=new Map;for(const x of attempts(s,t,l))if(!a.has(x.qid))a.set(x.qid,x);return a}
function mastery(s,t,l){let initial=uniqueStudy(s,t,l);let recent=new Map;for(let x of attempts(s,t,l,'review'))if(initial.has(x.qid))recent.set(x.qid,x);let correct=[...recent.values()].filter(x=>x.correct).length;let reviewed=recent.size;return {n:Math.min(15,initial.size),reviewed,correct,pass:initial.size>=15&&reviewed>=15&&correct/reviewed>=[.8,.85,.9][L.indexOf(l)]}}
function unlocked(s,t){for(let l of L){if(!mastery(s,t,l).pass)return l}return 'Difícil'}
resolveLevel=function(e){let actual=unlocked(e.subject,e.topic),requested=L.includes(e.level)?e.level:actual;return L[Math.min(L.indexOf(actual),L.indexOf(requested))]};
function appendLog(x){journal.push(x);if(!write(logKey,journal)){journal.pop();return false}return true}
const previousLoad=load;
load=function(){previousLoad();let q=currentBank()[qi];if(scheduled||reviewRun)$('topic').textContent=(q[6]||scheduled?.subject||'Revisão')+' · '+(reviewRun?q[0]:scheduled.topic);paintOrigin(q)};
const previousSelect=selectLevel;
selectLevel=function(l){if(reviewRun)timerStop();reviewRun=null;reviewDate=null;reviewEnd=0;previousSelect(l);paintReviewClock()};
$('difficulty').onchange=()=>selectLevel($('difficulty').value);
$('freePractice').onclick=()=>selectLevel($('difficulty').value);
function timerStart(minutes,subject){stop();if(elapsed>0&&!rest())base+=elapsed;elapsed=0;$('timerMode').value='custom';$('customMin').value=minutes;$('timerSubject').value=[...$('timerSubject').options].some(o=>o.value===subject)?subject:'Outra disciplina';try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}running=true;start=Date.now();$('timerState').textContent='Pomodoro em andamento';render()}
function timerStop(){if(running||elapsed>0)$('finish').click();reviewEnd=0}
startAgendaStudy=function(e){if(reviewRun)timerStop();reviewRun=null;reviewDate=null;reviewEnd=0;paintReviewClock();let l=resolveLevel(e);if(L.includes(e.level)&&L.indexOf(e.level)>L.indexOf(l)){chooseDate(e.date);go('agenda');showAgendaMessage('Nível bloqueado: conclua 15 questões inéditas e a revisão semanal do nível anterior.');return}
let all=bankFor(e,l);if(l==='Fácil')all.sort((a,b)=>Number(metaForQuestion(b).kind==='ai')-Number(metaForQuestion(a).kind==='ai'));let old=e.answers||{},used=uniqueStudy(e.subject,e.topic,l);let b=all.filter(q=>!old[l+'|'+q[1]]&&!used.has(qKey(e.subject,e.topic,l,q)));let remain=Math.max(0,Number(e.count)-progress(e));if(e.done){beginReview(all.map(q=>({qid:qKey(e.subject,e.topic,l,q),key:topicKey(e.subject,e.topic),subject:discipline(e.subject),topic:canonical(e.subject,e.topic),level:l,q})).filter(x=>used.has(x.qid)),todayKey(),false);return}
b=b.slice(0,remain);if(!b.length){chooseDate(e.date);go('agenda');showAgendaMessage('Não há questões inéditas suficientes para este assunto e nível. Importe questões na Biblioteca. Nenhum outro assunto será usado.');return}
scheduled=e;scheduledBank=b;level=l;qi=0;$('difficulty').value=l;$('difficulty').disabled=true;$('agendaStudyInfo').hidden=false;$('agendaStudyInfo').textContent=e.subject+' • '+e.topic+' • '+b.length+' questão(ões) disponíveis de '+remain+' restantes';load();go('study');timerStart(e.minutes,e.subject)};
recordAgendaAnswer=function(q,i){let e=scheduled;if(!e)return;let isReview=!!reviewRun, source=isReview?reviewRun[qi]:null;let s=source?.subject||discipline(e.subject), t=source?.topic||canonical(s,e.topic), l=source?.level||level, id=qKey(s,t,l,q);let x={date:todayKey(),at:Date.now(),session:isReview?null:e.id,kind:isReview?'review':'study',key:topicKey(s,t),subject:s,topic:t,level:l,qid:id,correct:i===q[3],seconds:Math.round((Date.now()-qStart)/1000),origin:metaForQuestion(q),q:[...q.slice(0,6),s,l,metaForQuestion(q)]};if(!appendLog(x))return;if(!isReview&&!e.done){e.answers=e.answers||{};e.answers[l+'|'+q[1]]={level:l,correct:x.correct,date:x.date};if(progress(e)>=e.count)e.done=true;persistAgenda()}refresh()};
finishAgendaStudy=function(){let e=scheduled,wasReview=!!reviewRun;timerStop();scheduled=null;scheduledBank=null;reviewRun=null;reviewDate=null;reviewEnd=0;paintReviewClock();$('difficulty').disabled=false;$('agendaStudyInfo').hidden=true;qi=0;load();if(wasReview){go('review');showReview('Revisão registrada. Os níveis são liberados conforme os acertos.');}else{chooseDate(e.date);go('agenda');showAgendaMessage(e.done?'Sessão concluída. Meta registrada.':'Progresso salvo. Importe as questões que faltam para atingir a meta.')}refresh()};
function reviewQueue(k){let last=new Map,all=new Map,lower=fromKey(k);lower.setDate(lower.getDate()-6);let since=dateKey(lower);for(let x of journal){if(x.date>k)continue;if(x.kind==='study')all.set(x.qid,x);else last.set(x.qid,x)}return [...all.values()].filter(x=>{let y=last.get(x.qid);return (!y||y.at<x.at||(!y.correct&&y.date<k))&&(x.date>=since||!y||!y.correct||y.at<x.at)}).sort((a,b)=>a.at-b.at)}
function beginReview(items,k,weekly=true){if(!items.length){go('review');showReview('Não há questões estudadas disponíveis para refazer.');return}reviewRun=items;reviewDate=k;scheduled={id:'review-'+k,subject:'Revisão semanal',topic:'Questões já estudadas',date:k,count:items.length,minutes:25};scheduledBank=items.map(x=>[...x.q.slice(0,6),x.subject,x.level,x.origin?originMeta({origin:x.origin}):metaForQuestion(x.q)]);level=items[0].level;qi=0;$('difficulty').value=level;$('difficulty').disabled=true;$('agendaStudyInfo').hidden=false;$('agendaStudyInfo').textContent='Revisão • '+items.length+' questões • Pomodoro 25/5';load();go('study');timerStart(25,'Outra disciplina');reviewPhase='work';reviewPaused=false;reviewCompleted=0;reviewLeft=25*60;reviewEnd=Date.now()+reviewLeft*1000;paintReviewClock()}

function paintReviewClock(){let p=$('reviewClockPanel');p.hidden=!reviewRun;if(!reviewRun){$('options').style.pointerEvents='';return;}let left=reviewPaused?reviewLeft:Math.max(0,Math.ceil((reviewEnd-Date.now())/1000));$('reviewClockText').textContent=fmt(left);$('reviewClockPhase').textContent=(reviewPhase==='work'?'Concentração':'Intervalo')+' · '+reviewCompleted+' ciclos concluídos';$('reviewPause').textContent=reviewPaused?'Continuar':'Pausar';$('options').style.pointerEvents=reviewPaused||reviewPhase==='rest'?'none':'';$('next').disabled=!answered||reviewPaused||reviewPhase==='rest'}
function reviewTransition(){if(!reviewRun||reviewPaused||!reviewEnd)return;if(Date.now()>=reviewEnd){if(reviewPhase==='work'){reviewCompleted++;timerStop();reviewPhase='rest';reviewLeft=reviewCompleted%4===0?15*60:5*60;reviewEnd=Date.now()+reviewLeft*1000;beep()}else{reviewPhase='work';reviewLeft=25*60;reviewEnd=Date.now()+reviewLeft*1000;timerStart(25,'Outra disciplina');beep()}}paintReviewClock()}
$('reviewPause').onclick=()=>{if(!reviewRun)return;if(reviewPaused){reviewPaused=false;reviewEnd=Date.now()+reviewLeft*1000;if(reviewPhase==='work'&&!running){running=true;start=Date.now();render()}}else{reviewLeft=Math.max(0,Math.ceil((reviewEnd-Date.now())/1000));reviewPaused=true;if(reviewPhase==='work'&&running){stop();render()}}paintReviewClock()};
$('reviewSkipRest').onclick=()=>{if(reviewRun&&reviewPhase==='rest'){reviewPaused=false;reviewEnd=Date.now();reviewTransition()}};
setInterval(reviewTransition,300);
const priorAnswer=answer;answer=function(i){if(reviewRun&&(reviewPaused||reviewPhase==='rest'))return;priorAnswer(i);refresh();paintReviewClock()};

const originalNext=$('next').onclick;$('next').onclick=()=>{if(reviewRun&&(reviewPhase==='rest'||reviewPaused))return;if(reviewRun&&answered&&qi+1<currentBank().length){level=reviewRun[qi+1].level;$('difficulty').value=level}originalNext()};
function dayScore(k){let es=dateItems(k),goal=es.reduce((n,e)=>n+Number(e.count),0);let ids=new Set(es.map(e=>e.id));let done=new Set(journal.filter(x=>x.kind==='study'&&x.date===k&&ids.has(x.session)).map(x=>x.session+'|'+x.qid)).size;let legacy=es.reduce((n,e)=>n+Object.values(e.answers||{}).filter(a=>a.date===k&&!journal.some(x=>x.kind==='study'&&x.session===e.id&&x.date===k)).length,0);done=Math.min(goal,done+legacy);return {goal,done,medal:!goal?'':done>=goal?'gold':done>=goal/2?'silver':done>0?'bronze':k<=todayKey()?'red':''}}
const medalLabel={gold:'🥇 Ouro',silver:'🥈 Prata',bronze:'🥉 Bronze',red:'● Não realizado'};
const oldDraw=drawAgenda;
drawAgenda=function(){changeMonthControls();oldDraw();for(let b of $('agendaGrid').querySelectorAll('[data-date]')){let k=b.dataset.date,m=dayScore(k);if(m.medal){b.classList.add('medal-'+m.medal);let z=document.createElement('span');z.className='medal-label';z.textContent=medalLabel[m.medal].split(' ')[0]+' '+m.done+'/'+m.goal;z.title=medalLabel[m.medal];b.append(z)}if(fromKey(k).getDay()===Number(pref.review)){let z=document.createElement('span');z.className='cal-chip';z.textContent='↻ Revisão';b.append(z)}}let m=dayScore(chosen);$('dayMedal').textContent=m.goal?(medalLabel[m.medal]||'Planejado')+' · '+m.done+'/'+m.goal+' questões no próprio dia':'Sem meta de questões novas para este dia';$('dayMedal').className='notice medal-'+(m.medal||'none');renderPlanPreview();};
qcEntryLink=function(){return ''};
function compactSubjects(){const list=$('compactSubjects'),q=norm($('subjectSearch').value),current=qcDisc($('aSubject').value);list.replaceChildren();for(let d of qcCatalog.filter(d=>!q||norm(d.name).includes(q))){let b=document.createElement('button');b.type='button';b.className='small-topic'+(current?.name===d.name?' selected':'');b.textContent=d.name;b.onclick=()=>{$('qcSubject').value=d.name;$('aSubject').value=d.name;$('aTopic').value='';$('qcSearch').value='';$('subjectSearch').value='';compactSubjects();compactTopics();$('compactSubjectsWrap').open=false};list.append(b)}$('subjectSelected').textContent=current?.name||'Selecionar disciplina'}
function compactTopics(){const d=qcDisc($('aSubject').value),search=norm($('qcSearch').value),list=$('compactTopics');$('qcSource').hidden=true;list.replaceChildren();if(!d){list.textContent='Selecione uma disciplina.';return}let matches=d.topics.filter(t=>!search||norm(t.n+' '+t.label).includes(search));for(let t of matches.slice(0,160)){let b=document.createElement('button');b.type='button';b.className='small-topic'+(norm(t.label)===norm($('aTopic').value)?' selected':'');b.style.paddingLeft=t.n.includes('.')?'16px':'7px';b.textContent=t.n+' · '+t.label;b.onclick=()=>{$('aTopic').value=t.label;compactTopics();$('aTopic').scrollIntoView({block:'nearest'})};list.append(b)}if(matches.length>160){let p=document.createElement('p');p.className='muted';p.textContent='Mostrando 160 de '+matches.length+' — refine a busca.';list.append(p)}}
qcOptions=compactTopics;$('qcSearch').oninput=compactTopics;$('aTopic').addEventListener('input',compactTopics);$('qcSubject').onchange=()=>{if($('qcSubject').value){$('aSubject').value=$('qcSubject').value;$('aTopic').value=''}$('qcSearch').value='';compactTopics()};$('qcTopic').hidden=true;$('qcSubject').hidden=true;$('subjectSearch').oninput=compactSubjects;$('aSubject').addEventListener('input',compactSubjects);let oldSync=qcSync;qcSync=function(){oldSync();compactSubjects()};$('qcCount').textContent=qcCatalog.length+' áreas • catálogo ordenado por assuntos e subassuntos';$('aTopic').removeAttribute('list');$('aSubject').removeAttribute('list');qcSync();
const monthSubjects=$('planSubjects'), monthPrefsKey='rpmNeoMonthlyPlansV3';
let monthPrefs=read(monthPrefsKey,{});if(!monthPrefs||typeof monthPrefs!=='object'||Array.isArray(monthPrefs))monthPrefs={};
const defaultPref=()=>({subjects:[],days:[1,2,3,4,5,6],review:0,minutes:25,time:'19:00',perDay:3,weekdays:{},targets:{}});
const monthID=()=>dateKey(new Date(month.getFullYear(),month.getMonth(),1)).slice(0,7);
function normalizePref(x){let p={...defaultPref(),...(x||{})};p.subjects=[...new Set((Array.isArray(p.subjects)?p.subjects:[]).filter(n=>qcDisc(n)))];p.days=(Array.isArray(p.days)?p.days:[]).filter(d=>Number.isInteger(d)&&d>=0&&d<=6);p.review=Number(p.review);p.perDay=Math.min(3,Math.max(1,Number(p.perDay)||3));p.minutes=Math.min(120,Math.max(5,Number(p.minutes)||25));p.weekdays=p.weekdays&&typeof p.weekdays==='object'?p.weekdays:{};p.targets=p.targets&&typeof p.targets==='object'&&!Array.isArray(p.targets)?p.targets:{};return p}
let displayedMonth=monthID();if(!monthPrefs[displayedMonth])monthPrefs[displayedMonth]=normalizePref(pref);
pref=normalizePref(monthPrefs[displayedMonth]);
function saveMonth(){monthPrefs[displayedMonth]=JSON.parse(JSON.stringify(pref));write(monthPrefsKey,monthPrefs);write(planKey,pref)}
function renderChoices(){let q=norm($('planSearch').value);monthSubjects.replaceChildren();for(let d of qcCatalog){if(q&&!norm(d.name).includes(q))continue;let label=document.createElement('label');let cb=document.createElement('input');cb.type='checkbox';cb.checked=pref.subjects.includes(d.name);cb.onchange=()=>{pref.subjects=cb.checked?[...pref.subjects,d.name]:pref.subjects.filter(s=>s!==d.name);for(let day of Object.keys(pref.weekdays))pref.weekdays[day]=(pref.weekdays[day]||[]).filter(s=>pref.subjects.includes(s));saveMonth();renderWeekdayChoices();renderSelection()};label.append(cb,document.createTextNode(' '+d.name));monthSubjects.append(label)}}
const weekdayNames=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
function renderWeekdayChoices(){let box=$('planWeekdayChoices');box.replaceChildren();for(let day of pref.days.filter(d=>d!==pref.review)){let row=document.createElement('details');row.className='weekday-choice';let summary=document.createElement('summary');let selected=pref.weekdays[day]||[];summary.textContent=weekdayNames[day]+' • '+(selected.length?selected.join(', '):'Rodízio automático');row.append(summary);for(let name of pref.subjects){let label=document.createElement('label'),cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.includes(name);cb.onchange=()=>{let list=pref.weekdays[day]||[];if(cb.checked&&list.length>=pref.perDay){cb.checked=false;$('planStatus').textContent='Limite diário: '+pref.perDay+' disciplinas.';return}pref.weekdays[day]=cb.checked?[...list,name]:list.filter(s=>s!==name);summary.textContent=weekdayNames[day]+' • '+(pref.weekdays[day].length?pref.weekdays[day].join(', '):'Rodízio automático');saveMonth();renderSelection()};label.append(cb,document.createTextNode(' '+name));row.append(label)}box.append(row)}}
function renderSelection(){let n=pref.subjects.length;let count=Math.min(n,pref.perDay);$('planSelected').textContent=n+' disciplinas selecionadas · até '+count*15+' questões por dia';$('planMonthLabel').textContent=month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});renderPlanPreview()}
function renderMonthControls(){ $('planSearch').value='';$('planDays').innerHTML=weekdayNames.map((n,i)=>'<label><input type="checkbox" value="'+i+'" '+(pref.days.includes(i)?'checked':'')+'> '+n+'</label>').join('');$('planDays').querySelectorAll('input').forEach(x=>x.onchange=()=>{config();renderWeekdayChoices();renderSelection();drawAgenda()});$('planReviewDay').value=pref.review;$('planMinutes').value=pref.minutes;$('planTime').value=pref.time;$('planPerDay').value=pref.perDay;renderChoices();renderWeekdayChoices();renderSelection();$('planStatus').textContent='Seleção salva para '+displayedMonth+'.';}
function config(){pref.days=[...$('planDays').querySelectorAll('input:checked')].map(x=>Number(x.value));pref.review=Number($('planReviewDay').value);pref.minutes=Math.max(5,Math.min(120,Number($('planMinutes').value)||25));pref.time=$('planTime').value||'19:00';pref.perDay=Math.min(3,Math.max(1,Number($('planPerDay').value)||3));for(let day of Object.keys(pref.weekdays))pref.weekdays[day]=pref.weekdays[day].slice(0,pref.perDay);saveMonth()}
function changeMonthControls(){let key=monthID();if(key===displayedMonth)return;saveMonth();let prev=pref;displayedMonth=key;pref=normalizePref(monthPrefs[key]||{...defaultPref(),days:prev.days,review:prev.review,minutes:prev.minutes,time:prev.time,perDay:prev.perDay});renderMonthControls()}
$('planSearch').oninput=renderChoices;for(let id of ['planMinutes','planTime','planPerDay','planReviewDay'])$(id).onchange=()=>{config();renderWeekdayChoices();renderSelection();drawAgenda()};
function scopedTopics(d,p){let target=p?.targets?.[d.name];if(!Array.isArray(target)||!target.length)return d.topics;let indices=target.map(n=>d.topics.findIndex(t=>t.n===n)).filter(i=>i>=0);return indices.length?d.topics.slice(0,Math.max(...indices)+1):d.topics}
function nextTopic(d,entries=agendaEntries,p=pref){let topics=scopedTopics(d,p);for(let l of (p.tjInitialOnly?['Fácil']:L)){for(let t of topics){let m=mastery(d.name,t.label,l);if(m.n>=15)continue;if(L.indexOf(l)>L.indexOf(unlocked(d.name,t.label)))continue;if(entries.some(e=>!e.archived&&topicKey(e.subject,e.topic)===topicKey(d.name,t.label)&&(!e.done||e.external)&&resolveLevel(e)===l))continue;return {t,l}}}return null}
function planDates(one){if(one)return [chosen];let dates=[],d=new Date(month.getFullYear(),month.getMonth(),1);while(d.getMonth()===month.getMonth()){let k=dateKey(d);if(k>=todayKey()&&pref.days.includes(d.getDay())&&d.getDay()!==pref.review)dates.push(k);d.setDate(d.getDate()+1)}return dates}
function orderedSubjects(k,ordinal,p){let fixed=(p.weekdays[fromKey(k).getDay()]||[]).filter(n=>p.subjects.includes(n));if(fixed.length)return fixed.slice(0,p.perDay);let all=p.subjects,n=all.length;if(!n)return [];let offset=(ordinal*p.perDay)%n;return [...all.slice(offset),...all.slice(0,offset)]}
function slotTime(entries,k,p){let [h,m]=p.time.split(':').map(Number),at=h*60+m;let intervals=entries.filter(e=>e.date===k).map(e=>{let [h,m]=e.time.split(':').map(Number);let start=h*60+m;return [start,start+Number(e.minutes)+5]}).sort((a,b)=>a[0]-b[0]);for(let [a,b] of intervals){if(at+p.minutes+5<=a)break;if(at<b&&at+p.minutes+5>a)at=b}return at+p.minutes<=1440?String(Math.floor(at/60)).padStart(2,'0')+':'+String(at%60).padStart(2,'0'):null}
function makeSchedule(dates,existing,p){let entries=existing.slice(),made=[],skipped=0;for(let k of dates){let first=fromKey(k);first.setDate(1);let ordinal=0;for(let d=new Date(first);dateKey(d)<k;d.setDate(d.getDate()+1))if(p.days.includes(d.getDay())&&d.getDay()!==p.review)ordinal++;let order=orderedSubjects(k,ordinal,p),es=entries.filter(e=>e.date===k),slots=Math.min(p.perDay,3)-es.length;if(slots<=0)continue;for(let subject of order){if(slots<=0)break;if(es.some(e=>norm(discipline(e.subject))===norm(subject)))continue;let d=qcDisc(subject),n=d&&nextTopic(d,entries,p),time=slotTime(entries,k,p);if(!n||!time){skipped++;continue}let e={id:uid(),date:k,subject,topic:n.t.label,topicNumber:n.t.n,level:n.l,time,minutes:p.minutes,count:15,done:false,answers:{},autoPlan:true,planVersion:3};entries.push(e);es.push(e);made.push(e);slots--}}return {made,skipped}}
function renderPlanPreview(){let prefix=monthID(),es=agendaEntries.filter(e=>e.date.startsWith(prefix)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));let box=$('planPreview');box.replaceChildren();$('planTotals').textContent=es.length+' sessões · '+es.reduce((a,e)=>a+Number(e.count),0)+' questões como meta planejada';if(!es.length){box.textContent='Nenhuma sessão neste mês. Selecione disciplinas e gere a agenda.';return}for(let e of es){let d=qcDisc(e.subject),n=e.topicNumber||d?.topics.find(t=>norm(t.label)===norm(e.topic))?.n||'',r=document.createElement('div');r.className='plan-preview-row';r.innerHTML='<small>'+esc(e.date.split('-').reverse().join('/'))+' · '+esc(e.time)+'</small><b>'+esc(e.subject)+'</b><span>'+esc((n?n+' · ':'')+e.topic)+'</span><small>'+esc(e.level)+' · '+progress(e)+'/'+e.count+' questões</small>';let b=document.createElement('button');b.type='button';b.className='btn';b.textContent='Ver dia';b.onclick=()=>{chooseDate(e.date);$('agendaDayList').scrollIntoView({block:'start'})};r.append(b);box.append(r)}}
function fillPlan(one,rebuild=false){config();if(!pref.subjects.length){$('planStatus').textContent='Escolha as disciplinas deste mês.';return}if(!one&&!pref.days.some(d=>d!==pref.review)){$('planStatus').textContent='Escolha pelo menos um dia de estudo diferente da revisão.';return}let dates=planDates(one);if(!dates.length){$('planStatus').textContent='Não há dias futuros de aprendizagem neste mês.';return}let source=agendaEntries;if(rebuild){let keys=new Set(dates),removable=agendaEntries.filter(e=>e.autoPlan&&keys.has(e.date)&&e.date>=todayKey()&&!e.done&&!progress(e));if(removable.length&&!confirm('Reorganizar '+removable.length+' sessões automáticas ainda não iniciadas? Estudos manuais, respostas e histórico serão mantidos.'))return;let ids=new Set(removable.map(e=>e.id));source=agendaEntries.filter(e=>!ids.has(e.id))}let result=makeSchedule(dates,source,pref);agendaEntries=source.concat(result.made);persistAgenda();renderPlanPreview();$('planStatus').textContent=result.made.length+' sessões novas · '+result.made.length*15+' questões como meta planejada (não acervo). '+(result.skipped?result.skipped+' vagas sem assunto disponível ou horário. ':'')+'Sessões existentes preservadas. As pendências anteriores permanecem na agenda.';refresh()}
$('planMonth').onclick=()=>fillPlan(false);$('planOne').onclick=()=>fillPlan(true);$('planRebuild').onclick=()=>fillPlan(false,true);
$('planCopyPrevious').onclick=()=>{let d=new Date(month.getFullYear(),month.getMonth()-1,1),key=dateKey(d).slice(0,7);if(!monthPrefs[key]){$('planStatus').textContent='O mês anterior não possui configuração salva.';return}pref=normalizePref(JSON.parse(JSON.stringify(monthPrefs[key])));saveMonth();renderMonthControls();drawAgenda();$('planStatus').textContent='Disciplinas e horários do mês anterior copiados. Gere o mês para continuar a sequência.'};
renderMonthControls();
function showReview(msg=''){let k=todayKey(),b=reviewQueue(k);$('reviewActual').textContent=b.length+' questões disponíveis para revisão. '+msg;$('reviewStart').disabled=!b.length;$('reviewStart').onclick=()=>beginReview(reviewQueue(todayKey()),todayKey());}
function progressBars(){let selected=$('progressFilter').value;let ds=selected?qcCatalog.filter(d=>d.name===selected):qcCatalog.filter(d=>pref.subjects.includes(d.name)||journal.some(x=>x.subject===d.name));if(!ds.length)ds=qcCatalog.slice(0,4);$('realProgress').replaceChildren();for(let d of ds){let p=document.createElement('div');p.className='agenda-item';let total=d.topics.length*15, counts=L.map(l=>d.topics.reduce((n,t)=>n+mastery(d.name,t.label,l).n,0));p.innerHTML='<b>'+esc(d.name)+'</b><p class="muted">'+counts.reduce((a,b)=>a+b,0)+' / '+(total*3)+' questões únicas • '+d.topics.length+' assuntos</p><div class="row"><span>Progresso geral</span><b>'+Math.round(counts.reduce((a,b)=>a+b,0)/(total*3||1)*100)+'%</b></div><div class="bar"><i style="width:'+Math.min(100,counts.reduce((a,b)=>a+b,0)/(total*3||1)*100)+'%"></i></div>'+L.map((l,i)=>'<div class="row"><span>'+l+'</span><b>'+Math.round(counts[i]/(total||1)*100)+'% ('+counts[i]+'/'+total+')</b></div><div class="bar"><i style="width:'+Math.min(100,counts[i]/(total||1)*100)+'%"></i></div>').join('');if(selected){let details=document.createElement('details');details.open=true;let summary=document.createElement('summary');summary.textContent='Progresso por assunto';details.append(summary);let q=norm($('progressTopicSearch').value);for(let t of d.topics.filter(t=>!q||norm(t.n+' '+t.label).includes(q))){let m=L.map(l=>mastery(d.name,t.label,l)),n=m.reduce((a,b)=>a+b.n,0),z=document.createElement('div');z.className='topic-progress';z.innerHTML='<b>'+esc(t.n+' · '+t.label)+'</b><div class="row"><span>'+n+'/45 questões</span><b>'+Math.round(n/45*100)+'%</b></div><div class="bar"><i style="width:'+Math.min(100,n/45*100)+'%"></i></div><p class="muted">'+m.map((x,i)=>L[i]+': '+x.n+'/15'+(x.pass?' ✓':'')).join(' · ')+'</p>';details.append(z)}p.append(details)}$('realProgress').append(p)}}
function reportRange(){let d=fromKey($('reportDate').value||todayKey()),p=$('reportPeriod').value,a=new Date(d),b=new Date(d);if(p==='week'){a.setDate(a.getDate()-(a.getDay()+6)%7);b=new Date(a);b.setDate(b.getDate()+6)}else if(p!=='day'){let size={month:1,quarter:3,half:6,year:12}[p]||1;a=new Date(d.getFullYear(),Math.floor(d.getMonth()/size)*size,1);b=new Date(a.getFullYear(),a.getMonth()+size,0)}return [dateKey(a),dateKey(b)]}
function drawReport(){let [a,b]=reportRange(),j=journal.filter(x=>x.date>=a&&x.date<=b),groups=new Map;for(let x of j){let k=x.key+'|'+x.level,o=groups.get(k)||{subject:x.subject,topic:x.topic,level:x.level,study:0,review:0,correct:0,seconds:0};o[x.kind]++;o.correct+=Number(x.correct);o.seconds+=x.seconds||0;groups.set(k,o)}let good=j.filter(x=>x.correct).length;$('reportActual').textContent=a+' a '+b+' · '+j.length+' respostas · '+good+' acertos · '+(j.length?Math.round(good/j.length*100):0)+'% · '+Math.round(j.reduce((n,x)=>n+(x.seconds||0),0)/60)+' min respondendo';$('totalq').textContent=j.length;$('rightq').textContent=good;$('wrongq').textContent=j.length-good;$('reportRows').replaceChildren();for(let o of groups.values()){let p=document.createElement('div');p.className='agenda-item';p.innerHTML='<b>'+esc(o.subject)+'</b><div>'+esc(o.topic)+'</div><p class="muted">'+esc(o.level)+' · '+o.study+' novas · '+o.review+' revisão · '+o.correct+' acertos</p>';$('reportRows').append(p)}if(!groups.size)$('reportRows').textContent='Nenhuma questão registrada neste período.';return [...groups.values()]}
$('reportPeriod').onchange=drawReport;$('reportDate').value=todayKey();$('reportDate').onchange=drawReport;$('progressFilter').onchange=progressBars;$('progressTopicSearch').oninput=progressBars;for(let d of qcCatalog)$('progressFilter').append(new Option(d.name,d.name));
function download(name,text,type){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$('reportCSV').onclick=()=>{let rows=drawReport(),quote=v=>'"'+String(v).replace(/"/g,'""')+'"';download('rpm-relatorio.csv','\uFEFF'+[['Disciplina','Assunto','Nível','Novas','Revisões','Acertos','Segundos'],...rows.map(x=>[x.subject,x.topic,x.level,x.study,x.review,x.correct,x.seconds])].map(r=>r.map(quote).join(';')).join('\n'),'text/csv;charset=utf-8')};
$('backupJournal').onclick=()=>download('rpm-backup.json',JSON.stringify({agenda:agendaEntries,journal,questions:imported,preferences:pref,monthlyPlans:monthPrefs,reflow:flowState},null,2),'application/json');
$('jsonTemplate').onclick=()=>download('modelo-questoes.json',JSON.stringify([{subject:'Direito Administrativo',topic:'Atos administrativos',level:'Fácil',question:'Qual motivo fundamenta a anulação de um ato?',options:['Ilegalidade','Conveniência'],correct:0,comments:['Anulação decorre de ilegalidade.','Conveniência relaciona-se à revogação.'],memo:'Anulação = ilegalidade.'}],null,2),'application/json');
$('jsonQuestions').onchange=()=>{$('jsonStatus').textContent='Aguardando inicialização do importador seguro.'};
function zoom(v){v=Math.max(80,Math.min(135,Number(v)||90));document.documentElement.style.setProperty('--rpm-scale',v/100);document.body.style.zoom=String(v/100);$('zoomRange').value=v;$('zoomValue').textContent=v+'%';try{localStorage.setItem('rpmNeoZoom',String(v))}catch{}}$('zoomRange').oninput=()=>zoom($('zoomRange').value);$('zoomReset').onclick=()=>zoom(100);zoom(read('rpmNeoZoom',90));
function refresh(){drawAgenda();progressBars();drawReport();showReview();let ids=new Set(imported.map(x=>qKey(x.subject,x.topic,x.level,rowQ(x))));for(let l of L)for(let q of banks[l])ids.add(qKey('Direito Administrativo',q[0],l,q));$('bankReal').textContent=ids.size;$('reviewReal').textContent=reviewQueue(todayKey()).length;$('homeCount').textContent=journal.length+' respostas registradas';$('homeAcc').textContent=journal.length?Math.round(journal.filter(x=>x.correct).length/journal.length*100)+'%':'—';}
let originalGo=go;go=function(k){originalGo(k);if(k==='report')drawReport();if(k==='review')showReview();if(k==='agenda')drawAgenda();if(k==='home')refresh()};

/* NEO 3: immutable daily history, carry-over and prerequisite gate */
const reflowKey='rpmNeoReflowV3';
let flowState=read(reflowKey,{last:''});if(!flowState||typeof flowState!=='object')flowState={last:''};
const taskLevel=e=>L.includes(e.level)?e.level:(e.lockedLevel||resolveLevel(e));
const taskKey=e=>topicKey(e.subject,e.topic)+'|'+taskLevel(e);
function actualRemaining(e){let l=taskLevel(e),d=qcDisc(e.subject);if(!d)return Math.max(0,Number(e.count)-progress(e));return Math.max(0,15-mastery(e.subject,e.topic,l).n)}
function activeEntry(e){return !e.archived&&!e.cancelled}
function requiresWork(e){return activeEntry(e)&&actualRemaining(e)>0}
function configForDate(k){let m=k.slice(0,7),keys=Object.keys(monthPrefs).filter(x=>x<=m).sort();return normalizePref(monthPrefs[m]||monthPrefs[keys[keys.length-1]]||pref)}
function topicOrder(e){let d=qcDisc(e.subject),i=d?.topics.findIndex(t=>topicKey(d.name,t.label)===topicKey(e.subject,e.topic))??-1;return i<0?100000:i}
function compareTasks(a,b){return L.indexOf(taskLevel(a))-L.indexOf(taskLevel(b))||topicOrder(a)-topicOrder(b)||a.date.localeCompare(b.date)||a.time.localeCompare(b.time)}
function planCarry(entries,today,configs,makeId){
 let past=entries.filter(e=>activeEntry(e)&&e.date<today&&actualRemaining(e)>0);
 if(!past.length)return {entries,carried:0,moved:0,changed:false};
 let affected=new Set(past.map(e=>discipline(e.subject))), movable=entries.filter(e=>activeEntry(e)&&affected.has(discipline(e.subject))&&e.date>=today&&!progress(e)&&(!e.done||e.external)&&actualRemaining(e)>0);
 let movableIds=new Set(movable.map(e=>e.id)),pastIds=new Set(past.map(e=>e.id));
 let fixed=entries.filter(e=>!movableIds.has(e.id)).map(e=>pastIds.has(e.id)?{...e,archived:true,archivedAt:today,lockedLevel:taskLevel(e),archiveReason:'reagendado'}:e);
 let queues=new Map,seen=new Set;
 for(let e of [...past,...movable].sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))){
   let key=taskKey(e);if(seen.has(key))continue;seen.add(key);
   let sameActive=fixed.find(x=>activeEntry(x)&&x.date>=today&&taskKey(x)===key&&requiresWork(x));if(sameActive)continue;
   let name=discipline(e.subject);if(!queues.has(name))queues.set(name,[]);
   queues.get(name).push({source:e,level:taskLevel(e),remaining:actualRemaining(e),earliest:e.date<today?today:e.date});
 }
 for(let q of queues.values())q.sort((a,b)=>compareTasks(a.source,b.source));
 let work=[...fixed],carried=0,moved=0,placements=[],limit=730;
 let date=fromKey(today);
 for(let step=0;step<limit&&[...queues.values()].some(q=>q.length);step++,date.setDate(date.getDate()+1)){
   let k=dateKey(date),p=configs(k);if(!p.days.includes(date.getDay())||date.getDay()===p.review)continue;
   let day=work.filter(e=>activeEntry(e)&&e.date===k),cap=Math.min(3,p.perDay||3);
   let order=[...queues.keys()].sort((a,b)=>{let aa=queues.get(a)[0],bb=queues.get(b)[0];if(!aa)return 1;if(!bb)return -1;return aa.earliest.localeCompare(bb.earliest)||aa.source.time.localeCompare(bb.source.time)});
   for(let name of order){if(day.length>=cap)break;let q=queues.get(name),t=q[0];if(!t||t.earliest>k||day.some(e=>discipline(e.subject)===name))continue;
      let fixedDays=(p.weekdays[date.getDay()]||[]);if(fixedDays.length&&!fixedDays.includes(name)&&p.subjects.includes(name))continue;
      let time=slotTime(day,k,{...p,minutes:Number(t.source.minutes)||p.minutes});if(!time)continue;
      let prev=t.source, historical=prev.date<today;
      let e={...prev,id:historical?makeId():prev.id,date:k,time,level:t.level,lockedLevel:t.level,count:t.remaining,done:false,external:false,archived:false,answers:{},carriedFrom:historical?(prev.carriedFrom||prev.date):prev.carriedFrom,previousDate:prev.date,autoPlan:prev.autoPlan||historical};
      delete e.archivedAt;delete e.archiveReason;
      work.push(e);day.push(e);q.shift();placements.push({source:prev.id,to:k,id:e.id});
      if(historical)carried++;else if(k!==prev.date||time!==prev.time)moved++;
   }
 }
 if([...queues.values()].some(q=>q.length))return {entries,changed:false,error:'Não foi possível acomodar todas as pendências nos dias disponíveis. Ajuste a disponibilidade; nenhum registro foi alterado.'};
 return {entries:work,carried,moved,changed:true,placements};
}
let flowing=false;
function runReflow(force=false){if(flowing||scheduled||reviewRun)return false;let today=todayKey();if(!force&&flowState.last===today)return false;flowing=true;try{let result=planCarry(agendaEntries,today,configForDate,uid);if(result.error){$('flowNotice').textContent=result.error;return false}if(result.changed){agendaEntries=result.entries;persistAgenda();$('flowNotice').textContent=result.carried+' pendência(s) transferida(s) e '+result.moved+' sessão(ões) futura(s) deslocada(s). Histórico preservado.'}else $('flowNotice').textContent='Agenda em dia: nenhuma pendência anterior para transferir.';flowState.last=today;write(reflowKey,flowState);return result.changed}finally{flowing=false}}
function firstPending(subject,l){let d=qcDisc(subject);if(!d)return null;return d.topics.find(t=>mastery(d.name,t.label,l).n<15)||null}
function prerequisite(e){let d=qcDisc(e.subject),l=taskLevel(e);if(!d)return null;let current=topicOrder(e);if(current===100000)return null;for(let i=0;i<current;i++){let t=d.topics[i];if(mastery(d.name,t.label,l).n<15)return t}return null}
const originalAgendaStudy=startAgendaStudy;
startAgendaStudy=function(e){
 if(!e)return;
 if(e.date<todayKey()&&!e.archived&&requiresWork(e)&&!scheduled){let id=e.id;runReflow(true);e=agendaEntries.find(x=>x.id===id)||e}
 if(e.archived){let target=agendaEntries.filter(x=>activeEntry(x)&&taskKey(x)===taskKey(e)&&requiresWork(x)).sort((a,b)=>a.date.localeCompare(b.date))[0];if(target){chooseDate(target.date);go('agenda');showAgendaMessage('Sessão histórica. A continuação está programada para '+labelDate(target.date)+'.');return}showAgendaMessage('Este registro faz parte do histórico.');return}
 if(e.date>todayKey()&&requiresWork(e)){chooseDate(e.date);go('agenda');showAgendaMessage('Esta sessão está programada para '+labelDate(e.date)+'. Conclua a missão do dia atual primeiro.');return}
 let earlier=requiresWork(e)?prerequisite(e):null;if(earlier){let target=agendaEntries.filter(x=>activeEntry(x)&&topicKey(x.subject,x.topic)===topicKey(e.subject,earlier.label)&&taskLevel(x)===taskLevel(e)&&requiresWork(x)).sort((a,b)=>a.date.localeCompare(b.date))[0];if(target)chooseDate(target.date);go('agenda');showAgendaMessage('Trilha bloqueada. Antes de avançar, conclua '+earlier.n+' · '+earlier.label+'.');return}
 if(e.external&&requiresWork(e)){e.done=false;e.external=false;persistAgenda()}
 if(requiresWork(e)){let remaining=actualRemaining(e),expected=progress(e)+remaining;if(qcDisc(e.subject)&&e.count!==expected){e.count=expected;persistAgenda()}}
 originalAgendaStudy(e)
};
const oldEntryHTML=entryHTML;
entryHTML=function(e,compact=false){
 if(e.archived){let n=progress(e);return '<div class="agenda-item history-entry"><div class="row" style="margin:0"><small>'+esc(e.time)+'</small><span class="muted">Histórico · transferido</span></div><b>'+esc(e.subject)+'</b><div>'+esc(e.topic)+'</div><p class="muted">'+n+'/'+e.count+' questões neste registro</p><p class="muted">As questões restantes foram mantidas na sequência.</p><button class="btn" data-agenda-action="start" data-id="'+esc(e.id)+'">Ver continuação</button></div>'}
 let html=oldEntryHTML(e,compact),pr=prerequisite(e),blocked=requiresWork(e)&&pr;let extra=e.carriedFrom?'<p class="carry-tag">↻ Continuação de '+esc(e.carriedFrom.split('-').reverse().join('/'))+' · '+Math.max(0,e.count-progress(e))+' restantes</p>':'';
 if(blocked)extra+='<p class="muted">🔒 Após concluir: '+esc(pr.n+' · '+pr.label)+'</p>';
 if(e.done&&!e.external&&progress(e)>=e.count)html=html.replace('class="agenda-item ','class="agenda-item complete-entry ');
 return html.replace('<div class="actions">',extra+'<div class="actions">')
};
document.addEventListener('click',ev=>{let b=ev.target.closest('[data-agenda-action]');if(!b)return;let e=agendaEntries.find(x=>x.id===b.dataset.id);if(!e)return;let a=b.dataset.agendaAction;if((e.archived||e.date<todayKey())&&a!=='start'){ev.stopImmediatePropagation();showAgendaMessage('O histórico de estudos não pode ser alterado.');return}if(a==='done'&&qcDisc(e.subject)&&actualRemaining(e)>0){ev.stopImmediatePropagation();showAgendaMessage('Conclua as questões pendentes para avançar. Não é possível marcar este tópico como estudado manualmente.');return}},true);
const prevDraw=drawAgenda;
drawAgenda=function(){prevDraw();for(let b of $('agendaGrid').querySelectorAll('[data-date]')){let m=dayScore(b.dataset.date);if(m.medal==='gold')b.classList.add('day-all-green')} };
function renderTrail(){let select=$('trailSubject');if(!select.value&&pref.subjects.length)select.value=pref.subjects[0];let d=qcDisc(select.value)||qcCatalog[0];if(!d)return;let l=$('trailLevel').value||'Fácil',search=norm($('trailSearch').value),state=$('trailState').value,all=(pref.tjProfile?scopedTopics(d,pref):d.topics).map(t=>({t,m:mastery(d.name,t.label,l)})),first=all.findIndex(x=>x.m.n<15),total=all.length*15,done=all.reduce((n,x)=>n+x.m.n,0),completed=all.filter(x=>x.m.n>=15).length;
 $('trailSummary').innerHTML='<b>'+esc(d.name)+'</b><div class="row"><span>'+completed+'/'+all.length+' tópicos concluídos</span><b>'+Math.round(done/(total||1)*100)+'%</b></div><div class="bar"><i style="width:'+Math.min(100,done/(total||1)*100)+'%"></i></div><p class="muted">'+done+' questões respondidas · '+esc(l)+'</p>';
 let out=$('trailRows');out.replaceChildren();let shown=0;for(let i=0;i<all.length;i++){let {t,m}=all[i],can=L.indexOf(l)<=L.indexOf(unlocked(d.name,t.label)),kind=m.n>=15?'complete':i===first&&can?'current':'locked';if(search&&!norm(t.n+' '+t.label).includes(search)||state!=='all'&&state!==kind)continue;let card=document.createElement('div');card.className='trail-node trail-'+kind;let icon=kind==='complete'?'✓':kind==='current'?'▶':'🔒';card.innerHTML='<span class="trail-dot">'+icon+'</span><div class="trail-body"><b>'+esc(t.n+' · '+t.label)+'</b><div class="row"><small>'+m.n+'/15 questões · '+(kind==='complete'?'Concluído':kind==='current'?'Próximo tópico':'Bloqueado')+'</small><b>'+Math.round(m.n/15*100)+'%</b></div><div class="bar"><i style="width:'+Math.min(100,m.n/15*100)+'%"></i></div><small class="muted">'+(m.pass?'Revisão aprovada':m.n>=15?'Revisão pendente ou aproveitamento insuficiente':m.n>0?'Em andamento':'Aguardando sequência')+'</small></div>';if(kind==='current'){let e=agendaEntries.filter(e=>activeEntry(e)&&topicKey(e.subject,e.topic)===topicKey(d.name,t.label)&&taskLevel(e)===l&&requiresWork(e)).sort((a,b)=>a.date.localeCompare(b.date))[0];if(e){let button=document.createElement('button');button.className='btn';button.textContent='Ver sessão';button.onclick=()=>{chooseDate(e.date);go('agenda')};card.querySelector('.trail-body').append(button)}}out.append(card);shown++}if(!shown)out.textContent='Nenhum tópico corresponde ao filtro.'}
$('trailSubject').replaceChildren(...qcCatalog.map(d=>new Option(d.name,d.name)));$('trailSubject').value=pref.subjects[0]||qcCatalog[0]?.name||'';for(let id of ['trailSubject','trailLevel','trailState'])$(id).onchange=renderTrail;$('trailSearch').oninput=renderTrail;
$('reflowNow').onclick=()=>{config();runReflow(true);refresh();drawAgendaSummary()};
const originalRefresh=refresh;refresh=function(){originalRefresh();if($('trail').classList.contains('active'))renderTrail()};
const previousGo=go;go=function(k){if(k!=='study'&&scheduled&&document.getElementById('study').classList.contains('active')){timerStop();scheduled=null;scheduledBank=null;reviewRun=null;reviewDate=null;reviewEnd=0;qi=0;$('difficulty').disabled=false;$('agendaStudyInfo').hidden=true;paintReviewClock();load()}if(!scheduled&&!reviewRun)runReflow();previousGo(k);if(k==='trail')renderTrail()};
const beforeDayAnswer=answer;answer=function(i){if(scheduled&&!reviewRun&&scheduled.date<todayKey()&&document.getElementById('study').classList.contains('active')){go('agenda');runReflow(true);chooseDate(todayKey());showAgendaMessage('Novo dia: sua sessão anterior foi reagendada. Abra a continuação para manter o histórico correto.');return}beforeDayAnswer(i)};
let visibleDay=todayKey();setInterval(()=>{let k=todayKey();if(k!==visibleDay&&!scheduled&&!reviewRun){visibleDay=k;runReflow(true);refresh();drawAgendaSummary()}},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!scheduled&&!reviewRun){runReflow();refresh();drawAgendaSummary()}});
runReflow(true);


/* NEO 3.1: laboratory progress and user-assisted original question generation */
const labLevelKey='rpmNeoLabLevel';
let labLevel=read(labLevelKey,'Fácil');if(!L.includes(labLevel))labLevel='Fácil';
const labSelector=document.createElement('select');labSelector.id='labLevel';labSelector.setAttribute('aria-label','Nível dos tubos');for(let l of L)labSelector.append(new Option(l,l));labSelector.value=labLevel;labSelector.style.fontSize='12px';$('labPanel').querySelector('.row').append(labSelector);
labSelector.onchange=()=>{labLevel=labSelector.value;write(labLevelKey,labLevel);renderLab()};
function labStats(d,l){let a=(pref.tjProfile?scopedTopics(d,pref):d.topics).map(t=>mastery(d.name,t.label,l));let completed=a.filter(x=>x.n>=15).length,total=a.length,questions=a.reduce((n,x)=>n+x.n,0);return {completed,total,questions,percent:total?completed/total*100:0}}
function renderLab(){
 const box=$('labTubes'),names=[...new Set(pref.subjects||[])];box.replaceChildren();
 $('labMonth').textContent=month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+' · '+labLevel+' · tópicos concluídos';
 $('labCaption').textContent='O líquido verde sobe a cada tópico concluído (15 questões). O tubo chega a 100% quando todos os tópicos deste nível terminam. Toque para abrir a trilha.';
 if(!names.length){let p=document.createElement('p');p.className='muted';p.textContent='Escolha as disciplinas do mês na agenda para criar seus tubos de aprendizagem.';box.append(p);return}
 for(let i=0;i<names.length;i++){let d=qcDisc(names[i]);if(!d)continue;let a=labStats(d,labLevel),p=a.percent,shown=p===100?100:p===0?0:Math.floor(p*100)/100,height=124*p/100,y=153-height,clip='rpmLabClip'+i;let b=document.createElement('button');b.type='button';b.className='lab-tube'+(p===100?' full':'');b.setAttribute('aria-label',d.name+': '+a.completed+' de '+a.total+' tópicos concluídos. Abrir trilha.');
 b.innerHTML='<svg viewBox="0 0 104 184" aria-hidden="true"><defs><clipPath id="'+clip+'"><path d="M32 25 H72 V143 Q72 163 52 163 Q32 163 32 143 Z"/></clipPath><linearGradient id="rpmGreen'+i+'" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#0d9656"/><stop offset=".55" stop-color="#45ed98"/><stop offset="1" stop-color="#17a65f"/></linearGradient></defs><path d="M30 24 V143 Q30 165 52 165 Q74 165 74 143 V24" fill="var(--hero)" fill-opacity=".35" stroke="var(--muted)" stroke-width="2"/><g clip-path="url(#'+clip+')">'+(p>0?'<rect class="lab-liquid" x="30" y="'+(163-height)+'" width="44" height="'+height+'" fill="url(#rpmGreen'+i+')"/><ellipse cx="52" cy="'+(163-height)+'" rx="20" ry="3" fill="#80ffba" opacity=".85"/>':'')+'</g><path d="M38 32 V140" stroke="var(--text)" stroke-width="2" opacity=".14" stroke-linecap="round"/><rect x="27" y="18" width="50" height="8" rx="3" fill="var(--panel2)" stroke="var(--muted)" stroke-width="1.5"/>'+[0,25,50,75,100].map(v=>{let yy=163-124*v/100;return '<path d="M75 '+yy+'h'+(v%50===0?7:4)+'" stroke="var(--muted)" stroke-width="1"/><text x="84" y="'+(yy+3)+'" fill="var(--muted)" font-size="8">'+v+'</text>'}).join('')+'<ellipse cx="52" cy="173" rx="30" ry="3" fill="var(--muted)" opacity=".13"/></svg><span class="lab-percent">'+String(shown).replace(".",",")+'%</span><b>'+esc(d.name)+'</b><small>'+a.completed+'/'+a.total+' tópicos</small><small>'+a.questions+' questões respondidas</small>';
 b.onclick=()=>{$('trailSubject').value=d.name;$('trailLevel').value=labLevel;$('trailState').value='all';$('trailSearch').value='';go('trail')};box.append(b)
 }
}
const prevSelection=renderSelection;renderSelection=function(){prevSelection();renderLab()};
const prevLabRefresh=refresh;refresh=function(){prevLabRefresh();renderLab()};
const aiS=$('aiSubject'),aiT=$('aiTopic'),aiL=$('aiLevel');
function aiTopics(wanted){let d=qcDisc(aiS.value);aiT.replaceChildren(...(d?.topics||[]).map(t=>new Option(t.n+' · '+t.label,t.label)));if(wanted){let match=d?.topics.find(t=>topicKey(d.name,t.label)===topicKey(d.name,wanted));if(match)aiT.value=match.label}}
aiS.replaceChildren(...qcCatalog.map(d=>new Option(d.name,d.name)));aiS.value=pref.subjects[0]||qcCatalog[0]?.name||'';aiTopics();aiS.onchange=()=>aiTopics();
function aiPrompt(){let d=qcDisc(aiS.value),topic=aiT.value,l=aiL.value;if(!d||!topic)return '';let known=bankFor({subject:d.name,topic},l).map(q=>q[1]);let rules=l==='Fácil'?'Enunciados preferencialmente de até 30 palavras, uma ideia principal por questão; 4 alternativas curtas e comentários de uma frase por alternativa.':l==='Médio'?'Situações práticas curtas, comparação de conceitos e exceções; 4 alternativas e comentários objetivos.':'Casos mais complexos, distinções e exceções relevantes; 4 alternativas e comentários fundamentados.';return 'Elabore 15 questões ORIGINAIS em português brasileiro para concursos públicos, sem copiar questões comerciais. Identifique todas como criadas por IA, nunca atribua banca, ano, concurso ou cargo de prova real. Disciplina exata: '+d.name+'. Assunto exato: '+topic+'. Nível: '+l+'. '+rules+' Cubra diferentes pontos do tópico, sem sair dele e sem repetir conceitos de forma artificial. Consulte a legislação oficial vigente e, se necessário, jurisprudência oficial; não invente dispositivos ou julgados. Confira o gabarito independentemente, confronte cada alternativa e comentário com legislação vigente e referências oficiais precisas. Se não conseguir confirmar o gabarito, a vigência ou a referência, descarte a questão; jamais invente. Inclua referências jurídicas precisas e links oficiais quando disponíveis. Não declare validação externa realizada sem evidência. Responda APENAS um vetor JSON válido, sem Markdown, com 15 objetos no formato: '+JSON.stringify({subject:d.name,topic,level:l,question:'enunciado',options:['A','B','C','D'],correct:0,comments:['comentário A','comentário B','comentário C','comentário D'],memo:'frase curta de memorização',reference:'artigo, norma ou fonte jurídica oficial verificável',origin:{kind:'ai',model:'ChatGPT'}})+'. correct é índice de 0 a 3; distribua as posições corretas. Cada comentário deve explicar por que a alternativa está correta ou errada. Evite estes enunciados já cadastrados: '+JSON.stringify(known.slice(0,50))+'.'};
$('aiPromptCopy').onclick=async()=>{let p=aiPrompt();if(!p){$('aiStatus').textContent='Selecione uma disciplina e um assunto.';return}try{await navigator.clipboard.writeText(p);$('aiStatus').textContent='Comando copiado. Abra o ChatGPT, cole e envie.'}catch{let x=document.createElement('textarea');x.value=p;x.style.width='100%';x.rows=6;$('aiStatus').replaceChildren(document.createTextNode('Copie o comando abaixo manualmente:'),x);x.focus();x.select()}};
$('aiImport').onclick=()=>{$('aiStatus').textContent='Aguardando inicialização do verificador jurídico.'};
const oldLabEntry=entryHTML;
entryHTML=function(e,compact=false){let html=oldLabEntry(e,compact);if(!e.archived&&!e.done&&qcDisc(e.subject)&&bankFor(e,taskLevel(e)).filter(q=>!uniqueStudy(e.subject,e.topic,taskLevel(e)).has(qKey(e.subject,e.topic,taskLevel(e),q))).length<actualRemaining(e)){html=html.replace('</div></div>','<button class="btn" data-ai-session="'+esc(e.id)+'">Preparar questões IA</button></div></div>')}return html};
document.addEventListener('click',ev=>{let b=ev.target.closest('[data-ai-session]');if(!b)return;let e=agendaEntries.find(x=>x.id===b.dataset.aiSession);if(!e)return;let d=qcDisc(e.subject);if(!d)return;aiS.value=d.name;aiTopics(e.topic);aiL.value=taskLevel(e);$('aiStatus').textContent='Assunto da sessão selecionado. Copie o comando para gerar questões.';go('library');$('aiPromptCopy').scrollIntoView({block:'center'})});

$('originExamTemplate').onclick=()=>download('modelo-origem-questoes.json',JSON.stringify({questions:[{subject:'Direito Constitucional',topic:'Teoria da Constituição',level:'Fácil',question:'SUBSTITUA PELO ENUNCIADO AUTORIZADO',options:['Alternativa A','Alternativa B'],correct:0,comments:['Comentário A','Comentário B'],memo:'Fundamentação conferida',origin:{kind:'official',board:'FGV',year:2024,role:'PREENCHA O CARGO EXATO',exam:'PREENCHA O CONCURSO EXATO',questionNumber:'PREENCHA O NÚMERO',sourceURL:'',sourceDocument:'PREENCHA O NOME DO CADERNO DE PROVA',reviewed:false}}]},null,2),'application/json');
$('originPromptCopy').onclick=async()=>{let p='Analise somente os cadernos de prova e gabaritos definitivos autorizados que anexarei. Identifique banca (FCC, FGV ou CESPE/Cebraspe), ano (2024, 2025 ou 2026), cargo exato, concurso, número original da questão, documento ou URL de origem, e resposta oficial. Não deduza metadados pelo estilo da questão. Não invente cargo, ano, referência ou resposta. Se a informação não estiver comprovada, use origin.kind="unknown" e deixe campos não identificados vazios. Não inclua questões anuladas como válidas, nem questões fora do período e bancas. Diferencie questões originais de questões adaptadas ou elaboradas por IA. Comentários criados por IA não transformam a questão oficial em questão IA; registre isso em memo. Classifique cada questão por disciplina, assunto e nível Fácil, Médio ou Difícil. Para material que eu tenho direito de reproduzir, devolva JSON com questions: [{subject,topic,level,question,options,correct,comments,memo,origin:{kind:"official",board,year,role,exam,questionNumber,sourceURL,sourceDocument,reviewed:false}}]. correct é índice de zero. Não marque reviewed como true; eu farei a conferência. Em questões certo/errado preserve as duas opções. Se não tiver acesso ao material, peça o arquivo em vez de inventar questões.';try{await navigator.clipboard.writeText(p);$('originImportStatus').textContent='Comando copiado. Abra o ChatGPT com os cadernos e gabaritos autorizados.'}catch{let x=document.createElement('textarea');x.value=p;x.rows=8;x.style.width='100%';$('originImportStatus').replaceChildren(x);x.focus();x.select()}};
paintOrigin(currentBank()[qi]);

/* NEO: real bank inventory and explicit monthly acquisition scope */
function bankIndex(){
 let rows=new Map;
 function put(subject,topic,l,q,meta){let k=qKey(subject,topic,l,q);if(!rows.has(k))rows.set(k,{subject:discipline(subject),topic:canonical(subject,topic),level:l,key:k,kind:meta.kind})}
 for(let x of imported)if(originMeta(x).kind!=='demo')put(x.subject,x.topic,x.level,rowQ(x),originMeta(x));
 // Demonstration questions are not received study-bank records.
 return [...rows.values()]
}
function countRows(rows){return {total:rows.length,easy:rows.filter(x=>x.level==='Fácil').length,medium:rows.filter(x=>x.level==='Médio').length,hard:rows.filter(x=>x.level==='Difícil').length,ai:rows.filter(x=>x.kind==='ai').length,official:rows.filter(x=>x.kind==='official').length,demo:rows.filter(x=>x.kind==='demo').length,other:rows.filter(x=>!['ai','official','demo'].includes(x.kind)).length}}
function disciplineRows(d,rows){return rows.filter(x=>norm(x.subject)===norm(d.name))}
function exactRows(d,t,rows){let key=topicKey(d.name,t.label);return rows.filter(x=>topicKey(x.subject,x.topic)===key)}
function topicCounts(d,t,rows){let direct=exactRows(d,t,rows),children=d.topics.filter(x=>x.n.startsWith(t.n+'.')),keys=new Set([t,...children].map(x=>topicKey(d.name,x.label)));return {direct:countRows(direct),branch:rows.filter(x=>keys.has(topicKey(x.subject,x.topic))).length,children:children.length}}
function countText(c){return c.total?c.total+' cadastradas'+[c.easy?'Fácil '+c.easy:'',c.medium?'Médio '+c.medium:'',c.hard?'Difícil '+c.hard:''].filter(Boolean).map(x=>' · '+x).join(''):'Aguardando questões'}
function sourceText(c){return [c.ai?'IA '+c.ai:'',c.official?'Provas com origem informada '+c.official:'',c.demo?'Demonstração '+c.demo:'',c.other?'Outras '+c.other:''].filter(Boolean).join(' · ')}
function renderInventory(){let d=qcDisc($('inventorySubject').value),out=$('inventoryRows');out.replaceChildren();if(!d)return;let rows=disciplineRows(d,bankIndex()),c=countRows(rows),search=norm($('inventorySearch').value);$('inventorySummary').textContent=d.name+' · '+countText(c)+' · '+sourceText(c);let topics=d.topics.filter(t=>!search||norm(t.n+' '+t.label).includes(search));for(let t of topics){let c=topicCounts(d,t,rows),node=document.createElement('div');node.className='inventory-row';node.innerHTML='<b>'+esc(t.n+' · '+t.label)+'</b><p class="bank-count '+(c.direct.easy>=15?'ready':'low')+'">'+esc(countText(c.direct))+'</p><p class="bank-count">'+esc(sourceText(c.direct))+'</p>'+(c.children&&c.branch?'<p class="bank-count">Incluindo '+c.children+' subassuntos: '+c.branch+' questões únicas</p>':'');out.append(node)}if(!topics.length)out.textContent='Nenhum tópico encontrado.'}
$('inventorySubject').replaceChildren(...qcCatalog.map(d=>new Option(d.name,d.name)));$('inventorySubject').onchange=renderInventory;$('inventorySearch').oninput=renderInventory;
function renderPriorityInfo(){let d=qcDisc($('prioritySubject').value),n=$('priorityTopic').value,t=d?.topics.find(x=>x.n===n);if(!d||!t){$('priorityInfo').textContent='Selecione uma disciplina e um assunto.';return}let index=d.topics.indexOf(t),before=d.topics.slice(0,index).filter(x=>mastery(d.name,x.label,'Fácil').n<15),remaining=before.reduce((n,x)=>n+15-mastery(d.name,x.label,'Fácil').n,0),rows=disciplineRows(d,bankIndex()),c=topicCounts(d,t,rows);$('priorityInfo').textContent=countText(c.direct)+' no tópico exato. '+(c.children?'Com subassuntos: '+c.branch+'. ':'')+(before.length?'Antes deste tópico: '+before.length+' anteriores pendentes ('+remaining+' questões fáceis restantes).':'Nenhum pré-requisito anterior pendente no nível fácil.')}
function renderPriorityTopics(){let d=qcDisc($('prioritySubject').value),q=norm($('prioritySearch').value),prev=$('priorityTopic').value;$('priorityTopic').replaceChildren(new Option('Selecione o assunto',''),...(d?.topics||[]).filter(t=>!q||norm(t.n+' '+t.label).includes(q)).map(t=>new Option(t.n+' · '+t.label,t.n)));if([...$('priorityTopic').options].some(o=>o.value===prev))$('priorityTopic').value=prev;renderPriorityInfo()}
function renderPriority(){let sel=$('prioritySubject'),previous=sel.value;sel.replaceChildren(new Option('Selecione uma disciplina do mês',''),...pref.subjects.map(n=>new Option(n,n)));if(pref.subjects.includes(previous))sel.value=previous;else if(pref.subjects.length)sel.value=pref.subjects[0];renderPriorityTopics();let box=$('priorityList');box.replaceChildren();for(let name of pref.subjects){let d=qcDisc(name),targets=pref.targets?.[name]||[];if(!d||!targets.length)continue;let p=document.createElement('div');p.className='priority-row';let labels=targets.map(n=>d.topics.find(t=>t.n===n)).filter(Boolean);p.innerHTML='<b>'+esc(name)+'</b><p class="muted">Metas: '+esc(labels.map(t=>t.n+' · '+t.label).join('; '))+'</p><p class="muted">Escopo autorizado: primeiros '+scopedTopics(d,pref).length+' tópicos, na sequência.</p>';box.append(p)}if(!box.children.length)box.textContent='Sem metas específicas: trilha completa das disciplinas selecionadas.'}
$('prioritySubject').onchange=renderPriorityTopics;$('prioritySearch').oninput=renderPriorityTopics;$('priorityTopic').onchange=renderPriorityInfo;
$('priorityAdd').onclick=()=>{let d=qcDisc($('prioritySubject').value),t=d?.topics.find(x=>x.n===$('priorityTopic').value);if(!d||!t||!pref.subjects.includes(d.name))return;let previous=d.topics.slice(0,d.topics.indexOf(t)).filter(x=>mastery(d.name,x.label,'Fácil').n<15);if(!confirm('Incluir '+t.n+' · '+t.label+' e autorizar '+previous.length+' pré-requisitos pendentes? Os assuntos anteriores serão estudados primeiro.'))return;pref.targets=pref.targets||{};pref.targets[d.name]=[...new Set([...(pref.targets[d.name]||[]),t.n])];saveMonth();renderPriority();$('planStatus').textContent='Meta salva. Use Reorganizar sessões futuras para aplicar à agenda já gerada, preservando respostas e histórico.'};
$('priorityFull').onclick=()=>{let d=qcDisc($('prioritySubject').value);if(!d)return;delete pref.targets[d.name];saveMonth();renderPriority();$('planStatus').textContent='Trilha completa autorizada. Gere ou reorganize a agenda.'};
function monthAuthorized(subject,topic,l){let d=qcDisc(subject),p=monthID();if(!d)return false;return agendaEntries.some(e=>!e.archived&&!e.cancelled&&e.date.startsWith(p)&&topicKey(e.subject,e.topic)===topicKey(d.name,topic)&&taskLevel(e)===l&&(!e.done||e.external)&&requiresWork(e)&&(!e.autoPlan||e.carriedFrom||(pref.subjects.includes(d.name)&&scopedTopics(d,pref).some(t=>topicKey(d.name,t.label)===topicKey(d.name,topic)))))}
function aiNeed(){let d=qcDisc(aiS.value);if(!d||!aiT.value)return {count:0,available:0,need:0};let e={subject:d.name,topic:aiT.value},l=aiL.value,b=bankFor(e,l),used=uniqueStudy(d.name,e.topic,l),available=b.filter(q=>!used.has(qKey(d.name,e.topic,l,q))).length;return {count:b.length,available,need:Math.max(0,15-Math.min(15,used.size)-available)}}
function syncAiScope(){let ok=monthAuthorized(aiS.value,aiT.value,aiL.value),a=aiNeed();$('aiScope').textContent=(aiT.value?a.count+' cadastradas · '+a.available+' inéditas · '+a.need+' faltam para completar a meta. ':'')+(ok?'Tópico autorizado na agenda do mês.':'Gere ou selecione este tópico na agenda mensal antes de solicitar novas questões.');$('aiPromptCopy').disabled=!ok||!a.need;$('aiImport').disabled=!ok;if($('aiQuantity'))$('aiQuantity').value=a.need+' questões faltantes'}
const scopedAiPrompt=aiPrompt;aiPrompt=function(){if(!monthAuthorized(aiS.value,aiT.value,aiL.value))return '';let n=generationNeed(aiS.value,aiT.value,aiL.value);if(!n)return '';return scopedAiPrompt().replace('Elabore 15 questões','Elabore '+n+' questões').replace('com 15 objetos','com '+n+' objetos')};
let oldAiImport=$('aiImport').onclick;$('aiImport').onclick=()=>{if(!monthAuthorized(aiS.value,aiT.value,aiL.value)){$('aiStatus').textContent='Assunto não autorizado na agenda do mês.';return}oldAiImport();syncAiScope()};
const beforeAiTopics=aiTopics;aiTopics=function(wanted){beforeAiTopics(wanted);syncAiScope()};aiS.onchange=()=>aiTopics();aiT.onchange=syncAiScope;aiL.onchange=syncAiScope;
const preCountChoices=renderChoices;renderChoices=function(){preCountChoices();let rows=bankIndex(),q=norm($('planSearch').value),ds=qcCatalog.filter(d=>!q||norm(d.name).includes(q));[...monthSubjects.querySelectorAll('label')].forEach((el,i)=>{let d=ds[i];if(!d)return;let p=document.createElement('small');p.className='bank-count';p.textContent=(countRows(disciplineRows(d,rows)).total?countRows(disciplineRows(d,rows)).total+' questões cadastradas':'Aguardando questões');el.append(p)})};
$('planSearch').oninput=renderChoices;
const priorSelection=renderSelection;renderSelection=function(){priorSelection();renderPriority();syncAiScope()};
const prevCompactTopics=compactTopics;compactTopics=function(){prevCompactTopics();let d=qcDisc($('aSubject').value);if(!d)return;let rows=disciplineRows(d,bankIndex()),q=norm($('qcSearch').value),ts=d.topics.filter(t=>!q||norm(t.n+' '+t.label).includes(q)).slice(0,160);[...$('compactTopics').querySelectorAll('button')].forEach((b,i)=>{if(ts[i]){let c=topicCounts(d,ts[i],rows);let span=document.createElement('small');span.className='bank-count';span.style.display='block';span.textContent=(c.direct.total?c.direct.total+' cadastradas no tópico':'Aguardando questões')+(c.children&&c.branch?' · '+c.branch+' com subassuntos':'');b.append(span)}})};
qcOptions=compactTopics;$('qcSearch').oninput=compactTopics;
const prevTrail=renderTrail;renderTrail=function(){prevTrail();let d=qcDisc($('trailSubject').value);if(!d)return;let rows=disciplineRows(d,bankIndex()),l=$('trailLevel').value,search=norm($('trailSearch').value),state=$('trailState').value,first=d.topics.findIndex(t=>mastery(d.name,t.label,l).n<15),ts=d.topics.filter((t,i)=>{let m=mastery(d.name,t.label,l),kind=m.n>=15?'complete':i===first&&L.indexOf(l)<=L.indexOf(unlocked(d.name,t.label))?'current':'locked';return (!search||norm(t.n+' '+t.label).includes(search))&&(state==='all'||state===kind)});$('trailBankSummary').textContent=countText(countRows(rows));[...$('trailRows').querySelectorAll('.trail-body')].forEach((el,i)=>{let t=ts[i];if(!t)return;let c=topicCounts(d,t,rows),n=rows.filter(x=>x.level===l&&topicKey(x.subject,x.topic)===topicKey(d.name,t.label)).length,p=document.createElement('p');p.className='bank-count '+(n>=15?'ready':'low');p.textContent=(c.direct.total?c.direct.total+' cadastradas neste tópico':'Aguardando questões')+(n?' · '+n+' no nível '+l:'')+(c.children&&c.branch?' · '+c.branch+' incluindo subassuntos':'');el.append(p)})};
for(let id of ['trailSubject','trailLevel','trailState'])$(id).onchange=renderTrail;$('trailSearch').oninput=renderTrail;
const prevCountEntry=entryHTML;entryHTML=function(e,compact=false){let html=prevCountEntry(e,compact),l=taskLevel(e),n=bankFor(e,l).length,used=uniqueStudy(e.subject,e.topic,l),available=bankFor(e,l).filter(q=>!used.has(qKey(e.subject,e.topic,l,q))).length;return html.replace('<div class="actions">','<p class="bank-count '+(available>=actualRemaining(e)?'ready':'low')+'">'+(n?n+' cadastradas no nível'+(available?' · '+available+' inéditas disponíveis':''):'Aguardando questões')+'</p><div class="actions">')};
const countRefresh=refresh;refresh=function(){countRefresh();renderInventory();renderPriorityInfo();syncAiScope()};
renderChoices();renderPriority();renderInventory();syncAiScope();compactTopics();

renderLab();


/* On-demand original question packs and official source catalog */
const seedFiles=[{subject:'Direito Constitucional',topic:'Teoria da Constituição',level:'Fácil',file:'ia-constitucional-1.json'},{subject:'Direito Penal',topic:'Noções Fundamentais',level:'Fácil',file:'ia-penal-1.json'},...[
['Conceitos iniciais de Direito Administrativo - Histórico, Funções de Estado e Fontes','ia-adm-1.json'],['Regime jurídico administrativo','ia-adm-2.json'],['Conceito de administração pública','ia-adm-2-1.json']].map(([topic,file])=>({subject:'Direito Administrativo',topic,level:'Fácil',file,curated:true}))];
function seedFor(subject,topic,l){return seedFiles.find(x=>x.level===l&&topicKey(x.subject,x.topic)===topicKey(subject,topic))}
async function importSeed(subject,topic,l){if(!monthAuthorized(subject,topic,l))throw Error('Tópico não autorizado no plano mensal.');let seed=seedFor(subject,topic,l);if(!seed)throw Error('Ainda não existe pacote pronto para este tópico. Use o gerador assistido.');let r=await fetch(seed.file,{cache:'no-cache'});if(!r.ok)throw Error('Pacote indisponível: '+r.status);let a=(await r.json()).questions;if(!Array.isArray(a))throw Error('Pacote inválido');if(!monthAuthorized(subject,topic,l))throw Error('O plano mudou durante a operação.');let b=bankFor({subject,topic},l),used=uniqueStudy(subject,topic,l),available=b.filter(q=>!used.has(qKey(subject,topic,l,q))).length,need=generationNeed(subject,topic,l),seen=new Set(b.map(q=>qKey(subject,topic,l,q))),next=imported.slice(),n=0;for(let x of a){if(n>=need)break;if(topicKey(x.subject,x.topic)!==topicKey(subject,topic)||x.level!==l||typeof x.question!=='string'||x.options?.length!==4||x.comments?.length!==4||!Number.isInteger(x.correct)||x.correct<0||x.correct>3||!x.reference)throw Error('Questão inválida no pacote.');let k=qKey(subject,topic,l,rowQ(x));if(seen.has(k))continue;seen.add(k);next.push({...x,origin:{kind:'ai',model:'ChatGPT',reference:x.reference,reviewed:false}});n++}if(n&&!write(bankKey,next))throw Error('Não foi possível salvar o banco.');imported=next;refresh();return n}
$('seedImport').onclick=async()=>{let btn=$('seedImport');btn.disabled=true;try{let n=await importSeed(aiS.value,aiT.value,aiL.value);$('seedStatus').textContent=n+' questões originais de IA adicionadas. Referências indicadas; revisão jurídica recomendada.'}catch(e){$('seedStatus').textContent=e.message}finally{btn.disabled=false}};
$('exportScope').onclick=()=>{let p=monthID(),seen=new Set,topics=[];for(let e of agendaEntries){let l=taskLevel(e),k=taskKey(e);if(!e.date.startsWith(p)||seen.has(k)||!monthAuthorized(e.subject,e.topic,l))continue;seen.add(k);let b=bankFor(e,l),need=generationNeed(e.subject,e.topic,l);if(need)topics.push({subject:discipline(e.subject),topic:canonical(e.subject,e.topic),level:l,need,existing:b.map(q=>q[1])})}download('rpm-escopo-'+p+'.json',JSON.stringify({month:p,topics},null,2),'application/json')};
fetch('fontes-provas.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(a=>{let box=$('examSources');for(let x of a.sources){let d=document.createElement('div');d.className='inventory-row';let title=document.createElement('b');title.textContent=x.board+' · '+x.exam+' · '+x.role;d.append(title);let p=document.createElement('p');p.className='muted';p.textContent=x.note;d.append(p);for(let [label,url] of [['Página oficial',x.page],['Caderno de prova',x.paper],['Gabarito definitivo',x.key]])if(url){let a=document.createElement('a');a.className='btn';a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;a.style.cssText='font-size:11px;padding:5px 8px;margin:3px;text-decoration:none';d.append(a)}box.append(d)}}).catch(()=>{$('examSources').textContent='Catálogo indisponível; tente recarregar a página.'});
const seedStart=startAgendaStudy;
startAgendaStudy=async function(e){let l=taskLevel(e),b=bankFor(e,l),need=actualRemaining(e),available=b.filter(q=>!uniqueStudy(e.subject,e.topic,l).has(qKey(e.subject,e.topic,l,q))).length;if(!scheduled&&e.date===todayKey()&&!e.archived&&requiresWork(e)&&!prerequisite(e)&&l===resolveLevel(e)&&generationNeed(e.subject,e.topic,l)>0&&seedFor(e.subject,e.topic,l)&&monthAuthorized(e.subject,e.topic,l)){try{await importSeed(e.subject,e.topic,l)}catch(err){showAgendaMessage(err.message)}}seedStart(e)};


/* Readiness is based exclusively on received question records, never the theoretical curriculum size. */
const aiLoading=new Set();
function readiness(subject,topic,l){
 let b=bankFor({subject,topic},l),used=uniqueStudy(subject,topic,l),ai=b.filter(q=>metaForQuestion(q).kind==='ai').length,available=b.filter(q=>!used.has(qKey(subject,topic,l,q))).length,remaining=Math.max(0,15-Math.min(15,used.size)),need=Math.max(0,remaining-available);
 return {total:b.length,ai,available,remaining,need,aiNeed:Math.max(0,15-ai),ready:remaining>0&&available>=remaining,completed:remaining===0};
}
function generationNeed(subject,topic,l){let a=readiness(subject,topic,l);return a.completed?0:l==='Fácil'?Math.max(a.need,a.aiNeed):a.need}
function readyLabel(subject,topic,l){
 let a=readiness(subject,topic,l),loading=aiLoading.has(topicKey(subject,topic)+'|'+l);
 if(loading)return {kind:'loading',text:'Recebendo questões IA…'};
 if(l==='Fácil'&&a.ai>=15)return {kind:'ready',text:'✓ 15 questões fáceis de IA recebidas'+(a.ai>15?' ('+a.ai+' no acervo)':'')+(a.completed?' · Estudo concluído':a.ready?' · Bloco pronto':' · Verificar questões restantes')};
 if(a.completed)return {kind:'ready',text:'Estudo concluído'+(a.ai?' · '+a.ai+' questões de IA recebidas':'')};
 if(a.ai>0)return {kind:'partial',text:a.ai+' de 15 questões IA recebidas'+(a.ready?' · Bloco de estudo disponível':' · Faltam '+a.need+' inéditas para estudar')};
 if(seedFor(subject,topic,l))return {kind:'available',text:'Pacote IA disponível para receber'+(a.ready?' · Bloco de estudo disponível':'')};
 return {kind:'waiting',text:'Aguardando geração IA'+(a.ready?' · Bloco de estudo disponível':' · Ainda não há bloco completo')};
}
function labelHTML(subject,topic,l){let x=readyLabel(subject,topic,l);return '<p class="ai-state '+x.kind+'">'+esc(x.text)+'</p>'}
function plannedEasy(){let p=monthID(),seen=new Set();return agendaEntries.filter(e=>!e.archived&&!e.cancelled&&e.date.startsWith(p)&&taskLevel(e)==='Fácil'&&(monthAuthorized(e.subject,e.topic,'Fácil')||e.done)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).filter(e=>{let k=topicKey(e.subject,e.topic);if(seen.has(k))return false;seen.add(k);return true})}
function renderReadiness(){
 let list=plannedEasy(),out=$('aiReadyRows');out.replaceChildren();
 if(!list.length){$('aiReadySummary').textContent='Gere a agenda mensal para acompanhar a preparação de cada tópico.';out.textContent='Nenhum tópico fácil programado neste mês.';return}
 let ready=list.filter(e=>readiness(e.subject,e.topic,'Fácil').ai>=15).length;
 $('aiReadySummary').textContent=ready?ready+' de '+list.length+' tópicos programados possuem 15 questões fáceis de IA recebidas.':'Questões IA ainda não completas nos tópicos programados. As metas não contam como acervo.';
 for(let e of list){let a=readiness(e.subject,e.topic,'Fácil'),row=document.createElement('div');row.className='ai-ready-row';row.innerHTML='<small class="muted">'+esc(labelDate(e.date))+'</small><b>'+esc(e.subject)+'</b><span>'+esc(e.topic)+'</span>'+labelHTML(e.subject,e.topic,'Fácil')+(a.total?'<small class="muted">'+a.total+' questões reais cadastradas · '+a.available+' inéditas disponíveis</small>':'');
 if(monthAuthorized(e.subject,e.topic,'Fácil')&&generationNeed(e.subject,e.topic,'Fácil')){let b=document.createElement('button');b.type='button';b.className='btn';b.textContent=seedFor(e.subject,e.topic,'Fácil')?'Receber pacote / preparar IA':'Preparar questões com IA';b.onclick=()=>{aiS.value=discipline(e.subject);aiTopics(e.topic);aiL.value='Fácil';syncAiScope();go('library');$('aiPromptCopy').scrollIntoView({block:'center'})};row.append(b)}
 out.append(row)}
}
const receiveSeed=importSeed;
importSeed=async function(subject,topic,l){let k=topicKey(subject,topic)+'|'+l;if(aiLoading.has(k))return 0;aiLoading.add(k);renderReadiness();try{return await receiveSeed(subject,topic,l)}finally{aiLoading.delete(k);renderReadiness();drawAgendaSummary()}};
let loadMonthBusy=false;
async function receiveMonthlySeeds(){if(loadMonthBusy)return;loadMonthBusy=true;$('aiLoadMonth').disabled=true;let p=monthID(),list=plannedEasy().filter(e=>seedFor(e.subject,e.topic,'Fácil')&&monthAuthorized(e.subject,e.topic,'Fácil')&&generationNeed(e.subject,e.topic,'Fácil')),received=0,errors=0;try{for(let e of list){if(p!==monthID())break;try{received+=await importSeed(e.subject,e.topic,'Fácil')}catch(err){errors++;$('aiLoadNotice').textContent=err.message}}$('aiLoadNotice').textContent=received?received+' questões IA recebidas e salvas.'+(errors?' '+errors+' pacotes não recebidos.':''):errors?'Falha ao receber '+errors+' pacote(s). Tente novamente.':'Nenhum pacote pronto adicional para os tópicos selecionados. Use o gerador assistido para os demais.'}finally{loadMonthBusy=false;$('aiLoadMonth').disabled=false;refresh();drawAgendaSummary()}}
$('aiLoadMonth').onclick=receiveMonthlySeeds;
const currentFillPlan=fillPlan;
fillPlan=function(one,rebuild=false){currentFillPlan(one,rebuild);receiveMonthlySeeds()};
$('planMonth').onclick=()=>fillPlan(false);$('planOne').onclick=()=>fillPlan(true);$('planRebuild').onclick=()=>fillPlan(false,true);
const previousScope=syncAiScope;syncAiScope=function(){previousScope();let ok=monthAuthorized(aiS.value,aiT.value,aiL.value),a=readiness(aiS.value,aiT.value,aiL.value),need=generationNeed(aiS.value,aiT.value,aiL.value);$('aiScope').textContent=aiT.value?readyLabel(aiS.value,aiT.value,aiL.value).text+' · '+(a.total?a.total+' cadastradas. ':'Nenhum registro recebido. ')+(ok?'Tópico autorizado.':'Tópico fora do planejamento autorizado.'):'Selecione um tópico.';$('aiQuantity').value=need?need+' questões IA a preparar':'Nenhuma geração necessária';$('aiPromptCopy').disabled=!ok||!need;$('aiImport').disabled=!ok||!need};
aiT.onchange=syncAiScope;aiL.onchange=syncAiScope;
function receivedProgress(d,t,rows){
 let exact=t?exactRows(d,t,rows):disciplineRows(d,rows),keys=new Set(exact.map(x=>x.key)),seen=new Set(journal.filter(x=>x.kind==='study'&&keys.has(x.qid)).map(x=>x.qid));
 return {rows:exact,total:exact.length,answered:seen.size,percent:exact.length?seen.size/exact.length*100:0};
}
function realProgressHTML(d,t,rows){
 let a=receivedProgress(d,t,rows);
 if(!a.total)return '<p class="real-empty">Aguardando questões. Nenhum acervo recebido para este '+(t?'tópico':'conteúdo')+'.</p>';
 return '<p class="muted">'+a.total+' questões cadastradas · '+sourceText(countRows(a.rows))+'</p><div class="row"><span>Progresso do acervo recebido</span><b>'+Math.floor(a.percent)+'%</b></div><div class="bar"><i style="width:'+a.percent+'%"></i></div>'+L.map(l=>{let r=a.rows.filter(x=>x.level===l);if(!r.length)return '';let keys=new Set(r.map(x=>x.key)),n=new Set(journal.filter(x=>x.kind==='study'&&keys.has(x.qid)).map(x=>x.qid)).size;return '<div class="real-level"><div class="row"><span>'+esc(l)+'</span><b>'+r.length+' recebidas</b></div><small class="muted">'+n+' respondidas · '+Math.floor(n/r.length*100)+'% do acervo</small><div class="bar"><i style="width:'+n/r.length*100+'%"></i></div></div>'}).join('')
}
progressBars=function(){
 let selected=$('progressFilter').value,rows=bankIndex(),ds=selected?qcCatalog.filter(d=>d.name===selected):qcCatalog.filter(d=>pref.subjects.includes(d.name));let out=$('realProgress');out.replaceChildren();
 if(!ds.length){out.textContent='Selecione as disciplinas do mês para acompanhar o acervo recebido.';return}
 for(let d of ds){let p=document.createElement('div');p.className='agenda-item';p.innerHTML='<b>'+esc(d.name)+'</b>'+realProgressHTML(d,null,rows);
 if(selected){let search=norm($('progressTopicSearch').value),detail=document.createElement('details');detail.open=true;let summary=document.createElement('summary');summary.textContent='Assuntos e subassuntos';detail.append(summary);
 for(let t of d.topics.filter(t=>!search||norm(t.n+' '+t.label).includes(search))){let z=document.createElement('div');z.className='topic-progress';z.innerHTML='<b>'+esc(t.n+' · '+t.label)+'</b>'+realProgressHTML(d,t,rows)+labelHTML(d.name,t.label,'Fácil');detail.append(z)}p.append(detail)}out.append(p)}
};
$('progressFilter').onchange=progressBars;$('progressTopicSearch').oninput=progressBars;
const priorReadyEntry=entryHTML;entryHTML=function(e,compact=false){let h=priorReadyEntry(e,compact);if(e.archived||e.cancelled)return h;return h.replace('<div class="actions">',labelHTML(e.subject,e.topic,taskLevel(e))+'<div class="actions">')};
const priorReadyTrail=renderTrail;renderTrail=function(){priorReadyTrail();let d=qcDisc($('trailSubject').value);if(!d)return;let l=$('trailLevel').value,search=norm($('trailSearch').value),state=$('trailState').value,first=d.topics.findIndex(t=>mastery(d.name,t.label,l).n<15),ts=d.topics.filter((t,i)=>{let m=mastery(d.name,t.label,l),kind=m.n>=15?'complete':i===first&&L.indexOf(l)<=L.indexOf(unlocked(d.name,t.label))?'current':'locked';return (!search||norm(t.n+' '+t.label).includes(search))&&(state==='all'||state===kind)});[...$('trailRows').querySelectorAll('.trail-body')].forEach((el,i)=>{let t=ts[i];if(t){let p=document.createElement('div');p.innerHTML=labelHTML(d.name,t.label,l);el.append(p)}})};
for(let id of ['trailSubject','trailLevel','trailState'])$(id).onchange=renderTrail;$('trailSearch').oninput=renderTrail;
const priorReadyPreview=renderPlanPreview;renderPlanPreview=function(){priorReadyPreview();let prefix=monthID(),es=agendaEntries.filter(e=>e.date.startsWith(prefix)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));[...$('planPreview').querySelectorAll('.plan-preview-row')].forEach((el,i)=>{let e=es[i];if(!e||e.archived||e.cancelled)return;let l=taskLevel(e),x=readyLabel(e.subject,e.topic,l),p=document.createElement('small');p.className='ai-state '+x.kind;p.textContent=x.text;el.append(p)})};
const priorReadyRefresh=refresh;refresh=function(){priorReadyRefresh();let n=bankIndex().length;$('bankReal').textContent=n||'—';$('bankRealCaption').textContent=n?'questões efetivamente recebidas':'Aguardando questões';renderReadiness();drawAgendaSummary()};
const priorReadySelection=renderSelection;renderSelection=function(){priorReadySelection();renderReadiness()};

/* Legal gate: browser imports only independently approved AI records. Existing history is retained. */
function auditOK(a,correct){return !!(a&&['approved_auto','reviewed_curated'].includes(a.status)&&a.correct===correct&&typeof a.date==='string'&&Array.isArray(a.sources)&&a.sources.length>=(a.status==='approved_auto'?2:1)&&a.sources.every(x=>x&&typeof x.reference==='string'&&x.reference.trim()&&typeof x.basis==='string'&&x.basis.trim()&&officialURL(x.url)))}
function officialURL(v){try{let u=new URL(v);return u.protocol==='https:'&&['gov.br','jus.br','leg.br'].some(x=>u.hostname===x||u.hostname.endsWith('.'+x))}catch{return false}}
const oldAuditBank=bankFor;
bankFor=function(e,l){return oldAuditBank(e,l).filter(q=>{let m=metaForQuestion(q);return m.kind!=='ai'||auditOK(m.audit,q[3])})};
const prevAuditIndex=bankIndex;bankIndex=function(){let valid=new Set(imported.filter(x=>originMeta(x).kind!=='ai'||auditOK(originMeta(x).audit,x.correct)).map(x=>qKey(x.subject,x.topic,x.level,rowQ(x))));return prevAuditIndex().filter(x=>valid.has(x.key))};
const pendingKey='rpmNeoLegalPendingV1';let pending=read(pendingKey,[]);if(!Array.isArray(pending))pending=[];
function candidateKey(x){return qKey(x.subject,x.topic,x.level,rowQ(x))}
function aiShape(x){return x&&['subject','topic','question','reference'].every(k=>typeof x[k]==='string'&&x[k].trim())&&L.includes(x.level)&&Array.isArray(x.options)&&x.options.length===4&&x.options.every(v=>typeof v==='string'&&v.trim())&&new Set(x.options.map(norm)).size===4&&Number.isInteger(x.correct)&&x.correct>=0&&x.correct<4&&Array.isArray(x.comments)&&x.comments.length===4&&x.comments.every(v=>typeof v==='string'&&v.trim())}
function aiCandidate(x){return {subject:discipline(x.subject),topic:canonical(x.subject,x.topic),level:x.level,question:x.question,options:x.options,correct:x.correct,comments:x.comments,memo:typeof x.memo==='string'?x.memo:'',reference:x.reference,origin:{kind:'ai',model:originMeta(x).model||'IA',reference:x.reference,reviewed:false}}}
function savePending(items){let a=new Map(pending.filter(aiShape).map(x=>[candidateKey(x),x]));for(let x of items)if(aiShape(x))a.set(candidateKey(x),aiCandidate(x));let values=[...a.values()];if(!write(pendingKey,values))throw Error('Não foi possível salvar os candidatos pendentes.');pending=values}
function candidatesFor(subject,topic,l){let k=topicKey(subject,topic);return [...new Map([...pending,...imported.filter(x=>originMeta(x).kind==='ai'&&!auditOK(originMeta(x).audit,x.correct))].filter(x=>aiShape(x)&&x.level===l&&topicKey(x.subject,x.topic)===k).map(x=>[candidateKey(x),aiCandidate(x)])).values()]}
function auditEnabled(){return $('auditEnabled').checked&&$('auditToken').value.length>=16}
async function auditRequest(path,data){
 if(!auditEnabled())throw Error('Configure e autorize o gerador de IA em Configurações.');
 let endpoint=new URL($('auditEndpoint').value.trim()||'https://rpm-professor-ia.onrender.com');
 if(endpoint.username||endpoint.password||endpoint.search||endpoint.hash||!(endpoint.protocol==='https:'||(endpoint.protocol==='http:'&&['127.0.0.1','localhost'].includes(endpoint.hostname))))throw Error('Use o endereço local ou um serviço HTTPS confiável.');
 const base=endpoint.href.replace(/\/$/,''),token=$('auditToken').value;
 async function post(route,payload){
  let response;
  try{response=await fetch(base+'/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-RPM-Token':token},body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(route==='health'?120000:60000)})}
  catch(e){throw Error((e.name==='TimeoutError'||e.name==='AbortError'?'Tempo limite de conexão atingido.':'Falha de rede ou permissão de acesso (CORS).')+' Abra '+base+'/healthz em outra aba para conferir o servidor. Nenhum lote será reenviado automaticamente.')}
  let body;try{body=await response.json()}catch{throw Error('Servidor não retornou JSON válido.')}
  if(!response.ok)throw Error(response.status===403?'Código de acesso incorreto ou origem não autorizada.':body.error||('Falha do servidor: '+response.status));
  return body;
 }
 let health;
 // Wake the free instance using a simple, public GET before the authenticated CORS request.
 if(endpoint.protocol==='https:'){
  try{let wake=await fetch(base+'/healthz',{method:'GET',cache:'no-store',signal:AbortSignal.timeout(120000)});if(!wake.ok)throw Error('HTTP '+wake.status)}catch(e){/* Authenticated health check below remains authoritative. */}
 }
 try{health=await post('health',{})}catch(e){
  if(!/Tempo limite|Falha de rede/.test(e.message))throw e;
  // Only health checks may be retried; never retry a generation request.
  health=await post('health',{})
 }
 if(path==='health')return health;
 if(health.provider!=='Gemini')throw Error('Atualize o servidor para a versão Gemini gratuita; nenhuma API paga será acionada.');if(!health.jobs)throw Error('Atualize o servidor Python para a versão com fila de geração.');
 let job=await post('job',{route:path,data});
 if(!job.job)throw Error('Servidor não identificou o lote.');
 for(let i=0;i<600;i++){
  await new Promise(resolve=>setTimeout(resolve,3000));
  let state=await post('job-status',{job:job.job});
  if(state.state==='done')return state.result;
  if(state.state==='error')throw Error(state.error);
  if(state.state!=='running')throw Error('Estado de lote inválido.');
 }
 throw Error('A consulta excedeu o limite de espera. Verifique o serviço antes de repetir a geração.');
}
$('auditTest').onclick=async()=>{let btn=$('auditTest');btn.disabled=true;$('auditConnection').textContent='Reativando servidor gratuito e verificando código de acesso…';try{let a=await auditRequest('health',{});$('auditConnection').textContent=a.ok?(a.jobs&&a.provider==='Gemini'?'Servidor Gemini conectado e fila disponível. '+(a.api_configured?'Chave Gemini configurada; modelo e franquia ainda não testados.':'API não configurada.'):'Servidor antigo: atualize o Python.'):'Resposta inesperada.'}catch(e){$('auditConnection').textContent=e.message}finally{btn.disabled=false}};
let auditBusy=false;
async function reviewAndImport(items){if(auditBusy)throw Error('Uma conferência já está em andamento.');let approvedKeys=new Set(imported.filter(x=>originMeta(x).kind==='ai'&&auditOK(originMeta(x).audit,x.correct)).map(candidateKey));let clean=[...new Map(items.filter(aiShape).map(x=>[candidateKey(x),aiCandidate(x)])).values()].filter(x=>!approvedKeys.has(candidateKey(x))&&monthAuthorized(x.subject,x.topic,x.level));if(!clean.length){$('auditStatus').textContent='Nenhuma candidata nova de tópico autorizado. Questões já aprovadas não são duplicadas.';return 0}savePending(clean);if(!auditEnabled()){$('auditStatus').textContent=clean.length+' candidatas aguardando conferência jurídica. Nenhuma questão liberada.';refresh();return 0}
 auditBusy=true;let count=0,rejected=0;
 try{for(let i=0;i<clean.length;i+=15){let batch=clean.slice(i,i+15);$('auditStatus').textContent='Conferindo gabarito, comentários e referências oficiais ('+(i+1)+'–'+(i+batch.length)+' de '+clean.length+').';let result=await auditRequest('audit',{questions:batch});if(!Array.isArray(result.approved))throw Error('Resposta inválida do verificador.');let next=new Map(imported.map(x=>[candidateKey(x),x])),accepted=new Set();for(let a of result.approved){let x=batch[a.index];if(!x||!auditOK(a.audit,x.correct)||!monthAuthorized(x.subject,x.topic,x.level))continue;let k=candidateKey(x);next.set(k,{...x,origin:{...x.origin,audit:a.audit,reviewed:false}});accepted.add(k)}if(!write(bankKey,[...next.values()]))throw Error('Não foi possível salvar o banco.');imported=[...next.values()];let remain=pending.filter(x=>!accepted.has(candidateKey(x)));if(write(pendingKey,remain))pending=remain;count+=accepted.size;rejected+=batch.length-accepted.size}
 $('auditStatus').textContent=count+' aprovadas e importadas automaticamente · '+rejected+' não liberadas. Conferência automatizada, não garantia de ausência de erros.';return count
 }finally{auditBusy=false;refresh()}
}
function parseItems(raw){let p=JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,''));let arr=Array.isArray(p)?p:p.questions;if(!Array.isArray(arr)||!arr.length||arr.length>100)throw Error('JSON deve conter de 1 a 100 questões.');return arr}
async function pasteAudit(){if(auditBusy)return;let raw=$('aiPaste').value.trim();if(!raw)return;try{let items=parseItems(raw),s=aiS.value,t=aiT.value,l=aiL.value;if(!monthAuthorized(s,t,l))throw Error('Assunto não autorizado na agenda mensal.');if(items.some(x=>!aiShape(x)||topicKey(x.subject,x.topic)!==topicKey(s,t)||x.level!==l))throw Error('Há questão com tema, nível ou estrutura diferente do solicitado.');await reviewAndImport(items);$('aiPaste').value=''}catch(e){$('auditStatus').textContent=e.message}}
$('aiImport').onclick=pasteAudit;
$('aiPaste').addEventListener('paste',()=>setTimeout(()=>{try{parseItems($('aiPaste').value);pasteAudit()}catch{}},0));
$('aiRevalidate').onclick=async()=>{try{let list=candidatesFor(aiS.value,aiT.value,aiL.value);if(!list.length){$('auditStatus').textContent='Nenhuma candidata pendente para este tópico.';return}await reviewAndImport(list)}catch(e){$('auditStatus').textContent=e.message}};
$('jsonQuestions').onchange=async()=>{let file=$('jsonQuestions').files[0];if(!file)return;try{let arr=parseItems(await file.text()),ai=[],next=new Map(imported.map(x=>[candidateKey(x),x])),n=0,bad=0;for(let x of arr){if(!x||!['subject','topic','question'].every(k=>typeof x[k]==='string'&&x[k].trim())||!L.includes(x.level)||!Array.isArray(x.options)||x.options.length<2||!x.options.every(y=>typeof y==='string'&&y.trim())||!Number.isInteger(x.correct)||x.correct<0||x.correct>=x.options.length||!Array.isArray(x.comments)||x.comments.length!==x.options.length||!x.comments.every(y=>typeof y==='string'&&y.trim())){bad++;continue}let m=originMeta(x);if(m.kind==='ai'){if(aiShape(x)&&monthAuthorized(x.subject,x.topic,x.level))ai.push(x);else bad++;continue}if(m.kind!=='official'||!monthAuthorized(x.subject,x.topic,x.level)){bad++;continue}let o={subject:discipline(x.subject),topic:canonical(x.subject,x.topic),level:x.level,question:x.question,options:x.options,correct:x.correct,comments:x.comments,memo:typeof x.memo==='string'?x.memo:'',reference:shortString(x.reference,1000),origin:m},id=candidateKey(o);if(!next.has(id)){next.set(id,o);n++}}if(!write(bankKey,[...next.values()]))return;imported=[...next.values()];$('jsonStatus').textContent=n+' registros de prova com origem informada · '+bad+' inválidos, não identificados ou fora do escopo IA. '+ai.length+' candidatas IA para conferência.';if(ai.length)await reviewAndImport(ai);refresh()}catch(e){$('jsonStatus').textContent='Importação: '+e.message}finally{$('jsonQuestions').value=''}};
importSeed=async function(subject,topic,l){if(!monthAuthorized(subject,topic,l))throw Error('Tópico não autorizado.');let seed=seedFor(subject,topic,l);if(!seed)throw Error('Ainda não há pacote pronto para este tópico.');let r=await fetch(seed.file,{cache:'no-cache'});if(!r.ok)throw Error('Pacote indisponível.');let arr=(await r.json()).questions;if(!Array.isArray(arr)||arr.some(x=>!aiShape(x)||topicKey(x.subject,x.topic)!==topicKey(subject,topic)||x.level!==l))throw Error('Pacote inválido.');let existing=new Set(bankFor({subject,topic},l).map(q=>qKey(subject,topic,l,q)));let todo=arr.filter(x=>!existing.has(candidateKey(x)));if(!todo.length)return 0;return reviewAndImport(todo)};
const previousMonthReceive=receiveMonthlySeeds;receiveMonthlySeeds=function(){if(!auditEnabled()){$('aiLoadNotice').textContent='Pacotes disponíveis aguardam verificador jurídico configurado. Nenhuma questão não conferida será liberada.';return}return previousMonthReceive()};
$('aiLoadMonth').onclick=receiveMonthlySeeds;
const olderReadyLabel=readyLabel;readyLabel=function(s,t,l){let label=olderReadyLabel(s,t,l),n=candidatesFor(s,t,l).length;if(n&&label.kind!=='ready')return {kind:'waiting',text:n+' candidatas aguardando conferência jurídica · '+label.text};return label};
const oldSummaryGo=go;
function summaryData(){let map=new Map();for(let x of journal){if(!Array.isArray(x.q)||x.q.length<6||!x.qid||!x.subject||!x.topic)continue;let item=map.get(x.qid)||{...x,attempts:0,errors:0};item.attempts++;item.errors+=x.correct?0:1;if((x.at||0)>=(item.at||0)){let n=item.attempts,e=item.errors;Object.assign(item,x,{attempts:n,errors:e})}map.set(x.qid,item)}return [...map.values()]}
function summaryFilters(reset=false){let data=summaryData(),s=$('summarySubject'),t=$('summaryTopic'),prev=s.value,prevTopic=t.value;s.replaceChildren(new Option('Todas as estudadas',''),...[...new Set(data.map(x=>x.subject))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(x=>new Option(x,x)));if([...s.options].some(x=>x.value===prev))s.value=prev;t.replaceChildren(new Option('Todos os estudados',''),...[...new Set(data.filter(x=>!s.value||x.subject===s.value).map(x=>x.topic))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(x=>new Option(x,x)));if(!reset&&[...t.options].some(x=>x.value===prevTopic))t.value=prevTopic}
function filteredSummary(){let s=$('summarySubject').value,t=$('summaryTopic').value,l=$('summaryLevel').value,r=$('summaryResult').value,search=norm($('summarySearch').value);return summaryData().filter(x=>(!s||x.subject===s)&&(!t||x.topic===t)&&(!l||x.level===l)&&(!r||(r==='wrong'?x.errors>0:x.correct))&&(!search||norm([x.subject,x.topic,x.q[1],...(x.q[2]||[]),...(x.q[4]||[]),x.q[5],metaForQuestion(x.q).reference||''].join(' ')).includes(search))).sort((a,b)=>a.subject.localeCompare(b.subject,'pt-BR')||topicOrder(a)-topicOrder(b)||a.topic.localeCompare(b.topic,'pt-BR')||a.level.localeCompare(b.level)||a.at-b.at)}
function renderSummary(){summaryFilters();let a=filteredSummary(),out=$('summaryRows');out.replaceChildren();$('summaryCount').textContent=a.length?a.length+' questões únicas estudadas neste filtro.':'Nenhuma questão estudada neste filtro.';let groups=new Map();for(let x of a){let key=x.subject+'\u0000'+x.topic;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x)}for(let group of groups.values()){let d=document.createElement('details');d.className='summary-group';d.open=true;let heading=document.createElement('summary');heading.textContent=group[0].subject+' · '+group[0].topic+' ('+group.length+')';d.append(heading);for(let x of group){let q=x.q,m=metaForQuestion(q),card=document.createElement('article');card.className='summary-card';let correct=q[2]?.[q[3]]||'Gabarito não disponível',com=q[4]?.[q[3]]||'';card.innerHTML='<small>'+esc(x.level)+' · '+esc(originLabel(m))+' · '+x.attempts+' tentativa(s) · '+x.errors+' erro(s)</small><p><b>'+esc(q[1])+'</b></p><p class="summary-answer">Resposta rápida: '+esc(correct)+'</p><p>'+esc(com)+'</p>'+(q[5]?'<p><b>Memorize:</b> '+esc(q[5])+'</p>':'')+(m.reference?'<p><b>Referência:</b> '+esc(m.reference)+'</p>':'')+(m.kind==='ai'&&!auditOK(m.audit,q[3])?'<p class="ai-state waiting">Questão de IA sem conferência jurídica independente.</p>':'');if(auditOK(m.audit,q[3]))for(let source of m.audit.sources){let p=document.createElement('p'),link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=source.reference;p.append(link);card.append(p)}let detail=document.createElement('details'),title=document.createElement('summary');title.textContent='Comentários de todas as alternativas';detail.append(title);for(let i=0;i<(q[2]||[]).length;i++){let p=document.createElement('p');p.className='summary-comment';p.textContent=String.fromCharCode(65+i)+') '+q[2][i]+' — '+(q[4]?.[i]||'Sem comentário')+(i===q[3]?' ✓':'');detail.append(p)}card.append(detail);attachSummaryNotes(card,x.qid);d.append(card)}out.append(d)}}
$('summarySubject').onchange=()=>{summaryFilters(true);renderSummary()};for(let id of ['summaryTopic','summaryLevel','summaryResult'])$(id).onchange=renderSummary;$('summarySearch').oninput=renderSummary;
$('summaryExport').onclick=()=>{let a=filteredSummary();let body=a.map(x=>{let q=x.q,m=metaForQuestion(q);return [x.subject+' — '+x.topic+' — '+x.level,q[1],'Resposta: '+(q[2]?.[q[3]]||''),'Comentário: '+(q[4]?.[q[3]]||''),'Memorize: '+(q[5]||''),'Referência: '+(m.reference||'não informada'),...((q[2]||[]).map((o,i)=>String.fromCharCode(65+i)+') '+o+' — '+(q[4]?.[i]||''))),...((auditOK(m.audit,q[3])?m.audit.sources:[]).map(z=>z.reference+' — '+z.url)),m.kind==='ai'&&!auditOK(m.audit,q[3])?'Conferência pendente.':''].join('\n')}).join('\n\n--------------------------------\n\n');download('rpm-resumo-estudado.txt',body,'text/plain;charset=utf-8')};
go=function(k){oldSummaryGo(k);if(k==='summary')renderSummary()};
const refreshBeforeAudit=refresh;refresh=function(){refreshBeforeAudit();if($('summary').classList.contains('active'))renderSummary()};


/* NEO: direct acquisition, curated legal packs and explicit response confirmation. */
const generationFailures=new Map();
let directBusy=false;
function approvedInsert(subject,topic,l,items,curated=false){
 if(!monthAuthorized(subject,topic,l))throw Error('O tópico não está mais autorizado na agenda mensal.');
 let next=new Map(imported.map(x=>[candidateKey(x),x])),n=0,need=generationNeed(subject,topic,l);
 for(let x of items){
  if(n>=need)break;
  let m=originMeta(x);
  if(!aiShape(x)||topicKey(x.subject,x.topic)!==topicKey(subject,topic)||x.level!==l||m.kind!=='ai'||!auditOK(m.audit,x.correct)||m.audit.status!==(curated?'reviewed_curated':'approved_auto'))continue;
  let k=candidateKey(x),existing=next.get(k);if(existing&&auditOK(originMeta(existing).audit,existing.correct))continue;
  next.set(k,{...aiCandidate(x),origin:{...m}});n++;
 }
 if(n){let values=[...next.values()];if(!write(bankKey,values))throw Error('Não foi possível salvar.');imported=values;let remain=pending.filter(x=>!next.has(candidateKey(x))||!auditOK(originMeta(next.get(candidateKey(x))).audit,next.get(candidateKey(x)).correct));if(write(pendingKey,remain))pending=remain;}
 return n;
}
const auditedSeed=importSeed;
importSeed=async function(subject,topic,l){
 let seed=seedFor(subject,topic,l);
 if(!seed?.curated)return auditedSeed(subject,topic,l);
 if(!monthAuthorized(subject,topic,l))throw Error('Tópico não autorizado na agenda.');
 let r=await fetch(seed.file,{cache:'no-cache'});if(!r.ok)throw Error('Pacote indisponível: '+r.status);
 let arr=(await r.json()).questions;
 if(!Array.isArray(arr)||arr.length!==15||arr.some(x=>!aiShape(x)||!auditOK(originMeta(x).audit,x.correct)||originMeta(x).audit.status!=='reviewed_curated'||topicKey(x.subject,x.topic)!==topicKey(subject,topic)||x.level!==l))throw Error('Pacote editorial inválido.');
 let n=approvedInsert(subject,topic,l,arr,true);generationFailures.delete(topicKey(subject,topic)+'|'+l);refresh();return n;
};
receiveMonthlySeeds=async function(){
 if(loadMonthBusy)return;loadMonthBusy=true;$('aiLoadMonth').disabled=true;
 let p=monthID(),received=0,errors=0;
 try{
  for(let e of plannedEasy()){
   if(p!==monthID())break;
   let seed=seedFor(e.subject,e.topic,'Fácil');
   if(!seed||!seed.curated||!monthAuthorized(e.subject,e.topic,'Fácil')||!generationNeed(e.subject,e.topic,'Fácil'))continue;
   try{received+=await importSeed(e.subject,e.topic,'Fácil')}catch(err){errors++;generationFailures.set(topicKey(e.subject,e.topic)+'|Fácil',err.message)}
  }
  $('aiLoadNotice').textContent=received+' questões prontas recebidas.'+(errors?' '+errors+' pacotes falharam.':'')+' Outros tópicos dependem do gerador conectado ou de novos pacotes.';
 }finally{loadMonthBusy=false;$('aiLoadMonth').disabled=false;refresh()}
};
$('aiLoadMonth').onclick=receiveMonthlySeeds;
function directSourceLink(subject,topic){
 let d=qcDisc(subject),t=d?.topics.find(x=>topicKey(d.name,x.label)===topicKey(subject,topic));
 try{let u=new URL(t?.url||'');if(u.hostname!=='www.qconcursos.com'||!u.pathname.startsWith('/questoes-de-concursos/disciplinas/'))return '';u.pathname=u.pathname.replace(/\/questoes\/?$/,'').replace(/\/$/,'')+'/questoes';u.search='has_professor_commentaries=true';return u.href}catch{return ''}
}
function updateAdvancedSources(){
 let box=$('advancedSources'),l=aiL.value,ok=monthAuthorized(aiS.value,aiT.value,l);box.hidden=l==='Fácil'||!ok;box.replaceChildren();if(box.hidden)return;
 let p=document.createElement('p');p.textContent='Busca de questões de prova do tópico selecionado. Aplique a dificuldade '+l.toLowerCase()+', bancas FCC, FGV e CESPE/Cebraspe, anos 2024–2026. Importe somente questões autorizadas com gabarito e comentários.';box.append(p);
 let url=directSourceLink(aiS.value,aiT.value);if(url){let a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.className='btn';a.textContent='Consultar questões comentadas do tópico ↗';box.append(a)}
 let n=document.createElement('p');n.className='muted';n.textContent='O acesso a questões e comentários externos depende da sua conta e das permissões da fonte. A geração IA é uma alternativa original, não uma questão oficial.';box.append(n)
}
const beforeDirectScope=syncAiScope;
syncAiScope=function(){beforeDirectScope();let ok=monthAuthorized(aiS.value,aiT.value,aiL.value),need=generationNeed(aiS.value,aiT.value,aiL.value);$('generateDirect').disabled=!ok||!need||directBusy;updateAdvancedSources()};
aiT.onchange=syncAiScope;aiL.onchange=syncAiScope;
const beforeDirectReady=readyLabel;
readyLabel=function(subject,topic,l){
 let a=readiness(subject,topic,l),k=topicKey(subject,topic)+'|'+l;
 if(aiLoading.has(k))return {kind:'loading',text:'Gerando / conferindo questões…'};
 if(a.completed)return beforeDirectReady(subject,topic,l);
 if(a.ready&&(l!=='Fácil'||a.ai>=15))return {kind:'ready',text:(l==='Fácil'?'✓ 15 questões fáceis de IA recebidas':'✓ Bloco disponível')+' · pronto para estudar'};
 if(generationFailures.has(k))return {kind:'waiting',text:'Falha na preparação: '+generationFailures.get(k)};
 if(!monthAuthorized(subject,topic,l))return {kind:'waiting',text:a.total?a.total+' questões recebidas · fora da agenda atual':'Ainda não programado para este nível'};
 if(seedFor(subject,topic,l)?.curated)return {kind:'available',text:'Pacote de 15 questões conferidas disponível'};
 if(l!=='Fácil')return {kind:'waiting',text:a.total?a.total+' questões recebidas · faltam '+a.need:'Aguardando questões comentadas de prova ou IA'};
 if(!auditEnabled())return {kind:'waiting',text:'Gerador não conectado · configure o serviço de IA'};
 return beforeDirectReady(subject,topic,l)
};
async function prepareDirect(subject,topic,l){
 if(directBusy)throw Error('Já existe uma preparação em andamento.');
 if(!monthAuthorized(subject,topic,l))throw Error('Selecione um tópico autorizado na agenda.');
 let k=topicKey(subject,topic)+'|'+l,n=0;directBusy=true;aiLoading.add(k);generationFailures.delete(k);
 try{
  renderReadiness();syncAiScope();drawAgendaSummary();
  if(seedFor(subject,topic,l)?.curated)n+=await importSeed(subject,topic,l);
  if(!generationNeed(subject,topic,l))return n;
  if(!auditEnabled())throw Error('Ative e conecte o serviço de IA em Configurações para gerar questões novas.');
  for(let attempt=0;attempt<3;attempt++){
   let need=generationNeed(subject,topic,l);if(!need||!monthAuthorized(subject,topic,l))break;
   $('auditStatus').textContent='Gerando e conferindo lote '+(attempt+1)+'/3 · '+need+' questões faltantes.';
   let existing=[...new Set([...bankFor({subject,topic},l).map(q=>q[1]),...candidatesFor(subject,topic,l).map(q=>q.question)])].slice(-150);
   let result=await auditRequest('generate',{subject:discipline(subject),topic:canonical(subject,topic),level:l,count:Math.min(5,need),existing});
   if(!Array.isArray(result.questions))throw Error('O gerador não retornou questões válidas.');
   n+=approvedInsert(subject,topic,l,result.questions,false);
   refresh();
  }
  $('auditStatus').textContent=n+' questões aprovadas e salvas. '+(generationNeed(subject,topic,l)?'Ainda faltam '+generationNeed(subject,topic,l)+' para completar o bloco.':'Bloco completo.');
  return n;
 }catch(e){generationFailures.set(k,e.message);throw e}finally{aiLoading.delete(k);directBusy=false;refresh();syncAiScope()}
}
$('generateDirect').onclick=async()=>{try{let n=await prepareDirect(aiS.value,aiT.value,aiL.value);$('aiStatus').textContent=n+' questões recebidas e salvas.'}catch(e){$('aiStatus').textContent=e.message;$('auditStatus').textContent=e.message}};
$('generateToday').onclick=async()=>{
 let rows=agendaEntries.filter(e=>e.date===todayKey()&&taskLevel(e)==='Fácil'&&monthAuthorized(e.subject,e.topic,'Fácil')&&generationNeed(e.subject,e.topic,'Fácil')),total=0;
 if(!rows.length){$('aiLoadNotice').textContent='Nenhum tópico fácil pendente para hoje.';return}
 $('generateToday').disabled=true;
 try{for(let e of rows){try{total+=await prepareDirect(e.subject,e.topic,'Fácil')}catch(err){$('aiLoadNotice').textContent=err.message;return}}$('aiLoadNotice').textContent=total+' questões recebidas e salvas para hoje.'}finally{$('generateToday').disabled=false}
};
const oldDirectReadiness=renderReadiness;
renderReadiness=function(){
 oldDirectReadiness();let rows=$('aiReadyRows').querySelectorAll('.ai-ready-row'),list=plannedEasy();
 rows.forEach((row,i)=>{let e=list[i],b=row.querySelector('button');if(!e||!b)return;b.textContent='Preparar questões';b.disabled=directBusy;b.onclick=async()=>{try{await prepareDirect(e.subject,e.topic,'Fácil')}catch(err){$('aiLoadNotice').textContent=err.message;aiS.value=discipline(e.subject);aiTopics(e.topic);aiL.value='Fácil';syncAiScope()}}})
};
const beforeDirectStudy=startAgendaStudy;
let openingDirect=false;
startAgendaStudy=async function(e){
 if(!e||openingDirect)return;
 let l=taskLevel(e);
 if(!scheduled&&e.date===todayKey()&&!e.archived&&requiresWork(e)&&!prerequisite(e)&&l===resolveLevel(e)&&monthAuthorized(e.subject,e.topic,l)&&generationNeed(e.subject,e.topic,l)>0){
  if(seedFor(e.subject,e.topic,l)?.curated||auditEnabled()){
   openingDirect=true;try{await prepareDirect(e.subject,e.topic,l)}catch(err){showAgendaMessage(err.message)}finally{openingDirect=false}
  }
 }
 if(!bankFor(e,l).length&&e.date===todayKey()&&requiresWork(e)&&!prerequisite(e)&&monthAuthorized(e.subject,e.topic,l)){
  aiS.value=discipline(e.subject);aiTopics(e.topic);aiL.value=l;syncAiScope();go('library');$('aiStatus').textContent=generationFailures.get(taskKey(e))||'Prepare as questões deste tópico antes de estudar.';return
 }
 return beforeDirectStudy(e)
};
const preConfirmClock=paintReviewClock;
paintReviewClock=function(){preConfirmClock();$('confirmAnswer').disabled=answered||selectedAnswer<0||!!(reviewRun&&(reviewPaused||reviewPhase==='rest'))};
const preConfirmAnswer=answer;
answer=function(i){if(reviewRun&&(reviewPaused||reviewPhase==='rest'))return;preConfirmAnswer(i);if(!answered)return;let q=currentBank()[qi],m=metaForQuestion(q),f=document.createElement('div');f.className='question-source-ref';if(m.reference){let p=document.createElement('p');p.textContent='Referência jurídica: '+m.reference;f.append(p)}if(auditOK(m.audit,q[3]))for(let src of m.audit.sources){let a=document.createElement('a');a.href=src.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Consultar '+src.reference+' ↗';let p=document.createElement('p');p.append(a);f.append(p)}if(f.children.length)$('feedback').append(f)};


/* Multidisciplinary ChatGPT packages: local reserve, exact taxonomy, audit-on-demand. */
let packageDB=null,packageRows=[],packageGroups=new Map(),packageBusy=false,packageLoadError='';
function openPackageDB(){
 if(packageDB)return packageDB;
 packageDB=new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(Error('Este navegador não oferece IndexedDB.'));return}
  const request=indexedDB.open('rpmNeoChatPackages',1);
  request.onupgradeneeded=()=>{let db=request.result;if(!db.objectStoreNames.contains('questions'))db.createObjectStore('questions',{keyPath:'id'})};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('Não foi possível abrir a reserva local.'));
  request.onblocked=()=>reject(Error('Feche outras abas do RPM e tente novamente.'));
 });packageDB=packageDB.catch(e=>{packageDB=null;throw e});return packageDB
}
async function readPackageDB(){
 const db=await openPackageDB();return new Promise((resolve,reject)=>{let tx=db.transaction('questions','readonly'),req=tx.objectStore('questions').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('Falha ao ler a reserva.'))})
}
async function writePackageDB(records,replace=false){
 const db=await openPackageDB();return new Promise((resolve,reject)=>{let tx=db.transaction('questions','readwrite'),store=tx.objectStore('questions'),added=0,duplicates=0;
 for(let record of records){let get=store.get(record.id);get.onsuccess=()=>{let old=get.result;if(replace||!old||(old.state==='rejected'&&JSON.stringify(old.q)!==JSON.stringify(record.q))){store.put(record);added++}else duplicates++}}
 tx.oncomplete=()=>resolve({added,duplicates});tx.onerror=()=>reject(Error('Falha ao salvar o pacote. Confira o armazenamento.'));tx.onabort=()=>reject(Error('Importação cancelada; nada deste lote foi salvo.'))
 })
}
function packageTopicGroup(s,t,l){return topicKey(s,t)+'|'+l}
function rebuildPackageGroups(){
 packageGroups=new Map();
 for(let row of packageRows){let key=packageTopicGroup(row.q.subject,row.q.topic,row.q.level),g=packageGroups.get(key);if(!g){g={subject:row.q.subject,topic:row.q.topic,number:row.number,level:row.q.level,pending:[],rejected:[],approved:[]};packageGroups.set(key,g)}g[row.state==='approved'?'approved':row.state==='rejected'?'rejected':'pending'].push(row)}
}
async function reloadPackageDB(){packageRows=await readPackageDB();rebuildPackageGroups();renderPackages()}
function packageRecord(x){
 if(!x||typeof x!=='object')throw Error('Registro inválido.');
 let d=qcDisc(x.subject||x.disciplina||'');if(!d)throw Error('Disciplina não reconhecida.');
 let number=String(x.topicNumber??x.numero??'').trim(),label=String(x.topic||x.subassunto||x.assunto||'').trim(),t;
 if(number){let matches=d.topics.filter(a=>String(a.n)===number);if(matches.length!==1)throw Error('Número de tópico inexistente ou ambíguo.');t=matches[0];if(label&&norm(label)!==norm(t.label))throw Error('Número e nome do tópico não correspondem.')}
 else{let matches=d.topics.filter(a=>norm(a.label)===norm(label));if(matches.length!==1)throw Error('Tópico inexistente ou ambíguo. Use o número do catálogo.');t=matches[0]}
 // The current study engine identifies topics by label: do not merge homonymous entries.
 if(d.topics.filter(a=>norm(a.label)===norm(t.label)).length!==1)throw Error('Tópicos homônimos no catálogo: classificação reservada para futura correção.');
 let parent=d.topics.find(a=>String(a.n)===String(t.n).split('.').slice(0,-1).join('.'));
 if(x.parentTopic&&norm(x.parentTopic)!==norm(parent?.label||''))throw Error('Assunto pai não corresponde ao catálogo.');
 let l=L.find(v=>norm(v)===norm(String(x.level||x.nivel||''))),q={subject:d.name,topic:t.label,level:l,question:x.question,options:x.options,correct:x.correct,comments:x.comments,memo:x.memo||'',reference:x.reference,origin:{kind:'ai',model:'ChatGPT (origem informada)',reference:x.reference,reviewed:false}};
 if(x.origin&&originMeta(x).kind!=='ai')throw Error('Use este importador apenas para questões originais de IA.');
 if(!aiShape(q)||q.question.length>12000||q.reference.length>1000||q.options.some(z=>z.length>3000)||q.comments.some(z=>z.length>5000)||typeof q.memo!=='string'||q.memo.length>5000)throw Error('Estrutura, gabarito, comentários ou referência inválidos.');
 return {id:candidateKey(q),number:String(t.n),parent:parent?.label||'',q,state:'pending',receivedAt:new Date().toISOString()}
}
function parsePackage(raw){
 let p=JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,''));
 let list=Array.isArray(p)?p:p.questions;
 if(!Array.isArray(list)||!list.length||list.length>20000)throw Error('Use um vetor ou objeto questions com 1 a 20.000 questões por arquivo.');
 return list
}
function packageCatalogData(onlyPlan){
 let ds=qcCatalog.map(d=>({subject:d.name,topics:d.topics.map(t=>({topicNumber:String(t.n),topic:t.label,parentTopic:d.topics.find(a=>String(a.n)===String(t.n).split('.').slice(0,-1).join('.'))?.label||'',...(onlyPlan?{levels:L.filter(l=>monthAuthorized(d.name,t.label,l)),needs:Object.fromEntries(L.filter(l=>monthAuthorized(d.name,t.label,l)).map(l=>[l,generationNeed(d.name,t.label,l)]))}:{})})).filter(t=>!onlyPlan||t.levels.length)})).filter(d=>d.topics.length);
 return {format:'RPM-CATALOG-1',scope:onlyPlan?monthID():'complete',disciplines:ds}
}
const packageExample={subject:'NOME EXATO DA DISCIPLINA',topicNumber:'NÚMERO DO TÓPICO',topic:'NOME EXATO DO TÓPICO',parentTopic:'NOME DO PAI OU VAZIO',level:'Fácil',question:'Enunciado original',options:['A','B','C','D'],correct:0,comments:['Comentário A','Comentário B','Comentário C','Comentário D'],memo:'Síntese de memorização',reference:'Norma, artigo, inciso e fonte oficial',origin:{kind:'ai',model:'ChatGPT'}};
function packageCommand(){return 'Use o catálogo JSON RPM-CATALOG-1 anexado. Produza um ARQUIVO JSON válido, no formato {"format":"RPM-CHATGPT-1","questions":[...]}, com questões jurídicas originais em português brasileiro, sem copiar provas ou comentários comerciais. Respeite exatamente subject, topicNumber, topic e parentTopic do catálogo. Gere 15 questões por tópico e nível solicitado (ou apenas needs do catálogo mensal); divida o trabalho em pacotes numerados de poucos tópicos por vez para garantir qualidade. Comece pelo nível Fácil: enunciados curtos, quatro alternativas curtas, uma única correta, comentários breves em TODAS as alternativas. Nos níveis Médio e Difícil, aumente progressivamente a complexidade. Confira o gabarito separadamente, confronte cada comentário com legislação vigente em fonte oficial, indique artigo/norma e URL verificável em reference. Não invente dispositivos, precedentes, cargos ou bancas. Se não conseguir fundamentar uma questão, descarte-a. Não declare auditoria automática feita; o RPM fará a validação independente. Não inclua chaves de API ou dados pessoais. correct é índice 0 a 3. Varie a letra correta. Não repita enunciados. Cada registro segue exatamente este esquema: '+JSON.stringify(packageExample)+'. Não devolva exemplos fictícios ou espaços reservados como questões reais.'}
$('packageCatalog').onclick=()=>download('rpm-catalogo-completo.json',JSON.stringify(packageCatalogData(false),null,2),'application/json');
$('packageScope').onclick=()=>download('rpm-catalogo-agenda-'+monthID()+'.json',JSON.stringify(packageCatalogData(true),null,2),'application/json');
$('packagePrompt').onclick=async()=>{try{await navigator.clipboard.writeText(packageCommand());$('packageStatus').textContent='Comando copiado. Anexe o catálogo no ChatGPT e solicite os pacotes.'}catch{let t=document.createElement('textarea');t.value=packageCommand();t.rows=7;t.style.width='100%';$('packageStatus').replaceChildren(t);t.select()}};
function renderPackages(){
 let chosen=$('packageSubject').value,search=norm($('packageSearch').value),out=$('packageRows');out.replaceChildren();
 let pendingN=packageRows.filter(x=>x.state==='pending').length,approvedN=packageRows.filter(x=>x.state==='approved').length,rejectedN=packageRows.filter(x=>x.state==='rejected').length;
 $('packageTotals').textContent=packageLoadError||('Reserva: '+packageRows.length+' recebidas · '+pendingN+' sem revisão independente · '+approvedN+' conferidas anteriormente · '+rejectedN+' bloqueadas após conferência.');
 let groups=[...packageGroups.values()].filter(g=>(!chosen||g.subject===chosen)&&(!search||norm(g.number+' '+g.topic).includes(search))).sort((a,b)=>a.subject.localeCompare(b.subject,'pt-BR')||a.number.localeCompare(b.number,'pt-BR',{numeric:true})||L.indexOf(a.level)-L.indexOf(b.level));
 for(let g of groups.slice(0,250)){let row=document.createElement('div');row.className='inventory-row';row.innerHTML='<b>'+esc(g.subject+' · '+g.number+' · '+g.topic)+'</b><p class="bank-count">'+esc(g.level)+' · '+g.pending.length+' importadas sem revisão independente · '+g.approved.length+' conferidas · '+g.rejected.length+' bloqueadas</p><p class="muted">'+(monthAuthorized(g.subject,g.topic,g.level)?'Programado na agenda atual':'Disponível no acervo para planejamento')+'</p>';if(g.rejected.length){let p=document.createElement('p');p.className='bank-count low';p.textContent=g.rejected[0].reason||'Conferência não aprovada.';row.append(p)}out.append(row)}
 if(!groups.length)out.textContent='Nenhum pacote encontrado neste filtro.';else if(groups.length>250){let p=document.createElement('p');p.textContent='Mostrando 250 grupos. Filtre a disciplina ou o tópico para localizar os demais.';out.append(p)}
}
$('packageSubject').replaceChildren(new Option('Todas as disciplinas',''),...qcCatalog.map(d=>new Option(d.name,d.name)));$('packageSubject').onchange=renderPackages;$('packageSearch').oninput=renderPackages;
async function receivePackages(texts){
 if(packageBusy)throw Error('Já existe uma operação de pacote em andamento.');packageBusy=true;
 let received=0,duplicates=0,invalid=0,details=[];
 try{
  const existing=new Set(imported.filter(q=>originMeta(q).kind==='ai'&&auditOK(originMeta(q).audit,q.correct)).map(candidateKey));
  for(const raw of texts){try{let arr=parsePackage(raw),records=new Map;for(let i=0;i<arr.length;i++){try{let x=packageRecord(arr[i]);if(records.has(x.id)||existing.has(x.id)){duplicates++;continue}records.set(x.id,x)}catch(e){invalid++;if(details.length<5)details.push('Item '+(i+1)+': '+e.message)}}let result=await writePackageDB([...records.values()]);received+=result.added;duplicates+=result.duplicates}catch(e){if(details.length<5)details.push(e.message);invalid++}}
  await reloadPackageDB();$('packageStatus').textContent=received+' recebidas e classificadas na reserva · '+duplicates+' duplicadas ignoradas · '+invalid+' inválidas. '+details.join(' ')+' Questões válidas disponíveis no acervo; revisão jurídica independente é opcional.';
 }finally{packageBusy=false;try{refresh()}catch(e){$('packageStatus').textContent+=' Os dados gravados foram preservados; falha ao atualizar a tela: '+e.message}}
 // Receiving does not require API access.
 // Receiving an archive is independent of the API. Audit via the explicit control or when preparing an authorized topic.
 return received
}
$('packageFiles').onchange=async()=>{try{let files=[...$('packageFiles').files];if(files.some(f=>f.size>20*1024*1024))throw Error('Limite de 20 MB por arquivo. Divida pacotes grandes.');await receivePackages(await Promise.all(files.map(f=>f.text())))}catch(e){$('packageStatus').textContent=e.message}finally{$('packageFiles').value=''}};
$('packageImport').onclick=async()=>{try{let raw=$('packagePaste').value;if(raw.length>20*1024*1024)throw Error('Divida o pacote em arquivos menores.');await receivePackages([raw]);$('packagePaste').value=''}catch(e){$('packageStatus').textContent=e.message}};
$('packageBackup').onclick=async()=>{try{let all=await readPackageDB();download('rpm-reserva-chatgpt.json',JSON.stringify({format:'RPM-CHATGPT-1',questions:all.map(x=>({...x.q,topicNumber:x.number,parentTopic:x.parent}))},null,2),'application/json')}catch(e){$('packageStatus').textContent=e.message}};
async function auditPackageGroup(subject,topic,l){
 if(packageBusy||auditBusy||directBusy)throw Error('Outra preparação está em andamento.');
 if(!auditEnabled())throw Error('Conecte o verificador Gemini gratuito nas Configurações; o pacote permanece salvo.');
 if(!monthAuthorized(subject,topic,l))throw Error('O tópico não está autorizado na agenda.');
 await reloadPackageDB();
 let group=packageGroups.get(packageTopicGroup(subject,topic,l)),need=group?.pending.length||0;if(!group||!need)return 0;
 let already=new Set(imported.filter(q=>originMeta(q).kind==='ai'&&auditOK(originMeta(q).audit,q.correct)).map(candidateKey)),old=group.pending.filter(x=>already.has(x.id)),batch=group.pending.filter(x=>!already.has(x.id)).slice(0,Math.min(3,need));if(old.length)await writePackageDB(old.map(x=>({...x,state:'approved'})),true);if(!batch.length){await reloadPackageDB();return 0}
 packageBusy=true;auditBusy=true;let k=packageTopicGroup(subject,topic,l);aiLoading.add(k);
 try{
  $('packageStatus').textContent='Conferindo '+batch.length+' questões do pacote: '+subject+' · '+topic+'.';
  let result=await auditRequest('audit',{questions:batch.map(x=>x.q)});
  if(!Array.isArray(result.approved)||!Array.isArray(result.rejected))throw Error('Resposta inválida do verificador.');
  let ok=new Map(result.approved.filter(a=>Number.isInteger(a.index)&&batch[a.index]&&auditOK(a.audit,batch[a.index].q.correct)&&a.audit.status==='approved_auto').map(a=>[a.index,a.audit]));
  let no=new Map(result.rejected.filter(a=>Number.isInteger(a.index)&&batch[a.index]).map(a=>[a.index,String(a.reason||'Conferência não aprovada.')]));
  if(!monthAuthorized(subject,topic,l))throw Error('A agenda mudou. Nenhum item liberado.');
  let next=new Map(imported.map(q=>[candidateKey(q),q])),changes=[],count=0;
  batch.forEach((x,i)=>{if(ok.has(i)){next.set(x.id,{...x.q,origin:{...x.q.origin,audit:ok.get(i)}});changes.push({...x,state:'approved'});count++}else if(no.has(i))changes.push({...x,state:'rejected',reason:no.get(i)})});
  if(count&&!write(bankKey,[...next.values()]))throw Error('Banco de estudo sem espaço. Os itens continuam na reserva.');
  imported=[...next.values()];
  if(changes.length)await writePackageDB(changes,true);
  $('packageStatus').textContent=count+' questões do pacote aprovadas e incorporadas ao banco · '+changes.filter(x=>x.state==='rejected').length+' não aprovadas. Os demais itens continuam na reserva.';
  return count
 }finally{packageBusy=false;auditBusy=false;aiLoading.delete(k);await reloadPackageDB();refresh()}
}
async function auditNextPackage(){
 if(packageBusy||auditBusy||directBusy)throw Error('Outra preparação está em andamento.');
 await reloadPackageDB();
 let entries=agendaEntries.filter(e=>monthAuthorized(e.subject,e.topic,taskLevel(e))).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 let e=entries.find(e=>packageGroups.get(packageTopicGroup(e.subject,e.topic,taskLevel(e)))?.pending.length);
 if(!e){$('packageStatus').textContent+=' Nenhum lote pendente de tópico autorizado nesta agenda.';return 0}
 return auditPackageGroup(e.subject,e.topic,taskLevel(e))
}
$('packageAudit').onclick=async()=>{try{await auditNextPackage()}catch(e){$('packageStatus').textContent=e.message}};
const previousPackageReady=readyLabel;
readyLabel=function(subject,topic,l){let label=previousPackageReady(subject,topic,l),g=packageGroups.get(packageTopicGroup(subject,topic,l));if(g?.pending.length&&label.kind!=='ready'&&label.kind!=='loading')return {kind:'waiting',text:g.pending.length+' questões ChatGPT recebidas na reserva · aguardando conferência'+(monthAuthorized(subject,topic,l)?'':' / agenda')};return label};
const priorPackagePrepare=prepareDirect;
prepareDirect=async function(subject,topic,l){let g=packageGroups.get(packageTopicGroup(subject,topic,l));if(g?.pending.length&&generationNeed(subject,topic,l)){return auditPackageGroup(subject,topic,l)}return priorPackagePrepare(subject,topic,l)};
const priorPackageRefresh=refresh;
refresh=function(){priorPackageRefresh();renderPackages()};
const priorPackageGo=go;
go=function(k){priorPackageGo(k);if(k==='library')reloadPackageDB().catch(e=>{$('packageStatus').textContent=e.message})};

// Unified JSON intake: ChatGPT packages must never go through the legacy 100-item, agenda-only importer.
const legacyJSONHandler=$('jsonQuestions').onchange;
function isChatPackage(p){
 if(p?.format==='RPM-CATALOG-1'||Array.isArray(p?.disciplines)&&!p?.questions)throw Error('Este arquivo é um catálogo de assuntos, não um pacote de questões. Selecione o arquivo RPM-banco ou RPM-pacote.');
 let a=Array.isArray(p)?p:p?.questions;
 if(!Array.isArray(a)||!a.length)throw Error('Arquivo sem questões. Escolha um JSON com a lista questions.');
 return p?.format==='RPM-CHATGPT-1'||a.every(x=>originMeta(x).kind==='ai');
}
function parseIntake(raw){return JSON.parse(raw.trim().replace(/^\uFEFF/,'').replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,''))}
function setIntakeMessage(msg){$('packageStatus').textContent=msg;$('jsonStatus').textContent=msg}
async function intakeFiles(files,legacy=false){
 if(!files.length)return;
 if(packageBusy)throw Error('Já existe uma importação em andamento.');
 let texts=[];
 for(let f of files){
  if(f.size>20*1024*1024)throw Error(f.name+': limite de 20 MB por arquivo.');
  setIntakeMessage('Lendo '+f.name+'…');
  let raw=typeof f.text==='function'?await f.text():await new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('Não foi possível ler '+f.name));reader.readAsText(f)});
  let p=parseIntake(raw);
  if(!isChatPackage(p)){
   if(legacy&&files.length===1){await legacyJSONHandler();return}
   throw Error(f.name+': use o importador de provas para questões de origem oficial.');
  }
  texts.push(JSON.stringify(p));
 }
 setIntakeMessage('Classificando e salvando '+files.length+' arquivo(s) no navegador…');
 // Save first, report immediately, and leave remote legal audit to its dedicated control.
 let added=await receivePackages(texts);
 let msg=$('packageStatus').textContent;
 setIntakeMessage(msg);
 if(added||packageRows.length){$('packageSubject').value='';$('packageSearch').value='';renderPackages();$('chatPackagePanel').scrollIntoView({block:'start',behavior:'smooth'})}
}
for(let id of ['packageFiles','jsonQuestions']){
 $(id).onchange=async()=>{let files=Array.from($(id).files||[]);try{await intakeFiles(files,id==='jsonQuestions')}catch(e){setIntakeMessage('Falha na importação: '+e.message)}finally{$(id).value=''}};
}
$('packageImport').onclick=async()=>{try{let raw=$('packagePaste').value;if(!raw.trim())throw Error('Selecione um arquivo JSON ou cole o conteúdo do pacote.');if(raw.length>20*1024*1024)throw Error('Divida o pacote em arquivos menores.');if(!isChatPackage(parseIntake(raw)))throw Error('Este importador é destinado a questões originais de IA.');setIntakeMessage('Classificando e salvando pacote…');await receivePackages([raw]);$('jsonStatus').textContent=$('packageStatus').textContent;$('packagePaste').value=''}catch(e){setIntakeMessage('Falha na importação: '+e.message)}};
const priorIntakeInventory=renderInventory;
renderInventory=function(){priorIntakeInventory();let d=qcDisc($('inventorySubject').value);if(!d)return;let groups=[...packageGroups.values()].filter(g=>g.subject===d.name),pending=groups.reduce((n,g)=>n+g.pending.length,0),rejected=groups.reduce((n,g)=>n+g.rejected.length,0);if(pending||rejected)$('inventorySummary').textContent+=' · Reserva ChatGPT: '+pending+' aguardando conferência'+(rejected?' · '+rejected+' não aprovadas':'')+' (não são questões liberadas).';let search=norm($('inventorySearch').value),topics=d.topics.filter(t=>!search||norm(t.n+' '+t.label).includes(search));[...$('inventoryRows').querySelectorAll('.inventory-row')].forEach((row,i)=>{let t=topics[i];if(!t)return;let gs=groups.filter(g=>g.number===String(t.n)),n=gs.reduce((a,g)=>a+g.pending.length,0);if(n){let p=document.createElement('p');p.className='bank-count';p.textContent=n+' questões recebidas na reserva ChatGPT · aguardando conferência';row.append(p)}})};
$('inventorySubject').onchange=renderInventory;$('inventorySearch').oninput=renderInventory;


// Biblioteca simples: the archive itself is a durable study source (IndexedDB).
// Do not copy large packs to localStorage, invent audits, or change the user's agenda/history.
function usablePackageRows(rows){
 return rows.filter(r=>r&&r.q&&r.state!=='rejected'&&['pending','approved'].includes(r.state)&&aiShape(r.q));
}
function mergeSimpleBank(base,records,subject,topic,l){
 let m=new Map(base.map(q=>[qKey(subject,topic,l,q),q]));
 for(let r of usablePackageRows(records)){
  let q=r.q;
  if(q.level!==l||topicKey(q.subject,q.topic)!==topicKey(subject,topic))continue;
  let key=candidateKey(q);
  if(!m.has(key))m.set(key,rowQ(q));
 }
 return [...m.values()]
}
const independentBankFor=bankFor,independentBankIndex=bankIndex;
bankFor=function(e,l){
 let group=packageGroups.get(packageTopicGroup(e.subject,e.topic,l));
 return mergeSimpleBank(independentBankFor(e,l),group?[...group.pending,...group.approved]:[],e.subject,e.topic,l)
};
bankIndex=function(){
 let m=new Map(independentBankIndex().map(x=>[x.key,x]));
 for(let r of usablePackageRows(packageRows)){
  let q=r.q,key=candidateKey(q);
  if(!m.has(key))m.set(key,{subject:discipline(q.subject),topic:canonical(q.subject,q.topic),level:q.level,key,kind:'ai'})
 }
 return [...m.values()]
};
renderInventory=priorIntakeInventory;
$('inventorySubject').onchange=renderInventory;$('inventorySearch').oninput=renderInventory;
const basePackageRender=renderPackages;
renderPackages=function(){
 basePackageRender();
 let rows=bankIndex(),out=$('simpleBankTotal');
 if(out)out.textContent=rows.length+' questões cadastradas em '+new Set(rows.map(x=>x.subject)).size+' disciplinas.';
 let n=$('simpleBankSubjects');if(n){
  n.replaceChildren();
  let subjects=[...new Set(rows.map(x=>x.subject))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  for(let name of subjects){let btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent=name+' · '+rows.filter(x=>x.subject===name).length;btn.onclick=()=>{$('inventorySubject').value=name;$('inventorySearch').value='';renderInventory();$('inventorySummary').scrollIntoView({block:'nearest'})};n.append(btn)}
 }
};
readyLabel=function(subject,topic,l){
 let a=readiness(subject,topic,l);
 if(a.completed)return {kind:'ready',text:'Estudo concluído'};
 if(a.ready)return {kind:'ready',text:a.total+' questões cadastradas · bloco pronto'};
 if(a.total)return {kind:'partial',text:a.total+' questões cadastradas · faltam '+a.need+' inéditas para completar a sessão'};
 return {kind:'waiting',text:'Sem questões cadastradas · importar pacote'};
};
const simplePriorReadiness=renderReadiness;
renderReadiness=function(){
 simplePriorReadiness();
 let list=plannedEasy(),ready=list.filter(e=>readiness(e.subject,e.topic,'Fácil').ready||readiness(e.subject,e.topic,'Fácil').completed).length;
 if(list.length)$('aiReadySummary').textContent=ready+' de '+list.length+' tópicos programados com bloco pronto ou concluído.';
 $('aiReadyRows').querySelectorAll('button').forEach(b=>{b.textContent='Importar questões';b.disabled=false;b.onclick=()=>go('library')});
};
// No remote API or automatic audit when opening a study session. Retain the existing date,
// prerequisite, level, review and 15-question completion rules in seedStart.
let simpleDBReady=reloadPackageDB().catch(e=>{packageLoadError=e.message;renderPackages()});
startAgendaStudy=async function(e){
 if(!e)return;
 await simpleDBReady;
 if(!bankFor(e,taskLevel(e)).length&&e.date===todayKey()&&requiresWork(e)&&!prerequisite(e)&&taskLevel(e)===resolveLevel(e)&&monthAuthorized(e.subject,e.topic,taskLevel(e))){
  showAgendaMessage('Nenhuma questão cadastrada neste tópico. Importe um pacote na Biblioteca.');
  go('library');return
 }
 return seedStart(e)
};
const simpleMonthReceive=receiveMonthlySeeds;
receiveMonthlySeeds=async function(){return 0}; // explicit advanced button may still receive curated packs
$('aiLoadMonth').onclick=()=>simpleMonthReceive();
const simpleGo=go;
go=function(k){simpleGo(k);if(k==='library'){renderInventory();renderPackages()}};
const priorSimpleIntake=intakeFiles;
intakeFiles=async function(files,legacy=false){
 await simpleDBReady;
 await priorSimpleIntake(files,legacy);
 renderInventory();renderPackages()
};


// Fast answer path: one durable journal/agenda update; no hidden-page reconstruction per click.
let answeringFast=false,studyViewsDirty=false;
const fullRefresh=refresh,fullAgendaDraw=drawAgenda,fullAgendaSummary=drawAgendaSummary;
refresh=function(){if(answeringFast){studyViewsDirty=true;return}return fullRefresh()};
drawAgenda=function(){if(answeringFast){studyViewsDirty=true;return}return fullAgendaDraw()};
drawAgendaSummary=function(){if(answeringFast){studyViewsDirty=true;return}return fullAgendaSummary()};
const fullAnswer=answer;
answer=function(i){
 if(answered||answeringFast||!Number.isInteger(i)||i<0||i>=currentBank()[qi]?.[2]?.length)return;
 if(reviewRun&&(reviewPaused||reviewPhase==='rest'))return;
 // Cross-midnight navigation must still use the existing full date guard.
 if(scheduled&&!reviewRun&&scheduled.date<todayKey()&&$('study').classList.contains('active'))return fullAnswer(i);
 answeringFast=true;
 try{return fullAnswer(i)}finally{answeringFast=false}
};
const fastStudyGo=go;
go=function(k){
 if(k!=='study'&&studyViewsDirty){
  studyViewsDirty=false;
  // Refresh before opening other views so medals, reports and revision queues are current.
  fullRefresh();
 }
 return fastStudyGo(k)
};


// Personal study notes: separate local database, one record per stable question identity.
let notesDBPromise=null,notesKey='',notesToken=0,notesTimer=0,notesDraft=null,notesLoaded=false;
let studyNoteURLs=[],summaryNoteURLs=new Set(),noteViewerURL='';
function noteDB(){
 if(!notesDBPromise)notesDBPromise=new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(Error('Armazenamento de anotações indisponível neste navegador.'));return}
  const req=indexedDB.open('rpmNeoPersonalNotes',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('notes'))req.result.createObjectStore('notes',{keyPath:'id'})};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('Não foi possível abrir as anotações.'));
  req.onblocked=()=>reject(Error('Feche outras abas do RPM e tente novamente.'));
 }).catch(e=>{notesDBPromise=null;throw e});
 return notesDBPromise
}
function emptyNote(id){return {id,text:'',images:[],updatedAt:0}}
async function readNote(id){
 let db=await noteDB();return new Promise((resolve,reject)=>{
  let tx=db.transaction('notes','readonly'),req=tx.objectStore('notes').get(id);
  req.onsuccess=()=>resolve(req.result||emptyNote(id));req.onerror=()=>reject(Error('Não foi possível ler a anotação.'));
 })
}
async function changeNote(id,mutate){
 let db=await noteDB();return new Promise((resolve,reject)=>{
  let tx=db.transaction('notes','readwrite'),store=tx.objectStore('notes'),req=store.get(id),record,err;
  req.onsuccess=()=>{try{record=mutate(req.result||emptyNote(id));record.updatedAt=Date.now();store.put(record)}catch(e){err=e;tx.abort()}};
  tx.oncomplete=()=>resolve(record);tx.onabort=()=>reject(err||Error('Não foi possível salvar. Confira o espaço no navegador.'));tx.onerror=()=>reject(err||Error('Falha no armazenamento de anotações.'));
 })
}
function personalQuestionKey(q){
 if(!q||!q[1])return '';
 let source=reviewRun?reviewRun[qi]:null;
 return source?.qid||qKey(source?.subject||scheduled?.subject||q[6]||'Direito Administrativo',source?.topic||scheduled?.topic||q[0],source?.level||q[7]||level,q)
}
function notesMessage(msg,id=notesKey){if(id===notesKey)$('noteStatus').textContent=msg}
function clearStudyNoteURLs(){for(let u of studyNoteURLs)URL.revokeObjectURL(u);studyNoteURLs=[]}
function clearSummaryNoteURLs(){for(let u of summaryNoteURLs)URL.revokeObjectURL(u);summaryNoteURLs.clear()}
function closeNoteViewer(){let d=$('noteViewer');if(d.open){if(typeof d.close==='function')d.close();else d.removeAttribute('open')}if(noteViewerURL){URL.revokeObjectURL(noteViewerURL);noteViewerURL=''}$('noteViewerImage').removeAttribute('src')}
function showNoteImage(item){
 closeNoteViewer();noteViewerURL=URL.createObjectURL(item.blob);$('noteViewerTitle').textContent=item.name||'Print anexado';$('noteViewerImage').src=noteViewerURL;
 let d=$('noteViewer');if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','')
}
$('noteViewerClose').onclick=()=>{if(typeof $('noteViewer').close==='function')closeNoteViewer();else{$('noteViewer').removeAttribute('open');closeNoteViewer()}};
$('noteViewer').addEventListener('close',()=>{if($('noteViewer').open)return;if(noteViewerURL){URL.revokeObjectURL(noteViewerURL);noteViewerURL=''}$('noteViewerImage').removeAttribute('src')});
function paintNoteImages(target,images,urls,editable=false,id=''){
 target.replaceChildren();
 for(let item of images||[]){
  if(!(item.blob instanceof Blob))continue;
  let u=URL.createObjectURL(item.blob);urls.push?urls.push(u):urls.add(u);
  let cell=document.createElement('div');cell.className='note-thumb';
  let img=document.createElement('img');img.src=u;img.alt=item.name||'Print anexado';img.loading='lazy';img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Ampliar '+img.alt);img.onclick=()=>showNoteImage(item);img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showNoteImage(item)}};
  let caption=document.createElement('small');caption.textContent=item.name||'Print';cell.append(img,caption);
  if(editable){let b=document.createElement('button');b.type='button';b.className='btn';b.textContent='Excluir';b.onclick=async()=>{if(!confirm('Excluir este print da questão?'))return;try{let rec=await changeNote(id,n=>({...n,images:(n.images||[]).filter(x=>x.id!==item.id)}));if(id===notesKey){renderStudyNoteImages(rec);notesMessage('Print excluído.',id)}}catch(e){notesMessage(e.message,id)}};cell.append(b)}
  target.append(cell)
 }
}
function renderStudyNoteImages(rec){
 clearStudyNoteURLs();paintNoteImages($('noteImages'),rec.images,studyNoteURLs,true,rec.id);
 $('notesCount').textContent=(rec.images||[]).length?'· '+rec.images.length+' print(s)':''
}
function flushNoteDraft(){
 clearTimeout(notesTimer);notesTimer=0;
 if(!notesDraft)return Promise.resolve();
 const draft=notesDraft;notesDraft=null;
 return changeNote(draft.id,n=>({...n,text:draft.text})).then(()=>{if(draft.id===notesKey&&!notesDraft)notesMessage('Anotação salva neste dispositivo.',draft.id)}).catch(e=>{
  if(draft.id===notesKey&&!notesDraft){notesDraft=draft;notesMessage(e.message+' O texto permanece no campo. Tente salvar novamente.',draft.id)}
  else {console.error('RPM: falha ao salvar anotação',e);alert('Uma anotação não pôde ser salva. Confira o armazenamento do navegador.')}
 })
}
function resetStudyNotes(){
 flushNoteDraft();notesToken++;notesKey='';notesLoaded=false;clearStudyNoteURLs();
 $('personalNotes').hidden=true;$('noteText').value='';$('noteText').disabled=true;$('noteFiles').disabled=true;$('noteSave').disabled=true;$('noteImages').replaceChildren();$('noteStatus').textContent='';$('notesCount').textContent=''
}
async function showStudyNotes(){
 let q=currentBank()[qi],id=personalQuestionKey(q);
 if(!answered||!id||!$('study').classList.contains('active'))return;
 if(notesKey===id&&notesLoaded)return;
 const token=++notesToken;notesKey=id;notesLoaded=false;$('personalNotes').hidden=false;
 $('noteText').disabled=true;$('noteSave').disabled=true;$('noteFiles').disabled=true;notesMessage('Carregando anotações…',id);
 try{let n=await readNote(id);if(token!==notesToken||id!==notesKey)return;
  $('noteText').value=n.text||'';renderStudyNoteImages(n);notesLoaded=true;$('noteText').disabled=false;$('noteSave').disabled=false;$('noteFiles').disabled=false;notesMessage(n.text||n.images?.length?'Macetes recuperados.':'Escreva ou anexe seus macetes.',id)
 }catch(e){if(token===notesToken)notesMessage(e.message,id)}
}
$('noteText').addEventListener('input',()=>{
 if(!notesLoaded||!notesKey)return;
 notesDraft={id:notesKey,text:$('noteText').value};notesMessage('Alterações ainda não salvas.');clearTimeout(notesTimer);notesTimer=setTimeout(flushNoteDraft,450)
});
$('noteSave').onclick=()=>{if(notesLoaded&&notesKey){notesDraft={id:notesKey,text:$('noteText').value};flushNoteDraft()}};
$('noteText').addEventListener('blur',()=>flushNoteDraft());
const allowedNoteTypes=new Set(['image/png','image/jpeg','image/webp','image/gif']);
async function addNoteImages(files){
 const id=notesKey;if(!id||!notesLoaded||!files.length)return;
 let list=Array.from(files),valid=list.filter(f=>allowedNoteTypes.has(f.type)&&f.size>0&&f.size<=5*1024*1024);
 if(!valid.length){notesMessage('Escolha imagens PNG, JPG, WEBP ou GIF de até 5 MB.',id);return}
 try{
  let rec=await changeNote(id,n=>{
   let images=[...(n.images||[])],available=Math.max(0,5-images.length);
   if(!available)throw Error('Limite de 5 imagens por questão. Exclua uma para adicionar outra.');
   for(let f of valid.slice(0,available))images.push({id:uid(),name:f.name||'Print '+(images.length+1),blob:f});
   return {...n,images}
  });
  if(id===notesKey){renderStudyNoteImages(rec);notesMessage('Print(s) salvo(s). '+rec.images.length+'/5 imagens.'+(valid.length!==list.length?' Arquivos inválidos foram ignorados.':''),id)}
 }catch(e){notesMessage(e.message,id)}
}
$('noteFiles').onchange=()=>{let files=Array.from($('noteFiles').files||[]);$('noteFiles').value='';addNoteImages(files)};
$('personalNotes').addEventListener('paste',e=>{let images=Array.from(e.clipboardData?.items||[]).filter(x=>x.kind==='file'&&allowedNoteTypes.has(x.type)).map(x=>x.getAsFile()).filter(Boolean);if(images.length&&notesLoaded){e.preventDefault();addNoteImages(images)}});
const notePriorLoad=load;
load=function(){resetStudyNotes();return notePriorLoad()};
const notePriorAnswer=answer;
answer=function(i){let was=answered;let result=notePriorAnswer(i);if(!was&&answered){let id=personalQuestionKey(currentBank()[qi]);requestAnimationFrame(()=>{if(answered&&personalQuestionKey(currentBank()[qi])===id)showStudyNotes()})}return result};
const notePriorGo=go;
go=function(k){flushNoteDraft();closeNoteViewer();if(k!=='summary')clearSummaryNoteURLs();let result=notePriorGo(k);if(k==='study'&&answered)showStudyNotes();return result};
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushNoteDraft()});
window.addEventListener('pagehide',()=>flushNoteDraft());
// Lazy display in the summary: images are loaded only when the user expands the note.
function attachSummaryNotes(card,id){
 if(!id)return;
 let details=document.createElement('details');details.className='summary-notes';let title=document.createElement('summary');title.textContent='Meus macetes e prints';let body=document.createElement('div');details.append(title,body);card.append(details);
 let own=[],version=0;
 details.addEventListener('toggle',async()=>{let ticket=++version;
  for(let u of own){URL.revokeObjectURL(u);summaryNoteURLs.delete(u)}own=[];body.replaceChildren();
  if(!details.open)return;body.textContent='Carregando…';
  try{let n=await readNote(id);if(ticket!==version||!details.open||!details.isConnected)return;body.replaceChildren();
   if(n.text){let p=document.createElement('p');p.textContent=n.text;body.append(p)}
   if(n.images?.length){let g=document.createElement('div');g.className='note-gallery';body.append(g);paintNoteImages(g,n.images,own);own.forEach(u=>summaryNoteURLs.add(u))}
   if(!n.text&&!n.images?.length)body.textContent='Nenhum macete registrado nesta questão.'
  }catch(e){if(ticket===version&&details.isConnected)body.textContent=e.message}
 })
}
const notePriorSummary=renderSummary;
renderSummary=function(){clearSummaryNoteURLs();return notePriorSummary()};
$('summarySubject').onchange=()=>{summaryFilters(true);renderSummary()};for(let id of ['summaryTopic','summaryLevel','summaryResult'])$(id).onchange=renderSummary;$('summarySearch').oninput=renderSummary;


/* Central de questões — uma fila, sem saltos de assunto ou nível. */
/* TJ starter: built-in question bank and an opt-in, non-destructive agenda profile. */
if(window.RPM_TJ_PRESET?.version===1&&$('tjPresetApply')){
 const tj=window.RPM_TJ_PRESET, tjNames=tj.disciplines.map(x=>x.subject);
 const tjTopics=new Map(tj.disciplines.map(x=>[x.subject,new Set(x.topics.map(t=>String(t.number)))]));
 const isTJTopic=(d,t)=>!!d&&!!t&&!!tjTopics.get(d.name)?.has(String(t.n));
 const tjKeyed=new Map();
 for(const q of tj.questions){if(!aiShape(q))continue;let key=topicKey(q.subject,q.topic)+'|'+q.level;if(!tjKeyed.has(key))tjKeyed.set(key,[]);tjKeyed.get(key).push(q)}
 const bankBeforeTJ=bankFor,indexBeforeTJ=bankIndex;
 bankFor=function(e,l){const base=bankBeforeTJ(e,l),m=new Map(base.map(q=>[qKey(e.subject,e.topic,l,q),q]));for(const t of tjKeyed.get(topicKey(e.subject,e.topic)+'|'+l)||[]){let key=candidateKey(t);if(!m.has(key))m.set(key,rowQ(t))}return [...m.values()]};
 bankIndex=function(){const m=new Map(indexBeforeTJ().map(x=>[x.key,x]));for(const q of tj.questions){let key=candidateKey(q);if(!m.has(key))m.set(key,{subject:q.subject,topic:q.topic,level:q.level,key,kind:'ai'})}return [...m.values()]};
 const priorTJScope=scopedTopics;
 scopedTopics=function(d,p){return p?.tjProfile&&tjTopics.has(d.name)?d.topics.filter(t=>isTJTopic(d,t)):priorTJScope(d,p)};
 const priorTJPrereq=prerequisite;
 prerequisite=function(e){if(!e.tjPreset)return priorTJPrereq(e);let d=qcDisc(e.subject),topics=d?.topics.filter(t=>isTJTopic(d,t))||[],i=topics.findIndex(t=>topicKey(d.name,t.label)===topicKey(e.subject,e.topic));if(i<0)return priorTJPrereq(e);return topics.slice(0,i).find(t=>mastery(d.name,t.label,taskLevel(e)).n<15)||null};
 const priorTJAuth=monthAuthorized;
 monthAuthorized=function(s,t,l){return priorTJAuth(s,t,l)||agendaEntries.some(e=>e.tjPreset&&activeEntry(e)&&e.date.startsWith(monthID())&&requiresWork(e)&&taskKey(e)===topicKey(s,t)+'|'+l)};
 const priorTJMake=makeSchedule;
 makeSchedule=function(dates,entries,p){let r=priorTJMake(dates,entries,p);if(p.tjProfile)for(const e of r.made){let d=qcDisc(e.subject),t=d?.topics.find(t=>String(t.n)===String(e.topicNumber));if(isTJTopic(d,t))e.tjPreset=true}return r};
 function tjStatus(){
  let count=tj.questions.length,topics=tj.disciplines.reduce((n,d)=>n+d.topics.length,0);
  $('tjPresetStatus').textContent=pref.tjProfile?'Trilha TJ ativa neste mês · '+topics+' assuntos · '+count+' questões fáceis incorporadas.':'Acervo TJ já disponível · '+topics+' assuntos · '+count+' questões fáceis incorporadas.';
  $('tjPresetApply').textContent=pref.tjProfile?'Completar agenda TJ':'Usar trilha Tribunais de Justiça';
  $('tjPresetFull').hidden=!pref.tjProfile;
  if($('tjPriorityOptions'))$('tjPriorityOptions').hidden=!!pref.tjProfile;
 }
 const priorTJControls=renderMonthControls;
 renderMonthControls=function(){priorTJControls();tjStatus()};
 function applyTJ(initial=false){
  if(!initial)config();
  pref.tjProfile=true;pref.subjects=tjNames.slice();
  if(!pref.days.some(d=>d!==pref.review)){pref.days=[1,2,3,4,5,6];pref.review=0}
  for(const k of Object.keys(pref.weekdays))pref.weekdays[k]=(pref.weekdays[k]||[]).filter(n=>tjNames.includes(n));
  // Initial pass: no higher-level blocks; preserve existing sessions and all responses.
  let start=fromKey([todayKey(),displayedMonth+'-01'].sort().at(-1)),dates=[];
  for(let i=0;i<180;i++,start.setDate(start.getDate()+1))if(pref.days.includes(start.getDay())&&start.getDay()!==pref.review)dates.push(dateKey(start));
  let p={...pref,tjInitialOnly:true};
  let result=makeSchedule(dates,agendaEntries.filter(activeEntry),p);
  agendaEntries=agendaEntries.concat(result.made);
  saveMonth();
  for(let e of result.made){let k=e.date.slice(0,7);if(!monthPrefs[k]||!monthPrefs[k].subjects?.length){monthPrefs[k]=JSON.parse(JSON.stringify(pref));monthPrefs[k].tjProfile=true}}
  write(monthPrefsKey,monthPrefs);persistAgenda();
  renderMonthControls();refresh();
  let planned=tj.disciplines.reduce((n,d)=>n+d.topics.filter(t=>mastery(d.subject,t.label,'Fácil').n>=15||agendaEntries.some(e=>activeEntry(e)&&taskKey(e)===topicKey(d.subject,t.label)+'|Fácil')).length,0);
  $('planStatus').textContent=result.made.length+' sessões TJ acrescentadas · '+planned+'/42 assuntos fáceis já programados ou concluídos. Agenda anterior e respostas preservadas. Os 10 exercícios iniciais já estão no acervo.';
 }
 $('tjPresetApply').onclick=()=>applyTJ();
 $('tjPresetFull').onclick=()=>{pref.tjProfile=false;saveMonth();renderMonthControls();refresh();$('planStatus').textContent='Catálogo completo autorizado para novos planejamentos. Sessões TJ existentes preservadas.'};
 $('tjPresetSubjects').replaceChildren(...tj.disciplines.map(d=>{let r=document.createElement('details');r.className='tj-discipline';let s=document.createElement('summary');s.textContent=d.subject+' · '+d.topics.length*10+' questões';let list=document.createElement('ul');for(const t of d.topics){let li=document.createElement('li');li.textContent=t.label+' — 10 fáceis';list.append(li)}r.append(s,list);return r}));
 tjStatus();
 // A user's first-ever agenda is ready to use. Never overwrite an established plan.
 if(!agendaEntries.length&&!journal.length&&Object.values(monthPrefs).every(p=>!p.subjects?.length))queueMicrotask(()=>applyTJ(true));
}

if($('generation')){
 const seqDate=e=>e.carriedFrom||e.date;
 const seqCompare=(a,b)=>seqDate(a).localeCompare(seqDate(b))||String(a.time||'').localeCompare(String(b.time||''))||String(a.date).localeCompare(String(b.date));
 function sequenceRoster(entries){
  let seen=new Set();
  return entries.filter(activeEntry).slice().sort(seqCompare).filter(e=>{let k=taskKey(e);if(seen.has(k))return false;seen.add(k);return true});
 }
 // Pure selection: the oldest due/planned item wins; prerequisites may move before it.
 // A missing prerequisite is a blocker, never permission to skip to another discipline.
 function chooseSequence(rows,remaining,dependency,keyOf){
  const pending=rows.filter(e=>remaining(e)>0);
  let e=pending[0],visited=new Set();
  if(!e)return {mode:'empty',entry:null,pending};
  while(e){
   const key=keyOf(e);
   if(visited.has(key))return {mode:'blocked',entry:e,pending,reason:'A sequência possui uma dependência circular. Reorganize a agenda.'};
   visited.add(key);
   const dep=dependency(e);
   if(!dep)return {mode:'study',entry:e,pending};
   if(dep.mode==='review'||dep.mode==='blocked')return {...dep,entry:e,pending};
   const earlier=pending.find(x=>keyOf(x)===dep.key);
   if(!earlier)return {mode:'blocked',entry:e,pending,reason:dep.reason};
   e=earlier;
  }
  return {mode:'empty',entry:null,pending};
 }
 function sequenceDependency(e){
  let d=qcDisc(e.subject),l=taskLevel(e);
  if(!d||!d.topics.some(t=>topicKey(d.name,t.label)===topicKey(e.subject,e.topic)))return {mode:'blocked',reason:'O assunto não está no catálogo. Edite a sessão e selecione o conteúdo cadastrado.'};
  for(let i=0;i<L.indexOf(l);i++){
   let lower=L[i],m=mastery(e.subject,e.topic,lower);
   if(m.n<15)return {mode:'prior',key:topicKey(e.subject,e.topic)+'|'+lower,reason:'Inclua o nível '+lower+' deste assunto na agenda antes de avançar.'};
   if(!m.pass)return {mode:'review',reviewLevel:lower,reason:'A revisão do nível '+lower+' precisa atingir '+[80,85,90][i]+'% de acertos.'};
  }
  let before=prerequisite(e);
  if(before)return {mode:'prior',key:topicKey(e.subject,before.label)+'|'+l,reason:'Inclua e conclua o pré-requisito '+before.n+' · '+before.label+' antes deste assunto.'};
  return null;
 }
 function sequenceSnapshot(){
  let rows=sequenceRoster(agendaEntries),current=chooseSequence(rows,actualRemaining,sequenceDependency,taskKey);
  return {...current,rows};
 }
 function sequenceAllows(s,t,l){
  let q=sequenceSnapshot();
  return q.mode==='study'&&q.entry&&taskKey(q.entry)===topicKey(s,t)+'|'+l;
 }
 function sequenceRejectText(){
  let x=sequenceSnapshot();
  if(!x.entry)return 'Nenhum assunto pendente na agenda. Planeje os estudos primeiro.';
  return 'Conclua primeiro '+x.entry.subject+' · '+x.entry.topic+' · '+taskLevel(x.entry)+'. '+(x.reason||'A geração segue a sequência da agenda.');
 }
 // Use every existing, unused question (including the local reserve), not an artificial AI quota.
 generationNeed=function(s,t,l){return readiness(s,t,l).need};
 const strictPreviousPrompt=aiPrompt;
 aiPrompt=function(){return sequenceAllows(aiS.value,aiT.value,aiL.value)?strictPreviousPrompt():''};
 const strictScope=syncAiScope;
 syncAiScope=function(){
  strictScope();
  let ok=sequenceAllows(aiS.value,aiT.value,aiL.value);
  if(!ok){$('generateDirect').disabled=true;$('aiPromptCopy').disabled=true;$('seedImport').disabled=true;$('aiScope').textContent=sequenceRejectText()}
  else $('seedImport').disabled=!generationNeed(aiS.value,aiT.value,aiL.value)||directBusy;
 };
 // Keep the old vetted network path, but do not spend audit calls on reserve questions
 // that are already available to study. Every request and insertion is rechecked.
 const strictInsert=approvedInsert;
 approvedInsert=function(s,t,l,items,curated=false){
  if(!sequenceAllows(s,t,l))throw Error(sequenceRejectText());
  let existing=new Set(bankFor({subject:s,topic:t},l).map(q=>qKey(s,t,l,q)));
  return strictInsert(s,t,l,items.filter(x=>x&&aiShape(x)&&!existing.has(candidateKey(x))),curated);
 };
 const strictImportSeed=importSeed;
 importSeed=async function(s,t,l){if(!sequenceAllows(s,t,l))throw Error(sequenceRejectText());return strictImportSeed(s,t,l)};
 prepareDirect=async function(s,t,l){
  if(!sequenceAllows(s,t,l))throw Error(sequenceRejectText());
  if(!generationNeed(s,t,l))return 0;
  return priorPackagePrepare(s,t,l);
 };
 const scopedPackageCatalog=packageCatalogData;
 packageCatalogData=function(onlyPlan){
  if(!onlyPlan)return scopedPackageCatalog(false);
  const q=sequenceSnapshot(),e=q.entry;
  if(q.mode!=='study'||!e||!generationNeed(e.subject,e.topic,taskLevel(e)))return {format:'RPM-CATALOG-1',scope:'sequencia-atual',disciplines:[]};
  let d=qcDisc(e.subject),t=d.topics.find(t=>topicKey(d.name,t.label)===topicKey(e.subject,e.topic)),l=taskLevel(e);
  return {format:'RPM-CATALOG-1',scope:'sequencia-atual',disciplines:[{subject:d.name,topics:[{topicNumber:String(t.n),topic:t.label,parentTopic:d.topics.find(a=>String(a.n)===String(t.n).split('.').slice(0,-1).join('.'))?.label||'',levels:[l],needs:{[l]:generationNeed(d.name,t.label,l)}}]}]};
 };
 $('exportScope').onclick=()=>{
  let q=sequenceSnapshot(),e=q.entry,topics=[];
  if(q.mode==='study'&&e){let l=taskLevel(e),need=generationNeed(e.subject,e.topic,l);if(need)topics.push({subject:discipline(e.subject),topic:canonical(e.subject,e.topic),level:l,need,existing:bankFor(e,l).map(x=>x[1])})}
  download('rpm-escopo-sequencia-atual.json',JSON.stringify({month:todayKey().slice(0,7),topics},null,2),'application/json');
 };
 // Real completion, never generation or manual flags. Preserve all answer records.
 function reconcileSequenceCompletions(){
  let dirty=false;
  for(let e of agendaEntries){
   if(!activeEntry(e)||!qcDisc(e.subject))continue;
   if(actualRemaining(e)===0&&(!e.done||e.external)){e.done=true;e.external=false;dirty=true}
  }
  if(dirty)persistAgenda();
  return dirty;
 }
 const sequenceRecord=recordAgendaAnswer;
 recordAgendaAnswer=function(q,i){
  let e=scheduled,inReview=!!reviewRun;
  let result=sequenceRecord(q,i);
  if(e&&!inReview&&qcDisc(e.subject)&&actualRemaining(e)===0){sequenceNotice='';reconcileSequenceCompletions()}
  return result;
 };
 let sequenceDBLoaded=false,sequenceWorking=false,sequenceNotice='';
 const sequenceAutoKey='rpmNeoSequenceAuto',sequenceAutoAttemptKey='rpmNeoSequenceAutoAttempt';
 $('seqAuto').checked=!!read(sequenceAutoKey,false);
 let sequenceAutoAttempt=read(sequenceAutoAttemptKey,'');
 $('seqAuto').onchange=()=>{write(sequenceAutoKey,$('seqAuto').checked);if($('seqAuto').checked)maybeAutoPrepare()};
 function maybeAutoPrepare(){
  if(!$('seqAuto').checked||!sequenceDBLoaded||sequenceWorking||directBusy||scheduled||reviewRun||!$('generation').classList.contains('active'))return;
  let q=sequenceSnapshot(),e=q.entry;if(q.mode!=='study'||!e||!generationNeed(e.subject,e.topic,taskLevel(e))||(!auditEnabled()&&!seedFor(e.subject,e.topic,taskLevel(e))?.curated))return;
  let attempt=todayKey()+'|'+taskKey(e);if(sequenceAutoAttempt===attempt)return;
  sequenceAutoAttempt=attempt;write(sequenceAutoAttemptKey,attempt);queueMicrotask(()=>{if($('seqAuto').checked&&$('generation').classList.contains('active'))generateSequence()});
 }
 const dateShort=k=>String(k||'').split('-').reverse().join('/');
 const seqGoal=e=>qcDisc(e.subject)?15:Math.max(1,Number(e.count)||15);
 const seqAnswered=e=>Math.max(0,seqGoal(e)-actualRemaining(e));
 function sequenceInfo(e){
  let l=taskLevel(e),a=readiness(e.subject,e.topic,l),goal=seqGoal(e),answered=seqAnswered(e);
  return {l,a,goal,answered,need:Math.max(0,goal-answered-a.available),available:a.available};
 }
 function renderSequence(){
  if(!$('generation').classList.contains('active'))return;
  let q=sequenceSnapshot(),e=q.entry,all=q.rows,now=todayKey(),btn=$('seqAction'),secondary=$('seqSecondary');
  $('generation').querySelector('.seq-hero').classList.toggle('no-current',!e);
  const set=(id,v)=>{$(id).textContent=v};
  const note=sequenceNotice||(sequenceWorking?$('auditStatus').textContent:'');
  set('seqMessage',note);
  set('seqCompleted',all.filter(x=>actualRemaining(x)===0).length+'/'+all.length);
  set('seqLate',q.pending.filter(x=>seqDate(x)<now).length);
  $('seqPriority').classList.toggle('overdue',!!e&&seqDate(e)<now);
  secondary.hidden=true;secondary.onclick=null;btn.disabled=sequenceWorking||directBusy||!sequenceDBLoaded;
  let answered=0,goal=15;
  const secondaryAction=(label,fn)=>{secondary.hidden=false;secondary.textContent=label;secondary.onclick=fn};
  if(!e){
   set('seqPriority','AGENDA INTELIGENTE');set('seqTitle',all.length?'Tudo em dia!':'Organize sua agenda');
   set('seqSubtitle',all.length?'Todos os blocos programados foram respondidos':'Nenhuma sessão cadastrada');
   set('seqDescription',all.length?'Nenhum assunto pendente. As próximas questões serão preparadas quando houver novas sessões autorizadas.':'Selecione as disciplinas e gere sua agenda mensal. A central segue a sequência automaticamente.');
   btn.textContent='Abrir agenda';btn.onclick=()=>{chooseDate(todayKey());go('agenda')};
  }else{
   let {l,a,goal:g,answered:n,need,available}=sequenceInfo(e);goal=g;answered=n;
   let orig=seqDate(e);
   set('seqPriority',(orig<now?'PENDÊNCIA MAIS ANTIGA':'PRÓXIMO ASSUNTO')+' · '+dateShort(orig));
   set('seqTitle',e.topic);set('seqSubtitle',e.subject+' · '+l+' · Sessão '+dateShort(e.date));
   if(q.mode==='review'){
    let m=mastery(e.subject,e.topic,q.reviewLevel);goal=15;answered=Math.min(15,m.reviewed);
    set('seqDescription',q.reason+' Revise as questões já estudadas; não serão geradas questões de nível superior.');
    btn.textContent='Revisar nível '+q.reviewLevel;
    btn.onclick=()=>{let s=sequenceSnapshot();if(!s.entry||s.mode!=='review')return renderSequence();let r=s.entry,reviewItems=[...uniqueStudy(r.subject,r.topic,s.reviewLevel).values()];beginReview(reviewItems,todayKey(),false)};
   }else if(q.mode==='blocked'){
    set('seqDescription',q.reason);btn.textContent='Corrigir na agenda';btn.onclick=()=>{chooseDate(e.date);go('agenda');showAgendaMessage(q.reason)};
   }else if(sequenceWorking||directBusy){
    set('seqDescription','Preparando exclusivamente este assunto. Seu progresso não será alterado.');
    btn.textContent='Gerando e conferindo…';btn.onclick=null;
   }else if(!sequenceDBLoaded){
    set('seqDescription','Carregando seu acervo local antes de calcular as questões faltantes.');btn.textContent='Verificando acervo…';btn.onclick=null;
   }else if(need>0){
    set('seqDescription',n+' de '+g+' respondidas · '+available+' inéditas disponíveis · faltam gerar '+need+'.');
    btn.textContent='✦ Gerar '+need+' '+(need===1?'questão faltante':'questões faltantes');btn.onclick=generateSequence;
    if(available&&e.date===now&&e.tjPreset){btn.textContent='▶ Estudar '+Math.min(available,g-n)+' disponíveis';btn.onclick=()=>openSequenceStudy(true);secondaryAction('✦ Gerar '+need+' faltantes',generateSequence)}
    else if(available&&e.date===now)secondaryAction('Estudar as disponíveis',()=>openSequenceStudy(true));
    else secondaryAction('Importar pacote',()=>go('library'));
   }else{
    set('seqDescription',n+' de '+g+' respondidas. As '+Math.max(0,g-n)+' restantes já estão disponíveis.');
    if(e.date===now){btn.textContent='▶ '+(n?'Continuar estudos':'Estudar agora');btn.onclick=()=>openSequenceStudy(false)}
    else{btn.textContent=e.date<now?'Reorganizar pendência':'Ver sessão programada';btn.onclick=()=>{if(e.date<now)runReflow(true);chooseDate(e.date<now?todayKey():e.date);go('agenda')}}
   }
  }
  $('seqRing').style.setProperty('--seq-progress',Math.min(100,Math.round(answered/Math.max(goal,1)*100)));
  $('seqRing').setAttribute('aria-valuemax',goal);$('seqRing').setAttribute('aria-valuenow',answered);
  set('seqAnswered',answered);set('seqGoal','de '+goal);$('generation').querySelector('.seq-ring-label').textContent=q.mode==='review'?'Questões revisadas':'Questões respondidas';
  let done=all.filter(x=>actualRemaining(x)===0).slice(-3),pending=q.pending.filter(x=>!e||taskKey(x)!==taskKey(e)),shown=[...done,...(e?[e]:[]),...pending.slice(0,8)];
  let out=$('seqRows');out.replaceChildren();
  if(!shown.length)out.textContent='Nenhuma sessão cadastrada.';
  for(let r of shown){
   let finished=actualRemaining(r)===0,current=!!e&&taskKey(r)===taskKey(e),n=seqAnswered(r),g=seqGoal(r),state=finished?'Concluído':current?(q.mode==='review'?'Revisão exigida':q.mode==='blocked'?'Pré-requisito':sequenceWorking?'Gerando':r.date<now?'Atrasado':sequenceInfo(r).need?'Em preparação':'Pronto para estudo'):'Bloqueado';
   let row=document.createElement('div');row.className='seq-row '+(finished?'done':current?'current':'');
   row.innerHTML='<span class="seq-icon" aria-hidden="true">'+(finished?'✓':current?'▶':'🔒')+'</span><div><b>'+esc(r.topic)+'</b><small>'+esc(r.subject+' · '+taskLevel(r)+' · '+dateShort(seqDate(r)))+'</small></div><div><span class="seq-progress-number">'+n+'/'+g+'</span><div class="seq-bar"><i style="width:'+Math.min(100,n/g*100)+'%"></i></div></div><span class="seq-label'+(current&&(q.mode!=='study'||seqDate(r)<now)?' warn':'')+'">'+esc(state)+'</span>';
   out.append(row);
  }
  set('seqMore',all.length>shown.length?'Exibindo '+shown.length+' de '+all.length+' blocos. Consulte a agenda para ver os demais.':'');
  maybeAutoPrepare();
 }
 async function generateSequence(){
  if(sequenceWorking||directBusy||!sequenceDBLoaded||scheduled||reviewRun)return;
  let q=sequenceSnapshot(),e=q.entry;
  if(!e||q.mode!=='study'){sequenceNotice=sequenceRejectText();return renderSequence()}
  const l=taskLevel(e);
  if(!generationNeed(e.subject,e.topic,l))return renderSequence();
  if(!auditEnabled()&&!seedFor(e.subject,e.topic,l)?.curated){
   sequenceNotice='Conecte o gerador de IA uma única vez em Configurações ou importe um pacote. Sua pendência continua selecionada.';
   go('settings');$('auditToken').scrollIntoView({block:'center'});return
  }
  sequenceAutoAttempt=todayKey()+'|'+taskKey(e);write(sequenceAutoAttemptKey,sequenceAutoAttempt);
  sequenceWorking=true;sequenceNotice='';renderSequence();
  try{
   chooseDate(e.date);
   let n=await prepareDirect(e.subject,e.topic,l);
   let left=generationNeed(e.subject,e.topic,l);
   sequenceNotice=n+' questões recebidas'+(left?' · ainda faltam '+left+'. Continue neste mesmo assunto.':'. Bloco pronto para estudar.');
  }catch(err){
   sequenceNotice=(err?.message||'Não foi possível preparar as questões.')+' O assunto permanece pendente e as questões já salvas foram preservadas.';
  }finally{sequenceWorking=false;refresh();renderSequence()}
 }
 const sequenceFinish=finishAgendaStudy;
 finishAgendaStudy=function(){let e=scheduled,rev=!!reviewRun,completed=e&&!rev&&actualRemaining(e)===0;let r=sequenceFinish();if($('seqAuto').checked&&(completed||rev)){sequenceNotice='';go('generation')}return r};
 const sequenceBaseStart=startAgendaStudy;
 async function openSequenceStudy(partial=false){
  await simpleDBReady;
  let q=sequenceSnapshot(),e=q.entry;
  if(!e||q.mode!=='study'){sequenceNotice=sequenceRejectText();return renderSequence()}
  let a=sequenceInfo(e);
  if(e.date!==todayKey()){chooseDate(e.date);go('agenda');showAgendaMessage('A sessão está programada para '+labelDate(e.date)+'.');return}
  if(a.need&&!partial){go('generation');return}
  if(!a.available){go('generation');return}
  if(e.done&&requiresWork(e)){e.done=false;e.external=false;persistAgenda()}
  chooseDate(e.date);return sequenceBaseStart(e)
 }
 startAgendaStudy=async function(e){
  if(!e)return;
  await simpleDBReady;
  if(e.archived||e.cancelled||!requiresWork(e))return sequenceBaseStart(e);
  if(!sequenceAllows(e.subject,e.topic,taskLevel(e))){sequenceNotice=sequenceRejectText();go('generation');return}
  if(e.date!==todayKey())return sequenceBaseStart(e);
  if(sequenceInfo(e).need){sequenceNotice='';go('generation');return}
  return openSequenceStudy(false)
 };
 // All former automatic preparation actions select exactly the same current block.
 const openSequence=()=>{sequenceNotice='';go('generation')};
 $('generateToday').onclick=openSequence;$('aiLoadMonth').onclick=openSequence;
 $('generateDirect').onclick=async()=>{if(!sequenceAllows(aiS.value,aiT.value,aiL.value)){ $('aiStatus').textContent=sequenceRejectText();return }go('generation');await generateSequence()};
 // Prevent requests for later topics through the legacy prompt export.
 auditNextPackage=async function(){let q=sequenceSnapshot(),e=q.entry;if(!e||q.mode!=='study')throw Error(sequenceRejectText());return auditPackageGroup(e.subject,e.topic,taskLevel(e))};
 // The bulk archive importer is intentionally preserved: receiving files does not generate
 // questions or mark an agenda task complete.
 renderReadiness=function(){
  let q=sequenceSnapshot(),out=$('aiReadyRows');out.replaceChildren();
  $('aiReadySummary').textContent=q.entry?'Próximo bloco obrigatório: '+q.entry.subject+' · '+q.entry.topic+' · '+taskLevel(q.entry):q.rows.length?'Todos os blocos programados foram concluídos.':'Gere a agenda para iniciar a sequência.';
  if(q.entry){let box=document.createElement('div');box.className='ai-ready-row';box.innerHTML='<b>'+esc(q.entry.topic)+'</b><span>'+esc(q.entry.subject+' · '+taskLevel(q.entry))+'</span><p class="ai-state">'+esc(q.mode==='study'?readiness(q.entry.subject,q.entry.topic,taskLevel(q.entry)).remaining+' questões ainda não respondidas':q.reason||'Pré-requisito pendente')+'</p>';out.append(box)}
 };
 const sequenceSummary=drawAgendaSummary;
 drawAgendaSummary=function(){let result=sequenceSummary();if(answeringFast)return result;let b=$('home').querySelector('.hero button');if(b){b.textContent='✦ Continuar minha sequência';b.onclick=openSequence;b.removeAttribute('data-go')}return result};
 const sequenceRefresh=refresh;
 refresh=function(){let r=sequenceRefresh();if(!answeringFast&&$('generation').classList.contains('active'))renderSequence();return r};
 const sequenceGo=go;
 go=function(k){let r=sequenceGo(k);if(k==='generation')renderSequence();return r};
 simpleDBReady.then(()=>{sequenceDBLoaded=true;reconcileSequenceCompletions();renderSequence()});
 reconcileSequenceCompletions();
}

simpleDBReady.then(()=>refresh());

syncAiScope();

refresh();drawAgendaSummary();
// No automatic remote generation at startup.
})();
