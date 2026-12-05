/* Компас · app.js — оболочка: навигация, роутинг по #hash, реестр модулей */
(function(){
'use strict';
var D=window.CompassData,$=function(s,r){return(r||document).querySelector(s)};
var ORDER=['overview','constitution','decisions','lessons','price','people','recap'];
var mods={},cur='',UIKEY='rs_compass_ui';
var C=window.Compass={
  register:function(m){mods[m.id]=m},
  go:function(id,noHash){if(!mods[id])id='overview';cur=id;
    try{localStorage.setItem(UIKEY,JSON.stringify({tab:id}))}catch(e){}
    if(!noHash){try{history.replaceState(null,'','#'+id)}catch(e){}}
    draw()},
  refresh:function(){var m=mods[cur];if(m&&m.refresh)m.refresh($('#cp-body'));else if(m)render()},
  current:function(){return cur}
};
function leave(){
  if(D.mode==='embedded'){try{window.parent.closeCompass();return}catch(e){}}
  location.href='../index.html';
}
function shell(){
  document.body.innerHTML='<div class="cp"><div class="cp-head"><button class="cp-back" id="cp-back" title="Esc">← Назад</button><div class="cp-title">🧭 Компас</div><div class="cp-pill" id="cp-pill"></div></div>'+
   '<div class="cp-nav" id="cp-nav"></div><div class="cp-main" id="cp-main"><div class="cp-wrap" id="cp-body"></div></div></div>';
  $('#cp-back').onclick=leave;
  var pill=$('#cp-pill');
  pill.innerHTML='<i></i>'+(D.mode==='embedded'?'в Reality System':'автономно');
  if(D.mode!=='embedded')pill.className='cp-pill off';
  pill.title=D.mode==='embedded'?'Живые данные: Компас работает внутри Reality System, запись синхронизируется вместе с основным приложением':'Автономный режим: данные читаются из сохранения, правки уйдут в основное приложение при следующем открытии Компаса внутри него';
  addEventListener('keydown',function(e){if(e.key==='Escape'&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||''))leave()});
}
function nav(){
  $('#cp-nav').innerHTML=ORDER.filter(function(id){return mods[id]}).map(function(id){var m=mods[id],b=m.badge?m.badge():'';
    return'<button data-id="'+id+'" class="'+(id===cur?'on':'')+'"><b>'+m.icon+'</b><span class="s">'+D.esc(m.short||m.title)+'</span><span class="l">'+D.esc(m.title)+'</span><em>'+D.esc(b||'')+'</em></button>'}).join('');
  Array.prototype.forEach.call($('#cp-nav').children,function(b){b.onclick=function(){C.go(b.getAttribute('data-id'))}});
}
function render(){var m=mods[cur],el=$('#cp-body');el.innerHTML='';try{m.render(el)}catch(e){console.error(e);el.innerHTML='<div class="card">Ошибка модуля «'+D.esc(m.title)+'»: '+D.esc(e.message)+'</div>'}$('#cp-main').scrollTop=0}
function draw(){nav();render()}
function startTab(){
  var h=(location.hash||'').replace('#','');if(mods[h])return h;
  try{var u=JSON.parse(localStorage.getItem(UIKEY)||'{}');if(mods[u.tab])return u.tab}catch(e){}
  return'overview';
}
C.start=function(){
  D.init();shell();cur=startTab();draw();
  addEventListener('hashchange',function(){var h=(location.hash||'').replace('#','');if(mods[h]&&h!==cur)C.go(h,true)});
  /* обновление при изменениях основного приложения / чужих правках; не мешаем вводу текста */
  D.on(function(t){
    if(t==='local'){nav();return}
    var a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&$('#cp-body').contains(a))return;
    C.refresh();nav();
  });
};
/* базовый шаблон заглушки для модулей, которые ещё в работе */
C.stub=function(el,o){
  el.innerHTML='<div class="card stub"><div class="ic">'+o.icon+'</div><div class="tag">'+D.esc(o.stage)+'</div><div class="h1">'+D.esc(o.title)+'</div>'+
   '<div class="sub" style="margin-bottom:0">'+D.esc(o.about)+'</div><ul>'+o.items.map(function(x){return'<li>'+D.esc(x)+'</li>'}).join('')+'</ul></div>';
};
})();
