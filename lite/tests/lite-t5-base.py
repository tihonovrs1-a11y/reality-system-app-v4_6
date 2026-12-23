# -*- coding: utf-8 -*-
"""Ссылка для Lite: по умолчанию /lite/, а при заданном «адресе Lite» — на отдельный сайт (чтобы Lite устанавливался как своё приложение) (через поддельный GitHub API). Запуск из app/lite: python3 tests/lite-t5-base.py"""
import os, sys, json, time, subprocess
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP = os.path.dirname(ROOT)
PORT = 8794; BASE = 'http://127.0.0.1:%d/' % PORT
G = {'files': {}}
HD = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
def api(route):
    r = route.request; u = r.url
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=HD)
    ua = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    if u.rstrip('/').endswith('/gists') and r.method == 'POST':
        for k, v in json.loads(r.post_data)['files'].items(): G['files'][k] = v['content']
        return route.fulfill(status=201, content_type='application/json', headers=HD, body=json.dumps({'id': 'LG', 'updated_at': ua, 'files': {}}))
    if '/gists/LG' in u:
        if r.method == 'PATCH':
            for k, v in json.loads(r.post_data)['files'].items(): G['files'][k] = v['content']
        return route.fulfill(status=200, content_type='application/json', headers=HD, body=json.dumps({'id': 'LG', 'updated_at': ua, 'files': {k: {'content': v, 'truncated': False} for k, v in G['files'].items()}}))
    return route.fulfill(status=404, content_type='application/json', headers=HD, body='{}')
R = []
def chk(n, ok, info=''):
    R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  [' + str(info)[:300] + ']'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=APP, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
    def ctx(w, h, seed):
        c = b.new_context(viewport={'width': w, 'height': h}); c.route('https://api.github.com/**', api)
        if seed: c.add_init_script(seed)
        return c
    mc = ctx(1100, 900, "if(!localStorage.getItem('rs_sync_v1'))localStorage.setItem('rs_sync_v1',JSON.stringify({token:'tok',gist:'MG'}))")
    M = mc.new_page(); M.errs = []; M.on('pageerror', lambda e: M.errs.append(str(e)[:200]))
    M.goto(BASE + 'index.html'); M.wait_for_timeout(4500)
    M.evaluate("rsLite.enable(true)"); M.wait_for_function("(()=>{const i=rsLite.info();return !i.busy&&i.last>0})()", timeout=15000)
    link = M.evaluate("rsLite.link()")
    chk('по умолчанию ссылка ведёт в папку lite/ рядом с основным', '/lite/#lite=' in link and link.startswith(BASE), link[:80])
    M.evaluate("localStorage.setItem('rs_lite_base','https://user.github.io/reality-lite')")
    l2 = M.evaluate("rsLite.link()")
    chk('с «адресом Lite» ссылка ведёт на отдельный сайт (слэш добавлен)', l2.startswith('https://user.github.io/reality-lite/#lite='), l2[:80])
    M.evaluate("localStorage.setItem('rs_lite_base','https://user.github.io/reality-lite/index.html?x=1#y')")
    chk('лишнее (index.html, запрос, якорь) убирается', M.evaluate("rsLite.link()").startswith('https://user.github.io/reality-lite/#lite='))
    M.evaluate("localStorage.setItem('rs_lite_base','мусор')")
    chk('некорректный адрес игнорируется: ссылка как по умолчанию', '/lite/#lite=' in M.evaluate("rsLite.link()"))
    import base64
    d = json.loads(base64.b64decode(l2.split('#lite=')[1]).decode())
    chk('в ссылке те же данные подключения (токен и Gist)', d.get('t') == 'tok' and d.get('g') == 'LG', d)
    M.evaluate("localStorage.removeItem('rs_lite_base')")
    M.evaluate("(()=>{const w=document.createElement('div');w.innerHTML='<div id=syStat></div>';document.body.appendChild(w);})()")
    chk('ошибок JS нет', not M.errs, M.errs)
    b.close()
finally:
  srv.terminate()
print('Итого: %d/%d' % (sum(R), len(R)))
sys.exit(0 if all(R) else 1)
