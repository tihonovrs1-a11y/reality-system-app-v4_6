/* Профили: интерфейс. Приветствие нового устройства, мастер первого входа, окно «Профиль / Профили».
   Работает поверх loader.js (window.rsProfile) и живого state приложения. */
(function(){
'use strict';
var P=window.rsProfile; if(!P) return;
function $(s,r){ return (r||document).querySelector(s); }
function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function st(){ try{ return (typeof state!=='undefined'&&state)?state:null; }catch(e){ return null; } }
function toast(m,c){ try{ if(typeof showToast==='function') showToast(m,c); }catch(e){} }
function save(){ try{ if(typeof persist==='function') persist(); if(typeof window.rsFlush==='function') window.rsFlush(); }catch(e){} }
var COLORS=['#06b6d4','#ec4899','#a855f7','#22c55e','#f59e0b','#ef4444','#3b82f6'];

/* ---------- стили ---------- */
var css=document.createElement('style'); css.id='rsProfCss';
css.textContent='.rsp-ov{position:fixed;inset:0;z-index:100200;background:rgba(5,7,12,.82);display:flex;align-items:center;justify-content:center;padding:14px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}'
+'.rsp-box{width:min(480px,100%);max-height:92vh;overflow:auto;background:var(--bg-card,#10141d);color:var(--text-main,#e5e7eb);border:1px solid var(--border-glow,#334155);border-radius:16px;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.6);font-family:inherit}'
+'.rsp-box h2{margin:0 0 6px;font-size:19px}.rsp-sub{font-size:13px;color:var(--text-muted,#94a3b8);margin:0 0 14px;line-height:1.45}'
+'.rsp-box label{display:block;font-size:11px;color:var(--text-muted,#94a3b8);margin:10px 0 4px}'
+'.rsp-box input[type=text],.rsp-box input[type=number],.rsp-box select,.rsp-box textarea{width:100%;box-sizing:border-box;background:rgba(255,255,255,.06);border:1px solid var(--border-glow,#334155);border-radius:10px;color:inherit;padding:10px 12px;font-size:15px;font-family:inherit}'
+'.rsp-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.rsp-row>*{flex:1 1 auto}'
+'.rsp-btn{border:1px solid var(--border-glow,#334155);background:rgba(255,255,255,.07);color:inherit;border-radius:10px;padding:10px 14px;font-size:14px;cursor:pointer;font-family:inherit}'
+'.rsp-btn.p{background:var(--accent-cyan,#06b6d4);border-color:transparent;color:#04121a;font-weight:700}.rsp-btn.d{color:#fca5a5}'
+'.rsp-opt{display:block;width:100%;text-align:left;margin-top:10px;padding:14px;border-radius:12px;border:1px solid var(--border-glow,#334155);background:rgba(255,255,255,.05);color:inherit;cursor:pointer;font-family:inherit}'
+'.rsp-opt b{display:block;font-size:15px;margin-bottom:3px}.rsp-opt span{font-size:12px;color:var(--text-muted,#94a3b8)}'
+'.rsp-dots{display:flex;gap:6px;margin-bottom:12px}.rsp-dots i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.12)}.rsp-dots i.on{background:var(--accent-cyan,#06b6d4)}'
+'.rsp-cols{display:flex;gap:8px;flex-wrap:wrap}.rsp-sw{width:30px;height:30px;border-radius:50%;border:2px solid transparent;cursor:pointer}.rsp-sw.on{border-color:#fff}'
+'.rsp-list{margin-top:8px}.rsp-it{display:flex;align-items:center;gap:8px;padding:10px;border:1px solid var(--border-glow,#334155);border-radius:10px;margin-top:6px}.rsp-it .n{flex:1;font-size:14px}.rsp-it .n small{display:block;color:var(--text-muted,#94a3b8);font-size:11px}'
+'.rsp-dot{width:12px;height:12px;border-radius:50%;flex:none}.rsp-note{font-size:11.5px;color:var(--text-muted,#94a3b8);line-height:1.5;margin-top:14px}';
document.head.appendChild(css);

function overlay(html,onClose){
  var o=document.createElement('div'); o.className='rsp-ov';
  o.innerHTML='<div class="rsp-box">'+html+'</div>';
  document.body.appendChild(o);
  o.close=function(){ if(o.parentNode) o.parentNode.removeChild(o); if(onClose) onClose(); };
  return o;
}
function colorPick(host,cur){
  host.innerHTML=COLORS.map(function(c){ return '<span class="rsp-sw'+(c===cur?' on':'')+'" data-c="'+c+'" style="background:'+c+'"></span>'; }).join('');
  host.onclick=function(e){ var c=e.target&&e.target.getAttribute&&e.target.getAttribute('data-c'); if(!c) return;
    host.setAttribute('data-v',c); [].forEach.call(host.children,function(x){ x.classList.toggle('on',x.getAttribute('data-c')===c); }); };
  host.setAttribute('data-v',cur);
}

/* ---------- 1. новое устройство: что делать с данными ---------- */
function welcome(){
  var o=overlay('<h2>Добро пожаловать в Reality System</h2>'
  +'<p class="rsp-sub">Это новое устройство. Выберите, с чего начать. Личные данные других людей сюда не загружаются.</p>'
  +'<button class="rsp-opt" data-a="blank"><b>🌱 Чистый профиль</b><span>Пустое приложение, затем короткая настройка: имя, ритм дня, первая цель. Подходит для нового человека.</span></button>'
  +'<button class="rsp-opt" data-a="cloud"><b>🔄 У меня уже есть данные</b><span>Открою приложение как есть, дальше подключу синхронизацию или вставлю код переноса.</span></button>'
  +'<button class="rsp-opt" data-a="demo"><b>🎮 Посмотреть на демо-данных</b><span>Пример заполненного приложения. Позже можно сбросить.</span></button>');
  o.onclick=function(e){
    var b=e.target.closest&&e.target.closest('[data-a]'); if(!b) return; var a=b.getAttribute('data-a');
    if(a==='blank'){ P.startBlankHere(''); location.reload(); return; }
    P.clearPending(); o.close();
    if(a==='cloud') toast('Откройте «Синхронизация» и подключите токен или вставьте код переноса','var(--accent-gold)');
  };
}

/* ---------- 2. мастер первого входа (чистый профиль) ---------- */
function wizard(){
  var S=st(); if(!S) return;
  var d={name:(S.profile&&S.profile.name)||'',title:(S.profile&&S.profile.title)||'Охотник',color:(P.current()||{}).color||'#ec4899',len:15,brk:5,target:4,goal:'',tpl:'basic'};
  var step=0,N=4,o=overlay('');
  var box=function(){ return $('.rsp-box',o); };
  function dots(){ var h='<div class="rsp-dots">'; for(var i=0;i<N;i++) h+='<i class="'+(i<=step?'on':'')+'"></i>'; return h+'</div>'; }
  function nav(first,last){
    return '<div class="rsp-row">'+(first?'':'<button class="rsp-btn" data-n="-1">← Назад</button>')+'<button class="rsp-btn p" data-n="1">'+(last?'Готово':'Дальше →')+'</button></div>';
  }
  function grab(){
    var g=function(id){ var e=$('#'+id,o); return e?e.value:null; };
    if(step===0){ d.name=(g('rspName')||'').trim(); d.title=(g('rspTitle')||'').trim()||'Охотник'; d.color=$('#rspCol',o).getAttribute('data-v')||d.color; }
    if(step===1){ d.len=+g('rspLen')||15; d.brk=+g('rspBrk')||5; d.target=Math.max(1,Math.min(28,+g('rspTgt')||4)); }
    if(step===2){ d.goal=(g('rspGoal')||'').trim(); d.tpl=g('rspTpl')||'basic'; }
  }
  function sel(id,vals,cur,suf){ return '<select id="'+id+'">'+vals.map(function(v){ return '<option value="'+v+'"'+(v==cur?' selected':'')+'>'+v+(suf||'')+'</option>'; }).join('')+'</select>'; }
  function draw(){
    var h=dots();
    if(step===0) h+='<h2>Давайте знакомиться</h2><p class="rsp-sub">Это ваше личное пространство: данные, прогресс и настройки здесь только ваши. Всё можно поменять потом.</p>'
      +'<label>Как вас зовут</label><input type="text" id="rspName" maxlength="40" placeholder="Имя" value="'+esc(d.name)+'">'
      +'<label>Как называть ваш образ (титул на карточке)</label><input type="text" id="rspTitle" maxlength="30" value="'+esc(d.title)+'">'
      +'<label>Цвет профиля</label><div class="rsp-cols" id="rspCol"></div>'+nav(true,false);
    if(step===1) h+='<h2>Ваш ритм</h2><p class="rsp-sub">Подход — это отрезок сфокусированной работы с перерывом. Настройку можно изменить в любой момент.</p>'
      +'<label>Длина подхода, минут</label>'+sel('rspLen',[10,15,20,25,30,45],d.len)
      +'<label>Перерыв, минут</label>'+sel('rspBrk',[3,5,10,15],d.brk)
      +'<label>Сколько подходов в день хотите (1–28)</label><input type="number" id="rspTgt" min="1" max="28" value="'+d.target+'">'+nav(false,false);
    if(step===2) h+='<h2>Первая цель</h2><p class="rsp-sub">Одна большая цель превратится в «Босса» кампании. Можно оставить пустой и добавить позже.</p>'
      +'<label>К чему вы идёте сейчас</label><input type="text" id="rspGoal" maxlength="80" placeholder="Например: выучить язык, запустить проект" value="'+esc(d.goal)+'">'
      +'<label>Стартовый набор миссий</label><select id="rspTpl"><option value="basic"'+(d.tpl==='basic'?' selected':'')+'>3 простых ритуала на день</option><option value="empty"'+(d.tpl==='empty'?' selected':'')+'>Пусто, добавлю сама</option></select>'+nav(false,false);
    if(step===3) h+='<h2>Всё готово, '+esc(d.name||'добро пожаловать')+'</h2><p class="rsp-sub">Дальше можно подключить телефон: у вас будет свой Telegram-бот и своя синхронизация (разделы «📲 Телефон» и «Синхронизация»). Профиль и настройки открываются кнопкой «👤» в верхнем меню.</p>'+nav(false,true);
    box().innerHTML=h;
    if(step===0) colorPick($('#rspCol',o),d.color);
  }
  o.onclick=function(e){
    var b=e.target.closest&&e.target.closest('[data-n]'); if(!b) return;
    var dir=+b.getAttribute('data-n'); grab();
    if(step===0&&dir>0&&!d.name){ toast('Введите имя','var(--accent-red)'); return; }
    step+=dir;
    if(step>=N){ finish(); return; }
    draw();
  };
  function finish(){
    var S=st(); if(!S) return;
    S.profile=S.profile||{}; S.profile.name=d.name; S.profile.title=d.title; S.profile.onboarded=true; S.profile.blank=true;
    S.work=S.work||{}; S.work.len=d.len; S.work.brk=d.brk; S.work.target=d.target;
    var id=Date.now().toString(36);
    if(d.tpl==='basic'&&typeof makeSubtasks==='function'){
      var G='Ежедневные баффы (Ритуалы)';
      S.quests=[
        {id:'q_'+id+'a',group:G,name:'Утро: вода и 5 минут тишины',hook:'Выпить стакан воды',xp:15,attr:'STR',skill:'Энергия и тонус',subtasks:makeSubtasks(['Вода','Лёгкая разминка'])},
        {id:'q_'+id+'b',group:G,name:'Один важный шаг дня',hook:'Выбрать главное дело и начать с 3 минут',xp:15,attr:'PRO',skill:'Стратегия и фокус',subtasks:makeSubtasks(['Выбрать главное','Сделать первый шаг'])},
        {id:'q_'+id+'c',group:G,name:'Вечерний итог',hook:'Записать 3 вещи, которые получились',xp:10,attr:'INT',skill:'Режим и восстановление',subtasks:makeSubtasks(['Три победы дня','План на завтра'])}
      ];
    }
    if(d.goal){
      S.campaigns=[{id:'camp_'+id,title:d.goal,horizon:'РАЗЛОМ ПЕРВОГО ПРОРЫВА',challenge:'Испытание воли, фокуса и смелости проявляться.',meaning:'Победа укрепляет характер и приближает к большой цели.',progressXp:0,targetXp:1000,active:true}];
    }
    P.rename(P.id,d.name,d.color);
    save();
    o.close(); location.reload();
  }
  draw();
}

/* ---------- 3. окно «Профиль / Профили» ---------- */
function manager(){
  var S=st(); var pr=(S&&S.profile)||{}; var cur=P.current()||{};
  var name=pr.name||cur.name||'', title=pr.title||'Охотник', color=cur.color||'#06b6d4';
  var rows=P.list().map(function(p){
    var act=p.id===P.id;
    return '<div class="rsp-it"><span class="rsp-dot" style="background:'+esc(p.color)+'"></span><div class="n">'+esc(p.name||(p.id==='main'?'Основной':'Без имени'))+'<small>'+(act?'сейчас открыт':(p.id==='main'?'основной профиль':'профиль на этом устройстве'))+'</small></div>'
      +(act?'':'<button class="rsp-btn" data-sw="'+p.id+'">Открыть</button>')
      +((act||p.id==='main')?'':'<button class="rsp-btn d" data-rm="'+p.id+'">Удалить</button>')+'</div>';
  }).join('');
  var o=overlay('<h2>👤 Профиль</h2><p class="rsp-sub">Данные профиля хранятся отдельно: прогресс, миссии, синхронизация и Telegram у каждого свои.</p>'
    +'<label>Имя</label><input type="text" id="rspmName" maxlength="40" value="'+esc(name)+'">'
    +'<label>Титул на карточке</label><input type="text" id="rspmTitle" maxlength="30" value="'+esc(title)+'">'
    +'<label>Цвет профиля</label><div class="rsp-cols" id="rspmCol"></div>'
    +'<div class="rsp-row"><button class="rsp-btn p" data-a="save">Сохранить</button><button class="rsp-btn" data-a="close">Закрыть</button></div>'
    +'<h2 style="margin-top:20px;font-size:16px">Профили на этом устройстве</h2><div class="rsp-list">'+rows+'</div>'
    +'<div class="rsp-row"><button class="rsp-btn" data-a="new">➕ Новый профиль</button>'+((pr.blank)?'<button class="rsp-btn" data-a="redo">Пройти настройку заново</button>':'')+'</div>'
    +'<div class="rsp-note">Чтобы профиль появился на другом устройстве (например, на телефоне), используйте синхронизацию со своим токеном или перенос по коду: логина и пароля в приложении нет, данные лежат в вашем браузере. Telegram-бот у каждого профиля свой.</div>');
  colorPick($('#rspmCol',o),color);
  o.onclick=function(e){
    var t=e.target.closest&&e.target.closest('[data-a],[data-sw],[data-rm]'); if(!t) { if(e.target===o) o.close(); return; }
    var a=t.getAttribute('data-a'), sw=t.getAttribute('data-sw'), rm=t.getAttribute('data-rm');
    if(a==='close'){ o.close(); return; }
    if(a==='save'){
      var n=($('#rspmName',o).value||'').trim(), ti=($('#rspmTitle',o).value||'').trim()||'Охотник', c=$('#rspmCol',o).getAttribute('data-v')||color;
      var S2=st(); if(S2){ S2.profile=S2.profile||{}; S2.profile.name=n; S2.profile.title=ti; save(); }
      P.rename(P.id,n,c); applyName(); refreshChip(); toast('Профиль сохранён'); o.close(); return;
    }
    if(a==='new'){ ask('Имя нового профиля',function(v){ if(!v) return; P.create(v); location.reload(); }); return; }
    if(a==='redo'){ var S3=st(); if(S3){ S3.profile.onboarded=false; save(); location.reload(); } return; }
    if(sw){ P.switchTo(sw); location.reload(); return; }
    if(rm){ confirmBox('Удалить профиль и все его данные на этом устройстве? Если не подключена синхронизация, вернуть их нельзя.',function(){ P.remove(rm); o.close(); manager(); }); }
  };
}
function ask(title,cb){
  var o=overlay('<h2>'+esc(title)+'</h2><input type="text" id="rspAsk" maxlength="40" placeholder="Имя"><div class="rsp-row"><button class="rsp-btn" data-a="x">Отмена</button><button class="rsp-btn p" data-a="ok">Создать</button></div>');
  setTimeout(function(){ var i=$('#rspAsk',o); if(i) i.focus(); },30);
  o.onclick=function(e){ var a=e.target.getAttribute&&e.target.getAttribute('data-a'); if(a==='x'){ o.close(); } if(a==='ok'){ var v=($('#rspAsk',o).value||'').trim(); o.close(); cb(v); } };
}
function confirmBox(text,yes){
  var o=overlay('<p class="rsp-sub" style="font-size:14px">'+esc(text)+'</p><div class="rsp-row"><button class="rsp-btn" data-a="x">Отмена</button><button class="rsp-btn d" data-a="ok">Удалить</button></div>');
  o.onclick=function(e){ var a=e.target.getAttribute&&e.target.getAttribute('data-a'); if(a==='x') o.close(); if(a==='ok'){ o.close(); yes(); } };
}

/* ---------- 4. имя на карточке и кнопка в меню ---------- */
function applyName(){
  var S=st(); if(!S||!S.profile||!S.profile.name) return;
  var n=S.profile.name, ti=S.profile.title||'';
  var h=document.querySelector('.avatar-info h2');
  if(h&&h.getAttribute('data-rsp')!==n+'|'+ti){
    h.textContent=n;
    if(ti){ var sm=document.createElement('small'); sm.style.cssText='display:block;font-size:11px;font-weight:500;opacity:.7;letter-spacing:.04em'; sm.textContent=ti; h.appendChild(sm); }
    h.setAttribute('data-rsp',n+'|'+ti);
  }
  var all=document.querySelectorAll('.card-title-text'),i,t='Карточка · '+n;
  for(i=0;i<all.length;i++){ if(/^Карточка( Охотника| ·)/.test(all[i].textContent)&&all[i].textContent!==t) all[i].textContent=t; }
}
function chipLabel(){ var S=st(); var n=(S&&S.profile&&S.profile.name)||(P.current()||{}).name||''; return '👤 '+(n?(n.length>12?n.slice(0,11)+'…':n):'Профиль'); }
function refreshChip(){ var b=$('[data-rs-prof]'); if(b) b.textContent=chipLabel(); }
function addChip(){
  var nav=$('.nav-tabs'); if(!nav||$('[data-rs-prof]',nav)) return;
  var b=document.createElement('button'); b.type='button'; b.className='nav-tab'; b.setAttribute('data-rs-prof','1');
  b.textContent=chipLabel(); b.onclick=manager; nav.appendChild(b);
}
window.rsProfile.open=manager;
try{ if(typeof CMDS!=='undefined'&&Array.isArray(CMDS)) CMDS.push(['👤 Профиль и профили','',manager]); }catch(e){}

function boot(){
  addChip(); applyName(); setTimeout(applyName,400); setTimeout(applyName,1800); setTimeout(applyName,5000);
  var S=st();
  if(P.pending){ welcome(); return; }
  if(S&&S.profile&&S.profile.blank&&!S.profile.onboarded) wizard();
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ setTimeout(boot,0); });
else setTimeout(boot,0);
})();
