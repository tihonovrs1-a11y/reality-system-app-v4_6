# Браузерный тест индикатора вкладки (этап 2): python3 tests/tab-browser.py
import asyncio, re
from playwright.async_api import async_playwright
URL='file:///home/claude/app/index.html'
ok=0
def chk(name,cond,extra=''):
    global ok
    if not cond: print('✗ FAIL',name,extra); raise SystemExit(1)
    print('✓',name); ok+=1
async def QCTX(b,*a,**k):
    c=await b.new_context(*a,**k)
    await c.add_init_script("try{localStorage.rs_mq_cfg=JSON.stringify({v:1,on:false,hour:9,items:[]})}catch(e){}")
    return c
# цвет пикселя favicon (плитка у левого края, вне кольца) и «яркость центра» из data:URL
PIX="""async()=>{const l=document.getElementById('rsTabIcon');if(!l)return null;
 const im=new Image();im.src=l.href;await im.decode();const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.drawImage(im,0,0);
 const p=x.getImageData(1,32,1,1).data;let w=0;const d=x.getImageData(18,18,28,28).data;for(let i=0;i<d.length;i+=4)if(d[i]>240&&d[i+1]>240&&d[i+2]>240)w++;
 return {rgb:[p[0],p[1],p[2]],white:w,size:[im.width,im.height]}}"""
