/* 🌙 Автозавершение дня (v9.9.38, этап 3). Ядро: когда день считается незакрытым и когда его закрывать сам.
   Правила:
   • «Рабочий день» кончается в 5:00 (state.dayClose.h, по умолчанию 5): ночная работа 00:00–05:00 относится к уходящему дню.
   • Если после 5:00 последний закрытый день старше вчерашнего рабочего — день закрывается САМ (тихий finishDay({auto:true}),
     без окна и звука; итог пишется в хронику и показывается один раз при ближайшем открытии).
   • Страница не работает, пока приложение закрыто (iOS): тогда закрытие происходит при первом открытии (догон). Пропущенные
     дни, по которым данных нет, закрываются ОДНИМ вызовом (за последний рабочий день) — серию они не штрафуют повторно.
   • Ручное «Завершить день» тоже отмечается здесь, поэтому авто-закрытие не дублирует его.
   • Отсрочка (этап 4): state.dayClose.defer = метка времени; пока она не наступила, сам день не закрывается.
   • Перед закрытием ждём первую синхронизацию (до 12 с) — иначе устаревшее устройство закрыло бы день «в одиночку».
     Устройство «только получать» само день не закрывает.
   Хранение (в state, едет с синхронизацией): state.dayClose = {v,on,h,last:'YYYY-MM-DD',mode:'auto'|'manual',at,defer,report}. */
