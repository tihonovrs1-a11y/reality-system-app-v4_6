#!/usr/bin/env python3
"""Вставляет path-src/path.css и path.js в index.html между маркерами RSPATH (после блока RSCOMPASS).
Повторный запуск заменяет блок. Запуск: python3 path-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'path-src'
css = (src / 'path.css').read_text(encoding='utf-8')
js = (src / 'path.js').read_text(encoding='utf-8')
block = ('<!--RSPATH:BEGIN-->\n<style id="rsPathCss">\n' + css + '\n</style>\n'
         '<script id="rsPathJs">\n' + js + '\n</script>\n<!--RSPATH:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSPATH:BEGIN-->' in html:
    html = re.sub(r'<!--RSPATH:BEGIN-->.*?<!--RSPATH:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.rindex('</body>')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
