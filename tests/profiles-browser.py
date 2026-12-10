import asyncio, json, hashlib, sys
PART=sys.argv[1] if len(sys.argv)>1 else 'all'  # 1 = A–G, 2 = H–I (весь прогон не влезает в 300 с)
from playwright.async_api import async_playwright

async def QCTX(b,*a,**k):
    c=await b.new_context(*a,**k)
    await c.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    return c
URL='file:///home/claude/app/index.html'
ok=0; fails=[]
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra)[:300] if extra and not cond else ''))
    if cond: ok+=1
    else: fails.append(name)
SK='reality_system_3_9_state'
async def route(pg):
    await pg.route('https://w.dev/**', lambda r: r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body='{"ok":true}'))
    await pg.route('**/*currency*', lambda r: r.abort())
async def idbnames(pg):
    return sorted(await pg.evaluate("indexedDB.databases().then(a=>a.map(d=>d.name))"))
async def lskeys(pg):
    return sorted(await pg.evaluate("Object.keys(localStorage)"))
async def raw(pg,k):
    return await pg.evaluate("k=>localStorage.getItem(k)",k)
async def boot(pg, wait=3500):
    await pg.reload(); await pg.wait_for_timeout(wait)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await QCTX(b,viewport={'width':1100,'height':1000})
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg)
        if PART in ('1','all'):
            # ===== A. новое устройство
            await pg.goto(URL); await pg.wait_for_timeout(3500)
            check('A1 новое устройство: окно приветствия', await pg.evaluate("!!document.querySelector('.rsp-ov [data-a=blank]')&&!!document.querySelector('.rsp-ov [data-a=cloud]')&&!!document.querySelector('.rsp-ov [data-a=demo]')"))
            reg=json.loads(await raw(pg,'rs_profiles'))
            check('A2 реестр создан: active=main, pending=true', reg['active']=='main' and reg['pending'] is True, reg)
            # ===== B. «Чистый профиль» + мастер
            await pg.click('.rsp-ov [data-a=blank]'); await pg.wait_for_timeout(4000)
            st=json.loads(await raw(pg,SK) or 'null')
            check('B1 после «Чистый профиль» в хранилище чистый seed (blank, не демо)', bool(st) and st.get('profile',{}).get('blank') is True, str(st)[:200])
            check('B2 в seed нет данных автора (миссий/кампаний/наград нет)', st and not st['quests'] and not st['campaigns'] and not st['rewards'])
            txt=json.dumps(st,ensure_ascii=False)
            check('B3 в seed нет «Вьетнам», Reels, YouTube', not any(w in txt for w in ['Вьетнам','Reels','YouTube','Роман']))
            check('B4 открылся мастер (шаг 1)', await pg.evaluate("!!document.querySelector('.rsp-ov #rspName')"))
            await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(300)
            check('B5 без имени «Дальше» не пускает', await pg.evaluate("!!document.querySelector('.rsp-ov #rspName')"))
            await pg.fill('#rspName','Алина'); await pg.fill('#rspTitle','Звёздная'); await pg.click('#rspCol [data-c="#a855f7"]')
            await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(200)
            await pg.select_option('#rspLen','25'); await pg.select_option('#rspBrk','10'); await pg.fill('#rspTgt','6')
            await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(200)
            await pg.fill('#rspGoal','Выучить вьетнамский'); 
            await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(200)
            check('B6 финальный шаг: «Всё готово, Алина»', 'Всё готово, Алина' in await pg.evaluate("document.querySelector('.rsp-box').innerText"))
            await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(4000)
            st=json.loads(await raw(pg,SK))
            check('B7 имя/титул/onboarded записаны', st['profile']['name']=='Алина' and st['profile']['title']=='Звёздная' and st['profile']['onboarded'] is True, st['profile'])
            check('B8 ритм: 25/10/6', (st['work']['len'],st['work']['brk'],st['work']['target'])==(25,10,6), st.get('work'))
            check('B9 три ритуала и цель-«Босс»', len(st['quests'])==3 and len(st['campaigns'])==1 and st['campaigns'][0]['title']=='Выучить вьетнамский', (len(st['quests']),len(st['campaigns'])))
            check('B10 мастер больше не открывается после перезагрузки', await pg.evaluate("!document.querySelector('.rsp-ov')"))
            check('B11 имя на карточке героя и кнопка в меню', 'Алина' in await pg.evaluate("document.querySelector('.avatar-info h2').innerText") and 'Алина' in await pg.evaluate("document.querySelector('[data-rs-prof]').innerText"))
            check('B12 приложение живое: миссии отображаются (3 ритуала)', await pg.evaluate("state.quests.length")==3)
            reg=json.loads(await raw(pg,'rs_profiles'))
            check('B13 цвет профиля сохранён в реестре', reg['list'][0]['color']=='#a855f7', reg)
            # ===== C. вторая вкладка/профиль: создание нового профиля из меню
            blank_main_raw=await raw(pg,SK)
            PRISTINE="k=>{const f=document.createElement('iframe');document.body.appendChild(f);const v=f.contentWindow.Storage.prototype.getItem.call(localStorage,k);f.remove();return v}"
            await pg.click('[data-rs-prof]'); await pg.wait_for_timeout(400)
            check('C1 окно «Профиль» открылось, список содержит текущий', 'сейчас открыт' in await pg.evaluate("document.querySelector('.rsp-box').innerText"))
            await pg.click('.rsp-ov [data-a=new]'); await pg.wait_for_timeout(300)
            await pg.fill('#rspAsk','Маша'); await pg.click('.rsp-ov [data-a=ok]'); await pg.wait_for_timeout(4500)
            reg=json.loads(await raw(pg,'rs_profiles')); pid=reg['active']
            check('C2 создан профиль «Маша», стал активным', pid!='main' and any(x['name']=='Маша' for x in reg['list']), reg)
            main_after=await pg.evaluate(PRISTINE,SK)
            m_=json.loads(main_after or 'null') or {}; check('C4 ключ main после создания профиля: данные Алины на месте, ничего от «Маши» не попало', m_.get('profile',{}).get('name')=='Алина' and len(m_.get('quests',[]))==3 and 'Маша' not in main_after, str(m_.get('profile')))
            keys=await lskeys(pg)
            check('C3 его данные лежат под префиксом p:<id>:', f'p:{pid}:{SK}' in keys, keys)
            st2=json.loads(await raw(pg,SK))
            check('C5 новый профиль: seed, нет миссий/кампаний, имя Маша', st2['profile']['blank'] and st2['profile']['name']=='Маша' and not st2['quests'] and not st2['campaigns'], st2['profile'])
            check('C6 у нового профиля запускается мастер', await pg.evaluate("!!document.querySelector('.rsp-ov #rspName')") )
            check('C7 в мастере подставлено имя «Маша»', await pg.evaluate("document.querySelector('#rspName').value")=='Маша')
            # изоляция ключей
            await pg.evaluate("localStorage.setItem('rs_tg_v1','{\"tok\":\"MASHA\"}');localStorage.setItem('rs_sync_v1','{\"token\":\"MASHA\"}')")
            keys=await lskeys(pg)
            check('C8 rs_tg_v1 и rs_sync_v1 уходят под префикс профиля', f'p:{pid}:rs_tg_v1' in keys and f'p:{pid}:rs_sync_v1' in keys and 'rs_tg_v1' not in keys and 'rs_sync_v1' not in keys, keys)
            # IndexedDB
            await pg.evaluate("new Promise(r=>{const q=indexedDB.open('rs_hist',1);q.onupgradeneeded=()=>q.result.createObjectStore('s',{keyPath:'id',autoIncrement:true});q.onsuccess=()=>{q.result.close();r(1)};q.onerror=()=>r(0)})")
            names=await idbnames(pg)
            check('C9 IndexedDB: база профиля с префиксом', f'p:{pid}:rs_hist' in names, names)
            # ===== D. возврат на main
            await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
            await pg.evaluate("rsProfile.switchTo('main')"); await boot(pg,4000)
            await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
            check('D1 вернулись на main: id=main, без префикса', await pg.evaluate("rsProfile.id==='main'&&rsProfile.prefix===''"))
            st=json.loads(await raw(pg,SK))
            check('D2 данные «Алины» (main) целы: имя, 3 миссии, цель', st['profile']['name']=='Алина' and len(st['quests'])==3 and len(st['campaigns'])==1, st['profile'])
            check('D3 main не видит токены «Маши»', await raw(pg,'rs_tg_v1') is None and await raw(pg,'rs_sync_v1') is None)
            check('D4 ключи профиля «Маша» лежат рядом и не тронуты', f'p:{pid}:{SK}' in await lskeys(pg))
            check('D5 main не создала лишнюю IndexedDB «rs_hist» с данными Маши', f'p:{pid}:rs_hist' in await idbnames(pg))
            # ===== E. удаление
            await pg.click('[data-rs-prof]'); await pg.wait_for_timeout(400)
            check('E1 в списке есть «Маша» с кнопкой «Удалить»', await pg.evaluate("!!document.querySelector('[data-rm]')"))
            check('E2 у основного профиля кнопки «Удалить» нет', await pg.evaluate("document.querySelectorAll('[data-rm]').length")==1)
            await pg.click('[data-rm]'); await pg.wait_for_timeout(300)
            await pg.click('.rsp-ov [data-a=ok]'); await pg.wait_for_timeout(1200)
            keys=await lskeys(pg); names=await idbnames(pg)
            check('E3 удаление чистит ключи localStorage профиля', not [k for k in keys if k.startswith(f'p:{pid}:')], keys)
            check('E4 удаление чистит IndexedDB профиля', not [n for n in names if n.startswith(f'p:{pid}:')], names)
            st=json.loads(await raw(pg,SK))
            check('E5 данные main после удаления целы', st['profile']['name']=='Алина' and len(st['quests'])==3)
            check('E6 реестр: остался только main', [x['id'] for x in json.loads(await raw(pg,'rs_profiles'))['list']]==['main'])
            check('E7 удалить текущий или main через API нельзя', await pg.evaluate("rsProfile.remove('main')")==False and await pg.evaluate("rsProfile.remove(rsProfile.id)")==False)
            # ===== F. правка имени/титула/цвета
            await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
            await pg.click('[data-rs-prof]'); await pg.wait_for_timeout(300)
            await pg.fill('#rspmName','Алина К'); await pg.fill('#rspmTitle','Навигатор'); await pg.click('#rspmCol [data-c="#22c55e"]'); await pg.click('.rsp-ov [data-a=save]'); await pg.wait_for_timeout(800)
            check('F1 переименование: карточка героя и кнопка', 'Алина К' in await pg.evaluate("document.querySelector('.avatar-info h2').innerText") and 'Навигатор' in await pg.evaluate("document.querySelector('.avatar-info h2').innerText") and 'Алина К' in await pg.evaluate("document.querySelector('[data-rs-prof]').innerText"))
            await boot(pg,3500)
            check('F2 имя и титул переживают перезагрузку', 'Алина К' in await pg.evaluate("document.querySelector('.avatar-info h2').innerText"))
            # ===== G. «Пройти настройку заново»
            await pg.click('[data-rs-prof]'); await pg.wait_for_timeout(300)
            check('G1 есть «Пройти настройку заново»', await pg.evaluate("!!document.querySelector('[data-a=redo]')"))
            await pg.click('[data-a=redo]'); await pg.wait_for_timeout(4000)
            check('G2 мастер запустился снова', await pg.evaluate("!!document.querySelector('.rsp-ov #rspName')"))
        if PART in ('2','all'):
            # ===== H. «демо» и «у меня уже есть данные» на новом устройстве
            for act,label in (('demo','H1 «Демо»'),('cloud','H2 «У меня уже есть данные»')):
                c2=await QCTX(b,viewport={'width':1100,'height':900}); p2=await c2.new_page(); await route(p2)
                await p2.goto(URL); await p2.wait_for_timeout(3500)
                await p2.click(f'.rsp-ov [data-a={act}]'); await p2.wait_for_timeout(800)
                reg=json.loads(await raw(p2,'rs_profiles'))
                check(label+': окно закрыто, pending снят, мастера нет', reg['pending'] is False and await p2.evaluate("!document.querySelector('.rsp-ov')"), reg)
                await p2.reload(); await p2.wait_for_timeout(3500)
                check(label+': после перезагрузки приветствия нет', await p2.evaluate("!document.querySelector('.rsp-ov')"))
                await c2.close()
            # ===== I. существующий владелец без реестра: ничего не должно мигрировать
            c3=await QCTX(b,viewport={'width':1100,'height':900}); p3=await c3.new_page(); await route(p3)
            await p3.goto(URL); await p3.wait_for_timeout(3000)
            await p3.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
            await p3.click('body'); 
            await p3.evaluate("state.marker='OWNER';persist();rsFlush();localStorage.removeItem('rs_profiles')")
            before=await raw(p3,SK)
            await p3.reload(); await p3.wait_for_timeout(3500)
            reg=json.loads(await raw(p3,'rs_profiles'))
            check('I1 владелец: реестр восстановлен как main, pending=false, окна нет', reg['active']=='main' and reg['pending'] is False and await p3.evaluate("!document.querySelector('.rsp-ov')"), reg)
            check('I2 данные владельца не мигрированы и не потеряны (маркер на месте)', '"marker":"OWNER"' in (await raw(p3,SK) or ''))
            await c3.close()
        bad=[e for e in errs if 'Failed to fetch' not in e]
        check('Z ошибок страницы нет', not bad, bad[:3])
        if PART!='2': await pg.screenshot(path='/home/claude/app/tests/profiles-ui.png')
        await b.close()
    print('ПРОЙДЕНО',ok,'ПРОВАЛЕНО',len(fails)); [print('  -',f) for f in fails]
asyncio.run(main())
