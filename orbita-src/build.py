#!/usr/bin/env python3
"""ОРБИТА: собирает orbita-src/orbita.css (и orbita.js, если есть) и вставляет в index.html.
  • <!--RSORB-HEAD--> — крошечный скрипт в <head> сразу после загрузчика профилей:
    ставит html.orb-off, если выключатель сработал (до первой отрисовки, без мигания) и
    создаёт window.RSOrbita {on, off, isOn}.
  • <!--RSORB--> — <style id="rsOrbCss"> сразу после основного <style> приложения
    (до модулей), и <script id="rsOrbJs"> в конец <body> (появится с этапа 2).
В CSS: @B → сильная форма изоляции (для body), @G → то же + якорь #id для спорных поверхностей,
@S → :where(...) с нулевым весом для потомков.
Повторный запуск заменяет блоки. Запуск: python3 orbita-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'orbita-src'
ISO = 'html.orb-mode:not(.orb-off) body:not([data-theme]):not(.recharge-active):not(.zen-mode)'
css = (src / 'orbita.css').read_text(encoding='utf-8')
LITE = ISO.replace('html.orb-mode:not(.orb-off)', 'html.orb-mode.orb-lite:not(.orb-off)')   # то же + режим «лёгкая графика»
css = css.replace('@L', LITE).replace('@G', ISO + ':not(#rsOrbA)').replace('@B', ISO).replace('@S', ':where(' + ISO + ')')
assert '@B' not in css and '@S' not in css and '@G' not in css and '@L' not in css

head = ('<!--RSORB-HEAD:BEGIN-->\n<script id="rsOrbHead">\n'
        "(function(){var d=document.documentElement,L=function(k){try{return localStorage.getItem(k)}catch(e){return null}},S=function(k,v){try{localStorage.setItem(k,v)}catch(e){}};\n"
        "window.RSOrbita={v:'1.4-u3',isOn:function(){return !d.classList.contains('orb-off')},\n"
        "on:function(){try{localStorage.removeItem('rs_orbita')}catch(e){}d.classList.remove('orb-off')},\n"
        "off:function(){S('rs_orbita','0');d.classList.add('orb-off')},\n"
        "/* режим «Орбита» = тема приложения orbita (без data-theme): включает html.orb-mode; user=true — выбор пользователем снимает аварийный выключатель */\n"
        "setMode:function(on,user){d.classList.toggle('orb-mode',!!on);S('rs_orbita_mode',on?'1':'0');if(on&&user)window.RSOrbita.on()},\n"
        "isMode:function(){return d.classList.contains('orb-mode')},\n"
        "/* один раз на профиль: тем, кто был на «Ночном разломе», включить «Орбиту» (раньше кокпит жил на нём); выключавшим кокпит вручную остаётся классика */\n"
        "migrate:function(t){if(L('rs_orbita_mig')==='1')return t;S('rs_orbita_mig','1');return (t==='void'&&L('rs_orbita')!=='0')?'orbita':t}};\n"
        "if(L('rs_orbita')==='0')d.classList.add('orb-off');if(L('rs_orbita_perf')==='lite')d.classList.add('orb-lite');if(L('rs_orbita_mode')==='1')d.classList.add('orb-mode');})();\n"
        '</script>\n<!--RSORB-HEAD:END-->\n')

js_p = src / 'orbita.js'
js = js_p.read_text(encoding='utf-8') if js_p.exists() else ''
css_block = '<!--RSORB:BEGIN-->\n<style id="rsOrbCss">\n' + css + '\n</style>\n<!--RSORB:END-->\n'
js_block = ('<!--RSORBJS:BEGIN-->\n<script id="rsOrbJs">\ntry{\n' + js + '\n}catch(e){console.warn("ОРБИТА: не запустилась",e);}\n</script>\n<!--RSORBJS:END-->\n') if js else ''

idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
# Аддитивный патч основного скрипта: выход на ОБЩИЙ AudioContext приложения (tone/ac/master внутри замыкания недоступны снаружи).
# Логика звука не меняется; RSAudio.on() отражает глобальный выключатель state.sfx.on.
AUD_OLD = "const _ps=window.playSound; window.playSound=function(t){ if(!state.sfx.on)return; try{(SFX[t]||SFX.xp)()}catch(e){} };"
AUD_NEW = AUD_OLD + "\nwindow.RSAudio={on:function(){return !!(state&&state.sfx&&state.sfx.on)},tone:tone,ctx:ac}; /* ОРБИТА */"
if 'window.RSAudio=' not in html:
    assert AUD_OLD in html, 'не найден блок звука в index.html'
    html = html.replace(AUD_OLD, AUD_NEW, 1)
# ── Аддитивные патчи приложения: тема «Орбита» (идемпотентно; логика тем не меняется, 'orbita' ведёт себя как 'void' + html.orb-mode) ──
def patch(html, old, new, marker):
    if marker in html: return html
    assert html.count(old) == 1, 'не найден фрагмент для патча: ' + old[:60]
    return html.replace(old, new, 1)
# 1) пункт «Орбита» в списке тем (меню 🎨, «Классика» в галерее вселенных, команды, клавиша T) — сразу после «Ночного разлома»
html = patch(html, "\n neon:['💜 Неон'", "\n orbita:['🛰 Орбита',['#22d3ee','#818cf8'],['34,211,238','129,140,248','6,182,212'],['#22d3ee','#818cf8','#e0f2fe','#a78bfa','#38bdf8']], /*ОРБИТА:TH*/\n neon:['💜 Неон'", "/*ОРБИТА:TH*/")
# 2) applyTheme: у «orbita», как и у «void», нет data-theme; режим включается классом html.orb-mode
html = patch(html, "if(k==='void')document.body.removeAttribute('data-theme');else document.body.dataset.theme=k;", "if(k==='void'||k==='orbita')document.body.removeAttribute('data-theme');else document.body.dataset.theme=k; if(window.RSOrbita&&RSOrbita.setMode)RSOrbita.setMode(k==='orbita',fx); /*ОРБИТА:AT*/", "/*ОРБИТА:AT*/")
# 3) миграция один раз: «Ночной разлом» → «Орбита» (кокпит раньше жил на нём)
html = patch(html, "\napplyTheme(state.theme||'void',false);\n", "\nif(window.RSOrbita&&RSOrbita.migrate)state.theme=RSOrbita.migrate(state.theme||'void'); /*ОРБИТА:MIG*/\napplyTheme(state.theme||'void',false);\n", "/*ОРБИТА:MIG*/")
# 4) предпросмотр вселенной: отмена возвращает «Орбиту» без data-theme
html = patch(html, "if (back === 'void') document.body.removeAttribute('data-theme');", "if (back === 'void' || back === 'orbita') document.body.removeAttribute('data-theme'); /*ОРБИТА:PV*/", "/*ОРБИТА:PV*/")
# 5) «Классика» в галерее: подсветка текущей темы с учётом «Орбиты»
html = patch(html, "const cur = document.body.dataset.theme || 'void';\n    box.innerHTML = '<span class=\"mv-cl-h\">Классика</span>'", "const cur = document.body.dataset.theme || (state.theme === 'orbita' ? 'orbita' : 'void'); /*ОРБИТА:CL*/\n    box.innerHTML = '<span class=\"mv-cl-h\">Классика</span>'", "/*ОРБИТА:CL*/")
html = patch(html, "(b.dataset.k === 'void' ? !document.body.dataset.theme : b.dataset.k === cur)", "(b.dataset.k === cur /*ОРБИТА:CL2*/)", "/*ОРБИТА:CL2*/")
def put(html, tag, block, anchor_fn):
    pat = re.compile(r'<!--' + tag + r':BEGIN-->.*?<!--' + tag + r':END-->\n?', re.S)
    if pat.search(html):
        return pat.sub(lambda m: block, html)
    i = anchor_fn(html)
    return html[:i] + block + html[i:]
# 1) head-скрипт: после загрузчика профилей
html = put(html, 'RSORB-HEAD', head, lambda h: h.index('<!--RSPROFILE-HEAD:END-->') + len('<!--RSPROFILE-HEAD:END-->\n'))
# 2) CSS: сразу после основного <style> приложения
def after_main_style(h):
    r = h.index(':root {')
    return h.index('</style>', r) + len('</style>\n')
html = put(html, 'RSORB', css_block, after_main_style)
# 3) JS: в конец body (после остальных модулей)
if js_block:
    html = put(html, 'RSORBJS', js_block, lambda h: h.rindex('</body>'))
idx.write_text(html, encoding='utf-8')
print('ok css', len(css_block), 'js', len(js_block), 'head', len(head))
