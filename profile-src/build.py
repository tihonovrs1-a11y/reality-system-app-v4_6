#!/usr/bin/env python3
"""Вставляет профили в index.html: loader.js в начало <head> (маркеры RSPROFILE-HEAD), ui.js перед </body> (RSPROFILE-UI).
Повторный запуск заменяет блоки. Запуск: python3 profile-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'profile-src'
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
head = '<!--RSPROFILE-HEAD:BEGIN-->\n<script id="rsProfileLoader">\n' + (src / 'loader.js').read_text(encoding='utf-8') + '\n</script>\n<!--RSPROFILE-HEAD:END-->\n'
ui = '<!--RSPROFILE-UI:BEGIN-->\n<script id="rsProfileUi">\ntry{\n' + (src / 'ui.js').read_text(encoding='utf-8') + '\n}catch(e){console.warn("Профили: не запустились",e);}\n</script>\n<!--RSPROFILE-UI:END-->\n'
for tag, block in (('HEAD', head), ('UI', ui)):
    pat = re.compile(r'<!--RSPROFILE-%s:BEGIN-->.*?<!--RSPROFILE-%s:END-->\n?' % (tag, tag), re.S)
    if pat.search(html):
        html = pat.sub(lambda m: block, html)
    elif tag == 'HEAD':
        i = html.index('<head>') + len('<head>')
        html = html[:i] + '\n' + block + html[i:]
    else:
        i = html.rindex('</body>')
        html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok: head', len(head), 'ui', len(ui))
