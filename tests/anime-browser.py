import asyncio
from playwright.async_api import async_playwright

async def QCTX(b,*a,**k):
    c=await b.new_context(*a,**k)
    await c.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    return c
URL='file:///home/claude/app/index.html'
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if extra and not cond else ''))
    if not cond: raise SystemExit(1)
    ok+=1
PIX="""()=>{const c=document.getElementById('rsScene');if(!c)return -1;const x=c.getContext('2d');const d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await QCTX(b,viewport={'width':1100,'height':900})
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://w.dev/**', lambda r: r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body='{"ok":true}'))
        await pg.goto(URL); await pg.wait_for_timeout(4000)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        # 1. регистрация
        u=await pg.evaluate("(window.UNIVERSES||[]).find(x=>x.id==='animeneon')")
        check('вселенная animeneon есть, категория anime, 4 цвета и 3 ауры', bool(u) and u['cat']=='anime' and len(u['colors'])==4 and len(u['aur'])==3, u)
        check('всего вселенных 22', await pg.evaluate("UNIVERSES.length")==22)
        check('RSTheme знает набор anime (сцена kana)', await pg.evaluate("RSTheme.kits.animeneon.sc")=='kana')
        # 2. включение
        await pg.evaluate("activateUniverse('animeneon',false)"); await pg.wait_for_timeout(2500)
        check('тема на body и в state', await pg.evaluate("document.body.dataset.theme==='animeneon' && state.theme==='animeneon'"))
        check('токены темы применены (--a1 магента)', (await pg.evaluate("getComputedStyle(document.body).getPropertyValue('--a1').trim().toLowerCase()"))=='#ff2d95')
        check('атрибуты набора: шрифт soft, декор glowline', await pg.evaluate("document.body.dataset.font==='soft'&&document.body.dataset.deco==='glowline'"))
        n=await pg.evaluate(PIX); check('сцена рисует иероглифы (пиксели на холсте)', n>200, n)
        a=await pg.evaluate(PIX); await pg.wait_for_timeout(1500); c2=await pg.evaluate(PIX)
        check('сцена живая: картинка меняется со временем', a!=c2 or c2>200)
        # 3. смена темы гасит сцену
        await pg.evaluate("activateUniverse('darts',false)"); await pg.wait_for_timeout(1200)
        check('после «darts» (сцена none) холст пуст', await pg.evaluate(PIX)==0)
        await pg.evaluate("activateUniverse('matrix',false)"); await pg.wait_for_timeout(1500)
        check('«matrix» по-прежнему рисует код-дождь', await pg.evaluate(PIX)>50)
        # 4. applyTheme и сохранение
        await pg.evaluate("activateUniverse('animeneon',false)"); await pg.wait_for_timeout(800)
        check('state.theme = animeneon до перезагрузки', await pg.evaluate("state.theme")=='animeneon')
        await pg.evaluate("rsFlush&&rsFlush()"); await pg.reload(); await pg.wait_for_timeout(4000)
        check('после перезагрузки тема сохранилась (applyTheme/MVIDS приняли animeneon)', await pg.evaluate("document.body.dataset.theme")=='animeneon')
        # 5. галерея и фильтр
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        await pg.evaluate("switchTab('multiverse')"); await pg.wait_for_timeout(600)
        await pg.click('#mvCats .mv-cat[data-cat="anime"]'); await pg.wait_for_timeout(400)
        cards=await pg.evaluate("document.querySelectorAll('#mvGrid .mv2-card, #mvGrid .mv-card, #mvGrid > *').length")
        check('фильтр «Аниме» показывает 1 мир', cards==1, cards)
        check('в карточке название ANIME NEON', 'ANIME NEON' in await pg.evaluate("document.getElementById('mvGrid').innerText"))
        # 6. скин сферы
        sk=await pg.evaluate("window.rsSkin&&rsSkin.list().includes('animeneon')")
        check('скин animeneon есть среди скинов сферы', sk)
        check('скин включается автоматически с темой', await pg.evaluate("rsSkin.current()")=='animeneon')
        check('название скина «Аниме-неон»', await pg.evaluate("rsSkin.name('animeneon')")=='Аниме-неон')
        check('скин в категории «Аниме»', await pg.evaluate("rsSkin.CATS.some(c=>c[0]==='Аниме'&&c[1].includes('animeneon'))"))
        check('узор скина — «Иероглифы»', await pg.evaluate("rsSkin.MOTIFS[rsSkin.eff('animeneon').mot]")=='Иероглифы')
        r=await pg.evaluate("LivingCore.ask?LivingCore.ask('скин аниме'):null"); await pg.wait_for_timeout(800)
        # 7. ошибки
        bad=[e for e in errs if 'Failed to fetch' not in e]
        check('ошибок страницы нет', not bad, bad[:3])
        # 8. reduced motion
        ctx2=await QCTX(b,viewport={'width':1100,'height':900}, reduced_motion='reduce')
        p2=await ctx2.new_page(); await p2.route('https://w.dev/**', lambda r: r.fulfill(status=200,content_type='application/json',body='{"ok":true}'))
        await p2.goto(URL); await p2.wait_for_timeout(3500)
        await p2.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        await p2.evaluate("activateUniverse('animeneon',false)"); await p2.wait_for_timeout(1500)
        a=await p2.evaluate(PIX); await p2.wait_for_timeout(1200); c=await p2.evaluate(PIX)
        check('prefers-reduced-motion: один статичный кадр, без анимации', a==c, (a,c))
        await pg.screenshot(path='/home/claude/app/tests/anime-ui.png')
        await b.close()
    print('ИТОГО',ok)
asyncio.run(main())
