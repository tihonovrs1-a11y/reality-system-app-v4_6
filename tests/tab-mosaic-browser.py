# Браузерный тест индикатора вкладки, этап 3: python3 tests/tab-mosaic-browser.py
# квест, «до подхода», миссии, напоминания, мозаика 2–4 клеток, бейдж, карточка настроек
import asyncio, re
from playwright.async_api import async_playwright
URL='file:///home/claude/app/index.html'
ok=0
def chk(name,cond,extra=''):
    global ok
    if not cond: print('✗ FAIL',name,extra); raise SystemExit(1)
    print('✓',name); ok+=1
def near(a,b,t=14): return all(abs(x-y)<=t for x,y in zip(a,b))
RED=[0xef,0x44,0x44]; GREEN=[0x10,0xb9,0x81]; AMBER=[0xf5,0x9e,0x0b]; VIOLET=[0x8b,0x5c,0xf6]; BLUE=[0x3b,0x82,0xf6]
# цвета пикселей favicon в заданных точках
# преобладающий цвет в каждой клетке-прямоугольнике [x,y,w,h] (устойчиво к цифрам и сглаживанию)
PIXS="""async(pts)=>{const l=document.getElementById('rsTabIcon');if(!l)return null;
 const im=new Image();im.src=l.href;await im.decode();const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.drawImage(im,0,0);
 return pts.map(r=>{const d=x.getImageData(r[0],r[1],r[2],r[3]).data,m={};let best=null,bn=0;
  for(let i=0;i<d.length;i+=4){if(d[i+3]<250)continue;const k=(d[i]>>3)+','+(d[i+1]>>3)+','+(d[i+2]>>3);m[k]=(m[k]||0)+1;if(m[k]>bn){bn=m[k];best=[d[i],d[i+1],d[i+2]]}}return best})}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await b.new_context(viewport={'width':1100,'height':900}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await ctx.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("()=>{window.rsRemind={next:()=>[]}}")  # настоящие напоминания не мешают проверкам
        T0=await pg.evaluate("rsTab.state().origTitle")
        # ---- карточка настроек
        r=await pg.evaluate("()=>{const c=document.getElementById('rsTabCard');return {on:!!c&&c.isConnected,h:c?c.innerText.slice(0,40):'',boxes:c?c.querySelectorAll('input[type=checkbox]').length:0}}")
        chk('карточка «🪟 Вкладка» на странице: 10 галочек (вкл, заголовок, значок, бейдж, 6 блоков)',r['on'] and r['boxes']==10,r)
        # ---- «миссии» по умолчанию выключены; включённые — только дополнение
        await pg.evaluate("()=>{state.quests=[{id:'q1',name:'A',group:'Ежедневные',xp:5},{id:'q2',name:'B',group:'Ежедневные',xp:5}];state.completedToday=['q1']}")
        chk('миссии по умолчанию выключены',await pg.evaluate("rsTab.cfg().blocks.daily")==False)
        await pg.evaluate("rsTab.setCfg({blocks:{daily:true}})"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("document.title"); chk('миссии 1/2 включены, но одни вкладку не занимают',r==T0,r)
        await pg.evaluate("()=>{window.__rem=[[Date.now()+30*60000,'Позвонить маме']];window.rsRemind={next:()=>window.__rem}}"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("document.title"); chk('напоминание через 30 мин вкладку не занимает',r==T0,r)
        await pg.evaluate("()=>{window.__rem=[[Date.now()+5*60000,'Позвонить маме']]}"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("document.title"); chk('напоминание за 5 минут — самостоятельный блок, миссии рядом',re.match(r'^🔔 (5:00|4:5\d) · Позвонить маме │ 📌 1/2$',r) is not None,r)
        await pg.evaluate("rsTab.setCfg({blocks:{daily:false}})"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("document.title"); chk('миссии выключены → только напоминание',re.match(r'^🔔 (5:00|4:5\d) · Позвонить маме$',r) is not None,r)
        await pg.evaluate("()=>{window.__rem=[]}"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("document.title"); chk('напоминаний нет → вкладка в обычном виде',r==T0,r)
        await pg.evaluate("()=>{state.quests=[];state.completedToday=[]}")
        # ---- утренний квест
        await pg.evaluate("()=>{rsMQ.setCfg({on:true,hour:0,items:rsMQ.DEFAULT_ITEMS});rsMQ._reset();rsMQ.start(0)}"); await pg.wait_for_timeout(1800)
        r=await pg.evaluate("document.title"); chk('квест: 🌅 время · Квест: пункт',re.match(r'^🌅 1[45]:\d\d · Квест: .+',r) is not None,r)
        px=await pg.evaluate(PIXS,[[2,28,3,8]]); chk('квест: favicon фиолетовый',px and near(px[0],VIOLET),px)
        await pg.evaluate("()=>{rsMQ.pause()}"); await pg.wait_for_timeout(1800)
        r=await pg.evaluate("document.title"); chk('квест на паузе: ⏸ … · пауза',re.match(r'^⏸ 1[45]:\d\d · Квест: .+ · пауза',r) is not None,r)
        await pg.evaluate("()=>{rsMQ.resume()}"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("document.title"); chk('квест продолжен',r.startswith('🌅'),r)
        # заголовок не перехватывает старый код квеста
        await pg.wait_for_timeout(1200); r2=await pg.evaluate("document.title"); chk('заголовок квеста не затирается старым кодом (нет «⏳ … · Квест»)','⏳' not in r2 and r2.startswith('⏱') or r2.startswith('🌅'),r2)
        # ---- квест + подход = мозаика 2 клетки
        await pg.evaluate("()=>{state.workRun={phase:'set',end:Date.now()+25*60000,total:1500,t0:Date.now(),paused:null,task:null,quest:'',ret:false,box:false}}"); await pg.wait_for_timeout(2300)
        r=await pg.evaluate("document.title"); chk('два блока: ⏱ … │ 🌅 …',re.match(r'^⏱ \d+:\d\d · Подход \d+ │ 🌅 1[45]:\d\d',r) is not None,r)
        px=await pg.evaluate(PIXS,[[3,3,60,34],[3,40,60,22]]); chk('мозаика 2: сверху красный (подход), снизу фиолетовый (квест)',px and near(px[0],RED) and near(px[1],VIOLET),px)
        s=await pg.evaluate("rsTab.state()"); chk('ключ иконки: 2 клетки',s['iconKey'].endswith('#2'),s['iconKey'])
        # ---- 3 и 4 клетки через дополнительные источники
        await pg.evaluate("()=>{rsTab.register({id:'t3',prio:35,get:()=>({mode:'wait',left:3*60000,total:10*60000,label:'тест ожидание'})})}"); await pg.wait_for_timeout(1500)
        px=await pg.evaluate(PIXS,[[3,3,60,30],[3,37,28,25],[34,37,28,25]]); chk('мозаика 3: красный / фиолетовый / синий',px and near(px[0],RED) and near(px[1],VIOLET) and near(px[2],BLUE),px)
        await pg.evaluate("()=>{rsTab.register({id:'t4',prio:36,get:()=>({mode:'rest',left:90000,total:300000,label:'тест отдых'})})}"); await pg.wait_for_timeout(1500)
        px=await pg.evaluate(PIXS,[[3,3,28,28],[34,3,28,28],[3,34,28,28],[34,34,28,28]]); chk('мозаика 4: красный / фиолетовый / синий / зелёный',px and near(px[0],RED) and near(px[1],VIOLET) and near(px[2],BLUE) and near(px[3],GREEN),px)
        r=await pg.evaluate("document.title"); chk('заголовок при 4 блоках: 3 разделителя',r.count('│')==3 and '📌' not in r.split('│')[0],r)
        await pg.evaluate("()=>{rsTab.unregister('t3');rsTab.unregister('t4')}")
        # выключение блока квеста в настройках → снова одна плитка
        await pg.evaluate("rsTab.setCfg({blocks:{quest:false}})"); await pg.wait_for_timeout(1500)
        s=await pg.evaluate("rsTab.state()"); px=await pg.evaluate(PIXS,[[2,28,3,8]])
        chk('блок квеста выключен → одна плитка, красная',s['iconKey'].endswith('#1') and near(px[0],RED) and '🌅' not in s['title'],(s['iconKey'],px,s['title']))
        await pg.evaluate("rsTab.setCfg({blocks:{quest:true}})")
        # ---- «до подхода по плану»: план дня читаем здесь, а проверяем ниже на странице с управляемыми часами
        await pg.evaluate("()=>{rsMQ._reset();rsMQ.setCfg({on:false});state.workRun=null}")
        PLAN=await pg.evaluate("()=>rsSets.day.dayPlan().map(x=>x.t)")
        print('   план дня (минуты от полуночи):',PLAN)
        r=await pg.evaluate("()=>{const d=new Date(),iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');state.work.log[iso]=[{t:Date.now()-5*60000,min:15,man:false}];return 1}")
        await pg.wait_for_timeout(1500)
        r=await pg.evaluate("rsTab.state().items.map(x=>x.id)")
        late=await pg.evaluate("()=>{const n=new Date();return n.getHours()*60+n.getMinutes()}")>PLAN[1]+60
        chk('«до подхода»: просрочка больше часа не показывается' if late else '«до подхода»: источник активен', ('gap' not in r) if late else ('gap' in r), r)
        await pg.evaluate("()=>{state.work.log={}}")
        # ---- бейдж приложения (сначала простой, чтобы сбросить запомненное значение)
        await pg.evaluate("()=>{state.workRun=null}"); await pg.wait_for_timeout(1500)
        await pg.evaluate("()=>{window.__bd=[];navigator.setAppBadge=n=>{window.__bd.push(n);return Promise.resolve()};navigator.clearAppBadge=()=>{window.__bd.push(null);return Promise.resolve()};state.workRun={phase:'set',end:Date.now()+25*60000,total:1500,t0:Date.now(),paused:null}}")
        await pg.wait_for_timeout(1800); bd=await pg.evaluate("window.__bd"); chk('бейдж: минуты подхода (25)',bd and bd[-1]==25,bd)
        await pg.evaluate("rsTab.setCfg({badge:false})"); await pg.wait_for_timeout(1200); bd=await pg.evaluate("window.__bd"); chk('бейдж выключен → снят',bd[-1] is None,bd)
        await pg.evaluate("rsTab.setCfg({badge:true})"); await pg.wait_for_timeout(1200); bd=await pg.evaluate("window.__bd"); chk('бейдж включён → снова виден',bd[-1]==25,bd)
        await pg.evaluate("()=>{state.workRun=null}"); await pg.wait_for_timeout(1500); bd=await pg.evaluate("window.__bd"); chk('простой → бейдж снят',bd[-1] is None,bd)
        # ---- карточка: переключатели работают
        await pg.evaluate("()=>{state.workRun={phase:'set',end:Date.now()+25*60000,total:1500,t0:Date.now(),paused:null}}"); await pg.wait_for_timeout(1500)
        now=await pg.evaluate("document.getElementById('rsTabNow').textContent"); chk('карточка показывает «Сейчас: ⏱ …»',now.startswith('Сейчас: ⏱'),now)
        await pg.evaluate("()=>{const i=document.querySelector('#rsTabCard input[data-b=\"sets\"]');i.checked=false;i.dispatchEvent(new Event('change',{bubbles:true}))}"); await pg.wait_for_timeout(900)
        c=await pg.evaluate("rsTab.cfg().blocks.sets"); t=await pg.evaluate("document.title"); chk('галочка блока в карточке выключает блок',c is False and t==T0,(c,t))
        await pg.evaluate("()=>{const i=document.querySelector('#rsTabCard input[data-k=\"on\"]');i.checked=false;i.dispatchEvent(new Event('change',{bubbles:true}))}"); await pg.wait_for_timeout(500)
        c=await pg.evaluate("rsTab.cfg().on"); chk('общий выключатель в карточке',c is False)
        await pg.evaluate("rsTab.setCfg({on:true,blocks:{sets:true}})")
        await pg.evaluate("()=>{state.workRun=null}"); await pg.wait_for_timeout(1500)
        await pg.wait_for_timeout(600)
        r=await pg.evaluate("()=>({t:document.title,own:!!document.getElementById('rsTabIcon'),orig:document.querySelectorAll('link[rel~=icon]').length})")
        chk('простой: заголовок и иконка восстановлены',r['t']==T0 and not r['own'] and r['orig']==1,r)
        # ---- скрытая вкладка: мозаика продолжает идти
        await pg.evaluate("()=>{state.workRun={phase:'set',end:Date.now()+25*60000,total:1500,t0:Date.now(),paused:null};rsTab.register({id:'t3',prio:35,get:(n)=>({mode:'wait',left:90000-(n%90000),total:90000,label:'x'})});Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.hasFocus=()=>false;document.dispatchEvent(new Event('visibilitychange'))}")
        a=await pg.evaluate("document.title"); await pg.wait_for_timeout(2400); c=await pg.evaluate("document.title")
        chk('скрытая вкладка + мозаика: заголовок идёт',a!=c and '│' in c,(a,c))
        chk('ошибок страницы нет',not errs,errs)
        # ---- «до подхода»: страница с управляемыми часами (за 20 минут до планового времени 2-го подхода)
        import datetime
        base=datetime.datetime.now().replace(hour=0,minute=0,second=0,microsecond=0)+datetime.timedelta(minutes=PLAN[1]-20)
        c2=await b.new_context(viewport={'width':1100,'height':900}); pg2=await c2.new_page(); errs2=[]
        pg2.on('pageerror',lambda e:errs2.append(str(e)))
        await c2.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
        await pg2.clock.install(time=base)
        await pg2.goto(URL); await pg2.clock.fast_forward(3000)
        await pg2.evaluate("()=>{window.rsRemind={next:()=>[]}}")
        await pg2.evaluate("()=>{const d=new Date(),iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');state.work.log[iso]=[{t:Date.now()-5*60000,min:15,man:false}]}")
        await pg2.clock.fast_forward(2000)
        r=await pg2.evaluate("document.title"); chk('«до подхода» (ожидание): ⏳ 19:xx · До подхода 2',re.match(r'^⏳ (19|20):\d\d · До подхода 2$',r) is not None,r)
        px=await pg2.evaluate(PIXS,[[2,28,3,8]]); chk('«до подхода»: favicon синий',px and near(px[0],BLUE),px)
        await pg2.clock.fast_forward(25*60000); await pg2.clock.fast_forward(1500)
        r=await pg2.evaluate("document.title"); chk('«до подхода» (просрочка 5 мин): ⚠️ −5:xx · Подход 2 · просрочка',re.match(r'^⚠️ −[45]:\d\d · Подход 2 · просрочка$',r) is not None,r)
        cols=set()
        for _ in range(4):
            px=await pg2.evaluate(PIXS,[[2,28,3,8]]); cols.add(tuple(px[0])); await pg2.clock.fast_forward(1000)
        chk('просрочка: плитка мигает красным',len(cols)>=2,cols)
        await pg2.clock.fast_forward(2*3600*1000); await pg2.clock.fast_forward(1500)
        r=await pg2.evaluate("document.title"); chk('просрочка больше часа: индикатор погас',r==T0,r)
        chk('ошибок страницы (часы) нет',not errs2,errs2)
        await b.close()
asyncio.run(main()); print('\nИтого проверок:',ok); print('OK')
