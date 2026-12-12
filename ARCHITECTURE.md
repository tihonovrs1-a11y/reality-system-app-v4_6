# Компас жизни и трек подходов — архитектура (Компас: этап 9; трек подходов: v88)

Основа: Reality System (один index.html, сборка core-src/build.py), SW v8.9. Компас лежит в `compass/`, без библиотек и сети.

## 1. Принцип
Данные Компаса — в `state.compass` основного приложения (ключ `reality_system_3_9_state`). Поэтому они сами попадают в Gist-синхронизацию, историю версий и экспорт. Компас открывается слоем (iframe) поверх главной и работает с живым `parent.state` через мост `window.rsCompass` (`state()`, `persist()`). Запасной режим (прямое открытие `compass/index.html`): чтение снимка из localStorage, запись в `rs_compass_inbox`, слияние при следующем открытии внутри Reality System (записи по `id` и `u`, разделы по `_u`).

## 2. Файлы `compass/`
| Файл | Роль |
|---|---|
| `index.html` | оболочка, порядок загрузки скриптов |
| `compass.css` | стили, тема из CSS-переменных основного приложения |
| `data.js` | `CompassData`: режимы, схема, слияние, чтение основного приложения (`D.main`), запись, счётчик правок `D.rev` |
| `app.js` | навигация, роутинг по `#hash`, `Compass.register/go/refresh` |
| `match.js` | поиск «похожих ситуаций» (грузится и в основном приложении, бейдж «🧱») |
| `ptg.js` | события людей для Telegram (грузится и в основном приложении) |
| `insights.js` | перекрёстные выводы «Обзора», здоровье данных, проверка связей, отчёт |
| `dashboard.js` | «Обзор»: живые данные, баннеры, выводы, настройки, диагностика |
| `m-constitution.js` `m-decisions.js` `m-lessons.js` `m-price.js` `m-people.js` `m-recap.js` | шесть модулей |

Порядок загрузки: data → match → ptg → app → insights → dashboard → модули. Модули независимы и общаются через API: `CompassConstitution`, `CompassDecisions`, `CompassLessons`, `CompassPrice`, `CompassPeople`, `CompassPeopleTg`, `CompassRecap`, `CompassMatch`, `CompassInsights`.

## 3. Схема `state.compass` (v1)
```
compass: { v:1,
  settings:{_u,hourRate,currency,setMinutes,tgReminders},
  constitution:{_u,principles[],redlines[],rules[],bestSelf[],reviewedAt,nextReview,reviewDays,history[≤24]},
  decisions:[{id,created,u,title,area,options[],chosen,forecast,confidence,worries,premortem,tenTen,reviewOn,outcome{at,result,note},lessonId?,deleted?}],
  lessons:[{id,created,u,mistake,rule,situation?,keywords[],tags[],source{type,id},shown,helped,lastShown,ruleId?,deleted?}],
  spends:[{id,date,u,title,amount,category,impulse,decision,waitUntil,rate,setMin,brk,decisionId?,lessonId?,deleted?}],
  people:[{id,u,name,relation,birthday,lastContact,cadenceDays,likes[],notes[],talks[{date,text}],tgRemind,snoozeUntil,deleted?}],
  recap:{generated:{'ГГГГ-ММ'|'ГГГГ':{u,kind,best,change,data}}} }
```
Разделы с `_u` (`settings`, `constitution`) сливаются целиком, коллекции — по `id` и `u`. Удаление коллекций мягкое (`deleted:true` + `u`); внутри `constitution` списки удаляются жёстко.

## 4. Связи модулей (действуют)
- Решение «хуже» → урок (`decision.lessonId`, `lesson.source`).
- Урок → правило Конституции (`lesson.ruleId`).
- Решение о деньгах ↔ «Цена часа» (`spend.decisionId`).
- Импульсная покупка → урок (`spend.lessonId`).
- Конституция и уроки подсказывают в форме решения и трат.
- «Жизнь за год» считает из живых данных и API модулей, хранит только итог пользователя и срез цифр.
- «Обзор» (этап 9): выводы из нескольких модулей сразу (решения без урока, уроки без правила, ошибка уверенности по области, импульсы и плохие дни, покупки против подходов, неделя к неделе, пустая опора) — каждый молчит при нехватке данных.

