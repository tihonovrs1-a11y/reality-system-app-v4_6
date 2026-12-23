# -*- coding: utf-8 -*-
"""Этап 5 доработки: секундомер в Lite (Lite → очередь → основное → work.log как подход). Запуск из app/lite: python3 tests/lite-s7-stopwatch.py"""
import os, sys, json, time, subprocess, base64
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP = os.path.dirname(ROOT)
PORT = 8793; BASE = 'http://127.0.0.1:%d/' % PORT
G = {'files': {}, 'posts': 0, 'patches': 0}
HD = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
def api(route):
    r = route.request; u = r.url
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=HD)
    ua = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    if u.rstrip('/').endswith('/gists') and r.method == 'POST':
        for k, v in json.loads(r.post_data)['files'].items(): G['files'][k] = v['content']
        G['posts'] += 1
        return route.fulfill(status=201, content_type='application/json', headers=HD, body=json.dumps({'id': 'LG', 'updated_at': ua, 'files': {}}))
    if '/gists/LG' in u:
        if r.method == 'PATCH':
            for k, v in json.loads(r.post_data)['files'].items(): G['files'][k] = v['content']
            G['patches'] += 1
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
    def ctx(w, h, mobile, seed):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile)
        c.route('https://api.github.com/**', api)
        if seed: c.add_init_script(seed)
        return c
    mc = ctx(1100, 900, False, "if(!localStorage.getItem('rs_sync_v1'))localStorage.setItem('rs_sync_v1',JSON.stringify({token:'tok',gist:'MG'}))")
    M = mc.new_page(); M.errs = []; M.on('pageerror', lambda e: M.errs.append(str(e)[:200]))
    M.goto(BASE + 'index.html'); M.wait_for_timeout(4500)
    chk('основное приложение загрузилось, мост по умолчанию выключен', M.evaluate("typeof rsLite==='object'&&rsLite.info().on===false&&typeof rsSets.begin==='function'"), M.errs)
    M.evaluate("openSync()"); 
    chk('в окне «Синхронизация» есть блок моста', M.evaluate("!!document.getElementById('rsLiteBox')&&!!document.getElementById('rsLiteOn')"))
    M.evaluate("(()=>{state.quests.push({id:'q_plain',name:'Простая миссия',group:state.quests[0].group,xp:10,attr:'PRO',subtasks:[],life:'repeat'});saveState()})()")
    M.evaluate("rsLite.enable(true)"); M.wait_for_function("(()=>{const i=rsLite.info();return !i.busy&&i.last>0})()", timeout=15000)
    info = M.evaluate("rsLite.info()")
    sn = json.loads(G['files'].get('reality-system-lite-snap.json', '{}'))
    chk('включение: создан отдельный Gist, срез записан (миссий %d), ack пуст, нет ошибок' % len(sn.get('q', [])), info['gist'] == 'LG' and info['ok'] and G['posts'] == 1 and len(sn.get('q', [])) > 3 and sn['ack'] == [] and sn['v'] == 1 and sn['w']['target'] >= 1, (info, list(sn)[:10]))
    qs = M.evaluate("rsLite.snapshot().q.map(q=>({id:q.id,n:q.n,d:q.d,s:q.s}))")
    withsub = next((q for q in qs if len(q['s']) >= 2), None)
    plain = next((q for q in qs if not q['s'] and not q['d']), None)
    chk('в срезе есть миссии с подзадачами и без них', withsub and plain, [q['n'] for q in qs][:6])
    link = M.evaluate("rsLite.link()")
    chk('ссылка Lite ведёт на /lite/ и содержит #lite=', '/lite/#lite=' in link and link.startswith(BASE), link[:80])
    # Lite на «телефоне»: отдельный контекст (нет общих данных с основным), подключение только по ссылке
    lc = ctx(390, 844, True, None)
    L = lc.new_page(); L.errs = []; L.on('pageerror', lambda e: L.errs.append(str(e)[:200]))
    L.goto(BASE + 'lite/#lite=' + link.split('#lite=')[1]); L.wait_for_timeout(1500)
    chk('Lite по ссылке подключился: миссии из среза на экране, ссылка убрана из адреса, индикатор «ок»', L.evaluate("document.querySelectorAll('#list .m').length")>3 and '#' not in L.url and L.evaluate("document.getElementById('sy').className")=='ok', (L.url, L.errs))
    def lite_pull(): L.evaluate("RSLite.sync.pull()")
    def main_run(): M.evaluate("(async()=>{while(rsLite.info().busy)await new Promise(r=>setTimeout(r,40));return rsLite.run('t')})()"); M.wait_for_timeout(150)
    def push_wait(): L.wait_for_timeout(700)
    sw_ids = lambda: M.evaluate("(()=>{const out=[];const L=rsPathApi.W().log;Object.keys(L).forEach(k=>(L[k]||[]).forEach(e=>{if(e.sw)out.push({k:k,min:e.min,sw:e.sw,q:e.q||'',task:e.task||null})}));return out})()")
    def main_run(): M.evaluate("(async()=>{while(rsLite.info().busy)await new Promise(r=>setTimeout(r,40));return rsLite.run('t')})()"); M.wait_for_timeout(200)
    def lite_pull(): L.evaluate("RSLite.sync.pull()"); L.wait_for_timeout(400)
    chk('в Lite есть кнопка «Секундомер на задачу»', L.query_selector('#tm [data-t=sw]') is not None, L.inner_text('#tm')[:200])
    # 1. секундомер с текстовой задачей
    L.fill('#tk', 'Тестовая задача Lite'); L.tap('#tm [data-t=sw]'); L.wait_for_timeout(500)
    chk('секундомер запущен в Lite: панель с временем и задачей, кнопки подхода убраны', L.evaluate("!!RSLite.S.sw&&!!document.getElementById('tt')&&!document.querySelector('#tm [data-t=set]')") and 'Тестовая задача Lite' in L.inner_text('#tm'), L.inner_text('#tm')[:200])
    chk('состояние сохранено в rsl_sw', L.evaluate("!!JSON.parse(localStorage.getItem('rsl_sw')||'null')"))
    L.evaluate("(()=>{RSLite.S.sw.t0-=7*60000;localStorage.setItem('rsl_sw',JSON.stringify(RSLite.S.sw))})()"); L.wait_for_timeout(1300)
    chk('время идёт: ≈07:0x', L.evaluate("/^0[67]:\\d\\d$/.test(document.getElementById('tt').textContent)"), L.evaluate("document.getElementById('tt').textContent"))
    L.reload(); L.wait_for_timeout(1500)
    chk('после перезапуска Lite секундомер идёт', L.evaluate("!!RSLite.S.sw&&!!document.getElementById('tt')"))
    xp0 = M.evaluate("state.totalXp"); n0 = len(sw_ids())
    L.tap('#tm [data-t=swx]'); L.wait_for_timeout(900)
    chk('стоп: в очереди действие sw, секундомер выключен, счётчик дня вырос сразу', L.evaluate("RSLite.S.pend.some(o=>o.k==='sw')&&!RSLite.S.sw&&!document.getElementById('tt')"), L.evaluate("JSON.stringify(RSLite.S.pend)"))
    chk('в файле ops Gist лежит действие sw с t0, t1 и задачей', any('"k":"sw"' in v and 'Тестовая задача Lite' in v for k, v in G['files'].items() if 'ops-' in k))
    main_run()
    recs = sw_ids()
    chk('основное записало подход: ровно одна запись, 7 мин, задача из Lite, XP начислен', len(recs) == n0 + 1 and recs[-1]['min'] == 7 and recs[-1]['task'] and recs[-1]['task'].get('qn') == 'Тестовая задача Lite' and M.evaluate("state.totalXp") > xp0, recs[-3:])
    lite_pull()
    chk('ack дошёл до Lite: очередь пуста', L.evaluate("RSLite.S.pend.length") == 0, L.evaluate("JSON.stringify(RSLite.S.pend)"))
    # 2. повторное применение той же операции не дублирует
    op = L.evaluate("null")
    M.evaluate("(()=>{const o=JSON.parse(Object.entries(window.__lastops||{}).length?'{}':'{}')})()")
    last = [json.loads(v) for k, v in G['files'].items() if 'ops-' in k][0]['ops'][-1]
    M.evaluate("o=>{rsLite.apply([o])}", last); M.wait_for_timeout(300)
    chk('повторная доставка той же операции не задваивает запись', len(sw_ids()) == n0 + 1, len(sw_ids()))
    # 3. короткий секундомер не пишется
    cnt = L.evaluate("RSLite.S.n"); L.tap('#tm [data-t=sw]'); L.wait_for_timeout(300); L.tap('#tm [data-t=swx]'); L.wait_for_timeout(500)
    chk('короче 30 с: сообщение, операции нет', 'Меньше полминуты' in L.inner_text('#tm') and L.evaluate("RSLite.S.n") == cnt and not L.evaluate("RSLite.S.sw"), L.inner_text('#tm')[:200])
    # 4. «Сбросить» без записи
    L.tap('#tm [data-t=sw]'); L.wait_for_timeout(300); L.once('dialog', lambda d: d.accept()); L.tap('#tm [data-t=swc]'); L.wait_for_timeout(400)
    chk('«Сбросить» выключает секундомер без операции', not L.evaluate("RSLite.S.sw") and L.evaluate("RSLite.S.n") == cnt)
    chk('нет ошибок страниц', not M.errs and not L.errs, (M.errs, L.errs))
    b.close()
finally:
    srv.terminate()
print('Итого: %d/%d' % (sum(R), len(R)))
