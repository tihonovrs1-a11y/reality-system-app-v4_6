#!/usr/bin/env python3
"""Вставляет fx-src/fx.css и fx.js в index.html между маркерами RSFX (непосредственно перед блоком RSACK, то есть после RSRES).
Повторный запуск заменяет блок. Порядок сборки: res → fx → ack → remind. Запуск: python3 fx-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'fx-src'
css = (src / 'fx.css').read_text(encoding='utf-8')
js = (src / 'fx.js').read_text(encoding='utf-8')
block = ('<!--RSFX:BEGIN-->\n<style id="rsFxCss">\n' + css + '\n</style>\n'
         '<script id="rsFxJs">\ntry{\n' + js + '\n}catch(e){console.warn("Курс: не запустился",e);}\n</script>\n<!--RSFX:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSFX:BEGIN-->' in html:
    html = re.sub(r'<!--RSFX:BEGIN-->.*?<!--RSFX:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSACK:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
