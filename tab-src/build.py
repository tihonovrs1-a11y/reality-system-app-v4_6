#!/usr/bin/env python3
"""Вставляет tab-src/tab.js (и tab.css, если есть) в index.html между маркерами RSTAB (перед блоком RSACK, т.е. после RSMQ).
Повторный запуск заменяет блок. Запуск: python3 tab-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'tab-src' / 'tab.js').read_text(encoding='utf-8')
css_p = root / 'tab-src' / 'tab.css'
css = css_p.read_text(encoding='utf-8') if css_p.exists() else ''
block = ('<!--RSTAB:BEGIN-->\n' + ('<style id="rsTabCss">\n' + css + '\n</style>\n' if css else '') +
         '<script id="rsTabJs">\ntry{\n' + js + '\n}catch(e){console.warn("Индикатор вкладки: не запустился",e);}\n</script>\n<!--RSTAB:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSTAB:BEGIN-->' in html:
    html = re.sub(r'<!--RSTAB:BEGIN-->.*?<!--RSTAB:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSACK:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
