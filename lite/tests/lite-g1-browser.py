# Тесты «Цели-1»: список целей из вставленного текста. Запуск: python3 tests/lite-g1-browser.py   (из каталога lite/)
import json, os, sys, http.server, threading, functools, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]
import datetime
TODAY = datetime.date.today().isoformat()
def snap(day=TODAY, n=None, ack=()):
    q = [
        {'id': 'q_morning', 'n': 'Утренний ритуал «Пробуждение»', 'g': 'Ежедневные баффы (Ритуалы)', 'xp': 15, 'a': 'STR', 'd': 0,
         's': [{'id': 's1', 't': 'Зарядка', 'd': 0}, {'id': 's2', 't': 'Контрастный душ', 'd': 0}, {'id': 's3', 't': 'Дыхание', 'd': 0}]},
        {'id': 'q_braid', 'n': 'Косица', 'g': 'Ежедневные баффы (Ритуалы)', 'xp': 10, 'a': 'CHA', 'd': 1, 's': [{'id': 'b1', 't': 'Заплести', 'd': 1}, {'id': 'b2', 't': 'Концентрация', 'd': 1}]},
        {'id': 'q_voice', 'n': 'Голос', 'g': 'Контент', 'xp': 20, 'a': 'PRO', 'd': 0, 's': []},
        {'id': 'q_xss', 'n': '<img src=x onerror="window.__xss=1">', 'g': 'Контент', 'xp': 5, 'a': 'INT', 'd': 0, 's': [{'id': 'x1', 't': '<b>жирный</b>', 'd': 0}]},
    ]
    if n:
        q = [{'id': 'q%d' % i, 'n': 'Миссия %d' % i, 'g': 'Группа %d' % (i // 10), 'xp': 10, 'a': 'INT', 'd': i % 4 == 0, 's': [{'id': 'q%ds%d' % (i, j), 't': 'Шаг %d' % j, 'd': 0} for j in range(3)]} for i in range(n)]
    return {'v': 1, 'at': 1, 'day': day, 'q': q, 'ack': list(ack)}
R = []
def chk(name, ok, info=''):
    R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  [' + str(info)[:300] + ']'))
def js(pg, e): return pg.evaluate(e)
PARSE = [
 ('Монтаж ×3', 'Монтаж', 3, 0), ('Монтаж x3', 'Монтаж', 3, 0), ('Монтаж х3', 'Монтаж', 3, 0), ('Монтаж *3', 'Монтаж', 3, 0), ('Монтаж x 3', 'Монтаж', 3, 0),
 ('Отчёт (2)', 'Отчёт', 2, 0), ('Отчёт [3]', 'Отчёт', 3, 0), ('Отчёт (2 подхода)', 'Отчёт', 2, 0), ('Отчёт (4 п.)', 'Отчёт', 4, 0),
 ('Звонки 2п', 'Звонки', 2, 0), ('Звонки 2 п.', 'Звонки', 2, 0), ('Звонки — 3 подхода', 'Звонки', 3, 0), ('Звонки, 2 подх.', 'Звонки', 2, 0),
 ('Mix 2', 'Mix 2', 1, 0), ('Windows 10', 'Windows 10', 1, 0), ('Глава 3', 'Глава 3', 1, 0), ('Позвонить (15 мин)', 'Позвонить (15 мин)', 1, 0),
 ('1. Первое', 'Первое', 1, 0), ('2) Второе ×2', 'Второе', 2, 0), ('• Пункт', 'Пункт', 1, 0), ('– Пункт', 'Пункт', 1, 0), ('— Пункт', 'Пункт', 1, 0), ('* Пункт', 'Пункт', 1, 0),
 ('- [x] Готово', 'Готово', 1, 1), ('- [ ] Не готово ×2', 'Не готово', 2, 0), ('[х] Кириллица', 'Кириллица', 1, 1), ('✓ Сделано', 'Сделано', 1, 1), ('☐ Пока нет', 'Пока нет', 1, 0),
 ('Монтаж ×99', 'Монтаж', 20, 0), ('  Много   пробелов   ×2 ', 'Много пробелов', 2, 0), ('Без цифр', 'Без цифр', 1, 0),
]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    def page(sn=None, w=390, h=844, touch=True):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
        pg = c.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:150]))
        if sn is not None:
            c.add_init_script("if(!localStorage.getItem('rsl_seed')){localStorage.setItem('rsl_seed','1');localStorage.setItem('rsl_snap',%s)}" % json.dumps(json.dumps(sn)))
        pg.goto(URL); return pg
    size = os.path.getsize(os.path.join(ROOT, 'index.html'))
    chk('размер index.html ≤ 64 КБ (бюджет на время этапа 3, вернуть к 50 после этапа 4) (сейчас %.1f КБ)' % (size / 1024), size <= 64 * 1024)
    pg = page(snap())
    bad = []
    for inp, t, n, x in PARSE:
        r = js(pg, "t=>RSLite.parseGoals(t)", ) if False else pg.evaluate("t=>RSLite.parseGoals(t)", inp)
        g = r['goals'][0] if r['goals'] else None
        if not g or g['t'] != t or g['n'] != n or int(g['x']) != x: bad.append((inp, g))
    chk('разбор строк: %d случаев (маркеры, нумерация, ×N, x/х/*N, (N), [N], Nп, «N подхода», чекбоксы, ✓, пробелы, потолок 20, числа в тексте не режутся)' % len(PARSE), not bad, bad)
    r = pg.evaluate("t=>RSLite.parseGoals(t)", "План на сегодня:\n# Заголовок\n-----\n\n×3\n- Одна\r\n- Две\r\n" + "x" * 200 + "\n" + "\n".join('цель %d' % i for i in range(105)))
    chk('пропуск «Заголовка:», «# …», «-----», пустых и строк без текста; \\r\\n; обрезка длинных до 120; потолок 100 целей', len(r['skipped']) == 4 and r['goals'][0]['t'] == 'Одна' and r['goals'][1]['t'] == 'Две' and len(r['goals'][2]['t']) == 120 and r['trunc'] == 1 and len(r['goals']) == 100 and r['over'] == 8, (r['skipped'], len(r['goals']), r['over']))
    pg.context.close()
    # интерфейс
    pg = page(snap())
    chk('цели: пустая карточка и кнопка «Вставить список»', 'Целей пока нет' in js(pg, "document.getElementById('gl').textContent") and js(pg, "document.querySelector('[data-g=paste]').textContent") == 'Вставить список')
    pg.tap('[data-g=paste]')
    chk('панель вставки: поле, подсказка про формат, кнопки неактивны', js(pg, "!!document.getElementById('gta')&&document.getElementById('gadd').disabled&&document.getElementById('grep').disabled&&document.getElementById('gv').textContent.includes('×3')"))
    pg.fill('#gta', 'Мои цели на день:\n- Монтаж видео ×3\n- Ответить на письма (2)\n- Тезисы к эфиру 2п\n- [ ] Купить продукты\n- <img src=x onerror="window.__xss=1"> ×2')
    pv = js(pg, "document.getElementById('gv').textContent")
    chk('предпросмотр: найдено 5 целей, 10 подходов, пропущена строка-заголовок', 'Найдено целей: 5, подходов: 10' in pv and 'пропущено: Мои цели на день:' in pv and not js(pg, "document.getElementById('gadd').disabled"), pv[:200])
    pg.tap('#gadd')
    rows = js(pg, "[...document.querySelectorAll('#gl .g')].map(e=>[e.querySelector('.mn').textContent,e.querySelector('.chip').textContent])")
    chk('«Добавить»: панель закрылась, 5 строк с чипами 0/N, порядок как в тексте', not js(pg, "!!document.getElementById('gta')") and [r[1] for r in rows] == ['0/3', '0/2', '0/2', '0/1', '0/2'] and rows[0][0] == 'Монтаж видео', rows)
    chk('HTML в названии цели показан текстом и не выполнен', js(pg, "window.__xss") is None and '<img' in rows[4][0])
    chk('шапка: «Цели 0/5», первая невыполненная — текущая', js(pg, "document.querySelector('#gl .gt .chip').textContent") == '0/5' and js(pg, "document.querySelector('#gl .g.cur .mn').textContent") == 'Монтаж видео')
    ids = js(pg, "RSLite.G.list.map(g=>g.id)")
    chk('id целей уникальны и содержат id устройства', len(set(ids)) == 5 and all('-g' in i for i in ids), ids)
    pg.reload(); pg.wait_for_timeout(300)
    chk('после перезагрузки цели на месте', js(pg, "document.querySelectorAll('#gl .g').length") == 5)
    # выполнить, текущая
    pg.tap('#gl .g:nth-child(1) .ck')
    st = js(pg, "({d:document.querySelector('#gl .g').classList.contains('d'),chip:document.querySelector('#gl .g .chip').textContent,hd:document.querySelector('#gl .gt .chip').textContent,cur:document.querySelector('#gl .g.cur .mn').textContent,clr:document.querySelector('[data-g=clr]').textContent})")
    chk('отметка цели: 3/3, шапка 1/5, текущая перешла на следующую, появилась «Убрать выполненные (1)»', st['d'] and st['chip'] == '3/3' and st['hd'] == '1/5' and st['cur'] == 'Ответить на письма' and '(1)' in st['clr'], st)
    pg.tap('#gl .g:nth-child(4) .gx')
    chk('нажатие на название выбирает текущую цель', js(pg, "document.querySelector('#gl .g.cur .mn').textContent") == 'Купить продукты')
    # правка
    pg.tap('#gl .g[data-gi="%s"] .ed' % ids[2])
    pg.fill('#gl .gi', 'Тезисы к эфиру (новая версия)'); pg.tap('[data-g="n+"]'); pg.tap('[data-g="up"]')
    chk('правка: название сохраняется по мере ввода, шаг подходов +1, «▲» поднимает цель', js(pg, "RSLite.G.list.map(g=>g.id)")[1] == ids[2] and js(pg, "RSLite.G.list[1].t") == 'Тезисы к эфиру (новая версия)' and js(pg, "RSLite.G.list[1].n") == 3)
    pg.tap('[data-g=ok]')
    chk('«Готово»: обычная строка, чип 0/3', js(pg, "document.querySelectorAll('#gl .g.ge').length") == 0 and js(pg, "document.querySelector('#gl .g[data-gi=\"%s\"] .chip').textContent" % ids[2]) == '0/3')
    # удаление в два касания
    pg.tap('#gl .g[data-gi="%s"] .ed' % ids[3]); pg.tap('[data-g=del]')
    chk('удаление: первое касание просит подтверждение («Точно удалить?»), цель на месте', js(pg, "document.querySelector('[data-g=del]').textContent") == 'Точно удалить?' and js(pg, "RSLite.G.list.length") == 5)
    pg.tap('[data-g=del]')
    chk('второе касание удаляет цель', js(pg, "RSLite.G.list.length") == 4 and js(pg, "RSLite.G.list.every(g=>g.id!=='%s')" % ids[3]))
    pg.tap('[data-g=clr]')
    chk('«Убрать выполненные» убирает только выполненные', js(pg, "RSLite.G.list.length") == 3 and js(pg, "RSLite.G.list.every(g=>!g.x)"))
    # добавить ещё и заменить
    pg.tap('[data-g=paste]'); pg.fill('#gta', 'Новая цель ×2\nЕщё цель'); pg.tap('#gadd')
    chk('повторная вставка добавляется в конец (всего 5)', js(pg, "RSLite.G.list.length") == 5 and js(pg, "RSLite.G.list[4].t") == 'Еще цель'.replace('Еще', 'Ещё'))
    pg.tap('[data-g=paste]'); pg.fill('#gta', 'Только одна ×4'); pg.tap('#grep')
    chk('«Заменить список» требует подтверждения: первое касание ничего не стирает', js(pg, "RSLite.G.list.length") == 5 and 'Точно заменить (5)' in js(pg, "document.getElementById('grep').textContent"))
    pg.tap('#grep')
    chk('второе касание заменяет весь список', js(pg, "RSLite.G.list.length") == 1 and js(pg, "RSLite.G.list[0].n") == 4)
    # свернуть карточку
    pg.tap('[data-g=tg]')
    chk('карточка сворачивается (строки скрыты) и состояние запоминается', js(pg, "getComputedStyle(document.querySelector('#gl .gr')).display") == 'none')
    pg.reload(); pg.wait_for_timeout(300)
    chk('после перезагрузки карточка остаётся свёрнутой', js(pg, "document.getElementById('gl').classList.contains('c')"))
    pg.tap('[data-g=tg]')
    # цели и таймер/миссии не мешают друг другу
    chk('миссии и таймер на месте и работают (смоки)', js(pg, "document.querySelectorAll('#list .m').length") > 0 and js(pg, "!!document.querySelector('[data-t=set]')"))
    # размеры, вёрстка, скорость
    r = js(pg, "(()=>{const a=[...document.querySelectorAll('#gl .g .ck,#gl .g .gx,#gl .g .ed,#gl .gt')].map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});return Math.min(...a)})()")
    chk('цели касания в карточке целей ≥ 44 px (минимум %.0f)' % r, r >= 44, r)
    chk('390 px: горизонтальной прокрутки нет', js(pg, "document.documentElement.scrollWidth<=innerWidth+1"))
    t = pg.evaluate("""()=>{const t=Array.from({length:100},(_, i)=>'Цель '+i+' ×2').join('\\n');const a=performance.now();const r=RSLite.parseGoals(t);const m=performance.now();return [m-a,r.goals.length]}""")
    chk('разбор 100 строк: %.1f мс (≤ 20)' % t[0], t[1] == 100 and t[0] <= 20, t)
    pg.tap('[data-g=paste]'); pg.fill('#gta', 'Монтаж видео ×3\nОтветить на письма (2)\nТезисы к эфиру 2п\n[x] Уже сделано\nЗвонки — 2 подхода'); 
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-g1-paste.png'))
    pg.tap('#gadd'); pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-g1-list.png'))
    chk('ошибок страницы нет', not pg.errs, pg.errs)
    b.close()
print('\nИтого: %d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
