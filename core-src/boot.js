/* ───────── ЗАПУСК ───────── */
(function boot(){
 UI.build();
 const gl=GLR.init(UI.canvas,{coarse:COARSE});
 if(!gl){ UI.fallback(); running=false; }
 const ro=window.ResizeObserver?new ResizeObserver(()=>UI.fit()):null;
 if(ro){ ro.observe(UI.orb); ro.observe(UI.stage); }
 window.addEventListener('resize',UI.fitSoon);
 UI.fit();
 /* касания: сфера всегда в одном и том же canvas, куда бы его ни перенесли */
 const bind=()=>{
  const cv=UI.canvas; if(!cv||!cv.addEventListener) return;
  cv.addEventListener('pointermove',e=>onPointer(e,cv,'move'));
  cv.addEventListener('pointerdown',e=>{ onPointer(e,cv,'down'); ptr.down=true; try{cv.setPointerCapture(e.pointerId);}catch(_){} probe(); if(ptr.inside) poke(); else if(S.mode==='mini') UI.open(); });
  const up=()=>{ptr.down=false;}; cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  cv.addEventListener('pointerleave',()=>{ptr.inside=false;});
 };
 if(gl) bind();
 /* звук включается первым касанием страницы (правило браузеров) */
 const unlock=()=>{ Aud.ensure(); syncVol(); if(C().drone) Aud.setDrone(true); };
 document.addEventListener('pointerdown',unlock,{once:true,capture:true});
 document.addEventListener('keydown',unlock,{once:true,capture:true});
 /* состояние приложения */
 wrapSound();
 syncLevel(true);
 const c=C(), nowMs=Date.now();
 let startMood=MB[c.mood]&&c.mood!=='transform'?c.mood:'curious', hello=null;
 if(c.seen){ const h=(nowMs-c.seen)/3600000;
  if(h>48){ startMood='sad'; hello='Тебя не было '+Math.round(h/24)+' дн. Я успело заскучать.'; }
  else if(h>6){ startMood='sad'; hello='Тебя не было '+Math.round(h)+' ч. Я ждало.'; }
  else if(h>.03){ startMood='joy'; hello=pick(SAY.greet); } }
 if(!hello) hello=timeLine();
 Object.assign(cur,MB[startMood].p); Object.assign(tgt,MB[startMood].p);
 Object.assign(lvCur,{fil:stage().fil,bris:stage().bris,part:stage().part,win:stage().win,irid:stage().irid,gal:stage().gal,cage:stage().cage,rings:stage().rings});
 S.mood=startMood; applyColors(); c1=t1.slice(); c2=t2.slice(); c3=t3.slice(); UI.colors(rgb2hex(c2),rgb2hex(c3),c2);
 UI.mood(MB[startMood].name,startMood); UI.level(); UI.music();
 S.moodUntil=performance.now()+rnd(12000,20000);
 setTimeout(()=>{ if(C().hidden) return; sayWith(hello,{silent:true}); },1800);
 pollApp(); setInterval(pollApp,1000);
 saveSoon();
 window.addEventListener('pagehide',()=>{ try{ C().seen=Date.now(); if(typeof persist==='function') persist(); }catch(e){} });
 document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ tPrev=performance.now(); } });
 if(gl) requestAnimationFrame(frame);
 /* публичный API для остального приложения */
 window.LivingCore={
  setMood:(k,o)=>setMood(k,Object.assign({hold:20,voice:true,say:true},o)),
  say:t=>sayWith(t), joke:tellJoke, laugh:laughNow, sing:k=>sing(k), stopSinging:()=>Sing.stop(),
  playMusic:g=>playMusic(g), stopMusic, pulse, transform:()=>transform(S.stage,false), previewStage,
  react, open:()=>UI.open(), close:()=>UI.close(), getState, onChange:f=>S.listeners.push(f),
  level:()=>Aud.level(), genres:GENRES.map(g=>g.k), moods:MOODS.filter(m=>m.key!=='transform').map(m=>m.key), stages:STAGES.map(s=>s.n)
 };
})();
