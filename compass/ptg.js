/* Компас · ptg.js — расчёты по «Людям» без интерфейса (этап 7)
   Грузится и в Компасе, и в основном приложении (лениво, как match.js). Ничего не пишет, только читает state.compass.people.
   window.CompassPeopleTg:
     list(state)            — активные люди
     status(p, iso)         — {since, due, over, bd:{days,age,date}} для карточки и списков
     events(state, now)     — события для Telegram-расписания основного приложения [{kind,id,at,text}]
     summary(state)         — компактный список для воркера (команда /people): [{n,l,c,b}]
     fmt(items, iso)        — текст ответа на /people из компактного списка
     text(state, now)       — fmt для режима «из приложения»
   Дата рождения: 'ГГГГ-ММ-ДД' или '--ММ-ДД' (год неизвестен). */
(function(){
'use strict';
function p2(n){return String(n).padStart(2,'0')}
function isoOf(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function parse(iso){var a=String(iso).split('-').map(Number);return new Date(a[0],a[1]-1,a[2])}
function addDays(iso,n){var d=parse(iso);d.setDate(d.getDate()+n);return isoOf(d)}
function diff(a,b){return Math.round((parse(b)-parse(a))/86400000)}
function plural(n,a,b,c){var m=Math.abs(n)%100,k=m%10;return m>10&&m<20?c:k===1?a:k>=2&&k<=4?b:c}

/* ближайший день рождения от iso: {days,age,date} или null */
function nextBd(bd,iso){
  var m=/^(\d{4}|--)-(\d{2})-(\d{2})$/.exec(bd||'');if(!m)return null;
  var y=+iso.slice(0,4),mo=+m[2],d=+m[3];
  function at(yy){var dd=d;if(mo===2&&d===29&&!(yy%4===0&&(yy%100!==0||yy%400===0)))dd=28;return yy+'-'+p2(mo)+'-'+p2(dd)}
  var t=at(y);if(t<iso)t=at(y+1);
  return{days:diff(iso,t),date:t,age:m[1]==='--'?null:+t.slice(0,4)-(+m[1])};
}
function status(p,iso){
  var last=p.lastContact||p.created||iso,cad=+p.cadenceDays||0,snooze=p.snoozeUntil||'';
  var since=diff(last,iso),due=cad>0?addDays(last,cad):'',over=cad>0?diff(due,iso):-1;
  if(snooze&&snooze>iso)over=-1;
  return{since:since,due:due,over:over,cad:cad,bd:nextBd(p.birthday,iso)};
}
function list(state){var c=state&&state.compass;return(c&&Array.isArray(c.people)?c.people:[]).filter(function(p){return p&&!p.deleted&&p.name})}

function who(p){return p.name}
function digest(people,iso,skipBd){
  var rows=[];
  people.forEach(function(p){
    if(p.tgRemind===false)return;
    var s=status(p,iso);if(!(s.over>=0))return;
    if(skipBd&&s.bd&&s.bd.days===0)return;
    rows.push({p:p,s:s});
  });
  rows.sort(function(a,b){return b.s.over-a.s.over});
  return rows;
}
function events(state,now){
  var c=state&&state.compass;if(!c)return[];
  if(c.settings&&c.settings.tgReminders===false)return[];
  var people=list(state).filter(function(p){return p.tgRemind!==false}),out=[];if(!people.length)return[];
  var d0=new Date(now);d0.setHours(0,0,0,0);
  [0,1].forEach(function(dd){
    var base=new Date(d0.getFullYear(),d0.getMonth(),d0.getDate()+dd).getTime(),iso=isoOf(new Date(base));
    function add(id,h,text){var at=base+h*3600000;if(at>now-60000)out.push({kind:'ppl',id:id,at:at,text:text})}
    people.forEach(function(p){
      var b=nextBd(p.birthday,iso);if(!b)return;
      if(b.days===0){
        var like=(p.likes||[]).slice(0,3).join(', ');
        add('pb'+iso+'-'+p.id,9,'🎂 Сегодня день рождения: '+who(p)+(b.age?' ('+b.age+')':'')+'. Напиши или позвони.'+(like?'\nЛюбит: '+like+'.':''));
      }else if(b.days===1)add('pe'+iso+'-'+p.id,20,'🎁 Завтра день рождения: '+who(p)+(b.age?' ('+b.age+')':'')+'. Время подумать о поздравлении.');
    });
    var rows=digest(people,iso,true);
    if(rows.length){
      var t='🫂 Давно не писал:\n'+rows.slice(0,6).map(function(r){return'• '+who(r.p)+' — '+r.s.since+' '+plural(r.s.since,'день','дня','дней')+' (хотел раз в '+r.s.cad+')'}).join('\n');
      if(rows.length>6)t+='\nи ещё '+(rows.length-6);
      add('pd'+iso,10,t);
    }
  });
  return out;
}
function summary(state){
  return list(state).slice(0,150).map(function(p){return{n:p.name,l:p.lastContact||p.created||'',c:+p.cadenceDays||0,b:p.birthday||'',s:p.snoozeUntil||''}});
}
/* общий формат для /people: items = summary(), iso = сегодня */
function fmt(items,iso){
  if(!items||!items.length)return'Список людей пуст. Добавь их в Компасе → «Люди».';
  var over=[],bds=[];
  items.forEach(function(x){
    var s=status({lastContact:x.l,cadenceDays:x.c,birthday:x.b,snoozeUntil:x.s},iso);
    if(s.over>=0)over.push({n:x.n,since:s.since,cad:s.cad,over:s.over});
    if(s.bd&&s.bd.days<=30)bds.push({n:x.n,days:s.bd.days,age:s.bd.age,date:s.bd.date});
  });
  over.sort(function(a,b){return b.over-a.over});bds.sort(function(a,b){return a.days-b.days});
  var L=[];
  if(over.length)L.push('🫂 Давно не писал:\n'+over.slice(0,8).map(function(r){return'• '+r.n+' — '+r.since+' '+plural(r.since,'день','дня','дней')+' (хотел раз в '+r.cad+')'}).join('\n')+(over.length>8?'\nи ещё '+(over.length-8):''));
  else L.push('🫂 Все на связи: просроченных контактов нет.');
  if(bds.length)L.push('🎂 Дни рождения (30 дней):\n'+bds.slice(0,8).map(function(r){return'• '+r.n+' — '+(r.days===0?'сегодня':r.days===1?'завтра':'через '+r.days+' '+plural(r.days,'день','дня','дней'))+' ('+r.date.slice(8)+'.'+r.date.slice(5,7)+(r.age?', '+r.age:'')+')'}).join('\n'));
  return L.join('\n\n');
}
function text(state,now){return fmt(summary(state),isoOf(new Date(now||Date.now())))}

window.CompassPeopleTg={list:list,status:status,nextBd:nextBd,events:events,summary:summary,fmt:fmt,text:text,addDays:addDays,diff:diff,isoOf:isoOf,plural:plural};
})();
