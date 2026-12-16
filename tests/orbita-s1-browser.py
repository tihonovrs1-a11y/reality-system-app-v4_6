#!/usr/bin/env python3
"""ОРБИТА, этап 1: фундамент. Запуск из корня пакета (по http, не file://):
   python3 -m http.server 8765 --bind 127.0.0.1 &   затем   python3 tests/orbita-s1-browser.py
   (необязательно) второй аргумент — URL исходной версии для сравнения набора ID.
Проверяет: токены и фон кокпита в базовом режиме, изоляцию от тем / recharge-active / zen-mode,
аварийный выключатель, перебивание слоя rs-glass, неизменность набора ID, отсутствие ошибок консоли."""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/index.html'
BASE = sys.argv[2] if len(sys.argv) > 2 else None
OUT = pathlib.Path(__file__).resolve().parent
res = []
def chk(name, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (('  [' + str(info)[:150] + ']') if info != '' else ''))
S = """(sel)=>{const e=document.querySelector(sel);if(!e)return null;const c=getComputedStyle(e);
 return {bg:c.backgroundColor,bd:c.borderTopColor,br:c.borderTopLeftRadius,ff:c.fontFamily,
 bf:c.backdropFilter||c.webkitBackdropFilter||'',fvn:c.fontVariantNumeric}}"""
