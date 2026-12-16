import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/app/app/index.html'
ok=0
def check(n,c,x=''):
    global ok
    print(('✓ ' if c else '✗ FAIL ')+n+(' '+str(x) if (x and not c) else ''))
    if not c: raise SystemExit(1)
    ok+=1
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':900}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("rsMQ.setCfg({on:false})"); await pg.wait_for_timeout(600)
        # у модуля есть собственные «тики» на 2.5 с и 13.5 с после загрузки (boot, boot2); на медленной отрисовке тест доходил до них
        # в середине сценария, и модуль сам открывал отчёт/закрывал день под ногами. Переждём оба тика до начала сценария.
        await pg.wait_for_function("performance.now()>14500",timeout=40000)
        check('модуль загружен', await pg.evaluate("typeof rsDC==='object'&&typeof rsSyncStatus==='function'"))
        h=await pg.evaluate("new Date().getHours()")
        check('часы контейнера ≥ 5 (иначе граница ещё не наступила)', h>=5, h)
        check('первый запуск: день не просрочен и прошлое не закрыто', await pg.evaluate("rsDC.pending()===false&&state.dayClose.mode==='init'"))
        # день забыли закрыть: последний закрытый — 3 дня назад
        await pg.evaluate("""()=>{var d=new Date();d.setDate(d.getDate()-3);var p=n=>(n<10?'0':'')+n;state.dayClose.last=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
          state.quickTasks.push({id:'dc_t1',title:'тест',xp:40,done:true,carry:false});}""")
        xp0=await pg.evaluate("state.streak")
        check('день просрочен', await pg.evaluate("rsDC.pending()===true"))
        n0=await pg.evaluate("state.chronicle.length")
        res=await pg.evaluate("rsDC.run('test')")
        check('авто-закрытие сработало', res is True)
        check('окно итогов НЕ открылось (тихое закрытие)', await pg.evaluate("!document.getElementById('modalBackdrop').classList.contains('open')"))
        check('в хронике запись «Автоматически завершён день»', await pg.evaluate("state.chronicle[0].text.indexOf('Автоматически завершён день')===0"))
        check('быстрая задача сброшена, как при ручном завершении', await pg.evaluate("state.quickTasks.every(q=>!q.done)"))
        check('XP дня ≥30 → серия +1', await pg.evaluate("state.streak")==xp0+1)
        check('день отмечен закрытым = вчерашний рабочий день', await pg.evaluate("state.dayClose.last===rsDC.prev(Date.now())&&state.dayClose.mode==='auto'"))
        check('версия данных обновлена (уйдёт в облако)', await pg.evaluate("Date.now()-state.updatedAt<5000"))
        check('повторное закрытие невозможно', await pg.evaluate("rsDC.pending()===false&&rsDC.run('again')===false"))
        # отчёт один раз
        await pg.evaluate("rsDC.showReport()"); await pg.wait_for_timeout(300)
        check('отчёт показан один раз в окне', await pg.evaluate("document.getElementById('modalBackdrop').classList.contains('open')&&document.getElementById('modalTitle').textContent==='День закрыт автоматически'"))
        await pg.evaluate("closeModal()"); await pg.evaluate("rsDC.showReport()"); await pg.wait_for_timeout(200)
        check('второй раз отчёт не показывается', await pg.evaluate("!document.getElementById('modalBackdrop').classList.contains('open')"))
        # отсрочка и выключатель
        await pg.evaluate("state.dayClose.last='2000-01-01'")
        await pg.evaluate("rsDC.deferToNext()")
        check('отсрочка: день не закрывается до следующих 5:00', await pg.evaluate("rsDC.run('x')===false&&rsDC.status().deferred===true"))
        await pg.evaluate("state.dayClose.defer=Date.now()-1")
        await pg.evaluate("rsDC.setOn(false)")
        check('выключатель: не закрывает', await pg.evaluate("rsDC.run('x')===false"))
        await pg.evaluate("rsDC.setOn(true)")
        check('снова включено → закрывает', await pg.evaluate("rsDC.run('x')===true"))
        # ручное закрытие не дублируется
        await pg.evaluate("closeModal()")
        await pg.evaluate("finishDay()")
        try: await pg.wait_for_function("document.getElementById('modalTitle').textContent==='Итоги дня зафиксированы'",timeout=8000)  # окно открывается на следующем кадре; при медленной отрисовке (headless/swiftshader кадр до 2 с) фиксированных 300 мс мало
        except Exception: pass
        await pg.wait_for_timeout(100)
        check('ручное завершение по-прежнему показывает окно итогов', await pg.evaluate("document.getElementById('modalTitle').textContent==='Итоги дня зафиксированы'"))
        check('ручное завершение отмечено, авто его не дублирует', await pg.evaluate("state.dayClose.mode==='manual'&&rsDC.pending()===false&&rsDC.run('y')===false"))
        # сохраняется в состоянии
        await pg.evaluate("persist()"); await pg.reload(); await pg.wait_for_timeout(2500)
        check('state.dayClose переживает перезагрузку', await pg.evaluate("!!state.dayClose&&state.dayClose.mode==='manual'"))
        print('ошибок страницы:',errs); check('нет ошибок страницы', not errs)
        await b.close()
    print('OK',ok)
asyncio.run(main())
