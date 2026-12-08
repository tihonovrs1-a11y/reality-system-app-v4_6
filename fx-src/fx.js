/* 💱 Курс рубля к донгу (RUB → VND).
   • Источник: fawazahmed0/currency-api (jsDelivr, зеркало pages.dev): без ключа, раз в сутки, рыночный курс (в обменнике обычно хуже).
   • «Выгодно» = курс выше среднего за последние 30 дней на margin % (по умолчанию 2 %); «очень выгодно» — на 2·margin %. Пока истории меньше 7 дней, оценки нет.
   • Режим «Через облако»: считает воркер (cron), присылает ежедневное сообщение и предупреждение с кнопкой «✓ Увидел» (повторы — механизм этапа 3);
     приложение забирает готовые цифры (/fx) и отправляет настройки (/fxcfg). Без облака приложение само берёт курс из интернета.
   • В приложении при выгодном курсе показывается плашка (с повтором через rsAck, пока не нажмёшь «Понял»).
   Данные: state.fx = {on,at,margin,warn,amount}; кэш курса и история — localStorage rs_fx_cache (у каждого профиля свой). */
(function(){
'use strict';
var KC='rs_fx_cache',KA='rs_fx_alerted',WIN=30,NEED=7,REFRESH=3*36e5,RETRY=15*6e4,CLOUD_EVERY=10*6e4,BACKFILL=4;
function URLS(d){return['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@'+d+'/v1/currencies/rub.json','https://'+d+'.currency-api.pages.dev/v1/currencies/rub.json']}
var $=function(id){return document.getElementById(id)};
function p2(n){return n<10?'0'+n:''+n}
function isoOf(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function dadd(iso,n){var a=iso.split('-');var d=new Date(Date.UTC(+a[0],+a[1]-1,+a[2]+n));return d.getUTCFullYear()+'-'+p2(d.getUTCMonth()+1)+'-'+p2(d.getUTCDate())}
function hm(t){var d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function js(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function jset(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function save(){try{persist()}catch(e){}}
function toast(m,c){try{showToast(m,c||'#34d399')}catch(e){}}
function hasState(){try{return typeof state!=='undefined'&&!!state}catch(e){return false}}
function S(){var c=state.fx=state.fx&&typeof state.fx==='object'?state.fx:{};
 if(c.on===undefined)c.on=true;if(!/^\d{1,2}:\d{2}$/.test(c.at||''))c.at='09:00';
 if(!(c.margin>=0.5&&c.margin<=10))c.margin=2;if(c.warn===undefined)c.warn=true;if(!(c.amount>0))c.amount=10000;return c}
function cache(){var c=js(KC,{});if(!c||typeof c!=='object')c={};if(!c.hist||typeof c.hist!=='object')c.hist={};if(!Array.isArray(c.tried))c.tried=[];return c}
function saveCache(c){var ks=Object.keys(c.hist).sort().slice(-60),h={};ks.forEach(function(k){h[k]=c.hist[k]});c.hist=h;c.tried=c.tried.slice(-120);jset(KC,c)}
function fnum(n,d){var s=Math.abs(n).toFixed(d),a=s.split('.');return(n<0&&+s!==0?'−':'')+a[0].replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0')+(a[1]?','+a[1]:'')}
/* та же формула, что в воркере (fxStats) */
function stats(hist,rate,today,margin){var days=Object.keys(hist||{}).filter(function(d){return d<today}).sort().slice(-WIN),n=days.length;
 var avg=n?days.reduce(function(a,d){return a+hist[d]},0)/n:null,dev=avg?(rate/avg-1)*100:null,level='learning';
 if(n>=NEED)level=dev>=2*margin?'very':dev>=margin?'good':dev<=-margin?'low':'normal';return{avg:avg,n:n,dev:dev,level:level}}
var LV={very:'🔥 Очень выгодно покупать донги за рубли',good:'✅ Выгодно покупать донги за рубли',normal:'➖ Обычный курс',low:'🔻 Невыгодно: рубль слабее среднего',learning:'⏳ Копится история для сравнения'};
var CHIP={very:'🔥 очень выгодно',good:'✅ выгодно',normal:'➖ обычный',low:'🔻 невыгодно',learning:'⏳ копится история'};
function text(c,st,warn){var t=(warn?(st.level==='very'?'🔥 Курс очень выгодный!\n':'✅ Курс выгодный!\n'):'')+'💱 100 ₽ = '+fnum(c.rate*100,0)+' ₫ (1 ₽ = '+fnum(c.rate,2)+' ₫)';
 if(st.avg)t+='\n📊 Среднее за '+st.n+' дн.: '+fnum(st.avg,2)+' ₫ · сейчас '+(st.dev>=0?'+':'')+fnum(st.dev,1)+' %';
 t+='\n'+LV[st.level]+(st.level==='learning'?' ('+st.n+'/'+NEED+' дн.)':'');return t+'\nКурс рыночный: в обменнике обычно хуже.'}
function level(c){return stats(c.hist,c.rate,c.date||isoOf(new Date()),S().margin)}

/* ---------- откуда берём данные ---------- */
function tg(){try{return window.rsTg||null}catch(e){return null}}
function mode(){try{return JSON.parse(localStorage.getItem('rs_tg_v1')||'{}').mode||'off'}catch(e){return'off'}}
function cloudOk(){var t=tg();return!!(t&&t.cloud&&mode()==='cloud'&&t.ready&&t.ready())}
function one(u){return new Promise(function(res){var ac=window.AbortController?new AbortController():null,tm=setTimeout(function(){if(ac)ac.abort()},8000);
 fetch(u,ac?{signal:ac.signal}:{}).then(function(r){return r.json()}).then(function(j){clearTimeout(tm);var r=j&&j.rub?+j.rub.vnd:0;
  res(r>0&&isFinite(r)?{rate:r,date:/^\d{4}-\d{2}-\d{2}$/.test(String(j.date))?j.date:null}:null)},function(){clearTimeout(tm);res(null)})})}
function fetchRate(d){var u=URLS(d);return one(u[0]).then(function(p){return p||one(u[1])})}
function pushCfg(){if(!cloudOk())return Promise.resolve();var s=S();
 return tg().cloud('/fxcfg',{on:!!s.on,at:s.at,margin:s.margin,warn:!!s.warn,tz:new Date().getTimezoneOffset()}).catch(function(){})}
var busy=false,failAt=0,lastErr='';
function backfill(c){if(Object.keys(c.hist).length>=WIN+1||!c.date)return Promise.resolve(false);var todo=[];
 for(var i=1;i<=45&&todo.length<BACKFILL;i++){var d=dadd(c.date,-i);if(!c.hist[d]&&c.tried.indexOf(d)<0)todo.push(d)}
 var ch=false;return todo.reduce(function(p,d){return p.then(function(){c.tried.push(d);return fetchRate(d).then(function(r){if(r){c.hist[d]=r.rate;ch=true}})})},Promise.resolve()).then(function(){return ch})}
function refresh(force){if(busy||!hasState()||!S().on)return Promise.resolve();var c=cache(),now=Date.now(),cloud=cloudOk(),every=cloud?CLOUD_EVERY:REFRESH;
 var need=force||!c.rate||now-(c.ts||0)>=every;if(!need){if(cloud)return Promise.resolve();return backfill(c).then(function(ch){if(ch){saveCache(c);render();maybeAlert()}})}
 if(!force&&failAt&&now-failAt<RETRY)return Promise.resolve();
 busy=true;render();
 var job=cloud?pushCfg().then(function(){return tg().cloud('/fx',null,'GET')}).then(function(j){if(!j||!(j.rate>0))throw new Error('в облаке пока нет данных');
   c.rate=j.rate;c.date=j.date;c.ts=Date.now();c.src='cloud';(j.hist||[]).forEach(function(x){if(x&&x[0]&&x[1]>0)c.hist[x[0]]=x[1]});return true})
   .catch(function(e){lastErr=e&&e.message||'облако недоступно';return false}):Promise.resolve(false);
 return job.then(function(ok){if(ok)return true;return fetchRate('latest').then(function(r){if(!r){lastErr=lastErr||'нет связи с источником курса';return false}
   var d=r.date||isoOf(new Date());c.hist[d]=r.rate;c.rate=r.rate;c.date=d;c.ts=Date.now();c.src='net';lastErr='';return true})})
  .then(function(ok){if(!ok){failAt=Date.now();return false}failAt=0;lastErr='';return(c.src==='cloud'?Promise.resolve():backfill(c)).then(function(){return true})})
  .then(function(ok){if(ok){saveCache(c);maybeAlert()}busy=false;render()},function(){busy=false;render()})}

/* ---------- предупреждение в приложении ---------- */
function maybeAlert(){var s=S(),c=cache();if(!s.on||!s.warn||!c.rate)return;var st=level(c);if(st.level!=='very'&&st.level!=='good')return;
 var id='fxfav:'+isoOf(new Date())+':'+st.level;if(localStorage.getItem(KA)===id)return;try{localStorage.setItem(KA,id)}catch(e){}
 var tx=text(c,st,true),now=Date.now();
 try{window.rsRemind&&rsRemind.alert&&rsRemind.alert({id:'fxfav',text:tx,rep:{}},now)}catch(e){}
 try{window.rsAck&&rsAck.reg&&rsAck.reg(id,'fxfav',tx,now)}catch(e){}
 if(mode()==='direct'){try{tg().send(tx).catch(function(){})}catch(e){}}}

/* ---------- карточка ---------- */
var card=document.createElement('div');card.id='rsFxCard';card.className='card rs-fx';
function spark(c){var days=Object.keys(c.hist).sort().slice(-31);if(days.length<2)return'';var v=days.map(function(d){return c.hist[d]}),mn=Math.min.apply(null,v),mx=Math.max.apply(null,v);
 var pad=(mx-mn)*0.15||mx*0.01,lo=mn-pad,hi=mx+pad,W=300,H=44,x=function(i){return(i/(v.length-1))*(W-6)+3},y=function(r){return H-3-((r-lo)/(hi-lo))*(H-6)};
 var pts=v.map(function(r,i){return x(i).toFixed(1)+','+y(r).toFixed(1)}).join(' '),st=level(c),av=st.avg?'<line x1="0" x2="'+W+'" y1="'+y(st.avg).toFixed(1)+'" y2="'+y(st.avg).toFixed(1)+'" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="4 3"/>':'';
 return'<svg class="fx-sp" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-label="Курс за '+days.length+' дн.">'+av+'<polyline fill="none" stroke="currentColor" stroke-width="2" points="'+pts+'"/><circle cx="'+x(v.length-1).toFixed(1)+'" cy="'+y(v[v.length-1]).toFixed(1)+'" r="3.5" fill="currentColor"/></svg>'}
function render(){if(!hasState()||!card.isConnected)return;var s=S(),c=cache(),st=c.rate?level(c):null,h='';
 h+='<div class="card-title"><span class="card-title-text">💱 Курс рубля к донгу</span>'+(s.on&&st?'<span class="fx-chip fx-'+st.level+'">'+CHIP[st.level]+'</span>':'')+'</div>';
 if(!s.on)h+='<div class="rs-note">Выключено. Включите ниже в «Настройки курса».</div>';
 else if(!c.rate)h+='<div class="rs-note">'+(busy?'Загружаю курс…':'Курс пока не загружен'+(lastErr?': '+esc(lastErr):'')+'.')+'</div>';
 else{h+='<div class="fx-main"><b>100 ₽ = '+fnum(c.rate*100,0)+' ₫</b><span>1 ₽ = '+fnum(c.rate,2)+' ₫</span></div>';
  if(st.avg)h+='<div class="rs-st">📊 Среднее за '+st.n+' дн.: '+fnum(st.avg,2)+' ₫ · сейчас <b>'+(st.dev>=0?'+':'')+fnum(st.dev,1)+' %</b></div>';
  h+='<div class="rs-st fx-lv-'+st.level+'">'+LV[st.level]+(st.level==='learning'?' ('+st.n+'/'+NEED+' дн.)':'')+'</div>'+spark(c);
  h+='<div class="fx-calc"><label>₽ <input type="number" id="rsFxRub" min="0" step="100" value="'+s.amount+'"></label><span>=</span><b id="rsFxVnd">'+fnum(s.amount*c.rate,0)+'</b> ₫</div>'
   +'<div class="fx-calc"><label>₫ <input type="number" id="rsFxVndIn" min="0" step="100000" placeholder="сколько нужно донгов"></label><span>=</span><b id="rsFxRubOut">—</b> ₽</div>';
  h+='<div class="rs-note">Данные: '+(c.src==='cloud'?'облако':'интернет')+' · обновлено '+hm(c.ts)+' · курс на '+esc(c.date||'—')+'. Курс рыночный: в обменнике обычно хуже на несколько процентов.</div>'}
 h+='<div class="fx-btns"><button data-a="ref">🔄 Обновить</button>'+(mode()!=='off'&&c.rate?'<button data-a="tg">✈️ Прислать в Telegram</button>':'')+'</div>';
 h+='<details class="fx-set"'+(card.dataset.open?' open':'')+'><summary>Настройки курса</summary>'
  +'<label><input type="checkbox" id="rsFxOn" '+(s.on?'checked':'')+'> Следить за курсом</label>'
  +'<label>Ежедневное сообщение в <input type="time" id="rsFxAt" value="'+esc(s.at)+'"></label>'
  +'<label>Выгодно, если курс выше среднего за 30 дней на <select id="rsFxMg">'+[1,2,3,5].map(function(m){return'<option value="'+m+'"'+(+s.margin===m?' selected':'')+'>'+m+' %</option>'}).join('')+'</select></label>'
  +'<label><input type="checkbox" id="rsFxWarn" '+(s.warn?'checked':'')+'> Предупреждать, когда выгодно (повторы — раз в час, пока не нажму «Увидел»; ночью тихо)</label>'
  +'<div class="rs-note">'+(mode()==='cloud'?'✈️ Telegram: через облако — сообщения придут и при закрытом приложении.':mode()==='direct'?'✈️ Telegram «напрямую»: сообщения идут, пока приложение открыто.':'✈️ Telegram не подключён: предупреждения только плашкой в приложении.')+'</div></details>';
 card.innerHTML=h}
card.addEventListener('toggle',function(e){if(e.target.classList&&e.target.classList.contains('fx-set'))card.dataset.open=e.target.open?'1':''},true);
card.addEventListener('input',function(e){var t=e.target,c=cache();if(!c.rate)return;
 if(t.id==='rsFxRub'){var v=Math.max(0,+t.value||0);S().amount=v||10000;$('rsFxVnd').textContent=fnum(v*c.rate,0);save()}
 else if(t.id==='rsFxVndIn'){var d=Math.max(0,+t.value||0);$('rsFxRubOut').textContent=d?fnum(d/c.rate,0):'—'}});
card.addEventListener('change',function(e){var t=e.target,s=S(),re=false;
 if(t.id==='rsFxOn'){s.on=t.checked;re=true}else if(t.id==='rsFxAt'&&/^\d{1,2}:\d{2}$/.test(t.value)){s.at=t.value;re=true}
 else if(t.id==='rsFxMg'){s.margin=+t.value;re=true}else if(t.id==='rsFxWarn'){s.warn=t.checked;re=true}
 if(re){save();render();pushCfg().then(function(){if(s.on)refresh(true)});maybeAlert()}});
card.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var a=b.dataset.a;
 if(a==='ref'){failAt=0;refresh(true)}
 else if(a==='tg'){var c=cache();if(!c.rate)return;var done=function(){toast('✈️ Отправлено в Telegram')},bad=function(er){toast('⚠ Telegram: '+(er&&er.message||'ошибка'),'#f59e0b')};
  try{if(mode()==='cloud')tg().cloud('/fx/test',{}).then(done,bad);else tg().send(text(c,level(c),false)).then(done,bad)}catch(er){bad(er)}}});
function mount(){if(card.isConnected)return true;
 if(window.RSLayout&&RSLayout.register&&RSLayout.register('rsFxCard',card,'💱 Курс рубля к донгу'))return card.isConnected;
 var h=$('rsResCard');if(h&&h.parentNode){h.insertAdjacentElement('afterend',card);return true}
 if(tries<16)return false;h=$('wsCard');if(h&&h.parentNode){h.insertAdjacentElement('afterend',card);return true}
 var any=document.querySelector('.card');if(any&&any.parentNode){any.parentNode.insertBefore(card,any.nextSibling);return true}return false}
var tries=0;(function boot(){tries++;if(mount()){render();refresh(false)}else if(tries<60)setTimeout(boot,500)})();
setInterval(function(){var a=document.activeElement;if(card.contains(a)&&/INPUT|SELECT/.test(a.tagName))return;refresh(false)},60000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh(false)});
window.rsFx={stats:stats,text:text,refresh:refresh,render:render,cfg:S,cache:cache,pushCfg:pushCfg,level:level};
})();
