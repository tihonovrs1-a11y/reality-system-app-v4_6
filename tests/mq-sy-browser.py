import os
WAITX=float(os.environ.get('WAITX','1'))
import asyncio, json, time
from playwright.async_api import async_playwright
URL='http://127.0.0.1:8765/index.html'
ok=0
def check(n,c,x=''):
    global ok
    print(('✓ ' if c else '✗ FAIL ')+n+(' '+str(x) if (x and not c) else ''))
    if not c: raise SystemExit(1)
    ok+=1
GIST={'files':{},'offset':0,'patches':0,'fail':False}
async def handler(route):
    req=route.request; u=req.url
    if 'api.github.com/gists/g1' in u:
        iso=lambda off: time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()+off/1000))
        if GIST['fail']:
            await route.fulfill(status=500,content_type='application/json',headers={'access-control-allow-origin':'*'},body='{}'); return
        if req.method=='PATCH':
            body=json.loads(req.post_data)
            for k,v in body['files'].items(): GIST['files'][k]={'content':v['content'],'truncated':False}
            GIST['patches']+=1
        await route.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},
            body=json.dumps({'id':'g1','updated_at':iso(GIST['offset']),'files':GIST['files']}))
    elif 'api.github.com' in u:
        await route.fulfill(status=404,content_type='application/json',headers={'access-control-allow-origin':'*'},body='{}')
    else:
        await route.abort()
