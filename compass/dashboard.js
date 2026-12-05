/* Компас · dashboard.js — обзор: живые данные из Reality System + настройки */
(function(){
'use strict';
var D=window.CompassData,B=D.main,E=D.esc;
var MOODS=['😞','😕','😐','🙂','😄'];
var hOpen=false,hMsg='';
function modCount(id){
  var r=D.root();
  switch(id){
    case'constitution':var c=r.constitution;return c.principles.length+c.redlines.length+c.rules.length+c.bestSelf.length;
    case'decisions':return D.list('decisions').length;
    case'lessons':return D.list('lessons').length;
    case'price':return D.list('spends').length;
    case'people':return D.list('people').length;
    case'recap':return Object.keys(r.recap.generated).length;
  }return 0;
}
var META=[
 ['constitution','📜','Конституция жизни','принципы, красные линии, правила','пусто'],
 ['decisions','⚖️','Журнал решений','прогноз, pre-mortem, сверка','пусто'],
 ['lessons','🧱','Банк уроков','ошибка → правило','пусто'],
 ['price','⏳','Цена часа','траты в подходах жизни','пусто'],
 ['people','🫂','Люди','кому давно не писал','пусто'],
 ['recap','🎞️','Жизнь за год','итоги месяца и года','пусто']];
function render(el){
  var today=D.iso(),w=B.work(),sets=B.setsOn(today),n=sets.length,min=B.minutesOn(today),wk=B.stats(7),ck=B.checkin(today),last=B.lastCheckin(),goals=B.activeGoals();
  var live=D.mode==='embedded';
  var h='<div class="h1">Обзор</div><div class="sub">'+(live?'Данные Reality System подключены вживую.':'Автономный режим: показан последний снимок данных из сохранения.')+'</div>';
  var CL=window.CompassLessons,ln=CL?CL.pendingCount():0;
  if(ln)h+='<div class="card warn" style="margin-bottom:12px"><b>🧱 В твоих записях всплыла ситуация из Банка уроков: '+ln+'.</b> <button class="btn pri sm" data-go="lessons">Открыть</button></div>';
  var CD=window.CompassDecisions,dn=CD?CD.dueCount():0;
  if(dn)h+='<div class="card warn" style="margin-bottom:12px"><b>⚖️ Пора сверить решения: '+dn+'.</b> <button class="btn pri sm" data-go="decisions">Открыть</button></div>';
  var CP=window.CompassPrice,pn=CP?CP.dueCount():0;
  if(pn)h+='<div class="card warn" style="margin-bottom:12px"><b>⏳ Срок отсрочки покупки вышел: '+pn+'.</b> <button class="btn pri sm" data-go="price">Открыть</button></div>';
  var CPe=window.CompassPeople,pe=CPe?CPe.overdue().length:0,bd=CPe?CPe.upcoming(3):[];
  if(pe||bd.length)h+='<div class="card warn" style="margin-bottom:12px"><b>🫂 '+(pe?'Давно не писал: '+pe+'. ':'')+(bd.length?'Скоро день рождения: '+bd.slice(0,3).map(function(p){return D.esc(p.name)}).join(', ')+'.':'')+'</b> <button class="btn pri sm" data-go="people">Открыть</button></div>';
  var CC=window.CompassConstitution,rs=CC&&CC.reviewState();
  if(rs&&rs.st==='due')h+='<div class="card warn" style="margin-bottom:12px"><b>📜 Пора пересмотреть Конституцию жизни.</b> <button class="btn pri sm" data-go="constitution">Открыть</button></div>';
  h+='<div class="grid">';
  h+='<div class="card"><h3>Сегодня</h3><div class="big">'+n+'<small> / '+w.target+' подх.</small></div>'+
     '<div class="row"><span>Чистой работы</span><b>'+E(D.fmtHours(min))+'</b></div>'+
     '<div class="row"><span>Настроение · энергия</span><b>'+(ck?MOODS[(ck.mood||3)-1]+' · '+(ck.energy||'–')+'/5':'чек-ина нет')+'</b></div></div>';
  h+='<div class="card"><h3>7 дней</h3><div class="big">'+wk.sets+'<small> подходов</small></div>'+
     '<div class="row"><span>Чистой работы</span><b>'+E(D.fmtHours(wk.min))+'</b></div>'+
     '<div class="row"><span>Активных дней</span><b>'+wk.active+' из 7</b></div>'+
     '<div class="row"><span>Лучший день</span><b>'+(wk.best.n?wk.best.d.slice(5).split('-').reverse().join('.')+' · '+wk.best.n:'—')+'</b></div></div>';
  h+='<div class="card"><h3>Путь</h3><div class="big">'+B.streak()+'<small> дн. серия</small></div>'+
     '<div class="row"><span>Уровень</span><b>'+B.level()+'</b></div>'+
     '<div class="row"><span>XP всего</span><b>'+B.xp().toLocaleString('ru-RU')+'</b></div></div>';
  var near=goals.filter(function(g){return g.deadline}).sort(function(a,b){return a.deadline<b.deadline?-1:1})[0];
  h+='<div class="card"><h3>Цели</h3><div class="big">'+goals.length+'<small> активных</small></div>'+
     '<div class="row"><span>Ближайший срок</span><b>'+(near?E(near.title.slice(0,24))+' · '+near.deadline.split('-').reverse().join('.'):'—')+'</b></div>'+
     '<div class="row"><span>Заметок</span><b>'+B.notesCount()+'</b></div></div>';
  h+='</div>';
  var tk=B.timeByTaskDays(7);
  if(tk.sets){h+='<div class="card"><h3>По задачам · 7 дней</h3>';
    if(tk.list.length){var all=tk.total||1;tk.list.slice(0,4).forEach(function(x){h+='<div class="row"><span>'+E(x.name.slice(0,28))+'</span><b>'+E(D.fmtHours(x.min))+' · '+Math.round(x.min/all*100)+'%</b></div>'});
      if(tk.none)h+='<div class="row"><span>Без задачи</span><b>'+E(D.fmtHours(tk.none))+'</b></div>';
      h+='<div class="hint" style="margin-top:6px">Полная разбивка — в «Жизни за год».</div>'}
    else h+='<div class="hint">Привяжи задачу к подходу в Reality System — здесь появится время по задачам.</div>';
    h+='</div>'}
  var CI=window.CompassInsights,ins=CI?CI.list():[];
  if(ins.length){h+='<div class="card"><h3>Что видно из твоих данных</h3>';
    ins.forEach(function(x,i){h+='<div class="ins"><span class="ii">'+x.icon+'</span><span>'+E(x.text)+'</span>'+(x.go?'<button class="btn sm" data-go="'+x.go+'">→</button>':'')+'</div>'});
    h+='</div>'}
  h+='<div class="h1" style="font-size:17px;margin:6px 0 10px">Модули</div><div class="grid">';
  META.forEach(function(m){var c=modCount(m[0]);h+='<button class="mod" data-go="'+m[0]+'"><span class="ic">'+m[1]+'</span><span><b>'+m[2]+'</b><small>'+m[3]+'</small></span><span class="st '+(c?'ok':'')+'">'+(c?c+' зап.':m[4])+'</span></button>'});
  h+='</div>';
  var s=D.settings();
  h+='<div class="card"><h3>Настройки · ставка и подход</h3><div class="flds">'+
     '<label class="fld">Ставка за час<input id="s-rate" type="number" inputmode="decimal" min="0" step="any" value="'+(s.hourRate||'')+'" placeholder="0"></label>'+
     '<label class="fld">Валюта<input id="s-cur" maxlength="4" value="'+E(s.currency)+'"></label>'+
     '<label class="fld">Минут в подходе<input id="s-set" type="number" inputmode="numeric" min="0" step="1" value="'+(s.setMinutes||'')+'" placeholder="авто: '+w.len+'"></label></div>'+
     '<div class="row"><span>Один подход сейчас стоит</span><b id="s-price">'+(s.hourRate?E(D.fmtMoney(D.setPrice())):'укажи ставку')+'</b></div>'+
     '<div class="hint">Ставка нужна для «Цены часа». Если «минут в подходе» пусто, берётся длина из таймера ('+w.len+' мин).</div></div>';
  if(CI){var hl=CI.health(),lv={ok:'в норме',mid:'заметный',big:'большой'}[hl.level];
    h+='<details class="card" id="s-health"'+(hOpen?' open':'')+'><summary><b>Данные и диагностика</b> <span class="hint" style="display:inline">· '+CI.kb(hl.compassBytes)+' · '+lv+(hl.broken.length?' · битых связей: '+hl.broken.length:'')+'</span></summary>'+
      '<div class="row"><span>Размер данных Компаса</span><b>'+CI.kb(hl.compassBytes)+' ('+Math.round(hl.share*100)+'% всего сохранения)</b></div>'+
      '<div class="row"><span>Удалённых записей (старше 90 дней)</span><b>'+hl.deleted+' ('+hl.deletedOld+')</b></div>'+
      '<div class="row"><span>Битых связей</span><b>'+hl.broken.length+'</b></div>'+
      (hl.broken.length?'<div class="hint">'+hl.broken.slice(0,5).map(function(b){return E(b.what)}).join('<br>')+'</div>':'')+
      (hl.level!=='ok'?'<div class="hint">Данные Компаса уже занимают много места. Если синхронизация или сохранение начнут тормозить, очисти удалённое.</div>':'')+
      '<div class="btnrow">'+(hl.broken.length?'<button class="btn sm" id="h-fix">Починить связи</button>':'')+(hl.deletedOld?'<button class="btn sm" id="h-purge">Очистить удалённое старше 90 дней</button>':'')+'<button class="btn sm" id="h-rep">Скопировать отчёт</button></div>'+
      '<div class="hint" id="h-msg">'+E(hMsg)+'</div></details>'}
  el.innerHTML=h;
  if(CI){var q=function(x){return el.querySelector(x)},msg=function(t){hMsg=t;var m=q('#h-msg');if(m)m.textContent=t};
    q('#s-health').addEventListener('toggle',function(){hOpen=this.open;if(!hOpen)hMsg=''});
    if(q('#h-fix'))q('#h-fix').onclick=function(){var n=CI.fix();hOpen=true;hMsg='Исправлено ссылок: '+n;window.Compass.refresh()};
    if(q('#h-purge'))q('#h-purge').onclick=function(){if(!confirm('Удалить насовсем записи, удалённые больше 90 дней назад? Если другое устройство не открывало приложение дольше, старая запись может вернуться при синхронизации.'))return;var n=CI.purge(90);hOpen=true;hMsg='Удалено насовсем: '+n;window.Compass.refresh()};
    q('#h-rep').onclick=function(){var t=CI.report();try{navigator.clipboard.writeText(t).then(function(){msg('Отчёт скопирован')},function(){msg(t)})}catch(e){msg(t)}}}
  Array.prototype.forEach.call(el.querySelectorAll('[data-go]'),function(b){b.onclick=function(){window.Compass.go(b.getAttribute('data-go'))}});
  function save(){var r=+el.querySelector('#s-rate').value;D.setSection('settings',{hourRate:isFinite(r)&&r>0?r:0,currency:(el.querySelector('#s-cur').value.trim()||'₽').slice(0,4),setMinutes:Math.max(0,Math.round(+el.querySelector('#s-set').value||0))});
    var p=D.settings();el.querySelector('#s-price').textContent=p.hourRate?D.fmtMoney(D.setPrice()):'укажи ставку'}
  ['#s-rate','#s-cur','#s-set'].forEach(function(q){el.querySelector(q).addEventListener('change',save)});
}
window.Compass.register({id:'overview',icon:'🧭',title:'Обзор',short:'Обзор',render:render});
})();
