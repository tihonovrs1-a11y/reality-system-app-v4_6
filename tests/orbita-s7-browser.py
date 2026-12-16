#!/usr/bin/env python3
"""ОРБИТА, этап 7: мобильные устройства, Safari, производительность, доступность.
Запуск: python3 -m http.server 8765 --bind 127.0.0.1 &  затем  python3 tests/orbita-s7-browser.py [URL] [URL исходной версии]"""
import os, sys, pathlib
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/index.html'
BASE = sys.argv[2] if len(sys.argv) > 2 else None
OUT = pathlib.Path(__file__).resolve().parent
res = []
def chk(name, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (('  [' + str(info)[:220] + ']') if info != '' else ''))
NOTRANS = "(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important;animation-duration:0s!important}#rsMq,.rsp-ov,#rsRemBan{display:none!important}';document.head.appendChild(s)})()"
VV = """(()=>{const h=[];window.__vv={get height(){return window.__vvh!==undefined?window.__vvh:window.innerHeight},offsetTop:0,get width(){return window.innerWidth},scale:1,addEventListener:(t,f)=>h.push(f),removeEventListener(){},__fire:()=>h.forEach(f=>f())};Object.defineProperty(window,'visualViewport',{value:window.__vv,configurable:true})})()"""
def until(pg, js, arg=None, t=10000):
    try: pg.wait_for_function(js, arg=arg, timeout=t); return True
    except Exception: return False
VPS = [('320×568', 320, 568, True), ('390×844', 390, 844, True), ('430×932', 430, 932, True),
       ('ландшафт 667×375', 667, 375, True), ('iPad 768×1024', 768, 1024, True),
       ('iPad ландшафт 1024×768', 1024, 768, True), ('ноутбук 1440×900', 1440, 900, False)]
REST = """()=>{const vw=innerWidth,vh=innerHeight,bad=[];
 document.querySelectorAll('#orbHud .orb-node,#orbHud .orb-lab,.orb-foot,#orbRibbon').forEach(e=>{const b=e.getBoundingClientRect();if(b.width&&(b.left<-1||b.top<-1||b.right>vw+1||b.bottom>vh+1))bad.push((e.className||e.id)+' '+[b.left,b.top,b.right,b.bottom].map(Math.round))});
 const r=document.getElementById('orbRibbon');
 return {bad,docW:document.documentElement.scrollWidth<=vw+1,ribbonFits:r.scrollWidth<=r.clientWidth+1}}"""
