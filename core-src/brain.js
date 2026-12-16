/* ───────── ПАМЯТЬ И СВЯЗЬ С ПРИЛОЖЕНИЕМ ───────── */
const DEF={name:'Ядро',aff:.3,seen:0,mood:'curious',traits:{sass:.5,warmth:.7,humor:.7},genre:'lofi',mvol:.7,mauto:true,speak:false,drone:false,
 prideSfx:true,hidden:false,auto:true,chat:1,songs:0,jokes:0,big:false,stage:0,
 energy:.45,kinds:{create:0,explore:0,strategy:0,idea:0,change:0},hist:[],streak:0,lastDay:'',record:0,unlocked:[],init:'rare',skin:{pin:'',custom:{},off:false,snd:true},missions:0,goals:0,mission:0,born:Date.now(),vol:1,pathK:''};
let fallbackState=null;
const appState=()=>{ try{ if(typeof state!=='undefined'&&state) return state; }catch(e){} return fallbackState||(fallbackState={}); };
function C(){
 const s=appState(); if(!s.core||typeof s.core!=='object') s.core={};
 const c=s.core; for(const k in DEF){ if(c[k]===undefined||(typeof c[k]!==typeof DEF[k])) c[k]=(typeof DEF[k]==='object')?JSON.parse(JSON.stringify(DEF[k])):DEF[k]; }
 for(const k in DEF.traits) if(typeof c.traits[k]!=='number') c.traits[k]=DEF.traits[k];
 return c;
}
let saveT=0;
function saveSoon(){ clearTimeout(saveT); saveT=setTimeout(()=>{ try{ C().seen=Date.now(); if(typeof persist==='function') persist(); }catch(e){} },1500); }
const App={
 level(){ try{ return Math.max(1,getLevel()); }catch(e){ return 1; } },
 xp(){ try{ return state.totalXp||0; }catch(e){ return 0; } },
 streak(){ try{ return state.streak||0; }catch(e){ return 0; } },
 today(){ try{ return getTodayXp(); }catch(e){ return 0; } },
 open(){ try{ return state.quests.filter(q=>!isQuestDone(q.id)); }catch(e){ return []; } },
 total(){ try{ return state.quests.length; }catch(e){ return 0; } },
 sfxOn(){ try{ return !!state.sfx.on; }catch(e){ return true; } },
 sfxVol(){ try{ return Math.pow((state.sfx.vol==null?60:state.sfx.vol)/100,1.6); }catch(e){ return .5; } },
 toast(m,c){ try{ showToast(m,c); }catch(e){} }
};

/* ───────── СОСТОЯНИЕ ───────── */
const S={mood:'curious',stage:0,level:1,moodUntil:0,lastAct:performance.now(),pokes:[],strokeT:0,tr:null,mode:'mini',
 listeners:[],tId:0,lastReact:0,xpBurst:[],lastSpeak:0,nextAct:0,nextTalk:performance.now()+45000,muted:false,lyric:null};
const cur=Object.assign({},P0), tgt=Object.assign({},P0), KEYS=Object.keys(P0);
const lvCur={fil:.15,bris:.45,part:.2,win:0,irid:.15,gal:0,cage:0,rings:0};
let c1=MB.curious.c[0].slice(), c2=MB.curious.c[1].slice(), c3=MB.curious.c[2].slice();
let t1=c1.slice(), t2=c2.slice(), t3=c3.slice();
let kick=0,spikeBoost=0,breath=0,ph=0,pph=0,lastArc=0,touchAmt=0,galFlash=0,flash=0,dissolve=0,burst=0,musLvl=0,musKick=0,shake=0,sway=0,T=0;
const auto={look:0,x:0,y:0}, ptr={nx:0,ny:0,vx:0,vy:0,down:false,inside:false,has:false,speed:0,dir:[0,0,1],touchId:0,rad:1};
const mood=()=>MB[S.mood], stage=()=>STAGES[S.stage];
const orbitRot=[0,1,2].map(i=>({rx:i*1.1+.7,ry:i*.7,rz:i*.5,sp:[.35+i*.22,.2+i*.15,.1]}));
const waves=[]; for(let i=0;i<8;i++) waves.push({on:false,age:0,life:1.6,amp:1,sp:3,rx:0,ry:0,rz:0});
const ARC_MAX=7,SEG=14,arcBuf=new Float32Array(ARC_MAX*SEG*6); let cageX=.2,cageY=.5,galRot=.4,bodyRY=.6,starRot=0,rigRX=0,rigRY=0,rigX=0,rigY=0;

function emit(){ S.listeners.forEach(f=>{ try{ f(getState()); }catch(e){} }); }
function getState(){ return {mood:S.mood,stage:S.stage+1,stageName:stage().n,level:S.level,name:C().name,music:Mus.genre,affection:C().aff,energy:+C().energy.toFixed(2),energyState:enState().name,path:(path()||{}).n||null}; }

