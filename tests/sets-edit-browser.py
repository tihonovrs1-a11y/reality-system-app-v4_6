# Этап 4 пакета v9.9.36: длительность/время подхода в карточке и дубль (кнопка, Option+перетаскивание)
import asyncio, os, datetime
from playwright.async_api import async_playwright
URL='file://'+os.path.abspath(os.path.join(os.path.dirname(__file__),'..','index.html'))
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if (extra and not cond) else ''))
    if not cond: raise SystemExit(1)
    ok+=1
BL="""()=>[...document.querySelectorAll('#wsRh .rh-pb')].map(e=>{const m=/(\\d\\d):(\\d\\d)–(\\d\\d):(\\d\\d)/.exec(e.title);return {s:+m[1]*60+ +m[2],e:+m[3]*60+ +m[4],pin:e.classList.contains('pin')}})"""
SET="""()=>{const w=state.work;w.target=6;w.rh.start='09:00';w.rh.end='19:00';w.rh.off=[];w.rh.slots=[];delete w.rh.re;w.len=15;w.rampN=0;persist();render()}"""
async def boot(b):
    ctx=await b.new_context(viewport={'width':1280,'height':900}); pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    await pg.clock.install(time=datetime.datetime(2026,12,9,8,0))
    await pg.goto(URL); await pg.wait_for_timeout(3000)
    await pg.evaluate("document.querySelectorAll('.rsp-ov,#rsMq').forEach(e=>e.remove())")
    await pg.evaluate(SET); await pg.evaluate("document.getElementById('wsRh').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
    return ctx,pg,errs
async def open_card(pg,i):
    bx=await pg.locator(f'#wsRh .rh-pb[data-i="{i}"]').bounding_box()
    await pg.mouse.click(bx['x']+bx['width']/2,bx['y']+bx['height']/2); await pg.wait_for_timeout(300)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx,pg,errs=await boot(b)
        bl=await pg.evaluate(BL); check('6 подходов по 15 мин',len(bl)==6 and all(x['e']-x['s']==15 for x in bl),bl)
        await open_card(pg,1)
        check('в карточке есть длительность, дубль и время',await pg.evaluate("!!(scLn&&scLm&&scLp&&scDup&&scTm)"))
        t1=bl[1]['s']
        await pg.click('#scLp'); await pg.wait_for_timeout(300)
        bl=await pg.evaluate(BL)
        PN=lambda bl:[x for x in bl if x['pin']]
        check('+5 → закреплённый подход длится 20 мин и стоит на прежнем времени',len(PN(bl))==1 and PN(bl)[0]['e']-PN(bl)[0]['s']==20 and PN(bl)[0]['s']==t1,bl)
        check('карточка перерисовалась с 20',await pg.evaluate("document.getElementById('scLn').value")=='20')
        await pg.fill('#scLn','35'); await pg.dispatch_event('#scLn','change'); await pg.wait_for_timeout(300)
        bl=await pg.evaluate(BL); check('ввод 35 мин',PN(bl)[0]['e']-PN(bl)[0]['s']==35,bl)
        await pg.click('#scLm'); await pg.wait_for_timeout(300)
        bl=await pg.evaluate(BL); check('−5 → 30 мин',PN(bl)[0]['e']-PN(bl)[0]['s']==30,bl)
        # длина не залезает на соседний перерыв
        await pg.evaluate("()=>{const w=state.work,s=%d+40;w.rh.off=[{id:'o1',n:'Обед',ic:'🍽',s:s,e:s+30}];persist();render()}"%t1)
        await pg.wait_for_timeout(300)
        await pg.fill('#scLn','120'); await pg.dispatch_event('#scLn','change'); await pg.wait_for_timeout(300)
        bl=await pg.evaluate(BL); check('120 мин упирается в перерыв (не позже начала перерыва)',PN(bl)[0]['e']<=t1+40,bl)
        # сброс замка сбрасывает длину
        await pg.click('#scL'); await pg.wait_for_timeout(300)
        bl=await pg.evaluate(BL); check('снятие замка возвращает 15 мин',all(x['e']-x['s']==15 for x in bl),bl)
        # дубль кнопкой
        await pg.click('#scX'); await pg.evaluate(SET); await pg.wait_for_timeout(300)
        await open_card(pg,2); b0=await pg.evaluate(BL); s2=b0[2]
        await pg.click('#scDup'); await pg.wait_for_timeout(400)
        bl=await pg.evaluate(BL); tg=await pg.evaluate("state.work.target")
        check('дубль: подходов 7, цель 7',len(bl)==7 and tg==7,(len(bl),tg))
        check('оригинал на месте и закреплён',any(x['s']==s2['s'] and x['pin'] for x in bl),bl)
        check('копия закреплена, без пересечений',sum(x['pin'] for x in bl)==2 and all(bl[k]['e']<=bl[k+1]['s'] for k in range(6)),bl)
        check('нет ошибок страницы',not errs,errs); await ctx.close()
        # --- Option+перетаскивание
        ctx,pg,errs=await boot(b)
        await pg.click('#wsRh [data-rh=edit]'); await pg.wait_for_timeout(300)
        bl=await pg.evaluate(BL); s3=bl[3]['s']
        bx=await pg.locator('#wsRh .rh-pb[data-i="3"]').bounding_box(); cx,cy=bx['x']+bx['width']/2,bx['y']+bx['height']/2
        await pg.keyboard.down('Alt'); await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx+80,cy,steps=6)
        check('при Option-перетаскивании остаётся «призрак» оригинала',await pg.evaluate("document.querySelectorAll('#wsRh .rh-ghost').length")==1)
        await pg.mouse.move(cx+160,cy,steps=6); await pg.mouse.up(); await pg.keyboard.up('Alt'); await pg.wait_for_timeout(400)
        bl=await pg.evaluate(BL); tg=await pg.evaluate("state.work.target")
        check('Option-дубль: подходов 7, цель 7',len(bl)==7 and tg==7,(len(bl),tg))
        check('оригинал остался на своём времени',any(x['s']==s3 and x['pin'] for x in bl),(s3,bl))
        check('копия появилась позже оригинала',any(x['pin'] and x['s']>s3+30 for x in bl),bl)
        check('призраков не осталось',await pg.evaluate("document.querySelectorAll('#wsRh .rh-ghost').length")==0)
        # обычное перетаскивание без Option цель не меняет
        await pg.evaluate(SET); await pg.wait_for_timeout(300)
        bx=await pg.locator('#wsRh .rh-pb[data-i="3"]').bounding_box(); cx,cy=bx['x']+bx['width']/2,bx['y']+bx['height']/2
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx+120,cy,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(400)
        tg=await pg.evaluate("state.work.target"); bl=await pg.evaluate(BL)
        check('без Option: просто перенос, подходов по-прежнему 6',tg==6 and len(bl)==6 and sum(x['pin'] for x in bl)==1,(tg,len(bl)))
        check('нет ошибок страницы',not errs,errs); await ctx.close()
        # лимит 28
        ctx,pg,errs=await boot(b)
        await pg.evaluate("()=>{state.work.target=28;persist();render()}"); await pg.wait_for_timeout(300)
        await open_card(pg,0); await pg.click('#scDup'); await pg.wait_for_timeout(300)
        check('при 28 подходах дубль не создаётся',await pg.evaluate("state.work.target")==28)
        check('нет ошибок страницы',not errs,errs); await ctx.close(); await b.close()
    print('ИТОГО проверок:',ok)
asyncio.run(main())
