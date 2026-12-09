/* Нейро · model.js — чистая модель (без DOM): факторы, дневной баланс «рост/разрушение»,
   5-летний симулятор (Монте-Карло, помесячно) и оптимизатор плана.
   ВАЖНО: это эвристическая модель на основе общих научных тенденций (сон, аэробная нагрузка, обучение,
   стресс, алкоголь и т.д.), а не медицинский прибор. Нейрогенез у взрослых (гиппокамп) — предмет споров,
   поэтому «индекс пластичности» — условные единицы, а не число нейронов. */
(function(root){
'use strict';
var M={};

/* ───────── факторы ─────────
   k '+' строит, '-' разрушает; w — вес (эвристика силы доказательств), ideal/full — доза «насыщения»,
   time — считается во время на развитие, eff — «цена усилия» привычки (для модели выгорания) */
M.F=[
 {id:'sleep',  k:'+',n:'Сон',                    e:'😴',u:'ч',  min:3,max:11, step:.25,def:6.5,ideal:8,  w:1.0,time:0,eff:.70,tip:'Ночью идёт консолидация памяти и «уборка» мозга. 7–9 ч и ровный режим — самый сильный рычаг.'},
 {id:'cardio', k:'+',n:'Аэробная нагрузка',      e:'🏃',u:'мин',min:0,max:120,step:5, def:10, ideal:40, w:.9, time:1,eff:.60,tip:'Бег, быстрая ходьба, вело: поднимает BDNF — белок, поддерживающий пластичность.'},
 {id:'focus',  k:'+',n:'Глубокая работа',        e:'🎯',u:'мин',min:0,max:480,step:15,def:120,ideal:180,w:.7, time:1,eff:.80,tip:'Сложная задача на грани возможностей без отвлечений. Берётся из подходов приложения.'},
 {id:'learn',  k:'+',n:'Новое и трудное',        e:'🧩',u:'мин',min:0,max:180,step:5, def:15, ideal:45, w:.6, time:1,eff:.60,tip:'Новый навык, язык, инструмент, маршрут. Новизна + усилие = сильнейший сигнал «перестройся».'},
 {id:'med',    k:'+',n:'Медитация / тишина',     e:'🧘',u:'мин',min:0,max:60, step:1, def:0,  ideal:15, w:.4, time:1,eff:.40,tip:'Снижает реактивность на стресс, тренирует внимание.'},
 {id:'social', k:'+',n:'Живое общение',          e:'🫂',u:'мин',min:0,max:240,step:5, def:30, ideal:60, w:.4, time:1,eff:.30,tip:'Глубокие разговоры лицом к лицу; одиночество — фактор риска для мозга.'},
 {id:'outdoor',k:'+',n:'Улица и дневной свет',   e:'🌤',u:'мин',min:0,max:180,step:5, def:20, ideal:40, w:.3, time:1,eff:.30,tip:'Дневной свет держит циркадный ритм, прогулка — мягкая аэробика.'},
 {id:'alc',    k:'-',n:'Алкоголь',               e:'🍷',u:'порц',min:0,max:10,step:.5,def:1,  full:5,   w:.8, eff:.50,tip:'Нарушает сон и подавляет гиппокамп даже в «умеренных» дозах.'},
 {id:'doom',   k:'-',n:'Скролл / шорты / лента', e:'📱',u:'мин',min:0,max:480,step:10,def:120,full:240, w:.6, eff:.70,tip:'Фрагментирует внимание, дробит фокус, вытесняет сон и обучение.'},
 {id:'junk',   k:'-',n:'Сладкое / фастфуд',      e:'🍔',u:'раз',min:0,max:6, step:.5,def:2,  full:4,   w:.4, eff:.40,tip:'Скачки сахара и воспаление ухудшают энергию и память.'},
 {id:'stress', k:'-',n:'Хронический стресс',     e:'⚡',u:'/5', min:0,max:5, step:.5,def:3,  full:5,   w:.9, eff:0,  tip:'Кортизол сжимает гиппокамп и отключает префронтальную кору. Управляется косвенно: сон, движение, тишина.'},
 {id:'nic',    k:'-',n:'Никотин / вейп',         e:'🚬',u:'раз',min:0,max:30,step:1, def:0,  full:15,  w:.5, eff:.60,tip:'Сужает сосуды, ухудшает сон и внимание.'}
];
M.byId={};M.F.forEach(function(f){M.byId[f.id]=f});
M.POS=M.F.filter(function(f){return f.k==='+'});
M.NEG=M.F.filter(function(f){return f.k==='-'});
var WP=0,WN=0;M.POS.forEach(function(f){WP+=f.w});M.NEG.forEach(function(f){WN+=f.w});
function clamp(x,a,b){return x<a?a:x>b?b:x}
M.clamp=clamp;

/* отклик одного фактора: польза c∈[0,1] для «+», вред h∈[0,1] для «−» */
M.c=function(f,x){
  if(f.id==='sleep'){return x<=8?Math.exp(-Math.pow((8-x)/2,2)):Math.exp(-Math.pow((x-8)/2.5,2))}
  return 1-Math.exp(-1.9*Math.max(0,x)/f.ideal);
};
M.h=function(f,x){return Math.min(1,Math.pow(Math.max(0,x)/f.full,1.25))};

/* один день: x — {id:значение}. Возвращает рост G, разрушение E, баланс B и вклад каждого фактора в очках */
M.day=function(x){
  var sc=0,i,f,v,pts={},hs={},sw=0;
  for(i=0;i<M.POS.length;i++){f=M.POS[i];v=x[f.id];if(v==null)v=f.def;sc+=f.w*M.c(f,v)}
  var G=Math.min(100,100*sc/WP/.88);
  var sh=0;
  for(i=0;i<M.NEG.length;i++){f=M.NEG[i];v=x[f.id];if(v==null)v=f.def;hs[f.id]=f.w*M.h(f,v);sh+=hs[f.id]}
  var E=100*(1-Math.exp(-1.7*sh/WN));
  for(i=0;i<M.POS.length;i++){f=M.POS[i];v=x[f.id];if(v==null)v=f.def;pts[f.id]=sc>0?G*f.w*M.c(f,v)/sc:0}
  for(i=0;i<M.NEG.length;i++){f=M.NEG[i];pts[f.id]=sh>0?-E*hs[f.id]/sh:0}
  return{G:G,E:E,B:G-E,idx:clamp(50+(G-E)/2,0,100),pts:pts};
};
/* потенциал: сколько очков можно выиграть, если довести фактор до идеала / убрать */
M.gap=function(x){
  var base=M.day(x),out=[];
  M.F.forEach(function(f){
    var y={};for(var k in x)y[k]=x[k];
    y[f.id]=f.k==='+'?(f.id==='sleep'?8:f.ideal):0;
    out.push({id:f.id,gain:M.day(y).B-base.B});
  });
  out.sort(function(a,b){return b.gain-a.gain});return out;
};

/* ───────── генератор случайных ───────── */
M.rng=function(seed){var a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};

/* ───────── 5-летняя симуляция ─────────
   plan:{target:{id:доза}, order:[id…], gap:месяцев между стартами, ramp:месяцев на вход}
   base: текущие привычки {id:значение}. shocks: заранее сгенерированные жизненные события (общие для всех планов). */
M.HOR=60;
M.makeShocks=function(n,seed){
  var r=M.rng(seed),S=[];
  for(var s=0;s<n;s++){var a=[];for(var t=0;t<M.HOR+3;t++){a.push(r()<.09?(.3+.7*r()):0)}S.push({sh:a,rb:r()})}
  return S;
};
var CTRL=['sleep','cardio','focus','learn','med','social','outdoor','alc','doom','junk','nic'];
M.CTRL=CTRL;
var CAP=1.7,A0=.92;
function span(f){return f.k==='+'?(f.id==='sleep'?2:f.ideal):f.full}

M.sim=function(plan,base,sh,detail){
  var T=M.HOR,order=plan.order||[],gap=plan.gap==null?1:plan.gap,ramp=Math.max(.3,plan.ramp==null?1.5:plan.ramp);
  var start={},i,id;
  for(i=0;i<CTRL.length;i++){id=CTRL[i];var oi=order.indexOf(id);start[id]=oi<0?0:oi*gap}
  var P=50,foc=50,mem=50,res=50,ene=50,H=0,Bs=0,burnLeft=0,burns=0,lowA=0,shockStress=0,shockLeft=0,cumF=0,cumC=0;
  var out=detail?[]:null,sum1=0,sumAll=0,last12=0,fin=null,dose={},ctrlChange=[];
  /* нормированные изменения для расчёта нагрузки */
  var delta={};
  for(i=0;i<CTRL.length;i++){id=CTRL[i];var f=M.byId[id],tg=plan.target[id];delta[id]=tg==null?0:Math.abs(tg-base[id])/span(f)}
  for(var t=0;t<T;t++){
    var ev=sh.sh[t];
    if(ev>0){shockLeft=1+Math.floor(sh.rb*2);shockStress=1.4*ev}
    var shockA=shockLeft>0?(.5*(ev>0?ev:.5)):0;
    if(shockLeft>0)shockLeft--;else shockStress=0;
    /* нагрузка этого месяца */
    var load=0,tsum=0;
    for(i=0;i<CTRL.length;i++){id=CTRL[i];var ff=M.byId[id],p=clamp((t-start[id])/ramp,0,1);
      if(ff.time){var tv=plan.target[id]==null?base[id]:base[id]+(plan.target[id]-base[id])*p;tsum+=tv}
      var auto=clamp((t-start[id]-ramp)/6,0,1);
      load+=ff.eff*delta[id]*p*(1-.45*auto)}
    if(plan.budget)load+=Math.max(0,(tsum-plan.budget)/plan.budget)*2.5;
    var over=Math.max(0,load-CAP)/CAP;
    if(burnLeft>0){burnLeft--}
    else{Bs=Math.max(-1,Bs+(over>0?over*1.6:-.35));if(Bs>1.2){burnLeft=2;burns++;Bs=-.8}}
    var pen=.55*over+(burnLeft>0?.55:0)+shockA;
    var Aadh=clamp(A0-pen,.05,1);
    for(i=0;i<CTRL.length;i++){id=CTRL[i];var f3=M.byId[id],tg2=plan.target[id];
      if(tg2==null){dose[id]=base[id];continue}
      var p2=clamp((t-start[id])/ramp,0,1);
      dose[id]=base[id]+(tg2-base[id])*p2*Aadh;
    }
    var st0=base.stress*(1-.15*M.c(M.byId.med,dose.med)-.15*M.c(M.byId.cardio,dose.cardio)-.10*M.c(M.byId.sleep,dose.sleep));
    dose.stress=clamp(st0+shockStress,0,5);
    var d=M.day(dose);
    var cs=M.c(M.byId.sleep,dose.sleep),cc=M.c(M.byId.cardio,dose.cardio),cf=M.c(M.byId.focus,dose.focus),cl=M.c(M.byId.learn,dose.learn),
        cm=M.c(M.byId.med,dose.med),co=M.c(M.byId.social,dose.social),cu=M.c(M.byId.outdoor,dose.outdoor),
        hd=M.h(M.byId.doom,dose.doom),ha=M.h(M.byId.alc,dose.alc),hj=M.h(M.byId.junk,dose.junk),hs=M.h(M.byId.stress,dose.stress),hn=M.h(M.byId.nic,dose.nic);
    P+=(d.idx-P)*.30;
    var fT=100*(.30*cs+.20*cm+.15*cc+.10*cf+.15*(1-hd)+.10*(1-hs))-14*ha-6*hn;
    var mT=.40*P+.60*100*(.28*cs+.22*cc+.22*cl+.14*cf+.14*co)-12*ha-10*hs-6*hj;
    var rT=100*(.25*cs+.20*cm+.20*cc+.15*co+.10*cu+.10*(1-hs))-10*ha-8*hj+10*(1-hs)*0;
    var eT=100*(.30*cs+.25*cc+.15*cu+.10*(1-hj)+.10*(1-ha)+.10*(1-hn))-6*hs;
    foc+=(clamp(fT,0,100)-foc)*.22;mem+=(clamp(mT,0,100)-mem)*.20;res+=(clamp(rT,0,100)-res)*.22;ene+=(clamp(eT,0,100)-ene)*.28;
    var effH=(dose.focus+.5*dose.learn)/60*30.4*(.6+.8*P/100);
    H+=effH;cumF+=dose.focus/60*30.4;cumC+=dose.cardio/60*30.4;
    var mas=100*(1-Math.exp(-H/3800));
    var tot=.22*foc+.20*mem+.20*res+.18*ene+.20*mas;
    sumAll+=tot;if(t>=T-12)last12+=tot;
    if(detail)out.push({P:P,foc:foc,mem:mem,res:res,ene:ene,mas:mas,tot:tot,H:H});
    if(t===T-1)fin={P:P,foc:foc,mem:mem,res:res,ene:ene,mas:mas,tot:tot,H:H,cumF:cumF,cumC:cumC};
  }
  var J=.6*last12/12+.4*sumAll/T;
  return{J:J,fin:fin,burns:burns,series:out};
};
/* ансамбль по общим случайностям; возвращает статистику */
M.ensemble=function(plan,base,shocks,detail){
  var n=shocks.length,Js=[],fins=[],burn=0,ser=null,i;
  if(detail){ser=[];for(i=0;i<M.HOR;i++)ser.push([])}
  for(i=0;i<n;i++){var r=M.sim(plan,base,shocks[i],detail);Js.push(r.J);fins.push(r.fin);if(r.burns>0)burn++;
    if(detail)for(var t=0;t<M.HOR;t++)ser[t].push(r.series[t].tot)}
  function q(a,p){var b=a.slice().sort(function(x,y){return x-y});return b[Math.min(b.length-1,Math.floor(p*(b.length-1)+.5))]}
  function mean(a){var s=0;a.forEach(function(v){s+=v});return s/a.length}
  var dims={};['P','foc','mem','res','ene','mas','tot','H','cumF','cumC'].forEach(function(k){var a=fins.map(function(f){return f[k]});dims[k]={m:mean(a),p10:q(a,.1),p50:q(a,.5),p90:q(a,.9)}});
  var bands=null;
  if(detail){bands=ser.map(function(a){return{p10:q(a,.1),p50:q(a,.5),p90:q(a,.9)}})}
  return{J:mean(Js),Jp10:q(Js,.1),Jp90:q(Js,.9),burnP:burn/n,dims:dims,bands:bands};
};

/* ───────── готовые стратегии для сравнения ───────── */
M.idealOf=function(f){return f.k==='+'?(f.id==='sleep'?8:f.ideal):0};
function allIdeal(base,only){
  var t={};CTRL.forEach(function(id){if(only&&only.indexOf(id)<0)return;var f=M.byId[id],v=M.idealOf(f);
    /* не уменьшаем то, что уже лучше идеала */
    if(f.k==='+'&&base[id]>v&&id!=='sleep')v=base[id];t[id]=v});return t}
M.fit=function(target,base,budget){
  var ids=CTRL.filter(function(id){return M.byId[id].time}),u=0,inc=0;
  ids.forEach(function(id){var v=target[id]==null?base[id]:target[id];u+=v;inc+=Math.max(0,v-base[id])});
  var b0=0;ids.forEach(function(id){b0+=base[id]});
  if(u<=budget||inc<=0)return target;
  var k=Math.max(0,(budget-b0)/inc),t={};
  for(var id in target){t[id]=target[id]}
  ids.forEach(function(id){if(target[id]!=null&&target[id]>base[id])t[id]=base[id]+(target[id]-base[id])*k});
  return t};
M.strategies=function(base,budget){
  budget=budget||240;
  var seqOrder=['sleep','cardio','doom','focus','learn','med','alc','social','outdoor','junk','nic'];
  return[
   {id:'asis',  name:'Как сейчас',                 desc:'Всё остаётся как есть. Жизнь продолжает приносить стресс и случайности.',plan:{budget:budget,target:{},order:[],gap:0,ramp:1}},
   {id:'burst', name:'Рывок: всё и сразу',         desc:'С понедельника все привычки на идеал. Высокая нагрузка → риск выгорания и отката.',plan:{budget:budget,target:allIdeal(base),order:[],gap:0,ramp:.5}},
   {id:'work',  name:'Только дисциплина работы',   desc:'Растят только глубокую работу до 3–4 часов; остальное не трогают.',plan:{budget:budget,target:{focus:Math.max(base.focus,200)},order:['focus'],gap:0,ramp:1.5}},
   {id:'found', name:'Фундамент: сон + движение',  desc:'Три самые сильные привычки: сон, аэробика, тишина.',plan:{budget:budget,target:allIdeal(base,['sleep','cardio','med']),order:['sleep','cardio','med'],gap:1.5,ramp:1.5}},
   {id:'seq',   name:'По одной привычке (простое правило)',desc:'Идеальные дозы, вводятся по одной раз в 2 месяца в «здравом» порядке.',plan:{budget:budget,target:allIdeal(base),order:seqOrder,gap:2,ramp:1.5}}
  ];
};

/* ───────── оптимизатор: отжиг по дозам, порядку и темпу ───────── */
M.optimizer=function(base,cfg){
  cfg=cfg||{};
  var budget=cfg.budget||240,NS=cfg.searchN||64,shocks=M.makeShocks(NS,777);
  var timeIds=CTRL.filter(function(id){return M.byId[id].time});
  function used(t){var s=0;timeIds.forEach(function(id){s+=(t[id]==null?base[id]:t[id])});return s}
  function cost(plan){return M.ensemble(plan,base,shocks,false).J}
  /* 1) чувствительность: что даёт каждый фактор отдельно (при мягком вводе) */
  var lev=[];
  CTRL.forEach(function(id){
    var f=M.byId[id],t={};t[id]=f.k==='+'?(id==='sleep'?8:Math.max(f.ideal,base[id])):0;
    var J0=M.ensemble({budget:budget,target:{},order:[],gap:0,ramp:1},base,shocks,false).J;
    var J1=M.ensemble({budget:budget,target:t,order:[id],gap:0,ramp:2},base,shocks,false).J;
    lev.push({id:id,gain:J1-J0,eff:Math.max(.2,f.eff)*Math.max(.15,Math.abs(t[id]-base[id])/span(f)),dt:f.time?Math.max(0,t[id]-base[id]):0});
  });
  lev.forEach(function(l){l.roi=l.gain/(l.eff+.05)});
  lev.sort(function(a,b){return b.roi-a.roi});
  /* 2) жадное начало: берём по убыванию «польза/усилие», пока влезаем во время */
  var cur={budget:budget,target:{},order:[],gap:1.5,ramp:1.5};
  lev.forEach(function(l){
    if(l.gain<=.05)return;var f=M.byId[l.id],v=f.k==='+'?(l.id==='sleep'?8:Math.max(f.ideal,base[l.id])):0;
    var t2={};for(var k in cur.target)t2[k]=cur.target[k];t2[l.id]=v;
    if(f.time&&used(t2)>budget)return;
    cur.target=t2;cur.order.push(l.id);
  });
  var curJ=cost(cur),best=JSON.parse(JSON.stringify(cur)),bestJ=curJ,it=0,rng=M.rng(4242),TOT=cfg.iters||420,log=[];
  var gaps=[0,.5,1,1.5,2,2.5,3],ramps=[.5,1,1.5,2,3];
  function mutate(p){
    var q=JSON.parse(JSON.stringify(p)),r=rng(),ids=CTRL;
    if(r<.50){ /* поменять дозу */
      var id=ids[Math.floor(rng()*ids.length)],f=M.byId[id],cv=q.target[id]==null?base[id]:q.target[id];
      var st=f.step*(1+Math.floor(rng()*4))*(rng()<.5?-1:1);var nv=clamp(cv+st,f.min,f.max);
      if(f.k==='-'&&nv>base[id])nv=base[id]; /* вредное не увеличиваем */
      if(id==='sleep')nv=clamp(nv,6,9);
      q.target[id]=nv;if(q.order.indexOf(id)<0)q.order.push(id);
    }else if(r<.70){ /* вернуть фактор «как есть» */
      var ks=Object.keys(q.target);if(ks.length){var k2=ks[Math.floor(rng()*ks.length)];delete q.target[k2];q.order=q.order.filter(function(x){return x!==k2})}
    }else if(r<.88){ /* переставить порядок */
      if(q.order.length>1){var a=Math.floor(rng()*q.order.length),b=Math.floor(rng()*q.order.length),tmp=q.order[a];q.order[a]=q.order[b];q.order[b]=tmp}
    }else if(r<.95){q.gap=gaps[Math.floor(rng()*gaps.length)]}
    else q.ramp=ramps[Math.floor(rng()*ramps.length)];
    return q}
  var api={
    lev:lev,total:TOT,
    step:function(n){
      for(var k=0;k<n&&it<TOT;k++,it++){
        var T=1.6*(1-it/TOT)+.02,q=mutate(cur);
        if(used(q.target)>budget)continue;
        var J=cost(q);
        if(J>curJ||rng()<Math.exp((J-curJ)/T)){cur=q;curJ=J;if(J>bestJ){bestJ=J;best=JSON.parse(JSON.stringify(q))}}
        if(it%20===0)log.push(bestJ);
      }
      return{it:it,total:TOT,bestJ:bestJ,done:it>=TOT};
    },
    result:function(){
      /* чистим: убираем изменения без пользы, округляем */
      var fin=JSON.parse(JSON.stringify(best));
      var finalShocks=M.makeShocks(cfg.finalN||600,99);
      
      var cj=M.ensemble(fin,base,finalShocks,false).J;
      Object.keys(fin.target).forEach(function(id){
        var t2=JSON.parse(JSON.stringify(fin));delete t2.target[id];t2.order=t2.order.filter(function(x){return x!==id});
        var j2=M.ensemble(t2,base,finalShocks,false).J;
        if(j2>=cj-.05){fin=t2;cj=j2}
      });
      return{plan:fin,log:log,lev:lev,shocksN:finalShocks.length,used:used(fin.target),budget:budget};
    }
  };
  return api;
};
/* состояние «сейчас»: те же привычки без случайных событий, месяц 24 */
M.now=function(base,budget){var z={sh:[],rb:0};for(var i=0;i<M.HOR+3;i++)z.sh.push(0);
  var r=M.sim({budget:budget||240,target:{},order:[],gap:0,ramp:1},base,z,true);return r.series[23]};
root.NeuroModel=M;
if(typeof module!=='undefined')module.exports=M;
})(typeof window!=='undefined'?window:globalThis);
