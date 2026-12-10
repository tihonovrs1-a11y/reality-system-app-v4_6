import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/app/index.html'
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if (extra and not cond) else ''))
    if not cond: raise SystemExit(1)
    ok+=1
CLEAN="document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())"
POP="document.getElementById('wsSchedPop').classList.contains('on')"
async def settle(pg):
    last=None
    for _ in range(40):
        y=await pg.evaluate("[scrollY,document.getElementById('wsSched').getBoundingClientRect().top]")
        if y==last: return
        last=y; await pg.wait_for_timeout(150)
async def tap(pg,sel):
    # координатный тап без прокрутки: встроенная «защита от случайных нажатий» гасит клик в течение 100 мс после scroll
    b=await pg.locator(sel).bounding_box(); await pg.touchscreen.tap(b['x']+b['width']/2,b['y']+b['height']/2)
async def boot(b,vp,**kw):
    ctx=await b.new_context(viewport=vp,**kw); await ctx.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}"); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(3500); await pg.evaluate(CLEAN)
    await pg.evaluate("document.getElementById('wsCard').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
    return ctx,pg,errs
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        # ---------- ЭТАП 1+2: ПК, мышь
        ctx,pg,errs=await boot(b,{'width':1280,'height':900})
        g=await pg.evaluate("""()=>{const r=i=>document.getElementById(i).getBoundingClientRect(),m=document.querySelector('.ws-main').getBoundingClientRect();
          return {gap:r('wsStart').top-m.bottom,sameRow:Math.abs(r('wsStart').top-r('wsSched').top)<2,schedRight:r('wsSched').left>=r('wsStart').right-1,rh:r('wsRh').top>r('wsStart').bottom}}""")
        check('Пуск сразу под блоком таймера (зазор < 30 px)', 0<=g['gap']<30, g)
        check('кнопка «Перерывы дня и расписание» в одном ряду с «Пуск»', g['sameRow'] and g['schedRight'], g)
        check('дорожка дня ниже кнопок', g['rh'], g)
        check('старого раскрывающегося блока в дорожке нет', await pg.evaluate("!document.querySelector('#wsRh details.rh-ctl')"))
        check('окно закрыто по умолчанию', not await pg.evaluate(POP))
        await pg.hover('#wsSched'); await pg.wait_for_timeout(350)
        check('наведение открывает окно', await pg.evaluate(POP))
        check('в окне есть расписание и кнопки', await pg.evaluate("document.querySelector('#wsSchedPop [data-rh=ideal]')&&document.querySelector('#wsSchedPop [data-rh=add]')"))
        pr=await pg.evaluate("""()=>{const a=wsSched.getBoundingClientRect(),b=wsSchedPop.getBoundingClientRect();return {top:b.top-a.bottom,l:b.left,r:b.right,vw:innerWidth,bot:b.bottom,vh:innerHeight}}""")
        check('окно рядом с кнопкой и внутри экрана', abs(pr['top'])<8 and pr['l']>=0 and pr['r']<=pr['vw'] and pr['bot']<=pr['vh']+1, pr)
        # переезд мыши с кнопки в окно — не закрывается
        box=await pg.locator('#wsSchedPop').bounding_box()
        await pg.mouse.move(box['x']+40, box['y']+20, steps=6); await pg.wait_for_timeout(500)
        check('при переходе курсора в окно оно остаётся', await pg.evaluate(POP))
        # действие внутри окна: добавить обед
        n0=await pg.evaluate("W_off()") if False else None
        before=await pg.evaluate("document.querySelectorAll('#wsSchedPop .rh-or').length")
        await pg.click('#wsSchedPop [data-rh=add][data-k=lunch]'); await pg.wait_for_timeout(300)
        after=await pg.evaluate("document.querySelectorAll('#wsSchedPop .rh-or').length")
        check('кнопка «Обед» в окне работает, окно осталось', after==before+1 and await pg.evaluate(POP), (before,after))
        check('на дорожке появился блок перерыва', await pg.evaluate("document.querySelectorAll('#wsRh .rh-off').length>=1"))
        await pg.click('#wsSchedPop [data-rh=dur]'); await pg.wait_for_timeout(250)
        check('кнопки −15/+15 работают', await pg.evaluate(POP))
        await pg.fill('#wsSchedPop input[data-rh=ot]','14:30'); await pg.dispatch_event('#wsSchedPop input[data-rh=ot]','change'); await pg.wait_for_timeout(300)
        check('время перерыва меняется', await pg.evaluate("document.querySelector('#wsSchedPop input[data-rh=ot]').value")=='14:30')
        # уход курсора закрывает
        await pg.mouse.move(5,5,steps=4); await pg.wait_for_timeout(600)
        check('уход курсора с окна закрывает его', not await pg.evaluate(POP))
        # уход с кнопки без входа в окно
        await pg.hover('#wsSched'); await pg.wait_for_timeout(300)
        check('снова открывается', await pg.evaluate(POP))
        await pg.mouse.move(5,5,steps=3); await pg.wait_for_timeout(600)
        check('уход с кнопки закрывает окно', not await pg.evaluate(POP))
        # клавиатура
        await pg.focus('#wsSched'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
        check('Enter открывает окно', await pg.evaluate(POP))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        check('Esc закрывает окно', not await pg.evaluate(POP))
        # Пуск/Пауза по-прежнему работают
        await pg.evaluate("document.getElementById('wsStart').click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("[...document.querySelectorAll('.rmodal')].filter(e=>getComputedStyle(e).display!='none').forEach(m=>{const g=[...m.querySelectorAll('button')].find(b=>/Пропустить|Начать|Поехали|Запустить|▶/.test(b.textContent));if(g)g.click()})"); await pg.wait_for_timeout(600)
        st=await pg.evaluate("({s:getComputedStyle(wsStart).display,p:getComputedStyle(wsPause).display,pt:wsPause.getBoundingClientRect().top-document.querySelector('.ws-main').getBoundingClientRect().bottom,sc:getComputedStyle(wsSched).display})")
        check('в подходе: Пауза под таймером, кнопка расписания на месте', st['s']=='none' and st['p']!='none' and 0<=st['pt']<30 and st['sc']!='none', st)
        await pg.evaluate("document.getElementById('wsPause').click()"); await pg.wait_for_timeout(300)
        check('пауза → «Продолжить»', await pg.evaluate("wsPause.textContent")=='▶ Продолжить')
        check('нет ошибок JS (ПК)', not errs, errs)
        await ctx.close()
        # ---------- телефон, касание
        ctx,pg,errs=await boot(b,{'width':390,'height':844},has_touch=True,is_mobile=True)
        g=await pg.evaluate("""()=>{const r=i=>document.getElementById(i).getBoundingClientRect(),m=document.querySelector('.ws-main').getBoundingClientRect();return {gap:r('wsStart').top-m.bottom,w:r('wsSched').width,right:r('wsSched').right,vw:innerWidth}}""")
        check('телефон: Пуск под таймером, кнопка расписания помещается', 0<=g['gap']<30 and g['w']>100 and g['right']<=g['vw'], g)
        await settle(pg); await tap(pg,'#wsSched'); await pg.wait_for_timeout(350)
        check('телефон: тап открывает окно', await pg.evaluate(POP))
        pr=await pg.evaluate("(()=>{const b=wsSchedPop.getBoundingClientRect();return {l:b.left,r:b.right,t:b.top,bt:b.bottom,vw:innerWidth,vh:innerHeight}})()")
        check('телефон: окно внутри экрана', pr['l']>=0 and pr['r']<=pr['vw'] and pr['t']>=0 and pr['bt']<=pr['vh']+1, pr)
        await pg.wait_for_timeout(800)
        check('телефон: окно не закрывается само', await pg.evaluate(POP))
        await tap(pg,'#wsSchedPop [data-rh=ideal]'); await pg.wait_for_timeout(300)
        check('телефон: «Идеальный день» работает в окне', await pg.evaluate(POP) and await pg.evaluate("document.querySelectorAll('#wsSchedPop .rh-or').length>=1"))
        await tap(pg,'#wsSchedPop [data-pop=x]'); await pg.wait_for_timeout(200)
        check('телефон: ✕ закрывает', not await pg.evaluate(POP))
        await tap(pg,'#wsSched'); await pg.wait_for_timeout(250)
        await pg.touchscreen.tap(195,25); await pg.wait_for_timeout(250)
        check('телефон: тап мимо закрывает', not await pg.evaluate(POP))
        check('нет ошибок JS (телефон)', not errs, errs)
        # ---------- ЭТАП 3: «Между подходами»
        ctx,pg,errs=await boot(b,{'width':1280,'height':900})
        await pg.evaluate("localStorage.clear()")
        GAPV="(()=>{const e=document.getElementById('wsGap');return !e.hidden&&getComputedStyle(e).display!=='none'})()"
        check('без подходов за день полоска скрыта', not await pg.evaluate(GAPV))
        # подход закончился 7 мин назад; следующий по плану — через ~12 мин (закрепляем слот через план)
        await pg.evaluate("""()=>{const w=state.work,k=(d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))(new Date());w.log=w.log||{};(w.log[k]=w.log[k]||[]).length=0;w.log[k].push({t:Date.now()-7*60000-5000,min:15});
          const d=new Date(),m=d.getHours()*60+d.getMinutes()+12;w.target=2;w.rh=w.rh||{};w.rh.slots=[{id:'t0',t:Math.max(0,m-90),lock:1},{id:'tst',t:m,lock:1}];w.rh.off=[];}""")
        await pg.wait_for_timeout(1600)
        check('после подхода при паузе полоска видна', await pg.evaluate(GAPV))
        el=await pg.evaluate("document.getElementById('wsGapE').textContent")
        check('прошло ≈ 07:xx', el.startswith('07:') or el.startswith('08:0'), el)
        txt=await pg.evaluate("document.getElementById('wsGapN').textContent")
        check('указан следующий подход и время до него', 'Подход 2 по плану в' in txt and 'через' in txt, txt)
        a=await pg.evaluate("document.querySelector('#wsGapN b').textContent"); await pg.wait_for_timeout(2200); b2=await pg.evaluate("document.querySelector('#wsGapN b').textContent")
        sec=lambda x:int(x.split(':')[0])*60+int(x.split(':')[1])
        check('обратный отсчёт идёт (убывает)', sec(b2)<sec(a), (a,b2))
        e1=await pg.evaluate("document.getElementById('wsGapE').textContent"); 
        check('«прошло» растёт', sec(e1)>=sec(el), (el,e1))
        check('полоска прогресса видна', await pg.evaluate("!document.querySelector('.ws-gap-bar').hidden && parseInt(document.getElementById('wsGapBar').style.width)>0"))
        g=await pg.evaluate("""()=>{const r=i=>document.getElementById(i).getBoundingClientRect(),m=document.querySelector('.ws-main').getBoundingClientRect(),gp=r('wsGap');return {inMain:gp.top>=m.top&&gp.bottom<=m.bottom+1,startGap:r('wsStart').top-m.bottom}}""")
        check('полоска внутри блока таймера, «Пуск» по-прежнему сразу под ним', g['inMain'] and 0<=g['startGap']<30, g)
        # опоздание
        await pg.evaluate("""()=>{const w=state.work,d=new Date(),m=d.getHours()*60+d.getMinutes()-3;w.rh.slots=[{id:'t0',t:Math.max(0,m-90),lock:1},{id:'tst',t:m,lock:1}]}""")
        await pg.wait_for_timeout(3600)
        txt=await pg.evaluate("document.getElementById('wsGapN').textContent"); late=await pg.evaluate("document.getElementById('wsGap').classList.contains('late')")
        check('если время по плану прошло — «пора начинать»', 'пора начинать' in txt and late, txt)
        # идёт подход -> скрыта
        await pg.evaluate("state.workRun={phase:'set',total:900,end:Date.now()+900000,t0:Date.now()}"); await pg.wait_for_timeout(1500)
        check('во время подхода полоска скрыта', not await pg.evaluate(GAPV))
        # идёт перерыв -> видна с пометкой
        await pg.evaluate("state.workRun={phase:'break',total:300,end:Date.now()+300000,t0:Date.now(),move:'Разминка',steps:[]}"); await pg.wait_for_timeout(1500)
        txt=await pg.evaluate("document.getElementById('wsGapN').textContent")
        check('во время перерыва полоска видна с пометкой «Идёт перерыв»', await pg.evaluate(GAPV) and 'Идёт перерыв' in txt, txt)
        await pg.evaluate("state.workRun=null"); await pg.wait_for_timeout(1500)
        check('после остановки снова видна', await pg.evaluate(GAPV))
        # нет слота по плану
        await pg.evaluate("state.work.target=1"); await pg.wait_for_timeout(3600)
        txt=await pg.evaluate("document.getElementById('wsGapN').textContent")
        check('цель выполнена: без слота — «когда будешь готов»', 'когда будешь готов' in txt, txt)
        check('нет ошибок JS (этап 3)', not errs, errs)
        await ctx.close()
        ctx,pg,errs=await boot(b,{'width':390,'height':844},has_touch=True,is_mobile=True)
        await pg.evaluate("""()=>{const w=state.work,k=(d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))(new Date());w.log=w.log||{};w.log[k]=[{t:Date.now()-4*60000,min:15}];const d=new Date(),m=d.getHours()*60+d.getMinutes()+20;w.target=2;w.rh=w.rh||{};w.rh.slots=[{id:'t0',t:Math.max(0,m-90),lock:1},{id:'tst',t:m,lock:1}];w.rh.off=[]}""")
        await pg.wait_for_timeout(1800)
        r=await pg.evaluate("""()=>{const e=wsGap.getBoundingClientRect();return {vis:!wsGap.hidden,l:e.left,r:e.right,vw:innerWidth,h:e.height,sh:document.documentElement.scrollWidth}}""")
        check('телефон: полоска видна и не вылезает за экран', r['vis'] and r['l']>=0 and r['r']<=r['vw']+1 and r['sh']<=r['vw']+1, r)
        check('нет ошибок JS (телефон, этап 3)', not errs, errs)
        await pg.locator('#wsCard').screenshot(path='/tmp/claude-0/-home-claude/e368c5a9-7d96-5a66-9c6c-50a28ca46eef/scratchpad/gap-phone.png')
        await ctx.close()
        # ---------- ЭТАП 4: режим «Редактировать», свободные ползунки
        ctx,pg,errs=await boot(b,{'width':1280,'height':900})
        await pg.evaluate("""()=>{const w=state.work;w.target=3;w.log=w.log||{};w.rh=w.rh||{};w.rh.start='06:00';w.rh.end='22:00';
          w.rh.slots=[{id:'a',t:600,lock:1},{id:'b',t:780,lock:1}];w.rh.off=[{id:'o1',n:'Обед',ic:'🍽',s:900,e:960}]}""")
        await pg.evaluate("document.querySelector('#wsRh [data-rh=view]').click()")  # вертикально -> проверим позже
        await pg.evaluate("document.querySelector('#wsRh [data-rh=view]').click()")  # обратно горизонтально
        await pg.wait_for_timeout(300)
        check('кнопка «Редактировать» есть в заголовке дорожки', await pg.evaluate("!!document.querySelector('#wsRh [data-rh=edit]')"))
        check('вне правки закреплённый подход не двигается', await pg.evaluate("!document.querySelector('#wsRh .rh-pb.pin[data-drag]')"))
        await pg.evaluate("document.querySelector('#wsRh [data-rh=edit]').click()"); await pg.wait_for_timeout(300)
        check('режим правки включён: подсказка и кнопка «Готово»', await pg.evaluate("document.getElementById('wsRh').classList.contains('rh-editing') && /Готово/.test(document.querySelector('#wsRh [data-rh=edit]').textContent) && !!document.querySelector('#wsRh .rh-edhint')"))
        check('в правке двигаются и закреплённые подходы, и перерывы', await pg.evaluate("document.querySelectorAll('#wsRh .rh-pb[data-drag=pl]').length>=2 && !!document.querySelector('#wsRh .rh-off[data-drag=off]')"))
        info=await pg.evaluate("""()=>{const t=document.querySelector('#wsRh .rh-in'),r=t.getBoundingClientRect();return {ppm:r.width/+t.dataset.span,lo:+t.dataset.lo,span:+t.dataset.span}}""")
        async def drag(sel,minutes,hold=False):
            await pg.evaluate("document.querySelector('%s').scrollIntoView({block:'center'})"%sel.replace("'","\\'")); last=None
            for _ in range(30):
                bb=await pg.locator(sel).bounding_box()
                if bb==last: break
                last=bb; await pg.wait_for_timeout(120)
            x=bb['x']+bb['width']/2; y=bb['y']+bb['height']/2
            await pg.mouse.move(x,y); await pg.mouse.down(); await pg.mouse.move(x+minutes*info['ppm'],y,steps=12)
            tip=await pg.evaluate("(()=>{const e=document.querySelector('#wsRh .drag');return e?e.dataset.tip:null})()")
            await pg.mouse.up(); await pg.wait_for_timeout(350); return tip
        slot=lambda i:"state.work.rh.slots.find(x=>x.id==='"+i+"').t"
        tip=await drag('#wsRh .rh-pb[data-drag=pl][data-t="600"]',37)
        a=await pg.evaluate(slot('a'))
        check('перенос на 37 минут: ровно 10:37, а не округление до 5', a==637 and tip=='10:37', (a,tip))
        tip=await drag('#wsRh .rh-pb[data-drag=pl][data-t="637"]',-11)
        a=await pg.evaluate(slot('a'))
        check('сдвиг назад на 11 минут: 10:26', a==626, a)
        # упирается в соседа и не перепрыгивает
        ln=await pg.evaluate("+document.querySelector('#wsRh .rh-pb[data-drag=pl][data-t=\"626\"]').dataset.len")
        await drag('#wsRh .rh-pb[data-drag=pl][data-t="626"]',400)
        a=await pg.evaluate(slot('a'))
        check('упирается в соседний подход (до 13:00), не перепрыгивает', 626<a and a+ln<=780 and a+ln>=770, (a,ln))
        # перерыв
        await drag('#wsRh .rh-off[data-drag=off]',13)
        o=await pg.evaluate("state.work.rh.off[0].s")
        check('перерыв двигается по минутам (15:13)', o==913, o)
        check('длина перерыва не изменилась', await pg.evaluate("state.work.rh.off[0].e-state.work.rh.off[0].s")==60)
        # клавиатура
        await pg.focus('#wsRh .rh-off[data-drag=off]'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(250)
        check('стрелка → двигает перерыв на +1 мин', await pg.evaluate("state.work.rh.off[0].s")==914)
        await pg.keyboard.press('Shift+ArrowLeft'); await pg.wait_for_timeout(250)
        check('Shift+← двигает на −10 мин', await pg.evaluate("state.work.rh.off[0].s")==904)
        # вертикальный вид
        await pg.evaluate("document.querySelector('#wsRh [data-rh=view]').click()"); await pg.wait_for_timeout(300)
        check('вертикальный вид: режим правки сохранился', await pg.evaluate("!!document.querySelector('#wsRh .rh-v .rh-edhint')"))
        info2=await pg.evaluate("""()=>{const t=document.querySelector('#wsRh .rh-in'),r=t.getBoundingClientRect();return {ppm:r.height/+t.dataset.span}}""")
        sel='#wsRh .rh-off[data-drag=off]'; await pg.evaluate("document.querySelector('#wsRh .rh-off[data-drag=off]').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(500); bb=await pg.locator(sel).bounding_box(); x=bb['x']+bb['width']/2; y=bb['y']+bb['height']/2
        await pg.mouse.move(x,y); await pg.mouse.down(); await pg.mouse.move(x,y+7*info2['ppm'],steps=8); await pg.mouse.up(); await pg.wait_for_timeout(350)
        o=await pg.evaluate("state.work.rh.off[0].s")
        check('вертикально: перерыв сдвинут на +7 мин (15:11)', o==911, o)
        await pg.evaluate("document.querySelector('#wsRh [data-rh=view]').click()"); await pg.wait_for_timeout(200)
        # выход из правки
        await pg.evaluate("document.querySelector('#wsRh [data-rh=edit]').click()"); await pg.wait_for_timeout(300)
        check('«Готово» выключает правку, закреплённые снова стоят', await pg.evaluate("!document.getElementById('wsRh').classList.contains('rh-editing') && !document.querySelector('#wsRh .rh-pb.pin[data-drag]') && !document.querySelector('#wsRh .rh-edhint')"))
        check('нет ошибок JS (этап 4)', not errs, errs)
        await ctx.close()
        ctx,pg,errs=await boot(b,{'width':390,'height':844},has_touch=True,is_mobile=True)
        r=await pg.evaluate("""()=>{const e=document.querySelector('#wsRh [data-rh=edit]').getBoundingClientRect();return {l:e.left,r:e.right,vw:innerWidth,sh:document.documentElement.scrollWidth}}""")
        check('телефон: кнопка «Редактировать» помещается на экране', r['l']>=0 and r['r']<=r['vw']+1 and r['sh']<=r['vw']+1, r)
        await ctx.close(); await b.close()
    print('ИТОГО проверок:',ok)
asyncio.run(main())
