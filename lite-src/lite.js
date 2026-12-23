/* 📱 Мост для Reality Lite (этап 5). Отдельный маленький приватный Gist «обмен с Lite» (создаётся сам при включении моста):
   · `reality-system-lite-snap.json` пишет только это приложение: срез дня (миссии, подзадачи, подходы, таймер) и `ack` — id применённых действий;
   · `reality-system-lite-ops-<dev>.json` пишет только Lite: очередь его действий (то, что ещё не подтверждено).
   Действия применяются существующими функциями (toggleQuest, toggleSubtask, rsSets.begin/startBreak, паузой/стопом по тем же правилам), награды считает ядро.
   Включайте мост ровно на ОДНОМ устройстве, которое открыто чаще всего (таймер подходов в основное облако не входит, у каждого устройства свой).
   Время в обмене — серверное: поправка часов берётся из `updated_at` ответа на запись, как в mqsync. Доступ (токен) берём у основной синхронизации: rsSyncAuth(). */
(function(root){
'use strict';
if(root.rsLite) return;
var K='rs_lite_v1', SNAP='reality-system-lite-snap.json', OPSP='reality-system-lite-ops-', DAY=86400000;
var S={}; try{ S=JSON.parse(root.localStorage.getItem(K)||'{}')||{}; }catch(e){ S={}; }
if(!Array.isArray(S.acked)) S.acked=[]; if(!S.tries) S.tries={}; if(!S.skew) S.skew=0;
if(!S.dev) S.dev=Math.random().toString(36).slice(2,8);
var busy=false, again=false, tmr=0, lastStr='', lastRun=0, fastUntil=0;
function save(){ try{ root.localStorage.setItem(K,JSON.stringify(S)); }catch(e){} }
function auth(){ try{ return root.rsSyncAuth?root.rsSyncAuth():null; }catch(e){ return null; } }
function ready(){ var a=auth(); return !!(S.on&&a&&a.token&&!a.ro); }
function srv(x){ return Math.round(x-S.skew); }          /* местное время → серверное */
function loc(x){ return Math.round(x+S.skew); }          /* серверное → местное */
function p2(n){ return ('0'+n).slice(-2); }
function isoOf(t){ var d=new Date(t); return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
function rnd(){ return Math.random().toString(36).slice(2,7); }
async function gh(path,opt,a){
  var get=!opt||!opt.method||opt.method==='GET';
  var r=await root.fetch('https://api.github.com'+path,Object.assign({cache:get?'no-cache':'no-store'},opt||{},{headers:{Authorization:'Bearer '+a.token,Accept:'application/vnd.github+json','Content-Type':'application/json'}}));
  if(!r.ok) throw (root.rsGhFail?await root.rsGhFail(r):new Error('HTTP '+r.status));
  return r.json();
}
function noteSkew(t1,t2,g){
  try{ var sv=Date.parse(g&&g.updated_at); if(!sv||t2-t1>3000) return; S.skew=Math.round((t1+t2)/2-(sv+500)); S.skewAt=Date.now(); }catch(e){}
}
async function ensureGist(a){
  if(S.gist) return;
  var g=await gh('/gists',{method:'POST',body:JSON.stringify({description:'Reality Lite — обмен с лёгкой версией',public:false,files:(function(){var f={};f[SNAP]={content:JSON.stringify({v:1,at:0,q:[],ack:[]})};return f})()})},a);
  S.gist=g.id; save();
}
/* ── срез ── */
function label(t){
  if(!t) return '';
  var q=state.quests.find(function(x){ return String(x.id)===String(t.q); });
  var s=(t.s!==undefined&&q)?(q.subtasks||[]).find(function(x){ return String(x.id)===String(t.s); }):null;
  return (q?q.name:(t.qn||''))+(s?' › '+s.title:(t.s!==undefined&&t.sn?' › '+t.sn:''));
}
function curLen(w,done){
  if(w.mode==='box') return 10;
  var n=w.rampN|0, len=w.len||15;
  if(!n||done>=n) return len;
  return Math.min(len,Math.max(5,Math.round(len*(done+1)/(n+1)/5)*5));
}
/* трек подходов для Lite (этап 3): план считает только основное; Lite рисует и присылает правки операциями pm/pl/pk/pd/px */
function hm2m(x){ var m=/^(\d{1,2}):(\d{2})$/.exec(x||''); return m?(+m[1])*60+(+m[2]):0; }
function planSnap(W,wk,done){
  var rh=W.rh||{}, dp=[], lo; try{ dp=root.rsSets.day.dayPlan()||[]; lo=root.rsSets.slot.lenOf; }catch(e){ return null; }
  if(!lo) return null;
  return {s:hm2m(rh.start),e:hm2m(rh.end),d:done,b:wk.break_minutes||W.brk||5,L:W.len||15,
    sl:dp.map(function(x,i){ var o={t:x.t,l:lo(x,i)}; if(x.pin) o.k=1; if(x.over) o.o=1; if(x.soft) o.w=1; var n=label(x.task); if(n) o.n=n.slice(0,40); return o; }),
    of:(Array.isArray(rh.off)?rh.off:[]).filter(function(o){ return o&&o.e>o.s; }).map(function(o){ return {n:String(o.n||'').slice(0,20),i:o.ic||'',s:o.s,e:o.e}; })};
}
/* этап 4: цели дня для Lite = миссии плана дня: «📌 Задачи на день» (число подходов tmSets) + уже существующие миссии, на которые встали подходы плана (сделано + осталось в плане) */
function dayIso(){ try{ return typeof iso==='function'?iso():isoOf(Date.now()); }catch(e){ return isoOf(Date.now()); } }
function goalsSnap(W){
  var k=dayIso(), log=(W.log&&W.log[k])||[], by={}, out=[], dp=[];
  try{ dp=root.rsSets.day.dayPlan()||[]; }catch(e){}
  function qd(id){ return log.filter(function(e){ var o=typeof logTask==='function'?logTask(e):e.task; return o&&String(o.q)===String(id)&&!e.ret; }).length; }
  function ent(q){ var id=String(q.id); if(!by[id]){ by[id]={i:q.id,t:String(q.name).slice(0,120),n:0,d:qd(q.id),x:isQuestDone(q.id)?1:0,tm:0}; out.push(by[id]); } return by[id]; }
  var pn=(W.tmPlanN&&W.tmPlanN.day===k&&W.tmPlanN.n)||{};
  state.quests.forEach(function(q){ if(q.group==='📌 Задачи на день'&&q.tmDay===k){ var e=ent(q); e.tm=1; e.n=pn[q.id]||q.tmSets||1; } });
  dp.slice(log.length).forEach(function(x){
    var t=x.task; if(!t||!t.q) return;
    var q=state.quests.find(function(z){ return String(z.id)===String(t.q); }); if(!q) return;
    var e=ent(q); if(!e.tm) e.n=pn[q.id]||(e.n||e.d)+1;
  });
  return out.map(function(e){ return {i:e.i,t:e.t,n:Math.max(1,e.n),d:e.d,x:e.x}; });
}
function snapshot(){
  var wk={}, W={}; try{ wk=root.rsWork?root.rsWork():{}; W=root.rsPathApi?root.rsPathApi.W():{}; }catch(e){}
  var k=isoOf(Date.now()), done=wk.sets_today||0, hid=state.catHidden||{}, cats; 
  try{ cats=orderedCats(); }catch(e){ cats=[]; state.quests.forEach(function(q){ if(cats.indexOf(q.group)<0) cats.push(q.group); }); }
  var m=state.multiplier||1, qs=[];
  cats.forEach(function(g){ if(hid[g]) return; state.quests.forEach(function(q){ if(q.group!==g) return;
    qs.push({id:q.id,n:q.name,g:q.group,xp:Math.round((q.xp||0)*m),a:q.attr||'PRO',d:isQuestDone(q.id)?1:0,
      s:(q.subtasks||[]).map(function(s){ return {id:s.id,t:s.title,d:s.done?1:0}; })}); }); });
  var log=((W.log&&W.log[k])||[]).slice(-5).map(function(e){ return {t:srv(e.t),min:e.min,task:label(e.task)||e.q||''}; });
  var r=state.workRun, t=null;
  if(r&&(r.phase==='set'||r.phase==='break')){
    if(!r.rid){ r.rid='m'+rnd(); try{ persist(); }catch(e){} }
    t={rid:r.rid,phase:r.phase,t0:srv(r.phase==='break'&&r.t0?r.t0:r.end-r.total*1000),end:srv(r.end),total:r.total*1000,paused:r.paused?r.paused:null,task:r.phase==='set'?label(r.task):(r.move||'')};
  }
  return {v:1,by:S.dev,day:k,xp:(function(){ try{ return getTodayXp(); }catch(e){ return 0; } })(),lvl:(function(){ try{ return getLevel(); }catch(e){ return 1; } })(),
    q:qs,p:planSnap(W,wk,done),g:goalsSnap(W),w:{target:wk.target_sets||W.target||4,done:done,min:((W.log&&W.log[k])||[]).reduce(function(a,e){ return a+(e.min|0); },0),len:curLen(W,done),brk:wk.break_minutes||W.brk||5,log:log},t:t,ack:S.acked.slice(-300)};
}
/* ── применение действий Lite ── */
function ackOp(id){ if(S.acked.indexOf(id)<0) S.acked.push(id); if(S.acked.length>400) S.acked=S.acked.slice(-400); delete S.tries[id]; }
function render(){ try{ if(root.render) root.render(); }catch(e){} }
function curRun(rid){ var r=state.workRun; return r&&r.rid===rid?r:null; }
function applyTd(o){
  if(o.ph!=='set') return true;                                   /* перерыв: просто закрыть */
  var r=state.workRun; if(r&&r.rid===o.rid) return true;          /* свой таймер основное досчитает само */
  var t=loc(o.t), min=o.min|0, W=root.rsPathApi.W(), L=(W.log&&W.log[isoOf(t)])||[];
  if(L.some(function(e){ return e.min===min&&e.t>=t-60000&&e.t<=t+660000; })) return true;   /* уже засчитан основным */
  if(r) return false;                                             /* занято: попробуем позже */
  state.workRun={phase:'set',end:Date.now()-1000,total:min*60,micro:'',quest:o.task||'',task:o.task?{q:tq(o),qn:o.task}:null,ret:false,box:true,late:true,rid:o.rid};
  try{ persist(); }catch(e){} render();                           /* дальше награду начислит штатный complete() по тику */
  return true;
}
/* правка трека из Lite: слот ищем по времени t0 из среза (±10 мин); если план уже изменился, правку молча отбрасываем: Lite увидит актуальный план в следующем срезе */
function applyPlan(o){
  var Sl=root.rsSets&&root.rsSets.slot; if(!Sl) return true;
  var dp=root.rsSets.day.dayPlan(), done=((root.rsPathApi.W().log||{})[isoOf(Date.now())]||[]).length, j=-1, best=1e9, t0=o.t0|0;
  for(var x=done;x<dp.length;x++){ var d=Math.abs(dp[x].t-t0); if(d<best){ best=d; j=x; } }
  if(j<0||best>10) return true;
  if(o.k==='pm') Sl.place(j,o.m|0,false);
  else if(o.k==='pl') Sl.len(j,o.l|0);
  else if(o.k==='pk') Sl.lock(j,!!o.on);
  else if(o.k==='pd') Sl.dup(j,o.m!=null?(o.m|0):undefined);
  else if(o.k==='px') Sl.del(j);
  return true;
}
/* этап 4: список целей из Lite → то же, что окно «📅 План на сегодня/завтра» в основном (расстановка на трек + миссии). Без rep новые задачи дописываются к имеющимся (одинаковые названия складываются) */
function p2(n){ return ('0'+n).slice(-2); }
function applyPt(o){
  var R=root.rsTomorrow; if(!R||!R.setTasks||!Array.isArray(o.items)) return true;
  var today=o.day!=='tomorrow', list=[], idx={};
  function add(name,n,at,hi){
    name=String(name||'').trim().slice(0,120); if(!name) return;
    var key=name.toLowerCase(); n=Math.max(1,Math.min(8,n|0||1));
    if(idx[key]!==undefined){ var x=list[idx[key]]; x.sets=Math.min(8,x.sets+n); if(at&&!x.at) x.at=at; if(hi) x.important=1; return; }
    idx[key]=list.length; list.push({name:name,sets:n,at:at||null,important:hi?1:0});
  }
  if(!o.rep){
    if(today){ goalsSnap(root.rsPathApi.W()).forEach(function(g){ if(!g.x&&g.n>g.d) add(g.t,g.n-g.d,null,0); }); }
    else{ var t=R.get&&R.get(1); ((t&&t.tasks)||[]).forEach(function(a){ add(a.name,a.n,a.at!=null?p2(Math.floor(a.at/60))+':'+p2(a.at%60):null,a.hi); }); }
  }
  o.items.slice(0,100).forEach(function(it){ add(it.t,it.n,/^\d{1,2}:\d{2}$/.test(it.at||'')?it.at:null,it.hi); });
  if(!list.length) return true;
  try{ R.setTasks(list,{today:today}); }catch(e){ console.warn('rsLite: список не применён',e); }
  return true;
}
function tq(o){ var m=/^m:(.+)$/.exec(o.g||''); return m?m[1]:''; }          /* цель Lite из основного: id вида m:<id миссии> → подход засчитается миссии */
function applyOp(o){
  var at=loc(o.at||Date.now()), r, q, st, want;
  if(o.k==='q'){ q=state.quests.find(function(x){ return String(x.id)===String(o.q); }); if(q&&isQuestDone(q.id)!==!!o.d) toggleQuest(q.id); return true; }
  if(o.k==='s'){ q=state.quests.find(function(x){ return String(x.id)===String(o.q); }); st=q&&(q.subtasks||[]).find(function(x){ return String(x.id)===String(o.s); }); if(st&&!!st.done!==!!o.d) toggleSubtask(q.id,st.id); return true; }
  if(o.k==='ts'){
    var wk=root.rsWork(), len=o.ph==='break'?Math.max(1,Math.min(60,(o.len|0)||wk.break_minutes||5)):Math.max(1,Math.min(180,(o.len|0)||15));
    r=state.workRun;
    if(r&&r.late) return false;                                   /* ядро ещё закрывает завершённый на Lite подход: подождём */
    if(at+len*60000<=Date.now()) return true;                     /* к этому моменту уже закончилось: учтёт td */
    if(o.ph==='break'){
      if(r&&r.phase==='break'&&(!r.rid||String(r.rid).indexOf('-')<0)&&Date.now()-(r.t0||0)<180000){   /* rid основного — без «-», у Lite он вида dev-n */ /* перерыв после подхода основное запустило само — берём его себе */ }
      else if(r) return true;                                     /* занято чем-то другим */
      else{ root.rsSets.startBreak({from:at}); r=state.workRun; }
      if(r&&r.phase==='break'){ r.rid=o.id; if(!r.ends){ r.total=len*60; r.end=at+len*60000; } }   /* цепочку шагов «движения» не трогаем */
    }else{
      if(r) return true;
      root.rsSets.begin(o.task?{task:{q:tq(o),qn:String(o.task).slice(0,80)}}:{}); r=state.workRun;
      if(r&&r.phase==='set'){ r.rid=o.id; r.end=at+len*60000; r.total=len*60; }
    }
    try{ persist(); }catch(e){} render(); return true;
  }
  if(o.k==='tp'){ r=curRun(o.rid); if(!r) return true;
    want=o.p!==undefined?!!o.p:!r.paused;
    if(want&&!r.paused) r.paused=Math.max(0,r.end-at);
    else if(!want&&r.paused){ var ne=at+r.paused, sh=ne-r.end; r.end=ne; if(r.ends) r.ends=r.ends.map(function(x){ return x+sh; }); r.paused=null; }
    try{ persist(); }catch(e){} render(); return true; }
  if(o.k==='tx'){ if(curRun(o.rid)){ state.workRun=null; try{ persist(); }catch(e){} render(); } return true; }
  if(o.k==='ta'){ r=curRun(o.rid); if(!r) return true;
    var ms=(o.sec|0)*1000; if(r.total+(o.sec|0)>180*60||r.total+(o.sec|0)<1) return true;
    if(r.paused) r.paused=Math.max(0,r.paused+ms); else r.end+=ms;
    if(r.ends&&r.ends.length) r.ends[r.ends.length-1]+=ms; r.total+=(o.sec|0);
    try{ persist(); }catch(e){} render(); return true; }
  if(o.k==='sw'){                                                /* секундомер Lite: записать время как подход (идемпотентно по rid, делится по полуночи) */
    if(!root.rsSets||!root.rsSets.free) return false;
    var tk=o.task?{q:tq(o),qn:String(o.task).slice(0,80)}:null;
    root.rsSets.free({t0:loc(o.t0),t1:loc(o.t1),rid:'L'+(o.rid||o.id),task:tk}); return true; }
  if(o.k==='td') return applyTd(o);
  if(o.k==='pt') return applyPt(o);
  if(o.k==='pm'||o.k==='pl'||o.k==='pk'||o.k==='pd'||o.k==='px') return applyPlan(o);
  return true;
}
function applyOps(list){
  var n=0;
  list.sort(function(a,b){ return (a.at-b.at)||(parseInt(String(a.id).split('-').pop(),10)-parseInt(String(b.id).split('-').pop(),10)); });
  list.forEach(function(o){
    var done=true;
    try{ done=applyOp(o); }catch(e){ console.warn('Lite: действие не применилось',o,e); }
    if(done===false){ S.tries[o.id]=S.tries[o.id]||Date.now(); if(Date.now()-S.tries[o.id]>3600000) done=true; }   /* ждём освобождения до часа */
    if(done){ ackOp(o.id); n++; }
  });
  return n;
}
/* ── обмен ── */
async function run(src){
  if(!ready()) return false;
  if(root.rsGhPaused&&root.rsGhPaused()&&src!=='manual') return false;   /* лимит GitHub: ждём сброса */
  if(busy){ again=true; return false; }
  busy=true; lastRun=Date.now();
  var a=auth(), n=0;
  try{
    await ensureGist(a);
    var g=await gh('/gists/'+S.gist,null,a), ops=[], files=g.files||{};
    Object.keys(files).forEach(function(fn){ if(fn.indexOf(OPSP)!==0) return;
      try{ var o=JSON.parse(files[fn].content); (o.ops||[]).forEach(function(x){ if(x&&x.id&&S.acked.indexOf(x.id)<0&&loc(x.at)>Date.now()-DAY) ops.push(x); }); }catch(e){} });
    if(ops.length){ n=applyOps(ops); if(n) fastUntil=Date.now()+120000; save(); }
    var sn=snapshot(), str=JSON.stringify(sn);
    if(str!==lastStr||!files[SNAP]){
      sn.at=srv(Date.now()); var f={}; f[SNAP]={content:JSON.stringify(sn)};
      var t1=Date.now(), res=await gh('/gists/'+S.gist,{method:'PATCH',body:JSON.stringify({files:f})},a), t2=Date.now();
      noteSkew(t1,t2,res); lastStr=str; S.pushed=Date.now();
    }
    S.last=Date.now(); S.ok=true; S.err=''; S.applied=(S.applied||0)+n;
  }catch(e){ S.ok=false; S.err=String(e&&e.message||e); }
  finally{ busy=false; save(); try{ root.dispatchEvent(new root.CustomEvent('rslite',{detail:info()})); }catch(e){} if(again){ again=false; setTimeout(function(){ run('again'); },300); } }
  return !!S.ok;
}
function kick(ms){ clearTimeout(tmr); tmr=setTimeout(function(){ run('kick'); },ms==null?300:ms); }
function info(){ return {on:!!S.on,ready:ready(),busy:busy,ok:S.ok!==false,err:S.err||'',last:S.last||0,gist:S.gist||'',dev:S.dev,skew:S.skew||0,applied:S.applied||0}; }
function enable(on){
  var a=auth();
  if(on&&(!a||!a.token)){ try{ root.showToast('Сначала подключите синхронизацию (токен GitHub)','var(--accent-red)'); }catch(e){} return false; }
  if(on&&a.ro){ try{ root.showToast('Устройство в режиме «только получать» — мост работать не может','var(--accent-red)'); }catch(e){} return false; }
  S.on=on?1:0; save(); if(on) run('enable'); else try{ root.dispatchEvent(new root.CustomEvent('rslite',{detail:info()})); }catch(e){}
  return true;
}
function link(){
  var a=auth(); if(!a||!a.token||!S.gist) return '';
  var base=''; try{ base=String(root.localStorage.getItem('rs_lite_base')||'').trim(); }catch(e){}
  /* Lite внутри папки основного приложения браузер считает «уже установленным» (область действия основного охватывает /lite/); отдельный адрес Lite снимает эту проблему */
  if(/^https?:\/\//i.test(base)) return base.replace(/[#?].*$/,'').replace(/\/?(index\.html)?$/,'/')+'#lite='+root.btoa(JSON.stringify({t:a.token,g:S.gist}));
  return root.location.href.split('#')[0].replace(/[^\/]*$/,'')+'lite/#lite='+root.btoa(JSON.stringify({t:a.token,g:S.gist}));
}
/* ── окно «Синхронизация»: блок моста ── */
function ago(t){ if(!t) return 'ещё не было'; var s=Math.round((Date.now()-t)/1000); return s<60?s+' с назад':Math.round(s/60)+' мин назад'; }
function paintBox(){
  var b=root.document.getElementById('rsLiteBox'); if(!b) return; var i=info();
  if(root.document.activeElement&&root.document.activeElement.id==='rsLiteBase') return;   /* не перерисовываем, пока вписывают адрес */
  b.innerHTML='<div style="font-size:13px;font-weight:800;margin-bottom:6px">📱 Reality Lite (лёгкая версия)</div>'
   +'<label style="display:flex;gap:8px;align-items:center;font-size:12px;color:#cbd5e1"><input type="checkbox" id="rsLiteOn"'+(i.on?' checked':'')+'> Мост включён на этом устройстве (принимает действия из Lite и публикует срез дня)</label>'
   +'<div style="font-size:11px;color:#94a3b8;margin:6px 0">Включайте ровно на одном устройстве — том, где приложение открыто чаще всего. '
   +(i.on?(i.ok?'✓ на связи · обновлено '+ago(i.last)+(i.applied?' · применено действий: '+i.applied:''):'⚠ '+(i.err||'нет связи')):'выключен')+'</div>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-gold" id="rsLiteLink"'+(i.gist?'':' disabled')+'>🔗 Ссылка для Lite</button><button class="btn" id="rsLiteNow">🔄 Сейчас</button></div>'
   +'<div style="font-size:11px;color:#94a3b8;margin:8px 0 4px">Если Lite не устанавливается («приложение уже есть»), выложите его отдельным сайтом и впишите его адрес:</div>'
   +'<input id="rsLiteBase" type="url" inputmode="url" placeholder="https://…/reality-lite/  (необязательно)" value="'+String(lsBase()).replace(/"/g,'&quot;')+'" style="width:100%;box-sizing:border-box;min-height:40px;border-radius:10px;border:1px solid #1e2942;background:#0b1017;color:#e2e8f0;padding:0 10px;font:inherit;font-size:13px">';
}
function lsBase(){ try{ return root.localStorage.getItem('rs_lite_base')||''; }catch(e){ return ''; } }
function mountBox(){
  var d=root.document, st=d.getElementById('syStat'); if(!st) return;
  var b=d.getElementById('rsLiteBox');
  if(!b){ b=d.createElement('div'); b.id='rsLiteBox'; b.style.cssText='border:1px solid #1e2942;border-radius:12px;padding:10px 12px;margin:10px 0';
    b.addEventListener('change',function(e){ if(e.target.id==='rsLiteBase'){ try{ var v=e.target.value.trim(); if(v) root.localStorage.setItem('rs_lite_base',v); else root.localStorage.removeItem('rs_lite_base'); }catch(x){} }
      if(e.target.id==='rsLiteOn'){ if(!enable(e.target.checked)) e.target.checked=false; paintBox(); } });
    b.addEventListener('click',function(e){ var t=e.target.closest('button'); if(!t) return;
      if(t.id==='rsLiteNow') run('manual');
      if(t.id==='rsLiteLink'){ var u=link(); if(!u) return;
        (root.navigator.clipboard?root.navigator.clipboard.writeText(u):Promise.reject()).then(function(){ root.showToast('🔗 Ссылка для Lite скопирована. Никому её не показывайте: в ней доступ к облаку.','#10b981'); },function(){ root.prompt('Скопируйте ссылку для Lite:',u); }); } });
    st.parentNode.insertBefore(b,st.nextSibling); }
  paintBox();
}
root.rsLite={enable:enable,run:run,kick:kick,info:info,link:link,snapshot:snapshot,apply:applyOps};
if(root.document&&root.addEventListener){
  var os=root.openSync; if(typeof os==='function') root.openSync=function(){ var r=os.apply(this,arguments); try{ mountBox(); }catch(e){} return r; };
  root.addEventListener('rslite',function(){ try{ paintBox(); }catch(e){} });
  root.setInterval(function(){ if(!ready()||busy) return; var gap=Date.now()<fastUntil?4000:15000;
    if(Date.now()-lastRun>=gap) run('interval');
    else if(lastStr&&JSON.stringify(snapshot())!==lastStr) kick(1200); },1000);   /* свои изменения публикуем почти сразу */
  root.document.addEventListener('visibilitychange',function(){ if(!root.document.hidden&&ready()) run('visible'); });
  ['focus','online','pageshow'].forEach(function(e){ root.addEventListener(e,function(){ if(ready()) run(e); }); });
  root.setTimeout(function(){ if(ready()) run('boot'); },4000);
}
})(typeof window!=='undefined'?window:this);
