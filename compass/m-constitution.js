/* Компас · m-constitution.js — Конституция жизни (этап 3)
   Принципы, красные линии, правила «если → то», чек-лист «я в лучшей форме», «минута слабости», ежемесячный пересмотр.
   Данные: state.compass.constitution (раздел с меткой _u; списки внутри — обычные массивы, раздел сливается целиком).
   Для других модулей: window.CompassConstitution (match, addRule, reviewState, counts). */
(function(){
'use strict';
var D=window.CompassData,E=D.esc;

var SEC=[
 {k:'principles',icon:'🧭',title:'Принципы',hint:'На чём я стою. Коротко и с «почему» — чтобы в сомнении было что вспомнить.',
  add:'Добавить принцип',fields:[['t','Принцип','text','Например: Сначала дело, потом отдых'],['why','Почему это важно','area','Что случается, когда я этим пренебрегаю']]},
 {k:'redlines',icon:'🚫',title:'Красные линии',hint:'Чего я не делаю, и точка. Без «а если сегодня особый случай».',
  add:'Добавить линию',fields:[['t','Не делаю','text','Например: Не беру кредит на хотелки']]},
 {k:'rules',icon:'🔀',title:'Правила на сложные ситуации',hint:'Решение заранее: «если случилось это — делаю то». Чем конкретнее, тем лучше работает.',
  add:'Добавить правило',fields:[['situation','Если…','area','Например: хочу купить дороже 5 000, и это не по плану'],['action','То…','area','Например: жду 7 дней и записываю в журнал решений']]},
 {k:'bestSelf',icon:'⚡',title:'Я в лучшей форме',hint:'Что нужно, чтобы я был в форме: сон, еда, движение, тишина. Проверяй в минуту слабости.',
  add:'Добавить пункт',fields:[['t','Пункт','text','Например: Спал 7+ часов']]}
];
var ui={edit:null,review:null,sos:false,ticks:{},q:'',sosP:null};

/* ---------- данные ---------- */
function con(){return D.root().constitution}
function save(patch){D.setSection('constitution',patch)}
function interval(){var n=+con().reviewDays;return n>0?n:30}
function total(){var c=con();return c.principles.length+c.redlines.length+c.rules.length+c.bestSelf.length}
function dbetween(a,b){var x=a.split('-').map(Number),y=b.split('-').map(Number);return Math.round((Date.UTC(y[0],y[1]-1,y[2])-Date.UTC(x[0],x[1]-1,x[2]))/864e5)}
function fdate(iso){return iso?iso.split('-').reverse().join('.'):''}
function plural(n,a,b,c){var m=Math.abs(n)%100,k=m%10;return m>10&&m<20?c:k===1?a:k>=2&&k<=4?b:c}
function reviewState(){
  var c=con(),n=total();
  if(!n)return{st:'empty'};
  if(!c.nextReview)return{st:'unset'};
  var diff=dbetween(D.iso(),c.nextReview);
  return{st:diff<=0?'due':'ok',diff:diff,next:c.nextReview,last:c.reviewedAt}
}
/* при первом добавлении назначаем дату первого пересмотра */
function scheduleIfNeeded(patch){var c=con();if(!c.nextReview&&!patch.nextReview)patch.nextReview=D.addDays(D.iso(),interval());return patch}

/* ---------- простое сходство по тексту (без нейросетей): префиксы слов ---------- */
function stems(text){
  var out={};String(text||'').toLowerCase().replace(/ё/g,'е').split(/[^a-zа-я0-9]+/).forEach(function(w){if(w.length>=4)out[w.slice(0,4)]=1});
  return Object.keys(out);
}
function overlap(a,b){var sb={};b.forEach(function(x){sb[x]=1});return a.filter(function(x){return sb[x]}).length}
function match(text){
  var s=stems(text),c=con();
  if(!s.length)return{rules:[],redlines:[],principles:[]};
  function pick(arr,f){return arr.filter(function(r){return overlap(s,stems(f(r)))>0})}
  return{rules:pick(c.rules,function(r){return r.situation}),
         redlines:pick(c.redlines,function(r){return r.t}),
         principles:pick(c.principles,function(r){return r.t+' '+(r.why||'')})};
}

/* ---------- отрисовка ---------- */
function banner(rs){
  var h='';
  if(rs.st==='empty')return'<div class="card note"><b>С чего начать.</b> Запиши 3–5 принципов, 2–3 красные линии и пару правил на ситуации, где ты обычно ошибаешься. Хватит и десяти минут: потом будешь пересматривать раз в месяц.</div>';
  if(rs.st==='unset')return'';
  if(rs.st==='due')return'<div class="card warn"><b>Пора пересмотреть.</b> Срок был '+fdate(rs.next)+(rs.diff<0?' ('+(-rs.diff)+' '+plural(-rs.diff,'день','дня','дней')+' назад)':' — сегодня')+'. <button class="btn pri sm" data-a="review-start">Начать пересмотр</button></div>';
  return'<div class="hint" style="margin:-6px 0 12px">Следующий пересмотр '+fdate(rs.next)+' (через '+rs.diff+' '+plural(rs.diff,'день','дня','дней')+')'+(rs.last?', прошлый '+fdate(rs.last):'')+'.</div>';
}
function itemView(s,r){
  switch(s.k){
    case'principles':return'<div class="it-t">'+E(r.t)+'</div>'+(r.why?'<div class="it-s">'+E(r.why)+'</div>':'');
    case'rules':return'<div class="it-t"><span class="lbl">Если</span> '+E(r.situation)+'</div><div class="it-s"><span class="lbl">То</span> '+E(r.action)+'</div>';
    default:return'<div class="it-t">'+E(r.t)+'</div>';
  }
}
function form(s,r){
  var h='<div class="form" data-form="'+s.k+'" data-id="'+(r?E(r.id):'')+'">';
  s.fields.forEach(function(f){
    var v=r?(r[f[0]]||''):'';
    h+='<label class="fld">'+E(f[1])+(f[2]==='area'?'<textarea rows="2" data-f="'+f[0]+'" placeholder="'+E(f[3])+'">'+E(v)+'</textarea>':'<input data-f="'+f[0]+'" value="'+E(v)+'" placeholder="'+E(f[3])+'" maxlength="300">')+'</label>';
  });
  return h+'<div class="btnrow"><button class="btn pri" data-a="save">Сохранить</button><button class="btn" data-a="cancel">Отмена</button></div></div>';
}
function section(s){
  var c=con(),arr=c[s.k],h='<div class="card sec"><h3>'+s.icon+' '+s.title+' <span class="cnt">'+arr.length+'</span></h3><div class="hint" style="margin-bottom:8px">'+E(s.hint)+'</div>';
  arr.forEach(function(r,i){
    if(ui.edit&&ui.edit.k===s.k&&ui.edit.id===r.id){h+=form(s,r);return}
    h+='<div class="item" data-k="'+s.k+'" data-id="'+E(r.id)+'"><div class="it-b" data-a="edit">'+itemView(s,r)+'</div><div class="it-c">'+
       '<button class="ico" data-a="up" title="Выше"'+(i?'':' disabled')+'>↑</button><button class="ico" data-a="down" title="Ниже"'+(i<arr.length-1?'':' disabled')+'>↓</button>'+
       '<button class="ico" data-a="del" title="Удалить">✕</button></div></div>';
  });
  if(ui.edit&&ui.edit.k===s.k&&!ui.edit.id)h+=form(s,null);
  else h+='<button class="btn" data-a="add" data-k="'+s.k+'">＋ '+s.add+'</button>';
  return h+'</div>';
}
function reviewPanel(){
  var c=con(),rv=ui.review,h='<div class="card review"><h3>🔁 Пересмотр</h3><div class="hint" style="margin-bottom:8px">Пройди по списку честно. Снимай галочку с того, что больше не твоё. Правки текста — нажатием на пункт.</div>';
  SEC.forEach(function(s){
    var arr=c[s.k];if(!arr.length)return;
    h+='<div class="rv-h">'+s.icon+' '+s.title+'</div>';
    arr.forEach(function(r){h+='<label class="rv-i"><input type="checkbox" data-rv="'+E(r.id)+'"'+(rv.drop[r.id]?'':' checked')+'><span>'+itemView(s,r)+'</span></label>'});
  });
  h+='<label class="fld" style="margin-top:10px">Итог месяца<textarea rows="3" id="rv-note" placeholder="Какую красную линию подвинул? Какое правило не сработало? Чего не хватает в списке?">'+E(rv.note)+'</textarea></label>'+
     '<div class="btnrow"><button class="btn pri" data-a="review-finish">Завершить пересмотр</button><button class="btn" data-a="review-cancel">Отмена</button></div>'+
     '<div class="hint">Снятые галочки будут удалены, дата следующего пересмотра — через '+interval()+' '+plural(interval(),'день','дня','дней')+'. Прежняя версия сохранится в истории.</div></div>';
  return h;
}
function history(){
  var c=con(),hs=c.history.slice().reverse();
  var h='<div class="card"><h3>🕓 История пересмотров</h3>';
  if(!hs.length)h+='<div class="hint">Пока пусто. После первого пересмотра здесь появятся версии конституции и твои итоги.</div>';
  hs.forEach(function(x){
    var sn=x.snap||{};
    h+='<details class="hist"><summary><b>'+fdate(x.at)+'</b> · '+x.counts.p+' '+plural(x.counts.p,'принцип','принципа','принципов')+', '+x.counts.r+' лин., '+x.counts.l+' прав.'+(x.dropped?' · убрано '+x.dropped:'')+'</summary>'+
       (x.note?'<div class="it-s" style="margin:6px 0">«'+E(x.note)+'»</div>':'')+
       '<div class="hint">'+['principles','redlines','rules','bestSelf'].map(function(k,i){var a=sn[k]||[];if(!a.length)return'';return'<b>'+SEC[i].title+':</b> '+a.map(function(r){return E(typeof r==='string'?r:(r.situation?r.situation+' → '+r.action:r.t))}).join('; ')}).filter(Boolean).join('<br>')+'</div></details>';
  });
  var s=interval();
  h+='<div class="flds" style="margin-top:10px"><label class="fld">Пересматривать каждые<select id="rv-int">'+[7,14,30,60,90].map(function(n){return'<option value="'+n+'"'+(n===s?' selected':'')+'>'+n+' дн.</option>'}).join('')+'</select></label></div></div>';
  return h;
}
function sosHtml(){
  var c=con(),ticks=ui.ticks,h='<div class="ov" id="sos"><div class="ov-in"><div class="ov-h"><b>🆘 Минута слабости</b><button class="btn" data-a="sos-close">Закрыть</button></div>';
  h+='<div class="hint" style="margin-bottom:10px">Остановись. Дыши. Не решай сейчас — прочитай.</div>';
  if(c.principles.length){
    var p=c.principles[ui.sosP==null?0:ui.sosP%c.principles.length];
    h+='<div class="card note"><div class="it-t">'+E(p.t)+'</div>'+(p.why?'<div class="it-s">'+E(p.why)+'</div>':'')+'</div>';
  }
  if(c.redlines.length){h+='<div class="card warn"><h3>🚫 Красные линии</h3>'+c.redlines.map(function(r){return'<div class="it-t" style="margin:4px 0">'+E(r.t)+'</div>'}).join('')+'</div>'}
  h+='<div class="card"><h3>🔀 Что у меня на этот случай?</h3><label class="fld"><input id="sos-q" placeholder="Опиши ситуацию словами: «хочу купить», «поссорился»…" value="'+E(ui.q)+'"></label><div id="sos-res"></div></div>';
  if(c.bestSelf.length){
    h+='<div class="card"><h3>⚡ Я в лучшей форме?</h3>'+c.bestSelf.map(function(r){return'<label class="rv-i"><input type="checkbox" data-tick="'+E(r.id)+'"'+(ticks[r.id]?' checked':'')+'><span class="it-t">'+E(r.t)+'</span></label>'}).join('')+'<div class="hint" id="sos-score"></div></div>';
  }
  return h+'</div></div>';
}
function sosResults(){
  var el=document.getElementById('sos-res');if(!el)return;
  var c=con(),q=ui.q.trim(),rules=q?match(q).rules:c.rules;
  if(!c.rules.length){el.innerHTML='<div class="hint">Правил пока нет. Добавь их в разделе «Правила на сложные ситуации».</div>';return}
  if(!rules.length){el.innerHTML='<div class="hint">Подходящего правила нет. Если ситуация повторяется — запиши для неё правило после того, как остынешь.</div>';return}
  el.innerHTML=rules.map(function(r){return'<div class="item"><div class="it-b"><div class="it-t"><span class="lbl">Если</span> '+E(r.situation)+'</div><div class="it-s"><span class="lbl">То</span> '+E(r.action)+'</div></div></div>'}).join('');
}
function sosScore(){
  var el=document.getElementById('sos-score');if(!el)return;
  var arr=con().bestSelf,n=arr.filter(function(r){return ui.ticks[r.id]}).length;
  el.textContent=n===arr.length?'Всё на месте. Решение можно принимать.':'Выполнено '+n+' из '+arr.length+'. Закрой недостающее, а решение отложи на потом.';
}

function render(el){
  var rs=reviewState(),h='<div class="h1">Конституция жизни</div><div class="sub">Решения, принятые заранее и на холодную голову. В трудный момент не придумываешь, а читаешь.</div>';
  h+=banner(rs);
  if(total())h+='<div class="btnrow" style="margin-bottom:12px"><button class="btn pri" data-a="sos">🆘 Минута слабости</button>'+(ui.review?'':'<button class="btn" data-a="review-start">🔁 Пересмотр</button>')+'</div>';
  if(ui.review)h+=reviewPanel();
  SEC.forEach(function(s){h+=section(s)});
  h+=history();
  if(ui.sos)h+=sosHtml();
  el.innerHTML=h;
  bind(el);
  if(ui.sos){sosResults();sosScore()}
  var f=el.querySelector('.form [data-f]');if(f&&ui.edit)f.focus();
}
function secOf(k){for(var i=0;i<SEC.length;i++)if(SEC[i].k===k)return SEC[i]}
function bind(el){
  el.onclick=function(e){
    var b=e.target.closest('[data-a]');if(!b)return;
    var a=b.getAttribute('data-a'),it=b.closest('.item'),k=it?it.getAttribute('data-k'):b.getAttribute('data-k'),id=it?it.getAttribute('data-id'):null,c=con();
    if(a==='add'){ui.edit={k:k,id:null};return draw()}
    if(a==='edit'){ui.edit={k:k,id:id};return draw()}
    if(a==='cancel'){ui.edit=null;return draw()}
    if(a==='save'){
      var fm=b.closest('.form'),kk=fm.getAttribute('data-form'),rid=fm.getAttribute('data-id'),s=secOf(kk),vals={},ok=true;
      Array.prototype.forEach.call(fm.querySelectorAll('[data-f]'),function(x){vals[x.getAttribute('data-f')]=x.value.trim()});
      s.fields.forEach(function(f){if(f[0]!=='why'&&!vals[f[0]])ok=false});
      if(!ok){var first=fm.querySelector('[data-f]');Array.prototype.some.call(fm.querySelectorAll('[data-f]'),function(x){if(!x.value.trim()){x.focus();return true}});return}
      var arr=c[kk];
      if(rid){arr.forEach(function(r){if(r.id===rid)Object.keys(vals).forEach(function(f){r[f]=vals[f]})})}
      else{vals.id=D.uid(kk.charAt(0));vals.created=D.iso();arr.push(vals)}
      var patch={};patch[kk]=arr;save(scheduleIfNeeded(patch));ui.edit=null;return draw();
    }
    if(a==='del'){
      if(!confirm('Удалить пункт? Он останется только в истории пересмотров, если был в ней.'))return;
      var p={};p[k]=c[k].filter(function(r){return r.id!==id});save(p);return draw();
    }
    if(a==='up'||a==='down'){
      var arr2=c[k],i=arr2.findIndex(function(r){return r.id===id}),j=a==='up'?i-1:i+1;
      if(i<0||j<0||j>=arr2.length)return;
      var t=arr2[i];arr2[i]=arr2[j];arr2[j]=t;var p2={};p2[k]=arr2;save(p2);return draw();
    }
    if(a==='sos'){ui.sos=true;ui.ticks={};ui.q='';ui.sosP=c.principles.length?Math.floor(Math.random()*c.principles.length):null;return draw()}
    if(a==='sos-close'){ui.sos=false;return draw()}
    if(a==='review-start'){ui.review={drop:{},note:''};ui.edit=null;return draw()}
    if(a==='review-cancel'){ui.review=null;return draw()}
    if(a==='review-finish'){finishReview(el)}
  };
  el.onchange=function(e){
    var x=e.target;
    if(x.hasAttribute('data-rv')){ui.review.drop[x.getAttribute('data-rv')]=!x.checked;return}
    if(x.hasAttribute('data-tick')){ui.ticks[x.getAttribute('data-tick')]=x.checked;sosScore();return}
    if(x.id==='rv-int'){var n=+x.value,c=con(),p={reviewDays:n};if(c.reviewedAt)p.nextReview=D.addDays(c.reviewedAt,n);else if(c.nextReview)p.nextReview=D.addDays(D.iso(),n);save(p);draw()}
  };
  el.oninput=function(e){
    var x=e.target;
    if(x.id==='sos-q'){ui.q=x.value;sosResults()}
    if(x.id==='rv-note'&&ui.review)ui.review.note=x.value;
  };
  el.onkeydown=function(e){
    if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.hasAttribute('data-f')){var sv=e.target.closest('.form').querySelector('[data-a="save"]');if(sv)sv.click()}
    if(e.key==='Escape'&&ui.sos){e.stopPropagation();ui.sos=false;draw()}
  };
}
function finishReview(el){
  var c=con(),rv=ui.review,note=(el.querySelector('#rv-note')||{value:rv.note}).value.trim(),today=D.iso(),dropped=0,patch={},snap={};
  SEC.forEach(function(s){snap[s.k]=c[s.k].map(function(r){var o={};Object.keys(r).forEach(function(f){if(f!=='id'&&f!=='created')o[f]=r[f]});return s.k==='principles'||s.k==='rules'?o:o.t})});
  SEC.forEach(function(s){var keep=c[s.k].filter(function(r){return!rv.drop[r.id]});dropped+=c[s.k].length-keep.length;patch[s.k]=keep});
  var hist=c.history.concat([{id:D.uid('h'),at:today,note:note,dropped:dropped,counts:{p:c.principles.length,r:c.redlines.length,l:c.rules.length,b:c.bestSelf.length},snap:snap}]).slice(-24);
  patch.history=hist;patch.reviewedAt=today;patch.nextReview=D.addDays(today,interval());
  save(patch);ui.review=null;draw();
}
function keepScroll(fn){var m=document.getElementById('cp-main'),t=m?m.scrollTop:0;fn();if(m)m.scrollTop=t}
function draw(){keepScroll(function(){window.Compass.go('constitution',true)})}

/* ---------- API для других модулей ---------- */
window.CompassConstitution={
  reviewState:reviewState,
  counts:function(){var c=con();return{principles:c.principles.length,redlines:c.redlines.length,rules:c.rules.length,bestSelf:c.bestSelf.length}},
  list:function(k){return con()[k]||[]},
  match:match,
  addRule:function(situation,action){var c=con(),r={id:D.uid('r'),created:D.iso(),situation:String(situation||'').trim(),action:String(action||'').trim()};
    if(!r.situation||!r.action)return null;c.rules.push(r);save(scheduleIfNeeded({rules:c.rules}));return r}
};

window.Compass.register({id:'constitution',icon:'📜',title:'Конституция жизни',short:'Устав',
  badge:function(){return reviewState().st==='due'?'пора':''},
  render:render,
  refresh:function(el){keepScroll(function(){render(el)})}});
})();
