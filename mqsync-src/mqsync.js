/* ☁️ Синхронизация утреннего квеста между устройствами (v9.9.38, этап 5).
   Отдельный файл `reality-system-mq.json` в том же приватном Gist, что и основная синхронизация (доступ берём у неё: rsSyncAuth()).
   Слияние по пунктам делает ядро квеста (rsMQ.syncMerge): done необратим, иначе побеждает более поздняя правка, идёт один пункт.
   Отправка — сразу после любого действия с квестом (старт/пауза/продолжение/завершение пункта, правка настроек), приём — каждые 15 с,
   при возвращении во вкладку, фокусе и появлении сети. Устройство «только получать» (ro) не отправляет.
   Часы: таймер хранится абсолютными метками, поэтому расхождение часов устройств смещает отсчёт на ту же величину.
   Разницу меряем по времени сервера в ответе на запись (updated_at) и предупреждаем, если она больше 5 с. */
(function(root){
'use strict';
if(root.rsMQSync) return;
var K='rs_mqsync_v1', FN='reality-system-mq.json', SKEW_WARN=5000;
var busy=false, again=false, timer=0, warned=false;
function devName(){
  var u=(root.navigator&&root.navigator.userAgent)||'', p=(/iPhone|iPod/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'ПК · Windows':/Mac/.test(u)?'Mac':/Linux/.test(u)?'Linux':'устройство');
  return p;
}
var S={}; try{ S=JSON.parse(root.localStorage.getItem(K)||'{}')||{}; }catch(e){ S={}; }
if(!S.dev){ S.dev=Math.random().toString(36).slice(2,10); }
function save(){ try{ root.localStorage.setItem(K,JSON.stringify(S)); }catch(e){} }
function auth(){ try{ return root.rsSyncAuth?root.rsSyncAuth():null; }catch(e){ return null; } }
function ready(){ var a=auth(); return !!(a&&a.token&&a.gist&&root.rsMQ&&root.rsMQ.syncMerge); }
async function gh(path,opt,a){
  var get=!opt||!opt.method||opt.method==='GET';
  var r=await root.fetch('https://api.github.com'+path+(get?'?_='+Date.now():''),Object.assign({cache:'no-store'},opt||{},{headers:{Authorization:'Bearer '+a.token,Accept:'application/vnd.github+json','Content-Type':'application/json'}}));
  if(!r.ok) throw new Error(r.status===401?'токен недействителен (401)':r.status===404?'Gist не найден (404)':r.status===403?'нет доступа или лимит (403)':'HTTP '+r.status);
  return r.json();
}
function noteSkew(t1,t2,g){
  try{
    var srv=Date.parse(g&&g.updated_at); if(!srv||t2-t1>3000) return;
    S.skew=Math.round((t1+t2)/2-(srv+500)); S.skewAt=Date.now();   /* updated_at — с точностью до секунды: +500 мс к середине */
    if(Math.abs(S.skew)>SKEW_WARN&&!warned){ warned=true; try{ root.showToast('⏱ Часы этого устройства расходятся с серверным временем на ~'+Math.round(Math.abs(S.skew)/1000)+' с — таймер квеста на другом устройстве будет сдвинут на эту величину','#f59e0b'); }catch(e){} }
  }catch(e){}
}
async function run(src){
  if(!ready()) return false;
  if(busy){ again=true; return false; }
  busy=true;
  var a=auth();
  try{
    var g=await gh('/gists/'+a.gist,null,a), f=g.files&&g.files[FN], remote=null;
    if(f){ try{ remote=JSON.parse(f.truncated?await (await root.fetch(f.raw_url,{cache:'no-store'})).text():f.content); }catch(e){ remote=null; } }
    var r=root.rsMQ.syncMerge(remote);
    S.rt=(remote&&remote.rev)||0; S.rev=r.rev; S.pushed=false; S.by=(remote&&remote.by)||null;
    if(r.push&&!a.ro){
      var pack=root.rsMQ.syncPack(), files={}; pack.by={id:S.dev,name:devName()}; pack.at=Date.now(); files[FN]={content:JSON.stringify(pack)};
      var t1=Date.now(), res=await gh('/gists/'+a.gist,{method:'PATCH',body:JSON.stringify({files:files})},a), t2=Date.now();
      S.rt=pack.rev; S.rev=pack.rev; S.pushed=true; S.by=pack.by; S.byAt=pack.at; noteSkew(t1,t2,res);
    }
    if(!S.pushed) S.byAt=(remote&&remote.at)||0;
    S.last=Date.now(); S.ok=true; S.err=''; S.ro=!!a.ro; S.src=src||'';
  }catch(e){ S.ok=false; S.err=String(e&&e.message||e); }
  finally{ busy=false; save(); try{ root.dispatchEvent(new root.CustomEvent('rsmqsync',{detail:info()})); }catch(e){} if(again){ again=false; setTimeout(function(){ run('again'); },300); } }
  return !!S.ok;
}
function kick(ms){ clearTimeout(timer); timer=setTimeout(function(){ run('kick'); },ms==null?300:ms); }
function info(){
  var a=auth(), loc=0; try{ loc=root.rsMQ.syncPack().rev; }catch(e){}
  return {on:!!(a&&a.token&&a.gist),ro:!!(a&&a.ro),busy:busy,ok:S.ok!==false,err:S.err||'',last:S.last||0,localRev:loc,cloudRev:S.rt||0,device:devName(),cloudBy:S.by?S.by.name:'',cloudByMe:!!(S.by&&S.by.id===S.dev),cloudAt:S.byAt||0,online:root.navigator.onLine!==false,skew:S.skew==null?null:S.skew,skewBad:S.skew!=null&&Math.abs(S.skew)>SKEW_WARN};
}
root.rsMQSync={run:run,kick:kick,info:info,FN:FN};
if(root.document&&root.addEventListener){
  root.addEventListener('rsmq',function(ev){ var t=ev&&ev.detail&&ev.detail.type; if(t==='sync') return; if(ready()) kick(300); });  /* свои же слияния не отправляем повторно */
  root.setInterval(function(){ if(!root.document.hidden&&ready()) run('interval'); },15000);
  root.document.addEventListener('visibilitychange',function(){ if(!root.document.hidden&&ready()) run('visible'); });
  ['focus','online','pageshow'].forEach(function(e){ root.addEventListener(e,function(){ if(ready()) run(e); }); });
  root.setTimeout(function(){ run('boot'); },3500);
}
})(typeof window!=='undefined'?window:this);
