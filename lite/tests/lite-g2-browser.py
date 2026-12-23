# Тесты G2: полный таймер подходов, привязанный к целям. Запуск: python3 tests/lite-g2-browser.py   (из каталога lite/)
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
def ops(pg): return js(pg, "JSON.parse(localStorage.rsl_ops||'[]')")
NOW = lambda: int(time.time() * 1000)
def sn(t=None, w=None):
    s = snap(); s['w'] = w or {'target': 4, 'done': 1, 'min': 25, 'len': 15, 'brk': 5, 'log': []}
    if t is not None: s['t'] = t
    return s
def run(rid, ends_in, phase='set', task='Монтаж', total=600000, paused=None):
    n = NOW(); return {'rid': rid, 'phase': phase, 't0': n - total, 'end': n + ends_in, 'total': total, 'paused': paused, 'task': task}
def goals(*specs):
    return {'v': 1, 'cur': None, 'n': len(specs), 'list': [{'id': 'd-g%d' % (i + 1), 't': t, 'n': n, 'd': d, 'x': 1 if d >= n else 0} for i, (t, n, d) in enumerate(specs)]}
G2 = lambda: goals(('Монтаж', 3, 0), ('Письма', 2, 0))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    def page(s=None, g=None, gs=None, tr=None, w=390, h=844, touch=True):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
        pg = c.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:150]))
        code = "if(!localStorage.getItem('rsl_seed')){localStorage.setItem('rsl_seed','1');"
        if s is not None: code += "localStorage.setItem('rsl_snap',%s);" % json.dumps(json.dumps(s))
        if g is not None: code += "localStorage.setItem('rsl_goals',%s);" % json.dumps(json.dumps(g))
        gs = dict(gs or {}); code += "localStorage.setItem('rsl_gs',%s);" % json.dumps(json.dumps(gs))
        if tr is not None: code += "localStorage.setItem('rsl_tr',%s);" % json.dumps(json.dumps(tr))
        c.add_init_script(code + "}")
        pg.goto(URL); return pg
    size = os.path.getsize(os.path.join(ROOT, 'index.html'))
    chk('размер index.html ≤ 64 КБ (бюджет на время этапа 3, вернуть к 50 после этапа 4) (сейчас %.1f КБ)' % (size / 1024), size <= 64 * 1024)
    # 1. простой с целями
    pg = page(sn(), G2())
    st = js(pg, "({goal:document.querySelector('#tm .gl2').textContent,inp:!!document.getElementById('tk'),sm:document.querySelector('#tm .sm').textContent,btns:[...document.querySelectorAll('#tm .tb')].map(e=>e.textContent)})")
    chk('простой с целями: «🎯 Монтаж · подход 1 из 3», поля ввода нет, сводка «1 подход · 25 мин · целей 0/2»', 'Монтаж' in st['goal'] and 'подход 1 из 3' in st['goal'] and not st['inp'] and st['sm'] == 'Сегодня: 1 подход · 25 мин · целей 0/2' and st['btns'] == ['▶ Подход', 'Перерыв 5 мин', '⏱ Секундомер на задачу'], st)
    # 2. старт
    pg.tap('[data-t=set]'); pg.wait_for_timeout(300)
    o = ops(pg); rid = o[0]['id']
    st = js(pg, "({lab:document.querySelector('#tm .lb').textContent,task:document.querySelector('#tm .tkn').textContent,tr:RSLite.S.tr,cur:document.querySelector('#gl .g.cur .mn').textContent})")
    chk('старт: ts с задачей = названию цели, g = id цели; подпись «Подход 1 из 3»; привязка сохранена', o[0]['k'] == 'ts' and o[0]['task'] == 'Монтаж' and o[0]['g'] == 'd-g1' and o[0]['len'] == 15 and st['lab'] == 'Подход 1 из 3' and st['task'] == 'Монтаж' and st['tr'][rid]['g'] == 'd-g1', (o, st))
    # ack от основного: таймер приходит из среза без g, подпись сохраняется
    s2 = sn({'rid': rid, 'phase': 'set', 't0': NOW(), 'end': NOW() + 900000, 'total': 900000, 'paused': None, 'task': 'Монтаж'}); s2['at'] += 5000; s2['ack'] = [rid]
    pg.evaluate("s=>RSLite.setSnap(s)", s2); pg.wait_for_timeout(200)
    chk('после подтверждения основным (срез без g) подпись «Подход 1 из 3» сохраняется', js(pg, "document.querySelector('#tm .lb').textContent") == 'Подход 1 из 3')
    pg.context.close()
    # 3. завершение: цель +1, автоперерыв
    pg = page(sn(run('R1', 1500)), G2(), None, {'R1': {'g': 'd-g1', 'lb': 0}}); pg.wait_for_timeout(3200)
    o = ops(pg)
    st = js(pg, "({chip:document.querySelector('#gl .g .chip').textContent,lab:document.querySelector('#tm .lb').textContent,ser:JSON.parse(localStorage.rsl_gs).ser,tr:JSON.parse(localStorage.rsl_tr)})")
    chk('завершение: td (rid R1, g цели, 10 мин), затем авто-перерыв 5 мин; цель 1/3; серия = 1; привязка очищена', [x['k'] for x in o] == ['td', 'ts'] and o[0]['g'] == 'd-g1' and o[0]['min'] == 10 and o[1]['ph'] == 'break' and o[1]['len'] == 5 and not o[1].get('lb') and st['chip'] == '1/3' and st['lab'] == 'Перерыв' and st['ser'] == 1 and 'R1' not in st['tr'], (o, st))
    pg.context.close()
    # 4. длинный перерыв после серии
    pg = page(sn(run('R2', 1500)), G2(), {'every': 2, 'ser': 1, 'serDay': time.strftime('%Y-%m-%d')}, {'R2': {'g': 'd-g1', 'lb': 0}}); pg.wait_for_timeout(3200)
    o = ops(pg)
    chk('вторая в серии из 2: перерыв длинный (15 мин, lb=1), подпись «Длинный перерыв», серия обнулена', o[1]['len'] == 15 and o[1]['lb'] == 1 and js(pg, "document.querySelector('#tm .lb').textContent") == 'Длинный перерыв' and js(pg, "JSON.parse(localStorage.rsl_gs).ser") == 0 and js(pg, "document.title").endswith('Длинный перерыв'), o)
    pg.context.close()
    # 5. цель выполнена, автопереход
    pg = page(sn(run('R3', 1500)), goals(('Первая', 1, 0), ('Вторая', 2, 0)), None, {'R3': {'g': 'd-g1', 'lb': 0}}); pg.wait_for_timeout(3200)
    st = js(pg, "({d:document.querySelector('#gl .g').classList.contains('d'),chip:document.querySelector('#gl .g .chip').textContent,cur:document.querySelector('#gl .g.cur .mn').textContent,hd:document.querySelector('#gl .gt .chip').textContent,rn:document.querySelectorAll('#gl .g .rn').length})")
    chk('цель с 1 подходом выполнена (1/1), текущей стала «Вторая», шапка 1/2, ▶ только у невыполненной', st['d'] and st['chip'] == '1/1' and st['cur'] == 'Вторая' and st['hd'] == '1/2' and st['rn'] == 1, st)
    pg.context.close()
    # 6. все цели выполнены: перерыв не запускается
    pg = page(sn(run('R4', 1500)), goals(('Единственная', 1, 0)), None, {'R4': {'g': 'd-g1', 'lb': 0}}); pg.wait_for_timeout(3200)
    o = ops(pg); msg = js(pg, "document.querySelector('#tm .ok').textContent")
    chk('все цели выполнены: только td, авто-перерыва нет, сообщение с 🎉', [x['k'] for x in o] == ['td'] and 'Все цели выполнены 🎉' in msg and js(pg, "!!document.querySelector('[data-t=set]')"), (o, msg))
    pg.context.close()
    # 7. автоперерыв выключен + длинный по кнопке
    pg = page(sn(run('R5', 1500)), G2(), {'auto': 0, 'every': 1}, {'R5': {'g': 'd-g1', 'lb': 0}}); pg.wait_for_timeout(3200)
    lab = js(pg, "document.querySelector('[data-t=brk]').textContent")
    chk('автоперерыв выкл: только td; кнопка предлагает «Длинный перерыв 15 мин»', [x['k'] for x in ops(pg)] == ['td'] and lab == 'Длинный перерыв 15 мин', (ops(pg), lab))
    pg.tap('[data-t=brk]'); o = ops(pg)
    chk('кнопка запускает длинный перерыв (len 15, lb=1); флаг снят', o[-1]['ph'] == 'break' and o[-1]['len'] == 15 and o[-1]['lb'] == 1 and js(pg, "JSON.parse(localStorage.rsl_gs).nextLong") == 0)
    pg.context.close()
    # 8. автозапуск следующего подхода после перерыва
    pg = page(sn(run('RB', 1500, 'break', '', 300000)), G2(), {'next': 1}); pg.wait_for_timeout(3200)
    o = ops(pg)
    chk('«следующий подход сам»: после перерыва td(break) и ts(set) для текущей цели', [x['k'] for x in o] == ['td', 'ts'] and o[1]['ph'] == 'set' and o[1]['g'] == 'd-g1' and o[1]['task'] == 'Монтаж', o)
    pg.context.close()
    # 9. запоздалое завершение
    pg = page(sn(run('R6', -120000)), G2(), None, {'R6': {'g': 'd-g2', 'lb': 0}}); pg.wait_for_timeout(800)
    o = ops(pg)
    chk('подход закончился 2 мин назад: td отправлен, цель «Письма» 1/2, авто-перерыв не запускается (опоздали)', [x['k'] for x in o] == ['td'] and js(pg, "document.querySelectorAll('#gl .g .chip')[1].textContent") == '1/2', o)
    pg.context.close()
    # 10. без целей — как раньше
    pg = page(sn(run('R7', 1500, 'set', 'Просто работа')), None); pg.wait_for_timeout(3200)
    o = ops(pg)
    chk('без целей: td и авто-перерыв, цели не затронуты, поле «Над чем работаете» на месте после перерыва', [x['k'] for x in o] == ['td', 'ts'] and js(pg, "RSLite.G.list.length") == 0, o)
    pg.context.close()
    # 11. «Без цели»
    pg = page(sn(), G2())
    pg.tap('[data-t=nog]')
    chk('«Без цели»: появилось поле ввода, подпись кнопки «К целям»', js(pg, "!!document.getElementById('tk')") and js(pg, "document.querySelector('[data-t=nog]').textContent") == 'К целям')
    pg.fill('#tk', 'Свободная задача'); pg.tap('[data-t=set]'); o = ops(pg)
    chk('свободный подход: ts с введённой задачей, без g', o[0]['task'] == 'Свободная задача' and 'g' not in o[0], o)
    pg.context.close()
    # 12. ▶ в строке цели
    pg = page(sn(), G2())
    pg.tap('#gl .g[data-gi="d-g2"] .rn'); pg.wait_for_timeout(300); o = ops(pg)
    chk('▶ у цели «Письма»: ts с g=d-g2, текущая цель переключилась, «Подход 1 из 2»', o[0]['g'] == 'd-g2' and o[0]['task'] == 'Письма' and js(pg, "RSLite.G.cur") == 'd-g2' and js(pg, "document.querySelector('#tm .lb').textContent") == 'Подход 1 из 2', o)
    pg.context.close()
    # 13. настройки
    pg = page(sn(), G2())
    pg.tap('[data-t=gs]')
    pg.tap('[data-gs="b-"]'); pg.tap('[data-gs="l+"]'); pg.tap('[data-gs="e+"]'); pg.tap('[data-gs=au]')
    gs = js(pg, "JSON.parse(localStorage.rsl_gs)")
    chk('настройки: перерыв 4, длинный 20, длинный после 5, автоперерыв выкл; кнопка «Перерыв 4 мин»', gs['brk'] == 4 and gs['lbrk'] == 20 and gs['every'] == 5 and gs['auto'] == 0 and js(pg, "document.querySelector('[data-t=brk]').textContent") == 'Перерыв 4 мин', gs)
    pg.reload(); pg.wait_for_timeout(300)
    chk('настройки сохраняются после перезагрузки', js(pg, "JSON.parse(localStorage.rsl_gs).lbrk") == 20 and js(pg, "document.querySelector('[data-t=brk]').textContent") == 'Перерыв 4 мин')
    pg.tap('[data-t=gs]'); pg.tap('[data-t=brk]'); o = ops(pg)
    chk('ручной перерыв берёт длину из настроек (4 мин)', o[-1]['ph'] == 'break' and o[-1]['len'] == 4, o)
    pg.context.close()
    # 14. сводка, цели касания, вёрстка
    pg = page(sn(run('R8', 1500)), G2(), None, {'R8': {'g': 'd-g1', 'lb': 0}}); pg.wait_for_timeout(3200)
    pg.tap('[data-t=tx]')
    sm = js(pg, "document.querySelector('#tm .sm').textContent")
    chk('сводка дня после подхода: «2 подхода · 35 мин · целей 0/2» (серверные 25 мин + 10 мин подхода)', sm == 'Сегодня: 2 подхода · 35 мин · целей 0/2', sm)
    r = js(pg, "(()=>{const a=[...document.querySelectorAll('#tm .tb,#tm .stp button,#gl .g .rn,#gl .g .ck')].map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});return Math.min(...a)})()")
    chk('кнопки таймера и ▶ у целей ≥ 44 px (минимум %.0f)' % r, r >= 44, r)
    pg.tap('[data-t=gs]')
    chk('390 px: горизонтальной прокрутки нет (с настройками)', js(pg, "document.documentElement.scrollWidth<=innerWidth+1"))
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-g2-idle.png'))
    chk('ошибок страницы нет', not pg.errs, pg.errs); pg.context.close()
    pg = page(sn(run('R9', 900000, 'set', 'Монтаж', 1500000)), G2(), None, {'R9': {'g': 'd-g1', 'lb': 0}})
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-g2-running.png')); pg.context.close()
    b.close()
print('\nИтого: %d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
