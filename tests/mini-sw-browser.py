"""Секундомер в мини-окне (этап 4): выбор задачи, старт/смена задачи/стоп из timer.html, общее состояние с основным окном.
Запуск из каталога app/: python3 tests/mini-sw-browser.py"""
import asyncio, threading, functools, http.server, pathlib
from playwright.async_api import async_playwright
ROOT=str(pathlib.Path(__file__).resolve().parent.parent)
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if (extra and not cond) else ''))
    if not cond: raise SystemExit(1)
    ok+=1
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT))
threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE='http://127.0.0.1:%d/'%srv.server_address[1]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1280,'height':900})
        await ctx.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'index.html'); await pg.wait_for_timeout(3500)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove());state.work=state.work||{};state.work.ritualOn=false;state.workRun=null;persist();rsSW.cancel()")
        sn=await pg.evaluate("rsMini.snap()")
        check('срез несёт список открытых миссий и sw=None', isinstance(sn['tk'],list) and len(sn['tk'])>=2 and sn['sw'] is None, str(sn)[:200])
        qs=await pg.evaluate("rsMini.snap().tk.map(q=>[q.i,q.n])")
        async with ctx.expect_page() as pi:
            await pg.evaluate("document.getElementById('wsMini').click()")
        mp=await pi.value; merrs=[]; mp.on('pageerror',lambda e:merrs.append(str(e)))
        await mp.wait_for_load_state(); await mp.wait_for_timeout(1500)
        check('в мини-окне виден блок секундомера со списком задач', await mp.evaluate("document.getElementById('sw').classList.contains('on')&&document.getElementById('swSel').options.length>=3"))
        check('кнопка «Старт секундомера» активна, «Стоп» скрыта', await mp.evaluate("!bSwGo.disabled&&bSwGo.style.display!=='none'&&bSwStop.style.display==='none'"))
        # старт с задачей
        await mp.select_option('#swSel', index=1); await mp.click('#bSwGo'); await mp.wait_for_timeout(1200)
        st=await pg.evaluate("rsSW.status()")
        check('старт из мини-окна запустил секундомер в основном с выбранной задачей', st['on'] and st['task'] and str(st['task']['q'])==str(qs[0][0]), st)
        check('мини-окно показывает «секундомер идёт», время и «Стоп»', await mp.evaluate("/секундомер идёт/.test(ph.textContent)&&/^\\d+:\\d\\d$/.test(t.textContent)&&bSwStop.style.display!=='none'&&rIdle.style.display==='none'"), await mp.inner_text('#ph'))
        t1=await mp.inner_text('#t'); await mp.wait_for_timeout(2200); t2=await mp.inner_text('#t')
        check('время секундомера идёт само', t1!=t2, (t1,t2))
        check('в основном окне панель секундомера тоже идёт', await pg.evaluate("!!document.getElementById('swT')"))
        check('подход из мини-окна не стартует при секундомере', not await mp.evaluate("document.getElementById('rIdle').style.display!=='none'"))
        # смена задачи на ходу
        await mp.select_option('#swSel', index=2); await mp.wait_for_timeout(1000)
        st=await pg.evaluate("rsSW.status()")
        check('смена задачи на «миссия › подзадача» в мини-окне применилась в основном', str(st['task']['q'])==str(qs[0][0]) and st['task'].get('s') and st['task'].get('sn'), st)
        # состарим секундомер на 7 минут (метки абсолютные) и остановим из мини-окна
        await pg.evaluate("(()=>{const o=JSON.parse(localStorage.rs_sw_v1);o.t0=Date.now()-7*60000;localStorage.rs_sw_v1=JSON.stringify(o);rsMini.send()})()"); await mp.wait_for_timeout(900)
        xp0=await pg.evaluate("state.totalXp"); n0=await pg.evaluate("(rsPathApi.W().log[localIso()]||[]).length")
        await mp.click('#bSwStop'); await mp.wait_for_timeout(1200)
        e=await pg.evaluate("(()=>{const a=rsPathApi.W().log[localIso()]||[];return a[a.length-1]})()")
        check('стоп из мини-окна записал 7 мин как подход с задачей', not await pg.evaluate("rsSW.on()") and e['min']==7 and e.get('sw') and e.get('task'), e)
        check('добавлена ровно одна запись и начислен XP', await pg.evaluate("(rsPathApi.W().log[localIso()]||[]).length")==n0+1 and await pg.evaluate("state.totalXp")>xp0)
        check('мини-окно вернулось в «готов», видна кнопка «Подход»', await mp.evaluate("/готов/.test(ph.textContent)&&rIdle.style.display!=='none'&&bSwGo.style.display!=='none'"), await mp.inner_text('#ph'))
        # секундомер, запущенный в основном окне, виден в мини-окне
        await pg.evaluate("rsSW.start(null)"); await mp.wait_for_timeout(1200)
        check('секундомер из основного окна виден в мини-окне', await mp.evaluate("/секундомер идёт/.test(ph.textContent)"))
        await mp.click('#bSwStop'); await mp.wait_for_timeout(800)
        check('меньше полминуты — не записано, секундомер остановлен', not await pg.evaluate("rsSW.on()"))
        # при идущем подходе блок секундомера скрыт
        await mp.click('#bStart'); await mp.wait_for_timeout(900)
        check('при идущем подходе блок секундомера скрыт', await mp.evaluate("!document.getElementById('sw').classList.contains('on')"))
        await pg.evaluate("state.workRun=null;persist();render()")
        print('ошибок страниц:',errs,merrs); check('нет ошибок страниц', not errs and not merrs)
        await b.close()
    print('OK',ok)
asyncio.run(main())
