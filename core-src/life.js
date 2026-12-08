/* ───────── ЖИВАЯ СИСТЕМА: энергия, пути, память, секреты, жесты, диалог ───────── */
const EN_FLOOR=.2;   /* энергия никогда не падает ниже этого порога: за паузу не наказываем */
const LF={eV:.45,torPh:0,torPp:0,torBoost:0,torDir:1,torDirT:1,torCharge:0,torAct:0,torW:0,torSpin:0,overload:0,recover:0,burstXP:0,maxF:false,info:{},unlNow:false,
 innerN:0,lastTap:0,lastShake:0,lastAcc:null,motionAsked:false,hold:{on:false,t:0,fired:false,sec:false},busy:false,asking:false,resetArm:0};
const PATHS=[
 {k:'create',n:'Созидатель',col:'#ff9a3c'},{k:'explore',n:'Исследователь',col:'#3cc8ff'},
 {k:'strategy',n:'Стратег',col:'#8f7bff'},{k:'idea',n:'Творец',col:'#ff4fd8'},{k:'change',n:'Преобразователь',col:'#3cff9a'}];
/* атрибуты миссий приложения → пути */
const KIND_BY_ATTR={STR:'change',INT:'explore',CHA:'idea',PRO:'create'};
const SECRETS={
 night:{n:'Ночной хранитель',l:'Ночью даже тишина звучит иначе. Вы тоже не спите?'},
 return3:{n:'Возвращение',l:'Система вас помнит, сколько бы ни прошло времени.'},
 series:{n:'Серия',l:'Пять действий за день. Таких дней немного.'},
 resonance:{n:'Резонанс',l:'Вы нашли частоту, на которой мы звучим одинаково.'},
 inner:{n:'Внутренний свет',l:'Вы заглянули внутрь. Там не пусто.'},
 mission:{n:'Союзник',l:'Вдвоём получается быстрее. Запоминаю.'},
 record:{n:'Рекорд',l:'Новый личный рекорд. Дата сохранена.'},
 ambition:{n:'Масштаб',l:'Большие цели начинаются с честного первого шага.'},
 shake:{n:'Встряска',l:'Вы встряхнули реальность. Она не обиделась.'},
 summit:{n:'Вершина',l:'Абсолют. Дальше только новые горизонты.'}};
const POOL={
 first:['Первое действие дня есть. Начало всегда самое тяжёлое, и оно позади.','Сегодня вы не стали откладывать. Кажется, мы начинаем понимать друг друга.'],
 many:['Уже {n} за сегодня. Темп набран.','{n} действий за день. Конфигурация реальности заметно меняется.'],
 task:['Вот это уже интересно. Вы не просто собирались, а сделали.','Мне нравится, когда наши планы обретают форму.','Отмечено. Шаг небольшой, но вектор верный.'],
 big:['Вы только что изменили конфигурацию нашей реальности. Посмотрите, что мы построили.','Это не мелочь. Фиксирую: сегодня сдвинулось что-то большое.'],
 record:['Личный рекорд: {n} за день, прежний был {p}. Запоминаю дату.'],
 streak:['{n} дней подряд. Без шума, но очень убедительно.'],
 path:['Формируется путь «{p}»: именно он чаще всего в ваших действиях.'],
 ret0:['Вы вернулись. Продолжим с того места, где остановились.','Привет. Я здесь, всё на месте.'],
 ret1:['Давно не виделись. Сцену устраивать не стану: рада, что вы здесь.','С возвращением. Начнём с чего-нибудь небольшого?'],
 ret2:['{d} дн. тишины. Ничего не потеряно: я помню всё и никуда не делась.','Возвращение отмечено. Начнём с малого, без счёта обид.'],
 first_ever:['Первое пробуждение. Давайте знакомиться: чем больше вы действуете, тем яснее я становлюсь.'],
 idle:['Может, начнём с одного маленького шага?','Тихо тут. Подкинуть небольшое дело минут на пять?','Необязательно сегодня покорять вселенную. Иногда достаточно сдвинуть одну маленькую планету.'],
 goal:['О, это мне нравится. Масштаб достойный. Давайте разложим идею на шаги.'],
 struggle:['Мы не потеряли направление. Просто сейчас сложный участок маршрута.','Достаточно сдвинуть одну маленькую планету. Остальное подтянется.'],
 overload:['Энергии слишком много, она бьёт через край. Дайте минуту, стабилизируюсь.'],
 recov:['Стабилизируюсь. Всё хорошо, продолжаем в спокойном темпе.'],
 mission:['Миссия принята: закрыть одну задачу. Сделаем вместе.','Совместная миссия: один небольшой результат. Без спешки.','Цель на сейчас: первый шаг. Он решает больше, чем кажется.'],
 missionDone:['Миссия выполнена. Вместе получается убедительнее.'],
 burst:['Всплеск! Вот так выглядит чистая энергия.','Хлопок в центре. Всё внутри подпрыгнуло.'],
 hold:['Удержание принято. Втягиваю энергию в центр.','Вихрь запущен. Не отпускайте, смотрите на тор.'],
 shake:['Ого, тряска! Я не против, но предупреждайте.','Всё перемешалось. Собираюсь обратно.']};
