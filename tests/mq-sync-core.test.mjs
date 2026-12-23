// Юнит-тест слияния квеста между устройствами: node tests/mq-sync-core.test.mjs
import fs from 'fs'; import vm from 'vm';
const src = fs.readFileSync(new URL('../quest-src/quest.js', import.meta.url), 'utf8');
let ok = 0; const t = (n, c, x) => { if (!c) { console.log('✗ FAIL', n, x ?? ''); process.exit(1); } console.log('✓', n); ok++; };
let NOW = 0; const RD = Date;
class D extends RD { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } }
const at = (y, mo, d, h, mi = 0, s = 0) => (NOW = new RD(y, mo - 1, d, h, mi, s).getTime());
function dev() { // отдельное «устройство» со своим localStorage
  const store = {};
  const win = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, rsProfile: { isMain: true }, Date: D };
  win.window = win; vm.runInNewContext(src, { ...win, window: win, Date: D, JSON, Math, Object, Array, String }, {});
  return win.rsMQ;
}
// двусторонний обмен: как два последовательных цикла sync()
const exch = (A, B) => { const r1 = B.syncMerge(A.syncPack()); const r2 = A.syncMerge(B.syncPack()); return [r1, r2]; };
const same = (A, B) => JSON.stringify(A.syncPack().day) === JSON.stringify(B.syncPack().day) && JSON.stringify(A.syncPack().cfg) === JSON.stringify(B.syncPack().cfg);
const m = 60000;
at(2026, 12, 12, 9, 0);
let A = dev(), B = dev();
A.tick(); B.tick();
t('оба устройства создали одинаковый квест 9:00 (u=0)', A.status().total === 3 && B.status().total === 3);
// --- запуск на телефоне виден на ПК
at(2026, 12, 12, 9, 1); A.start(0);
let [r1] = exch(A, B);
t('запуск пункта на A → на B идёт тот же таймер', r1.changed && B.status().idx === 0 && B.status().items[0].t1 === A.status().items[0].t1);
t('устройства сошлись', same(A, B));
// --- пауза на B → на A пауза
at(2026, 12, 12, 9, 5); B.pause(); exch(B, A);
t('пауза на B → на A пауза с тем же остатком', A.status().paused === true && A.status().items[0].left === B.status().items[0].left);
// --- продолжить на A
at(2026, 12, 12, 9, 7); A.resume(); exch(A, B);
t('продолжение на A → на B идёт', B.status().idx === 0 && !B.status().paused && B.status().items[0].t1 === A.status().items[0].t1);
// --- идемпотентность
[r1] = exch(A, B); t('повторный обмен ничего не меняет (changed=false, push=false)', !r1.changed && !r1.push);
// --- конец таймера
at(2026, 12, 12, 9, 30); A.tick(); B.tick(); exch(A, B);
t('пункт завершён → done на обоих', A.status().done === 1 && B.status().done === 1);
// --- done необратим: «старое» устройство со стейлым run не откатывает
{
  const C = dev(), E2 = dev(); at(2026, 12, 12, 9, 0); C.tick(); E2.tick(); at(2026, 12, 12, 9, 1); C.start(0); exch(C, E2);
  at(2026, 12, 12, 9, 10); E2.pause(); /* E2 ставит паузу позже */ at(2026, 12, 12, 9, 16); C.tick(); /* C: время вышло → done */
  exch(E2, C);
  t('done необратим: пауза на стейл-устройстве не отменяет завершение', C.status().items[0].st === 'done' && E2.status().items[0].st === 'done');
}
// --- конфликт: два пункта запущены одновременно → остаётся запущенный раньше
{
  const P = dev(), Q = dev(); at(2026, 12, 12, 9, 0); P.tick(); Q.tick(); at(2026, 12, 12, 9, 1); P.start(0); at(2026, 12, 12, 9, 2); Q.start(0);
  exch(P, Q);
  t('одновременный запуск: остаётся тот, что стартовал раньше (A, 9:01)', P.status().items[0].t0 === new RD(2026, 11, 12, 9, 1).getTime() && Q.status().items[0].t0 === P.status().items[0].t0);
  t('после конфликта устройства сходятся', same(P, Q));
}
// --- разные пункты: A запустил 1-й, B (на стейле) запустил 2-й? (не бывает по порядку, но слияние должно оставить один активный)
{
  const P = dev(), Q = dev(); at(2026, 12, 12, 9, 0); P.tick(); Q.tick(); at(2026, 12, 12, 9, 1); P.start(0); at(2026, 12, 12, 9, 16); P.tick(); exch(P, Q);
  at(2026, 12, 12, 9, 17); Q.start(1); at(2026, 12, 12, 9, 18); P.start(1); exch(P, Q);
  const act = i => i.items.filter(x => x.st === 'run').length;
  t('после слияния идёт ровно один пункт', act(P.status()) === 1 && act(Q.status()) === 1 && same(P, Q));
}
// --- свежесозданный idle-пункт (u=0) не затирает идущий таймер
{
  const P = dev(), Q = dev(); at(2026, 12, 12, 9, 0); P.tick(); at(2026, 12, 12, 9, 1); P.start(0); at(2026, 12, 12, 9, 10); Q.tick(); /* Q проснулся позже и создал день заново */
  exch(Q, P);
  t('устройство, создавшее день позже, не сбрасывает чужой запущенный таймер', P.status().idx === 0 && Q.status().idx === 0);
}
// --- следующий день: долга нет, побеждает новая дата
{
  const P = dev(), Q = dev(); at(2026, 12, 11, 9, 0); P.tick(); at(2026, 12, 11, 9, 1); P.start(0); exch(P, Q);
  at(2026, 12, 12, 9, 5); Q.tick(); /* Q: вчерашний квест не пройден — он сгорел, создан квест 12-го */
  t('на Q квест 12-го, вчерашний не переносится', Q.status().iso === '2026-12-12' && Q.status().late === false && Q.status().done === 0);
  const R = dev(); R.tick(); /* новое устройство без данных создаёт квест 12-го */
  R.syncMerge(P.syncPack());
  t('старое устройство с квестом 11-го не затягивает долг на новое', R.status().iso === '2026-12-12');
  exch(P, Q); t('после обмена P тоже на квесте 12-го', P.status().iso === '2026-12-12');
}
// --- пройденный вчера + новый сегодня: побеждает новый
{
  const P = dev(), Q = dev(); at(2026, 12, 11, 9, 0); P.tick(); Q.tick();
  for (let i = 0; i < 3; i++) { at(2026, 12, 11, 9, 1 + i * 16); P.start(i); at(2026, 12, 11, 9, 16 + i * 16); P.tick(); }
  exch(P, Q); t('вчерашний квест пройден на обоих', P.status().complete && Q.status().complete);
  at(2026, 12, 12, 9, 0); P.tick(); t('P создал квест 12-го', P.status().iso === '2026-12-12'); at(2026, 12, 12, 9, 1); P.start(0); exch(P, Q);
  t('Q получил квест 12-го с идущим таймером', Q.status().iso === '2026-12-12' && Q.status().idx === 0);
}
// --- настройки
{
  const P = dev(), Q = dev(); at(2026, 12, 12, 8, 0);
  P.cfg(); Q.cfg();
  at(2026, 12, 12, 8, 10); P.setCfg({ hour: 7, items: [{ title: 'Зарядка', min: 10 }, { title: 'Чтение', min: 20 }] });
  exch(P, Q);
  t('настройки (час и пункты) приехали на второе устройство', Q.cfg().hour === 7 && Q.cfg().items.length === 2 && Q.cfg().items[0].title === 'Зарядка');
  at(2026, 12, 12, 8, 20); Q.setCfg({ on: false }); exch(Q, P);
  t('более поздняя правка (выключение) побеждает', P.cfg().on === false && Q.cfg().on === false && P.cfg().hour === 7);
  const N = dev(); N.cfg(); N.syncMerge(P.syncPack());
  t('новое устройство с настройками по умолчанию не затирает сохранённые', N.cfg().hour === 7 && N.cfg().items.length === 2);
  const Z = dev(); Z.syncMerge(null);
  t('пустое облако: ничего не ломается, push=true', Z.syncMerge(null).push === true);
}
// --- состав пунктов дня: удалённый пункт не воскресает
{
  const P = dev(), Q = dev(); at(2026, 12, 12, 9, 0); P.tick(); Q.tick(); exch(P, Q);
  at(2026, 12, 12, 9, 2); const items = P.cfg().items.slice(0, 2); P.setCfg({ items }); exch(P, Q);
  t('удалённый (неначатый) пункт не возвращается со второго устройства', P.status().total === 2 && Q.status().total === 2 && same(P, Q));
}
// --- мусор из облака
{
  const P = dev(); at(2026, 12, 12, 9, 0); P.tick();
  const bad = [null, {}, { v: 2 }, { v: 1, day: { iso: 5 } }, { v: 1, cfg: 'x', day: { iso: '2026-12-12', items: [null, { id: '!!' }] } }];
  let fine = true; bad.forEach(b => { try { P.syncMerge(b); } catch (e) { fine = false; } });
  t('мусор в облачном файле не ломает слияние', fine && P.status().total === 3);
}
console.log(`\nОК: ${ok} проверок`);
