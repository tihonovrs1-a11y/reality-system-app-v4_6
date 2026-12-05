/* Компас · data.js — слой данных и мост к Reality System (этап 2)
   Все модули читают и пишут ТОЛЬКО через window.CompassData.
   Режимы:
   • embedded  — Компас открыт слоем внутри Reality System: работаем с живым parent.rsCompass.state() и parent.rsCompass.persist();
                 данные лежат в state.compass, синхронизация/история/экспорт основного приложения работают сами.
   • standalone — открыт compass/index.html напрямую: читаем снимок из localStorage, правки пишем в «почтовый ящик»
                 rs_compass_inbox; при следующем открытии внутри Reality System они сливаются в state.compass (по id и метке u). */
(function(){
'use strict';
var KEY='reality_system_3_9_state', INBOX='rs_compass_inbox', V=1;
var COLL=['decisions','lessons','spends','people'];
var THEME_VARS=['--bg-main','--bg-card','--bg-card-hover','--border-glow','--accent-blue','--accent-cyan','--accent-purple','--accent-gold','--accent-green','--accent-red','--text-main','--text-muted','--font-main'];
var host=null;
try{var P=window.parent;if(P&&P!==window&&P.rsCompass&&typeof P.rsCompass.state==='function')host=P.rsCompass}catch(e){host=null}
var D=window.CompassData={mode:host?'embedded':'standalone',V:V,COLL:COLL};
var listeners=[],snapshot=null;

/* ---------- утилиты ---------- */
function p2(n){return String(n).padStart(2,'0')}
D.iso=function(d){d=d||new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
D.uid=function(p){return (p||'c')+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)};
D.esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
D.addDays=function(iso,n){var p=iso.split('-').map(Number),d=new Date(p[0],p[1]-1,p[2]+n);return D.iso(d)};
D.on=function(fn){listeners.push(fn)};
function emit(type){listeners.slice().forEach(function(fn){try{fn(type)}catch(e){console.warn('Compass listener',e)}})}

/* ---------- схема данных compass (v1) ---------- */
function defaults(){return{v:V,
  settings:{_u:0,hourRate:0,currency:'₽',setMinutes:0,tgReminders:true},
  constitution:{_u:0,principles:[],redlines:[],rules:[],bestSelf:[],reviewedAt:'',nextReview:'',reviewDays:30,history:[]},
  decisions:[],lessons:[],spends:[],people:[],recap:{generated:{}}}}
function norm(c){
  var d=defaults();c.v=V;
  ['settings','constitution'].forEach(function(k){
    if(!c[k]||typeof c[k]!=='object')c[k]=d[k];
    Object.keys(d[k]).forEach(function(f){if(c[k][f]===undefined)c[k][f]=d[k][f]});
  });
  ['principles','redlines','rules','bestSelf','history'].forEach(function(f){if(!Array.isArray(c.constitution[f]))c.constitution[f]=[]});
  COLL.forEach(function(k){if(!Array.isArray(c[k]))c[k]=[]});
  if(!c.recap||typeof c.recap!=='object')c.recap=d.recap;
  if(!c.recap.generated||typeof c.recap.generated!=='object')c.recap.generated={};
  return c;
}
/* слияние двух версий: разделы с _u — побеждает более новый; записи — по id и метке u */
function merge(a,b){
  a=norm(a||defaults());b=norm(b||defaults());
  ['settings','constitution'].forEach(function(k){if((b[k]._u||0)>(a[k]._u||0))a[k]=b[k]});
  COLL.forEach(function(k){var m={};a[k].concat(b[k]).forEach(function(r){var o=m[r.id];if(!o||(r.u||0)>(o.u||0))m[r.id]=r});a[k]=Object.keys(m).map(function(id){return m[id]})});
  var g=a.recap.generated,bg=b.recap.generated;
  Object.keys(bg).forEach(function(k){if(!g[k]||(bg[k].u||0)>(g[k].u||0))g[k]=bg[k]});
  return a;
}
D.merge=merge;

/* ---------- доступ к основному состоянию ---------- */
function loadSnapshot(){
  try{snapshot=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){snapshot={}}
  if(!snapshot||typeof snapshot!=='object')snapshot={};
  try{var ib=JSON.parse(localStorage.getItem(INBOX)||'null');if(ib&&ib.compass)snapshot.compass=merge(snapshot.compass||defaults(),ib.compass)}catch(e){}
}
function mainState(){
  if(host){try{return host.state()||{}}catch(e){return{}}}
  if(!snapshot)loadSnapshot();
  return snapshot;
}
D.reload=function(){if(!host){loadSnapshot();emit('main')}};
D.root=function(){var s=mainState();if(!s.compass||typeof s.compass!=='object')s.compass=defaults();return norm(s.compass)};

/* ---------- запись ---------- */
function commit(){
  D.rev=(D.rev||0)+1;
  if(host){try{host.persist()}catch(e){console.warn('Compass persist',e)}}
  else{try{localStorage.setItem(INBOX,JSON.stringify({t:Date.now(),compass:D.root()}))}catch(e){console.warn('Compass inbox',e)}}
  emit('local');
}
D.commit=commit;
/* раздел-объект (settings, constitution) */
D.setSection=function(name,patch){var s=D.root()[name];Object.keys(patch).forEach(function(k){s[k]=patch[k]});s._u=Date.now();commit();return s};
/* записи-коллекции */
D.list=function(coll,withDeleted){return D.root()[coll].filter(function(r){return withDeleted||!r.deleted})};
D.get=function(coll,id){var a=D.root()[coll];for(var i=0;i<a.length;i++)if(a[i].id===id)return a[i];return null};
D.add=function(coll,rec){var now=Date.now();rec=rec||{};rec.id=rec.id||D.uid(coll.charAt(0));rec.created=rec.created||D.iso();rec.u=now;D.root()[coll].push(rec);commit();return rec};
D.update=function(coll,id,patch){var r=D.get(coll,id);if(!r)return null;Object.keys(patch).forEach(function(k){r[k]=patch[k]});r.u=Date.now();commit();return r};
D.remove=function(coll,id){var r=D.get(coll,id);if(!r)return;r.deleted=true;r.u=Date.now();commit()};

/* ---------- мост: чтение данных Reality System (только чтение) ---------- */
var B=D.main={};
B.state=mainState;
B.work=function(){var w=mainState().work||{};return{len:w.len||15,brk:w.brk||5,target:w.target||4,start:(w.rh&&w.rh.start)||'09:00',end:(w.rh&&w.rh.end)||'19:00'}};
B.setsOn=function(d){var w=mainState().work,a=w&&w.log&&w.log[d];return Array.isArray(a)?a:[]};
B.minutesOn=function(d){return B.setsOn(d).reduce(function(s,x){return s+(+x.min||0)},0)};
/* последние N дней, заканчивая сегодняшним: [{d,n,min}] от старых к новым */
B.range=function(days,end){end=end||D.iso();var out=[];for(var i=days-1;i>=0;i--){var d=D.addDays(end,-i);out.push({d:d,n:B.setsOn(d).length,min:B.minutesOn(d)})}return out};
B.stats=function(days){var r=B.range(days),best={d:'',n:0},sets=0,min=0,act=0;r.forEach(function(x){sets+=x.n;min+=x.min;if(x.n)act++;if(x.n>best.n)best=x});return{days:days,sets:sets,min:min,active:act,best:best}};
/* ---------- время по задачам (читает work.log; задача записи: поле task, иначе старое q по названию миссии) ---------- */
B.quests=function(){var q=mainState().quests;return Array.isArray(q)?q:[]};
B.taskOf=function(e){
  if(!e)return null;if(e.task)return e.task;
  if(e.q){var m=B.quests().filter(function(q){return q.name===e.q});return m.length===1?{q:m[0].id,qn:m[0].name}:{q:'',qn:e.q}}
  return null};
B.timeByTask=function(from,to){
  var w=mainState().work,log=(w&&w.log)||{},qs=B.quests(),mp={},total=0,none=0,sets=0;
  function qOf(id){for(var i=0;i<qs.length;i++)if(String(qs[i].id)===String(id))return qs[i];return null}
  Object.keys(log).forEach(function(k){
    if((from&&k<from)||(to&&k>to))return;
    (Array.isArray(log[k])?log[k]:[]).forEach(function(e){
      var m=+e.min||0;total+=m;sets++;var t=B.taskOf(e);if(!t){none+=m;return}
      var q=qOf(t.q),key=(t.q!==undefined&&t.q!=='')?'q:'+t.q:'n:'+(t.qn||''),r=mp[key]=mp[key]||{name:(q?q.name:t.qn)||'—',min:0,sets:0,subs:{}};
      r.min+=m;r.sets++;
      if(t.s!==undefined&&t.s!==''){var st=null;if(q)(q.subtasks||[]).forEach(function(x){if(String(x.id)===String(t.s))st=x});
        var sn=st?st.title:(t.sn||'');
        if(sn){var sk=String(t.s),x=r.subs[sk]=r.subs[sk]||{name:sn,min:0,sets:0};x.min+=m;x.sets++}}
    })});
  function by(a,b){return b.min-a.min||b.sets-a.sets}
  var list=Object.keys(mp).map(function(k){var r=mp[k];return{name:r.name,min:r.min,sets:r.sets,subs:Object.keys(r.subs).map(function(s){return r.subs[s]}).sort(by)}}).sort(by);
  return{total:total,sets:sets,none:none,list:list}};
B.timeByTaskDays=function(days,end){end=end||D.iso();return B.timeByTask(D.addDays(end,-(days-1)),end)};
B.checkin=function(d){var c=mainState().checkins;return(c&&c[d])||null};
B.lastCheckin=function(){var c=mainState().checkins||{},k=Object.keys(c).sort();return k.length?{d:k[k.length-1],v:c[k[k.length-1]]}:null};
B.goals=function(){var g=mainState().goals;return Array.isArray(g)?g:[]};
B.activeGoals=function(){return B.goals().filter(function(g){return !g.status||g.status==='active'})};
B.streak=function(){return mainState().streak||0};
B.xp=function(){return mainState().totalXp||0};
B.level=function(){return Math.floor(B.xp()/500)+1};
B.xpOn=function(d){var h=mainState().xpHistory;return(h&&h[d])||0};
B.notesCount=function(){var s=mainState();return((s.notes&&Array.isArray(s.notes.items))?s.notes.items.length:0)+(Array.isArray(s.zenNotes)?s.zenNotes.length:0)};

/* ---------- настройки и расчёты, общие для модулей ---------- */
D.settings=function(){var s=D.root().settings;return{hourRate:+s.hourRate||0,currency:s.currency||'₽',setMinutes:+s.setMinutes||0,tgReminders:s.tgReminders!==false}};
D.setMinutes=function(){var s=D.settings();return s.setMinutes>0?s.setMinutes:B.work().len};
D.setPrice=function(){return D.settings().hourRate*D.setMinutes()/60};
D.fmtMoney=function(n){var s=D.settings();return Math.round(n).toLocaleString('ru-RU')+' '+s.currency};
D.fmtHours=function(min){var h=Math.floor(min/60),m=Math.round(min%60);return h?h+' ч'+(m?' '+m+' мин':''):m+' мин'};

/* ---------- тема основного приложения ---------- */
D.syncTheme=function(){
  if(!host)return;
  try{var cs=window.parent.getComputedStyle(window.parent.document.documentElement),r=document.documentElement.style;
    THEME_VARS.forEach(function(v){var x=cs.getPropertyValue(v);if(x&&x.trim())r.setProperty(v,x.trim())})}catch(e){}
};

/* ---------- запуск ---------- */
D.init=function(){
  if(host){
    /* подхватываем правки, сделанные в автономном режиме */
    try{var raw=localStorage.getItem(INBOX);
      if(raw){var ib=JSON.parse(raw);if(ib&&ib.compass){var s=mainState();s.compass=merge(s.compass||defaults(),ib.compass);localStorage.removeItem(INBOX);commit()}}}catch(e){console.warn('Compass inbox merge',e)}
    D.syncTheme();
    var last=mainState().updatedAt;
    setInterval(function(){D.syncTheme();var u=mainState().updatedAt;if(u!==last){last=u;emit('main')}},3000);
  }else{
    loadSnapshot();
    addEventListener('storage',function(e){if(e.key===KEY||e.key===INBOX)D.reload()});
  }
  D.root();
};
})();
