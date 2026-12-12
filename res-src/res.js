/* 🔋 Ресурсонаполняющий режим: учёт времени + шкала выгорания. XP не даёт — только гасит выгорание.
   Данные (всё в state, уходит в сохранение и синхронизацию вместе с ним):
     state.resLog  = [{id,s,e,src:'timer'|'manual'}]   интервалы ресурса, метки времени (мс)
     state.resRun  = {s} | null                          идущий таймер (считается по меткам времени → переживает закрытие вкладки и сон)
     state.resDays = {iso:{tasks}}                       максимум выполненных задач за день (completedToday обнуляется в конце дня)
     state.resCfg  = {restMin:240, tasksNorm:5}          «ресурсный день» ≥ restMin минут; норма задач в день
   Модель выгорания B (0…150 %), считается по дням за последние 45 суток, начиная с 0:
     нагрузка дня  load = 0.6·min(1.5, подходы/норма) + 0.4·min(1.5, задачи/норма задач);  рабочий день: load ≥ 0.2
     прирост       +14·load·(1 + 0.12·(k−1)), k — номер дня в серии рабочих дней подряд (до 14); в ресурсный день без бонуса серии
     восстановление −4 в сутки; день без работы −20 (для сегодняшнего дня не применяется, пока он не закончился); ресурс −25·(минуты/restMin), максимум −40
     зоны: <40 свежий · 40–70 норма · 70–100 пора наполняться · >100 перегруз.
     «Переработка»: B ≥ 70 и за 14 суток не было ни одного ресурсного дня (или B > 100). Нужно дней ресурса: ceil((B−39)/49), минимум 1.
   (v9.9.38, этап 7) Очки ресурса: время ресурса дополнительно начисляет state.resourcePoints (тот же счётчик, что в шапке «Ресурс» и в
     «Режиме подзарядки»): resCfg.pts очков за resCfg.blk минут (по умолчанию 4 за 15), пропорционально, не больше DAYMAX минут в сутки. XP не даёт.
     Журнал выплат state.resPay = {init, d:{iso:очки}} (едет с состоянием): каждый пересчёт сравнивает «положено» и «выплачено» по каждым суткам
     последних 60 дней и начисляет только разницу — правка/удаление интервала и остановка таймера «раньше» корректно пересчитываются, двойного
     начисления нет. Первый запуск прошлое задним числом не оплачивает. Дни сезона «rest» очков не дают (нет реальных минут).
   Дни, помеченные в сезоне как «rest» (старый «Режим Наполнения»), считаются ресурсными. */
