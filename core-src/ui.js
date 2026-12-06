/* ───────── ИНТЕРФЕЙС: мини-шар и панель компаньона ───────── */
const UI=(()=>{
 let root,orb,canvas,bub,line,stageEl,bubT=0,typeT=0,panelOpen=false,tab='music',els={};
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const q=(s,r)=>(r||root).querySelector(s), qa=(s,r)=>[...(r||root).querySelectorAll(s)];
 function build(){
  root=document.createElement('div'); root.id='lcRoot'; root.dataset.mode='mini'; root.dataset.hidden=C().hidden?'1':'0';
  const songBtns=Object.keys(SONGS).map(k=>`<button class="lc-btn" data-act="song" data-k="${k}" type="button">♪ ${esc(SONGS[k].name)}</button>`).join('');
  root.innerHTML=`
  <div id="lcOrb"><canvas id="lcCanvas" aria-label="Живой компаньон. Нажми, чтобы потрогать"></canvas>
   <button class="lc-x" data-act="hide" type="button" title="Спрятать" aria-label="Спрятать компаньона">–</button>
   <button class="lc-fab" data-act="open" type="button" title="Открыть панель компаньона" aria-label="Открыть панель компаньона">⤢</button></div>
  <button id="lcLauncher" data-act="show" type="button" title="Показать компаньона" aria-label="Показать компаньона"></button>
  <section id="lcPanel" role="dialog" aria-label="Компаньон"><div class="lc-in">
   <div class="lc-top"><button class="lc-name" data-act="rename" type="button" id="lcName">Ядро</button><span class="lc-chip" id="lcChip">LV 1 · Семя</span><span class="lc-sp"></span>
    <button class="lc-btn" data-act="close" type="button" aria-label="Закрыть">Свернуть ✕</button></div>
   <div id="lcStage"></div>
   <div class="lc-moodrow"><div class="lc-mood" id="lcMoodName">Любопытство</div>
    <div class="lc-meters" aria-hidden="true"><div class="lc-m"><span id="lcmEnL" class="lc-ml">ЭНЕРГИЯ</span><i><b id="lcmEn"></b></i></div><div class="lc-m">НАПРЯЖЕНИЕ<i><b id="lcmTe"></b></i></div><div class="lc-m">ПРИВЯЗАННОСТЬ<i><b id="lcmAf"></b></i></div></div></div>
   <div class="lc-line" id="lcLine" aria-live="polite"></div>
   <div class="lc-ask"><div class="lc-log" id="lcLog" aria-live="polite" hidden></div>
    <form class="lc-askrow" id="lcAskForm"><input type="text" id="lcAsk" maxlength="400" placeholder="Спроси меня о чём угодно…" autocomplete="off" aria-label="Вопрос компаньону"><button class="lc-btn main" type="submit" id="lcAskBtn">Спросить</button></form>
    <div class="lc-row" style="margin-top:6px"><button class="lc-btn" data-act="advice" type="button">Совет</button><button class="lc-btn" data-act="mission" type="button" id="lcMissionBtn">Миссия</button></div></div>
   <div class="lc-tabs" role="tablist">
    <button class="lc-tab" role="tab" data-tab="music" type="button">Музыка</button><button class="lc-tab" role="tab" data-tab="voice" type="button">Голос</button>
    <button class="lc-tab" role="tab" data-tab="mood" type="button">Настроение</button><button class="lc-tab" role="tab" data-tab="evo" type="button">Эволюция</button>
    <button class="lc-tab" role="tab" data-tab="mem" type="button">Память</button><button class="lc-tab" role="tab" data-tab="char" type="button">Характер</button><button class="lc-tab" role="tab" data-tab="skin" type="button">Скины</button></div>
   <div class="lc-body">
    <section data-p="music"><div class="lc-grid" id="lcGenres">${GENRES.map(g=>`<button class="lc-gen" data-act="genre" data-k="${g.k}" aria-pressed="false" type="button" style="--gc:${g.col}"><b>${g.n}</b><span>${g.d}</span></button>`).join('')}</div>
     <div class="lc-row"><button class="lc-btn main" data-act="mplay" type="button" id="lcPlay">▶ Играть</button>
      <label>Громкость <input type="range" id="lcMvol" min="0" max="100" aria-label="Громкость музыки"></label>
      <label><input type="checkbox" id="lcMauto"> Настроение подстраивается под музыку</label></div>
     <p class="lc-note" style="margin-top:10px">Музыка рождается прямо сейчас: нот и записей заранее нет, поэтому каждый раз она немного другая. Ядро качается в такт.</p></section>
    <section data-p="voice"><button class="lc-pride" data-act="pride" type="button">★ ГОРДОСТЬ — открывающий звук</button>
     <div class="lc-h">Спеть песню</div><div class="lc-song"><button class="lc-btn main" data-act="song" data-k="" type="button">♪ Спой по настроению</button>${songBtns}<button class="lc-btn" data-act="stopsing" type="button">■ Замолчи</button></div>
     <div class="lc-h">Характер голоса</div><div class="lc-row" style="margin-top:0"><button class="lc-btn" data-act="joke" type="button">Пошути</button><button class="lc-btn" data-act="laugh" type="button">Засмейся</button><button class="lc-btn" data-act="greet" type="button">Поздоровайся</button><button class="lc-btn" data-act="pulse" type="button">Импульс</button></div>
     <div class="lc-h">Настройки голоса</div>
     <div class="lc-row" style="margin-top:0;flex-direction:column;align-items:flex-start;gap:2px">
      <label><input type="checkbox" id="lcSpeak"> Читать реплики вслух голосом браузера</label>
      <label><input type="checkbox" id="lcPrideSfx"> Мой звук гордости вместо стандартного при уровне и достижении</label>
      <label><input type="checkbox" id="lcDrone"> Фоновое дыхание ядра под настроение</label>
      <label>Инициатива <select id="lcInit"><option value="quiet">Тишина: говорю, только если спросят</option><option value="rare">Редко</option><option value="normal">Чаще</option></select></label>
      <label>Громкость звуков и голоса <input type="range" id="lcVol" min="0" max="100" aria-label="Громкость звуков и голоса компаньона"></label></div>
     <p class="lc-note" style="margin-top:8px">Пока вы заняты, я молчу сам и не перебиваю.</p></section>
    <section data-p="mood"><div class="lc-chips" id="lcChips"></div><p class="lc-note" style="margin-top:12px">Настроение меняется само: от ваших миссий, прикосновений, времени суток и музыки. Здесь можно выбрать его вручную.</p></section>
    <section data-p="evo"><div class="lc-h">Стадия</div><div id="lcEvoNow"></div><div class="lc-xp"><i id="lcEvoBar"></i></div><div class="lc-note" id="lcEvoNext"></div>
     <div class="lc-h">Путь развития</div><div id="lcPaths"></div><div class="lc-h">Все стадии. Нажми, чтобы посмотреть</div><div class="lc-st" id="lcStages"></div></section>
    <section data-p="mem"><div class="lc-kv" id="lcMemKv"></div><div class="lc-h">Наблюдения</div><div class="lc-note" id="lcMemObs" style="white-space:pre-line"></div>
     <div class="lc-h">Секреты</div><div class="lc-chips" id="lcSecrets"></div>
     <div class="lc-row"><button class="lc-btn" data-act="resetmem" type="button" id="lcResetMem">Сбросить память</button></div></section>
    <section data-p="char"><div class="lc-h">Имя</div><div class="lc-row" style="margin-top:0"><input type="text" id="lcNameIn" maxlength="18" aria-label="Имя компаньона"></div>
     <div class="lc-h">Характер, который складывается из общения</div><div id="lcTraits"></div>
     <p class="lc-note" id="lcCount" style="margin-top:12px"></p><div class="lc-row"><button class="lc-btn" data-act="resetchar" type="button">Сбросить характер</button></div></section>
     <section data-p="skin" id="lcSkinP"></section>
   </div></div></section>`;
  document.body.appendChild(root);
  orb=q('#lcOrb'); canvas=q('#lcCanvas'); stageEl=q('#lcStage'); line=q('#lcLine');
  /* мини-пузырь реплики */
  bub=document.createElement('div'); bub.className='lc-bub'; bub.hidden=true; bub.dataset.act='open'; orb.appendChild(bub);
  /* мини-шар хватает курсор целиком: пузырь не должен ловить клики мимо */
  qa('[data-tab]').forEach(b=>b.setAttribute('aria-selected','false'));
  const ch=q('#lcChips'); MOODS.filter(m=>m.key!=='transform').forEach(m=>{ const b=document.createElement('button'); b.type='button'; b.className='lc-chipb'; b.dataset.act='mood'; b.dataset.k=m.key; b.textContent=m.name; b.style.setProperty('--cc',m.hex[1]); b.setAttribute('aria-pressed','false'); ch.appendChild(b); });
  const st=q('#lcStages'); STAGES.forEach((s,i)=>{ const b=document.createElement('button'); b.type='button'; b.className='lc-sb'; b.dataset.act='stage'; b.dataset.i=i; b.style.setProperty('--sc',s.col); b.setAttribute('aria-pressed','false'); b.innerHTML=`${i+1}. ${esc(s.n)}<small>с ур. ${s.at}</small>`; st.appendChild(b); });
  root.addEventListener('click',onClick);
  root.addEventListener('input',onInput);
  root.addEventListener('change',onInput);
  q('#lcAskForm').addEventListener('submit',ev=>{ ev.preventDefault(); const i=q('#lcAsk'),v=i.value; i.value=''; if(!App.sfxOn()) {} ask(v); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&panelOpen) close(); });
  setTab('music'); syncControls();
 }
 function syncControls(){
  const c=C(); q('#lcMvol').value=Math.round(c.mvol*100); q('#lcMauto').checked=!!c.mauto; q('#lcSpeak').checked=!!c.speak; q('#lcPrideSfx').checked=!!c.prideSfx; q('#lcDrone').checked=!!c.drone; q('#lcInit').value=c.init; q('#lcVol').value=Math.round(clamp(c.vol,0,1)*100);
  q('#lcNameIn').value=c.name; q('#lcName').textContent=c.name;
 }
 function setTab(t){ tab=t; qa('[data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===t))); qa('.lc-body>section').forEach(s=>s.classList.toggle('on',s.dataset.p===t)); if(t==='evo') evo(); if(t==='char') chr(); if(t==='mem') mem(); if(t==='skin'){ try{ SKP.render(); }catch(e){ console.warn('skins',e); } } }
 function onClick(e){
  const el=e.target.closest('[data-act],[data-tab]'); if(!el||!root.contains(el)) return; S.lastAct=performance.now();
  if(el.dataset.tab){ setTab(el.dataset.tab); return; }
  const a=el.dataset.act, k=el.dataset.k, c=C();
  if(a==='open') open(); else if(a==='close') close();
  else if(a==='hide'){ c.hidden=true; root.dataset.hidden='1'; saveSoon(); bub.hidden=true; }
  else if(a==='show'){ c.hidden=false; root.dataset.hidden='0'; saveSoon(); sayWith(pick(SAY.greet)); }
  else if(a==='rename'){ setTab('char'); q('#lcNameIn').focus(); }
  else if(a==='genre'){ if(Mus.playing&&Mus.genre===k) stopMusic(); else playMusic(k); }
  else if(a==='mplay'){ if(Mus.playing) stopMusic(); else playMusic(c.genre); }
  else if(a==='pride'){ if(!App.sfxOn()) unmute(); setMood('pride',{hold:10,voice:true,say:true,fast:true,text:'Вот этот звук. Люблю его.'}); flash=.8; spawnWave(1.1); }
  else if(a==='song') sing(k||undefined);
  else if(a==='stopsing') Sing.stop();
  else if(a==='joke'){ if(!App.sfxOn()) unmute(); tellJoke(); }
  else if(a==='laugh'){ if(!App.sfxOn()) unmute(); laughNow(); }
  else if(a==='greet'){ if(!App.sfxOn()) unmute(); Aud.play('greet',stage()); setMood('tender',{hold:9,say:true,voice:false,text:pick(SAY.greet)}); }
  else if(a==='pulse'){ pulse(1); }
  else if(a==='mood'){ if(!App.sfxOn()) unmute(); setMood(k,{hold:28,voice:true,say:true,fast:true}); }
  else if(a==='stage'){ previewStage(+el.dataset.i); }
  else if(a==='advice') advise();
  else if(a==='mission') startMission();
  else if(a==='resetmem'){ const b=q('#lcResetMem'); if(LF.resetArm&&performance.now()-LF.resetArm<5000){ LF.resetArm=0; b.textContent='Сбросить память'; resetMemory(); } else { LF.resetArm=performance.now(); b.textContent='Нажми ещё раз, чтобы стереть'; setTimeout(()=>{ if(LF.resetArm&&performance.now()-LF.resetArm>=4900){ LF.resetArm=0; b.textContent='Сбросить память'; } },5100); } }
  else if(a==='resetchar'){ c.traits=JSON.parse(JSON.stringify(DEF.traits)); c.aff=.3; c.songs=0; c.jokes=0; saveSoon(); chr(); sayWith('Начинаем знакомство заново.'); }
 }
 function onInput(e){
  const t=e.target, c=C(); S.lastAct=performance.now();
  if(t.id==='lcMvol'){ c.mvol=t.value/100; Mus.setVol(c.mvol); saveSoon(); }
  else if(t.id==='lcMauto'){ c.mauto=t.checked; saveSoon(); }
  else if(t.id==='lcSpeak'){ c.speak=t.checked; saveSoon(); if(c.speak) speak('Теперь я буду говорить вслух.'); }
  else if(t.id==='lcPrideSfx'){ c.prideSfx=t.checked; saveSoon(); }
  else if(t.id==='lcDrone'){ c.drone=t.checked; Aud.setDrone(c.drone); saveSoon(); if(c.drone&&!App.sfxOn()) unmute(); }
  else if(t.id==='lcInit'){ setInit(t.value); }
  else if(t.id==='lcVol'){ c.vol=t.value/100; syncVol(); saveSoon(); }
  else if(t.id==='lcNameIn'){ c.name=(t.value.trim()||'Ядро').slice(0,18); q('#lcName').textContent=c.name; saveSoon(); }
 }
 function open(){
  if(panelOpen) return; panelOpen=true; S.mode='big'; root.dataset.mode='big'; stageEl.appendChild(canvas); bub.hidden=true; syncControls(); mood2(); evo(); music();
  fitSoon(); try{ q('.lc-tab[aria-selected="true"]').focus(); }catch(e){}
 }
 function close(){
  if(!panelOpen) return; panelOpen=false; S.mode='mini'; root.dataset.mode='mini'; orb.insertBefore(canvas,orb.firstChild); fitSoon();
 }
 let fitT=0; function fitSoon(){ cancelAnimationFrame(fitT); fitT=requestAnimationFrame(()=>{ fit(); fitT=requestAnimationFrame(fit); }); }
 function fit(){ const p=canvas.parentElement; if(!p||!GLR.ok()) return; const w=p.clientWidth,h=p.clientHeight;
  /* холст скрыт (режим «Только миссии», панель ИИ и т.п.): сообщаем циклу, чтобы он не рисовал впустую и не копил очередь GPU */
  S.vis=!(w<10||h<10); if(!S.vis) return;
  const dpr=Math.min(window.devicePixelRatio||1,S.mode==='mini'?1.75:(COARSE?1.5:2)); GLR.resize(w,h,dpr); }
 /* ---- обновления ---- */
 function colors(h2,h3,rgb){ if(!root) return; root.style.setProperty('--lc',h2); root.style.setProperty('--lc2',h3); }
 function say(text,o){
  o=o||{}; if(!root) return; clearInterval(typeT); const nm=C().name;
  if(line&&!(S.lyric)){ line.classList.remove('sing'); line.style.removeProperty('--p'); let i=0; line.textContent=''; typeT=setInterval(()=>{ i+=2; line.textContent=text.slice(0,i); if(i>=text.length) clearInterval(typeT); },REDUCE?0:16); }
  if(S.mode==='mini'&&!C().hidden&&!o.silent){ bub.hidden=false; bub.innerHTML=`<b>${esc(nm)}:</b> ${esc(text)}`; clearTimeout(bubT); bubT=setTimeout(()=>{bub.hidden=true;},Math.min(14000,3200+text.length*75)); }
 }
 function mood(name,key){ if(!root) return; q('#lcMoodName').textContent=name; mood2(key); }
 function mood2(key){ key=key||S.mood; qa('.lc-chipb').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===key))); }
 function level(){ if(!root) return; q('#lcChip').textContent='LV '+App.level()+' · '+stage().n; if(tab==='evo') evo(); }
 function evo(){
  if(!root) return; const i=S.stage,s=STAGES[i],nx=STAGES[i+1],lv=App.level(),frac=clamp((App.xp()%500)/500,0,1);
  q('#lcEvoNow').innerHTML=`<div style="font-size:20px;font-weight:800;color:var(--lc2)">${esc(s.n)}</div><div class="lc-note">${esc(s.note)}</div>`;
  let p=100,t='Высшая стадия. Дальше только слава.'; if(nx){ const span=nx.at-s.at; p=clamp(((lv-s.at)+frac)/span,0,1)*100; t=`Уровень ${lv}. Следующая стадия «${nx.n}» откроется на уровне ${nx.at}. Эволюция идёт от вашего прогресса в приложении.`; }
  q('#lcEvoBar').style.width=p+'%'; q('#lcEvoNext').textContent=t;
  const cc=C(), tot=PATHS.reduce((a,x)=>a+(cc.kinds[x.k]||0),0), pp=path();
  q('#lcPaths').innerHTML=(pp?`<div class="lc-note">Путь: <b style="color:${pp.col}">${esc(pp.n)}</b>. Он подкрашивает мой цвет.</div>`:`<div class="lc-note">Путь формируется из того, чем вы занимаетесь чаще всего. Нужно ещё немного действий.</div>`)+
   PATHS.map(x=>{const v=cc.kinds[x.k]||0; return `<div class="lc-trait" style="--pc:${x.col}"><span>${x.n}</span><i><b style="width:${tot?Math.round(v/tot*100):0}%;background:${x.col}"></b></i><span>${v}</span></div>`;}).join('');
  qa('.lc-sb').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.i===i)));
 }
 function chr(){
  const c=C(),tr=c.traits,T2=[['Дерзость',tr.sass],['Нежность',tr.warmth],['Юмор',tr.humor],['Привязанность',c.aff]];
  q('#lcTraits').innerHTML=T2.map(([n,v])=>`<div class="lc-trait"><span>${n}</span><i><b style="width:${Math.round(v*100)}%"></b></i><span>${Math.round(v*100)}</span></div>`).join('');
  q('#lcCount').textContent=`Спето песен: ${c.songs}. Рассказано шуток: ${c.jokes}. Чем больше гладишь, тем нежнее характер, чем больше тыкаешь, тем он дерзче.`;
 }
 function music(){
  if(!root) return; const on=Mus.playing,g=Mus.genre; qa('.lc-gen').forEach(b=>b.setAttribute('aria-pressed',String(on&&b.dataset.k===g)));
  const p=q('#lcPlay'); p.textContent=on?'■ Стоп':'▶ Играть'; p.classList.toggle('on',on);
 }
 function lyric(e){
  if(!line) return;
  if(e.type==='start'){ clearInterval(typeT); line.classList.add('sing'); line.style.setProperty('--p','0%'); line.textContent='♪ '+e.name; }
  else if(e.type==='line'){ clearInterval(typeT); line.classList.add('sing'); line.style.setProperty('--p','0%'); line.textContent=e.text;
   if(S.mode==='mini'&&!C().hidden){ bub.hidden=false; bub.innerHTML='♪ '+esc(e.text); clearTimeout(bubT); bubT=setTimeout(()=>{bub.hidden=true;},6500); } }
  else if(e.type==='syl'){ line.style.setProperty('--p',Math.round(e.frac*100)+'%'); }
  else if(e.type==='end'){ line.classList.remove('sing'); line.style.removeProperty('--p'); if(!e.stopped) line.textContent=''; }
 }
 function meters(cu,aff,spike,eV,eName){
  if(!panelOpen) return; q('#lcmEn').style.width=clamp(eV,0,1)*100+'%'; { const e=q('#lcmEnL'),t=String(eName||'').toUpperCase(); if(e.textContent!==t){ e.textContent=t; e.title='Энергия: '+eName; } } q('#lcmTe').style.width=clamp(spike*1.6+cu.arc*.5+cu.jit*20+cu.flick*.4,0,1)*100+'%'; q('#lcmAf').style.width=clamp(aff,0,1)*100+'%';
  if(tab==='char') chr();
 }
 function mem(){
  if(!root) return; const st=stats(), p=path(), c=C();
  const rows=[['Возраст',st.age+' дн.'],['Стадия',(S.stage+1)+' · '+stage().n],['Действий всего',st.total],['Сегодня',st.today],['Рекорд за день',c.record],['Серия дней',c.streak],['Путь',p?p.n:'формируется'],['Совместных миссий',c.missions],['Секреты',c.unlocked.length+' / '+Object.keys(SECRETS).length]];
  q('#lcMemKv').innerHTML=rows.map(r=>`<span>${r[0]}</span><b>${esc(r[1])}</b>`).join('');
  q('#lcMemObs').textContent=observations(st).join('\n');
  q('#lcSecrets').innerHTML=Object.keys(SECRETS).map(k=>{const u=c.unlocked.includes(k); return `<span class="lc-sec${u?'':' off'}" title="${u?esc(SECRETS[k].l):'Скрыто'}">${u?esc(SECRETS[k].n):'???'}</span>`;}).join('');
 }
 function refresh(){ if(!root) return; if(tab==='mem') mem(); if(tab==='evo') evo(); const b=q('#lcMissionBtn'); if(b) b.classList.toggle('on',!!C().mission); }
 function log(role,text){
  try{ if(window.rsLogHook) window.rsLogHook(role,text); }catch(e){}
  if(!root) return; const el=q('#lcLog'); el.hidden=false; const d=document.createElement('div'); d.className='lc-m-'+role; d.textContent=(role==='u'?'Ты: ':C().name+': ')+text; el.appendChild(d);
  while(el.children.length>8) el.removeChild(el.firstChild); el.scrollTop=el.scrollHeight;
 }
 function thinking(on){ if(!root) return; const b=q('#lcAskBtn'); b.disabled=!!on; b.textContent=on?'Думаю…':'Спросить'; if(on&&S.mode==='mini'){} }
 function fallback(){ const d=document.createElement('div'); d.className='lc-fallback'; canvas.replaceWith(d); canvas=d; /* без WebGL: дышащий светящийся шар */ }
 return {build,colors,say,mood,level,music,lyric,meters,open,close,fit,fitSoon,fallback,syncControls,mem,refresh,log,thinking,setTab,
  get canvas(){return canvas;}, get orb(){return orb;}, get stage(){return stageEl;}, get open_(){return panelOpen;}};
})();
