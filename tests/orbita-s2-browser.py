#!/usr/bin/env python3
"""ОРБИТА, этап 2: HUD (сфера, астролябий, 6 узлов, лента, строка телеметрии).
Запуск: python3 -m http.server 8765 --bind 127.0.0.1 &  затем  python3 tests/orbita-s2-browser.py [URL] [URL исходной версии]"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/index.html'
BASE = sys.argv[2] if len(sys.argv) > 2 else None
OUT = pathlib.Path(__file__).resolve().parent
res = []
def chk(name, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (('  [' + str(info)[:170] + ']') if info != '' else ''))
NOTRANS = "(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important}#rsMq,.rsp-ov,#rsRemBan{display:none!important}';document.head.appendChild(s)})()"
VPS = [('desktop', {'width': 1440, 'height': 900}, False), ('laptop', {'width': 1024, 'height': 640}, False),
       ('mobile', {'width': 390, 'height': 844}, True), ('small', {'width': 360, 'height': 640}, True)]
GEOM = """()=>{const vw=innerWidth,vh=innerHeight,out=[];
 document.querySelectorAll('#orbHud .orb-node').forEach(n=>{const r=n.getBoundingClientRect(),l=n.querySelector('.orb-lab').getBoundingClientRect();
  [['node',r],['label',l]].forEach(([k,b])=>{if(b.left<-1||b.top<-1||b.right>vw+1||b.bottom>vh+1)out.push(k+n.dataset.k+' '+[b.left,b.top,b.right,b.bottom].map(Math.round))})});
 const o=document.getElementById('lcOrb').getBoundingClientRect(),st=document.getElementById('orbStage').getBoundingClientRect();
 const nodes=[...document.querySelectorAll('#orbHud .orb-node')].map(n=>n.getBoundingClientRect());
 const cx=o.left+o.width/2,cy=o.top+o.height/2,sx=st.left+st.width/2,sy=st.top+st.height/2;
 let overlap=0;nodes.forEach(n=>{const dx=Math.max(n.left-cx,0,cx-n.right),dy=Math.max(n.top-cy,0,cy-n.bottom);if(Math.hypot(dx,dy)<o.width/2)overlap++});
 return {off:out,sphere:[Math.round(o.width),Math.round(Math.hypot(cx-sx,cy-sy)*10)/10],stage:Math.round(document.getElementById('orbStage').offsetWidth),overlap,
  foot:document.querySelector('.orb-foot').getBoundingClientRect().bottom<=vh+1,
  scrollW:document.documentElement.scrollWidth<=vw+1}}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
    def page(vp, touch, url=URL, reduce=False):
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch,
                            reduced_motion='reduce' if reduce else 'no-preference')
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
        pg.goto(url); pg.wait_for_timeout(2800); pg.evaluate(NOTRANS); pg.evaluate("window.RSOrbita&&RSOrbita.perf&&RSOrbita.perf('full')"); pg.evaluate("window.rsMQ&&rsMQ.setCfg&&rsMQ.setCfg({on:false})"); pg.wait_for_timeout(700); pg.evaluate("window.RSOrbita&&RSOrbita.motion&&RSOrbita.motion(false)"); pg.wait_for_timeout(300); return pg
    for label, vp, touch in VPS:
        print('---', label)
        pg = page(vp, touch)
        chk(label + ': нет ошибок страницы', not pg.errs, pg.errs[:3])
        chk(label + ': режим покоя, рабочие панели скрыты', pg.evaluate("RSOrbita.mode()==='rest'&&getComputedStyle(document.querySelector('.container')).display==='none'"))
        c = pg.evaluate("({n:document.querySelectorAll('#orbHud .orb-node').length,t:document.querySelectorAll('#orbHud .orb-ticks line').length,L:document.querySelectorAll('#orbHud .orb-ticks line.L').length,a:document.querySelectorAll('#orbHud .val').length,seg:document.querySelectorAll('#orbHud .orb-seg circle').length,g:[...document.querySelectorAll('#orbHud .orb-disc svg')].every(s=>s.getAttribute('stroke-width')==='1.5'),emo:/\\p{Extended_Pictographic}/u.test(document.getElementById('orbHud').textContent)})")
        chk(label + ': 7 узлов, 48 рисок (12 длинных), 3 дуги, сегментное кольцо, глифы 1.5px, без эмодзи', c == {'n': 7, 't': 48, 'L': 12, 'a': 3, 'seg': 2, 'g': True, 'emo': False}, c)
        gm = pg.evaluate(GEOM)
        chk(label + ': узлы и подписи внутри экрана', not gm['off'], gm['off'])
        chk(label + ': сфера в центре астролябия (смещение ≤2px), диаметр ≈33%% сцены', gm['sphere'][1] <= 2 and abs(gm['sphere'][0] - gm['stage'] * .33) <= 3, gm)  # stage = ширина сцены
        chk(label + ': узлы не касаются сферы; строка цели в экране; нет горизонтальной прокрутки', gm['overlap'] == 0 and gm['foot'] and gm['scrollW'], gm)
        lab = pg.evaluate("getComputedStyle(document.querySelector('#orbHud .orb-lab')).opacity")
        if touch:
            chk(label + ': на сенсорном экране подписи видны сразу', float(lab) == 1, lab)
        else:
            chk(label + ': на десктопе подписи скрыты до наведения', float(lab) == 0, lab)
            pg.hover('#orbHud .orb-node[data-k="2"]'); pg.wait_for_timeout(200)
            chk(label + ': наведение → подпись и «TARGET // SECTOR 03»', float(pg.evaluate("getComputedStyle(document.querySelectorAll('#orbHud .orb-lab')[2]).opacity")) == 1 and 'TARGET // SECTOR 03' in pg.evaluate("orbTarget.textContent"), pg.evaluate("orbTarget.textContent"))
            pg.mouse.move(5, 5); pg.wait_for_timeout(150)
            chk(label + ': уход курсора → «CORE // STANDBY»', pg.evaluate("orbTarget.textContent") == 'CORE // STANDBY')
        if label in ('desktop', 'mobile'):
            pg.screenshot(path=str(OUT / f'orbita-s2-{label}.png'))
        pg.context.close()
    # ── поведение (десктоп)
    pg = page(VPS[0][1], False)
    pg.evaluate("window.getTodayXp=()=>50;state.resourcePoints=60;startTimer(120)"); pg.wait_for_timeout(1600)
    arcs = pg.evaluate("['orbA1','orbA2','orbA3'].map(i=>document.getElementById(i).getAttribute('stroke-dasharray'))")
    chk('дуги: XP 50%% → 37.5, ресурс 60%% → 45, таймер идёт (0 < дуга ≤ 75)', arcs[0] == '37.50 100' and arcs[2] == '45.00 100' and 0 < float(arcs[1].split()[0]) <= 75, arcs)
    rd = pg.evaluate("orbReadout.textContent")
    chk('строка телеметрии показывает XP, фокус и ресурс', 'XP 050/100' in rd and 'РЕСУРС 060/100' in rd and 'ФОКУС 0' in rd, rd)
    bd = pg.evaluate("[...document.querySelectorAll('#orbHud .orb-b')].map(b=>b.hidden?'':b.textContent)")
    chk('бейдж «Ритм» показывает таймер, пустые бейджи скрыты (нулевой шум)', bd[1].count(':') == 1 and bd[4] == '', bd)
    rb = pg.evaluate("[...document.querySelectorAll('#orbRibbon .orb-tl')].map(e=>e.dataset.t+'='+e.lastChild.textContent)")
    chk('лента зеркалит HUD приложения (XP, ранг, серия, золото…)', any(x.startswith('gold=') and x != 'gold=—' for x in rb), rb)
    pg.click('#orbHud .orb-node[data-k="2"]')
    try: pg.wait_for_function("RSOrbita.mode()==='open'", timeout=10000)
    except Exception: pass
    pg.wait_for_timeout(600)
    st = pg.evaluate("({m:RSOrbita.mode(),sec:RSOrbita.sector().n,win:getComputedStyle(document.querySelector('.container')).position,dock:getComputedStyle(document.getElementById('orbDock')).display,home:getComputedStyle(document.getElementById('orbHome')).display})")
    chk('клик по узлу 03 → парящее окно сектора «Прогресс» с доком и кнопкой «◉ ОРБИТА»', st['m'] == 'open' and st['sec'] == 3 and st['win'] == 'fixed' and st['dock'] != 'none' and st['home'] != 'none', st)
    pg.screenshot(path=str(OUT / 'orbita-s2-open.png'))
    pg.click('#orbHome'); pg.wait_for_timeout(400)
    chk('«◉ ОРБИТА» возвращает к сфере', pg.evaluate("RSOrbita.mode()==='rest'&&getComputedStyle(document.querySelector('.container')).display==='none'"))
    pg.evaluate("setTimeout(()=>switchTab('shop'),0)"); pg.wait_for_timeout(300)
    chk('программный switchTab (команды, напоминания) выводит из режима покоя', pg.evaluate("RSOrbita.mode()==='open'"))
    pg.evaluate("RSOrbita.rest()")
    for k in range(1, 7):
        ok = pg.evaluate("n=>RSOrbita.open(n)", k); pg.wait_for_timeout(250)
        if k == 5: pg.evaluate("document.querySelectorAll('.rs-compass-ov,[id*=ompass]').forEach(e=>{try{e.remove()}catch(_){}})")
        pg.evaluate("RSOrbita.rest()")
        chk('сектор %d открывается без ошибок' % k, ok and not pg.errs, pg.errs[:2])
    pg.context.close()
    # ── изоляция
    for what, js in (('тема neon', "document.body.dataset.theme='neon'"), ('.recharge-active', "document.body.classList.add('recharge-active')"),
                     ('.zen-mode', "document.body.classList.add('zen-mode')"), ('RSOrbita.off()', "RSOrbita.off()")):
        pg = page(VPS[0][1], False); pg.evaluate(js); pg.wait_for_timeout(700)
        r = pg.evaluate("({hud:getComputedStyle(document.getElementById('orbHud')).display,c:getComputedStyle(document.querySelector('.container')).display,lc:getComputedStyle(document.getElementById('lcOrb')).left})")
        chk(what + ': HUD скрыт, приложение на месте, сфера не перехвачена', r['hud'] == 'none' and r['c'] != 'none' and r['lc'] != '720px' and not r['lc'].startswith('7'), r)
        pg.context.close()
    # ── уменьшение анимации
    pg = page(VPS[0][1], False, reduce=True)
    an = pg.evaluate("[...document.querySelectorAll('#orbHud .orb-ticks,#orbHud .orb-seg')].map(e=>getComputedStyle(e).animationName)")
    chk('prefers-reduced-motion: вращение колец отключено', an == ['none', 'none'], an)
    pg.context.close()
    if BASE:
        old = b.new_context(viewport=VPS[0][1]).new_page(); old.goto(BASE); old.wait_for_timeout(5500)
        a = [i for i in old.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb', 'orb')) and i not in ('rsMq', 'rsRemBan')]
        pg = page(VPS[0][1], False); pg.wait_for_timeout(3000)
        n = [i for i in pg.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb', 'orb')) and i not in ('rsMq', 'rsRemBan')]
        chk('все ID приложения на месте (новые только orb*/rsOrb*), %d шт.' % len(a), a == n, list(set(a) ^ set(n))[:6])
    b.close()
print('\nИтого: %d/%d' % (sum(res), len(res)))
sys.exit(0 if all(res) else 1)
