# Тесты G3: цели и прогресс между устройствами (два Lite через поддельный Gist). Запуск: python3 tests/lite-g3-sync.py   (из каталога lite/)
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
GIST = {'files': {}, 'patches': 0, 'gets': 0}
HD = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
def api(route):
    r = route.request; u = r.url
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=HD)
    ua = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    if '/gists/LG' in u:
        if r.method == 'PATCH':
            for k, v in json.loads(r.post_data)['files'].items(): GIST['files'][k] = v['content']
            GIST['patches'] += 1
        else: GIST['gets'] += 1
        return route.fulfill(status=200, content_type='application/json', headers=HD, body=json.dumps({'id': 'LG', 'updated_at': ua, 'files': {k: {'content': v} for k, v in GIST['files'].items()}}))
    return route.fulfill(status=404, content_type='application/json', headers=HD, body='{}')
def gl(pg): return js(pg, "RSLite.G.list.map(g=>[g.t,g.n,g.d,g.x])")
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    def dev(cfg=True, goals=None):
        c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        c.route('https://api.github.com/**', api)
        code = "if(!localStorage.getItem('rsl_seed')){localStorage.setItem('rsl_seed','1');"
        if cfg: code += "localStorage.setItem('rsl_cfg',%s);" % json.dumps(json.dumps({'t': 'tok', 'g': 'LG'}))
        if goals is not None: code += "localStorage.setItem('rsl_goals',%s);" % json.dumps(json.dumps(goals))
        c.add_init_script(code + "}")
        pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:150])); pg.goto(URL); pg.wait_for_timeout(300); return pg
    def settle(*pgs):
        pgs[0].wait_for_timeout(1500)
        for q in pgs: js(q, "RSLite.sync.pull()")
        pgs[0].wait_for_timeout(200)
    size = os.path.getsize(os.path.join(ROOT, 'index.html'))
    chk('размер index.html ≤ 56 КБ (бюджет на время этапа 3, вернуть к 50 после этапа 4) (сейчас %.1f КБ)' % (size / 1024), size <= 56 * 1024)
    A = dev(); B = dev()
    chk('два устройства имеют разные id', js(A, "RSLite.dev") != js(B, "RSLite.dev"))
    # 1. список с A появляется на B
    A.tap('[data-g=paste]'); A.fill('#gta', 'Монтаж ×3\nПисьма (2)\nЗвонки'); A.tap('#gadd'); settle(A, B)
    chk('список, вставленный на A, появился на B (те же id, порядок, подходы)', gl(B) == [['Монтаж', 3, 0, 0], ['Письма', 2, 0, 0], ['Звонки', 1, 0, 0]] and js(A, "RSLite.G.list.map(g=>g.id)") == js(B, "RSLite.G.list.map(g=>g.id)"), (gl(A), gl(B)))
    gk = sorted(k for k in GIST['files'] if 'goals-' in k)
    chk('файл целей в Gist один (устройства A), без чужих записей; ops-файлы (рукопожатие) пустые', len(gk) == 1 and all(json.loads(v)['ops'] == [] for k, v in GIST['files'].items() if 'ops-' in k), list(GIST['files']))
    ids = js(A, "RSLite.G.list.map(g=>g.id)")
    # 2. одновременные подходы на двух устройствах складываются
    js(A, "RSLite.gcount(RSLite.G.list[0])"); js(B, "RSLite.gcount(RSLite.G.list[0])"); settle(A, B)
    chk('одновременно по +1 на A и B: у обоих «Монтаж» 2/3 (счётчики по устройствам складываются)', gl(A)[0][2] == 2 and gl(B)[0][2] == 2, (gl(A), gl(B)))
    js(A, "RSLite.gcount(RSLite.G.list[0])"); settle(A, B)
    chk('третий подход на A: цель выполнена на обоих (3/3, x=1)', gl(A)[0][2:] == [3, 1] and gl(B)[0][2:] == [3, 1], (gl(A), gl(B)))
    # 3. правка названия: побеждает более поздняя
    A.tap('#gl .g[data-gi="%s"] .ed' % ids[1]); A.fill('#gl .gi', 'Письма (А)'); A.tap('[data-g=ok]'); A.wait_for_timeout(1300)
    B.tap('#gl .g[data-gi="%s"] .ed' % ids[1]); B.fill('#gl .gi', 'Письма (Б)'); B.tap('[data-g=ok]'); settle(A, B)
    chk('одну цель переименовали на A, затем на B: у обоих название B (последняя правка)', gl(A)[1][0] == 'Письма (Б)' and gl(B)[1][0] == 'Письма (Б)', (gl(A), gl(B)))
    # 4. разные цели правят независимо
    A.tap('#gl .g[data-gi="%s"] .ed' % ids[2]); A.tap('[data-g="n+"]'); A.tap('[data-g=ok]')
    B.tap('#gl .g[data-gi="%s"] .ed' % ids[0]); B.fill('#gl .gi', 'Монтаж видео'); B.tap('[data-g=ok]'); settle(A, B)
    chk('A поменяла подходы у «Звонки», B переименовала «Монтаж»: оба изменения у обоих', gl(A) == gl(B) and gl(A)[2][1] == 2 and gl(A)[0][0] == 'Монтаж видео', (gl(A), gl(B)))
    # 5. порядок
    A.tap('#gl .g[data-gi="%s"] .ed' % ids[2]); A.tap('[data-g=up]'); A.tap('[data-g=up]'); A.tap('[data-g=ok]'); settle(A, B)
    chk('порядок: «Звонки» поднята на A — на B тот же порядок', [x[0] for x in gl(B)][0] == 'Звонки' and [x[0] for x in gl(A)] == [x[0] for x in gl(B)], gl(B))
    # 6. удаление
    A.tap('#gl .g[data-gi="%s"] .ed' % ids[1]); A.tap('[data-g=del]'); A.tap('[data-g=del]'); settle(A, B)
    chk('удаление на A: у B цель исчезла; запись-«надгробие» хранится, повторного воскрешения нет', len(gl(B)) == 2 and js(B, "RSLite.G.tomb.length") == 1 and js(A, "RSLite.G.tomb.length") == 1)
    settle(A, B)
    chk('после ещё одного обмена цель не вернулась', len(gl(A)) == 2 and len(gl(B)) == 2)
    # 7. снятие отметки = новая эпоха, сброс прогресса у всех
    B.tap('#gl .g[data-gi="%s"] .ck' % ids[0]); settle(A, B)
    chk('«Монтаж видео» была 3/3: снятие отметки на B сбрасывает прогресс и на A (новая эпоха) (0/3, не выполнена)', js(A, "RSLite.G.list.find(g=>g.id==='%s').d" % ids[0]) == 0 and js(B, "RSLite.G.list.find(g=>g.id==='%s').d" % ids[0]) == 0 and not js(B, "RSLite.G.list.find(g=>g.id==='%s').x" % ids[0]), (gl(A), gl(B)))
    # 8. отметка «выполнено» вручную
    A.tap('#gl .g[data-gi="%s"] .ck' % ids[0]); settle(A, B)
    chk('вручную отмечено на A → на B выполнено (3/3)', gl(B)[1][2:] == [3, 1] or [g for g in gl(B) if g[0] == 'Монтаж видео'][0][2:] == [3, 1], gl(B))
    # 9. заменить список
    A.tap('[data-g=paste]'); A.fill('#gta', 'Новая цель ×2'); A.tap('#grep'); A.tap('#grep'); settle(A, B)
    chk('«Заменить список» на A: у B ровно одна новая цель, старые не вернулись', gl(B) == [['Новая цель', 2, 0, 0]] and gl(A) == gl(B), (gl(A), gl(B)))
    # 10. покой: повторные обмены ничего не пишут
    settle(A, B); n0 = GIST['patches']; settle(A, B); settle(A, B)
    chk('в покое повторный обмен не создаёт записей (PATCH: %d → %d)' % (n0, GIST['patches']), GIST['patches'] == n0, (n0, GIST['patches']))
    chk('слияние идемпотентно: повторная вставка чужих записей ничего не меняет', js(B, "RSLite.gmerge(JSON.parse(localStorage.rsl_goals).list)") is False)
    chk('в Gist ровно два файла целей (по одному на устройство); ops-файлы пусты', len([k for k in GIST['files'] if 'goals-' in k]) == 2 and all(json.loads(v)['ops'] == [] for k, v in GIST['files'].items() if 'ops-' in k), list(GIST['files']))
    chk('ошибок страницы нет', not A.errs and not B.errs, (A.errs, B.errs))
    A.context.close(); B.context.close()
    # 11. старый формат (этап G1) переезжает
    old = {'v': 1, 'list': [{'id': 'x-g1', 't': 'Старая', 'n': 3, 'd': 2, 'x': 0}, {'id': 'x-g2', 't': 'Готовая', 'n': 1, 'd': 1, 'x': 1}], 'cur': None, 'n': 2}
    C = dev(True, old); settle(C)
    st = js(C, "RSLite.G.list.map(g=>({t:g.t,d:g.d,x:g.x,o:g.o,e:g.e,c:g.c}))")
    chk('старые цели (v1) переехали: счётчики по устройству, порядок, эпоха; прогресс 2/3 сохранён', st[0]['d'] == 2 and sum(st[0]['c'].values()) == 2 and st[0]['o'] == 1 and st[1]['x'] == 1 and st[1]['o'] == 2, st)
    chk('и ушли в Gist файлом целей устройства', any(k.startswith('reality-system-lite-goals-') and 'Старая' in v for k, v in GIST['files'].items()))
    C.context.close()
    # 12. без подключения сеть не трогаем
    g0 = GIST['patches'] + GIST['gets']
    D = dev(False); D.tap('[data-g=paste]'); D.fill('#gta', 'Одна\nДве'); D.tap('#gadd'); D.wait_for_timeout(1500)
    chk('без подключения цели работают локально и не делают сетевых запросов', len(gl(D)) == 2 and GIST['patches'] + GIST['gets'] == g0, (g0, GIST['patches'] + GIST['gets']))
    D.context.close()
    b.close()
print('\nИтого: %d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
