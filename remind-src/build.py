#!/usr/bin/env python3
"""Вставляет remind-src/remind.css и remind.js в index.html между маркерами RSREMIND (перед блоком RSPATH).
Повторный запуск заменяет блок. Запуск: python3 remind-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'remind-src'
css = (src / 'remind.css').read_text(encoding='utf-8')
js = (src / 'remind.js').read_text(encoding='utf-8')
block = ('<!--RSREMIND:BEGIN-->\n<style id="rsRemindCss">\n' + css + '\n</style>\n'
         '<script id="rsRemindJs">\n' + js + '\n</script>\n<!--RSREMIND:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSREMIND:BEGIN-->' in html:
    html = re.sub(r'<!--RSREMIND:BEGIN-->.*?<!--RSREMIND:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSPATH:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
