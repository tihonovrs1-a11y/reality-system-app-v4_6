/* Компас · match.js — поиск «похожих ситуаций» (этап 5). Без зависимостей: грузится и в Компасе, и в основном приложении (для бейджа).
   Без нейросетей: нормализация, обрезка русских окончаний, ключевые слова урока + теги + пересечение с текстом.
   Источники текста (только чтение): стикеры notes.items, виджеты-заметки zenNotes, активные цели goals, записи дневника дней сезона.
   Чтобы не раздражать: урок не всплывает чаще раза в COOLDOWN_H часов; при первом запуске все текущие записи считаются «уже виденными». */
(function(){
'use strict';
var COOLDOWN_H=12,SEEN_KEY='rs_compass_seen',MIN_TEXT=8,SETTLE_MS=60000;
var M=window.CompassMatch={COOLDOWN_H:COOLDOWN_H};

/* ---------- нормализация ---------- */
var STOP={};('очень просто потом когда чтобы этого этот эта эти если тогда есть было были быть надо можно нужно себя свой свои который которая хочу хочет буду будет сегодня сейчас опять снова тоже всех всего после перед между через только такой такая также этом этой этих всё вообще почему потому можешь могу должен нужна нужны один одна одно мне меня тебя него нее них нами вами ними как что для при про над под без или либо уже еще ещё там тут здесь где куда откуда').split(' ').forEach(function(w){STOP[w]=1});
var END=('ование ование ность ости ость ения ение ении ению ением ами ями ого его ому ему ыми ими ать ять ить еть уть ует ают яют ешь ишь ете ите ают ется ится ются ятся ться тся ает яет ают ает ала али ало ила или ило ает ая яя ое ее ые ие ый ий ой ей ом ем ам ям ах ях ов ев ую юю ым им ет ит ут ют ат ят ся сь а я о е у ю ы и ь й').split(' ').filter(function(x,i,a){return a.indexOf(x)===i}).sort(function(a,b){return b.length-a.length});
function stem(w){
  if(/^[a-z0-9]+$/.test(w))return w.length>5?w.slice(0,5):w;
  for(var pass=0;pass<2;pass++){
    var cut=false;
    for(var i=0;i<END.length;i++){var e=END[i];if(w.length-e.length>=4&&w.slice(-e.length)===e){w=w.slice(0,-e.length);cut=true;break}}
    if(!cut)break;
  }
  return w.length>6?w.slice(0,6):w;
}
function stems(text){
  var out={},list=[];
  String(text==null?'':text).toLowerCase().replace(/ё/g,'е').split(/[^a-zа-я0-9]+/).forEach(function(w){
    if(w.length<4||STOP[w])return;var s=stem(w);if(s.length>=3&&!out[s]){out[s]=1;list.push(s)}
  });
  return list;
}
M.stems=stems;
/* основы совпадают, если равны или одна — начало другой (от 4 букв): «кред» ~ «кредит» */
function same(x,y){if(x===y)return true;var m=Math.min(x.length,y.length);return m>=4&&(x.indexOf(y)===0||y.indexOf(x)===0)}
function overlap(a,b){var n=0;a.forEach(function(x){for(var i=0;i<b.length;i++)if(same(x,b[i])){n++;break}});return n}
function hash(s){s=String(s);var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return(h>>>0).toString(36)+s.length}
M.hash=hash;

/* ---------- урок → наборы основ ---------- */
function prep(L){
  var kw=stems((L.keywords||[]).join(' ')+' '+(L.tags||[]).join(' '));
  var ctx=stems((L.situation||'')+' '+(L.mistake||'')+' '+(L.rule||'')).filter(function(x){return kw.indexOf(x)<0});
  return{lesson:L,kw:kw,ctx:ctx};
}
M.prep=prep;
/* ключевое слово/тег — достаточно одного совпадения; без них нужно два совпадения по смыслу урока */
function score(P,textStems){
  var k=overlap(P.kw,textStems),c=overlap(P.ctx,textStems);
  return(k>=1||c>=2)?k*3+c:0;
}
M.score=score;
M.find=function(lessons,text,limit){
  var ts=stems(text);if(!ts.length)return[];
  var out=[];(lessons||[]).forEach(function(L){if(L.deleted)return;var sc=score(prep(L),ts);if(sc>0)out.push({lesson:L,score:sc})});
  out.sort(function(a,b){return b.score-a.score});
  return limit?out.slice(0,limit):out;
};

/* ---------- источники текста из основного приложения ---------- */
function flat(h){return String(h||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()}
function snippet(t){t=flat(t);return t.length>110?t.slice(0,110)+'…':t}
M.sources=function(st){
  var out=[];st=st||{};
  function add(key,type,title,text){text=flat(text);title=flat(title);if((title+text).length<MIN_TEXT)return;out.push({key:key,type:type,title:title,text:text,hash:hash(title+'|'+text)})}
  if(st.notes&&Array.isArray(st.notes.items))st.notes.items.forEach(function(n){if(n&&n.id)add('sn:'+n.id,'note','',n.html)});
  if(Array.isArray(st.zenNotes))st.zenNotes.forEach(function(n){if(n&&n.id&&(n.type==='note'||n.type==='sticker'))add('zn:'+n.id,'note',n.title,n.html)});
  if(Array.isArray(st.goals))st.goals.forEach(function(g){
    if(!g||!g.id||(g.status&&g.status!=='active'))return;
    var ms=(Array.isArray(g.milestones)?g.milestones:[]).map(function(m){return typeof m==='string'?m:(m&&(m.title||m.name||m.text))||''}).join(' ');
    add('g:'+g.id,'goal',g.title,[g.why,g.metric,ms].join(' '));
  });
  var seasons=Array.isArray(st.seasons)?st.seasons:[],sn=null;
  for(var i=0;i<seasons.length;i++)if(seasons[i].id===st.activeSeasonId)sn=seasons[i];
  sn=sn||seasons[0];
  if(sn&&Array.isArray(sn.days)){
    var lim=new Date();lim.setDate(lim.getDate()-14);var l=lim.getFullYear()+'-'+String(lim.getMonth()+1).padStart(2,'0')+'-'+String(lim.getDate()).padStart(2,'0');
    sn.days.forEach(function(d){if(d&&d.note&&d.isoStr>=l)add('d:'+d.isoStr,'diary',d.dateStr||d.isoStr,d.note)});
  }
  return out;
};
M.snippet=snippet;

/* ---------- «уже виденное» (на устройстве, не синхронизируется) ---------- */
function getSeen(){try{var s=JSON.parse(localStorage.getItem(SEEN_KEY)||'null');return s&&typeof s==='object'?s:null}catch(e){return null}}
function putSeen(s){try{localStorage.setItem(SEEN_KEY,JSON.stringify(s))}catch(e){}}
M.baseline=function(st){
  if(getSeen())return;var s={};M.sources(st).forEach(function(x){s[x.key]=x.hash});putSeen(s);
};
M.ack=function(srcs){var s=getSeen()||{};(srcs||[]).forEach(function(x){s[x.key]=x.hash});
  /* чистим ключи, которых больше нет, чтобы не раздувать */
  putSeen(s)};

/* ---------- что сейчас «всплыло»: группы по урокам ---------- */
M.pending=function(st,opts){
  opts=opts||{};st=st||{};
  var cp=st.compass||{},now=Date.now(),cool=COOLDOWN_H*3600e3;
  var lessons=(Array.isArray(cp.lessons)?cp.lessons:[]).filter(function(L){return L&&!L.deleted&&!(+L.lastShown&&now-(+L.lastShown)<cool)});
  if(!lessons.length)return[];
  var seen=getSeen()||{},P=lessons.map(prep),groups={};
  M.sources(st).forEach(function(s){
    if(seen[s.key]===s.hash)return;
    if(opts.settled&&opts.settled[s.key]!==s.hash)return;
    var ts=stems(s.title+' '+s.text);if(!ts.length)return;
    P.forEach(function(p){var sc=score(p,ts);if(sc>0){var g=groups[p.lesson.id]||(groups[p.lesson.id]={lesson:p.lesson,srcs:[],score:0});g.srcs.push(s);if(sc>g.score)g.score=sc}});
  });
  return Object.keys(groups).map(function(k){return groups[k]}).sort(function(a,b){return b.score-a.score});
};

/* ---------- бейдж «есть урок» на кнопке в основном приложении ---------- */
M.badge=function(btn,getState){
  if(!btn||btn.querySelector('.rsCpB'))return;
  var sp=document.createElement('span');sp.className='rsCpB';
  sp.style.cssText='display:none;margin-left:6px;font-size:11px;font-weight:700;background:#f59e0b;color:#111;border-radius:999px;padding:1px 7px;vertical-align:1px';
  btn.appendChild(sp);
  var prev={};
  function run(){
    try{
      if(document.hidden)return;
      var st=getState();if(!st)return;
      M.baseline(st);
      var cur={};M.sources(st).forEach(function(x){cur[x.key]=x.hash});
      var p=M.pending(st,{settled:prev});prev=cur;
      if(p.length){sp.textContent='🧱 '+p.length;sp.style.display='inline-block';sp.title='В твоих записях всплыла ситуация из Банка уроков'}
      else sp.style.display='none';
    }catch(e){}
  }
  setTimeout(run,4000);setInterval(run,SETTLE_MS);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)setTimeout(run,800)});
};
})();
