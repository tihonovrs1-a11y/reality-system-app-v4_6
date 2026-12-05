/* 🎯 Путь к первой монете — сезон фокуса поверх Reality System.
   Данные: state.path (входят в сохранение, экспорт и Gist-синхронизацию).
   Что делает: фазы 90 дней с одной цифрой, «минимум дня» и серия, лимит времени на разработку приложения,
   закрепление двух подходов под контент, парковка идей, недельная панель, XP только за результат,
   награды-замки по цифрам фаз, шаблон Конституции Компаса, напоминания в Telegram-расписание. */
(function(){
'use strict';
var DAY=864e5, GROUP='🎯 Путь к первой монете', SHORT_Q='q_reels_prod';
var FUNNEL=['q_reels_script','q_reels_voice','q_reels_prod','q_big_script','q_big_prod','q_live','qp_big_publish','qp_action','qp_week'];
var XP_NEW={q_reels_script:5,q_reels_voice:5,q_reels_prod:40,q_big_script:10,q_big_prod:20};
var NEWQ=[
 {id:'qp_big_publish',name:'Большое видео опубликовано на канале',hook:'Открыть YouTube Studio и загрузить файл',xp:80,attr:'PRO',skill:'YouTube',sub:['Загрузить и оформить видео','Опубликовать','Анонс в Telegram и нарезка в Shorts']},
 {id:'qp_action',name:'Действие по воронке (ответ, ссылка, запись)',hook:'Ответить одному человеку или оставить одну ссылку на приложение',xp:15,attr:'CHA',skill:'Подача и харизма',sub:[]},
 {id:'qp_week',name:'Недельная панель (суббота)',hook:'Открыть «Путь» и вписать четыре числа',xp:20,attr:'INT',skill:'Стратегия и фокус',sub:[]},
 {id:'qp_dev',name:'Работа над приложением (по лимиту)',hook:'Записать идею вместо правки',xp:0,attr:'INT',skill:'Стратегия и фокус',sub:[]}
];
var DEF_PH=[
 {n:1,name:'Фундамент',from:1,to:14,kind:'shorts',label:'Shorts опубликовано',target:10},
 {n:2,name:'Охват',from:15,to:45,kind:'days',label:'Дней минимума',target:25},
 {n:3,name:'Люди',from:46,to:75,kind:'tg',label:'Людей в Telegram',target:300},
 {n:4,name:'Оффер',from:76,to:90,kind:'sales',label:'Первые продажи',target:1}
];
var TPL={
 principles:[
  {t:'Сначала производство, потом потребление',why:'Пока не выпущен Short: ни чатов, ни правок приложения, ни статистики.'},
  {t:'Польза раньше продажи',why:'Доверие и сообщество строятся бесплатной пользой. Продаю только тем, кто уже со мной.'},
  {t:'Минимум дня важнее героизма',why:'Серия держится на маленьком обязательном, а не на редких рывках.'}],
 redlines:[
  {t:'Не добавляю новые функции в приложение, пока не опубликован сегодняшний Short'},
  {t:'Не меняю тему канала раньше чем через 30 дней'},
  {t:'Не продаю холодной аудитории: оффер только своим, из Telegram'}],
 rules:[
  {situation:'Хочется поправить или добавить функцию в приложении',action:'Записываю идею в «Парковку идей» и возвращаюсь к сценарию'},
  {situation:'Нет вдохновения',action:'Делаю минимум: один Short и одно действие по воронке'},
  {situation:'Тянет проверить статистику и чаты до публикации',action:'Сначала публикую Short, цифры смотрю один раз в день'},
  {situation:'Хочется сменить нишу, формат или цену',action:'Записываю в Журнал решений с прогнозом и жду срок сверки'}],
 bestSelf:['Выспался(лась)','Поел(а) нормально','Телефон убран, вокруг тишина','Знаю, какой Short делаю сегодня','Два подхода под контент закреплены']
};

function p2(n){return n<10?'0'+n:''+n}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function iso(d){d=d||new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function parse(s){var a=String(s).split('-').map(Number);return new Date(a[0],a[1]-1,a[2])}
function addD(s,n){var d=parse(s);d.setDate(d.getDate()+n);return iso(d)}
function diffD(a,b){var A=parse(a),B=parse(b);return Math.round((Date.UTC(B.getFullYear(),B.getMonth(),B.getDate())-Date.UTC(A.getFullYear(),A.getMonth(),A.getDate()))/DAY)}
function monday(s){var d=s?parse(s):new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));return iso(d)}
function toM(s){var m=/^(\d{1,2}):(\d{2})$/.exec(s||'');return m?(+m[1])*60+(+m[2]):0}
function hhmm(n){n=Math.round(n);return p2(Math.floor(n/60)%24)+':'+p2(n%60)}
function fmt(m){m=Math.round(m||0);return m>=60?Math.floor(m/60)+' ч '+(m%60?m%60+' мин':''):m+' мин'}
function num(v){v=parseFloat(String(v).replace(',','.'));return isFinite(v)&&v>=0?v:0}
function uid(p){return(p||'x')+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function toast(m,c){try{showToast(m,c)}catch(e){}}
function persistSoft(){try{persist()}catch(e){}}

/* ---------- данные ---------- */
function P(){
 var p=state.path;if(!p||typeof p!=='object')p=state.path={};
 p.v=1;if(!p.days||typeof p.days!=='object')p.days={};if(!p.weeks||typeof p.weeks!=='object')p.weeks={};
 if(!Array.isArray(p.ideas))p.ideas=[];
 if(!Array.isArray(p.phases)||p.phases.length!==4)p.phases=JSON.parse(JSON.stringify(DEF_PH));
 if(p.devLimit==null)p.devLimit=30;
 if(!p.lockT1)p.lockT1='09:00';
 if(p.autoLock==null)p.autoLock=true;
 if(p.tg==null)p.tg=true;
 if(!p.gates||typeof p.gates!=='object')p.gates={};
 if(!Array.isArray(p.stale))p.stale=[];
 return p}
function getD(d){return P().days[d]||{}}
function D(d){var p=P();return p.days[d]||(p.days[d]={})}
function dayNum(){var p=P();return p.start?diffD(p.start,iso())+1:0}
function phaseOf(n){var ph=P().phases;for(var i=0;i<ph.length;i++)if(n>=ph[i].from&&n<=ph[i].to)return ph[i];return n<1?ph[0]:ph[ph.length-1]}
function sales(){var t=0,w=P().weeks;Object.keys(w).forEach(function(k){t+=+w[k].sales||0});return t}
function metric(ph){
 var p=P(),v=0,k=ph.kind;
 if(k==='shorts'||k==='days'){
  var a=addD(p.start||iso(),ph.from-1),b=addD(p.start||iso(),ph.to-1);
  Object.keys(p.days).forEach(function(d){if(d<a||d>b)return;var r=p.days[d];if(k==='shorts'?r.short:(r.short&&r.action))v++})}
 else if(k==='tg'){Object.keys(p.weeks).sort().forEach(function(w){var x=p.weeks[w];if(x.tg!==undefined&&x.tg!==''&&x.tg!==null)v=+x.tg})}
 else if(k==='sales')v=sales();
 return v}
function phaseDone(ph){return metric(ph)>=ph.target}
function isMin(d){var r=getD(d);return !!(r.short&&r.action)}
function streak(){var d=iso(),n=0;if(!isMin(d))d=addD(d,-1);while(isMin(d)&&n<2000){n++;d=addD(d,-1)}return n}
function api(){return window.rsPathApi||null}

/* ---------- автоотметки из миссий ---------- */
function isStale(id){return P().stale.indexOf(id)>=0}
function sync(){
 var p=P();if(!p.on)return false;
 var t=iso(),cd=state.completedToday||[],ch=false;
 if(!p.snap||p.snap.d!==t){p.stale=(p.snap?p.snap.ids:cd).slice();ch=true}
 p.stale=p.stale.filter(function(id){return cd.indexOf(id)>=0});
 p.snap={d:t,ids:cd.slice()};
 function has(id){return cd.indexOf(id)>=0&&!isStale(id)}
 var r=getD(t);
 if(has(SHORT_Q)&&!r.short){D(t).short=true;ch=true}
 if(has('qp_action')&&!r.action){D(t).action=true;ch=true}
 if(has('qp_big_publish')&&!r.long){D(t).long=true;ch=true}
 if(pay())ch=true;
 if(ch)persistSoft();
 return ch}
function pay(){
 var t=iso(),r=getD(t);if(!(r.short&&r.action)||r.paid)return false;
 D(t).paid=1;
 var s=streak(),xp=15+Math.min(s,14)*2,MS={7:50,14:100,30:300,60:600,90:1000},note='';
 if(MS[s]){xp+=MS[s];note=' · веха серии!'}
 try{var old=getLevel();applyDelta('INT','Стратегия и фокус',xp);checkLevelUp(old)}catch(e){}
 try{logChronicle('🎯 Минимум дня выполнен · серия '+s+' дн. · +'+xp+' XP')}catch(e){}
 toast('🎯 Минимум дня выполнен: +'+xp+' XP · серия '+s+' дн.'+note,'var(--accent-gold)');
 try{saveState()}catch(e){}
 return true}

/* ---------- время: разработка и «в сторону» ---------- */
function devToday(){var r=getD(iso()),m=+r.dev||0,run=P().devRun;if(run&&run.d===iso())m+=Math.min(240,(Date.now()-run.s)/60000);return Math.round(m*10)/10}
function devWeek(){var p=P(),a=monday(),t=0;Object.keys(p.days).forEach(function(d){if(d>=a)t+=+p.days[d].dev||0});var run=p.devRun;if(run&&run.d>=a)t+=Math.min(240,(Date.now()-run.s)/60000);return Math.round(t)}
function devStop(silent){
 var p=P(),run=p.devRun;if(!run)return;
 var el=Math.min(240,Math.max(0,(Date.now()-run.s)/60000)),d=D(run.d);
 d.dev=Math.round(((+d.dev||0)+el)*10)/10;p.devRun=null;persistSoft();
 if(!silent)toast('🛠 Разработка остановлена: сегодня '+Math.round(devToday())+' из '+p.devLimit+' мин','#94a3b8')}
function devStart(force){
 var p=P();if(p.devRun)return;
 if(devToday()>=p.devLimit){modal('<h3>🛑 Лимит исчерпан</h3><p>На сегодня '+p.devLimit+' мин на приложение уже потрачено. Идею запиши в парковку и вернись к контенту.</p>',[{t:'💡 В парковку идей',c:'gold',fn:quickIdea},{t:'Ок'}]);return}
 if(!force&&!getD(iso()).short){
  modal('<h3>🚫 Красная линия</h3><p>Сегодняшний Short ещё не опубликован. По правилам сезона приложение до него не трогаем.</p><p>Запиши идею, она никуда не денется.</p>',
   [{t:'💡 Записать идею',c:'gold',fn:quickIdea},{t:'Всё равно начать (нарушение)',c:'red',fn:function(){var d=D(iso());d.viol=(d.viol||0)+1;devStart(true)}},{t:'Вернуться к Short'}]);return}
 p.devRun={d:iso(),s:Date.now()};persistSoft();
 toast('🛠 Таймер разработки запущен. Лимит на сегодня: '+p.devLimit+' мин','var(--accent-gold)');refresh()}
function toggleDev(){if(P().devRun){devStop();refresh()}else devStart()}
function weekTime(){
 var a=api();if(!a)return null;var r;try{r=a.tbt(monday(),null)}catch(e){return null}
 var by={};(state.quests||[]).forEach(function(q){by[q.name]=q.id});
 var f=0,dv=0,ot=0;
 r.list.forEach(function(x){var id=by[x.name];if(id&&FUNNEL.indexOf(id)>=0)f+=x.min;else if(id==='qp_dev')dv+=x.min;else ot+=x.min});
 ot+=r.none||0;return{f:f,dev:dv,other:ot,total:r.total}}

/* ---------- парковка идей ---------- */
function quickIdea(){
 form('💡 Идея в парковку',[{k:'t',l:'Что хочется сделать? (делать будешь после первого дохода)',v:''}],function(v){
  var t=String(v.t||'').trim();if(!t)return;P().ideas.unshift({id:uid('i'),t:t.slice(0,300),d:iso()});persistSoft();toast('💡 Записано. Возвращайся к сценарию.','var(--accent-green)');refresh()},'Записать')}

/* ---------- закрепление подходов под контент ---------- */
function lockNow(auto){
 var a=api();if(!a)return 0;
 var w=a.W(),h=w.rh,t=iso(),L=w.len||15,B=w.brk||5,log=(w.log&&w.log[t])||[],now=new Date().getHours()*60+new Date().getMinutes();
 if(log.length>=2)return 0;
 var have=h.slots.filter(function(x){return x.lock}).map(function(x){return x.t});
 if(have.length>=2)return 0;
 var q1=(state.completedToday||[]).indexOf('q_reels_script')>=0?'q_reels_voice':'q_reels_script',q2='q_reels_prod';
 var t1=toM(P().lockT1);if(t1<now)t1=Math.ceil((now+3)/5)*5;
 var need=2-have.length,made=0,plan=[[q1,t1],[q2,t1+L+2*B]];
 plan.forEach(function(x){
  if(made>=need)return;
  var m=x[1],g=0;
  while(g++<12&&have.some(function(o){return Math.abs(o-m)<L+B}))m+=5;
  if(m+L>1430)return;
  var qq=(state.quests||[]).filter(function(q){return q.id===x[0]})[0],rec={id:a.sid(),t:m,lock:1};
  if(qq)rec.task={q:qq.id,qn:qq.name};
  h.slots.push(rec);have.push(m);made++});
 if(made){persistSoft();try{a.rhr(true)}catch(e){}try{render()}catch(e){}
  if(!auto)toast('🔒 Закреплено подходов под контент: '+made,'#10b981')}
 return made}
function autoLockTick(){
 var p=P();if(!p.on||!p.autoLock||p.lockDay===iso())return;
 if(!api())return;
 p.lockDay=iso();var n=lockNow(true);persistSoft();
 if(n)toast('🔒 Два подхода под контент закреплены. Сначала производство.','#10b981')}

/* ---------- Конституция Компаса ---------- */
function seedConstitution(){
 var c=state.compass;
 if(!c||typeof c!=='object')c=state.compass={v:1,settings:{_u:0,hourRate:0,currency:'₽',setMinutes:0,tgReminders:true},constitution:{_u:0,principles:[],redlines:[],rules:[],bestSelf:[],reviewedAt:'',nextReview:'',reviewDays:30,history:[]},decisions:[],lessons:[],spends:[],people:[],recap:{generated:{}}};
 if(!c.constitution||typeof c.constitution!=='object')c.constitution={_u:0,principles:[],redlines:[],rules:[],bestSelf:[],reviewedAt:'',nextReview:'',reviewDays:30,history:[]};
 var k=c.constitution;['principles','redlines','rules','bestSelf','history'].forEach(function(f){if(!Array.isArray(k[f]))k[f]=[]});
 var added=0,today=iso();
 function has(arr,key,text){return arr.some(function(r){return String(r[key]||'').toLowerCase()===text.toLowerCase()})}
 TPL.principles.forEach(function(r){if(!has(k.principles,'t',r.t)){k.principles.push({id:uid('p'),created:today,t:r.t,why:r.why});added++}});
 TPL.redlines.forEach(function(r){if(!has(k.redlines,'t',r.t)){k.redlines.push({id:uid('l'),created:today,t:r.t});added++}});
 TPL.rules.forEach(function(r){if(!has(k.rules,'situation',r.situation)){k.rules.push({id:uid('r'),created:today,situation:r.situation,action:r.action});added++}});
 TPL.bestSelf.forEach(function(t){if(!has(k.bestSelf,'t',t)){k.bestSelf.push({id:uid('b'),created:today,t:t});added++}});
 if(added){k._u=Date.now();if(!k.nextReview)k.nextReview=addD(today,k.reviewDays||30)}
 return added}

/* ---------- XP: только за результат ---------- */
function rebalance(){
 var p=P();p.xpBackup=p.xpBackup||{};
 (state.quests||[]).forEach(function(q){if(XP_NEW[q.id]!=null){if(p.xpBackup[q.id]==null)p.xpBackup[q.id]=q.xp;q.xp=XP_NEW[q.id]}});
 p.xpMode='result'}
function restoreXp(){
 var p=P(),b=p.xpBackup||{};
 (state.quests||[]).forEach(function(q){if(b[q.id]!=null)q.xp=b[q.id]});
 p.xpMode='old'}
function seedQuests(){
 var n=0;
 NEWQ.forEach(function(d){
  if((state.quests||[]).some(function(q){return q.id===d.id}))return;
  var q={id:d.id,group:GROUP,name:d.name,hook:d.hook,xp:d.xp,attr:d.attr,skill:d.skill,subtasks:d.sub.length?makeSubtasks(d.sub):[]};
  state.quests.push(q);n++});
 return n}

/* ---------- награды-замки ---------- */
function defaultGates(){
 var p=P();
 (state.rewards||[]).forEach(function(r){
  if(p.gates[r.id]!=null)return;
  var n=String(r.name||'').toLowerCase();
  if(/нячанг/.test(n))p.gates[r.id]=1;
  else if(/фукуок/.test(n))p.gates[r.id]=2;
  else if(/дананг|отел/.test(n))p.gates[r.id]=3;
  else if(/osmo|dji/.test(n))p.gates[r.id]=2})}
window.rsPathGate=function(id){
 var p=P();if(!p.on)return true;
 var g=+p.gates[id]||0;if(!g)return true;
 if(p.saleUnlock!==false&&sales()>=1)return true;
 var ph=p.phases.filter(function(x){return x.n===g})[0];if(!ph||phaseDone(ph))return true;
 var r=(state.rewards||[]).filter(function(x){return x.id===id})[0];
 toast('🔒 «'+(r?r.name:'Награда')+'» откроется после цели Фазы '+g+': '+ph.label+' '+metric(ph)+'/'+ph.target+' (или после первой продажи)','var(--accent-gold)');
 return false};

/* ---------- Telegram-расписание ---------- */
window.rsPathTg=function(now){
 var p=P();if(!p.on||!p.tg)return[];
 var d=iso(),base=parse(d).getTime(),out=[],r=getD(d);
 function add(id,h,m,text){var at=base+h*3600000+m*60000;if(at>now-60000)out.push({kind:'path',id:'path_'+id+'_'+d,at:at,text:text})}
 if(!r.short)add('mrn',8,50,'🎯 Путь: сегодня сначала производство. Два подхода под контент закреплены, Short до любых чатов и правок.');
 if(!(r.short&&r.action))add('eve',21,0,'🎯 Путь: минимум дня ещё не закрыт (Short '+(r.short?'✓':'✗')+', действие '+(r.action?'✓':'✗')+'). Сделай минимум и отметь день, это две минуты.');
 else if(!r.eve)add('eve2',21,0,'🌙 Путь: минимум выполнен. Две минуты на вечернюю отметку.');
 if(new Date().getDay()===6&&!(p.weeks[monday()]||{}).at)add('wk',18,0,'📊 Суббота: недельная панель. Четыре числа и одно изменение на следующую неделю.');
 return out};

/* ---------- модальные окна ---------- */
function modal(html,btns){
 var ov=document.createElement('div');ov.className='rp-ov';
 ov.innerHTML='<div class="rp-md">'+html+'<div class="rp-btns">'+btns.map(function(b,i){return'<button class="rp-btn '+(b.c||'')+'" data-i="'+i+'">'+E(b.t)+'</button>'}).join('')+'</div></div>';
 document.body.appendChild(ov);
 ov.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('button[data-i]');
  if(b){var f=btns[+b.getAttribute('data-i')].fn;if(f)f(ov);ov.remove()}
  else if(e.target===ov)ov.remove()});
 return ov}
