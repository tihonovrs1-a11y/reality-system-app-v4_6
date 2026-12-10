# Этап 3 пакета v9.9.36: «Расставить» с учётом текущего времени
import asyncio, os, re, datetime
from playwright.async_api import async_playwright
URL='file://'+os.path.abspath(os.path.join(os.path.dirname(__file__),'..','index.html'))
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if (extra and not cond) else ''))
    if not cond: raise SystemExit(1)
    ok+=1
PLAN="""()=>[...document.querySelectorAll('#wsRh .rh-pb')].map(e=>{const m=/(\\d\\d):(\\d\\d)–/.exec(e.title);return +m[1]*60+ +m[2]})"""
async def boot(b,h,m,setup=''):
    ctx=await b.new_context(viewport={'width':1280,'height':900}); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    await pg.clock.install(time=datetime.datetime(2026,12,9,h,m))
    await pg.goto(URL); await pg.wait_for_timeout(3000)
    await pg.evaluate("document.querySelectorAll('.rsp-ov,#rsMq').forEach(e=>e.remove());document.querySelectorAll('[data-mq-inert]').forEach(e=>{e.inert=false})")
    await pg.evaluate("document.getElementById('wsCard').scrollIntoView({block:'center'})")
    return ctx,pg,errs
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        # --- 15:12, ничего не сделано, 6 подходов
        ctx,pg,errs=await boot(b,15,12)
        await pg.evaluate("()=>{const w=state.work;w.target=6;w.rh.start='09:00';w.rh.end='19:00';w.rh.off=[];w.rh.slots=[];delete w.rh.re;persist();render()}")
        await pg.wait_for_timeout(300)
        before=await pg.evaluate(PLAN)
        check('без «Расставить» план идёт с начала дня (как раньше)', before and min(before)<15*60, before)
        await pg.evaluate("()=>{window.__r=document.querySelector('[data-rh=auto]')}")
        await pg.hover('#wsSched'); await pg.wait_for_timeout(400)
        await pg.click('#wsSchedPop [data-rh=auto]'); await pg.wait_for_timeout(400)
        pl=await pg.evaluate(PLAN)
        check('после «Расставить заново» все 6 подходов не раньше 15:15', len(pl)==6 and min(pl)>=15*60+15, pl)
        check('все в окне дня (до 19:00)', max(pl)+15<=19*60, pl)
        check('в окне показана метка «от 15:15» и кнопка «На весь день»', await pg.evaluate("/от 15:15/.test(document.getElementById('wsSchedPop').textContent)&&!!document.querySelector('#wsSchedPop [data-rh=whole]')"))
        await pg.click('#wsSchedPop [data-rh=whole]'); await pg.wait_for_timeout(300)
        pl2=await pg.evaluate(PLAN)
        check('«На весь день» возвращает раскладку с утра', min(pl2)<15*60, pl2)
        # «Идеальный день» тоже от текущего времени
        await pg.click('#wsSchedPop [data-rh=ideal]'); await pg.wait_for_timeout(400)
        pl3=await pg.evaluate(PLAN)
        check('«Идеальный день» ставит подходы не в прошлое', min(pl3)>=15*60+15, pl3)
        check('нет ошибок страницы', not errs, errs)
        await ctx.close()
        # --- 13:03, 2 подхода сделано, цель 6
        ctx,pg,errs=await boot(b,13,3)
        await pg.evaluate("""()=>{const w=state.work,n=Date.now(),d=new Date();w.target=6;w.rh.start='09:00';w.rh.end='19:00';w.rh.off=[];w.rh.slots=[];delete w.rh.re;
          const at=(h,m)=>{const x=new Date();x.setHours(h,m,0,0);return x.getTime()};
          w.log['2026-12-09']=[{t:at(9,20),min:15},{t:at(11,40),min:15}];persist();render()}""")
        await pg.wait_for_timeout(300)
        await pg.hover('#wsSched'); await pg.wait_for_timeout(400)
        await pg.click('#wsSchedPop [data-rh=auto]'); await pg.wait_for_timeout(400)
        pl=await pg.evaluate(PLAN)
        check('2 сделанных + 4 новых = 6 блоков', len(pl)==6, pl)
        check('сделанные стоят по реальному времени (9:05 и 11:25)', pl[0]==9*60+5 and pl[1]==11*60+25, pl)
        check('4 новых не раньше 13:05', all(x>=13*60+5 for x in pl[2:]), pl)
        # третий подход выполнен → занимает первый будущий слот, всего блоков по-прежнему 6
        await pg.evaluate("()=>{const w=state.work,x=new Date();x.setHours(13,10,0,0);w.log['2026-12-09'].push({t:x.getTime(),min:15});persist();render()}")
        await pg.wait_for_timeout(300)
        pl=await pg.evaluate(PLAN)
        check('после ещё одного выполненного блоков по-прежнему 6, новые — в будущем', len(pl)==6 and all(x>=13*60+5 for x in pl[2:]), pl)
        # закреплённый подход в прошлом не участвует, в будущем — остаётся на месте
        await pg.evaluate("""()=>{const w=state.work;w.rh.slots=[{id:'a1',t:10*60,lock:1},{id:'a2',t:17*60,lock:1}];persist();render()}""")
        await pg.wait_for_timeout(300)
        pl=await pg.evaluate(PLAN)
        check('замок 17:00 на месте, замок 10:00 (прошлое) не создаёт блок в прошлом', 17*60 in pl and 10*60 not in pl and len(pl)==6, pl)
        # вчерашняя метка не действует
        await pg.evaluate("()=>{const w=state.work;w.rh.re.d='2000-01-01';w.rh.slots=[];persist();render()}")
        await pg.wait_for_timeout(300)
        pl=await pg.evaluate(PLAN)
        check('метка не сегодняшнего дня игнорируется', min(pl)<13*60 and not await pg.evaluate("/от 13/.test(document.getElementById('wsSchedPop').textContent)"), pl)
        check('нет ошибок страницы', not errs, errs)
        await ctx.close()
        # --- 19:40, день закрыт
        ctx,pg,errs=await boot(b,19,40)
        await pg.evaluate("()=>{const w=state.work;w.target=3;w.rh.start='09:00';w.rh.end='19:00';w.rh.off=[];w.rh.slots=[];delete w.rh.re;persist();render()}")
        await pg.wait_for_timeout(300)
        await pg.hover('#wsSched'); await pg.wait_for_timeout(400)
        await pg.click('#wsSchedPop [data-rh=auto]'); await pg.wait_for_timeout(400)
        pl=await pg.evaluate(PLAN)
        check('после конца дня: 3 блока, все помечены «вне окна», не в прошлом', len(pl)==3 and min(pl)>=19*60+40 and await pg.evaluate("document.querySelectorAll('#wsRh .rh-pb.over').length")==3, pl)
        check('нет ошибок страницы', not errs, errs)
        await ctx.close(); await b.close()
    print('ИТОГО проверок:',ok)
asyncio.run(main())
