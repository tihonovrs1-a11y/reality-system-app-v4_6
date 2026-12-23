# Тесты этапа 3: сворачивание миссий и подзадач. Запуск: python3 tests/lite-s3-browser.py   (из каталога lite/)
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
def js(pg, e): return pg.evaluate(e)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    def page(sn=None, w=390, h=844, touch=True, ui=None):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
        pg = c.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:150]))
        pg.on('console', lambda m: pg.errs.append(m.text[:150]) if m.type == 'error' else None)
        if sn is not None:
            c.add_init_script("if(!localStorage.getItem('rsl_seed')){localStorage.setItem('rsl_seed','1');localStorage.setItem('rsl_snap',%s)%s}" % (
                json.dumps(json.dumps(sn)), (";localStorage.setItem('rsl_ui',%s)" % json.dumps(json.dumps(ui))) if ui else ''))
        pg.goto(URL); return pg
    size = os.path.getsize(os.path.join(ROOT, 'index.html'))
    chk('размер index.html ≤ 64 КБ (бюджет на время этапа 3, вернуть к 50 после этапа 4) (сейчас %.1f КБ)' % (size / 1024), size <= 64 * 1024)
    pg = page(snap())
    chk('по умолчанию всё развёрнуто: 6 подзадач видны, миссии не свёрнуты', js(pg, "document.querySelectorAll('.st').length") == 6 and js(pg, "document.querySelectorAll('.m.c').length") == 0)
    chk('подпись кнопки «Свернуть всё»', js(pg, "document.getElementById('bulk').textContent") == 'Свернуть всё')
    # уровень 1: миссия
    pg.tap('[data-q=q_morning] .mt')
    st = js(pg, "(()=>{const m=document.querySelector('[data-q=q_morning]');return{c:m.classList.contains('c'),sub:m.querySelectorAll('.st').length,sh:m.querySelectorAll('.sh').length,mm:m.querySelectorAll('.mm').length,chips:[...m.querySelectorAll('.chip')].map(e=>e.textContent),ex:m.querySelector('.mt').getAttribute('aria-expanded'),ops:JSON.parse(localStorage.rsl_ops||'[]').length,ui:JSON.parse(localStorage.rsl_ui)}})()")
    chk('нажатие на название сворачивает миссию: подзадач и строки «Подзадачи» нет, подпись-счёт в чипе 0/3, операций не создано, aria-expanded=false', st['c'] and st['sub'] == 0 and st['sh'] == 0 and st['mm'] == 0 and '0/3' in st['chips'] and st['ex'] == 'false' and st['ops'] == 0 and st['ui']['cm'].get('q_morning') == 1, st)
    chk('другие миссии не затронуты (5 подзадач остались)', js(pg, "document.querySelectorAll('.st').length") == 3 and js(pg, "document.querySelectorAll('.m.c').length") == 1)
    pg.tap('[data-q=q_morning] .cv')
    chk('стрелка справа разворачивает обратно', js(pg, "document.querySelectorAll('[data-q=q_morning] .st').length") == 3 and not js(pg, "document.querySelector('[data-q=q_morning]').classList.contains('c')"))
    pg.tap('[data-q=q_morning] .cv')
    # флажок в свёрнутой миссии работает
    pg.tap('[data-q=q_morning] .mh .ck')
    st = js(pg, "({d:document.querySelector('[data-q=q_morning]').classList.contains('d'),c:document.querySelector('[data-q=q_morning]').classList.contains('c'),ops:JSON.parse(localStorage.rsl_ops),chip:document.querySelector('[data-q=q_morning] .chip').textContent})")
    chk('флажок свёрнутой миссии выполняет её (операция q d=1), миссия остаётся свёрнутой, чип 3/3', st['d'] and st['c'] and len(st['ops']) == 1 and st['ops'][0]['k'] == 'q' and st['ops'][0]['d'] == 1 and st['chip'] == '3/3', st)
    pg.tap('[data-q=q_morning] .mt')
    chk('после разворота подзадачи выполненной миссии отмечены', js(pg, "[...document.querySelectorAll('[data-q=q_morning] .st')].every(e=>e.classList.contains('d'))"))
    pg.tap('[data-q=q_morning] .mh .ck')  # снять
    # миссия без подзадач
    pg.tap('[data-q=q_voice] .mt')
    st = js(pg, "(()=>{const m=document.querySelector('[data-q=q_voice]');return{c:m.classList.contains('c'),sh:m.querySelectorAll('.sh').length,chips:m.querySelectorAll('.chip').length,nw:getComputedStyle(m.querySelector('.mn')).whiteSpace}})()")
    chk('миссия без подзадач сворачивается в одну строку (без «Подзадачи», без чипа-счёта)', st['c'] and st['sh'] == 0 and st['chips'] == 1 and st['nw'] == 'nowrap', st)
    pg.tap('[data-q=q_voice] .mt')
    # уровень 2: список подзадач
    pg.tap('[data-q=q_morning] .sh')
    st = js(pg, "(()=>{const m=document.querySelector('[data-q=q_morning]');return{cs:m.classList.contains('cs'),c:m.classList.contains('c'),sub:m.querySelectorAll('.st').length,sh:m.querySelectorAll('.sh').length,mm:m.querySelector('.mm')&&m.querySelector('.mm').textContent,ex:m.querySelector('.sh').getAttribute('aria-expanded')}})()")
    chk('строка «Подзадачи» сворачивает только список: миссия развёрнута, счёт 0/3 остаётся в подписи, aria-expanded=false', st['cs'] and not st['c'] and st['sub'] == 0 and st['sh'] == 1 and '0/3' in st['mm'] and st['ex'] == 'false', st)
    pg.tap('[data-q=q_morning] .sh')
    chk('повторное нажатие разворачивает список подзадач', js(pg, "document.querySelectorAll('[data-q=q_morning] .st').length") == 3)
    # состояние хранится
    pg.tap('[data-q=q_morning] .sh'); pg.tap('[data-q=q_braid] .mt')
    pg.reload()
    st = js(pg, "({cs:document.querySelector('[data-q=q_morning]').classList.contains('cs'),c:document.querySelector('[data-q=q_braid]').classList.contains('c'),other:document.querySelector('[data-q=q_xss]').classList.contains('c')||document.querySelector('[data-q=q_xss]').classList.contains('cs')})")
    chk('после перезагрузки сворачивание обоих уровней сохраняется (список подзадач одной, миссия другой)', st['cs'] and st['c'] and not st['other'], st)
    # свёрнутая миссия «помнит» список: развернуть миссию → список по-прежнему свёрнут
    pg.tap('[data-q=q_morning] .sh')
    pg.tap('[data-q=q_morning] .sh')
    # массовое
    pg.tap('#bulk')
    st = js(pg, "({c:document.querySelectorAll('.m.c').length,m:document.querySelectorAll('.m').length,sub:document.querySelectorAll('.st').length,lbl:document.getElementById('bulk').textContent})")
    chk('«Свернуть всё»: все 4 миссии свёрнуты, подзадач на экране нет, подпись «Развернуть всё»', st['c'] == 4 and st['m'] == 4 and st['sub'] == 0 and st['lbl'] == 'Развернуть всё', st)
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s3-collapsed.png'))
    pg.tap('#bulk')
    st = js(pg, "({c:document.querySelectorAll('.m.c,.m.cs').length,sub:document.querySelectorAll('.st').length,ui:JSON.parse(localStorage.rsl_ui)})")
    chk('«Развернуть всё»: всё развёрнуто, включая списки подзадач; в хранилище пусто', st['c'] == 0 and st['sub'] == 6 and not st['ui']['cm'] and not st['ui']['cs'], st)
    chk('кнопка «Свернуть всё» не меняет фильтр', js(pg, "document.querySelector('#tabs .on').dataset.f") == 'all')
    # фильтр + свёрнутость
    pg.tap('[data-q=q_xss] .mt'); pg.tap('#tabs [data-f=left]')
    chk('фильтр «Осталось» сохраняет свёрнутость миссий', js(pg, "document.querySelector('[data-q=q_xss]').classList.contains('c')") and js(pg, "document.querySelector('#tabs .on').dataset.f") == 'left')
    pg.tap('#tabs [data-f=all]')
    # экранирование в свёрнутом виде
    pg.reload()
    chk('экранирование в свёрнутой миссии: HTML показан текстом, скрипт не выполнился', js(pg, "window.__xss") is None and '<img' in js(pg, "document.querySelector('[data-q=q_xss] .mn').textContent"))
    # чистка устаревших id
    s2 = snap(); s2['q'] = [q for q in s2['q'] if q['id'] != 'q_xss']
    pg.evaluate("s=>RSLite.setSnap(s)", s2)
    ui = js(pg, "JSON.parse(localStorage.rsl_ui)")
    chk('новый срез без миссии: её запись о сворачивании удалена из хранилища', 'q_xss' not in ui['cm'] and 'q_xss' not in ui['cs'], ui)
    # цели касания
    pg.evaluate("RSLite.paint()")
    r = js(pg, "(()=>{const a=[...document.querySelectorAll('.mh>.mt,.cv,.sh,#bulk,#tabs [data-f]')].map(e=>e.getBoundingClientRect().height);return Math.min(...a)})()")
    chk('высота целей касания (название, стрелка, «Подзадачи», кнопки) ≥ 34 px (минимум %.0f; фильтры 34, как в этапе 2)' % r, r >= 34, r)
    r = js(pg, "(()=>{const a=[...document.querySelectorAll('.mh>.mt,.cv,.ck')].map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});return Math.min(...a)})()")
    chk('флажки, название и стрелка миссии ≥ 44 px (минимум %.0f)' % r, r >= 44, r)
    chk('горизонтальной прокрутки нет (390 px)', js(pg, "document.documentElement.scrollWidth<=innerWidth+1"))
    chk('ошибок страницы нет', not pg.errs, pg.errs)
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s3-expanded.png'))
    pg.context.close()
    # большой список
    pg = page(snap(n=120))
    t0 = js(pg, "(()=>{const t=performance.now();RSLite.paint();return performance.now()-t})()")
    js(pg, "document.getElementById('bulk').click()")
    t1 = js(pg, "(()=>{const t=performance.now();document.getElementById('bulk').click();return performance.now()-t})()")
    t2 = js(pg, "(()=>{const t=performance.now();document.querySelector('[data-q=q7] .mt').click();return performance.now()-t})()")
    chk('120 миссий: отрисовка %.0f мс, «Развернуть всё» %.0f мс, сворачивание одной %.0f мс (каждое ≤ 60)' % (t0, t1, t2), max(t0, t1, t2) <= 60, (t0, t1, t2))
    chk('120 миссий: ошибок нет', not pg.errs, pg.errs)
    pg.context.close()
    # ПК
    pg = page(snap(), 1440, 900, False)
    pg.click('[data-q=q_morning] .mt'); pg.click('[data-q=q_braid] .sh')
    st = js(pg, "({c:document.querySelector('[data-q=q_morning]').classList.contains('c'),cs:document.querySelector('[data-q=q_braid]').classList.contains('cs')})")
    chk('ПК (мышь): оба уровня сворачиваются щелчком', st['c'] and st['cs'], st)
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s3-desktop.png')); pg.context.close()
    b.close()
print('\nИтого: %d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
