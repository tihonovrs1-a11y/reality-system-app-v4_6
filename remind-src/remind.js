/* 🔔 Раздел «Напоминания»: повтор с выбранной периодичностью.
   • плашка-уведомление в приложении (держится, пока не нажмёшь «Понял» / «Отложить»), звук и системное уведомление;
   • сообщение в Telegram: события уходят в то же расписание, что и подходы (rsRemTg → tgBuild), поэтому при режиме
     «Через облако» приходят и при закрытом приложении (расписание на ближайшие 24 ч обновляется, пока приложение открыто).
   Данные: state.reminders[i] = {id,time,text,on, rep:{every,to,days}, pop, tg}
     time — начало, every — период в минутах (0 = один раз в день), to — конец окна (пусто = до 23:59), days — дни недели (0=Пн…6=Вс).
   Старые напоминания без rep превращаются в «раз в день, каждый день». Напоминания с датой (якоря, «подходы по плану») остаются прежними. */
(function(){
'use strict';
var KF='rs_rem_fired',KS='rs_rem_snooze',KX='rs_rem_skip',GRACE=10*60000,MIN_EVERY=5;
var DN=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],ALL=[0,1,2,3,4,5,6];
var EV=[['Раз в день',0],['5 мин',5],['10 мин',10],['15 мин',15],['20 мин',20],['30 мин',30],['45 мин',45],['1 час',60],['1,5 часа',90],['2 часа',120],['3 часа',180],['4 часа',240],['6 часов',360]];
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function p2(n){return n<10?'0'+n:''+n}
function toM(s){var m=/^(\d{1,2}):(\d{2})$/.exec(s||'');return m?Math.min(1439,+m[1]*60+ +m[2]):null}
function hhmm(m){return p2(Math.floor(m/60))+':'+p2(m%60)}
function isoOf(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function ls(k){try{return JSON.parse(localStorage.getItem(k)||'{}')||{}}catch(e){return{}}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function R(){return Array.isArray(state.reminders)?state.reminders:(state.reminders=[])}
function mine(r){return r&&r.rep&&!/^wp_/.test(r.id||'')}
function save(){try{persist()}catch(e){}}

/* ---------- миграция: старые ежедневные → rep ---------- */
function migrate(){var ch=false;R().forEach(function(r){if(r&&!r.rep&&!r.date&&!/^wp_/.test(r.id||'')){r.rep={every:0,to:'',days:ALL.slice()};if(r.pop===undefined)r.pop=true;if(r.tg===undefined)r.tg=true;ch=true}});if(ch)save()}

/* ---------- расписание ---------- */
function everyOf(r){var e=+(r.rep&&r.rep.every)||0;return e>0?Math.max(MIN_EVERY,e):0}
function daysOf(r){var d=r.rep&&r.rep.days;return Array.isArray(d)&&d.length?d:ALL}
/* моменты срабатывания в конкретные сутки (day — любая дата внутри суток) */
function slotsOn(r,day){if(r.once&&isoOf(day)!==r.once)return[];var wd=(day.getDay()+6)%7;if(daysOf(r).indexOf(wd)<0)return[];var st=toM(r.time);if(st==null)return[];
 var ev=everyOf(r),en=ev?(toM(r.rep.to)==null?1439:toM(r.rep.to)):st,out=[];if(en<st)en=1439;
 for(var m=st;m<=en;m+=ev||1e9)out.push(new Date(day.getFullYear(),day.getMonth(),day.getDate(),0,m).getTime());return out}
function slotsBetween(r,a,b){var out=[],d=new Date(a);d.setHours(12,0,0,0);var end=new Date(b);end.setHours(12,0,0,0);
 for(;d<=end;d.setDate(d.getDate()+1))slotsOn(r,d).forEach(function(t){if(t>=a&&t<=b)out.push(t)});return out}
function evId(r,t){return 'rr'+r.id+'-'+Math.round(t/60000)}
function ackWant(r){try{return !!(window.rsAck&&rsAck.cfg().on&&r.ack!==false&&everyOf(r)===0)}catch(e){return false}}
function skipped(r,t){return ls(KX)[r.id]===isoOf(new Date(t))}
function nextSlot(r,now){var s=slotsBetween(r,now,now+8*864e5).filter(function(t){return!skipped(r,t)});return s[0]}
function freq(r){if(r.once){var od=r.once.split('-');return 'разово '+(+od[2])+'.'+od[1]+' в '+r.time}var e=everyOf(r),days=daysOf(r),dt=days.length===7?'каждый день':days.join()==='0,1,2,3,4'?'по будням':days.join()==='5,6'?'по выходным':days.map(function(d){return DN[d]}).join(', ');
 if(!e)return 'раз в день в '+r.time+', '+dt;var lab=(EV.filter(function(x){return x[1]===e})[0]||[0,0])[0]||('каждые '+e+' мин');
 return (/^\d|,/.test(lab)&&lab!=='Раз в день'?'каждые '+lab:lab)+' с '+r.time+' до '+(toM(r.rep.to)==null?'23:59':r.rep.to)+', '+dt}

/* ---------- плашки ---------- */
function host(){var h=$('rsRemBan');if(!h){h=document.createElement('div');h.id='rsRemBan';document.body.appendChild(h)}return h}
function closeBan(el){if(!el||el.classList.contains('out'))return;el.classList.add('out');setTimeout(function(){el.remove()},260)}
function banner(r,at,opt){opt=opt||{};var h=host(),old=h.querySelector('[data-id="'+(r.id||'')+'"]'),n=1;
 if(old){n=(+old.dataset.n||1)+1;old.remove()}
 var el=document.createElement('div');el.className='rr-ban';el.dataset.id=r.id||'';el.dataset.n=n;
 var rep=everyOf(r)?' · ещё '+(function(){var s=nextSlot(r,Date.now());return s?hhmm(new Date(s).getHours()*60+new Date(s).getMinutes()):'—'})():'';
 el.innerHTML='<div class="t"><span class="bell">🔔</span>Напоминание'+(opt.ack?' · не принято, повтор '+opt.ack:'')+(n>1?' · пропущено ещё '+(n-1):'')+'<i>'+hhmm(new Date(at).getHours()*60+new Date(at).getMinutes())+(opt.test?' · тест':'')+'</i></div>'
  +'<div class="x">'+esc(r.text)+'</div><div class="b"><button class="p" data-a="ok">✓ Понял</button><button data-a="sn">⏰ +10 мин</button><button data-a="sn30">+30 мин</button>'+(everyOf(r)&&!opt.test?'<button data-a="skip">Не сегодня</button>':'')+'</div>';
 el.onclick=function(e){var b=e.target.closest('button');if(!b)return;var a=b.dataset.a;
  if(a==='ok'){try{rsAck.doneRid(r.id)}catch(e){}}
  if(a==='sn'||a==='sn30'){try{rsAck.hold(r.id,(a==='sn'?10:30)*60000)}catch(e){}var z=ls(KS);z[r.id]={at:Date.now()+(a==='sn'?10:30)*60000,text:r.text};lsSet(KS,z);toast('⏰ Напомню через '+(a==='sn'?10:30)+' мин')}
  if(a==='skip'){var x=ls(KX);x[r.id]=isoOf(new Date());lsSet(KX,x);toast('Сегодня больше не напомню')}
  closeBan(el)};
 h.appendChild(el);while(h.children.length>4)h.firstChild.remove()}
function toast(m){try{showToast(m,'#f59e0b')}catch(e){}}
function alertUser(r,at,opt){opt=opt||{};if(opt.slot&&!opt.test&&ackWant(r)){try{rsAck.reg(evId(r,at),r.id,r.text,at)}catch(e){}}
 banner(r,at,opt);try{playSound('ach')}catch(e){}
 try{if(window.rsNotify&&(document.hidden||(window.rsAway&&rsAway())))rsNotify('🔔 '+r.text,'Reality System','rr-'+r.id)}catch(e){}}

/* ---------- проверка: что пора показать ---------- */
function check(){var now=Date.now(),fired=ls(KF),ch=false,z=ls(KS),zc=false;
 var yd=isoOf(new Date(now-864e5)),exp=false;R().forEach(function(r){if(r&&r.once&&r.once<yd&&r.on!==false){r.on=false;exp=true}});if(exp)save();
 Object.keys(z).forEach(function(id){if(z[id].at<=now){var r=R().filter(function(x){return x.id===id})[0]||{id:id,text:z[id].text,rep:{}};delete z[id];zc=true;alertUser(r,now)}});
 if(zc)lsSet(KS,z);
 R().forEach(function(r){if(!mine(r)||!r.on||r.pop===false)return;var s=slotsBetween(r,now-GRACE,now);if(!s.length)return;var last=s[s.length-1];
  if(skipped(r,last)||(fired[r.id]||0)>=last)return;fired[r.id]=last;ch=true;alertUser(r,last,{slot:true})});
 if(ch){var cut=now-3*864e5;Object.keys(fired).forEach(function(k){if(fired[k]<cut)delete fired[k]});lsSet(KF,fired)}}
function quiet(id){var f=ls(KF);f[id]=Date.now();lsSet(KF,f)}

/* ---------- Telegram: события в общее расписание (вызывается из tgBuild) ---------- */
window.rsRemTg=function(now,base,cloud){var out=[],hz=now+(cloud?24:1)*3600000;
 R().forEach(function(r){if(!mine(r)||!r.on||r.tg===false)return;
  slotsBetween(r,now-60000,hz).slice(0,150).forEach(function(t){if(skipped(r,t))return;
   var ev={kind:'rem',id:evId(r,t),at:t,text:'🔔 '+r.text+(everyOf(r)?'\n(повтор: '+freq(r).split(',')[0]+')':'')};if(ackWant(r))ev.ack=1;out.push(ev)})});return out};
function tgSyncNow(){try{rsTg.sync()}catch(e){}}
function tgOn(){try{var c=JSON.parse(localStorage.getItem('rs_tg_v1')||'{}');return c.mode&&c.mode!=='off'?c:null}catch(e){return null}}

/* ---------- окно раздела ---------- */
var M=document.createElement('div');M.className='rmodal';M.id='rsRem';M.innerHTML='<div class="rbox" id="rsRemBox"></div>';document.body.appendChild(M);
var draft=null,tmo=0;
function newDraft(){var n=new Date(),m=n.getHours()*60+Math.ceil((n.getMinutes()+1)/5)*5;if(m>1439)m=540;return{id:'r_'+Date.now(),time:hhmm(m),text:'',on:true,pop:true,tg:true,rep:{every:60,to:'21:00',days:ALL.slice()}}}
function card(r,i,isNew){
 var e=everyOf(r),on=r.on!==false,ns=nextSlot(r,Date.now()),nx=ns?(function(d){var t=new Date(ns),td=isoOf(t)===isoOf(new Date());return (td?'сегодня ':DN[(t.getDay()+6)%7]+' ')+hhmm(t.getHours()*60+t.getMinutes())})():'—';
 return '<div class="rr-card'+(on?'':' off')+(isNew?' rr-new':'')+'" data-i="'+i+'">'
 +'<div class="rr-top"><label class="rr-sw"><input type="checkbox" data-f="on" '+(on?'checked':'')+'><s></s></label>'
 +'<input type="time" data-f="time" value="'+esc(r.time)+'"><input type="text" data-f="text" value="'+esc(r.text)+'" placeholder="Текст напоминания…">'
 +(isNew?'':'<button class="rb" data-a="del" title="Удалить">🗑️</button>')+'</div>'
 +(r.once?'<div class="rr-grid"><div class="rr-once" style="font-size:12px;opacity:.85">📅 Разовое: сработает один раз ('+esc(freq(r).replace('разово ',''))+')</div></div>':'<div class="rr-grid"><label>Повторять <select data-f="every">'+EV.map(function(x){return '<option value="'+x[1]+'"'+(x[1]===e||(!EV.some(function(y){return y[1]===e})&&x[1]===60)?' selected':'')+'>'+x[0]+'</option>'}).join('')+'</select></label>'
 +(e?'<label>до <input type="time" data-f="to" value="'+esc(r.rep.to||'21:00')+'"></label>':'')
 +'<div class="rr-days">'+DN.map(function(n,d){return '<button data-d="'+d+'" class="'+(daysOf(r).indexOf(d)>=0?'on':'')+'">'+n+'</button>'}).join('')+'</div></div>')
 +'<div class="rr-grid"><div class="rr-ch"><label><input type="checkbox" data-f="pop" '+(r.pop!==false?'checked':'')+'> 🪧 Плашка в приложении</label><label><input type="checkbox" data-f="tg" '+(r.tg!==false?'checked':'')+'> ✈️ Telegram</label>'+(!e?'<label><input type="checkbox" data-f="ack" '+(r.ack!==false?'checked':'')+'> 🔁 Повторять, пока не приму</label>':'')+'</div></div>'
 +(isNew?'<div class="rr-act"><button class="p" data-a="add">＋ Добавить напоминание</button><button data-a="cancel">Отмена</button></div>'
  :'<div class="rr-next">'+esc(freq(r))+' · ближайшее: <b>'+nx+'</b></div>')+'</div>'}
function render(){var box=$('rsRemBox'),sc=box.scrollTop,p='Notification' in window?Notification.permission:'none',tg=tgOn(),
 list=R().map(function(r,i){return mine(r)?card(r,i,false):''}).join(''),oth=R().filter(function(r){return r&&!mine(r)&&!/^wp_/.test(r.id||'')});
 box.innerHTML='<div class="rr-hd"><b>🔔 Напоминания</b><button class="rb" data-a="close">✕</button></div>'
 +'<div class="rr-perm">'+(p==='granted'?'✅ Системные уведомления браузера включены':p==='denied'?'⛔ Системные уведомления заблокированы в браузере — плашка в приложении всё равно покажется':p==='none'?'ℹ️ Браузер не поддерживает системные уведомления — будет плашка в приложении':'🔕 Системные уведомления выключены <button class="rb" data-a="perm">Включить</button>')
 +'<br>'+(tg?(tg.mode==='cloud'?'✈️ Telegram: через облако — сообщения придут и при закрытом приложении':'✈️ Telegram: из приложения — сообщения идут, пока приложение открыто'):'✈️ Telegram не подключён <button class="rb" data-a="tgset">Настроить</button>')+'</div>'
 +'<div class="rr-presets">Быстро:'+[['💧 Выпить воды','Выпей воды и разомни плечи',60,'09:00','21:00'],['🧘 Размяться','Встань, пройдись, потянись 2 минуты',90,'10:00','20:00'],['🎯 Вернуться к фокусу','Один маленький шаг по главной цели — прямо сейчас',120,'10:00','20:00'],['🌙 Итоги дня','Заверши день и зафиксируй итоги',0,'21:00','']].map(function(x,k){return '<button data-p="'+k+'">'+x[0]+'</button>'}).join('')+'</div>'
 +(list||'<div class="rr-note">Периодических напоминаний пока нет. Добавь первое ниже.</div>')
 +(draft?card(draft,-1,true):'<div class="rr-act"><button class="p" data-a="new">＋ Новое напоминание</button><button data-a="test">🔔 Проверить плашку и Telegram</button></div>')
 +(oth.length?'<div class="rr-note">Разовые напоминания (якоря и т.п.): '+oth.map(function(r){return esc(r.time)+' — '+esc(r.text)}).join('; ')+'</div>':'')
 +'<label class="rr-note" style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" id="rrSmart" '+(state.remSmart?'checked':'')+'> Умные: в 18:00, если мало XP, и в 20:00, если под угрозой серия</label>'
 +(window.rsAck?rsAck.ui():'')
 +'<div class="rr-note">Плашка висит, пока не нажмёшь «Понял» или «Отложить». Пока вкладка открыта, всё срабатывает в точное время. Telegram: в режиме «Через облако» расписание на ближайшие 24 часа хранится в облаке, поэтому сообщения идут и при закрытом приложении; чтобы оно не кончилось, открывай приложение хотя бы раз в сутки. Минимальный период — 5 минут. Выключатель «Мои напоминания» в окне «📲 Телефон» отключает отправку в Telegram для всех.</div>';
 box.scrollTop=sc}
function open(){migrate();render();M.classList.add('open')}
function close(){M.classList.remove('open');draft=null;save()}
function field(i,f,t){var r=i<0?draft:R()[i];if(!r)return;
 if(f==='on'||f==='pop'||f==='tg'||f==='ack')r[f]=t.checked;else if(f==='every'){r.rep.every=+t.value;if(+t.value&&!r.rep.to)r.rep.to='21:00'}else if(f==='to')r.rep.to=t.value;else if(f==='time')r.time=t.value;else if(f==='text')r.text=t.value;
 if(i>=0){quiet(r.id);save();if(f==='on'||f==='every'||f==='pop'||f==='tg'||f==='time'||f==='to'||f==='ack')render();tgSyncNow()}else if(f==='every')render()}
M.addEventListener('change',function(e){var t=e.target;if(t.id==='rrSmart'){state.remSmart=t.checked;save();return}
 var c=t.closest('.rr-card');if(!c||!t.dataset.f)return;field(+c.dataset.i,t.dataset.f,t)});
M.addEventListener('input',function(e){var t=e.target,c=t.closest&&t.closest('.rr-card');if(c&&t.dataset.f==='text'){var i=+c.dataset.i,r=i<0?draft:R()[i];if(r){r.text=t.value;if(i>=0){clearTimeout(tmo);tmo=setTimeout(function(){save();tgSyncNow()},600)}}}});
M.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var a=b.dataset.a,c=b.closest('.rr-card');
 if(b.dataset.d!==undefined&&c){var i=+c.dataset.i,r=i<0?draft:R()[i],d=+b.dataset.d,ds=daysOf(r).slice(),k=ds.indexOf(d);if(k>=0){if(ds.length>1)ds.splice(k,1)}else ds.push(d);ds.sort();r.rep.days=ds;if(i>=0){quiet(r.id);save();tgSyncNow()}render();return}
 if(b.dataset.p!==undefined){var P=[['Выпей воды и разомни плечи',60,'09:00','21:00'],['Встань, пройдись, потянись 2 минуты',90,'10:00','20:00'],['Один маленький шаг по главной цели — прямо сейчас',120,'10:00','20:00'],['Заверши день и зафиксируй итоги',0,'21:00','']][+b.dataset.p];
  draft=newDraft();draft.text=P[0];draft.rep.every=P[1];draft.time=P[2];draft.rep.to=P[3];render();return}
 if(a==='close')close();
 else if(a==='new'){draft=newDraft();render()}
 else if(a==='cancel'){draft=null;render()}
 else if(a==='add'){if(!draft.text.trim()||toM(draft.time)==null)return toast('Укажи время и текст');draft.text=draft.text.trim();R().push(draft);quiet(draft.id);var nm=draft;draft=null;save();render();tgSyncNow();toast('✅ Напоминание добавлено: '+freq(nm))}
 else if(a==='del'&&c){var i2=+c.dataset.i;R().splice(i2,1);save();render();tgSyncNow()}
 else if(a==='perm'){try{Notification.requestPermission().then(render)}catch(er){}}
 else if(a==='tgset'){try{close();rsTg.open()}catch(er){}}
 else if(a==='test'){var r0={id:'rr_test',text:'Так будет выглядеть напоминание',rep:{}};alertUser(r0,Date.now(),{test:true});
  if(tgOn()){try{rsTg.send('🔔 Тест напоминаний: Telegram работает.').then(function(){toast('✈️ Тест отправлен в Telegram')},function(er){toast('⚠ Telegram: '+er.message)})}catch(er){}}else toast('Telegram не подключён: показана только плашка')}});
M.addEventListener('mousedown',function(e){if(e.target===M)close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&M.classList.contains('open'))close()});

/* ---------- подключение ---------- */
window.openRem=open;window.closeRem=close;window.renderRem=function(){if(M.classList.contains('open'))render()};
window.rsRemind={open:open,check:check,alert:alertUser,closeBanner:closeBan,slots:slotsBetween,next:function(){var o=[];R().forEach(function(r){if(mine(r)&&r.on){var s=nextSlot(r,Date.now());if(s)o.push([s,r.text])}});return o.sort(function(a,b){return a[0]-b[0]})}};
migrate();setInterval(check,5000);setTimeout(check,1500);try{rsPulse.add(check)}catch(e){}
document.addEventListener('visibilitychange',function(){if(!document.hidden)check()});
})();
