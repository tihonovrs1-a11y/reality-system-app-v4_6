/* 🍬 Трекер воздержания от сладкого — движок (этап 4 пакета v9.9.37).
   График А: цикл n = 1, 2, 3 …  —  n дней воздержания, затем 1 день «разрешено».  🚫🍬  🚫🚫🍬  🚫🚫🚫🍬 …
   Потолок Nmax (по умолчанию 14): после цикла n = Nmax график не растёт — «привычка» (воздержание, раз в Nmax+1 дней один день «разрешено»).
   График НЕ хранится списком: он вычисляется «проигрыванием» дней от даты старта с учётом отметок.
   Срыв в день воздержания → блок воздержания начинается заново со следующего дня; номер цикла n не откатывается.
   Не отмеченный день график не ломает: календарь идёт дальше.
   Хранение (ключи rs_* профиль префиксует сам):
     rs_sw_cfg = {v,on,start:'YYYY-MM-DD'|null,nmax,win}      win — сколько дней показывать в календаре (14 или 28)
     rs_sw_log = { 'YYYY-MM-DD': 'held'|'broke'|'ate'|'none' }
        день воздержания: held — «Держусь», broke — «Сорвался»;  день «разрешено»: ate — «Поел(а)», none — «Не стал(а)».
   Отметка: только за сегодня и за 2 дня назад. Будущее и старше 2 дней — нельзя.
   API: window.rsSweet = {cfg,setCfg,log,today,day,plan,status,mark,start,reset,_pure}; событие 'rssweet' на window.
   Награды, серии, щиты и штрафы — sweet-score.js (поверх этого движка). Во вкладку браузера сладкое не выводится. */
