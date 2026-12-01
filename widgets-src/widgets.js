/* ===== Reality widgets: 🎯 Цель-мишень + 🎬 Награда за галочку =====
   Состояние: state.wgGoal (цель) и state.wgFx (настройки) — входят в экспорт и синхронизацию.
   Файлы гифок/звуков: IndexedDB «rs_wg_fx» (большие файлы не раздувают основное хранилище). */
(function () {
'use strict';
const q$ = (s, r) => (r || document).querySelector(s);
const H = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const iso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const toast = (m, c) => { try { showToast(m, c); } catch (e) {} };
const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const m = n % 10; return n > 10 && n < 20 ? c : m > 1 && m < 5 ? b : m === 1 ? a : c; };
const save = () => { try { saveState(); } catch (e) {} };
const soft = () => { try { persist(); } catch (e) {} };

/* ============================================================
   1. МИШЕНЬ: рисуем доску один раз как SVG-картинку (текстура, фаска, тени, проволока)
   ============================================================ */
const NUMS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
function boardSVG() {
  const C = 200, P = (r, a) => [C + r * Math.sin(a * Math.PI / 180), C - r * Math.cos(a * Math.PI / 180)];
  const f = n => n.toFixed(2);
  const wedge = (r0, r1, a0, a1) => { const [x0, y0] = P(r1, a0), [x1, y1] = P(r1, a1), [x2, y2] = P(r0, a1), [x3, y3] = P(r0, a0); return `M${f(x0)} ${f(y0)}A${r1} ${r1} 0 0 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${r0} ${r0} 0 0 0 ${f(x3)} ${f(y3)}Z`; };
  const R = { rim: 199, sur: 171, dOut: 166, dIn: 156, tOut: 104, tIn: 94, ob: 42, bull: 20 };
  let seg = '', wires = '', nums = '';
  for (let i = 0; i < 20; i++) {
    const a0 = i * 18 - 9, a1 = i * 18 + 9, even = i % 2 === 0;
    const single = even ? 'url(#gW)' : 'url(#gR)', ring = even ? 'url(#gR)' : 'url(#gW)';
    seg += `<path d="${wedge(R.ob, R.dIn, a0, a1)}" fill="${single}"/>`;
    seg += `<path d="${wedge(R.dIn, R.dOut, a0, a1)}" fill="${ring}"/>`;
    seg += `<path d="${wedge(R.tIn, R.tOut, a0, a1)}" fill="${ring}"/>`;
    const [wx0, wy0] = P(R.ob, a0), [wx1, wy1] = P(R.dOut, a0);
    wires += `<path d="M${f(wx0)} ${f(wy0)}L${f(wx1)} ${f(wy1)}"/>`;
    const [nx, ny] = P(185, i * 18);
    nums += `<text x="${f(nx)}" y="${f(ny)}" transform="rotate(${i * 18} ${f(nx)} ${f(ny)})" text-anchor="middle" dominant-baseline="central">${NUMS[i]}</text>`;
  }
  const rings = [R.dOut, R.dIn, R.tOut, R.tIn, R.ob, R.bull].map(r => `<circle cx="200" cy="200" r="${r}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="800" height="800">
<defs>
 <radialGradient id="gR" cx="35%" cy="30%" r="90%"><stop offset="0" stop-color="#ee2c33"/><stop offset=".6" stop-color="#c3161d"/><stop offset="1" stop-color="#8d0c13"/></radialGradient>
 <radialGradient id="gW" cx="35%" cy="30%" r="90%"><stop offset="0" stop-color="#ffffff"/><stop offset=".65" stop-color="#f1f1f1"/><stop offset="1" stop-color="#d6d6d6"/></radialGradient>
 <radialGradient id="gS" cx="40%" cy="32%" r="85%"><stop offset="0" stop-color="#d51a22"/><stop offset=".55" stop-color="#9e0f16"/><stop offset="1" stop-color="#4f0509"/></radialGradient>
 <radialGradient id="gB" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#ff5a5f"/><stop offset=".5" stop-color="#cf1b22"/><stop offset="1" stop-color="#7d0a10"/></radialGradient>
 <radialGradient id="gOB" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d8d8d8"/></radialGradient>
 <linearGradient id="gRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffb3b6"/><stop offset=".7" stop-color="#8a0b12"/><stop offset="1" stop-color="#2b0205"/></linearGradient>
 <linearGradient id="gIn" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></linearGradient>
 <radialGradient id="gLit" cx="30%" cy="24%" r="85%"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".35" stop-color="#fff" stop-opacity=".06"/><stop offset=".7" stop-color="#200000" stop-opacity=".14"/><stop offset="1" stop-color="#1a0000" stop-opacity=".52"/></radialGradient>
 <filter id="nzD" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 0  0 0 0 0 0  1.3 0 0 0 -.38"/></filter>
 <filter id="nzL" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 1.2 0 0 -.52"/></filter>
 <filter id="bl"><feGaussianBlur stdDeviation="1.1"/></filter>
 <filter id="bl2"><feGaussianBlur stdDeviation="3"/></filter>
 <filter id="ts" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.4" stdDeviation="1.1" flood-color="#2a0003" flood-opacity=".85"/></filter>
 <clipPath id="cp"><circle cx="200" cy="200" r="${R.rim}"/></clipPath>
 <clipPath id="cpf"><circle cx="200" cy="200" r="${R.dOut}"/></clipPath>
</defs>
<circle cx="200" cy="203" r="${R.rim}" fill="#1a0000" opacity=".5" filter="url(#bl2)"/>
<circle cx="200" cy="200" r="${R.rim}" fill="url(#gS)"/>
<circle cx="200" cy="200" r="${R.rim - 3}" fill="none" stroke="url(#gRim)" stroke-width="5"/>
<circle cx="200" cy="200" r="${R.sur + 1}" fill="none" stroke="url(#gIn)" stroke-width="3"/>
<g font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="23" fill="#fff" filter="url(#ts)">${nums}</g>
<circle cx="200" cy="200" r="${R.dOut + 1.5}" fill="#4a0509"/>
<g>${seg}</g>
<circle cx="200" cy="200" r="${R.ob}" fill="url(#gOB)"/>
<circle cx="200" cy="200" r="${R.bull}" fill="url(#gB)"/>
<g fill="none" stroke="#2a0003" stroke-opacity=".55" stroke-width="2.2" filter="url(#bl)" transform="translate(.9 1.5)">${rings}<g>${wires}</g></g>
<g fill="none" stroke="#fafafa" stroke-opacity=".95" stroke-width=".9" stroke-linecap="round">${rings}<g>${wires}</g></g>
<g fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".5" transform="translate(-.4 -.5)">${rings}</g>
<g clip-path="url(#cpf)"><rect width="400" height="400" filter="url(#nzD)" opacity=".26" style="mix-blend-mode:multiply"/><rect width="400" height="400" filter="url(#nzL)" opacity=".16"/></g>
<circle cx="200" cy="200" r="${R.rim}" fill="url(#gLit)"/>
<circle cx="200" cy="200" r="${R.sur}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="2" filter="url(#bl)"/>
<path d="M60 120A160 160 0 0 1 150 48" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round" filter="url(#bl)"/>
</svg>`;
}
function dartSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 64" width="920" height="128">
<defs>
 <linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#dcdcdc"/><stop offset=".55" stop-color="#9a9a9a"/><stop offset="1" stop-color="#e9e9e9"/></linearGradient>
 <linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#e6e6e6"/><stop offset="1" stop-color="#b9b9b9"/></linearGradient>
 <linearGradient id="fr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a5f"/><stop offset=".6" stop-color="#d1131b"/><stop offset="1" stop-color="#7b0a10"/></linearGradient>
 <linearGradient id="fw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfcfcf"/></linearGradient>
</defs>
<path d="M0 32L44 27.5V36.5Z" fill="url(#st)"/>
<rect x="44" y="23" width="120" height="18" rx="5" fill="url(#st)"/>
<g stroke="#6b6b6b" stroke-opacity=".6" stroke-width="1.1">${Array.from({ length: 15 }, (_, i) => `<path d="M${54 + i * 7.2} 23.5V40.5"/>`).join('')}</g>
<rect x="46" y="24" width="116" height="4" rx="2" fill="#fff" opacity=".7"/>
<rect x="164" y="26.5" width="90" height="11" rx="3" fill="url(#sh)"/>
<rect x="164" y="27.5" width="90" height="2.5" fill="#fff" opacity=".8"/>
<rect x="236" y="23" width="26" height="18" rx="3" fill="url(#fr)"/>
<path d="M262 27L350 3Q362 1 372 6L452 14Q458 15 458 21L458 32L262 32Z" fill="url(#fr)"/>
<path d="M262 37L350 61Q362 63 372 58L452 50Q458 49 458 43L458 32L262 32Z" fill="url(#fw)"/>
<path d="M262 32H458" stroke="#7b0a10" stroke-opacity=".5" stroke-width="1.2"/>
<path d="M300 29.5L355 9" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
</svg>`;
}
let BOARD_URL = '', DART_URL = '';
try {
  BOARD_URL = URL.createObjectURL(new Blob([boardSVG()], { type: 'image/svg+xml' }));
  DART_URL = URL.createObjectURL(new Blob([dartSVG()], { type: 'image/svg+xml' }));
} catch (e) { BOARD_URL = DART_URL = ''; }

/* ---------- данные цели ---------- */
const GOAL_DEF = 'Нажми, чтобы вписать цель в 10-ку!';
const getGoal = () => { const g = state.wgGoal; return g && typeof g === 'object' ? g : { type: 'text', text: '', image: '', deadline: '' }; };
function dayDiff(dl) {
  if (!dl) return null;
  const p = dl.split('-').map(Number), n = new Date();
  return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
}
function deadlineBadge(g) {
  if (!g.deadline) return `<div class="dg-badge"><span>⏳</span><span>Дедлайн не задан</span></div>`;
  const d = dayDiff(g.deadline), dt = new Date(g.deadline + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  if (d < 0) return `<div class="dg-badge late"><span>⌛</span><span>Просрочено на ${-d} ${plural(-d, 'день', 'дня', 'дней')}</span><small>(${dt})</small></div>`;
  if (d <= 0) return `<div class="dg-badge hot"><span>🔥</span><span>Сегодня последний день!</span></div>`;
  return `<div class="dg-badge${d <= 3 ? ' hot' : ''}"><span>⏳</span><span>Осталось ${d} ${plural(d, 'день', 'дня', 'дней')}</span><small>до ${dt}</small></div>`;
}
function dartHTML() {
  const g = getGoal(), empty = g.type === 'text' && !(g.text || '').trim();
  const txt = (g.text || '').trim();
  let inner;
  if (g.type === 'image' && g.image) {
    inner = `<div class="dg-note img"><img class="dg-img" src="${H(g.image)}" alt="Цель">${txt ? `<div class="dg-cap">${H(txt)}</div>` : ''}</div>`;
  } else {
    const t = empty ? GOAL_DEF : txt, n = t.length, sz = n <= 14 ? 'l' : n <= 34 ? '' : n <= 62 ? 's' : 'xs';
    inner = `<div class="dg-note"><div class="dg-txt ${sz}" style="${empty ? 'opacity:.55' : ''}">${H(t)}</div></div>`;
  }
  return `<div class="wg-card dg-card">
    <div class="wg-head"><span class="wg-title">🎯 Главная цель</span><button type="button" class="wg-btn" onclick="WG.openGoal()">Изменить</button></div>
    <div class="dg-stage" onclick="WG.openGoal()" title="Нажмите, чтобы изменить цель в яблочке">
      <img class="dg-board" src="${BOARD_URL}" alt="" draggable="false">
      <div class="dg-noteW">${inner}<i class="dg-pin"></i></div>
      <div class="dg-dart"><img src="${DART_URL}" alt="" draggable="false"></div>
    </div>
    ${deadlineBadge(g)}
  </div>`;
}
function throwDart() {
  document.querySelectorAll('.dg-dart').forEach(d => { d.classList.remove('hit', 'fly'); void d.offsetWidth; d.classList.add('fly'); setTimeout(() => d.classList.remove('fly'), 800); });
  document.querySelectorAll('.dg-stage').forEach(s => setTimeout(() => { s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); setTimeout(() => s.classList.remove('bump'), 600); }, 480));
}
function hitDart() {
  document.querySelectorAll('.dg-dart').forEach(d => { d.classList.remove('hit', 'fly'); void d.offsetWidth; d.classList.add('hit'); setTimeout(() => d.classList.remove('hit'), 600); });
}

/* ---------- общие модалки ---------- */
function modal(html, cls) {
  const b = document.createElement('div'); b.className = 'wg-back';
  b.innerHTML = `<div class="wg-modal ${cls || ''}" role="dialog">${html}</div>`;
  b.addEventListener('pointerdown', e => { if (e.target === b) b.__down = true; });
  b.addEventListener('click', e => { if (e.target === b && b.__down) closeModal(b); b.__down = false; });
  ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation()));
  document.body.appendChild(b); return b;
}
function closeModal(b) { if (b && b.parentNode) b.remove(); }
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return; const all = document.querySelectorAll('.wg-back'); if (!all.length) return;
  e.stopImmediatePropagation(); e.preventDefault(); closeModal(all[all.length - 1]);
}, true);
function wgConfirm(text, yes, label) {
  const m = modal(`<h3>${H(text)}</h3><div class="wg-row"><button class="wg-btn" data-n>Отмена</button><button class="wg-btn solid" data-y>${H(label || 'Да')}</button></div>`);
  m.querySelector('[data-n]').onclick = () => closeModal(m);
  m.querySelector('[data-y]').onclick = () => { closeModal(m); yes(); };
}

/* ---------- редактор цели ---------- */
function shrink(file, max = 560) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', .85)); }; im.onerror = rej; im.src = fr.result; };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
}
function openGoal() {
  const g = getGoal(); let mode = g.type === 'image' ? 'image' : 'text', img = g.image || '';
  const m = modal(`<h3>🎯 Попасть в 10-ку: цель <button class="x" data-x>✕</button></h3>
    <div class="wg-seg"><button data-m="text">✍️ Текст</button><button data-m="image">🖼 Картинка</button></div>
    <div data-p="text"><label class="wg-lab">Цель</label><textarea class="wg-ta" rows="3" maxlength="120" placeholder="Напишите вашу главную цель…">${H(g.text || '')}</textarea></div>
    <div data-p="image"><label class="wg-lab">Картинка на листок</label><input type="file" accept="image/*" class="wg-in" data-file>
      <img class="wg-prev" data-prev alt="" style="display:${img ? 'block' : 'none'}" src="${H(img)}">
      <label class="wg-lab">Подпись (необязательно)</label><input class="wg-in" maxlength="40" data-cap value="${H(g.type === 'image' ? g.text || '' : '')}" placeholder="Коротко, под картинкой">
      <div class="wg-hint">Картинка автоматически уменьшается и прикрепляется на листок в центре мишени.</div></div>
    <label class="wg-lab">Дедлайн</label><input type="date" class="wg-in" data-dl value="${H(g.deadline || '')}">
    <div class="wg-chips" data-ch><button data-d="7">+7 дней</button><button data-d="30">+30</button><button data-d="90">+90</button><button data-d="eom">Конец месяца</button><button data-d="0">Без дедлайна</button></div>
    <div class="wg-row"><button class="wg-btn" data-x>Отмена</button><button class="wg-btn solid" data-ok>Прикрепить 🎯</button></div>`);
  const ta = q$('textarea', m), file = q$('[data-file]', m), prev = q$('[data-prev]', m), dl = q$('[data-dl]', m), cap = q$('[data-cap]', m);
  const paint = () => {
    m.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    m.querySelectorAll('[data-p]').forEach(p => p.style.display = p.dataset.p === mode ? '' : 'none');
  };
  paint();
  m.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; paint(); });
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => closeModal(m));
  file.onchange = async () => { const f = file.files && file.files[0]; if (!f) return; try { img = await shrink(f); prev.src = img; prev.style.display = 'block'; } catch (e) { toast('Не удалось прочитать картинку', '#ef4444'); } };
  q$('[data-ch]', m).onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset.d, t = new Date();
    if (d === '0') dl.value = ''; else if (d === 'eom') dl.value = iso(new Date(t.getFullYear(), t.getMonth() + 1, 0)); else { t.setDate(t.getDate() + +d); dl.value = iso(t); }
  };
  q$('[data-ok]', m).onclick = () => {
    if (mode === 'image' && !img) { toast('Выберите картинку или переключитесь на текст', '#ef4444'); return; }
    state.wgGoal = { type: mode, text: (mode === 'image' ? cap.value : ta.value).trim().slice(0, 120), image: img, deadline: dl.value || '' };
    closeModal(m); save(); throwDart();
    toast('🎯 Цель в десятке!', '#ef4444');
  };
  if (mode === 'text') setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 60);
}

/* ============================================================
   2. ГИФКИ-НАГРАДЫ: настройки, база (IndexedDB), воспроизведение
   ============================================================ */
const DEF_PHR = [
  'Ещё шаг к десятке! 🎯', 'Так держать — мишень ближе!', 'Попадание! Следующий дротик?', 'Каждая галочка — очко в 10-ку',
  'Ты делаешь это. Продолжай!', 'К цели «{цель}» стало ближе', 'До дедлайна {дней} — ты успеваешь!', 'Маленький шаг — большой результат 💪',
  'Вот это темп! 🔥', 'Железная дисциплина!'
];
function fxS() {
  let f = state.wgFx; if (!f || typeof f !== 'object') f = state.wgFx = {};
  const D = { on: true, vol: 80, dur: 4, snd: true, builtin: true, bsnd: true, cap: true, pos: 'c', hook: true, phrases: null, count: { d: '', n: 0 }, total: 0 };
  Object.keys(D).forEach(k => { if (f[k] === undefined) f[k] = D[k] && typeof D[k] === 'object' ? { ...D[k] } : D[k]; });
  return f;
}
let DB = null, LIB = [], dbOk = false, libReady = false;
function dbOpen() {
  return new Promise((res, rej) => {
    try { const r = indexedDB.open('rs_wg_fx', 1); r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked')); } catch (e) { rej(e); }
  });
}
const dbStore = m => DB.transaction('items', m).objectStore('items');
const dbAll = () => new Promise((res, rej) => { const q = dbStore('readonly').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); });
const dbPut = it => new Promise(res => { if (!DB) return res(); try { const o = { ...it }; delete o._u; const q = dbStore('readwrite').put(o); q.onsuccess = q.onerror = () => res(); } catch (e) { res(); } });
const dbDel = id => new Promise(res => { if (!DB) return res(); try { const q = dbStore('readwrite').delete(id); q.onsuccess = q.onerror = () => res(); } catch (e) { res(); } });
const dbClear = () => new Promise(res => { if (!DB) return res(); try { const q = dbStore('readwrite').clear(); q.onsuccess = q.onerror = () => res(); } catch (e) { res(); } });
const urlOf = it => it.blob ? (it._u || (it._u = URL.createObjectURL(it.blob))) : (it.url || '');
const isVideo = it => (it.type || '').startsWith('video/') || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(it.url || '');
const gifs = () => LIB.filter(i => i.kind === 'gif');
const sounds = () => LIB.filter(i => i.kind === 'sound');
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
async function loadLib() {
  try { DB = await dbOpen(); LIB = await dbAll(); dbOk = true; } catch (e) { DB = null; dbOk = false; }
  LIB.sort((a, b) => (a.added || 0) - (b.added || 0)); libReady = true; refreshAll();
}
async function addFiles(fileList, kind) {
  let n = 0, bad = 0;
  for (const f of [...fileList]) {
    const t = f.type || '';
    const okG = kind === 'gif' && (t.startsWith('image/') || /^video\/(mp4|webm|ogg|quicktime)/.test(t));
    const okS = kind === 'sound' && (t.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(f.name));
    if (!okG && !okS) { bad++; continue; }
    if (f.size > 30 * 1024 * 1024) { toast('«' + f.name + '» больше 30 МБ — пропущено', '#ef4444'); continue; }
    const it = { id: newId(kind === 'gif' ? 'g' : 's'), kind, name: f.name.replace(/\.[^.]+$/, '').slice(0, 60), type: t || (kind === 'sound' ? 'audio/mpeg' : 'image/gif'), blob: f, on: true, snd: 'rand', added: Date.now() };
    LIB.push(it); await dbPut(it); n++;
  }
  if (n) toast(`✅ Добавлено: ${n}${dbOk ? '' : ' (хранилище недоступно — до перезагрузки)'}`, '#10b981');
  if (bad) toast('Часть файлов не подошла по формату', '#f59e0b');
  refreshAll(); renderLib();
}
function addUrl(u) {
  u = (u || '').trim(); if (!/^https?:\/\//i.test(u)) { toast('Нужна прямая ссылка на файл (https://…gif / .mp4)', '#ef4444'); return; }
  const it = { id: newId('g'), kind: 'gif', name: (u.split('/').pop() || u).split('?')[0].slice(0, 50) || 'ссылка', type: 'url', url: u, on: true, snd: 'rand', added: Date.now() };
  const done = ok => { if (!ok) { toast('Ссылка не открылась как картинка/видео', '#ef4444'); return; } LIB.push(it); dbPut(it); refreshAll(); renderLib(); toast('✅ Гифка добавлена', '#10b981'); };
  if (isVideo(it)) { const v = document.createElement('video'); v.onloadeddata = () => done(true); v.onerror = () => done(false); v.src = u; }
  else { const im = new Image(); im.onload = () => done(true); im.onerror = () => done(false); im.src = u; }
}

/* ---------- встроенные звуки (синтез) ---------- */
let AC2 = null, MG = null;
function actx() {
  if (!AC2) { AC2 = new (window.AudioContext || window.webkitAudioContext)(); MG = AC2.createGain(); MG.connect(AC2.destination); }
  if (AC2.state === 'suspended') AC2.resume(); MG.gain.value = Math.pow(fxS().vol / 100, 1.5); return AC2;
}
function tn(f, t0, d, type = 'sine', v = .22, f2) {
  const c = actx(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + d);
  o.connect(g); g.connect(MG); o.start(t); o.stop(t + d + .03);
}
function nz(t0, d, v = .2, fq = 1200, type = 'lowpass') {
  const c = actx(), n = Math.max(1, Math.floor(c.sampleRate * d)), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = type; fl.frequency.value = fq; g.gain.value = v; s.buffer = b;
  s.connect(fl); fl.connect(g); g.connect(MG); s.start(c.currentTime + t0);
}
const BSND = {
  ding: () => { tn(880, 0, .6, 'sine', .25); tn(1318, .1, .7, 'sine', .2); },
  fanfare: () => { [523, 659, 784, 1047].forEach((f, i) => { tn(f, i * .09, .35, 'triangle', .2); tn(f * 2, i * .09, .2, 'sine', .06); }); [523, 659, 784, 1047].forEach(f => tn(f, .4, .8, 'triangle', .12)); },
  coin: () => { tn(988, 0, .08, 'square', .12); tn(1319, .08, .45, 'square', .12); },
  dart: () => { nz(0, .12, .5, 700); tn(180, 0, .16, 'sine', .35, 55); tn(2400, 0, .03, 'square', .05); },
  applause: () => { for (let i = 0; i < 26; i++) nz(i * .05 + Math.random() * .03, .09, .22, rnd(1500, 4500), 'bandpass'); },
  sparkle: () => { for (let i = 0; i < 8; i++) tn(rnd(1500, 3600), i * .07, .35, 'sine', .1); },
  levelup: () => { [392, 494, 587, 784, 988].forEach((f, i) => tn(f, i * .07, .3, 'triangle', .2)); }
};
const BSND_KEYS = Object.keys(BSND);

/* ---------- встроенные визуальные эффекты (canvas, красный/белый/золото) ---------- */
function bg(ctx, W, H) { const g = ctx.createRadialGradient(W * .3, H * .2, 10, W * .5, H * .6, W * .8); g.addColorStop(0, '#ef4444'); g.addColorStop(.5, '#a31018'); g.addColorStop(1, '#3a0408'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
const PAL = ['#ffffff', '#ef4444', '#fecaca', '#fbbf24', '#ffffff', '#dc2626'];
const FXE = {
  confetti(c, W, H) {
    const P = Array.from({ length: 120 }, () => ({ x: rnd(0, W), y: rnd(-H, 0), vx: rnd(-40, 40), vy: rnd(90, 260), r: rnd(0, 6), vr: rnd(-8, 8), s: rnd(5, 11), c: pick(PAL) }));
    return (ctx, t, dt) => { bg(ctx, W, H); P.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; if (p.y > H + 20) { p.y = -10; p.x = rnd(0, W); } ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.cos(p.r * 1.7)); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); ctx.restore(); });
      const k = Math.min(1, t * 4); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k * (1 + .06 * Math.sin(t * 8)), k * (1 + .06 * Math.sin(t * 8))); ctx.font = '84px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎉', 0, 0); ctx.restore(); };
  },
  fireworks(c, W, H) {
    const S = []; let nx = 0;
    return (ctx, t, dt) => { bg(ctx, W, H);
      if (t >= nx) { nx = t + rnd(.35, .6); const x = rnd(W * .2, W * .8), y = rnd(H * .2, H * .55), col = pick(['#ffffff', '#fecaca', '#fbbf24', '#ff6b6b']); for (let i = 0; i < 38; i++) { const a = i / 38 * Math.PI * 2 + rnd(0, .2), v = rnd(70, 190); S.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1.1, col }); } }
      ctx.lineCap = 'round'; S.forEach(p => { p.px = p.x; p.py = p.y; p.vy += 120 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; ctx.strokeStyle = p.col; ctx.globalAlpha = Math.max(0, p.l); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke(); });
      ctx.globalAlpha = 1; for (let i = S.length - 1; i >= 0; i--) if (S[i].l <= 0) S.splice(i, 1); };
  },
  bullseye(c, W, H) {
    const cx = W / 2, cy = H / 2 + 6, P = [];
    return (ctx, t, dt) => { bg(ctx, W, H);
      const sc = Math.min(1, t / .4), e = 1 - Math.pow(1 - sc, 3), shake = t > .62 ? Math.sin(t * 60) * 5 * Math.exp(-(t - .62) * 7) : 0, R = 112 * e;
      ctx.save(); ctx.translate(cx + shake, cy); [1, .8, .62, .44, .26, .12].forEach((k, i) => { ctx.beginPath(); ctx.arc(0, 0, R * k, 0, 7); ctx.fillStyle = i % 2 ? '#dc2626' : '#fff'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 10; ctx.fill(); }); ctx.restore(); ctx.shadowBlur = 0;
      const ft = Math.min(1, Math.max(0, (t - .3) / .32)), fe = 1 - Math.pow(1 - ft, 3), dx = cx + 8 + (1 - fe) * 260, dy = cy - 8 - (1 - fe) * 220;
      if (t > .3) { ctx.save(); ctx.translate(dx, dy); ctx.rotate(-.66); ctx.fillStyle = '#e5e5e5'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, -3); ctx.lineTo(14, 3); ctx.fill(); ctx.fillRect(14, -4, 26, 8); ctx.fillStyle = '#fff'; ctx.fillRect(40, -2.5, 24, 5); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(62, 0); ctx.lineTo(94, -15); ctx.lineTo(98, 0); ctx.lineTo(94, 15); ctx.closePath(); ctx.fill(); ctx.restore(); }
      if (t > .62 && !P.hit) { P.hit = 1; for (let i = 0; i < 30; i++) { const a = rnd(0, 7), v = rnd(60, 200); P.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: .8, c: pick(PAL) }); } }
      if (t > .62) { const rt = t - .62; ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, .9 - rt * 1.4) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 14 + rt * 190, 0, 7); ctx.stroke();
        P.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.l -= dt; ctx.globalAlpha = Math.max(0, p.l); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 5, 5); }); ctx.globalAlpha = 1;
        const k = Math.min(1, rt * 5), pop = 1 + .25 * Math.sin(Math.min(1, rt * 3) * Math.PI); ctx.save(); ctx.translate(W - 70, 56); ctx.scale(k * pop, k * pop); ctx.rotate(-.12); ctx.font = '900 54px Arial Black, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#7f1d1d'; ctx.strokeText('10!', 0, 0); ctx.fillStyle = '#fff'; ctx.fillText('10!', 0, 0); ctx.restore(); } };
  },
  coins(c, W, H) {
    const P = Array.from({ length: 34 }, () => ({ x: rnd(0, W), y: rnd(-H, 0), vy: rnd(120, 260), ph: rnd(0, 7), sp: rnd(6, 12), s: rnd(22, 38) }));
    return (ctx, t, dt) => { bg(ctx, W, H); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; P.forEach(p => { p.y += p.vy * dt; if (p.y > H + 30) { p.y = -30; p.x = rnd(0, W); } ctx.save(); ctx.translate(p.x, p.y); ctx.scale(Math.max(.15, Math.abs(Math.cos(p.ph + t * p.sp))), 1); ctx.font = p.s + 'px serif'; ctx.fillText('🪙', 0, 0); ctx.restore(); });
      const k = Math.min(1, t * 4); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.font = '900 64px Arial Black, Arial, sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = '#7f1d1d'; ctx.strokeText('+XP', 0, 0); ctx.fillStyle = '#fff'; ctx.fillText('+XP', 0, 0); ctx.restore(); };
  },
  stars(c, W, H) {
    const P = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * Math.PI * 2, v = rnd(90, 230); return { a, v, s: rnd(14, 32), d: rnd(0, .25) }; });
    return (ctx, t) => { bg(ctx, W, H); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const cx = W / 2, cy = H / 2;
      P.forEach(p => { const tt = Math.max(0, t - p.d); ctx.globalAlpha = Math.max(0, 1 - tt / 1.6); ctx.save(); ctx.translate(cx + Math.cos(p.a) * p.v * tt, cy + Math.sin(p.a) * p.v * tt); ctx.rotate(tt * 4); ctx.font = p.s + 'px serif'; ctx.fillText('⭐', 0, 0); ctx.restore(); }); ctx.globalAlpha = 1;
      const k = 1 + .12 * Math.sin(t * 7); ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.min(1, t * 4) * k, Math.min(1, t * 4) * k); ctx.rotate(Math.sin(t * 5) * .15); ctx.font = '110px serif'; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 30; ctx.fillText('🌟', 0, 0); ctx.restore(); };
  },
  rocket(c, W, H) {
    const P = [];
    return (ctx, t, dt) => { bg(ctx, W, H); const k = Math.min(1, t / 1.3), e = k * k * (3 - 2 * k), x = 40 + e * (W - 90), y = H - 40 - e * (H - 90);
      if (k < 1) for (let i = 0; i < 3; i++) P.push({ x: x - 12, y: y + 12, vx: rnd(-50, 10), vy: rnd(20, 90), l: .6, c: pick(['#fff', '#fbbf24', '#ef4444']) });
      P.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; ctx.globalAlpha = Math.max(0, p.l); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 3 + p.l * 7, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
      if (k >= 1 && !P.b) { P.b = 1; for (let i = 0; i < 46; i++) { const a = rnd(0, 7), v = rnd(70, 220); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: pick(PAL) }); } }
      if (k < 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(-.1); ctx.font = '60px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🚀', 0, 0); ctx.restore(); }
      else { const r = Math.min(1, (t - 1.3) * 4); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(r, r); ctx.font = '900 46px Arial Black, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = '#7f1d1d'; ctx.strokeText('ВПЕРЁД!', 0, 0); ctx.fillStyle = '#fff'; ctx.fillText('ВПЕРЁД!', 0, 0); ctx.restore(); } };
  }
};
const BFX = [['confetti', '🎉', 'fanfare'], ['fireworks', '🎆', 'sparkle'], ['bullseye', '🎯', 'dart'], ['coins', '🪙', 'coin'], ['stars', '🌟', 'ding'], ['rocket', '🚀', 'levelup']].map(a => ({ id: 'b_' + a[0], key: a[0], emoji: a[1], snd: a[2] }));

/* ---------- воспроизведение ---------- */
const FXR = { last: null, lastAt: 0, audio: null, tm: 0, raf: 0, stage: null, shown: null };
function pickSource() {
  const S = fxS(), G = gifs().filter(i => i.on !== false);
  let useUser = G.length && (!S.builtin || Math.random() < .7);
  if (useUser) { let pool = G; if (pool.length > 1) pool = pool.filter(i => i.id !== FXR.last); const it = pick(pool); FXR.last = it.id; return { u: it }; }
  let pool = BFX; if (pool.length > 1) pool = pool.filter(b => b.id !== FXR.last); const b = pick(pool); FXR.last = b.id; return { b };
}
function pickSound(src) {
  const S = fxS(); if (!S.snd) return null;
  const us = sounds().filter(i => i.on !== false);
  if (src.u) {
    const sid = src.u.snd;
    if (sid === 'none') return null; if (sid === 'orig' && isVideo(src.u)) return { orig: 1 };
    if (sid && sid !== 'rand') { const s = sounds().find(x => x.id === sid); if (s) return { u: s }; }
    const pool = us.map(u => ({ u })).concat(S.bsnd ? BSND_KEYS.map(k => ({ k })) : []); return pool.length ? pick(pool) : null;
  }
  if (S.bsnd) return { k: src.b.snd };
  return us.length ? { u: pick(us) } : null;
}
function stopSound() { if (FXR.audio) { try { FXR.audio.pause(); } catch (e) {} FXR.audio = null; } }
function playSnd(s) {
  const S = fxS(); stopSound(); if (!s || s.orig) return;
  try {
    if (s.k) { BSND[s.k](); return; }
    const a = new Audio(urlOf(s.u)); a.volume = Math.min(1, Math.pow(S.vol / 100, 1.2)); FXR.audio = a; const p = a.play(); if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
function phrase() {
  const S = fxS(), g = getGoal(), list = (Array.isArray(S.phrases) && S.phrases.length ? S.phrases : DEF_PHR).filter(Boolean);
  const gt = g.type === 'text' || g.text ? (g.text || '').trim() : '', d = dayDiff(g.deadline);
  const ok = list.filter(p => (!/\{цель\}/.test(p) || gt) && (!/\{дней\}/.test(p) || (g.deadline && d >= 0)));
  const p = pick(ok.length ? ok : DEF_PHR.slice(0, 5));
  return p.replace(/\{цель\}/g, gt).replace(/\{дней\}/g, d == null ? '' : d <= 0 ? 'сегодня' : d + ' ' + plural(d, 'день', 'дня', 'дней'));
}
function closeStage(now) {
  clearTimeout(FXR.tm); cancelAnimationFrame(FXR.raf); const st = FXR.stage; FXR.stage = null;
  if (!st) return; const c = q$('.fx-card', st);
  if (now || !c) { st.remove(); return; } c.classList.add('out'); setTimeout(() => st.remove(), 260);
}
function runCanvas(cv, key, dur) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, step = FXE[key](ctx, W, H); let t0 = 0, last = 0;
  const loop = ts => { if (!t0) t0 = last = ts; const t = (ts - t0) / 1000, dt = Math.min(.05, (ts - last) / 1000); last = ts; try { step(ctx, t, dt); } catch (e) { return; } FXR.raf = requestAnimationFrame(loop); };
  FXR.raf = requestAnimationFrame(loop);
}
function showReward(src, snd, opts) {
  opts = opts || {}; const S = fxS(); closeStage(true); stopSound();
  const st = document.createElement('div'); st.id = 'fxStage'; st.className = 'pos-' + S.pos;
  let media = '', emoji = '🎯';
  if (src.u) { const it = src.u, u = H(urlOf(it)); media = isVideo(it) ? `<video src="${u}" autoplay loop playsinline ${snd && snd.orig ? '' : 'muted'}></video>` : `<img src="${u}" alt="">`; }
  else { media = '<canvas width="480" height="320"></canvas>'; emoji = src.b.emoji; }
  const cap = S.cap ? phrase() : '', n = S.count.n;
  st.innerHTML = `<div class="fx-card"><div class="fx-media">${media}</div>${S.cap ? `<div class="fx-capt">${H(cap)}${opts.test ? '' : `<small>Награда №${n} за сегодня</small>`}</div>` : ''}<div class="fx-bar"><i style="animation-duration:${S.dur}s"></i></div></div>`;
  document.body.appendChild(st); FXR.stage = st; FXR.shown = src.u ? { u: src.u } : { b: src.b };
  const card = q$('.fx-card', st); card.onclick = () => closeStage();
  const cv = q$('canvas', st); if (cv) runCanvas(cv, src.b.key, S.dur);
  const v = q$('video', st); if (v) { v.volume = Math.min(1, S.vol / 100); const p = v.play(); if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); }); }
  playSnd(snd); FXR.tm = setTimeout(() => closeStage(), S.dur * 1000);
  renderHome();
}
function tick(kind) {
  const S = fxS(); hitDart(); if (!S.on) return;
  const now = Date.now(); if (now - FXR.lastAt < 160) return; FXR.lastAt = now;
  const day = iso(); if (S.count.d !== day) S.count = { d: day, n: 0 }; S.count.n++; S.total++; soft();
  const src = pickSource(); showReward(src, pickSound(src));
}
function testReward(it) {
  const S = fxS(); const src = it ? { u: it } : pickSource(); const snd = pickSound(src);
  showReward(src, snd, { test: true });
}

/* ---------- карточка-виджет ---------- */
function fxHTML() {
  const S = fxS(), g = gifs(), s = sounds(), sh = FXR.shown;
  let view;
  if (sh && sh.u) { const u = H(urlOf(sh.u)); view = isVideo(sh.u) ? `<video src="${u}" autoplay loop muted playsinline></video>` : `<img src="${u}" alt="">`; }
  else if (sh && sh.b) view = `<div class="fx-ph"><b>${sh.b.emoji}</b><span>последняя награда</span></div>`;
  else view = `<div class="fx-ph"><b>🎬</b>Каждая ✓ — сюрприз<br><span>нажми, чтобы посмотреть</span></div>`;
  const cnt = S.count.d === iso() ? S.count.n : 0;
  return `<div class="wg-card fx-card-w">
    <div class="wg-head"><span class="wg-title">🎬 Награда за ✓</span><button type="button" class="wg-sw ${S.on ? 'on' : ''}" onclick="WG.fxToggle()" title="${S.on ? 'Выключить' : 'Включить'}"></button></div>
    <div class="fx-body">
      <div class="fx-view" onclick="WG.fxTest()" title="Случайная награда">${view}</div>
      <div class="fx-stats"><span>🖼 ${g.length} ${libReady ? '' : '…'}</span><span>🔊 ${s.length}</span><span>🏆 сегодня: ${cnt}</span></div>
      <div class="fx-ctl"><button type="button" class="wg-btn solid" onclick="WG.fxTest()">▶ Проверить</button><button type="button" class="wg-btn" onclick="WG.openLib()">📚 База гифок</button></div>
      <label class="fx-vol">🔊<input type="range" min="0" max="100" value="${S.vol}" oninput="WG.fxVol(this.value)"></label>
    </div></div>`;
}

/* ---------- менеджер базы ---------- */
let LIBM = null, libTab = 'gifs';
function openLib(tab) { if (tab) libTab = tab; if (LIBM && LIBM.isConnected) { renderLib(); return; } LIBM = modal('', 'wide'); bindLib(LIBM); renderLib(); }
function sndOpts(it) {
  const o = [['rand', '🎲 Случайный звук'], ['none', '🔇 Без звука']]; if (isVideo(it)) o.push(['orig', '🎞 Звук видео']);
  sounds().forEach(s => o.push([s.id, '🔊 ' + s.name]));
  return o.map(([v, l]) => `<option value="${H(v)}" ${((it.snd || 'rand') === v) ? 'selected' : ''}>${H(l)}</option>`).join('');
}
function renderLib() {
  if (!LIBM || !LIBM.isConnected) return; const box = q$('.wg-modal', LIBM), y = box.scrollTop, S = fxS();
  const tabs = [['gifs', '🖼 Гифки (' + gifs().length + ')'], ['sounds', '🔊 Звуки (' + sounds().length + ')'], ['phr', '💬 Фразы'], ['set', '⚙️ Настройки']];
  let body = '';
  if (libTab === 'gifs') {
    body = `<div class="fx-drop" data-drop="gif">Перетащите сюда GIF / WebP / MP4 / WebM или
      <div class="wg-chips" style="justify-content:center"><button data-a="pick-gif">＋ Выбрать файлы</button><button data-a="add-url">🔗 Добавить по ссылке</button><button data-a="rand">▶ Случайная</button></div>
      <div class="wg-hint">Ссылка должна вести прямо на файл (ПКМ по гифке → «Копировать адрес изображения»). Файлы хранятся в этом браузере.</div></div>
      <input type="file" hidden multiple accept="image/*,video/mp4,video/webm,video/ogg" data-file="gif">
      ${gifs().length ? `<div class="fx-grid">${gifs().map(it => { const u = H(urlOf(it)); return `<div class="fx-item ${it.on === false ? 'off' : ''}" data-id="${it.id}"><div class="fx-th" data-a="test" data-id="${it.id}">${isVideo(it) ? `<video src="${u}" muted loop playsinline autoplay></video>` : `<img src="${u}" loading="lazy" alt="">`}<i>${it.type === 'url' ? 'ссылка' : isVideo(it) ? 'видео' : 'гиф'}</i></div>
        <div class="fx-meta"><select data-snd="${it.id}">${sndOpts(it)}</select><div class="r"><span title="${H(it.name)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60px">${H(it.name)}</span><button class="wg-sw ${it.on === false ? '' : 'on'}" style="transform:scale(.7);margin:-3px -6px" data-a="tog" data-id="${it.id}"></button><button data-a="del" data-id="${it.id}" title="Удалить">🗑</button></div></div></div>`; }).join('')}</div>` : '<div class="fx-empty">База пуста — работают встроенные эффекты (конфетти, салют, дротик в 10-ку…).<br>Добавьте свои гифки, и они будут выпадать случайно.</div>'}`;
  } else if (libTab === 'sounds') {
    body = `<div class="fx-drop" data-drop="sound">Перетащите сюда MP3 / WAV / OGG / M4A или
      <div class="wg-chips" style="justify-content:center"><button data-a="pick-snd">＋ Выбрать файлы</button></div>
      <div class="wg-hint">Звук можно закрепить за конкретной гифкой (список под каждой гифкой). Остальным достаётся случайный звук из этой базы${S.bsnd ? ' и встроенных' : ''}.</div></div>
      <input type="file" hidden multiple accept="audio/*" data-file="sound">
      ${sounds().length ? `<div class="fx-list">${sounds().map(s => `<div class="fx-snd ${s.on === false ? 'off' : ''}"><button data-a="play-snd" data-id="${s.id}" title="Прослушать">▶</button><span class="nm">${H(s.name)}</span><button class="wg-sw ${s.on === false ? '' : 'on'}" style="transform:scale(.8)" data-a="tog" data-id="${s.id}"></button><button data-a="del" data-id="${s.id}" title="Удалить">🗑</button></div>`).join('')}</div>` : '<div class="fx-empty">Своих звуков нет — играют встроенные (динь, фанфары, монетки, аплодисменты…).</div>'}
      <div class="fx-list">${BSND_KEYS.map(k => `<div class="fx-snd"><button data-a="play-b" data-k="${k}">▶</button><span class="nm">Встроенный: ${k}</span></div>`).join('')}</div>`;
  } else if (libTab === 'phr') {
    body = `<label class="wg-lab">Подписи под наградой — по одной на строку</label>
      <textarea class="wg-ta" rows="10" data-phr>${H((Array.isArray(S.phrases) && S.phrases.length ? S.phrases : DEF_PHR).join('\n'))}</textarea>
      <div class="wg-hint">Можно вставлять <b>{цель}</b> — текст вашей цели и <b>{дней}</b> — сколько осталось до дедлайна. Фраза с подстановкой показывается только если данные заданы.</div>
      <div class="wg-row"><button class="wg-btn" data-a="phr-reset">Сбросить к стандартным</button></div>`;
  } else {
    const row = (t, d, c) => `<div class="fx-set"><div>${t}<small>${d}</small></div>${c}</div>`;
    const sw = (k, v) => `<button class="wg-sw ${v ? 'on' : ''}" data-a="set-tog" data-k="${k}"></button>`;
    body = row('Награды включены', 'Главный переключатель', sw('on', S.on))
      + row('Время показа', S.dur + ' с', `<input type="range" min="2" max="12" step="1" value="${S.dur}" data-set="dur">`)
      + row('Громкость', S.vol + '%', `<input type="range" min="0" max="100" value="${S.vol}" data-set="vol">`)
      + row('Положение', 'Где выпадает награда', `<select data-set="pos" class="wg-in" style="width:auto"><option value="c" ${S.pos === 'c' ? 'selected' : ''}>По центру</option><option value="b" ${S.pos === 'b' ? 'selected' : ''}>Снизу</option><option value="t" ${S.pos === 't' ? 'selected' : ''}>Сверху</option></select>`)
      + row('Звук', 'Звуковое сопровождение', sw('snd', S.snd))
      + row('Встроенные эффекты', 'Примешиваются к вашим гифкам (30%); если база пуста — работают всегда', sw('builtin', S.builtin))
      + row('Встроенные звуки', 'Синтезированные: динь, фанфары, монетки…', sw('bsnd', S.bsnd))
      + row('Подписи', 'Мотивирующая фраза под наградой', sw('cap', S.cap))
      + row('⚡ Зацепка тоже считается', 'Награда за «первый ход», не только за ✓', sw('hook', S.hook))
      + `<div class="wg-row"><button class="wg-btn" data-a="export">⬇ Экспорт базы</button><button class="wg-btn" data-a="import">⬆ Импорт базы</button><button class="wg-btn" data-a="clear">🗑 Очистить</button></div>
         <input type="file" hidden accept=".json,application/json" data-file="import"><div class="wg-hint">Гифки и звуки лежат в браузере и не входят в обычный 💾 Экспорт приложения — сохраняйте базу отдельно, чтобы перенести на другое устройство.${dbOk ? '' : ' <b style="color:#b91c1c">Хранилище браузера недоступно: файлы пропадут после перезагрузки.</b>'}</div>`;
  }
  q$('.wg-modal', LIBM).innerHTML = `<h3>🎬 База наград <button class="x" data-a="close">✕</button></h3><div class="fx-tabs">${tabs.map(([k, l]) => `<button data-a="tab" data-t="${k}" class="${libTab === k ? 'on' : ''}">${l}</button>`).join('')}</div>${body}`;
  box.scrollTop = y;
}
function bindLib(m) {
  const el = q$('.wg-modal', m);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, id = b.dataset.id, it = id && LIB.find(x => x.id === id);
    if (a === 'close') closeModal(m);
    else if (a === 'tab') { libTab = b.dataset.t; renderLib(); }
    else if (a === 'pick-gif') q$('[data-file="gif"]', el).click();
    else if (a === 'pick-snd') q$('[data-file="sound"]', el).click();
    else if (a === 'add-url') { const u = prompt('Прямая ссылка на гифку (.gif, .webp, .mp4, .webm):'); if (u) addUrl(u); }
    else if (a === 'rand') testReward();
    else if (a === 'test' && it) testReward(it);
    else if (a === 'tog' && it) { it.on = it.on === false; dbPut(it); refreshAll(); renderLib(); }
    else if (a === 'del' && it) wgConfirm('Удалить «' + it.name + '»?', () => { if (it._u) URL.revokeObjectURL(it._u); LIB = LIB.filter(x => x !== it); LIB.forEach(x => { if (x.snd === it.id) { x.snd = 'rand'; dbPut(x); } }); dbDel(it.id); refreshAll(); renderLib(); }, 'Удалить');
    else if (a === 'play-snd' && it) { stopSound(); playSnd({ u: it }); }
    else if (a === 'play-b') { stopSound(); try { BSND[b.dataset.k](); } catch (er) {} }
    else if (a === 'set-tog') { const S = fxS(); S[b.dataset.k] = !S[b.dataset.k]; save(); renderLib(); }
    else if (a === 'phr-reset') { fxS().phrases = null; save(); renderLib(); }
    else if (a === 'export') exportLib();
    else if (a === 'import') q$('[data-file="import"]', el).click();
    else if (a === 'clear') wgConfirm('Удалить ВСЕ гифки и звуки из базы?', async () => { LIB.forEach(x => x._u && URL.revokeObjectURL(x._u)); LIB = []; await dbClear(); refreshAll(); renderLib(); toast('База очищена', '#94a3b8'); }, 'Очистить всё');
  });
  el.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.file === 'gif' || t.dataset.file === 'sound') { addFiles(t.files, t.dataset.file); t.value = ''; }
    else if (t.dataset.file === 'import') { importLib(t.files[0]); t.value = ''; }
    else if (t.dataset.snd) { const it = LIB.find(x => x.id === t.dataset.snd); if (it) { it.snd = t.value; dbPut(it); } }
    else if (t.dataset.set === 'pos') { fxS().pos = t.value; soft(); }
  });
  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.set === 'dur' || t.dataset.set === 'vol') { const S = fxS(); S[t.dataset.set] = +t.value; soft(); const sm = t.closest('.fx-set').querySelector('small'); if (sm) sm.textContent = t.dataset.set === 'dur' ? t.value + ' с' : t.value + '%'; }
    else if (t.dataset.phr !== undefined) { fxS().phrases = t.value.split('\n').map(x => x.trim()).filter(Boolean); soft(); }
  });
  el.addEventListener('change', e => { if (e.target.dataset.set === 'dur' || e.target.dataset.set === 'vol') refreshAll(); });
  ['dragenter', 'dragover'].forEach(ev => el.addEventListener(ev, e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } }));
  ['dragleave', 'drop'].forEach(ev => el.addEventListener(ev, e => { const d = e.target.closest('[data-drop]'); if (!d) return; e.preventDefault(); d.classList.remove('over'); if (ev === 'drop' && e.dataTransfer) addFiles(e.dataTransfer.files, d.dataset.drop); }));
}
async function exportLib() {
  if (!LIB.length) { toast('База пуста', '#94a3b8'); return; }
  toast('Готовлю файл…', '#06b6d4');
  const rd = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  const items = []; for (const it of LIB) { const o = { ...it }; delete o._u; if (o.blob) { o.data = await rd(o.blob); delete o.blob; } items.push(o); }
  const blob = new Blob([JSON.stringify({ v: 1, fx: fxS(), items })], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'reality-fx-base-' + iso() + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function importLib(f) {
  if (!f) return;
  try {
    const j = JSON.parse(await f.text()); if (!j || !Array.isArray(j.items)) throw 0; let n = 0;
    for (const o of j.items) { if (!o || !o.id || LIB.some(x => x.id === o.id)) continue; const it = { ...o }; if (it.data) { it.blob = await (await fetch(it.data)).blob(); delete it.data; } LIB.push(it); await dbPut(it); n++; }
    toast(`✅ Импортировано: ${n}`, '#10b981'); refreshAll(); renderLib();
  } catch (e) { toast('Не удалось прочитать файл базы', '#ef4444'); }
}

/* ============================================================
   3. Подключение: главный экран, дашборд, хуки на галочки
   ============================================================ */
function renderHome() {
  document.querySelectorAll('.wg-mount[data-wg]').forEach(el => {
    const h = el.dataset.wg === 'dart' ? dartHTML() : fxHTML();
    if (el.__h !== h) { el.__h = h; el.innerHTML = h; }
  });
}
function refreshAll() { try { render(); } catch (e) { renderHome(); } }
function zenSheet(n) {
  const k = 'n:' + n.id, pos = state.zenPos[k], col = !!state.catCollapsed[k], d = n.type === 'dart';
  const st = pos ? `left:${pos.x}px;top:${pos.y}px;width:${pos.w || 340}px;` : '';
  return `<div class="zs zs-wg${col ? ' zs-collapsed' : ''}" data-key="${k}" style="${st}"><div class="zs-head"><span class="zs-grip">⋮⋮</span><span class="zs-name">${d ? '🎯 Цель' : '🎬 Награды'}</span>
    <button type="button" onclick="zenToggleSheet('${k}')" title="Свернуть / развернуть">${col ? '▸' : '▾'}</button>
    <button type="button" onclick="zenDeleteNote('${n.id}')" title="Убрать виджет">✕</button></div>${col ? '' : (d ? dartHTML() : fxHTML())}</div>`;
}
function zenAdd(type) {
  if (state.zenNotes.some(n => n.type === type)) { toast('Этот виджет уже есть на дашборде', '#94a3b8'); return; }
  const id = 'n' + Date.now() + Math.random().toString(36).slice(2, 4), c = state.zenNotes.length % 6;
  state.zenNotes.push({ id, type, title: '' });
  try { zenFreeze(); const vo = zenViewOrigin(); state.zenPos['n:' + id] = { x: Math.round(vo.x + 40 + c * 26), y: Math.round(vo.y + 40 + c * 26), w: 340 }; } catch (e) {}
  save();
}
function ensureZenDefaults() {
  if (state.wgZenAdded) return; state.wgZenAdded = true;
  ['dart', 'fx'].forEach(t => { if (!state.zenNotes.some(n => n.type === t)) state.zenNotes.push({ id: 'n' + Date.now().toString(36) + t, type: t, title: '' }); });
}
/* оборачиваем функции приложения: срабатываем только когда галочка реально ПОСТАВЛЕНА (снятие — нет) */
function hook(name, pre, post) {
  const o = window[name]; if (typeof o !== 'function' || o.__wg) return;
  const w = function () { let c; try { c = pre ? pre.apply(null, arguments) : null; } catch (e) { c = null; } const r = o.apply(this, arguments); try { post && post(c, ...arguments); } catch (e) { console.error(e); } return r; };
  w.__wg = 1; window[name] = w;
}
function install() {
  hook('toggleQuest', id => isQuestDone(id), (was, id) => { if (!was && isQuestDone(id)) tick('q'); });
  hook('toggleSubtask', (m, s) => { const q = state.quests.find(x => x.id === m), t = q && (q.subtasks || []).find(x => x.id === s); return !!(t && t.done); },
    (was, m, s) => { const q = state.quests.find(x => x.id === m), t = q && (q.subtasks || []).find(x => x.id === s); if (t && t.done && !was) tick('s'); });
  hook('toggleQuickTask', id => { const t = state.quickTasks.find(x => x.id === id); return !!(t && t.done); },
    (was, id) => { const t = state.quickTasks.find(x => x.id === id); if (t && t.done && !was) tick('t'); });
  hook('toggleSubhook', id => !!state.hookDoneToday[id], (was, id) => { if (!was && state.hookDoneToday[id] && fxS().hook) tick('h'); });
  hook('aiToggleMs', null, (_, id, i, v) => { if (v) tick('m'); });
  /* перерисовка мини-блоков главного экрана вместе с render() */
  const r0 = window.render; if (typeof r0 === 'function' && !r0.__wg) { const r = function () { const x = r0.apply(this, arguments); try { renderHome(); } catch (e) {} return x; }; r.__wg = 1; window.render = r; }
}

window.WG = {
  openGoal, throwDart, openLib, tick, renderHome, zenSheet, zenAdd,
  fxTest: () => testReward(), fxToggle: () => { const S = fxS(); S.on = !S.on; save(); },
  fxVol: v => { const S = fxS(); S.vol = +v; soft(); if (MG) MG.gain.value = Math.pow(S.vol / 100, 1.5); if (FXR.audio) FXR.audio.volume = Math.pow(S.vol / 100, 1.2); },
  lib: () => LIB
};
install(); ensureZenDefaults(); renderHome(); save(); loadLib();
setInterval(() => { try { const k = iso(); if (WG.__d !== k) { WG.__d = k; renderHome(); } } catch (e) {} }, 60000);
})();