(function(){
'use strict';
var DAY=864e5,HZ=45,TT_MIN=1;
var $=function(id){return document.getElementById(id)};
function p2(n){return n<10?'0'+n:''+n}
function isoOf(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function mid(y,m,d){return new Date(y,m,d,0,0,0,0).getTime()}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function toM(s){var m=/^(\d{1,2}):(\d{2})$/.exec(s||'');return m?Math.min(1439,+m[1]*60+ +m[2]):null}
function hm(t){var d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())}
function hms(ms){ms=Math.max(0,Math.floor(ms/1000));return p2(Math.floor(ms/3600))+':'+p2(Math.floor(ms/60)%60)+':'+p2(ms%60)}
function dur(min){min=Math.round(min);return min>=60?Math.floor(min/60)+' ч '+p2(min%60)+' мин':min+' мин'}
function save(){try{persist()}catch(e){}}
function toast(m,c){try{showToast(m,c||'#34d399')}catch(e){}}
var DAYMAX=480,PAYWIN=60;
function C(){var c=state.resCfg=state.resCfg||{};if(!(c.restMin>=60))c.restMin=240;if(!(c.tasksNorm>=TT_MIN))c.tasksNorm=5;if(!(c.pts>=0&&c.pts<=100))c.pts=4;if(!(c.blk>=5&&c.blk<=240))c.blk=15;return c}
function LG(){return Array.isArray(state.resLog)?state.resLog:(state.resLog=[])}
function DY(){return state.resDays&&typeof state.resDays==='object'?state.resDays:(state.resDays={})}
function liveTasks(){return (state.completedToday||[]).length+(state.quickTasks||[]).filter(function(q){return q&&q.done}).length}

/* ---------- время: объединённые интервалы и минуты по суткам ---------- */
function merged(now){var iv=LG().filter(function(x){return x&&x.e>x.s}).map(function(x){return[x.s,Math.min(x.e,now)]});
 if(state.resRun&&state.resRun.s)iv.push([state.resRun.s,now]);iv=iv.filter(function(x){return x[1]>x[0]}).sort(function(a,b){return a[0]-b[0]});
 var out=[];iv.forEach(function(x){var l=out[out.length-1];if(l&&x[0]<=l[1])l[1]=Math.max(l[1],x[1]);else out.push([x[0],x[1]])});return out}
function minutesIn(iv,a,b){var s=0;iv.forEach(function(x){var lo=Math.max(a,x[0]),hi=Math.min(b,x[1]);if(hi>lo)s+=hi-lo});return s/60000}

/* ---------- модель ---------- */
function calc(days,cfg,N){var B=0,k=0,series=[],n=days.length;
 days.forEach(function(d,i){var today=i===n-1,load=0.6*Math.min(1.5,N>0?d.sets/N:0)+0.4*Math.min(1.5,d.tasks/cfg.tasksNorm),
   resDay=d.res>=cfg.restMin,work=load>=0.2;
  if(work&&!resDay)k=Math.min(14,k+1);else if(!today||resDay)k=0;
  var gain=work?14*load*(resDay?1:1+0.12*(Math.max(1,k)-1)):0,
      rec=4+(!work&&!today?20:0)+Math.min(40,d.res/cfg.restMin*25);
  B=Math.max(0,Math.min(150,B+gain-rec));series.push({d:d.iso,B:Math.round(B),load:load,res:d.res,k:k,work:work})});
 var last14=days.slice(-14),has14=last14.some(function(d){return d.res>=cfg.restMin}),b=Math.round(B);
 var zone=b>100?'over':b>=70?'full':b>=40?'norm':'fresh';
 return{B:b,series:series,streak:k,zone:zone,overwork:(b>=70&&!has14)||b>100,need:b>=70?Math.max(1,Math.ceil((b-39)/49)):0,hasRes14:has14}}
function dayList(now){var cfg=C(),iv=merged(now),t=new Date(now),y=t.getFullYear(),m=t.getMonth(),d=t.getDate(),W=state.work||{},log=W.log||{},rd=DY(),out=[],
 ss=(state.seasons||[]).find(function(s){return s.id===state.activeSeasonId})||(state.seasons||[])[0],restDays={};
 if(ss&&Array.isArray(ss.days))ss.days.forEach(function(x){if(x&&x.status==='rest'&&x.isoStr)restDays[x.isoStr]=1});
 for(var i=HZ-1;i>=0;i--){var a=mid(y,m,d-i),b=mid(y,m,d-i+1),k=isoOf(new Date(a)),isT=i===0,res=minutesIn(iv,a,b);
  if(restDays[k])res=Math.max(res,cfg.restMin);
  out.push({iso:k,sets:(log[k]||[]).length,tasks:isT?Math.max((rd[k]||{}).tasks||0,liveTasks()):((rd[k]||{}).tasks||0),res:res})}
 return out}
function model(now){now=now||Date.now();var days=dayList(now),W=state.work||{};return Object.assign(calc(days,C(),W.target||4),{days:days})}


/* ---------- очки ресурса: журнал выплат ---------- */
function pointsFor(min,cfg){cfg=cfg||C();if(cfg.ptsOn===false||!(min>0))return 0;return Math.floor(Math.min(min,DAYMAX)*cfg.pts/cfg.blk+1e-9)}
function rawMinutes(now){var iv=merged(now),t=new Date(now),y=t.getFullYear(),m=t.getMonth(),d=t.getDate(),out={};
 for(var i=PAYWIN-1;i>=0;i--){var a=mid(y,m,d-i),b=mid(y,m,d-i+1),v=minutesIn(iv,a,b);if(v>0)out[isoOf(new Date(a))]=v}return out}
function PAY(){var p=state.resPay;if(!p||typeof p!=='object'||!p.d||typeof p.d!=='object')p=state.resPay={init:0,d:{}};return p}
/* пересчитать и начислить разницу; возвращает начисленное (может быть отрицательным) */
var paying=false;
function syncPoints(now){if(paying)return 0;paying=true;try{return syncPts(now)}finally{paying=false}}
function syncPts(now){now=now||Date.now();if(!state)return 0;var cfg=C(),pay=PAY(),mins=rawMinutes(now),keys={},delta=0,ch=false;
 if(cfg.ptsOn===false)return 0;
 if(!pay.init){Object.keys(mins).forEach(function(k){pay.d[k]=pointsFor(mins[k],cfg)});pay.init=now;save();return 0}
 Object.keys(mins).forEach(function(k){keys[k]=1});
 var cut=isoOf(new Date(now-PAYWIN*DAY));
 Object.keys(pay.d).forEach(function(k){if(k>=cut)keys[k]=1});
 Object.keys(keys).forEach(function(k){var t=pointsFor(mins[k]||0,cfg),p=pay.d[k]||0;if(t!==p){delta+=t-p;if(t>0)pay.d[k]=t;else delete pay.d[k];ch=true}});
 var old=isoOf(new Date(now-(PAYWIN+30)*DAY));Object.keys(pay.d).forEach(function(k){if(k<old){delete pay.d[k];ch=true}});
 if(delta!==0){try{addResourcePoints(delta)}catch(e){state.resourcePoints=Math.max(0,(state.resourcePoints||0)+delta)}}
 if(ch){save();try{if(delta!==0&&typeof window.render==='function')window.render()}catch(e){}}
 return delta}
function todayInfo(now){now=now||Date.now();var cfg=C(),k=isoOf(new Date(now)),mins=rawMinutes(now)[k]||0,all=model(now).days,t=all[all.length-1];
 return{min:mins,pts:pointsFor(mins,cfg),burn:Math.round(Math.min(40,t.res/cfg.restMin*25)),on:cfg.ptsOn!==false,total:state.resourcePoints||0}}

/* ---------- действия ---------- */
function start(){if(state.resRun&&state.resRun.s)return false;state.resRun={s:Date.now()};save();render();toast('🔋 Ресурс пошёл. Можно закрыть вкладку — время считается по часам.');return true}
function stop(endHHMM){var r=state.resRun;if(!r||!r.s)return false;var now=Date.now(),e=now;
 if(endHHMM){var m=toM(endHHMM);if(m!=null){var d=new Date();d.setHours(Math.floor(m/60),m%60,0,0);var t=d.getTime();if(t>now)t-=DAY;if(t>r.s)e=t}}
 state.resRun=null;if(e-r.s<60000){save();render();toast('Меньше минуты — не записал','#f59e0b');return false}
 LG().push({id:'rl_'+now,s:r.s,e:e,src:'timer'});save();render();toast('🔋 Записано: '+dur((e-r.s)/60000));return true}
function add(dateIso,from,to){var a=toM(from),b=toM(to),now=Date.now();if(!/^\d{4}-\d{2}-\d{2}$/.test(dateIso||'')||a==null||b==null){toast('Укажи дату и время','#f59e0b');return false}
 var p=dateIso.split('-'),s=new Date(+p[0],+p[1]-1,+p[2],Math.floor(a/60),a%60).getTime(),e=new Date(+p[0],+p[1]-1,+p[2],Math.floor(b/60),b%60).getTime();
 if(e<=s)e+=DAY;
 if(e>now+60000){toast('Конец в будущем — так нельзя','#f59e0b');return false}
 if(e-s>24*3600000||e-s<60000){toast('Интервал от 1 минуты до 24 часов','#f59e0b');return false}
 if(s<now-60*DAY){toast('Не старше 60 дней','#f59e0b');return false}
 LG().push({id:'rl_'+now+'_'+Math.floor(Math.random()*1e4),s:s,e:e,src:'manual'});LG().sort(function(x,y){return x.s-y.s});if(LG().length>400)state.resLog=LG().slice(-400);
 save();render();toast('🔋 Добавлено: '+dur((e-s)/60000));return true}
function del(id){var n=LG().length;state.resLog=LG().filter(function(x){return x.id!==id});if(LG().length!==n){save();render();return true}return false}
/* окно ресурса в план дня: обычная запись «перерыв дня» (rh.off) → планировщик подходов обходит его, Telegram предупреждает о начале и конце */
function planWindow(from,to){var h=state.work&&state.work.rh,a=toM(from),b=toM(to);if(!h||!Array.isArray(h.off)){toast('Сначала открой «🧱 Подходы дня»','#f59e0b');return false}
 if(a==null||b==null||b-a<15){toast('Окно не короче 15 минут','#f59e0b');return false}
 var k=isoOf(new Date());h.off=h.off.filter(function(o){return o.res!==k});h.off.push({id:'res_'+Date.now(),n:'Ресурс',ic:'🔋',s:a,e:b,res:k});save();render();toast('🔋 Окно ресурса '+from+'–'+to+' добавлено в план дня');return true}
function unplan(){var h=state.work&&state.work.rh;if(!h||!Array.isArray(h.off))return;var k=isoOf(new Date());h.off=h.off.filter(function(o){return o.res!==k});save();render()}
function todayPlan(){var h=state.work&&state.work.rh,k=isoOf(new Date());return h&&Array.isArray(h.off)?h.off.filter(function(o){return o.res===k})[0]||null:null}
function housekeeping(){var k=isoOf(new Date()),h=state.work&&state.work.rh,ch=false;
 if(h&&Array.isArray(h.off)){var n=h.off.length;h.off=h.off.filter(function(o){return !o.res||o.res===k});if(h.off.length!==n)ch=true}
 var rd=DY(),t=liveTasks();if(t>((rd[k]||{}).tasks||0)){rd[k]={tasks:t};ch=true}
 var cut=isoOf(new Date(Date.now()-70*DAY));Object.keys(rd).forEach(function(x){if(x<cut){delete rd[x];ch=true}});
 if(ch)save()}

/* ---------- интерфейс ---------- */
function todayRow(){var i=todayInfo();if(!i.on)return '<div class="rs-note">Очки за время ресурса выключены.</div>';
 var c=C();return '<div class="rs-note rs-pts">Сегодня: '+dur(i.min)+' → <b>+'+i.pts+' оч. ресурса</b> ('+c.pts+' за '+c.blk+' мин) · выгорание <b>−'+i.burn+'%</b> · всего очков: '+i.total+'</div>'}
var COL={fresh:'#34d399',norm:'#a3e635',full:'#f59e0b',over:'#ef4444'},ZN={fresh:'свежий',norm:'в норме',full:'пора наполняться',over:'перегруз'};
var card=document.createElement('div');card.id='rsResCard';card.className='card rs-res';
function spark(m){var s=m.series.slice(-14),w=14*16,h=36;return '<svg viewBox="0 0 '+w+' '+h+'" class="rs-sp" preserveAspectRatio="none">'+s.map(function(x,i){var v=Math.min(100,x.B),hh=Math.max(1,v/100*h),z=x.B>100?'over':x.B>=70?'full':x.B>=40?'norm':'fresh';
  return '<rect x="'+(i*16+2)+'" y="'+(h-hh)+'" width="12" height="'+hh+'" fill="'+COL[z]+'" opacity="'+(i===s.length-1?1:.6)+'"><title>'+x.d+': '+x.B+'%'+(x.res?' · ресурс '+dur(x.res):'')+'</title></rect>'}).join('')+'</svg>'}
function render(){if(!state)return;var now=Date.now();syncPoints(now);var m=model(now),c=C(),run=state.resRun&&state.resRun.s?state.resRun:null,today=m.days[m.days.length-1],box=card,
 pl=todayPlan(),open=box.dataset.open||'';
 var msg=m.zone==='fresh'?'Свежий: можно нагружаться.':m.zone==='norm'?'В норме'+(m.streak>1?'. Подряд рабочих дней: '+m.streak+' — не забудь дать себе паузу.':'.'):
  m.zone==='full'?'Пора наполняться: нужно ещё около '+m.need+' ресурсн. '+(m.need===1?'дня':'дн.')+'.':'Перегруз! Нужно минимум '+m.need+' ресурсн. '+(m.need<5?'дня':'дн.')+' подряд.';
 var runRow=run?'<div class="rs-run"><span class="rs-clock" id="rsResClock">'+hms(now-run.s)+'</span><span class="rs-since">с '+hm(run.s)+'</span><label>закончил в <input type="time" id="rsResEnd" value=""></label><button class="btn-mini rs-go" data-r="stop">⏹ Стоп</button></div>'+((now-run.s>12*3600000)?'<div class="rs-warn">Таймер идёт больше 12 часов — похоже, вы забыли его остановить. Укажите время окончания.</div>':'')
  :'<div class="rs-run"><button class="btn-mini rs-go" data-r="start">▶ Начать ресурс</button><span class="rs-since">сегодня: '+dur(today.res)+(today.res>=c.restMin?' · ✅ ресурсный день':'')+'</span></div>';
 var hist=LG().slice().sort(function(a,b){return b.s-a.s}).slice(0,8).map(function(x){return '<div class="rs-h"><span>'+isoOf(new Date(x.s))+' · '+hm(x.s)+'–'+hm(x.e)+' · '+dur((x.e-x.s)/60000)+(x.src==='manual'?' ✎':'')+'</span><button class="btn-mini" data-r="del" data-id="'+esc(x.id)+'" title="Удалить">🗑</button></div>'}).join('')||'<div class="rs-note">Интервалов пока нет.</div>';
 var nowM=new Date().getHours()*60+new Date().getMinutes(),f=Math.min(1380,Math.ceil((nowM+10)/5)*5);
 box.innerHTML='<div class="card-title"><span>🔋 Ресурс и выгорание</span><span class="rs-pct" style="color:'+COL[m.zone]+'">'+m.B+'%</span></div>'
  +'<div class="rs-gauge"><i style="width:'+Math.min(100,m.B)+'%;background:'+COL[m.zone]+'"></i><s style="left:40%"></s><s style="left:70%"></s></div>'
  +'<div class="rs-st" style="color:'+COL[m.zone]+'"><b>'+ZN[m.zone]+'</b>'+(m.overwork?' · <b>⚠ переработка</b>':'')+'</div><div class="rs-note">'+msg+(m.overwork&&m.zone!=='over'?' За последние 14 дней не было ни одного ресурсного дня (≥ '+dur(c.restMin)+').':'')+'</div>'
  +spark(m)+runRow+todayRow()
  +'<details data-k="add"'+(open==='add'?' open':'')+'><summary>＋ Добавить интервал (в том числе задним числом)</summary><div class="rs-f"><input type="date" id="rsResD" value="'+isoOf(new Date())+'"><input type="time" id="rsResA" value="'+p2(Math.floor(Math.max(0,nowM-60)/60))+':'+p2(Math.max(0,nowM-60)%60)+'"> — <input type="time" id="rsResB" value="'+p2(Math.floor(nowM/60))+':'+p2(nowM%60)+'"><button class="btn-mini rs-go" data-r="add">Добавить</button></div></details>'
  +'<details data-k="plan"'+(open==='plan'?' open':'')+'><summary>🗓 Окно ресурса в плане дня'+(pl?' · '+p2(Math.floor(pl.s/60))+':'+p2(pl.s%60)+'–'+p2(Math.floor(pl.e/60))+':'+p2(pl.e%60):'')+'</summary><div class="rs-f"><input type="time" id="rsResPA" value="'+p2(Math.floor(f/60))+':'+p2(f%60)+'"> — <input type="time" id="rsResPB" value="'+p2(Math.floor(Math.min(1439,f+60)/60))+':'+p2(Math.min(1439,f+60)%60)+'"><button class="btn-mini rs-go" data-r="plan">В план</button>'+(pl?'<button class="btn-mini" data-r="unplan">Убрать</button>':'')+'</div><div class="rs-note">Подходы в это время не планируются, Telegram напомнит о начале и конце.</div></details>'
  +'<details data-k="hist"'+(open==='hist'?' open':'')+'><summary>🗂 Интервалы и настройки</summary>'+hist
  +'<div class="rs-f"><label>«Ресурсный день» от <input type="number" id="rsResRest" min="60" max="720" step="30" value="'+c.restMin+'"> мин</label><label>Норма задач в день <input type="number" id="rsResTn" min="1" max="30" value="'+c.tasksNorm+'"></label></div>'
  +'<div class="rs-f"><label><input type="checkbox" id="rsResPtsOn"'+(c.ptsOn===false?'':' checked')+'> Очки ресурса за время</label><label><input type="number" id="rsResPts" min="0" max="100" value="'+c.pts+'"> оч. за <input type="number" id="rsResBlk" min="5" max="240" step="5" value="'+c.blk+'"> мин</label></div>'
  +'<div class="rs-note">Выгорание растёт от выполненных подходов и задач, и тем сильнее, чем больше рабочих дней подряд; снижается днями без работы и временем ресурса. XP ресурсный режим не даёт.</div></details>'}
card.addEventListener('toggle',function(e){var d=e.target;if(d&&d.tagName==='DETAILS'){if(d.open)card.dataset.open=d.dataset.k;else if(card.dataset.open===d.dataset.k)card.dataset.open=''}},true);
card.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||!b.dataset.r)return;var a=b.dataset.r,v=function(id){var el=$(id);return el?el.value:''};
 if(a==='start')start();else if(a==='stop')stop(v('rsResEnd'));else if(a==='add')add(v('rsResD'),v('rsResA'),v('rsResB'));else if(a==='del')del(b.dataset.id);
 else if(a==='plan')planWindow(v('rsResPA'),v('rsResPB'));else if(a==='unplan')unplan()});