function form(title,fields,onOk,okLabel){
 var h='<h3>'+E(title)+'</h3>'+fields.map(function(f){return'<div style="margin-bottom:8px"><label class="rp-mut" style="display:block;margin-bottom:3px">'+E(f.l)+'</label><input class="rp-in" data-k="'+f.k+'" type="'+(f.t||'text')+'" value="'+E(f.v)+'"></div>'}).join('');
 return modal(h,[{t:okLabel||'Сохранить',c:'pri',fn:function(ov){var v={};[].forEach.call(ov.querySelectorAll('[data-k]'),function(i){v[i.getAttribute('data-k')]=i.value});onOk(v)}},{t:'Отмена'}])}

/* ---------- запуск сезона ---------- */
function startSeason(){
 modal('<h3>🚀 Запустить сезон «Путь к первой монете»</h3><p>Что произойдёт:\n• старт 90 дней с сегодняшней даты, четыре фазы с одной цифрой на каждую;\n• добавятся миссии воронки (группа «'+GROUP+'»);\n• XP пересчитается под результат: опубликованный Short 40, большое видео 80, подготовка 5–20, работа над приложением 0 (прежние значения можно вернуть);\n• в Конституцию Компаса добавятся красные линии, правила «если → то» и чек-лист лучшей формы;\n• два подхода под контент будут закрепляться каждое утро (🔒);\n• крупные награды откроются по цифрам фаз.</p>',
  [{t:'Запустить',c:'gold',fn:function(){
    var p=P();p.on=true;p.start=iso();p.snap=null;p.lockDay='';
    seedQuests();rebalance();var n=seedConstitution();defaultGates();
    sync();persistSoft();
    try{logChronicle('🎯 Старт сезона «Путь к первой монете»')}catch(e){}
    toast('🎯 Сезон запущен. Конституция: добавлено пунктов '+n,'var(--accent-gold)');
    try{saveState()}catch(e){}
    autoLockTick();refresh();bar()}},{t:'Позже'}])}

