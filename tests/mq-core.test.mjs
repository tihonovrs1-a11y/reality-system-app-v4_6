// Юнит-тест ядра утреннего квеста: node tests/mq-core.test.mjs
import fs from 'fs'; import vm from 'vm';
const src = fs.readFileSync(new URL('../quest-src/quest.js', import.meta.url), 'utf8');
let ok = 0; const t = (n, c, x) => { if (!c) { console.log('✗ FAIL', n, x ?? ''); process.exit(1); } console.log('✓', n); ok++; };
function make(isMain = true) {
  const store = {}; let NOW = 0;
  const RD = Date;
  class D extends RD { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } }
  const win = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, rsProfile: { isMain }, Date: D };
  win.window = win;
  vm.runInNewContext(src, { ...win, window: win, Date: D, JSON, Math, Object, Array, String }, {});
  return { mq: win.rsMQ, store, at: (y, mo, d, h, mi = 0) => { NOW = new RD(y, mo - 1, d, h, mi).getTime(); return NOW; }, get now() { return NOW; } };
}
let e = make(); const { mq } = e; const m = 60000;
e.at(2026, 12, 10, 8, 30);
t('до 9:00 квеста нет и интерфейс не закрыт', mq.required() === false && mq.status().has === false);
t('по умолчанию 3 пункта по 15 минут', mq.cfg().items.length === 3 && mq.cfg().items.every(x => x.min === 15));
e.at(2026, 12, 10, 9, 0);
t('в 9:00 квест создан сам и обязателен', mq.required() === true && mq.status().total === 3);
t('нельзя запустить 2-й пункт раньше 1-го', mq.start(1).ok === false);
t('запуск 1-го пункта', mq.start(0).ok === true && mq.status().idx === 0);
t('пока идёт таймер, второй запустить нельзя', mq.start(1).ok === false && mq.start().why === 'busy');
let t0 = e.now; e.at(2026, 12, 10, 9, 14); t('через 14 минут пункт ещё не засчитан', mq.status().done === 0 && mq.status().left > 0);
e.at(2026, 12, 10, 9, 15); t('через 15 минут пункт засчитан', mq.status().done === 1 && mq.status().next === 1);
t('2-й и 3-й пункт по очереди', mq.start(1).ok && (e.at(2026, 12, 10, 9, 31), mq.status().done === 2) && mq.start().ok);
t('квест ещё не пройден', mq.required() === true);
e.at(2026, 12, 10, 9, 47); t('после 3-го пункта квест пройден, интерфейс открыт', mq.required() === false && mq.status().complete === true);
e.at(2026, 12, 10, 23, 0); t('до конца суток остаётся пройденным (не нужно «Завершить день»)', mq.required() === false);
e.at(2026, 12, 11, 7, 0); t('ночью/утром до 9:00 нового дня блокировки нет', mq.required() === false);
e.at(2026, 12, 11, 9, 0); t('в 9:00 следующего дня снова новый квест, хотя «день» не завершали', mq.required() === true && mq.status().done === 0);
// закрыли вкладку во время таймера и вернулись позже
mq.start(0); e.at(2026, 12, 11, 12, 0); t('таймер дошёл, пока вкладка была закрыта → пункт засчитан при открытии', mq.status().done === 1);
// приложение открыто впервые уже после 9:00
let e2 = make(); e2.at(2026, 12, 12, 15, 40); t('первое открытие в 15:40 → квест сразу обязателен', e2.mq.required() === true);
// редактирование
let e3 = make(); e3.at(2026, 12, 13, 9, 5);
e3.mq.setCfg({ items: [{ title: 'Зарядка', min: 10 }, { title: 'Дневник', min: 5 }] });
t('редактирование пунктов до запуска меняет квест дня', e3.mq.status().items.map(x => x.title).join() === 'Зарядка,Дневник');
t('минуты пункта сохраняются', e3.mq.status().items[0].min === 10);
e3.mq.start(0); e3.mq.setCfg({ items: [{ title: 'Зарядка', min: 10 }, { title: 'Дневник', min: 5 }, { title: 'Йога', min: 20 }] });
t('правка списка не сбрасывает пункт в работе', e3.mq.status().items[0].st === 'run' && e3.mq.status().total === 3);
// другой аккаунт
let e4 = make(false); e4.at(2026, 12, 13, 10, 0);
t('другой профиль: список пуст, квеста и блокировки нет', e4.mq.cfg().items.length === 0 && e4.mq.required() === false);
e4.mq.setCfg({ items: [{ title: 'Прогулка', min: 20 }] });
t('другой профиль: свои пункты → свой квест', e4.mq.required() === true && e4.mq.status().items[0].title === 'Прогулка');
// выключение и час
let e5 = make(); e5.at(2026, 12, 14, 9, 0); e5.mq.setCfg({ on: false }); t('можно выключить квест', e5.mq.required() === false);
let e6 = make(); e6.mq.setCfg({ hour: 7 }); e6.at(2026, 12, 14, 7, 30); t('час появления настраивается', e6.mq.required() === true);
// ---- пауза (этап 2)
let e7 = make(); e7.at(2026, 12, 15, 9, 0); e7.mq.start(0);
e7.at(2026, 12, 15, 9, 6); t('пауза на 6-й минуте', e7.mq.pause().ok && e7.mq.status().paused === true);
t('на паузе осталось 9 минут', e7.mq.status().left === 9 * m);
e7.at(2026, 12, 15, 11, 0); t('пауза не идёт и не засчитывается, сколько бы ни прошло', e7.mq.status().done === 0 && e7.mq.status().left === 9 * m && e7.mq.required());
t('на паузе нельзя запустить следующий пункт', e7.mq.start(1).ok === false && e7.mq.start().why === 'busy');
t('продолжить с паузы', e7.mq.resume().ok && e7.mq.status().paused === false);
e7.at(2026, 12, 15, 11, 8); t('через 8 минут после продолжения ещё не готово', e7.mq.status().done === 0);
e7.at(2026, 12, 15, 11, 9); t('через 9 минут после продолжения засчитано', e7.mq.status().done === 1);
t('следующий пункт сам НЕ стартует — ждёт нажатия', e7.mq.status().idx === -1 && e7.mq.status().next === 1);
e7.at(2026, 12, 15, 13, 0); t('и через несколько часов не стартует сам', e7.mq.status().idx === -1 && e7.mq.status().done === 1);
t('пауза без идущего таймера отклоняется', e7.mq.pause().ok === false && e7.mq.resume().ok === false);
// правка после прохождения не включает блокировку снова
let e8 = make(); e8.at(2026, 12, 16, 9, 0); e8.mq.start(0); e8.at(2026, 12, 16, 9, 15); e8.mq.start(1); e8.at(2026, 12, 16, 9, 30); e8.mq.start(2); e8.at(2026, 12, 16, 9, 45);
t('квест пройден', e8.mq.required() === false);
e8.mq.setCfg({ items: [{ title: 'Новый', min: 30 }] }); t('правка после прохождения не блокирует сегодня', e8.mq.required() === false);
e8.at(2026, 12, 17, 9, 0); t('а завтра действует новый список', e8.mq.required() === true && e8.mq.status().items[0].title === 'Новый');
// ---- v9.9.52: квест только за сегодня, без «задним числом»: непройденный вчерашний сгорает
let e9 = make(); e9.at(2026, 12, 18, 9, 0); e9.mq.start(0); e9.at(2026, 12, 18, 9, 15);
t('день 18: пройден 1 пункт из 3', e9.mq.status().done === 1 && e9.mq.required());
e9.at(2026, 12, 19, 7, 0); t('наутро до часа вчерашний непройденный квест НЕ обязателен и не показывается', e9.mq.required() === false && e9.mq.status().has === false && e9.mq.status().late === false);
t('объяснение: новый квест появится в 09:00, долга нет', e9.mq.why().code === 'before');
e9.at(2026, 12, 19, 9, 0); t('в 9:00 создаётся НОВЫЙ квест на 19-е, вчерашний прогресс не переносится', e9.mq.status().iso === '2026-12-19' && e9.mq.status().done === 0 && e9.mq.status().total === 3);
e9.at(2026, 12, 20, 12, 0); t('через день снова только сегодняшний квест, долг не копится', e9.mq.status().iso === '2026-12-20' && e9.mq.status().done === 0 && e9.mq.status().late === false);
e9.mq.start(0); e9.at(2026, 12, 20, 12, 15); e9.mq.start(1); e9.at(2026, 12, 20, 12, 30); e9.mq.start(2); e9.at(2026, 12, 20, 12, 45);
t('сегодняшний квест проходится и открывает интерфейс', e9.mq.required() === false && e9.mq.status().complete === true && e9.mq.why().code === 'done');
e9.at(2026, 12, 21, 9, 0); t('а на следующий день квест снова приходит в 9:00', e9.mq.required() === true && e9.mq.status().iso === '2026-12-21' && e9.mq.status().done === 0);
// таймер, идущий через полночь, прошлым днём не засчитывается
let e10 = make(); e10.at(2026, 12, 22, 23, 55); e10.mq.setCfg({ hour: 23 }); e10.mq.status(); e10.mq.start(0);
e10.at(2026, 12, 23, 0, 10); t('после полуночи вчерашний квест не засчитывается и не блокирует', e10.mq.status().has === false && e10.mq.required() === false);
e10.at(2026, 12, 23, 23, 0); t('в час нового дня создаётся чистый квест на сегодня', e10.mq.status().iso === '2026-12-23' && e10.mq.status().done === 0);
// непройденный квест не переходит на следующий день
let e11 = make(); e11.at(2026, 12, 24, 9, 0); e11.mq.start(0); e11.at(2026, 12, 24, 9, 15); e11.mq.start(1); e11.at(2026, 12, 24, 9, 30);
e11.at(2026, 12, 25, 7, 0); t('до часа нового дня блокировки нет', e11.mq.required() === false);
e11.at(2026, 12, 25, 9, 0); t('в 9:00 приходит квест нового дня с нуля', e11.mq.required() === true && e11.mq.status().iso === '2026-12-25' && e11.mq.status().done === 0);
// страховка: пустой список у владельца, который ни разу его не сохранял
let e12 = make(); e12.at(2026, 12, 26, 9, 0); e12.store.rs_mq_cfg = JSON.stringify({ v: 1, on: true, hour: 9, items: [] });
t('пустой список у владельца без своих правок → набор по умолчанию', e12.mq.required() === true && e12.mq.status().total === 3);
let e13 = make(); e13.at(2026, 12, 26, 9, 0); e13.mq.setCfg({ items: [] }); t('осознанно очищенный список остаётся пустым (квеста нет)', e13.mq.required() === false && e13.mq.why().code === 'noitems');
let e14 = make(); e14.at(2026, 12, 26, 8, 0); t('до часа: объяснение «раньше 09:00»', e14.mq.why().code === 'before');
e14.mq.setCfg({ on: false }); t('выключен: объяснение «выключен»', e14.mq.why().code === 'off');
console.log(`\nОК: ${ok} проверок`);
