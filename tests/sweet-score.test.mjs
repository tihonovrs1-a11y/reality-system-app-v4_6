// Юнит-тест наград/серий/щитов/штрафов и выплаты: node tests/sweet-score.test.mjs
import fs from 'fs'; import vm from 'vm';
const src1 = fs.readFileSync(new URL('../sweet-src/sweet.js', import.meta.url), 'utf8');
const src2 = fs.readFileSync(new URL('../sweet-src/sweet-score.js', import.meta.url), 'utf8');
let ok = 0; const t = (n, c, x) => { if (!c) { console.log('✗ FAIL', n, x === undefined ? '' : JSON.stringify(x)); process.exit(1); } console.log('✓', n); ok++; };
const at = (iso, h = 12) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), h).getTime();
function load(nowIso, init, env) {
  const store = { ...(init || {}) }, handlers = [], events = [];
  const win = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    CustomEvent: class { constructor(n, o) { this.type = n; this.detail = o && o.detail; } },
    addEventListener: (n, f) => { if (n === 'rssweet') handlers.push(f); },
    dispatchEvent: e => { events.push(e.detail && e.detail.what); handlers.slice().forEach(h => h(e)); return true; },
    setTimeout: () => 0, setInterval: () => 0 };
  win.window = win;
  const D = class extends Date { constructor(...a) { super(...(a.length ? a : [D.__now])); } static now() { return D.__now; } }; D.__now = at(nowIso);
  const ctx = { ...win, window: win, JSON, Math, Object, Array, String, Date: D, isNaN, isFinite, parseInt, parseFloat };
  vm.runInNewContext(src1, ctx); if (env) win.rsSweet._env = env; vm.runInNewContext(src2, ctx);
  return { S: win.rsSweet, store, events, D };
}
const P0 = load('2026-12-10').S._pure;
const START = '2026-10-01';
const mkCfg = (o = {}) => P0.cfgClean({ start: START, nmax: 14, ...o });
// play: проигрываем n дней подряд; по умолчанию на дне воздержания «Держусь», на дне «можно» «Не стал(а)». script[i] — перекрытие ('broke'|'skip'|'ate'…)
function play(cfg, n, script = {}) {
  const log = {};
  for (let i = 0; i < n; i++) {
    const iso = P0.addDays(cfg.start, i), d = P0.dayAt(cfg, log, iso), sv = script[i];
    if (sv === 'skip') continue;
    log[iso] = sv || (d.type === 'abstain' ? 'held' : 'none');
  }
  return log;
}
const lastIso = (cfg, n) => P0.addDays(cfg.start, n - 1);
const run = (cfg, n, script) => { const log = play(cfg, n, script); return P0.score(cfg, log, lastIso(cfg, n)); };
const dayN = (r, cfg, i) => r.days[P0.addDays(cfg.start, i)];

// --- базовые начисления
t('нет старта — пусто', P0.score(P0.cfgClean({}), {}, '2026-12-10').streak === 0 && Object.keys(P0.score(P0.cfgClean({}), {}, '2026-12-10').days).length === 0);
t('старт в будущем — пусто', Object.keys(P0.score(mkCfg({ start: '2026-12-15' }), {}, '2026-12-10').days).length === 0);
const c1 = mkCfg(), r4 = run(c1, 4);
t('день 1 «Держусь»: +10 XP, серия 1', dayN(r4, c1, 0).xp === 10 && dayN(r4, c1, 0).tag === 'held');
t('день «можно» + «Не стал(а)»: +5 XP, серию не трогает', dayN(r4, c1, 1).xp === 5 && dayN(r4, c1, 1).tag === 'none');
t('XP растёт с серией: 10, 12, 14', dayN(r4, c1, 0).xp === 10 && dayN(r4, c1, 2).xp === 12 && dayN(r4, c1, 3).xp === 14, [0, 2, 3].map(i => dayN(r4, c1, i).xp));
t('серия после 4 дней = 3', r4.streak === 3 && r4.best === 3);
t('веха 3: +1 сундук ровно один раз', dayN(r4, c1, 3).chests === 1 && r4.totals.chests === 1);
t('потолок XP: cap 14 → не выше 14', Object.values(run(mkCfg({ sc: { xpCap: 14 } }), 14).days).every(d => d.xp <= 14));
t('XP по умолчанию не выше 40', Math.max(...Object.values(run(c1, 120).days).map(d => d.xp)) <= 40);
t('«Поел(а)» на дне «можно» нейтрально', (() => { const l = play(c1, 2, { 1: 'ate' }); const r = P0.score(c1, l, lastIso(c1, 2)); return !r.days[P0.addDays(START, 1)] || r.days[P0.addDays(START, 1)].xp === 0; })());
t('неотмеченный день воздержания не ломает и не растит серию', (() => { const r = run(c1, 4, { 2: 'skip' }); return r.streak === 2 && r.breaks === 0 && !dayN(r, c1, 2); })());

