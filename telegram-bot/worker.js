/* Reality System · Telegram-бот и уведомления на телефон (Cloudflare Worker)
   Работает, когда ПК выключен и приложение закрыто:
   • приложение присылает сюда расписание ближайших уведомлений (конец подхода, перерыв, подход по плану…),
   • cron-триггер каждую минуту отправляет наступившие уведомления в Telegram,
   • бот отвечает на /status, /next, /plan и передаёт команды приложению (когда оно открыто).
   Секреты (Settings → Variables): BOT_TOKEN, CHAT_ID, SECRET.  KV-привязка: RS. */

const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const DAY = 86400000;

/* ---------- время ---------- */
const pad = n => String(n).padStart(2, '0');
function hhmm(ts, tz) { const d = new Date(ts - (tz || 0) * 60000); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); }
function left(ms) { ms = Math.max(0, Math.ceil(ms / 1000)); const m = Math.floor(ms / 60), s = ms % 60; return m >= 60 ? Math.floor(m / 60) + ' ч ' + pad(m % 60) + ' мин' : pad(m) + ':' + pad(s); }
function inMin(ms) { const m = Math.round(ms / 60000); return m <= 0 ? 'сейчас' : m < 60 ? 'через ' + m + ' мин' : 'через ' + Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин'; }

/* ---------- текст статуса (то же, что в приложении) ---------- */
export function fmtStatus(S, now) {
  if (!S) return 'Приложение ещё ни разу не присылало данные. Открой его и включи режим «Через облако».';
  const tz = S.tz || 0, L = [];
  const age = now - (S.ts || 0);
  const next = (S.plan || []).filter(t => t > now)[0];
  if (S.phase === 'set') {
    if (S.paused) L.push('⏸ Подход ' + (S.done + 1) + ' на паузе, осталось ' + left(S.left));
    else L.push('🧱 Подход ' + (S.done + 1) + '/' + S.N + ' идёт: осталось ' + left(S.end - now) + ' (до ' + hhmm(S.end, tz) + ')');
    if (!S.paused && S.autoBreak) L.push('Дальше: ☕ перерыв ' + S.brk + ' мин' + (S.nextBreak ? ' (' + S.nextBreak + ')' : '') + ' → подход ' + (S.done + 2) + ' в ' + hhmm(S.end + S.brk * 60000, tz));
  } else if (S.phase === 'break') {
    let t = '🏃 Перерыв';
    if (S.stepN > 1) t += ': ' + (S.stepName || '') + ' (шаг ' + (S.stepI + 1) + '/' + S.stepN + (S.stepEnd ? ', ещё ' + left(S.stepEnd - now) : '') + ')'; else if (S.stepName) t += ': ' + S.stepName;
    L.push(t);
    L.push(S.paused ? 'На паузе, осталось ' + left(S.left) : 'Перерыв закончится в ' + hhmm(S.end, tz) + ' (' + inMin(S.end - now) + '). Дальше: подход ' + (S.done + 1) + '/' + S.N);
  } else {
    L.push('Таймер сейчас не идёт.');
    if (next) L.push('Следующий подход по плану — в ' + hhmm(next, tz) + ' (' + inMin(next - now) + ').');
  }
  L.push('Сделано сегодня: ' + S.done + '/' + S.N + (S.mins ? ' · фокус ' + S.mins + ' мин' : ''));
  const rest = (S.plan || []).filter(t => t > now).slice(0, 6);
  if (rest.length) L.push('По плану дальше: ' + rest.map(t => hhmm(t, tz)).join(', '));
  if (age > 180000) L.push('\n(данные от ' + hhmm(S.ts, tz) + ': приложение сейчас закрыто, часть времён может устареть)');
  return L.join('\n');
}
export function fmtNext(ev, S, now) {
  const tz = (S && S.tz) || 0, list = (ev || []).filter(e => e.at > now).sort((a, b) => a.at - b.at).slice(0, 4);
  if (!list.length) return 'Ближайших уведомлений нет. Запусти подход в приложении — расписание обновится.';
  return 'Ближайшее:\n' + list.map(e => '• ' + hhmm(e.at, tz) + ' (' + inMin(e.at - now) + ') — ' + e.text).join('\n');
}
export function fmtPlan(S, now) {
  if (!S) return 'Нет данных от приложения.';
  const tz = S.tz || 0, pl = S.plan || [], all = S.planAll || pl;
  if (!all.length) return 'План на сегодня пуст.';
  return 'План подходов на сегодня (' + S.done + '/' + S.N + ' сделано):\n' + all.map((t, i) => (i < S.done ? '✅' : t > now ? '⏳' : '•') + ' ' + (i + 1) + '. ' + hhmm(t, tz)).join('\n');
}
/* ---------- «Люди» из Компаса (то же, что compass/ptg.js) ---------- */
const p2 = n => String(n).padStart(2, '0');
const pluralRu = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
const dparse = iso => { const a = String(iso).split('-').map(Number); return Date.UTC(a[0], a[1] - 1, a[2]); };
const ddiff = (a, b) => Math.round((dparse(b) - dparse(a)) / DAY);
const dadd = (iso, n) => new Date(dparse(iso) + n * DAY).toISOString().slice(0, 10);
function nextBd(bd, iso) {
  const m = /^(\d{4}|--)-(\d{2})-(\d{2})$/.exec(bd || ''); if (!m) return null;
  const y = +iso.slice(0, 4), mo = +m[2], d = +m[3];
  const at = yy => { let dd = d; if (mo === 2 && d === 29 && !(yy % 4 === 0 && (yy % 100 !== 0 || yy % 400 === 0))) dd = 28; return yy + '-' + p2(mo) + '-' + p2(dd); };
  let t = at(y); if (t < iso) t = at(y + 1);
  return { days: ddiff(iso, t), date: t, age: m[1] === '--' ? null : +t.slice(0, 4) - (+m[1]) };
}
export function fmtPeople(items, now, tz) {
  if (!items || !items.length) return 'Список людей пуст или приложение ещё не присылало его. Открой Компас → «Люди» и дождись синхронизации.';
  const iso = new Date(now - (tz || 0) * 60000).toISOString().slice(0, 10), over = [], bds = [];
  for (const x of items) {
    const last = x.l || iso, cad = +x.c || 0;
    if (cad > 0 && !(x.s && x.s > iso)) { const o = ddiff(dadd(last, cad), iso); if (o >= 0) over.push({ n: x.n, since: ddiff(last, iso), cad, o }); }
    const b = nextBd(x.b, iso); if (b && b.days <= 30) bds.push({ n: x.n, days: b.days, age: b.age, date: b.date });
  }
  over.sort((a, b) => b.o - a.o); bds.sort((a, b) => a.days - b.days);
  const L = [];
  L.push(over.length ? '🫂 Давно не писал:\n' + over.slice(0, 8).map(r => '• ' + r.n + ' — ' + r.since + ' ' + pluralRu(r.since, 'день', 'дня', 'дней') + ' (хотел раз в ' + r.cad + ')').join('\n') + (over.length > 8 ? '\nи ещё ' + (over.length - 8) : '') : '🫂 Все на связи: просроченных контактов нет.');
  if (bds.length) L.push('🎂 Дни рождения (30 дней):\n' + bds.slice(0, 8).map(r => '• ' + r.n + ' — ' + (r.days === 0 ? 'сегодня' : r.days === 1 ? 'завтра' : 'через ' + r.days + ' ' + pluralRu(r.days, 'день', 'дня', 'дней')) + ' (' + r.date.slice(8) + '.' + r.date.slice(5, 7) + (r.age ? ', ' + r.age : '') + ')').join('\n'));
  return L.join('\n\n');
}
const HELP = 'Команды:\n/status — что сейчас и сколько до следующего подхода\n/next — ближайшие уведомления\n/plan — план подходов на день\n/people (или /люди) — кому давно не писал и ближайшие дни рождения\n/missions (или /миссии) — миссии на сегодня по категориям с галочками\n/pending (или /непринятые) — уведомления, которые ждут подтверждения\n\nУправление (выполнит приложение, когда оно открыто):\n/startset — начать подход\n/break — перерыв\n/warm — разминка всего тела\n/pause — пауза или продолжить\n/stop — остановить без штрафа\n/cmd текст — команда из палитры приложения (например: /cmd миссии)\n/ask текст — написать терминалу сферы (например: /ask скин матрица)\n/fx (или /курс) — курс рубля к донгу и выгодно ли сейчас покупать\nЛюбой другой текст тоже уходит в терминал сферы.';

/* ---------- Telegram ---------- */
async function tg(env, method, body) {
  const r = await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try { return await r.json(); } catch (e) { return { ok: false }; }
}
const send = (env, text) => tg(env, 'sendMessage', { chat_id: env.CHAT_ID, text: String(text).slice(0, 4000), disable_web_page_preview: true });

/* ---------- KV ---------- */
const get = async (env, k, d) => { try { const v = await env.RS.get(k, 'json'); return v == null ? d : v; } catch (e) { return d; } };
const put = (env, k, v) => env.RS.put(k, JSON.stringify(v));

/* ---------- миссии: по сообщению на категорию, галочки кнопками ----------
   Приложение присылает снимок миссий (/missions). Нажатие кнопки в Telegram НЕ зависит от приложения:
   воркер сразу сохраняет отметку отдельным ключом op:* (абсолютное значение «выполнено/нет», поэтому повтор безопасен),
   перерисовывает сообщение и ждёт, пока приложение откроется, заберёт отметки (/mpull) и подтвердит (/mack). */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const h32 = (s, seed) => { let h = seed >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
export const hid = s => { s = String(s); return h32(s, 2166136261).toString(36).padStart(7, '0') + h32(s, 0x9747b28c).toString(36).padStart(7, '0'); };
const CH_BTN = 40, CH_TXT = 3200, OP_TTL = 7 * 86400;
const RU_D = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], RU_M = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function cleanMis(b) {                                   /* проверка и обрезка снимка из приложения */
  const S = (x, n) => String(x == null ? '' : x).slice(0, n);
  const groups = (Array.isArray(b.groups) ? b.groups : []).slice(0, 30).map(g => ({
    g: S(g && g.g, 80), q: (Array.isArray(g && g.q) ? g.q : []).slice(0, 60).filter(q => q && q.id).map(q => ({
      id: S(q.id, 60), n: S(q.n, 100), xp: +q.xp || 0, d: q.d ? 1 : 0,
      s: (Array.isArray(q.s) ? q.s : []).slice(0, 40).filter(s => s && s.id).map(s => ({ id: S(s.id, 60), t: S(s.t, 100), d: s.d ? 1 : 0 }))
    }))
  })).filter(g => g.g && g.q.length);
  return { day: S(b.day, 10), tz: +b.tz || 0, groups };
}
/* отметки поверх снимка (по порядку времени): подзадача -> миссия закрыта, когда закрыты все подзадачи */
export function applyOps(mis, ops) {
  const v = JSON.parse(JSON.stringify(mis || { groups: [] }));
  for (const o of (ops || []).slice().sort((a, b) => a.at - b.at)) {
    for (const g of v.groups) for (const q of g.q) {
      if (q.id !== o.q) continue;
      if (o.s) { const s = q.s.find(x => x.id === o.s); if (s) { s.d = o.v ? 1 : 0; q.d = q.s.every(x => x.d) ? 1 : 0; } }
      else { q.d = o.v ? 1 : 0; q.s.forEach(x => { x.d = q.d; }); }
    }
  }
  return v;
}
const stat = q => q.s.length ? { n: q.s.length, d: q.s.filter(x => x.d).length } : { n: 1, d: q.d ? 1 : 0 };
const gstat = g => g.q.reduce((a, q) => { const s = stat(q); return { n: a.n + s.n, d: a.d + s.d }; }, { n: 0, d: 0 });
const bar = (d, n) => { const k = n ? Math.round(d / n * 8) : 0; return '▰'.repeat(k) + '▱'.repeat(8 - k); };
function mText(q) {
  let t = (q.d ? '✅' : '⬜') + ' <b>' + esc(q.n) + '</b>' + (q.xp ? ' · ' + q.xp + ' XP' : '') + (q.s.length ? ' · ' + q.s.filter(x => x.d).length + '/' + q.s.length : '');
  for (const s of q.s) t += '\n      ' + (s.d ? '☑️' : '◻️') + ' ' + esc(s.t);
  return t;
}
export function chunkGroup(g) {                                  /* делим большую категорию на сообщения (лимит кнопок и длины Telegram) */
  const out = []; let cur = null;
  for (const q of g.q) {
    const btn = 1 + q.s.length, len = mText(q).length + 2;
    if (!cur || cur.btn + btn > CH_BTN || cur.len + len > CH_TXT) { cur = { qs: [], btn: 0, len: 0 }; out.push(cur); }
    cur.qs.push(q); cur.btn += btn; cur.len += len;
  }
  return out.map(c => c.qs);
}
const lbl = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
export function renderChunk(g, qs, part, parts) {
  const st = gstat(g);
  let text = '🗂 <b>' + esc(g.g) + '</b>' + (parts > 1 ? ' · часть ' + (part + 1) + '/' + parts : '') + '\nГотово ' + st.d + '/' + st.n + '  ' + bar(st.d, st.n) + '\n\n' + qs.map(mText).join('\n\n');
  if (st.n && st.d === st.n) text += '\n\n🎉 Весь блок выполнен!';
  const kb = [];
  for (const q of qs) {
    kb.push([{ text: (q.d ? '✅ ' : '⬜ ') + lbl(q.n, 56), callback_data: 'k|' + hid(q.id) + '|-|' + (q.d ? 0 : 1) }]);
    for (const s of q.s) kb.push([{ text: '↳ ' + (s.d ? '☑️ ' : '◻️ ') + lbl(s.t, 52), callback_data: 'k|' + hid(q.id) + '|' + hid(s.id) + '|' + (s.d ? 0 : 1) }]);
  }
  return { text, reply_markup: { inline_keyboard: kb } };
}
export function buildBlocks(mis) {
  const out = [];
  mis.groups.forEach(g => { const ch = chunkGroup(g); ch.forEach((qs, i) => out.push(renderChunk(g, qs, i, ch.length))); });
  return out;
}
export function fmtMisHead(mis, now) {
  const tz = mis.tz || 0, d = new Date(now - tz * 60000);
  let n = 0, dn = 0; mis.groups.forEach(g => { const s = gstat(g); n += s.n; dn += s.d; });
  let t = '☀️ <b>Миссии на сегодня</b> · ' + RU_D[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + RU_M[d.getUTCMonth()] + '\nКатегорий: ' + mis.groups.length + ' · целей: ' + n + ' · готово ' + dn + '/' + n + '\n\nНажимай на кнопки под сообщениями, чтобы отметить цель. Если приложение закрыто, отметки сохранятся и подтянутся, как только его откроют.';
  if (mis.ts && now - mis.ts > 36 * 3600000) t += '\n\n⚠️ Приложение не выходило на связь с ' + d2(mis.ts, tz) + ': список может быть устаревшим.';
  return t;
}
const d2 = (ts, tz) => { const d = new Date(ts - (tz || 0) * 60000); return d.getUTCDate() + ' ' + RU_M[d.getUTCMonth()] + ' ' + hhmm(ts, tz); };

async function listOps(env) {
  const out = [];
  try {
    const l = await env.RS.list({ prefix: 'op:' });
    for (const k of l.keys) { const v = await get(env, k.name, null); if (v) out.push(Object.assign({}, v, { id: k.name })); }
  } catch (e) { }
  return out;
}
async function viewMis(env) { const mis = await get(env, 'mis', null); if (!mis) return null; return applyOps(mis, await listOps(env)); }

const tgHtml = (env, text, extra) => tg(env, 'sendMessage', Object.assign({ chat_id: env.CHAT_ID, text: String(text).slice(0, 4096), parse_mode: 'HTML', disable_web_page_preview: true }, extra || {}));
export async function sendMissions(env, now) {
  now = now || Date.now();
  const mis = await viewMis(env);
  if (!mis || !mis.groups.length) { await send(env, 'Список миссий пока пуст: открой приложение, оно пришлёт миссии в облако.'); return 0; }
  await tgHtml(env, fmtMisHead(mis, now));
  let n = 0;
  for (const b of buildBlocks(mis)) { const r = await tgHtml(env, b.text, { reply_markup: b.reply_markup }); n += r && r.ok ? 1 : 0; }
  return n;
}
/* cron: раз в сутки в заданное время (по часовому поясу приложения) */
export async function runMissions(env, now) {
  now = now || Date.now();
  const cfg = await get(env, 'mcfg', null); if (!cfg || !cfg.on) return 0;
  const loc = new Date(now - (cfg.tz || 0) * 60000), iso = loc.toISOString().slice(0, 10), cur = loc.getUTCHours() * 60 + loc.getUTCMinutes();
  const m = /^(\d{1,2}):(\d{2})$/.exec(cfg.at || '08:00'), at = m ? +m[1] * 60 + +m[2] : 480;
  if (cur < at || cur > at + 180) return 0;                     /* только в окне 3 часа после назначенного времени */
  if ((await get(env, 'mlast', '')) === iso) return 0;
  if (!(await get(env, 'mis', null))) return 0;
  await put(env, 'mlast', iso);
  return sendMissions(env, now);
}
/* нажатие кнопки */
export async function onCallback(env, cq, now) {
  now = now || Date.now();
  const ans = text => tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: text || '' });
  const p = String(cq.data || '').split('|');
  if (p[0] === 'a') return onAckCallback(env, cq, now);
  if (p[0] !== 'k') return ans('');
  const mis = await get(env, 'mis', null);
  if (!mis) return ans('Нет данных: открой приложение');
  let gi = -1, q = null;
  mis.groups.forEach((g, i) => { if (!q) { const f = g.q.find(x => hid(x.id) === p[1]); if (f) { gi = i; q = f; } } });
  if (!q) return ans('Список изменился. Отправь /missions');
  const s = p[2] !== '-' ? q.s.find(x => hid(x.id) === p[2]) : null;
  if (p[2] !== '-' && !s) return ans('Список изменился. Отправь /missions');
  const v = p[3] === '1' ? 1 : 0;
  const key = 'op:' + String(now).padStart(13, '0') + ':' + Math.random().toString(36).slice(2, 7);
  await env.RS.put(key, JSON.stringify({ q: q.id, s: s ? s.id : null, v, at: now }), { expirationTtl: OP_TTL });
  await put(env, 'mn', now + '-' + Math.random().toString(36).slice(2, 6));
  const ops = (await listOps(env)).filter(o => o.id !== key);
  ops.push({ id: key, q: q.id, s: s ? s.id : null, v, at: now });
  const view = applyOps(mis, ops), g = view.groups[gi], ch = chunkGroup(g), ci = Math.max(0, ch.findIndex(qs => qs.some(x => x.id === q.id)));
  const r = renderChunk(g, ch[ci], ci, ch.length), mid = cq.message && cq.message.message_id;
  await Promise.all([ans(v ? '✅ Отмечено' : '↩️ Снято'), mid ? tg(env, 'editMessageText', { chat_id: env.CHAT_ID, message_id: mid, text: r.text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: r.reply_markup }) : null]);
  return null;
}