function applyColors(){
 const m=mood(),L=stage(),lc=hex2rgb(L.col);
 t1=m.c[0].slice(); t2=mixc(m.c[1],lc,.22+.08*S.stage/6); t3=mixc(m.c[2],lc,.15);
 const pth=path(); if(pth){ const pc=hex2rgb(pth.col); t2=mixc(t2,pc,.14); t3=mixc(t3,pc,.08); }
 { const sk=SKN.tint(t1,t2,t3); t1=sk[0]; t2=sk[1]; t3=sk[2]; }
 if(S.mood==='transform') t3=[1,1,1];
 UI.colors(rgb2hex(t2),rgb2hex(t3),t2);
}
function sayWith(txt,o){ o=o||{}; S.tId++; UI.say(txt,o); if(C().speak&&!o.silent) speak(txt); }
function speak(txt){
 try{ if(!window.speechSynthesis||App.sfxOn()===false) return; const u=new SpeechSynthesisUtterance(txt.replace(/[«»]/g,'')); u.lang='ru-RU';
  const vs=speechSynthesis.getVoices().filter(v=>/^ru/i.test(v.lang)); if(vs.length) u.voice=vs[0]; u.pitch=1.55; u.rate=1.08; u.volume=.8;
  speechSynthesis.cancel(); speechSynthesis.speak(u); }catch(e){}
}
function setMood(key,o){
 o=o||{}; const m=MB[key]; if(!m||(S.tr&&key!=='transform'&&!o.force)) return;
 const changed=S.mood!==key; S.mood=key; S.moodUntil=performance.now()+(o.hold||rnd(9,18))*1000;
 Object.assign(tgt,m.p); applyColors(); Aud.tune(m.a,stage(),!!o.fast);
 if(changed||o.say){ if(!o.quiet) sayWith(o.text||pick(m.lines)); }
 UI.mood(m.name,key);
 if(o.voice!==false&&(changed||o.voice)) Aud.play(m.voice,stage());
 if(key==='joy'||key==='ecstasy'||key==='pride'||key==='laugh') for(let i=0;i<(key==='ecstasy'?3:1);i++) setTimeout(()=>spawnWave(.9),i*180);
 if(changed){ if(key==='anger'||key==='rage') spikeBoost=Math.max(spikeBoost,.4); emit(); C().mood=key; saveSoon(); }
}
function pickNext(){
 const w=Object.assign({},DRIFT[S.mood]||{calm:1}), tr=C().traits;
 if(w.anger!=null) w.anger*=.4+tr.sass*1.4; if(w.laugh!=null) w.laugh*=.4+tr.humor*1.4; if(w.tender!=null) w.tender*=.4+tr.warmth*1.4;
 let tot=0; for(const k in w) tot+=w[k]; let r=Math.random()*tot; for(const k in w){ r-=w[k]; if(r<=0) return k; } return 'calm';
}
const rnd3=()=>[Math.random()*2-1,Math.random()*2-1,Math.random()*2-1];
function randUnit(){ const u=Math.random()*2-1,a=Math.random()*6.2832,s=Math.sqrt(1-u*u); return [s*Math.cos(a),u,s*Math.sin(a)]; }
function rebuildArcs(k,hint){
 const n=Math.min(ARC_MAX,Math.max(0,Math.round(k*ARC_MAX))); let idx=0;
 for(let a=0;a<n;a++){
  let dir=randUnit(); if(hint&&Math.random()<.6){ const h=randUnit(); dir=[hint[0]+h[0]*.45,hint[1]+h[1]*.45,hint[2]+h[2]*.45]; const l=Math.hypot(dir[0],dir[1],dir[2])||1; dir=dir.map(x=>x/l); }
  const r0=1.02+Math.random()*.2*k, r1=1.5+Math.random()*1.3, j=randUnit();
  const st=dir.map(x=>x*r0), en=[dir[0]*r1+j[0]*.45,dir[1]*r1+j[1]*.45,dir[2]*r1+j[2]*.45]; let prev=st;
  for(let s=1;s<=SEG;s++){ const t=s/SEG, jj=randUnit(), amp=.13*Math.sin(t*Math.PI)+.03;
   const q=[st[0]+(en[0]-st[0])*t+jj[0]*amp, st[1]+(en[1]-st[1])*t+jj[1]*amp, st[2]+(en[2]-st[2])*t+jj[2]*amp];
   arcBuf[idx++]=prev[0];arcBuf[idx++]=prev[1];arcBuf[idx++]=prev[2];arcBuf[idx++]=q[0];arcBuf[idx++]=q[1];arcBuf[idx++]=q[2]; prev=q; }
 }
 GLR.setArcs(arcBuf,idx/3);
}
function spawnWave(amp,life){
 const w=waves.find(x=>!x.on)||waves[0]; w.on=true; w.age=0; w.life=life||1.7; w.amp=amp==null?1:amp; w.sp=rnd(2.2,3.6); w.rx=rnd(0,3.14); w.ry=rnd(0,3.14); w.rz=rnd(0,3.14);
}
function pulse(amp){ kick=Math.max(kick,amp==null?1:amp); spawnWave(amp==null?1:amp); Aud.play('thump',stage()); }
/* ОРБИТА: тихая волна и толчок ядра — без собственного звука «удара» (звук играет кокпит) */
function wave(amp){ amp=amp==null?.5:amp; kick=Math.max(kick,amp*.7); spawnWave(amp); }

