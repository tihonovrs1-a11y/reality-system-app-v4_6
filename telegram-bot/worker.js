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
const HELP = 'Команды:\n/status — что сейчас и сколько до следующего подхода\n/next — ближайшие уведомления\n/plan — план подходов на день\n/people (или /люди) — кому давно не писал и ближайшие дни рождения\n\nУправление (выполнит приложение, когда оно открыто):\n/startset — начать подход\n/break — перерыв\n/warm — разминка всего тела\n/pause — пауза или продолжить\n/stop — остановить без штрафа\n/cmd текст — команда из палитры приложения (например: /cmd миссии)\n/ask текст — написать терминалу сферы (например: /ask скин матрица)\nЛюбой другой текст тоже уходит в терминал сферы.';

/* ---------- Telegram ---------- */
async function tg(env, method, body) {
  const r = await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try { return await r.json(); } catch (e) { return { ok: false }; }
}
const send = (env, text) => tg(env, 'sendMessage', { chat_id: env.CHAT_ID, text: String(text).slice(0, 4000), disable_web_page_preview: true });

/* ---------- KV ---------- */
const get = async (env, k, d) => { try { const v = await env.RS.get(k, 'json'); return v == null ? d : v; } catch (e) { return d; } };
const put = (env, k, v) => env.RS.put(k, JSON.stringify(v));

/* ---------- cron: отправить наступившие уведомления ---------- */
export async function runDue(env, now) {
  now = now || Date.now();
  const ev = await get(env, 'ev', []), sent = await get(env, 'sent', {});
  let n = 0;
  for (const e of ev) {
    if (!e || sent[e.id] || e.at > now) continue;
    sent[e.id] = now;
    if (now - e.at > 3 * 3600000) continue;            /* слишком старое не шлём */
    const r = await send(env, e.text); n += r && r.ok ? 1 : 0;
  }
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
    const msg = body.message || body.edited_message;
    if (!msg || String(msg.chat && msg.chat.id) !== String(env.CHAT_ID)) return J({ ok: true });
    const reply = await onMessage(env, msg.text, now);
    if (reply) await send(env, reply);
    return J({ ok: true });
  }
  if (!auth()) return J({ ok: false, error: 'bad secret' }, 403);
  if (path === '/ping') return J({ ok: true, now, hasToken: !!env.BOT_TOKEN, hasChat: !!env.CHAT_ID });
  if (path === '/setup') {                                      /* привязать вебхук одним переходом */
    const hook = url.origin + '/tg';
    const r = await tg(env, 'setWebhook', { url: hook, secret_token: env.SECRET, allowed_updates: ['message'] });
    await send(env, '✅ Бот подключён к облаку. Напиши /help, чтобы увидеть команды.');
    return J({ ok: !!(r && r.ok), webhook: hook, telegram: r });
  }
  if (path === '/sync' && request.method === 'POST') {
    const evs = (Array.isArray(body.events) ? body.events : []).filter(e => e && e.id && e.at && e.text).slice(0, 200);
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
    await put(env, 'cmds', []);
    return J({ ok: true, cmds: fresh });
  }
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
