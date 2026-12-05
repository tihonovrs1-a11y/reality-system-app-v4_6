# Компас жизни — архитектура (актуально на конец этапа 9)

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
