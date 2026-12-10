# Этап 5 пакета v9.9.36: кнопка запуска под таймером, «Сейчас» и «Следом» до запуска
import asyncio, os, datetime
from playwright.async_api import async_playwright
URL='file://'+os.path.abspath(os.path.join(os.path.dirname(__file__),'..','index.html'))
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if (extra and not cond) else ''))
    if not cond: raise SystemExit(1)
    ok+=1
TXT="()=>[...document.querySelectorAll('#wsUp .ws-up-r')].map(e=>e.textContent.replace(/\\s+/g,' ').trim())"
SET="""()=>{const w=state.work;w.target=2;w.rampN=0;w.ritualOn=false;w.len=15;w.rh.start='09:00';w.rh.end='19:00';w.rh.off=[];delete w.rh.re;
 w.rh.slots=[{id:'a',t:600,lock:1,task:{q:'',qn:'Чтение вслух'}},{id:'b',t:660,lock:1,task:{q:'',qn:'Сценарий'}}];w.nextTask=null;w.nextDay=null;w.log={};w.len=15;persist();render()}"""
async def run(b,vp,label):
    ctx=await b.new_context(viewport=vp,has_touch=vp['width']<500); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await pg.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    await pg.clock.install(time=datetime.datetime(2026,12,9,9,50))
    await pg.goto(URL); await pg.wait_for_timeout(3000)
    await pg.evaluate("document.querySelectorAll('.rsp-ov,#rsMq').forEach(e=>e.remove())")
    await pg.evaluate(SET); await pg.wait_for_timeout(400)
    g=await pg.evaluate("""()=>{const r=i=>document.getElementById(i).getBoundingClientRect();return {startBelow:r('wsStart').top>=r('wsRing').bottom-1,upBelow:r('wsUp').top>=r('wsStart').bottom-1,rhBelow:r('wsRh').top>=r('wsUp').bottom-1,vis:!document.getElementById('wsUp').hidden,w:r('wsUp').width,cw:r('wsCard').width}}""")
    check(label+': «Начать» под таймером, ниже — блок «Сейчас/Следом», ниже — дорожка',g['startBelow'] and g['upBelow'] and g['rhBelow'] and g['vis'],g)
    check(label+': блок не шире карточки',g['w']<=g['cw']+1,g)
    t=await pg.evaluate(TXT)
    check(label+': два ряда',len(t)==2,t)
    check(label+': «Сейчас» — подход 1, 10:00, задача «Чтение вслух», через 10 мин',('Сейчас' in t[0]) and 'Чтение вслух' in t[0] and 'Подход 1' in t[0] and '10:00' in t[0] and 'через 10 мин' in t[0],t[0])
    check(label+': «Следом» — подход 2, 11:00, «Сценарий»',('Следом' in t[1]) and 'Сценарий' in t[1] and 'Подход 2' in t[1] and '11:00' in t[1],t[1])
    # ручной выбор задачи следующего подхода отражается
    await pg.evaluate("()=>{const w=state.work;w.nextTask={q:'',qn:'Озвучка'};w.nextDay='2026-12-09';persist();render()}"); await pg.wait_for_timeout(300)
    t=await pg.evaluate(TXT); check(label+': выбранная вручную задача показана в «Сейчас»','Озвучка' in t[0],t[0])
    # нажатие на строку открывает карточку подхода
    await pg.click('#wsUp .ws-up-r.nx'); await pg.wait_for_timeout(300)
    check(label+': нажатие на «Следом» открывает карточку подхода 2',await pg.evaluate("document.getElementById('ritRun').classList.contains('open')&&/Подход 2/.test(document.getElementById('ritRunBox').textContent)"))
    await pg.click('#scX'); await pg.wait_for_timeout(200)
    # запуск подхода: «Сейчас» уходит, «Следом» остаётся
    await pg.click('#wsStart'); await pg.wait_for_timeout(1500)
    t=await pg.evaluate(TXT); check(label+': во время подхода остаётся только «Следом»',len(t)==1 and 'Следом' in t[0],t)
    await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove());state.workRun=null;persist();render()"); await pg.wait_for_timeout(800)
    t=await pg.evaluate(TXT); check(label+': после остановки снова «Сейчас» и «Следом»',len(t)==2 and 'Сейчас' in t[0],t)
    # последний подход плана
    await pg.evaluate("()=>{state.work.target=1;persist();render()}"); await pg.wait_for_timeout(400)
    t=await pg.evaluate(TXT); check(label+': последний подход: «Следом» — «последний подход плана»',len(t)==2 and 'последний подход' in t[1],t)
    # цель выполнена
    await pg.evaluate("()=>{const w=state.work;w.target=1;w.log['2026-12-09']=[{t:Date.now()-60000,min:15}];persist();render()}"); await pg.wait_for_timeout(400)
    t=await pg.evaluate(TXT); check(label+': цель выполнена — «План на день выполнен»',len(t)==1 and 'выполнен' in t[0],t)
    check(label+': нет ошибок страницы',not errs,errs); await ctx.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        await run(b,{'width':1280,'height':900},'ПК'); await run(b,{'width':390,'height':844},'телефон'); await b.close()
    print('ИТОГО проверок:',ok)
asyncio.run(main())
