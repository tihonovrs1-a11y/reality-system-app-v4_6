/* 🍬 Карточка «Воздержание» (этап 4 пакета v9.9.37): сегодняшний тип дня, «день k из n», ближайший день «разрешено»,
   кнопки отметки, календарь 14/28 дней (нажми на день — внести отметку задним числом, до 2 дней), настройки.
   Работает поверх window.rsSweet (sweet.js). Во вкладку браузера ничего не выводит. */
(function(root){
'use strict';
var doc=root.document, S=root.rsSweet;
if(!doc||!S||root.__rsSweetUi) return;
root.__rsSweetUi=true;
var card=null, sel=null, sig='', confirmReset=false, lastDay='';
var WD=['вс','пн','вт','ср','чт','пт','сб'];
var MON=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function plural(n,a,b,c){ n=Math.abs(n)%100; var m=n%10; return n>10&&n<20?c:m>1&&m<5?b:m===1?a:c; }
function parts(iso){ var m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(iso); return m?{y:+m[1],m:+m[2],d:+m[3]}:null; }
function wdOf(iso){ var p=parts(iso); return WD[new Date(Date.UTC(p.y,p.m-1,p.d)).getUTCDay()]; }
function human(iso,today){
  var k=S._pure.diffDays(today,iso), p=parts(iso);
  if(k===0) return 'сегодня'; if(k===1) return 'завтра'; if(k===-1) return 'вчера'; if(k===-2) return 'позавчера';
  return p.d+' '+MON[p.m-1]+' ('+wdOf(iso)+')';
}
var MARK_ICON={held:'✓',broke:'✗',ate:'🍬',none:'–'};
var MARK_TXT={held:'держусь ✓',broke:'срыв',ate:'поел(а)',none:'не стал(а) ✓'};

function body(){
  var c=S.cfg(), today=S.today(), st=S.status(), h='';
  h+='<div class="sw-h"><b>🍬 Воздержание</b><span class="sw-sub">без сладкого: n дней, потом 1 день «можно»</span></div>';
  if(!c.on) return h+'<div class="sw-note">Трекер выключен.</div><div class="sw-row"><button class="btn" type="button" data-sw="on">Включить</button></div>';
  if(!st.started){
    return h+'<div class="sw-note">График: 🚫🍬 · 🚫🚫🍬 · 🚫🚫🚫🍬 … Каждый раз воздерживаешься на день дольше, а потом один день можно. Срыв — блок воздержания начинается заново.</div>'
     +'<div class="sw-row"><label>Старт: <input type="date" id="swStart" value="'+today+'" max="'+today+'"></label><button class="btn" type="button" data-sw="start">Начать</button></div>';
  }
  if(st.before){
    return h+'<div class="sw-big">⏳ Старт через '+st.daysToStart+' '+plural(st.daysToStart,'день','дня','дней')+'</div>'+settings(c,true);
  }
  var abst=st.type==='abstain';
  h+='<div class="sw-big '+(abst?'sw-no':'sw-yes')+'" data-sw-type="'+st.type+'">'+(abst?'🚫 Сегодня без сладкого':'🍬 Сегодня можно сладкое')+'</div>';
  if(abst){
    h+='<div class="sw-line">День <b>'+st.pos+'</b> из <b>'+st.n+'</b> · блок №'+st.cyc+(st.habit?' · режим «привычка»':'')+'</div>';
    h+='<div class="sw-line">Сладкое можно: <b>'+(st.daysToAllowed===1?'завтра':'через '+st.daysToAllowed+' '+plural(st.daysToAllowed,'день','дня','дней'))+'</b> ('+human(st.nextAllowed,today)+')</div>';
  }else{
    h+='<div class="sw-line">Награда за '+st.n+' '+plural(st.n,'день','дня','дней')+' воздержания. Завтра начинается блок из <b>'+st.nextN+'</b> '+plural(st.nextN,'дня','дней','дней')+'.</div>';
  }
  /* отметка выбранного дня */
  var selIso=sel||today, d=S.day(selIso), editable=false, k;
  var W=S.plan(c.win); for(k=0;k<W.length;k++) if(W[k].iso===selIso) editable=W[k].editable;
  if(d&&editable){
    var isAbs=d.type==='abstain';
    h+='<div class="sw-sel">Отметка: <b>'+human(selIso,today)+'</b> — '+(isAbs?'день воздержания':'день «можно»')+(d.mark?' · сейчас: <b>'+MARK_TXT[d.mark]+'</b>':'')+'</div>';
    h+='<div class="sw-row">';
    (isAbs?[['held','Держусь ✓'],['broke','Сорвался']]:[['ate','Поел(а) 🍬'],['none','Не стал(а)']]).forEach(function(b){
      h+='<button class="btn sw-btn'+(d.mark===b[0]?' sw-on':'')+'" type="button" data-sw="mark" data-m="'+b[0]+'">'+b[1]+'</button>'; });
    if(d.mark) h+='<button class="btn sw-btn" type="button" data-sw="clear">Снять</button>';
    h+='</div>';
  }
  if(st.pending&&st.pending.length&&(!sel||sel===today)){
    h+='<div class="sw-pend">Не отмечено: '+st.pending.map(function(i){ return '<a href="#" data-sw="pick" data-iso="'+i+'">'+human(i,today)+'</a>'; }).join(', ')+' — нажми, чтобы внести.</div>';
  }
  /* календарь */
  h+='<div class="sw-cal" role="grid">';
  W.forEach(function(w){
    if(w.beforeStart){ h+='<div class="sw-cell sw-pre" aria-hidden="true"></div>'; return; }
    var cls='sw-cell '+(w.type==='allowed'?'sw-al':'sw-ab')+(w.today?' sw-today':'')+(w.future?' sw-fut':'')+(w.editable?' sw-edit':'')+(w.iso===selIso?' sw-sel-c':'')+(w.eff==='broke'?' sw-brk':'');
    var p=parts(w.iso), icon=w.future?'':(w.mark?MARK_ICON[w.mark]:'·');
    h+='<div class="'+cls+'" data-iso="'+w.iso+'" data-type="'+w.type+'" data-mark="'+(w.mark||'')+'"'+(w.editable?' data-sw="pick" tabindex="0"':'')+' title="'+esc(human(w.iso,today))+'">'
      +'<i>'+wdOf(w.iso)+'</i><b>'+p.d+'</b><span>'+(w.type==='allowed'?'🍬':'🚫')+'</span><em>'+icon+'</em></div>';
  });
  h+='</div><div class="sw-note">🚫 воздержание · 🍬 можно · ✓ держусь · ✗ срыв · дальше по календарю — план без срывов. Править можно сегодня и 2 дня назад.</div>';
  h+='<div class="sw-line sw-tot">Всего: держался <b>'+st.totals.held+'</b> · срывов <b>'+st.totals.broke+'</b> · дней в графике <b>'+st.totals.days+'</b></div>';
  return h+rewards(c,today)+settings(c,false);
}
function rewards(c,today){
  var r=S.score?S.score():null, h='<div class="sw-rw" id="swRewards"><div class="sw-rh">🏆 Серия и награды</div>';
  if(!r) return '';
  h+='<div class="sw-line">🔥 Серия воздержания: <b>'+r.streak+'</b> '+plural(r.streak,'день','дня','дней')+' · лучшая <b>'+r.best+'</b></div>';
  h+='<div class="sw-line">🛡️ Щиты воздержания: <b>'+r.shields+'</b> из '+c.sc.shieldMax+' · следующий через <b>'+r.nextShieldIn+'</b> '+plural(r.nextShieldIn,'день','дня','дней')+' серии'+(r.nextMile?' · веха «'+r.nextMile+'» — сундук':'')+'</div>';
  if(r.frozenNow) h+='<div class="sw-frz">🧊 Заморозка начислений до <b>'+human(r.freezeUntil,today)+'</b>: из-за частых срывов XP, щиты и вехи не выдаются (серия идёт).</div>';
  var p=S.paidTotals?S.paidTotals():{xp:0,gold:0,chests:0,cheat:0};
  if(!c.link) h+='<div class="sw-note">Выплаты в приложение выключены: награды считаются, но не начисляются.</div>';
  else h+='<div class="sw-line sw-paid">Начислено в приложение: <b>+'+p.xp+' XP</b> (золото идёт вместе с XP)'+(p.gold<0?' · штрафы <b>'+p.gold+' 🪙</b>':'')+(p.chests?' · сундуки <b>+'+p.chests+'</b>':'')+(p.cheat?' · щиты чит-дня <b>+'+p.cheat+'</b>':'')+'</div>';
  return h+'<div class="sw-note">Серия дней приложения и XP дня не меняются: сладкое награждается отдельно. Срыв без щита обнуляет серию воздержания и берёт золото, XP не отбирается.</div></div>';
}
var SCL={xpBase:'XP за день',xpStep:'+XP за день серии',xpCap:'потолок XP',xpNone:'XP за «Не стал(а)»',goldPen:'штраф золотом',shieldEvery:'щит каждые (дней)',shieldMax:'щитов в запасе',freezeDays:'дней заморозки',w1:'окно срывов 1 (дней)',n1:'срывов в окне 1',w2:'окно срывов 2 (дней)',n2:'срывов в окне 2'};
function scFields(c){
  var k, h='<div class="sw-scg">';
  for(k in SCL) h+='<label>'+SCL[k]+'<input type="number" data-sc="'+k+'" id="swSc_'+k+'" min="'+S.SCD[k][1]+'" max="'+S.SCD[k][2]+'" value="'+c.sc[k]+'"></label>';
  return h+'</div>';
}
function settings(c,minimal){
  var h='<details class="sw-set"><summary>Настройки</summary><div class="sw-row">'
   +'<label>Потолок блока (дней): <input type="number" id="swNmax" min="1" max="60" value="'+c.nmax+'"></label>'
   +'<label>Календарь: <select id="swWin"><option value="14"'+(c.win===14?' selected':'')+'>14 дней</option><option value="28"'+(c.win===28?' selected':'')+'>28 дней</option></select></label></div>'
   +'<div class="sw-note">Дойдя до потолка, блок больше не растёт: воздержание постоянно, один день «можно» раз в потолок+1 дней.</div>'
   +'<div class="sw-row"><label><input type="checkbox" id="swLink"'+(c.link?' checked':'')+'> Начислять награды в приложение (XP, золото, сундуки)</label></div>'
   +'<div class="sw-row"><label><input type="checkbox" id="swApp"'+(c.appShield?' checked':'')+'> За каждые 7 дней серии давать «Щит чит-дня» приложения</label></div>'
   +scFields(c)+'<div class="sw-row"><button class="btn" type="button" data-sw="scdef">Числа наград — по умолчанию</button></div>'
   +'<div class="sw-row"><button class="btn" type="button" data-sw="reset">'+(confirmReset?'Точно начать заново? Журнал сотрётся, начисленные награды останутся':'Начать заново')+'</button>'+(confirmReset?'<button class="btn" type="button" data-sw="cancel">Отмена</button>':'')
   +'<button class="btn" type="button" data-sw="off">Выключить</button></div></details>';
  return h;
}
function render(force){
  if(!card) return;
  var c=S.cfg(), st=S.status(), today=S.today();
  var s=JSON.stringify([c,S.log(),today,sel,confirmReset,st.pending,S.paidTotals&&S.paidTotals()]);
  if(!force&&s===sig) return;
  var ae=doc.activeElement, keep=ae&&card.contains(ae)&&ae.id?ae.id:null, open=card.querySelector('.sw-set')&&card.querySelector('.sw-set').open;
  sig=s; card.innerHTML=body();
  if(open){ var d=card.querySelector('.sw-set'); if(d) d.open=true; }
  if(keep){ var el=doc.getElementById(keep); if(el&&el.focus) try{ el.focus(); }catch(e){} }
}
function build(){
  if(card) return;
  card=doc.createElement('div'); card.id='rsSweetCard'; card.className='card rs-sw';
  card.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('[data-sw]'):null; if(!t||!card.contains(t)) return;
    var a=t.getAttribute('data-sw');
    if(a==='pick'){ e.preventDefault(); var iso=t.getAttribute('data-iso'); sel=iso===S.today()?null:iso; render(true); return; }
    if(a==='mark'){ S.mark(t.getAttribute('data-m'),sel||S.today()); }
    else if(a==='clear'){ S.mark(null,sel||S.today()); }
    else if(a==='start'){ var v=doc.getElementById('swStart'); S.start(v&&v.value||S.today()); }
    else if(a==='reset'){ if(!confirmReset){ confirmReset=true; } else { confirmReset=false; sel=null; S.reset(); } }
    else if(a==='cancel'){ confirmReset=false; }
    else if(a==='scdef'){ S.setCfg({sc:{}}); }
    else if(a==='off'){ S.setCfg({on:false}); }
    else if(a==='on'){ S.setCfg({on:true}); }
    render(true);
  });
  card.addEventListener('change',function(e){
    var t=e.target; if(!t) return;
    if(t.id==='swNmax'){ var n=Math.round(+t.value); if(isFinite(n)&&n>=1) S.setCfg({nmax:n}); }
    else if(t.id==='swWin'){ S.setCfg({win:+t.value}); }
    else if(t.id==='swLink'){ S.setCfg({link:!!t.checked}); }
    else if(t.id==='swApp'){ S.setCfg({appShield:!!t.checked}); }
    else if(t.getAttribute&&t.getAttribute('data-sc')){ var sc={},k; for(k in S.cfg().sc) sc[k]=S.cfg().sc[k]; sc[t.getAttribute('data-sc')]=t.value; S.setCfg({sc:sc}); }
    render(true);
  });
  card.addEventListener('keydown',function(e){ if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.getAttribute&&e.target.getAttribute('data-sw')==='pick'){ e.preventDefault(); e.target.click(); } });
}
function mount(){
  if(!card) build();
  if(card.isConnected) return true;
  try{ if(root.RSLayout&&root.RSLayout.register&&root.RSLayout.register('rsSweetCard',card,'🍬 Воздержание от сладкого')) return card.isConnected; }catch(e){}
  var h=doc.getElementById('rsTabCard')||doc.getElementById('rsResCard')||doc.getElementById('wsCard');
  if(h&&h.parentNode){ h.insertAdjacentElement('afterend',card); return true; }
  return false;
}
function tick(){
  var t=S.today(); if(t!==lastDay){ lastDay=t; if(sel&&S.status().started&&S._pure.diffDays(sel,t)>S.BACK) sel=null; }
  render(false);
}
function boot(){
  var tries=0;
  (function go(){ if(mount()){ lastDay=S.today(); render(true); } else if(tries++<40) root.setTimeout(go,500); })();
  root.setInterval(function(){ if(card&&card.isConnected) tick(); },15000);
  try{ root.addEventListener('rssweet',function(){ render(false); }); root.addEventListener('focus',tick); doc.addEventListener('visibilitychange',function(){ if(!doc.hidden) tick(); }); }catch(e){}
}
root.rsSweet.card=function(){ return card; };
root.rsSweet.render=function(){ render(true); };
if(doc.readyState==='loading') doc.addEventListener('DOMContentLoaded',boot); else boot();
})(typeof window!=='undefined'?window:this);
