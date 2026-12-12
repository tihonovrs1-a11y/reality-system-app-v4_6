/* 🌅 Обязательный утренний квест — ЯДРО (этап 1; пауза добавлена на этапе 2; интерфейс — quest-ui.js).
   Правила:
   • В `hour`:00 (по умолчанию 9:00) нового календарного дня квест появляется сам — «Завершить день» нажимать не нужно.
   • Если приложение открыто позже 9:00, квест появляется при первом открытии (день определяется по локальной дате).
   • (v9.9.38) Непройденный квест НЕ сгорает: он остаётся обязательным в любое время суток (в т.ч. до 9:00 нового дня), новый поверх него не
     создаётся. Если непройденный квест прошлого дня пройден уже после наступления часа нового дня, он засчитывается и за новый день (`cov`).
   • (v9.9.38) rsMQ.why() объясняет, почему квест сейчас есть/нет; проверка идёт и в скрытой вкладке (тик Web Worker `rsPulse`).
   • Квест — список пунктов; пункт засчитывается ТОЛЬКО когда его таймер (min минут) дошёл до конца.
   • Пункты идут строго по очереди: следующий можно запустить после окончания предыдущего; одновременно идёт один.
   • Следующий пункт НИКОГДА не стартует сам: только по нажатию. Идущий таймер можно поставить на паузу (st:'pause', rem — остаток).
   • Таймер хранится как абсолютные метки времени (t0/t1) — переживает перезагрузку страницы и закрытие вкладки.
   • Пункты редактируемые, у каждого профиля свои (ключи localStorage получают префикс профиля из profile-src/loader.js).
     Профиль «main» получает набор по умолчанию (3 × 15 мин); у остальных профилей список пуст — квест выключен, пока человек
     сам не добавит пункты.
   Хранение: rs_mq_cfg = {v,on,hour,items:[{id,title,min}],u,ut}; rs_mq_day = {iso,items:[{id,title,min,st,t0,t1,rem,u}],doneAt,cov,ut}
   (v9.9.38, этап 5) u — метка последней правки пункта (мс), ut — метка последней правки настроек/состава пунктов дня; по ним устройства
   сливают данные (syncMerge): done необратим, иначе побеждает более поздняя правка, одновременно идёт один пункт (остаётся запущенный раньше).
   st: 'idle' | 'run' | 'pause' | 'done'. Публичный API: window.rsMQ (см. внизу). События: window 'rsmq' (detail:{type}). */
