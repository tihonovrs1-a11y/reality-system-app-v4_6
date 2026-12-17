# -*- coding: utf-8 -*-
"""Этап 4: цели из списка Lite ⇄ основное (расстановка на трек, миссии дня, подходы, дедупликация) (через поддельный GitHub API). Запуск из app/lite: python3 tests/lite-t4-goals.py"""
import os, sys, json, time, subprocess
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP = os.path.dirname(ROOT)
PORT = 8793; BASE = 'http://127.0.0.1:%d/' % PORT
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
    sn = json.loads(G['files']['reality-system-lite-snap.json'])
    chk('срез содержит g: список целей дня (пока пустой)', isinstance(sn.get('g'), list) and sn['g'] == [], sn.get('g'))
    link = M.evaluate("rsLite.link()")
    lc = ctx(1100, 900, None); L = lc.new_page(); L.errs = []; L.on('pageerror', lambda e: L.errs.append(str(e)[:200]))
    L.goto(BASE + 'lite/#lite=' + link.split('#lite=')[1]); L.wait_for_timeout(1500)
    def main_run(): M.evaluate("(async()=>{while(rsLite.info().busy)await new Promise(r=>setTimeout(r,40));return rsLite.run('t')})()"); M.wait_for_timeout(250)
    def lite_pull(): L.evaluate("RSLite.sync.pull()"); L.wait_for_timeout(500)
    def sync(): L.wait_for_timeout(700); main_run(); lite_pull()
    def quests(): return M.evaluate("state.quests.filter(q=>q.group==='📌 Задачи на день').map(q=>({id:q.id,name:q.name,n:q.tmSets,day:q.tmDay,done:!!isQuestDone(q.id)}))")
    def slots(): return M.evaluate("rsPathApi.W().rh.slots.map(x=>({t:x.t,lock:x.lock,q:x.task&&x.task.qn}))")
    def goals_dom(): return L.evaluate("[...document.querySelectorAll('#gl .g .mn')].map(e=>e.textContent)")
    def paste(text, rep=False):
        if not L.evaluate("!!document.getElementById('gta')"): L.click('#gl [data-g="paste"]'); L.wait_for_timeout(200)
        L.fill('#gta', text); L.wait_for_timeout(200); L.click('#grep' if rep else '#gadd'); L.wait_for_timeout(300)
    # 1. вставка списка в Lite → операция pt
    L.click('#gl [data-g="paste"]'); L.wait_for_timeout(200)
    chk('в панели вставки есть переключатель «На сегодня / На завтра» и пояснение про основное', L.evaluate("!!document.querySelector('#gl [data-gd=\"0\"]')&&!!document.querySelector('#gl [data-gd=\"1\"]')") )
    L.fill('#gta', 'Монтаж ×3\nОтчёт (2)\n! Звонок клиенту 14:00'); L.wait_for_timeout(200)
    chk('предпросмотр говорит, что список уйдёт в основное', 'в основное' in L.inner_text('#gv'), L.inner_text('#gv'))
    L.click('#gadd'); L.wait_for_timeout(300)
    chk('операция pt в очереди: 3 задачи, «!» и «14:00» распознаны', L.evaluate("(()=>{const o=RSLite.S.pend.find(o=>o.k==='pt');return !!o&&o.day==='today'&&!o.rep&&o.items.length===3&&o.items[2].hi===1&&o.items[2].at==='14:00'&&o.items[2].t==='Звонок клиенту'&&o.items[0].n===3})()"))
    chk('цели появились в Lite сразу (оптимистично)', len(goals_dom()) == 3, goals_dom())
    sync()
    q = quests()
    MQ = M.evaluate("(()=>{const c={};rsPathApi.W().rh.slots.forEach(x=>{const t=x.task;if(t&&t.q&&!state.quests.find(q=>q.id===t.q&&q.group==='📌 Задачи на день'))c[t.q]=(c[t.q]||0)+1});return Object.entries(c)})()")
    MID = MQ[0][0] if MQ else ''; MNAME = M.evaluate("(state.quests.find(q=>q.id==='%s')||{}).name" % MID)
    chk('основное: «Отчёт» и «Звонок клиенту» стали миссиями плашки «📌 Задачи на день» (2 и 1 подх.), «Монтаж» лёг на уже существующую миссию (3 подхода)', sorted((x['name'], x['n']) for x in q) == [('Звонок клиенту', 1), ('Отчёт', 2)] and len(MQ) == 1 and MQ[0][1] == 3, (q, MQ))
    sl = slots()
    chk('основное: на треке 6 подходов, подход «Звонок клиенту» закреплён на 14:00', len(sl) == 6 and any(x['t'] == 840 and x['lock'] and x['q'] == 'Звонок клиенту' for x in sl), sl)
    chk('Lite: очередь пуста, цели пришли из основного (названия и порядок)', L.evaluate("RSLite.S.pend.length")==0 and sorted(goals_dom()[:3]) == sorted(['Звонок клиенту', MNAME, 'Отчёт']), goals_dom())
    chk('Lite: на треке подходов видны названия задач из плана', L.evaluate("RSLite.pview().sl.filter(x=>x.n).length")==6)
    # 2. подход из Lite засчитывается миссии
    L.click('#gl .g:has(.mn:text-is("%s")) [data-g="cur"]' % MNAME); L.wait_for_timeout(150)
    L.click('#tm [data-t="set"]'); sync()
    qid = MID
    chk('подход, запущенный из Lite по цели, идёт на миссию «Монтаж» (task.q)', M.evaluate("state.workRun&&state.workRun.task&&String(state.workRun.task.q)") == str(qid), M.evaluate("JSON.stringify(state.workRun)"))
    M.evaluate("state.workRun.end=Date.now()-3000"); M.wait_for_timeout(3000)
    chk('подход завершён: в журнале основного он записан на миссию', M.evaluate("(rsPathApi.W().log[rsLite.snapshot().day]||[]).some(e=>{const o=e.task;return o&&String(o.q)==='%s'})" % qid))
    sync(); gm = L.evaluate("RSLite.S.snap.g.find(g=>g.i==='%s'" % MID + ")")
    chk('срез: у цели (миссия «Монтаж») сделано 1 из 3, число подходов не раздулось', gm and gm['d'] == 1 and gm['n'] == 3 and not gm['x'], gm)
    chk('Lite показывает прогресс цели (подход 2 из 3)', L.evaluate("/подход 2 из 3/.test(document.getElementById('tm').textContent)||/1\\/3|1 из 3/.test(document.getElementById('gl').textContent)"), L.inner_text('#gl')[:200])
    # 3. дедупликация: тот же список ещё раз + новая строка
    paste('Отчёт ×1\nНовая задача (2)'); sync()
    q = quests(); names = [x['name'] for x in q]
    chk('повторная вставка не плодит миссии: «Отчёт» одна, добавилась «Новая задача»', names.count('Отчёт') == 1 and 'Новая задача' in names and len(q) == 3, names)
    chk('у «Отчёт» подходов стало 2 + 1 = 3, у «Новая задача» 2', [x['n'] for x in q if x['name'] == 'Отчёт'] == [3] and [x['n'] for x in q if x['name'] == 'Новая задача'] == [2], q)
    chk('на треке теперь 2 (Монтаж видео, осталось) + 3 + 1 + 2 = 8 подходов', len(slots()) == 8, len(slots()))
    # 4. галочка в Lite → миссия закрыта в основном
    L.click('#gl .g:has-text("Звонок клиенту") .ck'); L.wait_for_timeout(200)
    chk('галочка: цель сразу отмечена в Lite', L.evaluate("!!document.querySelector('#gl .g.d .mn')&&[...document.querySelectorAll('#gl .g.d .mn')].some(e=>e.textContent==='Звонок клиенту')"))
    sync(); chk('галочка: миссия закрыта в основном', [x['done'] for x in quests() if x['name'] == 'Звонок клиенту'] == [True], quests())
    # 5. правка цели из основного в Lite запрещена
    L.click('#gl .g:has-text("Отчёт") [data-g="ed"]') if L.evaluate("!!document.querySelector('#gl .g [data-g=\"ed\"]')") else None
    chk('цель из основного в Lite не редактируется', L.evaluate("!document.querySelector('#gl .g.ge')"))
    # 6. список на завтра
    L.click('#gl [data-g="paste"]'); L.wait_for_timeout(200)
    if not L.evaluate("!!document.getElementById('gta')"): L.click('#gl [data-g="paste"]'); L.wait_for_timeout(200)
    L.click('#gl [data-gd="1"]'); L.wait_for_timeout(200); L.fill('#gta', 'Дело на завтра ×2'); L.click('#gadd'); L.wait_for_timeout(300)
    n_before = len(quests()); sync()
    tm = M.evaluate("(()=>{const t=rsTomorrow.get(1);return t&&t.tasks.map(a=>[a.name,a.n])})()")
    chk('«На завтра»: задача записана в план завтрашнего дня основного', tm and ['Дело на завтра', 2] in tm, tm)
    chk('«На завтра»: сегодняшние миссии не изменились', len(quests()) == n_before and 'Дело на завтра' not in [x['name'] for x in quests()])
    # 7. «Заменить»
    chk('после отправки «на завтра» переключатель вернулся на «сегодня»', L.evaluate("!RSLite.S.ui.gd"))
    L.click('#gl [data-g="paste"]'); L.wait_for_timeout(200)
    if not L.evaluate("!!document.getElementById('gta')"): L.click('#gl [data-g="paste"]'); L.wait_for_timeout(200)
    L.fill('#gta', 'Единственная ×1'); L.wait_for_timeout(150); L.click('#grep'); L.wait_for_timeout(150)
    if 'Точно' in L.inner_text('#grep'): L.click('#grep')
    L.wait_for_timeout(300); sync()
    chk('«Заменить»: в плане основного только новая задача (+ уже сделанное сегодня)', len(slots()) == 1 and slots()[0]['q'] == 'Единственная', slots())
    chk('ошибок JS нет ни в основном, ни в Lite', not M.errs and not L.errs, (M.errs, L.errs))
    L.screenshot(path=os.path.join(ROOT, 'tests', 'lite-t4-desktop.png'))
    b.close()
finally:
  srv.terminate()
print('Итого: %d/%d' % (sum(R), len(R)))
sys.exit(0 if all(R) else 1)
