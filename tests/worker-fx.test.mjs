import assert from 'node:assert/strict';
import * as W from '../telegram-bot/worker.js';

/* --- моки: KV, Telegram и API курсов --- */
const store = new Map();
const KV = {
  async get(k, t) { const v = store.get(k); return v == null ? null : (t === 'json' ? JSON.parse(v) : v); },
  async put(k, v) { store.set(k, v); },
  async delete(k) { store.delete(k); },
  async list({ prefix }) { return { keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }; }
};
const calls = [], fxReq = []; let mid = 100;
const cur = { latest: { date: '2026-12-07', rate: 312 }, dated: {}, primaryDown: false, allDown: false };
globalThis.fetch = async (url, o) => {
  url = String(url);
  if (url.includes('currency-api')) {
    fxReq.push(url);
    if (cur.allDown || (cur.primaryDown && url.includes('jsdelivr'))) throw new Error('down');
    const m = /currency-api@([\w-]+)\/|\/\/([\w-]+)\.currency-api\.pages\.dev/.exec(url), d = m[1] || m[2];
    if (d === 'latest') return { json: async () => ({ date: cur.latest.date, rub: { vnd: cur.latest.rate } }) };
    if (cur.dated[d] != null) return { json: async () => ({ date: d, rub: { vnd: cur.dated[d] } }) };
    return { json: async () => ({ error: 'nf' }) };
  }
  const m = url.split('/').pop(), b = JSON.parse(o.body); calls.push({ m, b });
  return { json: async () => ({ ok: true, result: { message_id: ++mid } }) };
};
const env = { RS: KV, BOT_TOKEN: 't', CHAT_ID: '1', SECRET: 's' };
const sends = () => calls.filter(c => c.m === 'sendMessage');
const reset = () => { store.clear(); calls.length = 0; fxReq.length = 0; cur.latest = { date: '2026-12-07', rate: 312 }; cur.dated = {}; cur.primaryDown = false; cur.allDown = false; };
const T = (h, m, day = 7) => Date.UTC(2026, 11, day, h, m);           /* tz=0 */
const req = (path, body, method = 'POST') => new Request('https://x.dev' + path + (method === 'GET' ? '?secret=s' : ''), method === 'GET' ? {} : { method, body: JSON.stringify(Object.assign({ secret: 's' }, body)) });
const hist10 = (v = 300) => { const h = {}; for (let i = 1; i <= 10; i++) h[W_dadd('2026-12-07', -i)] = v; return h; };
const W_dadd = (iso, n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
const setup = async (cfg = {}, hist = hist10(), ack = null) => {
  await W.handle(req('/fxcfg', Object.assign({ on: true, at: '09:00', margin: 2, warn: true, tz: 0 }, cfg)), env, T(0, 0));
  if (hist) await KV.put('fxh', JSON.stringify(hist));
  if (ack) await KV.put('acfg', JSON.stringify(W.cleanAck(ack)));
};
let ok = 0; const t = async (n, f) => { reset(); await f(); ok++; console.log('✓', n); };

await t('fxParse / cleanFx: границы и значения по умолчанию', () => {
  assert.deepEqual(W.fxParse({ date: '2026-12-07', rub: { vnd: 305.5 } }), { rate: 305.5, date: '2026-12-07' });
  assert.equal(W.fxParse({ rub: {} }), null); assert.equal(W.fxParse(null), null); assert.equal(W.fxParse({ rub: { vnd: -1 } }), null);
  assert.equal(W.fxParse({ date: 'x', rub: { vnd: 3 } }).date, null);
  const c = W.cleanFx({}); assert.deepEqual([c.on, c.at, c.margin, c.warn], [false, 540, 2, true]);
  assert.equal(W.cleanFx({ margin: 99 }).margin, 2); assert.equal(W.cleanFx({ margin: 3 }).margin, 3); assert.equal(W.cleanFx({ at: '7:30' }).at, 450);
});
await t('fxStats: пороги относительно среднего за 30 дней', () => {
  const h = hist10(300), S = (r, m = 2) => W.fxStats(h, r, '2026-12-07', m);
  assert.equal(S(300).level, 'normal'); assert.equal(S(305).level, 'normal'); assert.equal(S(306).level, 'good');
  assert.equal(S(311).level, 'good'); assert.equal(S(312).level, 'very'); assert.equal(S(294).level, 'low'); assert.equal(S(297).level, 'normal');
  assert.equal(S(306, 3).level, 'normal'); assert.equal(S(318, 3).level, 'very');
  assert.equal(W.fxStats({ '2026-12-01': 300 }, 330, '2026-12-07', 2).level, 'learning', 'мало истории — оценки нет');
  assert.equal(W.fxStats(h, 312, '2026-12-07', 2).n, 10);
  const big = {}; for (let i = 1; i <= 50; i++) big[W_dadd('2026-12-07', -i)] = i <= 30 ? 300 : 100;
  assert.equal(W.fxStats(big, 300, '2026-12-07', 2).avg, 300, 'берутся последние 30 дней, старше не учитываются');
  const withToday = Object.assign({}, h, { '2026-12-07': 999 }); assert.equal(W.fxStats(withToday, 312, '2026-12-07', 2).n, 10, 'сегодняшнее значение в среднее не входит');
});
await t('выключено или нет настроек: ни запросов, ни сообщений', async () => {
  await W.runFx(env, T(10, 0)); assert.equal(fxReq.length + sends().length, 0);
  await setup({ on: false }); await W.runFx(env, T(10, 0)); assert.equal(fxReq.length + sends().length, 0);
});
await t('очень выгодный курс: предупреждение сразу, ежедневное — в заданное время и один раз в сутки', async () => {
  await setup();
  await W.runDue(env, T(8, 0));
  assert.equal(sends().length, 1); assert.match(sends()[0].b.text, /очень выгодный/); assert.match(sends()[0].b.text, /100 ₽ = 31\u00a0200 ₫/); assert.match(sends()[0].b.text, /\+4,0 %/);
  calls.length = 0; await W.runDue(env, T(8, 30)); assert.equal(sends().length, 0, 'до времени ежедневного сообщения тихо');
  await W.runDue(env, T(9, 0)); assert.equal(sends().length, 1); assert.doesNotMatch(sends()[0].b.text, /Курс очень выгодный!/); assert.match(sends()[0].b.text, /Очень выгодно покупать/);
  calls.length = 0; await W.runDue(env, T(9, 1)); await W.runDue(env, T(15, 0)); assert.equal(sends().length, 0, 'повторов в тот же день нет');
});
await t('следующие сутки: снова ежедневное сообщение и предупреждение (если выгодно до сих пор)', async () => {
  await setup(); await W.runDue(env, T(8, 0)); await W.runDue(env, T(9, 0)); calls.length = 0;
  cur.latest = { date: '2026-12-08', rate: 312 };
  await W.runDue(env, T(9, 5, 8)); assert.equal(sends().length, 2, 'ежедневное + новое предупреждение');
});
await t('ночью предупреждение не стартует, утром приходит', async () => {
  await setup({ at: '12:00' });
  await W.runDue(env, T(23, 30)); assert.equal(sends().length, 0);
  cur.latest = { date: '2026-12-08', rate: 312 };
  await W.runDue(env, T(3, 0, 8)); assert.equal(sends().length, 0, 'тихие часы 23:00–08:00 по умолчанию');
  await W.runDue(env, T(8, 0, 8)); assert.equal(sends().length, 1); assert.match(sends()[0].b.text, /выгодный/);
});
await t('с «непринятыми»: кнопка «✓ Увидел», повтор через час, после нажатия тишина, через сутки снова', async () => {
  await setup({ at: '23:59' }, hist10(), { on: true, qs: '23:00', qe: '08:00', every: 60, max: 12 });
  await W.runDue(env, T(10, 0));
  assert.equal(sends().length, 1); const kb = sends()[0].b.reply_markup; assert.ok(kb && kb.inline_keyboard[0][0].callback_data.startsWith('a|'));
  calls.length = 0; await W.runDue(env, T(10, 30)); assert.equal(sends().length, 0);
  await W.runDue(env, T(11, 0)); assert.equal(sends().length, 1); assert.match(sends()[0].b.text, /Не принято \(повтор 1\)/); assert.match(sends()[0].b.text, /очень выгодный/);
  const cbd = sends()[0].b.reply_markup.inline_keyboard[0][0].callback_data; calls.length = 0;
  await W.handle(new Request('https://x.dev/tg', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 's' }, body: JSON.stringify({ callback_query: { id: 'q', data: cbd, message: { chat: { id: 1 }, message_id: 5 } } }) }), env, T(11, 5));
  calls.length = 0; await W.runDue(env, T(13, 0)); await W.runDue(env, T(20, 0)); assert.equal(sends().length, 0, 'принято — ни повторов, ни нового предупреждения до конца суток');
  cur.latest = { date: '2026-12-08', rate: 312 };
  await W.runDue(env, T(10, 6, 8)); assert.equal(sends().length, 1, 'через 24 ч предупреждение возвращается');
});
await t('приём в приложении (/ack done) гасит предупреждение курса', async () => {
  await setup({ at: '23:59' }, hist10(), { on: true });
  await W.runDue(env, T(10, 0));
  await W.handle(req('/ack', { done: ['fxfav:2026-12-07:very'] }), env, T(10, 10));
  calls.length = 0; await W.runDue(env, T(12, 0)); assert.equal(sends().length, 0);
});
await t('курс упал и снова вырос в те же сутки — предупреждение возвращается; рост good → very — тоже', async () => {
  await setup({ at: '23:59' });
  cur.latest = { date: '2026-12-07', rate: 307 }; await W.runDue(env, T(10, 0)); assert.equal(sends().length, 1); assert.match(sends()[0].b.text, /Курс выгодный!/);
  calls.length = 0; cur.latest = { date: '2026-12-07', rate: 313 }; await W.runDue(env, T(14, 0)); assert.equal(sends().length, 1, 'good → very'); assert.match(sends()[0].b.text, /очень выгодный/);
  calls.length = 0; cur.latest = { date: '2026-12-07', rate: 300 }; await W.runDue(env, T(17, 5)); assert.equal(sends().length, 0, 'нормальный курс — тишина');
  cur.latest = { date: '2026-12-07', rate: 310 }; await W.runDue(env, T(20, 10)); assert.equal(sends().length, 1, 'после просадки новое окно выгоды');
});
await t('warn=false: только ежедневное сообщение', async () => {
  await setup({ warn: false, at: '09:00' }); await W.runDue(env, T(8, 0)); assert.equal(sends().length, 0); await W.runDue(env, T(9, 0)); assert.equal(sends().length, 1);
});
await t('копится история: до 7 дней оценки нет, предупреждений нет', async () => {
  await setup({ at: '09:00' }, { '2026-12-06': 300, '2026-12-05': 300 }); cur.latest = { date: '2026-12-07', rate: 400 };
  await W.runDue(env, T(10, 0)); assert.equal(sends().length, 1, 'только ежедневное'); assert.match(sends()[0].b.text, /Копится история/); assert.doesNotMatch(sends()[0].b.text, /Курс очень выгодный!/);
});
await t('основной источник недоступен — берётся зеркало; оба недоступны — без падения и с паузой 15 минут', async () => {
  await setup({ at: '09:00' }); cur.primaryDown = true; await W.runDue(env, T(9, 0));
  assert.ok(fxReq.some(u => u.includes('pages.dev')) && sends().length >= 1, 'зеркало сработало');
  reset(); await setup(); cur.allDown = true; await W.runDue(env, T(10, 0)); assert.equal(sends().length, 0); const n1 = fxReq.length;
  await W.runDue(env, T(10, 5)); assert.equal(fxReq.length, n1, 'пауза после сбоя'); await W.runDue(env, T(10, 16)); assert.ok(fxReq.length > n1);
});
await t('догрузка истории: по 5 дат за запуск, неудачные даты не повторяются', async () => {
  await setup({ at: '23:59', warn: false }, {});
  for (let i = 1; i <= 40; i++) if (i !== 3) cur.dated[W_dadd('2026-12-07', -i)] = 300;
  await W.runDue(env, T(10, 0)); let h = JSON.parse(store.get('fxh')); assert.equal(Object.keys(h).length, 1 + 5 - 1, 'latest + 5 попыток, одна дата пустая');
  const before = fxReq.length; await W.runDue(env, T(10, 1)); assert.ok(fxReq.length > before, 'следующая порция');
  for (let k = 0; k < 8; k++) await W.runDue(env, T(10, 2 + k));
  h = JSON.parse(store.get('fxh')); assert.equal(Object.keys(h).length, 31, 'набралось окно в 30 дней + сегодня'); assert.ok(!h[W_dadd('2026-12-07', -3)]);
  const tried = JSON.parse(store.get('fxb')); assert.equal(tried.filter(d => d === W_dadd('2026-12-07', -3)).length, 1);
});
await t('HTTP: /fxcfg и /fx требуют секрет; /fx отдаёт курс, среднее, уровень и историю', async () => {
  const bad = await W.handle(new Request('https://x.dev/fxcfg', { method: 'POST', body: JSON.stringify({ secret: 'no', on: true }) }), env, T(1, 0)); assert.equal(bad.status, 403);
  assert.equal((await W.handle(new Request('https://x.dev/fx?secret=no'), env, T(1, 0))).status, 403);
  let r = await (await W.handle(req('/fx', null, 'GET'), env, T(1, 0))).json(); assert.equal(r.ok, true); assert.equal(r.fx, null);
  await setup(); await W.runDue(env, T(10, 0));
  r = await (await W.handle(req('/fx', null, 'GET'), env, T(10, 1))).json();
  assert.equal(r.rate, 312); assert.equal(r.level, 'very'); assert.equal(r.n, 10); assert.ok(Math.abs(r.avg - 300) < 1e-9); assert.equal(r.hist.at(-1)[0], '2026-12-07'); assert.equal(r.cfg.margin, 2);
  calls.length = 0; const tr = await (await W.handle(req('/fx/test', {}), env, T(10, 2))).json(); assert.equal(tr.ok, true); assert.equal(sends().length, 1);
});
await t('команда бота /fx и /курс', async () => {
  assert.match(await W.onMessage(env, '/fx', T(10, 0)), /Данных о курсе ещё нет/);
  await setup(); await W.runDue(env, T(10, 0));
  const a = await W.onMessage(env, '/fx', T(10, 5)), b = await W.onMessage(env, '/курс', T(10, 5)); assert.equal(a, b); assert.match(a, /1 ₽ = 312,00 ₫/);
});
await t('изменение настроек в приложении сразу учитывается', async () => {
  await setup({ at: '23:59', margin: 2 }); await W.runDue(env, T(10, 0)); calls.length = 0;
  await setup({ at: '23:59', margin: 6 }, null); cur.latest = { date: '2026-12-08', rate: 312 };   /* при margin 6 это уже «норма» */
  await W.runDue(env, T(10, 30, 8)); assert.equal(sends().length, 0);
});
console.log('\nВсего пройдено:', ok);
