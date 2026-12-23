#!/usr/bin/env python3
"""Точки входа секундомера в код подходов (идемпотентно, один раз): recordFree (запись свободного времени как подхода),
выдача помощников окна выбора задачи в rsSets.ui и блокировка старта подхода/перерыва, пока идёт секундомер."""
import pathlib
p = pathlib.Path(__file__).resolve().parent.parent / 'index.html'
s = p.read_text(encoding='utf-8')
def rep(old, new, mark):
    global s
    if mark in s:
        print('уже есть:', mark); return
    assert s.count(old) == 1, (mark, s.count(old))
    s = s.replace(old, new); print('ok:', mark)
FREE = r"""/* секундомер (rsSW): запись свободного времени как подхода. o={t0,t1,task,rid}. Делится по полуночи; запись идемпотентна по rid (поле sw). */
function recordFree(o){o=o||{};const w=W(),t1=+o.t1||Date.now();let t0=+o.t0;if(!(t0>0)||t1<=t0)return{ok:false,why:'short'};
 if(t1-t0>43200000)t0=t1-43200000;
 const rid=String(o.rid||('f'+t0));if(Object.keys(w.log).some(k=>(w.log[k]||[]).some(x=>x.sw===rid)))return{ok:true,dup:true};
 const parts=[];for(let a=t0;a<t1;){const d=new Date(a);d.setHours(24,0,0,0);const e=Math.min(d.getTime(),t1);parts.push([a,e]);a=e}
 let total=0,lastK='';
 parts.forEach(pr=>{const m=Math.round((pr[1]-pr[0])/60000);if(m<1)return;const k=localIso(new Date(pr[1]-1)),en={t:pr[1]===t1?pr[1]:pr[1]-1000,min:m,sw:rid};
  if(o.task){en.task=o.task;en.q=taskMission(o.task)}(w.log[k]=w.log[k]||[]).push(en);total+=m;lastK=k});
 if(!total)return{ok:false,why:'short'};
 const n=(w.xpSets[lastK]=(w.xpSets[lastK]||0)+1);let xp=0;if(n<=10){xp=Math.min(15,Math.max(4,Math.round(total*.6)));reward('INT',SK(),xp);addResourcePoints(2)}
 logChronicle(`Секундомер ${total} мин${o.task?' · 🎯 '+taskLabel(o.task):''}`);playSound('timer');
 const cnt=(w.log[lastK]||[]).length;showToast(`⏱ Записано ${total} мин · подход ${cnt}/${w.target} · +${xp} XP`,'#10b981');
 try{tmAfterSet(o.task,lastK)}catch(er){}
 if(cnt===w.target&&lastK===iso()){reward('INT',SK(),10);fxRain();playSound('levelup')}
 saveState();render();return{ok:true,min:total,xp}}
"""
rep("window.rsSets={begin,", FREE + "window.rsSets={free:recordFree,ui:{taskModal,taskLabel,nextTask,setNext,taskMission},begin,", "function recordFree(")
rep("function begin(o){try{stopTimer();fcSeq=null}catch(e){}const w=W();o=o||{};const len=o.ret",
    "function begin(o){if(window.rsSW&&rsSW.on()){showToast('Идёт секундомер — сначала остановите его','#94a3b8');return}try{stopTimer();fcSeq=null}catch(e){}const w=W();o=o||{};const len=o.ret", "rsSW.on()){showToast('Идёт секундомер — сначала остановите его','#94a3b8');return}try{stopTimer")
rep("function startBreak(o){if(state.workRun)return;",
    "function startBreak(o){if(state.workRun||(window.rsSW&&rsSW.on()))return;", "function startBreak(o){if(state.workRun||(window.rsSW")
p.write_text(s, encoding='utf-8')