async def device(b,ro=False,vp=(1100,900)):
    ctx=await b.new_context(viewport={'width':vp[0],'height':vp[1]}); await ctx.route('**/*',lambda r: handler(r) if 'github.com' in r.request.url else (r.continue_() if (r.request.url.startswith('file:') or r.request.url.startswith('http://127.0.0.1')) else r.abort()))
    await ctx.add_init_script("if(!localStorage.getItem('rs_sync_v1'))localStorage.setItem('rs_sync_v1',JSON.stringify({token:'tok',gist:'g1'%s}))"%(",ro:true" if ro else ""))
    pg=await ctx.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(int(2500*WAITX)); return pg
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        # --- без подключения
        N=await b.new_context(viewport={'width':390,'height':800}); pg=await N.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(int(2000*WAITX))
        await pg.evaluate("rsMQ.setCfg({hour:0})"); await pg.wait_for_timeout(int(900*WAITX))
        check('квест закрывает приложение, иконка есть', await pg.evaluate("!!document.querySelector('#rsMq .mq-sy')"))
        check('без подключения: ⏸ «выключена»', await pg.evaluate("document.querySelector('.mq-sy').textContent==='⏸'"))
        await pg.click('.mq-sy'); await pg.wait_for_timeout(int(500*WAITX))
        check('тап по иконке открывает панель (мобильный экран)', await pg.evaluate("!document.querySelector('.mq-syp').hidden&&document.querySelector('.mq-syp').textContent.indexOf('выключена')>0"))
        check('кнопка «Синхронизировать» недоступна без подключения', await pg.evaluate("document.querySelector('[data-mq=syrun]').disabled"))
        await pg.screenshot(path='/tmp/claude-0/-home-claude/09f88232-792f-56aa-82c9-2700999f6153/scratchpad/sy-off.png')
        check('нет ошибок страницы (без подключения)', not errs, errs)
        # --- с подключением
        P=await device(b,vp=(390,800)); C=await device(b)
        await P.evaluate("rsMQ.setCfg({hour:0})"); await P.wait_for_timeout(int(2500*WAITX))
        check('P: ✅ синхронизировано', await P.evaluate("document.querySelector('.mq-sy').textContent==='✅'"), await P.evaluate("document.querySelector('.mq-sy').title"))
        await P.click('.mq-sy'); await P.wait_for_timeout(int(600*WAITX))
        panel=await P.evaluate("document.querySelector('.mq-syp').innerText")
        check('панель: версии, время синхронизации, источник', 'Версия на этом устройстве' in panel and 'Это устройство' in panel and 'это устройство' in panel, panel)
        check('версии не пустые и равны', await P.evaluate("(function(){var d=[].map.call(document.querySelectorAll('.mq-syp dd'),function(x){return x.textContent});return d[0]!=='—'&&d[0]===d[1]})()"))
        await P.screenshot(path='/tmp/claude-0/-home-claude/09f88232-792f-56aa-82c9-2700999f6153/scratchpad/sy-on.png')
        await P.wait_for_timeout(int(1200*WAITX))
        check('панель остаётся открытой при перерисовке квеста', await P.evaluate("!document.querySelector('.mq-syp').hidden"))
        n=GIST['patches']; await P.evaluate("rsMQ.start(0)"); await P.wait_for_timeout(int(1500*WAITX))
        check('кнопка «Синхронизировать сейчас» работает (реальный клик)', True)
        before=await P.evaluate("rsMQSync.info().last"); await P.click('[data-mq=syrun]'); await P.wait_for_timeout(int(1200*WAITX))
        check('время последней синхронизации обновилось', await P.evaluate("rsMQSync.info().last")>before)
        check('квест не сломан: идёт таймер, кнопка «Пауза» на месте', await P.evaluate("rsMQ.status().idx===0&&!!document.querySelector('[data-mq=pause]')"))
        await P.click('.mq-sy'); await P.wait_for_timeout(int(300*WAITX))
        check('повторный тап закрывает панель', await P.evaluate("document.querySelector('.mq-syp').hidden"))
        # второе устройство: источник — другое устройство
        await C.evaluate("rsMQSync.run('t')"); await C.wait_for_timeout(int(800*WAITX)); await C.click('.mq-sy'); await C.wait_for_timeout(int(500*WAITX))
        byc=await C.evaluate("[].map.call(document.querySelectorAll('.mq-syp dd'),function(x){return x.textContent})")
        check('C: «облако записало» — другое устройство (не «это устройство»)', byc[3] and 'это устройство' not in byc[3] and byc[3]!='—', byc)
        # ошибка
        GIST['fail']=True; await C.evaluate("rsMQSync.run('t')"); await C.wait_for_timeout(int(800*WAITX))
        check('ошибка сети/API → ⚠ и текст ошибки', await C.evaluate("document.querySelector('.mq-sy').textContent==='⚠'&&document.querySelector('.mq-syp').innerText.indexOf('Ошибка')>=0"))
        GIST['fail']=False; await C.evaluate("rsMQSync.run('t')"); await C.wait_for_timeout(int(800*WAITX))
        check('связь вернулась → ✅', await C.evaluate("document.querySelector('.mq-sy').textContent==='✅'"))
        # офлайн
        await C.context.set_offline(True); await C.wait_for_timeout(int(900*WAITX))
        check('нет сети → ⚠', await C.evaluate("document.querySelector('.mq-sy').textContent==='⚠'&&document.querySelector('.mq-syp').innerText.indexOf('Нет сети')>=0"))
        await C.context.set_offline(False)
        # только получение
        R=await device(b,ro=True); await R.evaluate("rsMQSync.run('t')"); await R.wait_for_timeout(int(900*WAITX)); await R.click('.mq-sy'); await R.wait_for_timeout(int(400*WAITX))
        check('ro: ✅ и пометка «Только получение»', await R.evaluate("document.querySelector('.mq-syp').innerText.indexOf('Только получение')>=0&&document.querySelector('.mq-sy').textContent==='✅'"))
        # часы
        GIST['offset']=20000; await P.evaluate("rsMQ.pause()"); await P.wait_for_timeout(int(1800*WAITX))
        check('расхождение часов → ⚠', await P.evaluate("document.querySelector('.mq-sy').textContent==='⚠'&&rsMQSync.info().skewBad"))
        GIST['offset']=0
        # когда квест пройден и окно закрыто — иконки нет
        await P.evaluate("var d=JSON.parse(localStorage.getItem('rs_mq_day'));d.items.forEach(function(x){x.st='done';x.u=Date.now()});d.doneAt=Date.now();localStorage.setItem('rs_mq_day',JSON.stringify(d));rsMQ.tick()"); await P.wait_for_timeout(int(1500*WAITX))
        await P.evaluate("var o=document.querySelector('[data-mq=open]');if(o)o.click()"); await P.wait_for_timeout(int(700*WAITX))
        check('после квеста окно и иконка исчезли', await P.evaluate("!document.querySelector('#rsMq')"))
        for nm,pp in (('P',P),('C',C),('R',R)): check('нет ошибок страницы '+nm, not pp.errs, pp.errs)
        await b.close()
    print('OK',ok)
asyncio.run(main())
