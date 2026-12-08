import asyncio, json
from playwright.async_api import async_playwright
URL='file:///home/claude/app/index.html'
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if (extra and not cond) else ''))
    if not cond: raise SystemExit(1)
    ok+=1
CLEAN="document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())"
# где карточка: 'col' (на экране), 'off' (скрыта)
WHERE="""(id)=>{var e=document.getElementById(id);if(!e)return 'нет';var s=e.closest('.rl-slot');if(!s)return 'без слота';
 if(s.closest('#rlPark'))return 'off';if(s.closest('#rlBoard'))return 'col';if(s.closest('#rlDock'))return 'pin';return 'иное'}"""
VIS="(id)=>{var e=document.getElementById(id);return !!e&&e.getBoundingClientRect().height>0}"
async def boot(ctx, setup=None):
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(3500); await pg.evaluate(CLEAN)
    return pg, errs
async def panel_click(pg, k, s):
    await pg.evaluate("RSLayout.open()"); await pg.wait_for_timeout(200)
    await pg.evaluate("""([k,s])=>{document.querySelector('[data-pa=slot][data-k='+k+'][data-s='+s+']').click()}""",[k,s])
    await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-pa=close]').click()"); await pg.wait_for_timeout(200)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        # ---- 1. ПК, раскладка по умолчанию
        ctx=await b.new_context(viewport={'width':1280,'height':900}); pg,errs=await boot(ctx)
        check('обе карточки — отдельные блоки конструктора', await pg.evaluate("!!RSLayout.reg.rsResCard && !!RSLayout.reg.rsFxCard"))
        check('по умолчанию обе на экране', await pg.evaluate(WHERE,'rsResCard')=='col' and await pg.evaluate(WHERE,'rsFxCard')=='col')
        check('слот «Ресурса» не внутри слота «Подходов»', await pg.evaluate("(()=>{var a=document.getElementById('rsResCard').closest('.rl-slot'),w=document.getElementById('wsCard').closest('.rl-slot');return a!==w&&!w.contains(a)})()"))
        check('стоят после «Подходов» в той же колонке, «Курс» после «Ресурса»', await pg.evaluate("""(()=>{var c=[...document.querySelectorAll('#rlBoard .rl-slot')].map(s=>s.dataset.k),i=c.indexOf('wsCard');return c[i+1]==='rsResCard'&&c[i+2]==='rsFxCard'})()"""))
        check('в панели «Экран» есть строки обоих блоков', await pg.evaluate("RSLayout.open(),!!document.querySelector('[data-pa=slot][data-k=rsResCard]')&&!!document.querySelector('[data-pa=slot][data-k=rsFxCard]')"))
        await pg.evaluate("document.querySelector('[data-pa=close]').click()")
        # ---- 2. скрытие «Подходов» не прячет карточки
        await panel_click(pg,'wsCard','off')
        check('«Подходы» скрыты, «Ресурс» и «Курс» остались', await pg.evaluate(WHERE,'wsCard')=='off' and await pg.evaluate(WHERE,'rsResCard')=='col' and await pg.evaluate(VIS,'rsResCard') and await pg.evaluate(VIS,'rsFxCard'))
        await panel_click(pg,'wsCard','home')
        # ---- 3. убрать «Ресурс» кнопкой панели
        await panel_click(pg,'rsResCard','off')
        check('«Ресурс» убран с экрана (карточки не видно)', await pg.evaluate(WHERE,'rsResCard')=='off' and not await pg.evaluate(VIS,'rsResCard'))
        check('«Курс» при этом остался', await pg.evaluate(WHERE,'rsFxCard')=='col' and await pg.evaluate(VIS,'rsFxCard'))
        await pg.evaluate("persist()"); await pg.reload(); await pg.wait_for_timeout(3500); await pg.evaluate(CLEAN)
        check('после перезагрузки «Ресурс» остаётся убранным, «Курс» на месте', await pg.evaluate(WHERE,'rsResCard')=='off' and await pg.evaluate(WHERE,'rsFxCard')=='col')
        # ---- 4. вернуть
        await panel_click(pg,'rsResCard','home')
        check('«Ресурс» возвращён на экран и работает (карточка видна)', await pg.evaluate(WHERE,'rsResCard')=='col' and await pg.evaluate(VIS,'rsResCard') and await pg.evaluate("!!document.querySelector('#rsResCard [data-r=start]')"))
        # ---- 5. убрать «Курс», закрепить «Ресурс» наверху
        await panel_click(pg,'rsFxCard','off'); await panel_click(pg,'rsResCard','pin')
        check('«Курс» убран, «Ресурс» закреплён сверху', await pg.evaluate(WHERE,'rsFxCard')=='off' and await pg.evaluate(WHERE,'rsResCard')=='pin')
        await panel_click(pg,'rsFxCard','home')
        check('«Курс» добавлен обратно на экран', await pg.evaluate(WHERE,'rsFxCard')=='col' and await pg.evaluate("!!document.querySelector('#rsFxCard')"))
        check('ошибок страницы нет (ПК)', not errs, errs[:3]); await ctx.close()
        # ---- 6. старая раскладка пользователя (без флага): карточки добавляются, прежние настройки целы
        ctx=await b.new_context(viewport={'width':1280,'height':900}); pg,errs=await boot(ctx)
        await pg.evaluate("""()=>{var P=state.layout.pc;delete P.resFxAdded;P.cols=P.cols.map(c=>c.filter(k=>k!=='rsResCard'&&k!=='rsFxCard'));P.cols[0]=P.cols[0].filter(k=>k!=='hunter_perks');saveState()}""")
        await pg.evaluate("persist()"); await pg.reload(); await pg.wait_for_timeout(3500); await pg.evaluate(CLEAN)
        check('старая раскладка: карточки добавились сами', await pg.evaluate(WHERE,'rsResCard')=='col' and await pg.evaluate(WHERE,'rsFxCard')=='col')
        check('старая раскладка: ранее скрытый блок остался скрытым', await pg.evaluate("!state.layout.pc.cols.some(c=>c.includes('hunter_perks'))"))
        check('флаг записан (больше не навязываются)', await pg.evaluate("state.layout.pc.resFxAdded===true"))
        # если «Подходы» были убраны раньше, карточки всё равно появляются (в последней колонке)
        await pg.evaluate("""()=>{var P=state.layout.pc;delete P.resFxAdded;P.cols=P.cols.map(c=>c.filter(k=>!['wsCard','rsResCard','rsFxCard'].includes(k)));saveState()}""")
        await pg.evaluate("persist()"); await pg.reload(); await pg.wait_for_timeout(3500); await pg.evaluate(CLEAN)
        check('«Подходы» были убраны раньше: карточки всё равно видны', await pg.evaluate(WHERE,'wsCard')=='off' and await pg.evaluate(WHERE,'rsResCard')=='col' and await pg.evaluate(WHERE,'rsFxCard')=='col')
        check('ошибок страницы нет (старая раскладка)', not errs, errs[:3]); await ctx.close()
        # ---- 7. телефон (одна колонка)
        ctx=await b.new_context(viewport={'width':390,'height':844}); pg,errs=await boot(ctx)
        check('телефон: обе карточки на экране', await pg.evaluate(WHERE,'rsResCard')=='col' and await pg.evaluate(WHERE,'rsFxCard')=='col')
        await panel_click(pg,'rsFxCard','off'); await panel_click(pg,'rsResCard','off')
        check('телефон: обе убираются', await pg.evaluate(WHERE,'rsResCard')=='off' and await pg.evaluate(WHERE,'rsFxCard')=='off')
        await panel_click(pg,'rsFxCard','home')
        check('телефон: «Курс» добавляется обратно', await pg.evaluate(WHERE,'rsFxCard')=='col')
        check('ошибок страницы нет (телефон)', not errs, errs[:3]); await ctx.close()
        print('\nИтого проверок:',ok); await b.close()
asyncio.run(main())