/* ---------- «непринятые» уведомления: повтор, пока не нажмёшь «✓ Увидел» ----------
   Приложение помечает событие ack:1 (напоминания «раз в день») и присылает настройки acfg вместе с /sync.
   Каждое отправленное такое уведомление получает кнопку и запись ak:<hid(id)> (отдельный ключ KV, чтобы cron и вебхук не затирали друг друга).
   Cron повторяет сообщение раз в every минут, но НЕ в тихие часы; после max повторов или через сутки запись снимается.
   Кнопка в Telegram → запись ak удаляется, создаётся ad:<hid> (приложение заберёт через /apull и подтвердит через /ack). */
const ACK_TTL = DAY, ACK_MAX = 12, ACK_EVERY = 60, AK_TTL = 2 * DAY;
const toMin = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Math.min(1439, +m[1] * 60 + +m[2]) : null; };
export function cleanAck(b) {
  b = b || {};
  const qs = toMin(b.qs), qe = toMin(b.qe), ev = +b.every, mx = +b.max;
  return { on: !!b.on, qs: qs == null ? 1380 : qs, qe: qe == null ? 480 : qe, every: ev >= 15 && ev <= 720 ? Math.round(ev) : ACK_EVERY, max: mx >= 1 && mx <= 48 ? Math.round(mx) : ACK_MAX, tz: +b.tz || 0 };
}
/* тихие часы: qs..qe по местному времени (tz — как getTimezoneOffset); окно может переходить через полночь */
export function quietNow(cfg, now) {
  if (!cfg) return false;
  const d = new Date(now - (cfg.tz || 0) * 60000), cur = d.getUTCHours() * 60 + d.getUTCMinutes(), a = cfg.qs, b = cfg.qe;
  if (a == null || b == null || a === b) return false;
  return a < b ? cur >= a && cur < b : cur >= a || cur < b;
}
const akKey = id => 'ak:' + hid(id), adKey = id => 'ad:' + hid(id);
async function listPfx(env, prefix) {
  const out = [];
  try { const l = await env.RS.list({ prefix }); for (const k of l.keys) { const v = await get(env, k.name, null); if (v) out.push(Object.assign({}, v, { key: k.name })); } } catch (e) { }
  return out;
}
const ackKb = id => ({ inline_keyboard: [[{ text: '✓ Увидел', callback_data: 'a|' + hid(id) }]] });
const noKb = (env, mid) => mid ? tg(env, 'editMessageReplyMarkup', { chat_id: env.CHAT_ID, message_id: mid, reply_markup: { inline_keyboard: [] } }) : null;
async function sendAck(env, text, id, n) {
  const t = (n ? '🔁 Не принято (повтор ' + n + ')\n' : '') + text;
  return tg(env, 'sendMessage', { chat_id: env.CHAT_ID, text: String(t).slice(0, 4000), disable_web_page_preview: true, reply_markup: ackKb(id) });
}
/* первая отправка события с ack:1: сообщение с кнопкой + запись в реестр */
export async function sendAckEvent(env, e, cfg, now) {
  const r = await sendAck(env, e.text, e.id, 0);
  if (r && r.ok) await env.RS.put(akKey(e.id), JSON.stringify({ id: e.id, t: String(e.text).slice(0, 600), at: now, last: now, n: 0, mid: r.result && r.result.message_id }), { expirationTtl: AK_TTL / 1000 });
  return r;
}
/* cron: повторы */
export async function runAck(env, now) {
  now = now || Date.now();
  const cfg = await get(env, 'acfg', null); if (!cfg || !cfg.on) return 0;
  let n = 0;
  for (const a of await listPfx(env, 'ak:')) {
    if (now - a.at > ACK_TTL || a.n >= cfg.max) { await env.RS.delete(a.key); await noKb(env, a.mid); continue; }
    if (quietNow(cfg, now) || now - a.last < cfg.every * 60000) continue;
    const cur = await get(env, a.key, null); if (!cur) continue;            /* нажали, пока мы шли по списку */
    const r = await sendAck(env, cur.t, cur.id, cur.n + 1);
    if (r && r.ok) {
      await noKb(env, cur.mid);                                              /* у старого сообщения кнопку убираем */
      await env.RS.put(a.key, JSON.stringify(Object.assign({}, cur, { last: now, n: cur.n + 1, mid: r.result && r.result.message_id })), { expirationTtl: AK_TTL / 1000 });
      n++;
    }
  }
  return n;
}
/* кнопка «✓ Увидел» */
export async function onAckCallback(env, cq, now) {
  now = now || Date.now();
  const ans = text => tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: text || '' });
  const h = String((cq.data || '').split('|')[1] || ''), key = 'ak:' + h, a = await get(env, key, null);
  const mid = cq.message && cq.message.message_id;
  if (!a) { await Promise.all([ans('Уже принято'), noKb(env, mid)]); return null; }
  await env.RS.delete(key);
  await env.RS.put('ad:' + h, JSON.stringify({ id: a.id, at: now }), { expirationTtl: 3 * 86400 });
  await Promise.all([ans('✓ Принято'), noKb(env, mid), noKb(env, a.mid)]);
  return null;
}
export function fmtPending(list, now, tz) {
  if (!list || !list.length) return '✅ Непринятых уведомлений нет.';
  return '🔁 Ждут подтверждения:\n' + list.sort((x, y) => x.at - y.at).map(a => '• ' + hhmm(a.at, tz) + ' — ' + String(a.t).split('\n')[0] + (a.n ? ' (повторов: ' + a.n + ')' : '')).join('\n') + '\n\nНажми «✓ Увидел» под сообщением.';
}