(function(root){
'use strict';
if(root.rsMQ) return;
var KC='rs_mq_cfg', KD='rs_mq_day', MAXI=12, MINMIN=1, MAXMIN=240;
var DEFAULT_ITEMS=[
  {id:'read',  title:'Чтение вслух',          min:15},
  {id:'script',title:'Написание сценария',    min:15},
  {id:'voice', title:'Озвучка сценария',      min:15}
];
function ls(){ try{ return root.localStorage; }catch(e){ return null; } }
function js(k,d){ try{ var v=JSON.parse(ls().getItem(k)); return v==null?d:v; }catch(e){ return d; } }
function jset(k,v){ try{ ls().setItem(k,JSON.stringify(v)); return true; }catch(e){ return false; } }
function p2(n){ return n<10?'0'+n:''+n; }
function isoOf(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
function isMain(){ try{ return !root.rsProfile || root.rsProfile.isMain!==false; }catch(e){ return true; } }
function emit(type){ try{ if(typeof root.CustomEvent==='function' && root.dispatchEvent) root.dispatchEvent(new root.CustomEvent('rsmq',{detail:{type:type}})); }catch(e){} }
function clean(list){
  var out=[], seen={};
  (Array.isArray(list)?list:[]).forEach(function(x){
    if(!x||out.length>=MAXI) return;
    var t=String(x.title==null?'':x.title).trim().slice(0,80); if(!t) return;
    var m=Math.round(+x.min); if(!(m>=MINMIN)) m=15; if(m>MAXMIN) m=MAXMIN;
    var id=String(x.id||'').replace(/[^a-z0-9_-]/gi,'').slice(0,24)||('i'+Math.random().toString(36).slice(2,8));
    while(seen[id]) id=id+'x'; seen[id]=1;
    out.push({id:id,title:t,min:m});
  });
  return out;
}
/* ---------- настройки ---------- */
function cfg(){
  var c=js(KC,null);
  if(!c||c.v!==1){
    c={v:1,on:true,hour:9,items:isMain()?DEFAULT_ITEMS.map(function(x){return Object.assign({},x)}):[]};
    jset(KC,c);
  } else if(isMain()&&!c.u&&!(Array.isArray(c.items)&&c.items.length)){
    /* владелец ни разу не сохранял список, а он пуст (сбой/старая запись) — возвращаем набор по умолчанию, иначе квест молча «не включается» */
    c.items=DEFAULT_ITEMS.map(function(x){return Object.assign({},x)}); jset(KC,c);
  }
  var h=Math.round(+c.hour); if(!(h>=0&&h<=23)) h=9;
  return {v:1,on:c.on!==false,hour:h,items:clean(c.items),u:!!c.u,ut:+c.ut||0};
}
function setCfg(p){
  var c=cfg(); p=p||{};
  if('on' in p) c.on=!!p.on;
  if('hour' in p){ var h=Math.round(+p.hour); if(h>=0&&h<=23) c.hour=h; }
  if('items' in p){
    c.u=true;
    /* пункт без id (из редактора) узнаём по названию среди прежних, чтобы не терять пункт «в работе»/«выполнено» */
    var old=c.items.slice(), byTitle={};
    old.forEach(function(x){ byTitle[x.title]=x.id; });
    var inc=(Array.isArray(p.items)?p.items:[]).map(function(x){
      if(x&&!x.id&&byTitle[String(x.title||'').trim().slice(0,80)]){ x=Object.assign({},x,{id:byTitle[String(x.title).trim().slice(0,80)]}); }
      return x; });
    c.items=clean(inc); syncToday(c.items);
  }
  c.ut=Date.now(); jset(KC,c); emit('cfg'); return c;
}
/* ---------- квест текущего дня ---------- */
function day(){ var d=js(KD,null); return (d&&d.iso&&Array.isArray(d.items))?d:null; }
function saveDay(d){ jset(KD,d); }
function reached(now){ var d=new Date(now); return d.getHours()>=cfg().hour; }
/* создать квест сегодняшнего дня, если уже наступило время и его ещё нет */
function ensure(now){
  now=now==null?Date.now():now;
  var c=cfg(), iso=isoOf(new Date(now)), d=day();
  if(d&&d.iso===iso) return d;
  /* непройденный квест прошлых дней остаётся обязательным; новый поверх него не добавляется */
  if(d&&d.items.length&&!d.doneAt&&c.on) return d;
  /* квест прошлого дня пройден уже после наступления часа нового дня — он засчитан и за сегодня */
  if(d&&d.doneAt&&d.cov===iso) return d;
  if(!c.on||!c.items.length||!reached(now)) return null;
  d={iso:iso,doneAt:0,ut:0,items:c.items.map(function(x){return {id:x.id,title:x.title,min:x.min,st:'idle',t0:0,t1:0,u:0};})};
  saveDay(d); emit('new'); return d;
}
/* правка списка в течение дня: пункты «в работе» и «выполнено» не трогаем, остальные пересобираем по новому списку */
function syncToday(items){
  var d=day(), iso=isoOf(new Date()); if(!d||d.iso!==iso) return;
  if(d.doneAt) return; /* квест дня уже пройден — правки действуют со следующего дня */
  var keep=d.items.filter(function(x){return x.st!=='idle';}), ids={};
  keep.forEach(function(x){ids[x.id]=1;});
  var rest=items.filter(function(x){return !ids[x.id];}).map(function(x){return {id:x.id,title:x.title,min:x.min,st:'idle',t0:0,t1:0,u:0};});
  d.items=keep.concat(rest); d.ut=Date.now();
  if(!d.items.length){ saveDay({iso:iso,doneAt:0,ut:Date.now(),items:[]}); return; }
  d.doneAt=d.items.every(function(x){return x.st==='done';})?(d.doneAt||Date.now()):0;
  saveDay(d);
}
/* обновить состояние по часам: закончившиеся таймеры → «выполнено»; все выполнены → doneAt */
function tick(now){
  now=now==null?Date.now():now;
  var d=ensure(now); if(!d) return null;
  var ch=false, fin=false;
  d.items.forEach(function(x){ if(x.st==='run'&&now>=x.t1){ x.st='done'; x.u=now; ch=true; fin=true; } });
  if(d.items.length&&!d.doneAt&&d.items.every(function(x){return x.st==='done';})){
    d.doneAt=now; ch=true;
    var nowIso=isoOf(new Date(now)); if(d.iso!==nowIso&&reached(now)) d.cov=nowIso;
  }
  if(ch){ saveDay(d); emit(d.doneAt?'complete':'item'); }
  return d;
}
/* нужно ли сейчас закрывать интерфейс (используется этапом 2) */
function required(now){
  now=now==null?Date.now():now;
  var c=cfg(); if(!c.on||!c.items.length) return false;
  var d=tick(now); if(!d||!d.items.length) return false;
  return !d.doneAt;
}
/* индекс пункта, у которого сейчас идёт таймер или стоит пауза (активный) */
function active(d){ for(var i=0;i<d.items.length;i++) if(d.items[i].st==='run'||d.items[i].st==='pause') return i; return -1; }
/* какой пункт можно запустить сейчас: первый «idle», если перед ним всё выполнено и нет активного */
function nextIdx(d){
  if(active(d)>=0) return -1;
  for(var i=0;i<d.items.length;i++){ if(d.items[i].st==='idle') return i; if(d.items[i].st!=='done') return -1; }
  return -1;
}
/* запуск таймера пункта i. Возвращает {ok:true} или {ok:false,why} */
function start(i,now){
  now=now==null?Date.now():now;
  var d=tick(now); if(!d) return {ok:false,why:'noquest'};
  if(d.doneAt) return {ok:false,why:'complete'};
  if(active(d)>=0) return {ok:false,why:'busy'};
  var n=nextIdx(d);
  if(n<0||(i!=null&&i!==n)) return {ok:false,why:'order',next:n};
  var it=d.items[n]; it.st='run'; it.t0=now; it.t1=now+it.min*60000; it.rem=0; it.u=now;
  saveDay(d); emit('start'); return {ok:true,idx:n,t1:it.t1};
}
/* пауза идущего таймера: остаток запоминается */
function pause(now){
  now=now==null?Date.now():now;
  var d=tick(now); if(!d) return {ok:false,why:'noquest'};
  var i=active(d); if(i<0||d.items[i].st!=='run') return {ok:false,why:'notrunning'};
  var it=d.items[i]; it.rem=Math.max(1000,it.t1-now); it.st='pause'; it.u=now;
  saveDay(d); emit('pause'); return {ok:true,idx:i,rem:it.rem};
}
/* продолжить с паузы: отсчёт идёт с запомненного остатка */
function resume(now){
  now=now==null?Date.now():now;
  var d=tick(now); if(!d) return {ok:false,why:'noquest'};
  var i=active(d); if(i<0||d.items[i].st!=='pause') return {ok:false,why:'notpaused'};
  var it=d.items[i]; it.st='run'; it.t1=now+(it.rem||it.min*60000); it.rem=0; it.u=now;
  saveDay(d); emit('resume'); return {ok:true,idx:i,t1:it.t1};
}
/* сводка для интерфейса */
function status(now){
  now=now==null?Date.now():now;
  var c=cfg(), d=tick(now);
  var st={enabled:c.on&&c.items.length>0,hour:c.hour,has:!!d,required:false,complete:false,idx:-1,next:-1,left:0,paused:false,done:0,total:0,items:[],late:false,iso:''};
  if(!d) return st;
  st.iso=d.iso; st.late=!d.doneAt&&d.iso!==isoOf(new Date(now));
  st.total=d.items.length;
  st.items=d.items.map(function(x){
    var left=x.st==='run'?Math.max(0,x.t1-now):(x.st==='pause'?(x.rem||0):(x.st==='idle'?x.min*60000:0));
    return {id:x.id,title:x.title,min:x.min,st:x.st,t0:x.t0,t1:x.t1,left:left};});
  st.done=d.items.filter(function(x){return x.st==='done';}).length;
  st.complete=!!d.doneAt; st.required=st.enabled&&!st.complete&&st.total>0;
  st.idx=active(d); st.next=nextIdx(d);
  if(st.idx>=0){ st.left=st.items[st.idx].left; st.paused=d.items[st.idx].st==='pause'; }
  return st;
}
/* почему квест сейчас есть / нет (для редактора и отладки) */
function why(now){
  now=now==null?Date.now():now;
  var c=cfg(), d=tick(now), iso=isoOf(new Date(now)), h=p2(c.hour)+':00';
  if(!c.on) return {code:'off',text:'Квест выключен: снята галочка «Квест включён».'};
  if(!c.items.length) return {code:'noitems',text:'В списке нет пунктов — квесту нечего показывать.'};
  if(d&&d.items.length&&!d.doneAt) return d.iso===iso?{code:'active',text:'Квест на сегодня создан и ещё не пройден.'}:{code:'debt',text:'Не пройден квест за '+d.iso+': он остаётся обязательным, новый поверх него не добавляется.'};
  if(d&&d.doneAt&&(d.iso===iso||d.cov===iso)) return {code:'done',text:'Квест на сегодня пройден.'};
  if(!reached(now)) return {code:'before',text:'Сейчас раньше '+h+': новый квест появится в '+h+' сам, закрывать день не нужно.'};
  return {code:'none',text:'Квест должен был создаться ('+h+' уже наступило), но записи нет — открой приложение заново.'};
}
/* фоновый такт: 1 с, пока идёт таймер; иначе раз в 15 с (ловит наступление 9:00 и смену суток) */
var timer=null;
function loop(){
  var s=null; try{ s=status(); }catch(e){}
  var fast=!!(s&&s.idx>=0&&!s.paused);
  clearTimeout(timer); timer=setTimeout(loop,fast?1000:15000);
}
function wake(){ try{ status(); }catch(e){} }
try{ if(root.document&&root.addEventListener){ root.document.addEventListener('visibilitychange',function(){ if(!root.document.hidden) wake(); }); root.document.addEventListener('resume',wake); root.addEventListener('focus',wake); root.addEventListener('pageshow',wake); root.addEventListener('online',wake); } }catch(e){}
/* тик Web Worker приложения срабатывает и в скрытой/замороженной вкладке — в 9:00 квест создаётся без участия пользователя */
try{ if(root.rsPulse&&root.rsPulse.add){ var lp=0; root.rsPulse.add(function(){ var n=Date.now(); if(n-lp>=3000){ lp=n; wake(); } }); } }catch(e){}
if(typeof root.setTimeout==='function') loop();

/* ================= синхронизация между устройствами (этап 5) =================
   Склейка двух состояний квеста (локального и облачного). Правила (одинаковы на обеих сторонах, поэтому устройства сходятся):
   • настройки (вкл/час/пункты): побеждает более поздняя правка (ut); ни разу не сохранённые (ut=0) не затирают сохранённые;
   • день: разные даты — побеждает более новая, КРОМЕ случая «старый квест не пройден, а новый ещё не тронут» — тогда остаётся долг;
     одна дата — слияние по пунктам: done необратим; иначе побеждает более поздняя правка пункта (u); равенство — более «продвинутый» статус;
   • состав пунктов дня: если одно устройство правило список позже (ut) — его набор пунктов главный (но пункты в работе не теряются);
   • одновременно идёт один пункт: при конфликте остаётся запущенный раньше, второй возвращается в «ожидает». */
var RANK={idle:0,pause:1,run:2,done:3};
function canonItem(x){
  if(!x) return null; var id=String(x.id||'').replace(/[^a-z0-9_-]/gi,'').slice(0,24); if(!id) return null;
  var m=Math.round(+x.min); if(!(m>=MINMIN)) m=15; if(m>MAXMIN) m=MAXMIN;
  return {id:id,title:String(x.title==null?id:x.title).slice(0,80),min:m,st:RANK[x.st]!=null?x.st:'idle',t0:+x.t0||0,t1:+x.t1||0,rem:+x.rem||0,u:+x.u||0};
}
function canonDay(d){
  if(!d||!d.iso||!Array.isArray(d.items)) return null;
  var items=[], seen={}; d.items.forEach(function(x){ var c=canonItem(x); if(c&&!seen[c.id]){ seen[c.id]=1; items.push(c); } });
  return {iso:String(d.iso),doneAt:+d.doneAt||0,cov:d.cov?String(d.cov):'',ut:+d.ut||0,items:items};
}
function canonCfg(c){
  if(!c||typeof c!=='object') return null; var h=Math.round(+c.hour); if(!(h>=0&&h<=23)) h=9;
  return {v:1,on:c.on!==false,hour:h,items:clean(c.items),u:!!c.u,ut:+c.ut||0};
}
function J(o){ return JSON.stringify(o); }
function pickItem(a,b){
  if(!a) return b; if(!b) return a;
  var da=a.st==='done', db=b.st==='done';
  if(da!==db) return da?a:b;
  if(da&&db){ if(a.t1!==b.t1) return a.t1<b.t1?a:b; return J(a)<=J(b)?a:b; }
  /* оба запускали пункт независимо (разные t0) — остаётся запущенный раньше; пауза/продолжение t0 не меняют */
  if((a.st==='run'||a.st==='pause')&&(b.st==='run'||b.st==='pause')&&a.t0&&b.t0&&a.t0!==b.t0) return a.t0<b.t0?a:b;
  if(a.u!==b.u) return a.u>b.u?a:b;
  if(RANK[a.st]!==RANK[b.st]) return RANK[a.st]>RANK[b.st]?a:b;
  return J(a)<=J(b)?a:b;
}
function mergeCfg(a,b){
  if(!a) return b; if(!b) return a;
  var w; if(a.ut!==b.ut) w=a.ut>b.ut?a:b; else w=J(a)<=J(b)?a:b;
  var r=Object.assign({},w); r.u=!!(a.u||b.u); return r;
}
function resetItem(x,now){ x.st='idle'; x.t0=0; x.t1=0; x.rem=0; x.u=now; }
function mergeDay(a,b,now){
  if(!a) return b; if(!b) return a;
  if(a.iso!==b.iso){
    var nw=a.iso>b.iso?a:b, od=nw===a?b:a;
    var untouched=nw.items.every(function(i){ return i.st==='idle'&&!i.u; });
    if(!od.doneAt&&od.items.length&&untouched&&!nw.doneAt) return od;
    return nw;
  }
  var ma={}, mb={}; a.items.forEach(function(x){ma[x.id]=x;}); b.items.forEach(function(x){mb[x.id]=x;});
  var src; if(a.ut>b.ut) src=a.items; else if(b.ut>a.ut) src=b.items; else src=a.items.concat(b.items);
  var order=[], seen={};
  function add(x){ if(!seen[x.id]){ seen[x.id]=1; order.push(x.id); } }
  src.forEach(add);
  a.items.concat(b.items).forEach(function(x){ if(x.st!=='idle') add(x); });
  var items=order.map(function(id){ return Object.assign({},pickItem(ma[id],mb[id])); });
  var act=items.filter(function(x){ return x.st==='run'||x.st==='pause'; });
  if(act.length>1){
    act.sort(function(x,y){ return (x.t0-y.t0)||(x.id<y.id?-1:1); });
    act.slice(1).forEach(function(x){ resetItem(x,now); });
  }
  var all=items.length>0&&items.every(function(x){return x.st==='done';}), doneAt=0;
  if(all){ var ds=[a.doneAt,b.doneAt].filter(Boolean); doneAt=ds.length?Math.min.apply(null,ds):items.reduce(function(m,x){return Math.max(m,x.t1);},0)||now; }
  return {iso:a.iso,doneAt:doneAt,cov:a.cov>b.cov?a.cov:b.cov,ut:Math.max(a.ut,b.ut),items:items};
}
function revOf(c,d){
  var r=c?c.ut:0; if(d){ r=Math.max(r,d.ut||0,d.doneAt||0); d.items.forEach(function(x){ if(x.u>r) r=x.u; }); } return r;
}
/* что отправляем в облако */
function syncPack(){
  var c=canonCfg(cfg()), d=canonDay(day());
  return {v:1,rev:revOf(c,d),cfg:c,day:d};
}
/* слить облачное состояние с локальным. Возвращает {changed — что-то поменялось здесь, push — облаку нужно наше слияние, rev} */
function syncMerge(remote,now){
  now=now==null?Date.now():now;
  var lc=canonCfg(cfg()), ld=canonDay(day());
  var rc=remote&&remote.v===1?canonCfg(remote.cfg):null, rd=remote&&remote.v===1?canonDay(remote.day):null;
  var mc=mergeCfg(lc,rc), md=mergeDay(ld,rd,now);
  var cc=J(mc)!==J(lc), dc=md&&J(md)!==J(ld);
  if(cc) jset(KC,mc);
  if(dc) saveDay(md);
  var push=!remote||remote.v!==1||J(mc)!==J(rc)||J(md||null)!==J(rd||null);
  if(cc||dc) emit('sync');
  return {changed:!!(cc||dc),push:push,rev:revOf(mc,md)};
}
root.rsMQ={
  syncPack:syncPack, syncMerge:syncMerge, canonDay:canonDay,
  DEFAULT_ITEMS:DEFAULT_ITEMS, cfg:cfg, setCfg:setCfg, status:status, why:why, required:required, start:start, pause:pause, resume:resume, tick:tick, ensure:ensure,
  /* для отладки/тестов: стереть квест сегодняшнего дня */
  _reset:function(){ try{ ls().removeItem(KD); }catch(e){} }
};
})(typeof window!=='undefined'?window:this);
