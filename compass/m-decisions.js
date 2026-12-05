/* Компас · m-decisions.js — Журнал решений (этап 4)
   Запись решения ДО результата: варианты, прогноз, уверенность %, тревоги, pre-mortem, 10/10/10, дата сверки.
   Потом честная сверка и калибровка уверенности.
   Данные: state.compass.decisions[] (мягкое удаление). «Прогноз сбылся» = итог «как ждал» или «лучше»; «хуже» = не сбылся.
   Связи: Конституция (подсказки при записи), Банк уроков (итог «хуже» → предложение записать урок), Цена часа (деньги).
   API: window.CompassDecisions { dueCount, calibration, closed }. */
(function(){
'use strict';
var D=window.CompassData,E=D.esc;

var AREAS={money:['💰','Деньги'],work:['💼','Работа'],people:['🫂','Люди'],other:['🔹','Другое']};
var RES={better:['😄','Лучше, чем ждал'],as:['🙂','Как и ждал'],worse:['😕','Хуже, чем ждал']};
var BINS=[[0,20],[20,40],[40,60],[60,80],[80,101]];
var MIN_DATA=10;
var ui={tab:'list',filter:'',sel:null,form:null,closing:false,out:{result:'',note:''},lesson:null};

/* ---------- утилиты ---------- */
function fdate(iso){return iso?iso.split('-').reverse().join('.'):''}
function plural(n,a,b,c){var m=Math.abs(n)%100,k=m%10;return m>10&&m<20?c:k===1?a:k>=2&&k<=4?b:c}
function dbetween(a,b){var x=a.split('-').map(Number),y=b.split('-').map(Number);return Math.round((Date.UTC(y[0],y[1]-1,y[2])-Date.UTC(x[0],x[1]-1,x[2]))/864e5)}
function all(){return D.list('decisions')}
function isDue(r){return!r.outcome&&r.reviewOn&&r.reviewOn<=D.iso()}
function dueCount(){return all().filter(isDue).length}
function closed(){return all().filter(function(r){return r.outcome&&r.outcome.result&&typeof r.confidence==='number'})}
function hit(r){return r.outcome.result!=='worse'}
function chosenText(r){var o=(r.options||[]).filter(function(x){return x.id===r.chosen})[0];return o?o.t:''}
function pct(x){return Math.round(x*100)}

/* ---------- калибровка ---------- */
function calibration(){
  var c=closed(),n=c.length,res={n:n,enough:n>=MIN_DATA,min:MIN_DATA,bins:[],areas:[],brier:null,hitRate:null,avgConf:null,notes:[]};
  if(!n)return res;
  var hits=c.filter(hit).length,sumC=0,br=0;
  c.forEach(function(r){var p=r.confidence/100;sumC+=p;br+=Math.pow(p-(hit(r)?1:0),2)});
  res.hitRate=hits/n;res.avgConf=sumC/n;res.brier=br/n;
  BINS.forEach(function(b){
    var g=c.filter(function(r){return r.confidence>=b[0]&&r.confidence<b[1]}),h=g.filter(hit).length,s=0;g.forEach(function(r){s+=r.confidence/100});
    res.bins.push({lo:b[0],hi:Math.min(b[1],100),n:g.length,hits:h,rate:g.length?h/g.length:null,conf:g.length?s/g.length:null});
  });
  Object.keys(AREAS).forEach(function(k){
    var g=c.filter(function(r){return(r.area||'other')===k});if(!g.length)return;
    var h=g.filter(hit).length,s=0;g.forEach(function(r){s+=r.confidence/100});
    res.areas.push({k:k,n:g.length,hits:h,rate:h/g.length,conf:s/g.length,gap:s/g.length-h/g.length});
  });
  if(res.enough){
    var gap=res.avgConf-res.hitRate;
    if(Math.abs(gap)<0.08)res.notes.push('В целом твоя уверенность близка к реальности: заявлял в среднем '+pct(res.avgConf)+'%, сбылось '+pct(res.hitRate)+'%.');
    else if(gap>0)res.notes.push('В целом ты переоцениваешь себя: заявлял в среднем '+pct(res.avgConf)+'%, а сбылось '+pct(res.hitRate)+'%.');
    else res.notes.push('В целом ты недооцениваешь себя: заявлял в среднем '+pct(res.avgConf)+'%, а сбылось '+pct(res.hitRate)+'%.');
    var low={money:'в деньгах',work:'в работе',people:'в людях',other:'в прочем'};
    res.areas.forEach(function(a){
      if(a.n<3||Math.abs(a.gap)<0.15)return;
      res.notes.push((a.gap>0?'Переоцениваешь себя ':'Недооцениваешь себя ')+low[a.k]+' ('+a.hits+' из '+a.n+' сбылись при уверенности '+pct(a.conf)+'%).');
    });
  }
  return res;
}

/* ---------- черновик формы ---------- */
function newDraft(){return{id:null,title:'',area:'other',options:[{id:D.uid('o'),t:''},{id:D.uid('o'),t:''}],chosen:'',forecast:'',confidence:70,worries:'',premortem:'',m10:'',mo10:'',y10:'',reviewOn:D.addDays(D.iso(),14),seen:{}}}
function draftFrom(r){var t=r.tenTen||{};return{id:r.id,title:r.title,area:r.area||'other',options:(r.options||[]).map(function(o){return{id:o.id,t:o.t}}).concat((r.options||[]).length<2?[{id:D.uid('o'),t:''}]:[]),
  chosen:r.chosen||'',forecast:r.forecast||'',confidence:typeof r.confidence==='number'?r.confidence:70,worries:r.worries||'',premortem:r.premortem||'',m10:t.m10||'',mo10:t.mo10||'',y10:t.y10||'',reviewOn:r.reviewOn||D.addDays(D.iso(),14),seen:{}}}

/* ---------- отрисовка: форма ---------- */
function fld(label,f,val,o){o=o||{};
  var ctl=o.area?'<textarea rows="'+(o.rows||2)+'" data-f="'+f+'" placeholder="'+E(o.ph||'')+'">'+E(val)+'</textarea>':'<input data-f="'+f+'" value="'+E(val)+'" placeholder="'+E(o.ph||'')+'" maxlength="300">';
  return'<label class="fld">'+E(label)+ctl+'</label>';
}
function matchHtml(){
  var d=ui.form;if(!d)return'';
  var h='',CC=window.CompassConstitution;
  var text=d.title+' '+d.options.map(function(o){return o.t}).join(' ')+' '+d.forecast;
  if(CC){
    var m=CC.match(text);
    if(m.redlines.length)h+='<div class="card warn"><h3>🚫 Красная линия рядом</h3>'+m.redlines.map(function(r){return'<div class="it-t">'+E(r.t)+'</div>'}).join('')+'</div>';
    if(m.rules.length)h+='<div class="card note"><h3>📜 Твоё правило на такой случай</h3>'+m.rules.map(function(r){return'<div class="it-t"><span class="lbl">Если</span> '+E(r.situation)+'</div><div class="it-s"><span class="lbl">То</span> '+E(r.action)+'</div>'}).join('')+'</div>';
    if(m.principles.length)h+='<div class="card note"><h3>🧭 Принцип</h3>'+m.principles.map(function(r){return'<div class="it-t">'+E(r.t)+'</div>'+(r.why?'<div class="it-s">'+E(r.why)+'</div>':'')}).join('')+'</div>';
  }
  var CL=window.CompassLessons;
  if(CL){var ls=CL.suggest(text,d.seen);if(ls.length)h+='<div class="card warn"><h3>🧱 Урок из твоего опыта</h3>'+ls.map(function(L){return'<div class="it-t">'+E(L.rule)+'</div><div class="it-s">'+E(L.mistake)+'</div>'}).join('<div style="height:8px"></div>')+'</div>'}
  if(d.area==='money')h+='<div class="card note"><h3>⏳ Это деньги</h3><div class="it-s">Переведи сумму в подходы жизни и реши, стоит ли она того.</div><button class="btn sm" style="margin:8px 0 0" data-a="go-price">Открыть «Цену часа»</button></div>';
  return h;
}
function formHtml(){
  var d=ui.form,edit=!!d.id,h='<div class="h1">'+(edit?'Правка решения':'Новое решение')+'</div><div class="sub">Запиши до результата. Потом сверишь и увидишь, как ты на самом деле решаешь.</div>';
  h+='<div class="card"><h3>1 · Что решаю</h3>'+fld('Решение','title',d.title,{ph:'Например: Перейти на удалёнку / Купить ноутбук'})+
     '<label class="fld" style="margin-top:10px">Область<select data-f="area">'+Object.keys(AREAS).map(function(k){return'<option value="'+k+'"'+(d.area===k?' selected':'')+'>'+AREAS[k][0]+' '+AREAS[k][1]+'</option>'}).join('')+'</select></label></div>';
  h+='<div id="dj-match">'+matchHtml()+'</div>';
  h+='<div class="card"><h3>2 · Варианты</h3><div class="hint" style="margin-bottom:6px">Отметь тот, что выбираешь. «Ничего не делать» — тоже вариант.</div>'+
     d.options.map(function(o,i){return'<div class="optrow"><input type="radio" name="chosen" data-ch="'+i+'" title="Выбираю этот"'+(d.chosen===o.id?' checked':'')+'><input data-opt="'+i+'" value="'+E(o.t)+'" placeholder="Вариант '+(i+1)+'" maxlength="200">'+(d.options.length>2?'<button class="ico" data-a="opt-del" data-i="'+i+'" title="Убрать">✕</button>':'')+'</div>'}).join('')+
     '<button class="btn" data-a="opt-add">＋ Ещё вариант</button></div>';
  h+='<div class="card"><h3>3 · Прогноз и уверенность</h3>'+fld('Что, по-твоему, получится через время сверки','forecast',d.forecast,{area:1,rows:3,ph:'Конкретно, чтобы потом можно было сказать «сбылось» или нет'})+
     '<label class="fld" style="margin-top:10px">Уверенность, что прогноз сбудется: <b id="dj-cv" style="color:var(--text-main)">'+d.confidence+'%</b><input type="range" min="0" max="100" step="5" value="'+d.confidence+'" data-f="confidence"></label>'+
     '<div class="hint">50% — «не знаю». Ставь честно: по ним потом считается калибровка.</div></div>';
  h+='<div class="card"><h3>4 · Тревоги и pre-mortem <span class="opt">необязательно</span></h3>'+fld('Чего я боюсь','worries',d.worries,{area:1,ph:'Что тревожит в этом решении'})+
     '<div style="height:10px"></div>'+fld('Pre-mortem: представь, что всё провалилось. Почему?','premortem',d.premortem,{area:1,rows:3,ph:'Три самые вероятные причины провала'})+'</div>';
  h+='<div class="card"><h3>5 · 10/10/10 <span class="opt">необязательно</span></h3><div class="hint" style="margin-bottom:8px">Как я буду к этому относиться…</div>'+
     fld('через 10 минут','m10',d.m10,{ph:'Эмоция сейчас'})+'<div style="height:8px"></div>'+fld('через 10 месяцев','mo10',d.mo10,{ph:'Последствия'})+'<div style="height:8px"></div>'+fld('через 10 лет','y10',d.y10,{ph:'Что останется'})+'</div>';
  h+='<div class="card"><h3>6 · Когда сверить</h3><div class="btnrow">'+[[7,'7 дней'],[14,'2 недели'],[30,'месяц'],[90,'3 месяца']].map(function(x){return'<button class="btn sm" style="margin:0" data-a="due" data-n="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>'+
     '<label class="fld">Дата сверки<input type="date" data-f="reviewOn" value="'+E(d.reviewOn)+'" min="'+D.iso()+'"></label></div>';
  h+='<div id="dj-err" class="hint" style="color:var(--accent-red);min-height:18px"></div><div class="btnrow"><button class="btn pri" data-a="save-dec">'+(edit?'Сохранить':'Записать решение')+'</button><button class="btn" data-a="cancel-form">Отмена</button></div>';
  return h;
}

/* ---------- отрисовка: список ---------- */
function statusOf(r){
  if(r.outcome)return{t:RES[r.outcome.result][0]+' '+RES[r.outcome.result][1],c:r.outcome.result==='worse'?'bad':'good'};
  if(isDue(r))return{t:'⏰ Пора сверить',c:'due'};
  var d=dbetween(D.iso(),r.reviewOn);return{t:'Сверка '+fdate(r.reviewOn)+' · через '+d+' '+plural(d,'день','дня','дней'),c:''};
}
function sorted(list){
  return list.slice().sort(function(a,b){
    var pa=isDue(a)?0:a.outcome?2:1,pb=isDue(b)?0:b.outcome?2:1;if(pa!==pb)return pa-pb;
    if(pa===2)return(b.outcome.at||'')<(a.outcome.at||'')?-1:1;
    return(a.reviewOn||'')<(b.reviewOn||'')?-1:1});
}
function listHtml(){
  var rows=all(),op=rows.filter(function(r){return!r.outcome}),cl=rows.filter(function(r){return r.outcome}),f=ui.filter||(op.length||!cl.length?'open':'closed');
  var h='<div class="h1">Журнал решений</div><div class="sub">Решение записано до результата, значит ты не обманешь себя задним числом.</div>';
  var due=dueCount();
  if(due)h+='<div class="card warn"><b>⏰ Пора сверить: '+due+'.</b> Открой решение и отметь, как всё вышло на самом деле.</div>';
  h+='<div class="tabs"><button class="on" data-a="tab" data-v="list">Решения</button><button data-a="tab" data-v="calib">Калибровка</button></div>';
  h+='<div class="btnrow"><button class="btn pri" data-a="new">＋ Новое решение</button></div>';
  if(!rows.length)return h+'<div class="card note"><b>Начни с одного.</b> Возьми решение, которое сейчас висит: сменить работу, крупная трата, разговор с человеком. Запиши прогноз и уверенность. Через пару недель сверка покажет, насколько ты себе доверяешь.</div>';
  h+='<div class="chips"><button class="'+(f==='open'?'on':'')+'" data-a="filter" data-v="open">Открытые '+op.length+'</button><button class="'+(f==='closed'?'on':'')+'" data-a="filter" data-v="closed">Закрытые '+cl.length+'</button></div>';
  var list=sorted(f==='open'?op:cl);
  if(!list.length)h+='<div class="hint">Здесь пока пусто.</div>';
  list.forEach(function(r){
    var st=statusOf(r),ar=AREAS[r.area||'other'];
    h+='<button class="dec" data-a="show" data-id="'+E(r.id)+'"><div class="it-t">'+E(r.title)+'</div><div class="it-s">'+ar[0]+' '+ar[1]+' · уверенность '+r.confidence+'%'+(chosenText(r)?' · выбрал: '+E(chosenText(r)):'')+'</div><div class="st2 '+st.c+'">'+E(st.t)+'</div></button>';
  });
  return h;
}

/* ---------- отрисовка: карточка решения ---------- */
function block(title,txt){return txt?'<div class="card"><h3>'+title+'</h3><div class="pre">'+E(txt)+'</div></div>':''}
function showHtml(r){
  var st=statusOf(r),ar=AREAS[r.area||'other'],t=r.tenTen||{};
  var h='<button class="btn" data-a="back">← К списку</button><div class="h1" style="margin-top:12px">'+E(r.title)+'</div><div class="sub">'+ar[0]+' '+ar[1]+' · записано '+fdate(r.created)+'</div>';
  h+='<div class="st2 '+st.c+'" style="margin-bottom:12px">'+E(st.t)+'</div>';
  if(r.options&&r.options.length)h+='<div class="card"><h3>Варианты</h3>'+r.options.map(function(o){return'<div class="it-t" style="margin:3px 0;font-weight:'+(o.id===r.chosen?700:400)+'">'+(o.id===r.chosen?'✅ ':'▫️ ')+E(o.t)+'</div>'}).join('')+'</div>';
  h+='<div class="card"><h3>Прогноз</h3><div class="pre">'+E(r.forecast)+'</div><div class="row"><span>Уверенность</span><b>'+r.confidence+'%</b></div><div class="row"><span>Сверка</span><b>'+fdate(r.reviewOn)+'</b></div></div>';
  h+=block('Тревоги',r.worries)+block('Pre-mortem: почему мог провалиться',r.premortem);
  if(t.m10||t.mo10||t.y10)h+='<div class="card"><h3>10/10/10</h3>'+[['10 минут',t.m10],['10 месяцев',t.mo10],['10 лет',t.y10]].filter(function(x){return x[1]}).map(function(x){return'<div class="row" style="display:block"><span>'+x[0]+':</span> <b style="white-space:pre-wrap">'+E(x[1])+'</b></div>'}).join('')+'</div>';
  if(r.outcome){
    h+='<div class="card '+(r.outcome.result==='worse'?'warn':'note')+'"><h3>Итог · '+fdate(r.outcome.at)+'</h3><div class="it-t">'+RES[r.outcome.result][0]+' '+RES[r.outcome.result][1]+'</div>'+(r.outcome.note?'<div class="pre" style="margin-top:6px">'+E(r.outcome.note)+'</div>':'')+
       '<div class="btnrow"><button class="btn sm" style="margin-left:0" data-a="close-open">Изменить итог</button></div></div>';
  }
  if(ui.closing)h+=outHtml();
  else if(!r.outcome)h+='<div class="btnrow"><button class="btn pri" data-a="close-open">'+(isDue(r)?'⏰ Сверить с реальностью':'Закрыть решение досрочно')+'</button></div>';
  if(ui.lesson)h+=lessonHtml();
  else if(r.outcome&&r.outcome.result==='worse'&&!r.lessonId)h+='<div class="card warn"><b>Вышло хуже, чем ждал.</b> Самое ценное из этого — правило в одну строку.<div class="btnrow"><button class="btn pri" data-a="lesson-open">🧱 Записать урок</button></div></div>';
  else if(r.lessonId)h+='<div class="hint">🧱 Урок из этого решения записан в «Банк уроков».</div>';
  h+='<div class="btnrow" style="margin-top:14px"><button class="btn" data-a="edit">Править</button><button class="btn" data-a="del">Удалить</button></div>';
  return h;
}
function outHtml(){
  var o=ui.out;
  return'<div class="card" id="dj-out"><h3>Как вышло на самом деле?</h3><div class="hint" style="margin-bottom:8px">Сравнивай с прогнозом, который записан выше, а не с тем, что помнишь.</div>'+
   '<div class="chips">'+Object.keys(RES).map(function(k){return'<button class="'+(o.result===k?'on':'')+'" data-a="res" data-v="'+k+'">'+RES[k][0]+' '+RES[k][1]+'</button>'}).join('')+'</div>'+
   '<label class="fld" style="margin-top:10px">Что произошло, что удивило<textarea rows="3" data-o="note" placeholder="Коротко, по факту">'+E(o.note)+'</textarea></label>'+
   '<div id="dj-err" class="hint" style="color:var(--accent-red);min-height:18px"></div><div class="btnrow"><button class="btn pri" data-a="save-out">Сохранить итог</button><button class="btn" data-a="cancel-out">Отмена</button></div></div>';
}
function lessonHtml(){
  var l=ui.lesson;
  return'<div class="card warn" id="dj-lesson"><h3>🧱 Урок</h3>'+
   '<label class="fld">В чём была ошибка<textarea rows="2" data-l="mistake">'+E(l.mistake)+'</textarea></label><div style="height:8px"></div>'+
   '<label class="fld">Правило в одну строку<input data-l="rule" value="'+E(l.rule)+'" maxlength="200" placeholder="Например: Крупные траты только после 7 дней паузы"></label>'+
   '<div id="dj-err" class="hint" style="color:var(--accent-red);min-height:18px"></div><div class="btnrow"><button class="btn pri" data-a="lesson-save">Сохранить урок</button><button class="btn" data-a="lesson-cancel">Не сейчас</button></div></div>';
}

/* ---------- отрисовка: калибровка ---------- */
function calibHtml(){
  var c=calibration(),h='<div class="h1">Журнал решений</div><div class="sub">Калибровка: совпадает ли твоя уверенность с реальностью.</div>';
  h+='<div class="tabs"><button data-a="tab" data-v="list">Решения</button><button class="on" data-a="tab" data-v="calib">Калибровка</button></div>';
  if(!c.n)return h+'<div class="card note">Пока нет закрытых решений. Закрой хотя бы одно, и здесь появятся цифры.</div>';
  if(!c.enough)h+='<div class="card warn"><b>Данных мало: закрыто '+c.n+' из '+c.min+'.</b> Цифры ниже — первые наблюдения, а не вывод. Честный вывод появится после '+c.min+' закрытых решений.</div>';
  h+='<div class="grid"><div class="card"><h3>Сбылось</h3><div class="big">'+pct(c.hitRate)+'<small>%</small></div><div class="row"><span>Закрыто решений</span><b>'+c.n+'</b></div></div>'+
     '<div class="card"><h3>Заявлял в среднем</h3><div class="big">'+pct(c.avgConf)+'<small>%</small></div><div class="row"><span>Разница</span><b>'+(c.avgConf-c.hitRate>=0?'+':'')+pct(c.avgConf-c.hitRate)+' п.п.</b></div></div>'+
     '<div class="card"><h3>Оценка Брайера</h3><div class="big">'+c.brier.toFixed(2)+'</div><div class="hint">0 — идеально, 0,25 — как бросать монетку, меньше — лучше</div></div></div>';
  if(c.notes.length)h+='<div class="card note"><h3>Вывод</h3>'+c.notes.map(function(x){return'<div class="it-t" style="margin:4px 0;font-weight:500">'+E(x)+'</div>'}).join('')+'</div>';
  h+='<div class="card"><h3>По уровню уверенности</h3><div class="hint" style="margin-bottom:8px">Идеальная калибровка: сбылось ≈ заявлено.</div>';
  c.bins.forEach(function(b){
    h+='<div class="bin"><div class="bin-l">'+b.lo+'–'+b.hi+'%</div>'+(b.n?'<div class="bin-b"><div class="bar c" style="width:'+pct(b.conf)+'%"></div><div class="bar h" style="width:'+pct(b.rate)+'%"></div></div><div class="bin-n">заявлял '+pct(b.conf)+'%, сбылось '+pct(b.rate)+'% <span class="hint">('+b.hits+' из '+b.n+')</span></div>':'<div class="bin-n hint">нет решений</div>')+'</div>';
  });
  h+='<div class="legend"><i class="c"></i> заявлено <i class="h"></i> сбылось</div></div>';
  h+='<div class="card"><h3>По областям</h3>'+c.areas.map(function(a){return'<div class="row"><span>'+AREAS[a.k][0]+' '+AREAS[a.k][1]+' · '+a.n+'</span><b>заявлял '+pct(a.conf)+'%, сбылось '+pct(a.rate)+'%</b></div>'}).join('')+(c.areas.some(function(a){return a.n<3})?'<div class="hint" style="margin-top:6px">Выводы по области — от 3 закрытых решений.</div>':'')+'</div>';
  return h;
}

/* ---------- сохранение ---------- */
function setErr(m){var e=document.getElementById('dj-err');if(e)e.textContent=m||''}
function saveForm(){
  var d=ui.form,opts=d.options.filter(function(o){return o.t.trim()}).map(function(o){return{id:o.id,t:o.t.trim()}});
  if(!d.title.trim())return setErr('Напиши, что за решение.');
  if(!d.forecast.trim())return setErr('Напиши прогноз: без него нечего будет сверять.');
  if(!d.reviewOn)return setErr('Выбери дату сверки.');
  var chosen=opts.some(function(o){return o.id===d.chosen})?d.chosen:'';
  var rec={title:d.title.trim(),area:d.area,options:opts,chosen:chosen,forecast:d.forecast.trim(),confidence:+d.confidence,worries:d.worries.trim(),premortem:d.premortem.trim(),tenTen:{m10:d.m10.trim(),mo10:d.mo10.trim(),y10:d.y10.trim()},reviewOn:d.reviewOn};
  var id=d.id;
  if(id)D.update('decisions',id,rec);else{rec.tags=[];id=D.add('decisions',rec).id}
  ui.form=null;ui.sel=id;draw(true);
}
function selRec(){return ui.sel?D.get('decisions',ui.sel):null}

/* ---------- главный рендер ---------- */
function render(el){
  var h;
  if(ui.form)h=formHtml();
  else{var r=selRec();if(r&&!r.deleted)h=showHtml(r);else{ui.sel=null;h=ui.tab==='calib'?calibHtml():listHtml()}}
  el.innerHTML=h;bind(el);
}
function keepScroll(fn){var m=document.getElementById('cp-main'),t=m?m.scrollTop:0;fn();if(m)m.scrollTop=t}
function draw(top){if(top)window.Compass.go('decisions',true);else keepScroll(function(){window.Compass.go('decisions',true)})}

function bind(el){
  el.onclick=function(e){
    var b=e.target.closest('[data-a]');if(!b)return;
    var a=b.getAttribute('data-a'),d=ui.form;
    switch(a){
      case'tab':ui.tab=b.getAttribute('data-v');return draw(true);
      case'filter':ui.filter=b.getAttribute('data-v');return draw();
      case'new':ui.form=newDraft();draw(true);var tf=document.querySelector('[data-f="title"]');if(tf)tf.focus();return;
      case'show':ui.sel=b.getAttribute('data-id');ui.closing=false;ui.lesson=null;return draw(true);
      case'back':ui.sel=null;ui.closing=false;ui.lesson=null;return draw(true);
      case'edit':ui.form=draftFrom(selRec());return draw(true);
      case'cancel-form':ui.form=null;return draw(true);
      case'opt-add':d.options.push({id:D.uid('o'),t:''});return draw();
      case'opt-del':var i=+b.getAttribute('data-i');if(d.chosen===d.options[i].id)d.chosen='';d.options.splice(i,1);return draw();
      case'due':d.reviewOn=D.addDays(D.iso(),+b.getAttribute('data-n'));var di=el.querySelector('[data-f="reviewOn"]');if(di)di.value=d.reviewOn;return;
      case'go-price':if(window.CompassPrice&&d)window.CompassPrice.prefill({title:d.title,decisionId:d.id||''});return window.Compass.go('price');
      case'save-dec':return saveForm();
      case'del':if(confirm('Удалить решение вместе с итогом?')){D.remove('decisions',ui.sel);ui.sel=null;return draw(true)}return;
      case'close-open':var r=selRec();ui.out=r.outcome?{result:r.outcome.result,note:r.outcome.note||''}:{result:'',note:''};ui.closing=true;return draw();
      case'cancel-out':ui.closing=false;return draw();
      case'res':ui.out.result=b.getAttribute('data-v');Array.prototype.forEach.call(el.querySelectorAll('#dj-out .chips button'),function(x){x.className=x===b?'on':''});return;
      case'save-out':
        if(!ui.out.result)return setErr('Выбери, как вышло.');
        var id=ui.sel,rec=selRec(),was=rec.outcome&&rec.outcome.at;
        D.update('decisions',id,{outcome:{at:was||D.iso(),result:ui.out.result,note:ui.out.note.trim()}});
        ui.closing=false;
        if(ui.out.result==='worse'&&!rec.lessonId)ui.lesson={mistake:rec.title+(ui.out.note.trim()?': '+ui.out.note.trim():''),rule:''};
        return draw();
      case'lesson-open':var rr=selRec();ui.lesson={mistake:rr.title+(rr.outcome&&rr.outcome.note?': '+rr.outcome.note:''),rule:''};return draw();
      case'lesson-cancel':ui.lesson=null;return draw();
      case'lesson-save':
        var l=ui.lesson;if(!l.mistake.trim()||!l.rule.trim())return setErr('Заполни оба поля: ошибка и правило.');
        var les=D.add('lessons',{mistake:l.mistake.trim(),rule:l.rule.trim(),tags:[],keywords:[],source:{type:'decision',id:ui.sel},shown:0,helped:0,lastShown:''});
        D.update('decisions',ui.sel,{lessonId:les.id});ui.lesson=null;return draw();
    }
  };
  function liveMatch(){var m=document.getElementById('dj-match');if(m)m.innerHTML=matchHtml()}
  function onField(e){
    var x=e.target,d=ui.form,f=x.getAttribute('data-f');
    if(d&&f){d[f]=f==='confidence'?+x.value:x.value;if(f==='confidence'){var cv=document.getElementById('dj-cv');if(cv)cv.textContent=x.value+'%'}
      if(f==='title'||f==='forecast'||f==='area')liveMatch();return}
    if(d&&x.hasAttribute('data-opt')){d.options[+x.getAttribute('data-opt')].t=x.value;liveMatch();return}
    if(d&&x.hasAttribute('data-ch')){d.chosen=d.options[+x.getAttribute('data-ch')].id;return}
    if(x.hasAttribute('data-o'))ui.out[x.getAttribute('data-o')]=x.value;
    if(x.hasAttribute('data-l')&&ui.lesson)ui.lesson[x.getAttribute('data-l')]=x.value;
  }
  el.oninput=onField;el.onchange=onField;
  el.onkeydown=function(e){if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.type==='text'&&ui.lesson&&e.target.hasAttribute('data-l')){var s=el.querySelector('[data-a="lesson-save"]');if(s)s.click()}};
}

/* ---------- API ---------- */
window.CompassDecisions={dueCount:dueCount,calibration:calibration,closed:closed,list:all,open:function(id){ui.sel=id;ui.tab='list';ui.form=null;ui.closing=false;ui.lesson=null;window.Compass.go('decisions')}};

window.Compass.register({id:'decisions',icon:'⚖️',title:'Журнал решений',short:'Решения',
  badge:function(){var n=dueCount();return n?'⏰ '+n:''},
  render:render,
  refresh:function(el){keepScroll(function(){render(el)})}});
})();
