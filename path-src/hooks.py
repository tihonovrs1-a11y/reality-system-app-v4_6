#!/usr/bin/env python3
"""Три точки входа в основное приложение (один раз, идемпотентно):
1) rsPathApi: доступ «Пути» к подходам дня (W, timeByTask, rhr, sid);
2) tgReg: события «Пути» в Telegram-расписание;
3) buyReward: замок награды по цифре фазы."""
import pathlib
p = pathlib.Path(__file__).resolve().parent.parent / 'index.html'
s = p.read_text(encoding='utf-8')
def rep(old, new, mark):
    global s
    if mark in s:
        print('уже есть:', mark); return
    assert s.count(old) == 1, (mark, s.count(old))
    s = s.replace(old, new); print('ok:', mark)
rep("window.rsSets={startSet:()=>startSet({})",
    "window.rsPathApi={W:W,tbt:timeByTask,rhr:rhr,sid:sid};\nwindow.rsSets={startSet:()=>startSet({})", "window.rsPathApi=")
rep("try{return CompassPeopleTg.events(state,now)}catch(e){return[]}})():[])",
    "try{return CompassPeopleTg.events(state,now)}catch(e){return[]}})():[]).concat(window.rsPathTg?(()=>{try{return rsPathTg(now)}catch(e){return[]}})():[])", "window.rsPathTg?")
rep("if (!r || buyingNow.has(id)) return;\n    const discount",
    "if (!r || buyingNow.has(id)) return;\n    if (window.rsPathGate && !window.rsPathGate(id)) return;\n    const discount", "window.rsPathGate &&")
p.write_text(s, encoding='utf-8')