NOTRANS = "(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important}';document.head.appendChild(s)})()"
def ids_of(pg):
    pg.wait_for_timeout(4500)   # «Живая сфера» достраивает часть ID с задержкой
    return [i for i in pg.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb','orb')) and i not in ('rsMq','rsRemBan')]

with sync_playwright() as p:
    b = p.chromium.launch()
    def page(vp, label, url=URL):
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if label == 'mobile' else 1, has_touch=(label == 'mobile'), is_mobile=(label == 'mobile'))
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
        pg.goto(url); pg.wait_for_timeout(2200); pg.evaluate(NOTRANS); pg.evaluate("window.RSOrbita&&RSOrbita.perf&&RSOrbita.perf('full')")
        return pg
    def clean(pg):   # на всякий случай: проверяем именно базовый режим
        pg.evaluate("document.body.removeAttribute('data-theme');document.body.classList.remove('recharge-active','zen-mode')"); pg.wait_for_timeout(250)
    for label, vp in (('desktop', {'width': 1440, 'height': 900}), ('mobile', {'width': 390, 'height': 844})):
        print('---', label)
        pg = page(vp, label)
        chk(label + ': нет ошибок страницы', not pg.errs, pg.errs[:3])
        chk(label + ': RSOrbita включён', pg.evaluate('window.RSOrbita&&RSOrbita.isOn()'))
        clean(pg)
        bs = pg.evaluate(S, 'body')
        chk(label + ': фон body = #030508', bs['bg'] == 'rgb(3, 5, 8)', bs['bg'])
        chk(label + ': tabular-nums на body', 'tabular-nums' in bs['fvn'], bs['fvn'])
        pb = pg.evaluate("(()=>{const c=getComputedStyle(document.body,'::before');return [c.position,c.zIndex,c.pointerEvents]})()")
        chk(label + ': кольца: fixed / z=-1 / pointer-events:none', pb == ['fixed', '-1', 'none'], pb)
        tv = pg.evaluate("(()=>{const s=getComputedStyle(document.body);return [s.getPropertyValue('--accent-cyan').trim(),s.getPropertyValue('--bg-main').trim()]})()")
        chk(label + ': старые переменные перепривязаны', tv == ['#38bdf8', '#030508'], tv)
        glass = pg.evaluate("document.body.classList.contains('rs-glass')")
        card = pg.evaluate(S, '.card')
        chk(label + ': карточка: радиус 18px, нить, стекло (rs-glass=%s перебит)' % glass, card['br'] == '18px' and card['bg'].startswith('rgba(10, 14, 22') and card['bd'].startswith('rgba(255, 255, 255'), card)
        chk(label + ': карточка без собственного blur', card['bf'] in ('none', '') or not pg.evaluate("document.documentElement.classList.contains('rs-wk')") and card['bf'] == 'none', card['bf'])
        tb = pg.evaluate(S, '.topbar')
        chk(label + ': шапка: blur+saturate, радиус', 'blur' in tb['bf'] and 'saturate' in tb['bf'] and tb['br'] in ('18px', '14px'), [tb['bf'], tb['br']])
        btn = pg.evaluate(S, 'button.btn[onclick*="exportBackup"]')
        chk(label + ': обычная кнопка: полупрозрачная, радиус 10px', btn and btn['br'] == '10px' and btn['bg'].startswith('rgba(255, 255, 255'), btn)
        mono = pg.evaluate(S, '#xpCurrent')
        chk(label + ': телеметрия #xpCurrent — моноширинный', mono and 'monospace' in mono['ff'], mono and mono['ff'][:50])
        nt = pg.evaluate(S, '.nav-tab.active')
        chk(label + ': активная вкладка: циановая нить', nt and nt['bd'].startswith('rgba(56, 189, 248'), nt)
        pg.screenshot(path=str(OUT / f'orbita-s1-{label}-quest.png'))   # как есть: утренний квест перекрывает экран
        pg.add_style_tag(content='#rsMq,.rsp-ov,#rsRemBan{display:none!important}')   # только для скриншота: показать сам интерфейс
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(OUT / f'orbita-s1-{label}.png'))
        json.dump(ids_of(pg), open(OUT / f'.ids-{label}.json', 'w'))
        pg.context.close()
        # изоляция: каждый сценарий на чистой странице (приложение само реагирует на смену темы)
        for what, js in (('тема neon', "document.body.dataset.theme='neon'"),
                         ('.recharge-active', "document.body.classList.add('recharge-active')"),
                         ('.zen-mode', "document.body.classList.add('zen-mode')")):
            pg = page(vp, label); pg.evaluate(js); pg.wait_for_timeout(800)
            bz = pg.evaluate(S, 'body'); pz = pg.evaluate("getComputedStyle(document.body,'::before').content"); cz = pg.evaluate(S, '.card')
            chk(label + ': ' + what + ' — кокпит не действует', bz['bg'] != 'rgb(3, 5, 8)' and pz in ('none', 'normal') and not (cz and cz['bg'].startswith('rgba(10, 14, 22')), [bz['bg'], pz, cz and cz['bg']])
            pg.context.close()
        # выключатель
        pg = page(vp, label); clean(pg); pg.evaluate('RSOrbita.off()'); pg.wait_for_timeout(300)
        bo = pg.evaluate(S, 'body'); co = pg.evaluate(S, '.card')
        chk(label + ': RSOrbita.off() возвращает прежний вид', bo['bg'] == 'rgb(7, 9, 14)' and co['br'] != '18px', [bo['bg'], co['br']])
        pg.reload(); pg.wait_for_timeout(1200)
        chk(label + ': выключатель переживает перезагрузку', pg.evaluate("document.documentElement.classList.contains('orb-off')"))
        pg.evaluate('RSOrbita.on()'); clean(pg); pg.evaluate(NOTRANS); pg.wait_for_timeout(200)
        chk(label + ': RSOrbita.on() включает снова', pg.evaluate("RSOrbita.isOn()") and pg.evaluate(S, 'body')['bg'] == 'rgb(3, 5, 8)')
        pg.context.close()
    if BASE:
        for label, vp in (('desktop', {'width': 1440, 'height': 900}), ('mobile', {'width': 390, 'height': 844})):
            old = page(vp, label, BASE); a = ids_of(old); old.context.close()
            new = json.load(open(OUT / f'.ids-{label}.json'))
            chk(label + ': набор ID не изменился (%d шт.)' % len(a), a == new, [x for x in set(a) ^ set(new)][:6])
    b.close()
print('\nИтого: %d/%d' % (sum(res), len(res)))
sys.exit(0 if all(res) else 1)
