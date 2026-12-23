# Тесты этапа 4: таймер подходов. Запуск: python3 tests/lite-s4-browser.py   (из каталога lite/)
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
    R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  [' + str(info)[:260] + ']'))
def js(pg, e): return pg.evaluate(e)
def secs(txt):
    m, s = txt.split(':'); return int(m) * 60 + int(s)
def sn4(t=None, w=None):
    s = snap(); s['w'] = w if w is not None else {'target': 4, 'done': 2, 'len': 15, 'brk': 5}
    if t is not None: s['t'] = t
    return s
def ops(pg): return js(pg, "JSON.parse(localStorage.rsl_ops||'[]')")
def tt(pg): return secs(js(pg, "document.getElementById('tt').textContent"))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    def page(sn=None, w=390, h=844, touch=True):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
        pg = c.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:150]))
        pg.on('console', lambda m: pg.errs.append(m.text[:150]) if m.type == 'error' else None)
        c.add_init_script("localStorage.setItem('rsl_gs','{\"auto\":0}')")   # автоперерыв проверяется отдельно (lite-g2)
        if sn is not None:
            c.add_init_script("if(!localStorage.getItem('rsl_seed')){localStorage.setItem('rsl_seed','1');localStorage.setItem('rsl_snap',%s)}" % json.dumps(json.dumps(sn)))
        pg.goto(URL); return pg
    size = os.path.getsize(os.path.join(ROOT, 'index.html'))
    chk('размер index.html ≤ 64 КБ (бюджет на время этапа 3, вернуть к 50 после этапа 4) (сейчас %.1f КБ)' % (size / 1024), size <= 64 * 1024)
    pg = page()
    chk('без данных панель таймера скрыта', js(pg, "getComputedStyle(document.getElementById('tm')).display") == 'none' and not pg.errs, pg.errs); pg.context.close()
    # простой
    pg = page(sn4())
    st = js(pg, "({t:document.getElementById('tm').textContent,len:document.querySelector('.stp b').textContent,brk:[...document.querySelectorAll('#tm .tb')].map(e=>e.textContent),title:document.title})")
    chk('простой: «Подходов сегодня 2/4», длина 15 мин, кнопки «▶ Подход» и «Перерыв 5 мин»', '2/4' in st['t'] and st['len'] == '15' and st['brk'] == ['▶ Подход', 'Перерыв 5 мин', '⏱ Секундомер на задачу'] and st['title'] == 'Reality Lite', st)
    # степпер
    pg.tap('[data-t=lp]'); pg.tap('[data-t=lp]')
    chk('«+» дважды: 25 мин; значение не уходит в синхронизацию', js(pg, "document.querySelector('.stp b').textContent") == '25' and not ops(pg))
    pg.tap('[data-t=lm]'); chk('«−»: 20 мин', js(pg, "document.querySelector('.stp b').textContent") == '20')
    # ввод задачи не теряется при перерисовках
    pg.fill('#tk', 'Монтаж видео')
    pg.tap('[data-q=q_voice] .mt'); pg.tap('[data-q=q_voice] .mt')
    chk('перерисовка списка не стирает введённую задачу', js(pg, "document.getElementById('tk').value") == 'Монтаж видео')
    # старт
    pg.tap('[data-t=set]'); pg.wait_for_timeout(300)
    o = ops(pg)
    st = js(pg, "({big:document.getElementById('tt').textContent,hm:document.getElementById('hm').textContent,title:document.title,lab:document.querySelector('#tm .lb').textContent,task:document.querySelector('#tm .tkn').textContent,btns:[...document.querySelectorAll('#tm .tb')].map(e=>e.textContent),note:document.getElementById('note').textContent,len:S=RSLite.S.ui.len})")
    chk('старт: операция ts (set, 20 мин, задача), на экране 20:00 (или 19:59), в шапке и во вкладке тот же остаток', len(o) == 1 and o[0]['k'] == 'ts' and o[0]['ph'] == 'set' and o[0]['len'] == 20 and o[0]['task'] == 'Монтаж видео' and st['big'] in ('20:00', '19:59') and st['hm'] == st['big'] and st['title'].startswith(st['big']) and 'Подход' in st['lab'] and st['task'] == 'Монтаж видео' and st['btns'] == ['Пауза', '−1 мин', '+1 мин', 'Стоп'] and 'Ожидает' in st['note'], (o, st))
    chk('выбранная длина разовая: после старта она сброшена', st['len'] is None)
    rid = o[0]['id']
    # пауза
    pg.tap('[data-t=tp]'); a = tt(pg); pg.wait_for_timeout(1300); b2 = tt(pg)
    chk('пауза: остаток замирает (%d → %d), кнопка «Продолжить», подпись «пауза», в шапке ⏸' % (a, b2), a == b2 and js(pg, "document.querySelector('[data-t=tp]').textContent") == 'Продолжить' and 'пауза' in js(pg, "document.querySelector('#tm .lb').textContent") and js(pg, "document.getElementById('hm').textContent").startswith('⏸'), (a, b2))
    pg.tap('[data-t=tp]'); pg.wait_for_timeout(2300); c2 = tt(pg)
    chk('продолжить: остаток снова идёт (%d → %d); обе операции tp с rid запуска' % (b2, c2), c2 < b2 and [x['k'] for x in ops(pg)][1:] == ['tp', 'tp'] and all(x['rid'] == rid for x in ops(pg)[1:]), (b2, c2))
    # ±1 мин
    a = tt(pg); pg.tap('[data-t=p1]'); b2 = tt(pg); pg.tap('[data-t=m1]'); pg.tap('[data-t=m1]'); c2 = tt(pg)
    o = ops(pg)
    chk('+1 мин и дважды −1 мин: остаток %d → %d → %d (±1 с); операции ta ±60 с' % (a, b2, c2), abs(b2 - a - 60) <= 1 and abs(c2 - b2 + 120) <= 1 and [x['sec'] for x in o if x['k'] == 'ta'] == [60, -60, -60], (a, b2, c2))
    # пауза + поправка времени
    pg.tap('[data-t=tp]'); a = tt(pg); pg.tap('[data-t=p1]'); b2 = tt(pg)
    chk('на паузе +1 мин прибавляет к замороженному остатку (%d → %d)' % (a, b2), b2 - a == 60, (a, b2))
    pg.tap('[data-t=tp]')
    # перезагрузка
    before = tt(pg); n = len(ops(pg)); pg.reload(); pg.wait_for_timeout(300); after = tt(pg)
    chk('после перезагрузки таймер продолжается из очереди (%d → %d), операций %d' % (before, after, n), 0 <= before - after <= 3 and len(ops(pg)) == n, (before, after))
    # стоп
    pg.tap('[data-t=tx]')
    o = ops(pg)
    chk('стоп: операция tx с rid запуска, панель вернулась к простою, заголовок вкладки сброшен, шапка пуста', o[-1]['k'] == 'tx' and o[-1]['rid'] == rid and js(pg, "document.querySelector('[data-t=set]')!==null") and js(pg, "document.title") == 'Reality Lite' and js(pg, "document.getElementById('hm').textContent") == '', o[-1])
    # перерыв
    pg.tap('[data-t=brk]')
    o = ops(pg)
    st = js(pg, "({lab:document.querySelector('#tm .lb').textContent,cls:document.getElementById('tm').className,big:document.getElementById('tt').textContent,title:document.title})")
    chk('перерыв: ts break 5 мин, зелёный стиль, подпись «Перерыв», 5:00', o[-1]['k'] == 'ts' and o[-1]['ph'] == 'break' and o[-1]['len'] == 5 and 'brk' in st['cls'] and 'Перерыв' in st['lab'] and st['big'] in ('5:00', '4:59') and 'Перерыв' in st['title'], (o[-1], st))
    pg.context.close()
    # таймер из среза основного
    now_ms = int(time.time() * 1000)
    pg = page(sn4({'rid': 'R1', 'phase': 'set', 't0': now_ms - 60000, 'end': now_ms + 540000, 'total': 600000, 'paused': None, 'task': '<img src=x onerror="window.__xss=1">'}))
    a = tt(pg)
    chk('таймер из среза: остаток ≈ 9:00 (%d с), задача экранирована' % a, 538 <= a <= 540 and js(pg, "window.__xss") is None and '<img' in js(pg, "document.querySelector('#tm .tkn').textContent"), a)
    pg.tap('[data-t=tp]'); pg.tap('[data-t=tx]'); o = ops(pg)
    chk('операции над таймером основного приложения несут его rid (R1)', [x['k'] for x in o] == ['tp', 'tx'] and all(x['rid'] == 'R1' for x in o), o)
    pg.context.close()
    pg = page(sn4({'rid': 'R2', 'phase': 'set', 't0': now_ms - 300000, 'end': now_ms + 99999999, 'total': 600000, 'paused': 300000, 'task': ''}))
    pg.wait_for_timeout(1200)
    chk('таймер на паузе из среза показывает замороженный остаток 5:00 и «Продолжить»', js(pg, "document.getElementById('tt').textContent") == '5:00' and js(pg, "document.querySelector('[data-t=tp]').textContent") == 'Продолжить')
    pg.context.close()
    # окончание на Lite
    pg = page(sn4({'rid': 'R3', 'phase': 'set', 't0': now_ms - 600000, 'end': now_ms + 1500, 'total': 600000, 'paused': None, 'task': 'Тест'}))
    pg.wait_for_timeout(3300)
    o = ops(pg)
    st = js(pg, "({set:document.querySelector('[data-t=set]')!==null,msg:document.querySelector('#tm .ok')&&document.querySelector('#tm .ok').textContent,cnt:document.querySelector('#tm b').textContent})")
    chk('окончание: одна операция td (rid R3, set, 10 мин, метка окончания из среза), счёт 3/4, сообщение «Подход завершён»', len(o) == 1 and o[0]['k'] == 'td' and o[0]['rid'] == 'R3' and o[0]['ph'] == 'set' and o[0]['min'] == 10 and o[0]['t'] == now_ms + 1500 and o[0]['task'] == 'Тест' and st['cnt'] == '3/4' and 'Подход завершён' in st['msg'], (o, st))
    pg.wait_for_timeout(2200)
    chk('повтора td нет (ещё 2 с спустя)', len(ops(pg)) == 1)
    # подтверждение основным
    s2 = sn4(None, {'target': 4, 'done': 3, 'len': 15, 'brk': 5}); s2['ack'] = [x['id'] for x in o]
    pg.evaluate("s=>RSLite.setSnap(s)", s2)
    chk('срез с ack: очередь пуста, счёт остаётся 3/4 (берётся из среза)', not ops(pg) and js(pg, "document.querySelector('#tm b').textContent") == '3/4')
    pg.context.close()
    # давно закончившийся (основное было закрыто)
    pg = page(sn4({'rid': 'R4', 'phase': 'set', 't0': now_ms - 7200000, 'end': now_ms - 3600000, 'total': 900000, 'paused': None, 'task': ''}))
    pg.wait_for_timeout(500); o = ops(pg)
    chk('подход, закончившийся час назад: сразу td с реальным временем окончания, счёт 3/4, зависшего таймера нет', len(o) == 1 and o[0]['k'] == 'td' and o[0]['t'] == now_ms - 3600000 and js(pg, "document.querySelector('[data-t=set]')!==null") and js(pg, "document.querySelector('#tm b').textContent") == '3/4', o)
    pg.context.close()
    # окончание перерыва не увеличивает счёт
    pg = page(sn4({'rid': 'R5', 'phase': 'break', 't0': now_ms - 300000, 'end': now_ms + 1000, 'total': 300000, 'paused': None, 'task': ''}))
    pg.wait_for_timeout(2500)
    o = ops(pg)
    chk('перерыв закончился: td ph=break, счёт подходов не меняется (2/4), сообщение «Перерыв закончился»', len(o) == 1 and o[0]['ph'] == 'break' and js(pg, "document.querySelector('#tm b').textContent") == '2/4' and 'Перерыв закончился' in js(pg, "document.querySelector('#tm .ok').textContent"), o)
    pg.context.close()
    # производительность и вёрстка
    pg = page(sn4({'rid': 'R6', 'phase': 'set', 't0': now_ms, 'end': now_ms + 900000, 'total': 900000, 'paused': None, 'task': ''}))
    js(pg, "window.__mark=document.querySelector('#list .m')"); pg.wait_for_timeout(2300)
    chk('секундный тик не перерисовывает список (узел тот же)', js(pg, "window.__mark===document.querySelector('#list .m')"))
    t = js(pg, "(()=>{const t=performance.now();for(let i=0;i<100;i++)RSLite.tick();return (performance.now()-t)/100})()")
    chk('один тик таймера: %.2f мс (≤ 2)' % t, t <= 2, t)
    r = js(pg, "(()=>{const a=[...document.querySelectorAll('#tm button')].map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});return Math.min(...a)})()")
    chk('кнопки таймера ≥ 44 px (минимум %.0f)' % r, r >= 44, r)
    chk('390 px: четыре кнопки таймера в одной строке', js(pg, "new Set([...document.querySelectorAll('#tm .r:last-child .tb')].map(e=>Math.round(e.getBoundingClientRect().top))).size") == 1)
    chk('390 px: горизонтальной прокрутки нет', js(pg, "document.documentElement.scrollWidth<=innerWidth+1"))
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s4-running.png'))
    chk('ошибок страницы нет', not pg.errs, pg.errs); pg.context.close()
    pg = page(sn4(), 390, 844, True); pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s4-idle.png')); pg.context.close()
    now_ms = int(time.time() * 1000)
    pg = page(sn4({'rid': 'R7', 'phase': 'break', 't0': now_ms, 'end': now_ms + 300000, 'total': 300000, 'paused': None, 'task': ''}), 1440, 900, False)
    pg.click('[data-t=p1]'); chk('ПК (мышь): +1 мин работает', abs(tt(pg) - 360) <= 2, tt(pg))
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s4-desktop.png')); pg.context.close()
    b.close()
print('\nИтого: %d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
