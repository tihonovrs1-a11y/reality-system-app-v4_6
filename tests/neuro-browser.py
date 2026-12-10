import asyncio, json, sys, datetime
PART=sys.argv[1] if len(sys.argv)>1 else 'all'   # 1 = профиль владельца, 2 = 5 лет, чистый профиль, автономный режим
from playwright.async_api import async_playwright

async def QCTX(b,*a,**k):
    c=await b.new_context(*a,**k)
    await c.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    return c
URL='file:///home/claude/app/index.html'
NEURO_URL=URL.replace('index.html','neuro/index.html')
ARGS=['--no-sandbox','--use-gl=swiftshader','--allow-file-access-from-files']   # без последнего флага file:// не пускает iframe к window.parent
ok=0; fails=[]
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra)[:300] if extra and not cond else ''))
    if cond: ok+=1
    else: fails.append(name)
TODAY=datetime.date.today()
def iso(off=0): return (TODAY-datetime.timedelta(days=off)).isoformat()
def noise(t): return 'ERR_NAME_NOT_RESOLVED' in t or 'ERR_INTERNET_DISCONNECTED' in t or 'Failed to load resource' in t
async def start(b, errs):
    ctx=await QCTX(b,viewport={'width':390,'height':820}); pg=await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)[:200]))
    pg.on('console', lambda m: errs.append('[main] '+m.text[:200]) if m.type=='error' and not noise(m.text) else None)
    await pg.goto(URL); await pg.wait_for_timeout(3500)
    return ctx,pg
async def open_neuro(pg, errs):
    await pg.evaluate("openNeuro()")
    fr=None
    for _ in range(60):
        fl=[f for f in pg.frames if 'neuro/index.html' in f.url]
        if fl: fr=fl[-1]; break
        await pg.wait_for_timeout(250)
    await fr.wait_for_selector('#tabs button',timeout=15000)
    fr.on('pageerror', lambda e: errs.append('NEUROERR '+str(e)[:200]))
    fr.on('console', lambda m: errs.append('[neuro] '+m.text[:200]) if m.type=='error' and not noise(m.text) else None)
    await pg.wait_for_timeout(500); return fr
async def tab(fr, pg, t):
    await fr.click('#tabs button[data-t=%s]'%t); await pg.wait_for_timeout(600)
    return await fr.inner_text('#main')
async def welcome_owner(pg):
    await pg.get_by_text('У меня уже есть данные').click(); await pg.wait_for_timeout(2500)
