"""Мини-окно таймера: кнопка ↗, открытие timer.html, срез и команды (start/pause/plus/stop), закрытие основной вкладки.
Запуск из каталога app/: python3 tests/mini-browser.py (свой http-сервер, нужен Playwright)."""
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
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove());state.work=state.work||{};state.work.ritualOn=false;state.workRun=null;persist()")
        check('кнопка «↗» есть в панели карточки подходов', await pg.evaluate("!!document.querySelector('#wsCard .ws-tools #wsMini')"))
        check('кнопка «↗» первая в панели', await pg.evaluate("document.querySelector('#wsCard .ws-tools').firstElementChild.id==='wsMini'"))
        pip=await pg.evaluate("!!document.getElementById('wsMiniPip')"); sup=await pg.evaluate("rsMini.supportsPip()")
        check('кнопка «⧉» есть только там, где поддерживается PiP', pip==sup, (pip,sup))
        check('API rsMini', await pg.evaluate("typeof rsMini.open==='function'&&typeof rsMini.snap==='function'"))
        sn=await pg.evaluate("rsMini.snap()")
        check('срез: v=1, нет таймера, есть план', sn['v']==1 and sn['run'] is None and 'done' in sn and sn['len']>=5, sn)
        async with ctx.expect_page() as pi:
            await pg.evaluate("document.getElementById('wsMini').click()")
        mp=await pi.value; merrs=[]; mp.on('pageerror',lambda e:merrs.append(str(e)))
        await mp.wait_for_load_state(); await mp.wait_for_timeout(1200)
        check('открылось окно timer.html', mp.url.endswith('/timer.html'), mp.url)
        check('связь с основным: индикатор зелёный, нет плашки «закрыто»', await mp.evaluate("!document.getElementById('dot').classList.contains('off')&&!document.getElementById('stale').classList.contains('on')"))
        check('кнопка «Подход N · M мин» активна', await mp.evaluate("!bStart.disabled&&/Подход \\d+ · \\d+ мин/.test(bStart.textContent)"), await mp.inner_text('#bStart'))
        check('есть строка «Сейчас» или «план выполнен»', await mp.evaluate("/Сейчас/.test(upBox.textContent)"))
        # старт из мини-окна
        await mp.click('#bStart'); await mp.wait_for_timeout(700)
        check('старт из мини-окна запустил подход в основном', await pg.evaluate("!!state.workRun&&state.workRun.phase==='set'"))
        check('мини-окно показывает «подход» и кнопку паузы', await mp.evaluate("/подход/.test(ph.textContent)&&rRun.style.display!=='none'&&rIdle.style.display==='none'"), await mp.inner_text('#ph'))
        t1=await mp.inner_text('#t'); await mp.wait_for_timeout(2200); t2=await mp.inner_text('#t')
        check('остаток идёт сам (без срезов)', t1!=t2, (t1,t2))
        check('в заголовке окна остаток', await mp.evaluate("/\\d+:\\d\\d · подход/.test(document.title)"), await mp.title())
        # пауза / продолжить
        await mp.click('#bPause'); await mp.wait_for_timeout(500)
        check('пауза применилась в основном', await pg.evaluate("state.workRun.paused!=null"))
        check('мини-окно: «пауза», кнопка «Продолжить»', await mp.evaluate("ph.textContent==='пауза'&&/Продолжить/.test(bPause.textContent)"))
        t1=await mp.inner_text('#t'); await mp.wait_for_timeout(1500)
        check('на паузе остаток стоит', t1==await mp.inner_text('#t'))
        await mp.click('#bPause'); await mp.wait_for_timeout(500)
        check('продолжение применилось', await pg.evaluate("state.workRun.paused==null"))
        # +5
        tot=await pg.evaluate("state.workRun.total"); await mp.click('#bPlus'); await mp.wait_for_timeout(500)
        check('«＋5» добавила 5 минут', await pg.evaluate("state.workRun.total")==tot+300)
        # стоп: двойное нажатие
        await mp.click('#bStop'); await mp.wait_for_timeout(300)
        check('первое нажатие «Стоп» только просит подтверждение', await pg.evaluate("!!state.workRun") and await mp.evaluate("bStop.textContent==='Точно?'"))
        await mp.click('#bStop'); await mp.wait_for_timeout(700)
        check('второе нажатие остановило подход', await pg.evaluate("!state.workRun"))
        check('мини-окно вернулось в «готов»', await mp.evaluate("rIdle.style.display!=='none'&&/готов/.test(ph.textContent)"), await mp.inner_text('#ph'))
        # перерыв
        await mp.click('#bBrk'); await mp.wait_for_timeout(700)
        check('перерыв из мини-окна', await pg.evaluate("!!state.workRun&&state.workRun.phase==='break'") and await mp.evaluate("/перерыв/.test(ph.textContent)"), await mp.inner_text('#ph'))
        await pg.evaluate("state.workRun=null;persist();render()"); await pg.wait_for_timeout(1300)
        check('остановка в основном видна в мини-окне', await mp.evaluate("rIdle.style.display!=='none'"))
        # повторное нажатие «↗» не плодит окон
        n=len(ctx.pages); await pg.evaluate("document.getElementById('wsMini').click()"); await pg.wait_for_timeout(600)
        check('повторное «↗» переиспользует то же окно', len(ctx.pages)==n, (n,len(ctx.pages)))
        # закрыли основную вкладку
        await pg.close(); await mp.wait_for_timeout(800)
        check('основное закрыто: плашка и отключённые кнопки', await mp.evaluate("stale.classList.contains('on')&&bStart.disabled&&dot.classList.contains('off')"))
        check('в основном нет ошибок JS', not errs, errs)
        check('в мини-окне нет ошибок JS', not merrs, merrs)
        await b.close()
    print('Итого проверок:',ok)
asyncio.run(main())
