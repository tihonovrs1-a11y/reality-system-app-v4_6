# Тесты секундомера подходов (этап 3): python3 tests/sw-browser.py  (из корня приложения)
import asyncio, os, pathlib, threading, functools, http.server
from playwright.async_api import async_playwright
ROOT = str(pathlib.Path(__file__).resolve().parent.parent)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]   # по http, как в остальных тестах: на file:// headless Chromium иногда теряет свежую запись localStorage при перезагрузке
ok = 0
def check(n, c, x=''):
    global ok
    print(('✓ ' if c else '✗ FAIL ') + n + (' ' + str(x) if (x and not c) else ''))
    if not c: raise SystemExit(1)
    ok += 1
CLEAN = "document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())"
async def boot(b, ctx=None):
    ctx = ctx or await b.new_context(viewport={'width': 1280, 'height': 900})
    await ctx.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(3500); await pg.evaluate(CLEAN); await pg.evaluate("window.RSOrbita&&RSOrbita.off()"); await pg.wait_for_timeout(500)
    return ctx, pg, errs
LOG = "(()=>{const w=rsPathApi.W();return w.log})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
        ctx, pg, errs = await boot(b)
        check('rsSW и rsSets.free есть', await pg.evaluate("typeof rsSW==='object'&&typeof rsSets.free==='function'"))
        check('кнопка «Секундомер» в блоке подходов', await pg.evaluate("!!document.querySelector('#wsCard [data-sw=go]')"))
        # задача: первая миссия
        q = await pg.evaluate("(()=>{const q=state.quests[0];return {q:q.id,qn:q.name}})()")
        await pg.evaluate("t=>{window.__t=t}", q)
        # 1. старт → стоп через 25 минут → запись как подход
        n0 = await pg.evaluate("Object.values(rsPathApi.W().log).reduce((a,x)=>a+x.length,0)")
        xp0 = await pg.evaluate("state.totalXp")
        check('старт секундомера', await pg.evaluate("rsSW.start(window.__t,Date.now()-25*60000).ok") and await pg.evaluate("rsSW.on()"))
        check('идёт: повторный старт отклонён', await pg.evaluate("rsSW.start(null).ok===false"))
        check('подход и перерыв не стартуют при секундомере', await pg.evaluate("(()=>{rsSets.begin({});rsSets.startBreak({});return !state.workRun})()"))
        await pg.wait_for_timeout(1200)
        check('панель показывает идущий секундомер ≈25 мин с задачей', await pg.evaluate("/^2[45]:\\d\\d$/.test(document.getElementById('swT').textContent)") and q['qn'][:8] in await pg.inner_text('#swBox'), await pg.inner_text('#swBox'))
        r = await pg.evaluate("rsSW.stop()")
        check('стоп записал 25 мин', r.get('ok') and r.get('min') == 25, r)
        check('секундомер выключен', not await pg.evaluate("rsSW.on()"))
        e = await pg.evaluate("(()=>{const a=rsPathApi.W().log[localIso()];return a[a.length-1]})()")
        check('запись в логе дня: min=25, задача, метка sw', e['min'] == 25 and e['task']['q'] == q['q'] and e.get('sw'), e)
        t = await pg.evaluate("(()=>{const r=rsPathApi.tbt(null,null);return r.list.find(x=>x.name===window.__t.qn)})()")
        check('статистика по задаче («Время по задачам») выросла на 25 мин', t and t['min'] >= 25, t)
        check('запись лежит в work.log дня — оттуда читает Компас (B.setsOn)', await pg.evaluate("(()=>{const a=state.work.log[localIso()]||[];return a.some(x=>x.sw&&x.min===25)})()"))
        check('XP начислен как за подход', await pg.evaluate("state.totalXp")>xp0)
        n1 = await pg.evaluate("Object.values(rsPathApi.W().log).reduce((a,x)=>a+x.length,0)")
        check('ровно одна запись добавлена', n1 == n0 + 1, (n0, n1))
        # 2. идемпотентность
        r2 = await pg.evaluate("rsSets.free({t0:Date.now()-60*60000,t1:Date.now(),rid:'dup1',task:null})")
        r3 = await pg.evaluate("rsSets.free({t0:Date.now()-60*60000,t1:Date.now(),rid:'dup1',task:null})")
        check('повторная запись с тем же rid не дублируется', r2.get('ok') and r3.get('dup') and await pg.evaluate("Object.values(rsPathApi.W().log).reduce((a,x)=>a+x.length,0)") == n1 + 1, (r2, r3))
        # 3. слишком коротко
        await pg.evaluate("rsSW.start(null,Date.now()-10000)")
        check('меньше полминуты не записывается, секундомер сброшен', (await pg.evaluate("rsSW.stop()")).get('why') == 'short' and not await pg.evaluate("rsSW.on()"))
        # 4. полночь
        r = await pg.evaluate("""(()=>{const m=new Date();m.setHours(0,0,0,0);const t0=m.getTime()-10*60000,t1=m.getTime()+10*60000;
          const res=rsSets.free({t0,t1,rid:'mid1',task:window.__t});const y=localIso(new Date(t0)),d=localIso(new Date(t1));
          const L=rsPathApi.W().log;return {res,y:(L[y]||[]).filter(x=>x.sw==='mid1').map(x=>x.min),d:(L[d]||[]).filter(x=>x.sw==='mid1').map(x=>x.min)}})()""")
        check('сессия через полночь поделена: 10 мин вчера + 10 мин сегодня', r['y'] == [10] and r['d'] == [10] and r['res']['min'] == 20, r)
        # 5. перезагрузка: секундомер переживает
        await pg.evaluate("rsSW.start(window.__t,Date.now()-3*60000)")
        await pg.wait_for_timeout(1500)   # headless Chromium на file:// теряет запись localStorage, сделанную за долю секунды до перезагрузки (в обычном браузере её сбрасывают при выгрузке страницы)
        await pg.reload(); await pg.wait_for_timeout(3500); await pg.evaluate(CLEAN); await pg.evaluate("window.RSOrbita&&RSOrbita.off()"); await pg.wait_for_timeout(500)
        st = await pg.evaluate("rsSW.status()")
        check('после перезагрузки секундомер идёт и ≈3 мин', st['on'] and 180000 <= st['ms'] < 240000, st)
        check('панель идущего секундомера отрисована', await pg.evaluate("!!document.getElementById('swT')"))
        # 6. подход не стартует, пока секундомер; обратная блокировка
        await pg.evaluate("rsSW.cancel()")
        await pg.evaluate("rsSets.begin({})"); await pg.wait_for_timeout(300)
        check('без секундомера подход стартует', await pg.evaluate("!!state.workRun"))
        check('при идущем подходе секундомер не стартует', await pg.evaluate("rsSW.start(null).ok===false&&!rsSW.on()"))
        await pg.evaluate("state.workRun=null;persist();render()")
        # 7. интерфейс: кнопка → окно задачи → панель → стоп
        await pg.evaluate("document.getElementById('wsCard').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(1300)
        await pg.click('#swBox [data-sw=go]'); await pg.wait_for_timeout(500)
        check('открылось окно выбора задачи', await pg.evaluate("document.getElementById('ritRun').classList.contains('open')"))
        await pg.select_option('#tkQ', index=1); await pg.click('#tkOk'); await pg.wait_for_timeout(1500)
        check('после «Готово» секундомер идёт с выбранной задачей', await pg.evaluate("rsSW.on()&&!!rsSW.status().task"))
        await pg.click('#swBox [data-sw=stop]'); await pg.wait_for_timeout(500)
        check('кнопка «Стоп» останавливает (меньше полминуты — не записывает, без ошибок)', not await pg.evaluate("rsSW.on()"))
        print('ошибок страницы:', errs); check('нет ошибок страницы', not errs)
        await b.close()
    print('OK', ok)
asyncio.run(main())
