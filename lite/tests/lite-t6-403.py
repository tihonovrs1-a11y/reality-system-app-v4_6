# -*- coding: utf-8 -*-
"""Ошибка 403 от GitHub: различаем лимит и нехватку прав, при лимите — общая пауза (через поддельный API). Запуск из app/lite: python3 tests/lite-t6-403.py"""
import os, sys, json, time, subprocess
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP = os.path.dirname(ROOT)
PORT = 8795; BASE = 'http://127.0.0.1:%d/' % PORT
HD = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
MODE = {'m': 'rate'}; HITS = [0]
def api(route):
    r = route.request
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=HD)
    HITS[0] += 1
    h = dict(HD)
    if MODE['m'] == 'rate':
        h['x-ratelimit-remaining'] = '0'; h['x-ratelimit-reset'] = str(int(time.time()) + 1800)
        return route.fulfill(status=403, content_type='application/json', headers=h, body='{"message":"API rate limit exceeded"}')
    if MODE['m'] == 'scope':
        h['x-ratelimit-remaining'] = '4000'
        return route.fulfill(status=403, content_type='application/json', headers=h, body='{"message":"Resource not accessible by personal access token"}')
    return route.fulfill(status=404, content_type='application/json', headers=h, body='{}')
R = []
def chk(n, ok, info=''):
    R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  [' + str(info)[:300] + ']'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=APP, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
    c = b.new_context(viewport={'width': 1100, 'height': 900}); c.route('https://api.github.com/**', api)
    c.add_init_script("if(!localStorage.getItem('rs_sync_v1'))localStorage.setItem('rs_sync_v1',JSON.stringify({token:'tok',gist:'MG'}))")
    P = c.new_page(); P.errs = []; P.on('pageerror', lambda e: P.errs.append(str(e)[:200]))
    P.goto(BASE + 'index.html'); P.wait_for_timeout(4000)
    P.evaluate("syncNow()"); P.wait_for_timeout(1500)
    st = P.evaluate("document.getElementById('syncSt').textContent")
    chk('лимит: понятное сообщение с паузой', 'лимит запросов' in st and 'пауза до' in st, st)
    chk('лимит: включена общая пауза', P.evaluate("rsGhPaused()") is True)
    n0 = HITS[0]; P.evaluate("window.dispatchEvent(new Event('focus'))"); P.wait_for_timeout(1500)
    chk('на паузе фоновые запросы не уходят', HITS[0] == n0, (n0, HITS[0]))
    P.evaluate("window.__ghPause=0; syncNow()" ) if False else None
    MODE['m'] = 'scope'; P.evaluate("window.__ghPause=0"); P.evaluate("syncNow()"); P.wait_for_timeout(1500)
    st = P.evaluate("document.getElementById('syncSt').textContent")
    chk('нет прав: сообщение про доступ к Gist', 'нет доступа к Gist' in st, st)
    chk('нет прав: пауза не включается', P.evaluate("rsGhPaused()") is False)
    chk('без ошибок страницы', not P.errs, P.errs)
finally:
    srv.terminate()
print('%d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