(function(root){
'use strict';
if(root.rsDC) return;
var T0=Date.now(), busy=false, MINH=0, MAXH=11;
function p2(n){ return n<10?'0'+n:''+n; }
function isoOf(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
function S(){ try{ return (typeof state!=='undefined'&&state&&state.quests)?state:null; }catch(e){ return null; } }
function hourOf(c){ var h=Math.round(+(c&&c.h)); return (h>=MINH&&h<=MAXH)?h:5; }
/* рабочий день, к которому относится момент now, и предыдущий рабочий день */
function cur(now,h){ var d=new Date(now-(h==null?5:h)*36e5); return isoOf(d); }
function prev(now,h){ var d=new Date(now-(h==null?5:h)*36e5); d.setDate(d.getDate()-1); return isoOf(d); }
/* ближайшая граница 5:00 строго после now (метка времени) */
function nextBoundary(now,h){ h=h==null?5:h; var d=new Date(now); d.setHours(h,0,0,0); if(d.getTime()<=now) d.setDate(d.getDate()+1); return d.getTime(); }
function DC(){
  var s=S(); if(!s) return null;
  var c=s.dayClose;
  if(!c||typeof c!=='object'){ c=s.dayClose={v:1,on:true,h:5,last:'',mode:'',at:0,defer:0,report:null}; }
  if(c.on===undefined) c.on=true;
  if(!c.last){ c.last=prev(Date.now(),hourOf(c)); c.mode=c.mode||'init'; } /* первый запуск: прошлое не закрываем задним числом */
  return c;
}
/* нужно ли закрывать день: чистая функция */
function pendingOf(c,now){ if(!c||!c.last) return false; return c.last<prev(now,hourOf(c)); }
function pending(now){ now=now==null?Date.now():now; return pendingOf(DC(),now); }
function deferred(c,now){ return !!(c&&c.defer&&now<c.defer); }
function syncOk(now){
  try{
    var st=root.rsSyncStatus&&root.rsSyncStatus(); if(!st||!st.on) return true;
    if(st.ro) return false;
    if(st.busy) return false;
    return st.last>=T0||now-T0>12000;
  }catch(e){ return true; }
}
function mqBlocks(){ try{ return !!(root.rsMQ&&root.rsMQ.required&&root.rsMQ.required()); }catch(e){ return false; } }
/* вызывается из finishDay: отметка «день закрыт» (ручной и авто) */
function mark(opts,xp,icon,msg){
  var c=DC(); if(!c) return; opts=opts||{};
  var now=Date.now(), h=hourOf(c), p=pendingOf(c,now), day=opts.auto?prev(now,h):(p?prev(now,h):cur(now,h));
  if(day>c.last) c.last=day;
  c.mode=opts.auto?'auto':'manual'; c.at=now; c.defer=0;
  if(opts.auto){
    c.report={iso:opts.dayIso||day,xp:xp,icon:icon,msg:msg,at:now,seen:false};
    try{ state.updatedAt=now; }catch(e){}
  }
  try{ root.dispatchEvent(new root.CustomEvent('rsdc',{detail:{type:opts.auto?'auto':'manual'}})); }catch(e){}
}
function closeNow(src){
  var s=S(), c=DC(); if(!s||!c||busy) return false;
  busy=true;
  try{
    var now=Date.now();
    s.dayClose.defer=0;
    root.finishDay({auto:true,dayIso:prev(now,hourOf(c)),src:src||'tick'});
    return true;
  }catch(e){ try{ console.warn('Автозавершение дня не удалось',e); }catch(_){} return false; }
  finally{ busy=false; }
}
/* основной такт */
function run(src,nowArg){
  var now=nowArg==null?Date.now():nowArg, c=DC(); if(!c) return false;
  if(typeof root.finishDay!=='function') return false;
  if(c.on===false||!pendingOf(c,now)||deferred(c,now)) return false;
  if(!syncOk(now)) return false;
  return closeNow(src);
}
/* отчёт об автозакрытии показываем один раз, когда приложение открыто и квест не блокирует */
function showReport(){
  var c=DC(); if(!c||!c.report||c.report.seen) return;
  if(document.hidden||mqBlocks()) return;
  var r=c.report; r.seen=true;
  try{ if(typeof root.persist==='function') root.persist(); }catch(e){}
  try{ if(typeof root.openModal==='function') root.openModal(r.icon||'🌙','День закрыт автоматически',(r.msg||'')+'\n\nДень '+r.iso.slice(8,10)+'.'+r.iso.slice(5,7)+' завершён сам в '+p2(hourOf(c))+':00 — ты его не закрыл. Итог зафиксирован, как при ручном завершении.'); }catch(e){}
}
function tick(src){ try{ run(src); showReport(); }catch(e){} try{ root.rsDC&&root.rsDC.nagTick&&root.rsDC.nagTick(); }catch(e){} }
function status(now){
  now=now==null?Date.now():now; var c=DC(); if(!c) return null;
  return {on:c.on!==false,hour:hourOf(c),last:c.last,mode:c.mode,pending:pendingOf(c,now),deferred:deferred(c,now),defer:c.defer||0,next:nextBoundary(now,hourOf(c)),report:c.report||null,nag:nagOn(c),nagFrom:nagFrom(c)};
}
function setOn(v){ var c=DC(); if(!c) return false; c.on=!!v; try{ state.updatedAt=Date.now(); root.persist&&root.persist(); }catch(e){} return true; }
/* отсрочка: до ближайших 5:00 (низкоуровневая; интерфейс использует deferManual) */
function deferToNext(now){ now=now==null?Date.now():now; var c=DC(); if(!c) return 0; c.defer=nextBoundary(now,hourOf(c)); try{ state.updatedAt=Date.now(); root.persist&&root.persist(); }catch(e){} return c.defer; }

/* ===== Этап 4: уведомление «день не завершён» + отсрочка «завершу вручную после правок» =====
   Когда напоминать (nagOf):
   • «сегодня»: текущий рабочий день не закрыт, не раньше nagFrom (21:00) и не в тихие часы (rsAck: 23:00–08:00) — раз в час;
   • «просрочен»: вчерашний день не закрыт, но ты взял отсрочку — раз в час весь день вне тихих часов, пока день не закрыт
     (если отсрочки нет, день закрывается сам, напоминать нечего).
   Отсрочка (deferManual): до 5:00 суток, СЛЕДУЮЩИХ за моментом авто-закрытия. Вечером 11-го авто-закрытие было бы в 05:00 12-го —
   отсрочка до 05:00 13-го; если день уже просрочен — до ближайших 05:00. Повторное нажатие срок не продлевает (предел отсрочки). */
function nagOn(c){ return !!c && c.on!==false && c.nag!==false; }
function nagFrom(c){ var h=Math.round(+(c&&c.nagFrom)); return (h>=12&&h<=22)?h:21; }
function quietAt(now){
  try{ if(root.rsAck&&root.rsAck.quiet) return !!root.rsAck.quiet(undefined,now); }catch(e){}
  var h=new Date(now).getHours(); return h>=23||h<8;
}
function nagOf(c,now){
  if(!nagOn(c)||!c.last) return null;
  var h=hourOf(c), cu=cur(now,h), pr=prev(now,h);
  if(c.last>=cu) return null;                       /* текущий рабочий день уже закрыт */
  if(quietAt(now)) return null;
  var hr=new Date(now).getHours(), key=isoOf(new Date(now))+':'+hr;
  if(pendingOf(c,now)){
    if(!deferred(c,now)) return null;               /* без отсрочки день закроется сам */
    return {kind:'overdue',iso:pr,key:key,until:c.defer};
  }
  if(hr<nagFrom(c)) return null;
  return {kind:'today',iso:cu,key:key,until:deferred(c,now)?c.defer:nextBoundary(now,h)};
}
function deferManual(now){
  now=now==null?Date.now():now; var c=DC(); if(!c) return 0; var h=hourOf(c);
  if(c.defer&&c.defer>now) return c.defer;          /* уже отложено — не продлеваем */
  if(!(c.last<cur(now,h))) return 0;                /* нечего откладывать */
  var m=pendingOf(c,now)?now:nextBoundary(now,h);   /* момент, когда сработало бы авто-закрытие */
  c.defer=nextBoundary(m,h);
  try{ state.updatedAt=Date.now(); root.persist&&root.persist(); }catch(e){}
  return c.defer;
}
function fmtDM(ms){ var d=new Date(ms); return p2(d.getDate())+'.'+p2(d.getMonth()+1)+' '+p2(d.getHours())+':'+p2(d.getMinutes()); }
function nagText(n){
  var dm=n.iso.slice(8,10)+'.'+n.iso.slice(5,7);
  return n.kind==='today'
    ?'🌙 День '+dm+' ещё не завершён. Завершить сейчас или после правок? Если ничего не нажимать — закроется сам в '+fmtDM(n.until)+'.'
    :'🌙 День '+dm+' не завершён. Отсрочка до '+fmtDM(n.until)+' — потом закроется сам. Завершить сейчас?';
}
function nagLoad(){ try{ return JSON.parse(localStorage.getItem('rs_dc_nag')||'{}')||{}; }catch(e){ return {}; } }
function nagSave(o){ try{ localStorage.setItem('rs_dc_nag',JSON.stringify(o)); }catch(e){} }
function nagHost(){ var d=root.document, h=d.getElementById('rsRemBan'); if(!h){ h=d.createElement('div'); h.id='rsRemBan'; d.body.appendChild(h); } return h; }
function nagBanEl(){ try{ return root.document.querySelector('#rsRemBan [data-id="dc_nag"]'); }catch(e){ return null; } }
function nagClose(el){ if(!el) return; el.classList.add('out'); root.setTimeout(function(){ try{ el.remove(); }catch(e){} },260); }
function nagToast(m){ try{ root.showToast(m,'#06b6d4'); }catch(e){} }
function nagShow(n){
  var d=root.document; if(!d||!d.body) return;
  var h=nagHost(), old=nagBanEl(); if(old) old.remove();
  var el=d.createElement('div'); el.className='rr-ban'; el.dataset.id='dc_nag'; el.dataset.kind=n.kind;
  var t=new Date();
  el.innerHTML='<div class="t"><span class="bell">🌙</span>День не завершён<i>'+p2(t.getHours())+':'+p2(t.getMinutes())+'</i></div>'
    +'<div class="x"></div><div class="b"><button class="p" data-a="now">✓ Завершить сразу</button><button data-a="manual">✍️ Завершу вручную после правок</button><button data-a="hide">Скрыть</button></div>';
  el.querySelector('.x').textContent=nagText(n);
  el.onclick=function(e){
    var b=e.target.closest&&e.target.closest('button'); if(!b) return; var a=b.dataset.a;
    if(a==='now'){ nagClose(el); try{ root.finishDay(); }catch(er){} }
    else if(a==='manual'){
      var until=deferManual(); nagClose(el);
      nagToast(until?'🌙 Закрою сам не раньше '+fmtDM(until)+'. Напомню днём каждый час — закрой день вручную, когда закончишь правки':'🌙 День уже закрыт');
    }
    else if(a==='hide'){ nagClose(el); nagToast('🌙 Скрыто до следующего часа'); }
  };
  h.appendChild(el); while(h.children.length>4) h.firstChild.remove();
  try{ root.playSound&&root.playSound('ach'); }catch(e){}
  try{ if(root.rsNotify&&(d.hidden||(root.rsAway&&root.rsAway()))) root.rsNotify(nagText(n),'Reality System','dc-nag'); }catch(e){}
  try{ var tg=root.rsTg; if(tg&&tg.mode&&tg.mode()==='direct'&&tg.send) tg.send(nagText(n)+'\n\nОткрой приложение: «Завершить сразу» или «Завершу вручную».').catch(function(){}); }catch(e){}
}
function nagTick(){
  if(!root.document||!root.document.body) return false;
  var c=DC(); if(!c) return false;
  var n=nagOf(c,Date.now());
  if(!n){ var o=nagBanEl(); if(o) nagClose(o); return false; }
  if(mqBlocks()) return false;                      /* окно квеста блокирует остальное — покажем после него */
  var st=nagLoad(); if(st.key===n.key) return false; /* в этот час уже напоминали */
  nagSave({key:n.key,kind:n.kind,at:Date.now()}); nagShow(n); return true;
}
function setNag(v){ var c=DC(); if(!c) return false; c.nag=!!v; try{ state.updatedAt=Date.now(); root.persist&&root.persist(); }catch(e){} nagTick(); return true; }

root.rsDC={cur:cur,prev:prev,nextBoundary:nextBoundary,pendingOf:pendingOf,pending:pending,status:status,run:run,tick:tick,mark:mark,setOn:setOn,deferToNext:deferToNext,showReport:showReport,
  nagOf:nagOf,nagTick:nagTick,nagText:nagText,deferManual:deferManual,setNag:setNag,_DC:DC};

if(root.document&&root.addEventListener){
  root.document.addEventListener('visibilitychange',function(){ if(!root.document.hidden) tick('visible'); });
  ['focus','pageshow','online'].forEach(function(e){ root.addEventListener(e,function(){ tick(e); }); });
  try{ if(root.rsPulse&&root.rsPulse.add){ var lp=0; root.rsPulse.add(function(){ var n=Date.now(); if(n-lp>=10000){ lp=n; tick('pulse'); } }); } }catch(e){}
  root.setInterval(function(){ tick('interval'); },30000);
  root.setTimeout(function(){ tick('boot'); },2500);
  root.setTimeout(function(){ tick('boot2'); },13500); /* повтор после окна ожидания синхронизации */
  root.addEventListener('rsdc',function(){ try{ nagTick(); }catch(e){} });
  try{ if(typeof CMDS!=='undefined'&&Array.isArray(CMDS)){
    CMDS.push(['🌙 Напоминание «день не завершён»: включить/выключить','',function(){ var s=status(); if(!s) return; setNag(!s.nag); try{ showToast(s.nag?'🌙 Напоминания о закрытии дня выключены':'🌙 Напоминания о закрытии дня включены: с '+p2(s.nagFrom)+':00 каждый час','#06b6d4'); }catch(e){} }]);
    CMDS.push(['🌙 Автозавершение дня: статус','',function(){ var s=status(); if(!s) return; var nx=new Date(s.next); try{ showToast('🌙 Авто-закрытие '+(s.on?'включено':'ВЫКЛЮЧЕНО')+' · в '+p2(s.hour)+':00 · последний закрытый день: '+s.last+(s.pending?' · СЕЙЧАС день не закрыт':''),'#06b6d4'); }catch(e){} }]);
    CMDS.push(['🌙 Автозавершение дня: включить/выключить','',function(){ var s=status(); if(!s) return; setOn(!s.on); try{ showToast(s.on?'🌙 Автозавершение дня выключено':'🌙 Автозавершение дня включено','#06b6d4'); }catch(e){} }]);
  } }catch(e){}
}
})(typeof window!=='undefined'?window:this);
