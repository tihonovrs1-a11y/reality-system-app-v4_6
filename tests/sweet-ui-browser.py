# Браузерный тест карточки «🍬 Воздержание», этап 4: python3 tests/sweet-ui-browser.py
import asyncio, pathlib
from playwright.async_api import async_playwright
URL=(pathlib.Path(__file__).resolve().parent.parent/'index.html').as_uri()
ok=0
def chk(name,cond,extra=''):
    global ok
    if not cond: print('✗ FAIL',name,extra); raise SystemExit(1)
    print('✓',name); ok+=1
Q="document.getElementById('rsSweetCard')"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':900}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await ctx.add_init_script("try{if(!sessionStorage.__sw_init){sessionStorage.__sw_init=1;localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}}catch(e){}")
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("()=>{window.rsRemind={next:()=>[]}}")
        RM="document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())"   # окно приветствия нового устройства
        await pg.evaluate(RM)
        T0=await pg.evaluate("document.title")
        ev=lambda s: pg.evaluate(s)
        tod=await ev("rsSweet.today()")
        add=lambda k: ev(f"rsSweet._pure.addDays(rsSweet.today(),{k})")
        # ---- карточка и старт
        r=await ev(f"()=>{{const c={Q};return {{on:!!c&&c.isConnected,input:!!(c&&c.querySelector('#swStart')),btn:!!(c&&c.querySelector('[data-sw=start]')),txt:c?c.innerText.slice(0,30):''}}}}")
        chk('карточка на странице, до старта — выбор даты и «Начать»',r['on'] and r['input'] and r['btn'],r)
        chk('движок и карточка не конфликтуют со вкладкой: API есть',await ev("typeof rsSweet.mark==='function'&&typeof rsTab.state==='function'"))
        await pg.click('#rsSweetCard [data-sw=start]'); await pg.wait_for_timeout(300)
        r=await ev(f"()=>{{const c={Q};return {{big:c.querySelector('.sw-big').innerText,line:c.querySelector('.sw-line').innerText}}}}")
        chk('старт сегодня: день 1 — воздержание, «день 1 из 1»','без сладкого' in r['big'].lower() and 'День 1 из 1' in r['line'],r)
        chk('старт записан в rs_sw_cfg',await ev("JSON.parse(localStorage.getItem('rs_sw_cfg')).start===rsSweet.today()"))
        chk('завтра — «разрешено» в сводке',await ev(f"{Q}.innerText.includes('завтра')"))
        # ---- отметка сегодня
        await pg.click('#rsSweetCard [data-sw=mark][data-m=held]'); await pg.wait_for_timeout(200)
        chk('«Держусь» пишет в журнал и подсвечивается',await ev("rsSweet.log()[rsSweet.today()]==='held'") and await ev(f"{Q}.querySelector('[data-m=held]').classList.contains('sw-on')"))
        await pg.click('#rsSweetCard [data-sw=mark][data-m=broke]'); await pg.wait_for_timeout(200)
        chk('смена на «Сорвался»',await ev("rsSweet.log()[rsSweet.today()]==='broke'"))
        await pg.click('#rsSweetCard [data-sw=clear]'); await pg.wait_for_timeout(200)
        chk('«Снять» убирает отметку',await ev("!(rsSweet.today() in rsSweet.log())"))
        # ---- день «можно»: старт 4 дня назад → сегодня 5-й день (🚫🍬🚫🚫🍬)
        await ev(f"rsSweet.reset();rsSweet.start(rsSweet._pure.addDays(rsSweet.today(),-4));rsSweet.render()"); await pg.wait_for_timeout(200)
        r=await ev(f"()=>{{const c={Q};return {{t:c.querySelector('.sw-big').dataset.swType,txt:c.querySelector('.sw-big').innerText,btns:[...c.querySelectorAll('[data-sw=mark]')].map(x=>x.dataset.m)}}}}")
        chk('день «можно»: большая плашка и кнопки «Поел(а)/Не стал(а)»',r['t']=='allowed' and 'можно' in r['txt'] and r['btns']==['ate','none'],r)
        await pg.click('#rsSweetCard [data-sw=mark][data-m=none]'); await pg.wait_for_timeout(200)
        chk('«Не стал(а)» записывается',await ev("rsSweet.log()[rsSweet.today()]==='none'"))
        # ---- день воздержания внутри цикла 2: старт 3 дня назад → сегодня pos2 из 2
        await ev("rsSweet.reset();rsSweet.start(rsSweet._pure.addDays(rsSweet.today(),-3));rsSweet.render()"); await pg.wait_for_timeout(200)
        r=await ev(f"()=>{{const c={Q};return {{t:c.querySelector('.sw-big').dataset.swType,line:c.querySelector('.sw-line').innerText,all:c.innerText}}}}")
        chk('день 2 из 2, сладкое — завтра',r['t']=='abstain' and 'День 2 из 2' in r['line'] and 'завтра' in r['all'],r)
        # ---- календарь
        r=await ev(f"()=>{{const c={Q};const cells=[...c.querySelectorAll('.sw-cell')];return {{n:cells.length,today:cells.filter(x=>x.classList.contains('sw-today')).length,edit:cells.filter(x=>x.dataset.sw==='pick').length,pre:cells.filter(x=>x.classList.contains('sw-pre')).length}}}}")
        chk('календарь: 14 клеток, одна «сегодня», 3 редактируемые, 3 клетки до старта',r['n']==14 and r['today']==1 and r['edit']==3 and r['pre']==3,r)
        d1=await add(-1)
        await pg.click(f'#rsSweetCard .sw-cell[data-iso="{d1}"]'); await pg.wait_for_timeout(200)
        r=await ev(f"{Q}.querySelector('.sw-sel').innerText")
        chk('клик по вчера: выбран вчерашний день',('вчера' in r),r)
        await pg.click('#rsSweetCard [data-sw=mark][data-m=held]'); await pg.wait_for_timeout(200)
        chk('отметка задним числом ложится на вчера, а не на сегодня',await ev(f"rsSweet.log()['{d1}']==='held' && !(rsSweet.today() in rsSweet.log())"))
        d3=await add(-3)
        await ev(f"{Q}.querySelector('.sw-cell[data-iso=\"{d3}\"]').click()"); await pg.wait_for_timeout(100)
        chk('3 дня назад нажать нельзя — выбор не меняется',await ev(f"{Q}.querySelector('.sw-sel').innerText.includes('вчера')"))
        # выбор «сегодня» возвращает к сегодняшнему дню
        await pg.click('#rsSweetCard .sw-cell.sw-today'); await pg.wait_for_timeout(150)
        chk('клик по сегодня возвращает отметку на сегодня',await ev(f"{Q}.querySelector('.sw-sel').innerText.includes('сегодня')"))
        d2=await add(-2)
        r=await ev(f"[...{Q}.querySelectorAll('.sw-pend a')].map(a=>a.dataset.iso)")
        chk('«не отмечено»: ссылка только на позавчера (вчера уже отмечено)',r==[d2],r)
        await pg.click('#rsSweetCard .sw-pend a'); await pg.wait_for_timeout(150)
        chk('клик по ссылке выбирает этот день',await ev(f"{Q}.querySelector('.sw-sel').innerText.includes('позавчера')"))
        await pg.click('#rsSweetCard .sw-cell.sw-today'); await pg.wait_for_timeout(150)
        # ---- срыв сдвигает график
        PL="rsSweet.plan(14).map(d=>d.type?(d.type==='allowed'?'l':'a'):'-').join('')"
        before=await ev(PL)
        await pg.click('#rsSweetCard [data-sw=mark][data-m=broke]'); await pg.wait_for_timeout(200)
        after=await ev(PL)
        chk('до срыва: сегодня «воздержание», завтра «можно» (индекс 6 и 7)',before[6]=='a' and before[7]=='l',before)
        chk('после срыва: завтра снова воздержание, «можно» сдвинулось на +2 дня',after[7]=='a' and after[8]=='a' and after[9]=='l',after)
        r=await ev("(()=>{const s=rsSweet.status();return {pos:s.pos,n:s.n,eff:s.eff,t:s.type}})()")
        chk('в день срыва статус: срыв',r['eff']=='broke',r)
        chk('после срыва завтра снова день 1 блока (n не откатился)',await ev("(()=>{const d=rsSweet._pure.dayAt(rsSweet.cfg(),rsSweet.log(),rsSweet._pure.addDays(rsSweet.today(),1));return d.pos===1&&d.n===2&&d.cyc===2})()"))
        # ---- настройки
        await ev(f"{Q}.querySelector('.sw-set').open=true")
        await pg.fill('#swNmax','3'); await pg.dispatch_event('#swNmax','change'); await pg.wait_for_timeout(200)
        chk('потолок меняется и сохраняется',await ev("rsSweet.cfg().nmax===3&&JSON.parse(localStorage.rs_sw_cfg).nmax===3"))
        await pg.select_option('#swWin','28'); await pg.wait_for_timeout(200)
        chk('календарь 28 дней',await ev(f"{Q}.querySelectorAll('.sw-cell').length")==28)
        await pg.select_option('#swWin','14'); await pg.wait_for_timeout(100)
        await pg.fill('#swNmax','14'); await pg.dispatch_event('#swNmax','change')
        # ---- перезагрузка
        await pg.reload(); await pg.wait_for_timeout(2500); await pg.evaluate(RM); await pg.evaluate("()=>{window.rsRemind={next:()=>[]}}")
        r=await ev(f"()=>{{const c={Q};return {{on:!!c&&c.isConnected,txt:c?c.innerText:''}}}}")
        chk('после перезагрузки карточка и данные на месте',r['on'] and 'Сегодня' in r['txt'] and await ev("Object.keys(rsSweet.log()).length>=2"),r['txt'][:60])
        chk('ключи профиля: rs_sw_cfg и rs_sw_log лежат в хранилище',await ev("Object.keys(localStorage).some(k=>/rs_sw_cfg$/.test(k))&&Object.keys(localStorage).some(k=>/rs_sw_log$/.test(k))"))
        # ---- сладкое не во вкладке
        chk('во вкладку сладкое не выводится: заголовок прежний, источников «sweet» нет',await ev("document.title")==T0 and await ev("!rsTab.state().items.some(i=>/sweet|sw/i.test(i.id||''))"))
        chk('в настройках вкладки нет блока про сладкое',await ev("!document.getElementById('rsTabCard').innerText.toLowerCase().includes('сладк')"))
        # ---- сброс (двухшаговый)
        await ev(f"{Q}.querySelector('.sw-set').open=true")
        await pg.click('#rsSweetCard [data-sw=reset]'); await pg.wait_for_timeout(150)
        chk('первое нажатие «Начать заново» только просит подтверждение',await ev("!!rsSweet.cfg().start") and await ev(f"{Q}.innerText.includes('Точно')"))
        await pg.click('#rsSweetCard [data-sw=cancel]'); await pg.wait_for_timeout(150)
        chk('«Отмена» оставляет данные',await ev("!!rsSweet.cfg().start"))
        await ev(f"{Q}.querySelector('.sw-set').open=true")
        await pg.click('#rsSweetCard [data-sw=reset]'); await pg.click('#rsSweetCard [data-sw=reset]'); await pg.wait_for_timeout(200)
        chk('подтверждённый сброс стирает старт и журнал, снова форма старта',await ev("!rsSweet.cfg().start&&Object.keys(rsSweet.log()).length===0") and await ev(f"!!{Q}.querySelector('#swStart')"))
        # ---- выключить / включить
        await pg.click('#rsSweetCard [data-sw=start]'); await pg.wait_for_timeout(150)
        await ev(f"{Q}.querySelector('.sw-set').open=true")
        await pg.click('#rsSweetCard [data-sw=off]'); await pg.wait_for_timeout(150)
        chk('выключение: карточка показывает «выключен» и кнопку «Включить»',await ev(f"{Q}.innerText.includes('выключен')&&!!{Q}.querySelector('[data-sw=on]')"))
        await pg.click('#rsSweetCard [data-sw=on]'); await pg.wait_for_timeout(150)
        chk('включение возвращает карточку',await ev(f"!!{Q}.querySelector('.sw-big')"))
        # ---- старт в будущем невозможен через API, а старт в прошлом — да
        chk('старт в будущем отклоняется',await ev("rsSweet.start(rsSweet._pure.addDays(rsSweet.today(),3)).ok===false"))
        chk('нет ошибок страницы',errs==[],errs[:3])
        await b.close()
    print('\nВсего проверок:',ok)
asyncio.run(main())
