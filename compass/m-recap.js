/* Компас · m-recap.js — Жизнь за год (этап 8)
   Итог месяца и года: лучшие дни и недели, куда ушло время, что менялось, цели, настроение, решения, уроки, деньги в подходах, люди.
   Всё считается заново из живых данных (подходы, чек-ины, цели — только чтение; модули Компаса — через их API). Сохранение итога
   (твои слова + срез цифр) лежит в state.compass.recap.generated['ГГГГ-ММ' | 'ГГГГ'] с меткой u и сливается между устройствами.
   API: window.CompassRecap { build(kind,key), saved(key) }. */
(function(){
'use strict';
var D=window.CompassData,B=D.main,E=D.esc;
var WD=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],WDL=['понедельникам','вторникам','средам','четвергам','пятницам','субботам','воскресеньям'];
var MS=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
var MN=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
var TOD=[['Утро 5–12',5,12],['День 12–18',12,18],['Вечер 18–24',18,24],['Ночь 0–5',0,5]];
var ui={kind:'month',key:D.iso().slice(0,7),note:{},msg:''};

function p2(n){return(n<10?'0':'')+n}
function pl(n,a,b,c){var m=Math.abs(n)%100,k=m%10;return m>10&&m<20?c:k===1?a:k>=2&&k<=4?b:c}
function fnum(n){return n>=10?String(Math.round(n)):n.toLocaleString('ru-RU',{maximumFractionDigits:1})}
function fd(iso){return iso.slice(8)+'.'+iso.slice(5,7)}
function today(){return D.iso()}
function dim(y,m){return new Date(y,m,0).getDate()}
function mondayOf(iso){var a=iso.split('-').map(Number),d=new Date(a[0],a[1]-1,a[2]),w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return D.iso(d)}
function shiftKey(kind,key,n){
  if(kind==='year')return String(+key+n);
  var y=+key.slice(0,4),m=+key.slice(5,7)-1+n;y+=Math.floor(m/12);m=((m%12)+12)%12;return y+'-'+p2(m+1);
}
function label(kind,key){return kind==='year'?key+' год':MN[+key.slice(5,7)-1]+' '+key.slice(0,4)}
function daysOf(kind,key){
  var out=[],t=today(),from,to;
  if(kind==='year'){from=key+'-01-01';to=key+'-12-31'}else{from=key+'-01';to=key+'-'+p2(dim(+key.slice(0,4),+key.slice(5,7)))}
  if(to>t)to=t;if(from>to)return out;
  for(var d=from;d<=to;d=D.addDays(d,1))out.push(d);
  return out;
}

/* ---------- сбор данных периода ---------- */
var cache={};
function sig(){var st=B.state(),w=(st.work&&st.work.log)||{},ck=st.checkins||{},t=today();
  return[D.rev||0,t,Object.keys(w).length,(w[t]||[]).length,Object.keys(ck).length,B.goals().length,B.xp(),st.updatedAt||0].join('|')}
function build(kind,key,noPrev){
  var sg=sig(),ck=kind+'|'+key+'|'+(noPrev?1:0);
  if(cache.sg!==sg){cache={sg:sg}}
  if(cache[ck])return cache[ck];
  return(cache[ck]=build0(kind,key,noPrev));
}
function build0(kind,key,noPrev){
  var days=daysOf(kind,key),o={kind:kind,key:key,days:days.length,sets:0,min:0,active:0,xp:0,streakMax:0,best:[],weeks:[],wd:[],tod:[],months:[],
    mood:{n:0,avgMood:null,avgEnergy:null,hi:null,lo:null,hiN:0,loN:0,top:[]},goals:{},dec:{},les:{},con:{},money:{},ppl:{},prev:null};
  var wk={},wdS=[0,0,0,0,0,0,0],wdN=[0,0,0,0,0,0,0],tod=[0,0,0,0],run=0,mon={},mSum=0,eSum=0,eN=0,hiS=0,hiN=0,loS=0,loN=0,moodDays=[];
  days.forEach(function(d){
    var logs=B.setsOn(d),n=logs.length,min=B.minutesOn(d),xp=B.xpOn(d),a=d.split('-').map(Number),w=(new Date(a[0],a[1]-1,a[2]).getDay()+6)%7;
    o.sets+=n;o.min+=min;o.xp+=xp;
    if(n){o.active++;run++;if(run>o.streakMax)o.streakMax=run}else run=0;
    if(n)o.best.push({d:d,n:n,min:min});
    var mk=mondayOf(d);wk[mk]=(wk[mk]||0)+n;
    wdS[w]+=n;wdN[w]++;
    logs.forEach(function(x){if(x&&+x.t){var h=new Date(+x.t).getHours();for(var i=0;i<4;i++)if(h>=TOD[i][1]&&h<TOD[i][2]){tod[i]++;break}}});
    var ym=d.slice(0,7);mon[ym]=mon[ym]||{ym:ym,sets:0,min:0,active:0};mon[ym].sets+=n;mon[ym].min+=min;if(n)mon[ym].active++;
    var ck=B.checkin(d);
    if(ck&&ck.mood){o.mood.n++;mSum+=+ck.mood;if(ck.energy){eSum+=+ck.energy;eN++}moodDays.push({d:d,mood:+ck.mood,en:+ck.energy||0,n:n});
      if(ck.mood>=4){hiS+=n;hiN++}else if(ck.mood<=2){loS+=n;loN++}}
  });
  o.tasks=days.length?B.timeByTask(days[0],days[days.length-1]):{total:0,sets:0,none:0,list:[]};
  o.best.sort(function(a,b){return b.n-a.n||b.min-a.min});o.best=o.best.slice(0,3);
  o.weeks=Object.keys(wk).map(function(k){return{from:k,to:D.addDays(k,6),n:wk[k]}}).filter(function(x){return x.n>0}).sort(function(a,b){return b.n-a.n}).slice(0,3);
  o.wd=wdS.map(function(s,i){return{l:WD[i],avg:wdN[i]?s/wdN[i]:0,sum:s,n:wdN[i]}});
  var ts=tod[0]+tod[1]+tod[2]+tod[3];o.tod=TOD.map(function(t,i){return{l:t[0],n:tod[i],share:ts?tod[i]/ts:0}});o.todTotal=ts;
  if(kind==='year'){for(var m=1;m<=12;m++){var ym=key+'-'+p2(m);o.months.push(mon[ym]||{ym:ym,sets:0,min:0,active:0})}}
  if(o.mood.n){o.mood.avgMood=mSum/o.mood.n;o.mood.avgEnergy=eN?eSum/eN:null;o.mood.hiN=hiN;o.mood.loN=loN;o.mood.hi=hiN?hiS/hiN:null;o.mood.lo=loN?loS/loN:null;
    o.mood.top=moodDays.sort(function(a,b){return b.mood+b.en/10-a.mood-a.en/10||b.n-a.n}).slice(0,3)}
  /* цели */
  var gs=B.goals();
  o.goals={active:gs.filter(function(g){return!g.status||g.status==='active'}).length,done:gs.filter(function(g){return g.status==='done'}).length,
    created:gs.filter(function(g){return String(g.created||'').indexOf(key)===0}).length,
    ms:gs.reduce(function(s,g){return s+(g.milestones||[]).filter(function(m){return m.done}).length},0)};
  /* решения */
  var CD=window.CompassDecisions,all=CD?CD.list():[],made=all.filter(function(r){return String(r.created).indexOf(key)===0}),
    cl=all.filter(function(r){return r.outcome&&r.outcome.result&&String(r.outcome.at||'').indexOf(key)===0}),hits=cl.filter(function(r){return r.outcome.result!=='worse'}).length;
  o.dec={made:made.length,closed:cl.length,hits:hits,worse:cl.length-hits,cal:CD?CD.calibration():null};
  /* уроки и Конституция */
  var ls=D.list('lessons'),c=D.root().constitution;
  o.les={created:ls.filter(function(l){return String(l.created).indexOf(key)===0}).length,total:ls.length,helped:ls.reduce(function(s,l){return s+(+l.helped||0)},0)};
  o.con={reviews:(c.history||[]).filter(function(h){return String(h.at).indexOf(key)===0}).length,items:c.principles.length+c.redlines.length+c.rules.length+c.bestSelf.length};
  /* деньги */
  var CP=window.CompassPrice,mm={n:0,bought:0,boughtSets:0,cleanMin:0,impulse:0,impulseSets:0,skipped:0,skippedSets:0};
  if(CP){var yms=kind==='year'?[1,2,3,4,5,6,7,8,9,10,11,12].map(function(m){return key+'-'+p2(m)}):[key];
    yms.forEach(function(ym){if(ym>today().slice(0,7))return;var r=CP.month(ym);Object.keys(mm).forEach(function(f){mm[f]+=r[f]||0})})}
  o.money=mm;
  /* люди */
  var pp=D.list('people'),CPe=window.CompassPeople;
  o.ppl={total:pp.length,added:pp.filter(function(p){return String(p.created).indexOf(key)===0}).length,
    talks:pp.reduce(function(s,p){return s+(p.talks||[]).filter(function(t){return String(t.date).indexOf(key)===0}).length},0),
    overdue:CPe&&key===today().slice(0,key.length)?CPe.overdue().length:null};
  if(!noPrev){var pk=shiftKey(kind,key,-1);o.prev=build(kind,pk,true)}
  return o;
}
function hasData(o){return o.sets>0||o.mood.n>0||o.dec.made>0||o.dec.closed>0||o.les.created>0||o.money.n>0||o.ppl.talks>0||o.ppl.added>0}

/* ---------- словесные выводы ---------- */
function delta(cur,prev){
  if(!(prev>0))return cur>0?'':null;
  var d=Math.round((cur-prev)/prev*100);return d===0?'как раньше':(d>0?'▲ '+d+'%':'▼ '+(-d)+'%');
}
function isLive(o){return o.key===today().slice(0,o.key.length)}
function story(o){
  var s=[],pv=isLive(o)?null:o.prev;
  if(o.sets){
    if(pv&&pv.sets>0){var d=Math.round((o.sets-pv.sets)/pv.sets*100);
      s.push('Подходов '+(d>=0?'на '+d+'% больше':'на '+(-d)+'% меньше')+', чем в '+(o.kind==='year'?'прошлом году':'прошлом месяце')+'.')}
    if(o.best[0])s.push('Лучший день: '+fd(o.best[0].d)+' — '+o.best[0].n+' '+pl(o.best[0].n,'подход','подхода','подходов')+'.');
    if(o.weeks[0])s.push('Лучшая неделя: '+fd(o.weeks[0].from)+'–'+fd(o.weeks[0].to)+', '+o.weeks[0].n+' '+pl(o.weeks[0].n,'подход','подхода','подходов')+'.');
    if(o.streakMax>=2)s.push('Самая длинная серия: '+o.streakMax+' '+pl(o.streakMax,'день','дня','дней')+' подряд.');
    if(o.todTotal>=10){var t=o.tod.slice().sort(function(a,b){return b.n-a.n})[0];s.push('Больше всего подходов в слоте «'+t.l.split(' ')[0].toLowerCase()+'» ('+Math.round(t.share*100)+'%).')}
    if(o.days>=21){var w=o.wd.map(function(x,i){return{i:i,avg:x.avg,n:x.n}}).filter(function(x){return x.n>=3}).sort(function(a,b){return b.avg-a.avg});
      if(w.length>=2&&w[0].avg>0)s.push('Сильнее всего ты работаешь по '+WDL[w[0].i]+' (в среднем '+fnum(w[0].avg)+' подх.), слабее всего — по '+WDL[w[w.length-1].i]+' ('+fnum(w[w.length-1].avg)+').')}
  }
  if(o.mood.hiN>=3&&o.mood.loN>=3&&o.mood.hi!==null&&o.mood.lo!==null)s.push('В дни с настроением 4–5 ты делаешь в среднем '+fnum(o.mood.hi)+' подх., в дни с 1–2 — '+fnum(o.mood.lo)+'.');
  if(o.dec.closed)s.push('Сверено решений: '+o.dec.closed+', прогноз сбылся в '+o.dec.hits+'.');
  if(o.money.bought>0&&o.money.impulse>0)s.push('Импульсивные траты: '+Math.round(o.money.impulse/o.money.bought*100)+'% от потраченного ('+fnum(o.money.impulseSets)+' подх.).');
  if(o.money.skipped>0)s.push('Отказался от покупок на '+D.fmtMoney(o.money.skipped)+(o.money.skippedSets?' ('+fnum(o.money.skippedSets)+' подх. сохранено)':'')+'.');
  if(o.les.created)s.push('Новых уроков: '+o.les.created+'.');
  if(o.ppl.talks)s.push('Записано разговоров с людьми: '+o.ppl.talks+'.');
  return s;
}
function toText(o,note){
  var L=['Итог: '+label(o.kind,o.key),'Подходов: '+o.sets+' ('+D.fmtHours(o.min)+' чистой работы), активных дней '+o.active+' из '+o.days];
  story(o).forEach(function(x){L.push('• '+x)});
  if(note&&note.best)L.push('Главное: '+note.best);
  if(note&&note.change)L.push('Что меняю: '+note.change);
  return L.join('\n');
}

/* ---------- отрисовка ---------- */
function bars(items,fmt,cls){
  var mx=0;items.forEach(function(x){if(x.v>mx)mx=x.v});
  return items.map(function(x){return'<div class="rb"><span class="rb-l">'+E(x.l)+'</span><span class="rb-t"><span class="bar '+(cls||'h')+'" style="display:block;width:'+(mx?Math.max(x.v?3:0,Math.round(x.v/mx*100)):0)+'%"></span></span><span class="rb-v">'+E(fmt(x))+'</span></div>'}).join('');
}
function taskBars(items,fmt){
  var mx=0;items.forEach(function(x){if(x.v>mx)mx=x.v});
  return items.map(function(x){return'<div class="rb" style="grid-template-columns:minmax(70px,38%) 1fr auto"><span class="rb-l" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+E(x.l)+'">'+E(x.l)+'</span><span class="rb-t"><span class="bar h" style="display:block;width:'+(mx?Math.max(x.v?3:0,Math.round(x.v/mx*100)):0)+'%"></span></span><span class="rb-v" style="white-space:nowrap;font-size:12px">'+E(fmt(x))+'</span></div>'}).join('');
}
function tasksCard(t,totalMin){
  var h='<div class="card"><h3>Время по задачам</h3>';
  if(!t||!t.list.length){return h+'<div class="hint">За период нет подходов с привязанной задачей. Выбирай задачу в Reality System: в ритуале входа, в строке «Сейчас» или в расписании дня.</div>'+(t&&t.none?'<div class="row"><span>Без задачи</span><b>'+E(D.fmtHours(t.none))+'</b></div>':'')+'</div>'}
  var all=t.total||totalMin||1,rows=t.list.slice(0,8).map(function(x){return{l:x.name,v:x.min,m:x}});
  h+='<div class="hint" style="margin-bottom:6px">Чистая работа по задачам за период</div>'+taskBars(rows,function(x){return D.fmtHours(x.v)+' · '+Math.round(x.v/all*100)+'%'});
  t.list.slice(0,3).forEach(function(x){if(x.subs.length)h+='<div class="hint" style="margin:8px 0 2px">'+E(x.name)+'</div>'+x.subs.slice(0,4).map(function(y){return'<div class="row"><span>› '+E(y.name)+'</span><b>'+E(D.fmtHours(y.min))+' · '+y.sets+' '+pl(y.sets,'подход','подхода','подходов')+'</b></div>'}).join('')});
  if(t.list.length>8)h+='<div class="hint" style="margin-top:6px">Ещё задач: '+(t.list.length-8)+'</div>';
  if(t.none)h+='<div class="row" style="margin-top:6px"><span>Без задачи</span><b>'+E(D.fmtHours(t.none))+' · '+Math.round(t.none/all*100)+'%</b></div>';
  return h+'</div>'}
function dl(v){return v===null?'':' <span class="st2 '+(/▲/.test(v)?'good':/▼/.test(v)?'bad':'')+'">'+v+'</span>'}
function savedRec(key){return D.root().recap.generated[key]||null}
function noteOf(key){
  if(!ui.note[key]){var s=savedRec(key);ui.note[key]={best:s&&s.best||'',change:s&&s.change||''}}
  return ui.note[key];
}
function render(el){
  var kind=ui.kind,key=ui.key,o=build(kind,key),n=noteOf(key),sv=savedRec(key),pv=isLive(o)?null:o.prev;
  var h='<div class="h1">Жизнь за год</div><div class="sub">Итоги по данным всех модулей: что было, что менялось, что оставить и что поменять.</div>'+
   '<div class="tabs"><button class="'+(kind==='month'?'on':'')+'" data-a="kind" data-v="month">Месяц</button><button class="'+(kind==='year'?'on':'')+'" data-a="kind" data-v="year">Год</button></div>'+
   '<div class="btnrow" style="align-items:center"><button class="btn sm" style="margin-left:0" data-a="prev">←</button><b style="min-width:160px;text-align:center">'+E(label(kind,key))+'</b><button class="btn sm" style="margin-left:0" data-a="next"'+(shiftKey(kind,key,1)>today().slice(0,key.length)?' disabled':'')+'>→</button></div>';
  if(ui.msg)h+='<div class="card note"><b>'+ui.msg+'</b></div>';
  if(!hasData(o)){
    return el.innerHTML=h+'<div class="card note"><b>За этот период данных нет.</b> Итоги появятся, когда будут подходы, чек-ины, решения или траты. Можно переключиться на другой период.</div>',bind(el);
  }
  var lead='<div class="grid"><div class="card"><h3>Подходов</h3><div class="big">'+o.sets+'</div>'+(pv?dl(delta(o.sets,pv.sets)):'')+'<div class="row"><span>Чистой работы</span><b>'+E(D.fmtHours(o.min))+'</b></div><div class="row"><span>Активных дней</span><b>'+o.active+' из '+o.days+'</b></div></div>'+
   '<div class="card"><h3>XP</h3><div class="big">'+Math.round(o.xp).toLocaleString('ru-RU')+'</div>'+(pv?dl(delta(o.xp,pv.xp)):'')+'<div class="row"><span>Серия подряд</span><b>'+o.streakMax+' '+pl(o.streakMax,'день','дня','дней')+'</b></div></div>'+
   '<div class="card"><h3>Настроение</h3><div class="big">'+(o.mood.avgMood!==null?fnum(o.mood.avgMood)+'<small> / 5</small>':'—')+'</div>'+(pv&&pv.mood.avgMood!==null&&o.mood.avgMood!==null?dl(delta(o.mood.avgMood,pv.mood.avgMood)):'')+'<div class="row"><span>Энергия</span><b>'+(o.mood.avgEnergy!==null?fnum(o.mood.avgEnergy)+' / 5':'—')+'</b></div><div class="row"><span>Чек-инов</span><b>'+o.mood.n+'</b></div></div></div>';
  h+=lead;
  var st=story(o);
  if(st.length)h+='<div class="card note"><h3>Главное</h3>'+st.map(function(x){return'<div class="it-s" style="color:var(--text-main);padding:3px 0">• '+E(x)+'</div>'}).join('')+'</div>';
  if(o.sets){
    if(kind==='year')h+='<div class="card"><h3>По месяцам</h3>'+bars(o.months.map(function(m){return{l:MS[+m.ym.slice(5)-1],v:m.sets,m:m}}),function(x){return String(x.v)})+'</div>';
    h+='<div class="card"><h3>Лучшие дни и недели</h3>'+o.best.map(function(x,i){return'<div class="row"><span>'+(i+1)+'. '+fd(x.d)+'</span><b>'+x.n+' '+pl(x.n,'подход','подхода','подходов')+' · '+E(D.fmtHours(x.min))+'</b></div>'}).join('')+
      '<div class="hint" style="margin:8px 0 2px">Недели</div>'+o.weeks.map(function(x,i){return'<div class="row"><span>'+(i+1)+'. '+fd(x.from)+'–'+fd(x.to)+'</span><b>'+x.n+' '+pl(x.n,'подход','подхода','подходов')+'</b></div>'}).join('')+'</div>';
    h+='<div class="card"><h3>Куда ушло время</h3><div class="hint" style="margin-bottom:6px">Подходов по дням недели (в среднем за день)</div>'+bars(o.wd.map(function(x){return{l:x.l,v:x.avg}}),function(x){return fnum(x.v)})+
      (o.todTotal?'<div class="hint" style="margin:10px 0 6px">Время суток</div>'+bars(o.tod.map(function(x){return{l:x.l.split(' ')[0],v:x.n,s:x.share}}),function(x){return Math.round(x.s*100)+'%'},'c'):'')+'</div>';
    h+=tasksCard(o.tasks,o.min);
  }
  if(o.mood.top.length)h+='<div class="card"><h3>Лучшие по самочувствию дни</h3>'+o.mood.top.map(function(x){return'<div class="row"><span>'+fd(x.d)+'</span><b>настроение '+x.mood+(x.en?' · энергия '+x.en:'')+' · '+x.n+' подх.</b></div>'}).join('')+'</div>';
  h+='<div class="grid">';
  h+='<div class="card"><h3>Цели</h3><div class="row"><span>Активных сейчас</span><b>'+o.goals.active+'</b></div><div class="row"><span>Создано за период</span><b>'+o.goals.created+'</b></div><div class="row"><span>Достигнуто (всего)</span><b>'+o.goals.done+'</b></div><div class="row"><span>Этапов отмечено (всего)</span><b>'+o.goals.ms+'</b></div></div>';
  var cal=o.dec.cal;
  h+='<div class="card"><h3>Решения</h3><div class="row"><span>Принято</span><b>'+o.dec.made+'</b></div><div class="row"><span>Сверено</span><b>'+o.dec.closed+(o.dec.closed?' · сбылось '+o.dec.hits:'')+'</b></div>'+
    (cal&&cal.enough?'<div class="row"><span>Оценка Брайера (всё время)</span><b>'+cal.brier.toFixed(2)+'</b></div>':'<div class="hint">Калибровка: данных мало (нужно '+(cal?cal.min:10)+' сверенных).</div>')+'</div>';
  h+='<div class="card"><h3>Уроки и правила</h3><div class="row"><span>Новых уроков</span><b>'+o.les.created+'</b></div><div class="row"><span>Всего в банке</span><b>'+o.les.total+'</b></div><div class="row"><span>Помогло раз (всё время)</span><b>'+o.les.helped+'</b></div><div class="row"><span>Пересмотров Конституции</span><b>'+o.con.reviews+'</b></div></div>';
  if(window.CompassPrice){var m=o.money;h+='<div class="card"><h3>Деньги в подходах</h3><div class="row"><span>Потрачено</span><b>'+E(D.fmtMoney(m.bought))+(m.boughtSets?' · '+fnum(m.boughtSets)+' подх.':'')+'</b></div><div class="row"><span>Импульсы</span><b>'+E(D.fmtMoney(m.impulse))+(m.bought?' ('+Math.round(m.impulse/m.bought*100)+'%)':'')+'</b></div><div class="row"><span>Сэкономлено</span><b>'+E(D.fmtMoney(m.skipped))+'</b></div>'+(m.bought&&o.sets&&m.boughtSets?'<div class="row"><span>Покупки «съели» подходов</span><b>'+Math.round(m.boughtSets/o.sets*100)+'%</b></div>':'')+'</div>'}
  h+='<div class="card"><h3>Люди</h3><div class="row"><span>В списке</span><b>'+o.ppl.total+'</b></div><div class="row"><span>Добавлено за период</span><b>'+o.ppl.added+'</b></div><div class="row"><span>Разговоров записано</span><b>'+o.ppl.talks+'</b></div>'+(o.ppl.overdue!==null?'<div class="row"><span>Давно не писал сейчас</span><b>'+o.ppl.overdue+'</b></div>':'')+'</div>';
  h+='</div>';
  h+='<div class="card"><h3>Итог словами</h3><div class="form"><label class="fld">Что было главным<textarea rows="3" data-n="best" placeholder="Что получилось, чем гордишься">'+E(n.best)+'</textarea></label>'+
    '<label class="fld">Что меняю дальше<textarea rows="3" data-n="change" placeholder="Что оставить, что убрать, что попробовать">'+E(n.change)+'</textarea></label></div>'+
    '<div class="btnrow"><button class="btn pri" data-a="save">💾 Сохранить итог</button><button class="btn" data-a="copy">Скопировать текст</button></div>'+
    '<div class="hint">'+(sv?'Сохранён '+new Date(sv.u).toLocaleDateString('ru-RU')+'. Цифры в нём зафиксированы на момент сохранения, а на экране считаются заново.':'Сохранённый итог синхронизируется вместе с остальными данными и пригодится через год.')+'</div></div>';
  el.innerHTML=h;bind(el);
}
function keepScroll(fn){var m=document.getElementById('cp-main'),t=m?m.scrollTop:0;fn();if(m)m.scrollTop=t}
function draw(top){if(top)window.Compass.go('recap',true);else keepScroll(function(){window.Compass.go('recap',true)})}
function snap(o){return{sets:o.sets,min:o.min,active:o.active,days:o.days,xp:Math.round(o.xp),streakMax:o.streakMax,avgMood:o.mood.avgMood,avgEnergy:o.mood.avgEnergy,
  best:o.best[0]||null,bestWeek:o.weeks[0]||null,decMade:o.dec.made,decClosed:o.dec.closed,decHits:o.dec.hits,lessons:o.les.created,
  spent:o.money.bought,spentSets:Math.round(o.money.boughtSets*10)/10,impulse:o.money.impulse,skipped:o.money.skipped,talks:o.ppl.talks,goalsDone:o.goals.done}}
function copy(text){
  try{if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(text).then(function(){return true},function(){return fb()})}catch(e){}
  function fb(){try{var t=document.createElement('textarea');t.value=text;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();var ok=document.execCommand('copy');document.body.removeChild(t);return ok}catch(e){return false}}
  return Promise.resolve(fb());
}
function bind(el){
  el.onclick=function(e){
    var b=e.target.closest('[data-a]');if(!b||b.disabled)return;var a=b.getAttribute('data-a');
    switch(a){
      case'kind':var k=b.getAttribute('data-v');if(k!==ui.kind){ui.kind=k;ui.key=k==='year'?today().slice(0,4):today().slice(0,7);ui.msg=''}return draw(true);
      case'prev':ui.key=shiftKey(ui.kind,ui.key,-1);ui.msg='';return draw(true);
      case'next':ui.key=shiftKey(ui.kind,ui.key,1);ui.msg='';return draw(true);
      case'save':{
        var o=build(ui.kind,ui.key,true),n=noteOf(ui.key);
        D.root().recap.generated[ui.key]={u:Date.now(),kind:ui.kind,best:n.best.trim(),change:n.change.trim(),data:snap(o)};
        D.commit();ui.msg='💾 Итог сохранён.';return draw();
      }
      case'copy':{var o2=build(ui.kind,ui.key,true);return copy(toText(o2,noteOf(ui.key))).then(function(ok){ui.msg=ok?'📋 Текст итога скопирован.':'Не удалось скопировать: браузер запретил доступ к буферу.';draw()})}
    }
  };
  el.oninput=function(e){var k=e.target.getAttribute('data-n');if(k)noteOf(ui.key)[k]=e.target.value};
}

window.CompassRecap={build:build,saved:savedRec,story:story};
window.Compass.register({id:'recap',icon:'🎞️',title:'Жизнь за год',short:'Год',
  render:render,
  refresh:function(el){var a=document.activeElement;if(a&&el.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;keepScroll(function(){render(el)})}});
})();
