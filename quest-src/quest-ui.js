/* 🌅 Утренний квест — ИНТЕРФЕЙС (этап 2): окно-блокировка, кнопки по очереди, пауза, редактор пунктов.
   Окно закрывает приложение целиком, пока квест дня не пройден: поверх всего (z-index 2147483000), всё остальное — inert,
   клавиатура вне окна гасится. Редактор пунктов недоступен, пока идёт блокировка (иначе квест можно «отредактировать» до нуля). */
(function(){
'use strict';
var MQ=window.rsMQ; if(!MQ||!document.body&&!document.documentElement) return;
var doc=document, OV=null, ED=null, showDone=false, lastKey='', tm=null, locked=false, mo=null, title0=null;
function p2(n){return n<10?'0'+n:''+n}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmt(ms){var s=Math.max(0,Math.ceil(ms/1000));return p2(Math.floor(s/60))+':'+p2(s%60)}
function toast(m,c){try{if(typeof showToast==='function')showToast(m,c)}catch(e){}}
function beep(){try{var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;var c=new AC();[660,880,1100].forEach(function(f,i){var o=c.createOscillator(),g=c.createGain();o.frequency.value=f;o.connect(g);g.connect(c.destination);var t=c.currentTime+i*.22;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.start(t);o.stop(t+.22)});setTimeout(function(){try{c.close()}catch(e){}},1400)}catch(e){}}

/* ---------- блокировка остального интерфейса ---------- */
function skip(k){return k===OV||k===ED||k.tagName==='SCRIPT'||k.tagName==='STYLE'||k.tagName==='LINK'}
function inertAll(){var a=doc.body.children,i;for(i=0;i<a.length;i++){if(skip(a[i])||a[i].hasAttribute('data-mq-inert'))continue;a[i].setAttribute('inert','');a[i].setAttribute('data-mq-inert','1');a[i].setAttribute('aria-hidden','true')}}
function lock(on){
  if(on===locked){if(on)inertAll();return}
  locked=on;
  if(on){inertAll();try{mo=new MutationObserver(inertAll);mo.observe(doc.body,{childList:true})}catch(e){}
    try{doc.activeElement&&doc.activeElement.blur&&doc.activeElement.blur()}catch(e){}}
  else{try{mo&&mo.disconnect()}catch(e){}mo=null;
    var a=doc.querySelectorAll('[data-mq-inert]'),i;for(i=0;i<a.length;i++){a[i].removeAttribute('inert');a[i].removeAttribute('data-mq-inert');a[i].removeAttribute('aria-hidden')}}
}
/* клавиатура вне окна квеста гасится (горячие клавиши приложения, Tab на скрытые элементы) */
function kb(e){if(!locked)return;if(OV&&OV.contains(e.target))return;if(ED&&ED.contains(e.target))return;e.stopImmediatePropagation();e.preventDefault()}
['keydown','keyup','keypress'].forEach(function(t){window.addEventListener(t,kb,true)});

/* ---------- окно квеста ---------- */
function ensureOv(){
  if(OV&&OV.parentNode)return;
  OV=doc.createElement('div');OV.className='mq-ov';OV.id='rsMq';OV.setAttribute('role','dialog');OV.setAttribute('aria-modal','true');
  OV.innerHTML='<div class="mq-box"></div>';doc.body.appendChild(OV);
  OV.addEventListener('keydown',function(e){e.stopPropagation()});OV.addEventListener('keyup',function(e){e.stopPropagation()});
  OV.addEventListener('click',onClick);
  OV.addEventListener('contextmenu',function(e){e.preventDefault()});
}
function closeOv(){lock(false);if(OV&&OV.parentNode)OV.parentNode.removeChild(OV);OV=null;lastKey='';if(title0!==null){doc.title=title0;title0=null}}
function iconOf(x,isNext){return x.st==='done'?'✅':x.st==='run'?'⏳':x.st==='pause'?'⏸':isNext?'▶':'⬜'}
function html(s){
  if(showDone&&!s.required){
    return '<h2>🎉 Квест пройден!</h2><p class="mq-sub">Все пункты выполнены по таймеру. Приложение открыто.</p><div class="mq-prog"><i style="width:100%"></i></div>'
      +'<ul class="mq-list">'+s.items.map(function(x){return '<li class="mq-it done"><span class="ic">✅</span><span class="tt">'+esc(x.title)+'</span><span class="mn">'+x.min+' мин</span></li>'}).join('')+'</ul>'
      +'<div class="mq-act"><button class="mq-btn" data-mq="open" type="button">🔓 Открыть приложение</button></div>';
  }
  var pct=s.total?Math.round(s.done/s.total*100):0, a=s.idx>=0?s.items[s.idx]:null, nx=s.next>=0?s.items[s.next]:null;
  var h='<h2>🌅 Утренний квест</h2><p class="mq-sub">Пока квест не пройден, приложение закрыто. Пункты идут по очереди, каждый по таймеру — следующий запускаешь сам, когда готов.</p>'
    +'<div class="mq-prog"><i style="width:'+pct+'%"></i></div>'
    +'<ul class="mq-list">'+s.items.map(function(x,i){return '<li class="mq-it '+x.st+(i===s.next?' next':'')+'"><span class="ic">'+iconOf(x,i===s.next)+'</span><span class="tt">'+esc(x.title)+'</span><span class="mn">'+x.min+' мин</span></li>'}).join('')+'</ul>'
    +'<div class="mq-act">';
  if(a){
    h+='<p class="mq-now">'+(s.paused?'⏸ На паузе':'⏳ Идёт')+': <b>'+esc(a.title)+'</b></p><div class="mq-clock'+(s.paused?' p':'')+'" id="mqClock">'+fmt(s.left)+'</div>'
      +(s.paused?'<button class="mq-btn" data-mq="resume" type="button">▶ Продолжить</button>':'<button class="mq-btn pz" data-mq="pause" type="button">⏸ Пауза</button>');
  }else if(nx){
    var prev=null,i;for(i=s.next-1;i>=0;i--){if(s.items[i].st==='done'){prev=s.items[i];break}}
    h+=(prev?'<p class="mq-msg">✅ «'+esc(prev.title)+'» выполнено. Следующий запустится только по твоей кнопке.</p>':'<p class="mq-msg">Первый пункт запускается кнопкой ниже.</p>')
      +'<button class="mq-btn" data-mq="start" type="button">▶ Запустить: '+esc(nx.title)+' · '+nx.min+' мин</button>';
  }
  return h+'</div><div class="mq-lock">🔒 Интерфейс откроется после прохождения всех пунктов</div>';
}
function onClick(e){
  var b=e.target.closest&&e.target.closest('[data-mq]');if(!b)return;
  var a=b.getAttribute('data-mq'),r;
  if(a==='start')r=MQ.start();else if(a==='pause')r=MQ.pause();else if(a==='resume')r=MQ.resume();
  else if(a==='open'){showDone=false;render();return}
  render();
}
function render(){
  var s;try{s=MQ.status()}catch(e){return}
  if(!s.required&&!showDone){if(OV||locked)closeOv();return}
  ensureOv();lock(true);
  var key=JSON.stringify([s.items.map(function(x){return x.st}),s.idx,s.paused,s.complete,showDone,s.next]);
  if(key!==lastKey){lastKey=key;OV.firstChild.innerHTML=html(s)}
  var c=OV.querySelector('#mqClock');if(c){c.textContent=fmt(s.left)}
  try{var own=!!(window.rsTab&&rsTab.cfg().on&&rsTab.cfg().title&&rsTab.cfg().blocks.quest!==false); /* заголовком занимается индикатор вкладки (tab-src) */
  if(s.idx>=0&&!own){if(title0===null)title0=doc.title;doc.title=(s.paused?'⏸ ':'⏳ ')+fmt(s.left)+' · Квест'}else if(title0!==null){doc.title=title0;title0=null}}catch(e){}
}
window.addEventListener('rsmq',function(ev){
  var t=ev&&ev.detail&&ev.detail.type;
  if(t==='item'||t==='complete'){if(OV||locked){beep();if(t==='complete')showDone=true}}
  render();
});
function loop(){render();clearTimeout(tm);tm=setTimeout(loop,(OV||locked)?400:5000)}

/* ---------- редактор пунктов ---------- */
function rowHtml(x){return '<div class="mq-row" data-id="'+esc(x.id||'')+'"><input type="text" maxlength="80" placeholder="Название пункта" value="'+esc(x.title||'')+'"><input type="number" min="1" max="240" value="'+esc(x.min||15)+'" title="Минут"><button class="mq-ib" data-ed="up" type="button" title="Выше">↑</button><button class="mq-ib" data-ed="dn" type="button" title="Ниже">↓</button><button class="mq-ib" data-ed="rm" type="button" title="Удалить">✕</button></div>'}
function openEditor(){
  var s=MQ.status();
  if(s.required||locked){toast('Пока квест дня не пройден, пункты менять нельзя','var(--accent-red)');return}
  if(ED&&ED.parentNode)return;
  var c=MQ.cfg(),hrs='',i;for(i=0;i<24;i++)hrs+='<option value="'+i+'"'+(i===c.hour?' selected':'')+'>'+p2(i)+':00</option>';
  ED=doc.createElement('div');ED.className='mq-ed';ED.id='rsMqEd';
  ED.innerHTML='<div class="mq-box"><h2>🌅 Утренний квест</h2><p class="mq-sub">Обязательные пункты, которые нужно пройти каждое утро, чтобы открылось приложение. У каждого аккаунта свой список.</p>'
    +'<label class="mq-l"><input type="checkbox" id="mqOn"'+(c.on?' checked':'')+'> Квест включён</label>'
    +'<div class="mq-h">Во сколько появляется каждый день</div><select id="mqHour">'+hrs+'</select>'
    +'<div class="mq-h">Пункты по порядку (название · минут)</div><div id="mqRows">'+c.items.map(rowHtml).join('')+'</div>'
    +'<button class="mq-btn sec" data-ed="add" type="button" style="padding:10px;font-size:14px">＋ Добавить пункт</button>'
    +'<p class="mq-sub" style="margin-top:12px">Правки действуют со следующего квеста. Если сегодняшний квест уже пройден, он не меняется.</p>'
    +'<div class="mq-foot"><button class="mq-btn sec" data-ed="def" type="button">↺ По умолчанию</button><button class="mq-btn sec" data-ed="x" type="button">Отмена</button><button class="mq-btn" data-ed="ok" type="button">Сохранить</button></div></div>';
  doc.body.appendChild(ED);
  ED.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-ed]');if(!b){if(e.target===ED)closeEd();return}
    var a=b.getAttribute('data-ed'),box=ED.querySelector('#mqRows'),row=b.closest('.mq-row');
    if(a==='x')closeEd();
    else if(a==='add'){if(box.children.length>=12){toast('Не больше 12 пунктов','var(--accent-red)');return}box.insertAdjacentHTML('beforeend',rowHtml({title:'',min:15}));var t=box.lastChild.querySelector('input');t&&t.focus()}
    else if(a==='rm'&&row)row.remove();
    else if(a==='up'&&row&&row.previousElementSibling)box.insertBefore(row,row.previousElementSibling);
    else if(a==='dn'&&row&&row.nextElementSibling)box.insertBefore(row.nextElementSibling,row);
    else if(a==='def'){box.innerHTML=MQ.DEFAULT_ITEMS.map(rowHtml).join('')}
    else if(a==='ok'){
      var items=[].map.call(box.children,function(r){var i=r.querySelectorAll('input');return{id:r.getAttribute('data-id')||'',title:i[0].value,min:i[1].value}});
      var on=ED.querySelector('#mqOn').checked,hour=+ED.querySelector('#mqHour').value;
      var saved=MQ.setCfg({on:on,hour:hour,items:items});
      closeEd();toast(saved.items.length?'🌅 Квест сохранён: '+saved.items.length+' п.':'Пунктов нет — квест не появится','var(--accent-green)');render();
    }
  });
  ED.addEventListener('keydown',function(e){if(e.key==='Escape')closeEd()});
}
function closeEd(){if(ED&&ED.parentNode)ED.parentNode.removeChild(ED);ED=null}

/* ---------- вход в редактор: вкладка в верхней панели и команда в палитре ---------- */
function addChip(){
  var nav=doc.querySelector('.nav-tabs');if(!nav||nav.querySelector('[data-rs-mq]'))return;
  var b=doc.createElement('button');b.type='button';b.className='nav-tab';b.setAttribute('data-rs-mq','1');b.textContent='🌅 Квест';b.onclick=openEditor;nav.appendChild(b);
}
window.rsMQ.openEditor=openEditor;
try{if(typeof CMDS!=='undefined'&&Array.isArray(CMDS))CMDS.push(['🌅 Утренний квест: пункты','',openEditor])}catch(e){}
setInterval(addChip,3000);addChip();
loop();
})();
