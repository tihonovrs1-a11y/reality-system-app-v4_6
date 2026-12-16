#!/usr/bin/env python3
"""Вставляет lite-src/lite.js в index.html между маркерами RSLITE (перед блоком RSDC, после RSMQSYNC). Повторный запуск заменяет блок.
Заодно (идемпотентно) открывает ядру подходов один вход: window.rsSets.begin — запуск подхода с заданной задачей; логика подходов не меняется."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'lite-src' / 'lite.js').read_text(encoding='utf-8')
block = ('<!--RSLITE:BEGIN-->\n<script id="rsLiteJs">\ntry{\n' + js + '\n}catch(e){console.warn("Мост Lite: не запустился",e);}\n</script>\n<!--RSLITE:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
old, new = 'window.rsSets={startSet:()=>startSet({}),', 'window.rsSets={begin,startSet:()=>startSet({}),'
if new not in html:
    assert html.count(old) == 1, 'не найден экспорт rsSets'
    html = html.replace(old, new)
if '<!--RSLITE:BEGIN-->' in html:
    html = re.sub(r'<!--RSLITE:BEGIN-->.*?<!--RSLITE:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSDC:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