/* ───────── ЭВОЛЮЦИЯ ПО УРОВНЮ ПРИЛОЖЕНИЯ ───────── */
function transform(toStage,up){
 if(S.tr) return; S.tr={t:0,dur:3,to:clamp(toStage==null?S.stage:toStage,0,STAGES.length-1),up:!!up,done:false};
 setMood('transform',{force:true,hold:4,fast:true,quiet:true,voice:false});
 if(performance.now()-(S.fanT||0)>6000) Aud.play(up&&C().prideSfx?'fanfare':'riser',STAGES[S.tr.to]);
 sayWith(up?'Рост. Я становлюсь другим.':'Распадаюсь. Собираюсь заново.');
}
function syncLevel(initial){
 const lv=App.level(), st=stageOf(lv); S.level=lv;
 if(initial){ S.stage=st; C().stage=st; return; }
 if(performance.now()<(S.previewUntil||0)) return;
 if(st!==S.stage&&!S.tr){ transform(st,st>S.stage); }
 else UI.level();
}
function previewStage(i){ S.previewUntil=performance.now()+25000; transform(clamp(i,0,STAGES.length-1),i>S.stage); }

/* ───────── РЕАКЦИИ НА СОБЫТИЯ ПРИЛОЖЕНИЯ ───────── */
function react(type){
 const now=performance.now(), C0=C(); if(S.tr&&type!=='levelup') return;
 if(type==='xp'){
  S.xpBurst=S.xpBurst.filter(t=>now-t<25000); S.xpBurst.push(now); C0.aff=clamp(C0.aff+.01,0,1);
  const n=S.xpBurst.length;
  /* слова скажет actionDone: реплика привязана к фактам (рекорд, серия, масштаб) */
  if(n>=4) setMood('ecstasy',{hold:8,quiet:true,voice:true});
  else if(n>=2) setMood('joy',{hold:8,quiet:true,voice:true});
  else { setMood(Math.random()<.35?'laugh':'joy',{hold:6,quiet:true,voice:true}); }
  spawnWave(.7);
 }else if(type==='levelup'){ /* стадия обновится опросом; сразу — радость */
  if(!S.tr) setMood('pride',{hold:10,say:true,text:'Новый уровень! Я это почувствовало.',voice:false}); if(C0.prideSfx){ Aud.play('fanfare',stage()); S.fanT=performance.now(); } flash=Math.max(flash,.8); spawnWave(1.2); setTimeout(()=>spawnWave(.9),180);
 }else if(type==='ach'){ if(C0.prideSfx){ Aud.play('fanfare',stage()); S.fanT=performance.now(); } setMood('pride',{hold:9,say:true,text:pick(['Достижение! Горжусь.','Зарабатываем трофеи, да?']),voice:false}); flash=.7; spawnWave(1);
 }else if(type==='chest'){ setMood('ecstasy',{hold:7,say:true,text:'Сундук! Что внутри?!',voice:true});
 }else if(type==='coin'){ setMood('playful',{hold:6,say:true,voice:false,text:'Звенит. Люблю звон.'}); Aud.play('coin',stage());
 }else if(type==='hit'){ setMood('anger',{hold:7,say:true,text:'Получили по носу. Отвечаем.',voice:true});
 }else if(type==='err'){ setMood('anxious',{hold:6,say:true,text:'Что-то не получилось. Давай ещё раз.',voice:true});
 }else if(type==='rest'){ setMood('tender',{hold:12,say:true,text:'Отдых. Это тоже часть плана.',voice:false});
 }else if(type==='timer'){ setMood('curious',{hold:8,say:true,text:'Таймер. Время ушло.',voice:true}); }
 S.lastAct=now;
}
const snap={xp:null,done:null,streak:null,ids:null};
function pollApp(){
 const xp=App.xp(), done=App.total()-App.open().length, st=App.streak();
 if(snap.xp!=null){
  if(xp>snap.xp){ S.lastAct=performance.now(); const d=xp-snap.xp;
   if(d<=500){ let kind='create'; try{ const nid=state.completedToday.filter(i=>!(snap.ids||[]).includes(i)); const q=nid.length&&state.quests.find(x=>x.id===nid[0]);
     if(q) kind=(q.goal||q.goalId||q.goal_id)?'strategy':(KIND_BY_ATTR[q.attr]||'create'); }catch(e){} actionDone(d,kind); } }
  if(App.total()>0&&App.open().length===0&&done>snap.done&&!S.tr){ setMood('pride',{hold:12,say:true,text:pick(SAY.allDone),voice:true}); spawnWave(1.2); }
  if(st>snap.streak&&st>0&&(st%3===0||st%7===0)&&!S.tr) sayWith(pick(SAY.streak).replace('{n}',st));
 }
 snap.xp=xp; snap.done=done; snap.streak=st; try{ snap.ids=state.completedToday.slice(); }catch(e){} syncVol(); syncLevel(false);
}
function wrapSound(){
 const prev=window.playSound; if(typeof prev!=='function'||prev.__core) return;
 const w=function(type){
  const pure=type==='levelup'||type==='ach';
  if(!(pure&&C().prideSfx&&App.sfxOn())) { try{ prev.apply(this,arguments); }catch(e){} }
  try{ if(['xp','levelup','ach','chest','coin','hit','err','rest','timer'].includes(type)) react(type); }catch(e){}
 };
 w.__core=true; window.playSound=w;
}