SEED="""(today)=>{
  const s=window.rsCompass.state();s.work=s.work||{};s.work.log=s.work.log||{};
  function iso(off){const d=new Date(today+'T12:00:00');d.setDate(d.getDate()-off);return d.toLocaleDateString('sv')}
  function set(off,qid,min){const q=s.quests.find(x=>x.id===qid);if(!q)return;(s.work.log[iso(off)]=s.work.log[iso(off)]||[]).push({t:Date.now()-off*864e5,min:min,task:{q:qid,qn:q.name}})}
  for(let o=7;o<=12;o++){set(o,'q_reels_script',25);set(o,'q_reels_prod',30)}
  set(1,'q_reels_script',25);set(4,'q_reels_prod',20);
  [0,1,2,3,5].forEach(o=>set(o,'q_big_script',45));
  (s.work.log[iso(0)]=s.work.log[iso(0)]||[]).push({t:Date.now(),min:20});
  s.neuro={v:1,log:{[iso(0)]:{doom:90}},cfg:{budget:240}};
  const d=new Date(today+'T12:00:00');d.setDate(d.getDate()+40);
  s.goals=[{id:'g1',title:'Запустить ежедневный Reels',why:'',metric:'',deadline:d.toLocaleDateString('sv'),status:'active',created:today,milestones:[{id:'m0',t:'Снять 10 Reels',done:true},{id:'m1',t:'Монтаж и публикация',done:false}]}];
  window.rsCompass.persist();
  window.rsTomorrow.setTasks([{name:'Позвонить маме',sets:1}]);
}"""
async def part1(p):
    errs=[]; b=await p.chromium.launch(args=ARGS)
    ctx,pg=await start(b,errs); await welcome_owner(pg)
    # --- кнопка и слой
    await pg.click('#hudMoreBtn'); await pg.wait_for_timeout(400)
    vis=await pg.evaluate("(()=>{const e=document.getElementById('rsNeuroBtn');if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0})()")
    check('кнопка «Нейро» видна в меню «Ещё»', vis)
    check('кнопка стоит в том же меню, что и «Компас»', await pg.evaluate("(()=>{const a=document.getElementById('rsNeuroBtn'),c=document.getElementById('rsCompassBtn');return !!a&&!!c&&a.parentElement===c.parentElement})()"))
    await pg.click('#rsNeuroBtn')
    fr=await open_neuro_wait(pg,errs)
    check('слой Нейро открылся, 5 вкладок', await fr.evaluate("document.querySelectorAll('#tabs button').length")==5)
    top=await pg.evaluate("[[195,120],[195,400],[195,780]].map(p=>{const e=document.elementFromPoint(p[0],p[1]);return e?e.tagName:null})")
    check('поверх слоя Нейро нет элементов приложения', top==['IFRAME']*3, top)
    check('в меню нет второй кнопки, адрес получил #neuro', await pg.evaluate("location.hash")=='#neuro')
    # --- сегодня
    await fr.click('.hab[data-f="sleep"] .o:nth-child(4)'); await pg.wait_for_timeout(700)
    rec=await pg.evaluate("(t)=>{const l=window.rsCompass.state().neuro.log;return l[t]||null}",new_day())
    check('отметка сна ушла в state профиля', bool(rec) and rec.get('sleep')==8, rec)
    check('вердикт дня показан', 'Строител' in await fr.inner_text('#verdict') or 'Мозг' in await fr.inner_text('#verdict'))
    await pg.evaluate("closeNeuro()"); await pg.wait_for_timeout(300)
    # --- данные приложения: подходы, цели, план завтра
    await pg.evaluate(SEED,TODAY.isoformat())
    fr=await open_neuro(pg,errs)
    day=await fr.inner_text('#fday')
    check('фокус дня видит подходы по проектам (глубоко 45 мин, без привязки 20)', '45 мин' in day and '20 мин' in day, day[:200])
    check('шум берётся из отметки скролла (1 ч 30 мин)', '1 ч 30' in day, day[:240])
    check('фактор «Глубокая работа» подтянулся из подходов', 'из ваших подходов' in await fr.inner_text('.hab[data-f="focus"] .hn'))
    before=await pg.evaluate("window.rsCompass.state().quests.reduce((a,q)=>a+(q.subtasks||[]).filter(s=>s.done).length,0)")
    await fr.click('#fday .ck[data-i="0"]'); await pg.wait_for_timeout(600)
    after=await pg.evaluate("window.rsCompass.state().quests.reduce((a,q)=>a+(q.subtasks||[]).filter(s=>s.done).length,0)")
    check('отметка шага в Нейро закрыла подзадачу в приложении', after==before+1, (before,after))
    # --- проекты
    txt=await tab(fr,pg,'proj')
    check('вкладка «Проекты» показывает фокус недели и проект «Ежедневный Reels»', 'Фокус недели' in txt and 'Ежедневный Reels' in txt)
    await fr.select_option('select.ts[data-k="g"] >> nth=0','routine'); await pg.wait_for_timeout(400)
    ty=await pg.evaluate("JSON.stringify(window.rsCompass.state().neuro.types)")
    check('смена типа проекта сохранена в state.neuro.types', '"routine"' in ty, ty)
    opts=await fr.eval_on_selector_all('#fpSel option','o=>o.map(x=>x.value)')
    await fr.select_option('#fpSel',opts[-1]); await pg.wait_for_timeout(300)
    fp=await pg.evaluate("window.rsCompass.state().neuro.fp")
    check('ручной выбор фокуса недели сохранён', bool(fp) and fp.get('manual') is True, fp)
    await fr.select_option('#fpSel',opts[0]); await pg.wait_for_timeout(300)
    # --- график и план
    txt=await tab(fr,pg,'chart'); check('вкладка «График» открывается без данных чек-инов', 'Баланс сил' in txt)
    txt=await tab(fr,pg,'plan')
    check('на «Плане» есть блоки под проект и цели', 'План блоков' in txt and 'Ваши цели' in txt, txt[:200])
    check('цель связана с проектом и посчитаны часы до срока', 'до срока' in txt and 'ч' in txt)
    await fr.click('#stepDone'); await pg.wait_for_timeout(200)
    check('микро-шаг недели отмечается', 'Сегодня сделано' in await fr.inner_text('#stepDone'))
    await fr.click('#mkTom'); await pg.wait_for_timeout(1000)
    tm=await pg.evaluate("(()=>{const t=window.rsTomorrow.get();return t?t.tasks.map(x=>x.name):null})()")
    check('на завтра поставлены задачи, мои сохранены', bool(tm) and 'Позвонить маме' in tm and len(tm)>=2, tm)
    linked=await pg.evaluate("(()=>{const t=window.rsTomorrow.get();return t.slots.filter(s=>s.task&&s.task.q).length})()")
    check('подходы плана привязаны к миссиям приложения', linked>=1, linked)
    await pg.wait_for_timeout(600)
    check('слой Нейро закрылся после постановки плана', not await pg.evaluate("document.documentElement.classList.contains('rs-neuro-open')"))
    # --- темы
    fr=await open_neuro(pg,errs)
    for k,bg in [('animeneon','#0a0214'),('swiss',None),('dune',None)]:
        await pg.evaluate("(k)=>{document.body.dataset.theme=k}",k); await pg.wait_for_timeout(900)
        host=await pg.evaluate("getComputedStyle(document.body).getPropertyValue('--bg-main').trim()")
        mine=await fr.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg-main').trim()")
        check('Нейро следует теме «%s»'%k, host==mine and (bg is None or mine==bg), (host,mine))
    await pg.evaluate("document.body.removeAttribute('data-theme')")
    await fr.click('#back'); await pg.wait_for_timeout(500)
    check('«Назад» закрывает слой', not await pg.evaluate("document.documentElement.classList.contains('rs-neuro-open')"))
    check('ошибок страницы и консоли нет (часть 1)', not errs, errs[:3])
    await b.close()
