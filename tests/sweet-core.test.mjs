// Юнит-тест движка графика сладкого (график А): node tests/sweet-core.test.mjs
import fs from 'fs'; import vm from 'vm';
const src = fs.readFileSync(new URL('../sweet-src/sweet.js', import.meta.url), 'utf8');
let ok = 0; const t = (n, c, x) => { if (!c) { console.log('✗ FAIL', n, x ?? ''); process.exit(1); } console.log('✓', n); ok++; };
function load(now, init) {
  const store = { ...(init || {}) }; const events = [];
  const win = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    CustomEvent: class { constructor(n, o) { this.type = n; this.detail = o && o.detail; } }, dispatchEvent: e => { events.push(e.type + ':' + (e.detail && e.detail.what)); return true; } };
  win.window = win;
  const D = class extends Date { constructor(...a) { super(...(a.length ? a : [D.__now])); } static now() { return D.__now; } };
  D.__now = now;
  vm.runInNewContext(src, { ...win, window: win, JSON, Math, Object, Array, String, Date: D, isNaN, isFinite, parseInt, parseFloat }, {});
  return { S: win.rsSweet, P: win.rsSweet._pure, store, events, D };
}
const at = (iso, h = 12) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), h, 0, 0).getTime();
const { S, P, store, events, D } = load(at('2026-12-10'));
const C = (o) => P.cfgClean({ start: '2026-12-01', nmax: 14, ...o });
const seq = (cfg, log, n) => P.walk(cfg, log, P.addDays(cfg.start, n - 1)).map(d => d.type === 'abstain' ? '🚫' : '🍬').join('');

// --- даты
t('dnum: корректная дата', P.dnum('2026-12-10') === Math.round(Date.UTC(2026, 11, 10) / 864e5));
t('dnum: мусор и 31 февраля → NaN', isNaN(P.dnum('x')) && isNaN(P.dnum('2026-02-31')) && isNaN(P.dnum('2026-13-01')));
t('addDays: через границу месяца и года', P.addDays('2026-12-31', 1) === '2027-01-01' && P.addDays('2026-03-01', -1) === '2026-02-28');
t('addDays: високосный год', P.addDays('2028-02-28', 1) === '2028-02-29');
t('diffDays', P.diffDays('2026-12-01', '2026-12-10') === 9 && P.diffDays('2026-12-10', '2026-12-01') === -9);
t('addDays/isoD обратимы на 500 дней', (() => { let d = '2026-01-01'; for (let i = 0; i < 500; i++) { const n = P.addDays(d, 1); if (P.diffDays(d, n) !== 1) return false; d = n; } return true; })());

// --- график А
t('график А: первые циклы 🚫🍬 🚫🚫🍬 🚫🚫🚫🍬', seq(C(), {}, 9) === '🚫🍬🚫🚫🍬🚫🚫🚫🍬', seq(C(), {}, 9));
t('график А: четвёртый цикл — четыре 🚫', seq(C(), {}, 14) === '🚫🍬🚫🚫🍬🚫🚫🚫🍬🚫🚫🚫🚫🍬');
t('день 1 — воздержание, n=1, pos=1', (() => { const d = P.walk(C(), {}, '2026-12-01')[0]; return d.type === 'abstain' && d.n === 1 && d.pos === 1 && d.cyc === 1; })());
t('день 2 — «разрешено», pos=2', (() => { const d = P.walk(C(), {}, '2026-12-02')[1]; return d.type === 'allowed' && d.pos === 2 && d.n === 1; })());
t('нумерация цикла и позиции в цикле n=3', (() => { const a = P.walk(C(), {}, '2026-12-09'); return a[5].n === 3 && a[5].pos === 1 && a[7].pos === 3 && a[8].type === 'allowed' && a[8].pos === 4; })());
t('длина n-го цикла = n+1 (сумма до цикла 5 = 20 дней)', (() => { const a = P.walk(C(), {}, P.addDays('2026-12-01', 19)); return a[19].type === 'allowed' && a[19].cyc === 5; })());

