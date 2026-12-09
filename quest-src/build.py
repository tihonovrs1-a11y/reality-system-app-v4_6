#!/usr/bin/env python3
"""Вставляет quest-src/quest.js в index.html между маркерами RSMQ (непосредственно перед блоком RSACK).
Повторный запуск заменяет блок. Запуск: python3 quest-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'quest-src' / 'quest.js').read_text(encoding='utf-8')
ui = (root / 'quest-src' / 'quest-ui.js').read_text(encoding='utf-8')
css_p = root / 'quest-src' / 'quest.css'
css = css_p.read_text(encoding='utf-8') if css_p.exists() else ''
block = ('<!--RSMQ:BEGIN-->\n' + ('<style id="rsMqCss">\n' + css + '\n</style>\n' if css else '') +
         '<script id="rsMqJs">\ntry{\n' + js + '\n}catch(e){console.warn("Утренний квест: не запустился",e);}\n</script>\n'
         '<script id="rsMqUi">\ntry{\n' + ui + '\n}catch(e){console.warn("Утренний квест: интерфейс не запустился",e);}\n</script>\n<!--RSMQ:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSMQ:BEGIN-->' in html:
    html = re.sub(r'<!--RSMQ:BEGIN-->.*?<!--RSMQ:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSACK:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
