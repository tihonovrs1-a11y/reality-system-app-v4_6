import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/app/app/index.html'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        pg=await (await b.new_context(viewport={'width':1100,'height':900})).new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        r=await pg.evaluate("""()=>{const s=rsMQ.status();return {api:typeof rsMQ,items:rsMQ.cfg().items.map(x=>x.title+' '+x.min),has:s.has,req:s.required,hour:new Date().getHours(),keys:Object.keys(localStorage).filter(k=>k.indexOf('rs_mq')>=0)}}""")
        print(r)
        assert r['api']=='object' and len(r['items'])==3
        # реальные часы: до 9:00 квеста нет, после — есть
        assert (r['req'] is True)==(r['hour']>=9), r
        # второй профиль (префикс ключей) — список пуст
        r2=await pg.evaluate("""()=>{const id=rsProfile.create('Тест');return id}""")
        await pg.reload(); await pg.wait_for_timeout(2500)
        r3=await pg.evaluate("()=>({main:rsProfile.isMain,items:rsMQ.cfg().items.length,req:rsMQ.required(),keys:Object.keys(localStorage).filter(k=>k.indexOf('rs_mq')>=0)})")
        print(r3)
        assert r3['main'] is False and r3['items']==0 and r3['req'] is False
        print('ошибок страницы:',errs)
        assert not errs
        await b.close()
asyncio.run(main()); print('OK')
