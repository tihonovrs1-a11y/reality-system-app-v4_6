#!/usr/bin/env python3
"""Вставляет res-src/res.css и res.js в index.html между маркерами RSRES (непосредственно перед блоком RSACK).
Повторный запуск заменяет блок. Порядок сборки: res → ack → remind. Запуск: python3 res-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'res-src'
css = (src / 'res.css').read_text(encoding='utf-8')
js = (src / 'res.js').read_text(encoding='utf-8')
block = ('<!--RSRES:BEGIN-->\n<style id="rsResCss">\n' + css + '\n</style>\n'
         '<script id="rsResJs">\ntry{\n' + js + '\n}catch(e){console.warn("Ресурс: не запустился",e);}\n</script>\n<!--RSRES:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSRES:BEGIN-->' in html:
    html = re.sub(r'<!--RSRES:BEGIN-->.*?<!--RSRES:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSACK:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
