import assert from 'node:assert/strict';
import * as W from '../telegram-bot/worker.js';

/* --- моки --- */
const store = new Map();
const KV = {
  async get(k, t) { const v = store.get(k); return v == null ? null : (t === 'json' ? JSON.parse(v) : v); },
  async put(k, v) { store.set(k, v); },
  async delete(k) { store.delete(k); },
  async list({ prefix }) { return { keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }; }
};
const calls = []; let mid = 100;
globalThis.fetch = async (url, o) => {
  const m = String(url).split('/').pop(), b = JSON.parse(o.body); calls.push({ m, b });
  return { json: async () => ({ ok: true, result: { message_id: ++mid } }) };
};
const env = { RS: KV, BOT_TOKEN: 't', CHAT_ID: '1', SECRET: 's' };
const sends = () => calls.filter(c => c.m === 'sendMessage');
const reset = () => { store.clear(); calls.length = 0; };
const T = (h, m) => Date.UTC(2026, 11, 7, h, m);           /* tz=0 */
const req = (path, body) => new Request('https://x.dev' + path, { method: 'POST', body: JSON.stringify(Object.assign({ secret: 's' }, body)) });
let ok = 0; const t = async (n, f) => { reset(); await f(); ok++; console.log('✓', n); };

await t('quietNow: окно через полночь и обычное', () => {
  const c = W.cleanAck({ on: 1, qs: '23:00', qe: '08:00' });
  assert.equal(W.quietNow(c, T(23, 0)), true); assert.equal(W.quietNow(c, T(3, 0)), true);
  assert.equal(W.quietNow(c, T(7, 59)), true); assert.equal(W.quietNow(c, T(8, 0)), false); assert.equal(W.quietNow(c, T(14, 0)), false);
  const d = W.cleanAck({ on: 1, qs: '13:00', qe: '15:00' }); assert.equal(W.quietNow(d, T(14, 0)), true); assert.equal(W.quietNow(d, T(16, 0)), false);
  assert.equal(W.quietNow(W.cleanAck({ qs: '10:00', qe: '10:00' }), T(10, 0)), false);
  /* tz: Вьетнам UTC+7 → getTimezoneOffset = -420; 17:00 UTC = 00:00 местного = тихо */
  assert.equal(W.quietNow(W.cleanAck({ on: 1, tz: -420 }), T(17, 0)), true); assert.equal(W.quietNow(W.cleanAck({ on: 1, tz: -420 }), T(2, 0)), false);
});
await t('cleanAck: границы и значения по умолчанию', () => {
  const c = W.cleanAck({}); assert.deepEqual([c.on, c.qs, c.qe, c.every, c.max], [false, 1380, 480, 60, 12]);
  assert.equal(W.cleanAck({ every: 5 }).every, 60); assert.equal(W.cleanAck({ every: 90 }).every, 90);
});
await t('/sync сохраняет ack-флаг и конфиг; без ack — как раньше', async () => {
  await W.handle(req('/sync', { events: [{ id: 'a', at: 1, text: 'x', ack: 1 }, { id: 'b', at: 2, text: 'y', junk: 1 }], status: {}, ack: { on: true, qs: '23:00', qe: '08:00', every: 60 } }), env, T(10, 0));
  const ev = JSON.parse(store.get('ev')); assert.equal(ev[0].ack, 1); assert.equal(ev[1].ack, undefined); assert.equal(ev[1].junk, undefined);
  assert.equal(JSON.parse(store.get('acfg')).on, true);
});
await t('полный цикл: отправка → нет повтора до часа → повтор → кнопка → тишина', async () => {
  await W.handle(req('/sync', { events: [{ id: 'rrR1-1', at: T(9, 0), text: '🔔 Выпить воды', ack: 1 }], status: {}, ack: { on: true } }), env, T(8, 59));
  await W.runDue(env, T(9, 0));
  assert.equal(sends().length, 1); assert.ok(sends()[0].b.reply_markup.inline_keyboard[0][0].callback_data.startsWith('a|'));
  assert.equal(store.size >= 4, true);
  calls.length = 0; await W.runDue(env, T(9, 30)); assert.equal(sends().length, 0, 'до часа повтора нет');
  await W.runDue(env, T(10, 0)); assert.equal(sends().length, 1); assert.match(sends()[0].b.text, /повтор 1/);
  assert.ok(calls.some(c => c.m === 'editMessageReplyMarkup'), 'у старого сообщения убрана кнопка');
  /* нажатие */
  const cbd = sends()[0].b.reply_markup.inline_keyboard[0][0].callback_data; calls.length = 0;
  await W.handle(new Request('https://x.dev/tg', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 's' }, body: JSON.stringify({ callback_query: { id: 'q', data: cbd, message: { chat: { id: 1 }, message_id: 7 } } }) }), env, T(10, 5));
  assert.ok(calls.some(c => c.m === 'answerCallbackQuery' && /Принято/.test(c.b.text)));
  await W.runDue(env, T(12, 0)); assert.equal(sends().length, 0, 'после «Увидел» повторов нет');
  /* приложение забирает */
  const j = await (await W.handle(new Request('https://x.dev/apull?secret=s'), env, T(10, 6))).json();
  assert.deepEqual(j.ids, ['rrR1-1']); assert.equal(j.keys.length, 1);
  await W.handle(req('/ack', { clear: j.keys }), env, T(10, 7));
  assert.deepEqual((await (await W.handle(new Request('https://x.dev/apull?secret=s'), env, T(10, 8))).json()).ids, []);
  /* повторное нажатие безопасно */
  calls.length = 0;
  await W.handle(new Request('https://x.dev/tg', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 's' }, body: JSON.stringify({ callback_query: { id: 'q2', data: cbd, message: { chat: { id: 1 }, message_id: 7 } } }) }), env, T(10, 9));
  assert.ok(calls.some(c => c.m === 'answerCallbackQuery' && /Уже/.test(c.b.text)));
});
await t('тихие часы: ночью повторов нет, утром — один сразу', async () => {
  await W.handle(req('/sync', { events: [{ id: 'e1', at: T(21, 0), text: 'Позвонить', ack: 1 }], status: {}, ack: { on: true } }), env, T(20, 59));
  await W.runDue(env, T(21, 0)); calls.length = 0;
  await W.runDue(env, T(22, 0)); assert.equal(sends().length, 1, '22:00 — ещё день');
  calls.length = 0; for (const h of [23, 0, 1, 2, 3, 4, 5, 6, 7]) await W.runDue(env, h >= 23 ? T(h, 5) : Date.UTC(2026, 11, 8, h, 5));
  assert.equal(sends().length, 0, 'ночью тихо');
  await W.runDue(env, Date.UTC(2026, 11, 8, 8, 1)); assert.equal(sends().length, 1, 'в 08:01 повтор');
});
await t('лимит повторов и срок жизни 24 ч', async () => {
  await W.handle(req('/sync', { events: [{ id: 'e2', at: T(9, 0), text: 'Лимит', ack: 1 }], status: {}, ack: { on: true, max: 2, every: 15, qs: '03:00', qe: '04:00' } }), env, T(8, 59));
  await W.runDue(env, T(9, 0)); calls.length = 0;
  for (const m of [15, 30, 45, 60]) await W.runDue(env, T(9, m % 60 === 0 ? 0 : m) + (m === 60 ? 3600000 : 0));
  assert.equal(sends().length, 2, 'ровно max повторов'); assert.equal([...store.keys()].some(k => k.startsWith('ak:')), false, 'запись снята');
});
await t('приложение приняло само: /ack done снимает повторы', async () => {
  await W.handle(req('/sync', { events: [{ id: 'e3', at: T(9, 0), text: 'Сам', ack: 1 }], status: {}, ack: { on: true } }), env, T(8, 59));
  await W.runDue(env, T(9, 0)); calls.length = 0;
  await W.handle(req('/ack', { done: ['e3'] }), env, T(9, 10));
  assert.ok(calls.some(c => c.m === 'editMessageReplyMarkup'));
  await W.runDue(env, T(11, 0)); assert.equal(sends().length, 0);
});
await t('ack выключен в настройках → обычное сообщение без кнопки и реестра', async () => {
  await W.handle(req('/sync', { events: [{ id: 'e4', at: T(9, 0), text: 'Без', ack: 1 }], status: {}, ack: { on: false } }), env, T(8, 59));
  await W.runDue(env, T(9, 0)); assert.equal(sends()[0].b.reply_markup, undefined); assert.equal([...store.keys()].some(k => k.startsWith('ak:')), false);
});
await t('старое приложение (без ack-полей) работает как раньше', async () => {
  await W.handle(req('/sync', { events: [{ id: 'old', at: T(9, 0), text: 'Старое' }], status: {} }), env, T(8, 59));
  await W.runDue(env, T(9, 0)); assert.equal(sends().length, 1); assert.equal(sends()[0].b.reply_markup, undefined);
});
await t('/pending показывает ожидающие', async () => {
  await W.handle(req('/sync', { events: [{ id: 'e5', at: T(9, 0), text: 'Ждёт', ack: 1 }], status: {}, ack: { on: true } }), env, T(8, 59));
  await W.runDue(env, T(9, 0));
  assert.match(await W.onMessage(env, '/pending', T(9, 5)), /Ждёт/);
  assert.match(W.fmtPending([], 0, 0), /нет/);
});
console.log('\nВсего пройдено:', ok);