/* ---------- интерфейс ---------- */
var box=null,barEl=null,isOpenV=false,pushed=false;
function open(){
 if(isOpenV){return}
 box=document.getElementById('rsPath');
 if(!box){box=document.createElement('div');box.id='rsPath';document.body.appendChild(box);box.addEventListener('click',onClick);box.addEventListener('change',onChange)}
 box.classList.add('on');isOpenV=true;document.documentElement.classList.add('rs-path-open');
 draw();
 if(location.hash!=='#path'){try{history.pushState({rsPath:1},'','#path');pushed=true}catch(e){}}}
function close(){
 if(!isOpenV)return;
 box.classList.remove('on');isOpenV=false;document.documentElement.classList.remove('rs-path-open');
 if(location.hash==='#path'){if(pushed){pushed=false;try{history.back()}catch(e){}}else{try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}}}
function refresh(){if(isOpenV)draw();bar()}
function focusedIn(){var a=document.activeElement;return box&&a&&box.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)}

function bar(){
 if(!barEl)return;var p=P();
 if(!p.on){barEl.classList.remove('on');barEl.innerHTML='';return}
 var n=dayNum(),ph=phaseOf(n),r=getD(iso()),run=!!p.devRun,sat=new Date().getDay()===6&&!(p.weeks[monday()]||{}).at;
 barEl.classList.add('on');
 barEl.innerHTML='<span>🎯 <b>Ф'+ph.n+'</b> '+E(ph.name)+' · день '+Math.max(1,n)+'/90</span><span>🔥 <b>'+streak()+'</b></span>'
  +'<span class="'+(r.short?'rp-ok':'rp-no')+'">Short '+(r.short?'✓':'✗')+'</span><span class="'+(r.action?'rp-ok':'rp-no')+'">Действие '+(r.action?'✓':'✗')+'</span>'
  +'<span class="'+(devToday()>=p.devLimit?'rp-no':'rp-dim')+'">🛠 '+Math.round(devToday())+'/'+p.devLimit+' мин'+(run?' ▶':'')+'</span>'
  +(sat?'<span class="rp-no">📊 панель недели</span>':'')+'<span class="rp-go">Открыть ›</span>'}

