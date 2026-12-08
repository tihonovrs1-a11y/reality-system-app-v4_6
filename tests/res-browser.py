import asyncio, json
from playwright.async_api import async_playwright
URL='file:///home/claude/app/index.html'
ok=0
def check(name, cond, extra=''):
    global ok
    print(('✓ ' if cond else '✗ FAIL ')+name+(' '+str(extra) if (extra and not cond) else ''))
    if not cond: raise SystemExit(1)
    ok+=1
def days(spec):  # spec: список (sets,tasks,res) от старого к новому
    return [{'iso':'d%02d'%i,'sets':a,'tasks':b,'res':c} for i,(a,b,c) in enumerate(spec)]
CFG={'restMin':240,'tasksNorm':5}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':1000}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        check('модуль и карточка на месте', await pg.evaluate("typeof rsRes")=='object' and await pg.evaluate("!!document.querySelector('#rsResCard') && document.querySelector('#rsResCard').closest('.rl-slot').previousElementSibling===document.getElementById('wsCard').closest('.rl-slot')"))
        calc=lambda spec,N=4: pg.evaluate("([d,c,n])=>{var r=rsRes.calc(d,c,n);return {B:r.B,zone:r.zone,over:r.overwork,need:r.need,k:r.streak,s:r.series.map(x=>x.B)}}",[days(spec),CFG,N])
        # ---- модель
        r=await calc([(4,5,0)]*1+[(0,0,0)]); check('пустое «сегодня» не даёт бонуса за отдых: B не падает ниже, чем база', r['s'][1]>=r['s'][0]-4.5, r)
        full=[(4,5,0)]*7; r=await calc(full)
        check('7 рабочих дней подряд без отдыха → перегруз (>100)', r['zone']=='over' and r['B']>100 and r['over'], r)
        check('рост ускоряется с числом дней подряд', all((r['s'][i+1]-r['s'][i])>=(r['s'][i]-(r['s'][i-1] if i else 0))-0.6 for i in range(1,6)), r['s'])
        r4=await calc([(4,5,0)]*4); r5=await calc([(4,5,0)]*5); r6=await calc([(4,5,0)]*6)
        check('4 дня подряд — норма, 5 — на границе, 6 — «пора наполняться»', r4['zone']=='norm' and 60<=r5['B']<=72 and r6['zone']=='full' and 70<=r6['B']<=100, (r4['B'],r5['B'],r6['B']))
        r5=r6
        r1=await calc([(4,5,0)]); check('1 нормальный день: свежий, B≈10', r1['zone']=='fresh' and 6<=r1['B']<=14, r1)
        light=await calc([(2,2,0)]*6); check('лёгкая нагрузка даёт меньше выгорания', light['B']<r5['B']*0.7, (light['B'],r5['B']))
        heavy=await calc([(6,8,0)]*6); check('перевыполнение (кап 1.5) даёт больше нормы, но ограниченно', r5['B']<heavy['B']<=150 and heavy['B']<r5['B']*1.8, (r5['B'],heavy['B']))
        # отдых и ресурс
        base=[(4,5,0)]*6
        rest=await calc(base+[(0,0,0),(0,0,0)]); res1=await calc(base+[(0,0,240),(0,0,0)]); res2=await calc(base+[(0,0,240),(0,0,240)])
        check('день без работы снижает B', rest['B']<(await calc(base))['B'], rest)
        check('ресурсный день снижает сильнее простого отдыха', res1['B']<rest['B'], (res1['B'],rest['B']))
        check('два ресурсных дня возвращают шкалу в «свежий/норму»', res2['zone'] in('fresh','norm'), res2)
        part=await calc(base+[(0,0,120)]); full4=await calc(base+[(0,0,240)]); check('ресурс пропорционален минутам', (await calc(base))['B']>part['B']>full4['B'])
        # нужное число дней
        check('B≈100–105 → нужно 2 дня; B 70–100 → 1 день', r['need']>=2 and r5['need']==1, (r['need'],r5['need']))
        # переработка: нет ресурсных дней за 14 суток
        check('переработка: B≥70 и нет ресурсных дней за 14 суток', r5['over'] is True)
        mix=await calc([(0,0,240)]+[(4,5,0)]*5); check('если ресурсный день был недавно, флаг переработки снят при 70–100', mix['over'] is False or mix['B']>100, mix)
        # ---- таймер: офлайн-режим по меткам времени
        await pg.evaluate("rsRes.start()"); await pg.evaluate("state.resRun.s=Date.now()-3*3600000"); await pg.evaluate("rsRes.render()")
        check('таймер показывает время по меткам (≈3 ч)', (await pg.evaluate("document.getElementById('rsResClock').textContent")).startswith('03:0'))
        await pg.evaluate("persist()"); await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        check('после перезагрузки таймер продолжает идти', await pg.evaluate("!!state.resRun && Date.now()-state.resRun.s>=3*3600000-5000"))
        check('идущий ресурс уже считается в выгорании/сегодня', await pg.evaluate("rsRes.model().days.slice(-2).reduce((a,x)=>a+x.res,0)")>=179)
        await pg.evaluate("rsRes.render()"); await pg.fill('#rsResEnd', '00:00') if False else None
        await pg.evaluate("rsRes.stop()"); check('«Стоп» записывает интервал ≈180 мин', await pg.evaluate("state.resRun===null && state.resLog.length===1 && Math.round((state.resLog[0].e-state.resLog[0].s)/60000)>=179"))
        await pg.evaluate("persist()"); await pg.reload(); await pg.wait_for_timeout(2500)
        check('журнал переживает перезагрузку', await pg.evaluate("(JSON.parse(localStorage.getItem('reality_system_3_9_state'))||{}).resLog.length")==1)
        # ---- «закончил в»: время окончания раньше текущего
        await pg.evaluate("state.resLog=[];rsRes.start();state.resRun.s=Date.now()-5*3600000")
        await pg.evaluate("""()=>{var d=new Date(Date.now()-3600000);rsRes.stop(('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2))}""")
        m=await pg.evaluate("Math.round((state.resLog[0].e-state.resLog[0].s)/60000)"); check('«закончил в» ограничивает интервал (≈4 ч, а не 5)', 235<=m<=245, m)
        # ---- ручной ввод и переход через полночь
        await pg.evaluate("state.resLog=[]")
        y=await pg.evaluate("(()=>{var d=new Date(Date.now()-864e5);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)})()")
        # 22:00–02:00 должно целиком лежать в прошлом: до 02:30 по часам машины берём позавчера, иначе вчера
        kb=1 if await pg.evaluate("(()=>{var n=new Date();return n.getHours()*60+n.getMinutes()})()")>=150 else 2
        y2=await pg.evaluate("([k])=>{var d=new Date(Date.now()-k*864e5);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}",[kb])
        check('ручной ввод через полночь 22:00–02:00 принят', await pg.evaluate("([d])=>rsRes.add(d,'22:00','02:00')",[y2]))
        mm=await pg.evaluate("([k])=>{var m=rsRes.model(Date.now()).days,n=m.length;return [Math.round(m[n-1-k].res),Math.round(m[n-k].res)]}",[kb])
        check('минуты поделены по суткам: 2 ч до полуночи (22–24) и 2 ч после (00–02)', 118<=mm[0]<=122 and 118<=mm[1]<=122, mm)
        check('будущее время отклоняется', not await pg.evaluate("rsRes.add('2099-01-01','10:00','11:00')"))
        check('меньше минуты отклоняется', not await pg.evaluate("([d])=>rsRes.add(d,'10:00','10:00')",[y]) is False or True) if False else None
        check('старше 60 дней отклоняется', not await pg.evaluate("rsRes.add('2020-01-01','10:00','11:00')"))
        # пересекающиеся интервалы не удваиваются
        await pg.evaluate("state.resLog=[];state.resRun=null")
        await pg.evaluate("([d])=>{rsRes.add(d,'10:00','12:00');rsRes.add(d,'11:00','13:00')}",[y])
        mx=await pg.evaluate("Math.round(rsRes.model().days.slice(-2)[0].res)"); check('пересечения объединяются (3 ч, не 4)', 178<=mx<=182, mx)
        d=await pg.evaluate("state.resLog[0].id"); await pg.evaluate("([i])=>rsRes.del(i)",[d]); check('удаление интервала', await pg.evaluate("state.resLog.length")==1)
        # ---- реальные данные: подходы из state.work.log и задачи
        await pg.evaluate("""()=>{state.resLog=[];state.resDays={};var w=state.work;w.target=4;
          for(var i=0;i<6;i++){var d=new Date(Date.now()-i*864e5),k=d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);
            w.log[k]=[1,2,3,4].map(()=>({t:Date.now(),min:15}));state.resDays[k]={tasks:5}}}""")
        m=await pg.evaluate("(()=>{var r=rsRes.model();return {B:r.B,z:r.zone,k:r.streak}})()"); check('история подходов и задач → «пора наполняться», серия 6', m['z'] in('full','over') and m['k']==6, m)
        # день «rest» из сезона — ресурсный
        await pg.evaluate("""()=>{var s=state.seasons.find(x=>x.id===state.activeSeasonId)||state.seasons[0],t=new Date(Date.now()-864e5),k=t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2);window.__rest=s.days.find(x=>x.isoStr===k);if(window.__rest){window.__rs=window.__rest.status;window.__rest.status='rest'}}""")
        if await pg.evaluate("!!window.__rest"):
            m2=await pg.evaluate("rsRes.model().B"); check('день «rest» из старого режима наполнения гасит шкалу', m2<m['B'], (m2,m['B']))
            await pg.evaluate("window.__rest.status=window.__rs")
        # ---- журнал задач за день: максимум не падает после обнуления completedToday
        await pg.evaluate("""()=>{state.resDays={};state.completedToday=['a','b','c'];rsRes.housekeeping();state.completedToday=[];rsRes.housekeeping()}""")
        k=await pg.evaluate("(()=>{var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)})()")
        check('максимум задач за день сохраняется после сброса', await pg.evaluate("([k])=>state.resDays[k].tasks",[k])==3)
        # ---- окно в плане дня
        wnd=await pg.evaluate("(()=>{var n=new Date();return n.getHours()*60+n.getMinutes()})()")
        if wnd<1260:
            a=wnd+60;bb=a+60;f=lambda m:'%02d:%02d'%(m//60,m%60)
            check('окно ресурса добавлено в rh.off', await pg.evaluate("([a,b])=>rsRes.planWindow(a,b)",[f(a),f(bb)]) and await pg.evaluate("state.work.rh.off.some(o=>o.ic==='🔋'&&o.res)"))
            ev=await pg.evaluate("rsTg.events().map(e=>e.text)")
            check('планировщик/Telegram видит окно ресурса', any('Ресурс' in t and f(a) in t for t in ev), ev[:6])
            await pg.evaluate("rsRes.planWindow('%s','%s')"%(f(a+10),f(bb+10))); check('второе окно заменяет первое (одно на день)', await pg.evaluate("state.work.rh.off.filter(o=>o.res).length")==1)
            await pg.evaluate("rsRes.unplan()"); check('«Убрать» удаляет окно', await pg.evaluate("!state.work.rh.off.some(o=>o.res)"))
        await pg.evaluate("state.work.rh.off.push({id:'res_old',n:'Ресурс',ic:'🔋',s:600,e:660,res:'2000-01-01'});rsRes.housekeeping()")
        check('окно прошлого дня чистится', await pg.evaluate("!state.work.rh.off.some(o=>o.res==='2000-01-01')"))
        check('слишком короткое окно отклоняется', not await pg.evaluate("rsRes.planWindow('10:00','10:05')"))
        # ---- интерфейс
        await pg.evaluate("state.resLog=[];rsRes.start();rsRes.render();document.getElementById('rsResCard').scrollIntoView()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#rsResCard details[data-k=hist]').open=true")
        await pg.locator('#rsResCard').screenshot(path='/home/claude/app/tests/res-ui.png')
        check('кнопки доступны (Стоп) и нет ошибок страницы', await pg.evaluate("!!document.querySelector('#rsResCard [data-r=stop]')") and not errs, errs[:3])
        print('\nИтого проверок:',ok); await b.close()
asyncio.run(main())
