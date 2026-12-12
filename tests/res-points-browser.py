import asyncio, datetime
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
        ctx=await b.new_context(viewport={'width':1100,'height':1000},timezone_id='Asia/Ho_Chi_Minh'); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.add_init_script("localStorage.setItem('rs_mq_cfg',JSON.stringify({v:1,on:false,hour:9,items:[],u:true}))")
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        check('чистка: функции на месте', await pg.evaluate("typeof rsRes.syncPoints==='function'&&typeof rsRes.pointsFor==='function'"))
        # чистое состояние и «прошлое» до включения не оплачивается
        await pg.evaluate("state.resourcePoints=10;state.resPay=null;state.resLog=[];state.resRun=null;state.resCfg={restMin:240,tasksNorm:5}")
        now=await pg.evaluate("Date.now()")
        await pg.evaluate("(n)=>{state.resLog=[{id:'old',s:n-5*3600e3,e:n-4*3600e3,src:'manual'}]}",now)
        r=await pg.evaluate("rsRes.syncPoints()")
        check('первый запуск: накопленное раньше задним числом не оплачивается', r==0 and await pg.evaluate("state.resourcePoints")==10 and await pg.evaluate("state.resPay.init>0"))
        # 4 очка за 15 минут
        check('pointsFor: 15 мин → 4, 30 → 8, 60 → 16, 7 мин → 1', await pg.evaluate("[rsRes.pointsFor(15),rsRes.pointsFor(30),rsRes.pointsFor(60),rsRes.pointsFor(7)]")==[4,8,16,1])
        check('кап суток: 20 часов = как 8 часов (128)', await pg.evaluate("rsRes.pointsFor(1200)")==128)
        # добавляем интервал 30 мин через API
        await pg.evaluate("(n)=>{var e=new Date(n-60e3),s=new Date(n-31*60e3),p=x=>(x<10?'0':'')+x;rsRes.add((function(d){return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())})(s),p(s.getHours())+':'+p(s.getMinutes()),p(e.getHours())+':'+p(e.getMinutes()))}",now)
        check('интервал ~30 мин → +8 очков', await pg.evaluate("state.resourcePoints")==18, await pg.evaluate("[state.resourcePoints,JSON.stringify(state.resLog)]"))
        check('повторный пересчёт ничего не добавляет (нет двойного начисления)', await pg.evaluate("rsRes.syncPoints()+rsRes.syncPoints()")==0 and await pg.evaluate("state.resourcePoints")==18)
        check('шапка «Ресурс» показывает новое значение', await pg.evaluate("document.getElementById('hudRes').textContent")=='18')
        # удаление интервала → откат
        await pg.evaluate("rsRes.del(state.resLog.filter(x=>x.id!=='old')[0].id)")
        check('удаление интервала возвращает очки (−8)', await pg.evaluate("state.resourcePoints")==10)
        # таймер: 2 часа идут «задним числом»
        await pg.evaluate("(n)=>{state.resRun={s:n-2*3600e3}}",now); await pg.evaluate("rsRes.syncPoints()")
        check('идущий таймер 2 ч → +32 очка (шаг пересчёта)', await pg.evaluate("state.resourcePoints")==42, await pg.evaluate("state.resourcePoints"))
        # стоп с «закончил в» раньше → пересчитывается вниз
        await pg.evaluate("(n)=>{var e=new Date(n-90*60e3);document.getElementById('rsResEnd')&&0;rsRes.stop(('0'+e.getHours()).slice(-2)+':'+('0'+e.getMinutes()).slice(-2))}",now)
        pts=await pg.evaluate("state.resourcePoints")
        check('остановка с временем окончания раньше — очки пересчитаны вниз (≈ 30 мин = 8 → 18)', 17<=pts<=19, pts)
        # откуда очки: ресурс считается и в выгорании
        i=await pg.evaluate("rsRes.todayInfo()")
        check('сводка за сегодня: минуты, очки, снижение выгорания', i['min']>20 and i['pts']>=6 and i['burn']>=2, i)
        txt=await pg.evaluate("document.querySelector('#rsResCard .rs-pts').innerText")
        check('в карточке строка «+N оч. ресурса · выгорание −N%»', 'оч. ресурса' in txt and 'выгорание −' in txt, txt)
        # XP не меняется
        xp=await pg.evaluate("state.totalXp"); await pg.evaluate("(n)=>{state.resLog.push({id:'x1',s:n-3600e3*3,e:n-3600e3*2,src:'manual'})}",now); await pg.evaluate("rsRes.syncPoints()")
        check('XP ресурсный режим не даёт', await pg.evaluate("state.totalXp")==xp)
        # трата очков и удаление интервала не уводят в минус
        await pg.evaluate("state.resourcePoints=3"); await pg.evaluate("state.resLog=[]"); await pg.evaluate("rsRes.syncPoints()")
        check('очки не уходят ниже нуля', await pg.evaluate("state.resourcePoints")==0)
        # выключатель
        await pg.evaluate("state.resourcePoints=5;state.resCfg.ptsOn=false;state.resLog=[{id:'z',s:Date.now()-3600e3,e:Date.now()-60e3,src:'manual'}]"); 
        check('выключено — очков нет', await pg.evaluate("rsRes.syncPoints()")==0 and await pg.evaluate("state.resourcePoints")==5)
        # смена ставки не начисляет задним числом
        await pg.evaluate("state.resCfg.ptsOn=true;state.resPay=null;rsRes.syncPoints()")
        before=await pg.evaluate("state.resourcePoints")
        await pg.evaluate("var c=document.getElementById('rsResPts');c.value=10;c.dispatchEvent(new Event('change',{bubbles:true}))"); await pg.wait_for_timeout(300)
        check('смена ставки не начисляет и не списывает задним числом', await pg.evaluate("state.resourcePoints")==before and await pg.evaluate("state.resCfg.pts")==10)
        # синхронизация: журнал выплат переживает перезагрузку, повторно не платит
        await pg.evaluate("state.resCfg.pts=4;state.resPay=null;rsRes.syncPoints();persist()"); await pg.wait_for_timeout(300)
        pts=await pg.evaluate("state.resourcePoints"); await pg.reload(); await pg.wait_for_timeout(3000)
        check('после перезагрузки очки и журнал на месте, двойного начисления нет', await pg.evaluate("state.resourcePoints")==pts and await pg.evaluate("!!state.resPay&&state.resPay.init>0"), pts)
        print('ошибок страницы:',errs); check('нет ошибок страницы', not errs)
        await b.close()
    print('OK',ok)
asyncio.run(main())
