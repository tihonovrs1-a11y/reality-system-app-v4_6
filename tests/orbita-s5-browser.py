#!/usr/bin/env python3
"""ОРБИТА, этап 5: рабочие модули внутри окон (единая «кожа», виджеты, кладка блоков).
Запуск: python3 -m http.server 8765 --bind 127.0.0.1 &  затем  python3 tests/orbita-s5-browser.py [URL] [URL исходной версии]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/index.html'
BASE = sys.argv[2] if len(sys.argv) > 2 else None
OUT = pathlib.Path(__file__).resolve().parent
res = []
def chk(name, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (('  [' + str(info)[:200] + ']') if info != '' else ''))
NOTRANS = "(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{transition:none!important;animation-duration:0s!important}#rsMq,.rsp-ov,#rsRemBan{display:none!important}';document.head.appendChild(s)})()"
def until(pg, js, arg=None, t=10000):
    try: pg.wait_for_function(js, arg=arg, timeout=t); return True
    except Exception: return False
AUDIT = """()=>{const out=[],w=document.querySelector('.container');
 const P=s=>{const m=s.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(',').map(parseFloat);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
 const L=c=>(0.2126*c.r+0.7152*c.g+0.0722*c.b)/255;
 w.querySelectorAll('*').forEach(e=>{const r=e.getBoundingClientRect();if(r.width<120||r.height<40)return;const c=getComputedStyle(e);if(c.display==='none'||c.visibility==='hidden')return;
  if(e.closest('.dg-stage,.fx-view,.reward-photo-box,.mv-grid,[class*=universe],[class*=mv-],.season-map,[class*=day-cell],.map-grid'))return;
  const bg=P(c.backgroundColor),bd=P(c.borderTopColor),bw=parseFloat(c.borderTopWidth),cls=(typeof e.className==='string'?e.className.trim().split(/\\s+/).slice(0,2).join('.'):'');
  if(bg&&bg.a>.4&&L(bg)>.55)out.push('LIGHT '+e.tagName+'.'+cls);
  if(bw>0&&bd&&bd.a>.2&&!(Math.abs(bd.r-bd.g)<14&&Math.abs(bd.g-bd.b)<14)&&!/^(btn|wg-btn|nav-tab|orb|chip|filter|mv-)/.test(cls))out.push('COLORBORDER '+e.tagName+'.'+cls+' '+c.borderTopColor)});
 return out}"""
SECT = [(1, None, 'миссии'), (2, None, 'ритм'), (3, 'hunter', 'охотник'), (3, 'season', 'сезон 90'), (3, 'skills', 'навыки'), (3, 'chron', 'хроника'), (3, 'ins', 'аналитика'), (4, None, 'лавка'), (6, 'utils', 'утилиты')]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader'])
    def page(vp={'width': 1440, 'height': 900}, touch=False, url=URL):
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page(); pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
        pg.goto(url); pg.wait_for_timeout(2800); pg.evaluate(NOTRANS); pg.evaluate("window.RSOrbita&&RSOrbita.perf&&RSOrbita.perf('full')")
        pg.evaluate("window.rsMQ&&rsMQ.setCfg&&rsMQ.setCfg({on:false})"); pg.wait_for_timeout(600)
        pg.evaluate("window.RSOrbita&&RSOrbita.motion&&RSOrbita.motion(false)"); return pg
    def go(pg, n, sub=None):
        pg.evaluate("([n,s])=>RSOrbita.open(n,s)", [n, sub]); pg.wait_for_timeout(900)
    pg = page()
    print('--- единая палитра: ни светлых заливок, ни цветных рамок')
    for n, sub, nm in SECT:
        go(pg, n, sub); a = pg.evaluate(AUDIT)
        chk('сектор %d · %s: без светлых заливок и цветных рамок' % (n, nm), not a, a[:4])
    print('--- окно не распирается и не рвётся')
    for n, sub, nm in SECT:
        go(pg, n, sub)
        chk('сектор %d · %s: нет горизонтальной прокрутки окна' % (n, nm), pg.evaluate("(w=>w.scrollWidth<=w.clientWidth+1)(document.querySelector('.container'))"))
    print('--- кладка блоков (без дыр)')
    GAP = """()=>{const s=[...document.querySelectorAll('#rlBoard .rl-slot')].filter(e=>getComputedStyle(e).display!=='none').map(e=>{const r=e.getBoundingClientRect();return {l:Math.round(r.left/10),t:r.top,b:r.bottom,k:e.dataset.k}});
      const cols={};s.forEach(x=>(cols[x.l]=cols[x.l]||[]).push(x));let worst=0;Object.values(cols).forEach(c=>{c.sort((a,b)=>a.t-b.t);for(let i=1;i<c.length;i++)worst=Math.max(worst,c[i].t-c[i-1].b)});return {cols:Object.keys(cols).length,worst:Math.round(worst)}}"""
    for n, sub in ((2, None), (3, 'hunter')):
        go(pg, n, sub); g = pg.evaluate(GAP)
        chk('сектор %d: блоки в колонках, зазор между соседями ≤ 24px' % n, g['cols'] >= 2 and g['worst'] <= 24, g)
    go(pg, 1)
    q = pg.evaluate("(()=>{const q=document.querySelector('#rlBoard .rl-slot[data-k=card_quests]'),r=q.getBoundingClientRect(),w=document.querySelector('.container').getBoundingClientRect();return {cs:getComputedStyle(q).columnSpan,width:Math.round(r.width),win:Math.round(w.width)}})()")
    chk('сектор 01: список миссий на всю ширину окна', q['cs'] == 'all' and q['width'] >= q['win'] - 60, q)
    print('--- виджеты и модули')
    wg = pg.evaluate("""()=>{const d=document.querySelector('.wg-card.dg-card'),f=document.querySelector('.wg-card.fx-card-w'),bt=document.querySelector('.dg-card .wg-btn.solid'),sd=getComputedStyle(d);
      return {r1:sd.getPropertyValue('--r1').trim(),dbg:sd.backgroundColor,dimg:sd.backgroundImage,fbg:getComputedStyle(f).backgroundColor,btn:getComputedStyle(bt).backgroundColor,radius:sd.borderTopLeftRadius}}""")
    chk('дартборд и награда: тёмное стекло, циановая палитра виджета, кнопка «Цель выполнена» в стелс-стиле', wg['r1'] == '#38bdf8' and wg['dimg'] == 'none' and wg['dbg'].startswith('rgba(255, 255, 255') and wg['btn'].startswith('rgba(56, 189, 248') and wg['radius'] == '18px', wg)
    rows = pg.evaluate("""()=>[...document.querySelectorAll('.quick-row,.quest-item')].slice(0,6).map(e=>[getComputedStyle(e).borderTopColor,getComputedStyle(e).boxShadow.includes('inset')])""")
    chk('строки задач: нить вместо тёмно-синей рамки и боковой индикатор', rows and all(r[0].startswith('rgba(255, 255, 255') and r[1] for r in rows), rows[:2])
    d = pg.evaluate("(()=>{const i=document.querySelector('#rlBoard input[type=date]');const s=getComputedStyle(i);return {bg:s.backgroundColor,col:s.color,cs:getComputedStyle(document.querySelector('.container')).colorScheme}})()")
    chk('«голые» поля (дата в «Воздержании») и палитра прокручиваемого окна тёмные', d['bg'].startswith('rgba(255, 255, 255') and d['cs'] == 'dark', d)
    go(pg, 6, 'utils')
    fb = pg.evaluate("(()=>{const b=[...document.querySelectorAll('[data-k=rsFxCard] button')].find(x=>!x.className);const s=getComputedStyle(b);return {bg:s.backgroundColor,col:s.color,br:s.borderTopLeftRadius}})()")
    chk('«Обновить» в курсе рубля: больше не белая системная кнопка', fb['bg'].startswith('rgba(255, 255, 255') and fb['br'] == '10px', fb)
    go(pg, 3, 'season')
    k = pg.evaluate("getComputedStyle(document.querySelector('.kpi-num')).fontFamily")
    chk('сезон: числа KPI моноширинные', 'monospace' in k.lower() or 'mono' in k.lower() or 'menlo' in k.lower(), k[:60])
    go(pg, 3, 'skills')
    br = pg.evaluate("[...document.querySelectorAll('.branch-panel')].map(e=>{const s=getComputedStyle(e);return [s.borderTopColor.startsWith('rgba(255, 255, 255'),s.backgroundImage==='none',s.boxShadow.includes('inset')]})")
    chk('навыки: ветки STR/INT/CHA/PRO — нить, без градиента, цвет только боковой полоской', br and all(all(x) for x in br), br)
    go(pg, 4)
    sh = pg.evaluate("(()=>{const e=document.querySelector('.shop-hero-banner'),s=getComputedStyle(e);return [s.borderTopColor,s.backgroundImage]})()")
    chk('лавка: баннер без золотой рамки и градиента', sh[0].startswith('rgba(255, 255, 255') and sh[1] == 'none', sh)
    print('--- функции не пострадали')
    go(pg, 1)
    n0 = pg.evaluate("document.querySelectorAll('.quick-row').length")
    pg.fill('#rlBoard input[placeholder^="Быстрое дело"]', 'Проверка этапа 5'); pg.click('#rlBoard button:visible:has-text("+ Добавить")'); pg.wait_for_timeout(500)
    chk('быстрая задача добавляется (+1)', pg.evaluate("document.querySelectorAll('.quick-row').length") == n0 + 1, n0)
    pg.click('.dg-card .wg-btn:has-text("Изменить")'); pg.wait_for_timeout(500)
    chk('дартборд: «Изменить» открывает свой редактор', pg.evaluate("!!document.querySelector('.wg-back')"))
    pg.evaluate("document.querySelectorAll('.wg-back').forEach(e=>e.remove())")
    go(pg, 2)
    chk('таймер подходов: кнопка «Подход» на месте и активна', pg.evaluate("(b=>!!b&&!b.disabled&&getComputedStyle(b).display!=='none')(document.getElementById('wsStart'))"))
    chk('нет ошибок страницы', not pg.errs, pg.errs[:3])
    pg.screenshot(path=str(OUT / 'orbita-s5-desktop.png'))
    pg.context.close()
    print('--- телефон 390×844')
    pg = page({'width': 390, 'height': 844}, True)
    for n, sub, nm in ((1, None, 'миссии'), (2, None, 'ритм'), (3, 'hunter', 'охотник'), (3, 'season', 'сезон 90'), (3, 'skills', 'навыки'), (4, None, 'лавка'), (6, 'utils', 'утилиты')):
        go(pg, n, sub)
        ok = pg.evaluate("(w=>w.scrollWidth<=w.clientWidth+1&&document.documentElement.scrollWidth<=391)(document.querySelector('.container'))")
        chk('телефон, сектор %d · %s: нет горизонтальной прокрутки' % (n, nm), ok)
    go(pg, 1); c = pg.evaluate("getComputedStyle(document.getElementById('rlBoard')).columnCount")
    chk('телефон: блоки доски в один столбец', c == '1', c)
    pg.screenshot(path=str(OUT / 'orbita-s5-mobile.png'))
    chk('телефон: нет ошибок страницы', not pg.errs, pg.errs[:3])
    pg.context.close()
    print('--- изоляция')
    pg = page(); go(pg, 1); pg.evaluate("document.body.dataset.theme='neon'"); pg.wait_for_timeout(800)
    r = pg.evaluate("({r1:getComputedStyle(document.querySelector('.wg-card')).getPropertyValue('--r1').trim(),cs:getComputedStyle(document.querySelector('.container')).colorScheme,col:getComputedStyle(document.getElementById('rlBoard')).columnWidth})")
    chk('тема neon: «кожа» не применяется (виджет в своей палитре, доска не в колонках)', r['r1'] == '#dc2626' and r['cs'] != 'dark' and r['col'] == 'auto', r)
    pg.context.close()
    if BASE:
        old = b.new_context(viewport={'width': 1440, 'height': 900}).new_page(); old.goto(BASE); old.wait_for_timeout(6000)
        a = [i for i in old.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb', 'orb')) and i not in ('rsMq', 'rsRemBan')]
        pg = page(); pg.wait_for_timeout(3500)
        n = [i for i in pg.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id).sort()") if not i.startswith(('rsOrb', 'orb')) and i not in ('rsMq', 'rsRemBan')]
        chk('все ID приложения на месте, %d шт.' % len(a), a == n, list(set(a) ^ set(n))[:6])
    b.close()
print('\nИтого: %d/%d' % (sum(res), len(res)))
sys.exit(0 if all(res) else 1)