// --- щиты и вехи
const r30 = run(c1, 40);
const shieldDay = Object.entries(r30.days).find(([, d]) => d.tag === 'shield');
t('на 7-й день серии выдан щит и щит приложения', !!shieldDay && shieldDay[1].cheat === 1 && r30.streak >= 7);
t('веха 7 — сундук на том же дне', shieldDay[1].chests === 1);
t('щит чит-дня приложения можно отключить', Object.values(run(mkCfg({ appShield: false }), 40).days).every(d => !d.cheat));
t('свой запас щитов не выше shieldMax', run(c1, 120).shields <= 2 && run(mkCfg({ sc: { shieldMax: 1 } }), 120).shields <= 1);
t('каждая веха выдаётся один раз (3,7,14,30 ⇒ 4 сундука к 30-й серии)', (() => { const r = run(mkCfg({ nmax: 3 }), 90); return r.totals.chests === Object.keys(r.reached).length && r.totals.chests >= 4; })());
t('nextShieldIn и nextMile считаются', run(c1, 4).nextShieldIn === 7 - 3 && run(c1, 4).nextMile === 7);

// --- срывы
const sbDay = i => { const log = play(c1, 40); return { log, iso: P0.addDays(START, i) }; };
// срыв без щита: серия < 7
const rb = run(c1, 8, { 5: 'broke' });
t('срыв без щита: серия 0, золото −20', dayN(rb, c1, 5).gold === -20 && dayN(rb, c1, 5).tag === 'broke' && rb.streak <= 2);
t('лучшая серия сохраняется после срыва', rb.best === 3 || rb.best >= 3);
t('срыв не отнимает XP', Object.values(rb.days).every(d => d.xp >= 0));
// срыв при щите
const scriptShield = (() => { const l = play(c1, 40); let n = 0, idx = -1; for (let i = 0; i < 40; i++) { const iso = P0.addDays(START, i); } return null; })();
const rsh = (() => { // найдём индекс дня-щита и сорвёмся на следующем дне воздержания
  const log = play(c1, 40), cfg = c1; const r = P0.score(cfg, log, lastIso(cfg, 40));
  const si = P0.diffDays(START, shieldDay[0]); let bi = -1;
  for (let i = si + 1; i < 40; i++) { if (P0.dayAt(cfg, log, P0.addDays(START, i)).type === 'abstain') { bi = i; break; } }
  const s = run(cfg, bi + 1, { [bi]: 'broke' }); return { s, bi, si };
})();
t('срыв при щите: щит тратится, серия цела, золото не трогаем', dayN(rsh.s, c1, rsh.bi).tag === 'saved' && dayN(rsh.s, c1, rsh.bi).gold === 0 && rsh.s.streak >= 7 && rsh.s.shields === 0 && rsh.s.saved === 1);
t('goldPen настраивается', dayN(run(mkCfg({ sc: { goldPen: 55 } }), 8, { 5: 'broke' }), c1, 5).gold === -55);