## 5. Расчёты
- Подходы жизни = сумма / (ставка × длина подхода / 60); «с перерывами» = ставка × подход / (подход + перерыв). Ставка и длина фиксируются снимком в трате.
- Калибровка: корзины 0–20…80–100, Брайер, вывод от 10 закрытых решений, по области от 3.
- «Жизнь за год»: расчёт кэшируется по подписи данных (`D.rev`, дата, число дней подходов, чек-инов, целей, XP, `updatedAt`).

## 6. Контроль данных (этап 9)
Размер `state.compass` (уровни: до 600 КБ — норма, до 1,5 МБ — заметный, выше — большой), битые связи с починкой, чистка записей, удалённых 90+ дней назад, отчёт диагностики. Замер: 4000 трат и 3 года подходов — 816 КБ, «Обзор» рисуется за ~20 мс.

## 7. Telegram
Напоминания о людях идут обычными событиями расписания основного приложения (`tgReg`): день рождения в 9:00, накануне в 20:00, сводка «давно не писал» в 10:00. Команда `/people` и `/люди` требует нового `worker.js`; в облако уходит только компактный список (имя, последний контакт, частота, день рождения).

## 8. Решение о сборке
Файлы НЕ склеиваются: 13 файлов, ~186 КБ (~51 КБ в сжатом виде), все в precache service worker. Склейка не даёт выигрыша после первой загрузки, но добавляет шаг сборки и риск; раздельные файлы проще обновлять и отлаживать.

## 9. Риски
| Риск | Статус |
|---|---|
| Основное приложение затрёт данные Компаса | закрыто (живой `parent.state`) |
| Конфликт между устройствами | слияние по `id`/`u`; разделы целиком по `_u` |
| Рост `state` | контроль в «Обзоре» |
| Safari | не проверялся, чек-лист готов |
| Правки основного приложения | только блок `RSCOMPASS`, точки Telegram, `sw.js`, манифест |

## 10. Трек подходов («Ритм дня», v88)
Весь код в `index.html` (блок `W()` … `rhr`), отдельных файлов нет. Данные — `state.work`.

**Слоты плана.** `work.rh.slots=[{id,t,lock,task}]` (минуты от полуночи; `lock:1` — замок). Миграция из старого `rh.pins`. Слоты живут один день: `rh.slotsDay` ≠ сегодня → сброс. `dayPlan()` строит план: замки — фиксированные, остальные подходы раскладываются по свободным окнам; незакреплённые слоты (с задачей) сопоставляются с вычисленными подходами по ближайшему времени.

**Задача подхода.** `task={q,s,qn,sn}`: миссия и подзадача по `id` + снимок имён на момент выбора. Хелперы `taskNew/taskLabel/taskMission/taskSub/logTask/taskPick/taskRead/taskModal`. Выбор: ритуал входа, идущий подход («🎯 Задача»), расписание дня, карточка подхода. Запись лога подхода хранит `task` (старое `q` пишется как раньше).

**Время по задачам** ничего не хранит: `timeByTask(from,to)` суммирует `min` по логу; группировка по миссии (`id`, для старых записей — по названию), внутри — подзадачи. Показ: аналитика, история подходов, ячейка «По задачам сегодня», «Хроника». Компас читает то же через мост `B.timeByTask` (`compass/data.js`), карточки — `m-recap.js` («Жизнь за год») и `dashboard.js` («Обзор»).

**Карточка подхода** `setCard(i)`: тап по треку/строке (различие с перетаскиванием — порог сдвига 3 px), ‹ ›, статус, время, задача, сумма времени на неё, «Дальше», смена задачи, замок и время начала.

**Замки.** `slotLock(i,on)`, `slotPlace(i,m)` (перенос + замок), `fitM` (ближайшее свободное место без пересечений с перерывами и другими замками), `lockBusy()`. Перенос подхода закрепляет его. Закреплённый не перетаскивается; снятие — значок 🔒 на треке, кнопка в строке расписания, карточка, «🔓 Снять все замки». `ideal()` и «Расставить заново» замки не меняют (`unlockAll` вызывается только кнопкой «Снять все»).

**Промежутки.** `gapBig()` (`rh.gapBig`, по умолчанию 30 мин, выбор 15–90), `gapShort()`. Между соседними подходами и перерывами от 5 мин; большие — класс `big`, всегда с подписью; в расписании и рекомендациях тоже.

**Вертикальный вид.** `rhView()` (`localStorage` `rs_rh_view`), `rhHead()`, `stripV()`; перетаскивание обобщено через `data-v`. Горизонтальный `strip()` остаётся по умолчанию.

