#!/usr/bin/env python3
"""Вставляет neuro/launcher.css и launcher.js в index.html между маркерами RSNEURO (перед </body>).
Повторный запуск заменяет блок. Запуск: python3 neuro/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'neuro'
css = (src / 'launcher.css').read_text(encoding='utf-8')
js = (src / 'launcher.js').read_text(encoding='utf-8')
block = ('<!--RSNEURO:BEGIN-->\n<style id="rsNeuroCss">\n' + css + '\n</style>\n'
         '<script id="rsNeuroJs">\n' + js + '\n</script>\n<!--RSNEURO:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSNEURO:BEGIN-->' in html:
    html = re.sub(r'<!--RSNEURO:BEGIN-->.*?<!--RSNEURO:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.rindex('</body>')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
