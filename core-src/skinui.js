/* ───────── СКИНЫ: вкладка в панели и команды терминала сферы ─────────
   Примерка надевает скин на сферу, не меняя тему приложения. Закрепление оставляет его насовсем.
   Любой скин можно настроить: цвета, форма, рельеф, узор, клетка, частицы. Настройки лежат в state.core.skin. */
const SKP=(function(){
 const A=SKN.api;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nq=t=>String(t).toLowerCase().replace(/ё/g,'е').trim();
 const say=t=>{ try{ UI.log('a',t); }catch(e){} };
 const toast=(t,c)=>{ try{ showToast(t,c||'#a78bfa'); }catch(e){} };
 const secEl=()=>document.getElementById('lcSkinP');
 const shown=(P,v)=>P.type==='select'?String((P.opts[P.vals.indexOf(v)])||v):(P.type==='color'?String(v):(Math.abs(v)>=10?String(Math.round(v*10)/10):String(Math.round(v*100)/100)));
 function copy(s){ const ok=()=>toast('📋 Скопировано','#10b981');
  const fb=()=>{ try{ const a=document.createElement('textarea'); a.value=s; a.style.cssText='position:fixed;opacity:0'; document.body.appendChild(a); a.select(); document.execCommand('copy'); ok(); a.remove(); }catch(e){ toast('Не удалось скопировать. Настройки: «скин экспорт» ещё раз или вручную','#ef4444'); } };
  try{ if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(ok,fb); else fb(); }catch(e){ fb(); } }

 /* ───── вкладка ───── */
 let bound=false;
 const valOf=(s,k)=>k.indexOf('pal')===0?s.pal[+k.slice(3)]:s[k];
 function ctl(P,s){
  const v=valOf(s,P.k);
  if(P.type==='color') return `<label class="lc-sk-r"><span>${P.l}</span><input type="color" data-sp="${P.k}" value="${esc(v)}"></label>`;
  if(P.type==='select') return `<label class="lc-sk-r"><span>${P.l}</span><select data-sp="${P.k}">${P.opts.map((o,i)=>`<option value="${P.vals[i]}"${P.vals[i]===v?' selected':''}>${esc(o)}</option>`).join('')}</select></label>`;
  return `<label class="lc-sk-r"><span>${P.l}</span><input type="range" data-sp="${P.k}" min="${P.min}" max="${P.max}" step="${P.step}" value="${v}"><b data-sv="${P.k}">${shown(P,v)}</b></label>`;
 }
 function chip(id,cur,pin){
  const s=A.eff(id), p=s.pal, cl=['lc-skc']; if(id===cur) cl.push('on'); if(id===pin) cl.push('pin');
  return `<button type="button" class="${cl.join(' ')}" data-sk="try" data-id="${id}" style="--a:${p[0]};--b:${p[1]};--c:${p[2]}"><i></i><span>${esc(s.n)}${A.isCustom(id)?' ✎':''}</span></button>`;
 }
 function render(){
  const el=secEl(); if(!el) return;
  const open=[...el.querySelectorAll('details.lc-skd')].map(d=>d.open), top=el.parentNode?el.parentNode.scrollTop:0;
  const cur=A.current(), mode=A.mode(), pin=A.pinned(), s=A.eff(cur), on=A.on;
  const modeTxt=mode==='try'?'примерка: тема приложения не менялась':mode==='pin'?'закреплён':'авто, скин следует теме «'+esc(A.name(A.theme()))+'»';
  const groups=[]; A.PARAMS.forEach(P=>{ let g=groups.find(x=>x.g===P.g); if(!g) groups.push(g={g:P.g,items:[]}); g.items.push(P); });
  el.innerHTML=
   `<div class="lc-sk-st"><div>На сфере сейчас: <b>${esc(s.n)}</b>${A.isCustom(cur)?' ✎':''}</div><div class="lc-note" style="margin-top:4px">Режим: ${modeTxt}${pin&&mode!=='pin'?' · закреплён: '+esc(A.name(pin)):''}</div>`+
   `<div class="lc-row"><button class="lc-btn" data-sk="auto" type="button">↩ Авто по теме</button><button class="lc-btn main" data-sk="pin" type="button">📌 Закрепить этот</button><button class="lc-btn" data-sk="toggle" type="button">${on?'⏻ Выключить скины':'⏻ Включить скины'}</button></div></div>`+
   `<p class="lc-note" style="margin-top:10px">Нажми на скин: сфера примерит его, а тема приложения останется прежней. «Закрепить» оставит выбранный скин, пока не вернёшь авто.</p>`+
   A.CATS.map(([t,ids])=>`<div class="lc-h">${t}</div><div class="lc-skg">${ids.map(id=>chip(id,cur,pin)).join('')}</div>`).join('')+
   `<div class="lc-h">Настройка скина «${esc(s.n)}»</div>`+
   (on?groups.map((g,i)=>`<details class="lc-skd"${open.length?(open[i]?' open':''):(i<2?' open':'')}><summary>${g.g}</summary>${g.items.map(P=>ctl(P,s)).join('')}</details>`).join(''):'<p class="lc-note">Скины выключены.</p>')+
   `<div class="lc-row"><button class="lc-btn" data-sk="reset" type="button">↺ Сбросить этот скин</button><button class="lc-btn" data-sk="copy" type="button">📋 Копировать мои настройки</button><button class="lc-btn" data-sk="paste" type="button">⬇ Вставить настройки</button></div>`+
   `<div class="lc-h">Звуки скина «${esc(s.n)}»</div><div class="lc-sk-st"><div>${esc(SKS.info(cur))}</div><div class="lc-note" style="margin-top:4px">У каждого скина свой синтезируемый набор: голоса сферы, дрон, окраска музыки и фирменный джингл при смене.</div>`+
   `<div class="lc-row"><button class="lc-btn" data-sk="snd-sig" type="button">🔔 Джингл</button><button class="lc-btn main" data-sk="snd-demo" type="button">▶ Все голоса</button><button class="lc-btn" data-sk="snd-stop" type="button">■ Стоп</button><button class="lc-btn" data-sk="snd-toggle" type="button">${A.sndOn()?'🔊 Звуки скинов: вкл':'🔇 Звуки скинов: выкл'}</button></div></div>`+
   `<p class="lc-note" style="margin-top:8px">То же самое умеет терминал: напиши «скин помощь» в строке вопроса.</p>`;
  if(el.parentNode) el.parentNode.scrollTop=top;
  if(!bound){ bound=true; el.addEventListener('click',onClick); el.addEventListener('input',onInput); el.addEventListener('change',onInput); }
 }
 function refresh(){ const el=secEl(); if(el&&el.classList.contains('on')) render(); }
 function onClick(e){
  const b=e.target.closest('[data-sk]'); if(!b) return; try{ S.lastAct=performance.now(); }catch(_){}
  const a=b.dataset.sk, id=b.dataset.id, cur=A.current();
  if(a==='try'){ A.try(id); render(); }
  else if(a==='auto'){ A.auto(); render(); toast('Скин снова следует теме'); }
  else if(a==='pin'){ const r=A.pin(); render(); if(r) toast('📌 Закреплён: '+A.name(r)); }
  else if(a==='toggle'){ A.setOn(!A.on); render(); }
  else if(a==='reset'){ A.reset(cur); render(); toast('Настройки скина сброшены'); }
  else if(a==='snd-sig'){ SKS.demo('sig',cur); }
  else if(a==='snd-demo'){ SKS.demo('all',cur); toast('🔊 Играют голоса скина «'+A.name(cur)+'»'); }
  else if(a==='snd-stop'){ SKS.demoStop(); }
  else if(a==='snd-toggle'){ A.setSnd(!A.sndOn()); render(); toast(A.sndOn()?'🔊 Звуки скинов включены':'Звуки скинов выключены'); }
  else if(a==='copy') copy(A.exportJson());
  else if(a==='paste'){ const t=prompt('Вставь настройки скинов (JSON):'); if(t){ const r=A.importJson(t); toast(r.ok?'Применено параметров: '+r.n:'Не получилось: '+r.err,r.ok?'#10b981':'#ef4444'); } render(); }
 }
 function onInput(e){
  const t=e.target; if(!t.dataset||!t.dataset.sp) return; try{ S.lastAct=performance.now(); }catch(_){}
  const k=t.dataset.sp, cur=A.current(), P=A.PMAP[k];
  if(e.type==='input'&&(t.type==='range'||t.type==='color')){
   const r=A.set(cur,k,t.value); if(r.ok){ const o=secEl().querySelector('[data-sv="'+k+'"]'); if(o) o.textContent=shown(P,r.val); }
  } else if(e.type==='change'){ A.set(cur,k,t.value); render(); }
 }

 /* ───── терминал ───── */
 const ALIAS={форма:'sup',форму:'sup',рельеф:'amp',шум:'amp',частота:'freq',шипы:'spike',нити:'fil',радужность:'irid',прозрачность:'win',контур:'fres',свечение:'glow',яркость:'glow',окраска:'mix',смешивание:'mix',узор:'mot',масштаб:'ms',скорость:'mt',сила:'ma',клетка:'cage',яркость_клетки:'cm',частицы:'ps',направление:'pd',скорость_частиц:'psp',заметность:'pm',цвет:'pal1',цвет1:'pal0',цвет2:'pal1',цвет3:'pal2',мотив1:'mc',мотив2:'md'};
 const COLORS={красный:'#e11d1d',оранжевый:'#f97316',желтый:'#facc15',зеленый:'#22c55e',голубой:'#38bdf8',синий:'#3b82f6',фиолетовый:'#8b5cf6',розовый:'#ec4899',белый:'#ffffff',черный:'#0a0a0a',серый:'#71717a',золотой:'#d4af37',бирюзовый:'#14b8a6',бордовый:'#7f1d1d',салатовый:'#a3e635'};
 const SHAPES={шар:2,куб:10,скругленный:5,пирамида:1.6,октаэдр:1.4,ромб:1.4};
 const keyOf=w=>{ const k=nq(w); return ALIAS[k]||(A.PMAP[k]?k:null); };
 function find(str,strict){
  const q=nq(str); if(!q) return null; const ids=A.list();
  let id=ids.find(i=>i===q)||ids.find(i=>nq(A.name(i))===q); if(id) return id;
  if(q.length<3) return null;
  id=ids.find(i=>i.indexOf(q)===0||nq(A.name(i)).indexOf(q)===0); if(id) return id;
  return strict?null:(ids.find(i=>nq(A.name(i)).indexOf(q)>=0)||null);
 }
 function parseVal(k,v){
  const P=A.PMAP[k], n=nq(v);
  if(P.type==='color') return COLORS[n]||v;
  if(k==='sup'&&SHAPES[n]!==undefined) return SHAPES[n];
  if(k==='mot'){ if(/^(нет|без|выкл)/.test(n)) return 0; let i=A.MOTIFS.findIndex(x=>nq(x)===n); if(i<0) i=A.MOTIFS.findIndex((x,ix)=>ix&&nq(x).indexOf(n)===0); if(i>=0) return i; }
  if(k==='cage'){ const i=A.CAGES.findIndex(x=>nq(x).indexOf(n)===0); if(i>=0) return i; }
  if(k==='ps'){ const i=A.PSTY.findIndex(x=>nq(x).indexOf(n)===0); if(i>=0) return i; }
  if(k==='pd'){ if(/^(вниз|пада|дожд)/.test(n)) return -1; if(/^(вверх|подним)/.test(n)) return 1; }
  return String(v).replace(',','.');
 }
 function rangeText(k){ const P=A.PMAP[k];
  if(P.type==='color') return 'цвет в формате #rrggbb или название (красный, синий, золотой…)';
  if(P.type==='select') return 'варианты: '+P.opts.slice(0,9).join(', ')+(P.opts.length>9?'…':'');
  return 'от '+P.min+' до '+P.max; }
 function info(){
  const id=A.current(), s=A.eff(id), n=k=>shown(A.PMAP[k],valOf(s,k));
  say('«'+s.n+'»'+(A.isCustom(id)?' ✎':'')+': форма '+n('sup')+', рельеф '+n('amp')+', частота '+n('freq')+', шипы '+n('spike')+', нити '+n('fil')+', радужность '+n('irid')+', прозрачность '+n('win')+', свечение '+n('glow')+'.');
  say('Узор: '+n('mot')+' (сила '+n('ma')+', масштаб '+n('ms')+', скорость '+n('mt')+'). Клетка: '+n('cage')+'. Частицы: '+n('ps')+'. Цвета: '+s.pal.join(' ')+', узор '+s.mc+' / '+s.md+'.');
 }
 const helpLines=()=>[
  '«скины» открывает вкладку. «скин матрица» примеряет скин без смены темы, «скин закрепи» оставляет его, «скин авто» возвращает скин темы.',
  'Настройка: «скин форма куб», «скин узор руны», «скин цвет2 красный», «скин матрица рельеф 0.4». Параметры: форма, рельеф, частота, шипы, нити, радужность, прозрачность, контур, свечение, окраска, узор, масштаб, скорость, сила, клетка, частицы, направление, цвет1–3, мотив1–2.',
  '«скин звук» проигрывает голоса скина, «скин звук джингл» его мелодию-визитку, «скин звук олимп» — чужой скин, «скин звуки выкл» отключает. «скин инфо» показывает параметры. «скин сброс» сбрасывает этот скин, «скин сброс всё» все. «скин экспорт» и «скин импорт {…}» переносят настройки. «скин выкл» и «скин вкл» выключают и включают скины.'];
 function openTab(){ try{ UI.open(); UI.setTab('skin'); }catch(e){} }
 function command(q,n){
  if(/^(покажи|какие|список|открой|настрой\w*)\s+скин/.test(n)){ openTab(); say('Вкладка «Скины» открыта: примерка, закрепление и настройка.'); return true; }
  const m=/^\/?(скины|скин|skins|skin|примерь|примерка|надень)(?:\s+(.*))?$/.exec(n); if(!m) return false;
  const toks=(m[2]||'').trim().split(/\s+/).filter(Boolean), t0=toks[0]||'', rest=toks.join(' ');
  const nf=w=>say('Не нашёл «'+w+'». Попробуй название темы или вселенной, например «скин матрица». Все скины на вкладке «Скины».');
  if(!t0||/^(список|list|все|панель|меню)$/.test(t0)){ openTab(); say('Вкладка «Скины» открыта. Команды: «скин помощь».'); return true; }
  if(/^(помощь|help|\?|команды)$/.test(t0)){ helpLines().forEach(say); return true; }
  if(/^(авто|auto|тема|тему|открепи|unpin)$/.test(t0)){ A.auto(); refresh(); say('Скин снова следует теме: «'+A.name(A.current())+'».'); return true; }
  if(/^(закрепи|закрепить|pin)$/.test(t0)){
   const w=toks.slice(1).join(' '), id=w?find(w):null; if(w&&!id){ nf(w); return true; }
   const r=A.pin(id||undefined); refresh(); say(r?'Закреплён скин «'+A.name(r)+'». Вернуть скин темы: «скин авто».':'Нечего закреплять.'); return true; }
  if(/^(вкл|включи|on)$/.test(t0)){ A.setOn(true); refresh(); say('Скины включены.'); return true; }
  if(/^(выкл|выключи|off)$/.test(t0)){ A.setOn(false); refresh(); say('Скины выключены: сфера в обычном виде.'); return true; }
  if(/^(инфо|info|параметры|покажи)$/.test(t0)){ info(); return true; }
  if(/^(сброс|сбрось|reset)$/.test(t0)){
   const w=toks.slice(1).join(' ');
   if(/^(все|всё|all)$/.test(w)){ const k=A.resetAll(); refresh(); say(k?'Сброшены настройки скинов: '+k+'.':'Настроенных скинов нет.'); return true; }
   const id=w?find(w):A.current(); if(!id){ nf(w); return true; }
   say(A.reset(id)?'Скин «'+A.name(id)+'» вернулся к заводским настройкам.':'У скина «'+A.name(id)+'» нет личных настроек.'); refresh(); return true; }
  if(/^(звук|звуки|sound|sounds|snd)$/.test(t0)){
   const w=toks.slice(1).join(' ');
   if(/^(выкл|off)$/.test(w)){ A.setSnd(false); refresh(); say('Звуки скинов выключены: сфера говорит обычными голосами.'); return true; }
   if(/^(вкл|on)$/.test(w)){ A.setSnd(true); refresh(); say('Звуки скинов включены.'); return true; }
   if(/^(стоп|stop)$/.test(w)){ SKS.demoStop(); say('Остановил.'); return true; }
   const jin=/^(джингл|jingle|сигнатура)/.test(w), nm=w.replace(/^(джингл|jingle|сигнатура)\s*/,''), id=nm?find(nm):A.current();
   if(nm&&!id){ nf(nm); return true; }
   if(!A.sndOn()){ A.setSnd(true); refresh(); }
   SKS.demo(jin?'sig':'all',id); say('Звук скина «'+A.name(id)+'»: '+SKS.info(id)+'. «скин звуки выкл» отключит звуки скинов.'); return true; }
  if(/^(экспорт|export)$/.test(t0)){ copy(A.exportJson()); say('Настройки скинов скопированы в буфер обмена.'); return true; }
  if(/^(импорт|import)$/.test(t0)){
   const raw=String(q).trim().replace(/^\/?\S+\s+\S+\s*/,''); const r=A.importJson(raw);
   say(r.ok?'Импортировано параметров: '+r.n+'.':'Не получилось: '+r.err+'.'); refresh(); return true; }
  if(/^(set|уст\w*|задай|поставь)$/.test(t0)) toks.shift();
  /* [скин] [параметр значение] */
  let target=null, used=0;
  if(!keyOf(toks[0]||'')){ for(let len=Math.min(3,toks.length);len>=1;len--){ const id=find(toks.slice(0,len).join(' '),true); if(id){ target=id; used=len; break; } } }
  const ptoks=toks.slice(used);
  if(target&&!ptoks.length){ A.try(target); refresh(); say('Примерка: «'+A.name(target)+'». Тема приложения не менялась. «скин закрепи» оставит скин, «скин авто» вернёт скин темы.'); return true; }
  const key=keyOf(ptoks[0]||'');
  if(!key){ nf(rest||t0); return true; }
  const val=ptoks.slice(1).join(' ');
  if(!val){ say('Укажи значение: «скин '+nq(ptoks[0])+' …». '+rangeText(key)+'.'); return true; }
  const id=target||A.current(), r=A.set(id,key,parseVal(key,val));
  if(!r.ok){ say('Не получилось: '+r.err+'. '+rangeText(key)+'.'); return true; }
  if(target&&target!==A.current()) A.try(target);
  refresh(); say('«'+A.name(id)+'» · '+A.PMAP[key].l.toLowerCase()+' = '+shown(A.PMAP[key],r.val)+'.'); return true;
 }
 return {render,refresh,command};
})();
