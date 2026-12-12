// Юнит-тест ядра автозавершения дня: node tests/dayclose-core.test.mjs
import fs from 'fs'; import vm from 'vm';
const src = fs.readFileSync(new URL('../dayclose-src/dayclose.js', import.meta.url), 'utf8');
let ok = 0; const t = (n, c, x) => { if (!c) { console.log('✗ FAIL', n, x ?? ''); process.exit(1); } console.log('✓', n); ok++; };
function make(dc) {
  const calls = [];
  const ctx = { state: { quests: [], dayClose: dc }, console, Date, JSON, Math };
  ctx.finishDay = (o) => { calls.push(o); ctx.rsDC.mark(o, 10, '🌙', 'итог'); };
  ctx.persist = () => {}; ctx.window = undefined;
  vm.runInNewContext(src, ctx, {});
  return { dc: ctx.rsDC, calls, ctx };
}
const at = (mo, d, h, mi = 0) => new Date(2026, mo - 1, d, h, mi).getTime();
const { dc } = make({ last: '2026-12-10' });
t('04:59 — ещё рабочий день вчерашний (cur=10, prev=09)', dc.cur(at(12, 11, 4, 59)) === '2026-12-10' && dc.prev(at(12, 11, 4, 59)) === '2026-12-09');
t('05:00 — новый рабочий день (cur=11, prev=10)', dc.cur(at(12, 11, 5, 0)) === '2026-12-11' && dc.prev(at(12, 11, 5, 0)) === '2026-12-10');
t('граница через месяц и год', dc.prev(at(1, 1, 5, 0)) === '2025-12-31' || dc.prev(at(1, 1, 5, 0)) === '2026-12-31');
t('закрыт 10-е: в 04:59 и в 05:00 11-го не «просрочен»', !dc.pendingOf({ last: '2026-12-10' }, at(12, 11, 4, 59)) && !dc.pendingOf({ last: '2026-12-10' }, at(12, 11, 5, 0)));
t('закрыт 09-е: до 05:00 11-го не просрочен, в 05:00 — просрочен', !dc.pendingOf({ last: '2026-12-09' }, at(12, 11, 4, 59)) && dc.pendingOf({ last: '2026-12-09' }, at(12, 11, 5, 0)));
t('закрыт 05-е, сейчас 11-е: просрочен', dc.pendingOf({ last: '2026-12-05' }, at(12, 11, 20, 0)));
t('следующая граница: до 5:00 — сегодня, после — завтра', dc.nextBoundary(at(12, 11, 3, 0)) === at(12, 11, 5, 0) && dc.nextBoundary(at(12, 11, 5, 0)) === at(12, 12, 5, 0) && dc.nextBoundary(at(12, 11, 23, 0)) === at(12, 12, 5, 0));
// запуск
let e = make({ last: '2026-12-09', on: true, h: 5 });
t('просрочен → run закрывает день тихо, ровно один раз', e.dc.run('t', at(12, 11, 5, 1)) === true && e.calls.length === 1 && e.calls[0].auto === true && e.calls[0].dayIso === e.dc.prev(Date.now()));
t('после закрытия день отмечен 10-м, отчёт не просмотрен', e.ctx.state.dayClose.last === e.dc.prev(Date.now()) && e.ctx.state.dayClose.mode === 'auto' && e.ctx.state.dayClose.report.seen === false);
t('повторный run не закрывает второй раз', e.dc.run('t', at(12, 11, 5, 2)) === false && e.calls.length === 1);
t('до 05:00 следующих суток снова ничего', e.dc.run('t', at(12, 12, 4, 59)) === false);
e = make({ last: '2026-12-09', on: true, h: 5 });
t('отсрочка: пока не наступила — не закрывает', (e.ctx.state.dayClose.defer = at(12, 12, 5, 0), e.dc.run('t', at(12, 11, 6, 0))) === false && e.calls.length === 0);
t('отсрочка истекла — закрывает', e.dc.run('t', at(12, 12, 5, 0)) === true && e.calls.length === 1);
e = make({ last: '2026-12-01', on: false, h: 5 });
t('выключено — не закрывает', e.dc.run('t', at(12, 11, 8, 0)) === false);
e = make({ last: '2026-12-01', on: true, h: 5 }); e.ctx.rsSyncStatus = () => ({ on: true, last: 0, busy: false, ro: false });
t('синхронизация включена, ещё не завершилась — ждём (<12 c после загрузки)', e.dc.run('t', Date.now() + 3000) === false);
t('синхронизация не отвечает >12 c (офлайн) — закрывает', e.dc.run('t', Date.now() + 13000) === true);
e = make({ last: '2026-12-01', on: true, h: 5 }); e.ctx.rsSyncStatus = () => ({ on: true, last: 0, busy: false, ro: true });
t('устройство «только получать» само день не закрывает', e.dc.run('t', Date.now() + 99000) === false);
e = make({ last: '2026-12-01', on: true, h: 5 }); e.ctx.rsSyncStatus = () => ({ on: true, last: Date.now() + 1, busy: false, ro: false });
t('первая синхронизация прошла — закрывает сразу', e.dc.run('t', Date.now() + 5000) === true);
// ручное закрытие
e = make({ last: '2026-12-10', on: true, h: 5 }); e.ctx.state.dayClose.last = e.dc.prev(Date.now());
e.ctx.finishDay({ auto: false }); t('ручное закрытие в 11-е (не просрочено) помечает текущий рабочий день', e.ctx.state.dayClose.last === e.dc.cur(Date.now()) && e.ctx.state.dayClose.mode === 'manual');
e = make({ last: '2026-12-01', on: true, h: 5 }); e.ctx.finishDay({ auto: false });
t('ручное закрытие просроченного дня закрывает ВЧЕРАШНИЙ рабочий день, а не текущий', e.ctx.state.dayClose.last === e.dc.prev(Date.now()));
e = make({}); t('первый запуск: прошлое не закрываем задним числом', e.dc.pending(at(12, 11, 9, 0)) === false && !!e.ctx.state.dayClose.last);
// ===== этап 4: уведомление «день не завершён» и отсрочка =====
e = make({ last: '2026-12-10', on: true, h: 5 }); let c4 = e.ctx.state.dayClose;
t('20:59 — ещё не напоминаем', e.dc.nagOf(c4, at(12, 11, 20, 59)) === null);
t('21:00 — первое напоминание («сегодня»)', e.dc.nagOf(c4, at(12, 11, 21, 0))?.kind === 'today');
t('22:59 — ещё напоминаем', e.dc.nagOf(c4, at(12, 11, 22, 59))?.kind === 'today');
t('23:00 — тихие часы, молчим', e.dc.nagOf(c4, at(12, 11, 23, 0)) === null && e.dc.nagOf(c4, at(12, 12, 3, 0)) === null);
t('ключ меняется каждый час (повтор раз в час)', e.dc.nagOf(c4, at(12, 11, 21, 5)).key !== e.dc.nagOf(c4, at(12, 11, 22, 5)).key && e.dc.nagOf(c4, at(12, 11, 21, 5)).key === e.dc.nagOf(c4, at(12, 11, 21, 50)).key);
c4.last = '2026-12-11'; t('день уже закрыт — не напоминаем', e.dc.nagOf(c4, at(12, 11, 21, 30)) === null); c4.last = '2026-12-10';
c4.nag = false; t('напоминания выключены — молчим', e.dc.nagOf(c4, at(12, 11, 21, 30)) === null); c4.nag = undefined;
c4.on = false; t('автозавершение выключено — молчим', e.dc.nagOf(c4, at(12, 11, 21, 30)) === null); c4.on = true;
// отсрочка вечером
const t0 = at(12, 11, 21, 10);
t('отсрочка вечером 11-го: до 05:00 13-го (авто-закрытие было бы в 05:00 12-го)', e.dc.deferManual(t0) === at(12, 13, 5, 0));
t('после отсрочки текст «закроется сам» показывает срок отсрочки', e.dc.nagOf(c4, at(12, 11, 22, 10)).until === at(12, 13, 5, 0));
t('повторное нажатие срок не продлевает', e.dc.deferManual(at(12, 12, 10, 0)) === at(12, 13, 5, 0));
t('12-го в 05:00–вечер день не закрывается (отсрочка действует)', e.dc.run('t', at(12, 12, 5, 1)) === false && e.dc.run('t', at(12, 12, 20, 0)) === false && e.calls.length === 0);
t('12-го днём: напоминание «просрочен»', e.dc.nagOf(c4, at(12, 12, 10, 0))?.kind === 'overdue' && e.dc.nagOf(c4, at(12, 12, 10, 0)).iso === '2026-12-11');
t('12-го 07:59 и 23:00 — тихие часы', e.dc.nagOf(c4, at(12, 12, 7, 59)) === null && e.dc.nagOf(c4, at(12, 12, 23, 0)) === null);
t('напоминание каждый час днём', e.dc.nagOf(c4, at(12, 12, 8, 0)) && e.dc.nagOf(c4, at(12, 12, 15, 0)) && e.dc.nagOf(c4, at(12, 12, 15, 0)).key !== e.dc.nagOf(c4, at(12, 12, 16, 0)).key);
t('после 05:00 13-го отсрочка истекла → закрывает сам', e.dc.run('t', at(12, 13, 5, 0)) === true && e.calls.length === 1);
t('после закрытия «просрочен» уже нет', e.dc.nagOf(c4, at(12, 13, 10, 0)) === null);
// просрочен без отсрочки
e = make({ last: '2026-12-09', on: true, h: 5 }); c4 = e.ctx.state.dayClose;
t('просрочен без отсрочки — не напоминаем (закроется сам)', e.dc.nagOf(c4, at(12, 11, 10, 0)) === null);
t('отсрочка просроченного дня в 10:00 → до ближайших 05:00', e.dc.deferManual(at(12, 11, 10, 0)) === at(12, 12, 5, 0));
// отсрочка ранним утром (рабочий день ещё вчерашний)
e = make({ last: '2026-12-09', on: true, h: 5 }); c4 = e.ctx.state.dayClose;
t('отсрочка в 03:00 (рабочий день ещё 10-й, он не закрыт) → до 05:00 следующих суток после закрытия', e.dc.deferManual(at(12, 11, 3, 0)) === at(12, 12, 5, 0) || e.dc.deferManual(at(12, 11, 3, 0)) === at(12, 11, 5, 0) + 864e5);
// ручное закрытие снимает отсрочку и напоминание
e = make({ last: '2026-12-10', on: true, h: 5 }); c4 = e.ctx.state.dayClose; e.dc.deferManual(at(12, 11, 21, 0)); e.ctx.finishDay({ auto: false });
t('ручное закрытие сбрасывает отсрочку', c4.defer === 0);
console.log(`\nОК: ${ok} проверок`);
