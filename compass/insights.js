/* Компас · insights.js — сшивка модулей (этап 9)
   1) Перекрёстные выводы для «Обзора»: берут данные сразу из нескольких модулей. Каждый вывод молчит, пока данных мало.
   2) Здоровье данных: размер state.compass, проверка битых связей (lessonId, decisionId, ruleId), чистка старых удалённых записей,
      отчёт для диагностики (в том числе для проверки в Safari).
   Ничего не хранит. API: window.CompassInsights { list(), health(), fix(), purge(days), report() } */
(function(){
'use strict';
var D=window.CompassData,B=D.main;
function pl(n,a,b,c){var m=Math.abs(n)%100,k=m%10;return m>10&&m<20?c:k===1?a:k>=2&&k<=4?b:c}
function pc(x){return Math.round(x*100)}
function alive(coll,id){var r=id&&D.get(coll,id);return!!(r&&!r.deleted)}
function ruleAlive(id){var c=D.root().constitution.rules;for(var i=0;i<c.length;i++)if(c[i].id===id)return true;return false}

/* ---------- перекрёстные выводы ---------- */
function list(){
  var out=[],t=D.iso(),CD=window.CompassDecisions,root=D.root();
  function add(icon,text,go){out.push({icon:icon,text:text,go:go||''})}

  /* решения «хуже» без урока */
  if(CD){
    var worse=CD.list().filter(function(r){return r.outcome&&r.outcome.result==='worse'&&!alive('lessons',r.lessonId)});
    if(worse.length)add('⚖️→🧱','Решений, которые вышли хуже ожидаемого, без записанного урока: '+worse.length+'. Один урок в строку превращает ошибку в правило.','decisions');
  }
  /* уроки, не ставшие правилами */
  var ls=D.list('lessons'),noRule=ls.filter(function(l){return l.rule&&!(l.ruleId&&ruleAlive(l.ruleId))});
  if(noRule.length>=3)add('🧱→📜','Уроков, которые ещё не стали правилами Конституции: '+noRule.length+'. Правило всплывает в минуту слабости, урок — только в Банке.','lessons');
  /* помогали ли уроки */
  var helped=ls.reduce(function(s,l){return s+(+l.helped||0)},0),shown=ls.reduce(function(s,l){return s+(+l.shown||0)},0);
  if(helped>0)add('🧱','Уроки уже помогли '+helped+' '+pl(helped,'раз','раза','раз')+' (всплывали '+shown+').','lessons');
  /* калибровка по областям: самая большая ошибка уверенности */
  if(CD){
    var cal=CD.calibration();
    if(cal&&cal.enough){
      var NM={money:'в деньгах',work:'в работе',people:'в людях',other:'в прочем'},a=cal.areas.filter(function(x){return x.n>=3}).sort(function(x,y){return Math.abs(y.gap)-Math.abs(x.gap)})[0];
      if(a&&Math.abs(a.gap)>=0.15)add('⚖️',(a.gap>0?'Ты переоцениваешь себя ':'Ты недооцениваешь себя ')+(NM[a.k]||'в прочем')+': заявлял в среднем '+pc(a.conf)+'%, сбылось '+pc(a.rate)+'% (решений: '+a.n+').','decisions');
    }
  }
  /* импульсные покупки и настроение */
  var sp=D.list('spends').filter(function(r){return r.decision==='bought'&&r.impulse}),withMood=[],low=0;
  sp.forEach(function(r){var ck=B.checkin(r.date);if(ck&&ck.mood){withMood.push(r);if(ck.mood<=2)low++}});
  var ckAll=B.state().checkins||{},days=Object.keys(ckAll).filter(function(k){return ckAll[k]&&ckAll[k].mood}),lowDays=days.filter(function(k){return ckAll[k].mood<=2}).length;
  if(withMood.length>=4&&days.length>=14){
    var share=low/withMood.length,base=lowDays/days.length;
    if(low>=2&&share>=Math.max(0.3,base*2))add('⏳🙂','Импульсивные покупки чаще в плохие дни: '+low+' из '+withMood.length+' — в дни с настроением 1–2, а таких дней всего '+pc(base)+'%. Плохой день — повод поставить покупку на паузу.','price');
  }
  /* покупки против подходов за 30 дней (по снимку ставки каждой траты) */
  if(D.settings().hourRate>0){
    var from=D.addDays(t,-29),cnt=0,bs=0,done=0;
    D.list('spends').forEach(function(r){
      if(r.decision!=='bought'||r.date<from||r.date>t)return;
      var rate=+r.rate||D.settings().hourRate,sm=+r.setMin||D.setMinutes();
      if(rate>0&&sm>0&&+r.amount>0){cnt++;bs+=(+r.amount)/(rate*sm/60)}});
    B.range(30).forEach(function(x){done+=x.n});
    if(cnt>=2&&done>0&&bs>=1)add('⏳','За 30 дней покупки стоили около '+Math.round(bs)+' '+pl(Math.round(bs),'подход','подхода','подходов')+' по ставке; сделано подходов за это время: '+done+'.','price');
  }
  /* неделя к неделе: подходы и настроение */
  var w1=B.range(7),w0=B.range(7,D.addDays(t,-7)),s1=0,s0=0,m1=[],m0=[];
  w1.forEach(function(x){s1+=x.n;var c=B.checkin(x.d);if(c&&c.mood)m1.push(+c.mood)});
  w0.forEach(function(x){s0+=x.n;var c=B.checkin(x.d);if(c&&c.mood)m0.push(+c.mood)});
  if(s0>=8){
    var d=Math.round((s1-s0)/s0*100);
    if(Math.abs(d)>=25){
      var tail=(m1.length>=3&&m0.length>=3)?(function(){var a1=m1.reduce(function(a,b){return a+b},0)/m1.length,a0=m0.reduce(function(a,b){return a+b},0)/m0.length;return Math.abs(a1-a0)>=0.5?' Настроение '+(a1>a0?'выше':'ниже')+' ('+a1.toFixed(1)+' против '+a0.toFixed(1)+').':''})():'';
      add('📈','За последние 7 дней подходов '+(d>0?'на '+d+'% больше':'на '+(-d)+'% меньше')+', чем неделей раньше ('+s1+' против '+s0+').'+tail,'recap');
    }
  }
  /* люди */
  var CPe=window.CompassPeople;
  if(CPe){
    var pp=D.list('people'),noTalk=pp.filter(function(p){return !(p.talks&&p.talks.length)&&!p.lastContact}).length;
    if(pp.length>=3&&noTalk>=Math.ceil(pp.length/2))add('🫂','У половины людей в списке нет ни даты контакта, ни записей разговоров: напоминания для них работать не будут.','people');
  }
  /* пустая опора */
  var cc=root.constitution,items=cc.principles.length+cc.redlines.length+cc.rules.length+cc.bestSelf.length;
  if(CD&&CD.list().length>=5&&items===0)add('📜','Ты записал(а) уже '+CD.list().length+' решений, а Конституция пуста: нет опоры, с которой их можно сверять.','constitution');
  if(cc.principles.length&&!cc.redlines.length)add('📜','Принципы есть, красных линий нет. Красная линия — то, что ты не делаешь ни при каких условиях; она работает в «минуту слабости».','constitution');
  return out;
}

/* ---------- здоровье данных ---------- */
function bytes(o){try{return JSON.stringify(o).length}catch(e){return 0}}
function health(){
  var root=D.root(),st=B.state(),h={compassBytes:bytes(root),stateBytes:bytes(st),parts:{},deleted:0,deletedOld:0,broken:[],counts:{}};
  ['settings','constitution','recap'].forEach(function(k){h.parts[k]=bytes(root[k])});
  D.COLL.forEach(function(k){h.parts[k]=bytes(root[k]);h.counts[k]=root[k].filter(function(r){return!r.deleted}).length;
    root[k].forEach(function(r){if(r.deleted){h.deleted++;if(r.u&&Date.now()-r.u>90*864e5)h.deletedOld++}})});
  h.share=h.stateBytes?h.compassBytes/h.stateBytes:0;
  h.level=h.compassBytes>1500000?'big':h.compassBytes>600000?'mid':'ok';
  /* битые связи */
  D.list('decisions').forEach(function(r){if(r.lessonId&&!alive('lessons',r.lessonId))h.broken.push({coll:'decisions',id:r.id,field:'lessonId',what:'решение «'+(r.title||'').slice(0,30)+'» ссылается на удалённый урок'})});
  D.list('spends').forEach(function(r){
    if(r.lessonId&&!alive('lessons',r.lessonId))h.broken.push({coll:'spends',id:r.id,field:'lessonId',what:'трата «'+(r.title||'').slice(0,30)+'» ссылается на удалённый урок'});
    if(r.decisionId&&!alive('decisions',r.decisionId))h.broken.push({coll:'spends',id:r.id,field:'decisionId',what:'трата «'+(r.title||'').slice(0,30)+'» ссылается на удалённое решение'})});
  D.list('lessons').forEach(function(l){
    if(l.ruleId&&!ruleAlive(l.ruleId))h.broken.push({coll:'lessons',id:l.id,field:'ruleId',what:'урок «'+(l.mistake||'').slice(0,30)+'» ссылается на удалённое правило'});
    var s=l.source;if(s&&s.type==='decision'&&s.id&&!alive('decisions',s.id))h.broken.push({coll:'lessons',id:l.id,field:'source',what:'урок «'+(l.mistake||'').slice(0,30)+'» ссылается на удалённое решение'})});
  return h;
}
function fix(){
  var h=health(),n=0;
  h.broken.forEach(function(b){var r=D.get(b.coll,b.id);if(!r)return;
    if(b.field==='source')r.source={type:'manual',id:''};else r[b.field]='';
    r.u=Date.now();n++});
  if(n)D.commit();
  return n;
}
/* жёсткая чистка записей, удалённых давно. Осторожно: устройство, не открывавшее приложение дольше этого срока, вернёт такую запись при синхронизации */
function purge(days){
  days=days||90;var cut=Date.now()-days*864e5,n=0,root=D.root();
  D.COLL.forEach(function(k){var a=root[k],b=a.filter(function(r){return!(r.deleted&&r.u&&r.u<cut)});n+=a.length-b.length;root[k]=b});
  if(n)D.commit();
  return n;
}
function kb(n){return n>=1048576?(n/1048576).toFixed(1)+' МБ':Math.round(n/1024)+' КБ'}
function report(){
  var h=health(),L=['Компас · отчёт диагностики','Время: '+new Date().toISOString(),'Режим: '+D.mode,'Браузер: '+navigator.userAgent,
    'Размер state.compass: '+kb(h.compassBytes)+' из '+kb(h.stateBytes)+' ('+pc(h.share)+'%)'];
  Object.keys(h.parts).forEach(function(k){L.push('  '+k+': '+kb(h.parts[k])+(h.counts[k]!==undefined?' ('+h.counts[k]+' зап.)':''))});
  L.push('Удалённых записей: '+h.deleted+' (старше 90 дней: '+h.deletedOld+')','Битых связей: '+h.broken.length);
  h.broken.slice(0,10).forEach(function(b){L.push('  • '+b.what)});
  try{var t0=performance.now(),R=window.CompassRecap;if(R){R.build('year',D.iso().slice(0,4));L.push('Расчёт «Жизни за год»: '+Math.round(performance.now()-t0)+' мс')}}catch(e){L.push('Расчёт года: ошибка '+e.message)}
  var days=0;try{days=Object.keys((B.state().work||{}).log||{}).length}catch(e){}
  L.push('Дней с подходами в основном приложении: '+days);
  L.push('Ширина экрана: '+innerWidth+'×'+innerHeight+', плотность '+(window.devicePixelRatio||1));
  L.push('Service worker: '+(('serviceWorker' in navigator)?(navigator.serviceWorker.controller?'активен':'нет контроллера'):'не поддерживается'));
  return L.join('\n');
}
window.CompassInsights={list:list,health:health,fix:fix,purge:purge,report:report,kb:kb};
})();