**Кэш.** `sw.js`: `reality-system-v9.2`.

## 11. «Путь к первой монете» (v89)
Код в `path-src/` (`path.js`, `path.css`), в `index.html` вставляется блоком `RSPATH` скриптом `path-src/build.py`. Данные — `state.path`:
```
path:{v:1,on,start,phases[4]{n,name,from,to,kind,label,target},days{'ГГГГ-ММ-ДД':{short,action,long,eve,note,dev,viol,paid}},
      weeks{'ГГГГ-ММ-ДД(пн)':{visits,tg,ret,sales,change,at}},ideas[{id,t,d}],devLimit,devRun{d,s},lockT1,autoLock,lockDay,
      gates{rewardId:phase},saleUnlock,tg,xpBackup{},xpMode,snap{d,ids},stale[]}
```
Метрики фаз считаются из этих данных: `shorts` и `days` — по дням внутри диапазона фазы, `tg` — последнее введённое значение, `sales` — сумма по неделям. Точки входа в основное приложение: `window.rsPathApi` (W, timeByTask, rhr, sid), `window.rsPathTg(now)` → события для `tgReg`, `window.rsPathGate(id)` → проверка в `buyReward`. Обёртка `window.saveState` запускает `sync()` (автоотметки, выплата XP) после каждого сохранения; плюс таймер раз в 15 с.

## 12. Миссии в Telegram (v9.2)
Клиент (`index.html`, блок Telegram): `tgMisObj` (снимок: категории → миссии → подзадачи, id, имя, XP, статус), `tgMisPush` (в облако `/missions` при изменении, не чаще раза в 4 с, плюс раз в 5 ч), `tgMPoll` (`/mpull?seen=токен`, раз в 4 с, список очереди читается только при смене токена), `tgApplyMis` (идемпотентно вызывает `toggleSubtask`/`toggleQuest`, поэтому XP, хроника и уровни считаются как при ручной отметке; уже применённые `id` не повторяются), затем `/missions` с новым состоянием и только после этого `/mack`.
Воркер (`telegram-bot/worker.js`): `cleanMis`, `buildBlocks`/`chunkGroup`/`renderChunk` (HTML-сообщения и inline-кнопки, `callback_data` = `k|хэш миссии|хэш подзадачи или -|0/1`), `onCallback` (пишет `op:*`, перерисовывает сообщение), `applyOps` (отметки поверх снимка), `runMissions` (cron, раз в сутки в окне 3 часа после времени рассылки, `mlast` защищает от повтора). Вебхук принимает `callback_query` (`/setup` задаёт `allowed_updates`).


## Профили (v9.9.30)
См. `docs/STAGE2-PROFILES.md`. Загрузчик `profile-src/loader.js` стоит первым в `<head>`; ключи не-основных профилей получают префикс `p:<id>:`; UI в `profile-src/ui.js`; сборка `python3 profile-src/build.py`.


## Непринятые уведомления (этап 3, v9.9.30)
Модуль `ack-src/` (блок `RSACK` в `index.html`, перед `RSREMIND`): реестр `rs_ack` + настройки `rs_ack_cfg` (тихие часы 23:00–08:00 по умолчанию), повтор суточных напоминаний, пока не приняты. `remind-src/remind.js` регистрирует срабатывания и ставит `ack:1` на событиях Telegram; `tgSync` передаёт настройки в `/sync`; `worker.js` хранит ожидающие в KV (`ak:*`, `ad:*`), повторяет в cron (`runAck`), обрабатывает кнопку «✓ Увидел» (`callback_data = a|<hid>`), отдаёт нажатия приложению (`/apull`, `/ack`). Подробности: `docs/STAGE3-ACK.md`.

## Ресурс и выгорание (этап 4, v9.9.30)
Модуль `res-src/` (блок `RSRES`, перед `RSACK`): `state.resLog/resRun/resDays/resCfg`, таймер по меткам времени, ручные интервалы, окно ресурса как запись `rh.off` с полем `res`, модель выгорания `calc` (чистая функция, `rsRes.calc`). Порядок сборки: `res-src` → `ack-src` → `remind-src` → `path-src`. Подробности: `docs/STAGE4-RESOURCE.md`.


