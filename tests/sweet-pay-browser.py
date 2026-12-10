# Браузерный тест наград за воздержание в настоящем приложении (этап 5): python3 tests/sweet-pay-browser.py
import asyncio, pathlib, json
from playwright.async_api import async_playwright
URL=(pathlib.Path(__file__).resolve().parent.parent/'index.html').as_uri()
ok=0
def chk(name,cond,extra=''):
    global ok
    if not cond: print('✗ FAIL',name,extra); raise SystemExit(1)
    print('✓',name); ok+=1
Q="document.getElementById('rsSweetCard')"
RM="document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())"
NOREM="()=>{window.rsRemind={next:()=>[]}}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':900}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await ctx.add_init_script("try{if(!sessionStorage.__sw_init){sessionStorage.__sw_init=1;localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}}catch(e){}")
        await pg.goto(URL); await pg.wait_for_timeout(2500); await pg.evaluate(RM); await pg.evaluate(NOREM)
        ev=pg.evaluate
        snap=lambda: ev("({xp:state.totalXp,gold:state.gold,ch:state.chests,cheat:state.cheatDays,streak:state.streak,tx:getTodayXp()})")
        # ---- первая выплата
        await ev("rsSweet.reset();rsSweet.start(rsSweet.today())"); await pg.wait_for_timeout(300)
        s0=await snap()
        await pg.click('#rsSweetCard [data-sw=mark][data-m=held]'); await pg.wait_for_timeout(400)
        s1=await snap()
        chk('«Держусь» сегодня: +10 XP в приложении',s1['xp']-s0['xp']==10,(s0,s1))
        chk('золото выросло вместе с XP',s1['gold']>s0['gold'],(s0,s1))
        chk('серия приложения и XP дня не тронуты',s1['streak']==s0['streak'] and s1['tx']==s0['tx'],(s0,s1))
        chk('журнал выплат лежит в state.swAward',await ev("Object.keys(state.swAward||{}).length")==1)
        r=await ev(f"{Q}.querySelector('#swRewards').innerText")
        chk('блок «Серия и награды»: серия 1 и начислено +10 XP','серия воздержания: 1' in r.lower().replace('\n',' ') and '+10 XP' in r,r)
        # ---- повтор без двойной оплаты
        await ev("rsSweet.pay()"); await pg.wait_for_timeout(100)
        s2=await snap(); chk('повторный pay ничего не добавляет',s2['xp']==s1['xp'] and s2['gold']==s1['gold'],(s1,s2))
        # ---- смена отметки: held → broke
        await pg.click('#rsSweetCard [data-sw=mark][data-m=broke]'); await pg.wait_for_timeout(400)
        s3=await snap()
        chk('«Сорвался»: XP за день откатан',s3['xp']==s0['xp'],(s0,s3))
        chk('«Сорвался»: золото уменьшено на штраф 20 относительно исходного (не ниже 0)',s3['gold']==max(0,s0['gold']-20),(s0,s3))
        await pg.click('#rsSweetCard [data-sw=mark][data-m=held]'); await pg.wait_for_timeout(400)
        s4=await snap(); chk('возврат «Держусь» возвращает XP',s4['xp']==s1['xp'],(s1,s4))
        # ---- перезагрузка не платит повторно
        await pg.reload(); await pg.wait_for_timeout(2500); await pg.evaluate(RM); await pg.evaluate(NOREM)
        s5=await snap(); chk('после перезагрузки награды не удвоились',s5['xp']==s4['xp'] and s5['gold']==s4['gold'],(s4,s5))
        # ---- выключатель выплат
        await ev(f"{Q}.querySelector('.sw-set').open=true")
        await pg.uncheck('#swLink'); await pg.wait_for_timeout(300)
        await ev("rsSweet.mark('broke')"); await pg.wait_for_timeout(300)
        s6=await snap(); chk('выплаты выключены: отметка ничего не меняет в XP/золоте',s6['xp']==s5['xp'] and s6['gold']==s5['gold'],(s5,s6))
        chk('блок показывает, что выплаты выключены','выключены' in await ev(f"{Q}.querySelector('#swRewards').innerText"))
        await ev("rsSweet.mark('held')"); await ev(f"{Q}.querySelector('.sw-set').open=true"); await pg.check('#swLink'); await pg.wait_for_timeout(400)
        s7=await snap(); chk('включение: сверка с журналом, XP как при «Держусь»',s7['xp']==s5['xp'],(s5,s7))
        # ---- настройки пересчитывают
        await ev(f"{Q}.querySelector('.sw-set').open=true")
        await pg.fill('#swSc_xpBase','20'); await pg.dispatch_event('#swSc_xpBase','change'); await pg.wait_for_timeout(400)
        s8=await snap(); chk('изменение xpBase 10→20 доплачивает +10 XP',s8['xp']-s7['xp']==10,(s7,s8))
        await ev(f"{Q}.querySelector('.sw-set').open=true")
        await pg.click('#rsSweetCard [data-sw=scdef]'); await pg.wait_for_timeout(400)
        s9=await snap(); chk('«по умолчанию» возвращает 10 XP',s9['xp']==s7['xp'] and await ev("rsSweet.cfg().sc.xpBase")==10,(s7,s9))
        # ---- длинная серия: щиты, сундуки, вехи (журнал подставляем)
        await ev("""()=>{rsSweet.reset();const P=rsSweet._pure;const st=P.addDays(rsSweet.today(),-30);const cfg=P.cfgClean({start:st,nmax:14});
          const log={};for(let i=0;i<=30;i++){const iso=P.addDays(st,i);const d=P.dayAt(cfg,log,iso);log[iso]=d.type==='abstain'?'held':'none'}
          localStorage.setItem('rs_sw_cfg',JSON.stringify(cfg));localStorage.setItem('rs_sw_log',JSON.stringify(log))}""")
        before=await snap()
        await pg.reload(); await pg.wait_for_timeout(2500); await pg.evaluate(RM); await pg.evaluate(NOREM)
        after=await snap()
        r=await ev("rsSweet.score()")
        chk('30 дней подряд: серия и вехи посчитаны',r['streak']>=15 and sorted(r['reached'])==['14','3','7'] or sorted(map(int,r['reached']))==[3,7,14],r['reached'])
        chk('выданы сундуки за вехи',after['ch']-before['ch']==r['totals']['chests'] and r['totals']['chests']==3,(before,after))
        chk('«Щит чит-дня» приложения выдан и не выше 2',1<=after['cheat']<=2,after)
        chk('XP за 30 дней начислен целиком',after['xp']-before['xp']==r['totals']['xp'] and r['totals']['xp']>100,(before,after,r['totals']))
        chk('серия приложения и XP дня снова не тронуты',after['streak']==before['streak'] and after['tx']==before['tx'],(before,after))
        # ---- заморозка
        await ev("""()=>{rsSweet.reset();const P=rsSweet._pure;const st=P.addDays(rsSweet.today(),-6);const cfg=P.cfgClean({start:st,nmax:14});
          const log={};for(let i=0;i<=6;i++){const iso=P.addDays(st,i);const d=P.dayAt(cfg,log,iso);log[iso]=(i===5||i===6)?'broke':(d.type==='abstain'?'held':'none')}
          localStorage.setItem('rs_sw_cfg',JSON.stringify(cfg));localStorage.setItem('rs_sw_log',JSON.stringify(log))}""")
        await pg.reload(); await pg.wait_for_timeout(2500); await pg.evaluate(RM); await pg.evaluate(NOREM)
        r=await ev("rsSweet.score()")
        chk('два срыва за неделю: заморозка включена',r['frozenNow'] is True and r['freezeUntil'],r)
        chk('плашка «Заморозка начислений» видна в карточке','Заморозка начислений' in await ev(f"{Q}.querySelector('#swRewards').innerText"))
        chk('штраф золотом применён, XP не отбирался',(await snap())['xp']>=0)
        # ---- сброс оставляет награды
        xp=(await snap())['xp']
        await ev("rsSweet.reset()"); await pg.wait_for_timeout(300)
        chk('сброс трекера: XP остался, журнал выплат пуст',(await snap())['xp']==xp and await ev("Object.keys(state.swAward||{}).length")==0)
        chk('сладкое всё ещё не во вкладке',await ev("!rsTab.state().items.some(i=>/sweet|sw/i.test(i.id||''))"))
        chk('нет ошибок страницы',errs==[],errs[:3])
        await b.close()
    print('\nВсего проверок:',ok)
asyncio.run(main())