const WD=['в воскресенье','в понедельник','во вторник','в среду','в четверг','в пятницу','в субботу'];
const dk=ms=>{const x=new Date(ms);return x.getFullYear()+'-'+(x.getMonth()+1)+'-'+x.getDate();};
const fmt=(s,o)=>s.replace(/\{(\w+)\}/g,(m,k)=>o&&o[k]!=null?o[k]:'');
const KI=PATHS.map(p=>p.k);
/* история хранится компактно: [время, xp, индекс пути] */
const H=()=>C().hist;

function path(){ const c=C(); let tot=0,b=null,m=0; PATHS.forEach(p=>{const v=c.kinds[p.k]||0; tot+=v; if(v>m){m=v;b=p;}}); return tot>=60?b:null; }
function enState(){
 const c=C();
 if(S.tr) return {k:'transform',name:'Трансформация'};
 if(LF.overload>.6) return {k:'overload',name:'Перегрузка'};
 if(LF.recover>.05||LF.overload>0) return {k:'recover',name:'Восстановление'};
 if(S.mood==='sleep') return {k:'sleep',name:'Сон'};
 if(c.energy<.3) return {k:'calm',name:'Спокойствие'};
 if(c.energy<.5) return {k:'wake',name:'Пробуждение'};
 if(c.energy<.8) return {k:'up',name:'Воодушевление'};
 return {k:'max',name:'Максимальная энергия'};
}
/* реальное действие: энергия, история, серия, путь */
function registerAction(n,kind){
 const c=C(), now=Date.now(), today=dk(now), i=LF.info={};
 if(!KI.includes(kind)) kind='create';
 c.kinds[kind]=(c.kinds[kind]||0)+n;
 c.hist.push([now,n,KI.indexOf(kind)]); if(c.hist.length>400) c.hist.splice(0,c.hist.length-400);
 const cnt=c.hist.filter(h=>dk(h[0])===today).length;
 i.today=cnt; i.first=cnt===1;
 if(c.lastDay!==today){ c.streak=(c.lastDay===dk(now-864e5))?c.streak+1:1; c.lastDay=today; i.streakNew=true; }
 if(cnt>c.record){ i.record=c.record>=2; i.prevRecord=c.record; c.record=cnt; }
 if(i.record) unlock('record');
 if(cnt>=5) unlock('series');
 c.energy=clamp(c.energy+n/600*(LF.overload>.6?.5:1),EN_FLOOR,1);
 LF.burstXP+=n; if(LF.burstXP>300&&LF.overload<=.6){ LF.overload=1; sayWith(pick(POOL.overload)); LF.unlNow=true; }
 LF.torBoost=Math.min(3,LF.torBoost+.8);
 const pb=path(); i.pathNew=!!pb&&pb.k!==c.pathK; if(pb) c.pathK=pb.k;
 if(c.mission){ c.mission=0; c.missions++; i.mission=true; unlock('mission'); }
 applyColors(); saveSoon(); UI.refresh();
}
/* реплики привязаны к фактам: рекорд, серия, масштаб */
function ctxAction(n){
 const i=LF.info||{}, p=path(), c=C();
 if(i.mission) return pick(POOL.missionDone);
 if(i.record) return fmt(pick(POOL.record),{n:i.today,p:i.prevRecord});
 if(i.streakNew&&c.streak>=3) return fmt(pick(POOL.streak),{n:c.streak});
 if(i.pathNew&&p) return fmt(pick(POOL.path),{p:p.n});
 if(LF.overload>.6) return pick(POOL.overload);
 if(n>=100) return pick(POOL.big);
 if(i.first) return pick(POOL.first);
 if(i.today>=3) return fmt(pick(POOL.many),{n:i.today});
 return pick(POOL.task);
}
/* вызывается из опроса приложения: пользователь сделал дело на n XP */
function actionDone(n,kind){
 LF.unlNow=false; registerAction(n,kind);
 const u=LF.unlNow; LF.unlNow=false;
 if(!S.tr){ setMood(n>=100?'ecstasy':'joy',{hold:7,voice:false,quiet:true}); if(!u) sayWith(ctxAction(n)); }
}
/* секреты: нельзя получить кнопкой */
function unlock(k){
 const c=C(); if(!SECRETS[k]||c.unlocked.includes(k)) return;
 c.unlocked.push(k); LF.unlNow=true; saveSoon();
 galFlash=1; flash=Math.max(flash,.8); LF.torBoost=Math.min(3,LF.torBoost+1.5);
 [0,1,2].forEach(i=>setTimeout(()=>spawnWave(1),i*160));
 Aud.play('fanfare',stage()); S.fanT=performance.now();
 sayWith('Открыто: «'+SECRETS[k].n+'». '+SECRETS[k].l); UI.refresh();
}
/* наблюдатель: только реальные данные, без выдуманных прогнозов */
function stats(){
 const c=C(), Hh=c.hist, now=Date.now(), byDay={}, wd=[0,0,0,0,0,0,0], wdSeen=[{},{},{},{},{},{},{}];
 Hh.forEach(h=>{const k=dk(h[0]); byDay[k]=1; const w=new Date(h[0]).getDay(); wd[w]+=h[1]; wdSeen[w][k]=1;});
 const days=Object.keys(byDay).length; let bestWd=null,bv=0;
 if(days>=5) wd.forEach((v,w)=>{const a=v/Math.max(1,Object.keys(wdSeen[w]).length); if(a>bv){bv=a;bestWd=w;}});
 const today=Hh.filter(h=>dk(h[0])===dk(now)).length, last=Hh.length?Hh[Hh.length-1][0]:0, lastAgo=last?Math.floor((now-last)/864e5):0;
 let top=null,tm=0; PATHS.forEach(p=>{const v=c.kinds[p.k]||0; if(v>tm){tm=v;top=p;}});
 const first=Hh.length?Hh[0][0]:now, span=Math.floor((now-first)/864e5)+1, win=Math.min(14,span), cut=now-win*864e5;
 const x=Hh.filter(h=>h[0]>=cut).reduce((s,h)=>s+h[1],0), rate=span>=3?Math.round(x/win):0;
 const nx=STAGES[S.stage+1]; let forecast=0; if(nx&&rate>0){ const need=(nx.at-1)*500-App.xp(); forecast=need<=0?0:Math.max(1,Math.ceil(need/rate)); }
 return {total:Hh.length,today,top,lastAgo,bestWd,rate,forecast,nextName:nx?nx.n:'',age:Math.floor((now-c.born)/864e5)+1};
}
function observations(st){
 const o=[];
 if(st.total<3) o.push('Данных пока мало: наблюдения появятся после нескольких действий.');
 else{
  if(st.bestWd!=null) o.push('Чаще всего результат приходит '+WD[st.bestWd]+'.');
  if(st.top) o.push('Больше всего действий пути «'+st.top.n+'».');
  if(st.lastAgo>=3) o.push('Последнее действие было '+st.lastAgo+' дн. назад. Похоже на застой: хватит одного маленького шага.');
  if(st.forecast) o.push('При текущем темпе (~'+st.rate+' XP в день) стадия «'+st.nextName+'» примерно через '+st.forecast+' дн.');
  else if(st.nextName) o.push('Для честного прогноза нужно больше дней данных.');
 }
 return o;
}
/* советник и миссия */
function advise(){
 const st=stats(), c=C(); let tx,less=null;
 if(st.total>=3){ let m=1e9; PATHS.forEach(p=>{const v=c.kinds[p.k]||0; if(v<m){m=v;less=p;}}); }
 if(LF.overload>.6) tx='Лучшее действие сейчас: пауза на минуту. Энергию я стабилизирую, потом продолжим.';
 else if(!st.total) tx=pick(['Начните с самого малого: одно действие на пять минут. Я отмечу.','Возьмите дело, которое давно откладывали, и сделайте только его первый шаг.']);
 else if(st.today===0) tx=(st.lastAgo>=2?'Последнее действие было '+st.lastAgo+' дн. назад. ':'Сегодня пока тихо. ')+'Один маленький шаг на пять минут вернёт ритм.';
 else if(st.bestWd===new Date().getDay()) tx='По моим наблюдениям, сегодня ваш сильный день недели. Самое время взяться за что-то сложное.';
 else if(less) tx='Давно не было действий пути «'+less.n+'». Может, небольшой шаг оттуда?';
 else tx='Темп хороший. Выберите следующую задачу заранее, пока энергия высока.';
 const o=App.open(); if(o.length&&st.today>=0&&!LF.overload) tx+=' Например: «'+String(o[0].name).slice(0,40)+'».';
 S.lastAct=performance.now(); sayWith(tx,{long:true}); Aud.play('chirp',stage());
}
function startMission(){
 const c=C(); c.mission=Date.now(); S.lastAct=performance.now(); saveSoon();
 const o=App.open(); sayWith(pick(POOL.mission)+(o.length?' Кандидат: «'+String(o[0].name).slice(0,40)+'».':''),{long:true});
 setMood('curious',{hold:12,voice:true,quiet:true}); UI.refresh();
}
/* внешние события приложения */
function lifeEvent(name,d){
 const kind=d&&d.kind;
 if(name==='task') addXP(40,kind);
 else if(name==='big'||name==='projectDone') addXP(120,kind);
 else if(name==='habit') addXP(15,kind);
 else if(name==='goal'){ C().goals++; setMood('pride',{hold:10,voice:true,quiet:true}); sayWith(pick(POOL.goal)); unlock('ambition'); saveSoon(); }
 else if(name==='struggle'){ setMood('tender',{hold:16,voice:true,quiet:true}); sayWith(pick(POOL.struggle)); }
}
/* addXP влияет только на энергию, путь и память компаньона, XP приложения не трогает */
function addXP(n,kind){ n=+n||0; if(n<=0) return; actionDone(n,kind); }
function setInit(k){ if(!['quiet','rare','normal'].includes(k)) return; C().init=k; saveSoon(); UI.syncControls(); }
const initK=()=>({quiet:0,rare:.55,normal:1.4}[C().init]||0);
function resetMemory(){
 const c=C(); c.energy=.45; c.kinds={create:0,explore:0,strategy:0,idea:0,change:0}; c.hist=[]; c.streak=0; c.lastDay=''; c.record=0;
 c.unlocked=[]; c.missions=0; c.goals=0; c.mission=0; c.born=Date.now(); c.pathK=''; LF.overload=0; LF.recover=0; LF.burstXP=0; LF.eV=.45;
 applyColors(); saveSoon(); UI.refresh(); sayWith('Память очищена. Знакомимся заново.');
}
/* жесты */
function doubleTap(){
 kick=1.4; flash=.9; LF.torBoost=Math.min(3,LF.torBoost+1.6); galFlash=Math.max(galFlash,.8);
 [0,1,2].forEach(i=>setTimeout(()=>spawnWave(.9),i*110)); rebuildArcs(1,ptr.dir); Aud.play('trill',stage()); sayWith(pick(POOL.burst),{silent:S.mode==='mini'&&false});
}
function longPress(){
 LF.torBoost=3; galFlash=1; flash=.7; kick=1; [0,1,2,3].forEach(i=>setTimeout(()=>spawnWave(.8),i*140)); rebuildArcs(1,ptr.dir); Aud.play('greet',stage()); sayWith(pick(POOL.hold));
}
function innerTouch(){
 LF.torBoost=Math.min(3,LF.torBoost+.9); galFlash=Math.max(galFlash,.9); flash=Math.max(flash,.4); kick=Math.max(kick,.5);
 const st=stage(), c=['В центре тор: энергия идёт по кругу, проходит через ось и возвращается.'];
 if(st.gal) c.push('Глубже тора живёт галактика. Ближе к центру она вращается быстрее.');
 if(st.rings) c.push('Орбиты вокруг: пройденный путь. Каждая отмечает этап.');
 c.push('Здесь всё, что вы вложили: частица за частицей.');
 sayWith(pick(c)); if(++LF.innerN===3) unlock('inner');
}
function shakeEv(){
 S.lastAct=performance.now(); kick=1.3; spikeBoost=.8; flash=.8; LF.torBoost=Math.min(3,LF.torBoost+2); spawnWave(1); rebuildArcs(.9);
 Aud.play('chirp',stage()); sayWith(pick(POOL.shake)); unlock('shake'); if(S.mood==='sleep') setMood('curious',{hold:8,voice:false,fast:true});
}
function listenMotion(){
 window.addEventListener('devicemotion',e=>{
  const a=e.accelerationIncludingGravity; if(!a) return; const m=Math.abs(a.x||0)+Math.abs(a.y||0)+Math.abs(a.z||0);
  if(LF.lastAcc!=null&&Math.abs(m-LF.lastAcc)>28&&performance.now()-LF.lastShake>1800){ LF.lastShake=performance.now(); shakeEv(); } LF.lastAcc=m; });
}
function motionPerm(){
 if(LF.motionAsked) return; LF.motionAsked=true;
 try{
  if(window.DeviceMotionEvent&&typeof DeviceMotionEvent.requestPermission==='function'){ DeviceMotionEvent.requestPermission().then(r=>{ if(r==='granted') listenMotion(); }).catch(()=>{}); }
  else if(window.DeviceMotionEvent) listenMotion();
 }catch(e){}
}
function onDown(){
 const now=performance.now();
 if(ptr.inside){
  LF.hold.on=true; LF.hold.t=0; LF.hold.fired=false; LF.hold.sec=false;
  if(now-LF.lastTap<330){ LF.lastTap=0; doubleTap(); return 'dbl'; }
  LF.lastTap=now;
  if(ptr.rad<.24){ innerTouch(); return 'inner'; }
 }
 return '';
}
/* внутренний тик: энергия без наказаний, перегрузка, жесты над тором */
function tickLife(dt,now){
 const c=C(), idle=(now-S.lastAct)/1000;
 LF.busy=idle<12||!!window.__rsBusy;
 LF.burstXP=Math.max(0,LF.burstXP-dt*5);
 if(LF.overload>0){ const was=LF.overload; LF.overload=Math.max(0,LF.overload-dt*.015); if(was>.6&&LF.overload<=.6){ LF.recover=1; sayWith(pick(POOL.recov)); } }
 if(LF.recover>0) LF.recover=Math.max(0,LF.recover-dt*.04);
 if(idle>180&&!S.tr) c.energy=Math.max(EN_FLOOR,c.energy-dt*.0004);
 LF.eV+=(Math.max(EN_FLOOR,c.energy)-LF.eV)*(1-Math.exp(-1.5*dt));
 if(LF.eV>.92&&!LF.maxF){ LF.maxF=true; Aud.play('trill',stage()); sayWith('Полная активация. Всё внутри синхронно.'); } else if(LF.eV<.75) LF.maxF=false;
 if(LF.eV>.65&&!S.tr&&T-(S.lastIn||0)>3.2/LF.eV){ S.lastIn=T; spawnWave(.3+LF.eV*.3,1.4); }
 if(!ptr.down) LF.hold.on=false;
 if(ptr.speed>.01) LF.hold.t=0;
 if(LF.hold.on&&ptr.down&&ptr.inside&&ptr.speed<.004){
  LF.hold.t+=dt;
  if(LF.hold.t>.9&&!LF.hold.fired){ LF.hold.fired=true; longPress(); }
  if(LF.hold.t>2.6&&ptr.rad<.5&&!LF.hold.sec){ LF.hold.sec=true; unlock('resonance'); }
 }
 /* перетаскивание над сферой меняет скорость и направление потоков тора */
 if(ptr.down&&ptr.inside&&Math.abs(ptr.vx)>.004){ LF.torBoost=Math.min(3,LF.torBoost+Math.abs(ptr.vx)*dt*120); LF.torDirT=ptr.vx>0?1:-1; if(Math.random()<dt*6) spawnWave(.25,1.1); }
 LF.torDir+=(LF.torDirT-LF.torDir)*(1-Math.exp(-4*dt));
 if(!ptr.down) LF.torDirT+=(1-LF.torDirT)*(1-Math.exp(-.5*dt));
 LF.torBoost*=Math.exp(-.7*dt);
 /* тор-турбина: заряд копится от жестов и дел и держится ~10 с; при активации тор раскрывается вокруг сферы и разгоняется */
 LF.torCharge=Math.max(LF.torCharge*Math.exp(-.18*dt),LF.torBoost/3);
 if(ptr.down&&ptr.inside&&Math.abs(ptr.vx)>.004) LF.torCharge=Math.max(LF.torCharge,.5);
 if(LF.forceTor) LF.torCharge=1;
 const actT=S.mood==='sleep'?0:clamp((LF.torCharge-.1)/.3,0,1);
 LF.torAct+=(actT-LF.torAct)*(1-Math.exp(-(actT>LF.torAct?2.4:.55)*dt));
 const wT=LF.torAct*(2.2+7.5*LF.torCharge);
 LF.torW+=(wT-LF.torW)*(1-Math.exp(-(wT>LF.torW?.9:.3)*dt));
 LF.torSpin+=dt*LF.torW*LF.torDir;
 const torSp=(.18+LF.eV*1.7)*(1+LF.torBoost)*(1+LF.torAct*1.4)*(S.mood==='sleep'?.3:1)*(1+LF.overload*(.5+.5*Math.sin(T*9)));
 LF.torPh+=dt*torSp*LF.torDir; LF.torPp+=dt*torSp*2.2;
}