/* ───────── ПОВЕДЕНИЕ САМО ПО СЕБЕ ───────── */
const hour=()=>new Date().getHours();
function timeLine(){ const h=hour(); return pick(h<5?SAY.night:h<11?SAY.morning:h<17?SAY.day:h<23?SAY.evening:SAY.night); }
function contextLine(){
 const open=App.open(), n=open.length, tot=App.total(), st=App.streak(), r=Math.random();
 if(tot&&n===0) return pick(SAY.allDone);
 if(st>=3&&r<.25) return pick(SAY.streak).replace('{n}',st);
 if(n&&r<.5) return 'Осталось миссий: '+n+'. Следующая: «'+String(open[0].name).slice(0,42)+'».';
 if(r<.7) return timeLine();
 return pick(SAY.idle);
}
let jokeBag=[];
function tellJoke(){
 if(!jokeBag.length) jokeBag=JOKES.map((_,i)=>i).sort(()=>Math.random()-.5);
 const j=JOKES[jokeBag.pop()]; C().jokes++; saveSoon(); S.lastAct=performance.now();
 setMood('curious',{hold:12,voice:false,quiet:true}); sayWith(j,{long:true});
 const wait=Math.min(9000,1800+j.length*38); clearTimeout(S.jokeT);
 S.jokeT=setTimeout(()=>{ if(S.tr) return; setMood('laugh',{hold:8,voice:false,quiet:true,force:false}); const ts=Aud.Laugh.play(stage(),{n:5+(Math.random()*4|0),giggle:Math.random()<.3});
  if(ts&&ts.forEach) ts.forEach(d=>setTimeout(()=>{ kick=Math.max(kick,.55); shake=.5; },Math.max(0,d*1000)));
  if(Math.random()<.6) setTimeout(()=>sayWith(pick(LAUGH_BACK)),1300); },wait);
 return j;
}
function laughNow(){ setMood('laugh',{hold:7,voice:false,say:true}); const ts=Aud.Laugh.play(stage(),{n:6,giggle:Math.random()<.35}); if(ts&&ts.forEach) ts.forEach(d=>setTimeout(()=>{ kick=Math.max(kick,.55); shake=.5; },Math.max(0,d*1000))); }
function autonomy(now){
 if(S.tr||!C().auto) return; const idle=(now-S.lastAct)/1000, c=C();
 const musicLock=Mus.playing&&c.mauto;
 if(now>S.moodUntil&&!Sing.active&&!musicLock){
  let n=pickNext(); if(idle>40&&Math.random()<.6) n='sleep'; if(idle>25&&S.mood!=='sleep'&&Math.random()<.4) n=pick(['curious','calm','tender']);
  setMood(n,{voice:Math.random()<.3&&idle<90});
 } else if(now>S.moodUntil&&musicLock){ S.moodUntil=now+30000; }
 if(now>S.nextAct){
  S.nextAct=now+rnd(7000,16000); if(S.mood==='sleep'||musicLock&&Math.random()<.6) return; const a=Math.random();
  if(a<.3){ spawnWave(.7); } else if(a<.55){ galFlash=1; } else if(a<.8){ auto.look=now+rnd(2500,4500); auto.x=rnd(-1,1); auto.y=rnd(-.6,.6); }
  else { kick=.8; flash=.5; rebuildArcs(.5); }
 }
 /* болтовня по собственной инициативе */
 if(initK()>0&&now>S.nextTalk&&!Sing.active&&!LF.busy&&idle<600&&!document.hidden&&S.mood!=='sleep'){
  S.nextTalk=now+rnd(70000,160000)/initK();
  if(Math.random()<.22*(.5+c.traits.humor)) tellJoke(); else sayWith(contextLine());
 }
}

