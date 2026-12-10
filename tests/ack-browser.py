import asyncio, json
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
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx = await QCTX(b,viewport={'width':1100,'height':900})
        pg = await ctx.new_page(); errs=[]; posts=[]; apull={'ids':[],'keys':[]}
        pg.on('pageerror', lambda e: errs.append(str(e)))
        async def worker(route):
            r=route.request; path=r.url.split('w.dev')[1].split('?')[0]
            if r.method=='POST':
                try: posts.append((path,json.loads(r.post_data or '{}')))
                except Exception: posts.append((path,{}))
            body={'ok':True}
            if path=='/apull': body={'ok':True,**apull}
            if path=='/pull': body={'ok':True,'cmds':[]}
            if path=='/mpull': body={'ok':True,'tok':'','ops':[]}
            await route.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps(body))
        await ctx.route('https://w.dev/**', worker)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")   # окно приветствия нового устройства
        NOW="(function(){var d=new Date();return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)})()"
        # ----- 1. суточное напоминание срабатывает → в реестре
        await pg.evaluate("""()=>{localStorage.removeItem('rs_ack');localStorage.removeItem('rs_rem_fired');localStorage.setItem('rs_ack_cfg',JSON.stringify({on:true,every:60,max:12,qs:'03:00',qe:'03:01'}));
          var t=%s; state.reminders=[{id:'d1',time:t,text:'Выпить воды',on:true,pop:true,tg:true,rep:{every:0,to:'',days:[0,1,2,3,4,5,6]}},
          {id:'p1',time:'00:00',text:'Периодическое',on:true,pop:true,tg:true,rep:{every:5,to:'23:59',days:[0,1,2,3,4,5,6]}}];}"""%NOW)
        await pg.evaluate("rsRemind.check()")
        n=await pg.evaluate("rsAck.pending().length"); ids=await pg.evaluate("rsAck.pending().map(x=>x.rid)")
        check('суточное зарегистрировано, периодическое — нет', n==1 and ids==['d1'], (n,ids))
        check('плашка показана', await pg.evaluate("!!document.querySelector('#rsRemBan .rr-ban[data-id=d1]')"))
        # повторный check не плодит записи
        await pg.evaluate("rsRemind.check()"); check('дубликатов нет', await pg.evaluate("rsAck.pending().length")==1)
        # ----- 2. события Telegram несут ack:1 только у суточного
        evs=await pg.evaluate("rsRemTg(Date.now()-60000,0,true).map(e=>({id:e.id,ack:e.ack||0,t:e.text}))")
        dev=[e for e in evs if 'd1' in e['id']]; pev=[e for e in evs if 'p1' in e['id']]
        check('ack:1 у суточного, нет у периодического', dev and all(e['ack']==1 for e in dev) and pev and all(e['ack']==0 for e in pev), (dev[:1],pev[:1]))
        evid=ids and await pg.evaluate("rsAck.pending()[0].id"); check('id записи совпадает с id события для воркера', any(e['id']==evid for e in dev), (evid,dev))
        # ----- 3. «Отложить» не принимает, но ставит паузу
        await pg.click("#rsRemBan .rr-ban[data-id=d1] button[data-a=sn]")
        check('после «+10 мин» запись осталась и держится', await pg.evaluate("rsAck.pending().length==1 && rsAck.pending()[0].hold>Date.now()"))
        # ----- 4. повтор: час прошёл, ночь — нет, день — есть
        await pg.evaluate("()=>{var r=rsAck.pending();r[0].last=Date.now()-61*60000;r[0].hold=0;localStorage.setItem('rs_ack',JSON.stringify(r));}")
        await pg.evaluate("""()=>{var d=new Date(),a=d.getHours()*60+d.getMinutes(),f=m=>('0'+Math.floor(((m+1440)%1440)/60)).slice(-2)+':'+('0'+((m+1440)%1440)%60).slice(-2);
           rsAck.setCfg({qs:f(a-30),qe:f(a+30)})}""")
        check('тихие часы действуют сейчас', await pg.evaluate("rsAck.quiet()"))
        await pg.evaluate("rsAck.tick()"); check('ночью повтора нет', await pg.evaluate("rsAck.pending()[0].n")==0)
        await pg.evaluate("rsAck.setCfg({qs:'03:00',qe:'03:01'})")
        await pg.evaluate("document.querySelectorAll('#rsRemBan .rr-ban').forEach(e=>e.remove())")
        await pg.evaluate("rsAck.tick()")
        check('днём повтор: n=1 и плашка «повтор 1»', await pg.evaluate("rsAck.pending()[0].n")==1 and 'повтор 1' in await pg.evaluate("(document.querySelector('#rsRemBan .rr-ban .t')||{textContent:''}).textContent"))
        await pg.evaluate("rsAck.tick()"); check('сразу второй раз не повторяет (период 60 мин)', await pg.evaluate("rsAck.pending()[0].n")==1)
        # лимит
        await pg.evaluate("()=>{var r=rsAck.pending();r[0].last=Date.now()-61*60000;r[0].n=12;localStorage.setItem('rs_ack',JSON.stringify(r));rsAck.tick()}")
        check('после max повторов запись снята', await pg.evaluate("rsAck.pending().length")==0)
        # ----- 5. «Понял» принимает и закрывает плашку
        await pg.evaluate("rsRemind.check()") # fired уже записан → нового слота нет; регистрируем руками как слот
        await pg.evaluate("()=>{localStorage.removeItem('rs_rem_fired');rsRemind.check()}")
        check('снова в реестре', await pg.evaluate("rsAck.pending().length")==1)
        await pg.click("#rsRemBan .rr-ban[data-id=d1] button[data-a=ok]"); await pg.wait_for_timeout(400)
        check('«✓ Понял» очищает реестр', await pg.evaluate("rsAck.pending().length")==0)
        # ----- 6. выключение: ничего не регистрируется и не уходит с ack
        await pg.evaluate("()=>{rsAck.setCfg({on:false});localStorage.removeItem('rs_rem_fired');rsRemind.check()}")
        check('при выключенной функции реестр пуст', await pg.evaluate("rsAck.pending().length")==0)
        check('и события без ack', await pg.evaluate("rsRemTg(Date.now()-60000,0,true).every(e=>!e.ack)"))
        await pg.evaluate("rsAck.setCfg({on:true})")
        # ----- 7. индивидуальное отключение у напоминания
        await pg.evaluate("()=>{state.reminders[0].ack=false;localStorage.removeItem('rs_rem_fired');rsRemind.check()}")
        check('ack:false у напоминания → не регистрируется', await pg.evaluate("rsAck.pending().length")==0)
        await pg.evaluate("state.reminders[0].ack=undefined")
        # ----- 8. облачный режим: /sync с ack, кнопка Telegram, «принято здесь» → /ack
        await pg.evaluate("""()=>{localStorage.setItem('rs_tg_v1',JSON.stringify(Object.assign({mode:'cloud',url:'https://w.dev',secret:'s',token:'',chat:''},{ev:{setStart:false,setEnd:true,brkStart:false,brkEnd:true,steps:false,plan:true,lead:0,rem:true,missions:true,mtime:'08:00'}})));
          localStorage.removeItem('rs_rem_fired');rsRemind.check()}""")
        check('облако: запись создана', await pg.evaluate("rsAck.pending().length")==1)
        await pg.evaluate("rsTg.sync()"); await pg.wait_for_timeout(800)
        sy=[b for (pth,b) in posts if pth=='/sync']
        check('/sync ушёл с ack-настройками и ack:1 у события', sy and sy[-1].get('ack',{}).get('on') is True and 'qs' in sy[-1]['ack'] and any(e.get('ack')==1 for e in sy[-1]['events']), sy[-1].get('ack') if sy else 'нет sync')
        evid=await pg.evaluate("rsAck.pending()[0].id")
        apull['ids']=[evid]; apull['keys']=['ad:abcdefghijklmn']
        await pg.evaluate("rsAck.pull(true)"); await pg.wait_for_timeout(800)
        check('кнопка в Telegram → запись снята в приложении', await pg.evaluate("rsAck.pending().length")==0)
        check('приложение подтвердило ad-ключ (/ack clear)', any(pth=='/ack' and b.get('clear')==['ad:abcdefghijklmn'] for pth,b in posts), posts[-3:])
        apull['ids']=[];apull['keys']=[]
        # принято в приложении → воркеру /ack done
        await pg.evaluate("()=>{localStorage.removeItem('rs_rem_fired');rsRemind.check()}")
        evid2=await pg.evaluate("rsAck.pending()[0].id"); posts.clear()
        await pg.evaluate("rsAck.doneRid('d1')"); await pg.wait_for_timeout(800)
        check('«Понял» в приложении → /ack done с id события', any(pth=='/ack' and evid2 in (b.get('done') or []) for pth,b in posts), posts)
        # ----- 9. офлайн-очередь
        await ctx.unroute('https://w.dev/**'); await ctx.route('https://w.dev/**', lambda r: r.abort())
        await pg.evaluate("()=>{localStorage.removeItem('rs_rem_fired');rsRemind.check();rsAck.doneRid('d1')}"); await pg.wait_for_timeout(500)
        check('нет сети: подтверждение осталось в очереди rs_ack_out', await pg.evaluate("JSON.parse(localStorage.getItem('rs_ack_out')||'[]').length")>=1)
        await ctx.unroute('https://w.dev/**'); await ctx.route('https://w.dev/**', worker); posts.clear()
        await pg.evaluate("rsAck.flush(true)"); await pg.wait_for_timeout(800)
        qa=await pg.evaluate("localStorage.getItem('rs_ack_out')"); print('  DEBUG posts=',posts,'queue=',qa)
        check('сеть вернулась: очередь ушла и очистилась', any(pth=='/ack' for pth,_ in posts) and await pg.evaluate("JSON.parse(localStorage.getItem('rs_ack_out')||'[]').length")==0, (posts,qa))
        # ----- 10. интерфейс
        await pg.evaluate("()=>{localStorage.removeItem('rs_rem_fired');rsRemind.check();rsRemind.open()}"); await pg.wait_for_timeout(500)
        check('блок настроек в окне «Напоминания»', await pg.evaluate("!!document.querySelector('#rsRemBox .ack-box') && !!document.querySelector('#rsRemBox [data-f=ack]')"))
        await pg.screenshot(path='/home/claude/app/tests/ack-ui.png')
        await pg.select_option("#rsRemBox select[data-ack=every]", "120")
        check('смена периода сохраняется', await pg.evaluate("rsAck.cfg().every")==120)
        await pg.click("#rsRemBox [data-ack-done]"); await pg.wait_for_timeout(300)
        check('✓ в списке принимает', await pg.evaluate("rsAck.pending().length")==0)
        check('нет ошибок страницы', not errs, errs[:3])
        print('\nИтого проверок:', ok)
        await b.close()
asyncio.run(main())
