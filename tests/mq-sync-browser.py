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
GIST={'files':{},'offset':0,'patches':0}
async def handler(route):
    req=route.request; u=req.url
    if 'api.github.com/gists/g1' in u:
        iso=lambda off: time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()+off/1000))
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
async def device(b,ro=False):
    ctx=await b.new_context(viewport={'width':1100,'height':900}); await ctx.route('**/*',lambda r: handler(r) if 'github.com' in r.request.url else (r.continue_() if (r.request.url.startswith('file:') or r.request.url.startswith('http://127.0.0.1')) else r.abort()))
    await ctx.add_init_script("if(!localStorage.getItem('rs_sync_v1'))localStorage.setItem('rs_sync_v1',JSON.stringify({token:'tok',gist:'g1'%s}))"%(",ro:true" if ro else ""))
    pg=await ctx.new_page(); pg.errs=[]
    _wt=pg.wait_for_timeout
    async def _wait(ms):
        await _wt(ms)
        try: await pg.wait_for_function("(function(){if(typeof rsMQSync==='undefined')return true;var i=rsMQSync.info();return !i.busy&&(i.ro||i.cloudRev===i.localRev)})()",timeout=12000)
        except Exception: pass
    pg.wait_for_timeout=_wait; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(int(2500*WAITX)); return pg
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        P=await device(b); C=await device(b)
        check('модуль синхронизации квеста загружен', await P.evaluate("typeof rsMQSync==='object'&&typeof rsSyncAuth==='function'&&rsSyncAuth().gist==='g1'"))
        # настройки: час 0, чтобы квест создавался сразу
        await P.evaluate("rsMQ.setCfg({hour:0})"); await P.wait_for_timeout(int(1500*WAITX))
        check('правка настроек ушла в облако сама (kick)', 'reality-system-mq.json' in GIST['files'] and json.loads(GIST['files']['reality-system-mq.json']['content'])['cfg']['hour']==0)
        await C.evaluate("rsMQSync.run('t')"); await C.wait_for_timeout(int(500*WAITX))
        check('настройки квеста приехали на второе устройство', await C.evaluate("rsMQ.cfg().hour===0"))
        # квест
        await P.evaluate("rsMQ.status()"); await P.evaluate("rsMQ.start(0)"); await P.wait_for_timeout(int(1500*WAITX))
        check('запуск пункта сразу попал в облако', 'run' in GIST['files']['reality-system-mq.json']['content'])
        await C.evaluate("rsMQSync.run('t')"); await C.wait_for_timeout(int(500*WAITX))
        t1p=await P.evaluate("rsMQ.status().items[0].t1"); t1c=await C.evaluate("rsMQ.status().items[0].t1")
        check('на втором устройстве идёт тот же таймер (t1 совпадает)', await C.evaluate("rsMQ.status().idx===0")  and t1p==t1c, (t1p,t1c))
        await C.evaluate("rsMQ.pause()"); await C.wait_for_timeout(int(1500*WAITX)); await P.evaluate("rsMQSync.run('t')"); await P.wait_for_timeout(int(500*WAITX))
        check('пауза со второго устройства видна на первом', await P.evaluate("rsMQ.status().paused===true"))
        await P.evaluate("rsMQ.resume()"); await P.wait_for_timeout(int(1500*WAITX)); await C.evaluate("rsMQSync.run('t')"); await C.wait_for_timeout(int(500*WAITX))
        check('продолжение видно на втором', await C.evaluate("rsMQ.status().idx===0&&!rsMQ.status().paused"))
        # свой же приём не вызывает отправку
        n=GIST['patches']; await C.evaluate("rsMQSync.run('t')"); await C.wait_for_timeout(int(600*WAITX))
        check('без изменений ничего не отправляется', GIST['patches']==n)
        i=await P.evaluate("rsMQSync.info()")
        check('info(): подключено, версии есть', i['on'] and i['ok'] and i['last']>0 and i['cloudRev']>0, i)
        # только получать
        R=await device(b,ro=True)
        await R.evaluate("rsMQSync.run('t')"); await R.wait_for_timeout(int(500*WAITX))
        check('устройство «только получать» приняло квест', await R.evaluate("rsMQ.status().idx===0"))
        n=GIST['patches']; await R.evaluate("rsMQ.pause()"); await R.wait_for_timeout(int(1500*WAITX))
        check('«только получать» не отправляет свои действия', GIST['patches']==n)
        # расхождение часов
        GIST['offset']=20000; await P.evaluate("rsMQ.pause()")
        try: await P.wait_for_function("(function(){var i=rsMQSync.info();return !i.busy&&i.cloudRev===i.localRev&&Math.abs(i.skew)>5000})()",timeout=20000)
        except Exception: pass
        i=await P.evaluate("rsMQSync.info()")
        check('расхождение часов ~20 с обнаружено', i['skewBad'] and abs(i['skew']+20000)<4000, i['skew'])
        GIST['offset']=0
        # нет токена — тишина
        N=await b.new_context(); pg=await N.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(int(2500*WAITX))
        check('без подключения синхронизация квеста молчит', await pg.evaluate("rsMQSync.info().on===false")  and await pg.evaluate("rsMQSync.run('t')")==False)
        for nm,pp in (('P',P),('C',C),('R',R),('N',pg)): 
            e=pp.errs if hasattr(pp,'errs') else errs
            check('нет ошибок страницы '+nm, not e, e)
        await b.close()
    print('OK',ok)
asyncio.run(main())
