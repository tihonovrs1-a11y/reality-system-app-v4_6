/* Профили: загрузчик. Идёт ПЕРВЫМ скриптом в <head>, до любого кода приложения.
   Идея: профиль «main» (владелец) работает как раньше, без префиксов, ничего не мигрирует.
   Любой другой профиль получает свой префикс «p:<id>:» на все ключи localStorage и свои базы IndexedDB,
   поэтому данные, синхронизация, Telegram и напоминания у каждого профиля свои.
   Реестр профилей лежит в ключе rs_profiles (общий для устройства, без префикса). */
(function(){
'use strict';
if(window.rsProfile) return;
var LS; try{ LS=window.localStorage; LS.getItem('rs_probe'); }catch(e){ return; }
var REG='rs_profiles', SK='reality_system_3_9_state', IDB=['rs_hist','rs_photos','rs_wg_fx'];
var SP=Storage.prototype, _get=SP.getItem, _set=SP.setItem, _rem=SP.removeItem, _key=SP.key;
function raw(k){ try{ return _get.call(LS,k); }catch(e){ return null; } }
function put(k,v){ try{ _set.call(LS,k,v); return true; }catch(e){ return false; } }
function del(k){ try{ _rem.call(LS,k); }catch(e){} }
function keys(){ var a=[],i,n=LS.length; for(i=0;i<n;i++){ var k=_key.call(LS,i); if(k!=null) a.push(k); } return a; }
function readReg(){
  try{ var o=JSON.parse(raw(REG)||'null');
    if(o&&o.v===1&&Array.isArray(o.list)&&o.list.length){
      if(!o.list.some(function(p){return p.id==='main'})) o.list.unshift({id:'main',name:'',color:'#06b6d4',created:Date.now()});
      if(!o.list.some(function(p){return p.id===o.active})) o.active='main';
      return o;
    }
  }catch(e){}
  return null;
}
var reg=readReg();
if(!reg){
  reg={v:1,active:'main',pending:!raw(SK),list:[{id:'main',name:'',color:'#06b6d4',created:Date.now()}]};
  put(REG,JSON.stringify(reg));
}
var ID=/^[a-z0-9]{1,24}$/.test(reg.active)?reg.active:'main';
var PFX=ID==='main'?'':'p:'+ID+':';
function save(){ put(REG,JSON.stringify(reg)); }
function K(k){ k=String(k); return (PFX&&k!==REG)?PFX+k:k; }
/* «Заморозка» записи: после startBlankHere() приложение ещё живо и при уходе со страницы (beforeunload → rsFlush)
   записало бы свои демо-данные поверх свежего seed. Пока страница не перезагружена, запись в localStorage молча пропускается. */
var frozen=false;
SP.setItem=function(k,v){ if(frozen&&this===LS) return; return (PFX&&this===LS)?_set.call(this,K(k),v):_set.call(this,k,v); };
SP.removeItem=function(k){ if(frozen&&this===LS) return; return (PFX&&this===LS)?_rem.call(this,K(k)):_rem.call(this,k); };
if(PFX){
  SP.getItem=function(k){ return this===LS?_get.call(this,K(k)):_get.call(this,k); };
  try{
    var IF=window.IDBFactory&&IDBFactory.prototype, _open=IF&&IF.open;
    if(_open) IF.open=function(n){ var a=Array.prototype.slice.call(arguments); if(typeof n==='string'&&/^rs_/.test(n)) a[0]=PFX+n; return _open.apply(this,a); };
  }catch(e){}
}
function pad(n){ return (n<10?'0':'')+n; }
function isoToday(){ var d=new Date(); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
/* Чистый старт: только нейтральное. Личные данные автора (сезон, миссии, награды) сюда не попадают. */
function seed(name){
  return {
    profile:{blank:true,name:name||'',title:'Охотник',onboarded:false,created:Date.now()},
    totalXp:0,gold:0,resourcePoints:0,streak:0,chests:0,
    quests:[],quickTasks:[],campaigns:[],rewards:[],claimedRewards:[],trophies:[],chronicle:[],
    attrs:{STR:10,INT:10,CHA:10,PRO:10},
    skills:{'Энергия и тонус':0,'Выносливость':0,'Режим и восстановление':0,'Концентрация':0,'Управление состоянием':0,'Стратегия и фокус':0},
    seasons:[{id:'season_1',name:'Сезон 1',startDate:isoToday(),archived:false,days:[]}],
    activeSeasonId:'season_1',selectedSeasonDay:1
  };
}
function wipe(prefix){
  keys().forEach(function(k){
    if(k===REG) return;
    if(prefix){ if(k.indexOf(prefix)===0) del(k); }
    else if(!/^p:/.test(k)&&/^(rs[_-]|reality)/.test(k)) del(k);
  });
  try{ IDB.forEach(function(n){ indexedDB.deleteDatabase(prefix+n); }); }catch(e){}
}
function uid(){ return 'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,5); }
window.rsProfile={
  id:ID, prefix:PFX, pending:!!reg.pending, isMain:ID==='main',
  list:function(){ var r=readReg()||reg; return r.list.map(function(p){return {id:p.id,name:p.name||'',color:p.color||'#06b6d4',created:p.created||0};}); },
  current:function(){ var p=null; reg.list.forEach(function(x){ if(x.id===ID) p=x; }); return p||reg.list[0]; },
  create:function(name,color){
    var id=uid(); reg.list.push({id:id,name:String(name||'').slice(0,40),color:color||'#ec4899',created:Date.now()});
    reg.active=id; reg.pending=false; save();
    put('p:'+id+':'+SK,JSON.stringify(seed(String(name||'').slice(0,40))));
    return id;
  },
  switchTo:function(id){
    if(!reg.list.some(function(p){return p.id===id})) return false;
    reg.active=id; save(); return true;
  },
  rename:function(id,name,color){
    reg.list.forEach(function(p){ if(p.id===id){ if(name!=null) p.name=String(name).slice(0,40); if(color) p.color=color; } });
    save();
  },
  remove:function(id){
    if(id==='main'||id===ID) return false;
    var n=reg.list.length; reg.list=reg.list.filter(function(p){return p.id!==id});
    if(reg.list.length===n) return false;
    save(); wipe('p:'+id+':'); return true;
  },
  clearPending:function(){ reg.pending=false; save(); window.rsProfile.pending=false; },
  /* первый запуск на новом устройстве: «начать с чистого листа» затирает демо-данные, созданные при старте */
  startBlankHere:function(name){
    wipe(PFX); put(PFX+SK,JSON.stringify(seed(name))); reg.pending=false; save();
    frozen=true;
  },
  seed:seed
};
})();
