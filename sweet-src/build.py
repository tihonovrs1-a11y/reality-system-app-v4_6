#!/usr/bin/env python3
"""Вставляет sweet-src/sweet.js, sweet-score.js, sweet-ui.js и sweet.css в index.html между маркерами RSSW (перед блоком RSACK, т.е. после RSTAB).
Повторный запуск заменяет блок. Запуск: python3 sweet-src/build.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'sweet-src'
js = (src / 'sweet.js').read_text(encoding='utf-8')
score = (src / 'sweet-score.js').read_text(encoding='utf-8')
ui = (src / 'sweet-ui.js').read_text(encoding='utf-8')
css = (src / 'sweet.css').read_text(encoding='utf-8')
block = ('<!--RSSW:BEGIN-->\n<style id="rsSweetCss">\n' + css + '\n</style>\n'
         '<script id="rsSweetJs">\ntry{\n' + js + '\n}catch(e){console.warn("Трекер сладкого: не запустился",e);}\n</script>\n'
         '<script id="rsSweetScoreJs">\ntry{\n' + score + '\n}catch(e){console.warn("Награды сладкого: не запустились",e);}\n</script>\n'
         '<script id="rsSweetUiJs">\ntry{\n' + ui + '\n}catch(e){console.warn("Карточка сладкого: не запустилась",e);}\n</script>\n<!--RSSW:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
if '<!--RSSW:BEGIN-->' in html:
    html = re.sub(r'<!--RSSW:BEGIN-->.*?<!--RSSW:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSACK:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
