/* 🪟 Мини-окно таймера подходов (основное приложение).
   Владелец таймера — только эта вкладка. Мини-окно (timer.html) ничего не хранит: получает срез (BroadcastChannel «rs_mini»,
   запасной путь — localStorage rs_mini_snap + событие storage) и шлёт команды (start, brk, pause, plus, stop, hello).
   Остаток мини-окно считает само из абсолютного end, поэтому секундные срезы не нужны: срез уходит при изменении и раз в 3 с (пульс «жив»).
   Кнопка «↗» (popup) и «⧉» (плавающее окно поверх всех окон, Document PiP — только где поддерживается) вставляются в .ws-tools карточки #wsCard.
   (этап 4) Секундомер (rsSW): срез несёт sw={rid,t0,task} и список открытых миссий tk; команды swstart/swtask (q,s) и swstop.
   API: window.rsMini = {open, pip, send, snap, supportsPip}. */
(function(root){
'use strict';
if(root.rsMini) return;
var CH='rs_mini', KS='rs_mini_snap', KC='rs_mini_cmd', PAGE='timer.html';
var bc=null; try{ bc=new BroadcastChannel(CH); }catch(e){}
var lastSig='', lastAt=0, win=null, pipW=null, seen={}, seenN=0;
function p2(n){ return ('0'+n).slice(-2); }
function isoOf(t){ var d=new Date(t); return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
function label(t){
  if(!t) return '';
  var q=(typeof state!=='undefined'&&state.quests||[]).find(function(x){ return String(x.id)===String(t.q); });
  var s=(t.s!==undefined&&q)?(q.subtasks||[]).find(function(x){ return String(x.id)===String(t.s); }):null;
  return (q?q.name:(t.qn||''))+(s?' › '+s.title:(t.s!==undefined&&t.sn?' › '+t.sn:''));
}
function curLen(w,done){
  if(w.mode==='box') return 10;
  var n=w.rampN|0, len=w.len||15;
  if(!n||done>=n) return len;
  return Math.min(len,Math.max(5,Math.round(len*(done+1)/(n+1)/5)*5));
}
function snap(){
  var W={}, dp=[]; try{ W=root.rsPathApi.W(); }catch(e){}
  try{ dp=root.rsSets.day.dayPlan()||[]; }catch(e){}
  var k=isoOf(Date.now()), done=((W.log&&W.log[k])||[]).length, r=typeof state!=='undefined'?state.workRun:null, run=null;
  if(r&&(r.phase==='set'||r.phase==='break'))
    run={phase:r.phase,end:r.end,total:(r.total|0)*1000,paused:r.paused!=null?r.paused:null,ret:!!r.ret,task:r.phase==='set'?label(r.task):(r.move||'')};
  var sw=null,tk=[];
  try{ var ss=root.rsSW&&root.rsSW.status(); if(ss&&ss.on) sw={rid:ss.rid,t0:ss.t0,task:label(ss.task),q:ss.task?ss.task.q:'',s:ss.task&&ss.task.s!==undefined?ss.task.s:''}; }catch(e){}
  try{ tk=(state.quests||[]).filter(function(q){ return !isQuestDone(q.id); }).slice(0,80).map(function(q){ return {i:q.id,n:String(q.name).slice(0,80),s:(q.subtasks||[]).filter(function(x){ return !x.done; }).slice(0,30).map(function(x){ return {i:x.id,t:String(x.title).slice(0,80)}; })}; }); }catch(e){}
  function slot(i){ var s=dp[i]; return s?{i:i,t:s.t,len:s.len||(i===done?curLen(W,done):(W.len||15)),task:label(s.task)}:null; }
  return {v:1,at:Date.now(),day:k,run:run,done:done,target:W.target||4,len:curLen(W,done),cur:slot(done),nx:slot(done+1),sw:sw,tk:tk};
}
function send(force){
  var s; try{ s=snap(); }catch(e){ return; }
  var sig=JSON.stringify(Object.assign({},s,{at:0})), n=Date.now();
  if(!force&&sig===lastSig&&n-lastAt<3000) return;
  lastSig=sig; lastAt=n;
  try{ if(bc) bc.postMessage({t:'snap',s:s}); }catch(e){}
  try{ root.localStorage.setItem(KS,JSON.stringify(s)); }catch(e){}
}
/* задача секундомера из мини-окна: миссия (+ подзадача) по id, с запасным снимком имён */
function mkTask(q,s){
  var m=(state.quests||[]).find(function(x){ return String(x.id)===String(q); }); if(!m) return null;
  var t={q:m.id,qn:m.name}, st=(s!==undefined&&s!==null&&s!=='')?(m.subtasks||[]).find(function(x){ return String(x.id)===String(s); }):null;
  if(st){ t.s=st.id; t.sn=st.title; } return t;
}
function click(id){ var e=document.getElementById(id); if(e) e.click(); }
function cmd(m){
  if(!m||!m.id||seen[m.id]) return;
  seen[m.id]=1; if(++seenN>200){ seen={}; seenN=0; }
  var r=typeof state!=='undefined'?state.workRun:null;
  try{
    if(m.c==='start'){ if(!r&&root.rsSets) root.rsSets.startSet(); }
    else if(m.c==='brk'){ if(!r&&root.rsSets) root.rsSets.startBreak(); }
    else if(m.c==='pause'){ if(r) click('wsPause'); }
    else if(m.c==='plus'){ if(r) click('wsPlus'); }
    else if(m.c==='swstart'){ if(root.rsSW) root.rsSW.start(mkTask(m.q,m.s)); }
    else if(m.c==='swstop'){ if(root.rsSW) root.rsSW.stop(); }
    else if(m.c==='swtask'){ if(root.rsSW) root.rsSW.setTask(mkTask(m.q,m.s)); }
    else if(m.c==='stop'){ if(r){ state.workRun=null; try{ persist(); }catch(e){} try{ root.render&&root.render(); }catch(e){} } }
  }catch(e){ console.warn('rsMini: команда не выполнена',m.c,e); }
  setTimeout(function(){ send(true); },60);
}
if(bc) bc.onmessage=function(e){ var d=e.data||{}; if(d.t==='cmd') cmd(d); else if(d.t==='hello') send(true); };
root.addEventListener('storage',function(e){
  if(e.key!==KC||!e.newValue) return;
  try{ var m=JSON.parse(e.newValue); if(m.c==='hello') send(true); else cmd(m); }catch(x){}
});
function toast(t){ try{ root.showToast&&root.showToast(t,'#f59e0b'); }catch(e){} }
function openWin(){
  if(win&&!win.closed){ try{ win.focus(); }catch(e){} return win; }
  var w=340,h=500,l=Math.max(0,(root.screenX||0)+(root.outerWidth||1200)-w-24),t=Math.max(0,(root.screenY||0)+80);
  win=root.open(PAGE,'rs_mini','popup=yes,width='+w+',height='+h+',left='+l+',top='+t);
  if(!win){ toast('Браузер заблокировал мини-окно: разрешите всплывающие окна для этого сайта'); return null; }
  return win;
}
function supportsPip(){ return !!(root.documentPictureInPicture&&root.documentPictureInPicture.requestWindow); }
function openPip(){
  if(!supportsPip()) return Promise.resolve(openWin());
  if(pipW&&!pipW.closed){ try{ pipW.focus(); }catch(e){} return Promise.resolve(pipW); }
  return root.documentPictureInPicture.requestWindow({width:320,height:440}).then(function(w){
    var d=w.document, f=d.createElement('iframe');
    d.body.style.cssText='margin:0;background:#0b1020;height:100vh;overflow:hidden';
    f.src=new URL(PAGE,root.location.href).href+'?pip=1'; f.style.cssText='border:0;width:100%;height:100%;display:block';
    d.body.appendChild(f); pipW=w; w.addEventListener('pagehide',function(){ pipW=null; });
    return w;
  }).catch(function(){ return openWin(); });
}
function mount(){
  var host=document.querySelector('#wsCard .ws-tools'); if(!host||document.getElementById('wsMini')) return;
  var b=document.createElement('button'); b.className='btn-mini'; b.id='wsMini'; b.type='button';
  b.title='Открыть таймер подходов в маленьком отдельном окне'; b.innerHTML='↗<span class="lb"> Окно</span>';
  b.addEventListener('click',function(){ openWin(); send(true); });
  host.insertBefore(b,host.firstChild);
  if(supportsPip()){
    var p=document.createElement('button'); p.className='btn-mini'; p.id='wsMiniPip'; p.type='button';
    p.title='Плавающее окошко таймера поверх всех окон'; p.innerHTML='⧉<span class="lb"> Поверх</span>';
    p.addEventListener('click',function(){ openPip().then(function(){ send(true); }); });
    host.insertBefore(p,b.nextSibling);
  }
}
function tick(){ mount(); send(false); }
setInterval(tick,1000);
try{ if(root.rsPulse&&root.rsPulse.add) root.rsPulse.add(tick); }catch(e){}
document.addEventListener('visibilitychange',tick);
setTimeout(tick,800);
root.addEventListener('pagehide',function(){ try{ if(bc) bc.postMessage({t:'bye'}); }catch(e){} });
root.addEventListener('rssw',function(){ setTimeout(function(){ send(true); },30); });
root.addEventListener('storage',function(e){ if(e.key&&/rs_sw_v1$/.test(e.key)) setTimeout(function(){ send(true); },30); });
root.rsMini={open:openWin,pip:openPip,send:function(){ send(true); },snap:snap,supportsPip:supportsPip};
})(window);