/* ---------- курсы: 1 ₽ → ₫ (этап 5) ----------
   Источник: fawazahmed0/currency-api (без ключа, без лимитов, обновляется раз в сутки; зеркало на pages.dev).
   Курс рыночный, не обменный: в обменниках он обычно хуже на несколько процентов.
   KV: fxc — настройки из приложения; fxh — история {дата: донгов за 1 ₽}; fxl — последнее значение; fxs — что уже отправлено; fxb — даты, которые уже пытались догрузить.
   «Выгодно» = курс выше среднего за последние 30 дней на margin % (очень выгодно — на 2·margin %); пока истории меньше 7 дней, оценки нет. */
const FX_HIST = 60, FX_REFRESH = 3 * 3600000, FX_RETRY = 15 * 60000, FX_NEED = 7, FX_WIN = 30, FX_BACKFILL = 5;
const fxUrls = d => ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@' + d + '/v1/currencies/rub.json', 'https://' + d + '.currency-api.pages.dev/v1/currencies/rub.json'];
export function fxParse(j) {
  const r = j && j.rub ? +j.rub.vnd : 0;
  return r > 0 && isFinite(r) ? { rate: r, date: /^\d{4}-\d{2}-\d{2}$/.test(String(j.date)) ? j.date : null } : null;
}
export async function fxFetch(d) {
  for (const u of fxUrls(d)) { try { const r = await fetch(u), p = fxParse(await r.json()); if (p) return p; } catch (e) { } }
  return null;
}
export function cleanFx(b) {
  b = b || {};
  const at = toMin(b.at), mg = +b.margin;
  return { on: !!b.on, at: at == null ? 540 : at, margin: mg >= 0.5 && mg <= 10 ? mg : 2, warn: b.warn !== false, tz: +b.tz || 0 };
}
export function fxStats(hist, rate, today, margin) {
  const days = Object.keys(hist || {}).filter(d => d < today).sort().slice(-FX_WIN), n = days.length;
  const avg = n ? days.reduce((a, d) => a + hist[d], 0) / n : null, dev = avg ? (rate / avg - 1) * 100 : null;
  let level = 'learning';
  if (n >= FX_NEED) level = dev >= 2 * margin ? 'very' : dev >= margin ? 'good' : dev <= -margin ? 'low' : 'normal';
  return { avg, n, dev, level };
}
const fnum = (n, d) => { const s = Math.abs(n).toFixed(d), a = s.split('.'); return (n < 0 && +s !== 0 ? '−' : '') + a[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + (a[1] ? ',' + a[1] : ''); };
const FX_LV = { very: '🔥 Очень выгодно покупать донги за рубли', good: '✅ Выгодно покупать донги за рубли', normal: '➖ Обычный курс', low: '🔻 Невыгодно: рубль слабее среднего', learning: '⏳ Копится история для сравнения' };
export function fxText(last, st, warn) {
  let t = (warn ? (st.level === 'very' ? '🔥 Курс очень выгодный!\n' : '✅ Курс выгодный!\n') : '') + '💱 100 ₽ = ' + fnum(last.rate * 100, 0) + ' ₫ (1 ₽ = ' + fnum(last.rate, 2) + ' ₫)';
  if (st.avg) t += '\n📊 Среднее за ' + st.n + ' дн.: ' + fnum(st.avg, 2) + ' ₫ · сейчас ' + (st.dev >= 0 ? '+' : '') + fnum(st.dev, 1) + ' %';
  t += '\n' + FX_LV[st.level] + (st.level === 'learning' ? ' (' + st.n + '/' + FX_NEED + ' дн.)' : '');
  return t + '\nКурс рыночный: в обменнике обычно хуже.';
}
export async function runFx(env, now) {
  now = now || Date.now();
  const c = await get(env, 'fxc', null); if (!c || !c.on) return 0;
  const hist = await get(env, 'fxh', {}), s0 = await get(env, 'fxs', {}), s = Object.assign({}, s0);
  let last = await get(env, 'fxl', null), n = 0, dirty = false;
  if (!last || now - last.ts >= FX_REFRESH) {
    if (!(last && last.fail && now - last.fail < FX_RETRY)) {
      const p = await fxFetch('latest');
      if (p) { const d = p.date || new Date(now).toISOString().slice(0, 10); hist[d] = p.rate; last = { ts: now, rate: p.rate, date: d }; dirty = true; await put(env, 'fxl', last); }
      else if (last) await put(env, 'fxl', Object.assign({}, last, { fail: now }));
      else await put(env, 'fxl', { ts: 0, fail: now });
    }
  }
  if (!last || !last.rate) return 0;
  /* догрузка истории: до FX_BACKFILL дат за запуск, неудачные даты не повторяем */
  if (Object.keys(hist).length < FX_WIN + 1) {
    const tried = await get(env, 'fxb', []); let k = 0;
    for (let i = 1; i <= 45 && k < FX_BACKFILL && Object.keys(hist).length < FX_WIN + 1; i++) {
      const d = dadd(last.date, -i); if (hist[d] || tried.includes(d)) continue;
      k++; tried.push(d); const p = await fxFetch(d); if (p) { hist[d] = p.rate; dirty = true; }
    }
    if (k) await put(env, 'fxb', tried.slice(-120));
  }
  if (dirty) { const keep = Object.keys(hist).sort().slice(-FX_HIST), h2 = {}; keep.forEach(d => { h2[d] = hist[d]; }); await put(env, 'fxh', h2); }
  const st = fxStats(hist, last.rate, last.date, c.margin), ac = await get(env, 'acfg', null), qc = ac || cleanAck({ tz: c.tz });
  const lc = new Date(now - (c.tz || 0) * 60000), liso = lc.toISOString().slice(0, 10), cur = lc.getUTCHours() * 60 + lc.getUTCMinutes();
  if (cur >= c.at && s.day !== liso && now - last.ts < 2 * DAY && !quietNow(qc, now)) { const r = await send(env, fxText(last, st, false)); if (r && r.ok) { s.day = liso; n++; } }
  const fav = st.level === 'very' || st.level === 'good';
  if (c.warn && fav && !quietNow(qc, now) && (now - (s.favAt || 0) >= DAY || (st.level === 'very' && s.favLvl !== 'very'))) {
    const id = 'fxfav:' + liso + ':' + st.level, text = fxText(last, st, true);
    const r = ac && ac.on ? await sendAckEvent(env, { id, text }, ac, now) : await send(env, text);
    if (r && r.ok) { s.favAt = now; s.favLvl = st.level; n++; }
  }
  if (!fav && (s.favAt || s.favLvl)) { s.favAt = 0; s.favLvl = null; }
  if (JSON.stringify(s) !== JSON.stringify(s0)) await put(env, 'fxs', s);
  return n;
}
export async function fxView(env) {
  const c = await get(env, 'fxc', null), last = await get(env, 'fxl', null), hist = await get(env, 'fxh', {});
  if (!last || !last.rate) return null;
  const st = fxStats(hist, last.rate, last.date, c ? c.margin : 2);
  return { rate: last.rate, date: last.date, ts: last.ts, avg: st.avg, n: st.n, dev: st.dev, level: st.level, hist: Object.keys(hist).sort().slice(-45).map(d => [d, hist[d]]), cfg: c };
}
export async function fxCommand(env) {
  const v = await fxView(env);
  if (!v) return '💱 Данных о курсе ещё нет. Включи «Курс рубля к донгу» в приложении и подожди минуту.';
  return fxText(v, v, false);
}

/* ---------- cron: отправить наступившие уведомления ---------- */
export async function runDue(env, now) {
  now = now || Date.now();
  try { await runMissions(env, now); } catch (e) { }
  const ev = await get(env, 'ev', []), sent = await get(env, 'sent', {}), acfg = await get(env, 'acfg', null);
  let n = 0;
  for (const e of ev) {
    if (!e || sent[e.id] || e.at > now) continue;
    sent[e.id] = now;
    if (now - e.at > 3 * 3600000) continue;            /* слишком старое не шлём */
    const r = (e.ack && acfg && acfg.on) ? await sendAckEvent(env, e, acfg, now) : await send(env, e.text); n += r && r.ok ? 1 : 0;
  }
  try { n += await runAck(env, now); } catch (e) { }
  try { n += await runFx(env, now); } catch (e) { }
  for (const k of Object.keys(sent)) if (now - sent[k] > 2 * DAY) delete sent[k];
  await put(env, 'sent', sent);
  return n;
}

/* ---------- обработка сообщений бота ---------- */
export async function onMessage(env, text, now) {
  now = now || Date.now();
  const t = String(text || '').trim(); if (!t) return null;
  const m = /^\/([\w\u0400-\u04FF]+)(?:@\w+)?\s*(.*)$/s.exec(t), cmd = m ? m[1].toLowerCase() : '', arg = m ? m[2].trim() : t;
  const S = await get(env, 'snap', null), ev = await get(env, 'ev', []);
  if (cmd === 'start' || cmd === 'help' || cmd === 'помощь') return 'Привет! Я бот Reality System: пришлю уведомления о подходах и перерывах.\n\n' + HELP;
  if (cmd === 'status' || cmd === 's') return fmtStatus(S, now);
  if (cmd === 'next' || cmd === 'n') return fmtNext(ev, S, now);
  if (cmd === 'plan' || cmd === 'p' || cmd === 'today') return fmtPlan(S, now);
  if (cmd === 'fx' || cmd === 'курс') return fxCommand(env);
  if (cmd === 'pending' || cmd === 'непринятые') return fmtPending(await listPfx(env, 'ak:'), now, S && S.tz);
  if (cmd === 'people' || cmd === 'люди') return fmtPeople(await get(env, 'ppl', []), now, S && S.tz);
  const map = { startset: 'startset', start_set: 'startset', go: 'startset', break: 'break', warm: 'warm', pause: 'pause', stop: 'stop', cmd: 'cmd', ask: 'ask' };
  let type = map[cmd];
  if (!type && !m) type = 'ask';
  if (!type) return 'Не знаю такой команды.\n\n' + HELP;
  if ((type === 'cmd' || type === 'ask') && !arg) return 'Добавь текст: /' + type + ' что-нибудь';
  const q = await get(env, 'cmds', []);
  q.push({ id: now + '-' + Math.random().toString(36).slice(2, 6), type, arg: type === 'ask' || type === 'cmd' ? arg : '', at: now });
  await put(env, 'cmds', q.slice(-20));
  const fresh = S && now - S.ts < 120000;
  return fresh ? '👌 Передал приложению, ответ придёт сюда.' : '📥 Принял. Приложение сейчас закрыто — выполню, как только его откроют (команда хранится до 30 минут).';
}

/* ---------- HTTP ---------- */
export async function handle(request, env, now) {
  now = now || Date.now();
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (path === '/') return J({ ok: true, name: 'reality-system-bot' });
  const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
  const secret = body.secret || url.searchParams.get('secret') || '';
  const auth = () => env.SECRET && secret === env.SECRET;

  if (path === '/tg') {                                        /* вебхук Telegram */
    if (request.headers.get('x-telegram-bot-api-secret-token') !== env.SECRET) return J({ ok: false }, 403);
    if (body.callback_query) {                                  /* нажатие кнопки-галочки */
      const cq = body.callback_query;
      if (String(cq.message && cq.message.chat && cq.message.chat.id) === String(env.CHAT_ID)) await onCallback(env, cq, now);
      return J({ ok: true });
    }
    const msg = body.message || body.edited_message;
    if (!msg || String(msg.chat && msg.chat.id) !== String(env.CHAT_ID)) return J({ ok: true });
    if (/^\/(missions|mis|миссии)(@\w+)?\s*$/i.test(String(msg.text || '').trim())) { await sendMissions(env, now); return J({ ok: true }); }
    const reply = await onMessage(env, msg.text, now);
    if (reply) await send(env, reply);
    return J({ ok: true });
  }
  if (!auth()) return J({ ok: false, error: 'bad secret' }, 403);
  if (path === '/ping') return J({ ok: true, now, hasToken: !!env.BOT_TOKEN, hasChat: !!env.CHAT_ID });
  if (path === '/setup') {                                      /* привязать вебхук одним переходом */
    const hook = url.origin + '/tg';
    const r = await tg(env, 'setWebhook', { url: hook, secret_token: env.SECRET, allowed_updates: ['message', 'callback_query'] });
    await send(env, '✅ Бот подключён к облаку. Напиши /help, чтобы увидеть команды.');
    return J({ ok: !!(r && r.ok), webhook: hook, telegram: r });
  }
  if (path === '/sync' && request.method === 'POST') {
    const evs = (Array.isArray(body.events) ? body.events : []).filter(e => e && e.id && e.at && e.text).slice(0, 500).map(e => e.ack ? Object.assign({}, e, { ack: 1 }) : { id: e.id, at: e.at, text: e.text });
    if (body.ack) { const nc = cleanAck(body.ack), oc = await get(env, 'acfg', null); if (JSON.stringify(oc) !== JSON.stringify(nc)) await put(env, 'acfg', nc); }
    await put(env, 'ev', evs);
    await put(env, 'snap', Object.assign({}, body.status || {}, { ts: now }));
    if (Array.isArray(body.people)) await put(env, 'ppl', body.people.filter(x => x && x.n).slice(0, 150).map(x => ({ n: String(x.n).slice(0, 80), l: String(x.l || ''), c: +x.c || 0, b: String(x.b || ''), s: String(x.s || '') })));
    return J({ ok: true, events: evs.length });
  }
  if (path === '/test' && request.method === 'POST') {
    const r = await send(env, body.text || '🔔 Тест: уведомления Reality System доходят.');
    return J({ ok: !!(r && r.ok), telegram: r });
  }
  if (path === '/pull') {                                       /* приложение забирает команды */
    const q = await get(env, 'cmds', []);
    const fresh = q.filter(c => now - c.at < 30 * 60000);
    if (q.length) await put(env, 'cmds', []);                   /* не пишем в KV, когда очередь пуста */
    return J({ ok: true, cmds: fresh });
  }
  if (path === '/missions' && request.method === 'POST') {      /* приложение присылает снимок миссий и настройки рассылки */
    const mis = Object.assign(cleanMis(body), { ts: now }), c = body.cfg || {};
    const cfg = { on: !!c.on, at: /^\d{1,2}:\d{2}$/.test(c.at || '') ? c.at : '08:00', tz: +body.tz || 0 };
    const old = await get(env, 'mis', null);
    if (!old || JSON.stringify(Object.assign({}, old, { ts: 0 })) !== JSON.stringify(Object.assign({}, mis, { ts: 0 })) || now - old.ts > 6 * 3600000) await put(env, 'mis', mis);
    const oc = await get(env, 'mcfg', null);
    if (JSON.stringify(oc) !== JSON.stringify(cfg)) await put(env, 'mcfg', cfg);
    return J({ ok: true, groups: mis.groups.length });
  }
  if (path === '/mpull') {                                      /* отметки из Telegram, ждущие приложения (не удаляются до /mack) */
    const tok = await get(env, 'mn', ''), seen = url.searchParams.get('seen') || '';
    if (!tok || tok === seen) return J({ ok: true, tok, ops: [] });
    return J({ ok: true, tok, ops: await listOps(env) });
  }
  if (path === '/mack' && request.method === 'POST') {          /* приложение применило отметки */
    for (const id of (Array.isArray(body.ids) ? body.ids : []).slice(0, 200)) if (/^op:\d{13}:[a-z0-9]+$/.test(id)) await env.RS.delete(id);
    return J({ ok: true });
  }
  if (path === '/missions/send' && request.method === 'POST') { /* отправить блоки миссий сейчас */
    return J({ ok: true, sent: await sendMissions(env, now) });
  }
  if (path === '/apull') {                                      /* что нажато кнопкой «✓ Увидел» в Telegram */
    const l = await listPfx(env, 'ad:');
    return J({ ok: true, ids: l.map(x => x.id), keys: l.map(x => x.key) });
  }
  if (path === '/ack' && request.method === 'POST') {           /* приложение: done — принято в приложении (снять повторы), clear — ad-ключи, которые оно уже применило */
    for (const id of (Array.isArray(body.done) ? body.done : []).slice(0, 100)) {
      const a = await get(env, akKey(String(id)), null);
      if (a) { await env.RS.delete(akKey(String(id))); await noKb(env, a.mid); }
    }
    for (const k of (Array.isArray(body.clear) ? body.clear : []).slice(0, 100)) if (/^ad:[0-9a-z]{14}$/.test(k)) await env.RS.delete(k);
    return J({ ok: true });
  }
  if (path === '/fxcfg' && request.method === 'POST') {          /* настройки курсов из приложения */
    const cfg = cleanFx(body), oc = await get(env, 'fxc', null);
    if (JSON.stringify(oc) !== JSON.stringify(cfg)) await put(env, 'fxc', cfg);
    return J({ ok: true, cfg });
  }
  if (path === '/fx' && request.method === 'GET') { const v = await fxView(env); return J({ ok: true, fx: v, ...(v || {}) }); }
  if (path === '/fx/test' && request.method === 'POST') { const r = await send(env, await fxCommand(env)); return J({ ok: !!(r && r.ok) }); }
  if (path === '/reply' && request.method === 'POST') {
    if (body.text) await send(env, body.text);
    return J({ ok: true });
  }
  return J({ ok: false, error: 'not found' }, 404);
}

export default {
  fetch: (req, env) => handle(req, env),
  scheduled: (ev, env, ctx) => ctx.waitUntil(runDue(env))
};
