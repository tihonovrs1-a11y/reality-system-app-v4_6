#!/usr/bin/env python3
"""Этап 3 (трек подходов в Lite): заодно добавляет slotDel (удаление подхода плана) и экспорт rsSets.slot = {place, len, lock, dup, del, lenOf}.
Вставляет lite-src/lite.js в index.html между маркерами RSLITE (перед блоком RSDC, после RSMQSYNC). Повторный запуск заменяет блок.
Заодно (идемпотентно) открывает ядру подходов один вход: window.rsSets.begin — запуск подхода с заданной задачей; логика подходов не меняется."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
js = (root / 'lite-src' / 'lite.js').read_text(encoding='utf-8')
block = ('<!--RSLITE:BEGIN-->\n<script id="rsLiteJs">\ntry{\n' + js + '\n}catch(e){console.warn("Мост Lite: не запустился",e);}\n</script>\n<!--RSLITE:END-->\n')
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')
old, new = 'window.rsSets={startSet:()=>startSet({}),', 'window.rsSets={begin,startSet:()=>startSet({}),'
if 'begin,startSet:()=>startSet({}),' not in html:
    assert html.count(old) == 1, 'не найден экспорт rsSets'
    html = html.replace(old, new)
SLOTDEL = ("/* удаление подхода плана (из Lite): запись слота убирается, цель дня −1; сделанные подходы не трогаем */\n"
 "function slotDel(i){const w=W(),h=w.rh,sl=dayPlan()[i];if(!sl||i<todayLog().length)return null;"
 "if(w.target<=1){showToast('В плане должен остаться хотя бы один подход','#f59e0b');return null}"
 "const rec=slotRecOf(i);if(rec)h.slots=h.slots.filter(x=>x!==rec);w.target--;"
 "persist();rhr(true);render();showToast('🗑 Подход удалён · подходов в плане: '+w.target,'#10b981');return{ok:1}}\n")
if 'function slotDel(' not in html:
    a = 'function freeStart(s,d,ex){'
    assert html.count(a) == 1, 'не найден freeStart'
    html = html.replace(a, SLOTDEL + a)
if 'slot:{place:slotPlace' not in html:
    a = 'window.rsSets={begin,startSet:()=>startSet({}),'
    assert html.count(a) == 1, 'не найден экспорт rsSets'
    html = html.replace(a, a + 'slot:{place:slotPlace,len:slotLen,lock:slotLock,dup:slotDup,del:slotDel,lenOf},')
TMREUSE = ("/* этап 4: одна и та же задача в плане дня (вставили список дважды, из Lite и из основного) не плодит миссии: переиспользуем сегодняшнюю открытую миссию с тем же названием */\n"
 "function tmReuse(nm,arr){const key=nm.trim().toLowerCase(),ex=state.quests.find(z=>z.group===TM_GROUP&&z.tmDay===iso()&&String(z.name).trim().toLowerCase()===key&&!isQuestDone(z.id));if(!ex)return false;"
 "const dn=(W().log[iso()]||[]).filter(e=>{const o=logTask(e);return o&&String(o.q)===String(ex.id)&&!e.ret}).length;ex.tmSets=dn+arr.length;ex.hook='План на день: '+ex.tmSets+' подх.';"
 "const to={q:ex.id,qn:ex.name};arr.forEach(x=>{x.task=to});return true}\n")
if 'function tmReuse(' not in html:
    a = 'function tmMakeMissions(slots,t){'
    assert html.count(a) == 1, 'не найден tmMakeMissions'
    html = html.replace(a, TMREUSE + a)
    b = 'Object.keys(names).forEach(nm=>{const arr=names[nm],n=arr.length,'
    assert html.count(b) == 1, 'не найден цикл tmMakeMissions'
    html = html.replace(b, 'Object.keys(names).forEach(nm=>{const arr=names[nm],n=arr.length;if(tmReuse(nm,arr))return;const ')
TMFIX = ("/* этап 4: после расстановки плана: число подходов у миссий дня = сделано сегодня + осталось в плане (иначе при повторной вставке миссия закрылась бы раньше времени); план по числу подходов запоминаем для целей Lite */\n"
 "function tmFixSets(slots){const c={};slots.forEach(x=>{const q=x.task&&x.task.q;if(q)c[q]=(c[q]||0)+1});const log=W().log[iso()]||[],dn=q=>log.filter(e=>{const o=logTask(e);return o&&String(o.q)===String(q)&&!e.ret}).length,pn={};"
 "Object.keys(c).forEach(id=>{pn[id]=c[id]+dn(id);const q=qById(id);if(q&&q.group===TM_GROUP&&q.tmDay===iso())q.tmSets=pn[id]});W().tmPlanN={day:iso(),n:pn}}\n")
if 'function tmFixSets(' not in html:
    a = 'function tmMakeMissions(slots,t){'
    assert html.count(a) == 1
    html = html.replace(a, TMFIX + a)
    b = 'try{tmMakeMissions(h.slots,t)}catch(e){}'
    assert html.count(b) == 1, 'не найден вызов tmMakeMissions в tmApply'
    html = html.replace(b, 'try{tmMakeMissions(h.slots,t);tmFixSets(h.slots)}catch(e){}')
if '<!--RSLITE:BEGIN-->' in html:
    html = re.sub(r'<!--RSLITE:BEGIN-->.*?<!--RSLITE:END-->\n?', lambda m: block, html, flags=re.S)
else:
    i = html.index('<!--RSDC:BEGIN-->')
    html = html[:i] + block + html[i:]
idx.write_text(html, encoding='utf-8')
print('ok', len(block), 'bytes inserted')