// --- заморозка
const rf = run(c1, 10, { 5: 'broke', 6: 'broke' });
t('два срыва за 7 дней → заморозка на 3 дня', rf.frozenNow === true && rf.freezeUntil === P0.addDays(START, 9));
t('в заморозку «Держусь» растит серию, но XP 0', (() => { const d = dayN(rf, c1, 8); return d && d.tag === 'frozen' && d.xp === 0 && rf.streak >= 2; })());
t('после заморозки награды возвращаются', (() => { const r = run(c1, 20, { 5: 'broke', 6: 'broke' }); const d = Object.entries(r.days).filter(([iso, d]) => P0.diffDays(START, iso) > 9 && d.xp > 0); return d.length > 0 && r.frozenNow === false; })());
t('в заморозку щиты и вехи не выдаются', (() => { const r = run(c1, 12, { 5: 'broke', 6: 'broke' }); return Object.entries(r.days).filter(([iso]) => P0.diffDays(START, iso) > 6 && P0.diffDays(START, iso) <= 9).every(([, d]) => !d.chests && !d.cheat); })());
t('три срыва за 14 дней тоже замораживают (окно 7 дней отключено)', (() => { const sb = { 5: 'broke', 6: 'broke', 7: 'broke' }; const on = run(mkCfg({ sc: { w1: 2, n1: 10 } }), 9, sb), off = run(mkCfg({ sc: { w1: 2, n1: 10, n2: 20 } }), 9, sb); return on.breaks === 3 && on.frozenNow === true && off.breaks === 3 && off.frozenNow === false; })());
t('freezeDays=0 отключает заморозку', run(mkCfg({ sc: { freezeDays: 0 } }), 12, { 5: 'broke', 6: 'broke' }).frozenNow === false);
t('один срыв сам по себе не замораживает', run(c1, 12, { 5: 'broke' }).frozenNow === false);
t('срывы, спасённые щитом, тоже считаются в окне', (() => { const cfg = mkCfg({ sc: { n1: 2 } }); const log = play(cfg, 40); const si = P0.diffDays(START, shieldDay[0]); let b = []; for (let i = si + 1; i < 40 && b.length < 2; i++) if (P0.dayAt(cfg, log, P0.addDays(START, i)).type === 'abstain') b.push(i); const r = run(cfg, b[1] + 1, { [b[0]]: 'broke', [b[1]]: 'broke' }); return r.saved === 1 && r.frozenNow === true; })());

// --- настройки
t('scClean: мусор → дефолты, границы режутся', (() => { const s = P0.scClean({ xpBase: 'x', xpCap: 99999, freezeDays: -5, goldPen: null }); return s.xpBase === 10 && s.xpCap === 500 && s.freezeDays === 0 && s.goldPen === 20 && s.w1 === 7; })());
t('cfgClean хранит sc, link, appShield', (() => { const c = P0.cfgClean({ link: false, appShield: false, sc: { xpBase: 20 } }); return c.link === false && c.appShield === false && c.sc.xpBase === 20; })());
t('cfgClean по умолчанию: link и appShield включены', (() => { const c = P0.cfgClean({}); return c.link === true && c.appShield === true && c.sc.xpCap === 40; })());

// --- разница выплат
t('diffAwards: новое/изменённое/удалённое', (() => { const d = P0.diffAwards({ a: { xp: 10, gold: 0, chests: 0, cheat: 0 }, b: { xp: 5, gold: 0, chests: 0, cheat: 0 } }, { b: { xp: 8, gold: 0, chests: 0, cheat: 0 }, c: { xp: 3, gold: -20, chests: 0, cheat: 0 } });
  return d.length === 3 && d[0].iso === 'a' && d[0].xp === 10 && d[1].xp === -3 && d[2].xp === -3 && d[2].gold === 20; })());
t('diffAwards: совпадающие журналы → пусто', P0.diffAwards({ a: { xp: 1 } }, { a: { xp: 1 } }).length === 0);

// --- выплата в «приложение»
const fakeEnv = () => { const calls = []; const state = { totalXp: 0, gold: 0, chests: 0, cheatDays: 0, streak: 5, swAward: undefined }; let saved = 0, lvlCalls = 0;
  return { state, calls, get saved() { return saved; }, get lvlCalls() { return lvlCalls; }, applyDelta: (a, s, xp) => { calls.push([a, s, xp]); state.totalXp = Math.max(0, state.totalXp + xp); state.gold += xp; }, getLevel: () => 1, checkLevelUp: () => { lvlCalls++; }, save: () => { saved++; }, refresh: () => {} }; };
