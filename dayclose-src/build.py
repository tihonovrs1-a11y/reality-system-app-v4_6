#!/usr/bin/env python3
"""Вставляет dayclose-src/dayclose.js в index.html между маркерами RSDC (перед блоком RSACK). Повторный запуск заменяет блок."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'dayclose-src' / 'dayclose.js').read_text(encoding='utf-8')
block = ('<!--RSDC:BEGIN-->\n<script id="rsDcJs">\ntry{\n' + js + '\n}catch(e){console.warn("Автозавершение дня: не запустилось",e);}\n</script>\n<!--RSDC:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSDC:BEGIN-->' in html:
    html = re.sub(r'<!--RSDC:BEGIN-->.*?<!--RSDC:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSACK:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
