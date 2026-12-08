/* ───────── ЗВУКИ СКИНОВ: у каждого скина свой набор синтезируемых звуков ─────────
   Ничего не записано заранее. Профиль скина задаёт строй (scale), тембр (t/t2), ударный (im), цвет шума (n),
   регистр (r), скорость (tm), эффекты (rv/dl), дрон (dr), окраску музыки (ms), голос (fs/vw) и фирменный джингл (sg).
   Одни и те же 13 голосов существа (greet, chirp, trill, fanfare, drop…) звучат у каждого скина по-своему. */
const SKS=(function(){
 const A=Aud;
 /* ── строи в центах ── */
 const SCALES={
  alien:[0,150,350,550,700,850,1050,1200], pent:[0,200,400,700,900,1200,1400,1600], minp:[0,300,500,700,1000,1200,1500,1700],
  whole:[0,200,400,600,800,1000,1200,1400], lyd:[0,200,400,600,700,900,1100,1200], dor:[0,200,300,500,700,900,1000,1200],
  phr:[0,100,300,500,700,800,1000,1200], pdom:[0,100,400,500,700,800,1000,1200], dharm:[0,100,400,500,700,800,1100,1200],
  octa:[0,200,300,500,600,800,900,1100], quart:[0,150,300,450,600,750,900,1050], blues:[0,300,500,600,700,1000,1200,1500],
  maj:[0,200,400,500,700,900,1100,1200], harm:[0,386,702,969,1200,1400,1586,1902], sparse:[0,0,700,700,1200,1200,1900,1900],
  hira:[0,200,300,700,800,1200,1400,1500], minor:[0,200,300,500,700,800,1000,1200]
 };
 /* ── профили. t,t2: тембр (sin bell plk sq gls org bow mar kal met cho pls); im: ударный (kick gong wood clang glitch sub);
       n: [тип,частота,Q] шума; ar: рисунок арпеджио (up down zig rand); tm: темп жестов; r: регистр; dr: [волна1,волна2,обертоны,срез];
       ms: [сдвиг тональности, волна пэда, волна баса, срез фильтра музыки, драйв]; fs: сдвиг формант; sg: джингл [[ступень,доля]…] ── */
 const P={
  void:{t:'gls',t2:'met',sc:'hira',im:'sub',n:['bandpass',700,.8],ar:'up',tm:1.15,r:1,a:1.6,d:1.4,rv:1.5,dl:1.2,vb:[4.5,14],dr:['sine','triangle',[1.5,2,3],.8],ms:[0,'sine','sine',3800,0],fs:1,sg:[[0,.4],[3,.4],[7,.9]]},
  neon:{t:'pls',t2:'sq',sc:'pent',im:'kick',n:['highpass',6500,.8],ar:'zig',tm:.85,r:1.35,a:.5,d:.8,rv:.6,dl:1.7,vb:[0,0],dr:['sawtooth','square',[2,3,4.01],1.3],ms:[2,'sawtooth','sawtooth',9000,.2],fs:1.05,sg:[[0,.15],[2,.15],[4,.15],[7,.15],[9,.5]]},
  forest:{t:'mar',t2:'sin',sc:'pent',im:'wood',n:['bandpass',3200,1.4],ar:'rand',tm:.9,r:1.5,a:.6,d:.9,rv:1,dl:.4,vb:[6,30],dr:['triangle','sine',[1.5,2],.55],ms:[-2,'triangle','sine',2600,0],fs:1.1,sg:[[7,.2],[9,.2],[7,.2],[4,.6]]},
  dawn:{t:'bell',t2:'org',sc:'lyd',im:'gong',n:['lowpass',1400,.6],ar:'up',tm:1.3,r:.9,a:2,d:1.5,rv:1.4,dl:.8,vb:[4,10],dr:['triangle','sine',[1.5,2,2.5],.9],ms:[3,'triangle','sine',3400,0],fs:1.02,sg:[[0,.5],[2,.5],[4,.5],[7,1.1]]},
  ocean:{t:'sin',t2:'bow',sc:'dor',im:'sub',n:['lowpass',900,.7],ar:'down',tm:1.4,r:.75,a:2.4,d:1.7,rv:1.8,dl:1,vb:[3,26],dr:['sine','sine',[1.5,2,3],.5],ms:[-4,'sine','sine',1800,0],fs:.94,sg:[[7,.6],[4,.6],[2,.6],[0,1.2]]},
  graphite:{t:'kal',t2:'sq',sc:'sparse',im:'wood',n:['bandpass',1800,2],ar:'zig',tm:.7,r:.9,a:.3,d:.5,rv:.15,dl:.1,vb:[0,0],dr:['triangle','square',[2],.35],ms:[0,'triangle','square',1400,.1],fs:.97,sg:[[0,.12],[2,.12],[0,.4]]},
  cyber:{t:'sq',t2:'met',sc:'pdom',im:'glitch',n:['highpass',5200,1],ar:'rand',tm:.6,r:1.1,a:.2,d:.6,rv:.5,dl:.9,vb:[0,0],dr:['sawtooth','square',[3,4.01,5.02],1.6],ms:[1,'sawtooth','square',7000,.9],fs:1.08,sg:[[0,.1],[1,.1],[4,.1],[5,.1],[7,.45]]},
  dune:{t:'bow',t2:'cho',sc:'pdom',im:'sub',n:['bandpass',500,.6],ar:'down',tm:1.35,r:.6,a:2.2,d:1.8,rv:1.7,dl:.7,vb:[5,34],dr:['sawtooth','sine',[1.5,2,3],.45],ms:[-5,'sawtooth','sine',1600,.1],fs:.82,vw:'о',sg:[[0,.7],[1,.5],[4,.5],[3,1.3]]},
  interstellar:{t:'org',t2:'bell',sc:'minp',im:'sub',n:['lowpass',600,.5],ar:'up',tm:1.6,r:.7,a:2.6,d:2,rv:2.2,dl:.6,vb:[2,8],dr:['sine','sine',[2,3,4,5],.7],ms:[-3,'sine','sine',2200,0],fs:.9,vw:'у',sg:[[0,.8],[4,.8],[7,.8],[9,.8],[12,1.8]]},
  inception:{t:'bow',t2:'met',sc:'minor',im:'sub',n:['lowpass',380,.8],ar:'down',tm:1.2,r:.45,a:.9,d:1.6,rv:1.3,dl:.3,vb:[0,0],dr:['sawtooth','sawtooth',[2,3],.3],ms:[-7,'sawtooth','sawtooth',900,.6],fs:.78,sg:[[0,1.1],[0,1.1],[0,1.4]]},
  bladerunner:{t:'pls',t2:'bell',sc:'minp',im:'kick',n:['bandpass',2400,.9],ar:'zig',tm:1.1,r:.95,a:1.2,d:1.3,rv:1.4,dl:1.9,vb:[5.5,18],dr:['sawtooth','sawtooth',[1.5,2,3],.75],ms:[0,'sawtooth','sawtooth',2600,.15],fs:.96,sg:[[0,.5],[3,.5],[7,.5],[10,1]]},
  tron:{t:'sq',t2:'met',sc:'maj',im:'clang',n:['highpass',7800,.7],ar:'up',tm:.55,r:1.25,a:.15,d:.7,rv:.5,dl:1.3,vb:[0,0],dr:['square','sawtooth',[2,4.01],1.5],ms:[4,'square','sawtooth',9500,.3],fs:1.1,sg:[[0,.08],[2,.08],[4,.08],[7,.08],[9,.08],[11,.3]]},
  matrix:{t:'sq',t2:'pls',sc:'whole',im:'glitch',n:['highpass',8000,1.2],ar:'rand',tm:.45,r:1.45,a:.1,d:.4,rv:.25,dl:.5,vb:[0,0],dr:['square','square',[4.01,6.03],1],ms:[-1,'square','square',6000,.7],fs:1.15,sg:[[5,.07],[3,.07],[7,.07],[1,.07],[6,.07],[0,.35]]},
  olympus:{t:'plk',t2:'cho',sc:'lyd',im:'gong',n:['bandpass',2000,.7],ar:'up',tm:1.1,r:1,a:.8,d:1.6,rv:1.9,dl:.9,vb:[5,20],dr:['triangle','sine',[1.5,2,3,4.01],.8],ms:[2,'triangle','sine',4200,0],fs:1.03,vw:'а',sg:[[0,.3],[4,.3],[7,.3],[11,.3],[14,1.2]]},
  hades:{t:'bow',t2:'met',sc:'phr',im:'gong',n:['lowpass',260,1],ar:'down',tm:1.5,r:.4,a:1.4,d:2,rv:1.4,dl:.5,vb:[3.5,40],dr:['sawtooth','sawtooth',[1.01,2.02],.4],ms:[-8,'sawtooth','sawtooth',700,.8],fs:.72,vw:'о',sg:[[0,1.2],[1,1.2],[0,1.8]]},
  odyssey:{t:'plk',t2:'gls',sc:'dor',im:'wood',n:['bandpass',1200,1],ar:'zig',tm:.95,r:.95,a:.7,d:1.2,rv:1.3,dl:.8,vb:[5.5,16],dr:['triangle','sine',[1.5,2],.6],ms:[-1,'triangle','triangle',3000,0],fs:1,sg:[[0,.35],[2,.35],[4,.35],[2,.35],[0,.9]]},
  ragnarok:{t:'bow',t2:'mar',sc:'minor',im:'kick',n:['bandpass',900,.8],ar:'down',tm:.9,r:.55,a:.5,d:1.1,rv:1.2,dl:.4,vb:[0,0],dr:['sawtooth','square',[2,3],.7],ms:[-6,'sawtooth','sawtooth',2000,.9],fs:.8,vw:'о',sg:[[0,.4],[0,.4],[3,.4],[7,1.2]]},
  anubis:{t:'kal',t2:'cho',sc:'dharm',im:'gong',n:['bandpass',1500,1.5],ar:'zig',tm:1.2,r:.8,a:.9,d:1.5,rv:1.5,dl:1,vb:[4.8,24],dr:['triangle','sine',[1.5,2.01,3],.5],ms:[-2,'triangle','sine',2300,.1],fs:.9,vw:'у',sg:[[0,.5],[1,.5],[4,.5],[5,.5],[4,1.1]]},
  nexus:{t:'gls',t2:'pls',sc:'quart',im:'glitch',n:['bandpass',4200,1.2],ar:'rand',tm:.8,r:1.2,a:.7,d:.9,rv:1.1,dl:1.5,vb:[7,10],dr:['sine','triangle',[2,3,5],1],ms:[3,'triangle','sine',6500,.15],fs:1.06,sg:[[0,.2],[3,.2],[6,.2],[9,.2],[12,.8]]},
  quantum:{t:'bell',t2:'gls',sc:'alien',im:'glitch',n:['highpass',3800,1],ar:'rand',tm:.7,r:1.3,a:.4,d:1.3,rv:1.6,dl:1.4,vb:[8,30],dr:['sine','sine',[1.5,2.7,4.1],1.1],ms:[5,'sine','triangle',7500,.1],fs:1.12,sg:[[7,.12],[2,.12],[5,.12],[0,.12],[6,.12],[3,.12],[7,.7]]},
  cybercore:{t:'met',t2:'sq',sc:'octa',im:'clang',n:['highpass',4800,1.4],ar:'zig',tm:.65,r:.85,a:.2,d:.7,rv:.4,dl:.6,vb:[0,0],dr:['square','sawtooth',[3,5.02],1.2],ms:[-2,'square','sawtooth',5200,.8],fs:.92,sg:[[0,.12],[3,.12],[0,.12],[6,.12],[3,.5]]},
  orbital:{t:'org',t2:'sin',sc:'maj',im:'sub',n:['lowpass',1100,.5],ar:'up',tm:1.25,r:1.1,a:1.8,d:1.5,rv:1.7,dl:.9,vb:[2.5,9],dr:['sine','triangle',[2,3,4],.85],ms:[4,'sine','sine',3000,0],fs:1,vw:'о',sg:[[0,.6],[4,.6],[7,.6],[12,1.4]]},
  swiss:{t:'sin',t2:'sin',sc:'sparse',im:'wood',n:['bandpass',2600,3],ar:'up',tm:.75,r:1.15,a:.2,d:.35,rv:.08,dl:.05,vb:[0,0],dr:['sine','sine',[2],.4],ms:[0,'sine','sine',1800,0],fs:1,sg:[[0,.2],[4,.2],[0,.5]]},
  liquidglass:{t:'gls',t2:'sin',sc:'whole',im:'gong',n:['bandpass',1800,2.5],ar:'down',tm:1,r:1.2,a:1.1,d:1.2,rv:1.8,dl:1.1,vb:[5,22],dr:['sine','sine',[2.76,5.4],.9],ms:[1,'sine','triangle',5000,0],fs:1.05,sg:[[7,.25],[5,.25],[2,.25],[0,.25],[5,.9]]},
  monolith:{t:'sin',t2:'org',sc:'sparse',im:'sub',n:['lowpass',200,.7],ar:'down',tm:1.7,r:.4,a:1.6,d:2.4,rv:2,dl:.3,vb:[0,0],dr:['sine','sine',[2],.3],ms:[-9,'sine','sine',600,.4],fs:.7,vw:'у',sg:[[0,2.2]]},
  aurora:{t:'cho',t2:'bell',sc:'lyd',im:'gong',n:['bandpass',1000,.5],ar:'up',tm:1.5,r:1.05,a:2.5,d:1.8,rv:2.2,dl:1.1,vb:[4,18],dr:['triangle','sine',[1.5,2,3,5],.8],ms:[3,'triangle','sine',3600,0],fs:1.08,vw:'а',sg:[[0,.8],[4,.8],[6,.8],[9,1.6]]},
  noir:{t:'bow',t2:'kal',sc:'blues',im:'wood',n:['bandpass',2200,1.1],ar:'zig',tm:1.05,r:.7,a:.8,d:1.2,rv:.9,dl:1.3,vb:[5.2,38],dr:['sawtooth','triangle',[1.5,2],.45],ms:[-3,'triangle','sawtooth',1500,.2],fs:.88,vw:'о',sg:[[0,.4],[3,.4],[5,.4],[6,.4],[5,1]]},
  darts:{t:'plk',t2:'mar',sc:'maj',im:'clang',n:['bandpass',3600,1],ar:'zig',tm:.6,r:1.3,a:.25,d:.5,rv:.5,dl:.3,vb:[0,0],dr:['triangle','square',[2,3],.8],ms:[2,'triangle','triangle',4800,.1],fs:1.04,sg:[[0,.1],[4,.1],[7,.1],[12,.1],[7,.2],[12,.5]]},
  animeneon:{t:'bell',t2:'gls',sc:'hira',im:'glitch',n:['highpass',5200,1.4],ar:'zig',tm:.85,r:1.25,a:.3,d:.9,rv:1.1,dl:.6,vb:[5,18],dr:['sine','triangle',[2,3.01,5],.7],ms:[3,'triangle','sine',6200,.25],fs:1.08,sg:[[0,.12],[3,.12],[5,.12],[7,.12],[10,.2],[12,.6]]}
 };
 const DEFAULT=P.void;
 /* ── состояние ── */
 let cur='void', K=P.void, first=true, lastJ=0;
 const SC=()=>SCALES[K.sc]||SCALES.alien;
 const hz=(lv,deg)=>{ const s=SC(), n=s.length, o=Math.floor(deg/n), i=((deg%n)+n)%n; return 330*K.r*(lv?lv.f0:1)*Math.pow(2,(s[i]+1200*o)/1200); };
 const bus=()=>A.bus(A.master,.5*K.rv,.3*K.dl);
 /* ── тембры: одна нота выбранным инструментом ── */
 function note(tb,f,t,dur,pk,pan,dest){
  const d=dur*K.d, at=Math.max(.004,.012*K.a), o={t,f,dur:d,peak:pk,att:at,pan:pan,dest:dest};
  switch(tb){
   case 'sin': A.tone(Object.assign(o,{type:'sine',vib:K.vb[0]||0,vibD:K.vb[1]||0})); break;
   case 'bell': A.tone(Object.assign(o,{type:'sine',fm:3.5,fmI:f*.9,dur:d*1.6})); A.tone({t,type:'sine',f:f*2.01,dur:d*.9,peak:pk*.35,att:at,dest,pan}); break;
   case 'plk': A.tone(Object.assign(o,{type:'triangle',att:.004,filt:{f:f*7,f2:f*1.2,q:1.2}})); break;
   case 'sq': A.tone(Object.assign(o,{type:'square',att:.003,peak:pk*.55,dur:d*.7,filt:{f:f*5,f2:f*2,q:.8}})); break;
   case 'gls': [1,2.76,5.4].forEach((r,i)=>A.tone({t,type:'sine',f:f*r,dur:d*(1.3-i*.25),peak:pk/(1+i*1.4),att:at,dest,pan})); break;
   case 'org': [1,2,3,4].forEach((r,i)=>A.tone({t,type:'sine',f:f*r,dur:d*1.1,peak:pk*.8/(i*1.2+1),att:at*3,dest,pan,vib:K.vb[0]||0,vibD:K.vb[1]||0})); break;
   case 'bow': A.tone(Object.assign(o,{type:'sawtooth',att:Math.max(.05,.12*K.a),dur:d*1.2,peak:pk*.7,vib:K.vb[0]||5,vibD:K.vb[1]||20,filt:{f:f*3.2,f2:f*1.6,q:1.5}})); break;
   case 'mar': A.tone(Object.assign(o,{type:'sine',att:.003,dur:d*.7})); A.tone({t,type:'sine',f:f*4,dur:d*.18,peak:pk*.5,att:.002,dest,pan}); break;
   case 'kal': A.tone(Object.assign(o,{type:'triangle',att:.003,dur:d*.8})); A.tone({t,type:'sine',f:f*5.9,dur:d*.12,peak:pk*.4,att:.002,dest,pan}); break;
   case 'met': A.tone(Object.assign(o,{type:'sine',fm:1.414,fmI:f*1.8,dur:d*1.1})); A.tone({t,type:'square',f:f*2.02,dur:d*.25,peak:pk*.12,att:.002,dest,pan,filt:{type:'highpass',f:1800,q:1}}); break;
   case 'cho': A.voiceNote({t,f,dur:Math.max(.2,d*1.3),vowel:K.vw||'а',vol:pk*1.8,vib:K.vb[1]||16,vibHz:K.vb[0]||5,fs:1,dest:dest||A.vocBus,pan:pan,voices:2,breath:.1}); break;
   case 'pls': A.tone(Object.assign(o,{type:'sawtooth',att:.005,dur:d*.9,filt:{type:'bandpass',f:f*2,f2:f*5,q:3}})); break;
   default: A.tone(Object.assign(o,{type:'sine'}));
  }
 }
 /* ── ударные ── */
 function impact(kind,t,vol,dest){
  vol=vol||.6; const d=dest||A.sfxBus;
  switch(kind){
   case 'gong': [1,1.52,2.38,3.3,4.7].forEach((r,i)=>A.tone({t,type:'sine',f:110*K.r*r,dur:(2.6-i*.3)*K.d,peak:vol*.5/(i+1),att:.01,dest:d})); A.noise({t,type:'bandpass',f:900,q:.7,dur:.4,peak:vol*.15,att:.004,dest:d}); break;
   case 'wood': A.noise({t,type:'bandpass',f:1100*K.r,q:3,dur:.07,peak:vol*.45,att:.001,dest:d}); A.tone({t,type:'sine',f:420*K.r,f2:210*K.r,dur:.1,peak:vol*.5,att:.002,dest:d}); break;
   case 'clang': A.tone({t,type:'sine',f:520*K.r,fm:1.5,fmI:900,dur:.7,peak:vol*.35,att:.002,dest:d}); A.noise({t,type:'highpass',f:4000,dur:.18,peak:vol*.25,att:.001,dest:d}); break;
   case 'glitch': for(let i=0;i<5;i++) A.noise({t:t+i*.045,type:'bandpass',f:rnd(400,6000),q:rnd(2,8),dur:.035,peak:vol*.4,att:.001,dest:d}); A.tone({t,type:'square',f:90*K.r,f2:45,dur:.18,peak:vol*.3,att:.002,dest:d}); break;
   case 'sub': A.tone({t,type:'sine',f:90*K.r,f2:30,dur:1.1*K.d,peak:vol*.9,att:.006,dest:d}); A.noise({t,type:'lowpass',f:700,f2:80,dur:.8,peak:vol*.3,att:.004,dest:d}); break;
   default: A.tone({t,type:'sine',f:150*K.r,f2:42,dur:.24,peak:vol,att:.003,dest:d}); A.noise({t,type:'lowpass',f:2000,dur:.05,peak:vol*.25,att:.002,dest:d});
  }
 }
 const nz=(t,dur,pk,rise,f2)=>A.noise({t,type:K.n[0],f:K.n[1],f2:f2,q:K.n[2],dur:dur*K.d,peak:pk,att:rise});
 const order=(n)=>{ const a=Array.from({length:n},(_,i)=>i); if(K.ar==='down') a.reverse(); else if(K.ar==='zig') a.sort((x,y)=>((x%2)-(y%2))||(x-y)); else if(K.ar==='rand') a.sort(()=>Math.random()-.5); return a; };
 /* ── 13 голосов существа ── */
 const VO={
  greet(lv){ const t=A.ctx.currentTime, d=[0,2,4]; d.forEach((g,i)=>note(K.t,hz(lv,g),t+i*.3*K.tm,1.1,.22,rnd(-.3,.3))); note(K.t2,hz(lv,0)/2,t,1.6,.14); nz(t,1.3,.05,.5); },
  purr(lv){ const t=A.ctx.currentTime,c=A.ctx,o=c.createOscillator(),g=c.createGain(),l=c.createOscillator(),lg=c.createGain(); o.type=K.dr[0]; o.frequency.value=78*K.r*lv.f0; l.frequency.value=18+K.tm*8; lg.gain.value=.2;
   g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.3,t+.4*K.a); g.gain.exponentialRampToValueAtTime(.0001,t+2.2*K.d); l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(A.sfxBus); o.start(t); l.start(t); o.stop(t+2.4*K.d); l.stop(t+2.4*K.d); nz(t,2,.05,.4); },
  sigh(lv){ const t=A.ctx.currentTime; nz(t,2.2,.12,.8,K.n[1]*.35); note(K.t,hz(lv,0)/2,t,2.2,.14); },
  chirp(lv){ const t=A.ctx.currentTime,n=3+((Math.random()*3)|0),sc=SC().length; for(let i=0;i<n;i++){ const g=2+((Math.random()*sc)|0); note(i%2?K.t2:K.t,hz(lv,g),t+i*.1*K.tm,.2,.2,rnd(-.6,.6)); } },
  trill(lv){ const t=A.ctx.currentTime,n=lv.v>3?12:8,g=2+((Math.random()*3)|0); for(let i=0;i<n;i++) note(i%2?K.t2:K.t,hz(lv,g+(i%2?1:0)+(i>>2)),t+i*.065*K.tm,.14,.18,rnd(-.8,.8)); },
  growl(lv){ const t=A.ctx.currentTime; impact('sub',t,.5); A.tone({t,type:K.dr[1]==='sine'?'sawtooth':K.dr[1],f:62*K.r*lv.f0,f2:48*K.r*lv.f0,dur:.9*K.d,peak:.32,fm:.5,fmI:120,vib:30,vibD:60,filt:{f:700,f2:300,q:6}}); nz(t,.8,.12,.02); },
  drop(lv){ const t=A.ctx.currentTime,b=t+.38; nz(t,.38,.3,.3,K.n[1]*5); impact(K.im,b,.8); A.tone({t:b,type:K.dr[0],f:49*K.r*lv.f0,dur:1.4*K.d,peak:.35,att:.02,filt:{f:1100,f2:200,q:6}}); },
  panic(lv){ const t=A.ctx.currentTime,sc=SC().length; for(let i=0;i<10;i++) note(K.t2,hz(lv,3+((Math.random()*sc)|0)+1),t+i*.05*K.tm,.09,.15,rnd(-1,1)); },
  whimper(lv){ const t=A.ctx.currentTime; note(K.t,hz(lv,0),t,1.2,.24); A.tone({t:t+.5,type:'sine',f:hz(lv,-2),f2:hz(lv,-4),dur:1*K.d,peak:.14,att:.1,vib:5,vibD:50}); },
  fanfare(lv){ const t=A.ctx.currentTime,deg=order(5).map(x=>[0,2,4,7,9][x]); deg.forEach((g,i)=>{ note(K.t,hz(lv,g-4),t+i*.13*K.tm,1,.2); note(K.t2,hz(lv,g),t+i*.13*K.tm,1,.12); }); impact(K.im,t,.25); },
  riser(lv){ const t=A.ctx.currentTime,b=t+1.2; nz(t,1.2,.4,1,K.n[1]*6); A.tone({t,type:K.dr[0],f:80*K.r,f2:1400*K.r,dur:1.2,peak:.22,att:1}); impact(K.im,b,.85); for(let i=0;i<lv.v;i++) note(K.t,hz(lv,i*2-3),b,2.2,.1,rnd(-.7,.7)); },
  thump(){ impact(K.im,A.ctx.currentTime,.55); },
  coin(lv){ const t=A.ctx.currentTime; note(K.t2,hz(lv,6),t,.12,.1); note(K.t2,hz(lv,9),t+.07*K.tm,.3,.1); }
 };
 /* ── подставить профиль скина на время вызова (все звуки планируются сразу, поэтому это безопасно) ── */
 function withKit(id,fn){ const old=K; if(id&&P[id]) K=P[id]; try{ return fn(); } finally{ K=old; } }
 /* ── фирменный джингл скина ── */
 function jingle(id){
  if(!A.ensure()) return;
  withKit(id,()=>{ const t0=A.ctx.currentTime+.03; let t=t0;
   (K.sg||[]).forEach(s=>{ note(K.t,hz(null,s[0]),t,Math.max(.25,s[1]*1.6),.2,0); if(K.t2!==K.t) note(K.t2,hz(null,s[0])*2,t,s[1]*1.2,.07,0); t+=s[1]*K.tm; });
   impact(K.im,t0,.18); });
 }
 /* ── включено ли ── */
 const st=()=>{ try{ return SKN.api&&SKN.api.sndOn?SKN.api.sndOn():true; }catch(e){ return true; } };
 const active=()=>st();
 /* ── дрон, тембр голоса, окраска музыки ── */
 function applyDrone(d){ if(!d||!active()) return; try{ d.o1.type=K.dr[0]; d.o2.type=K.dr[1]; d.sub.type='sine'; d.harm.forEach((h,i)=>{ h.r=K.dr[2][i%K.dr[2].length]*(1+Math.floor(i/K.dr[2].length)*.5); }); }catch(e){} }
 let mfx=null;
 function musicFx(ctx,input,output){
  /* между музыкальной шиной и мастером: тональный фильтр и драйв скина */
  const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=K.ms[3]; f.Q.value=.7;
  const ws=ctx.createWaveShaper(), dry=ctx.createGain(), wet=ctx.createGain(), sum=ctx.createGain();
  ws.curve=A.curve(10+K.ms[4]*60); dry.gain.value=1-K.ms[4]*.5; wet.gain.value=K.ms[4]*.5;
  input.connect(f); f.connect(dry); f.connect(ws); ws.connect(wet); dry.connect(sum); wet.connect(sum); sum.connect(output);
  mfx={f,ws,dry,wet}; return f;
 }
 function retuneMusicFx(){ if(!mfx||!A.ctx) return; const t=A.ctx.currentTime; try{ mfx.f.frequency.setTargetAtTime(K.ms[3],t,.4); mfx.ws.curve=A.curve(10+K.ms[4]*60); mfx.dry.gain.setTargetAtTime(1-K.ms[4]*.5,t,.4); mfx.wet.gain.setTargetAtTime(K.ms[4]*.5,t,.4); }catch(e){} }
 /* ── хук для audio.js / music.js ── */
 const hook={
  play(name,lv){ if(!active()||!VO[name]) return false; lv=lv||{f0:1,v:1}; try{ VO[name](lv); return true; }catch(e){ console.warn('skin sfx',name,e); return false; } },
  laugh(){ return active()?{f:K.r>.8?K.r:K.r*1.2,fs:K.fs,vowel:K.vw||null,wave:K.t}:null; },
  fs(){ return active()?K.fs:1; },
  vib(){ return active()?K.vb:null; },
  droneBuild:applyDrone, droneRoot(){ return active()?Math.pow(2,(K.ms[0])/12):1; }, droneCut(){ return active()?K.dr[3]:1; },
  mtype(type,role){ if(!active()) return type; const w=role==='bass'?K.ms[2]:K.ms[1]; return w||type; },
  mkey(){ return active()?K.ms[0]:0; },
  mrv(){ return active()?K.rv:1; }, mdl(){ return active()?K.dl:1; },
  mfx(ctx,inp,out){ return active()?musicFx(ctx,inp,out):(inp.connect(out),null); }
 };
 A.hook=hook;
 /* ── смена скина: перенастроить дрон и музыку, сыграть джингл ── */
 function onSkin(id,quiet){
  const p=P[id]; if(!p) return; const boot=first; first=false; if(id===cur&&!boot) return; cur=id; K=p;
  try{ if(A.ctx){ A.reDrone&&A.reDrone(); retuneMusicFx(); } }catch(e){}
  if(boot) return;
  const now=performance.now(); if(quiet||!active()||!A.ready||now-lastJ<1500) return; lastJ=now;
  try{ jingle(id); }catch(e){ console.warn('skin jingle',e); }
 }
 function init(id){ if(P[id]){ cur=id; K=P[id]; } }
 /* ── демонстрация ── */
 const NAMES=['greet','chirp','trill','purr','sigh','whimper','panic','growl','thump','coin','fanfare','drop','riser'];
 const GAP={greet:1500,purr:2000,sigh:1900,fanfare:1500,drop:2400,riser:3000,growl:1300};
 let demoT=[];
 function demoStop(){ demoT.forEach(clearTimeout); demoT=[]; }
 function demo(which,id){
  if(!A.ensure()) return 0; demoStop(); id=id||cur;
  if(which==='sig'){ jingle(id); return 1; }
  const lv={f0:1,v:3}; let dly=0;
  NAMES.forEach(n=>{ demoT.push(setTimeout(()=>withKit(id,()=>{ try{ VO[n](lv); }catch(e){ console.warn('demo',n,e); } }),dly)); dly+=GAP[n]||800; });
  return dly;
 }
 /* отпечаток набора: по нему видно, чем скины отличаются */
 const fingerprint=id=>{ const p=P[id]; return p?[p.t,p.t2,p.sc,p.im,p.n.join(),p.ar,p.tm,p.r,p.a,p.d,p.rv,p.dl,p.dr.join('|'),p.ms.join(),p.fs,p.vw||'',JSON.stringify(p.sg)].join('/'):''; };
 const info=id=>{ const p=P[id]||DEFAULT; const T={sin:'синус',bell:'FM-колокол',plk:'щипок',sq:'пульс',gls:'стекло',org:'орган',bow:'смычок',mar:'маримба',kal:'калимба',met:'металл',cho:'хор',pls:'аналоговый синт'}, I={kick:'бочка',gong:'гонг',wood:'дерево',clang:'лязг',glitch:'глитч',sub:'саб-удар'};
  const S={alien:'инопланетный',pent:'пентатоника',minp:'минорная пентатоника',whole:'целотонный',lyd:'лидийский',dor:'дорийский',phr:'фригийский',pdom:'фригийский доминантный',dharm:'гармонический двойной',octa:'уменьшённый',quart:'четвертитоновый',blues:'блюзовый',maj:'мажор',harm:'натуральный (обертоны)',sparse:'разрежённый',hira:'хирадзёси',minor:'минор'}; return (T[p.t]||p.t)+' + '+(T[p.t2]||p.t2)+', строй: '+(S[p.sc]||p.sc)+', удар: '+(I[p.im]||p.im); };
 return {P,SCALES,VO,hook,onSkin,init,demo,demoStop,jingle,info,fingerprint,note,impact,withKit,NAMES,get current(){return cur;},get kit(){return K;},list:()=>Object.keys(P)};
})();
