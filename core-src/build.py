#!/usr/bin/env python3
"""Собирает core-src/*.js и core.css в один блок и вставляет в index.html между маркерами RSCORE.
Повторный запуск заменяет блок. Запуск: python3 core-src/build.py"""
import re, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'core-src'
order = ['data', 'gl', 'skin', 'skinui', 'audio', 'music', 'sing', 'skinsnd', 'brain', 'life', 'ui', 'boot']
js = '\n'.join((src / f'{n}.js').read_text(encoding='utf-8') for n in order)
css = (src / 'core.css').read_text(encoding='utf-8')
block = ('<!--RSCORE:BEGIN-->\n<style id="rsCoreCss">\n' + css + '\n</style>\n'
         '<script id="rsCoreJs">\n(function(){\n\'use strict\';\ntry{\n' + js + '\n}catch(e){console.warn("LivingCore: не запустился",e);}\n})();\n</script>\n<!--RSCORE:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSCORE:BEGIN-->' in html:
    html = re.sub(r'<!--RSCORE:BEGIN-->.*?<!--RSCORE:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.rindex('</body>')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
