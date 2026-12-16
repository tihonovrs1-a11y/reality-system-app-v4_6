#!/usr/bin/env python3
"""ОРБИТА, этап 6: оверлеи и спецэкраны (единое парящее стекло), инструменты вместо плавающих кнопок.
Запуск: python3 -m http.server 8765 --bind 127.0.0.1 &  затем  python3 tests/orbita-s6-browser.py [URL] [URL исходной версии]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/index.html'
BASE = sys.argv[2] if len(sys.argv) > 2 else None
OUT = pathlib.Path(__file__).resolve().parent
res = []
def chk(name, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (('  [' + str(info)[:200] + ']') if info != '' else ''))
NOTRANS = "(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important;animation-duration:0s!important}#rsRemBan{display:none!important}';document.head.appendChild(s)})()"
def until(pg, js, arg=None, t=10000):
    try: pg.wait_for_function(js, arg=arg, timeout=t); return True
    except Exception: return False
SURF = """(sel)=>{const e=document.querySelector(sel);if(!e)return null;const c=getComputedStyle(e);return {bd:c.borderTopColor,br:c.borderTopLeftRadius,bf:(c.backdropFilter||c.webkitBackdropFilter||''),bg:c.backgroundColor,col:c.color,sh:c.boxShadow.includes('inset')}}"""
OVERLAYS = [  # (название, открытие, селектор панели, закрытие)
 ('настройки', "document.getElementById('rsOpen').click()", '#rsm .rsb', "document.getElementById('rsm').classList.remove('open')"),
 ('конструктор экрана', "RSLayout.open()", '#rlPanel .rlp', "document.getElementById('rlPanel').classList.remove('open')"),
 ('напоминания', "openRem()", '#rsRem .rbox', "document.getElementById('rsRem').classList.remove('open')"),
 ('синхронизация', "openSync()", '#syncModal .modal', "closeModal&&document.getElementById('syncModal').classList.remove('open')"),
 ('редактор дартборда', "document.querySelector('.dg-card .wg-btn').click()", '.wg-modal', "document.querySelectorAll('.wg-back').forEach(e=>e.remove())"),
 ('профиль', "[...document.querySelectorAll('.nav-tab')].find(e=>/Профиль/.test(e.textContent)).click()", '.rsp-box', "document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())"),
 ('модальное окно', "openModal('T','x')", '#modalBackdrop .modal', "closeModal()"),
]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
    def page(vp={'width': 1440, 'height': 900}, touch=False, quest=False, url=URL):
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
        pg.goto(url); pg.wait_for_timeout(2800); pg.evaluate(NOTRANS); pg.evaluate("window.RSOrbita&&RSOrbita.perf&&RSOrbita.perf('full')")
        pg.evaluate("document.querySelectorAll('.rsp-ov').forEach(e=>e.remove())")   # приветствие нового устройства закрывает всё
        if not quest:
            pg.evaluate("window.rsMQ&&rsMQ.setCfg&&rsMQ.setCfg({on:false})"); pg.wait_for_timeout(600)
        pg.evaluate("window.RSOrbita&&RSOrbita.motion&&RSOrbita.motion(false)"); return pg
    pg = page()
    print('--- плавающие кнопки → инструменты в ленте и доке')
    fl = pg.evaluate("['.snd','#aiFab'].map(s=>getComputedStyle(document.querySelector(s)).display)")
    chk('плавающие «⚙️ ⌘ звук», микрофон и ИИ скрыты (сами кнопки остаются в DOM)', fl == ['none', 'none'] and pg.evaluate("!!document.getElementById('sndBtn')&&!!document.getElementById('aiFabMic')&&!!document.getElementById('aiFabBtn')"), fl)
    tb = pg.evaluate("[...document.querySelectorAll('#orbRibbon .orb-tb')].map(e=>e.dataset.src)")
    chk('лента (режим покоя): звук, голос, ИИ', tb == ['sndBtn', 'aiFabMic', 'aiFabBtn'], tb)
    pg.evaluate("window.__s=[];['aiFabMic','aiFabBtn'].forEach(i=>document.getElementById(i).addEventListener('click',()=>window.__s.push(i),true))")
    pg.click('#orbRibbon .orb-tb[data-src="aiFabBtn"]'); pg.click('#orbRibbon .orb-tb[data-src="aiFabMic"]')
    chk('кнопки ленты нажимают прежние кнопки ИИ и микрофона', pg.evaluate("window.__s.join()") == 'aiFabBtn,aiFabMic', pg.evaluate("window.__s.join()"))
    pg.evaluate("document.getElementById('aiPanel').classList.remove('open')")
    s0 = pg.evaluate("state.sfx.on"); pg.click('#orbRibbon .orb-tb[data-src="sndBtn"]'); pg.wait_for_timeout(1300)
    s1 = pg.evaluate("state.sfx.on"); pr = pg.evaluate("document.querySelector('#orbRibbon .orb-tb[data-src=sndBtn]').getAttribute('aria-pressed')")
    chk('кнопка звука переключает глобальный выключатель, состояние отражается (aria-pressed)', s0 != s1 and pr == str(bool(s1)).lower(), [s0, s1, pr])
    pg.evaluate("RSOrbita.open(2)"); pg.wait_for_timeout(500)
    chk('док (окно сектора): те же три кнопки', pg.evaluate("[...document.querySelectorAll('#orbDock .orb-tb')].map(e=>e.dataset.src).join()") == 'sndBtn,aiFabMic,aiFabBtn')
    pg.evaluate("RSOrbita.open(6,'utils')"); pg.wait_for_timeout(500)
    chk('утилиты 06: плитки «Звук», «Голосовой ввод», «ИИ-помощник» (для телефона)', pg.evaluate("[...document.querySelectorAll('#orbGate .orb-tile .t')].map(e=>e.textContent).slice(-5,-2).join()") == 'Звук,Голосовой ввод,ИИ-помощник')
    pg.evaluate("RSOrbita.rest()")
    print('--- панели оверлеев: стекло, нить, радиус 26px, blur')
    for nm, op, sel, cl in OVERLAYS:
        pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(300)
        pg.evaluate(op); pg.wait_for_timeout(700)
        s = pg.evaluate(SURF, sel)
        ok = s and s['bd'].startswith('rgba(255, 255, 255') and s['br'] == '26px' and 'blur' in s['bf'] and s['sh']
        chk('%s: нить, радиус 26px, blur, спекулярная кромка' % nm, ok, s)
        pg.evaluate(cl); pg.wait_for_timeout(250)
    pg.evaluate("document.querySelectorAll('.wg-back').forEach(e=>e.remove())")
    pg.evaluate("RSOrbita.open(1)"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('.dg-card .wg-btn').click()"); pg.wait_for_timeout(500)
    w = pg.evaluate("(()=>{const m=getComputedStyle(document.querySelector('.wg-modal')),bk=getComputedStyle(document.querySelector('.wg-back'));const h=document.querySelector('.wg-modal h3');return {bg:m.backgroundColor,img:m.backgroundImage,h3:getComputedStyle(h).color,back:bk.backgroundColor}})()")
    chk('редактор дартборда: тёмное стекло вместо белого с красным, заголовок циан, тёмная подложка', w['img'] == 'none' and w['bg'].startswith('rgba(10, 14, 22') and w['h3'] == 'rgb(56, 189, 248)' and w['back'].startswith('rgba(3, 5, 8'), w)
    pg.evaluate("document.querySelectorAll('.wg-back').forEach(e=>e.remove())")
    pg.evaluate("RSOrbita.rest()")
    chk('нет ошибок страницы', not pg.errs, pg.errs[:3])
    pg.context.close()
    print('--- утренний квест')
    pg = page(quest=True)
    pg.add_style_tag(content='.rsp-ov{display:none!important}')
    pg.evaluate("rsMQ.setCfg({on:true,hour:0})")   # квест показывается только после заданного часа; в тесте делаем его «наступившим» в любое время суток
    until(pg, "!!document.querySelector('.mq-box')")
    q = pg.evaluate("""()=>{const bx=document.querySelector('.mq-box'),bt=document.querySelector('.mq-btn');if(!bx||!bt)return null;const a=getComputedStyle(bx),c=getComputedStyle(bt);return {br:a.borderTopLeftRadius,bd:a.borderTopColor,btn:c.backgroundColor,btnBd:c.borderTopColor}}""")
    chk('квест: карточка в стиле кокпита (26px, нить), главная кнопка — стекло с циановой нитью', q and q['br'] == '26px' and q['bd'].startswith('rgba(255, 255, 255') and q['btn'].startswith('rgba(56, 189, 248') and q['btnBd'].startswith('rgba(56, 189, 248'), q)
    pg.screenshot(path=str(OUT / 'orbita-s6-quest.png'))
    pg.context.close()
    print('--- телефон 390×844')
    pg = page({'width': 390, 'height': 844}, True)
    pg.evaluate("document.getElementById('rsOpen').click()"); pg.wait_for_timeout(700)
    m = pg.evaluate("(()=>{const e=document.querySelector('#rsm .rsb'),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {w:Math.round(r.width),br:c.borderTopLeftRadius+'/'+c.borderBottomLeftRadius,bot:Math.round(innerHeight-r.bottom)}})()")
    chk('телефон: настройки — нижний лист на всю ширину, скругление сверху 22px', m['w'] == 390 and m['br'] == '22px/0px' and m['bot'] <= 1, m)
    pg.screenshot(path=str(OUT / 'orbita-s6-mobile.png'))
    pg.evaluate("document.getElementById('rsm').classList.remove('open')")
    pg.evaluate("RSOrbita.rest()"); pg.wait_for_timeout(300)
    chk('телефон: лента — звук, голос, ИИ в одну строку, без переполнения', pg.evaluate("(r=>r.scrollWidth<=r.clientWidth+1&&document.querySelectorAll('#orbRibbon .orb-tb').length===3&&document.documentElement.scrollWidth<=391)(document.getElementById('orbRibbon'))"))
    chk('телефон: нет ошибок страницы', not pg.errs, pg.errs[:3])
    pg.context.close()
    print('--- изоляция')
    pg = page(); pg.evaluate("document.body.dataset.theme='neon'"); pg.wait_for_timeout(800)
    pg.evaluate("document.getElementById('rsOpen').click()"); pg.wait_for_timeout(500)
    r = pg.evaluate("({snd:getComputedStyle(document.querySelector('.snd')).display,ai:getComputedStyle(document.getElementById('aiFab')).display,rsb:getComputedStyle(document.querySelector('.rsb')).borderTopLeftRadius,bd:getComputedStyle(document.querySelector('.rsb')).borderTopColor})")
    chk('тема neon: плавающие кнопки на месте, оверлеи не перекрашены', r['snd'] != 'none' and r['ai'] != 'none' and r['rsb'] == '18px' and not r['bd'].startswith('rgba(255, 255, 255'), r)
    pg.context.close()
    pg = page(); pg.evaluate("RSOrbita.off()"); pg.wait_for_timeout(500)
    chk('RSOrbita.off(): плавающие кнопки возвращаются', pg.evaluate("getComputedStyle(document.querySelector('.snd')).display!=='none'&&getComputedStyle(document.getElementById('aiFab')).display!=='none'"))
    pg.context.close()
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
