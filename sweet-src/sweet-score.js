/* 🍬 Награды трекера воздержания (этап 5 пакета v9.9.37): серия воздержания, щиты, штрафы, заморозка начислений
   и выплата в экономику приложения (XP, золото, сундуки, «Щит чит-дня»).
   Правила (числа настраиваются в карточке, дефолты — cfg.sc):
   • день воздержания «Держусь»: серия +1; XP = min(xpCap, xpBase + xpStep·(серия−1)); золото приходит само через applyDelta;
   • день «можно» + «Не стал(а)»: +xpNone XP, серию не трогает; «Поел(а)» — нейтрально;
   • каждые shieldEvery дней серии: +1 свой щит (не больше shieldMax) и +1 «Щит чит-дня» приложения (если appShield; запас приложения не выше 2);
   • вехи серии 3/7/14/30/60/100: один раз за всё время +1 сундук;
   • «Сорвался»: есть щит → щит тратится, серия цела; нет щита → серия 0 и золото −goldPen (не ниже 0). XP не отбирается;
   • частые срывы (≥n1 за w1 дней или ≥n2 за w2 дней, считая и спасённые щитом) → заморозка на freezeDays дней: серия растёт, но XP, щиты и вехи не начисляются;
   • не отмеченный день серию не меняет и не ломает.
   Серию дней приложения (state.streak) и XP дня (getTodayXp) модуль не трогает.
   Выплата идемпотентна: журнал выплат лежит в state.swAward (едет вместе с золотом и XP при экспорте/синхронизации) и хранит выплаченное за каждый день;
   при правке отметки задним числом платится только разница (доплата или откат). Сброс трекера журнал стирает без отката: заработанное остаётся.
   Выключатель cfg.link: выкл — выплаты стоят, прежнее не отбирается; при включении недоплаченное догоняется. */