window.rsTorus=v=>{LF.forceTor=v===undefined?!LF.forceTor:!!v;return LF.forceTor};

/* ───────── ДИАЛОГ: команды локально, остальное — ИИ-компаньон приложения ───────── */
const GEN_WORDS=[['эмбиент',/эмбиент|ambient|спокойн/],['focus',/фокус|работ|концентр/],['lofi',/лоу-?фай|lo-?fi|лофи/],['synth',/синт/],['techno',/техно/],['dub',/даб|dub/],['epic',/эпик|эпич|геро/],['cosmos',/космос|косми/]];
const normQ=t=>String(t).toLowerCase().replace(/ё/g,'е').trim();
function command(q){
 const n=normQ(q);
 if(typeof SKP!=='undefined'&&SKP.command(q,n)) return true;
 try{ const mk=window.rsMake&&window.rsMake.handle(q,n); if(mk){ UI.log('a',mk); sayWith(mk,{long:true}); return true; } }catch(e){ console.warn('rsMake',e); }
 if(/^(спой|спеть|пой)|спой( мне)? песн|песню/.test(n)){ sing(); return true; }
 if(/пошути|шутк|анекдот|рассмеши/.test(n)){ if(!App.sfxOn()) unmute(); tellJoke(); return true; }
 if(/^(засмей|посмей)|смейся/.test(n)){ if(!App.sfxOn()) unmute(); laughNow(); return true; }
 if(/(выключи|останови|хватит|стоп).*(музык|играть)|^стоп$|^тише$/.test(n)){ stopMusic(); sayWith('Тишина.'); return true; }
 if(/(включи|поставь|запусти|сыграй|музык)/.test(n)&&/музык|включи|поставь|запусти|сыграй/.test(n)){
  let g=null; for(const [k,re] of GEN_WORDS) if(re.test(n)){ g=k; break; }
  if(g==='эмбиент') g='ambient'; if(g||/музык/.test(n)){ playMusic(g||undefined); sayWith('Играю: '+(GENRES.find(x=>x.k===Mus.genre)||{n:''}).n+'.'); return true; }
 }
 if(/^(совет|что делать|что мне делать)/.test(n)){ advise(); return true; }
 if(/^(миссия|дай миссию)/.test(n)){ startMission(); return true; }
 return false;
}
function localAnswer(q){
 const n=normQ(q), c=C(), st=stats(), o=App.open();
 if(/привет|здравств|добрый|хай/.test(n)) return pick(SAY.greet);
 if(/как дела|как ты|как себя/.test(n)) return 'Настроение: '+MB[S.mood].name.toLowerCase()+', энергия '+enState().name.toLowerCase()+' ('+Math.round(c.energy*100)+'%).';
 if(/кто ты|что ты|как тебя/.test(n)) return 'Я '+c.name+', твой зверёк-компаньон. Расту вместе с твоим уровнем: сейчас стадия «'+stage().n+'».';
 if(/серия|стрик|подряд/.test(n)) return c.streak?'Серия: '+c.streak+' дн. подряд по моим записям. В приложении стрик '+App.streak()+'.':'У меня серия пока не началась. Сделай одно дело, и я запишу.';
 if(/рекорд/.test(n)) return c.record?'Рекорд за день: '+c.record+' действий.':'Рекорда пока нет. Первое дело его создаст.';
 if(/уровень|стади|эволюц/.test(n)) return 'Уровень '+App.level()+', стадия «'+stage().n+'»'+(STAGES[S.stage+1]?'. Следующая, «'+STAGES[S.stage+1].n+'», на уровне '+STAGES[S.stage+1].at+'.':'. Это высшая стадия.');
 if(/сегодня|xp|опыт/.test(n)) return 'Сегодня '+App.today()+' XP, действий: '+st.today+'.';
 if(/осталось|миссии|задач|дел/.test(n)) return o.length?'Открыто миссий: '+o.length+'. Первая: «'+String(o[0].name).slice(0,50)+'».':(App.total()?'Все миссии на сегодня закрыты.':'Миссий пока нет.');
 if(/путь/.test(n)){ const p=path(); return p?'Мой путь: «'+p.n+'». Он чаще всего в ваших действиях.':'Путь ещё формируется: нужно больше действий.'; }
 if(/спасибо|молодец|умница/.test(n)){ setMood('tender',{hold:8,voice:true,quiet:true}); return 'Мне приятно. Правда.'; }
 return 'Пока отвечаю про твою статистику и команды: спой, пошути, включи музыку, совет. Чтобы я отвечал на любые вопросы, добавь ключ ИИ в настройках чата (⚙️).';
}
function personaText(){
 const c=C(), tr=c.traits, p=path(), st=stage();
 return 'Тебя зовут «'+c.name+'». Ты не человек, а живая светящаяся сфера-зверёк на экране, стадия «'+st.n+'», настроение «'+MB[S.mood].name.toLowerCase()+'», энергия «'+enState().name.toLowerCase()+'» ('+Math.round(c.energy*100)+'%)'+(p?', путь «'+p.n+'»':'')+
  '. Характер: дерзость '+Math.round(tr.sass*100)+'%, нежность '+Math.round(tr.warmth*100)+'%, юмор '+Math.round(tr.humor*100)+'%. Говори о себе в среднем роде, без вины и упрёков за паузы; в ответах опирайся на данные игрока.';
}
async function ask(q){
 q=String(q||'').trim(); if(!q||LF.asking) return;
 S.lastAct=performance.now(); UI.log('u',q);
 if(command(q)){ return; }
 const ai=window.rsAI;
 if(!(ai&&ai.ready&&ai.ready())){ const a=localAnswer(q); UI.log('a',a); sayWith(a,{long:true}); return; }
 LF.asking=true; UI.thinking(true); setMood('curious',{hold:25,voice:false,quiet:true});
 try{
  const a=await ai.ask(q,personaText()); UI.log('a',a); S.lastAct=performance.now();
  setMood(/ха-?ха|😄|смешн|шут/i.test(a)?'laugh':pick(['joy','curious','playful','tender']),{hold:9,voice:false,quiet:true});
  sayWith(a,{long:true}); Aud.play('chirp',stage());
 }catch(e){
  const m=e&&e.message==='nokey'?'Ключ ИИ не задан: открой ⚙️ в чате ИИ-компаньона.':'Не дозвалось до ИИ: '+(e&&e.message||'ошибка')+'.';
  UI.log('a',m); sayWith(m,{silent:false}); setMood('anxious',{hold:6,voice:false,quiet:true});
 }finally{ LF.asking=false; UI.thinking(false); }
}
