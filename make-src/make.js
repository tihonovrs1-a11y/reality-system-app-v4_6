/* 🗣 Сфера создаёт напоминания, задачи и миссии сама, без ИИ (правила разбора русской речи).
   Примеры:
     «напомни завтра в 18:30 позвонить маме» · «напомни через 20 минут выключить плиту» · «напомни в пятницу в 9 утра оплатить аренду»
     «напомни каждый день в 8:00 выпить воды» · «напомни по будням в 9:30 планёрка» · «напомни каждые 2 часа с 10:00 размяться»
     «задача: купить хлеб» · «добавь задачу написать план на 20 xp»
     «создай миссию выучить 10 слов в категорию Язык шаги: повторить, написать, проверить» · «миссия: утренняя зарядка»
     «отмени» — убирает только что созданное (в течение 10 минут).
   Если не хватает времени, сфера спрашивает «Когда напомнить?» и ждёт ответ 2 минуты («завтра в 10», «через час»).
   Разовые напоминания: state.reminders[i].once = 'ГГГГ-ММ-ДД' (поддержано в remind.js); остальное — как у обычных напоминаний. */
(function(){
'use strict';
var MONTHS=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
var WD=[['понедельник',0],['вторник',1],['среду',2],['среда',2],['четверг',3],['пятницу',4],['пятница',4],['субботу',5],['суббота',5],['воскресенье',6]];
var WDN=['понедельник','вторник','среду','четверг','пятницу','субботу','воскресенье'],DNS=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
var ALL=[0,1,2,3,4,5,6];
function p2(n){return n<10?'0'+n:''+n}
function isoOf(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function norm(s){return String(s==null?'':s).toLowerCase().replace(/ё/g,'е')}
function hhmm(m){return p2(Math.floor(m/60))+':'+p2(m%60)}
function wdOf(d){return (d.getDay()+6)%7}
function cap(s){s=String(s||'').trim();return s?s.charAt(0).toUpperCase()+s.slice(1):s}
function St(){try{return(typeof state!=='undefined'&&state)?state:null}catch(e){return null}}

/* ВАЖНО: в JS \b и \w понимают только латиницу, поэтому границы слов записаны явно: (?<![а-яa-z0-9_]) и (?![а-яa-z0-9_]). */
/* рабочая строка: режем одновременно оригинал и нормализованную копию (длины совпадают: ё→е 1:1) */
function W(s){this.o=String(s);this.n=norm(s)}
W.prototype.cut=function(re){var m=re.exec(this.n);if(!m)return null;this.o=this.o.slice(0,m.index)+' '+this.o.slice(m.index+m[0].length);this.n=this.n.slice(0,m.index)+' '+this.n.slice(m.index+m[0].length);return m};
W.prototype.clean=function(){return this.o.replace(/\s+/g,' ').replace(/^[\s,.:;\-–—!?]+|[\s,.:;\-–—]+$/g,'').trim()};

var VERB_REM=/^\s*(?:пожалуйста[, ]+)?(?:(?:напомни(?:ть)?|поставь напоминание|создай напоминание|добавь напоминание|сделай напоминание|запиши напоминание|поставь будильник|напоминание)(?![а-яa-z0-9_])[:,]?\s*(?:мне\s+)?)/;
var VERB_TASK=/^\s*(?:пожалуйста[, ]+)?(?:(?:быстр[а-яa-z0-9_]+ задач[а-яa-z0-9_]*|(?:создай|добавь|поставь|запиши|сделай)\s+(?:мне\s+)?(?:нов[а-яa-z0-9_]+\s+)?(?:быстр[а-яa-z0-9_]+\s+)?задачу|нов[а-яa-z0-9_]+ задач[а-яa-z0-9_]*|задача)(?![а-яa-z0-9_])\s*[:,\-–—]?\s*)/;
var VERB_MIS=/^\s*(?:пожалуйста[, ]+)?(?:(?:(?:создай|добавь|поставь|запиши|сделай)\s+(?:мне\s+)?(?:нов[а-яa-z0-9_]+\s+)?миссию|нов[а-яa-z0-9_]+ миссия|миссия\s*:)\s*[:,\-–—]?\s*)/;

/* время суток: возвращает минуты от полуночи или null */
function hourFix(h,part){
  if(part==='вечера'){if(h<12)h+=12}
  else if(part==='дня'){if(h>=1&&h<=11)h+=12}
  else if(part==='ночи'){if(h===12)h=0;else if(h>=6)h+=12}
  else if(part==='утра'){if(h===12)h=0}
  return h;
}
/* разбор времени и даты из хвоста фразы; w — рабочая строка, now — мс */
function parseWhen(w,now){
  var r={time:null,date:null,rel:null,days:null,every:0,repeat:false,sawDate:false},m,d,base=new Date(now);
  /* повторы */
  if(w.cut(/(?<![а-яa-z0-9_])(?:каждый день|ежедневно)(?![а-яa-z0-9_])/)){r.days=ALL.slice();r.repeat=true}
  if(w.cut(/(?<![а-яa-z0-9_])(?:по будням|в будни|каждый будний день)(?![а-яa-z0-9_])/)){r.days=[0,1,2,3,4];r.repeat=true}
  if(w.cut(/(?<![а-яa-z0-9_])(?:по выходным|в выходные)(?![а-яa-z0-9_])/)){r.days=[5,6];r.repeat=true}
  if((m=w.cut(/(?<![а-яa-z0-9_])кажд(?:ый|ую|ое)\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?![а-яa-z0-9_])/))){WD.forEach(function(x){if(x[0]===m[1])r.days=[x[1]]});r.repeat=true}
  if(w.cut(/(?<![а-яa-z0-9_])каждое утро(?![а-яa-z0-9_])/)){r.days=ALL.slice();r.repeat=true;r.time=540}
  if(w.cut(/(?<![а-яa-z0-9_])каждый вечер(?![а-яa-z0-9_])/)){r.days=ALL.slice();r.repeat=true;r.time=1140}
  if((m=w.cut(/(?<![а-яa-z0-9_])кажд(?:ые|ый)\s+(\d+|пол)\s*(минут[а-яa-z0-9_]*|мин(?![а-яa-z0-9_])|час[а-яa-z0-9_]*|ч(?![а-яa-z0-9_]))/))){var k=m[1]==='пол'?0.5:+m[1];r.every=Math.round(k*(/^ч/.test(m[2])?60:1));r.repeat=true;if(!r.days)r.days=ALL.slice()}
  if((m=w.cut(/(?<![а-яa-z0-9_])каждый час(?![а-яa-z0-9_])/))){r.every=60;r.repeat=true;if(!r.days)r.days=ALL.slice()}
  /* «через …» */
  if((m=w.cut(/(?<![а-яa-z0-9_])через\s+(?:(\d+)\s*(минут[а-яa-z0-9_]*|мин(?![а-яa-z0-9_])|час[а-яa-z0-9_]*|ч(?![а-яa-z0-9_])|дн[а-яa-z0-9_]+|день|недел[а-яa-z0-9_]+)|полчаса|час(?![а-яa-z0-9_])|пару\s+минут|пару\s+часов|день(?![а-яa-z0-9_])|неделю(?![а-яa-z0-9_]))/))){
    var t=m[0],mins=0;
    if(m[1]){var q=+m[1],u=m[2];mins=/^м/.test(u)?q:/^ч/.test(u)?q*60:/^д/.test(u)?q*1440:q*10080}
    else if(/полчаса/.test(t))mins=30;else if(/пару\s+минут/.test(t))mins=2;else if(/пару\s+часов/.test(t))mins=120;
    else if(/час/.test(t))mins=60;else if(/недел/.test(t))mins=10080;else mins=1440;
    r.rel=mins;
  }
  /* точное время */
  if((m=w.cut(/(?:(?<![а-яa-z0-9_])в|(?<![а-яa-z0-9_])к)\s*(\d{1,2})(?:\s*[:.]\s*|\s+)(\d{2})(?![а-яa-z0-9_])\s*(утра|дня|вечера|ночи)?/))||(m=w.cut(/(?:(?<![а-яa-z0-9_])(?:с|со|в|к|на|около)\s+)?(?<!\d)(\d{1,2}):(\d{2})(?![а-яa-z0-9_])\s*(утра|дня|вечера|ночи)?/))){
    var hh=hourFix(+m[1],m[3]),mm=+m[2];if(hh<24&&mm<60)r.time=hh*60+mm;
  }else if((m=w.cut(/(?:(?<![а-яa-z0-9_])в|(?<![а-яa-z0-9_])к)\s*(\d{1,2})\s*(утра|дня|вечера|ночи)?(?:\s*час(?:а|ов)?)?(?!\d)(?!\s*(?:раз|минут|мин(?![а-яa-z0-9_])|штук))/))){
    var h1=hourFix(+m[1],m[2]);if(h1<24)r.time=h1*60;
  }
  if(r.time==null){
    if(w.cut(/(?<![а-яa-z0-9_])в полдень(?![а-яa-z0-9_])/))r.time=720;else if(w.cut(/(?<![а-яa-z0-9_])в полночь(?![а-яa-z0-9_])/))r.time=0;
    else if(w.cut(/(?<![а-яa-z0-9_])утром(?![а-яa-z0-9_])/))r.time=540;else if(w.cut(/(?<![а-яa-z0-9_])(?:днем|в обед)(?![а-яa-z0-9_])/))r.time=780;else if(w.cut(/(?<![а-яa-z0-9_])вечером(?![а-яa-z0-9_])/))r.time=1140;
  }
  /* дата */
  if(w.cut(/(?<![а-яa-z0-9_])послезавтра(?![а-яa-z0-9_])/)){d=new Date(base);d.setDate(d.getDate()+2);r.date=d;r.sawDate=true}
  else if(w.cut(/(?<![а-яa-z0-9_])завтра(?![а-яa-z0-9_])/)){d=new Date(base);d.setDate(d.getDate()+1);r.date=d;r.sawDate=true}
  else if(w.cut(/(?<![а-яa-z0-9_])сегодня(?![а-яa-z0-9_])/)){r.date=new Date(base);r.sawDate=true}
  else if((m=w.cut(/(?<![а-яa-z0-9_])(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?![а-яa-z0-9_])/))){
    var mo=MONTHS.indexOf(m[2]),dd=+m[1];d=new Date(base.getFullYear(),mo,dd);
    if(isoOf(d)<isoOf(base))d=new Date(base.getFullYear()+1,mo,dd);r.date=d;r.sawDate=true}
  else if((m=w.cut(/(?<![а-яa-z0-9_])(\d{1,2})\s+числа(?![а-яa-z0-9_])/))){var dn=+m[1];d=new Date(base.getFullYear(),base.getMonth(),dn);if(isoOf(d)<isoOf(base)||d.getDate()!==dn)d=new Date(base.getFullYear(),base.getMonth()+1,dn);r.date=d;r.sawDate=true}
  else if((m=w.cut(/(?<![а-яa-z0-9_])(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?![а-яa-z0-9_])/))){
    var dd2=+m[1],mo2=+m[2]-1,yy=m[3]?(+m[3]<100?2000+ +m[3]:+m[3]):base.getFullYear();
    if(mo2<12&&dd2>=1&&dd2<=31){d=new Date(yy,mo2,dd2);if(!m[3]&&isoOf(d)<isoOf(base))d=new Date(yy+1,mo2,dd2);r.date=d;r.sawDate=true}}
  else if(!r.repeat&&(m=w.cut(/(?<![а-яa-z0-9_])(?:в|во)\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?![а-яa-z0-9_])/))){
    var wd=-1;WD.forEach(function(x){if(x[0]===m[1])wd=x[1]});d=new Date(base);var diff=(wd-wdOf(base)+7)%7;d.setDate(d.getDate()+diff);r.date=d;r.sawDate=true;r.weekdayWord=true;
    if(diff===0&&r.time!=null&&r.time<=base.getHours()*60+base.getMinutes()){d.setDate(d.getDate()+7)}}
  return r;
}
function dayLabel(d,now){
  var t=isoOf(new Date(now)),x=isoOf(d),tm=new Date(now);tm.setDate(tm.getDate()+1);var tm2=new Date(now);tm2.setDate(tm2.getDate()+2);
  if(x===t)return 'сегодня';if(x===isoOf(tm))return 'завтра';if(x===isoOf(tm2))return 'послезавтра';
  return DNS[wdOf(d)]+', '+d.getDate()+' '+MONTHS[d.getMonth()];
}
function daysLabel(days){return days.length===7?'каждый день':days.join()==='0,1,2,3,4'?'по будням':days.join()==='5,6'?'по выходным':days.map(function(x){return DNS[x]}).join(', ')}

function parseReminder(q,now){
  var w=new W(q),vm=VERB_REM.exec(w.n);if(!vm)return null;w.cut(VERB_REM);w.cut(/^\s*(?:о том,?\s*)?(?:что|чтобы)\s+/);
  var r=parseWhen(w,now),text=cap(w.clean().replace(/^(?:что|чтобы|о том что|о том чтобы)\s+/i,''));
  var out={kind:'rem',text:text,need:null};
  if(!text){out.need='text';return out}
  var cur=new Date(now),curM=cur.getHours()*60+cur.getMinutes();
  if(r.repeat){
    out.days=r.days||ALL.slice();out.every=r.every||0;out.once=null;
    out.timeMin=r.time!=null?r.time:(out.every?Math.min(1435,Math.ceil((curM+1)/5)*5):540);
    out.to=out.every?'21:00':'';if(out.every&&out.timeMin>=1260)out.to='23:59';
    out.time=hhmm(out.timeMin);out.timeGuess=r.time==null&&!out.every;
    out.when=(out.every?'каждые '+(out.every%60===0?(out.every/60===1?'час':out.every/60+' ч'):out.every+' мин')+' с '+out.time+' до '+out.to+', ':'в '+out.time+', ')+daysLabel(out.days);
    return out;
  }
  var target;
  if(r.rel!=null){target=new Date(now+r.rel*60000);if(r.rel<1440&&!r.sawDate){target.setSeconds(0,0);if(r.rel>=1&&target.getTime()<=now)target=new Date(now+60000)}
    if(r.rel>=1440&&r.time!=null){target.setHours(Math.floor(r.time/60),r.time%60,0,0)}}
  else if(r.sawDate){target=new Date(r.date.getFullYear(),r.date.getMonth(),r.date.getDate(),0,r.time!=null?r.time:540);out.timeGuess=r.time==null}
  else if(r.time!=null){target=new Date(cur.getFullYear(),cur.getMonth(),cur.getDate(),0,r.time);if(target.getTime()<=now)target.setDate(target.getDate()+1)}
  else{out.need='when';return out}
  if(target.getTime()<=now-60000){out.need='past';out.time=hhmm(target.getHours()*60+target.getMinutes());out.once=isoOf(target);return out}
  out.once=isoOf(target);out.days=[wdOf(target)];out.every=0;out.to='';out.timeMin=target.getHours()*60+target.getMinutes();out.time=hhmm(out.timeMin);out.at=target.getTime();
  out.when=dayLabel(target,now)+' в '+out.time;return out;
}
function parseTask(q){
  var w=new W(q),m=VERB_TASK.exec(w.n);if(!m)return null;w.cut(VERB_TASK);
  var xp=null,x=w.cut(/(?:(?<![а-яa-z0-9_])на\s+)?(\d{1,3})\s*(?:xp|хр|икс?п[а-яa-z0-9_]*|опыта|очк[а-яa-z0-9_]*)/);if(x)xp=Math.max(5,Math.min(500,+x[1]));
  var t=cap(w.clean());return{kind:'task',text:t,xp:xp,need:t?null:'text'}}
function parseMission(q){
  var w=new W(q),m=VERB_MIS.exec(w.n);if(!m)return null;w.cut(VERB_MIS);
  var steps=null,sm=w.cut(/(?<![а-яa-z0-9_])(?:шаги|подзадачи|этапы)\s*[:\-–—]?\s*(.+)$/);if(sm){var s0=w.o.length;steps=null}
  /* sm удалил хвост из w, но текст шагов нужен: берём из исходной нормализованной строки по тому же совпадению */
  if(sm){var raw=String(q).slice(String(q).length-sm[1].length);steps=raw.split(/\s*(?:;|,|(?<![а-яa-z0-9_])и(?![а-яa-z0-9_]))\s*/).map(function(s){return cap(s.replace(/[.\s]+$/,''))}).filter(Boolean).slice(0,12)}
  var xp=null,x=w.cut(/(?:(?<![а-яa-z0-9_])на\s+)?(\d{1,3})\s*(?:xp|хр|икс?п[а-яa-z0-9_]*|опыта|очк[а-яa-z0-9_]*)/);if(x)xp=Math.max(5,Math.min(500,+x[1]));
  var grp=null,GRE=/((?:в|во)\s+(?:категори[а-яa-z0-9_]+|групп[а-яa-z0-9_]+|раздел[а-яa-z0-9_]*)\s+[«"]?)([^,;.»"]+?)([»"]?)(?=\s*$|\s*[,;.])/,gm=GRE.exec(w.n);
  if(gm){grp=w.o.slice(gm.index+gm[1].length,gm.index+gm[1].length+gm[2].length).trim();w.cut(GRE)}
  var t=cap(w.clean());return{kind:'mission',text:t,steps:steps||[],xp:xp,group:grp,need:t?null:'text'}}
function parse(q,now){now=now||Date.now();var r=parseReminder(q,now)||parseTask(q)||parseMission(q);return r}

/* ---------- создание ---------- */
var last=null,pending=null;
function persistAll(){try{if(typeof saveState==='function')saveState();else if(typeof persist==='function')persist()}catch(e){try{persist()}catch(e2){}}try{if(window.rsFlush)rsFlush()}catch(e){}try{if(window.rsTg&&rsTg.sync)rsTg.sync()}catch(e){}}
function mkReminder(p){var s=St();s.reminders=Array.isArray(s.reminders)?s.reminders:[];
  var r={id:'r_'+Date.now()+Math.random().toString(36).slice(2,4),time:p.time,text:p.text,on:true,pop:true,tg:true,rep:{every:p.every||0,to:p.to||'',days:p.days||ALL.slice()}};
  if(p.once)r.once=p.once;s.reminders.push(r);last={type:'rem',id:r.id,at:Date.now()};persistAll();return r}
function mkTask(p){var s=St();s.quickTasks=Array.isArray(s.quickTasks)?s.quickTasks:[];
  var attr='PRO',xp=10,auto=true;try{if(typeof zenClassify==='function'){var c=zenClassify(p.text,'',0,'quick');attr=c.attr;xp=c.xp}}catch(e){}
  if(p.xp)xp=p.xp;var t={id:'qt_'+Date.now()+Math.random().toString(36).slice(2,5),title:p.text.slice(0,140),attr:attr,xp:xp,done:false,auto:auto};
  s.quickTasks.unshift(t);last={type:'task',id:t.id,at:Date.now()};persistAll();return t}
function defaultGroup(s){var gs={};(s.quests||[]).forEach(function(q){gs[q.group]=(gs[q.group]||0)+1});
  var pref='Ежедневные баффы (Ритуалы)';if(gs[pref])return pref;var best=null;Object.keys(gs).forEach(function(k){if(best==null||gs[k]>gs[best])best=k});return best||'Мои миссии'}
function mkMission(p){var s=St();s.quests=Array.isArray(s.quests)?s.quests:[];var grp=null;
  if(p.group){var n=norm(p.group);var all={};s.quests.forEach(function(q){all[q.group]=1});Object.keys(all).forEach(function(k){if(!grp&&(norm(k)===n||norm(k).indexOf(n)>=0||n.indexOf(norm(k))>=0))grp=k});if(!grp)grp=cap(p.group)}
  if(!grp)grp=defaultGroup(s);
  var c={attr:'PRO',skill:'Стратегия и фокус',xp:15};try{if(typeof zenClassify==='function'){var z=zenClassify(p.text,grp,0,'mission');c={attr:z.attr,skill:z.skill,xp:z.xp}}}catch(e){}
  var subs=[];try{if(p.steps.length)subs=typeof makeSubtasks==='function'?makeSubtasks(p.steps):p.steps.map(function(t,i){return{id:'st_'+Date.now()+'_'+i,title:t,done:false}})}catch(e){}
  var life=null;try{if(typeof rsNewLife==='function')life=rsNewLife(grp)}catch(e){}
  var q={id:'q_'+Date.now()+Math.random().toString(36).slice(2,5),group:grp,name:p.text.slice(0,140),hook:'Сделать первый шаг за 3 минуты',xp:p.xp||c.xp,attr:c.attr,skill:c.skill,auto:true,subtasks:subs};
  if(life!=null)q.life=life;s.quests.push(q);last={type:'mission',id:q.id,at:Date.now()};persistAll();return q}
function undo(){var s=St();if(!last||!s||Date.now()-last.at>600000)return null;var L=last,done=false,name='';
  if(L.type==='rem'){var i=(s.reminders||[]).findIndex(function(x){return x.id===L.id});if(i>=0){name='напоминание «'+s.reminders[i].text+'»';s.reminders.splice(i,1);done=true}}
  else if(L.type==='task'){var j=(s.quickTasks||[]).findIndex(function(x){return x.id===L.id});if(j>=0){name='задачу «'+s.quickTasks[j].title+'»';s.quickTasks.splice(j,1);done=true}}
  else{var k=(s.quests||[]).findIndex(function(x){return x.id===L.id});if(k>=0){name='миссию «'+s.quests[k].name+'»';s.quests.splice(k,1);done=true}}
  last=null;if(done)persistAll();return done?'Убрала '+name+'.':null}

/* ---------- ответ сферы ---------- */
function handle(q,n,now){
  now=now||Date.now();var s=St();if(!s)return null;n=n||norm(q);
  if(/^(?:отмени|отмена|удали это|удали последн[а-яa-z0-9_]*|убери это)(?![а-яa-z0-9_])/.test(n)){var u=undo();return u||(last?null:'Отменять нечего: недавно я ничего не создавала.')}
  var p=null;
  if(pending){var pd=pending;pending=null;if(now-pd.at<120000&&!VERB_REM.test(n)&&!VERB_TASK.test(n)&&!VERB_MIS.test(n)){
      var pr=parseReminder('напомни '+pd.text+' '+q,now);if(pr&&!pr.need){p=pr}}}
  if(!p)p=parse(q,now);if(!p)return null;
  if(p.need==='text')return p.kind==='rem'?'Что напомнить? Скажи, например: «напомни завтра в 18:30 позвонить маме».':p.kind==='task'?'Какую задачу добавить? Например: «задача: купить хлеб».':'Как назвать миссию? Например: «создай миссию выучить 10 слов».';
  if(p.need==='when'){pending={text:p.text,at:now};return 'Когда напомнить «'+p.text+'»? Например: «завтра в 10», «через час», «в пятницу в 9 утра».'}
  if(p.need==='past')return 'Это время уже прошло ('+p.time+'). Назови другое, например: «напомни завтра в '+p.time+' '+p.text.toLowerCase()+'».';
  if(p.kind==='rem'){var r=mkReminder(p);return '✅ Напоминание: '+p.when+' — «'+p.text+'».'+(p.timeGuess?' Время не назвали, поставила 09:00.':'')+' Чтобы убрать, скажи «отмени».'}
  if(p.kind==='task'){var t=mkTask(p);return '⚡ Быстрая задача добавлена: «'+t.title+'» (+'+t.xp+' XP). Чтобы убрать, скажи «отмени».'}
  var m=mkMission(p);return '🎯 Миссия добавлена в «'+m.group+'»: «'+m.name+'»'+(m.subtasks.length?', шагов: '+m.subtasks.length:'')+' (+'+m.xp+' XP). Чтобы убрать, скажи «отмени».'}
window.rsMake={parse:parse,handle:handle,undo:undo,pendingText:function(){return pending&&pending.text}};
})();
