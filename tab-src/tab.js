/* 🪟 Индикатор во вкладке (этапы 2–3 пакета v9.9.37).
   Что делает: пока идёт таймер, в заголовке вкладки виден обратный отсчёт и режим (⏱ подход / ☕ перерыв / ⏸ пауза),
   а favicon превращается в цветную плитку с цифрами и кольцом прогресса (видно и у закреплённой вкладки).
   Когда ничего не идёт, возвращаются исходные заголовок и иконка.
   Источники: «Таймер подходов» (state.workRun), «Главный таймер» (timerRunning / timerEnd / fcSeq),
   «Утренний квест» (rsMQ.status), «До подхода по плану» (ожидание / просрочка), «Ежедневные миссии» и «Напоминания».
   Миссии и напоминания — «вспомогательные» (aux): сами вкладку не занимают, только дополняют идущий таймер;
   напоминание показывается за 10 минут до срока и занимает вкладку само.
   Несколько активных блоков → заголовок «⏱ 24:13 · Подход 3 │ 🌅 7:10» и мозаика в favicon (2–4 клетки).
   Карточка «🪟 Вкладка» — настройки (общий выключатель, заголовок/иконка/бейдж, какие блоки).
   Фон: тик из Web Worker (rsPulse) срабатывает, когда вкладка скрыта или без фокуса; время считается из абсолютных меток
   (end / timerEnd), поэтому опоздавший тик ошибку не копит.
   Хранение: rs_tab_cfg = {v,on,title,icon,badge,blocks:{sets,main,quest,gap,daily,remind}} (ключ rs_* префиксуется профилем автоматически).
   API: window.rsTab = {register, unregister, refresh, state, cfg, setCfg, colors}. */