def near(a,b,t=12): return all(abs(x-y)<=t for x,y in zip(a,b))
RED=[0xef,0x44,0x44]; GREEN=[0x10,0xb9,0x81]; AMBER=[0xf5,0x9e,0x0b]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--use-gl=swiftshader'])
        ctx=await QCTX(b,viewport={'width':1100,'height':900}); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.evaluate("()=>{window.rsRemind={next:()=>[]}}"); await pg.wait_for_timeout(900)  # настоящие напоминания (за 10 мин до срока) не мешают проверкам
        T0=await pg.evaluate("rsTab.state().origTitle")
        r=await pg.evaluate("()=>({api:typeof rsTab,icons:document.querySelectorAll('link[rel~=icon]').length,own:!!document.getElementById('rsTabIcon'),on:rsTab.cfg().on})")
        chk('модуль подключён, в простое иконка и заголовок исходные',r['api']=='object' and r['icons']==1 and not r['own'] and r['on'])
        # ---- подход
        await pg.evaluate("()=>{state.workRun={phase:'set',end:Date.now()+25*60000,total:1500,t0:Date.now(),paused:null,task:null,quest:'',ret:false,box:false};}")
        await pg.wait_for_timeout(2600)
        s=await pg.evaluate("document.title")
        chk('подход: заголовок ⏱ 25:00/24:5x · Подход N',re.match(r'^⏱ (25:00|24:5\d) · Подход \d+$',s) is not None,s)
        px=await pg.evaluate(PIX)
        chk('подход: favicon красный 64×64',px and near(px['rgb'],RED) and px['size']==[64,64],px)
        chk('подход: на иконке есть цифры',px['white']>30,px)
        r=await pg.evaluate("()=>({own:document.querySelectorAll('#rsTabIcon').length,orig:document.querySelectorAll('link[rel~=icon]').length})")
        chk('подмена иконки без дублей (оригинал убран, своя одна)',r['own']==1 and r['orig']==1,r)
        a=await pg.evaluate("document.title"); await pg.wait_for_timeout(2100); c=await pg.evaluate("document.title")
        chk('отсчёт идёт',a!=c,(a,c))
        # ---- последняя минута: секунды крупно
        await pg.evaluate("()=>{state.workRun.end=Date.now()+45000;state.workRun.total=1500}")
        await pg.wait_for_timeout(2300)
        s=await pg.evaluate("document.title"); chk('последняя минута: 0:4x',re.match(r'^⏱ 0:4\d ·',s) is not None,s)
        # ---- «вкладка скрыта и без фокуса»: тик из воркера должен продолжать работу
        await pg.evaluate("()=>{Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});Object.defineProperty(document,'visibilityState',{get:()=>'hidden',configurable:true});document.hasFocus=()=>false;document.dispatchEvent(new Event('visibilitychange'))}")
        a=await pg.evaluate("document.title"); await pg.wait_for_timeout(2300); c=await pg.evaluate("document.title")
        chk('скрытая вкладка: заголовок продолжает идти',a!=c,(a,c))
        await pg.evaluate("()=>{delete document.hidden;delete document.visibilityState;delete document.hasFocus;document.dispatchEvent(new Event('visibilitychange'))}")
        # ---- пауза (как кнопка «Пауза»)
        await pg.evaluate("()=>{const r=state.workRun;r.end=Date.now()+10*60000;r.total=1500;r.paused=Math.max(0,r.end-Date.now())}")
        await pg.wait_for_timeout(2300)
        s=await pg.evaluate("document.title"); chk('пауза: заголовок ⏸ 10:00',re.match(r'^⏸ 10:00 · Подход · пауза$',s) is not None,s)
        amb=[]; wh=set()
        for _ in range(4):
            px=await pg.evaluate(PIX); amb.append(near(px['rgb'],AMBER)); wh.add(px['white']); await pg.wait_for_timeout(1000)
        chk('пауза: плитка жёлтая',all(amb),amb)
        chk('пауза: иконка мигает (цифры ↔ «II»)',len(wh)>=2,wh)
        s2=await pg.evaluate("document.title"); chk('пауза: время стоит',s2==s,(s,s2))
        # ---- перерыв
        await pg.evaluate("()=>{state.workRun={phase:'break',t0:Date.now(),end:Date.now()+5*60000,total:300,move:'Движение',did:false,steps:[],ci:0,ends:null,warm:false}}")
        await pg.wait_for_timeout(2600)
        s=await pg.evaluate("document.title"); chk('перерыв: ☕ · Перерыв',re.match(r'^☕ (5:00|4:5\d) · Перерыв$',s) is not None,s)
        px=await pg.evaluate(PIX); chk('перерыв: favicon зелёный',near(px['rgb'],GREEN),px)
        # ---- отключаем блок «подходы» в настройках
        await pg.evaluate("rsTab.setCfg({blocks:{sets:false}})"); await pg.wait_for_timeout(300)
        s=await pg.evaluate("document.title"); chk('блок подходов выключен → заголовок исходный',s==T0,s)
        await pg.evaluate("rsTab.setCfg({blocks:{sets:true}})"); await pg.wait_for_timeout(2300)
        s=await pg.evaluate("document.title"); chk('блок снова включён',s.startswith('☕'),s)
        # ---- конец: простой → всё как было
        await pg.evaluate("()=>{state.workRun=null}"); await pg.wait_for_timeout(2600)
        r=await pg.evaluate("()=>({t:document.title,own:!!document.getElementById('rsTabIcon'),orig:document.querySelectorAll('link[rel~=icon]').length,href:(document.querySelector('link[rel~=icon]')||{}).getAttribute&&document.querySelector('link[rel~=icon]').getAttribute('href')})")
        chk('простой: заголовок и иконка восстановлены',r['t']==T0 and not r['own'] and r['orig']==1 and r['href']=='icon-192.png',r)
        # ---- главный таймер: помодоро
        await pg.evaluate("()=>{switchTimerMode('pomo');startTimer(1500)}"); await pg.wait_for_timeout(2600)
        s=await pg.evaluate("document.title"); chk('главный таймер: ⏱ 25:00 · Помодоро',re.match(r'^⏱ (25:00|24:5\d) · Помодоро$',s) is not None,s)
        px=await pg.evaluate(PIX); chk('главный таймер: красный',near(px['rgb'],RED),px)
        await pg.evaluate("()=>{stopTimer()}"); await pg.wait_for_timeout(2300)
        s=await pg.evaluate("document.title"); chk('главный таймер на паузе: ⏸ …Помодоро · пауза',re.match(r'^⏸ (24:5\d|25:00) · Помодоро · пауза$',s) is not None,s)
        await pg.evaluate("()=>{switchTimerMode('break');startTimer(300)}"); await pg.wait_for_timeout(2600)
        s=await pg.evaluate("document.title"); chk('режим «Отдых»: ☕ · Отдых',re.match(r'^☕ (5:00|4:5\d) · Отдых$',s) is not None,s)
        px=await pg.evaluate(PIX); chk('режим «Отдых»: зелёный',near(px['rgb'],GREEN),px)
        await pg.evaluate("()=>{switchTimerMode('hook')}"); await pg.wait_for_timeout(2300)
        r=await pg.evaluate("()=>({t:document.title,own:!!document.getElementById('rsTabIcon')})")
        chk('после смены режима (не запущен) вкладка в простое',r['t']==T0 and not r['own'],r)
        # цикл фокус/перерыв (seq)
        await pg.evaluate("()=>{fcSeqStart(0);fcSeqLoad(true)}"); await pg.wait_for_timeout(2600)
        s=await pg.evaluate("document.title"); chk('цикл: ⏱ … · Фокус 1/N',re.match(r'^⏱ \d+:\d\d · Фокус 1/\d+$',s) is not None,s)
        await pg.evaluate("()=>{stopTimer();fcSeq={ph:'rest',round:1};fcSeqLoad(true)}"); await pg.wait_for_timeout(2600)
        s=await pg.evaluate("document.title"); chk('цикл: ☕ … · Перерыв 1/N',re.match(r'^☕ \d+:\d\d · Перерыв 1/\d+$',s) is not None,s)
        await pg.evaluate("()=>{stopTimer();fcSeq=null;switchTimerMode('hook')}"); await pg.wait_for_timeout(2300)
        # ---- общий выключатель
        await pg.evaluate("()=>{state.workRun={phase:'set',end:Date.now()+60000,total:60,t0:Date.now(),paused:null}}"); await pg.wait_for_timeout(2300)
        await pg.evaluate("rsTab.setCfg({on:false})"); await pg.wait_for_timeout(300)
        r=await pg.evaluate("()=>({t:document.title,own:!!document.getElementById('rsTabIcon')})")
        chk('выключатель «on:false»: всё как было',r['t']==T0 and not r['own'],r)
        await pg.evaluate("rsTab.setCfg({on:true,icon:false})"); await pg.wait_for_timeout(2300)
        r=await pg.evaluate("()=>({t:document.title,own:!!document.getElementById('rsTabIcon')})")
        chk('только заголовок (icon:false)',r['t'].startswith('⏱') and not r['own'],r)
        await pg.evaluate("()=>{state.workRun=null;rsTab.setCfg({icon:true})}")
        # ---- перезагрузка: настройки профиля сохранились
        await pg.evaluate("rsTab.setCfg({blocks:{main:false}})"); await pg.reload(); await pg.wait_for_timeout(2500)
        r=await pg.evaluate("rsTab.cfg()"); chk('настройки переживают перезагрузку',r['blocks']['main'] is False and r['blocks']['sets'] is True,r)
        await pg.evaluate("rsTab.setCfg({blocks:{main:true}})")
        chk('ошибок страницы нет',not errs,errs)
        await b.close()
asyncio.run(main()); print('\nИтого проверок:',ok); print('OK')