// --- потолок
t('потолок: Nmax=3 → 🚫🍬 🚫🚫🍬 🚫🚫🚫🍬 и дальше всё по 3', seq(C({ nmax: 3 }), {}, 20) === '🚫🍬🚫🚫🍬🚫🚫🚫🍬🚫🚫🚫🍬🚫🚫🚫🍬🚫🚫🚫', seq(C({ nmax: 3 }), {}, 20));
t('потолок: cycle растёт, n — нет', (() => { const a = P.walk(C({ nmax: 3 }), {}, P.addDays('2026-12-01', 40)); return a.every(d => d.n <= 3) && a[a.length - 1].cyc > 3; })());
t('потолок 14: после 14-го цикла «разрешено» раз в 15 дней', (() => { const c = C(); const a = P.walk(c, {}, P.addDays(c.start, 400)); const al = a.filter(d => d.cyc >= 14 && d.type === 'allowed').map(d => d.i); return al.length > 3 && al.slice(1).every((x, i) => x - al[i] === 15); })());
t('Nmax=1: каждый второй день разрешён', seq(C({ nmax: 1 }), {}, 6) === '🚫🍬🚫🍬🚫🍬');
t('Nmax: мусор → 14, огромное → 60, дробное округляется', P.cfgClean({ nmax: 'x' }).nmax === 14 && P.cfgClean({ nmax: 999 }).nmax === 60 && P.cfgClean({ nmax: 2.6 }).nmax === 3 && P.cfgClean({ nmax: -4 }).nmax === 14);

// --- срыв
t('срыв в день воздержания: блок начинается заново, n не откатывается', (() => {
  const a = P.walk(C(), { '2026-12-04': 'broke' }, '2026-12-05'); return a[3].eff === 'broke' && a[4].n === 2 && a[4].pos === 1 && a[4].type === 'abstain'; })());
t('срыв на pos=2 цикла 2: день 12-05 — снова pos=1, «разрешено» через 2 дня', (() => {
  const a = P.walk(C(), { '2026-12-04': 'broke' }, '2026-12-08'); return a[3].eff === 'broke' && a[4].pos === 1 && a[5].pos === 2 && a[6].type === 'allowed' && a[6].n === 2; })());
t('после срыва цикл не откатывается: следующий блок — n=3', (() => { const a = P.walk(C(), { '2026-12-04': 'broke' }, '2026-12-10'); return a[7].cyc === 3 && a[7].pos === 1 && a[7].n === 3; })());
t('срыв на первом дне блока тоже сдвигает', (() => { const a = P.walk(C(), { '2026-12-03': 'broke' }, '2026-12-07'); return a[3].pos === 1 && a[4].pos === 2 && a[5].type === 'allowed'; })());
t('несколько срывов подряд — график каждый раз «перезапускает» блок', (() => { const a = P.walk(C(), { '2026-12-03': 'broke', '2026-12-04': 'broke' }, '2026-12-07'); return a[4].pos === 1 && a[5].pos === 2 && a[6].type === 'allowed'; })());
t('held на всех днях = график без отметок', seq(C(), Object.fromEntries(Array.from({ length: 9 }, (_, i) => [P.addDays('2026-12-01', i), i === 1 || i === 4 || i === 8 ? 'none' : 'held'])), 12) === seq(C(), {}, 12));
t('ate на дне воздержания трактуется как срыв', P.walk(C(), { '2026-12-04': 'ate' }, '2026-12-05')[3].eff === 'broke');
t('день «разрешено»: ate и none не сбивают график', seq(C(), { '2026-12-02': 'ate', '2026-12-05': 'none' }, 9) === seq(C(), {}, 9));
t('неотмеченный день не ломает график', seq(C(), { '2026-12-03': 'held' }, 9) === seq(C(), {}, 9));
t('held на дне «разрешено» игнорируется (eff=null), график идёт', P.walk(C(), { '2026-12-02': 'held' }, '2026-12-03')[1].eff === null);

// --- отметки
const cfgS = C(), logS = {};
t('mark: сегодня — день воздержания, held ок', P.applyMark(cfgS, logS, '2026-12-10', 'held', '2026-12-10').ok === true && logS['2026-12-10'] === 'held');
t('mark: можно сменить на broke', P.applyMark(cfgS, logS, '2026-12-10', 'broke', '2026-12-10').ok === true && logS['2026-12-10'] === 'broke');
t('mark: null снимает', P.applyMark(cfgS, logS, '2026-12-10', null, '2026-12-10').ok === true && !('2026-12-10' in logS));
t('mark: будущее нельзя', P.applyMark(cfgS, logS, '2026-12-11', 'held', '2026-12-10').reason === 'future');
t('mark: 2 дня назад можно, 3 нельзя', P.applyMark(cfgS, logS, '2026-12-08', 'held', '2026-12-10').ok === true && P.applyMark(cfgS, logS, '2026-12-07', 'held', '2026-12-10').reason === 'old');
t('mark: до старта нельзя', P.applyMark(C({ start: '2026-12-09' }), {}, '2026-12-08', 'held', '2026-12-10').reason === 'before-start');
t('mark: тип не тот — отказ (ate на дне воздержания)', P.applyMark(cfgS, {}, '2026-12-10', 'ate', '2026-12-10').reason === 'type');
t('mark: без старта — отказ', P.applyMark(P.cfgClean({}), {}, '2026-12-10', 'held', '2026-12-10').reason === 'nostart');
t('mark: «Поел(а)» на дне «разрешено»', (() => { const c = C(), l = {}; return P.applyMark(c, l, '2026-12-02', 'ate', '2026-12-02').ok && l['2026-12-02'] === 'ate'; })());

