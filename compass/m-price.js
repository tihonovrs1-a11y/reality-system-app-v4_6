/* Компас · m-price.js — Цена часа (этап 6)
   Траты → часы работы и «подходы жизни». Проверка импульсивных покупок с отсрочкой.
   Данные: state.compass.spends[] (мягкое удаление). Поля: date, title, amount, category, impulse, decision('bought'|'skipped'|'waited'),
   waitUntil, rate/setMin/brk (снимок ставки на момент записи), decisionId?, lessonId?.
   Расчёт: подходы = сумма / (ставка в час × длина подхода в часах). Две ставки:
   «чистая» — только подходы; «с перерывами» — подход + перерыв (время на часах). Ставка с перерывами = ставка × подход / (подход + перерыв).
   API: window.CompassPrice { dueCount, month(ym), prefill({title,decisionId}), calc(amount) }. */
(function(){
'use strict';
var D=window.CompassData,B=D.main,E=D.esc;
var CATS=['Еда','Дом','Техника','Одежда','Развлечения','Здоровье','Обучение','Подписки','Другое'];
var QS=['Я хотел это до того, как увидел рекламу или скидку','Через 30 дней я буду этим пользоваться','Я готов отработать эти подходы ради этого','Я не пытаюсь этим заглушить скуку, стресс или усталость'];
var MN=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
var DEC={bought:['🛒','куплено'],skipped:['🚫','отказался'],waited:['⏳','отложено']};
var ui={tab:'check',f:blank(),msg:'',les:null,month:D.iso().slice(0,7),prefilled:false};

function blank(){return{title:'',amount:'',cat:'Другое',impulse:false,q:[false,false,false,false],wait:7,decisionId:'',date:D.iso(),seen:{}}}
function parseAmt(s){var n=parseFloat(String(s||'').replace(/\s/g,'').replace(',','.'));return isFinite(n)?n:0}
function fnum(n){return n>=10?String(Math.round(n)):n.toLocaleString('ru-RU',{maximumFractionDigits:1})}
function fdate(iso){return iso?iso.split('-').reverse().join('.'):''}
function csvWords(t){return String(t||'').toLowerCase().split(/[^a-zа-яё0-9]+/i).filter(function(w){return w.length>=4}).slice(0,6)}
function today(){return D.iso()}

/* ---------- расчёты ---------- */
function rates(){
  var s=D.settings(),sm=D.setMinutes(),brk=B.work().brk;
  return{rate:s.hourRate,setMin:sm,brk:brk,eff:s.hourRate?s.hourRate*sm/(sm+brk):0,setPrice:s.hourRate*sm/60}
}
function calcWith(amount,rate,sm,brk){
  if(!(rate>0)||!(sm>0)||!(amount>0))return null;
  var sets=amount/(rate*sm/60);
  return{sets:sets,cleanMin:sets*sm,calMin:sets*(sm+brk),days:sets/Math.max(1,B.work().target)}
}
function calc(amount){var r=rates();return calcWith(amount,r.rate,r.setMin,r.brk)}
function setsOf(r){var c=calcWith(+r.amount,+r.rate||D.settings().hourRate,+r.setMin||D.setMinutes(),+r.brk||B.work().brk);return c?c.sets:0}
function minsOf(r){var c=calcWith(+r.amount,+r.rate||D.settings().hourRate,+r.setMin||D.setMinutes(),+r.brk||B.work().brk);return c?{clean:c.cleanMin,cal:c.calMin}:{clean:0,cal:0}}

function all(){return D.list('spends').slice().sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:(b.u||0)-(a.u||0)})}
function waiting(){return all().filter(function(r){return r.decision==='waited'})}
function dueCount(){var t=today();return waiting().filter(function(r){return r.waitUntil&&r.waitUntil<=t}).length}