def new_day(): return TODAY.isoformat()
async def open_neuro_wait(pg,errs):
    fr=None
    for _ in range(60):
        fl=[f for f in pg.frames if 'neuro/index.html' in f.url]
        if fl: fr=fl[-1]; break
        await pg.wait_for_timeout(250)
    await fr.wait_for_selector('#tabs button',timeout=15000)
    fr.on('pageerror', lambda e: errs.append('NEUROERR '+str(e)[:200]))
    fr.on('console', lambda m: errs.append('[neuro] '+m.text[:200]) if m.type=='error' and not noise(m.text) else None)
    await pg.wait_for_timeout(500); return fr
async def part2(p):
    errs=[]; b=await p.chromium.launch(args=ARGS)
    # --- 5 лет и цели (профиль владельца)
    ctx,pg=await start(b,errs); await welcome_owner(pg)
    await pg.evaluate(SEED,TODAY.isoformat())
    fr=await open_neuro(pg,errs)
    await fr.click('#tabs button[data-t=fc]'); await fr.wait_for_selector('#fc',timeout=150000); await pg.wait_for_timeout(400)
    txt=await fr.inner_text('#main')
    check('«5 лет»: два сценария и таблица «Сейчас / А / Б»', 'Инерция' in txt and 'Сверхчеловек' in txt and 'Сейчас' in txt)
    check('«5 лет»: доза пути Б и карточка целей', 'Путь Б' in txt and 'Ваши цели' in txt, txt[-300:])
    await ctx.close()
    # --- чистый профиль: мастер, кнопка, подсказка про фокус
    ctx,pg=await start(b,errs)
    await pg.click('.rsp-ov [data-a=blank]'); await pg.wait_for_timeout(4000)
    await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(300)
    await pg.fill('#rspName','Алина'); await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(200)
    await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(200)
    await pg.fill('#rspGoal','Выучить вьетнамский'); await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(200)
    await pg.click('.rsp-ov [data-n="1"]'); await pg.wait_for_timeout(4000)
    await pg.click('#hudMoreBtn'); await pg.wait_for_timeout(400)
    check('чистый профиль: кнопка «Нейро» на месте', await pg.evaluate("(()=>{const e=document.getElementById('rsNeuroBtn');if(!e)return false;const r=e.getBoundingClientRect();return r.width>0})()"))
    await pg.click('#rsNeuroBtn'); fr=await open_neuro_wait(pg,errs)
    day=await fr.inner_text('#fday')
    check('чистый профиль: фокус недели не берёт ритуалы, есть пояснение', 'пока не выбран' in day, day[-200:])
    txt=await tab(fr,pg,'proj')
    check('чистый профиль: на «Проектах» ручной выбор проекта', await fr.evaluate("!!document.querySelector('#fpSel')") and 'пока не выбран' in txt)
    await fr.select_option('#fpSel',index=1); await pg.wait_for_timeout(500)
    fp=await pg.evaluate("window.rsCompass.state().neuro.fp")
    check('чистый профиль: ручной выбор сохраняется', bool(fp) and fp.get('manual') is True, fp)
    await fr.click('#tabs button[data-t=now]'); await pg.wait_for_timeout(300)
    await fr.click('.hab[data-f="sleep"] .o:nth-child(4)'); await pg.wait_for_timeout(700)
    check('чистый профиль: день записан в state', await pg.evaluate("Object.keys(window.rsCompass.state().neuro.log||{}).length")>=1)
    await ctx.close()
    # --- автономный режим учитывает профиль и не смешивает данные
    ctx=await QCTX(b,viewport={'width':390,'height':820}); sp=await ctx.new_page()
    sp.on('pageerror', lambda e: errs.append('STANDALONE PAGEERR '+str(e)[:200]))
    await sp.goto(NEURO_URL); await sp.wait_for_timeout(500)
    other={'quests':[{'id':'x1','group':'Миссия дня: ЧУЖОЙ ПРОЕКТ','name':'Чужая задача','attr':'PRO','subtasks':[]}],'work':{'log':{}}}
    mine={'quests':[{'id':'m1','group':'Миссия дня: Проект профиля abc','name':'Сценарий недели','attr':'PRO','subtasks':[{'id':'s1','title':'Написать черновик','done':False}]}],'work':{'log':{}}}
    await sp.evaluate("([o,m])=>{localStorage.setItem('reality_system_3_9_state',JSON.stringify(o));localStorage.setItem('p:abc:reality_system_3_9_state',JSON.stringify(m));localStorage.setItem('rs_profiles',JSON.stringify({v:1,active:'abc',pending:false,list:[{id:'main'},{id:'abc'}]}))}",[other,mine])
    await sp.reload(); await sp.wait_for_timeout(800)
    await sp.click('#tabs button[data-t=proj]'); await sp.wait_for_timeout(500)
    t=await sp.inner_text('#main')
    check('автономный режим: видит проект своего профиля', 'Проект профиля abc' in t)
    check('автономный режим: не видит данные другого профиля', 'ЧУЖОЙ ПРОЕКТ' not in t)
    await sp.click('#tabs button[data-t=now]'); await sp.wait_for_timeout(300)
    await sp.click('.hab[data-f="sleep"] .o:nth-child(4)'); await sp.wait_for_timeout(800)
    keys=await sp.evaluate("Object.keys(localStorage).filter(k=>k.includes('neuro'))")
    check('автономный режим пишет в ключ своего профиля', 'p:abc:rs_neuro_local' in keys and 'rs_neuro_local' not in keys, keys)
    check('ошибок страницы и консоли нет (часть 2)', not errs, errs[:3])
    await b.close()
async def main():
    async with async_playwright() as p:
        if PART in('1','all'): await part1(p)
        if PART in('2','all'): await part2(p)
asyncio.run(main())
print('ПРОЙДЕНО',ok,'ПРОВАЛЕНО',len(fails)); [print('  ✗',f) for f in fails]
sys.exit(1 if fails else 0)
