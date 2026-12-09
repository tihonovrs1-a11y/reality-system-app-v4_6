/* 🌅 Обязательный утренний квест — ЯДРО (этап 1; пауза добавлена на этапе 2; интерфейс — quest-ui.js).
   Правила:
   • В `hour`:00 (по умолчанию 9:00) нового календарного дня квест появляется сам — «Завершить день» нажимать не нужно.
   • Если приложение открыто позже 9:00, квест появляется при первом открытии (день определяется по локальной дате).
   • Квест — список пунктов; пункт засчитывается ТОЛЬКО когда его таймер (min минут) дошёл до конца.
   • Пункты идут строго по очереди: следующий можно запустить после окончания предыдущего; одновременно идёт один.
   • Следующий пункт НИКОГДА не стартует сам: только по нажатию. Идущий таймер можно поставить на паузу (st:'pause', rem — остаток).
   • Таймер хранится как абсолютные метки времени (t0/t1) — переживает перезагрузку страницы и закрытие вкладки.
   • Пункты редактируемые, у каждого профиля свои (ключи localStorage получают префикс профиля из profile-src/loader.js).
     Профиль «main» получает набор по умолчанию (3 × 15 мин); у остальных профилей список пуст — квест выключен, пока человек
     сам не добавит пункты.
   Хранение: rs_mq_cfg = {v,on,hour,items:[{id,title,min}]}; rs_mq_day = {iso,items:[{id,title,min,st,t0,t1}],doneAt}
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
  }
  var h=Math.round(+c.hour); if(!(h>=0&&h<=23)) h=9;
  return {v:1,on:c.on!==false,hour:h,items:clean(c.items)};
}
function setCfg(p){
  var c=cfg(); p=p||{};
  if('on' in p) c.on=!!p.on;
  if('hour' in p){ var h=Math.round(+p.hour); if(h>=0&&h<=23) c.hour=h; }
  if('items' in p){
    /* пункт без id (из редактора) узнаём по названию среди прежних, чтобы не терять пункт «в работе»/«выполнено» */
    var old=c.items.slice(), byTitle={};
    old.forEach(function(x){ byTitle[x.title]=x.id; });
    var inc=(Array.isArray(p.items)?p.items:[]).map(function(x){
      if(x&&!x.id&&byTitle[String(x.title||'').trim().slice(0,80)]){ x=Object.assign({},x,{id:byTitle[String(x.title).trim().slice(0,80)]}); }
      return x; });
    c.items=clean(inc); syncToday(c.items);
  }
  jset(KC,c); emit('cfg'); return c;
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
  if(!c.on||!c.items.length||!reached(now)) return null;
  d={iso:iso,doneAt:0,items:c.items.map(function(x){return {id:x.id,title:x.title,min:x.min,st:'idle',t0:0,t1:0};})};
  saveDay(d); emit('new'); return d;
}
/* правка списка в течение дня: пункты «в работе» и «выполнено» не трогаем, остальные пересобираем по новому списку */
function syncToday(items){
  var d=day(), iso=isoOf(new Date()); if(!d||d.iso!==iso) return;
  if(d.doneAt) return; /* квест дня уже пройден — правки действуют со следующего дня */
  var keep=d.items.filter(function(x){return x.st!=='idle';}), ids={};
  keep.forEach(function(x){ids[x.id]=1;});
  var rest=items.filter(function(x){return !ids[x.id];}).map(function(x){return {id:x.id,title:x.title,min:x.min,st:'idle',t0:0,t1:0};});
  d.items=keep.concat(rest);
  if(!d.items.length){ saveDay({iso:iso,doneAt:0,items:[]}); return; }
  d.doneAt=d.items.every(function(x){return x.st==='done';})?(d.doneAt||Date.now()):0;
  saveDay(d);
}
/* обновить состояние по часам: закончившиеся таймеры → «выполнено»; все выполнены → doneAt */
function tick(now){
  now=now==null?Date.now():now;
  var d=ensure(now); if(!d) return null;
  var ch=false, fin=false;
  d.items.forEach(function(x){ if(x.st==='run'&&now>=x.t1){ x.st='done'; ch=true; fin=true; } });
  if(d.items.length&&!d.doneAt&&d.items.every(function(x){return x.st==='done';})){ d.doneAt=now; ch=true; }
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
  var it=d.items[n]; it.st='run'; it.t0=now; it.t1=now+it.min*60000; it.rem=0;
  saveDay(d); emit('start'); return {ok:true,idx:n,t1:it.t1};
}
/* пауза идущего таймера: остаток запоминается */
function pause(now){
  now=now==null?Date.now():now;
  var d=tick(now); if(!d) return {ok:false,why:'noquest'};
  var i=active(d); if(i<0||d.items[i].st!=='run') return {ok:false,why:'notrunning'};
  var it=d.items[i]; it.rem=Math.max(1000,it.t1-now); it.st='pause';
  saveDay(d); emit('pause'); return {ok:true,idx:i,rem:it.rem};
}
/* продолжить с паузы: отсчёт идёт с запомненного остатка */
function resume(now){
  now=now==null?Date.now():now;
  var d=tick(now); if(!d) return {ok:false,why:'noquest'};
  var i=active(d); if(i<0||d.items[i].st!=='pause') return {ok:false,why:'notpaused'};
  var it=d.items[i]; it.st='run'; it.t1=now+(it.rem||it.min*60000); it.rem=0;
  saveDay(d); emit('resume'); return {ok:true,idx:i,t1:it.t1};
}
/* сводка для интерфейса */
function status(now){
  now=now==null?Date.now():now;
  var c=cfg(), d=tick(now);
  var st={enabled:c.on&&c.items.length>0,hour:c.hour,has:!!d,required:false,complete:false,idx:-1,next:-1,left:0,paused:false,done:0,total:0,items:[]};
  if(!d) return st;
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
/* фоновый такт: 1 с, пока идёт таймер; иначе раз в 15 с (ловит наступление 9:00 и смену суток) */
var timer=null;
function loop(){
  var s=null; try{ s=status(); }catch(e){}
  var fast=!!(s&&s.idx>=0&&!s.paused);
  clearTimeout(timer); timer=setTimeout(loop,fast?1000:15000);
}
function wake(){ try{ status(); }catch(e){} }
try{ if(root.document&&root.addEventListener){ root.document.addEventListener('visibilitychange',function(){ if(!root.document.hidden) wake(); }); root.addEventListener('focus',wake); } }catch(e){}
if(typeof root.setTimeout==='function') loop();
root.rsMQ={
  DEFAULT_ITEMS:DEFAULT_ITEMS, cfg:cfg, setCfg:setCfg, status:status, required:required, start:start, pause:pause, resume:resume, tick:tick, ensure:ensure,
  /* для отладки/тестов: стереть квест сегодняшнего дня */
  _reset:function(){ try{ ls().removeItem(KD); }catch(e){} }
};
})(typeof window!=='undefined'?window:this);