/* статистика месяца (ym = 'ГГГГ-ММ'), пригодится «Жизни за год» */
function month(ym){
  var o={ym:ym,n:0,bought:0,boughtSets:0,cleanMin:0,calMin:0,impulse:0,impulseSets:0,skipped:0,skippedSets:0,waiting:0,byCat:{},top:[],doneSets:0};
  D.list('spends').forEach(function(r){
    if(String(r.date).slice(0,7)!==ym)return;
    o.n++;var a=+r.amount||0,s=setsOf(r);
    if(r.decision==='bought'){
      o.bought+=a;o.boughtSets+=s;var m=minsOf(r);o.cleanMin+=m.clean;o.calMin+=m.cal;
      o.byCat[r.category||'Другое']=(o.byCat[r.category||'Другое']||0)+a;
      if(r.impulse){o.impulse+=a;o.impulseSets+=s}
      o.top.push(r);
    }else if(r.decision==='skipped'){o.skipped+=a;o.skippedSets+=s}
    else if(r.decision==='waited')o.waiting++;
  });
  o.top.sort(function(a,b){return b.amount-a.amount});o.top=o.top.slice(0,3);
  var y=+ym.slice(0,4),mo=+ym.slice(5,7),dn=new Date(y,mo,0).getDate();
  for(var d=1;d<=dn;d++){var iso=ym+'-'+(d<10?'0':'')+d;if(iso>today())break;o.doneSets+=B.setsOn(iso).length}
  return o;
}
function shiftMonth(ym,n){var y=+ym.slice(0,4),m=+ym.slice(5,7)-1+n;y+=Math.floor(m/12);m=((m%12)+12)%12;return y+'-'+(m<9?'0':'')+(m+1)}
function mLabel(ym){return MN[+ym.slice(5,7)-1]+' '+ym.slice(0,4)}