(function(root){
'use strict';
if(root.rsTab) return;
var KC='rs_tab_cfg';
var COL={work:'#ef4444', rest:'#10b981', pause:'#f59e0b', wait:'#3b82f6', late:'#dc2626', quest:'#8b5cf6', info:'#8b5cf6'};
var GLYPH={work:'⏱', rest:'☕', pause:'⏸', wait:'⏳', late:'⚠️', quest:'🌅', info:'●'};
var DEFAULT={v:1,on:true,title:true,icon:true,badge:true,blocks:{sets:true,main:true,quest:true,gap:true,daily:false,remind:true}};
var BLOCKS=[['sets','⏱ Таймер подходов'],['main','🎯 Главный таймер'],['quest','🌅 Утренний квест'],['gap','⏳ До подхода по плану'],['daily','📌 Ежедневные миссии n/m (дополнение, по умолчанию выкл.)'],['remind','🔔 Напоминания (за 10 минут)']];
var doc=root.document;
function ls(){ try{ return root.localStorage; }catch(e){ return null; } }
function js(k,d){ try{ var v=JSON.parse(ls().getItem(k)); return v==null?d:v; }catch(e){ return d; } }
function jset(k,v){ try{ ls().setItem(k,JSON.stringify(v)); return true; }catch(e){ return false; } }
function p2(n){ return n<10?'0'+n:''+n; }
function isoOf(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }

/* ---------- настройки ---------- */
var CFG=null;
function cfgClean(c){
  var o={v:1,on:true,title:true,icon:true,badge:true,blocks:{}}, b, k;
  c=c&&typeof c==='object'?c:{};
  if(c.on===false) o.on=false; if(c.title===false) o.title=false; if(c.icon===false) o.icon=false; if(c.badge===false) o.badge=false;
  b=c.blocks&&typeof c.blocks==='object'?c.blocks:{};
  for(k in DEFAULT.blocks) o.blocks[k]=k in b?b[k]!==false:DEFAULT.blocks[k]; /* «Миссии» по умолчанию выключены: иначе любая иконка превращалась бы в мозаику */
  for(k in b) if(!(k in o.blocks)) o.blocks[k]=b[k]!==false;
  return o;
}
function cfg(){ if(!CFG) CFG=cfgClean(js(KC,null)); return CFG; }
function setCfg(p){
  var c=cfg(), k;
  if(p&&typeof p==='object'){
    if('on' in p) c.on=!!p.on; if('title' in p) c.title=!!p.title; if('icon' in p) c.icon=!!p.icon; if('badge' in p) c.badge=!!p.badge;
    if(p.blocks) for(k in p.blocks) c.blocks[k]=!!p.blocks[k];
  }
  CFG=cfgClean(c); jset(KC,CFG); update(true); return CFG;
}

/* ---------- чистые функции (проверяются в node) ---------- */
/* время для заголовка: M:SS, от часа H:MM:SS; секунды округляем вверх, как таймеры приложения */
function fmt(ms){
  var neg=ms<0, s=Math.ceil(Math.abs(ms)/1000), h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60;
  var r=h>0?(h+':'+p2(m)+':'+p2(x)):(m+':'+p2(x));
  return (neg?'−':'')+r;
}
/* крупное число для иконки: минуты (вверх), а в последнюю минуту — секунды */
function iconDigits(ms){
  var s=Math.max(0,Math.ceil(ms/1000));
  return s>=60?{t:String(Math.ceil(s/60)),sec:false}:{t:String(s),sec:true};
}
function glyphOf(p){ return p.glyph||GLYPH[p.mode]||GLYPH.info; }
function titleOf(items){
  if(!items.length) return null;
  var p=items[0], g=glyphOf(p), t=g+' '+(p.left==null?'':fmt(p.left)+' ')+(p.label?(p.left==null?'':'· ')+p.label:'');
  t=t.replace(/\s+$/,'');
  for(var i=1;i<items.length&&i<4;i++){
    var q=items[i], v=q.left!=null?fmt(q.left):(q.short||'');
    t+=' │ '+glyphOf(q)+(v?' '+v:'');
  }
  return t;
}

/* ---------- источники ---------- */
var SRC=[];
function register(s){
  if(!s||!s.id||typeof s.get!=='function') return false;
  for(var i=0;i<SRC.length;i++) if(SRC[i].id===s.id){ SRC[i]=s; return true; }
  SRC.push(s); SRC.sort(function(a,b){ return (a.prio||50)-(b.prio||50); }); return true;
}
function unregister(id){ SRC=SRC.filter(function(s){ return s.id!==id; }); }
/* глобальные let/const приложения видны по имени, но не как свойства window */
function G(f,d){ try{ return f(); }catch(e){ return d; } }

function srcSets(now){
  var st=G(function(){ return state; },null), r=st&&st.workRun; if(!r) return null;
  var paused=!!r.paused, left=paused?r.paused:(r.end-now), total=(r.total||1)*1000, label, mode;
  if(r.phase==='break'){ mode='rest'; label=r.warm?'Разминка':'Перерыв'; }
  else{
    var n=G(function(){ var l=st.work&&st.work.log&&st.work.log[isoOf(new Date(now))]; return (l?l.length:0)+1; },1);
    mode='work'; label=r.ret?'Возврат':'Подход '+n;
  }
  if(paused){ mode='pause'; label=(r.phase==='break'?'Перерыв':'Подход')+' · пауза'; }
  return {mode:mode,label:label,left:Math.max(0,left),total:total};
}
function srcMain(now){
  var st=G(function(){ return state; },null); if(!st||st.workRun) return null;
  var run=G(function(){ return timerRunning; },false), rem=G(function(){ return timerRemaining; },0), tot=G(function(){ return fcTotal; },0);
  var end=G(function(){ return timerEnd; },0), left=run?Math.max(0,end-now):rem*1000;
  var paused=!run&&rem>0&&tot>0&&rem<tot;
  if(!run&&!paused) return null;
  var tm=st.timerMode, seq=G(function(){ return fcSeq; },null), mode='work', label='Таймер';
  if(tm==='seq'&&seq){
    var S=G(function(){ return fcSets[fcSetI]; },null);
    mode=seq.ph==='work'?'work':'rest';
    label=(seq.ph==='work'?'Фокус':seq.ph==='long'?'Длинный перерыв':'Перерыв')+(S?' '+seq.round+'/'+S.rounds:'');
  }else if(tm==='pomo'){ label='Помодоро'; }
  else if(tm==='hook'){ label='Зацепка'; }
  else if(tm==='break'){ mode='rest'; label='Отдых'; }
  if(paused){ mode='pause'; label=label+' · пауза'; }
  return {mode:mode,label:label,left:left,total:Math.max(1,tot*1000)};
}
/* 🌅 Утренний квест: идущий пункт (или пауза); между пунктами — «n из m» без времени */
function srcQuest(now){
  var q=G(function(){ return root.rsMQ&&root.rsMQ.status(now); },null);
  if(!q||!q.required) return null;
  if(q.idx>=0){
    var it=q.items[q.idx], mins=Math.max(1,it.min||1), name=it.title||'Квест';
    return {mode:q.paused?'pause':'quest',glyph:q.paused?'⏸':'🌅',label:'Квест: '+name+(q.paused?' · пауза':''),left:q.left,total:mins*60000,short:q.done+'/'+q.total};
  }
  if(q.done>0) return {mode:'quest',label:'Квест: '+q.done+' из '+q.total,left:null,total:0,short:q.done+'/'+q.total};
  return null;
}
/* плановое время следующего подхода (минуты от полуночи) из плана дня rsSets.day.dayPlan(); кэш на 3 с, как у gapNext */
var gapC={k:'',t:null};
function gapNext(done,now){
  var k=done+'|'+Math.floor(now/3000);
  if(gapC.k!==k){ gapC={k:k,t:G(function(){ var sl=root.rsSets.day.dayPlan()[done]; return sl?sl.t:null; },null)}; }
  return gapC.t;
}
/* ⏳ До подхода по плану: зеркало gapPaint() (ожидание → просрочка); пока идёт подход, не показываем */
function srcGap(now){
  var st=G(function(){ return state; },null); if(!st) return null;
  var r=st.workRun; if(r&&r.phase!=='break') return null;
  var log=G(function(){ return st.work.log[isoOf(new Date(now))]||[]; },null); if(!log) return null;
  var last=0, done=log.length; log.forEach(function(x){ if(!x.man&&x.t>last) last=x.t; });
  if(!last||last>now) return null;
  var nt=gapNext(done,now); if(nt==null) return null;
  var d0=new Date(now); d0.setHours(0,0,0,0);
  var tgt=d0.getTime()+nt*60000, left=tgt-now, n=done+1;
  if(left<-60*60000) return null; /* просрочка больше часа — вкладку не мозолим */
  if(left>=0) return {mode:'wait',label:'До подхода '+n,left:left,total:Math.max(1,tgt-last),short:'⏳'};
  return {mode:'late',label:'Подход '+n+' · просрочка',left:left,total:0,short:'⚠'};
}
/* 📌 Ежедневные миссии (дополнение): n из m */
function srcDaily(now){
  var st=G(function(){ return state; },null); if(!st||!Array.isArray(st.quests)) return null;
  var d=st.quests.filter(function(q){ return /ежедневн|дня/i.test(q.group||''); });
  if(!d.length) return null;
  var done=d.filter(function(q){ return (st.completedToday||[]).indexOf(q.id)>=0; }).length;
  if(done>=d.length) return null;
  return {mode:'info',glyph:'📌',label:'Миссии '+done+'/'+d.length,left:null,total:0,short:done+'/'+d.length,aux:true};
}
/* 🔔 Напоминания: ближайшее, только за 10 минут до срока (самостоятельный блок) */
function srcRemind(now){
  var a=G(function(){ return root.rsRemind&&root.rsRemind.next(); },null); if(!a||!a.length) return null;
  var left=a[0][0]-now; if(left<0||left>10*60000) return null;
  var tx=String(a[0][1]||'Напоминание'); if(tx.length>18) tx=tx.slice(0,17)+'…';
  return {mode:'info',glyph:'🔔',label:tx,left:left,total:10*60000,short:'🔔'};
}
register({id:'sets',prio:10,get:srcSets});
register({id:'main',prio:20,get:srcMain});
register({id:'quest',prio:30,get:srcQuest});
register({id:'gap',prio:40,get:srcGap});
register({id:'daily',prio:60,get:srcDaily});
register({id:'remind',prio:70,get:srcRemind});

/* ---------- сбор активных блоков ---------- */
function collect(now){
  var c=cfg(), out=[], i, v;
  for(i=0;i<SRC.length;i++){
    if(c.blocks[SRC[i].id]===false) continue;
    try{ v=SRC[i].get(now); }catch(e){ v=null; }
    if(v){ v.id=SRC[i].id; out.push(v); }
  }
  /* вспомогательные блоки (миссии, дальние напоминания) сами вкладку не занимают */
  if(!out.some(function(x){ return !x.aux; })) return [];
  return out.filter(function(x){ return !x.aux; }).concat(out.filter(function(x){ return x.aux; }));
}

/* ---------- favicon ---------- */
var SZ=64, cv=null, cx=null, iconLink=null, origLinks=null, lastKey='', lastTitle=null, origTitle=null, active=false, lastBadge=null;
function canvas(){
  if(cx) return cx;
  try{ cv=doc.createElement('canvas'); cv.width=cv.height=SZ; cx=cv.getContext('2d'); }catch(e){ cx=null; }
  return cx;
}
function rr(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
function fracOf(p){ return p.total>0&&p.left!=null?Math.max(0,Math.min(1,p.left/p.total)):1; }
/* что писать в клетке: цифры (минуты / секунды последней минуты; для просрочки — сколько прошло) или короткий текст */
function cellText(p,blink){
  if(p.mode==='pause'&&blink) return {t:'II',sec:false,pause:true};
  if(p.left!=null){ var d=iconDigits(Math.abs(p.left)); return d; }
  return {t:p.short||'',sec:false};
}
function tileColor(p,blink){ return p.mode==='late'&&blink?'#7f1d1d':(COL[p.mode]||COL.info); }
/* картинка для одного блока: плитка цвета режима, кольцо прогресса, крупные цифры; пауза мигает цифрами и «II», просрочка — цветом */
function drawIcon(p,blink){
  var c=canvas(); if(!c) return null;
  var frac=fracOf(p);
  c.clearRect(0,0,SZ,SZ);
  rr(c,0,0,SZ,SZ,14); c.fillStyle=tileColor(p,blink); c.fill();
  c.lineWidth=6; c.lineCap='round';
  c.strokeStyle='rgba(0,0,0,.28)'; c.beginPath(); c.arc(SZ/2,SZ/2,25,0,Math.PI*2); c.stroke();
  if(frac>0){ c.strokeStyle='rgba(255,255,255,.95)'; c.beginPath(); c.arc(SZ/2,SZ/2,25,-Math.PI/2,-Math.PI/2+Math.PI*2*frac); c.stroke(); }
  var d=cellText(p,blink);
  if(d.pause){
    c.fillStyle='#fff'; c.fillRect(22,19,7,26); c.fillRect(35,19,7,26);
  }else if(d.t){
    var n=d.t.length, fs=n<=1?40:n===2?34:n===3?26:20;
    if(d.sec){ c.fillStyle='rgba(0,0,0,.38)'; c.beginPath(); c.arc(SZ/2,SZ/2,20,0,Math.PI*2); c.fill(); } /* последняя минута: цифры на тёмном диске */
    c.font='bold '+fs+'px system-ui,Arial,sans-serif'; c.textAlign='center'; c.textBaseline='middle';
    c.lineJoin='round'; c.lineWidth=5; c.strokeStyle='rgba(0,0,0,.40)'; c.strokeText(d.t,SZ/2,SZ/2+2);
    c.fillStyle='#fff'; c.fillText(d.t,SZ/2,SZ/2+2);
  }
  try{ return cv.toDataURL('image/png'); }catch(e){ return null; }
}
/* раскладка мозаики: главная клетка больше. 2 — две строки; 3 — сверху главная, снизу две; 4 — 2×2 */
function cells(n){
  if(n===2) return [[0,0,64,38],[0,38,64,26]];
  if(n===3) return [[0,0,64,34],[0,34,32,30],[32,34,32,30]];
  return [[0,0,32,32],[32,0,32,32],[0,32,32,32],[32,32,32,32]];
}
function drawMosaic(items,blink){
  var c=canvas(); if(!c) return null;
  var L=cells(Math.min(4,items.length)), i, p, r, d, x, y, w, h, fs, pad=1.5;
  c.clearRect(0,0,SZ,SZ);
  for(i=0;i<L.length;i++){
    p=items[i]; r=L[i]; x=r[0]+pad; y=r[1]+pad; w=r[2]-pad*2; h=r[3]-pad*2;
    rr(c,x,y,w,h,7); c.fillStyle=tileColor(p,blink); c.fill();
    var fr=fracOf(p);
    if(p.left!=null&&p.total>0){ /* полоска прогресса по нижнему краю клетки */
      c.fillStyle='rgba(0,0,0,.30)'; c.fillRect(x+4,y+h-5,w-8,3);
      c.fillStyle='rgba(255,255,255,.95)'; c.fillRect(x+4,y+h-5,(w-8)*fr,3);
    }
    d=cellText(p,blink);
    c.textAlign='center'; c.textBaseline='middle'; c.lineJoin='round';
    if(d.pause){ var s=Math.min(h*0.5,16), bw=Math.max(3,s*0.3); c.fillStyle='#fff'; c.fillRect(x+w/2-bw*1.6,y+h/2-s/2-1,bw,s); c.fillRect(x+w/2+bw*0.6,y+h/2-s/2-1,bw,s); }
    else if(d.t){
      fs=Math.floor(Math.min(h*(i===0?0.78:0.74),(w-5)/(d.t.length*0.6)));
      c.font='bold '+fs+'px system-ui,Arial,sans-serif'; c.lineWidth=Math.max(2,fs/7); c.strokeStyle='rgba(0,0,0,.40)';
      c.strokeText(d.t,x+w/2,y+h/2-1); c.fillStyle='#fff'; c.fillText(d.t,x+w/2,y+h/2-1);
    }
  }
  try{ return cv.toDataURL('image/png'); }catch(e){ return null; }
}
function iconLinks(){ return Array.prototype.slice.call(doc.querySelectorAll('link[rel~="icon"]')).filter(function(l){ return l.id!=='rsTabIcon'; }); }
function applyIcon(url){
  if(!doc||!doc.head) return;
  if(!iconLink){
    origLinks=iconLinks(); origLinks.forEach(function(l){ if(l.parentNode) l.parentNode.removeChild(l); });
    iconLink=doc.createElement('link'); iconLink.rel='icon'; iconLink.type='image/png'; iconLink.id='rsTabIcon'; doc.head.appendChild(iconLink);
  }
  iconLink.href=url;
}
function restoreIcon(){
  if(!iconLink) return;
  if(iconLink.parentNode) iconLink.parentNode.removeChild(iconLink);
  iconLink=null;
  (origLinks||[]).forEach(function(l){ doc.head.appendChild(l); }); origLinks=null;
}
/* бейдж установленного PWA: минуты главного блока */
function setBadge(n){
  if(n===lastBadge) return; lastBadge=n;
  try{
    var nv=root.navigator; if(!nv) return;
    if(n==null){ if(nv.clearAppBadge) nv.clearAppBadge().catch(function(){}); }
    else if(nv.setAppBadge) nv.setAppBadge(n).catch(function(){});
  }catch(e){}
}
/* ключ картинки: перерисовываем только при изменении */
function iconKey(items,blink){
  return items.slice(0,4).map(function(p){
    var d=cellText(p,blink), fr=p.total>0&&p.left!=null?Math.round(fracOf(p)*(items.length>1?16:48)):'';
    return p.mode+(p.mode==='late'&&blink?'!':'')+'|'+d.t+'|'+fr;
  }).join(';')+'#'+Math.min(4,items.length);
}

/* ---------- главный цикл ---------- */
function update(force){
  if(!doc) return;
  var c=cfg(), now=Date.now(), items=c.on?collect(now):[];
  if(origTitle==null) origTitle=doc.title;
  if(!items.length){
    if(active||force){
      if(doc.title!==origTitle&&lastTitle!==null) doc.title=origTitle;
      restoreIcon(); setBadge(null); active=false; lastKey=''; lastTitle=null;
    }
    paintCard(items);
    return;
  }
  active=true;
  var p=items[0];
  if(c.title){
    var t=titleOf(items);
    if(t!==lastTitle){ lastTitle=t; doc.title=t; }
  }else if(lastTitle!==null){ doc.title=origTitle; lastTitle=null; }
  if(c.icon){
    var blink=Math.floor(now/1000)%2===0;
    var key=iconKey(items,blink);
    if(key!==lastKey||force){ var u=items.length>1?drawMosaic(items,blink):drawIcon(p,blink); if(u){ lastKey=key; applyIcon(u); } }
  }else if(iconLink){ restoreIcon(); lastKey=''; }
  setBadge(c.badge&&p.left!=null&&p.left>0?Math.ceil(p.left/60000):null);
  paintCard(items);
}
function state_(){ var items=cfg().on?collect(Date.now()):[]; return {on:cfg().on,active:active,items:items,title:titleOf(items),iconKey:lastKey,iconHref:iconLink?iconLink.href:null,origTitle:origTitle,badge:lastBadge}; }

/* ---------- карточка настроек «🪟 Вкладка» ---------- */
var card=null, cardPrev=null, cardSig='';
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function cardHtml(){
  var c=cfg(), h='<div class="rs-tab-h"><b>🪟 Вкладка</b><label class="rs-tab-sw"><input type="checkbox" data-k="on"'+(c.on?' checked':'')+'> индикатор включён</label></div>'
   +'<div class="rs-tab-note">Пока идёт таймер, в заголовке и значке вкладки виден отсчёт. Видно и у свёрнутой или закреплённой вкладки.</div>'
   +'<div class="rs-tab-now" id="rsTabNow"></div>'
   +'<div class="rs-tab-row"><label><input type="checkbox" data-k="title"'+(c.title?' checked':'')+'> заголовок</label><label><input type="checkbox" data-k="icon"'+(c.icon?' checked':'')+'> значок (favicon)</label><label><input type="checkbox" data-k="badge"'+(c.badge?' checked':'')+'> бейдж приложения</label></div>'
   +'<div class="rs-tab-sub">Что показывать</div><div class="rs-tab-blocks">';
  BLOCKS.forEach(function(b){ h+='<label><input type="checkbox" data-b="'+b[0]+'"'+(c.blocks[b[0]]!==false?' checked':'')+'> '+esc(b[1])+'</label>'; });
  return h+'</div><div class="rs-tab-note">Миссии n/m — только дополнение к идущему таймеру (по умолчанию выключены); напоминание появляется за 10 минут до срока. Safari не меняет значок на лету — там работает заголовок.</div>';
}
function paintCard(items){
  if(!card||!card.isConnected) return;
  var el=doc.getElementById('rsTabNow'); if(!el) return;
  var t=items&&items.length?titleOf(items):'ничего не идёт — вкладка в обычном виде';
  if(el.textContent!==t) el.textContent='Сейчас: '+t;
}
function renderCard(){
  if(!card) return;
  var sig=JSON.stringify(cfg()); if(sig===cardSig) return; cardSig=sig;
  card.innerHTML=cardHtml(); paintCard(state_().items);
}
function buildCard(){
  if(card||!doc) return;
  card=doc.createElement('div'); card.id='rsTabCard'; card.className='card rs-tab';
  card.addEventListener('change',function(e){
    var t=e.target; if(!t||t.tagName!=='INPUT') return;
    if(t.dataset.k){ var o={}; o[t.dataset.k]=t.checked; setCfg(o); }
    else if(t.dataset.b){ var bb={}; bb[t.dataset.b]=t.checked; setCfg({blocks:bb}); }
    cardSig=''; renderCard();
  });
}
function mountCard(){
  if(!card) buildCard();
  if(card.isConnected) return true;
  try{ if(root.RSLayout&&root.RSLayout.register&&root.RSLayout.register('rsTabCard',card,'🪟 Вкладка: индикатор таймеров')) return card.isConnected; }catch(e){}
  var h=doc.getElementById('rsResCard')||doc.getElementById('wsCard');
  if(h&&h.parentNode){ h.insertAdjacentElement('afterend',card); return true; }
  return false;
}

function start(){
  if(!doc||!doc.addEventListener) return;
  origTitle=doc.title;
  if(typeof root.setInterval==='function') root.setInterval(function(){ update(); },500);
  try{ if(root.rsPulse&&root.rsPulse.add) root.rsPulse.add(function(){ update(); }); }catch(e){}
  doc.addEventListener('visibilitychange',function(){ update(); });
  try{ root.addEventListener('focus',function(){ update(); }); root.addEventListener('pageshow',function(){ update(); }); }catch(e){}
  try{ root.addEventListener('rsmq',function(){ update(); }); doc.addEventListener('rsmq',function(){ update(); }); }catch(e){}
  var tries=0; (function boot(){ if(mountCard()){ renderCard(); update(true); } else if(tries++<40) root.setTimeout(boot,500); })();
  update();
}
root.rsTab={register:register,unregister:unregister,refresh:function(){ update(true); },state:state_,cfg:cfg,setCfg:setCfg,colors:COL,card:function(){ return card; },
  _pure:{fmt:fmt,iconDigits:iconDigits,titleOf:titleOf,cfgClean:cfgClean,cells:cells,cellText:cellText}};
if(doc&&doc.readyState==='loading') doc.addEventListener('DOMContentLoaded',start); else start();
})(typeof window!=='undefined'?window:this);
