#!/usr/bin/env python3
"""ОРБИТА, этап 4: парящие окна секторов и док-переключатель.
Запуск: python3 -m http.server 8765 --bind 127.0.0.1 &  затем  python3 tests/orbita-s4-browser.py [URL] [URL исходной версии]"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/index.html'
BASE = sys.argv[2] if len(sys.argv) > 2 else None
OUT = pathlib.Path(__file__).resolve().parent
res = []
def chk(name, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (('  [' + str(info)[:200] + ']') if info != '' else ''))
NOTRANS = "(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important}#rsMq,.rsp-ov,#rsRemBan{display:none!important}';document.head.appendChild(s)})()"
def until(pg, js, arg=None, t=10000):
    try: pg.wait_for_function(js, arg=arg, timeout=t); return True
    except Exception: return False
SLOTS = {1: {'block_campaign', 'card_quests', 'block_quick', 'notes_board', 'widget_dart', 'widget_fx', 'rsSweetCard'},
         2: {'block_rank', 'block_timer', 'wsCard', 'rsResCard', 'hunter_recharge', 'rsTabCard'},
         3: {'hunter_profile', 'hunter_xp', 'hunter_currency', 'hunter_perks', 'hunter_attrs', 'card_buffs'}, 5: set(), 6: {'rsFxCard'}}
VIS = "()=>[...document.querySelectorAll('#rlBoard .rl-slot')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.dataset.k)"
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
    def page(vp={'width': 1440, 'height': 900}, touch=False, reduce=False, url=URL):
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch, reduced_motion='reduce' if reduce else 'no-preference')
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
        pg.goto(url); pg.wait_for_timeout(2800); pg.evaluate(NOTRANS); pg.evaluate("window.RSOrbita&&RSOrbita.perf&&RSOrbita.perf('full')")
        pg.evaluate("window.rsMQ&&rsMQ.setCfg&&rsMQ.setCfg({on:false})"); pg.wait_for_timeout(700)  # утренний квест делает .container inert, пока не пройден
        pg.evaluate("window.RSOrbita&&RSOrbita.motion&&RSOrbita.motion(false)"); return pg
    pg = page()
    print('--- окно и док (десктоп)')
    pg.evaluate("RSOrbita.open(1)")
    until(pg, "RSOrbita.mode()==='open'"); until(pg, "document.querySelector('.container').getAnimations().length===0"); pg.wait_for_timeout(300)
    w = pg.evaluate("""()=>{const c=document.querySelector('.container'),s=getComputedStyle(c),r=c.getBoundingClientRect();return {pos:s.position,z:s.zIndex,w:Math.round(r.width),mx:s.maxWidth,left:Math.round(r.left),br:s.borderTopLeftRadius,bf:s.backdropFilter||s.webkitBackdropFilter,ov:s.overflowY,top:Math.round(r.top),bot:Math.round(innerHeight-r.bottom)}}""")
    chk('окно: fixed, по центру, ширина 1180px, радиус 26px, z-index 8, прокрутка внутри', w['pos'] == 'fixed' and w['z'] == '8' and w['w'] == 1180 and abs(w['left'] - (1440 - 1180) / 2) <= 1 and w['br'] == '26px' and w['ov'] == 'auto', w)
    chk('окно: стекло с blur 22–28px и saturate 165–175%', 'blur(24px)' in w['bf'] and 'saturate(1.7)' in w['bf'].replace(' ', '').replace('saturate(170%)', 'saturate(1.7)'), w['bf'])
    d = pg.evaluate("""()=>({btn:document.querySelectorAll('#orbDock .orb-dk').length,home:document.getElementById('orbHome').textContent.trim(),tl:[...document.querySelectorAll('#orbDtl b')].map(e=>e.textContent),pos:getComputedStyle(document.getElementById('orbDock')).position,on:[...document.querySelectorAll('#orbDock .orb-dk.on em')].map(e=>e.textContent)})""")
    chk('док: «◉ ОРБИТА», 6 секторов (01 активен), живая телеметрия, липкий', d['btn'] == 6 and d['home'] == '◉ ОРБИТА' and d['on'] == ['01'] and len(d['tl']) == 3 and all(d['tl']) and d['pos'] == 'sticky', d)
    old = pg.evaluate("['.nav-tabs','#rlQuick','#hud'].map(s=>getComputedStyle(document.querySelector(s)).display)")
    chk('старые вкладки, быстрая панель и шапка HUD скрыты (кнопки остались в DOM)', old == ['none'] * 3 and pg.evaluate("!!document.getElementById('zenBtn')&&!!document.getElementById('rsCompassBtn')"), old)
    bg = pg.evaluate("""()=>({orbOp:getComputedStyle(document.querySelector('#orbHud .orb-main')).opacity,paused:getComputedStyle(document.querySelector('#orbHud .orb-ticks')).animationPlayState,sphereZ:getComputedStyle(document.getElementById('lcOrb')).zIndex,sphereOp:getComputedStyle(document.getElementById('lcOrb')).opacity,pe:getComputedStyle(document.getElementById('lcOrb')).pointerEvents,nodePe:getComputedStyle(document.querySelector('#orbHud .orb-node')).pointerEvents,ribbon:getComputedStyle(document.getElementById('orbRibbon')).display})""")
    chk('за окном приглушённо светится астролябий: .3, кольца на паузе, сфера под стеклом, узлы неактивны', bg['orbOp'] == '0.3' and bg['paused'] == 'paused' and bg['sphereZ'] == '7' and float(bg['sphereOp']) < .5 and bg['pe'] == 'none' and bg['nodePe'] == 'none' and bg['ribbon'] == 'none', bg)
    pg.screenshot(path=str(OUT / 'orbita-s4-desktop.png'))
    print('--- переключение секторов в доке (без возврата к сфере)')
    for n, view in ((4, 'shop'), (1, 'missions')):
        pg.click(f'#orbDock .orb-dk[data-n="{n}"]')
        ok = until(pg, "([n,v])=>RSOrbita.mode()==='open'&&RSOrbita.sector().n===n&&document.getElementById('view-'+v).classList.contains('active')", [n, view])
        chk('док: сектор %d → вкладка «%s», окно остаётся' % (n, view), ok)
    pg.click('#orbDock .orb-dk[data-n="3"]'); until(pg, "RSOrbita.sector().n===3")
    sb = pg.evaluate("[...document.querySelectorAll('#orbSub .orb-sb')].map(e=>e.textContent)")
    chk('сектор 03: под-вкладки ОХОТНИК / СЕЗОН 90 / НАВЫКИ / ХРОНИКА / АНАЛИТИКА', sb == ['ОХОТНИК', 'СЕЗОН 90', 'НАВЫКИ', 'ХРОНИКА', 'АНАЛИТИКА'], sb)
    for lab, view in (('СЕЗОН 90', 'season90'), ('НАВЫКИ', 'skills'), ('ХРОНИКА', 'chronicle'), ('АНАЛИТИКА', 'insights'), ('ОХОТНИК', 'missions')):
        pg.click(f'#orbSub .orb-sb:text-is("{lab}")')
        chk('под-вкладка %s → «%s»' % (lab, view), until(pg, "v=>document.getElementById('view-'+v).classList.contains('active')", view))
    pg.click('#orbDock .orb-dk[data-n="6"]'); until(pg, "RSOrbita.sector().n===6")
    chk('сектор 06: ВСЕЛЕННЫЕ (галерея) и УТИЛИТЫ', pg.evaluate("[...document.querySelectorAll('#orbSub .orb-sb')].map(e=>e.textContent).join()==='ВСЕЛЕННЫЕ,УТИЛИТЫ'&&document.getElementById('view-multiverse').classList.contains('active')"))
    print('--- состав секторов: ни один блок не потерян и не продублирован')
    pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(500)
    pg.evaluate("delete document.body.dataset.orbS"); pg.wait_for_timeout(200)
    base_vis = set(pg.evaluate(VIS)); pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(300)
    seen = {}
    for n, sub in ((1, None), (2, None), (3, 'hunter'), (5, None), (6, 'utils')):
        pg.evaluate("([n,s])=>RSOrbita.open(n,s)", [n, sub]); pg.wait_for_timeout(500)
        v = set(pg.evaluate(VIS)); seen[n] = v
        exp = SLOTS[n] & base_vis if n != 1 else (base_vis - set().union(*[SLOTS[k] for k in (2, 3, 6)]))
        chk('сектор %d: блоки доски = %s' % (n, sorted(exp)), v == exp, sorted(v ^ exp))
    allv = [k for s in seen.values() for k in s]
    chk('каждый видимый блок доски показан ровно в одном секторе (всего %d)' % len(base_vis), sorted(allv) == sorted(base_vis), sorted(set(allv) ^ base_vis))
    print('--- кнопки действий и шлюзы')
    ab = lambda: pg.evaluate("[...document.querySelectorAll('.topbar-actions>*')].filter(e=>getComputedStyle(e).display!=='none'&&e.tagName==='BUTTON').map(e=>(e.getAttribute('onclick')||'').slice(0,26))")
    for n, sub, expect in ((1, None, ['toggleFocus']), (2, None, ['toggleRechargeMode', 'finishDay']), (4, None, ['openChest']), (6, 'utils', ['exportBackup', 'document.getElementById'])):
        pg.evaluate("([n,s])=>RSOrbita.open(n,s)", [n, sub]); pg.wait_for_timeout(400)
        got = ab(); chk('сектор %d: в окне только свои кнопки %s' % (n, expect), len(got) == len(expect) and all(any(e in g for g in got) for e in expect), got)
    for n, sub in ((3, 'hunter'), (5, None), (6, 'worlds')):
        pg.evaluate("([n,s])=>RSOrbita.open(n,s)", [n, sub]); pg.wait_for_timeout(300)
        chk('сектор %d%s: шапка с кнопками скрыта' % (n, ' ' + sub if sub else ''), pg.evaluate("getComputedStyle(document.querySelector('.topbar')).display==='none'"))
    pg.evaluate("RSOrbita.open(5)"); pg.wait_for_timeout(500)
    g5 = pg.evaluate("[...document.querySelectorAll('#orbGate .orb-tile')].map(e=>e.querySelector('.t').textContent+'|'+(e.querySelector('small')?1:0))")
    chk('сектор 05: плитки «Компас жизни», «Путь», «Нейро» с описаниями из подсказок приложения', g5 == ['Компас жизни|1', 'Путь|1', 'Нейро|1'], g5)
    pg.evaluate("window.__c=[];window.openCompass=function(){window.__c.push('c')};window.openNeuro=function(){window.__c.push('n')}")
    pg.click('#orbGate .orb-tile:has-text("Компас жизни")'); pg.click('#orbGate .orb-tile:has-text("Нейро")')
    lg = pg.evaluate("window.__c.join()")   # у самого приложения «Компас» тоже дёргает openNeuro (проверено на исходной v9938), поэтому проверяем вхождение и порядок
    chk('плитки вызывают существующие openCompass() / openNeuro()', 'c' in lg.split(',') and lg.endswith('n'), lg)
    pg.evaluate("RSOrbita.open(6,'utils')"); pg.wait_for_timeout(500)
    g6 = pg.evaluate("[...document.querySelectorAll('#orbGate .orb-tile .t')].map(e=>e.textContent)")
    chk('сектор 06 · утилиты: профиль … установить, звук, голосовой ввод, ИИ-помощник, живые узлы, лёгкая графика', g6 == ['Профиль', 'Настройки', 'Экран', 'Синхронизация', 'Напоминания', 'Команды', 'Список', 'Только миссии', 'Установить', 'Звук', 'Голосовой ввод', 'ИИ-помощник', 'Живые узлы', 'Лёгкая графика'], g6)
    pg.evaluate("window.__o=0;window.openCmd=function(){window.__o++};document.getElementById('rsOpen').addEventListener('click',e=>{window.__o+=10;e.stopImmediatePropagation()},true)")
    pg.click('#orbGate .orb-tile:has-text("Команды")'); pg.click('#orbGate .orb-tile:has-text("Настройки")')
    chk('плитки «Команды» и «Настройки» нажимают прежние кнопки', pg.evaluate("window.__o")==11, pg.evaluate("window.__o"))
    print('--- согласование с приложением')
    pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(300)
    pg.evaluate("switchTab('insights')"); pg.wait_for_timeout(400)
    chk('switchTab() «снаружи» синхронизирует сектор: Аналитика → 03 · АНАЛИТИКА', pg.evaluate("JSON.stringify(RSOrbita.sector())")=='{"n":3,"sub":"ins"}' and pg.evaluate("document.querySelector('#orbSub .orb-sb.on').textContent")=='АНАЛИТИКА', pg.evaluate("JSON.stringify(RSOrbita.sector())"))
    pg.evaluate("switchTab('shop')"); pg.wait_for_timeout(300)
    chk('switchTab(shop) → сектор 04', pg.evaluate("RSOrbita.sector().n")==4)
    pg.click('#orbHome'); pg.wait_for_timeout(500)
    chk('«◉ ОРБИТА» возвращает к сфере, состояние сектора очищено', pg.evaluate("RSOrbita.mode()==='rest'&&!document.body.dataset.orbS&&getComputedStyle(document.querySelector('.container')).display==='none'"))
    chk('нет ошибок страницы', not pg.errs, pg.errs[:3])
    pg.context.close()
    print('--- изоляция и доступность')
    for what, js in (('тема neon', "document.body.dataset.theme='neon'"), ('.zen-mode', "document.body.classList.add('zen-mode')"), ('RSOrbita.off()', "RSOrbita.off()")):
        pg = page(); pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(500); pg.evaluate(js); pg.wait_for_timeout(700)
        r = pg.evaluate("({pos:getComputedStyle(document.querySelector('.container')).position,dock:getComputedStyle(document.getElementById('orbDock')).display,tabs:getComputedStyle(document.querySelector('.nav-tabs')).display})")
        chk(what + ': окно не применяется, дока нет, старые вкладки на месте', r['pos'] != 'fixed' and r['dock'] == 'none' and r['tabs'] != 'none', r)
        pg.context.close()
    pg = page(reduce=True); pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(500)
    chk('prefers-reduced-motion: открытие окна без анимации', pg.evaluate("getComputedStyle(document.querySelector('.container')).animationName")=='none')
    pg.context.close()
    print('--- телефон 390×844')
    pg = page({'width': 390, 'height': 844}, True); pg.evaluate("RSOrbita.open(3)"); pg.wait_for_timeout(900)
    m = pg.evaluate("""()=>{const c=document.querySelector('.container'),r=c.getBoundingClientRect(),n=document.querySelector('#orbDock .orb-dn'),h=document.getElementById('orbHome').getBoundingClientRect();return {w:Math.round(r.width),left:Math.round(r.left),br:getComputedStyle(c).borderTopLeftRadius,overflowX:c.scrollWidth>c.clientWidth+1,navFits:n.scrollWidth<=n.clientWidth+1,homeW:Math.round(h.width),docW:document.documentElement.scrollWidth}}""")
    chk('телефон: окно на всю ширину, радиус 22px, все 6 секторов в доке видны, кнопка-иконка, без горизонтальной прокрутки', m['w'] == 390 and m['left'] == 0 and m['br'].startswith('22px') and not m['overflowX'] and m['navFits'] and m['homeW'] <= 48 and m['docW'] <= 391, m)
    pg.evaluate("RSOrbita.open(5)"); pg.wait_for_timeout(600)
    chk('телефон: плитки сектора 05 в один столбец', pg.evaluate("new Set([...document.querySelectorAll('#orbGate .orb-tile')].map(e=>Math.round(e.getBoundingClientRect().left))).size")==1)
    pg.screenshot(path=str(OUT / 'orbita-s4-mobile.png'))
    chk('телефон: нет ошибок страницы', not pg.errs, pg.errs[:3])
    pg.context.close()
    if BASE:
        old = b.new_context(viewport={'width': 1440, 'height': 900}).new_page(); old.goto(BASE); old.wait_for_timeout(6000)
        a = [i for i in old.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb', 'orb')) and i not in ('rsMq', 'rsRemBan')]
        pg = page(); pg.wait_for_timeout(3500)
        n = [i for i in pg.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb', 'orb')) and i not in ('rsMq', 'rsRemBan')]
        chk('все ID приложения на месте (новые только orb*/rsOrb*), %d шт.' % len(a), a == n, list(set(a) ^ set(n))[:6])
    b.close()
print('\nИтого: %d/%d' % (sum(res), len(res)))
sys.exit(0 if all(res) else 1)