/* ---------- отрисовка ---------- */
function rateCard(){
  var r=rates();
  if(!r.rate)return'<div class="card warn"><h3>Сначала ставка</h3><div class="hint" style="margin-bottom:8px">Сколько ты стоишь за час чистой работы? Одно число, его можно менять в любой момент (и в «Обзоре»).</div>'+
    '<div class="flds"><label class="fld">Ставка за час, '+E(D.settings().currency)+'<input id="pr-rate" type="number" inputmode="decimal" min="0" step="any" placeholder="500"></label></div>'+
    '<div class="btnrow"><button class="btn pri" data-a="set-rate">Сохранить ставку</button></div></div>';
  return'<div class="card"><h3>Цена твоего подхода</h3>'+
    '<div class="row"><span>Подход '+r.setMin+' мин (чистая ставка '+E(D.fmtMoney(r.rate))+'/ч)</span><b>'+E(D.fmtMoney(r.setPrice))+'</b></div>'+
    '<div class="row"><span>С перерывом '+r.brk+' мин на часах уходит '+(r.setMin+r.brk)+' мин, ставка с перерывами</span><b>'+E(D.fmtMoney(r.eff))+'/ч</b></div>'+
    '<div class="hint">Меняется в «Обзоре» → Настройки (ставка, длина подхода).</div></div>';
}
function resHtml(){
  var f=ui.f,a=parseAmt(f.amount),r=rates();
  if(!r.rate)return'';
  if(!(a>0))return'<div class="hint">Введи сумму, и я покажу, сколько жизни она стоит.</div>';
  var c=calc(a);
  return'<div class="big">'+fnum(c.sets)+'<small> подх. жизни</small></div>'+
    '<div class="row"><span>Чистой работы</span><b>'+E(D.fmtHours(c.cleanMin))+'</b></div>'+
    '<div class="row"><span>С перерывами, на часах</span><b>'+E(D.fmtHours(c.calMin))+'</b></div>'+
    '<div class="row"><span>В рабочих днях (норма '+B.work().target+' подх.)</span><b>'+fnum(c.days)+' дн.</b></div>';
}
function ctxHtml(){
  var t=ui.f.title.trim(),h='';if(t.length<3)return'';
  var CC=window.CompassConstitution,CL=window.CompassLessons;
  if(CC){var m=CC.match(t);
    if(m.redlines.length)h+='<div class="card warn"><h3>🚧 Красная линия</h3>'+m.redlines.map(function(x){return'<div class="it-t">'+E(x.t)+'</div>'}).join('')+'</div>';
    if(m.rules.length)h+='<div class="card note"><h3>📜 Твоё правило</h3>'+m.rules.map(function(x){return'<div class="it-t"><span class="lbl">Если</span> '+E(x.situation)+'</div><div class="it-s"><span class="lbl">То</span> '+E(x.action)+'</div>'}).join('')+'</div>'}
  if(CL){var ls=CL.suggest(t,ui.f.seen);if(ls.length)h+='<div class="card warn"><h3>🧱 Урок из твоего опыта</h3>'+ls.map(function(L){return'<div class="it-t">'+E(L.rule)+'</div><div class="it-s">'+E(L.mistake)+'</div>'}).join('')+'</div>'}
  return h;
}
function impulseHtml(){
  var f=ui.f,a=parseAmt(f.amount),c=calc(a),n=f.q.filter(Boolean).length;
  var h='<div class="card note"><h3>🛑 Проверка импульса</h3><div class="hint" style="margin-bottom:6px">Ответь честно. Отметь то, что верно.</div>';
  QS.forEach(function(q,i){
    var txt=i===2&&c?'Я готов отработать '+fnum(c.sets)+' подх. ('+D.fmtHours(c.cleanMin)+') ради этого':q;
    h+='<label class="rv-i"><input type="checkbox" data-q="'+i+'"'+(f.q[i]?' checked':'')+'><span>'+E(txt)+'</span></label>'});
  var v=n===4?['ok','Похоже на осознанную покупку.']:n===3?['','Почти. Если остались сомнения, подожди пару дней.']:['bad','Лучше отложить: желание остынет, а вещь никуда не денется.'];
  return h+'<div class="'+(v[0]==='ok'?'ok':'')+'" style="font-weight:700;margin-top:6px">'+v[1]+' <span class="hint">('+n+' из 4)</span></div></div>';
}
function checkHtml(){
  var f=ui.f,h='<div class="h1">Цена часа</div><div class="sub">Любая сумма — это твои подходы. Реши, стоит ли вещь того, чтобы за неё отработать.</div>';
  if(ui.msg)h+='<div class="card note"><b>'+ui.msg+'</b></div>';
  h+=lessonOfferHtml()+dueHtml()+rateCard();
  var decs=D.list('decisions').filter(function(d){return d.area==='money'&&!d.outcome});
  h+='<div class="card"><h3>Хочу потратить</h3><div class="form">'+
    '<label class="fld">На что<input data-f="title" value="'+E(f.title)+'" maxlength="120" placeholder="Новые наушники"></label>'+
    '<div class="flds"><label class="fld">Сумма, '+E(D.settings().currency)+'<input data-f="amount" value="'+E(f.amount)+'" inputmode="decimal" placeholder="12 000"></label>'+
    '<label class="fld">Категория<select data-f="cat">'+CATS.map(function(c){return'<option'+(c===f.cat?' selected':'')+'>'+c+'</option>'}).join('')+'</select></label>'+
    '<label class="fld">Дата<input type="date" data-f="date" value="'+E(f.date)+'"></label></div>'+
    (decs.length?'<label class="fld">Связать с решением о деньгах <span class="opt">необязательно</span><select data-f="decisionId"><option value="">—</option>'+decs.map(function(d){return'<option value="'+E(d.id)+'"'+(d.id===f.decisionId?' selected':'')+'>'+E(d.title.slice(0,50))+'</option>'}).join('')+'</select></label>':'')+
    '<label class="rv-i"><input type="checkbox" data-imp'+(f.impulse?' checked':'')+'><span>Это импульс: не планировал(а) заранее</span></label></div>'+
    '<div id="pr-res" style="margin-top:6px">'+resHtml()+'</div></div>';
  if(f.impulse)h+=impulseHtml();
  h+='<div id="pr-ctx">'+ctxHtml()+'</div>';
  h+='<div class="btnrow"><button class="btn pri" data-a="buy">✅ Купил</button><button class="btn" data-a="skip">🚫 Отказался</button>'+
    '<select data-f="wait" style="min-height:42px;background:var(--bg-main);color:var(--text-main);border:1px solid var(--border-glow);border-radius:10px;padding:0 8px">'+[3,7,14,30].map(function(n){return'<option value="'+n+'"'+(+f.wait===n?' selected':'')+'>на '+n+' дн.</option>'}).join('')+'</select>'+
    '<button class="btn" data-a="wait">⏳ Отложить</button></div>';
  return h;
}
function dueHtml(){
  var t=today(),d=waiting().filter(function(r){return r.waitUntil&&r.waitUntil<=t});
  if(!d.length)return'';
  return'<div class="card warn"><h3>⏳ Срок отсрочки вышел</h3>'+d.map(function(r){var c=setsOf(r);
    return'<div class="item" data-id="'+E(r.id)+'"><div class="it-b" style="cursor:default"><div class="it-t">'+E(r.title)+'</div><div class="it-s">'+E(D.fmtMoney(r.amount))+(c?' · '+fnum(c)+' подх.':'')+' · ещё хочется?</div>'+
    '<div class="btnrow"><button class="btn sm" style="margin-left:0" data-a="d-buy">✅ Купил</button><button class="btn sm" style="margin-left:0" data-a="d-skip">🚫 Не нужно</button><button class="btn sm" style="margin-left:0" data-a="d-more">Ещё 7 дней</button></div></div></div>'}).join('')+'</div>';
}
function lessonOfferHtml(){
  if(!ui.les||!window.CompassLessons)return'';
  var l=ui.les;
  return'<div class="card warn"><h3>🧱 Это был урок?</h3><div class="hint" style="margin-bottom:8px">Если импульс повторяется, запиши правило одной строкой. Оно всплывёт в следующий раз.</div>'+
   '<label class="fld">Что случилось<input data-l="mistake" value="'+E(l.mistake)+'"></label><div style="height:8px"></div>'+
   '<label class="fld">Правило<input data-l="rule" value="'+E(l.rule)+'" maxlength="200" placeholder="Всё дороже 3 подходов — только через 7 дней"></label>'+
   '<div class="btnrow"><button class="btn pri" data-a="les-save">Записать урок</button><button class="btn" data-a="les-no">Нет, не урок</button></div></div>';
}
function spendCard(r){
  var c=setsOf(r),dm=DEC[r.decision]||['•',''],h='<div class="item" data-id="'+E(r.id)+'"><div class="it-b" style="cursor:default"><div class="it-t">'+dm[0]+' '+E(r.title)+(r.impulse?' <span class="tag">импульс</span>':'')+'</div>'+
   '<div class="it-s">'+E(D.fmtMoney(r.amount))+(c?' · '+fnum(c)+' подх.':'')+' · '+E(r.category||'')+' · '+fdate(r.date)+' · '+dm[1]+(r.decision==='waited'&&r.waitUntil?' до '+fdate(r.waitUntil):'')+'</div>';
  var dec=r.decisionId?D.get('decisions',r.decisionId):null;
  if(dec&&!dec.deleted)h+='<div class="it-s"><a href="#" data-a="to-dec" data-sid="'+E(dec.id)+'" style="color:var(--accent-cyan)">⚖️ '+E(dec.title.slice(0,40))+'</a></div>';
  h+='<div class="btnrow">';
  if(r.decision==='waited')h+='<button class="btn sm" style="margin-left:0" data-a="d-buy">✅ Купил</button><button class="btn sm" style="margin-left:0" data-a="d-skip">🚫 Не нужно</button>';
  if(r.impulse&&r.decision==='bought'&&!r.lessonId&&window.CompassLessons)h+='<button class="btn sm" style="margin-left:0" data-a="les-open">🧱 Это был урок?</button>';
  if(r.lessonId)h+='<span class="ok" style="align-self:center;font-size:13px">✓ урок записан</span>';
  return h+'<button class="btn sm" style="margin-left:0" data-a="del">Удалить</button></div></div></div>';
}
function listHtml(){
  var h='<div class="h1">Траты</div><div class="sub">Всё, что ты записал: купленное, отложенное и то, от чего отказался.</div>'+lessonOfferHtml()+dueHtml();
  var w=waiting().filter(function(r){return!(r.waitUntil&&r.waitUntil<=today())});
  if(w.length)h+='<div class="card"><h3>⏳ Отложено</h3>'+w.map(spendCard).join('')+'</div>';
  var rows=all().filter(function(r){return r.decision!=='waited'});
  if(!rows.length&&!w.length)return h+'<div class="card note"><b>Пока пусто.</b> Запиши первую трату на вкладке «Проверка»: сразу увидишь её цену в подходах.</div>';
  h+='<div class="card"><h3>История</h3>'+(rows.length?rows.slice(0,60).map(spendCard).join(''):'<div class="hint">Пока ничего не купил и не отклонил.</div>')+(rows.length>60?'<div class="hint">Показаны последние 60.</div>':'')+'</div>';
  return h;
}
function sumHtml(){
  var ym=ui.month,m=month(ym),r=rates(),isNow=ym===D.iso().slice(0,7);
  var h='<div class="h1">Итоги</div><div class="sub">Куда ушла твоя работа в этом месяце.</div>'+
   '<div class="btnrow" style="align-items:center"><button class="btn sm" style="margin-left:0" data-a="m-prev">←</button><b style="min-width:150px;text-align:center">'+mLabel(ym)+'</b><button class="btn sm" style="margin-left:0" data-a="m-next"'+(isNow?' disabled':'')+'>→</button></div>';
  if(!m.n)return h+'<div class="card note">За этот месяц трат нет.</div>';
  var share=m.doneSets&&r.rate?Math.round(m.boughtSets/m.doneSets*100):null;
  h+='<div class="grid"><div class="card"><h3>Потрачено</h3><div class="big">'+E(D.fmtMoney(m.bought))+'</div>'+
    (r.rate?'<div class="row"><span>В подходах</span><b>'+fnum(m.boughtSets)+'</b></div><div class="row"><span>Чистой работы</span><b>'+E(D.fmtHours(m.cleanMin))+'</b></div><div class="row"><span>С перерывами, на часах</span><b>'+E(D.fmtHours(m.calMin))+'</b></div>':'<div class="hint">Укажи ставку, чтобы увидеть подходы.</div>')+'</div>'+
    '<div class="card"><h3>Импульсы</h3><div class="big">'+E(D.fmtMoney(m.impulse))+'</div>'+
    '<div class="row"><span>Доля трат</span><b>'+(m.bought?Math.round(m.impulse/m.bought*100):0)+'%</b></div>'+(r.rate?'<div class="row"><span>В подходах</span><b>'+fnum(m.impulseSets)+'</b></div>':'')+'</div>'+
    '<div class="card"><h3>Сэкономлено</h3><div class="big" style="color:var(--accent-green)">'+E(D.fmtMoney(m.skipped))+'</div>'+(r.rate?'<div class="row"><span>В подходах</span><b>'+fnum(m.skippedSets)+'</b></div>':'')+'<div class="row"><span>Ещё в отсрочке</span><b>'+m.waiting+'</b></div></div></div>';
  if(share!==null)h+='<div class="card"><h3>Подходы: сделано и потрачено</h3><div class="row"><span>Сделано подходов за месяц</span><b>'+m.doneSets+'</b></div><div class="row"><span>Из них «съели» покупки</span><b>'+fnum(m.boughtSets)+' ('+share+'%)</b></div>'+
    '<div class="hint">Покупки считаются в подходах по твоей ставке, а не по реальному заработку, это ориентир.</div></div>';
  var cats=Object.keys(m.byCat).sort(function(a,b){return m.byCat[b]-m.byCat[a]}),mx=cats.length?m.byCat[cats[0]]:1;
  if(cats.length)h+='<div class="card"><h3>По категориям</h3>'+cats.map(function(c){return'<div class="bin"><div class="bin-l" style="grid-row:span 1">'+E(c)+'</div><div class="bin-b"><div class="bar h" style="width:'+Math.max(3,Math.round(m.byCat[c]/mx*100))+'%"></div></div></div><div class="hint" style="text-align:right;margin-top:-4px">'+E(D.fmtMoney(m.byCat[c]))+'</div>'}).join('')+'</div>';
  if(m.top.length)h+='<div class="card"><h3>Самые дорогие</h3>'+m.top.map(function(r2){var c=setsOf(r2);return'<div class="row"><span>'+E(r2.title.slice(0,34))+'</span><b>'+E(D.fmtMoney(r2.amount))+(c?' · '+fnum(c)+' подх.':'')+'</b></div>'}).join('')+'</div>';
  return h;
}
function tabsHtml(){
  var due=dueCount();
  return'<div class="tabs">'+[['check','Проверка'],['list','Траты'+(due?' · ⏳'+due:'')],['sum','Итоги']].map(function(t){return'<button class="'+(ui.tab===t[0]?'on':'')+'" data-a="tab" data-v="'+t[0]+'">'+t[1]+'</button>'}).join('')+'</div>';
}
function render(el){
  el.innerHTML=tabsHtml()+(ui.tab==='list'?listHtml():ui.tab==='sum'?sumHtml():checkHtml());
  bind(el);
}
function keepScroll(fn){var m=document.getElementById('cp-main'),t=m?m.scrollTop:0;fn();if(m)m.scrollTop=t}
function draw(top){if(top)window.Compass.go('price',true);else keepScroll(function(){window.Compass.go('price',true)})}

