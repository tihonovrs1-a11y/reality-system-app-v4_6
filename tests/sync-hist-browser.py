# История версий: отправки квеста (только reality-system-mq.json) скрыты, основные версии видны. Запуск: python3 -m http.server 8765 в корне пакета.
import asyncio, json, os
from playwright.async_api import async_playwright
URL=os.environ.get('RS_URL','http://127.0.0.1:8765/index.html')
ok=0
def check(n,c,x=''):
    global ok
    print(('✓ ' if c else '✗ FAIL ')+n+(' '+str(x) if (x and not c) else ''))
    if not c: raise SystemExit(1)
    ok+=1
H='*'  # ACAO
def st(xp): return json.dumps({'totalXp':xp,'gold':0,'streak':0,'quests':[]})
# новые → старые: c1,c2 квест; c3 основная B; c4 квест; c5 основная A; c6 основная A0 (самая старая)
COMMITS=['c1','c2','c3','c4','c5','c6']
MAIN={'c1':st(30),'c2':st(30),'c3':st(30),'c4':st(20),'c5':st(20),'c6':st(10)}
calls={'commits':0,'versions':0}
async def handler(route):
    u=route.request.url.split('?')[0]; hd={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
    if route.request.method=='OPTIONS': await route.fulfill(status=204,headers=hd); return
    if u.endswith('/gists/g1/commits'):
        calls['commits']+=1
        await route.fulfill(status=200,content_type='application/json',headers=hd,body=json.dumps([{'version':c,'committed_at':'2026-12-1%dT10:00:00Z'%(6-i)} for i,c in enumerate(COMMITS)])); return
    for c in COMMITS:
        if u.endswith('/gists/g1/'+c):
            calls['versions']+=1
            await route.fulfill(status=200,content_type='application/json',headers=hd,body=json.dumps({'id':'g1','files':{'reality-system.json':{'content':MAIN[c],'size':len(MAIN[c])},'reality-system-mq.json':{'content':'{}','size':2}}})); return
    await route.fulfill(status=500,content_type='application/json',headers=hd,body='{}')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':900}); await ctx.route('**/*',lambda r: handler(r) if 'github.com' in r.request.url else r.continue_())
        await ctx.add_init_script("if(!localStorage.getItem('rs_sync_v1'))localStorage.setItem('rs_sync_v1',JSON.stringify({token:'tok',gist:'g1'}))")
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        await pg.evaluate("openSync()"); await pg.wait_for_timeout(500)
        await pg.evaluate("syHist()")
        await pg.wait_for_function("document.querySelectorAll('#syHist [data-cv]').length>0",timeout=30000)
        vs=await pg.evaluate("[...document.querySelectorAll('#syHist [data-cv]')].map(b=>b.dataset.cv)")
        check('показаны только версии с изменением основных данных', vs==['c3','c5','c6'], vs)
        check('подсказка про скрытые отправки квеста', await pg.evaluate("document.getElementById('syHist').textContent.includes('Отправки утреннего квеста скрыты')"))
        await pg.wait_for_timeout(1500)
        check('сводка версии подгружается', await pg.evaluate("/XP 30/.test(document.querySelector('#syHist [data-hs=\"c3\"]').textContent)"))
        check('нет ошибок страницы', not errs, errs)
        await b.close()
    print('OK',ok)
asyncio.run(main())
