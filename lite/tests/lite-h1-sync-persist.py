# Тесты H1: подключение переживает перезапуск; срез с «меньшей» меткой времени принимается; восстановление из IndexedDB; панель состояния. Запуск из lite/: python3 tests/lite-h1-sync-persist.py
import json, os, http.server, threading, functools, time, base64, datetime
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/' % srv.server_address[1]
TODAY = datetime.date.today().isoformat()
HD = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
G = {'files': {}}
R = []
def chk(n, ok, i=''):
    R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  [' + str(i)[:200] + ']'))
def snap(at, d=0): return json.dumps({'v': 1, 'at': at, 'day': TODAY, 'q': [{'id': 'a', 'n': 'Миссия', 'g': 'Г', 'xp': 5, 'a': 'PRO', 'd': d, 's': []}], 'ack': []})
def api(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=HD)
    return route.fulfill(status=200, content_type='application/json', headers=HD, body=json.dumps({'id': 'LG', 'updated_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'files': {k: {'content': v} for k, v in G['files'].items()}}))
link = URL + '#lite=' + base64.b64encode(json.dumps({'t': 'tok', 'g': 'LG'}).encode()).decode()
now_ms = int(time.time() * 1000)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    c.route('https://api.github.com/**', api)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    G['files']['reality-system-lite-snap.json'] = snap(now_ms + 3600000)   # основное с часами на час вперёд
    pg.goto(link); pg.wait_for_timeout(1500)
    chk('подключение по ссылке сохранилось', pg.evaluate("!!localStorage.getItem('rsl_cfg')"))
    chk('срез принят', pg.evaluate("RSLite.S.snap&&RSLite.S.snap.at") == now_ms + 3600000)
    G['files']['reality-system-lite-snap.json'] = snap(now_ms, 1)           # часы основного исправились: метка стала МЕНЬШЕ
    pg.evaluate("RSLite.sync.pull()"); pg.wait_for_timeout(800)
    chk('срез с меньшей меткой тоже принят (раньше Lite замерзал)', pg.evaluate("RSLite.S.snap.at") == now_ms and pg.evaluate("RSLite.S.snap.q[0].d") == 1)
    pg.reload(); pg.wait_for_timeout(1200)
    chk('после перезапуска подключение на месте и опрос идёт', pg.evaluate("document.getElementById('sy').className") in ('ok', 'wait') and not pg.evaluate("document.getElementById('cn').innerHTML"))
    # localStorage очищен (чистка сайта/вытеснение) — IndexedDB возвращает подключение
    pg.evaluate("localStorage.removeItem('rsl_cfg')"); pg.reload(); pg.wait_for_timeout(1500)
    chk('подключение восстановлено из IndexedDB после очистки localStorage', pg.evaluate("!!localStorage.getItem('rsl_cfg')") and pg.evaluate("!!RSLite.sync.cfg()"))
    # панель состояния
    pg.tap('#sy'); pg.wait_for_timeout(300)
    chk('тап по точке открывает панель состояния', 'Синхронизация' in pg.inner_text('#cn') and pg.query_selector('#cn-now') is not None)
    G['files']['reality-system-lite-snap.json'] = snap(now_ms - 3600000)    # срез старый: основное не на связи
    pg.evaluate("RSLite.sync.pull()"); pg.wait_for_timeout(800); pg.tap('#sy'); pg.tap('#sy'); pg.wait_for_timeout(300)
    chk('старый срез: панель сообщает, что основное не на связи, точка жёлтая', 'не на связи' in pg.inner_text('#cn') and pg.evaluate("document.getElementById('sy').className") == 'wait', pg.inner_text('#cn'))
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-h1-panel.png'))
    pg.once('dialog', lambda d: d.accept()); pg.tap('#cn-off'); pg.wait_for_timeout(500)
    chk('«Отключить» стирает подключение и из IndexedDB', pg.evaluate("!localStorage.getItem('rsl_cfg')"))
    pg.reload(); pg.wait_for_timeout(1200)
    chk('после отключения и перезапуска Lite просит ссылку, а не подключается сам', pg.query_selector('#cl') is not None)
    chk('нет ошибок страницы', not errs, errs)
    b.close()
print('Итого: %d/%d' % (sum(R), len(R)))