function save(decision){
  var f=ui.f,a=parseAmt(f.amount),t=f.title.trim();
  if(!t||!(a>0)){ui.msg='Заполни, на что и сколько.';return draw()}
  var r=rates(),rec={date:f.date||today(),title:t,amount:a,category:f.cat,impulse:!!f.impulse,decision:decision,waitUntil:decision==='waited'?D.addDays(today(),+f.wait||7):'',rate:r.rate,setMin:r.setMin,brk:r.brk};
  if(f.decisionId)rec.decisionId=f.decisionId;
  rec=D.add('spends',rec);
  var c=calc(a),s=c?fnum(c.sets)+' подх.':'';
  ui.msg=decision==='skipped'?'🚫 Отказался: сэкономлено '+E(D.fmtMoney(a))+(s?' ('+s+')':'')+'. Хорошее решение.':decision==='waited'?'⏳ Отложено до '+fdate(rec.waitUntil)+'. Напомню на вкладке «Траты» и в «Обзоре».':'🛒 Записано: '+E(D.fmtMoney(a))+(s?' = '+s:'');
  if(decision==='bought'&&rec.impulse&&window.CompassLessons)ui.les={id:rec.id,mistake:'Импульсивная покупка: «'+t+'», '+D.fmtMoney(a),rule:''};
  ui.f=blank();draw(true);
}
function decide(id,decision){
  var r=D.get('spends',id);if(!r)return;
  var p={decision:decision,waitUntil:''};if(decision==='bought')p.date=today();
  D.update('spends',id,p);
  if(decision==='bought'&&r.impulse&&!r.lessonId&&window.CompassLessons)ui.les={id:id,mistake:'Импульсивная покупка: «'+r.title+'», '+D.fmtMoney(r.amount),rule:''};
  draw(true);
}