## Курс рубля к донгу (v9.9.30, этап 5)
См. `docs/STAGE5-FX.md`. Воркер: `runFx` в cron, KV `fxc/fxh/fxl/fxs/fxb`, маршруты `/fxcfg`, `/fx`, `/fx/test`, команда `/fx`. Приложение: `fx-src/` → блок `RSFX` (между `RSRES` и `RSACK`), `state.fx`, кэш `rs_fx_cache`. Предупреждение использует реестр «непринятых» (этап 3).


## Сфера без ИИ (v9.9.30, этап 6)
См. `docs/STAGE6-SPHERE.md`. `make-src/make.js` → блок `RSMAKE`; хук `rsMake.handle` в `core-src/life.js` (`command`); разовые напоминания (`once`) в `remind-src/remind.js`. Сборка: `make-src`, `remind-src`, `core-src` (`build.py` каждого). В регулярных выражениях по-русски не использовать `\b` и `\w`.


## Добавить новую «Вселенную» (на примере этапа 7: animeneon)
Пять мест: запись в `UNIVERSES`, id в `MVIDS`, CSS-токены `body[data-theme=…]`, набор `K[id]` и (если нужна своя анимация) сцена `SCN[…]` в блоке `rsT7Js`; плюс скин сферы в `core-src/skin.js` и звук в `core-src/skinsnd.js` (затем `python3 core-src/build.py`). Подробности: `docs/STAGE7-ANIME.md`.

---

## Нейро («Личный пульс»): `neuro/`

Слой-страница в iframe поверх главной (как Компас). Открывается кнопкой «🧠 Нейро» в меню «Ещё», командой в палитре или хэшем `#neuro`; `window.openNeuro()` / `window.closeNeuro()`.

| Файл | Роль |
|---|---|
| `index.html` | оболочка слоя, порядок скриптов (`model.js`, `link.js`, `app.js`) |
| `model.js` | модель факторов, дневной баланс, прогноз, оптимизатор (без DOM) |
| `link.js` | связка с миссиями: проекты = группы `state.quests`, типы нагрузки, фокус недели, `dayFocus`, `autoFactors` (без DOM) |
| `app.js` | интерфейс: Сегодня, Проекты, График, 5 лет, План |
| `neuro.css` | стили слоя (цвета из CSS-переменных основного приложения) |
| `launcher.js/css` | кнопка, слой, история `#neuro`, команда в палитре; вставляются в `index.html` блоком `RSNEURO` скриптом `build.py` |

Данные: `state.neuro = {v, log:{дата:{фактор:значение}}, cfg:{budget}, types:{m,g}, fp, week, opt}`; общий ключ состояния, поэтому синхронизация, история версий и профили работают без отдельного кода. Связи с приложением: `rsCompass.state/persist`, `rsTomorrow.get/setTasks`, `toggleSubtask`, `toggleQuest`. Подробнее: `docs/HANDOFF-neuro.md`, `docs/NEURO_GUIDE.md`.

Совместимость с оболочкой (этап 2 слияния): цвета тем читаются с `body` (`body[data-theme]`), слой `#rsNeuro` имеет `z-index:100060` (как Компас), автономный режим учитывает профиль (`rs_profiles`, префикс `p:<id>:`).

Тест Нейро: `tests/neuro-browser.py` (части `1` и `2`, как у профилей); запускать по одному, не параллельно с другими браузерными тестами.

## v9.9.37: индикатор вкладки и воздержание от сладкого

Оба модуля собираются скриптом `build.py` из своих каталогов и вставляются в `index.html` между маркерами (перед `RSACK`); повторный запуск заменяет блок. Подробности: `SPEC-v9937.md`.

**`tab-src/` (маркеры `RSTAB`)** — `tab.js` + `tab.css`: индикатор состояния в заголовке и favicon вкладки. API `window.rsTab` (`register, unregister, refresh, state, cfg, setCfg, colors`). Источник регистрируется как `{id, prio, aux?, get(now) → {mode,label,left,total}|null}`; встроены: таймер подходов, главный таймер, утренний квест, «до подхода по плану», ежедневные миссии (вспомогательный, по умолчанию выкл), напоминания за 10 минут. Мозаика favicon на 2–4 блока, бейдж PWA (`navigator.setAppBadge`). Тик: подписка на `rsPulse` (Web Worker) + `setInterval(500)` для видимой вкладки; время считается из абсолютных меток. Настройки `rs_tab_cfg`; карточка «🪟 Вкладка» (`RSLayout.register('rsTabCard', …)`). Заголовок квеста (`quest-ui.js`) уступает индикатору, если он включён.

