/* 🔁 «Непринятые» уведомления: повторять, пока не нажмёшь «Понял» (в приложении) или «✓ Увидел» (в Telegram).
   • реестр rs_ack в localStorage (у каждого профиля свой — префикс ставит profile-src/loader.js): {id,rid,text,at,last,n,hold}
   • настройки rs_ack_cfg: {on,every,max,qs,qe} — тихие часы по умолчанию 23:00–08:00; ночью повторов нет
   • в приложении: плашка повторяется раз в every минут днём; в режиме Telegram «напрямую» повтор уходит и в Telegram
   • в режиме «Через облако» повторы в Telegram делает воркер (настройки уезжают в /sync, кнопка «✓ Увидел» → /apull)
   Какие уведомления попадают сюда: напоминания «раз в день» (remind.js). Периодические (каждые N минут) и так повторяются сами. */
(function(){
'use strict';
var KR='rs_ack',KC='rs_ack_cfg',KO='rs_ack_out',TTL=864e5;
var DEF={on:true,every:60,max:12,qs:'23:00',qe:'08:00'};
var EV=[[30,'30 мин'],[60,'1 час'],[90,'1,5 часа'],[120,'2 часа'],[180,'3 часа']],MX=[[3,'3'],[6,'6'],[12,'12'],[24,'24']];
function js(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function jset(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function p2(n){return n<10?'0'+n:''+n}
function toM(s){var m=/^(\d{1,2}):(\d{2})$/.exec(s||'');return m?Math.min(1439,+m[1]*60+ +m[2]):null}
function hm(t){var d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())}
function cfg(){var c=Object.assign({},DEF,js(KC,{}));c.every=Math.max(15,+c.every||60);c.max=Math.max(1,+c.max||12);if(toM(c.qs)==null)c.qs=DEF.qs;if(toM(c.qe)==null)c.qe=DEF.qe;return c}
function setCfg(p){var c=Object.assign(cfg(),p);jset(KC,c);syncCloud();return c}
/* тихие часы: окно может переходить через полночь; одинаковые границы = тихих часов нет */
function quiet(c,now){c=c||cfg();var d=new Date(now==null?Date.now():now),cur=d.getHours()*60+d.getMinutes(),a=toM(c.qs),b=toM(c.qe);if(a==null||b==null||a===b)return false;return a<b?(cur>=a&&cur<b):(cur>=a||cur<b)}
function R(){var r=js(KR,[]);return Array.isArray(r)?r:[]}
function W(r){jset(KR,r)}
function tg(){try{return window.rsTg||null}catch(e){return null}}
function tgMode(){try{var c=JSON.parse(localStorage.getItem('rs_tg_v1')||'{}');return c.mode||'off'}catch(e){return'off'}}
function cloudOk(){var t=tg();return !!(t&&t.cloud&&tgMode()==='cloud'&&t.ready&&t.ready())}
function again(){try{window.renderRem&&renderRem()}catch(e){}}

/* ---------- реестр ---------- */
function reg(id,rid,text,at){if(!cfg().on||!id)return false;var r=R();if(r.some(function(x){return x.id===id}))return false;
 r.push({id:id,rid:rid||id,text:String(text||'').slice(0,300),at:at||Date.now(),last:Date.now(),n:0,hold:0});W(r);return true}
function pending(){return R()}
function removeIds(ids,tell){var r=R(),gone=r.filter(function(x){return ids.indexOf(x.id)>=0});if(!gone.length)return 0;
 W(r.filter(function(x){return ids.indexOf(x.id)<0}));gone.forEach(function(x){killBanner(x.rid)});if(tell)out(gone.map(function(x){return x.id}));again();return gone.length}
function done(id){return removeIds([id],true)}
function doneRid(rid){var ids=R().filter(function(x){return x.rid===rid}).map(function(x){return x.id});return ids.length?removeIds(ids,true):0}
function doneAll(){var ids=R().map(function(x){return x.id});return ids.length?removeIds(ids,true):0}
function hold(rid,ms){var r=R(),ch=false;r.forEach(function(x){if(x.rid===rid){x.hold=Date.now()+ms;ch=true}});if(ch)W(r)}
function killBanner(rid){try{var el=document.querySelector('#rsRemBan [data-id="'+rid+'"]');if(el&&window.rsRemind&&rsRemind.closeBanner)rsRemind.closeBanner(el)}catch(e){}}

/* ---------- облако: сообщить воркеру, что принято здесь (с очередью на случай офлайна) ---------- */
function out(ids){if(!ids||!ids.length)return;if(tgMode()!=='cloud')return;var q=js(KO,[]);ids.forEach(function(i){if(q.indexOf(i)<0)q.push(i)});jset(KO,q.slice(-100));flush()}
var flushing=null,flushT=0;
function flush(force){var q=js(KO,[]);if(!q.length||!cloudOk())return Promise.resolve();
 if(flushing)return force?flushing.then(function(){return flush(false)}):flushing;
 if(!force&&Date.now()-flushT<5000)return Promise.resolve();flushT=Date.now();
 flushing=tg().cloud('/ack',{done:q}).then(function(){var cur=js(KO,[]);jset(KO,cur.filter(function(i){return q.indexOf(i)<0}))},function(){}).then(function(){flushing=null});return flushing}
/* воркер → приложение: что нажато в Telegram */
var pulling=null,pullT=0;
function pull(force){if(!cloudOk())return Promise.resolve();
 if(pulling)return force?pulling.then(function(){return pull(false)}):pulling;
 if(!force&&Date.now()-pullT<10000)return Promise.resolve();pullT=Date.now();
 pulling=tg().cloud('/apull',null,'GET').then(function(j){var ids=j.ids||[],keys=j.keys||[];if(!ids.length&&!keys.length)return;
   var n=removeIds(ids,false);if(n&&window.showToast)try{showToast('✓ Принято в Telegram: '+n,'#10b981')}catch(e){}
   if(keys.length)return tg().cloud('/ack',{clear:keys})}).then(function(){pulling=null},function(){pulling=null});return pulling}
/* настройки → воркер (вместе с /sync, см. tgSync) */
function cfgOut(){var c=cfg();return{on:!!c.on&&tgMode()==='cloud',qs:c.qs,qe:c.qe,every:c.every,max:c.max,tz:new Date().getTimezoneOffset()}}
function syncCloud(){try{var t=tg();if(t&&t.sync)t.sync()}catch(e){}}

/* ---------- повторы ---------- */
function tick(){var c=cfg(),now=Date.now(),r=R(),ch=false,quietNow=quiet(c,now);
 if(!c.on){return}
 r=r.filter(function(x){if(now-x.at>TTL||x.n>=c.max){killBanner(x.rid);ch=true;return false}return true});
 if(!quietNow)r.forEach(function(x){if((x.hold||0)>now||now-x.last<c.every*60000)return;
   x.last=now;x.n++;ch=true;
   try{window.rsRemind&&rsRemind.alert&&rsRemind.alert({id:x.rid,text:x.text,rep:{}},now,{ack:x.n})}catch(e){}
   if(tgMode()==='direct'){try{tg().send('🔁 Не принято (повтор '+x.n+')\n'+x.text+'\n\nОткрой приложение и нажми «Понял».').catch(function(){})}catch(e){}}});
 if(ch){W(r);again()}
 flush(false);pull(false)}

/* ---------- блок в окне «Напоминания» ---------- */
function ui(){var c=cfg(),r=R(),sel=function(list,v,f){return '<select data-ack="'+f+'">'+list.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===v?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select>'};
 var cloud=tgMode()==='cloud'?'✈️ В Telegram повторяет облако: под сообщением кнопка «✓ Увидел».':tgMode()==='direct'?'✈️ Telegram «напрямую»: повторы идут, пока приложение открыто (кнопки в таком режиме нет — принять можно в приложении).':'✈️ Telegram не подключён: повторяется только плашка в приложении.';
 return '<div class="ack-box"><label class="ack-h"><input type="checkbox" data-ack="on" '+(c.on?'checked':'')+'> 🔁 Повторять непринятые, пока не нажмёшь «Понял»</label>'
 +'<div class="ack-g"><label>Каждые '+sel(EV,c.every,'every')+'</label><label>не больше '+sel(MX,c.max,'max')+' раз</label>'
 +'<label>🌙 Тихие часы с <input type="time" data-ack="qs" value="'+esc(c.qs)+'"> до <input type="time" data-ack="qe" value="'+esc(c.qe)+'"></label></div>'
 +'<div class="ack-n">Ночью (в тихие часы) повторов нет; утром придёт один. Повторяются напоминания «раз в день» — периодические и так напоминают сами. '+cloud+'</div>'
 +(r.length?'<div class="ack-l"><b>Ждут подтверждения ('+r.length+')</b>'+r.sort(function(a,b){return a.at-b.at}).map(function(x){return '<div class="ack-i"><span>'+hm(x.at)+' — '+esc(x.text)+(x.n?' <i>повторов: '+x.n+'</i>':'')+'</span><button data-ack-done="'+esc(x.id)+'">✓</button></div>'}).join('')+'<button class="ack-all" data-ack-all="1">Принять все</button></div>':'<div class="ack-n">Непринятых нет ✅</div>')+'</div>'}
document.addEventListener('change',function(e){var t=e.target,f=t&&t.dataset&&t.dataset.ack;if(!f)return;
 if(f==='on')setCfg({on:t.checked});else if(f==='every'||f==='max')setCfg(function(o){o[f]=+t.value;return o}({}));else if(f==='qs'||f==='qe'){if(toM(t.value)==null)return;var o={};o[f]=t.value;setCfg(o)}
 again()});
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('button');if(!b)return;
 if(b.dataset.ackDone){done(b.dataset.ackDone);return}if(b.dataset.ackAll){doneAll()}});

window.rsAck={reg:reg,done:done,doneRid:doneRid,doneAll:doneAll,hold:hold,pending:pending,cfg:cfg,setCfg:setCfg,quiet:quiet,tick:tick,ui:ui,cfgOut:cfgOut,pull:pull,flush:flush};
setInterval(tick,30000);setTimeout(tick,4000);try{rsPulse.add(function(){tick()})}catch(e){}
document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
setTimeout(function(){var n=R().length;if(n&&window.showToast)try{showToast('🔁 Непринятых напоминаний: '+n,'#f59e0b')}catch(e){}},2500);
})();
