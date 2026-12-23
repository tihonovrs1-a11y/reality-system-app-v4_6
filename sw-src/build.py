#!/usr/bin/env python3
"""Вставляет sw-src/sw.js и sw.css в index.html между маркерами RSSTOPW (непосредственно перед блоком RSMQ). Повторный запуск заменяет блок.
Сначала нужно один раз выполнить sw-src/hooks.py. Запуск: python3 sw-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'sw-src' / 'sw.js').read_text(encoding='utf-8')
css = (root / 'sw-src' / 'sw.css').read_text(encoding='utf-8')
block = ('<!--RSSTOPW:BEGIN-->\n<style id="rsStopwCss">\n' + css + '</style>\n<script id="rsStopwJs">\ntry{\n' + js +
         '}catch(e){console.warn("Секундомер: не запустился",e);}\n</script>\n<!--RSSTOPW:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSSTOPW:BEGIN-->' in html:
    html = re.sub(r'<!--RSSTOPW:BEGIN-->.*?<!--RSSTOPW:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSMQ:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