// --- сводка
const sA = P.statusOf(C({ start: '2026-12-08' }), {}, '2026-12-10');
t('статус: старт 8-го, сегодня 10-е — это 3-й день, цикл 2 pos=1 (день 3 → 🚫)', sA.type === 'abstain' && sA.dayNo === 3 && sA.cyc === 2 && sA.pos === 1 && sA.n === 2, JSON.stringify(sA));
t('статус: до «разрешено» 2 дня, дата верна', sA.daysToAllowed === 2 && sA.nextAllowed === '2026-12-12' && sA.left === 1);
const sB = P.statusOf(C({ start: '2026-12-09' }), {}, '2026-12-10');
t('статус: день «разрешено», следующий блок n=2', sB.type === 'allowed' && sB.nextN === 2 && sB.daysToAllowed === 0);
t('статус: старт в будущем → before', P.statusOf(C({ start: '2026-12-15' }), {}, '2026-12-10').before === true && P.statusOf(C({ start: '2026-12-15' }), {}, '2026-12-10').daysToStart === 5);
t('статус: без старта → started=false', P.statusOf(P.cfgClean({}), {}, '2026-12-10').started === false);
t('статус: pending — вчера и позавчера без отметки', JSON.stringify(P.statusOf(C(), { '2026-12-09': 'held' }, '2026-12-10').pending) === '["2026-12-08"]');
t('статус: итоги считают held/broke', (() => { const s = P.statusOf(C(), { '2026-12-01': 'held', '2026-12-03': 'broke', '2026-12-05': 'held' }, '2026-12-10'); return s.totals.held === 2 && s.totals.broke === 1 && s.totals.days === 10; })());
t('статус: привычка включается после Nmax циклов', P.statusOf(C({ nmax: 2, start: '2026-11-01' }), {}, '2026-12-10').habit === true && P.statusOf(C({ nmax: 2 }), {}, '2026-12-02').habit === false);

// --- окно календаря
const W = P.windowOf(C(), {}, '2026-12-10', 14, 6);
t('календарь: 14 дней, начинается за 6 дней до сегодня', W.length === 14 && W[0].iso === '2026-12-04' && W[6].today === true);
t('календарь: прошлое/будущее/редактируемость', W[5].future === false && W[7].future === true && W[6].editable && W[5].editable && W[4].editable && !W[3].editable && !W[7].editable);
t('календарь: дни до старта помечены', P.windowOf(C({ start: '2026-12-08' }), {}, '2026-12-10', 14, 6)[0].beforeStart === true);

// --- API в localStorage
t('start: сохраняет и не принимает будущее', S.start('2026-12-12').reason === 'future' && S.start('2026-12-08').ok && JSON.parse(store.rs_sw_cfg).start === '2026-12-08');
t('API mark → rs_sw_log', S.mark('held').ok && JSON.parse(store.rs_sw_log)['2026-12-10'] === 'held');
t('API: событие rssweet', events.includes('rssweet:mark') && events.includes('rssweet:cfg'));
t('API mark: отказ не оставляет следа', S.mark('ate').ok === false && JSON.parse(store.rs_sw_log)['2026-12-10'] === 'held');
t('API: перезапуск движка читает сохранённое', (() => { const L = load(at('2026-12-10'), { rs_sw_cfg: store.rs_sw_cfg, rs_sw_log: store.rs_sw_log }); return L.S.cfg().start === '2026-12-08' && L.S.log()['2026-12-10'] === 'held' && L.S.status().started === true; })());
t('логика полуночи: today() берёт локальную дату', (() => { const L = load(at('2026-12-10', 23)); const L2 = load(at('2026-12-11', 0)); return L.S.today() === '2026-12-10' && L2.S.today() === '2026-12-11'; })());
t('мусор в журнале отфильтрован', Object.keys(P.logClean({ '2026-12-01': 'held', x: 'held', '2026-12-02': 'zzz', '2026-12-03': 5 })).length === 1);
t('мусор в настройках не ломает', P.cfgClean('x').nmax === 14 && P.cfgClean({ start: 'zzz' }).start === null && P.cfgClean({ win: 7 }).win === 14 && P.cfgClean({ win: 28 }).win === 28);
t('reset: очищает журнал и старт', (() => { S.reset(); return S.cfg().start === null && Object.keys(S.log()).length === 0 && JSON.parse(store.rs_sw_log) && Object.keys(JSON.parse(store.rs_sw_log)).length === 0; })());
console.log('\nВсего проверок:', ok);
