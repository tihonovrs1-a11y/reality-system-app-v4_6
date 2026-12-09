/* Нейро · link.js — связка с миссиями, проектами и подходами приложения.
   Читает state.quests (группа = проект, подзадачи), work.log (подходы с привязкой к миссии) и completedToday.
   Тип нагрузки миссии определяется автоматически по названию/группе/атрибуту; ручные правки лежат в state.neuro.types
   ({m:{идМиссии:тип}, g:{группа:тип}}). Без DOM. */
(function(root){
'use strict';
var L={};
L.TYPES=[
 {id:'deep',   e:'🎯',n:'Глубокая работа',    builds:'фокус',       d:'Сложная задача без отвлечений: тексты, сценарии, монтаж, разработка, аналитика.'},
 {id:'learn',  e:'🧩',n:'Новое и обучение',   builds:'обучаемость', d:'Осваиваете новый навык, инструмент, тему.'},
 {id:'people', e:'🎤',n:'Люди и публичность', builds:'уверенность', d:'Эфиры, звонки, выступления, голос и подача.'},
 {id:'routine',e:'📋',n:'Рутина',             builds:'—',           d:'Администрирование, учёт, оплаты, почта. Много рутины утомляет.'},
 {id:'rest',   e:'🌿',n:'Восстановление',     builds:'энергия',     d:'Зарядка, дыхание, прогулка, ритуалы, отдых.'}
];
L.T={};L.TYPES.forEach(function(t){L.T[t.id]=t});
var KW={
 people:['эфир','звонок','созвон','встреч','переговор','питч','выступлен','общени','голос','дикци','харизм','подкаст','интервью','нетворк','презентац','благотвор'],
 routine:['админ','почт','оплат','счёт','счет','отчёт','отчет','таблиц','уборк','перенос','заполн','рутин','документ','бухгалт','налог','разобрать входящ','инбокс'],
 rest:['зарядк','душ','дыхан','медитац','сон ','прогулк','трениров','спорт','растяжк','ритуал','бафф','отдых','массаж','стакан воды','размять'],
 learn:['учить','изуч','курс','урок','язык','навык','книг','тренинг','обуч','конспект','лекци','освоить','прочитать'],
 deep:['сценар','текст','драматург','написа','аналит','исследов','стратег','код','разработ','монтаж','съёмк','съемк','озвучк','видео','ролик','reels','идея','идеи','структур','план','маркетинг','воронк','контент','дизайн','черновик','публикац','запис']
};
function has(s,list){for(var i=0;i<list.length;i++)if(s.indexOf(list[i])>=0)return true;return false}
L.guess=function(q){
  var nm=((q.name||'')+' '+(q.hook||'')+' '+(q.skill||'')).toLowerCase()+' ',gr=(q.group||'').toLowerCase();
  var nh=((q.name||'')+' '+(q.hook||'')).toLowerCase();
  if(has(nh,KW.people))return 'people';
  if(has(nm,KW.routine))return 'routine';
  if(gr.indexOf('ритуал')>=0||gr.indexOf('бафф')>=0||has(nm,KW.rest))return 'rest';
  if(has(nm,KW.learn))return 'learn';
  if(has(nm,KW.deep)||has(gr,KW.deep))return 'deep';
  var a=q.attr;return a==='STR'?'rest':a==='CHA'?'people':a==='INT'?'learn':a==='PRO'?'deep':'routine';
};
L.typeOf=function(q,types){
  types=types||{};var m=types.m||{},g=types.g||{};
  return m[q.id]||g[q.group]||L.guess(q);
};
L.isManual=function(q,types){types=types||{};return !!((types.m&&types.m[q.id])||(types.g&&types.g[q.group]))};

function pad(n){return String(n).padStart(2,'0')}
L.iso=function(d){d=d||new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
L.addDays=function(s,n){var a=s.split('-').map(Number);return L.iso(new Date(a[0],a[1]-1,a[2]+n))};
L.projName=function(g){return String(g||'Без проекта').replace(/^(миссия\s+(дня|недели)|миссия)\s*:\s*/i,'').trim()||String(g)};
L.projKind=function(g){var m=/^миссия\s+(дня|недели)/i.exec(g||'');return m?m[1].toLowerCase():''};

/* запись подхода → миссия (по task.q, либо по q-имени) */
function questOfEntry(e,qs){
  if(!e)return null;var id=e.task&&e.task.q!==undefined&&e.task.q!==''?e.task.q:null;
  if(id!=null){for(var i=0;i<qs.length;i++)if(String(qs[i].id)===String(id))return qs[i]}
  if(e.q){var m=qs.filter(function(q){return q.name===e.q});if(m.length===1)return m[0]}
  return null;
}
L.questOfEntry=questOfEntry;

/* минуты за день по типам; none — подходы без привязки к миссии */
L.dayFocus=function(st,d,types){
  var qs=st.quests||[],log=(st.work&&st.work.log&&st.work.log[d])||[],r={types:{},none:0,total:0,sets:0,byProj:{}};
  L.TYPES.forEach(function(t){r.types[t.id]=0});
  log.forEach(function(e){
    var m=+e.min||0;if(!m)return;r.total+=m;r.sets++;
    var q=questOfEntry(e,qs);
    if(!q){r.none+=m;return}
    var t=L.typeOf(q,types);r.types[t]+=m;
    r.byProj[q.group]=(r.byProj[q.group]||0)+m;
  });
  return r;
};
/* авто-значения факторов модели из подходов дня: глубокая работа = deep + без привязки; новое = learn */
L.autoFactors=function(st,d,types){
  var f=L.dayFocus(st,d,types);
  return{focus:f.types.deep+f.none,learn:f.types.learn,total:f.total};
};

/* проекты = группы миссий */
function isDoneQ(q,st){
  var subs=q.subtasks||[];
  if(subs.length&&subs.every(function(s){return s.done}))return true;
  return (st.completedToday||[]).indexOf(q.id)>=0;
}
L.isDone=isDoneQ;
L.projects=function(st,types,today){
  today=today||L.iso();
  var qs=st.quests||[],map={},order=[];
  qs.forEach(function(q){
    var g=q.group||'Без проекта';
    if(!map[g]){map[g]={g:g,name:L.projName(g),kind:L.projKind(g),quests:[],min7:0,min14:0,minPrev7:0,days7:0,daysPrev7:0,perDay:[],last:''};order.push(g)}
    map[g].quests.push(q);
  });
  var log=(st.work&&st.work.log)||{};
  for(var i=0;i<14;i++){
    var d=L.addDays(today,-i),ent=log[d]||[],pm={};
    ent.forEach(function(e){var q=questOfEntry(e,qs);if(!q)return;var m=+e.min||0;pm[q.group||'Без проекта']=(pm[q.group||'Без проекта']||0)+m});
    order.forEach(function(g){
      var p=map[g],m=pm[g]||0;
      if(i<7){p.min7+=m;if(m>0)p.days7++;p.perDay[6-i]=m;if(m>0&&!p.last)p.last=d}
      else{p.minPrev7+=m;if(m>0)p.daysPrev7++}
      p.min14+=m;
    });
  }
  return order.map(function(g){
    var p=map[g],sub=0,sd=0,open=[],qd=0;
    p.quests.forEach(function(q){
      var s=q.subtasks||[];
      if(s.length){s.forEach(function(x){sub++;if(x.done)sd++;else open.push({q:q,s:x})})}
      else{sub++;if(isDoneQ(q,st))sd++;else open.push({q:q,s:null})}
      if(isDoneQ(q,st))qd++;
    });
    p.stepsAll=sub;p.stepsDone=sd;p.open=open;p.questsDone=qd;
    p.progress=sub?sd/sub:0;
    var cnt={};p.quests.forEach(function(q){var t=L.typeOf(q,types);cnt[t]=(cnt[t]||0)+1});
    var bt='deep',bc=-1;Object.keys(cnt).forEach(function(t){if(cnt[t]>bc){bc=cnt[t];bt=t}});
    p.type=bt;
    p.slip=p.daysPrev7>=3&&p.days7<=p.daysPrev7-2;      /* регулярность просела */
    p.regular=p.days7>=4;
    return p;
  });
};

/* фокус недели: проект с живым импульсом, незакрытой работой и просевшей регулярностью; рутина и ритуалы не берутся */
L.pickFocus=function(projs){
  var cand=projs.filter(function(p){return p.type!=='rest'&&p.type!=='routine'&&p.open.length>0});
  if(!cand.length)return null;
  var mx=Math.max.apply(null,cand.map(function(p){return p.min14}).concat([1]));
  var best=null,bs=-1;
  cand.forEach(function(p){
    var s=.4*(p.min14/mx)+.5*(p.slip?1:0)+.3*(p.stepsAll?(1-p.progress):0)+(p.days7>0?.1:0);
    p.score=s;if(s>bs){bs=s;best=p}
  });
  return best;
};
L.reason=function(p){
  if(!p)return'';
  if(p.slip)return'регулярность просела: на этой неделе работа была в '+p.days7+' из 7 дней, на прошлой — в '+p.daysPrev7+'; при этом проект не закрыт ('+p.stepsDone+' из '+p.stepsAll+' шагов)';
  if(p.min14>0&&p.days7>=4)return'вы уже работаете над ним регулярно ('+p.days7+' дн. из 7), осталось '+(p.stepsAll-p.stepsDone)+' шагов из '+p.stepsAll;
  if(p.min14>0)return'за 14 дней в него ушло '+p.min14+' мин, осталось '+(p.stepsAll-p.stepsDone)+' шагов из '+p.stepsAll;
  return'самый незакрытый проект: осталось '+(p.stepsAll-p.stepsDone)+' шагов из '+p.stepsAll+', подходов по нему пока не было';
};
root.NeuroLink=L;
if(typeof module!=='undefined')module.exports=L;
})(typeof window!=='undefined'?window:globalThis);