/* ───────── ПЕНИЕ, МУЗЫКА ───────── */
Sing.vars=()=>({n:C().name,lv:App.level(),st:App.streak(),xp:App.today()});
Sing.stage=stage;
Sing.onEvent=e=>{
 if(e.type==='start'){ S.lyric=e; setMood(e.mood,{hold:e.dur+6,voice:false,quiet:true,fast:true}); UI.lyric(e); }
 else if(e.type==='line'){ spawnWave(.5); UI.lyric(e); }
 else if(e.type==='syl'){ kick=Math.max(kick,.35); flash=Math.max(flash,.08); UI.lyric(e); }
 else if(e.type==='end'){ S.lyric=null; UI.lyric(e); S.moodUntil=performance.now()+6000; }
};
function songFor(){ const m=S.mood,map={pride:'hymn',joy:'march',tender:'lull',sleep:'lull',sad:'lull',curious:'focus',calm:'focus',anger:'rap',rage:'rap',bliss:'bliss',laugh:'march',playful:'march',ecstasy:'march'}; return map[m]||'focus'; }
function sing(key){
 if(App.sfxOn()===false){ unmute(); }
 const k=SONGS[key]?key:songFor(); C().songs++; saveSoon(); S.lastAct=performance.now();
 const r=Sing.perform(k,{vol:Mus.playing?.8:1}); if(r) sayWith('♪ '+r.name,{silent:true}); return r;
}
function unmute(){ try{ if(!state.sfx.on){ const b=document.getElementById('sndBtn'); if(b) b.click(); else state.sfx.on=true; } syncVol(); }catch(e){} }
function syncVol(){ Aud.setVolume(App.sfxVol()*clamp(C().vol,0,1.5),!App.sfxOn()); }
function playMusic(g){
 if(!App.sfxOn()) unmute(); const c=C(); g=g||c.genre; if(!GENRES.some(x=>x.k===g)) g='lofi';
 syncVol(); if(!Mus.start(g)) return false; Mus.setVol(c.mvol); c.genre=g; saveSoon();
 if(c.mauto){ const gm=GENRES.find(x=>x.k===g).mood; setMood(gm,{hold:600,voice:false,fast:false,quiet:false,text:pick(MB[gm].lines)}); }
 UI.music(); emit(); return true;
}
function stopMusic(){ Mus.stop(); UI.music(); emit(); S.moodUntil=performance.now()+4000; }
Mus.onBeat=(kind,v)=>{
 if(kind==='kick'){ musKick=Math.max(musKick,Math.min(1,v)); }
 else if(kind==='snare'){ flash=Math.max(flash,.12*v); }
 else if(kind==='drop'){ kick=1; flash=1; spawnWave(1.3); setTimeout(()=>spawnWave(1),120); setTimeout(()=>spawnWave(.8),260); if(S.mood!=='rage') setMood('rage',{hold:60,voice:false,quiet:true}); }
 else if(kind==='bar'){ spawnWave(.5); } else if(kind==='note'){ flash=Math.max(flash,.1); }
};

/* ───────── ВЗАИМОДЕЙСТВИЕ ───────── */
function onPointer(e,canvas,kind){
 const r=canvas.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*2-1, y=-((e.clientY-r.top)/r.height*2-1);
 if(kind==='move'&&ptr.has){ ptr.vx=x-ptr.nx; ptr.vy=y-ptr.ny; } ptr.nx=x; ptr.ny=y; ptr.has=true; S.lastAct=performance.now();
}
function probe(){ const h=GLR.hit(ptr.nx,ptr.ny); ptr.inside=!!(h&&h.inside); if(ptr.inside){ ptr.dir=h.dir; ptr.rad=h.rad; } return h; }
function poke(){
 const now=performance.now(); S.pokes=S.pokes.filter(t=>now-t<3200); S.pokes.push(now);
 kick=1; spikeBoost=Math.min(1,spikeBoost+.35); flash=Math.max(flash,.35); spawnWave(.6); Aud.play('thump',stage()); S.strokeT=0;
 const c=C(); c.aff=clamp(c.aff-.01,0,1); c.traits.sass=clamp(c.traits.sass+.004,0,1);
 const n=S.pokes.length,m=S.mood;
 if(m==='sleep'){ setMood('curious',{hold:8,voice:true,say:true,fast:true,text:'Кто-то коснулся. Просыпаюсь.'}); }
 else if(m==='anger'&&n>=3){ setMood('rage',{hold:10,voice:true,say:true,fast:true}); }
 else if(m==='rage'){ S.moodUntil=now+8000; rebuildArcs(1,ptr.dir); }
 else if(n>=5){ setMood('anger',{hold:10,voice:true,say:true,fast:true,text:'Хватит тыкать. Я предупреждаю.'}); }
 else if(m==='playful'||m==='joy'||m==='ecstasy'||m==='laugh'||m==='bliss'){ Aud.play('trill',stage()); }
 else { const r=Math.random(); if(r<.18) laughNow(); else if(r<.5) setMood(pick(['playful','curious','joy']),{hold:8,say:true,fast:true,text:pick(SAY.poke)}); else Aud.play('chirp',stage()); }
 rebuildArcs(Math.max(.3,cur.arc),ptr.dir);
}

