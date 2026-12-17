# -*- coding: utf-8 -*-
"""Этап 3: трек подходов в Lite ⇄ основное приложение (через поддельный GitHub API). Запуск из app/lite: python3 tests/lite-t3-track.py"""
import os, sys, json, time, subprocess
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP = os.path.dirname(ROOT)
PORT = 8792; BASE = 'http://127.0.0.1:%d/' % PORT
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
    sn = json.loads(G['files']['reality-system-lite-snap.json'])
    chk('срез содержит план дня p: окно, число подходов, перерывы', 'p' in sn and sn['p']['sl'] and sn['p']['e'] > sn['p']['s'] and isinstance(sn['p']['of'], list), sn.get('p'))
    chk('rsSets.slot экспортирован (place, len, lock, dup, del)', M.evaluate("['place','len','lock','dup','del'].every(k=>typeof rsSets.slot[k]==='function')"))
    link = M.evaluate("rsLite.link()")
    lc = ctx(1100, 900, None); L = lc.new_page(); L.errs = []; L.on('pageerror', lambda e: L.errs.append(str(e)[:200]))
    L.goto(BASE + 'lite/#lite=' + link.split('#lite=')[1]); L.wait_for_timeout(1500)
    def main_run(): M.evaluate("(async()=>{while(rsLite.info().busy)await new Promise(r=>setTimeout(r,40));return rsLite.run('t')})()"); M.wait_for_timeout(200)
    def lite_pull(): L.evaluate("RSLite.sync.pull()"); L.wait_for_timeout(400)
    def sync(): L.wait_for_timeout(700); main_run(); lite_pull()
    def plan(): return M.evaluate("rsSets.day.dayPlan().map((x,i)=>({t:x.t,pin:!!x.pin,len:rsSets.slot.lenOf(x,i)}))")
    def lview(): return L.evaluate("RSLite.pview().sl.map(x=>({t:x.t,l:x.l,k:x.k}))")
    chk('блок трека виден, по умолчанию свёрнут, подходы не нарисованы (ленивая отрисовка)', L.evaluate("document.getElementById('trk').className==='on'&&!document.querySelector('#trk .ts2')&&document.querySelector('#trk .th').getAttribute('aria-expanded')==='false'"))
    chk('заголовок: «0/N · дальше ЧЧ:ММ»', L.evaluate("/0\\/\\d+ · дальше \\d\\d:\\d\\d/.test(document.querySelector('#trk .th').textContent)"), L.inner_text('#trk'))
    L.click('#trk .th'); L.wait_for_timeout(300)
    n0 = len(plan())
    chk('раскрыли: нарисовано %d подходов, ось и окно дня' % n0, L.evaluate("document.querySelectorAll('#trk .ts2').length") == n0 and L.evaluate("!!document.querySelector('#trk .tin .tt')"))
    chk('раскрытость запоминается', L.evaluate("JSON.parse(localStorage.rsl_ui).to")==1)
    # выбор подхода и замок
    L.click('#trk .ts2[data-j="1"]'); L.wait_for_timeout(200)
    chk('выбор подхода: панель правки с временем, ±5, замком, дублем, удалением', L.evaluate("!!document.getElementById('tkt')&&['lk','lm','lp','dup','del'].every(a=>document.querySelector('#trk [data-tk='+a+']'))"))
    t1 = plan()[1]['t']
    L.click('#trk [data-tk="lk"]'); L.wait_for_timeout(200)
    chk('замок: сразу виден в Lite (оптимистично), операция pk в очереди, значок ⏳', L.evaluate("document.querySelector('#trk .ts2[data-j=\"1\"]').classList.contains('k')&&RSLite.S.pend.some(o=>o.k==='pk')&&/⏳/.test(document.querySelector('#trk .th').textContent)"))
    sync()
    chk('основное применило: подход закреплён на том же времени (остальные могли переставиться)', any(x['pin'] and x['t'] == t1 for x in plan()), plan())
    chk('после подтверждения очередь пуста, Lite показывает то же, что основное', L.evaluate("RSLite.S.pend.length")==0 and [x['t'] for x in lview()] == [x['t'] for x in plan()], (lview(), plan()))
    chk('после пересчёта плана основным выбор остался на том же подходе (по времени, не по номеру)', L.evaluate("document.querySelector('#trk .ts2.sel')&&RSLite.pview().sl[+document.querySelector('#trk .ts2.sel').dataset.j].t")==t1)
    # время
    L.fill('#tkt', '15:00'); L.dispatch_event('#tkt', 'change'); L.wait_for_timeout(200)
    chk('время: подход сразу переезжает на треке в Lite', L.evaluate("RSLite.pview().sl.some(x=>x.t===900)"))
    sync()
    chk('время: основное поставило подход на 15:00 (штатный slotPlace) и закрепило', any(x['t'] == 900 and x['pin'] for x in plan()), plan())
    # длительность
    j = [i for i, x in enumerate(plan()) if x['t'] == 900][0]
    L.click('#trk .ts2[data-j="%d"]' % j) if not L.evaluate("!!document.getElementById('tkt')&&document.querySelector('#trk .ts2.sel')&&document.querySelector('#trk .ts2.sel').dataset.j==='%d'" % j) else None
    L.wait_for_timeout(150)
    l0 = plan()[j]['len']; L.click('#trk [data-tk="lp"]'); L.wait_for_timeout(150)
    chk('длина +5: сразу в Lite', L.evaluate("RSLite.pview().sl[%d].l" % j) == l0 + 5)
    sync(); chk('длина +5: применено в основном (%d → %d)' % (l0, l0 + 5), plan()[j]['len'] == l0 + 5, plan())
    L.click('#trk [data-tk="lm"]'); sync(); chk('длина −5: вернулась', plan()[j]['len'] == l0, plan())
    # дубль
    n1 = len(plan()); tg = M.evaluate("rsPathApi.W().target")
    L.click('#trk [data-tk="dup"]'); L.wait_for_timeout(200)
    chk('дубль: в Lite сразу на один подход больше', len(lview()) == n1 + 1, lview())
    sync(); chk('дубль: в основном цель дня +1 и подходов %d' % (n1 + 1), len(plan()) == n1 + 1 and M.evaluate("rsPathApi.W().target") == tg + 1, (len(plan()), tg))
    # удаление: два нажатия
    j2 = [i for i, x in enumerate(plan()) if x['t'] == 900][0]
    L.click('#trk .ts2[data-j="%d"]' % j2); L.wait_for_timeout(150)
    L.click('#trk [data-tk="del"]'); L.wait_for_timeout(150)
    chk('удаление: первое нажатие только просит подтверждение', len(plan()) == n1 + 1 and 'Точно' in L.inner_text('#trk [data-tk="del"]'))
    L.click('#trk [data-tk="del"]'); L.wait_for_timeout(200)
    chk('удаление: в Lite подход исчез сразу', len(lview()) == n1, lview())
    sync(); chk('удаление: в основном цель дня вернулась к %d' % tg, len(plan()) == n1 and M.evaluate("rsPathApi.W().target") == tg, (len(plan()), M.evaluate("rsPathApi.W().target")))
    # перетаскивание мышью
    t_before = lview()[2]['t'] if len(lview()) > 2 else lview()[-1]['t']; jd = 2 if len(lview()) > 2 else len(lview()) - 1
    L.evaluate("document.querySelector('#trk .tsc').scrollLeft=0"); L.wait_for_timeout(100)
    box = L.locator('#trk .ts2[data-j="%d"]' % jd).bounding_box()
    cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    L.mouse.move(cx, cy); L.mouse.down(); L.mouse.move(cx + 20, cy); L.mouse.move(cx + 60, cy); L.wait_for_timeout(100)
    chk('перетаскивание: подсказка со временем над блоком', L.evaluate("!!document.querySelector('#trk .ts2.dr')&&/\\d\\d:\\d\\d/.test(document.querySelector('#trk .ts2.dr').dataset.tm)"))
    L.mouse.up(); L.wait_for_timeout(250)
    chk('перетаскивание на 60 px = +20 мин: операция pm и подход сдвинут в Lite', L.evaluate("RSLite.S.pend.some(o=>o.k==='pm'&&o.m===%d)" % (t_before + 20)) and any(x['t'] == t_before + 20 for x in lview()), (t_before, lview()))
    sync(); chk('перетаскивание: основное закрепило подход на новом времени', any(x['pin'] and abs(x['t'] - (t_before + 20)) <= 5 for x in plan()), plan())
    # устаревшая правка отбрасывается
    L.evaluate("RSLite.emit({k:'pm',t0:1300,m:600,i:0})"); sync()
    chk('правка по несуществующему времени отброшена и подтверждена (очередь пуста)', L.evaluate("RSLite.S.pend.length")==0)
    chk('ошибок JS нет ни в основном, ни в Lite', not M.errs and not L.errs, (M.errs, L.errs))
    # телефон: трек листается, страница не уезжает вбок
    pc = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pc.route('https://api.github.com/**', api)
    P = pc.new_page(); P.goto(BASE + 'lite/#lite=' + link.split('#lite=')[1]); P.wait_for_timeout(1500)
    P.evaluate("RSLite.sync.pull()"); P.wait_for_timeout(500)
    P.tap('#trk .th'); P.wait_for_timeout(300)
    chk('телефон: трек шире экрана листается внутри блока, страница без горизонтальной прокрутки', P.evaluate("(()=>{const s=document.querySelector('#trk .tsc');return s.scrollWidth>s.clientWidth&&document.documentElement.scrollWidth<=innerWidth+1})()"))
    P.screenshot(path=os.path.join(ROOT, 'tests', 'lite-t3-mobile.png'))
    L.screenshot(path=os.path.join(ROOT, 'tests', 'lite-t3-desktop.png'))
    b.close()
finally:
  srv.terminate()
print('Итого: %d/%d' % (sum(R), len(R)))
sys.exit(0 if all(R) else 1)