function btn(a,t,cls,extra){return'<button class="rp-btn '+(cls||'')+'" data-a="'+a+'" '+(extra||'')+'>'+t+'</button>'}
function chk(a,on){return'<button class="rp-chk'+(on?' on':'')+'" data-a="'+a+'">'+(on?'✓':'')+'</button>'}

function draw(){
 if(!box)return;var p=P(),h='';
 h+='<div class="rp-wrap"><div class="rp-top"><h2>🎯 Путь к первой монете</h2><button class="rp-x" data-a="close">✕ Закрыть</button></div>';
 if(!p.on){
  h+='<div class="rp-card"><h3>Сезон ещё не запущен</h3><p class="rp-mut" style="line-height:1.6">Одна цель на 90 дней: воронка Shorts → приложение → YouTube → Telegram → первая продажа. Четыре фазы, одна цифра на фазу. Ежедневный минимум, который не рвёт серию в плохой день. Жёсткий лимит времени на разработку приложения. Два подхода под контент закреплены каждое утро. XP только за результат.</p><div class="rp-btns">'+btn('start','🚀 Запустить сезон','gold')+'</div></div></div>';
  box.innerHTML=h;return}
 var n=dayNum(),ph=phaseOf(n),m=metric(ph),pc=Math.min(100,Math.round(m/Math.max(1,ph.target)*100)),r=getD(iso()),s=streak();
 /* герой */
 h+='<div class="rp-card"><h3>Фаза '+ph.n+' · '+E(ph.name)+'<small>день '+Math.max(1,n)+' из 90'+(n>90?' (сезон завершён, фаза 4 продолжается)':'')+'</small></h3>'
  +'<div class="rp-big">'+m+' <span class="rp-mut" style="font-size:14px;font-weight:400">/ '+ph.target+' · '+E(ph.label)+'</span></div>'
  +'<div class="rp-bar'+(pc>=100?' ok':'')+'"><i style="width:'+pc+'%"></i></div>'
  +'<div class="rp-mut">Одна цифра фазы. Всё, что её не двигает, подождёт. Серия минимума: <b>'+s+'</b> дн.</div></div>';
 /* минимум */
 h+='<div class="rp-card"><h3>✅ Минимум дня<small>'+(isMin(iso())?'засчитан':'ещё не засчитан')+'</small></h3>'
  +'<div class="rp-row">'+chk('tShort',r.short)+'<div class="t">1 Short опубликован<small>Отметится сам, когда закроешь миссию «Reels: Съёмка, монтаж и публикация»</small></div></div>'
  +'<div class="rp-row">'+chk('tAct',r.action)+'<div class="t">1 действие по приложению или каналу<small>Ответ человеку, ссылка, пост в Telegram. Отметится от миссии «Действие по воронке»</small></div></div>'
  +'<div class="rp-row"><div class="t">🌙 Вечерняя отметка (2 минуты)<small>'+(r.eve?(r.eve==='y'?'Сделал(а)':'Не получилось')+(r.note?': '+E(r.note):''):'Минимум выполнен или нет, и одна строка почему')+'</small></div>'
  +btn('eveY','✓ Сделал(а)',r.eve==='y'?'pri':'')+btn('eveN','✗ Нет',r.eve==='n'?'pri':'')+'</div>'
  +'<div class="rp-mut" style="margin-top:6px">Минимум закрыт — день засчитан, даже если остальное не вышло. За день XP растёт вместе с серией; вехи серии 7 / 14 / 30 / 60 / 90 дают бонус.</div></div>';
 /* фокус */
 var run=!!p.devRun,dt=devToday(),dpc=Math.min(100,Math.round(dt/Math.max(1,p.devLimit)*100)),wt=weekTime(),dw=devWeek();
 h+='<div class="rp-card"><h3>🛡 Защита фокуса</h3>'
  +'<div class="rp-row"><div class="t">🔒 Два подхода под контент<small>'+(p.autoLock?'Закрепляются сами каждое утро с '+E(p.lockT1):'Автозакрепление выключено')+'. Производство раньше сообщений и правок.</small></div>'+btn('lock','Закрепить сейчас')+'</div>'
  +'<div class="rp-row"><div class="t">🛠 Приложение: '+Math.round(dt)+' из '+p.devLimit+' мин сегодня<small>За неделю: '+fmt(dw)+'. Без опубликованного Short таймер не стартует без нарушения.</small><div class="rp-bar'+(dpc>=100?' warn':'')+'"><i style="width:'+dpc+'%"></i></div></div>'+btn('dev',run?'⏹ Стоп':'▶ Старт',run?'red':'')+'</div>'
  +'<div class="rp-row"><div class="t">💡 Парковка идей: '+p.ideas.length+'<small>Хочется поправить приложение? Записал и вернулся к сценарию.</small></div>'+btn('idea','＋ Идея','gold')+'</div>'
  +p.ideas.slice(0,8).map(function(i){return'<div class="rp-idea"><span>'+E(i.t)+' <small class="rp-mut">'+E(i.d.slice(5))+'</small></span><button data-a="ideaDel" data-id="'+E(i.id)+'" title="Удалить">✕</button></div>'}).join('')
  +(wt?'<div class="rp-mut" style="margin-top:8px">Время за неделю по подходам: воронка '+fmt(wt.f)+' · приложение '+fmt(wt.dev)+' · в сторону '+fmt(wt.other)+'</div>':'')
  +'</div>';
 /* неделя */
 var wk=monday(),wx=p.weeks[wk]||{},shortsWk=0,minWk=0,longWk=0,viol=0;
 for(var i=0;i<7;i++){var dd=getD(addD(wk,i));if(dd.short)shortsWk++;if(dd.short&&dd.action)minWk++;if(dd.long)longWk++;viol+=dd.viol||0}
 h+='<div class="rp-card"><h3>📊 Панель недели<small>с '+wk.slice(5)+'</small></h3>'
  +'<div class="rp-mut" style="margin-bottom:8px">Shorts: <b>'+shortsWk+'</b> · дней минимума: <b>'+minWk+'</b> · больших видео: <b>'+longWk+'</b> · нарушений красной линии: <b>'+viol+'</b></div>'
  +'<div class="rp-grid"><div><label>Переходов в приложение</label><input class="rp-in" data-w="visits" inputmode="decimal" value="'+E(wx.visits==null?'':wx.visits)+'"></div>'
  +'<div><label>Людей в Telegram (всего)</label><input class="rp-in" data-w="tg" inputmode="decimal" value="'+E(wx.tg==null?'':wx.tg)+'"></div>'
  +'<div><label>Вернулись на 7-й день</label><input class="rp-in" data-w="ret" inputmode="decimal" value="'+E(wx.ret==null?'':wx.ret)+'"></div>'
  +'<div><label>Продаж за неделю</label><input class="rp-in" data-w="sales" inputmode="decimal" value="'+E(wx.sales==null?'':wx.sales)+'"></div></div>'
  +'<div style="margin-top:8px"><label class="rp-mut" style="display:block;margin-bottom:3px">Одно изменение на следующую неделю</label><input class="rp-in" data-w="change" value="'+E(wx.change||'')+'"></div>'
  +'<div class="rp-btns">'+btn('weekSave',wx.at?'Обновить панель':'Сохранить панель','pri')+'</div>'
  +weeksTable()+'</div>';
 /* фазы и награды */
 h+='<div class="rp-card"><h3>🗺 Фазы сезона</h3>'+p.phases.map(function(x){var mv=metric(x),dn=mv>=x.target,cur=x.n===ph.n;
   return'<div class="rp-ph'+(dn?' done':'')+(cur?' cur':'')+'"><div class="n">'+(dn?'✓':x.n)+'</div><div class="t"><b>'+E(x.name)+'</b> · дни '+x.from+'–'+x.to+'<small>'+E(x.label)+': '+mv+' / '+x.target+'</small></div>'+btn('phEdit','Цель','','data-n="'+x.n+'"')+'</div>'}).join('')
  +'<div class="rp-btns">'+btn('gates','🔒 Награды по фазам')+'</div></div>';
 /* правила */
 h+='<div class="rp-card"><h3>📜 Правила сезона</h3><div class="rp-mut" style="margin-bottom:6px">Красные линии, правила «если → то» и чек-лист лучшей формы лежат в Конституции Компаса и всплывают в режиме «Минута слабости».</div>'
  +'<div class="rp-btns">'+btn('seedCon','Добавить шаблон в Конституцию')+btn('openCon','Открыть Конституцию')+btn('openDec','⚖️ Записать развилку')+'</div></div>';
 /* настройки */
 h+='<div class="rp-card"><h3>⚙️ Настройки сезона</h3><div class="rp-btns">'
  +btn('setLimit','Лимит разработки: '+p.devLimit+' мин')+btn('setLock','Подходы с '+E(p.lockT1))
  +btn('autoLock',p.autoLock?'Автозамки: вкл':'Автозамки: выкл')+btn('tgToggle',p.tg?'Telegram: вкл':'Telegram: выкл')
  +btn('xp',p.xpMode==='old'?'XP: прежний (включить за результат)':'XP: за результат (вернуть прежний)')+btn('stop','Остановить сезон','red')+'</div></div>';
 h+='</div>';
 var top=box.scrollTop;box.innerHTML=h;box.scrollTop=top}

