import asyncio, json, re, datetime
from playwright.async_api import async_playwright

async def QCTX(b,*a,**k):
    c=await b.new_context(*a,**k)
    await c.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    return c
URL='file:///home/claude/app/index.html'
TODAY=datetime.date.today().isoformat()
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if extra and not cond else ''))
    if not cond: raise SystemExit(1)
    ok+=1
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await QCTX(b,viewport={'width':1100,'height':1000})
        pg=await ctx.new_page(); errs=[]; fxreq=[]; posts=[]
        net={'down':False}; cloud={'fx':None,'bad':False}
        pg.on('pageerror', lambda e: errs.append(str(e)))
        async def cur(route):
            u=route.request.url; fxreq.append(u)
            if net['down']: await route.abort(); return
            m=re.search(r'currency-api@([\w-]+)/',u) or re.search(r'//([\w-]+)\.currency-api\.pages\.dev',u); d=m.group(1)
            body={'date':TODAY,'rub':{'vnd':312}} if d=='latest' else {'date':d,'rub':{'vnd':300}}
            await route.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps(body))
        async def worker(route):
            r=route.request; path=r.url.split('w.dev')[1].split('?')[0]
            if r.method=='POST':
                try: posts.append((path,json.loads(r.post_data or '{}')))
                except Exception: posts.append((path,{}))
            body={'ok':True}
            if path=='/pull': body={'ok':True,'cmds':[]}
            if path=='/mpull': body={'ok':True,'tok':'','ops':[]}
            if path=='/apull': body={'ok':True,'ids':[],'keys':[]}
            if path=='/fx': body={'ok':False,'error':'нет данных'} if cloud['bad'] else {'ok':True,**cloud['fx']}
            await route.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps(body))
        await ctx.route(re.compile(r'currency-api'), cur)
        await ctx.route('https://w.dev/**', worker)
        dated=lambda: len([u for u in fxreq if '@latest' not in u and '//latest.' not in u])
        txt=lambda: pg.evaluate("document.getElementById('rsFxCard').innerText.replace(/\\u00a0/g,' ')")
        await pg.goto(URL); await pg.wait_for_timeout(4500)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        # ----- 1. карточка и первая загрузка
        check('карточка есть и стоит сразу после карточки «Ресурс»', await pg.evaluate("document.getElementById('rsResCard').closest('.rl-slot').nextElementSibling===document.getElementById('rsFxCard').closest('.rl-slot')"))
        t=await txt()
        check('показан курс: 100 ₽ = 31 200 ₫ и 1 ₽ = 312,00 ₫', '100 ₽ = 31 200 ₫' in t and '1 ₽ = 312,00 ₫' in t, t[:200])
        check('история копится (4 дня из 7) — оценки ещё нет', 'Копится история для сравнения (4/7 дн.)' in t, t[:300])
        check('до оценки плашки нет', await pg.evaluate("document.querySelectorAll('#rsRemBan .rr-ban').length")==0 and await pg.evaluate("rsAck.pending().filter(x=>x.id.startsWith('fxfav')).length")==0)
        n_d=dated(); check('за первую загрузку догружено не больше 4 прошлых дат', n_d<=4, n_d)
        # ----- 2. набралось 7+ дней → «очень выгодно», плашка и запись в реестре
        await pg.evaluate("rsFx.refresh(false)"); await pg.wait_for_timeout(1500)
        t=await txt()
        check('оценка: очень выгодно, +4,0 % к среднему', 'очень выгодно' in t.lower() and '+4,0 %' in t and 'Среднее за 8 дн.' in t, t[:400])
        check('плашка «Курс очень выгодный!» показана', 'Курс очень выгодный' in await pg.evaluate("document.getElementById('rsRemBan').innerText"))
        check('запись в реестре «непринятых»', await pg.evaluate("rsAck.pending().filter(x=>/^fxfav:\\d{4}-\\d{2}-\\d{2}:very$/.test(x.id)).length")==1)
        check('график нарисован', await pg.evaluate("!!document.querySelector('#rsFxCard svg.fx-sp polyline')"))
        await pg.evaluate("rsFx.refresh(true)"); await pg.wait_for_timeout(1200)
        check('повторное обновление не дублирует плашку и запись', await pg.evaluate("document.querySelectorAll('#rsRemBan .rr-ban').length")==1 and await pg.evaluate("rsAck.pending().filter(x=>x.id.startsWith('fxfav')).length")==1)
        await pg.click('#rsRemBan [data-a="ok"]'); await pg.wait_for_timeout(400)
        check('«Понял» снимает запись о курсе', await pg.evaluate("rsAck.pending().filter(x=>x.id.startsWith('fxfav')).length")==0)
        # ----- 3. калькулятор
        await pg.fill('#rsFxRub','20000'); await pg.wait_for_timeout(200)
        check('калькулятор ₽→₫', (await pg.inner_text('#rsFxVnd')).replace('\u00a0',' ')=='6 240 000')
        check('сумма запомнена в настройках', await pg.evaluate("state.fx.amount")==20000)
        await pg.fill('#rsFxVndIn','3120000'); await pg.wait_for_timeout(200)
        check('калькулятор ₫→₽', (await pg.inner_text('#rsFxRubOut')).replace('\u00a0',' ')=='10 000')
        # ----- 4. настройки
        await pg.evaluate("document.querySelector('#rsFxCard .fx-set').open=true")
        await pg.select_option('#rsFxMg','5'); await pg.wait_for_timeout(1200)
        t=await txt()
        check('порог 5 %: +4,0 % уже «обычный курс»', 'обычный' in t.lower() and await pg.evaluate("state.fx.margin")==5, t[:300])
        await pg.select_option('#rsFxMg','2'); await pg.wait_for_timeout(1200)
        await pg.uncheck('#rsFxWarn'); await pg.wait_for_timeout(300)
        check('предупреждения выключаются', await pg.evaluate("state.fx.warn")==False)
        await pg.check('#rsFxWarn'); await pg.wait_for_timeout(300)
        # ----- 5. выключено → запросов нет
        await pg.uncheck('#rsFxOn'); await pg.wait_for_timeout(300); n=len(fxreq)
        await pg.evaluate("rsFx.refresh(true)"); await pg.wait_for_timeout(500)
        check('выключено: карточка свёрнута и запросов нет', len(fxreq)==n and 'Выключено' in await txt())
        await pg.check('#rsFxOn'); await pg.wait_for_timeout(2500)
        # ----- 6. сбой сети: оба адреса пробуются, повтор не чаще чем раз в 15 минут
        net['down']=True
        await pg.evaluate("()=>{localStorage.removeItem('rs_fx_cache')}")
        n=len(fxreq); await pg.evaluate("rsFx.refresh(true)"); await pg.wait_for_timeout(2500)
        lat=[u for u in fxreq[n:] if '@latest' in u or '//latest.' in u]  # фоновая догрузка истории (раз в минуту) идёт по датам и в счёт не входит
        check('сбой: пробуются основной адрес и зеркало', len(lat)==2, (len(lat),len(fxreq)-n))
        tt=await txt(); check('сообщение об ошибке без падения', 'не загружен' in tt and not errs, (tt[:200], errs[:3]))
        n=len(fxreq); await pg.evaluate("rsFx.refresh(false)"); await pg.wait_for_timeout(500)
        check('повтор сразу не делается (пауза после сбоя)', len(fxreq)==n)
        net['down']=False
        await pg.evaluate("rsFx.refresh(true)"); await pg.wait_for_timeout(1500)
        check('сеть вернулась: курс загружен', '100 ₽ = 31 200 ₫' in await txt())
        await pg.wait_for_timeout(2500)
        # ----- 7. облачный режим
        hist=[[(datetime.date.today()-datetime.timedelta(days=i)).isoformat(),300] for i in range(30,0,-1)]
        cloud['fx']={'fx':{},'rate':305,'date':TODAY,'ts':0,'avg':300,'n':30,'dev':1.7,'level':'normal','hist':hist}
        await pg.evaluate("""()=>{localStorage.setItem('rs_tg_v1',JSON.stringify({mode:'cloud',url:'https://w.dev',secret:'s',token:'',chat:'',ev:{setStart:false,setEnd:true,brkStart:false,brkEnd:true,steps:false,plan:true,lead:0,rem:true,missions:true,mtime:'08:00'}}));localStorage.removeItem('rs_fx_cache')}""")
        await pg.wait_for_timeout(3000)   # дать закончиться фоновой догрузке прошлого шага
        n=len(fxreq); posts.clear(); await pg.evaluate("rsFx.refresh(true)"); await pg.wait_for_timeout(1500)
        t=await txt()
        check('облако: цифры из воркера, источник «облако»', '1 ₽ = 305,00 ₫' in t and 'Данные: облако' in t, t[:300])
        check('облако: прямых запросов к API курсов нет', len(fxreq)==n)
        check('облако: оценка по истории воркера (30 дн., +1,7 %)', 'Среднее за 30 дн.' in t and '+1,7 %' in t and 'обычный' in t.lower(), t[:400])
        cf=[b for (pth,b) in posts if pth=='/fxcfg']
        check('облако: настройки ушли в /fxcfg', cf and cf[-1].get('on') is True and cf[-1].get('at')=='09:00' and cf[-1].get('margin')==2 and cf[-1].get('warn') is True and isinstance(cf[-1].get('tz'),int), cf)
        await pg.click('#rsFxCard [data-a="tg"]'); await pg.wait_for_timeout(600)
        check('«Прислать в Telegram» → /fx/test', any(pth=='/fx/test' for pth,_ in posts), posts[-3:])
        cloud['bad']=True; await pg.evaluate("localStorage.removeItem('rs_fx_cache')")
        await pg.evaluate("rsFx.refresh(true)"); await pg.wait_for_timeout(1800)
        check('в облаке нет данных → запасной путь через интернет', 'Данные: интернет' in await txt())
        cloud['bad']=False
        # ----- 8. снимок и итог
        await pg.evaluate("localStorage.setItem('rs_tg_v1','{}');localStorage.removeItem('rs_fx_cache')"); await pg.evaluate("rsFx.refresh(true)"); await pg.wait_for_timeout(1500)
        await pg.evaluate("rsFx.refresh(false)"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#rsFxCard .fx-set').open=true")
        el=await pg.query_selector('#rsFxCard'); await el.scroll_into_view_if_needed(); await el.screenshot(path='/home/claude/app/tests/fx-ui.png')
        real=[e for e in errs if 'currency' not in e.lower()]
        check('ошибок страницы нет', not real, real[:3])
        await b.close()
    print('\nВсего пройдено:', ok)
asyncio.run(main())