const T = '2026-10-04';
const cfgJs = JSON.stringify(P0.cfgClean({ start: START, nmax: 14 }));
const logA = play(P0.cfgClean({ start: START }), 4);
{
  const env = fakeEnv();
  const { S } = load(T, { rs_sw_cfg: cfgJs, rs_sw_log: JSON.stringify(logA) }, env);
  const r = S.pay();
  t('при загрузке автовыплата платит XP (10+5+12+14) через applyDelta(STR,Воздержание), повторный pay() — ничего', r.ok && r.paid === 0 && env.state.totalXp === 41 && env.calls.every(c => c[0] === 'STR' && c[1] === 'Воздержание'), { r, tx: env.state.totalXp });
  t('pay: журнал выплат лежит в state.swAward', Object.keys(env.state.swAward).length === 4 && env.state.swAward['2026-10-04'].xp === 14);
  t('pay: веха 3 → сундук', env.state.chests === 1);
  t('pay: идемпотентно, повтор ничего не платит', (() => { const n = env.calls.length, x = env.state.totalXp; const r2 = S.pay(); return r2.paid === 0 && env.calls.length === n && env.state.totalXp === x; })());
  t('pay: сохранение и проверка уровня вызываются', env.saved >= 1 && env.lvlCalls >= 1);
  t('pay: серия приложения не тронута', env.state.streak === 5);
  // правка задним числом: вчерашний «Держусь» → «Сорвался»
  const x0 = env.state.totalXp, g0 = env.state.gold;
  const m = S.mark('broke', '2026-10-03');
  t('правка: отметка принята', m.ok === true, m);
  t('правка: XP за тот день откатан, золото −20 учтено, нет повторных выплат', env.state.totalXp < x0 && env.state.gold < g0 && S.pay().paid === 0, { x0, tx: env.state.totalXp });
  t('правка: журнал выплат обновился (штраф записан)', env.state.swAward['2026-10-03'].gold === -20);
  S.mark('held', '2026-10-03');
  t('возврат отметки: награды вернулись', env.state.swAward['2026-10-03'].xp > 0 && !('gold' in env.state.swAward['2026-10-03']) === false && env.state.swAward['2026-10-03'].gold === 0);
}
{
  const env = fakeEnv(); const { S, events } = load(T, { rs_sw_cfg: JSON.stringify(P0.cfgClean({ start: START, link: false })), rs_sw_log: JSON.stringify(logA) }, env);
  t('link=false: выплат нет', S.pay().reason === 'off' && env.state.totalXp === 0);
  S.setCfg({ link: true });
  t('включение link: автовыплата догоняет по событию', env.state.totalXp === 41, env.state.totalXp);
  S.setCfg({ link: false });
  t('повторное выключение: ранее выплаченное не отбирается', env.state.totalXp === 41 && S.pay().reason === 'off');
}
{
  const env = fakeEnv(); const { S } = load(T, { rs_sw_cfg: cfgJs, rs_sw_log: JSON.stringify(logA) }, env);
  S.pay(); const xp = env.state.totalXp;
  S.reset();
  t('сброс трекера: журнал выплат стёрт, награды остались', env.state.totalXp === xp && Object.keys(env.state.swAward).length === 0);
  S.start(START);
  t('после сброса новый старт с пустым журналом не платит заново за пустое', S.pay().paid === 0 && env.state.totalXp === xp);
}
{
  const env = fakeEnv(); env.state.gold = 5; env.state.cheatDays = 2;
  const cfg = P0.cfgClean({ start: START }); const log = play(cfg, 12, { 5: 'broke' });
  const { S } = load(lastIso(cfg, 12), { rs_sw_cfg: JSON.stringify(cfg), rs_sw_log: JSON.stringify(log) }, env);
  S.pay();
  t('золото не уходит ниже нуля', env.state.gold >= 0);
}
{
  const env = fakeEnv(); env.state.cheatDays = 2;
  const cfg = P0.cfgClean({ start: START, nmax: 14 }); const log = play(cfg, 40);
  const { S } = load(lastIso(cfg, 40), { rs_sw_cfg: JSON.stringify(cfg), rs_sw_log: JSON.stringify(log) }, env);
  S.pay();
  t('щит чит-дня не копится выше 2', env.state.cheatDays === 2);
}
{
  const { S } = load(T, { rs_sw_cfg: cfgJs, rs_sw_log: JSON.stringify(logA) });
  t('pay без среды приложения: noenv, без ошибок', S.pay().reason === 'noenv');
  t('S.score() доступен без среды', S.score().streak === 3);
}
{
  const env = fakeEnv(); const { S } = load(T, { rs_sw_cfg: cfgJs, rs_sw_log: '{}' }, env);
  S.mark('held', '2026-10-04');
  t('автовыплата по событию отметки (без явного pay)', env.state.totalXp > 0, env.state.totalXp);
}
t('paidTotals считает по журналу', (() => { const env = fakeEnv(); const { S } = load(T, { rs_sw_cfg: cfgJs, rs_sw_log: JSON.stringify(logA) }, env); S.pay(); const p = S.paidTotals(); return p.xp === 41 && p.chests === 1; })());
console.log('\nВсего проверок:', ok);