function weeksTable(){
 var p=P(),ks=Object.keys(p.weeks).sort().slice(-4).reverse();if(!ks.length)return'';
 return'<table class="rp-tbl" style="margin-top:10px"><tr><th>Неделя</th><th>Shorts</th><th>Мин.</th><th>Перех.</th><th>TG</th><th>7д</th><th>Прод.</th></tr>'+ks.map(function(k){
  var x=p.weeks[k],sh=0,mn=0;for(var i=0;i<7;i++){var dd=getD(addD(k,i));if(dd.short)sh++;if(dd.short&&dd.action)mn++}
  return'<tr><td>'+k.slice(5)+'</td><td>'+sh+'</td><td>'+mn+'</td><td>'+(x.visits||0)+'</td><td>'+(x.tg||0)+'</td><td>'+(x.ret||0)+'</td><td>'+(x.sales||0)+'</td></tr>'}).join('')+'</table>'}

function onChange(){}
function onClick(e){
 var b=e.target.closest&&e.target.closest('[data-a]');if(!b)return;
 var a=b.getAttribute('data-a'),p=P(),t=iso();
 switch(a){
  case'close':close();return;
  case'start':startSeason();return;
  case'tShort':D(t).short=!getD(t).short;if(getD(t).short)pay();persistSoft();break;
  case'tAct':D(t).action=!getD(t).action;if(getD(t).action)pay();persistSoft();break;
  case'eveY':case'eveN':
   form(a==='eveY'?'🌙 Вечерняя отметка: сделал(а)':'🌙 Вечерняя отметка: не получилось',[{k:'n',l:'Одна строка: что главное или что помешало',v:getD(t).note||''}],function(v){var d=D(t);d.eve=a==='eveY'?'y':'n';d.note=String(v.n||'').trim().slice(0,200);persistSoft();refresh()});return;
  case'dev':toggleDev();return;
  case'idea':quickIdea();return;
  case'ideaDel':p.ideas=p.ideas.filter(function(i){return i.id!==b.getAttribute('data-id')});persistSoft();break;
  case'lock':if(!api()){toast('Подходы дня ещё не загрузились','var(--accent-red)');return}
   var mk=lockNow(false);if(!mk)toast('Закреплять нечего: замки уже стоят или два подхода сделаны','#94a3b8');break;
  case'weekSave':saveWeek();return;
  case'phEdit':phEdit(+b.getAttribute('data-n'));return;
  case'gates':gatesUI();return;
  case'seedCon':var k=seedConstitution();persistSoft();toast(k?'📜 В Конституцию добавлено пунктов: '+k:'📜 Все пункты шаблона уже есть','var(--accent-green)');break;
  case'openCon':case'openDec':try{close();openCompass(a==='openCon'?'constitution':'decisions')}catch(er){}return;
  case'setLimit':form('Лимит на разработку приложения',[{k:'m',l:'Минут в день (5–180)',v:p.devLimit,t:'number'}],function(v){var m=Math.round(num(v.m));p.devLimit=Math.max(5,Math.min(180,m||30));persistSoft();refresh()});return;
  case'setLock':form('Когда начинать первый подход под контент',[{k:'t',l:'Время (ЧЧ:ММ)',v:p.lockT1}],function(v){if(/^\d{1,2}:\d{2}$/.test(v.t)){p.lockT1=hhmm(toM(v.t));persistSoft()}refresh()});return;
  case'autoLock':p.autoLock=!p.autoLock;persistSoft();break;
  case'tgToggle':p.tg=!p.tg;persistSoft();try{tgKick()}catch(er){}break;
  case'xp':if(p.xpMode==='old'){rebalance();toast('XP за результат включён','var(--accent-green)')}else{restoreXp();toast('Прежние значения XP возвращены','#94a3b8')}persistSoft();try{saveState()}catch(er){}break;
  case'stop':modal('<h3>Остановить сезон?</h3><p>Данные сохранятся, напоминания и замки отключатся. Запустить снова можно в любой момент, дата старта станет сегодняшней.</p>',[{t:'Остановить',c:'red',fn:function(){p.on=false;devStop(true);persistSoft();refresh()}},{t:'Отмена'}]);return;
 }
 refresh()}

