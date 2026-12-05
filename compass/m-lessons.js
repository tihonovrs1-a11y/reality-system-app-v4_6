/* Компас · m-lessons.js — Банк уроков (этап 5)
   Ошибка → правило в одну строку. Правило всплывает, когда в заметках, целях или дневнике (или в форме решения) появляется похожая ситуация.
   Данные: state.compass.lessons[] (мягкое удаление). Поля: mistake, rule, situation?, keywords[], tags[], source{type,id}, shown, helped, lastShown(мс), ruleId?
   Поиск и бейдж — compass/match.js. API: window.CompassLessons { suggest, pendingCount, add }. */
(function(){
'use strict';
var D=window.CompassData,M=window.CompassMatch,E=D.esc;
var ui={form:null,q:'',check:'',search:''};
var TYPE={note:['📝','заметка'],goal:['🎯','цель'],diary:['📖','дневник']};

function plural(n,a,b,c){var m=Math.abs(n)%100,k=m%10;return m>10&&m<20?c:k===1?a:k>=2&&k<=4?b:c}
function fdate(iso){return iso?iso.split('-').reverse().join('.'):''}
function all(){return D.list('lessons').slice().sort(function(a,b){return(b.u||0)-(a.u||0)})}
function csv(s){return String(s||'').split(/[,;\n]+/).map(function(x){return x.trim()}).filter(Boolean)}
function pending(){return M.pending(D.main.state())}
function pendingCount(){try{return pending().length}catch(e){return 0}}

/* ---------- подсказки для других модулей (форма решения и т. п.) ----------
   session — объект-«память» одной формы: уроки, уже показанные в ней, остаются видны;
   новые урок учитывается с паузой COOLDOWN_H часов и фиксируется как показанный. */
function suggest(text,session){
  session=session||{};
  var found=M.find(D.list('lessons'),text,3),now=Date.now(),cool=M.COOLDOWN_H*3600e3,out=[];
  found.forEach(function(f){
    var L=f.lesson;
    if(session[L.id]){out.push(L);return}
    if(+L.lastShown&&now-(+L.lastShown)<cool)return;
    session[L.id]=1;D.update('lessons',L.id,{shown:(L.shown||0)+1,lastShown:now});out.push(L);
  });
  return out;
}

/* ---------- отрисовка ---------- */
function lessonCard(L,opt){
  opt=opt||{};
  var h='<div class="les"><div class="it-t">'+E(L.rule)+'</div><div class="it-s">'+E(L.mistake)+'</div>';
  if(L.situation)h+='<div class="it-s"><span class="lbl">Когда</span> '+E(L.situation)+'</div>';
  var chips=(L.keywords||[]).concat(L.tags||[]);
  if(chips.length&&!opt.brief)h+='<div class="kws">'+chips.map(function(k){return'<span>'+E(k)+'</span>'}).join('')+'</div>';
  return h+'</div>';
}
function formHtml(){
  var f=ui.form,edit=!!f.id;
  return'<div class="h1">'+(edit?'Правка урока':'Новый урок')+'</div><div class="sub">Одна ошибка → одно правило. Пиши так, чтобы через полгода понять с первого взгляда.</div>'+
  '<div class="card"><label class="fld">Что случилось (ошибка)<textarea rows="3" data-f="mistake" placeholder="Купил ноутбук в кредит и пожалел">'+E(f.mistake)+'</textarea></label><div style="height:10px"></div>'+
  '<label class="fld">Правило в одну строку<input data-f="rule" value="'+E(f.rule)+'" maxlength="200" placeholder="Крупные траты только после 7 дней паузы"></label><div style="height:10px"></div>'+
  '<label class="fld">В какой ситуации это случается <span class="opt">необязательно</span><input data-f="situation" value="'+E(f.situation)+'" maxlength="200" placeholder="Хочу купить дорогую вещь не по плану"></label></div>'+
  '<div class="card"><h3>Когда напоминать</h3><div class="hint" style="margin-bottom:8px">Если такие слова встретятся в заметке, цели или дневнике, урок всплывёт. Без слов Компас сам возьмёт смысл из текста выше, но надёжнее подсказать.</div>'+
  '<label class="fld">Ключевые слова через запятую<input data-f="keywords" value="'+E(f.keywords)+'" placeholder="кредит, рассрочка, купить, ноутбук"></label><div style="height:10px"></div>'+
  '<label class="fld">Теги <span class="opt">необязательно</span><input data-f="tags" value="'+E(f.tags)+'" placeholder="деньги, покупки"></label></div>'+
  '<div id="ls-err" class="hint" style="color:var(--accent-red);min-height:18px"></div><div class="btnrow"><button class="btn pri" data-a="save">Сохранить</button><button class="btn" data-a="cancel">Отмена</button></div>';
}
function pendingHtml(groups){
  if(!groups.length)return'';
  var h='<div class="card warn"><h3>🧱 Всплыло в твоих записях</h3><div class="hint" style="margin-bottom:6px">В новых заметках, целях или дневнике есть ситуация, на которую у тебя уже есть правило.</div>';
  groups.forEach(function(g,i){
    h+='<div class="les" style="border-top:1px solid var(--border-glow);padding-top:10px;margin-top:8px">'+lessonCard(g.lesson,{brief:true})+
      g.srcs.slice(0,2).map(function(s){var t=TYPE[s.type]||['•',''];return'<div class="it-s">'+t[0]+' <b>'+t[1]+'</b>'+(s.title?' «'+E(M.snippet(s.title).slice(0,50))+'»':'')+': '+E(M.snippet(s.text).slice(0,90))+'</div>'}).join('')+
      (g.srcs.length>2?'<div class="hint">и ещё '+(g.srcs.length-2)+'</div>':'')+
      '<div class="btnrow"><button class="btn sm" style="margin-left:0" data-a="helped" data-i="'+i+'">👍 Помогло</button><button class="btn sm" style="margin-left:0" data-a="skip" data-i="'+i+'">Не к месту</button></div></div>';
  });
  return h+'</div>';
}
function listHtml(){
  var groups=pending(),rows=all(),q=ui.search.trim().toLowerCase();
  var h='<div class="h1">Банк уроков</div><div class="sub">Ошибка превращается в правило, а правило само напоминает о себе в нужный момент.</div>';
  h+=pendingHtml(groups);
  h+='<div class="card"><h3>🔎 Проверь ситуацию</h3><label class="fld"><input id="ls-q" value="'+E(ui.check)+'" placeholder="Опиши, что собираешься сделать, и посмотри, что у тебя на этот случай"></label><div id="ls-res" style="margin-top:6px"></div></div>';
  h+='<div class="btnrow"><button class="btn pri" data-a="new">＋ Новый урок</button></div>';
  if(!rows.length)return h+'<div class="card note"><b>Начни с последней ошибки.</b> Что бы ты сделал иначе? Запиши это одной строкой. Уроки из Журнала решений попадут сюда сами: если закроешь решение как «хуже, чем ждал», Компас предложит записать урок.</div>';
  if(rows.length>6)h+='<label class="fld" style="margin-bottom:10px"><input id="ls-s" value="'+E(ui.search)+'" placeholder="Поиск по урокам"></label>';
  var list=rows.filter(function(L){return!q||(L.rule+' '+L.mistake+' '+(L.situation||'')+' '+(L.keywords||[]).join(' ')+' '+(L.tags||[]).join(' ')).toLowerCase().indexOf(q)>=0});
  if(!list.length)h+='<div class="hint">Ничего не найдено.</div>';
  list.forEach(function(L){
    var src=L.source&&L.source.type==='decision'?D.get('decisions',L.source.id):null;
    h+='<div class="card" data-id="'+E(L.id)+'">'+lessonCard(L)+
      '<div class="hint" style="margin-top:8px">'+fdate(L.created)+' · всплывал '+(L.shown||0)+' '+plural(L.shown||0,'раз','раза','раз')+', помог '+(L.helped||0)+
      (src&&!src.deleted?' · <a href="#" data-a="to-dec" data-sid="'+E(src.id)+'">из решения «'+E(src.title.slice(0,40))+'»</a>':'')+'</div>'+
      '<div class="btnrow">'+(L.ruleId&&ruleAlive(L.ruleId)?'<span class="ok" style="align-self:center;font-size:13px">✓ в Конституции</span>':'<button class="btn sm" style="margin-left:0" data-a="to-rule">📜 В правила Конституции</button>')+
      '<button class="btn sm" style="margin-left:0" data-a="edit">Править</button><button class="btn sm" style="margin-left:0" data-a="del">Удалить</button></div></div>';
  });
  return h;
}
function ruleAlive(id){return window.CompassConstitution&&window.CompassConstitution.list('rules').some(function(r){return r.id===id})}
function checkResults(){
  var el=document.getElementById('ls-res');if(!el)return;
  var t=ui.check.trim();
  if(!t){el.innerHTML='';return}
  var f=M.find(D.list('lessons'),t,4);
  el.innerHTML=f.length?f.map(function(x){return'<div class="item"><div class="it-b">'+lessonCard(x.lesson,{brief:true})+'</div></div>'}).join(''):'<div class="hint">Подходящего урока нет. Если ошибка повторяется, запиши её, пока свежо.</div>';
}

function render(el){
  el.innerHTML=ui.form?formHtml():listHtml();
  bind(el);
  if(!ui.form)checkResults();
}
function keepScroll(fn){var m=document.getElementById('cp-main'),t=m?m.scrollTop:0;fn();if(m)m.scrollTop=t}
function draw(top){if(top)window.Compass.go('lessons',true);else keepScroll(function(){window.Compass.go('lessons',true)})}
function draftOf(L){return L?{id:L.id,mistake:L.mistake,rule:L.rule,situation:L.situation||'',keywords:(L.keywords||[]).join(', '),tags:(L.tags||[]).join(', '),source:L.source}:{id:null,mistake:'',rule:'',situation:'',keywords:'',tags:'',source:null}}

function bind(el){
  el.onclick=function(e){
    var b=e.target.closest('[data-a]');if(!b)return;
    var a=b.getAttribute('data-a'),card=b.closest('[data-id]'),id=card?card.getAttribute('data-id'):null;
    if(a==='to-dec')e.preventDefault();
    switch(a){
      case'new':ui.form=draftOf(null);draw(true);var f0=document.querySelector('[data-f="mistake"]');if(f0)f0.focus();return;
      case'edit':ui.form=draftOf(D.get('lessons',id));return draw(true);
      case'cancel':ui.form=null;return draw(true);
      case'save':{
        var f=ui.form,m=f.mistake.trim(),r=f.rule.trim(),er=document.getElementById('ls-err');
        if(!m||!r){if(er)er.textContent='Заполни оба поля: ошибка и правило.';return}
        var rec={mistake:m,rule:r,situation:f.situation.trim(),keywords:csv(f.keywords),tags:csv(f.tags)};
        if(f.id)D.update('lessons',f.id,rec);else{rec.source=f.source||{type:'manual',id:''};rec.shown=0;rec.helped=0;rec.lastShown='';D.add('lessons',rec)}
        ui.form=null;return draw(true);
      }
      case'del':if(confirm('Удалить урок?')){D.remove('lessons',id);draw()}return;
      case'to-dec':if(window.CompassDecisions)window.CompassDecisions.open(b.getAttribute('data-sid'));return;
      case'to-rule':{
        var L=D.get('lessons',id),CC=window.CompassConstitution;if(!L||!CC)return;
        var sit=(L.situation||L.mistake).trim();if(sit.length>140)sit=sit.slice(0,137)+'…';
        var r2=CC.addRule(sit,L.rule);if(r2)D.update('lessons',id,{ruleId:r2.id});return draw();
      }
      case'helped':case'skip':{
        var g=pending()[+b.getAttribute('data-i')];if(!g)return;
        M.ack(g.srcs);D.update('lessons',g.lesson.id,{shown:(g.lesson.shown||0)+1,helped:(g.lesson.helped||0)+(a==='helped'?1:0),lastShown:Date.now()});
        return draw();
      }
    }
  };
  el.oninput=function(e){
    var x=e.target;
    if(x.id==='ls-q'){ui.check=x.value;checkResults();return}
    if(x.id==='ls-s'){ui.search=x.value;var pos=x.selectionStart;draw();var s=document.getElementById('ls-s');if(s){s.focus();try{s.setSelectionRange(pos,pos)}catch(e){}}return}
    var k=x.getAttribute('data-f');if(k&&ui.form)ui.form[k]=x.value;
  };
}

window.CompassLessons={suggest:suggest,pendingCount:pendingCount,add:function(mistake,rule,source){
  mistake=String(mistake||'').trim();rule=String(rule||'').trim();if(!mistake||!rule)return null;
  return D.add('lessons',{mistake:mistake,rule:rule,situation:'',keywords:[],tags:[],source:source||{type:'manual',id:''},shown:0,helped:0,lastShown:''})}};

window.Compass.register({id:'lessons',icon:'🧱',title:'Банк уроков',short:'Уроки',
  badge:function(){var n=pendingCount();return n?'🧱 '+n:''},
  render:render,
  refresh:function(el){var a=document.activeElement;if(a&&el.contains(a)&&/INPUT|TEXTAREA/.test(a.tagName))return;keepScroll(function(){render(el)})}});
})();
