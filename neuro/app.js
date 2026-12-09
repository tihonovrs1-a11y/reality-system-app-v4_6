/* Нейро · app.js — данные, живая визуализация, графики, прогноз и план.
   Данные: state.neuro в основном приложении (синхронизируются вместе со всем остальным).
   Читает из приложения: подходы (work.log → глубокая работа) и чек-ины (настроение/энергия). */
(function(){
'use strict';
var M=window.NeuroModel;
  /* профиль устройства: как в profile-src/loader.js (владелец 'main' без префикса, остальные 'p:<id>:') */
  var PFX=(function(){try{var r=JSON.parse(localStorage.getItem('rs_profiles')||'null');if(r&&/^[a-z0-9]{1,24}$/.test(r.active)&&r.active!=='main')return'p:'+r.active+':'}catch(e){}return''})();
  var KEY=PFX+'reality_system_3_9_state',LOC=PFX+'rs_neuro_local';
var host=null;try{var PW=window.parent;if(PW&&PW!==window&&PW.rsCompass&&typeof PW.rsCompass.state==='function')host=PW.rsCompass}catch(e){host=null}
function $(s,r){return(r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function p2(n){return String(n).padStart(2,'0')}
function iso(d){d=d||new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function addDays(s,n){var a=s.split('-').map(Number);return iso(new Date(a[0],a[1]-1,a[2]+n))}
function diffDays(a,b){var x=a.split('-').map(Number),y=b.split('-').map(Number);return Math.round((new Date(y[0],y[1]-1,y[2])-new Date(x[0],x[1]-1,x[2]))/864e5)}
var R1=function(v){return Math.round(v*10)/10},R0=Math.round;
function sgn(v){return(v>=0?'+':'−')+Math.abs(R1(v)).toFixed(1)}

/* ───────── данные ───────── */
var snap=null,local=null;
function mainState(){
  if(host){try{return host.state()||{}}catch(e){return{}}}
  if(!snap){try{snap=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){snap={}}}
  return snap||{};
}
function norm(n){if(!n.v)n.v=1;if(!n.log||typeof n.log!=='object')n.log={};if(!n.cfg||typeof n.cfg!=='object')n.cfg={};if(!n.cfg.budget)n.cfg.budget=240;return n}
function root(){
  if(host){var s=mainState();if(!s.neuro||typeof s.neuro!=='object')s.neuro={};return norm(s.neuro)}
  if(!local){try{local=JSON.parse(localStorage.getItem(LOC)||'{}')}catch(e){local={}}}
  return norm(local||(local={}));
}
function commit(){
  if(host){try{host.persist()}catch(e){console.warn('Neuro persist',e)}}
  else{try{localStorage.setItem(LOC,JSON.stringify(local))}catch(e){}}
}
function importInbox(){ /* записи, сделанные при автономном открытии, сливаем внутрь приложения */
  if(!host)return;
  try{var raw=localStorage.getItem(LOC);if(!raw)return;var ib=JSON.parse(raw),r=root(),n=0;
    Object.keys(ib.log||{}).forEach(function(d){if(!r.log[d]){r.log[d]=ib.log[d];n++}});
    localStorage.removeItem(LOC);if(n)commit()}catch(e){}
}
var THEME_VARS=['--bg-main','--bg-card','--bg-card-hover','--border-glow','--accent-blue','--accent-cyan','--accent-purple','--accent-gold','--accent-green','--accent-red','--text-main','--text-muted','--font-main'],themeSig='';
/* возвращает true, если тема изменилась с прошлого вызова. Темы приложения задаются на body[data-theme], поэтому читаем с body */
function syncTheme(){
  if(!host)return false;
  try{var pd=window.parent.document,cs=window.parent.getComputedStyle(pd.body||pd.documentElement),st=document.documentElement.style,sig='';
    THEME_VARS.forEach(function(v){var x=cs.getPropertyValue(v);if(x&&x.trim()){x=x.trim();st.setProperty(v,x);sig+=x+'|'}});
    var ch=sig!==themeSig;themeSig=sig;return ch}catch(e){return false}
}
function onThemeChange(){if(syncTheme()&&!optRun&&document.getElementById('main'))show(tab)}
function types(){var r=root();if(!r.types||typeof r.types!=='object')r.types={};if(!r.types.m)r.types.m={};if(!r.types.g)r.types.g={};return r.types}
function autoOf(d){
  var s=mainState();
  if(window.NeuroLink&&s.quests&&s.quests.length){try{return NeuroLink.autoFactors(s,d,types())}catch(e){}}
  var w=s.work,log=w&&w.log&&w.log[d],m=0;
  if(Array.isArray(log))log.forEach(function(e){m+=(+e.min||0)});return{focus:m,learn:0,total:m};
}
/* глубокая работа = подходы по глубоким миссиям и без привязки; новое = подходы по миссиям типа «Новое и обучение» */
function focusAuto(d){return autoOf(d).focus}
function learnAuto(d){return autoOf(d).learn}
function checkin(d){var c=mainState().checkins;return(c&&c[d])||null}
function loggedDays(){return Object.keys(root().log).sort()}
/* вектор значений за день: записанное → иначе авто-фокус → иначе последнее известное/по умолчанию */
var SDEF={alc:0,junk:0,nic:0};
function vec(d,fallback){
  var rec=root().log[d]||{},x={};
  M.F.forEach(function(f){
    var v=rec[f.id];
    if(v==null&&f.id==='focus'){var a=focusAuto(d);if(a>0||d===iso())v=a}
    if(v==null&&f.id==='learn'){var a2=learnAuto(d);if(a2>0)v=a2}
    if(v==null)v=fallback&&fallback[f.id]!=null?fallback[f.id]:(SDEF[f.id]!=null?SDEF[f.id]:f.def);
    x[f.id]=v;
  });
  return x;
}
function lastBefore(d){var ds=loggedDays().filter(function(k){return k<d});return ds.length?vec(ds[ds.length-1]):null}
function baseVector(){
  var ds=loggedDays().slice(-14),b={},f0=0,n=0;
  M.F.forEach(function(f){b[f.id]=f.def});
  if(ds.length){
    M.F.forEach(function(f){var s=0;ds.forEach(function(d){s+=vec(d)[f.id]});b[f.id]=s/ds.length});
  }else{
    var t=iso(),s=0,k=0;for(var i=0;i<14;i++){var a=focusAuto(addDays(t,-i));if(a>0){s+=a;k++}}
    if(k)b.focus=s/k;
  }
  return b;
}
function history(){
  var ds=loggedDays(),out=[],ema=null,prev=null;
  ds.forEach(function(d){
    var r=M.day(vec(d));
    if(ema==null)ema=r.idx;else{var a=1-Math.exp(-Math.max(1,diffDays(prev,d))/10);ema+=(r.idx-ema)*a}
    prev=d;out.push({d:d,G:r.G,E:r.E,B:r.B,idx:r.idx,ema:ema});
  });
  return out;
}

/* ───────── живая визуализация ───────── */
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function Viz(cv){
  this.cv=cv;this.g=cv.getContext('2d');this.nodes=[];this.pulses=[];this.G=50;this.E=40;this.on=false;this.last=0;this.accB=0;this.accD=0;this.ne=0;this.edges=[];this.edT=0;
  for(var i=0;i<38;i++)this.add(false);
  this.size();
}
Viz.prototype.size=function(){
  var dpr=Math.min(2,window.devicePixelRatio||1),w=this.cv.parentNode.clientWidth,h=this.cv.clientHeight||150;
  this.w=w;this.h=h;this.cv.width=w*dpr;this.cv.height=h*dpr;this.g.setTransform(dpr,0,0,dpr,0,0);
};
Viz.prototype.add=function(born){
  var a=Math.random()*6.283,r=Math.sqrt(Math.random());
  this.nodes.push({x:.5+.46*r*Math.cos(a),y:.52+.40*r*Math.sin(a),ph:Math.random()*6.28,st:born?1:0,a:born?0:1,age:born?0:99,s:2+Math.random()*2.2});
};
Viz.prototype.set=function(G,E){this.G=G;this.E=E};
Viz.prototype.start=function(){if(this.on)return;this.on=true;this.last=performance.now();var me=this;
  (function loop(t){if(!me.on)return;me.raf=requestAnimationFrame(loop);if(document.hidden)return;
    if(RM){if(t-me.last<500)return}else if(t-me.last<50)return;
    var dt=Math.min(.12,(t-me.last)/1000);me.last=t;me.step(dt,t/1000);me.draw(t/1000)})(performance.now())};
Viz.prototype.stop=function(){this.on=false;if(this.raf)cancelAnimationFrame(this.raf)};
Viz.prototype.step=function(dt,t){
  var n=this.nodes,i,alive=0;
  for(i=0;i<n.length;i++){var o=n[i];o.age+=dt;
    if(o.st===1){o.a=Math.min(1,o.a+dt*.7);if(o.age>7)o.st=0}
    else if(o.st===2){o.a-=dt*.45;if(o.a<=0){n.splice(i,1);i--;continue}}
    if(o.st!==2)alive++}
  var lb=.12+this.G/100*1.7,ld=.05+this.E/100*1.6;
  this.accB+=lb*dt;this.accD+=ld*dt;
  while(this.accB>=1){this.accB-=1;if(alive<64){this.add(true);alive++}}
  while(this.accD>=1){this.accD-=1;if(alive>18){var tries=0,k;do{k=n[Math.floor(Math.random()*n.length)];tries++}while(k.st===2&&tries<8);if(k.st!==2){k.st=2;alive--}}}
  this.ne=alive;
  this.edT-=dt;if(this.edT<=0){this.edT=.6;this.rebuild()}
  if(Math.random()<dt*(1.5+this.G/100*9)&&this.edges.length){var e=this.edges[Math.floor(Math.random()*this.edges.length)];if(e.a.st!==2&&e.b.st!==2)this.pulses.push({e:e,p:0,sp:.5+this.G/100*1.2})}
  for(i=0;i<this.pulses.length;i++){var p=this.pulses[i];p.p+=dt*p.sp;if(p.p>=1||p.e.a.a<=0||p.e.b.a<=0){this.pulses.splice(i,1);i--}}
};
Viz.prototype.rebuild=function(){
  var n=this.nodes,E=[],i,j,w=this.w,h=this.h,lim=Math.pow(Math.min(w,h)*.20,2);
  for(i=0;i<n.length;i++){var c=0;for(j=i+1;j<n.length&&c<4;j++){var dx=(n[i].x-n[j].x)*w,dy=(n[i].y-n[j].y)*h;if(dx*dx+dy*dy<lim){E.push({a:n[i],b:n[j]});c++}}}
  this.edges=E;
};
Viz.prototype.draw=function(t){
  var g=this.g,w=this.w,h=this.h,n=this.nodes,i;
  g.clearRect(0,0,w,h);
  var bad=this.E>this.G+8;
  var bg=g.createRadialGradient(w/2,h/2,10,w/2,h/2,Math.max(w,h)*.6);
  bg.addColorStop(0,bad?'rgba(239,68,68,.10)':'rgba(6,182,212,.10)');bg.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=bg;g.fillRect(0,0,w,h);
  g.lineWidth=1;
  for(i=0;i<this.edges.length;i++){var e=this.edges[i],a=Math.min(e.a.a,e.b.a);if(a<=0)continue;
    var dy=e.a.st===2||e.b.st===2,nb=e.a.st===1||e.b.st===1;
    g.strokeStyle=dy?'rgba(239,68,68,'+(.35*a)+')':nb?'rgba(52,211,153,'+(.55*a)+')':'rgba(96,165,250,'+(.22*a)+')';
    g.beginPath();g.moveTo(this.px(e.a,t),this.py(e.a,t));g.lineTo(this.px(e.b,t),this.py(e.b,t));g.stroke()}
  for(i=0;i<this.pulses.length;i++){var p=this.pulses[i],ax=this.px(p.e.a,t),ay=this.py(p.e.a,t),bx=this.px(p.e.b,t),by=this.py(p.e.b,t);
    g.fillStyle='rgba(250,250,255,.9)';g.beginPath();g.arc(ax+(bx-ax)*p.p,ay+(by-ay)*p.p,2,0,6.283);g.fill()}
  for(i=0;i<n.length;i++){var o=n[i],x=this.px(o,t),y=this.py(o,t),col,r=o.s;
    if(o.st===1){var k=.5+.5*Math.sin(t*5+o.ph);col='52,211,153';g.fillStyle='rgba(52,211,153,'+(.18*o.a*(.5+k))+')';g.beginPath();g.arc(x,y,r+5+k*4,0,6.283);g.fill();r+=1.2}
    else if(o.st===2){col='239,68,68';var fl=.55+.45*Math.sin(t*14+o.ph);g.fillStyle='rgba(239,68,68,'+(.22*o.a*fl)+')';g.beginPath();g.arc(x,y,r+4,0,6.283);g.fill()}
    else col='125,170,255';
    g.fillStyle='rgba('+col+','+Math.max(0,o.a)+')';g.beginPath();g.arc(x,y,r,0,6.283);g.fill()}
};
Viz.prototype.px=function(o,t){return(o.x+(RM?0:Math.sin(t*.5+o.ph)*.006))*this.w};
Viz.prototype.py=function(o,t){return(o.y+(RM?0:Math.cos(t*.45+o.ph)*.006))*this.h};
var viz=null;

/* ───────── графики на canvas ───────── */
function setup(cv,h){
  var dpr=Math.min(2,window.devicePixelRatio||1),w=cv.parentNode.clientWidth;
  cv.style.width=w+'px';cv.style.height=h+'px';cv.width=w*dpr;cv.height=h*dpr;
  var g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);return{g:g,w:w,h:h};
}
function css(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim()||'#888'}
function grid(g,L,T,W,H,ymax,fmt){
  g.strokeStyle=css('--border-glow');g.fillStyle=css('--text-muted');g.font='11px sans-serif';g.lineWidth=1;g.textAlign='right';
  for(var v=0;v<=ymax;v+=ymax/4){var y=T+H-(v/ymax)*H;g.beginPath();g.moveTo(L,y);g.lineTo(L+W,y);g.stroke();g.fillText(fmt?fmt(v):v,L-5,y+4)}
}
function lineChart(cv,o){ /* o:{x0,x1,series:[{pts:[[x,y]],c,w,dash,band:[[x,lo,hi]]}],xl:fn,vline} */
  var s=setup(cv,o.h||230),g=s.g,L=30,T=8,W=s.w-L-8,H=s.h-T-22;
  grid(g,L,T,W,H,100);
  function X(x){return L+(x-o.x0)/(o.x1-o.x0||1)*W}function Y(y){return T+H-Math.max(0,Math.min(100,y))/100*H}
  g.fillStyle=css('--text-muted');g.textAlign='center';
  (o.ticks||[]).forEach(function(t){g.fillText(t[1],X(t[0]),s.h-6)});
  o.series.forEach(function(se){
    if(se.band&&se.band.length){g.fillStyle=se.c;g.globalAlpha=.16;g.beginPath();se.band.forEach(function(p,i){i?g.lineTo(X(p[0]),Y(p[2])):g.moveTo(X(p[0]),Y(p[2]))});for(var i=se.band.length-1;i>=0;i--)g.lineTo(X(se.band[i][0]),Y(se.band[i][1]));g.closePath();g.fill();g.globalAlpha=1}
    if(!se.pts.length)return;
    g.strokeStyle=se.c;g.lineWidth=se.w||2;g.setLineDash(se.dash||[]);g.lineJoin='round';g.beginPath();
    se.pts.forEach(function(p,i){i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1]))});g.stroke();g.setLineDash([]);
    if(se.dots)se.pts.forEach(function(p){g.fillStyle=se.c;g.beginPath();g.arc(X(p[0]),Y(p[1]),2.5,0,6.283);g.fill()});
  });
  if(o.vline!=null){g.strokeStyle=css('--text-muted');g.setLineDash([3,4]);g.beginPath();g.moveTo(X(o.vline),T);g.lineTo(X(o.vline),T+H);g.stroke();g.setLineDash([])}
  return{X:X,Y:Y,L:L,W:W,T:T,H:H,s:s};
}
var DIMS=[['foc','Фокус'],['mem','Память и обучаемость'],['res','Устойчивость'],['ene','Энергия'],['mas','Мастерство']];

/* ───────── простые привычки для ежедневной отметки ───────── */
/* o: [значение, подпись]; core — всегда на виду, extra — под «Ещё» */
var HAB=[
 {id:'sleep',  g:'b',core:1,o:[[5,'≤5 ч'],[6,'6 ч'],[7,'7 ч'],[8,'8 ч'],[9.5,'9+ ч']]},
 {id:'cardio', g:'b',core:1,o:[[0,'нет'],[15,'15 мин'],[30,'30'],[45,'45'],[60,'60+']]},
 {id:'focus',  g:'b',core:1,o:[[0,'нет'],[60,'1 ч'],[120,'2 ч'],[180,'3 ч'],[240,'4 ч+']]},
 {id:'learn',  g:'b',core:1,o:[[0,'нет'],[15,'15 мин'],[30,'30'],[45,'45'],[90,'90']]},
 {id:'doom',   g:'d',core:1,o:[[0,'нет'],[30,'30 мин'],[60,'1 ч'],[120,'2 ч'],[240,'4 ч+']]},
 {id:'stress', g:'d',core:1,o:[[0,'нет'],[1.5,'лёгкий'],[3,'средний'],[4.5,'сильный']]},
 {id:'med',    g:'b',o:[[0,'нет'],[5,'5 мин'],[15,'15'],[30,'30']]},
 {id:'social', g:'b',o:[[0,'нет'],[30,'30 мин'],[60,'1 ч'],[120,'2 ч']]},
 {id:'outdoor',g:'b',o:[[0,'нет'],[20,'20 мин'],[40,'40'],[90,'90']]},
 {id:'alc',    g:'d',o:[[0,'нет'],[1,'1'],[2,'2'],[4,'4+']]},
 {id:'junk',   g:'d',o:[[0,'нет'],[1,'1 раз'],[2,'2'],[4,'3+']]},
 {id:'nic',    g:'d',o:[[0,'нет'],[5,'5'],[10,'10'],[20,'20']]}
];
var HAB_BY={};HAB.forEach(function(h){HAB_BY[h.id]=h});
function nearest(h,v){var bi=0,bd=1e9;h.o.forEach(function(o,i){var d=Math.abs(o[0]-v);if(d<bd){bd=d;bi=i}});return bi}

/* ───────── состояние интерфейса ───────── */
var tab='now',curDay=iso(),FC=null,optRun=null,saveT=0,rangeD=14,moreOpen=false;
function main(){return $('#main')}
function stopViz(){if(viz){viz.stop()}}
function fmtDay(d){var a=d.split('-').map(Number),n=new Date(a[0],a[1]-1,a[2]);return n.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long'})}
function fmtDose(f,v){return(f.step<1?R1(v):R0(v))+' '+f.u}
function updatePill(){var n=loggedDays().length;$('#pill').textContent=n?('дней записано: '+n):'нет записей'}
function disclaimer(){
  return'<details class="card"><summary>Как это считается и чему можно верить</summary><div class="muted" style="margin-top:8px;font-size:13px;line-height:1.55">Это <b>простая модель-эвристика</b>, а не медицинский прибор и не предсказание судьбы. Каждой привычке (сон, движение, работа в фокусе, новое, скролл, стресс и др.) задан вес по общим научным тенденциям; «строители» и «разрушители» — это условные очки от 0 до 100, а не число нейронов (нейрогенез у взрослых — предмет научных споров). Прогноз на 5 лет сравнивает два пути при одинаковых допущениях: «Инерция» (всё как сейчас) и «по алгоритму». Абсолютные числа менее надёжны, чем <b>разница между путями</b>. Чем дольше вы отмечаете дни, тем точнее исходные привычки. При проблемах со сном, настроением или здоровьем обращайтесь к врачу.</div></details>';
}

/* ───────── вкладка «Сегодня» ───────── */
function habRow(h,x,touched,auto){
  var f=M.byId[h.id],rec=touched[h.id]||auto[h.id],sel=rec?nearest(h,x[h.id]):-1,s='';
  h.o.forEach(function(o,i){s+='<button type="button" class="o'+(i===sel?' on':'')+'" data-v="'+o[0]+'">'+o[1]+'</button>'});
  return'<div class="hab" data-f="'+h.id+'"><div class="hh"><span class="he">'+f.e+'</span><span class="hn">'+esc(f.n)+(auto[h.id]?' <small class="auto">· из ваших подходов</small>':'')+'</span><span class="pt" id="p_'+h.id+'"></span></div><div class="opts">'+s+'</div></div>';
}
function renderNow(){
  var d=curDay,x=vec(d,lastBefore(d)),rec=root().log[d]||{},today=iso(),touched={};
  M.F.forEach(function(f){if(rec[f.id]!=null)touched[f.id]=true});
  var auto={focus:rec.focus==null&&focusAuto(d)>0,learn:rec.learn==null&&learnAuto(d)>0};
  var h='<div class="card hero"><canvas id="vz"></canvas><div class="hud"><div class="m"><small>🌱 Строители</small><b class="g" id="hG">0</b></div><div class="m"><small>⚠️ Разрушители</small><b class="r" id="hE">0</b></div><div class="m"><small>⚡ Баланс дня</small><b id="hB">0</b></div></div></div>';
  h+='<div class="card" id="verdict"></div><div class="card" id="fday"></div>';
  h+='<div class="card"><div class="dn"><button id="dPrev">‹</button><div class="d">'+(d===today?'Сегодня':fmtDay(d))+(Object.keys(touched).length?'':' · <span class="y">не отмечен</span>')+'</div><button id="dNext"'+(d>=today?' disabled style="opacity:.4"':'')+'>›</button></div>';
  h+='<div class="gh g">🌱 Строители — что создаёт новые связи</div>';
  HAB.filter(function(a){return a.core&&a.g==='b'}).forEach(function(a){h+=habRow(a,x,touched,auto)});
  h+='<div class="gh r">⚠️ Разрушители — что их убивает</div>';
  HAB.filter(function(a){return a.core&&a.g==='d'}).forEach(function(a){h+=habRow(a,x,touched,auto)});
  h+='<details id="more"'+(moreOpen?' open':'')+'><summary>Ещё 6 факторов (необязательно)</summary>';
  HAB.filter(function(a){return!a.core}).forEach(function(a){h+=habRow(a,x,touched,auto)});
  h+='</details><div class="muted small" style="margin-top:8px">Нажмите вариант в каждой строке: это ~20 секунд. День сохраняется сам. «Глубокая работа» подтягивается из подходов.</div></div>';
  h+='<div class="card" id="quick"></div>';
  main().innerHTML=h;
  var cv=$('#vz');stopViz();viz=new Viz(cv);viz.start();
  $('#dPrev').onclick=function(){curDay=addDays(curDay,-1);renderNow()};
  $('#dNext').onclick=function(){if(curDay<iso()){curDay=addDays(curDay,1);renderNow()}};
  $('#more').ontoggle=function(){moreOpen=this.open};
  $$('.hab').forEach(function(row){
    var id=row.dataset.f;
    $$('.o',row).forEach(function(b){b.onclick=function(){
      x[id]=+b.dataset.v;touched[id]=true;$$('.o',row).forEach(function(o){o.classList.toggle('on',o===b)});
      var a=row.querySelector('.auto');if(a)a.remove();
      saveDay(d,id,x[id]);update(x,d,touched);if(id==='doom')renderDayCard(d);
    }});
  });
  update(x,d,touched);renderDayCard(d);
}
function saveDay(d,id,val){
  var r=root(),rec=r.log[d]||(r.log[d]={});rec[id]=val;rec._u=Date.now();
  clearTimeout(saveT);saveT=setTimeout(function(){commit();updatePill()},350);
}
function autoSet(id,d){var rc=root().log[d]||{};return(id==='focus'&&rc.focus==null&&focusAuto(d)>0)||(id==='learn'&&rc.learn==null&&learnAuto(d)>0)}
function dayIndexDelta(d){
  var H=history(),i=-1;H.forEach(function(p,k){if(p.d===d)i=k});
  if(i<1)return null;return{from:H[i-1].ema,to:H[i].ema};
}
function update(x,d,touched){
  var r=M.day(x);
  M.F.forEach(function(f){var el=$('#p_'+f.id);if(!el)return;var p=r.pts[f.id];el.textContent=sgn(p);el.className='pt '+(p>=0?'g':'r')});
  $('#hG').textContent=R0(r.G);$('#hE').textContent=R0(r.E);
  var b=$('#hB');b.textContent=(r.B>=0?'+':'−')+Math.abs(R0(r.B));b.className=r.B>=8?'g':r.B<=-8?'r':'y';
  viz.set(r.G,r.E);
  var msg=r.B>=15?'<b class="g">Мозг сегодня растёт.</b> Новых связей создаётся заметно больше, чем теряется.':r.B>=5?'<b class="g">Небольшой плюс.</b> Строителей больше, чем разрушителей.':r.B>-5?'<b class="y">Ровно.</b> Строители и разрушители уравновешивают друг друга.':'<b class="r">Сегодня минус.</b> Разрушителей больше, чем строителей.';
  var dl=dayIndexDelta(d);
  if(dl){var df=dl.to-dl.from;msg+='<div class="muted small" style="margin-top:4px">Индекс пластичности: '+R0(dl.from)+' → <b class="c">'+R0(dl.to)+'</b> ('+(df>=0?'+':'−')+Math.abs(R1(df))+' к прошлому дню). Это скользящая оценка за ~10 дней, один день её сдвигает понемногу.</div>'}
  var left=HAB.filter(function(a){return a.core&&!touched[a.id]&&!autoSet(a.id,d)}).map(function(a){return M.byId[a.id].n});
  if(left.length)msg+='<div class="muted small" style="margin-top:4px">Не отмечено: '+esc(left.join(', '))+'. Пока взяты ваши обычные значения.</div>';
  $('#verdict').innerHTML=msg;
  var gp=M.gap(x).filter(function(g){return g.gain>.8&&g.id!=='stress'}).slice(0,1);
  $('#quick').innerHTML=gp.length?(function(){var g=gp[0],f=M.byId[g.id];return'<h3>🎯 Самый быстрый выигрыш</h3><div style="font-size:14px">'+f.e+' '+esc(f.n)+': <b class="g">+'+R1(g.gain)+'</b> к балансу дня, если '+(f.k==='+'?(g.id==='sleep'?'довести до 8 ч':'довести до '+f.ideal+' '+f.u):'убрать')+'.</div>'})():'<div class="muted">День близок к идеальному 👍</div>';
}

/* ───────── связка с проектами и миссиями ───────── */
var TCOL={deep:'#10b981',learn:'#06b6d4',people:'#a855f7',routine:'#64748b',rest:'#14b8a6',none:'#94a3b8',doom:'#ef4444'};
function projList(){var s=mainState();if(!window.NeuroLink||!s.quests||!s.quests.length)return[];try{return NeuroLink.projects(s,types())}catch(e){return[]}}
function getFocus(projs){
  var r=root(),fp=r.fp,t=iso(),p=null;
  if(fp&&fp.g){
    p=projs.filter(function(x){return x.g===fp.g})[0]||null;
    var age=diffDays(fp.start,t);
    if(p&&!fp.manual&&age>=7)p=null;
    if(p&&fp.manual&&age>=14)p=null;
    if(p&&!fp.manual&&(p.type==='rest'||p.type==='routine'))p=null;
  }
  if(!p){p=NeuroLink.pickFocus(projs);if(p){r.fp={g:p.g,start:t,manual:false};commit()}else if(r.fp&&!r.fp.manual){delete r.fp;commit()}}
  return p;
}
function canToggle(){return !!(host&&PW&&typeof PW.toggleSubtask==='function')}
function mm(n){return n>=60?(Math.floor(n/60)+' ч'+(n%60?' '+(n%60)+' мин':'')):(n+' мин')}
function spark(p){
  var mx=Math.max.apply(null,p.perDay.map(function(v){return v||0}).concat([30])),s='<span class="spark">';
  for(var i=0;i<7;i++){var v=p.perDay[i]||0;s+='<i style="height:'+(v?Math.max(4,Math.round(v/mx*22)):2)+'px;background:'+(v?TCOL[p.type]:'var(--border-glow)')+'"></i>'}
  return s+'</span>';
}
var stepsRef=[];
function stepsHtml(p,limit){
  stepsRef=p.open.slice(0,limit||3);
  if(!stepsRef.length)return'<div class="muted small">Все шаги проекта закрыты 🎉</div>';
  var tg=canToggle(),h='';
  stepsRef.forEach(function(o,i){
    h+='<div class="stp">'+(tg?'<button type="button" class="ck" data-i="'+i+'" title="Отметить шаг выполненным в приложении">○</button>':'<span class="ck off">○</span>')+'<div><div class="stn">'+esc(o.s?o.s.title:o.q.name)+'</div>'+(o.s?'<div class="muted small">'+esc(o.q.name)+'</div>':'')+'</div></div>';
  });
  if(!tg)h+='<div class="muted small">Отмечайте шаги в основном приложении (миссии).</div>';
  return h;
}
function wireSteps(root0,after){
  $$('.ck[data-i]',root0).forEach(function(b){b.onclick=function(){
    var o=stepsRef[+b.dataset.i];if(!o||!canToggle())return;
    try{if(o.s)PW.toggleSubtask(o.q.id,o.s.id);else if(typeof PW.toggleQuest==='function')PW.toggleQuest(o.q.id)}catch(e){console.warn('toggle',e)}
    setTimeout(after,60);
  }});
}
function renderDayCard(d){
  var el=$('#fday');if(!el)return;
  var s=mainState(),LK=window.NeuroLink;
  if(!LK||!s.quests||!s.quests.length){el.innerHTML='<h3>🧭 Фокус дня</h3><div class="muted">Миссии приложения не найдены: связка с проектами недоступна.</div>';return}
  var f=LK.dayFocus(s,d,types()),rec=root().log[d]||{},doom=rec.doom!=null?+rec.doom:0;
  var good=f.types.deep+f.types.learn+f.types.people,tot=f.total+doom;
  var h='<h3>🧭 Фокус дня по вашим проектам</h3>';
  if(!f.total){
    h+='<div class="muted">'+(d===iso()?'Сегодня подходов пока нет.':'В этот день подходов нет.')+' Запустите подход в приложении и привяжите его к миссии: время появится здесь по проектам и типам нагрузки.'+(doom?' Скролл за день: '+mm(doom)+'.':'')+'</div>';
  }else{
    var seg='',leg='';
    LK.TYPES.forEach(function(t){var m=f.types[t.id];if(m>0){seg+='<i style="width:'+(m/tot*100)+'%;background:'+TCOL[t.id]+'"></i>';leg+='<span><i style="background:'+TCOL[t.id]+'"></i>'+t.e+' '+esc(t.n)+' · '+mm(m)+'</span>'}});
    if(f.none>0){seg+='<i style="width:'+(f.none/tot*100)+'%;background:'+TCOL.none+'"></i>';leg+='<span><i style="background:'+TCOL.none+'"></i>Без привязки · '+mm(f.none)+'</span>'}
    if(doom>0){seg+='<i style="width:'+(doom/tot*100)+'%;background:'+TCOL.doom+'"></i>';leg+='<span><i style="background:'+TCOL.doom+'"></i>📱 Шум (скролл) · '+mm(doom)+'</span>'}
    h+='<div class="stack">'+seg+'</div><div class="legend">'+leg+'</div>';
    h+='<div style="font-size:14px;margin-top:8px">Глубоко и по делу: <b class="g">'+mm(good)+'</b>'+(f.types.routine?' · рутина: <b>'+mm(f.types.routine)+'</b>':'')+(doom?' · шум: <b class="r">'+mm(doom)+'</b>':'')+'.</div>';
    var tips=[];
    if(doom>0&&doom>good)tips.push('Шума сегодня больше, чем глубокой работы.');
    if(f.types.routine>=45&&f.types.routine>f.total*.4)tips.push('Рутины много: она утомляет. Соберите её в один блок или передайте.');
    if(f.none>0&&f.none>=f.total*.5)tips.push('Половина подходов без привязки к миссии: привязывайте, чтобы видеть вклад в проекты.');
    if(tips.length)h+='<div class="muted small" style="margin-top:4px">'+esc(tips.join(' '))+'</div>';
    var pr=Object.keys(f.byProj).map(function(g){return[g,f.byProj[g]]}).sort(function(a,b){return b[1]-a[1]}).slice(0,3);
    if(pr.length)h+='<div class="muted small" style="margin-top:6px">По проектам: '+pr.map(function(p){return esc(LK.projName(p[0]))+' — '+mm(p[1])}).join(' · ')+'</div>';
  }
  var projs=projList(),fp=projs.length?getFocus(projs):null;
  if(!fp&&projs.length)h+='<div class="fwk"><div class="muted small">🎯 Фокус недели</div><div class="muted small" style="margin-top:4px">Фокус недели пока не выбран: в нём нужен проект с делом (сценарии, обучение, продукт, контент). Ритуалы и рутина в фокус не берутся. Добавьте такую миссию в приложении, и она появится здесь.</div></div>';
  if(fp){
    h+='<div class="fwk"><div class="muted small">🎯 Фокус недели</div><div style="font-weight:700;font-size:15px">'+esc(fp.name)+' <small class="muted" style="font-weight:400">· '+fp.stepsDone+' из '+fp.stepsAll+' шагов</small></div><div class="bar" style="margin:6px 0"><i style="width:'+Math.round(fp.progress*100)+'%;background:var(--accent-cyan)"></i></div><div class="muted small" style="margin-bottom:6px">Ближайшие шаги:</div><div id="stp">'+stepsHtml(fp,3)+'</div></div>';
  }
  el.innerHTML=h;
  wireSteps(el,function(){renderDayCard(d)});
}

/* ───────── вкладка «Проекты» ───────── */
function typeSelect(cls,key,cur,auto){
  var s='<select class="ts" data-k="'+cls+'" data-id="'+esc(key)+'"><option value="">Авто: '+esc(NeuroLink.T[auto].e+' '+NeuroLink.T[auto].n)+'</option>';
  NeuroLink.TYPES.forEach(function(t){s+='<option value="'+t.id+'"'+(cur===t.id?' selected':'')+'>'+t.e+' '+esc(t.n)+'</option>'});
  return s+'</select>';
}
function renderProj(){
  var projs=projList();
  if(!projs.length){main().innerHTML='<div class="card"><h3>🗂 Проекты</h3><div class="muted">Миссии приложения не найдены. Откройте Нейро из основного приложения: проекты берутся из ваших миссий (группа миссий = проект).</div></div>'+disclaimer();return}
  var fp=getFocus(projs),ty=types(),h='';
  if(!fp){
    h+='<div class="card hl"><h3>🎯 Фокус недели</h3><div class="muted" style="margin-bottom:8px">Фокус недели пока не выбран: в нём нужен проект с делом (сценарии, обучение, продукт, контент). Ритуалы и рутина в фокус не берутся. Добавьте такую миссию в приложении, и она появится здесь.</div><select id="fpSel" class="ts"><option value="">Выбрать проект вручную…</option>';
    projs.forEach(function(p){h+='<option value="'+esc(p.g)+'">'+esc(p.name)+'</option>'});
    h+='</select></div>';
  }
  if(fp){
    h+='<div class="card hl"><h3>🎯 Фокус недели</h3><div style="font-size:16px;font-weight:800">'+esc(fp.name)+'</div><div class="muted" style="margin:4px 0 8px">Почему он: '+esc(NeuroLink.reason(fp))+'.</div><div class="bar" style="margin-bottom:8px"><i style="width:'+Math.round(fp.progress*100)+'%;background:var(--accent-cyan)"></i></div><div class="muted small" style="margin-bottom:6px">Ближайшие шаги:</div><div id="stp">'+stepsHtml(fp,4)+'</div>';
    h+='<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select id="fpSel" class="ts">';
    projs.forEach(function(p){h+='<option value="'+esc(p.g)+'"'+(p.g===fp.g?' selected':'')+'>'+esc(p.name)+'</option>'});
    h+='</select><button class="btn" id="fpAuto">Подобрать автоматически</button></div><div class="muted small" style="margin-top:6px">Фокус держится 7 дней (выбранный вручную — 14). Все рекомендации плана подстраиваются под него.</div></div>';
  }
  var sorted=projs.slice().sort(function(a,b){return(b.g===(fp&&fp.g)?1:0)-(a.g===(fp&&fp.g)?1:0)||b.min14-a.min14});
  h+='<div class="card"><h3>🗂 Все проекты</h3><div class="muted small" style="margin-bottom:8px">Проект — это группа миссий. Тип нагрузки определён автоматически по названию; если угадал неверно, поменяйте.</div>';
  sorted.forEach(function(p){
    var cur=ty.g[p.g]||'',auto=p.type;
    h+='<div class="prj"><div class="ph"><div class="pn">'+esc(p.name)+(p.kind?' <small class="tag">'+esc(p.kind)+'</small>':'')+'</div>'+spark(p)+'</div>';
    h+='<div class="muted small">7 дней: <b>'+mm(p.min7)+'</b> · дней с работой: <b>'+p.days7+'</b> из 7'+(p.slip?' · <span class="y">регулярность просела</span>':p.regular?' · <span class="g">регулярно</span>':'')+' · шагов: <b>'+p.stepsDone+'</b> из '+p.stepsAll+'</div>';
    h+='<div style="margin-top:6px">'+typeSelect('g',p.g,cur,auto)+'</div>';
    h+='<details style="margin-top:6px"><summary>Миссии ('+p.quests.length+')</summary>';
    p.quests.forEach(function(q){var cm=ty.m[q.id]||'',ga=NeuroLink.typeOf(q,{g:ty.g,m:{}});
      h+='<div class="qrow"><span>'+(NeuroLink.isDone(q,mainState())?'✅ ':'')+esc(q.name)+'</span>'+typeSelect('m',q.id,cm,ga)+'</div>'});
    h+='</details></div>';
  });
  h+='</div>';
  h+='<details class="card"><summary>Что значат типы нагрузки</summary><div style="margin-top:8px">';
  NeuroLink.TYPES.forEach(function(t){h+='<div style="margin-bottom:7px;font-size:13.5px">'+t.e+' <b>'+esc(t.n)+'</b> <span class="muted">· качает: '+esc(t.builds)+'</span><div class="muted small">'+esc(t.d)+'</div></div>'});
  h+='<div class="muted small">Как это влияет на расчёт: время подходов по «глубоким» миссиям (и без привязки) идёт в фактор «Глубокая работа», по «Новому» — в фактор «Новое и трудное». Рутина и восстановление в эти факторы не попадают.</div></div></details>';
  main().innerHTML=h;
  wireSteps(main(),renderProj);
  var fs=$('#fpSel');if(fs)fs.onchange=function(){if(!this.value)return;root().fp={g:this.value,start:iso(),manual:true};commit();FC=null;renderProj()};
  var fa=$('#fpAuto');if(fa)fa.onclick=function(){delete root().fp;commit();renderProj()};
  $$('select.ts[data-k]').forEach(function(sel){sel.onchange=function(){
    var t=types(),k=sel.dataset.k,id=sel.dataset.id;
    if(sel.value)t[k][id]=sel.value;else delete t[k][id];
    commit();FC=null;renderProj();
  }});
}

/* ───────── блоки глубокой работы, цели, создание плана ───────── */
var WDN=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
var WDSET={1:[0],2:[0,3],3:[0,2,4],4:[0,1,3,5],5:[0,1,2,3,4]};
function setLen(){var s=mainState();return Math.max(5,((s.work&&s.work.len)|0)||15)}
function weekdaysText(n){return (WDSET[n]||WDSET[5]).map(function(i){return WDN[i]}).join(' · ')}
/* сколько блоков в неделю и какой длины: из истории подходов проекта и свободного времени */
function blockPlan(p,base){
  var len=setLen(),act=p.days7+p.daysPrev7,avg=act?p.min14/act:0,typ=avg?Math.min(60,Math.max(20,avg)):45;
  var sets=Math.min(4,Math.max(1,Math.round(typ/len))),bm=sets*len,per;
  if(p.slip)per=Math.min(p.daysPrev7,5,Math.max(4,p.days7+2));
  else if(p.regular)per=Math.min(5,p.days7);
  else per=p.min14>0?4:3;
  var cur=p.min14/14,used=0;['focus','cardio','learn','med','social','outdoor'].forEach(function(k){used+=(base[k]||0)});
  var free=Math.max(0,root().cfg.budget-used),capped=false;
  if(per*bm/7-cur>free){var np=Math.max(1,Math.min(per,Math.floor((free+cur)*7/bm)));if(np<per){per=np;capped=true}}
  return{len:len,sets:sets,blockMin:bm,per:per,weekMin:per*bm,dayMin:per*bm/7,cur:cur,free:free,capped:capped};
}
var TASKABLE={cardio:'Быстрая ходьба',learn:'Новое: 15 минут практики',med:'Тишина и дыхание',social:'Живой разговор',outdoor:'Прогулка при дневном свете'};
var tomRef=[];
function tomTasks(p,bp,w){
  var out=[],o=p.open[0];
  if(o)out.push({k:'block',name:(o.s&&o.s.title)||o.q.name,sets:bp.sets,important:true,label:'Блок глубокой работы',note:esc(o.q.name)});
  if(w&&TASKABLE[w.f])out.push({k:'lever',name:TASKABLE[w.f],sets:1,important:false,label:'Микро-шаг недели',note:'1 подход'});
  return out;
}
function hhmm(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
function blockCard(p,bp,w){
  var h='<div class="card" id="blk"><h3>🧱 План блоков под проект</h3>';
  h+='<div style="font-size:15px;line-height:1.5"><b>'+bp.per+' '+(bp.per===1?'блок':bp.per<5?'блока':'блоков')+' в неделю по '+bp.blockMin+' мин</b> ('+bp.sets+' подх. × '+bp.len+' мин), лучше утром, пока меньше отвлечений.</div>';
  h+='<div class="muted small" style="margin:4px 0 8px">Дни: '+weekdaysText(bp.per)+'. Это ≈ '+mm(Math.round(bp.weekMin))+' в неделю против ≈ '+mm(p.min7)+' за последние 7 дней.'+(p.slip?' Ритм возвращаем постепенно: сначала не меньше 4 дней.':'')+'</div>';
  if(bp.capped)h+='<div class="y small" style="margin-bottom:8px">Блоков меньше, чем хотелось бы: в лимит времени на развитие ('+root().cfg.budget+' мин в день) больше не помещается. Лимит меняется на вкладке «5 лет».</div>';
  tomRef=tomTasks(p,bp,w);
  if(!tomRef.length){h+='<div class="muted small">В проекте нет незакрытых шагов, ставить на завтра нечего.</div></div>';return h}
  h+='<div class="muted small" style="margin-bottom:4px">Что поставить на завтра:</div>';
  tomRef.forEach(function(t,i){
    h+='<label class="pk"><input type="checkbox" class="pkc" data-i="'+i+'" checked><span class="pkt"><b>'+esc(t.name)+'</b><small class="muted"> · '+t.label+'</small></span>'+(t.k==='block'?'<select class="ts pks" data-i="'+i+'">'+[1,2,3,4,5,6].map(function(n){return'<option value="'+n+'"'+(n===t.sets?' selected':'')+'>'+n+' подх. · '+n*bp.len+' мин</option>'}).join('')+'</select>':'<span class="muted small">'+t.note+'</span>')+'</label>';
  });
  var ex=null;try{ex=PW&&PW.rsTomorrow?PW.rsTomorrow.get():null}catch(e){}
  var exn=ex&&ex.tasks?ex.tasks.length:0;
  if(exn)h+='<label class="pk" style="border-top:0"><input type="checkbox" id="mkMerge" checked><span class="pkt">Оставить мои задачи на завтра (уже есть: '+exn+'). Без галочки план завтра будет заменён.</span></label>';
  h+='<button class="btn big pri" id="mkTom"'+(host&&PW&&PW.rsTomorrow?'':' disabled')+'>📅 Поставить на завтра</button><div class="muted small" id="mkMsg" style="margin-top:6px">'+(host&&PW&&PW.rsTomorrow?'Названия совпадают с вашими миссиями и шагами, поэтому подходы засчитаются в проект. Окно «План на завтра» откроется, чтобы поправить время.':'Доступно, когда Нейро открыт внутри приложения.')+'</div></div>';
  return h;
}
function wireBlock(){
  var b=$('#mkTom');if(!b)return;
  b.onclick=function(){
    var list=[];
    $$('.pkc').forEach(function(c){
      if(!c.checked)return;var t=tomRef[+c.dataset.i];if(!t)return;
      var se=$('.pks[data-i="'+c.dataset.i+'"]');
      list.push({name:t.name,sets:se?+se.value:t.sets,important:!!t.important});
    });
    if(!list.length){$('#mkMsg').textContent='Отметьте хотя бы одну задачу.';return}
    var mg=$('#mkMerge');
    try{
      if(mg&&mg.checked){
        var ex=PW.rsTomorrow.get(),old=((ex&&ex.tasks)||[]).map(function(x){return{name:x.name,sets:x.n,at:x.at!=null?hhmm(x.at):null,important:!!x.hi}});
        var names={};old.forEach(function(x){names[x.name.toLowerCase()]=1});
        list=old.concat(list.filter(function(x){return!names[x.name.toLowerCase()]}));
      }
      var msg=PW.rsTomorrow.setTasks(list,{open:true});
      $('#mkMsg').textContent=String(msg||'Готово.');
      b.disabled=true;
      setTimeout(function(){try{PW.closeNeuro()}catch(e){}},400);
    }catch(e){$('#mkMsg').textContent='Не получилось: '+(e&&e.message?e.message:e)}
  };
}

/* цели: связь с проектами по общим словам, темп и часы до срока */
var STOPW={'миссия':1,'недел':1,'задач':1,'проек':1,'каждый':1,'делат':1,'сдела':1,'новый':1,'новая':1,'новое':1,'месяц':1,'через':1,'чтобы':1,'нужно':1};
function toks(t){return(String(t||'').toLowerCase().match(/[а-яёa-z0-9]{4,}/g)||[]).map(function(w){return w.slice(0,5)}).filter(function(w){return!STOPW[w]})}
function goalProject(g,projs){
  var gt={};toks((g.title||'')+' '+(g.why||'')+' '+(g.metric||'')+' '+((g.milestones||[]).map(function(m){return m.t}).join(' '))).forEach(function(w){gt[w]=1});
  var best=null,bs=0;
  projs.forEach(function(p){
    if(p.type==='rest'||p.type==='routine')return;
    var seen={},sc=0;toks(p.name+' '+p.quests.map(function(q){return q.name}).join(' ')).forEach(function(w){if(gt[w]&&!seen[w]){seen[w]=1;sc++}});
    if(sc>bs){bs=sc;best=p}
  });
  return best;
}
function goalCard(fp,bp,projs){
  var gs=(mainState().goals||[]).filter(function(g){return g&&g.status==='active'});
  var h='<div class="card"><h3>🏁 Ваши цели и темп</h3>';
  if(!gs.length)return h+'<div class="muted">Активных целей пока нет. Добавьте цель в приложении: она свяжется с проектом, и здесь появится расчёт, хватит ли темпа до срока.</div></div>';
  var t=iso(),shown=0;
  gs.slice(0,4).forEach(function(g){
    var p=goalProject(g,projs),ms=g.milestones||[],md=ms.filter(function(m){return m.done}).length;
    var dl=g.deadline?diffDays(t,g.deadline):null;
    h+='<div class="gl"><div style="font-weight:700;font-size:14.5px">'+esc(g.title)+'</div><div class="muted small">'+(dl==null?'срока нет':dl<0?'<span class="r">срок прошёл</span>':'до срока '+dl+' дн.')+(ms.length?' · этапов '+md+' из '+ms.length:'')+(p?' · проект «'+esc(p.name)+'»':'')+'</div>';
    if(!p){h+='<div class="muted small">Не связана ни с одним проектом: добавьте в название миссии слова из цели.</div>';}
    else{
      var cur=p.min7/7,plan=(fp&&p.g===fp.g&&bp)?bp.dayMin:null;
      if(dl!=null&&dl>0){
        h+='<div style="font-size:13.5px;margin-top:3px">До срока при темпе последних 7 дней: <b>≈ '+R1(cur*dl/60)+' ч</b> работы по проекту'+(plan!=null?', по плану: <b class="g">≈ '+R1(plan*dl/60)+' ч</b> ('+(plan>=cur?'+':'−')+R1(Math.abs(plan-cur)*dl/60)+' ч)':'')+'.</div>';
      }else h+='<div style="font-size:13.5px;margin-top:3px">Темп по проекту за последние 7 дней: ≈ '+mm(Math.round(cur*7))+' в неделю'+(plan!=null?', по плану ≈ '+mm(Math.round(plan*7)):'')+'.</div>';
      if(p.open.length&&!(fp&&p.g===fp.g))h+='<div class="muted small">Эта цель не в фокусе недели.</div>';
    }
    h+='</div>';shown++;
  });
  if(gs.length>4)h+='<div class="muted small">Ещё целей: '+(gs.length-4)+'.</div>';
  h+='<div class="muted small" style="margin-top:6px">Часы — оценка по минутам запущенных подходов; работа без подходов в расчёт не входит.</div></div>';
  return h;
}

/* ───────── вкладка «График» ───────── */
function valueOf(d,id){
  var rec=root().log[d]||{};
  if(rec[id]!=null)return +rec[id];
  if(id==='focus'){var a=focusAuto(d);if(a>0)return a}
  if(id==='learn'){var a2=learnAuto(d);if(a2>0)return a2}
  return null;
}
var LINKS=[
 {id:'sleep',  yes:function(v){return v>=7},   t:'спал 7 часов и больше'},
 {id:'cardio', yes:function(v){return v>=20},  t:'двигался 20+ минут'},
 {id:'focus',  yes:function(v){return v>=90},  t:'глубокой работы было 1,5 часа и больше'},
 {id:'learn',  yes:function(v){return v>=15},  t:'учил или пробовал новое 15+ минут'},
 {id:'doom',   yes:function(v){return v<=60},  t:'скролла было не больше часа'},
 {id:'stress', yes:function(v){return v<=1.5}, t:'стресс был лёгким'}
];
function linkStats(){
  var ds=loggedDays(),pairs=[];
  ds.forEach(function(d){var c=checkin(addDays(d,1));if(c&&c.energy)pairs.push({d:d,en:+c.energy,mo:+(c.mood||0)})});
  var out=[];
  LINKS.forEach(function(L){
    var yes=[],no=[];
    pairs.forEach(function(p){var v=valueOf(p.d,L.id);if(v==null)return;(L.yes(v)?yes:no).push(p.en)});
    if(yes.length<3||no.length<3)return;
    var my=yes.reduce(function(a,b){return a+b},0)/yes.length,mn=no.reduce(function(a,b){return a+b},0)/no.length;
    if(mn<=0)return;
    out.push({L:L,pct:(my-mn)/mn*100,my:my,mn:mn,ny:yes.length,nn:no.length});
  });
  out.sort(function(a,b){return Math.abs(b.pct)-Math.abs(a.pct)});
  return{n:pairs.length,items:out};
}
function renderChart(){
  var H=history(),h='<div class="card"><h3>⚖ Баланс сил</h3><div id="rg">';
  [14,30].forEach(function(n){h+='<button class="chip'+(n===rangeD?' on':'')+'" data-r="'+n+'">'+n+' дней</button>'});
  h+='</div>';
  var x0=addDays(iso(),-rangeD+1),pts=H.filter(function(p){return p.d>=x0});
  if(pts.length<2){
    h+='<div class="muted" style="padding:16px 0">Для графика нужно хотя бы 2 отмеченных дня за этот период. Отметьте сегодня и вчера на вкладке «Сегодня» (вчера — стрелкой ‹).</div></div>';
  }else{
    h+='<canvas class="ch" id="lc"></canvas><div class="legend"><span><i style="background:var(--accent-green)"></i>Строители</span><span><i style="background:var(--accent-red)"></i>Разрушители</span></div><div class="muted small" id="tip" style="min-height:20px;margin-top:6px">Коснитесь графика, чтобы увидеть день.</div>';
    var mg=0,me=0,plus=0;pts.forEach(function(p){mg+=p.G;me+=p.E;if(p.B>5)plus++});mg/=pts.length;me/=pts.length;
    h+='<div style="font-size:14px;margin-top:6px">За период отмечено дней: <b>'+pts.length+'</b>. В среднем строителей <b class="g">'+R0(mg)+'</b>, разрушителей <b class="r">'+R0(me)+'</b>. Дней с заметным плюсом: <b>'+plus+'</b> из '+pts.length+'.</div></div>';
  }
  var ls=linkStats();
  h+='<div class="card"><h3>🔗 Что даёт энергию на следующий день</h3>';
  if(ls.n<8){
    h+='<div class="muted">Связи появятся, когда будет ≥8 дней, у которых есть чек-ин энергии на следующий день (сейчас: '+ls.n+'). Чек-ин энергии делается в основном приложении; эта карточка сама подхватит данные.</div><div class="prog"><i style="width:'+Math.min(100,ls.n/8*100)+'%"></i></div>';
  }else if(!ls.items.length){
    h+='<div class="muted">Данных пока мало для сравнения: нужно хотя бы по 3 дня «с привычкой» и «без» хотя бы по одной из привычек (отмечено дней с чек-ином: '+ls.n+').</div>';
  }else{
    var mx=Math.max.apply(null,ls.items.map(function(i){return Math.abs(i.pct)}).concat([1]));
    ls.items.slice(0,3).forEach(function(i){
      var up=i.pct>=0;
      h+='<div style="margin-bottom:11px"><div style="font-size:14px">В дни, когда ты <b>'+esc(i.L.t)+'</b>, энергия на следующий день '+(up?'выше':'ниже')+' на <b class="'+(up?'g':'r')+'">'+R0(Math.abs(i.pct))+'%</b></div><div class="bar"><i style="width:'+Math.abs(i.pct)/mx*100+'%;background:var(--accent-'+(up?'green':'red')+')"></i></div><div class="muted small">энергия '+R1(i.my)+' против '+R1(i.mn)+' (дней: '+i.ny+' и '+i.nn+')</div></div>';
    });
    h+='<div class="muted small">Это сравнение средних по вашим '+ls.n+' дням, а не доказательство причины. Чем больше дней, тем надёжнее.</div>';
  }
  h+='</div>';
  main().innerHTML=h;
  $$('#rg .chip').forEach(function(b){b.onclick=function(){rangeD=+b.dataset.r;renderChart()}});
  if(pts.length>=2){
    function xi(d){return diffDays(x0,d)}
    var ticks=[];for(var t=0;t<rangeD;t+=Math.max(1,Math.round(rangeD/5)))ticks.push([t,addDays(x0,t).slice(5)]);
    var c=lineChart($('#lc'),{x0:0,x1:rangeD-1,h:210,ticks:ticks,series:[
      {pts:pts.map(function(p){return[xi(p.d),p.G]}),c:css('--accent-green'),w:2.4,dots:true},
      {pts:pts.map(function(p){return[xi(p.d),p.E]}),c:css('--accent-red'),w:2.4,dots:true}]});
    var cvv=$('#lc');
    function tipAt(ev){var r=cvv.getBoundingClientRect(),px=(ev.clientX||(ev.touches&&ev.touches[0].clientX))-r.left,best=null,bd=1e9;
      pts.forEach(function(p){var dd=Math.abs(c.X(xi(p.d))-px);if(dd<bd){bd=dd;best=p}});
      if(best)$('#tip').innerHTML='<b>'+fmtDay(best.d)+'</b> · строители <span class="g">'+R0(best.G)+'</span> · разрушители <span class="r">'+R0(best.E)+'</span> · баланс <b>'+(best.B>=0?'+':'−')+Math.abs(R0(best.B))+'</b>'}
    cvv.onpointermove=tipAt;cvv.onpointerdown=tipAt;
  }
}

/* ───────── расчёт прогноза и поиск алгоритма ───────── */
function sigOf(base,b){return b+'|'+M.F.map(function(f){return R0(base[f.id]*2)/2}).join(',')}
function computeForecast(){
  var base=baseVector(),b=root().cfg.budget,shocks=M.makeShocks(250,5),o=root().opt,asis=M.strategies(base,b)[0];
  asis.r=M.ensemble(asis.plan,base,shocks,true);
  var opt=null;
  if(o&&o.plan){var pl=o.plan;pl.budget=b;opt={id:'opt',name:'По алгоритму',plan:pl};opt.r=M.ensemble(pl,base,shocks,true)}
  FC={base:base,budget:b,asis:asis,opt:opt,now:M.now(base,b),stale:!!(o&&o.plan&&o.sig!==sigOf(base,b))};
}
function runOptimizer(done){
  var base=baseVector(),b=root().cfg.budget;
  var o=M.optimizer(base,{budget:b,searchN:48,iters:320,finalN:500});
  optRun={o:o,cancel:false};var me=optRun;
  (function loop(){
    if(me.cancel)return;
    var st=o.step(10),bar=$('#optbar'),txt=$('#opttxt');
    if(bar)bar.style.width=(st.it/st.total*100)+'%';
    if(txt)txt.textContent='Алгоритм перебирает пути… '+R0(st.it/st.total*100)+'%';
    if(!st.done){setTimeout(loop,0);return}
    var res=o.result(),r=root();
    r.opt={sig:sigOf(base,b),plan:res.plan,lev:res.lev.map(function(l){return{id:l.id,gain:l.gain,roi:l.roi}}),used:res.used,budget:b,at:Date.now()};
    commit();optRun=null;done();
  })();
}
function optBox(msg,btn){
  return'<div class="card" id="optcard"><h3>🧮 Сценарий «по алгоритму»</h3><div class="muted small" id="opttxt">'+msg+'</div><div class="prog"><i id="optbar"></i></div>'+(btn?'<button class="btn pri" id="runopt">'+btn+'</button>':'')+'</div>';
}

/* ───────── вкладка «5 лет» ───────── */
var TIER=[[82,'Сверхчеловек по вашей шкале','топ-уровень во всех измерениях: быстро учитесь, держите фокус и не ломаетесь под нагрузкой'],[72,'Мастер','сильный во всём, а в главном деле — на уровне, заметном окружающим'],[62,'Сильный профессионал','стабильно выше среднего: фокус держится, энергии хватает и на день, и на развитие'],[50,'Собранный','вы управляете собой чаще, чем обстоятельства управляют вами, но потолок далеко'],[0,'Автопилот','дни похожи друг на друга; усталость и отвлечения съедают большую часть потенциала']];
var WORDS={foc:['внимание рассыпается, трудно держать одну задачу','фокус держится только в удачные дни','устойчивый фокус на 2–3 часа подряд','фокус как инструмент: вход в поток по желанию'],
  mem:['учиться тяжело, новое забывается','учитесь нормально, но медленно','быстро схватываете и хорошо удерживаете новое','учитесь на лету, знания складываются в систему'],
  res:['стресс выбивает надолго','срываетесь в тяжёлые периоды','спокойно переживаете плохие недели','стресс — просто погода, а не климат'],
  ene:['энергии хватает ненадолго','энергия скачет в течение дня','ровная энергия на весь день','запас сил виден даже вечером'],
  mas:['в главном деле вы пока новичок','растёте, но без заметного прорыва','заметный уровень мастерства','экспертный уровень: часы практики стали навыком']};
function band(v){return v<40?0:v<58?1:v<76?2:3}
function brainWord(p){return p<45?'Застой: сильные связи остаются только под старые привычки.':p<60?'Стабильно, но без прироста: мозг держит то, что есть.':p<75?'Гибкость: мозг быстро подстраивается под новое.':'Высокая пластичность: новое усваивается быстро и надолго.'}
function tierOf(v){return TIER.filter(function(t){return v>=t[0]})[0]}
function scenCard(cls,title,sub,s){
  if(!s)return'';
  var f=s.r.dims,t=tierOf(f.tot.p50);
  var h='<div class="scn '+cls+'"><div class="sh">'+title+'</div><div class="muted small">'+sub+'</div><div class="big">'+R0(f.tot.p50)+'<small> из 100</small></div><div class="tn">'+esc(t[1])+'</div><div class="muted small" style="margin-bottom:8px">'+esc(t[2])+'.</div>';
  h+='<div class="ul"><div>🧠 '+brainWord(f.P.p50)+'</div><div>🎯 Фокус: '+WORDS.foc[band(f.foc.p50)]+'.</div><div>⚡ Энергия: '+WORDS.ene[band(f.ene.p50)]+'.</div><div>🏆 Мастерство: '+WORDS.mas[band(f.mas.p50)]+'.</div></div></div>';
  return h;
}

/* что меняет путь Б: объём глубокой работы и какие привычки он растит или убирает */
function pathBLine(B){
  var t=B.plan&&B.plan.target;if(!t)return'';
  if(t.focus!=null)return' Путь Б — это ≈ '+mm(Math.round(t.focus))+' глубокой работы в день (сейчас ≈ '+mm(Math.round(FC.base.focus))+').';
  var ch=[];M.CTRL.forEach(function(id){var f=M.byId[id];if(t[id]!=null&&Math.abs(t[id]-FC.base[id])>=(f.step||1)*.5)ch.push(f.n.toLowerCase())});
  return' Путь Б не меняет объём глубокой работы (≈ '+mm(Math.round(FC.base.focus))+' в день)'+(ch.length?', а меняет: '+ch.slice(0,4).join(', ')+'.':'.');
}
function renderForecast(){
  if(!FC)computeForecast();
  var A=FC.asis,B=FC.opt;
  var h='';
  if(!B&&!optRun)h+=optBox('Чтобы показать второй путь, алгоритм переберёт сотни вариантов (дозы привычек, порядок и темп) и найдёт лучший под ваш лимит времени. Это занимает около полуминуты.','Построить сценарий «по алгоритму»');
  else if(!B)h+=optBox('Алгоритм перебирает пути…','');
  h+='<div class="card"><h3>🔮 Две развилки: через 5 лет</h3><div class="vs">'+scenCard('a','Сценарий А · «Инерция»','Всё остаётся как сейчас',A)+(B?scenCard('b','Сценарий Б · «Сверхчеловек»','Вы идёте по алгоритму',B):'<div class="scn b off"><div class="sh">Сценарий Б · «Сверхчеловек»</div><div class="muted small" style="margin-top:6px">Появится после построения алгоритма.</div></div>')+'</div>';
  if(B){
    var gain=B.r.dims.tot.p50-A.r.dims.tot.p50;
    h+='<div style="font-size:14px;margin-top:10px">Разница между путями: <b class="'+(gain>=0?'g':'r')+'">'+(gain>=0?'+':'−')+Math.abs(R0(gain))+'</b> пунктов индекса. '+(B.r.burnP>.3?'<span class="y">Внимание: у пути Б риск выгореть хотя бы раз — '+R0(B.r.burnP*100)+'%, поэтому идите строго по порядку из вкладки «План».</span>':'Риск выгореть хотя бы раз: путь А — '+R0(A.r.burnP*100)+'%, путь Б — '+R0(B.r.burnP*100)+'%.')+'</div>';
    h+='<canvas class="ch" id="fc" style="margin-top:10px"></canvas><div class="legend"><span><i style="background:#94a3b8"></i>А · Инерция</span><span><i style="background:#22d3ee"></i>Б · По алгоритму</span><span>полоса — разброс 10–90%</span></div><div class="muted small">По горизонтали годы, по вертикали общий индекс «версии себя».</div>';
  }
  h+='</div>';
  if(B){
    h+='<div class="card"><h3>📊 Что изменится</h3><table class="t"><tr><th></th><th>Сейчас</th><th>А</th><th>Б</th></tr>';
    var DM=[['foc','Фокус'],['mem','Обучаемость'],['res','Устойчивость'],['ene','Энергия'],['mas','Мастерство']];
    DM.forEach(function(d){var k=d[0],a=A.r.dims[k].p50,b2=B.r.dims[k].p50;h+='<tr><td>'+d[1]+'</td><td class="muted">'+R0(FC.now[k])+'</td><td>'+R0(a)+'</td><td><b class="'+(b2>=a?'g':'r')+'">'+R0(b2)+'</b></td></tr>'});
    h+='</table><div class="muted small" style="margin-top:6px">Через 5 лет глубокой работы накопится ≈'+R0(A.r.dims.cumF.p50)+' ч (А) против ≈'+R0(B.r.dims.cumF.p50)+' ч (Б).'+pathBLine(B)+'</div></div>';
    var pjF=projList(),fqF=pjF.length?getFocus(pjF):null;h+=goalCard(fqF,fqF?blockPlan(fqF,FC.base):null,pjF);
  }
  h+='<details class="card"><summary>⚙ Сколько времени в день я могу отдавать развитию</summary><div class="muted small" style="margin:8px 0">Подходы, тренировка, обучение, тишина, общение, улица. Сейчас: <b id="bv">'+FC.budget+'</b> мин. Больше не всегда лучше: сверх лимита растёт риск выгорания.</div><input type="range" id="bud" min="60" max="480" step="15" value="'+FC.budget+'" style="width:100%;accent-color:var(--accent-cyan)">'+(B?'<div style="margin-top:10px"><button class="btn" id="rerun">Пересчитать путь Б</button>'+(FC.stale?' <span class="y small">ваши привычки изменились — стоит пересчитать</span>':'')+'</div>':'')+'</details>';
  h+=disclaimer();
  main().innerHTML=h;
  var bud=$('#bud');
  bud.oninput=function(){$('#bv').textContent=this.value};
  bud.onchange=function(){root().cfg.budget=+this.value;commit();FC=null;renderForecast()};
  var ro=$('#runopt');if(ro)ro.onclick=function(){ro.disabled=true;runOptimizer(function(){FC=null;if(tab==='fc')renderForecast()})};
  var rr=$('#rerun');if(rr)rr.onclick=function(){rr.disabled=true;delete root().opt;FC=null;main().insertAdjacentHTML('afterbegin',optBox('Алгоритм перебирает пути…',''));runOptimizer(function(){FC=null;if(tab==='fc')renderForecast()})};
  if(B)lineChart($('#fc'),{x0:0,x1:5,h:220,ticks:[0,1,2,3,4,5].map(function(y){return[y,y+' г']}),series:[
    {pts:A.r.bands.map(function(b,i){return[(i+1)/12,b.p50]}),c:'#94a3b8',w:2},
    {pts:B.r.bands.map(function(b,i){return[(i+1)/12,b.p50]}),c:'#22d3ee',w:3.2,band:B.r.bands.map(function(b,i){return[(i+1)/12,b.p10,b.p90]})}]});
}

/* ───────── вкладка «План» ───────── */
var MICRO={
 sleep:{t:'Ложись на 15 минут раньше обычного',d:.25,s:'+'},
 cardio:{t:'15 минут быстрой ходьбы или лёгкой пробежки',d:15,s:'+'},
 focus:{t:'Один блок на 15 минут глубокой работы без телефона',d:15,s:'+'},
 learn:{t:'15 минут нового: урок, язык, инструмент, незнакомый маршрут',d:15,s:'+'},
 med:{t:'5 минут тишины или дыхания',d:5,s:'+'},
 social:{t:'15 минут живого разговора лицом к лицу',d:15,s:'+'},
 outdoor:{t:'15 минут на улице при дневном свете',d:15,s:'+'},
 alc:{t:'На 1 порцию алкоголя меньше',d:-1,s:'-'},
 doom:{t:'Лента и шорты на 15 минут меньше (таймер на приложение)',d:-15,s:'-'},
 junk:{t:'На 1 порцию сладкого или фастфуда меньше',d:-1,s:'-'},
 nic:{t:'На 2 затяжки или перекура меньше',d:-2,s:'-'}
};
var LEVER_WHY={
 '-':function(f,pts){return'Сейчас сильнее всего тебя разрушает «'+f.n.toLowerCase()+'» ('+sgn(pts)+' к балансу дня). Убрать разрушителя быстрее, чем добавлять новые задачи.'},
 '+':function(f,pts){return'Сейчас больше всего очков роста не хватает по привычке «'+f.n.toLowerCase()+'». Поднять её полезнее, чем распыляться на всё сразу.'}
};
function stepGain(base,id){
  var m=MICRO[id],f=M.byId[id],y={};for(var k in base)y[k]=base[k];
  y[id]=M.clamp(base[id]+m.d,f.min,f.max);
  return M.day(y).B-M.day(base).B;
}
function rankLevers(base,opt){
  var ids=M.CTRL.slice(),gp={};M.gap(base).forEach(function(g){gp[g.id]=g.gain});
  var list=ids.map(function(id){var f=M.byId[id];return{id:id,score:(gp[id]||0)/(f.eff+.25),gain:stepGain(base,id),big:gp[id]||0}});
  if(opt&&opt.plan){ /* порядок из найденного алгоритма главнее: первые в его порядке получают бонус */
    var order=opt.plan.order||[];
    list.forEach(function(l){var oi=order.indexOf(l.id);var t=opt.plan.target[l.id];var moves=t!=null&&Math.abs(t-base[l.id])>=((M.byId[l.id].step||1)*.5);if(oi>=0&&moves)l.score+=10-oi*.5});
  }
  /* рычаги — только основные привычки и те дополнительные, что вы реально отмечали за последние 14 дней */
  var used={};loggedDays().slice(-14).forEach(function(d){var rc=root().log[d]||{};Object.keys(rc).forEach(function(k){if(rc[k]!=null)used[k]=1})});
  list=list.filter(function(l){return(HAB_BY[l.id]&&HAB_BY[l.id].core)||used[l.id]});
  list=list.filter(function(l){return l.big>.3}).sort(function(a,b){return b.score-a.score});
  return list;
}
function weekState(base,opt){
  var r=root(),w=r.week,t=iso();
  if(!w||!w.f||!MICRO[w.f]||diffDays(w.start,t)>=7||diffDays(w.start,t)<0){
    var lv=rankLevers(base,opt);
    w=r.week={f:lv.length?lv[0].id:'sleep',start:t,done:{}};commit();
  }
  if(!w.done)w.done={};
  return w;
}
function renderPlan(){
  if(!FC)computeForecast();
  var o=root().opt,base=FC.base,w=weekState(base,o),f=M.byId[w.f],m=MICRO[w.f],t=iso();
  var dayPts=M.day(base).pts[w.f],gain=stepGain(base,w.f);
  var h='',projs=projList(),fpj=projs.length?getFocus(projs):null;
  if(fpj){
    h+='<div class="card hl"><h3>🎯 Фокус недели: '+esc(fpj.name)+'</h3><div class="muted" style="margin-bottom:6px">Почему он: '+esc(NeuroLink.reason(fpj))+'.</div><div style="font-size:14px;line-height:1.5">'+(fpj.slip?'Верни регулярность: хотя бы <b>4 дня из 7</b> по одному короткому блоку (15–20 минут) в одно и то же время, лучше утром.':fpj.min14>0?'Держи ритм: <b>'+Math.max(4,fpj.days7)+' дней из 7</b> по блоку без отвлечений.':'Начни с одного подхода на 15–20 минут, привязанного к миссии этого проекта.')+'</div><div class="muted small" style="margin:8px 0 4px">Ближайшие шаги:</div><div id="stp">'+stepsHtml(fpj,3)+'</div></div>';
  }
  if(fpj){var bpj=blockPlan(fpj,base);h+=blockCard(fpj,bpj,w)+goalCard(fpj,bpj,projs)}
  else if(projs.length)h+=goalCard(null,null,projs);
  h+='<div class="card'+(fpj?'':' hl')+'"><h3>🎯 Главный рычаг недели</h3><div style="font-size:15px;line-height:1.5">'+f.e+' <b>'+esc(f.n)+'</b><br>'+esc(LEVER_WHY[m.s](f,dayPts))+'</div></div>';
  h+='<div class="card"><h3>👣 Микро-шаг на эту неделю</h3><div style="font-size:15px;margin-bottom:6px"><b>'+esc(m.t)+'</b></div><div class="muted small">Один шаг на 15 минут в день, остальное не трогаем. Оценка эффекта: ≈ <b class="g">+'+R1(Math.max(0,gain))+'</b> к балансу дня.</div>';
  h+='<button class="btn big'+(w.done[t]?' on':'')+'" id="stepDone">'+(w.done[t]?'✅ Сегодня сделано':'Отметить: сделал сегодня')+'</button><div class="dots">';
  for(var i=0;i<7;i++){var di=addDays(w.start,i),dn=!!w.done[di];h+='<span class="dt'+(dn?' on':'')+(di===t?' now':'')+(di>t?' fut':'')+'" title="'+fmtDay(di)+'"></span>'}
  var cnt=Object.keys(w.done).length;
  h+='</div><div class="muted small">Неделя с '+fmtDay(w.start)+' · сделано дней: <b>'+cnt+'</b> из 7. '+(cnt>=5?'Привычка уже закрепляется: можно брать следующий рычаг.':'Цель — хотя бы 5 из 7.')+'</div>';
  h+='<div style="margin-top:8px"><button class="btn" id="nextLev">Взять следующий рычаг</button></div></div>';
  var lv=rankLevers(base,o).filter(function(l){return l.id!==w.f}).slice(0,3);
  if(lv.length){h+='<div class="card"><h3>📋 Потом, по очереди</h3>';lv.forEach(function(l,i){var ff=M.byId[l.id];h+='<div style="margin-bottom:6px;font-size:14px">'+(i+2)+'. '+ff.e+' '+esc(ff.n)+' — '+esc(MICRO[l.id].t.toLowerCase())+'</div>'});h+='<div class="muted small">Не больше одного нового шага за раз: так не срабатывает перегрузка.</div></div>'}
  /* полный маршрут алгоритма — спрятан */
  h+='<details class="card"><summary>🧭 Полный маршрут на 5 лет (для любопытных)</summary><div style="margin-top:10px">';
  if(!o||!o.plan){
    h+='<div class="muted small">Маршрут строится на вкладке «5 лет» (кнопка «Построить сценарий по алгоритму»).</div>';
  }else{
    var pl=o.plan,gap=pl.gap==null?1:pl.gap,order=pl.order||[];
    h+='<table class="t"><tr><th>Привычка</th><th>Сейчас</th><th>Цель</th><th>Старт</th></tr>';
    M.CTRL.forEach(function(id){
      var ff=M.byId[id],tg=pl.target[id];if(tg==null)return;var b=base[id];if(Math.abs(tg-b)<(ff.step||1)*.5)return;
      var oi=order.indexOf(id),st=oi<0?0:oi*gap,good=(ff.k==='+')===(tg>b);
      h+='<tr><td>'+ff.e+' '+esc(ff.n)+'</td><td>'+fmtDose(ff,b)+'</td><td><b class="'+(good?'g':'r')+'">'+fmtDose(ff,tg)+'</b></td><td>'+(st?'мес. '+R1(st):'сразу')+'</td></tr>'});
    h+='</table><div class="muted small" style="margin-top:6px">Вводить новую привычку не чаще, чем раз в '+R1(gap)+' мес.; первые 2 недели — только 30% дозы. Срыв — норма: пропуск 1 дня допустим, второй подряд — нет.'+(FC.stale?' <span class="y">Ваши привычки изменились — пересчитайте маршрут на вкладке «5 лет».</span>':'')+'</div>';
  }
  h+='</div></details>';
  h+=disclaimer();
  main().innerHTML=h;
  wireSteps(main(),renderPlan);wireBlock();
  $('#stepDone').onclick=function(){if(w.done[t])delete w.done[t];else w.done[t]=1;commit();renderPlan()};
  $('#nextLev').onclick=function(){
    var l2=rankLevers(base,o).filter(function(l){return l.id!==w.f});
    var r=root();r.week={f:l2.length?l2[0].id:w.f,start:iso(),done:{}};commit();renderPlan();
  };
}

/* ───────── запуск ───────── */
function show(t){
  tab=t;$$('#tabs button').forEach(function(b){b.classList.toggle('on',b.dataset.t===t)});
  if(t!=='now')stopViz();
  if(optRun&&t!=='fc'&&t!=='plan'){optRun.cancel=true;optRun=null}
  main().scrollTop=0;
  ({now:renderNow,proj:renderProj,chart:renderChart,fc:renderForecast,plan:renderPlan})[t]();
  if(t==='fc'&&FC&&!FC.opt&&!optRun){ /* путь Б строим сам, один раз */
    var ro=$('#runopt');if(ro)ro.click();
  }
}
function init(){
  importInbox();syncTheme();
  $$('#tabs button').forEach(function(b){b.onclick=function(){show(b.dataset.t)}});
  $('#back').onclick=function(){if(host){try{window.parent.closeNeuro()}catch(e){history.back()}}else history.back()};
  updatePill();show('now');
  if(host){
    setInterval(onThemeChange,3000);
    try{new window.parent.MutationObserver(function(){onThemeChange()}).observe(window.parent.document.body,{attributes:true,attributeFilter:['data-theme','class']})}catch(e){}
  }
  document.addEventListener('visibilitychange',function(){if(viz&&tab==='now'){if(document.hidden)viz.stop();else viz.start()}});
  var rz;window.addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(function(){if(tab==='now'&&viz)viz.size();else if(tab!=='now'&&!optRun)show(tab)},200)});
}
window.Neuro={show:show,model:M};
init();
})();
