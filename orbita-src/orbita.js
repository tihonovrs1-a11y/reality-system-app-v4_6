/* ОРБИТА · этапы 2–4: HUD (центральная сфера, астролябий, 6 узлов, лента, телеметрия) и космическая механика
   (параллакс и невесомость, лазерный луч, ударная волна, отклик сферы, WebAudio, клавиши 1–6 / Esc).
   Ничего не переписывает: читает состояние приложения (state, getTodayXp, #hud*), строит собственный слой #orbHud.
   Сфера — существующая «Живая сфера» (#lcOrb): CSS переставляет её в центр, второй WebGL-сцены нет. */
(function(){
'use strict';
var D=document,B=D.body,R=D.documentElement,API=window.RSOrbita||(window.RSOrbita={}),T0=Date.now();
function g(fn){try{return fn()}catch(e){return undefined}}
function f(x){return (+x).toFixed(2)}
function pad(n,w){n=String(Math.max(0,Math.round(n)));while(n.length<w)n='0'+n;return n}
function txt(id){var e=D.getElementById(id);return e?(e.textContent||'').trim():''}
function tab(n){if(typeof window.switchTab==='function')window.switchTab(n)}
function later(fn){window.setTimeout(fn,60)}

/* ── 6 секторов: код, имя, 1.5px-глиф, действие ── */
var S=[
 {c:'01',n:'МИССИИ',  g:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',go:function(){tab('missions')}},
 {c:'02',n:'РИТМ',    g:'<path d="M3 12h4l2-6 3 12 3-9 2 3h4"/>',go:function(){tab('missions');later(function(){var e=D.getElementById('timerDisplay');if(e&&e.scrollIntoView)e.scrollIntoView({block:'center'})})}},
 {c:'03',n:'ПРОГРЕСС',g:'<path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/>',go:function(){tab('season90')}},
 {c:'04',n:'ЛАВКА',   g:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9"/>',go:function(){tab('shop')}},
 {c:'05',n:'РАЗУМ',   g:'<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/>',go:function(){if(typeof window.openCompass==='function')window.openCompass()}},
 {c:'06',n:'СИСТЕМА', g:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="8" cy="17" r="1.8"/>',go:function(){tab('multiverse')}}
];

/* ── узел 07: не сектор, а режим приложения «Только миссии» (дашборд, существующий toggleZen); окна у него нет ── */
var Z={c:'07',n:'ТОЛЬКО МИССИИ',g:'<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M8 9.5l1.6 1.6L12.5 8M8 15.5l1.6 1.6 2.9-3.1M15 10h2.5M15 16h2.5"/>',mode:true};
var NODES=S.concat([Z]),NN=NODES.length,STEP=360/NN;
function nang(k){return (-90+STEP*k)*Math.PI/180}
/* ── «живые узлы»: общий угол орбиты rot (рад), скорость инерции vel, авто-дрейф av ── */
var rot=0,vel=0,av=0,tPrev=0,mx=-1e4,my=-1e4,drag=null,noClick=false,liveOn=true,nst=[],nEls=null,sc={x:0,y:0,d:720},AUTO=2*Math.PI/240;
try{liveOn=localStorage.getItem('rs_orbita_live')!=='0'}catch(e){}
function nangC(k){return nang(k)+rot}
function wrapA(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}
var zenGo=false;
function enterZen(){
  if(typeof window.toggleZen!=='function')return;
  if(g(function(){return state.zenMode}))return;
  zenGo=true;try{window.toggleZen()}finally{zenGo=false}
}

/* ── инструменты вместо плавающих кнопок: звук, голос, ИИ (кликают по прежним кнопкам приложения) ── */
var TOOLS=[
 {src:'sndBtn',  label:'Звук',            g:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>'},
 {src:'aiFabMic',label:'Голосовой ввод',  g:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>'},
 {src:'aiFabBtn',label:'ИИ-помощник',     g:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM18.5 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"/>'}
];
function toolsHtml(){return '<span class="orb-tools">'+TOOLS.map(function(t){return '<button type="button" class="orb-tb" data-src="'+t.src+'" aria-label="'+t.label+'" title="'+t.label+'" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+t.g+'</svg></button>'}).join('')+'</span>'}
function toolClick(b){var el=D.getElementById(b.dataset.src);if(el&&el.click)el.click()}

/* ── разметка ── */
function build(){
  var tk='',i,a,l;
  for(i=0;i<48;i++){a=i*7.5*Math.PI/180;l=i%4===0;
    tk+='<line x1="'+f(Math.sin(a)*392)+'" y1="'+f(-Math.cos(a)*392)+'" x2="'+f(Math.sin(a)*(l?374:383))+'" y2="'+f(-Math.cos(a)*(l?374:383))+'"'+(l?' class="L"':'')+'/>';}
  var mk='';[.3,.55,.8].forEach(function(p){a=(135+270*.75*0+270*p)*Math.PI/180;  /* пороги рангов C/B/A на дуге дня */
    mk+='<line class="mk" x1="'+f(Math.cos(a)*228)+'" y1="'+f(Math.sin(a)*228)+'" x2="'+f(Math.cos(a)*244)+'" y2="'+f(Math.sin(a)*244)+'"/>';});
  var arcs=[[236,'orbA1','url(#orbGrad)'],[210,'orbA2','#38bdf8'],[184,'orbA3','#10b981']].map(function(x){
    return '<circle class="trk" r="'+x[0]+'" pathLength="100" stroke-dasharray="75 25" transform="rotate(135)"/>'+
           '<circle class="val" id="'+x[1]+'" r="'+x[0]+'" pathLength="100" stroke-dasharray="0 100" stroke="'+x[2]+'" transform="rotate(135)"/>';}).join('');
  var nodes=NODES.map(function(s,k){var an=nang(k);
    return '<button type="button" class="orb-node'+(s.mode?' orb-mode':'')+(Math.abs(Math.cos(an))>.82?' hz':'')+(Math.cos(an)>.1?' sr':Math.cos(an)<-.1?' sl':'')+'" data-k="'+k+'" style="--ux:'+f(Math.cos(an))+';--uy:'+f(Math.sin(an))+'" aria-label="'+(s.mode?'Режим '+s.c+': '+s.n+' (дашборд)':'Сектор '+s.c+': '+s.n)+'">'+
      '<span class="orb-disc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+s.g+'</svg></span>'+
      '<i class="orb-b" hidden></i><span class="orb-lab"><em>'+s.c+'</em><span>'+s.n+'</span></span></button>';}).join('');
  var VB='viewBox="-400 -400 800 800" aria-hidden="true"';
  var h=D.createElement('div');h.id='orbHud';h.setAttribute('role','navigation');h.setAttribute('aria-label','Орбита: секторы и режим «Только миссии»');
  h.innerHTML=
   '<header class="orb-ribbon" id="orbRibbon"><span class="orb-brand">ORBITA</span>'+
   '<span class="orb-tl" data-t="xp"><i>XP</i><b></b></span><span class="orb-tl" data-t="rank"><i>РАНГ</i><b></b></span>'+
   '<span class="orb-tl" data-t="streak"><i>СЕРИЯ</i><b></b></span><span class="orb-tl orb-x" data-t="gold"><i>ЗОЛ</i><b></b></span>'+
   '<span class="orb-tl orb-x" data-t="lvl"><i>УР</i><b></b></span><span class="orb-tl orb-x" data-t="res"><i>РЕС</i><b></b></span>'+
   '<span class="orb-tl orb-x" data-t="sets"><i>ПОДХ</i><b></b></span><span class="orb-tl" data-t="sync"><i>SYNC</i><b></b></span>'+toolsHtml()+'</header>'+
   '<div class="orb-main"><div class="orb-stage" id="orbStage">'+
   '<svg class="orb-svg orb-ticks" '+VB+'><g>'+tk+'</g></svg>'+
   '<svg class="orb-svg orb-seg" '+VB+'><circle r="360" pathLength="100" stroke-dasharray="10 2.5"/><circle r="350" pathLength="100" stroke-dasharray="0.4 1.6"/></svg>'+
   '<svg class="orb-svg orb-base" '+VB+'><defs><linearGradient id="orbGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#818cf8"/><stop offset="1" stop-color="#38bdf8"/></linearGradient>'+
   '<radialGradient id="orbCore"><stop offset="0" stop-color="#38bdf8" stop-opacity=".16"/><stop offset=".7" stop-color="#818cf8" stop-opacity=".05"/><stop offset="1" stop-color="#030508" stop-opacity="0"/></radialGradient></defs>'+
   '<circle class="hair" r="330"/><circle class="hair dash" r="300"/>'+arcs+mk+'<g id="orbBeam" class="orb-beam"><line class="b1" pathLength="1"/><line class="b2" pathLength="1"/><circle class="bd" r="4"/></g>'+'<circle class="hair" r="150"/><circle r="146" fill="url(#orbCore)"/></svg>'+
   '<i class="orb-shock"></i><i class="orb-shock"></i><i class="orb-shock"></i>'+nodes+'</div></div>'+
   '<footer class="orb-foot"><div class="orb-readout" id="orbReadout" role="button" tabindex="0" aria-label="Импульс по телеметрии"></div><div class="orb-target" id="orbTarget" aria-live="polite"></div></footer>';
  B.appendChild(h);return h;
}

var perfMode='auto',watching=false,perfDecided=false,quiet=false,lastS=0;
var hud,stage,mode='rest',tTotal=0,last={},cur=null,lastXp=null,acted=false,lastTick=0,shocks=[],si=0,forceOff=false,raf=0,T=0,px=0,py=0,cx=0,cy=0,orb=null;
var mqR=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
function reduce(){return !!(mqR&&mqR.matches)}

/* ── звук: общий AudioContext приложения (window.RSAudio), глобальный выключатель звука соблюдается ── */
function snd(kind){
  var A=window.RSAudio;if(!A||!acted||!A.on())return;
  var t=Date.now();if(kind==='tick'){if(t-lastTick<70)return;lastTick=t}
  try{
    if(kind==='tick')A.tone(2600,0,.035,'sine',.05);
    else if(kind==='capture'){A.tone(392,0,.3,'sine',.10,440);A.tone(784,0,.22,'sine',.055,880)}   /* две гармоники, вверх */
    else if(kind==='return'){A.tone(330,0,.3,'sine',.09,262);A.tone(660,0,.22,'sine',.05,523)}     /* две гармоники, вниз */
    else if(kind==='ping'){A.tone(1760,0,.09,'sine',.04);A.tone(2637,.03,.12,'sine',.025)}
  }catch(e){}
}
/* ── отклик сферы: тихая волна ядра (LivingCore.wave) без собственного «удара» */
function sphereWave(a){var L=window.LivingCore;try{if(L&&L.wave)L.wave(a);else if(L&&L.pulse&&a>=.8)L.pulse(a)}catch(e){}}
/* ── ударная волна: кольцо расходится от сферы ── */
function shock(a){
  if(reduce()||!shocks.length)return;var e=shocks[si++%shocks.length];
  e.style.setProperty('--so',(.3+.5*a).toFixed(2));e.style.setProperty('--ss',(1.7+1.3*a).toFixed(2));
  e.classList.remove('go');void e.offsetWidth;e.classList.add('go');
}
function impulse(a,kind){shock(a);sphereWave(a);if(kind)snd(kind)}
/* ── лазерный луч от сферы к узлу ── */
function beam(k,keep){
  var b=D.getElementById('orbBeam');if(!b)return;if(!keep)b.classList.remove('on');if(k==null)return;
  var d=(stage&&stage.offsetWidth)||720,stop=300-(30*800/d),an=nangC(k),ux=Math.cos(an),uy=Math.sin(an),sd=800/d,st0=nst[k]||{dx:0,dy:0},ex=ux*stop+st0.dx*sd,ey=uy*stop+st0.dy*sd;
  b.querySelectorAll('line').forEach(function(l){l.setAttribute('x1',f(ux*142));l.setAttribute('y1',f(uy*142));l.setAttribute('x2',f(ex));l.setAttribute('y2',f(ey))});
  var c=b.querySelector('circle');c.setAttribute('cx',f(ex));c.setAttribute('cy',f(ey));
  if(!keep){void b.getBoundingClientRect();b.classList.add('on')}
}
/* ── параллакс за курсором + невесомость (один rAF-цикл, только transform) ── */
function active(){return !forceOff&&mode==='rest'&&!D.hidden&&!reduce()&&hud&&hud.offsetWidth>0}
function frame(t){
  raf=requestAnimationFrame(frame);
  var dt=tPrev?Math.min(.05,Math.max(0,((t||0)-tPrev)/1000)):.016;tPrev=t||0;
  var s=(t||0)/1000;cx+=(px-cx)*.06;cy+=(py-cy)*.06;
  var fx=Math.sin(s*.7)*3,fy=Math.sin(s*.53+1.3)*5;
  stage.style.transform='perspective(900px) rotateX('+(-cy*5).toFixed(2)+'deg) rotateY('+(cx*7).toFixed(2)+'deg) translate3d('+fx.toFixed(2)+'px,'+fy.toFixed(2)+'px,0)';
  orb=orb||D.getElementById('lcOrb');
  if(orb){orb.style.setProperty('--orb-fx',(fx+cx*8).toFixed(2)+'px');orb.style.setProperty('--orb-fy',(fy+cy*6).toFixed(2)+'px')}
  liveStep(s,dt);
}
function syncLoop(){
  var on=active();
  if(on&&!raf)raf=requestAnimationFrame(frame);
  else if(!on&&raf){cancelAnimationFrame(raf);raf=0;if(stage)stage.style.transform='';orb=orb||D.getElementById('lcOrb');if(orb){orb.style.removeProperty('--orb-fx');orb.style.removeProperty('--orb-fy')}cx=cy=0;resetLive()}
}
/* вращение по орбите, инерция, магнит к курсору, послойный параллакс и «дыхание» узлов */
function liveStep(s,dt){
  var ok=liveOk(),near=false,k,st,a,tx,ty,tb,nr=.375*sc.d,Rm=Math.max(90,sc.d*.16);
  if(!drag&&vel){rot+=vel*dt;vel*=Math.exp(-dt/.55);if(Math.abs(vel)<.01)vel=0}
  for(k=0;k<NN;k++){
    st=nst[k]||(nst[k]={dx:0,dy:0,bs:1});tx=ty=0;tb=1;
    if(ok&&!drag){
      a=nangC(k);var rx=sc.x+Math.cos(a)*nr,ry=sc.y+Math.sin(a)*nr,ddx=mx-rx,ddy=my-ry,dist=Math.hypot(ddx,ddy),dep=.6+.8*((k*3)%7)/6;
      if(dist<Rm){var w=1-dist/Rm,pull=w*w*14;tx+=ddx/(dist||1)*pull;ty+=ddy/(dist||1)*pull;if(dist<Rm*.8)near=true}
      tx+=cx*10*dep;ty+=cy*8*dep;tb=1+.04*Math.sin(s*1.25+k*.9);
    }
    var q=Math.min(1,dt*8);st.dx+=(tx-st.dx)*q;st.dy+=(ty-st.dy)*q;st.bs+=(tb-st.bs)*q;
  }
  var tv=(ok&&!drag&&cur==null&&!near&&!vel)?AUTO:0;av+=(tv-av)*Math.min(1,dt*2.5);if(Math.abs(av)<1e-5)av=0;
  if(av&&!drag)rot+=av*dt;
  placeNodes();
}
function placeNodes(){
  if(!hud)return;nEls=nEls||hud.querySelectorAll('.orb-node');
  for(var k=0;k<nEls.length;k++){
    var n=nEls[k],st=nst[k]||(nst[k]={dx:0,dy:0,bs:1}),a=nangC(k),c=Math.cos(a),u=Math.sin(a),
        key=c.toFixed(4)+u.toFixed(4)+st.dx.toFixed(1)+st.dy.toFixed(1)+st.bs.toFixed(3);
    if(st.key===key)continue;st.key=key;
    var m=n.style;m.setProperty('--ux',c.toFixed(4));m.setProperty('--uy',u.toFixed(4));m.setProperty('--dx',st.dx.toFixed(1)+'px');m.setProperty('--dy',st.dy.toFixed(1)+'px');m.setProperty('--bs',st.bs.toFixed(3));
    var cl=n.classList;cl.toggle('hz',Math.abs(c)>.82);cl.toggle('sr',c>.1);cl.toggle('sl',c<-.1);
  }
  if(cur!=null)beam(cur,true);
}
function liveOk(){return liveOn&&!reduce()&&!isLite()}
function liveState(){return {on:liveOn,reduced:reduce(),lite:isLite(),active:liveOk(),why:!liveOn?'manual':reduce()?'reduced-motion':isLite()?'lite':'ok'}}
function resetLive(){vel=0;av=0;tPrev=0;for(var k=0;k<nst.length;k++)if(nst[k]){nst[k].dx=0;nst[k].dy=0;nst[k].bs=1}placeNodes()}
/* перетаскивание орбиты: мышь и палец; короткое касание остаётся кликом по узлу */
function pAng(e){return Math.atan2(e.clientY-sc.y,e.clientX-sc.x)}
function dragStart(e){
  if(mode!=='rest'||e.button>0||!stage||drag||!hud||hud.offsetWidth<=0)return;
  var t=e.target,onNode=t.closest&&t.closest('.orb-node'),d=Math.hypot(e.clientX-sc.x,e.clientY-sc.y)/sc.d;
  /* только сама орбита: узлы и пустое поле вокруг сферы (но не лента, строка телеметрии, всплывающие окна) */
  if(!onNode&&!(t===B||t===R||t===stage||t===hud||(t.classList&&t.classList.contains('orb-main'))))return;
  if(t.closest&&t.closest('.orb-ribbon,.orb-foot,.orb-tb'))return;
  if(!onNode&&blocked())return;
  if(!onNode&&(d<.2||d>.56))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:pAng(e),moved:false,h:[{t:Date.now(),r:rot}]};vel=0;av=0;
}
function dragMove(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.moved){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;drag.moved=true;target(null);try{stage.setPointerCapture(e.pointerId)}catch(x){}hud.classList.add('orb-dragging')}
  var a=pAng(e);rot+=wrapA(a-drag.a);drag.a=a;
  var now=Date.now();drag.h.push({t:now,r:rot});while(drag.h.length>2&&now-drag.h[0].t>120)drag.h.shift();
  placeNodes();
}
function dragEnd(e){
  if(!drag||e.pointerId!==drag.id)return;
  var dd=drag;drag=null;hud.classList.remove('orb-dragging');
  if(!dd.moved)return;
  noClick=true;window.setTimeout(function(){noClick=false},0);
  try{stage.releasePointerCapture(dd.id)}catch(x){}
  var h=dd.h,l=h[h.length-1],o=h[0],dt=(l.t-o.t)/1000;
  if(e.type==='pointerup'&&dt>.015&&Date.now()-l.t<90&&!reduce()){vel=Math.max(-7,Math.min(7,(l.r-o.r)/dt))}
  snd('tick');
}
function setText(el,v,k){if(el&&last[k]!==v){last[k]=v;el.textContent=v}}

/* ── обновление телеметрии (раз в секунду, только если вкладка видима) ── */
function update(){
  if(!hud||D.hidden)return;
  var xp=num(g(function(){return getTodayXp()}),0),
      rp=num(g(function(){return state.resourcePoints}),0),
      run=g(function(){return timerRunning})===true,
      rem=num(g(function(){return timerRemaining}),0),v2=0;
  if(run){if(rem>tTotal)tTotal=Math.max(rem,1);v2=tTotal?rem/tTotal:0}else tTotal=0;
  arc('orbA1',xp/100);arc('orbA2',v2);arc('orbA3',rp/100);
  if(lastXp!=null&&xp>lastXp&&mode==='rest'&&hud.offsetWidth>0)impulse(.9,'ping');lastXp=xp;
  hud.querySelectorAll('.orb-tl').forEach(function(e){var t=e.dataset.t,m={xp:'hudXp',rank:'hudRank',streak:'hudStreak',gold:'hudGold',lvl:'hudLvl',res:'hudRes',sets:'hudSets'};
    var v=t==='sync'?(txt('syncSt')||'—'):(txt(m[t])||'—');if(t==='rank')v=v.replace(/^Ранг\s*/i,'');setText(e.lastChild,v,'t'+t);});
  var mm=pad(rem/60|0,2)+':'+pad(rem%60,2);
  (function(){var on=!!g(function(){return state.sfx.on});
    D.querySelectorAll('.orb-tb').forEach(function(b){var s=D.getElementById(b.dataset.src),p=b.dataset.src==='sndBtn'?on:!!(s&&/(^|\s)(rec|on|live|listening|active|recording)(\s|$)/.test(s.className));if(b.getAttribute('aria-pressed')!==String(p))b.setAttribute('aria-pressed',String(p))})})();
  (function(){var d=D.getElementById('orbDtl');if(d){setText(d.querySelector('[data-d=xp]'),pad(xp,3),'dxp');setText(d.querySelector('[data-d=fo]'),run?mm:'--:--','dfo');setText(d.querySelector('[data-d=rs]'),pad(rp,3),'drs')}mirror()})();
  setText(D.getElementById('orbReadout'),'XP '+pad(xp,3)+'/100  ·  ФОКУС '+(run?mm:'--:--')+'  ·  РЕСУРС '+pad(rp,3)+'/100','ro');
  /* бейджи узлов: только когда есть что сказать */
  var done=g(function(){return state.quests.filter(function(q){return isQuestDone(q.id)}).length}),tot=g(function(){return state.quests.length}),
      ch=num(g(function(){return state.chests}),0),sy=g(function(){return rsSyncStatus()})||{};
  badge(0,tot?done+'/'+tot:'');
  badge(1,run?mm:(txt('hudSets')||''));
  badge(2,g(function(){return state.selectedSeasonDay})?'D'+state.selectedSeasonDay:'');
  badge(3,ch>0?'×'+ch:'');
  badge(4,'');
  badge(5,sy.on?(sy.busy?'…':'ON'):'');
}
function num(x,d){return typeof x==='number'&&isFinite(x)?x:d}
function arc(id,v){v=Math.max(0,Math.min(1,v||0));var e=D.getElementById(id),s=f(75*v)+' 100';if(e&&last[id]!==s){last[id]=s;e.setAttribute('stroke-dasharray',s)}}
function badge(k,v){var n=hud.querySelectorAll('.orb-node')[k],b=n&&n.querySelector('.orb-b');if(!b||last['b'+k]===v)return;last['b'+k]=v;b.textContent=v;b.hidden=!v}

/* ── цель: CORE // STANDBY → TARGET // SECTOR ── */
function target(k){
  cur=k;beam(k);
  var t=D.getElementById('orbTarget');if(!t)return;
  t.textContent=k==null?'CORE // STANDBY':(NODES[k].mode?'TARGET // MODE ':'TARGET // SECTOR ')+NODES[k].c+' · '+NODES[k].n;
  hud.querySelectorAll('.orb-node').forEach(function(n,i){n.classList.toggle('is-target',i===k)});
}

function hover(k){if(cur===k)return;target(k);snd('tick');shock(.35);sphereWave(.35)}
/* захват сектора: волна + звук + луч, затем открытие (небольшая хореография; без анимации — сразу) */
function capture(k){
  if(NODES[k]&&NODES[k].mode){target(k);impulse(1,'capture');if(reduce())enterZen();else window.setTimeout(enterZen,220);return}
  if(mode==='open'){snd('capture');API.open(k+1);return}
  target(k);impulse(1,'capture');
  if(reduce())API.open(k+1);else window.setTimeout(function(){API.open(k+1)},220);
}

/* ── режимы: rest (сфера) / open (рабочие панели; в этапе 4 заменятся парящим окном) ── */
function setMode(m){var was=mode;mode=m;B.classList.toggle('orb-rest',m==='rest');B.classList.toggle('orb-open',m==='open');
  var om=hud&&hud.querySelector('.orb-main');if(om){if(m==='open'){om.setAttribute('aria-hidden','true');om.inert=true}else{om.removeAttribute('aria-hidden');om.inert=false}}
  var cw=q1('.container');if(cw&&m==='rest'){cw.removeAttribute('role');cw.removeAttribute('aria-label')}
  if(m==='rest'){target(null);if(window.scrollTo)window.scrollTo(0,0);delete B.dataset.orbS;delete B.dataset.orbSub;delete B.dataset.orbG;curS=0;curSub='';if(hud)hud.querySelectorAll('.orb-node.is-active').forEach(function(n){n.classList.remove('is-active')});if(was==='open'){impulse(.8,'return');if(lastS)focusNode(lastS-1)}}
  layout();update();syncLoop();}
function layout(){var s=D.querySelector('#orbHud .orb-main');if(!s||mode==='none')return;var r=s.getBoundingClientRect();
  if(r.width){sc.x=r.left+r.width/2;sc.y=r.top+r.height/2;sc.d=(stage&&stage.offsetWidth)||sc.d;R.style.setProperty('--orb-cx',f(r.left+r.width/2)+'px');R.style.setProperty('--orb-cy',f(r.top+r.height/2)+'px')}}

API.v='1.4-u3';var stepT=0;API._step=function(n,dt){for(var i=0;i<n;i++){cx+=(px-cx)*.06;cy+=(py-cy)*.06;stepT+=dt;liveStep(stepT,dt)}};API.rotate=function(deg){rot=(+deg||0)*Math.PI/180;placeNodes()};API.rotation=function(){return rot*180/Math.PI};API.live=function(on){if(on===undefined)return liveState();liveOn=!!on;try{if(liveOn)localStorage.removeItem('rs_orbita_live');else localStorage.setItem('rs_orbita_live','0')}catch(e){}if(!liveOn)resetLive();return liveState()};API.perf=function(m){setPerf(m)};API.isLite=isLite;API._kb=kbSync;API.capture=function(k){capture(+k-1)};API.motion=function(on){forceOff=!on;syncLoop()};API.mode=function(){return mode};API.rest=function(){setMode('rest')};API.enter=function(){if(mode!=='open')openSector(curS||1)};
API.sectors=S.map(function(s){return{code:s.c,name:s.n}});API.nodes=NODES.map(function(s){return{code:s.c,name:s.n,mode:!!s.mode}});API.zen=function(){enterZen()};
API.open=function(n,sub){return openSector(n,sub)};API.sector=function(){return {n:curS,sub:curSub}};


/* ═════ ЭТАП 7: лёгкая графика, клавиатура iOS, фокус ═════ */
function isLite(){return R.classList.contains('orb-lite')}
function setPerf(m,auto){
  perfMode=m;R.classList.toggle('orb-lite',m==='lite');
  if(!auto){try{if(m==='auto')localStorage.removeItem('rs_orbita_perf');else localStorage.setItem('rs_orbita_perf',m)}catch(e){}}
  else{try{localStorage.setItem('rs_orbita_perf','lite')}catch(e){}}
}
/* автоопределение: если после открытия кокпита кадры стабильно длиннее 70 мс — переключаемся на лёгкую графику (один раз за сессию) */
function watchPerf(){
  if(perfMode!=='auto'||perfDecided||watching||D.hidden)return;watching=true;
  var ds=[],last=0,t0=0;
  function f(t){
    if(D.hidden||perfMode!=='auto'){watching=false;return}
    if(!t0)t0=t;if(t-t0>1500&&last)ds.push(t-last);last=t;
    if(ds.length<40){requestAnimationFrame(f);return}
    watching=false;perfDecided=true;ds.sort(function(a,b){return a-b});
    if(ds[ds.length>>1]>70){setPerf('lite',true);if(D.getElementById('orbGate'))renderGate()}
  }
  requestAnimationFrame(f);
}
/* клавиатура iOS не сжимает layout-viewport: поднимаем окно на высоту перекрытия через visualViewport */
function kbSync(){var v=window.visualViewport;if(!v)return;var o=Math.max(0,Math.round(window.innerHeight-(v.height+v.offsetTop)));if(o<80)o=0;R.style.setProperty('--orb-kb',o+'px')}
function focusNode(k){var n=hud&&hud.querySelectorAll('.orb-node')[k];if(!n)return;quiet=true;try{n.focus({preventScroll:true})}finally{quiet=false}}

/* ═════ ЭТАП 4: парящее окно сектора, док-переключатель, шлюзы ═════ */
var SUB={3:[['hunter','ОХОТНИК','missions'],['season','СЕЗОН 90','season90'],['skills','НАВЫКИ','skills'],['chron','ХРОНИКА','chronicle'],['ins','АНАЛИТИКА','insights']],
         6:[['worlds','ВСЕЛЕННЫЕ','multiverse'],['utils','УТИЛИТЫ','missions']]};
var TAB={1:'missions',2:'missions',4:'shop',5:'missions'};
var curS=0,curSub='',busy=false,dock=null;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function q1(sel){return D.querySelector(sel)}
function byText(sel,re){return [].slice.call(D.querySelectorAll(sel)).filter(function(e){return re.test(e.textContent||'')})[0]}
/* шлюзы: кнопки-плитки вызывают уже существующие кнопки приложения (они остаются в DOM, скрытые) */
var GATES={
 2:[{t:'Утренний квест',r:function(){return byText('.nav-tab',/Квест/)}}],
 5:[{t:'Компас жизни',r:function(){return D.getElementById('rsCompassBtn')}},{t:'Путь',r:function(){return D.getElementById('rsPathBtn')}},{t:'Нейро',r:function(){return D.getElementById('rsNeuroBtn')}}],
 '6u':[{t:'Профиль',r:function(){return byText('.nav-tab',/Профиль/)}},{t:'Настройки',r:function(){return D.getElementById('rsOpen')}},
  {t:'Экран',r:function(){return q1('[onclick="RSLayout.open()"]')}},{t:'Синхронизация',r:function(){return q1('[onclick="openSync()"]')}},
  {t:'Напоминания',r:function(){return q1('[onclick="openRem()"]')}},{t:'Команды',r:function(){return q1('[onclick="openCmd()"]')}},
  {t:'Список',r:function(){return D.getElementById('simpleBtn')}},{t:'Только миссии',r:function(){return D.getElementById('zenBtn')}},
  {t:'Установить',r:function(){return byText('#hudMore button',/Установить/)}},
  {t:'Звук',r:function(){return D.getElementById('sndBtn')}},{t:'Голосовой ввод',r:function(){return D.getElementById('aiFabMic')}},{t:'ИИ-помощник',r:function(){return D.getElementById('aiFabBtn')}},
  {t:'Живые узлы',fn:function(){API.live(!liveOn);renderGate()},d:function(){var v=liveState();return v.why==='manual'?'Выключены вручную. Нажмите, чтобы вернуть вращение, магнит и «дыхание» узлов':v.why==='reduced-motion'?'Не двигаются: в системе включено «Уменьшение движения». Перетаскивать орбиту можно, без инерции':v.why==='lite'?'Не двигаются: включён облегчённый режим графики. Перетаскивать орбиту можно':'Включены: орбита вращается, узлы тянутся к курсору и «дышат». Орбиту можно крутить пальцем или мышью'}},
  {t:'Лёгкая графика',fn:function(){setPerf(isLite()?'full':'lite');renderGate()},d:function(){return isLite()?'Включена: без размытия окон и вращения колец. Нажмите, чтобы вернуть полную графику':'Выключена. Включите, если интерфейс тормозит'}}]};
function gateKey(){return curS===6?(curSub==='utils'?'6u':''):String(curS)}
function renderGate(){
  var g=D.getElementById('orbGate'),list=GATES[gateKey()]||null;if(!g)return;
  if(!list){g.innerHTML='';delete B.dataset.orbG;return}
  g.innerHTML=list.map(function(x,i){var el=x.r?x.r():null,d=x.d?x.d():((el&&el.getAttribute&&el.getAttribute('title'))||'').replace(/^[^:]{1,40}:\s*/,'');d=d?d.charAt(0).toUpperCase()+d.slice(1):'';
    return '<button type="button" class="orb-tile" data-g="'+i+'"><span class="t">'+esc(x.t)+'</span>'+(d?'<small>'+esc(d)+'</small>':'')+'<i aria-hidden="true">→</i></button>'}).join('');
  B.dataset.orbG='1';
}
function renderDock(){
  if(!dock)return;
  dock.querySelectorAll('.orb-dk').forEach(function(b,i){var on=i+1===curS;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  var sb=D.getElementById('orbSub'),subs=SUB[curS];
  if(!subs){sb.hidden=true;sb.innerHTML=''}
  else{sb.hidden=false;sb.innerHTML=subs.map(function(x){return '<button type="button" class="orb-sb'+(x[0]===curSub?' on':'')+'" data-s="'+x[0]+'" aria-pressed="'+(x[0]===curSub)+'">'+x[1]+'</button>'}).join('')}
  hud.querySelectorAll('.orb-node').forEach(function(n,i){n.classList.toggle('is-active',i+1===curS)});
  var ab=dock.querySelector('.orb-dk.on'),nv=dock.querySelector('.orb-dn');if(ab&&nv&&nv.scrollWidth>nv.clientWidth){nv.scrollLeft=Math.max(0,ab.offsetLeft-(nv.clientWidth-ab.offsetWidth)/2)}
}
function applySector(n,sub){
  curS=n;var subs=SUB[n];curSub=subs?((sub&&subs.some(function(x){return x[0]===sub}))?sub:subs[0][0]):'';
  B.dataset.orbS=String(n);B.dataset.orbSub=curSub;renderDock();renderGate();
  var c=q1('.container');if(c){c.scrollTop=0;c.setAttribute('role','region');c.setAttribute('aria-label','Сектор '+S[n-1].c+' · '+S[n-1].n)}
}
function openSector(n,sub){
  n=+n;if(!S[n-1])return false;
  var first=mode!=='open';
  if(first)setMode('open');
  applySector(n,sub);beam(null);
  var subs=SUB[n],tab=subs?subs.filter(function(x){return x[0]===curSub})[0][2]:TAB[n];
  busy=true;try{tab_(tab)}finally{busy=false}
  if(first&&dock){var ab=dock.querySelector('.orb-dk.on');if(ab){try{ab.focus({preventScroll:true})}catch(e){}}}
  lastS=n;watchPerf();
  return true;
}
function tab_(n){if(typeof window.switchTab==='function')window.switchTab(n)}
/* переход на вкладку «снаружи» (команды, напоминания, клик по старым ссылкам) → подстраиваем сектор */
function syncFromTab(name){
  var n=0,sub='';
  if(name==='shop')n=4;else if(name==='multiverse'){n=6;sub='worlds'}
  else if(name==='season90'||name==='skills'||name==='chronicle'||name==='insights'){n=3;sub={season90:'season',skills:'skills',chronicle:'chron',insights:'ins'}[name]}
  else if(name==='missions'){n=(curS===1||curS===2||curS===5||(curS===3&&curSub==='hunter')||(curS===6&&curSub==='utils'))?curS:1;sub=curSub}
  if(n)applySector(n,sub);
}
function mirror(){
  var ns=D.getElementById('nextStep'),o=D.getElementById('orbNext');
  if(ns&&o&&last.ns!==ns.innerHTML){last.ns=ns.innerHTML;o.innerHTML=ns.innerHTML}
}
function buildDock(){
  var c=q1('.container');if(!c)return;
  var nav=S.map(function(s,k){return '<button type="button" class="orb-dk" data-n="'+(k+1)+'" aria-label="Сектор '+s.c+': '+s.n+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+s.g+'</svg><em>'+s.c+'</em><span>'+s.n+'</span></button>'}).join('');
  dock=D.createElement('div');dock.id='orbDock';
  dock.innerHTML='<div class="orb-dkrow"><button type="button" class="orb-home" id="orbHome">◉ ОРБИТА</button><nav class="orb-dn" aria-label="Секторы">'+nav+'</nav>'+
    '<div class="orb-dtl" id="orbDtl"><span><i>XP</i><b data-d="xp"></b></span><span><i>ФОКУС</i><b data-d="fo"></b></span><span class="orb-x"><i>РЕС</i><b data-d="rs"></b></span></div>'+toolsHtml()+'</div>'+
    '<div class="orb-sub" id="orbSub" hidden></div>';
  c.insertBefore(dock,c.firstChild);
  var g=D.createElement('div');g.id='orbGate';var nx=D.createElement('div');nx.id='orbNext';
  dock.insertAdjacentElement('afterend',nx);nx.insertAdjacentElement('afterend',g);
  c.addEventListener('click',function(e){
    var k=e.target.closest&&e.target.closest('.orb-dk,.orb-sb,.orb-tile,#orbHome,.orb-tb');if(!k||!c.contains(k))return;
    if(k.classList.contains('orb-tb')){toolClick(k);return}
    if(k.id==='orbHome'){setMode('rest')}
    else if(k.classList.contains('orb-dk')){snd('capture');openSector(+k.dataset.n)}
    else if(k.classList.contains('orb-sb')){snd('tick');openSector(curS,k.dataset.s)}
    else if(k.classList.contains('orb-tile')){var it=(GATES[gateKey()]||[])[+k.dataset.g];snd('tick');if(it&&it.fn)it.fn();else{var el=it&&it.r();if(el&&el.click)el.click()}}
  });
}
/* клавиши 1–6 и Esc: не мешают вводу, модальным окнам и оверлеям */
function blocked(){
  if(D.querySelector('.modal-backdrop.open,#cmdk.open,#aiPanel.open,#mvOverlay.open,#lcRoot[data-mode="big"]'))return true;
  var q=D.getElementById('rsMq');if(q&&getComputedStyle(q).display!=='none')return true;
  var p=D.querySelector('.rsp-ov');if(p&&getComputedStyle(p).display!=='none')return true;
  return false;
}
function onKey(e){
  if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||!hud||getComputedStyle(hud).display==='none')return;
  var a=D.activeElement,typing=a&&(/INPUT|TEXTAREA|SELECT/.test(a.tagName)||a.isContentEditable);
  if(typing||blocked())return;
  if(/^[1-6]$/.test(e.key)){capture(+e.key-1);e.preventDefault();e.stopImmediatePropagation()} /* в кокпите 1–6 = секторы; прежние цифровые вкладки приложения не вмешиваются */
  else if(e.key==='Escape'&&mode==='open'){setMode('rest');e.preventDefault()}
}

function init(){
  hud=build();buildDock();stage=D.getElementById('orbStage');shocks=[].slice.call(hud.querySelectorAll('.orb-shock'));
  var act=function(){acted=true};window.addEventListener('pointerdown',act,true);window.addEventListener('keydown',act,true);window.addEventListener('touchend',act,true);
  hud.addEventListener('click',function(e){var tb=e.target.closest('.orb-tb');if(tb){toolClick(tb);return}var n=e.target.closest('.orb-node');if(n)capture(+n.dataset.k);else if(e.target.closest('#orbHome'))setMode('rest');else if(e.target.closest('#orbReadout'))impulse(.7,'ping')});
  hud.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&e.target.id==='orbReadout'){e.preventDefault();impulse(.7,'ping')}});
  hud.addEventListener('pointerover',function(e){var n=e.target.closest('.orb-node');if(n&&e.pointerType!=='touch')hover(+n.dataset.k)});
  hud.addEventListener('pointerout',function(e){var n=e.target.closest('.orb-node');if(n&&!(e.relatedTarget&&n.contains(e.relatedTarget)))target(null)});
  hud.addEventListener('focusin',function(e){var n=e.target.closest('.orb-node');if(n&&!quiet)hover(+n.dataset.k)});
  hud.addEventListener('focusout',function(e){if(e.target.closest('.orb-node'))target(null)});
  window.addEventListener('pointerdown',dragStart);window.addEventListener('pointermove',dragMove);window.addEventListener('pointerup',dragEnd);window.addEventListener('pointercancel',dragEnd);
  hud.addEventListener('click',function(e){if(noClick){e.stopImmediatePropagation();e.preventDefault()}},true);
  D.documentElement.addEventListener('pointerleave',function(){mx=my=-1e4});
  window.addEventListener('keydown',onKey,true);
  /* тема/режим сменились (Орбита ⇄ Ночной разлом ⇄ другие темы): сверяем цикл параллакса с тем, виден ли HUD */
  try{var syncT=0,syncQ=function(){if(syncT)return;syncT=window.setTimeout(function(){syncT=0;syncLoop()},0)},mo=new MutationObserver(syncQ);mo.observe(R,{attributes:true,attributeFilter:['class']});mo.observe(B,{attributes:true,attributeFilter:['data-theme','class']});
    var wz=B.classList.contains('zen-mode');new MutationObserver(function(){var z=B.classList.contains('zen-mode');if(wz&&!z&&mode==='rest'&&hud&&hud.offsetWidth>0){target(null);focusNode(NN-1);impulse(.6,'return')}wz=z}).observe(B,{attributes:true,attributeFilter:['class']})}catch(e){}
  window.addEventListener('pointermove',function(e){if(e.pointerType==='touch')return;px=(e.clientX/window.innerWidth-.5)*2;py=(e.clientY/window.innerHeight-.5)*2;mx=e.clientX;my=e.clientY},{passive:true});
  if(mqR&&mqR.addEventListener)mqR.addEventListener('change',syncLoop);
  if(window.visualViewport){window.visualViewport.addEventListener('resize',kbSync);window.visualViewport.addEventListener('scroll',kbSync);kbSync()}
  var sp='auto';try{sp=localStorage.getItem('rs_orbita_perf')||'auto'}catch(e){}
  if(sp==='lite')setPerf('lite',true);else if(sp==='full')perfMode='full';else watchPerf();
  /* любой программный переход на вкладку (команды, напоминания, напоминалки) выводит из режима покоя */
  var o=window.switchTab;
  if(typeof o==='function'&&!o.__orb){var w=function(nm){if(!zenGo&&Date.now()-T0>2500&&mode==='rest'&&hud&&getComputedStyle(hud).display!=='none')setMode('open');var r=o.apply(this,arguments);if(mode==='open'&&!busy)syncFromTab(nm);return r};w.__orb=1;window.switchTab=w}
  if(window.ResizeObserver)new ResizeObserver(layout).observe(D.getElementById('orbStage'));
  window.addEventListener('resize',layout);window.addEventListener('orientationchange',layout);
  D.addEventListener('visibilitychange',function(){update();syncLoop()});
  window.setInterval(function(){update();syncLoop()},1000);
  setMode('rest');
}
init();
})();
