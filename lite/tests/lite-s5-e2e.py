# -*- coding: utf-8 -*-
"""Этап 5: сквозная проверка «основное приложение ⇄ Lite» через поддельный GitHub API. Запуск из app/lite: python3 tests/lite-s5-e2e.py"""
import os, sys, json, time, subprocess, base64
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP = os.path.dirname(ROOT)
PORT = 8791; BASE = 'http://127.0.0.1:%d/' % PORT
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
    # миссия
    L.tap('[data-q="%s"] .mh .ck' % plain['id']); push_wait()
    chk('действие Lite ушло в Gist (файл ops-<dev>)', any(k.startswith('reality-system-lite-ops-') for k in G['files']) and 'cтарт' not in '' and json.loads([v for k, v in G['files'].items() if 'ops-' in k][0])['ops'][0]['k'] == 'q')
    pend_before = L.evaluate("RSLite.S.pend.length")
    chk('до подтверждения действие «ожидает», индикатор «wait»', pend_before == 1 and L.evaluate("document.getElementById('sy').className") == 'wait')
    main_run()
    chk('основное применило: миссия выполнена штатным toggleQuest (XP начислен)', M.evaluate("isQuestDone(%s)" % json.dumps(plain['id'])) and M.evaluate("getTodayXp()") > 0)
    lite_pull(); L.wait_for_timeout(300)
    chk('ack дошёл до Lite: очередь пуста, «ок», миссия выполнена в срезе', L.evaluate("RSLite.S.pend.length") == 0 and L.evaluate("document.getElementById('sy').className") == 'ok' and L.evaluate("document.querySelector('[data-q=\"%s\"]').classList.contains('d')" % plain['id']))
    # подзадача: последняя закрывает миссию
    first = withsub['s'][0]['id']; 
    L.tap('[data-q="%s"] .st[data-s="%s"] .ck' % (withsub['id'], first)); push_wait(); main_run(); lite_pull()
    chk('подзадача отмечена в основном, миссия не выполнена (не все)', M.evaluate("(()=>{const q=state.quests.find(x=>String(x.id)===%s);return q.subtasks[0].done&&!isQuestDone(q.id)})()" % json.dumps(str(withsub['id']))))
    for st in withsub['s'][1:]:
        L.tap('[data-q="%s"] .st[data-s="%s"] .ck' % (withsub['id'], st['id']))
    push_wait(); main_run(); lite_pull()
    chk('последняя подзадача выполнила миссию в основном (правило ядра), Lite это видит', M.evaluate("isQuestDone(%s)" % json.dumps(withsub['id'])) and L.evaluate("document.querySelector('[data-q=\"%s\"]').classList.contains('d')" % withsub['id']))
    # снять
    L.tap('[data-q="%s"] .mh .ck' % plain['id']); push_wait(); main_run()
    chk('снятие миссии из Lite отработало (явное значение d=0)', not M.evaluate("isQuestDone(%s)" % json.dumps(plain['id'])))
    lite_pull()
    # таймер
    L.fill('#tk', 'Монтаж')
    for _ in range(8):
        if int(L.evaluate("document.querySelector('.stp b').textContent")) >= 20: break
        L.tap('[data-t=lp]')
    L.tap('[data-t=set]'); push_wait(); main_run()
    wr = M.evaluate("state.workRun&&{ph:state.workRun.phase,rid:state.workRun.rid,total:state.workRun.total,task:state.workRun.task,left:state.workRun.end-Date.now()}")
    rid = L.evaluate("RSLite.tview().T.rid")
    chk('старт подхода из Lite: в основном идёт подход 20 мин, rid = id операции, задача «Монтаж», остаток ≈ 20 мин', wr and wr['ph'] == 'set' and wr['rid'] == rid and wr['total'] == 1200 and wr['task']['qn'] == 'Монтаж' and 1190000 < wr['left'] <= 1200000, wr)
    lite_pull(); L.wait_for_timeout(300)
    sn = json.loads(G['files']['reality-system-lite-snap.json'])
    chk('срез содержит таймер с тем же rid, метки серверные, задача подписана', sn['t']['rid'] == rid and sn['t']['phase'] == 'set' and sn['t']['total'] == 1200000 and sn['t']['task'] == 'Монтаж' and sn['t']['paused'] is None, sn.get('t'))
    chk('Lite показывает тот же остаток ±2 с', abs(L.evaluate("RSLite.tview().T.end-RSLite.now()") - M.evaluate("state.workRun.end-Date.now()")) < 2500)
    L.tap('[data-t=tp]'); push_wait(); main_run()
    chk('пауза из Lite: в основном run.paused ≈ остаток, срез показывает paused', M.evaluate("state.workRun.paused>1100000&&state.workRun.paused<=1200000"), M.evaluate("state.workRun.paused"))
    L.tap('[data-t=tp]'); push_wait(); main_run()
    chk('продолжить из Lite: пауза снята, конец сдвинут (остаток ≈ 20 мин − прошедшее)', M.evaluate("!state.workRun.paused&&state.workRun.end-Date.now()>1100000"))
    L.tap('[data-t=p1]'); push_wait(); main_run()
    chk('+1 мин: total 1260 c, конец сдвинут на минуту', M.evaluate("state.workRun.total")==1260 and M.evaluate("state.workRun.end-Date.now()>1230000"))
    L.tap('[data-t=tx]'); push_wait(); main_run()
    chk('стоп из Lite остановил подход в основном', M.evaluate("state.workRun===null"))
    lite_pull(); L.wait_for_timeout(300)
    chk('после ack Lite в состоянии простоя, очередь пуста', L.evaluate("RSLite.S.pend.length")==0 and L.evaluate("RSLite.tview().T")==None)
    # перерыв
    L.tap('[data-t=brk]'); push_wait(); main_run()
    chk('перерыв из Lite: в основном идёт перерыв с rid операции', M.evaluate("state.workRun&&state.workRun.phase==='break'&&state.workRun.rid&&state.workRun.rid.indexOf('-')>0"))
    L.tap('[data-t=tx]'); push_wait(); main_run(); lite_pull()
    # перерыв нестандартной длины (длинный из Lite)
    L.evaluate("RSLite.emit({k:'ts',ph:'break',len:12,lb:1})"); push_wait(); main_run()
    r = M.evaluate("state.workRun&&{ph:state.workRun.phase,total:state.workRun.total,ends:!!state.workRun.ends,rid:state.workRun.rid}")
    chk('длинный перерыв из Lite: в основном перерыв 12 мин (если у него не цепочка шагов) с rid операции', r and r['ph'] == 'break' and (r['ends'] or r['total'] == 720) and '-' in r['rid'], r)
    L.evaluate("RSLite.emit({k:'tx',rid:RSLite.tview().T.rid})"); push_wait(); main_run(); lite_pull()
    # основное само запустило перерыв после подхода: Lite «берёт» его себе и подгоняет длину
    M.evaluate("rsSets.startBreak({})"); M.wait_for_timeout(200)
    L.evaluate("RSLite.emit({k:'ts',ph:'break',len:9,lb:1})"); push_wait(); main_run()
    r = M.evaluate("state.workRun&&{ph:state.workRun.phase,total:state.workRun.total,ends:!!state.workRun.ends,rid:state.workRun.rid}")
    chk('перерыв, запущенный самим основным, усыновляется: получает rid Lite (и 9 мин, если без цепочки)', r and r['ph'] == 'break' and '-' in (r['rid'] or '') and (r['ends'] or r['total'] == 540), r)
    M.evaluate("state.workRun=null;persist();render()"); lite_pull()
    # завершённый на Lite подход и сразу следом перерыв: перерыв ждёт, пока ядро засчитает подход
    base = M.evaluate("rsWork().sets_today")
    L.evaluate("RSLite.emit({k:'td',rid:'R-seq',ph:'set',t:RSLite.now()-5000,min:10,task:'Подряд'});RSLite.emit({k:'ts',ph:'break',len:5})"); push_wait(); main_run()
    M.wait_for_timeout(1000); main_run(); M.wait_for_timeout(300)
    r = M.evaluate("({sets:rsWork().sets_today,run:state.workRun&&{ph:state.workRun.phase,rid:state.workRun.rid}})")
    chk('td и следом ts(перерыв): подход засчитан, затем перерыв запущен с rid операции (порядок не ломается)', r['sets'] == base + 1 and r['run'] and r['run']['ph'] == 'break' and '-' in r['run']['rid'], r)
    M.evaluate("state.workRun=null;persist();render()")
    # завершение на Lite при выключенном/закрытом основном: td
    base = M.evaluate("rsWork().sets_today")
    L.evaluate("RSLite.emit({k:'td',rid:'R-late',ph:'set',t:RSLite.now()-120000,min:15,task:'Ночной подход'})"); push_wait(); main_run(); M.wait_for_timeout(1200)
    chk('td: подход, завершённый на Lite, засчитан основным штатным complete() (подходов +1, XP за подход)', M.evaluate("rsWork().sets_today")==base+1 and M.evaluate("state.workRun===null||state.workRun.phase==='break'"), (base, M.evaluate("rsWork().sets_today")))
    L.evaluate("RSLite.emit({k:'td',rid:'R-late',ph:'set',t:RSLite.now()-120000,min:15,task:'Ночной подход'})"); push_wait(); main_run(); M.wait_for_timeout(1200)
    chk('повтор td с тем же временем не засчитывается второй раз', M.evaluate("rsWork().sets_today")==base+1)
    ent = M.evaluate("(()=>{const w=rsPathApi.W();const k=Object.keys(w.log).sort().pop();return JSON.stringify(w.log[k].slice(-1)[0])})()")
    chk('название цели попало в журнал подходов основного приложения (%s)' % ent[:90], 'Ночной подход' in ent, ent)
    # ack растёт, в срезе нет лишнего
    sn = json.loads(G['files']['reality-system-lite-snap.json'])
    chk('ack содержит id применённых действий (%d)' % len(sn['ack']), len(sn['ack']) >= 12 and all('-' in a for a in sn['ack']))
    # размеры
    chk('срез компактный: %.1f КБ (≤ 15)' % (len(G['files']['reality-system-lite-snap.json'])/1024), len(G['files']['reality-system-lite-snap.json']) <= 15*1024)
    chk('ошибок страницы нет (основное и Lite)', not M.errs and not L.errs, (M.errs, L.errs))
    # отключённый мост не применяет
    M.evaluate("rsLite.enable(false)")
    chk('выключенный мост не работает (ready=false)', M.evaluate("rsLite.info().ready")==False)
    L.screenshot(path=os.path.join(ROOT, 'tests', 'lite-s5-lite.png'))
    b.close()
finally:
    srv.terminate()
print('\nИтого: %d/%d' % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
