#!/usr/bin/env python3
"""Вставляет mini-src/mini.js в index.html между маркерами RSMINI (перед блоком RSLITE). Повторный запуск заменяет блок.
Запуск: python3 mini-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'mini-src' / 'mini.js').read_text(encoding='utf-8')
block = ('<!--RSMINI:BEGIN-->\n<script id="rsMiniJs">\ntry{\n' + js + '\n}catch(e){console.warn("Мини-окно таймера: не запустилось",e);}\n</script>\n<!--RSMINI:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSMINI:BEGIN-->' in html:
    html = re.sub(r'<!--RSMINI:BEGIN-->.*?<!--RSMINI:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSLITE:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