**`sweet-src/` (маркеры `RSSW`, после `RSTAB`)** — три скрипта в отдельных `try/catch` (сбой одного не ломает другие):
- `sweet.js` — движок графика А и хранение (`rs_sw_cfg`, `rs_sw_log`). График вычисляется проигрыванием дней от старта (`walk`): n дней воздержания и 1 день «можно», n растёт до потолка `nmax`; срыв перезапускает блок, номер цикла не откатывается. API `window.rsSweet` (`cfg, setCfg, log, today, day, plan, status, mark, start, reset, _pure`), событие `rssweet` на `window`.
- `sweet-score.js` — серия воздержания, щиты, вехи, штрафы, заморозка (`score`) и выплата в приложение (`pay`): XP через `applyDelta('STR','Воздержание',xp)`, `state.chests`, `state.cheatDays` (запас ≤ 2), золотой штраф. Журнал выплат `state.swAward` (по дням), выплата платит только разницу и идемпотентна; срабатывает по событию `rssweet`, при загрузке и на смене суток. `state.streak` и `getTodayXp()` не меняются.
- `sweet-ui.js` — карточка `rsSweetCard` («🍬 Воздержание»): сводка дня, календарь 14/28 дней, отметки задним числом (до 2 дней), блок «Серия и награды», настройки (потолок, окно, 12 чисел наград, выключатели).
Во вкладку браузера сладкое не выводится. Карточки «🪟 Вкладка» и «🍬 Воздержание» ставятся на главный экран один раз (флаг `tabSwAdded` в раскладке, после «Курса»).

Тесты: `tests/tab-core.test.mjs`, `tests/tab-browser.py`, `tests/tab-mosaic-browser.py`, `tests/sweet-core.test.mjs`, `tests/sweet-score.test.mjs`, `tests/sweet-ui-browser.py`, `tests/sweet-pay-browser.py`.


## v9.9.38: квест, автозавершение дня, синхронизация квеста, очки ресурса

Подробности и правила слияния: `SPEC-v9938.md`. Модули собираются своими `build.py` и вставляются в `index.html` между маркерами; повторный запуск заменяет блок.

| Каталог | Блок | Роль |
|---|---|---|
| `quest-src/` | `RSMQ` | `quest.js` — ядро квеста (расписание, долг, `why()`, слияние `syncPack`/`syncMerge`, метки `u`/`ut`); `quest-ui.js` + `quest.css` — окно, редактор, иконка синхронизации `.mq-sy` и панель |
| `mqsync-src/` | `RSMQSYNC` (перед `RSDC`) | синхронизация квеста через отдельный файл `reality-system-mq.json` в том же Gist; доступ через `window.rsSyncAuth()`; API `window.rsMQSync` (`info`, `run`), событие `rsmqsync` |
| `dayclose-src/` | `RSDC` | рабочий день до 5:00 (`state.dayClose`), автозавершение `finishDay({auto,dayIso})`, плашка «День не завершён», отсрочка `deferManual`, напоминания `nagTick` |
| `res-src/` | `RSRES` | к прежнему ресурсу добавлены очки: `pointsFor`, `syncPoints`, `todayInfo`, журнал выплат `state.resPay`, настройки `state.resCfg.pts/blk` |

Порядок сборки: `quest-src` → `mqsync-src` → `dayclose-src` → `res-src` (затем остальные, как раньше). В блок основной синхронизации добавлена одна строка `window.rsSyncAuth`; основной файл `reality-system.json` и его логика не менялись. Часы квеста — абсолютные метки, расхождение часов устройств сдвигает отсчёт на ту же величину; замер идёт по `updated_at` ответа GitHub на запись.

Тесты v9.9.38 (`tests/`): `mq-core.test.mjs`, `mq-sync-core.test.mjs`, `dayclose-core.test.mjs` (чистая логика, node); `mq-ui-browser.py`, `mq-debt-browser.py`, `mq-sync-browser.py` (поддельный Gist), `mq-sy-browser.py`, `dayclose-browser.py`, `dayclose-nag-browser.py`, `res-points-browser.py` (Playwright). Браузерные тесты используют путь `file:///home/claude/app/app/index.html` (в пакете символическая ссылка `app -> .` не лежит: создай её командой `ln -sfn . app` в корне распакованного пакета) и запускаются по одному; часть из них зависит от часов контейнера (`dayclose-browser.py` ≥ 5:00, `mq-ui-browser.py` ≥ 9:00 по времени страницы).
