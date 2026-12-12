import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/app/app/index.html'
ok=0
def check(n,c,x=''):
    global ok
    print(('✓ ' if c else '✗ FAIL ')+n+(' '+str(x) if (x and not c) else ''))
    if not c: raise SystemExit(1)
    ok+=1
SEED="""()=>{var d=new Date(Date.now()-864e5),p=n=>(n<10?'0':'')+n,iso=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
localStorage.rs_mq_cfg=JSON.stringify({v:1,on:true,hour:23,items:[{id:'read',title:'Чтение вслух',min:15},{id:'script',title:'Сценарий',min:15}]});
localStorage.rs_mq_day=JSON.stringify({iso:iso,doneAt:0,items:[{id:'read',title:'Чтение вслух',min:15,st:'done',t0:1,t1:2},{id:'script',title:'Сценарий',min:15,st:'idle',t0:0,t1:0}]});return iso}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':900}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.evaluate(SEED)               # вчерашний непройденный квест; час нового дня (23:00) ещё не наступил
        await pg.reload(); await pg.wait_for_timeout(2500)
        hr=await pg.evaluate("new Date().getHours()")
        check('до часа нового дня окно вчерашнего квеста показано',  await pg.evaluate("!!document.querySelector('#rsMq .mq-box')"))
        txt=await pg.inner_text('#rsMq')
        check('заголовок называет дату долга', 'за ' in txt and 'не пройден' in txt, txt[:200])
        check('приложение заблокировано (inert)', await pg.evaluate("document.querySelector('.container').hasAttribute('inert')"))
        check('показан невыполненный пункт «Сценарий» как следующий', 'Сценарий' in await pg.inner_text('#rsMq [data-mq=start]'))
        check('новый квест поверх не создан: 2 пункта, 1 готов', await pg.evaluate("rsMQ.status().total===2&&rsMQ.status().done===1&&rsMQ.status().late===true"))
        # час нового дня наступил — квест остаётся тем же
        await pg.evaluate("rsMQ.setCfg"); 
        await pg.evaluate("(()=>{var c=JSON.parse(localStorage.rs_mq_cfg);c.hour=0;localStorage.rs_mq_cfg=JSON.stringify(c)})()"); await pg.wait_for_timeout(1500)
        check('когда час наступил, квест не заменён и не удвоен', await pg.evaluate("rsMQ.status().total===2&&rsMQ.status().done===1&&rsMQ.status().late===true"))
        # проходим долг
        await pg.click('#rsMq [data-mq=start]'); await pg.wait_for_timeout(800)
        await pg.evaluate("(()=>{var d=JSON.parse(localStorage.rs_mq_day);d.items.forEach(x=>{if(x.st==='run')x.t1=Date.now()+900});localStorage.rs_mq_day=JSON.stringify(d)})()")
        await pg.wait_for_timeout(2500)
        check('после прохождения долга показан экран «Квест пройден»', 'Квест пройден' in await pg.inner_text('#rsMq'))
        await pg.click('#rsMq [data-mq=open]'); await pg.wait_for_timeout(600)
        check('приложение открыто, новый квест за сегодня не требуется', await pg.evaluate("!document.querySelector('#rsMq')&&rsMQ.required()===false"))
        check('объяснение: квест пройден', await pg.evaluate("rsMQ.why().code")=='done')
        # диагностика в редакторе
        await pg.evaluate("rsMQ.openEditor()"); await pg.wait_for_timeout(300)
        check('в редакторе есть строка «почему»', 'ℹ️' in await pg.inner_text('#mqWhy'))
        print('ошибок страницы:',errs); check('нет ошибок страницы', not errs)
        await b.close()
    print('OK',ok)
asyncio.run(main())
