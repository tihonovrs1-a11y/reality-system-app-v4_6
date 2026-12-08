/* ───────── СКИНЫ СФЕРЫ: свой для каждой темы и вселенной ─────────
   Скин включается сам по теме приложения (body[data-theme]) и плавно перетекает в другой.
   mot — узор на оболочке (см. motif() в gl.js), sup — форма тела (2 = шар, 10 = куб, 1.5 = пирамида),
   cage — клетка вокруг сферы (0 сетка, 1 куб, 2 октаэдр, 3 икосаэдр, 4 гиро-кольца),
   ps — частицы (0 облако, 1 вертикальные потоки, 2 орбитальный пояс), pd — направление (−1 вниз, +1 вверх). */
const SKN=(function(){
 const H=hex2rgb;
 const SK=o=>Object.assign({n:'',pal:['#101828','#3b82f6','#e0f2fe'],mix:.8,mot:0,ms:8,mt:1,ma:.85,mc:'#ffffff',md:'#ffffff',
  sup:2,amp:1,freq:1,spike:1,fil:1,irid:1,win:0,fres:1,cage:0,cm:0,ps:0,pd:-1,psp:.2,pm:0,pc:0,glow:1},o);
 const LIST={
  /* ── базовые темы ── */
  void:SK({n:'Ночной разлом',pal:['#0b1030','#4c6fff','#9be7ff'],mix:.4,mot:6,ms:6,ma:.32,mc:'#7aa2ff',md:'#c4b5fd'}),
  neon:SK({n:'Неон',pal:['#2a0a3a','#d946ef','#22d3ee'],mix:.85,mot:1,ms:10,ma:.85,mc:'#22d3ee',md:'#f0abfc',fil:.5,irid:1.3,cage:3,cm:.12}),
  forest:SK({n:'Лес',pal:['#05180d','#10b981','#bef264'],mix:.85,mot:19,ms:8,ma:.9,mc:'#bef264',md:'#fde047',amp:1.2,freq:.8,fil:.6,ps:1,pd:1,psp:.07,pm:.5,pc:.35}),
  dawn:SK({n:'Рассвет',pal:['#2b0d0d','#f97316','#fde68a'],mix:.85,mot:20,ms:12,ma:.85,mc:'#fbbf24',md:'#fb7185',glow:1.1,amp:.8}),
  ocean:SK({n:'Океан',pal:['#04182b','#0ea5e9','#99f6e4'],mix:.85,mot:18,ms:6,ma:.9,mc:'#99f6e4',md:'#7dd3fc',win:.12,amp:.8,freq:.7,fres:1.3,ps:1,pd:1,psp:.1,pm:.5,pc:.35}),
  graphite:SK({n:'Графит',pal:['#101012','#71717a','#fafafa'],mix:.88,mot:21,ms:6,ma:.8,mc:'#e4e4e7',md:'#a1a1aa',sup:2.4,amp:.5,fil:.25,irid:.2,cage:2,cm:.1}),
  cyber:SK({n:'Киберпанк',pal:['#12031f','#ff2a6d','#05d9e8'],mix:.88,mot:4,ms:8,ma:.9,mc:'#05d9e8',md:'#fcee0a',sup:3,spike:1.3,fil:.5,cage:1,cm:.14}),
  /* ── кино ── */
  dune:SK({n:'Дюна',pal:['#2a1606','#c8842a','#ffd68a'],mix:.88,mot:5,ms:6,ma:.9,mc:'#ffe0a3',md:'#ff9b3a',amp:1.2,freq:.7,fil:.15,irid:.1,cage:2,cm:.14,ps:1,pd:1,psp:.12,pm:.55,pc:.45}),
  interstellar:SK({n:'Интерстеллар',pal:['#05060e','#e0903c','#fff1d6'],mix:.88,mot:6,ms:7,ma:.9,mc:'#ffd9a0',md:'#ffffff',amp:.35,fil:.3,irid:.25,fres:1.5,ps:2,pd:1,psp:.2,pm:.6,pc:.5}),
  inception:SK({n:'Начало',pal:['#0b1220','#5d7aa6','#e6efff'],mix:.88,mot:7,ms:6,ma:.85,mc:'#cfe0ff',md:'#7f9bc9',sup:5,amp:.15,spike:.3,fil:.2,cage:1,cm:.2}),
  bladerunner:SK({n:'Бегущий по лезвию',pal:['#0a0614','#ff3e7f','#2de2e6'],mix:.88,mot:4,ms:10,ma:.9,mc:'#2de2e6',md:'#ff9d3e',amp:.8,fil:.45,ps:1,pd:-1,psp:.55,pm:.55,pc:.5}),
  tron:SK({n:'Трон',pal:['#02070d','#16c7ff','#fff2c8'],mix:.9,mot:1,ms:12,ma:1,mc:'#27e1ff',md:'#ff9f1c',amp:.1,fil:.15,irid:.1,cage:3,cm:.2,ps:2,pd:1,psp:.2,pm:.55,pc:.45}),
  matrix:SK({n:'Матрица',pal:['#000d03','#00a63a','#b6ffc8'],mix:.9,mot:3,ms:10,ma:1,mc:'#00ff6a',md:'#eaffee',amp:.3,fil:.1,irid:0,ps:1,pd:-1,psp:.6,pm:.6,pc:.55}),
  /* ── мифы ── */
  olympus:SK({n:'Олимп',pal:['#8a93a8','#e9eefb','#ffe9a8'],mix:.85,mot:8,ms:8,ma:.85,mc:'#ffd36b',md:'#ffefb0',amp:.25,fil:.15,irid:.5,cage:4,cm:.18,ps:1,pd:1,psp:.06,pm:.45,pc:.3}),
  hades:SK({n:'Аид',pal:['#1a0505','#c2200a','#7dffb3'],mix:.9,mot:9,ms:6,ma:1,mc:'#ff7a1a',md:'#7dffb3',amp:1.35,spike:1.5,fil:.5,ps:1,pd:1,psp:.5,pm:.6,pc:.5}),
  odyssey:SK({n:'Одиссея',pal:['#06182b','#1f6fb2','#ffd27a'],mix:.85,mot:24,ms:6,ma:.85,mc:'#ffd27a',md:'#e8f6ff',amp:.7,freq:.7,fil:.3,cage:4,cm:.12,ps:1,pd:1,psp:.1,pm:.45,pc:.3}),
  ragnarok:SK({n:'Рагнарёк',pal:['#06131c','#3aa6c9','#ff7a2e'],mix:.88,mot:11,ms:6,ma:.9,mc:'#9be7ff',md:'#ff7a2e',spike:1.4,amp:1.1,fil:.35,cage:3,cm:.14,ps:1,pd:-1,psp:.25,pm:.55,pc:.5}),
  anubis:SK({n:'Анубис',pal:['#0b0a10','#c9a227','#4aa3ff'],mix:.88,mot:12,ms:6,ma:.9,mc:'#f2c94c',md:'#4aa3ff',sup:1.55,amp:.15,spike:.3,fil:.15,irid:.2,cage:2,cm:.12,ps:1,pd:1,psp:.07,pm:.45,pc:.3}),
  /* ── будущее ── */
  nexus:SK({n:'Нексус',pal:['#05101c','#2fd3ff','#e8f7ff'],mix:.88,mot:13,ms:6,ma:.95,mc:'#7ef0ff',md:'#c4a1ff',amp:.35,fil:.3,cage:3,cm:.2}),
  quantum:SK({n:'Квант',pal:['#0a0720','#7c4dff','#6ff3ff'],mix:.88,mot:14,ms:6,ma:.9,mc:'#6ff3ff',md:'#ff7cf0',amp:.6,fil:.5,irid:1.4,ps:2,pd:1,psp:.2,pm:.5,pc:.4}),
  cybercore:SK({n:'Киберъядро',pal:['#050d08','#3fbf6a','#ffb347'],mix:.88,mot:15,ms:8,ma:.95,mc:'#7dff9a',md:'#ffb347',sup:3.2,amp:.1,fil:.1,cage:2,cm:.22}),
  orbital:SK({n:'Орбита',pal:['#0a1020','#8aa4d6','#fff6e0'],mix:.88,mot:16,ms:6,ma:.85,mc:'#cfe0ff',md:'#ffd36b',sup:2.5,amp:.08,fil:.1,irid:.3,cage:4,cm:.15,ps:2,pd:1,psp:.2,pm:.5,pc:.4}),
  /* ── дизайн ── */
  swiss:SK({n:'Швейцарская школа',pal:['#101010','#e11d1d','#ffffff'],mix:.9,mot:1,ms:6,ma:.9,mc:'#ffffff',md:'#e11d1d',amp:.03,spike:0,fil:0,irid:0}),
  liquidglass:SK({n:'Жидкое стекло',pal:['#6b7fd8','#b6c8ff','#ffffff'],mix:.85,mot:22,ms:6,ma:.9,mc:'#ffffff',md:'#ffd1f0',win:.28,amp:.8,freq:.5,fres:1.7,irid:1.8,fil:.15}),
  monolith:SK({n:'Монолит',pal:['#1b1b1d','#6b6b70','#d0d0d4'],mix:.9,mot:2,ms:4,ma:.85,mc:'#d0d0d4',md:'#ff5a1f',sup:10,amp:0,spike:0,fil:0,irid:0,cage:1,cm:.12}),
  aurora:SK({n:'Аврора',pal:['#031a1c','#19c9a1','#e56bff'],mix:.88,mot:17,ms:6,ma:.95,mc:'#5dffb3',md:'#e56bff',amp:.55,fil:.35,irid:1.2,ps:1,pd:1,psp:.05,pm:.45,pc:.3}),
  noir:SK({n:'Нуар',pal:['#050505','#4a4a4a','#ffffff'],mix:.92,mot:23,ms:1,ma:.85,mc:'#ffffff',md:'#ffffff',amp:.1,spike:.1,fil:.1,irid:0,fres:1.8}),
  darts:SK({n:'Дартс',pal:['#0a1a10','#c1121f','#2a9d5a'],mix:.9,mot:10,ms:10,ma:.95,mc:'#c1121f',md:'#1f9d55',amp:0,spike:0,fil:0,irid:0}),
  /* ── аниме ── */
  animeneon:SK({n:'Аниме-неон',pal:['#12021f','#ff2d95','#22e5ff'],mix:.88,mot:12,ms:8,ma:.9,mc:'#22e5ff',md:'#ff7ab8',amp:.7,freq:1.1,spike:.8,fil:.7,irid:1.4,fres:1.3,cage:3,cm:.14,ps:1,pd:-1,psp:.18,pm:.55,pc:.5,glow:1.2})
 };
 const NEUTRAL={sup:2,amp:1,freq:1,spike:1,fil:1,irid:1,win:0,fres:1,cm:0,psp:.2,pm:0,pc:0,glow:1,ma:0};
 const NKEYS=Object.keys(NEUTRAL);
 const CATS=[['Темы',['void','neon','forest','dawn','ocean','graphite','cyber']],['Кино',['dune','interstellar','inception','bladerunner','tron','matrix']],['Мифы',['olympus','hades','odyssey','ragnarok','anubis']],['Будущее',['nexus','quantum','cybercore','orbital']],['Дизайн',['swiss','liquidglass','monolith','aurora','noir','darts']],['Аниме',['animeneon']]];
 const MOTIFS=['Без узора','Сетка','Блоки','Код-дождь','Глитч','Барханы','Вихрь','Складки','Мрамор','Лава','Мишень','Руны','Иероглифы','Нейросеть','Интерференция','HUD','Панели','Сияние','Блики воды','Прожилки','Лучи','Металл','Стекло','Блик','Волны'];
 const CAGES=['Сетка','Куб','Октаэдр','Икосаэдр','Гиро-кольца'], PSTY=['Облако','Потоки','Пояс'];
 const seq=n=>Array.from({length:n},(_,i)=>i);
 const PARAMS=[
  {k:'pal0',l:'Цвет основы',g:'Цвета',type:'color'},{k:'pal1',l:'Цвет тела',g:'Цвета',type:'color'},{k:'pal2',l:'Цвет свечения',g:'Цвета',type:'color'},
  {k:'mc',l:'Цвет узора A',g:'Цвета',type:'color'},{k:'md',l:'Цвет узора B',g:'Цвета',type:'color'},
  {k:'mix',l:'Сила окраски',g:'Цвета',min:0,max:1,step:.05},{k:'glow',l:'Свечение',g:'Цвета',min:.4,max:2,step:.05},
  {k:'sup',l:'Форма: пирамида · шар · куб',g:'Тело',min:1.4,max:10,step:.1},{k:'amp',l:'Рельеф',g:'Тело',min:0,max:2,step:.05},{k:'freq',l:'Частота рельефа',g:'Тело',min:.3,max:2.5,step:.05},
  {k:'spike',l:'Шипы',g:'Тело',min:0,max:2.5,step:.05},{k:'fil',l:'Энергетические нити',g:'Тело',min:0,max:2,step:.05},{k:'irid',l:'Радужность',g:'Тело',min:0,max:2,step:.05},
  {k:'win',l:'Прозрачность',g:'Тело',min:0,max:.5,step:.02},{k:'fres',l:'Контур по краю',g:'Тело',min:.5,max:2.5,step:.05},
  {k:'mot',l:'Узор',g:'Узор',type:'select',opts:MOTIFS,vals:seq(25)},{k:'ma',l:'Сила узора',g:'Узор',min:0,max:1.2,step:.05},{k:'ms',l:'Масштаб узора',g:'Узор',min:2,max:24,step:2},{k:'mt',l:'Скорость узора',g:'Узор',min:0,max:3,step:.1},
  {k:'cage',l:'Клетка вокруг',g:'Клетка',type:'select',opts:CAGES,vals:seq(5)},{k:'cm',l:'Яркость клетки',g:'Клетка',min:0,max:.5,step:.02},
  {k:'ps',l:'Частицы',g:'Частицы',type:'select',opts:PSTY,vals:seq(3)},{k:'pd',l:'Направление',g:'Частицы',type:'select',opts:['Вниз','Вверх'],vals:[-1,1]},{k:'psp',l:'Скорость частиц',g:'Частицы',min:0,max:1,step:.02},{k:'pm',l:'Заметность частиц',g:'Частицы',min:0,max:1,step:.05}
 ];
 const PMAP={}; PARAMS.forEach(p=>PMAP[p.k]=p);
 let tryId=null, ver=0, cache={}, lastTheme=null, lastVer=-1, appliedSig=null, gate=0;
 /* настройки живут в состоянии ядра (state.core.skin): синхронизируются вместе с приложением */
 const st=()=>{ const c=C(); let s=c.skin; if(!s||typeof s!=='object') s=c.skin={pin:'',custom:{},off:false,snd:true};
  if(!s.custom||typeof s.custom!=='object') s.custom={}; if(typeof s.pin!=='string') s.pin=''; return s; };
 const save=()=>{ ver++; try{ saveSoon(); }catch(e){} };
 const V=Object.assign({},NEUTRAL), D={mot:0,ms:8,mt:1,cage:0,ps:0,pd:-1};
 const mc=[1,1,1], md=[1,1,1];
 const out={sup:2,mot:0,motA:0,motS:8,motT:1,motC:mc,motD:md,pst:0,psp:.2,pdir:-1,cage:0,cm:0,amp:1,freq:1,spike:1,fil:1,irid:1,win:0,fres:1,glow:1,pm:0,pc:0};
 const bodyTheme=()=>{ const b=document.body; const t=b&&b.dataset?b.dataset.theme:''; return t||'void'; };
 /* что показывается: примерка > закреплённый > скин текущей темы */
 const themeId=()=>{ if(tryId) return tryId; const pin=st().pin; if(pin&&LIST[pin]) return pin; return bodyTheme(); };
 /* итоговый скин = базовый + личные настройки */
 function eff(id){
  const b=LIST[id]; if(!b) return null; const c=cache[id]; if(c&&c.v===ver) return c.o;
  const cu=st().custom[id]||{}, o=Object.assign({},b); o.pal=b.pal.slice();
  for(const k in cu){ if(k.indexOf('pal')===0) o.pal[+k.slice(3)]=cu[k]; else o[k]=cu[k]; }
  if(o.ps>0&&o.pm<.2){ o.pm=.5; o.pc=Math.max(o.pc,.4); } else if(cu.pm!==undefined&&cu.pc===undefined) o.pc=o.ps>0?Math.min(1,o.pm*.85):0;
  cache[id]={v:ver,o}; return o;
 }
 const target=()=>st().off?null:eff(themeId());
 /* true, когда сменился показанный скин или его настройки: цвета нужно пересчитать сразу */
 function step(dt){
  const on=!st().off, id=themeId(); let changed=false;
  if(id!==lastTheme||ver!==lastVer){ lastTheme=id; lastVer=ver; changed=true; }
  const tg=on?eff(id):null, k=1-Math.exp(-2.6*dt);
  for(const key of NKEYS){ const goal=tg&&tg[key]!==undefined?tg[key]:NEUTRAL[key]; V[key]+=(goal-V[key])*k; }
  if(tg){ const c1=tg._mc||(tg._mc=H(tg.mc)), c2=tg._md||(tg._md=H(tg.md)); for(let i=0;i<3;i++){ mc[i]+=(c1[i]-mc[i])*k; md[i]+=(c2[i]-md[i])*k; } }
  /* дискретные части (узор, клетка, частицы) меняются, пока узор погашен */
  const sig=tg?(id+'|'+tg.mot+'|'+tg.cage+'|'+tg.ps):'__off';
  if(sig!==appliedSig){
   gate=Math.max(0,gate-dt*3.2);
   if(gate<=.02||appliedSig===null){ appliedSig=sig;
    if(tg){ D.mot=tg.mot; D.cage=tg.cage; D.ps=tg.ps; D.ms=tg.ms; D.mt=tg.mt; D.pd=tg.pd; } else { D.mot=0; D.cage=0; D.ps=0; } }
  } else { gate=Math.min(1,gate+dt*2.2); if(tg){ D.ms=tg.ms; D.mt=tg.mt; D.pd=tg.pd; } }
  out.sup=V.sup; out.mot=D.mot; out.motA=V.ma*gate; out.motS=D.ms; out.motT=D.mt;
  out.pst=D.ps; out.psp=V.psp; out.pdir=D.pd; out.cage=D.cage; out.cm=V.cm;
  out.amp=V.amp; out.freq=V.freq; out.spike=V.spike; out.fil=V.fil; out.irid=V.irid; out.win=V.win; out.fres=V.fres; out.glow=V.glow;
  out.pm=V.pm*(D.ps>0?gate:0); out.pc=V.pc*(D.ps>0?gate:0);
  return changed;
 }
 /* окраска: палитра скина смешивается с цветами настроения, настроение остаётся читаемым */
 function tint(a,b,c){
  const tg=target(); if(!tg) return [a,b,c];
  const p=tg._p||(tg._p=tg.pal.map(H)), k=tg.mix;
  return [mixc(a,p[0],k),mixc(b,p[1],k),mixc(c,p[2],k*.85)];
 }
 const normHex=v=>{ v=String(v||'').trim().toLowerCase().replace(/^#/,''); if(/^[0-9a-f]{3}$/.test(v)) v=v.split('').map(x=>x+x).join(''); return /^[0-9a-f]{6}$/.test(v)?'#'+v:null; };
 /* проверка и запись одного параметра скина: {ok,val} или {ok:false,err} */
 function set(id,k,v){
  const P=PMAP[k]; if(!LIST[id]) return {ok:false,err:'нет такого скина'}; if(!P) return {ok:false,err:'нет такого параметра'};
  let val;
  if(P.type==='color'){ val=normHex(v); if(!val) return {ok:false,err:'цвет в формате #rrggbb'}; }
  else if(P.type==='select'){ val=Number(v); if(!P.vals.includes(val)) return {ok:false,err:'недопустимое значение'}; }
  else { val=Number(v); if(!isFinite(val)) return {ok:false,err:'нужно число'}; val=Math.min(P.max,Math.max(P.min,val));
   val=k==='ms'?Math.max(2,Math.round(val/2)*2):Math.round(val/P.step)*P.step; val=+val.toFixed(3); }
  const cu=st().custom; (cu[id]=cu[id]||{})[k]=val; save(); return {ok:true,val};
 }
 function reset(id){ const cu=st().custom; if(!cu[id]) return false; delete cu[id]; save(); return true; }
 function resetAll(){ const s=st(); const n=Object.keys(s.custom).length; s.custom={}; save(); return n; }
 function exportJson(){ const s=st(); return JSON.stringify({rsSkins:1,pin:s.pin||'',custom:s.custom}); }
 function importJson(txt){
  let o; try{ o=JSON.parse(txt); }catch(e){ return {ok:false,err:'не похоже на JSON'}; }
  const cu=(o&&o.custom)||(o&&o.rsSkins?{}:o); if(!cu||typeof cu!=='object') return {ok:false,err:'пустые настройки'};
  let n=0; const s=st();
  for(const id in cu){ if(!LIST[id]||!cu[id]||typeof cu[id]!=='object') continue; for(const k in cu[id]){ const P=PMAP[k]; if(!P) continue; const before=s.custom[id]&&s.custom[id][k]; const r=set(id,k,cu[id][k]); if(r.ok&&r.val!==before) n++; } }
  if(o&&typeof o.pin==='string'&&LIST[o.pin]) s.pin=o.pin; save(); return {ok:true,n};
 }
 const api={
  LIST,CATS,PARAMS,PMAP,MOTIFS,CAGES,PSTY,
  list:()=>Object.keys(LIST), name:id=>(LIST[id]||{}).n||id, eff,
  get on(){ return !st().off; },
  sndOn:()=>st().snd!==false&&!st().off,
  setSnd(v){ st().snd=!!v; save(); try{ if(typeof Aud!=='undefined'&&Aud.reDrone) Aud.reDrone(); }catch(e){} return st().snd!==false; },
  setOn(v){ st().off=!v; save(); return !st().off; },
  mode:()=>tryId?'try':((st().pin&&LIST[st().pin])?'pin':'auto'),
  current:()=>themeId(), theme:bodyTheme, pinned:()=>st().pin||'',
  /* примерка: сфера надевает скин, тема приложения не меняется; не сохраняется */
  try(id){ if(!LIST[id]) return false; tryId=id; return true; },
  preview(id){ if(id&&LIST[id]){ tryId=id; } else tryId=null; return themeId(); },
  auto(){ tryId=null; st().pin=''; save(); },
  pin(id){ id=id||tryId||themeId(); if(!LIST[id]) return false; st().pin=id; tryId=null; save(); return id; },
  isCustom:id=>!!(st().custom[id]&&Object.keys(st().custom[id]).length),
  customOf:id=>Object.assign({},st().custom[id]||{}),
  set,reset,resetAll,exportJson,importJson,normHex,
  cycle(sec){ if(api._cy){ clearInterval(api._cy); api._cy=null; tryId=null; return 'stop'; } const ks=Object.keys(LIST); let i=0; tryId=ks[0]; api._cy=setInterval(()=>{ i=(i+1)%ks.length; tryId=ks[i]; },(sec||5)*1000); return ks.length+' скинов'; }
 };
 try{ window.rsSkin=api; }catch(e){}
 try{ CMDS.push(['✨ Скины сферы: вкл/выкл','',()=>{ const v=api.setOn(!api.on); try{ showToast(v?'✨ Скины сферы включены':'Скины сферы выключены','#a78bfa'); }catch(e){} }],
  ['✨ Настроить скин сферы','',()=>{ try{ UI.open(); UI.setTab('skin'); }catch(e){} }],
  ['✨ Показать все скины по очереди','',()=>{ const r=api.cycle(5); try{ showToast('✨ '+(r==='stop'?'Показ остановлен':'Показ скинов: '+r),'#a78bfa'); }catch(e){} }]); }catch(e){}
 return {step,tint,out,api,LIST};
})();