function saveWeek(){
 var p=P(),w=monday(),x=p.weeks[w]=p.weeks[w]||{};
 [].forEach.call(box.querySelectorAll('[data-w]'),function(i){var k=i.getAttribute('data-w');x[k]=k==='change'?String(i.value||'').trim().slice(0,200):(i.value===''?'':num(i.value))});
 x.at=Date.now();persistSoft();
 toast('📊 Панель недели сохранена','var(--accent-green)');
 try{if(!isQuestDone('qp_week'))toggleQuest('qp_week')}catch(e){}
 refresh()}

function phEdit(n){
 var p=P(),ph=p.phases.filter(function(x){return x.n===n})[0];if(!ph)return;
 form('Фаза '+n+': цель',[{k:'t',l:ph.label+' (число)',v:ph.target,t:'number'}],function(v){var t=Math.round(num(v.t));if(t>0){ph.target=t;persistSoft()}refresh()})}
function gatesUI(){
 var p=P(),rw=state.rewards||[];if(!rw.length){toast('В Лавке пока нет наград','#94a3b8');return}
 var opts=['<option value="0">без замка</option>'].concat(p.phases.map(function(x){return'<option value="'+x.n+'">после цели Фазы '+x.n+' ('+E(x.name)+')</option>'}));
 var h='<h3>🔒 Награды по фазам</h3><p>Награда покупается за золото, но только когда цель выбранной фазы достигнута. Первая продажа снимает все замки.</p>'
  +rw.map(function(r){return'<div class="rp-row"><div class="t">'+E(r.emoji||'')+' '+E(r.name)+'</div><select class="rp-sel" data-r="'+E(r.id)+'">'+opts.join('').replace('value="'+(+p.gates[r.id]||0)+'"','value="'+(+p.gates[r.id]||0)+'" selected')+'</select></div>'}).join('');
 modal(h,[{t:'Сохранить',c:'pri',fn:function(ov){[].forEach.call(ov.querySelectorAll('select[data-r]'),function(s){var v=+s.value;if(v)p.gates[s.getAttribute('data-r')]=v;else delete p.gates[s.getAttribute('data-r')]});persistSoft();refresh()}},{t:'Отмена'}])}