(function(root){
'use strict';
var S=root.rsSweet; if(!S||S.score) return;
var P=S._pure;
var MILE=[3,7,14,30,60,100];
var ZERO={xp:0,gold:0,chests:0,cheat:0};
var APP_SHIELD_MAX=2;

function score(cfg,log,today){
  var res={days:{},streak:0,best:0,shields:0,freezeUntil:null,frozenNow:false,breaks:0,saved:0,held:0,frozenDays:0,reached:{},
    totals:{xp:0,gold:0,chests:0,cheat:0},nextShieldIn:null,nextMile:null};
  if(!cfg||!cfg.start||P.diffDays(today,cfg.start)>0) return res;
  var sc=P.scClean(cfg.sc), days=P.walk(cfg,log,today), ti=days.length-1;
  var streak=0,best=0,shields=0,frozenTo=-1,brk=[],i,d,a,frozen,k,cnt;
  for(i=0;i<days.length;i++){
    d=days[i]; a={xp:0,gold:0,chests:0,cheat:0,tag:null}; frozen=i<=frozenTo;
    if(d.type==='abstain'&&d.eff==='held'){
      streak++; res.held++; if(streak>best) best=streak;
      if(frozen){ a.tag='frozen'; res.frozenDays++; }
      else{
        a.xp=Math.min(sc.xpCap,sc.xpBase+sc.xpStep*(streak-1)); a.tag='held';
        if(streak%sc.shieldEvery===0){ if(shields<sc.shieldMax){ shields++; a.tag='shield'; } if(cfg.appShield!==false) a.cheat=1; }
        if(MILE.indexOf(streak)>=0&&!res.reached[streak]){ res.reached[streak]=d.iso; a.chests=1; a.tag=a.tag==='shield'?'shield':'mile'; }
      }
    }else if(d.type==='abstain'&&d.eff==='broke'){
      res.breaks++; brk.push(i);
      if(shields>0){ shields--; res.saved++; a.tag='saved'; }
      else{ streak=0; a.gold=-sc.goldPen; a.tag='broke'; }
      cnt=0; for(k=0;k<brk.length;k++) if(i-brk[k]<sc.w1) cnt++;
      var c2=0; for(k=0;k<brk.length;k++) if(i-brk[k]<sc.w2) c2++;
      if(sc.freezeDays>0&&(cnt>=sc.n1||c2>=sc.n2)){ frozenTo=Math.max(frozenTo,i+sc.freezeDays); a.freeze=true; }
    }else if(d.type==='allowed'&&d.eff==='none'){
      if(frozen){ a.tag='frozen'; } else if(sc.xpNone>0){ a.xp=sc.xpNone; a.tag='none'; }
    }
    if(a.xp||a.gold||a.chests||a.cheat||a.tag){ res.days[d.iso]=a; }
    res.totals.xp+=a.xp; res.totals.gold+=a.gold; res.totals.chests+=a.chests; res.totals.cheat+=a.cheat;
  }
  res.streak=streak; res.best=best; res.shields=shields;
  res.frozenNow=frozenTo>=ti;
  res.freezeUntil=frozenTo>=ti?days[ti]&&P.addDays(days[ti].iso,frozenTo-ti):null;
  res.nextShieldIn=sc.shieldEvery-(streak%sc.shieldEvery);
  for(k=0;k<MILE.length;k++) if(MILE[k]>streak&&!res.reached[MILE[k]]){ res.nextMile=MILE[k]; break; }
  return res;
}
/* Что нужно выплатить, чтобы журнал выплат совпал с расчётом: массив {iso,xp,gold,chests,cheat} (разница). Чистая. */
function diffAwards(want,had){
  var out=[], keys={}, k, w, h, d;
  for(k in want) keys[k]=1; for(k in had) keys[k]=1;
  for(k in keys){
    w=want[k]||ZERO; h=had[k]||ZERO;
    d={iso:k,xp:(w.xp||0)-(h.xp||0),gold:(w.gold||0)-(h.gold||0),chests:(w.chests||0)-(h.chests||0),cheat:(w.cheat||0)-(h.cheat||0)};
    if(d.xp||d.gold||d.chests||d.cheat) out.push(d);
  }
  return out.sort(function(x,y){ return x.iso<y.iso?-1:1; });
}
function getEnv(){
  if(S._env) return S._env;
  try{
    if(typeof state!=='undefined'&&state&&typeof applyDelta==='function')
      return {state:state,applyDelta:applyDelta,getLevel:typeof getLevel==='function'?getLevel:null,checkLevelUp:typeof checkLevelUp==='function'?checkLevelUp:null,
        save:function(){ try{ if(typeof persistAll==='function') persistAll(); else if(typeof saveState==='function') saveState(); }catch(e){} },
        refresh:function(){ try{ if(typeof refreshAll==='function') refreshAll(); }catch(e){} }};
  }catch(e){}
  return null;
}
function emit(what,detail){ try{ var ev=new root.CustomEvent('rssweet',{detail:{what:what,sum:detail}}); root.dispatchEvent(ev); }catch(e){} }
var busy=false;
function pay(){
  var env=getEnv(), cfg=S.cfg();
  if(!env||!env.state) return {ok:false,reason:'noenv'};
  if(!cfg.on||!cfg.link||!cfg.start) return {ok:false,reason:'off'};
  if(busy) return {ok:false,reason:'busy'};
  busy=true;
  try{
    var st=env.state, r=score(cfg,S.log(),S.today()), L=st.swAward;
    if(!L||typeof L!=='object') L=st.swAward={};
    var dl=diffAwards(r.days,L), sum={xp:0,gold:0,chests:0,cheat:0}, i, d, lvl, cur, w;
    for(i=0;i<dl.length;i++){
      d=dl[i];
      if(d.xp){ lvl=env.getLevel?env.getLevel():null; try{ env.applyDelta('STR','Воздержание',d.xp); }catch(e){} if(d.xp>0&&env.checkLevelUp&&lvl!=null){ try{ env.checkLevelUp(lvl); }catch(e){} } }
      if(d.gold) st.gold=Math.max(0,(+st.gold||0)+d.gold);
      if(d.chests) st.chests=Math.max(0,(+st.chests||0)+d.chests);
      if(d.cheat){ cur=+st.cheatDays||0; st.cheatDays=d.cheat>0?Math.min(cur+d.cheat,Math.max(cur,APP_SHIELD_MAX)):Math.max(0,cur+d.cheat); }
      sum.xp+=d.xp; sum.gold+=d.gold; sum.chests+=d.chests; sum.cheat+=d.cheat;
      w=r.days[d.iso]; if(w&&(w.xp||w.gold||w.chests||w.cheat)) L[d.iso]={xp:w.xp,gold:w.gold,chests:w.chests,cheat:w.cheat}; else delete L[d.iso];
    }
    if(dl.length){ if(env.save) env.save(); if(env.refresh) env.refresh(); }
    busy=false;
    if(dl.length) emit('pay',sum);
    return {ok:true,paid:dl.length,sum:sum};
  }catch(e){ busy=false; return {ok:false,reason:'error',error:String(e)}; }
}
/* Сброс трекера: журнал выплат стирается, награды остаются. */
function clearLedger(){ var env=getEnv(); if(env&&env.state){ env.state.swAward={}; if(env.save) env.save(); } }
function view(){ return score(S.cfg(),S.log(),S.today()); }
function paidTotals(){
  var env=getEnv(), L=env&&env.state&&env.state.swAward||{}, t={xp:0,gold:0,chests:0,cheat:0}, k;
  for(k in L){ t.xp+=L[k].xp||0; t.gold+=L[k].gold||0; t.chests+=L[k].chests||0; t.cheat+=L[k].cheat||0; }
  return t;
}
S.score=view; S.pay=pay; S.paidTotals=paidTotals; S.clearLedger=clearLedger; S.MILE=MILE;
S._pure.score=score; S._pure.diffAwards=diffAwards;
/* автовыплата: при любой отметке/настройке, при загрузке и при смене суток */
try{
  root.addEventListener('rssweet',function(e){
    var w=e&&e.detail&&e.detail.what;
    if(w==='pay') return;
    if(w==='reset'){ clearLedger(); return; }
    pay();
  });
  var tries=0; (function boot(){ if(getEnv()){ pay(); } else if(tries++<40) root.setTimeout(boot,500); })();
  var last=S.today(); root.setInterval(function(){ var t=S.today(); if(t!==last){ last=t; pay(); } },30000);
}catch(e){}
})(typeof window!=='undefined'?window:this);
