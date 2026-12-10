import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/app/app/index.html'
ok=0
def check(n,c,x=''):
    global ok
    print(('✓ ' if c else '✗ FAIL ')+n+(' '+str(x) if (x and not c) else ''))
    if not c: raise SystemExit(1)
    ok+=1
FF="()=>{var d=JSON.parse(localStorage.rs_mq_day);d.items.forEach(x=>{if(x.st==='run')x.t1=Date.now()+1200});localStorage.rs_mq_day=JSON.stringify(d)}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':900}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        hr=await pg.evaluate("new Date().getHours()")
        check('часы контейнера ≥ 9 (иначе тест неприменим)', hr>=9, hr)
        check('окно квеста появилось само', await pg.evaluate("!!document.querySelector('#rsMq .mq-box')"))
        check('приложение под окном заблокировано (inert)', await pg.evaluate("document.querySelector('.container').hasAttribute('inert')"))
        check('клик по кнопке верхней панели попадает в окно квеста', await pg.evaluate("(()=>{var r=document.querySelector('.topbar-actions .btn').getBoundingClientRect();var e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!e.closest('#rsMq')})()"))
        for _ in range(4): await pg.keyboard.press('Tab')
        check('Tab не уходит в приложение', await pg.evaluate("(()=>{var a=document.activeElement;return !a||a===document.body||!!a.closest('#rsMq')})()"))
        check('редактор закрыт на время блокировки', (await pg.evaluate("(rsMQ.openEditor(),!!document.querySelector('#rsMqEd'))"))==False)
        check('видна кнопка запуска 1-го пункта', 'Чтение вслух' in await pg.inner_text('#rsMq [data-mq=start]'))
        check('нельзя пропустить: в списке 3 пункта, готово 0', await pg.evaluate("rsMQ.status().total===3&&rsMQ.status().done===0"))
        await pg.click('#rsMq [data-mq=start]'); await pg.wait_for_timeout(1300)
        check('таймер пошёл (15:00 → 14:5x)', (await pg.inner_text('#mqClock')).startswith('14:5'))
        await pg.click('#rsMq [data-mq=pause]'); await pg.wait_for_timeout(1500)
        t1=await pg.inner_text('#mqClock'); await pg.wait_for_timeout(1500); t2=await pg.inner_text('#mqClock')
        check('на паузе таймер стоит', t1==t2 and await pg.evaluate("rsMQ.status().paused"), (t1,t2))
        await pg.click('#rsMq [data-mq=resume]'); await pg.wait_for_timeout(1300)
        check('после «Продолжить» таймер идёт', (await pg.inner_text('#mqClock'))!=t2)
        await pg.evaluate(FF); await pg.wait_for_timeout(2600)
        s=await pg.evaluate("rsMQ.status()")
        check('1-й пункт засчитан по окончании таймера', s['done']==1 and s['idx']==-1, s)
        check('следующий НЕ запустился сам и ждёт кнопки', 'Написание сценария' in await pg.inner_text('#rsMq [data-mq=start]'))
        await pg.wait_for_timeout(2000); check('и через пару секунд не стартует', await pg.evaluate("rsMQ.status().idx===-1"))
        for n in (2,3):
            await pg.click('#rsMq [data-mq=start]'); await pg.wait_for_timeout(300); await pg.evaluate(FF); await pg.wait_for_timeout(2600)
        check('после 3-го пункта показан экран «Квест пройден»', await pg.evaluate("!!document.querySelector('#rsMq [data-mq=open]')"))
        check('приложение ещё закрыто до нажатия «Открыть»', await pg.evaluate("document.querySelector('.container').hasAttribute('inert')"))
        await pg.click('#rsMq [data-mq=open]'); await pg.wait_for_timeout(500)
        check('интерфейс открыт: окна нет, inert снят', await pg.evaluate("!document.querySelector('#rsMq')&&!document.querySelector('[inert]')&&!document.querySelector('[data-mq-inert]')"))
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        check('в верхней панели есть вкладка «🌅 Квест»', await pg.evaluate("!!document.querySelector('[data-rs-mq]')"))
        await pg.evaluate("document.querySelector('[data-rs-mq]').click()"); await pg.wait_for_timeout(300)
        check('редактор открылся с 3 пунктами', await pg.evaluate("document.querySelectorAll('#mqRows .mq-row').length===3"))
        await pg.click('#rsMqEd [data-ed=add]'); await pg.wait_for_timeout(200)
        await pg.evaluate("(()=>{var r=document.querySelectorAll('#mqRows .mq-row');var i=r[r.length-1].querySelectorAll('input');i[0].value='Зарядка';i[1].value='10'})()")
        await pg.click('#rsMqEd [data-ed=ok]'); await pg.wait_for_timeout(400)
        check('новый пункт сохранён в настройках (4 пункта)', await pg.evaluate("rsMQ.cfg().items.length===4&&rsMQ.cfg().items[3].title==='Зарядка'"))
        check('пройденный сегодня квест не изменился и не блокирует', await pg.evaluate("rsMQ.status().total===3&&rsMQ.required()===false")) 
        await pg.reload(); await pg.wait_for_timeout(2500)
        check('после перезагрузки пройденный квест не возвращается', await pg.evaluate("!document.querySelector('#rsMq')"))
        await pg.evaluate("localStorage.removeItem('rs_mq_day')"); await pg.reload(); await pg.wait_for_timeout(2500)
        check('новый день (нет записи) → квест снова обязателен и из 4 пунктов', await pg.evaluate("!!document.querySelector('#rsMq')&&rsMQ.status().total===4"))
        # закрытая вкладка во время таймера
        await pg.click('#rsMq [data-mq=start]'); await pg.wait_for_timeout(300); await pg.evaluate(FF); await pg.reload(); await pg.wait_for_timeout(3500)
        check('таймер дошёл при закрытой странице → пункт засчитан при открытии', await pg.evaluate("rsMQ.status().done===1"))
        print('ошибок страницы:',errs); check('нет ошибок страницы', not errs)
        await b.close()
asyncio.run(main()); print('OK',ok)