function bind(el){
  el.onclick=function(e){
    var b=e.target.closest('[data-a]');if(!b||b.disabled)return;
    var a=b.getAttribute('data-a'),card=b.closest('[data-id]'),id=card?card.getAttribute('data-id'):null;
    if(a==='to-dec')e.preventDefault();
    switch(a){
      case'tab':ui.tab=b.getAttribute('data-v');ui.msg='';return draw(true);
      case'set-rate':var v=parseAmt(document.getElementById('pr-rate').value);if(v>0){D.setSection('settings',{hourRate:v});draw()}return;
      case'buy':return save('bought');
      case'skip':return save('skipped');
      case'wait':return save('waited');
      case'd-buy':return decide(id,'bought');
      case'd-skip':return decide(id,'skipped');
      case'd-more':D.update('spends',id,{waitUntil:D.addDays(today(),7)});return draw();
      case'del':if(confirm('Удалить запись?')){D.remove('spends',id);draw()}return;
      case'to-dec':if(window.CompassDecisions)window.CompassDecisions.open(b.getAttribute('data-sid'));return;
      case'les-open':var r0=D.get('spends',id);if(r0){ui.les={id:id,mistake:'Импульсивная покупка: «'+r0.title+'», '+D.fmtMoney(r0.amount),rule:''};draw(true)}return;
      case'les-no':ui.les=null;return draw();
      case'les-save':{
        var l=ui.les;if(!l||!l.rule.trim()){return}
        var rec=window.CompassLessons.add(l.mistake,l.rule,{type:'spend',id:l.id});
        if(rec){var sp=D.get('spends',l.id);D.update('lessons',rec.id,{tags:['деньги','покупки'],keywords:csvWords(sp?sp.title:'')});D.update('spends',l.id,{lessonId:rec.id});ui.msg='🧱 Урок записан в Банк уроков.'}
        ui.les=null;return draw(true);
      }
      case'm-prev':ui.month=shiftMonth(ui.month,-1);return draw(true);
      case'm-next':ui.month=shiftMonth(ui.month,1);return draw(true);
    }
  };
  el.oninput=function(e){
    var x=e.target,k=x.getAttribute('data-f'),lk=x.getAttribute('data-l');
    if(lk&&ui.les){ui.les[lk]=x.value;return}
    if(!k)return;
    ui.f[k]=x.value;
    if(k==='title'||k==='amount'){var r=document.getElementById('pr-res'),c=document.getElementById('pr-ctx');if(r)r.innerHTML=resHtml();if(k==='title'&&c)c.innerHTML=ctxHtml();}
  };
  el.onchange=function(e){
    var x=e.target;
    if(x.hasAttribute('data-imp')){ui.f.impulse=x.checked;return draw()}
    if(x.hasAttribute('data-q')){ui.f.q[+x.getAttribute('data-q')]=x.checked;return draw()}
    var k=x.getAttribute('data-f');if(k==='decisionId'||k==='cat'||k==='wait'||k==='date')ui.f[k]=x.value;
  };
}

window.CompassPrice={dueCount:dueCount,month:month,calc:calc,
  prefill:function(o){o=o||{};ui.tab='check';ui.prefilled=true;if(o.title&&!ui.f.title)ui.f.title=o.title;if(o.decisionId)ui.f.decisionId=o.decisionId}};

window.Compass.register({id:'price',icon:'⏳',title:'Цена часа',short:'Цена',
  badge:function(){var n=dueCount();return n?'⏳ '+n:''},
  render:render,
  refresh:function(el){var a=document.activeElement;if(a&&el.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;keepScroll(function(){render(el)})}});
})();
