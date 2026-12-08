#!/usr/bin/env python3
"""Вставляет make-src/make.js в index.html между маркерами RSMAKE (перед блоком RSACK). Запуск: python3 make-src/build.py
После изменения core-src/life.js (хук rsMake.handle) также нужен python3 core-src/build.py, после remind-src/remind.js — python3 remind-src/build.py."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'make-src' / 'make.js').read_text(encoding='utf-8')
block = '<!--RSMAKE:BEGIN-->\n<script id="rsMakeJs">\ntry{\n' + js + '\n}catch(e){console.warn("Сфера: разбор команд не запустился",e);}\n</script>\n<!--RSMAKE:END-->\n'
idx = root / 'index.html'; html = idx.read_text(encoding='utf-8')
if '<!--RSMAKE:BEGIN-->' in html:
    html = re.sub(r'<!--RSMAKE:BEGIN-->.*?<!--RSMAKE:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSACK:BEGIN-->'); html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8'); print('ok', len(block))