(function(root){
'use strict';
if(root.rsSweet) return;
var KC='rs_sw_cfg', KL='rs_sw_log';
var BACK=2;            /* сколько дней назад можно отметить задним числом */
var CAP=20000;         /* защита от бесконечного цикла */
var doc=root.document;
function ls(){ try{ return root.localStorage; }catch(e){ return null; } }
function js(k,d){ try{ var v=JSON.parse(ls().getItem(k)); return v==null?d:v; }catch(e){ return d; } }
function jset(k,v){ try{ ls().setItem(k,JSON.stringify(v)); return true; }catch(e){ return false; } }
function p2(n){ return n<10?'0'+n:''+n; }

/* ---------- даты: считаем в «номерах дней» (UTC), чтобы переход на летнее время ничего не сдвигал ---------- */
function dnum(iso){ var m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(String(iso)); if(!m) return NaN; var t=Date.UTC(+m[1],+m[2]-1,+m[3]); var d=new Date(t);
  if(d.getUTCFullYear()!==+m[1]||d.getUTCMonth()!==+m[2]-1||d.getUTCDate()!==+m[3]) return NaN; return Math.round(t/864e5); }
function isoD(n){ var d=new Date(n*864e5); return d.getUTCFullYear()+'-'+p2(d.getUTCMonth()+1)+'-'+p2(d.getUTCDate()); }
function addDays(iso,k){ var n=dnum(iso); return isNaN(n)?null:isoD(n+k); }
function diffDays(a,b){ return dnum(b)-dnum(a); }
function todayIso(){ var d=new Date(Date.now()); return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }

/* ---------- чистые функции ---------- */
/* настройки наград (этап 5): [по умолчанию, мин, макс] */
var SCD={xpBase:[10,0,200],xpStep:[2,0,50],xpCap:[40,0,500],xpNone:[5,0,100],goldPen:[20,0,1000],shieldEvery:[7,2,60],shieldMax:[2,0,5],freezeDays:[3,0,14],w1:[7,2,30],n1:[2,1,10],w2:[14,2,60],n2:[3,1,20]};
function scClean(x){
  var o={}, k, v; x=x&&typeof x==='object'?x:{};
  for(k in SCD){ v=Math.round(+x[k]); if(!isFinite(v)||x[k]===''||x[k]==null) v=SCD[k][0]; o[k]=Math.min(SCD[k][2],Math.max(SCD[k][1],v)); }
  return o;
}
function cfgClean(c){
  var o={v:1,on:true,start:null,nmax:14,win:14,link:true,appShield:true,sc:null};
  c=c&&typeof c==='object'?c:{};
  o.sc=scClean(c.sc);
  if(c.link===false) o.link=false;
  if(c.appShield===false) o.appShield=false;
  if(c.on===false) o.on=false;
  if(typeof c.start==='string'&&!isNaN(dnum(c.start))) o.start=c.start;
  var n=Math.round(+c.nmax); if(isFinite(n)&&n>=1) o.nmax=Math.min(60,n);
  o.win=+c.win===28?28:14;
  return o;
}
function logClean(l){
  var o={}, k, v; if(!l||typeof l!=='object') return o;
  for(k in l){ v=l[k]; if(!isNaN(dnum(k))&&(v==='held'||v==='broke'||v==='ate'||v==='none')) o[k]=v; }
  return o;
}
/* Проигрываем дни от старта до endIso включительно. Возвращает массив {iso,i,cyc,n,pos,type,mark,eff}.
   type: 'abstain' | 'allowed';  pos: номер дня внутри цикла (1…n — воздержание, n+1 — «разрешено»);
   eff — как отметка влияет на график: abstain → 'held'|'broke'|null ; allowed → 'ate'|'none'|null. */
function walk(cfg,log,endIso){
  var out=[]; if(!cfg||!cfg.start) return out;
  var s=dnum(cfg.start), e=dnum(endIso); if(isNaN(s)||isNaN(e)||e<s) return out;
  if(e-s>CAP) e=s+CAP;
  var nmax=Math.max(1,cfg.nmax|0||14), cyc=1, pos=1, i, iso, n, allowed, raw, eff, d;
  for(i=0;s+i<=e;i++){
    iso=isoD(s+i); n=Math.min(cyc,nmax); allowed=(pos===n+1); raw=log&&log[iso]||null;
    if(allowed){
      eff=raw==='ate'?'ate':(raw==='none'?'none':null);
      d={iso:iso,i:i,cyc:cyc,n:n,pos:pos,type:'allowed',mark:raw,eff:eff};
      cyc++; pos=1;
    }else{
      eff=(raw==='broke'||raw==='ate')?'broke':(raw==='held'?'held':null);
      d={iso:iso,i:i,cyc:cyc,n:n,pos:pos,type:'abstain',mark:raw,eff:eff};
      if(eff==='broke') pos=1; else pos++;
    }
    out.push(d);
  }
  return out;
}
function dayAt(cfg,log,iso){
  if(!cfg||!cfg.start) return null; var a=walk(cfg,log,iso); var d=a[a.length-1];
  return d&&d.iso===iso?d:null;
}
/* Сводка на день todayIso. */
function statusOf(cfg,log,today){
  var st={started:!!(cfg&&cfg.start),today:today};
  if(!st.started) return st;
  if(diffDays(today,cfg.start)>0){ st.before=true; st.daysToStart=diffDays(today,cfg.start); return st; }
  var ahead=Math.max(cfg.win||14,28)+Math.max(cfg.nmax|0,14)+2;
  var days=walk(cfg,log,addDays(today,ahead)), ti=diffDays(cfg.start,today), t=days[ti], k, d;
  st.type=t.type; st.n=t.n; st.pos=t.pos; st.cyc=t.cyc; st.mark=t.mark; st.eff=t.eff;
  st.habit=t.cyc>cfg.nmax; st.dayNo=ti+1;
  st.left=t.type==='abstain'?t.n-t.pos:0;                  /* сколько дней воздержания ещё после сегодняшнего */
  st.nextN=Math.min(t.cyc+1,cfg.nmax);                      /* длина следующего блока воздержания (после «разрешено») */
  if(t.type==='abstain'){
    for(k=ti+1;k<days.length;k++){ if(days[k].type==='allowed'){ st.nextAllowed=days[k].iso; st.daysToAllowed=k-ti; break; } }
  }else{ st.nextAllowed=today; st.daysToAllowed=0; }
  /* не отмеченные вчера/позавчера (в границах старта) — предложить внести задним числом */
  st.pending=[];
  for(k=BACK;k>=1;k--){ if(ti-k>=0){ d=days[ti-k]; if(!d.mark) st.pending.push(d.iso); } }
  st.totals={held:0,broke:0,ate:0,none:0,days:ti+1};
  for(k=0;k<=ti;k++){ d=days[k]; if(d.eff==='held') st.totals.held++; else if(d.eff==='broke') st.totals.broke++; else if(d.eff==='ate') st.totals.ate++; else if(d.eff==='none') st.totals.none++; }
  return st;
}
/* Окно календаря: pastDays дней до сегодня и далее вперёд до общей длины win. */
function windowOf(cfg,log,today,win,pastDays){
  var out=[], st, days, k, ti, from, d;
  if(!cfg||!cfg.start) return out;
  win=win||14; pastDays=pastDays==null?6:pastDays;
  from=addDays(today,-pastDays); days=walk(cfg,log,addDays(from,win-1)); /* walk считает от старта; нужное окно берём срезом */
  var s=dnum(cfg.start);
  for(k=0;k<win;k++){
    var n=dnum(from)+k; var d0=days[n-s];
    out.push(d0?{iso:d0.iso,type:d0.type,n:d0.n,pos:d0.pos,mark:d0.mark,eff:d0.eff,today:d0.iso===today,future:n>dnum(today),editable:n<=dnum(today)&&dnum(today)-n<=BACK}
            :{iso:isoD(n),type:null,today:isoD(n)===today,future:n>dnum(today),editable:false,beforeStart:true});
  }
  return out;
}
/* Допустимая отметка для типа дня. */
function allowedMarks(type){ return type==='allowed'?['ate','none']:['held','broke']; }
/* Проверка и применение отметки. Возвращает {ok,reason?}. m=null — снять отметку. Чистая: log меняется на месте. */
function applyMark(cfg,log,iso,m,today){
  if(!cfg||!cfg.start) return {ok:false,reason:'nostart'};
  if(isNaN(dnum(iso))) return {ok:false,reason:'bad'};
  if(diffDays(today,iso)>0) return {ok:false,reason:'future'};
  if(diffDays(iso,today)>BACK) return {ok:false,reason:'old'};
  if(diffDays(cfg.start,iso)<0) return {ok:false,reason:'before-start'};
  if(m==null){ delete log[iso]; return {ok:true,cleared:true}; }
  var d=dayAt(cfg,log,iso); if(!d) return {ok:false,reason:'bad'};
  if(allowedMarks(d.type).indexOf(m)<0) return {ok:false,reason:'type',type:d.type};
  log[iso]=m; return {ok:true,type:d.type};
}

/* ---------- состояние в localStorage ---------- */
var CFG=null, LOG=null;
function cfg(){ if(!CFG) CFG=cfgClean(js(KC,null)); return CFG; }
function log(){ if(!LOG) LOG=logClean(js(KL,null)); return LOG; }
function emit(what){ try{ var ev=new root.CustomEvent('rssweet',{detail:{what:what}}); root.dispatchEvent(ev); }catch(e){} }
function setCfg(p){ var c=cfg(), k; p=p&&typeof p==='object'?p:{}; var o={}; for(k in c) o[k]=c[k]; for(k in p) o[k]=p[k]; CFG=cfgClean(o); jset(KC,CFG); emit('cfg'); return CFG; }
function status(){ return statusOf(cfg(),log(),todayIso()); }
function plan(days){ return windowOf(cfg(),log(),todayIso(),days||cfg().win,6); }
function day(iso){ return dayAt(cfg(),log(),iso||todayIso()); }
function mark(m,iso){
  iso=iso||todayIso(); var l=log(), prev=l[iso]; var r=applyMark(cfg(),l,iso,m,todayIso());
  if(r.ok){ jset(KL,l); emit('mark'); } else if(prev===undefined) delete l[iso];
  return r;
}
function start(iso){ iso=iso||todayIso(); if(isNaN(dnum(iso))) return {ok:false,reason:'bad'}; if(diffDays(iso,todayIso())<0) return {ok:false,reason:'future'}; setCfg({start:iso}); return {ok:true,start:iso}; }
function reset(){ LOG={}; jset(KL,LOG); setCfg({start:null}); emit('reset'); return true; }

root.rsSweet={cfg:cfg,setCfg:setCfg,log:log,today:todayIso,day:day,plan:plan,status:status,mark:mark,start:start,reset:reset,BACK:BACK,
  SCD:SCD,_pure:{scClean:scClean,dnum:dnum,isoD:isoD,addDays:addDays,diffDays:diffDays,cfgClean:cfgClean,logClean:logClean,walk:walk,dayAt:dayAt,statusOf:statusOf,windowOf:windowOf,applyMark:applyMark,allowedMarks:allowedMarks}};
})(typeof window!=='undefined'?window:this);
