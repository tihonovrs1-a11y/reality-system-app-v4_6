/* 🧠 Нейро: кнопка на главной + полноэкранный слой с neuro/index.html.
   Использует мост window.rsCompass (state/persist): данные лежат в state.neuro и синхронизируются вместе со всем остальным. */
(function(){
'use strict';
var box=null,pushed=false,RX=/^#neuro$/;
function isOpen(){return !!box&&box.classList.contains('on')}
function openUI(){
  if(isOpen())return;
  box=document.getElementById('rsNeuro');
  if(!box){box=document.createElement('div');box.id='rsNeuro';document.body.appendChild(box)}
  var f=document.createElement('iframe');f.setAttribute('title','Нейропластичность');f.src='neuro/index.html';
  box.innerHTML='';box.appendChild(f);box.classList.add('on');
  document.documentElement.classList.add('rs-neuro-open');
}
function closeUI(){
  if(!isOpen())return;
  box.classList.remove('on');box.innerHTML='';
  document.documentElement.classList.remove('rs-neuro-open');
}
function open(){
  if(isOpen())return;
  openUI();
  if(!RX.test(location.hash)){try{history.pushState({rsNeuro:1},'','#neuro');pushed=true}catch(e){}}
}
function close(){
  if(!isOpen())return;
  closeUI();
  if(RX.test(location.hash)){
    if(pushed){pushed=false;try{history.back()}catch(e){}}
    else{try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
  }
}
window.openNeuro=open;window.closeNeuro=close;
addEventListener('hashchange',function(){if(RX.test(location.hash)&&!isOpen())openUI();else if(!RX.test(location.hash)&&isOpen()){pushed=false;closeUI()}});
addEventListener('keydown',function(e){if(e.key==='Escape'&&isOpen()){e.stopPropagation();close()}},true);
var hr=document.querySelector('.hud-right');
if(hr)hr.insertAdjacentHTML('afterbegin','<button class="btn" id="rsNeuroBtn" onclick="openNeuro()" title="Нейропластичность: что растит и разрушает мозг, прогноз на 5 лет и план">🧠 Нейро</button>');
try{CMDS.push(['🧠 Нейропластичность','',function(){open()}])}catch(e){}
if(RX.test(location.hash))setTimeout(function(){if(!isOpen()){openUI();pushed=false}},300);
})();