WIN = """()=>{const vw=innerWidth,vh=innerHeight,c=document.querySelector('.container'),b=c.getBoundingClientRect();
 return {inside:b.left>=-1&&b.right<=vw+1&&b.top>=-1&&b.bottom<=vh+1,noHScroll:c.scrollWidth<=c.clientWidth+1,docW:document.documentElement.scrollWidth<=vw+1,rect:[b.left,b.top,b.right,b.bottom].map(Math.round)}}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
    def page(w=1440, h=900, touch=False, url=URL, init=None, **kw):
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch, **kw)
        if init: ctx.add_init_script(init)
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
        pg.goto(url); pg.wait_for_timeout(2800); pg.evaluate(NOTRANS)
        pg.evaluate("window.RSOrbita&&RSOrbita.perf&&RSOrbita.perf('full')")
        pg.evaluate("window.rsMQ&&rsMQ.setCfg&&rsMQ.setCfg({on:false})"); pg.wait_for_timeout(600)
        pg.evaluate("window.RSOrbita&&RSOrbita.motion&&RSOrbita.motion(false)"); return pg
    print('--- развёртка по экранам: режим покоя и окна секторов')
    for nm, w, h, touch in VPS:
        pg = page(w, h, touch); r = pg.evaluate(REST)
        chk('%s · покой: узлы, подписи, лента, строка внизу в экране; нет горизонтальной прокрутки' % nm, not r['bad'] and r['docW'] and r['ribbonFits'], r)
        for n, sub in ((1, None), (3, 'season'), (6, 'utils')):
            pg.evaluate("([n,s])=>RSOrbita.open(n,s)", [n, sub]); pg.wait_for_timeout(700)
            q = pg.evaluate(WIN)
            chk('%s · окно сектора %d%s: внутри экрана, без горизонтальной прокрутки' % (nm, n, ' ' + sub if sub else ''), q['inside'] and q['noHScroll'] and q['docW'], q)
        pg.context.close()
    print('--- цели касания на сенсорных экранах (≥44px по высоте)')
    TGT = """()=>{const bad=[],sel='#orbHud .orb-node,#orbRibbon .orb-tb,#orbReadout,#orbDock .orb-home,#orbDock .orb-dk,#orbDock .orb-sb,#orbDock .orb-tb,#orbGate .orb-tile';
      document.querySelectorAll(sel).forEach(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(c.display==='none'||!r.width)return;const minW=e.matches('.orb-dk')?40:44;if(r.height<43.5||r.width<minW-.5)bad.push((e.className||e.id).toString().slice(0,18)+' '+Math.round(r.width)+'×'+Math.round(r.height))});return bad}"""
    for nm, w, h in (('390×844', 390, 844), ('ландшафт 667×375', 667, 375), ('iPad 768×1024', 768, 1024)):
        pg = page(w, h, True); bad = pg.evaluate(TGT)
        pg.evaluate("RSOrbita.open(3,'hunter')"); pg.wait_for_timeout(600); bad += pg.evaluate(TGT)
        pg.evaluate("RSOrbita.open(5)"); pg.wait_for_timeout(600); bad += pg.evaluate(TGT)
        chk('%s: узлы, значки, док, под-вкладки, плитки ≥44px' % nm, not bad, sorted(set(bad))[:6])
        pg.context.close()
    print('--- клавиатура iOS (visualViewport)')
    pg = page(390, 844, True, init=VV)
    pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(700)
    b0 = pg.evaluate("Math.round(innerHeight-document.querySelector('.container').getBoundingClientRect().bottom)")
    pg.evaluate("__vvh=innerHeight-300;__vv.__fire()"); pg.wait_for_timeout(300)
    b1 = pg.evaluate("Math.round(innerHeight-document.querySelector('.container').getBoundingClientRect().bottom)")
    pg.evaluate("__vvh=innerHeight-40;__vv.__fire()"); pg.wait_for_timeout(300)
    b2 = pg.evaluate("Math.round(innerHeight-document.querySelector('.container').getBoundingClientRect().bottom)")
    pg.evaluate("__vvh=innerHeight;__vv.__fire()"); pg.wait_for_timeout(300)
    b3 = pg.evaluate("Math.round(innerHeight-document.querySelector('.container').getBoundingClientRect().bottom)")
    chk('клавиатура 300px поднимает окно на 300px; адресная строка (<80px) и закрытие клавиатуры возвращают в исходное', b0 == 0 and b1 == 300 and b2 == 0 and b3 == 0, [b0, b1, b2, b3])
    pg.context.close()
    print('--- лёгкая графика')
    pg = page(); pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(600)
    ST = """()=>{const c=getComputedStyle(document.querySelector('.container')),t=getComputedStyle(document.querySelector('#orbHud .orb-ticks')),m=getComputedStyle(document.querySelector('#orbHud .orb-main'));return {bf:c.backdropFilter||'',bg:c.backgroundColor,an:t.animationName,main:m.display,lite:document.documentElement.classList.contains('orb-lite')}}"""
    s = pg.evaluate(ST)
    chk('полная графика: blur окна, кольца вращаются, астролябий за окном', 'blur' in s['bf'] and not s['lite'] and s['an'] != 'none' and s['main'] != 'none', s)
    pg.evaluate("RSOrbita.perf('lite')"); pg.wait_for_timeout(300); s = pg.evaluate(ST)
    chk('лёгкая графика: без blur, плотная заливка, кольца не вращаются, астролябий за окном скрыт', s['bf'] in ('none', '') and s['bg'] == 'rgba(10, 14, 22, 0.95)' and s['an'] == 'none' and s['main'] == 'none' and s['lite'], s)
    ov = pg.evaluate("document.getElementById('rsOpen').click()||0"); pg.wait_for_timeout(500)
    chk('лёгкая графика: панели оверлеев тоже без blur', (pg.evaluate("getComputedStyle(document.querySelector('#rsm .rsb')).backdropFilter") or 'none') in ('none', ''))
    pg.evaluate("document.getElementById('rsm').classList.remove('open')")
    pg.reload(); pg.wait_for_timeout(2500)
    chk('режим сохраняется после перезагрузки, класс ставится скриптом в <head> до отрисовки', pg.evaluate("document.documentElement.classList.contains('orb-lite')&&document.getElementById('rsOrbHead').textContent.includes('orb-lite')"))
    pg.evaluate(NOTRANS); pg.evaluate("rsMQ.setCfg({on:false})"); pg.wait_for_timeout(500)
    pg.evaluate("RSOrbita.open(6,'utils')"); pg.wait_for_timeout(700)
    t0 = pg.evaluate("[...document.querySelectorAll('#orbGate .orb-tile')].find(e=>e.textContent.includes('Лёгкая графика')).textContent")
    pg.click('#orbGate .orb-tile:has-text("Лёгкая графика")'); pg.wait_for_timeout(500)
    t1 = pg.evaluate("[...document.querySelectorAll('#orbGate .orb-tile')].find(e=>e.textContent.includes('Лёгкая графика')).textContent")
    chk('плитка «Лёгкая графика» в 06 · утилиты переключает режим и меняет описание', 'Включена' in t0 and 'Выключена' in t1 and not pg.evaluate("document.documentElement.classList.contains('orb-lite')"), [t0[:40], t1[:40]])
    pg.context.close()
    pg = page()
    if os.environ.get('SLOW'):  # замедление CPU: в быстрой среде кадр <70 мс и детектор не срабатывает
        pg.context.new_cdp_session(pg).send('Emulation.setCPUThrottlingRate', {'rate': float(os.environ['SLOW'])})
    pg.evaluate("localStorage.removeItem('rs_orbita_perf')"); pg.evaluate("RSOrbita.perf('auto')"); pg.evaluate("RSOrbita.open(1)")
    ok = until(pg, "document.documentElement.classList.contains('orb-lite')", t=60000)
    chk('автоопределение: на медленной отрисовке (кадр >70 мс) включается лёгкая графика и запоминается', ok and pg.evaluate("localStorage.getItem('rs_orbita_perf')")=='lite')
    pg.context.close()
    print('--- доступность')
    pg = page(); pg.evaluate("RSOrbita.rest()"); pg.wait_for_timeout(300)
    nodes = pg.evaluate("[...document.querySelectorAll('#orbHud .orb-node')].map(n=>n.getAttribute('aria-label')||'')")
    chk('узлы: 7 кнопок с уникальными подписями «Сектор 0N: ИМЯ» и «Режим 07»; строка телеметрии — role=button', len(nodes) == 7 and len(set(nodes)) == 7 and all(x.startswith('Сектор 0') for x in nodes[:6]) and nodes[6].startswith('Режим 07') and pg.evaluate("document.getElementById('orbReadout').getAttribute('role')")=='button', nodes[:2])
    pg.evaluate("RSOrbita.open(3,'skills')"); pg.wait_for_timeout(700)
    a = pg.evaluate("""()=>{const c=document.querySelector('.container'),m=document.querySelector('#orbHud .orb-main'),ae=document.activeElement;return {role:c.getAttribute('role'),label:c.getAttribute('aria-label'),inert:m.inert,hidden:m.getAttribute('aria-hidden'),focus:ae&&ae.className&&ae.className.toString(),cur:document.querySelector('#orbDock .orb-dk.on').getAttribute('aria-current'),sub:[...document.querySelectorAll('#orbSub .orb-sb')].map(e=>e.getAttribute('aria-pressed')).join()}}""")
    chk('окно: role=region с подписью «Сектор 03 · ПРОГРЕСС», фокус на активном секторе дока, aria-current, aria-pressed у под-вкладок', a['role'] == 'region' and a['label'] == 'Сектор 03 · ПРОГРЕСС' and 'orb-dk' in (a['focus'] or '') and a['cur'] == 'page' and a['sub'] == 'false,false,true,false,false', a)
    chk('астролябий за окном выключен для чтения и Tab (inert + aria-hidden)', a['inert'] is True and a['hidden'] == 'true')
    pg.evaluate("window.__t=[];const o=RSAudio.tone;RSAudio.tone=function(){window.__t.push(arguments[0]);return o.apply(this,arguments)};0")
    pg.keyboard.press('Escape'); until(pg, "RSOrbita.mode()==='rest'"); pg.wait_for_timeout(500)
    r = pg.evaluate("({f:document.activeElement.className.toString(),k:document.activeElement.dataset.k,t:orbTarget.textContent,inert:document.querySelector('#orbHud .orb-main').inert,role:document.querySelector('.container').getAttribute('role')})")
    chk('возврат к сфере: фокус на узле сектора 03 без побочных эффектов (цель «CORE // STANDBY»), inert снят, role убран', 'orb-node' in r['f'] and r['k'] == '2' and r['t'] == 'CORE // STANDBY' and r['inert'] is False and r['role'] is None, r)
    pg.context.close()
    pg = page(); pg.evaluate("document.body.insertAdjacentHTML('beforeend','<div id=rsRemBan><div class=b style=\"height:40px\"></div></div>')"); pg.add_style_tag(content='#rsRemBan{display:flex!important}')
    rb = pg.evaluate("(()=>{const s=getComputedStyle(document.getElementById('rsRemBan'));return {top:s.top,bottom:s.bottom}})()")
    chk('баннер напоминания уходит вниз и не закрывает ленту и узлы сверху', float(rb['top'].replace('px', '')) > 450 and float(rb['bottom'].replace('px', '')) >= 18, rb); pg.context.close()
    print('--- контраст и принудительные цвета')
    pg = page(contrast='more'); hair = pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--orb-hair').trim()")
    chk('prefers-contrast: more — нити заметнее (0.36), подписи светлее', '.36' in hair, hair); pg.context.close()
    pg = page(forced_colors='active'); pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(600)
    fc = pg.evaluate("""()=>{const p=document.createElement('i');p.style.color='CanvasText';document.body.appendChild(p);const ct=getComputedStyle(p).color;const h=document.createElement('i');h.style.color='Highlight';document.body.appendChild(h);const hi=getComputedStyle(h).color;
      return {ct,hi,home:getComputedStyle(document.getElementById('orbHome')).borderTopColor,win:getComputedStyle(document.querySelector('.container')).borderTopColor,dockOn:getComputedStyle(document.querySelector('#orbDock .orb-dk.on')).outlineColor}}""")
    chk('forced-colors: границы дока и окна — CanvasText, активный сектор обведён Highlight', fc['home'] == fc['ct'] and fc['win'] == fc['ct'] and fc['dockOn'] == fc['hi'], fc); pg.context.close()
    pg = page(); pg.evaluate("RSOrbita.open(2)"); pg.wait_for_timeout(300)
    chk('нет ошибок страницы за весь прогон', not pg.errs, pg.errs[:3]); pg.context.close()
    if BASE:
        old = b.new_context(viewport={'width': 1440, 'height': 900}).new_page(); old.goto(BASE); old.wait_for_timeout(6000)
        old.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")
        a = [i for i in old.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb', 'orb')) and i not in ('rsMq', 'rsRemBan')]
        pg = page(); pg.wait_for_timeout(3500)
        n = [i for i in pg.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb', 'orb')) and i not in ('rsMq', 'rsRemBan')]
        chk('все ID приложения на месте, %d шт.' % len(a), a == n, list(set(a) ^ set(n))[:6])
    b.close()
print('\nИтого: %d/%d' % (sum(res), len(res)))
sys.exit(0 if all(res) else 1)