card.addEventListener('change',function(e){var t=e.target,c=C();if(t.id==='rsResRest'){c.restMin=Math.max(60,Math.min(720,+t.value||240));save();render()}else if(t.id==='rsResTn'){c.tasksNorm=Math.max(1,Math.min(30,+t.value||5));save();render()}
 else if(t.id==='rsResPtsOn'){c.ptsOn=!!t.checked;if(c.ptsOn)PAY().init=0;save();render()}
 else if(t.id==='rsResPts'){c.pts=Math.max(0,Math.min(100,+t.value||0));PAY().init=0;save();render()}
 else if(t.id==='rsResBlk'){c.blk=Math.max(5,Math.min(240,+t.value||15));PAY().init=0;save();render()}});

function mount(){if(card.isConnected)return true;
 if(window.RSLayout&&RSLayout.register&&RSLayout.register('rsResCard',card,'🔋 Ресурс и шкала выгорания'))return card.isConnected;
 var h=$('wsCard');
 if(h&&h.parentNode){h.insertAdjacentElement('afterend',card);return true}
 var any=document.querySelector('.card');if(any&&any.parentNode){any.parentNode.insertBefore(card,any.nextSibling);return true}return false}
function tickClock(){var r=state.resRun;var el=$('rsResClock');if(r&&r.s&&el)el.textContent=hms(Date.now()-r.s)}
var tries=0;(function boot(){if(mount()){housekeeping();render()}else if(tries++<40)setTimeout(boot,500)})();
setInterval(tickClock,1000);setInterval(function(){housekeeping();var a=document.activeElement;if(card.contains(a)&&/INPUT/.test(a.tagName))return;render()},30000);
document.addEventListener('visibilitychange',function(){if(!document.hidden){housekeeping();render()}});
window.rsRes={pointsFor:pointsFor,syncPoints:syncPoints,todayInfo:todayInfo,model:model,calc:calc,start:start,stop:stop,add:add,del:del,planWindow:planWindow,unplan:unplan,render:render,housekeeping:housekeeping,cfg:C};
})();