/* ───────── ГЛАВНЫЙ ЦИКЛ ───────── */
const KEYS_LV=['fil','bris','part','win','irid','gal','cage','rings'];
let tPrev=performance.now(), hudT=0, lastDraw=0, running=true;
const RR={orbits:[{},{},{}],waves:[],touch:[0,1,0,0]};
/* активность пользователя на странице: от неё зависит частота кадров мини-сферы */
let pageAct=performance.now(); ['pointerdown','pointermove','keydown','wheel','touchstart'].forEach(ev=>addEventListener(ev,()=>{pageAct=performance.now();},{passive:true,capture:true}));
function frame(now){
 /* холст скрыт (режим «Только миссии», панель ИИ): не будим главный поток 60 раз в секунду, проверяем раз в 100 мс */
 if(S.vis===false&&!document.hidden&&running){ tPrev=now; setTimeout(()=>requestAnimationFrame(frame),100); return; }
 requestAnimationFrame(frame);
 if(document.hidden||!running) { tPrev=now; return; }
 if(window.__rsBusy&&S.mode==='mini'){ tPrev=now; return; }
 const miniOnly=S.mode==='mini';
 /* мини-сфера: 33 к/с, пока с ней взаимодействуют, играет звук или идёт превращение; ~24 к/с в обычном простое; ~12 к/с, если пользователя нет 20+ секунд.
    Анимация считается по реальному времени (dt), поэтому скорость движения не меняется, только плавность. */
 if(miniOnly){ const live=S.tr||ptr.down||ptr.inside||Mus.playing||Sing.active, gap=live?30:(now-pageAct>20000?83:42); if(now-lastDraw<gap) return; }
 lastDraw=now;
 let dt=Math.min((now-tPrev)/1000,.05); tPrev=now; T+=dt;
 const m=mood(), L=stage(), trn=S.tr;
 if(trn){
  trn.t+=dt; const k=trn.t/trn.dur, mid=.47;
  dissolve=k<mid?Math.pow(k/mid,1.4):1-Math.pow((k-mid)/(1-mid),1.2); burst=1.8*Math.sin(Math.PI*clamp(k,0,1));
  flash=Math.max(flash,Math.exp(-Math.pow((k-mid)*7,2))*.9);
  if(!trn.done&&k>=mid){ trn.done=true; S.stage=trn.to; if(trn.to===STAGES.length-1) setTimeout(()=>unlock('summit'),3600); C().stage=trn.to; applyColors(); Aud.tune(MB.transform.a,stage(),true); UI.level(); emit(); saveSoon();
   spawnWave(1.2); setTimeout(()=>spawnWave(.9),150); setTimeout(()=>spawnWave(.7),320); }
  if(k>=1){ S.tr=null; dissolve=0; burst=0; setMood(trn.up?'pride':'joy',{hold:12,voice:false,quiet:!trn.up,force:true});
   if(trn.up) sayWith('Стадия «'+stage().n+'». '+stage().note); }
 }
 autonomy(now); tickLife(dt,now);
 const f=1-Math.exp(-(S.tr?5:2.4)*dt); for(const k of KEYS) cur[k]+=(tgt[k]-cur[k])*f;
 const lf=1-Math.exp(-1.8*dt); for(const k of KEYS_LV) lvCur[k]+=((L[k]||0)-lvCur[k])*lf;
 const cf=1-Math.exp(-3*dt); for(let i=0;i<3;i++){ c1[i]+=(t1[i]-c1[i])*cf; c2[i]+=(t2[i]-c2[i])*cf; c3[i]+=(t3[i]-c3[i])*cf; }
 kick*=Math.exp(-3.2*dt); spikeBoost*=Math.exp(-.9*dt); flash*=Math.exp(-4*dt); galFlash*=Math.exp(-.55*dt); shake*=Math.exp(-5*dt); musKick*=Math.exp(-6*dt);
 /* музыка влияет на форму */
 const lvl=Mus.playing||Sing.active?Aud.level():0; musLvl+=(lvl-musLvl)*(1-Math.exp(-8*dt));
 const isAng=S.mood==='anger'||S.mood==='rage';
 breath+=dt*(.9+cur.en*.7)*(S.mood==='sleep'?.45:1);
 const hb=isAng?Math.pow(Math.max(0,Math.sin(T*(S.mood==='rage'?7.5:4.2))),6)*.05:0;
 const kk=Math.max(kick,musKick*.7);
 const pulseK=1+Math.sin(breath*Math.PI*2/3.5)*.018*cur.en+hb+kk*.09+musLvl*.12;
 ph+=dt*cur.speed*(1+kk*1.5+musLvl*2); pph+=dt*(.3+cur.speed*.55);
 /* курсор */
 ptr.vx*=.85; ptr.vy*=.85; ptr.speed=Math.hypot(ptr.vx,ptr.vy);
 if(ptr.has) probe();
 const wantTouch=ptr.has&&ptr.inside&&(ptr.down||['anger','rage','tender','curious','playful'].includes(S.mood))?1:0;
 touchAmt+=(wantTouch-touchAmt)*(1-Math.exp(-8*dt));
 RR.touch[0]=ptr.dir[0];RR.touch[1]=ptr.dir[1];RR.touch[2]=ptr.dir[2];RR.touch[3]=touchAmt*(ptr.down?.22:.1)*(S.mood==='tender'?-.6:1);
 if(ptr.down&&ptr.inside&&ptr.speed>.004){
  S.strokeT+=dt; const c=C(); c.aff=clamp(c.aff+dt*.04,0,1); c.traits.warmth=clamp(c.traits.warmth+dt*.0008,0,1);
  if(S.strokeT>1.4&&!isAng&&S.mood!=='tender'){ setMood('tender',{hold:14,voice:true,say:true}); }
  if(S.mood==='tender'&&Math.floor(S.strokeT*.4)!==Math.floor((S.strokeT-dt)*.4)) Aud.play('purr',stage());
 } else if(!ptr.down) S.strokeT=Math.max(0,S.strokeT-dt);
 C().aff=clamp(C().aff-dt*.0015,0,1);
 /* наклон: к курсору или от него */
 let tx=ptr.has?ptr.nx:0, ty=ptr.has?ptr.ny:0; if(now<auto.look){ tx=auto.x; ty=auto.y; }
 const lean=ptr.has||now<auto.look?m.lean:0;
 const af=1-Math.exp(-3*dt); rigRX+=((-clamp(ty*.32*lean,-.4,.4))-rigRX)*af; rigRY+=((clamp(-tx*.32*lean,-.4,.4))-rigRY)*af;
 let ox=0,oy=0;
 if(S.mood==='playful'&&ptr.has&&!ptr.down&&S.mode==='big'){ ox=-tx*.45; oy=-ty*.3; }
 if(S.mood==='curious'&&ptr.has&&S.mode==='big'){ ox=tx*.18; oy=ty*.12; }
 if(S.mood==='fear'||S.mood==='anxious'){ ox=Math.sin(T*47)*.02*cur.jit*40; oy=Math.cos(T*53)*.02*cur.jit*40; }
 if(S.mood==='rage'){ ox+=Math.sin(T*31)*.025; oy+=Math.cos(T*27)*.02; }
 ox+=Math.sin(T*38)*.04*shake; oy+=Math.cos(T*33)*.04*shake;
 if(Mus.playing){ sway+=dt*Math.PI*2*(Mus.info().bpm/60)/4; ox+=Math.sin(sway)*.06*(S.mood==='rage'?1.4:1); oy+=Math.abs(Math.sin(sway*2))*.05*musKick; }
 const bob=Math.sin(T*.8)*.04*cur.en;
 const ff=1-Math.exp(-4*dt); rigX+=(ox-rigX)*ff; rigY+=((oy+bob)+(S.mood==='sad'?-.08:0)-rigY)*ff;
 bodyRY+=dt*cur.rot; starRot+=dt*.008; galRot+=dt*.15; cageY-=dt*.12; cageX+=dt*.07;
 const bodyRX=Math.sin(T*.21)*.22;
 const scT=cur.sc*(S.tr?(1-.18*Math.sin(Math.PI*clamp(S.tr.t/S.tr.dur,0,1))):1);
 /* значения для шейдеров */
 const flk=cur.flick>.02?(Math.sin(T*43)*Math.sin(T*97)>.55?1-cur.flick*.85:1):1;
 if(SKN.step(dt)){ applyColors(); try{ SKS.onSkin(SKN.api.current()); }catch(e){} }
 const SKo=SKN.out;
 const spike=(cur.spike+spikeBoost*.18+(S.mood==='fear'?.04:0))*lvCur.bris;
 orbitRot.forEach((o,i)=>{ o.rx+=dt*o.sp[0]*(1+cur.rot); o.ry+=dt*o.sp[1]; o.rz+=dt*o.sp[2];
  const q=RR.orbits[i]; q.rx=o.rx;q.ry=o.ry;q.rz=o.rz;q.r=1.58+i*.26;q.op=clamp(lvCur.rings+clamp((LF.eV-.7)*3.3,0,1)-i,0,1)*(.34+cur.ring*.3)*(1-dissolve); });
 RR.waves.length=0;
 for(const w of waves){ if(!w.on) continue; w.age+=dt; const k=w.age/w.life; if(k>=1){ w.on=false; continue; }
  RR.waves.push({rx:w.rx,ry:w.ry,rz:w.rz,s:.9+k*w.sp*(1.5-.5*k)*scT,op:Math.pow(1-k,2)*.85*w.amp}); }
 if(cur.ring>.25&&!S.tr&&T-(S.lastRing||0)>1.4/(cur.ring+.2)){ S.lastRing=T; spawnWave(.45+cur.ring*.3,1.6); }
 const arcK=clamp(cur.arc+(ptr.down&&ptr.inside?.35:0)+flash*.3,0,1);
 if(arcK>.04&&T-lastArc>.07-arcK*.03){ lastArc=T; rebuildArcs(arcK,ptr.inside?ptr.dir:null); RR.arcOp=.5+Math.random()*.5; }
 else if(arcK<=.04&&T-lastArc>.12){ GLR.setArcs(arcBuf,0); }
 const bigK=(S.mode==='mini'?1.5:1.28)*(1-.07*lvCur.rings);
 Object.assign(RR,{time:T,ph,amp:cur.amp*(1+kick*.5+musLvl*.6)*SKo.amp,freq:cur.freq*SKo.freq,spike:spike*SKo.spike,sharp:cur.sharp,sfreq:cur.sfreq,jit:cur.jit+LF.overload*.008,pulse:pulseK,
  energy:cur.en*cur.glow*SKo.glow*.8*flk*(1+flash*.4)*(1+musLvl*.5)*(.72+.55*LF.eV)*(1+LF.overload*.2*Math.sin(T*38)),fres:cur.fres*SKo.fres,fil:lvCur.fil*(cur.fil+.3)*1.1*SKo.fil,irid:clamp(cur.irid*(.4+lvCur.irid*.8)*SKo.irid,0,1),
  dissolve,win:clamp(lvCur.win+SKo.win,0,.85),flash:flash*.6,tip:clamp(spike*4.5,0,1.2),c1,c2,c3,
  rigX:rigX*bigK,rigY:rigY*bigK,rigRX,rigRY,rigS:bigK,bodyRY,bodyRX,bodyS:scT,
  corePulse:pulseK*(.98+.04*Math.sin(T*2)),coreAmt:cur.glow*(.55+.45*cur.en)*(1+flash),pph,pw:cur.pw,pshell:cur.pshell+kick*.08,burst,kick:kk,
  partAlpha:Math.max(clamp(.18+.8*lvCur.part*Math.min(cur.ps,1.2),0,1),SKo.pm)*(1-dissolve*.2),
  partCount:Math.floor(GLR.NP*Math.max(clamp(.15+lvCur.part*.85*Math.min(1,.45+cur.ps*.6)+burst*.5,.1,1),SKo.pc)),
  galPh:T*.35+LF.torSpin*.22,galAlpha:clamp(lvCur.gal*.85+galFlash*.9+LF.torAct*.85,0,1)*(1-dissolve*.7),galRot,
  haloS:S.mode==='mini'?1.9:2.3,haloG:clamp(.28*cur.en*cur.glow*(1+flash*.5)+burst*.15,0,1),starRot,torAlpha:Math.max(.5*LF.torAct*(1-dissolve),clamp(.3+.7*clamp((LF.eV-.15)/.6,0,1),0,1)*(1-dissolve)*(.45+.25*Math.min(1,cur.glow))),torPh:LF.torPh,torPp:LF.torPp,torR:(.5+LF.torAct*LF.torAct*(3-2*LF.torAct)*(S.mode==='mini'?1.05:1.2))*(1+.03*LF.torAct*Math.sin(T*3)),torTwist:3+LF.torAct*3,torRx:.35+LF.torAct*.32+Math.sin(T*.25)*.15,torRz:Math.cos(T*.2)*.2,torAct:LF.torAct,torSpin:LF.torSpin,torLag:clamp(LF.torW/8,.15,1),
  cageOp:Math.max(lvCur.cage*(.12+cur.ring*.08),SKo.cm)*(1-dissolve),skin:SKo,cageX,cageY,arcOp:RR.arcOp||.8});
 GLR.draw(RR);
 hudT+=dt; if(hudT>.25){ hudT=0; UI.meters(cur,C().aff,spike,LF.eV,enState().name); }
}
