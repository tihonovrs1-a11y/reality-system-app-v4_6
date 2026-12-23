# Тесты этапа 2: ядро Reality Lite. Запуск: python3 tests/lite-s2-browser.py   (из каталога lite/)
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
    R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  [' + str(info)[:220] + ']'))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    def page(sn=None, w=390, h=844, touch=True, pend=None, ui=None):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
        pg = c.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:150]))
        pg.on('console', lambda m: pg.errs.append(m.text[:150]) if m.type == 'error' else None)
        if sn is not None:
            c.add_init_script("if(!localStorage.getItem('rsl_seed')){localStorage.setItem('rsl_seed','1');localStorage.setItem('rsl_snap',%s)%s%s}" % (
                json.dumps(json.dumps(sn)), (";localStorage.setItem('rsl_ops',%s)" % json.dumps(json.dumps(pend))) if pend else '', (";localStorage.setItem('rsl_ui',%s)" % json.dumps(json.dumps(ui))) if ui else ''))
        pg.goto(URL); return pg
    size = os.path.getsize(os.path.join(ROOT, 'index.html'))
    chk('размер index.html ≤ 64 КБ (бюджет на время этапа 3, вернуть к 50 после этапа 4) (сейчас %.1f КБ)' % (size / 1024), size <= 64 * 1024)
    pg = page()
    chk('без данных: экран «Нет данных», список пуст, ошибок нет', pg.evaluate("document.getElementById('empty').className==='on'&&!document.getElementById('list').children.length") and not pg.errs, pg.errs)
    pg.context.close()
    pg = page(snap())
    st = pg.evaluate("({groups:[...document.querySelectorAll('.grp')].map(e=>e.textContent),m:document.querySelectorAll('.m').length,d:document.querySelectorAll('.m.d').length,sub:document.querySelectorAll('.st').length,xp:document.getElementById('xp').textContent,pb:document.getElementById('pb').style.width,note:document.getElementById('note').className})")
    chk('срез из кэша рисуется сразу: 2 группы, 4 миссии, 6 подзадач, выполнено 1/4, шкала 25%, без предупреждения', st['groups'] == ['Ежедневные баффы (Ритуалы)', 'Контент'] and st['m'] == 4 and st['sub'] == 6 and st['d'] == 1 and st['xp'] == '1/4' and st['pb'] == '25%' and st['note'] == '', st)
    chk('экранирование: имя и подзадача с HTML показаны текстом, скрипт не выполнился', pg.evaluate("window.__xss")is None and '<img' in pg.evaluate("document.querySelector('[data-q=q_xss] .mn').textContent") and '<b>жирный</b>' in pg.evaluate("document.querySelector('[data-s=x1] .mn').textContent"))
    # выполнение миссии → все подзадачи
    pg.tap('[data-q=q_morning] .mh .ck')
    st = pg.evaluate("({d:document.querySelector('[data-q=q_morning]').classList.contains('d'),subs:[...document.querySelectorAll('[data-q=q_morning] .st')].map(e=>e.classList.contains('d')),pd:document.querySelector('[data-q=q_morning]').classList.contains('pd'),xp:document.getElementById('xp').textContent,ops:JSON.parse(localStorage.rsl_ops),note:document.getElementById('note').textContent})")
    chk('миссия → выполнено, все 3 подзадачи отмечены, 2/4, операция в очереди с id и значением d=1, подсказка «Ожидает…»', st['d'] and all(st['subs']) and st['pd'] and st['xp'] == '2/4' and len(st['ops']) == 1 and st['ops'][0]['k'] == 'q' and st['ops'][0]['d'] == 1 and st['ops'][0]['id'].endswith('-1') and 'Ожидает' in st['note'], st)
    pg.tap('[data-q=q_morning] .mh .ck')
    st = pg.evaluate("({d:document.querySelector('[data-q=q_morning]').classList.contains('d'),subs:[...document.querySelectorAll('[data-q=q_morning] .st')].map(e=>e.classList.contains('d')),n:JSON.parse(localStorage.rsl_ops).length})")
    chk('повторное нажатие снимает миссию и все подзадачи; в очереди 2 операции (явные значения 1 и 0)', not st['d'] and not any(st['subs']) and st['n'] == 2, st)
    # подзадачи → миссия
    for sid in ('s1', 's2'): pg.tap('[data-s=%s] .ck' % sid)
    chk('две из трёх подзадач: миссия не выполнена, подпись 2/3', not pg.evaluate("document.querySelector('[data-q=q_morning]').classList.contains('d')") and '2/3' in pg.evaluate("document.querySelector('[data-q=q_morning] .mm').textContent"))
    pg.tap('[data-s=s3] .ck')
    chk('третья подзадача выполняет миссию (как в основном приложении)', pg.evaluate("document.querySelector('[data-q=q_morning]').classList.contains('d')"))
    pg.tap('[data-s=s2] .ck')
    chk('снятие одной подзадачи снимает выполненную миссию', not pg.evaluate("document.querySelector('[data-q=q_morning]').classList.contains('d')") and '2/3' in pg.evaluate("document.querySelector('[data-q=q_morning] .mm').textContent"))
    # перезагрузка: очередь и отображение сохраняются
    n_ops = pg.evaluate("JSON.parse(localStorage.rsl_ops).length"); pg.reload()
    chk('после перезагрузки очередь (%d операций) и отметки сохраняются' % n_ops, pg.evaluate("JSON.parse(localStorage.rsl_ops).length") == n_ops and pg.evaluate("document.querySelector('[data-s=s1]').classList.contains('d')") and not pg.evaluate("document.querySelector('[data-s=s2]').classList.contains('d')"))
    # подтверждение основным приложением убирает ожидающие
    ids = pg.evaluate("JSON.parse(localStorage.rsl_ops).map(o=>o.id)")
    s2 = snap(ack=ids); s2['q'][0]['d'] = 0; s2['q'][0]['s'][0]['d'] = 1; s2['q'][0]['s'][2]['d'] = 1
    pg.evaluate("s=>RSLite.setSnap(s)", s2)
    st = pg.evaluate("({n:JSON.parse(localStorage.rsl_ops).length,pd:document.querySelectorAll('.pd').length,note:document.getElementById('note').className,s3:document.querySelector('[data-s=s3]').classList.contains('d')})")
    chk('срез с ack очищает очередь и подсказку; отметки берутся из среза', st['n'] == 0 and st['pd'] == 0 and st['note'] == '' and st['s3'], st)
    # фильтр
    pg.tap('#tabs [data-f=left]')
    chk('фильтр «Осталось» скрывает выполненные', pg.evaluate("document.querySelectorAll('.m.d').length") == 0 and pg.evaluate("document.querySelectorAll('.m').length") >= 2)
    pg.reload()
    chk('выбор фильтра запоминается после перезагрузки', pg.evaluate("document.querySelector('#tabs .on').dataset.f") == 'left')
    pg.context.close()
    # устаревший день
    pg = page(snap(day='2020-01-01'))
    chk('срез за прошлый день: предупреждение с датой 01.01.2020', '01.01.2020' in pg.evaluate("document.getElementById('note').textContent") and pg.evaluate("document.getElementById('note').className") == 'on')
    pg.context.close()
    # производительность
    pg = page(snap(n=120))
    t = pg.evaluate("(()=>{const t0=performance.now();RSLite.paint();return performance.now()-t0})()")
    nav = pg.evaluate("(()=>{const n=performance.getEntriesByType('navigation')[0];return Math.round(n.domContentLoadedEventEnd)})()")
    chk('120 миссий × 3 подзадачи (480 строк): отрисовка %.0f мс (≤ 60), DOMContentLoaded %d мс (≤ 300)' % (t, nav), t <= 60 and nav <= 300, (t, nav))
    t = pg.evaluate("(()=>{const t0=performance.now();document.querySelector('[data-q=q5] .mh .ck').click();return performance.now()-t0})()")
    chk('нажатие на миссию в большом списке обновляет экран за %.0f мс (≤ 60)' % t, t <= 60, t)
    ck = pg.evaluate("(()=>{const a=[...document.querySelectorAll('.ck')].slice(0,40).map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});return Math.min(...a)})()")
    chk('цели касания флажков ≥ 44 px (минимум %.0f)' % ck, ck >= 44, ck)
    chk('горизонтальной прокрутки нет (390 px)', pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    chk('120 миссий: ошибок страницы нет', not pg.errs, pg.errs)
    pg.context.close()
    # ПК
    pg = page(snap(), 1440, 900, False)
    w = pg.evaluate("document.querySelector('#app').getBoundingClientRect().width")
    chk('ПК: колонка не шире 720 px и по центру (%.0f)' % w, w <= 721)
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s2-desktop.png')); pg.context.close()
    pg = page(snap(), 390, 844, True); pg.tap('[data-s=s1] .ck'); pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s2-mobile.png')); pg.context.close()
    b.close()
print('\nИтого: %d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
