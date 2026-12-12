#!/usr/bin/env python3
"""Вставляет mqsync-src/mqsync.js в index.html между маркерами RSMQSYNC (перед блоком RSDC). Повторный запуск заменяет блок."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'mqsync-src' / 'mqsync.js').read_text(encoding='utf-8')
block = ('<!--RSMQSYNC:BEGIN-->\n<script id="rsMqSyncJs">\ntry{\n' + js + '\n}catch(e){console.warn("Синхронизация квеста: не запустилась",e);}\n</script>\n<!--RSMQSYNC:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSMQSYNC:BEGIN-->' in html:
    html = re.sub(r'<!--RSMQSYNC:BEGIN-->.*?<!--RSMQSYNC:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSDC:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
