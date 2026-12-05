/* Компас · m-people.js — Люди (этап 7)
   Личная CRM: кому давно не писал, дни рождения, о чём говорили, что человек любит. Напоминания идут в Telegram через расписание основного приложения.
   Данные: state.compass.people[] (мягкое удаление): name, relation, birthday ('ГГГГ-ММ-ДД' | '--ММ-ДД'), lastContact, cadenceDays, likes[], notes[], talks[{date,text}], tgRemind, snoozeUntil.
   Расчёты (давность, дни рождения, события для бота) — compass/ptg.js. API: window.CompassPeople { dueCount, overdue, upcoming, list }. */
(function(){
'use strict';
var D=window.CompassData,P=window.CompassPeopleTg,E=D.esc;
var REL=['Семья','Друг','Коллега','Партнёр','Другое'];
var CAD=[[0,'не напоминать'],[7,'раз в неделю'],[14,'раз в 2 недели'],[30,'раз в месяц'],[60,'раз в 2 месяца'],[90,'раз в 3 месяца'],[180,'раз в полгода']];
var ui={view:'list',sel:null,form:null,q:'',sort:'due',talk:null,err:''};

function today(){return D.iso()}
function fdate(iso){return iso?iso.split('-').reverse().join('.'):''}
function csv(s){return String(s||'').split(/[,;\n]+/).map(function(x){return x.trim()}).filter(Boolean)}
function lines(s){return String(s||'').split(/\n+/).map(function(x){return x.trim()}).filter(Boolean)}
function pl(n,a,b,c){return P.plural(n,a,b,c)}
function all(){return D.list('people')}
function st(p){return P.status(p,today())}
function bdText(b){var m=/^(\d{4}|--)-(\d{2})-(\d{2})$/.exec(b||'');return m?m[3]+'.'+m[2]+(m[1]==='--'?'':'.'+m[1]):''}
function parseBd(t){
  t=String(t||'').trim();if(!t)return{v:''};
  var m=/^(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{4}))?$/.exec(t);if(!m)return{err:1};
  var d=+m[1],mo=+m[2],y=m[3]?+m[3]:0;
  if(mo<1||mo>12||d<1||d>31||(y&&(y<1900||y>+today().slice(0,4))))return{err:1};
  var dim=new Date(y||2000,mo,0).getDate();if(d>dim)return{err:1};
  return{v:(y?y:'--')+'-'+(mo<10?'0':'')+mo+'-'+(d<10?'0':'')+d};
}
function overdue(){return all().filter(function(p){return st(p).over>=0}).sort(function(a,b){return st(b).over-st(a).over})}
function upcoming(days){return all().filter(function(p){var s=st(p);return s.bd&&s.bd.days<=days}).sort(function(a,b){return st(a).bd.days-st(b).bd.days})}
function dueCount(){return overdue().length+upcoming(3).filter(function(p){return st(p).over<0}).length}
function tgState(){
  var c={};try{c=JSON.parse(localStorage.getItem('rs_tg_v1')||'{}')}catch(e){}
  if(c.mode==='cloud'&&c.url&&c.secret)return'cloud';
  if(c.mode==='direct'&&c.token&&c.chat)return'direct';
  return'off';
}

/* ---------- отрисовка ---------- */
function sinceText(p){
  var s=st(p),h=p.lastContact?s.since+' '+pl(s.since,'день','дня','дней')+' назад':'контактов не было';
  return h+(s.cad?' · цель раз в '+s.cad+' '+pl(s.cad,'день','дня','дней'):'');
}
function bdBadge(p){
  var s=st(p);if(!s.bd||s.bd.days>30)return'';
  return'<span class="tag">🎂 '+(s.bd.days===0?'сегодня':s.bd.days===1?'завтра':'через '+s.bd.days+' дн.')+'</span>';
}
function row(p,quick){
  var s=st(p),h='<div class="item" data-id="'+E(p.id)+'"><div class="it-b" data-a="open"><div class="it-t">'+E(p.name)+' '+(p.relation?'<span class="hint">'+E(p.relation)+'</span> ':'')+bdBadge(p)+'</div>'+
    '<div class="it-s '+(s.over>=0?'st2 due':'')+'">'+sinceText(p)+'</div></div>';
  if(quick)h+='<div class="it-c" style="flex-direction:column;gap:4px"><button class="btn sm" data-a="wrote">✅ Написал(а)</button><button class="btn sm" data-a="snooze">Позже</button></div>';
  return h+'</div>';
}
function tgCard(){
  var t=tgState(),on=D.settings().tgReminders,h='<div class="card"><h3>📲 Напоминания в Telegram</h3>'+
    '<label class="rv-i"><input type="checkbox" data-tg'+(on?' checked':'')+'><span>Присылать напоминания о людях (дни рождения в 9:00 и накануне в 20:00, «давно не писал» в 10:00)</span></label>';
  if(t==='off')h+='<div class="hint" style="margin-top:6px">Бот пока не подключён. На главной: «📲 Телефон» → «Через облако» (работает и при закрытом приложении) или «Из приложения».</div>';
  else h+='<div class="hint" style="margin-top:6px">'+(t==='cloud'?'Подключено через облако: напоминания приходят и при закрытом приложении.':'Подключено в режиме «из приложения»: напоминания приходят, пока приложение открыто.')+' Команда бота: <b>/people</b> (или /люди), для неё нужен обновлённый воркер.</div>';
  if(on&&P){var ev=P.events(D.main.state(),Date.now()).slice(0,3);
    if(ev.length)h+='<div class="hint" style="margin-top:8px"><b>Ближайшие:</b></div>'+ev.map(function(e){var d=new Date(e.at);return'<div class="it-s">'+('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+' '+('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)+' · '+E(e.text.split('\n').slice(0,2).join(' ').slice(0,90))+'</div>'}).join('')}
  return h+'</div>';
}
function listHtml(){
  var rows=all(),q=ui.q.trim().toLowerCase();
  var h='<div class="h1">Люди</div><div class="sub">Кому давно не писал, у кого скоро день рождения, о чём говорили и что человек любит.</div>';
  h+='<div class="btnrow"><button class="btn pri" data-a="new">＋ Добавить человека</button></div>';
  if(!rows.length)return h+'<div class="card note"><b>Начни с трёх-пяти близких.</b> Для каждого укажи, как часто хочешь общаться, и дату рождения. Дальше Компас сам скажет, кому пора написать.</div>'+tgCard();
  var od=overdue();
  if(od.length)h+='<div class="card warn"><h3>🫂 Пора написать</h3>'+od.slice(0,8).map(function(p){return row(p,true)}).join('')+(od.length>8?'<div class="hint">и ещё '+(od.length-8)+' в списке ниже</div>':'')+'</div>';
  var up=upcoming(30);
  if(up.length)h+='<div class="card note"><h3>🎂 Дни рождения</h3>'+up.slice(0,6).map(function(p){var b=st(p).bd;return'<div class="item" data-id="'+E(p.id)+'"><div class="it-b" data-a="open"><div class="it-t">'+E(p.name)+'</div><div class="it-s">'+(b.days===0?'сегодня':b.days===1?'завтра':'через '+b.days+' '+pl(b.days,'день','дня','дней'))+' · '+fdate(b.date).slice(0,5)+(b.age?' · исполняется '+b.age:'')+'</div></div></div>'}).join('')+'</div>';
  if(rows.length>6)h+='<label class="fld" style="margin-bottom:10px"><input id="pp-q" value="'+E(ui.q)+'" placeholder="Поиск по имени, заметкам, интересам"></label>';
  h+='<div class="chips"><button class="'+(ui.sort==='due'?'on':'')+'" data-a="sort" data-v="due">Давно не писал</button><button class="'+(ui.sort==='name'?'on':'')+'" data-a="sort" data-v="name">По имени</button></div>';
  var f=rows.filter(function(p){return!q||(p.name+' '+(p.relation||'')+' '+(p.likes||[]).join(' ')+' '+(p.notes||[]).join(' ')+' '+(p.talks||[]).map(function(t){return t.text}).join(' ')).toLowerCase().indexOf(q)>=0});
  f.sort(ui.sort==='name'?function(a,b){return a.name.localeCompare(b.name,'ru')}:function(a,b){var x=st(a),y=st(b);return(y.over>=0?1:0)-(x.over>=0?1:0)||y.since-x.since});
  h+='<div class="card"><h3>Все · '+f.length+'</h3>'+(f.length?f.map(function(p){return row(p,false)}).join(''):'<div class="hint">Никого не найдено.</div>')+'</div>';
  return h+tgCard();
}
function cardHtml(){
  var p=D.get('people',ui.sel);if(!p||p.deleted){ui.view='list';return listHtml()}
  var s=st(p),h='<div class="btnrow"><button class="btn sm" style="margin-left:0" data-a="back">← Все люди</button></div>'+
   '<div class="h1">'+E(p.name)+'</div><div class="sub">'+E(p.relation||'')+(p.relation&&s.bd?' · ':'')+(s.bd?'день рождения '+fdate(s.bd.date).slice(0,5)+(s.bd.age?' (будет '+s.bd.age+')':''):'')+'</div>';
  h+='<div class="card" data-id="'+E(p.id)+'"><div class="row"><span>Последний контакт</span><b>'+(p.lastContact?fdate(p.lastContact)+' ('+s.since+' дн. назад)':'не было')+'</b></div>'+
   '<div class="row"><span>Как часто хочу общаться</span><b>'+(s.cad?'раз в '+s.cad+' '+pl(s.cad,'день','дня','дней'):'не задано')+'</b></div>'+
   (s.cad&&s.due?'<div class="row"><span>Следующий контакт до</span><b class="'+(s.over>=0?'st2 due':'')+'">'+fdate(s.due)+(s.over>0?' (просрочено на '+s.over+' дн.)':'')+'</b></div>':'')+
   (p.snoozeUntil&&p.snoozeUntil>today()?'<div class="row"><span>Напоминание отложено до</span><b>'+fdate(p.snoozeUntil)+'</b></div>':'')+
   '<div class="row"><span>Telegram</span><b>'+(p.tgRemind===false?'выключено':'включено')+'</b></div>'+
   '<div class="btnrow"><button class="btn pri" data-a="wrote">✅ Написал(а) сегодня</button><button class="btn" data-a="snooze">Позже на 3 дня</button></div></div>';
  if((p.likes||[]).length)h+='<div class="card"><h3>Что любит</h3><div class="kws">'+p.likes.map(function(k){return'<span>'+E(k)+'</span>'}).join('')+'</div></div>';
  if((p.notes||[]).length)h+='<div class="card"><h3>Заметки</h3>'+p.notes.map(function(n){return'<div class="it-s" style="color:var(--text-main)">• '+E(n)+'</div>'}).join('')+'</div>';
  var t=ui.talk||{text:'',date:today()},talks=(p.talks||[]).slice().sort(function(a,b){return a.date<b.date?1:-1});
  h+='<div class="card" data-id="'+E(p.id)+'"><h3>О чём говорили</h3><div class="form"><label class="fld"><textarea rows="2" data-t="text" placeholder="Что обсудили, о чём договорились, что важного он(а) рассказал(а)">'+E(t.text)+'</textarea></label>'+
   '<div class="flds"><label class="fld">Дата<input type="date" data-t="date" value="'+E(t.date)+'"></label></div><div class="btnrow"><button class="btn pri" data-a="talk-add">Записать разговор</button></div></div>'+
   (talks.length?talks.map(function(x,i){return'<div class="item"><div class="it-b" style="cursor:default"><div class="it-s">'+fdate(x.date)+'</div><div class="it-t" style="font-weight:400">'+E(x.text)+'</div></div><div class="it-c"><button class="ico" data-a="talk-del" data-i="'+(p.talks.indexOf(x))+'" title="Удалить">✕</button></div></div>'}).join(''):'<div class="hint">Пока ничего не записано.</div>')+'</div>';
  h+='<div class="btnrow"><button class="btn" data-a="edit">Править</button><button class="btn" data-a="del">Удалить</button></div>';
  return h;
}
function formHtml(){
  var f=ui.form,edit=!!f.id;
  return'<div class="h1">'+(edit?'Правка':'Новый человек')+'</div><div class="sub">Достаточно имени. Остальное можно дописать позже.</div>'+
  '<div class="card"><div class="form"><label class="fld">Имя<input data-f="name" value="'+E(f.name)+'" maxlength="80" placeholder="Анна"></label>'+
  '<label class="fld">Кто это<select data-f="relation"><option value="">—</option>'+REL.map(function(r){return'<option'+(r===f.relation?' selected':'')+'>'+r+'</option>'}).join('')+'</select></label>'+
  '<label class="fld">День рождения <span class="opt">ДД.ММ или ДД.ММ.ГГГГ</span><input data-f="birthday" value="'+E(f.birthday)+'" inputmode="numeric" placeholder="14.03.1990"></label>'+
  '<div class="flds"><label class="fld">Последний контакт<input type="date" data-f="lastContact" value="'+E(f.lastContact)+'"></label>'+
  '<label class="fld">Хочу общаться<select data-f="cadenceDays">'+CAD.map(function(c){return'<option value="'+c[0]+'"'+(+f.cadenceDays===c[0]?' selected':'')+'>'+c[1]+'</option>'}).join('')+'</select></label></div>'+
  '<label class="fld">Что любит <span class="opt">через запятую</span><input data-f="likes" value="'+E(f.likes)+'" placeholder="кофе, походы, фантастика"></label>'+
  '<label class="fld">Заметки <span class="opt">по строке на мысль</span><textarea rows="3" data-f="notes">'+E(f.notes)+'</textarea></label>'+
  '<label class="rv-i"><input type="checkbox" data-f-tg'+(f.tgRemind?' checked':'')+'><span>Напоминать об этом человеке в Telegram</span></label></div></div>'+
  '<div id="pp-err" class="hint" style="color:var(--accent-red);min-height:18px">'+E(ui.err)+'</div><div class="btnrow"><button class="btn pri" data-a="save">Сохранить</button><button class="btn" data-a="cancel">Отмена</button></div>';
}
function draftOf(p){
  return p?{id:p.id,name:p.name,relation:p.relation||'',birthday:bdText(p.birthday),lastContact:p.lastContact||'',cadenceDays:+p.cadenceDays||0,likes:(p.likes||[]).join(', '),notes:(p.notes||[]).join('\n'),tgRemind:p.tgRemind!==false}
   :{id:null,name:'',relation:'',birthday:'',lastContact:today(),cadenceDays:30,likes:'',notes:'',tgRemind:true};
}
function render(el){
  if(!P){el.innerHTML='<div class="card">Не загрузился ptg.js.</div>';return}
  el.innerHTML=ui.view==='form'?formHtml():ui.view==='card'?cardHtml():listHtml();
  bind(el);
}
function keepScroll(fn){var m=document.getElementById('cp-main'),t=m?m.scrollTop:0;fn();if(m)m.scrollTop=t}
function draw(top){if(top)window.Compass.go('people',true);else keepScroll(function(){window.Compass.go('people',true)})}

function bind(el){
  el.onclick=function(e){
    var b=e.target.closest('[data-a]');if(!b)return;
    var a=b.getAttribute('data-a'),card=b.closest('[data-id]'),id=card?card.getAttribute('data-id'):ui.sel;
    switch(a){
      case'new':ui.form=draftOf(null);ui.err='';ui.view='form';return draw(true);
      case'open':ui.sel=id;ui.view='card';ui.talk=null;return draw(true);
      case'back':ui.view='list';return draw(true);
      case'sort':ui.sort=b.getAttribute('data-v');return draw();
      case'edit':ui.form=draftOf(D.get('people',ui.sel));ui.err='';ui.view='form';return draw(true);
      case'cancel':ui.view=ui.sel&&ui.form&&ui.form.id?'card':'list';ui.form=null;return draw(true);
      case'save':{
        var f=ui.form,nm=f.name.trim();
        if(!nm){ui.err='Нужно имя.';return draw()}
        var bd=parseBd(f.birthday);if(bd.err){ui.err='Дата рождения: формат ДД.ММ или ДД.ММ.ГГГГ.';return draw()}
        var rec={name:nm,relation:f.relation,birthday:bd.v,lastContact:f.lastContact,cadenceDays:+f.cadenceDays||0,likes:csv(f.likes),notes:lines(f.notes),tgRemind:!!f.tgRemind};
        if(f.id){D.update('people',f.id,rec);ui.sel=f.id;ui.view='card'}
        else{rec.talks=[];rec.snoozeUntil='';var n=D.add('people',rec);ui.sel=n.id;ui.view='card'}
        ui.form=null;return draw(true);
      }
      case'del':if(confirm('Удалить человека вместе с записями разговоров?')){D.remove('people',ui.sel);ui.view='list';ui.sel=null;draw(true)}return;
      case'wrote':D.update('people',id,{lastContact:today(),snoozeUntil:''});return draw();
      case'snooze':D.update('people',id,{snoozeUntil:D.addDays(today(),3)});return draw();
      case'talk-add':{
        var p=D.get('people',ui.sel),t=ui.talk||{text:'',date:today()};
        if(!p||!t.text.trim())return;
        var talks=(p.talks||[]).concat([{date:t.date||today(),text:t.text.trim()}]);
        var patch={talks:talks};if(!p.lastContact||(t.date||today())>p.lastContact)patch.lastContact=t.date||today();
        patch.snoozeUntil='';D.update('people',p.id,patch);ui.talk=null;return draw();
      }
      case'talk-del':{var p2=D.get('people',ui.sel);if(!p2)return;var ts=(p2.talks||[]).slice();ts.splice(+b.getAttribute('data-i'),1);D.update('people',p2.id,{talks:ts});return draw()}
    }
  };
  el.oninput=function(e){
    var x=e.target,k=x.getAttribute('data-f'),tk=x.getAttribute('data-t');
    if(x.id==='pp-q'){ui.q=x.value;var pos=x.selectionStart;draw();var s=document.getElementById('pp-q');if(s){s.focus();try{s.setSelectionRange(pos,pos)}catch(er){}}return}
    if(k&&ui.form)ui.form[k]=x.value;
    if(tk){ui.talk=ui.talk||{text:'',date:today()};ui.talk[tk]=x.value}
  };
  el.onchange=function(e){
    var x=e.target;
    if(x.hasAttribute('data-f-tg')&&ui.form){ui.form.tgRemind=x.checked;return}
    if(x.hasAttribute('data-tg')){D.setSection('settings',{tgReminders:x.checked});return draw()}
    var k=x.getAttribute('data-f');if(k&&ui.form)ui.form[k]=x.value;
  };
}

window.CompassPeople={dueCount:dueCount,overdue:overdue,upcoming:upcoming,list:all};

window.Compass.register({id:'people',icon:'🫂',title:'Люди',short:'Люди',
  badge:function(){var n=P?dueCount():0;return n?'🫂 '+n:''},
  render:render,
  refresh:function(el){var a=document.activeElement;if(a&&el.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;keepScroll(function(){render(el)})}});
})();
