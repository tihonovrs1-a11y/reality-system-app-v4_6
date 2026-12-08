#!/usr/bin/env python3
"""Вставляет ack-src/ack.css и ack.js в index.html между маркерами RSACK (непосредственно перед блоком RSREMIND).
Повторный запуск заменяет блок. Запуск: python3 ack-src/build.py   (порядок: ack → remind → path; remind-src/build.py вставляет себя сам)"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'ack-src'
css = (src / 'ack.css').read_text(encoding='utf-8')
js = (src / 'ack.js').read_text(encoding='utf-8')
block = ('<!--RSACK:BEGIN-->\n<style id="rsAckCss">\n' + css + '\n</style>\n'
         '<script id="rsAckJs">\ntry{\n' + js + '\n}catch(e){console.warn("Непринятые: не запустились",e);}\n</script>\n<!--RSACK:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSACK:BEGIN-->' in html:
    html = re.sub(r'<!--RSACK:BEGIN-->.*?<!--RSACK:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSREMIND:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
