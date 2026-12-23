/* ⏱ Секундомер подходов (rsSW). Выбрать задачу → «Секундомер» → считает до «Стоп» → время пишется КАК ПОДХОД
   (work.log дня: статистика по задаче, «Время по задачам», Компас, XP/ресурс, как у обычного подхода). Через полночь делится на два дня.
   Состояние: localStorage `rs_sw_v1` = {rid,t0,task} (метки абсолютные: переживает перезагрузку, общий для окон; у профилей свой префикс).
   Идёт секундомер — подход и перерыв не стартуют; идёт подход — секундомер не стартует. Запись идемпотентна по rid (второе окно не задвоит).
   API: rsSW.on(), rsSW.status(), rsSW.start(task), rsSW.stop(), rsSW.cancel(), rsSW.setTask(task), rsSW.pick(cb), событие 'rssw'. */
(function(root){
'use strict';
if(root.rsSW) return;
var K='rs_sw_v1', D=root.document;
function ls(){ try{ return root.localStorage; }catch(e){ return null; } }
function get(){ try{ var o=JSON.parse(ls().getItem(K)); return (o&&o.rid&&o.t0>0)?o:null; }catch(e){ return null; } }
function put(o){ try{ if(o) ls().setItem(K,JSON.stringify(o)); else ls().removeItem(K); }catch(e){} }
function emit(t){ try{ root.dispatchEvent(new root.CustomEvent('rssw',{detail:{type:t}})); }catch(e){} }
function api(){ return root.rsSets||{}; }
function busySet(){ try{ return !!state.workRun; }catch(e){ return false; } }
function toast(t,c){ try{ root.showToast(t,c||'#94a3b8'); }catch(e){} }
function fmt(ms){ var s=Math.max(0,Math.floor(ms/1000)), h=Math.floor(s/3600), m=Math.floor(s%3600/60); s%=60; return (h?h+':'+('0'+m).slice(-2):('0'+m).slice(-2))+':'+('0'+s).slice(-2); }
function on(){ return !!get(); }
function status(now){ var o=get(); now=now||Date.now(); return o?{on:true,rid:o.rid,t0:o.t0,task:o.task||null,ms:Math.max(0,now-o.t0)}:{on:false,ms:0}; }
function start(task,now){
  if(get()) return {ok:false,why:'running'};
  if(busySet()) { toast('Идёт подход или перерыв — сначала остановите его'); return {ok:false,why:'busy'}; }
  now=now||Date.now();
  var o={rid:'sw'+now.toString(36)+Math.random().toString(36).slice(2,5),t0:now,task:task||null};
  put(o); emit('start'); paint(); return {ok:true,rid:o.rid};
}
function clear(t){ put(null); emit(t); paint(); }
function stop(now){
  var o=get(); if(!o) return {ok:false,why:'idle'};
  now=now||Date.now();
  var f=api().free, r=f?f({t0:o.t0,t1:now,task:o.task,rid:o.rid}):{ok:false,why:'noapi'};
  if(r&&r.ok){ clear('stop'); return r; }
  if(r&&r.why==='short'){ clear('cancel'); toast('Меньше полминуты — не записано'); return r; }
  toast('Не удалось записать время — секундомер продолжает идти','#ef4444'); return r||{ok:false};   /* ничего не теряем: состояние осталось */
}
function cancel(){ if(get()){ clear('cancel'); } }
function setTask(t){ var o=get(); if(!o) return; o.task=t||null; put(o); emit('task'); paint(); }
function pick(cb){
  var u=api().ui; if(!u||!u.taskModal){ cb(null); return; }
  var cur=null; try{ cur=(get()&&get().task)||u.nextTask(); }catch(e){}
  u.taskModal('Над чем считаем время?',cur,function(t){ cb(t); });
}
/* ── интерфейс: блок под кнопкой «Подход» ── */
var box=null, lastK='';
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function label(t){ try{ return t?api().ui.taskLabel(t):''; }catch(e){ return ''; } }
function mount(){
  if(box||!D) return box;
  var ctl=D.getElementById('wsCtl'); if(!ctl) return null;
  box=D.createElement('div'); box.id='swBox'; box.className='sw-box';
  ctl.parentNode.insertBefore(box,ctl.nextSibling);
  box.addEventListener('click',function(e){
    var b=e.target.closest('[data-sw]'); if(!b) return; var a=b.dataset.sw;
    if(a==='go') pick(function(t){ start(t); });
    else if(a==='stop') stop();
    else if(a==='task') pick(function(t){ setTask(t); });
    else if(a==='cancel'){ if(root.confirm('Сбросить секундомер без записи времени?')) cancel(); }
  });
  return box;
}
function paint(){
  if(!mount()) return;
  var s=status(), k=s.on?'r|'+label(s.task):(busySet()?'b':'i');
  if(k!==lastK){
    lastK=k;
    if(s.on) box.innerHTML='<div class="sw-run"><div class="sw-top"><b class="sw-t" id="swT">'+fmt(s.ms)+'</b><span class="sw-k">⏱ идёт · '+(s.task?'🎯 '+esc(label(s.task)):'без задачи')+'</span></div>'
      +'<div class="sw-btns"><button class="btn btn-primary" type="button" data-sw="stop">⏹ Стоп и записать</button><button class="btn" type="button" data-sw="task">🎯 Задача</button><button class="btn" type="button" data-sw="cancel" title="Сбросить без записи">✕</button></div></div>';
    else box.innerHTML='<button class="btn sw-go" type="button" data-sw="go"'+(busySet()?' disabled title="Идёт подход или перерыв"':'')+'>⏱ Секундомер — считать время на задачу</button>';
  }
  var t=D.getElementById('swT'); if(t&&!D.hidden) t.textContent=fmt(s.ms);
}
root.rsSW={on:on,status:status,start:start,stop:stop,cancel:cancel,setTask:setTask,pick:pick,fmt:fmt,paint:paint};
if(D){
  root.setInterval(function(){ if(!D.hidden) paint(); },1000);
  D.addEventListener('visibilitychange',function(){ if(!D.hidden){ lastK=''; paint(); } });
  root.addEventListener('storage',function(e){ if(!e.key||String(e.key).slice(-K.length)===K){ lastK=''; paint(); } });
  root.addEventListener('rssw',function(){ lastK=''; });
  if(D.readyState==='loading') D.addEventListener('DOMContentLoaded',paint); else paint();
}
})(window);
