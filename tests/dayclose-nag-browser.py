import asyncio, datetime
from playwright.async_api import async_playwright
URL='file:///home/claude/app/app/index.html'
ok=0
def check(n,c,x=''):
    global ok
    print(('✓ ' if c else '✗ FAIL ')+n+(' '+str(x) if (x and not c) else ''))
    if not c: raise SystemExit(1)
    ok+=1
BAN="document.querySelector('#rsRemBan [data-id=\"dc_nag\"]')"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':900},timezone_id='Asia/Ho_Chi_Minh'); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        tz=datetime.timezone(datetime.timedelta(hours=7))
        await pg.clock.install(time=datetime.datetime(2026,12,11,21,10,tzinfo=tz))
        await pg.goto(URL); await pg.clock.run_for(2600)
        await pg.evaluate("rsMQ.setCfg({on:false})"); await pg.clock.run_for(300)
        check('21:10 по часам страницы', await pg.evaluate("new Date().getHours()===21&&new Date().getDate()===11"))
        await pg.evaluate("localStorage.removeItem('rs_dc_nag');state.dayClose.last='2026-12-10';state.dayClose.defer=0;var b=document.querySelector('#rsRemBan [data-id=\"dc_nag\"]');if(b)b.remove()")
        check('напоминание показано', await pg.evaluate("rsDC.nagTick()===true&&!!"+BAN))
        check('текст про 05:00 12.12', await pg.evaluate(BAN+".querySelector('.x').textContent.indexOf('12.12 05:00')>0"))
        check('три кнопки', await pg.evaluate(BAN+".querySelectorAll('button').length===3"))
        check('в тот же час повторно не показывается', await pg.evaluate("document.querySelector('#rsRemBan [data-id=\"dc_nag\"]').remove(),rsDC.nagTick()===false"))
        # «Завершу вручную»
        await pg.evaluate("localStorage.removeItem('rs_dc_nag');rsDC.nagTick()")
        await pg.evaluate(BAN+".querySelector('[data-a=manual]').click()"); await pg.clock.run_for(400)
        d=await pg.evaluate("state.dayClose.defer"); exp=int(datetime.datetime(2026,12,13,5,0,tzinfo=tz).timestamp()*1000)
        check('отсрочка до 05:00 13.12', d==exp, d)
        check('плашка закрыта', await pg.evaluate("!"+BAN))
        check('авто-закрытие откладывается', await pg.evaluate("rsDC.run('x',Date.now()+8*3600e3)===false"))
        await pg.clock.set_system_time(datetime.datetime(2026,12,11,22,10,tzinfo=tz)); await pg.evaluate('rsDC.nagTick()')
        check('через час — новое напоминание, срок = 13.12 05:00', await pg.evaluate("!!"+BAN+"&&"+BAN+".querySelector('.x').textContent.indexOf('13.12 05:00')>0"))
        # «Скрыть»
        await pg.evaluate(BAN+".querySelector('[data-a=hide]').click()"); await pg.clock.run_for(400)
        check('«Скрыть» убирает плашку, в этот час не возвращается', await pg.evaluate("!"+BAN+"&&rsDC.nagTick()===false"))
        # тихие часы: 23:00
        await pg.clock.set_system_time(datetime.datetime(2026,12,11,23,10,tzinfo=tz)); await pg.evaluate('rsDC.nagTick()')
        check('23:10 — тихие часы, плашки нет', await pg.evaluate("new Date().getHours()===23&&!"+BAN))
        # «Завершить сразу»
        await pg.evaluate("state.dayClose.defer=0;state.dayClose.last='2026-12-10';localStorage.removeItem('rs_dc_nag')")
        await pg.clock.set_system_time(datetime.datetime(2026,12,11,21,40,tzinfo=tz))
        await pg.evaluate("rsDC.nagTick()")
        check('снова показано (21:40)', await pg.evaluate("!!"+BAN))
        await pg.evaluate(BAN+".querySelector('[data-a=now]').click()"); await pg.clock.run_for(500)
        check('открылось окно итогов (ручное завершение)', await pg.evaluate("document.getElementById('modalTitle').textContent==='Итоги дня зафиксированы'"))
        check('день отмечен закрытым вручную, плашки нет', await pg.evaluate("state.dayClose.mode==='manual'&&state.dayClose.last==='2026-12-11'&&!"+BAN))
        await pg.evaluate("localStorage.removeItem('rs_dc_nag')")
        check('после закрытия напоминать нечего', await pg.evaluate("rsDC.nagTick()===false"))
        # выключатель
        await pg.evaluate("state.dayClose.last='2026-12-10';rsDC.setNag(false)")
        check('выключатель напоминаний', await pg.evaluate("rsDC.nagTick()===false&&rsDC.status().nag===false"))
        print('ошибок страницы:',errs); check('нет ошибок страницы', not errs)
        await b.close()
    print('OK',ok)
asyncio.run(main())
