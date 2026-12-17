# -*- coding: utf-8 -*-
"""Этап 6: PWA Lite. Сервер повторяет адрес GitHub Pages: /reality-system-app-v4_6/lite/. Запуск из app/lite: python3 tests/lite-s6-pwa.py"""
import os, sys, json, time, subprocess, tempfile, struct
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP = os.path.dirname(ROOT)
PORT = 8793; SUB = 'reality-system-app-v4_6'
tmp = tempfile.mkdtemp(); os.symlink(APP, os.path.join(tmp, SUB))
BASE = 'http://127.0.0.1:%d/%s/lite/' % (PORT, SUB)
R = []
def chk(n, ok, info=''):
    R.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  [' + str(info)[:300] + ']'))
def png_size(path):
    with open(path, 'rb') as f: d = f.read(24)
    return struct.unpack('>II', d[16:24])
def big_snap(n=120):
    q = [{'id': 'q%d' % i, 'n': 'Миссия %d' % i, 'g': 'Группа %d' % (i % 6), 'xp': 10, 'a': 'PRO', 'd': i % 5 == 0 and 1 or 0,
          's': [{'id': 's%d_%d' % (i, j), 't': 'Шаг %d' % j, 'd': 0} for j in range(3)]} for i in range(n)]
    return {'v': 1, 'at': int(time.time() * 1000), 'by': 'm', 'day': time.strftime('%Y-%m-%d'), 'xp': 0, 'lvl': 1, 'q': q, 'w': {'target': 4, 'done': 1, 'len': 15, 'brk': 5, 'log': []}, 't': None, 'ack': []}
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, service_workers='allow')
    c.add_init_script("if(!localStorage.getItem('rsl_seed')){localStorage.setItem('rsl_seed','1');localStorage.setItem('rsl_snap',%s)}" % json.dumps(json.dumps(big_snap())))
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:150]))
    pg.goto(BASE); pg.wait_for_timeout(500)
    # манифест
    mf = pg.evaluate("fetch(document.querySelector('link[rel=manifest]').href).then(r=>r.json())")
    chk('манифест: имя, start_url и scope «./», standalone, тёмные цвета, язык ru', mf['name'] == 'Reality Lite' and mf['start_url'] == './' and mf['scope'] == './' and mf['display'] == 'standalone' and mf['background_color'] == '#07090e' and mf['lang'] == 'ru', mf)
    chk('манифест без «id»: идентификатор приложения = его адрес /lite/, не совпадает с основным', 'id' not in mf)
    ok = True; info = []
    for ic in mf['icons']:
        w, h = [int(x) for x in ic['sizes'].split('x')]; path = os.path.join(ROOT, ic['src']); got = png_size(path) if os.path.exists(path) else None
        info.append((ic['src'], ic['purpose'], got)); ok = ok and got == (w, h)
    chk('значки из манифеста существуют и имеют заявленный размер; есть any и maskable', ok and {i['purpose'] for i in mf['icons']} == {'any', 'maskable'}, info)
    chk('значок для iOS 180×180 и тег apple-touch-icon, theme-color', png_size(os.path.join(ROOT, 'apple-touch-icon.png')) == (180, 180) and pg.evaluate("!!document.querySelector('link[rel=apple-touch-icon]')&&document.querySelector('meta[name=theme-color]').content") == '#07090e')
    # установимость
    cdp = c.new_cdp_session(pg)
    try:
        r = cdp.send('Page.getInstallabilityErrors'); errs = r.get('installabilityErrors', [])
        chk('Chromium: ошибок установки нет (installability)', not errs, errs)
    except Exception as e:
        chk('Chromium: ошибок установки нет (installability)', False, e)
    # service worker
    sc = pg.evaluate("navigator.serviceWorker.ready.then(r=>r.scope)")
    chk('service worker активен, область строго /lite/ (%s)' % sc.replace('http://127.0.0.1:%d' % PORT, ''), sc == BASE, sc)
    pg.reload(); pg.wait_for_timeout(600)
    chk('после перезагрузки страница под управлением service worker', pg.evaluate("!!navigator.serviceWorker.controller"))
    keys = pg.evaluate("caches.keys()"); cached = pg.evaluate("caches.open('reality-lite-v7').then(c=>c.keys()).then(k=>k.map(r=>new URL(r.url).pathname.split('/').pop()||'/'))")
    chk('кэш оболочки: reality-lite-v7 содержит страницу, манифест, значки (%d файлов)' % len(cached), keys == ['reality-lite-v7'] and {'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png'} <= set(cached), (keys, cached))
    # офлайн
    c.set_offline(True)
    pg.reload(); pg.wait_for_timeout(800)
    n = pg.evaluate("document.querySelectorAll('#list .m').length")
    chk('офлайн: Lite открывается из кэша и показывает последний срез (%d миссий)' % n, n >= 100 and not pg.errs, (n, pg.errs))
    pg.tap('[data-q=q1] .mh .ck'); pg.wait_for_timeout(300)
    chk('офлайн: отметка работает мгновенно и ждёт связи (в очереди 1, индикатор не «ок»)', pg.evaluate("RSLite.S.pend.length") == 1 and pg.evaluate("document.querySelector('[data-q=q1]').classList.contains('d')"))
    pg.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s6-offline.png'))
    pg.goto(BASE + 'index.html?x=1'); pg.wait_for_timeout(500)
    chk('офлайн: адрес с параметром тоже открывается из кэша', pg.evaluate("document.querySelectorAll('#list .m').length") >= 100)
    c.set_offline(False)
    # скорость повторного запуска (оболочка из service worker, 120 миссий)
    ts = []
    for _ in range(5):
        pg.goto(BASE); pg.wait_for_function("document.querySelectorAll('#list .m').length>=100")
        ts.append(pg.evaluate("(()=>{const n=performance.getEntriesByType('navigation')[0];return [n.domContentLoadedEventEnd,n.loadEventEnd]})()"))
    dcl = sorted(t[0] for t in ts)[2]; ld = sorted(t[1] for t in ts)[2]
    chk('повторный запуск (медиана из 5): DOMContentLoaded %.0f мс, load %.0f мс (≤ 150)' % (dcl, ld), dcl <= 150 and ld <= 150, ts)
    chk('вес оболочки: index.html %.1f КБ, sw.js %.1f КБ, манифест %.1f КБ, значки ≈ %.0f КБ' % (os.path.getsize(os.path.join(ROOT, 'index.html')) / 1024, os.path.getsize(os.path.join(ROOT, 'sw.js')) / 1024, os.path.getsize(os.path.join(ROOT, 'manifest.webmanifest')) / 1024, sum(os.path.getsize(os.path.join(ROOT, f)) for f in ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png']) / 1024), os.path.getsize(os.path.join(ROOT, 'index.html')) <= 56 * 1024)
    # ссылка подключения из основного для адреса на GitHub Pages
    u = pg.evaluate("'https://tihonovrs1-a11y.github.io/reality-system-app-v4_6/index.html#x'.split('#')[0].replace(/[^\\/]*$/,'')+'lite/'")
    chk('ссылка для Lite строится как https://tihonovrs1-a11y.github.io/reality-system-app-v4_6/lite/', u == 'https://tihonovrs1-a11y.github.io/reality-system-app-v4_6/lite/', u)
    # подключение вставкой ссылки (установленное PWA на iPhone хранит данные отдельно от Safari)
    c2 = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    p2 = c2.new_page(); p2.errs = []; p2.on('pageerror', lambda e: p2.errs.append(str(e)[:150])); p2.goto(BASE); p2.wait_for_timeout(500)
    chk('без подключения показана карточка «Lite не подключён» с полем для ссылки', p2.evaluate("!!document.getElementById('cl')&&document.getElementById('cn').textContent.includes('не подключён')"))
    p2.fill('#cl', 'ерунда'); p2.tap('#cb')
    chk('неверная ссылка отклоняется с подсказкой, карточка остаётся', 'не похоже' in p2.evaluate("document.getElementById('ce').textContent") and p2.evaluate("!!document.getElementById('cl')"))
    import base64
    lk = 'https://example.github.io/app/lite/#lite=' + base64.b64encode(json.dumps({'t': 'tok', 'g': 'LG'}).encode()).decode()
    p2.fill('#cl', lk); p2.tap('#cb'); p2.wait_for_timeout(500)
    chk('верная ссылка сохраняется, карточка исчезает, при перезагрузке остаётся подключённым', p2.evaluate("JSON.parse(localStorage.rsl_cfg).g")=='LG' and p2.evaluate("document.getElementById('cn').innerHTML")=='' and (p2.reload() or True) and p2.evaluate("document.getElementById('cn').innerHTML")=='')
    chk('ошибок страницы нет', not pg.errs and not p2.errs, (pg.errs, p2.errs))
    b.close()
finally:
    srv.terminate()
print('\nИтого: %d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