/* ---------- запуск ---------- */
function init(){
 var hud=document.getElementById('hud'),hr=document.querySelector('.hud-right');
 if(hud){barEl=document.createElement('div');barEl.id='rsPathBar';hud.insertAdjacentElement('afterend',barEl);barEl.addEventListener('click',open)}
 if(hr)hr.insertAdjacentHTML('afterbegin','<button class="btn" id="rsPathBtn" title="Путь к первой монете: фазы, минимум дня, лимит разработки">🎯 Путь</button>');
 var pb=document.getElementById('rsPathBtn');if(pb)pb.addEventListener('click',open);
 addEventListener('keydown',function(e){if(e.key==='Escape'&&isOpenV&&!document.querySelector('.rp-ov')){e.stopPropagation();close()}},true);
 addEventListener('hashchange',function(){if(location.hash==='#path'&&!isOpenV)open();else if(location.hash!=='#path'&&isOpenV){pushed=false;box.classList.remove('on');isOpenV=false;document.documentElement.classList.remove('rs-path-open')}});
 try{CMDS.push(['🎯 Путь к первой монете','',open],['🛠 Разработка приложения: старт/стоп','',toggleDev],['💡 Идея в парковку','',quickIdea])}catch(e){}
 var sv=window.saveState;
 if(typeof sv==='function'&&!sv.__rsp){var w=function(){var r=sv.apply(this,arguments);try{sync();bar();if(isOpenV&&!focusedIn())draw()}catch(e){}return r};w.__rsp=1;window.saveState=w}
 function tick(){
  try{
   var p=P();if(!p.on){bar();return}
   sync();autoLockTick();
   if(p.devRun&&devToday()>=p.devLimit){devStop(true);modal('<h3>🛑 Лимит разработки исчерпан</h3><p>Таймер остановлен: сегодня '+p.devLimit+' мин на приложение. Идеи запиши в парковку, дальше контент.</p>',[{t:'💡 Записать идею',c:'gold',fn:quickIdea},{t:'Ок'}])}
   bar();if(isOpenV&&!focusedIn()&&!document.querySelector('.rp-ov'))draw()
  }catch(e){console.warn('Путь:',e)}}
 tick();setInterval(tick,15000);
 document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
 if(location.hash==='#path')setTimeout(open,400)}
window.rsPath={open:open,close:close,state:P,sync:sync,streak:streak,metric:metric,phaseOf:phaseOf,dayNum:dayNum,lockNow:lockNow,devToggle:toggleDev,start:startSeason,_seed:seedConstitution};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else setTimeout(init,0);
})();
