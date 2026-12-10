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
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra)[:300] if not cond else ''))
    if not cond: raise SystemExit(1)
    ok+=1
ALL=[0,1,2,3,4,5,6]
# «сейчас»: среда 9 декабря 2026, 10:00 по местному времени
CASES=[
 ('Напомни завтра в 18:30 позвонить маме', dict(kind='rem',once='2026-12-10',time='18:30',text='Позвонить маме',days=[3])),
 ('напомни мне через 20 минут выключить плиту', dict(kind='rem',once='2026-12-09',time='10:20',text='Выключить плиту')),
 ('напомни через час позвонить', dict(once='2026-12-09',time='11:00',text='Позвонить')),
 ('напомни через полчаса проверить почту', dict(once='2026-12-09',time='10:30',text='Проверить почту')),
 ('напомни в пятницу в 9 утра оплатить аренду', dict(once='2026-12-11',time='09:00',days=[4],text='Оплатить аренду')),
 ('напомни каждый день в 8:00 выпить воды', dict(once=None,time='08:00',days=ALL,every=0,text='Выпить воды')),
 ('напомни по будням в 9:30 планёрка', dict(once=None,time='09:30',days=[0,1,2,3,4],text='Планёрка')),
 ('напомни каждые 2 часа с 10:00 размяться', dict(once=None,time='10:00',every=120,to='21:00',text='Размяться')),
 ('напомни 25 декабря в 10:00 поздравить', dict(once='2026-12-25',time='10:00',text='Поздравить')),
 ('напомни завтра купить хлеб', dict(once='2026-12-10',time='09:00',timeGuess=True,text='Купить хлеб')),
 ('напомни в 7 вечера позвонить', dict(once='2026-12-09',time='19:00',text='Позвонить')),
 ('напомни в 9 утра позвонить', dict(once='2026-12-10',time='09:00',text='Позвонить')),
 ('напомни послезавтра в 14.15 встреча', dict(once='2026-12-11',time='14:15',text='Встреча')),
 ('напомни в понедельник в 8 вечера созвон', dict(once='2026-12-14',time='20:00',days=[0],text='Созвон')),
 ('напомни что надо купить молоко завтра вечером', dict(once='2026-12-10',time='19:00',text='Надо купить молоко')),
 ('напомни через 3 дня в 12:00 оплатить', dict(once='2026-12-12',time='12:00',text='Оплатить')),
 ('напомни каждый понедельник в 9:00 отчёт', dict(once=None,time='09:00',days=[0],text='Отчёт')),
 ('напомни каждый вечер размяться', dict(once=None,time='19:00',days=ALL,text='Размяться')),
 ('напомни в среду в 9 утра отчёт', dict(once='2026-12-16',time='09:00',text='Отчёт')),   # среда уже сегодня, 09:00 прошло → следующая
 ('напомни позвонить маме', dict(need='when',text='Позвонить маме')),
 ('напомни', dict(need='text')),
 ('напомни сегодня в 8 утра зарядка', dict(need='past')),
 ('задача: купить хлеб', dict(kind='task',text='Купить хлеб',xp=None)),
 ('добавь задачу написать план на 20 xp', dict(kind='task',text='Написать план',xp=20)),
 ('быстрая задача размять плечи', dict(kind='task',text='Размять плечи')),
 ('создай миссию выучить 10 слов в категорию Язык шаги: повторить, написать, проверить', dict(kind='mission',text='Выучить 10 слов',group='Язык',steps=['Повторить','Написать','Проверить'])),
 ('миссия: утренняя зарядка', dict(kind='mission',text='Утренняя зарядка',group=None,steps=[])),
 ('новая миссия прочитать главу на 40 xp', dict(kind='mission',text='Прочитать главу',xp=40)),
 ('дай миссию', None), ('как дела', None), ('спой песню', None), ('что делать', None), ('привет', None), ('сколько осталось задач', None),
]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await QCTX(b,viewport={'width':1100,'height':1000}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await ctx.route('**/*currency-api*/**', lambda r: r.abort())
        await pg.goto(URL); await pg.wait_for_timeout(4500)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        # ---------- A. таблица разбора ----------
        NOW="new Date(2026,11,9,10,0,0).getTime()"
        for q,exp in CASES:
            r=await pg.evaluate("([q])=>{const r=rsMake.parse(q,new Date(2026,11,9,10,0,0).getTime());return r}",[q])
            if exp is None: check('не трогает: «'+q+'»', r is None, r); continue
            bad=[k for k,v in exp.items() if (r or {}).get(k)!=v]
            if 'once' in exp and exp['once'] is None and r and r.get('once') in (None,): bad=[k for k in bad if k!='once']
            check('разбор: «'+q+'»', r is not None and not bad, (bad, r))
        # ---------- B. сквозной путь через терминал сферы ----------
        info=await pg.evaluate("""async()=>{const S=state;const n0=S.reminders.length,t0=S.quickTasks.length,m0=S.quests.length;
          await LivingCore.ask('напомни через 5 минут выключить плиту');
          const r=S.reminders[S.reminders.length-1];return {n0,n1:S.reminders.length,r,now:Date.now()}}""")
        check('сфера создала напоминание', info['n1']==info['n0']+1 and info['r']['text']=='Выключить плиту', info)
        r=info['r']
        check('поля напоминания: разово, без повтора, уведомление и Telegram включены', r['once'] and r['rep']['every']==0 and r['on'] and r['pop'] and r['tg'], r)
        slots=await pg.evaluate("(r)=>rsRemind.slots(r,Date.now()-1000,Date.now()+3600000)",r)
        check('планировщик видит ровно один срабатывающий момент около +5 минут', len(slots)==1 and 240000<slots[0]-info['now']<420000, slots)
        other=await pg.evaluate("(r)=>rsRemind.slots(r,Date.now()+2*86400000,Date.now()+5*86400000).length",r)
        check('на другие дни разовое напоминание не срабатывает', other==0)
        ev=await pg.evaluate("()=>rsRemTg(Date.now(),0,true).filter(e=>/Выключить плиту/.test(e.text))")
        check('Telegram получает одно событие', len(ev)==1 and ev[0]['text'].startswith('🔔 Выключить плиту'), ev)
        await pg.evaluate("rsRemind.open()"); await pg.wait_for_timeout(500)
        t=await pg.evaluate("document.getElementById('rsRem').innerText")
        vals=await pg.evaluate("[...document.querySelectorAll('#rsRem input[type=text]')].map(i=>i.value)")
        check('окно «Напоминания» показывает его как разовое', 'разов' in t.lower() and 'Выключить плиту' in vals, (t[:200],vals))
        await pg.evaluate("document.getElementById('rsRem').classList.remove('open')")
        # просроченное разовое выключается
        off=await pg.evaluate("""()=>{const d=new Date(Date.now()-3*86400000),iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
          state.reminders.push({id:'r_old',time:'10:00',text:'Старое',on:true,pop:true,tg:true,once:iso,rep:{every:0,to:'',days:[0,1,2,3,4,5,6]}});rsRemind.check();return state.reminders.find(x=>x.id==='r_old').on}""")
        check('просроченное разовое напоминание выключается', off is False)
        # задача
        tk=await pg.evaluate("""async()=>{await LivingCore.ask('задача: купить хлеб');return state.quickTasks[0]}""")
        check('быстрая задача создана', tk['title']=='Купить хлеб' and tk['done']==False and tk['xp']>=5 and tk['attr'], tk)
        # миссия
        ms=await pg.evaluate("""async()=>{await LivingCore.ask('создай миссию выучить 10 слов в категорию Язык шаги: повторить, написать, проверить');return state.quests[state.quests.length-1]}""")
        check('миссия создана с группой и шагами', ms['name']=='Выучить 10 слов' and ms['group']=='Язык' and len(ms['subtasks'])==3 and ms['xp']>0, ms)
        # существующие команды не сломаны
        same=await pg.evaluate("""async()=>{const n=state.quests.length;await LivingCore.ask('дай миссию');await LivingCore.ask('как дела');await LivingCore.ask('привет');return state.quests.length===n}""")
        check('«дай миссию», «как дела», «привет» работают как раньше и ничего не создают', same)
        # уточнение времени
        pe=await pg.evaluate("""async()=>{const n=state.reminders.length;await LivingCore.ask('напомни позвонить маме');const a=state.reminders.length;const q=rsMake.pendingText();await LivingCore.ask('завтра в 10');
          return {a:a-n,q,b:state.reminders.length-n,r:state.reminders[state.reminders.length-1]}}""")
        check('без времени сфера спрашивает и ждёт ответ', pe['a']==0 and pe['q']=='Позвонить маме' and pe['b']==1 and pe['r']['text']=='Позвонить маме' and pe['r']['time']=='10:00', pe)
        # отмена
        un=await pg.evaluate("""async()=>{const n=state.reminders.length;await LivingCore.ask('отмени');return n-state.reminders.length}""")
        check('«отмени» убирает только что созданное', un==1)
        un2=await pg.evaluate("""async()=>{const n=state.quickTasks.length+state.quests.length+state.reminders.length;await LivingCore.ask('отмени');return n-(state.quickTasks.length+state.quests.length+state.reminders.length)}""")
        check('повторное «отмени» ничего лишнего не удаляет', un2==0)
        # регулярное напоминание
        rg=await pg.evaluate("""async()=>{await LivingCore.ask('напомни каждый день в 8:00 выпить воды');const r=state.reminders[state.reminders.length-1];return {r,s:rsRemind.slots(r,new Date(2026,11,9,0,0).getTime(),new Date(2026,11,16,0,0).getTime()-1).length}}""")
        check('регулярное: каждый день, 7 срабатываний за неделю, без once', rg['r']['rep']['days']==ALL and 'once' not in rg['r'] and rg['s']==7, rg)
        # сохранение после перезагрузки
        await pg.evaluate("rsFlush()"); await pg.reload(); await pg.wait_for_timeout(4000)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        sv=await pg.evaluate("({rem:state.reminders.some(r=>r.text==='Выпить воды'&&r.rep.every===0),task:state.quickTasks.some(t=>t.title==='Купить хлеб'),mis:state.quests.some(q=>q.name==='Выучить 10 слов'&&q.subtasks.length===3)})")
        check('всё сохранилось после перезагрузки', sv['rem'] and sv['task'] and sv['mis'], sv)
        check('ошибок страницы нет', not errs, errs[:3])
        await b.close()
    print('\nВсего пройдено:', ok)
asyncio.run(main())
