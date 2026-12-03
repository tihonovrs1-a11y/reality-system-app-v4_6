/* ───────── ПЕНИЕ: русский текст → слоги → мелодия → формантный синтез ───────── */
const Sing=(()=>{
 const MODES={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],dorian:[0,2,3,5,7,9,10],phrygian:[0,1,3,5,7,8,10]};
 const I_FORM=[300,2300,3000];
 let cur=null,timers=[],varsFn=()=>({}),stageFn=()=>STAGES[0],evFn=null;
 const fill=(s,v)=>s.replace(/\{(\w+)\}/g,(m,k)=>v[k]!=null?v[k]:'');
 function emit(e){ if(evFn) try{evFn(e);}catch(x){} }
 function at(t,fn){ const d=Math.max(0,(t-Aud.ctx.currentTime)*1000); const id=setTimeout(fn,d); timers.push(id); }
 function stop(){
  timers.forEach(clearTimeout); timers=[];
  if(cur){ const c=cur; cur=null; try{ c.bus.gain.setTargetAtTime(0,Aud.ctx.currentTime,.08); setTimeout(()=>{try{c.bus.disconnect();}catch(e){}},500); }catch(e){} emit({type:'end',stopped:true}); }
  }
 function perform(key,opt){
  opt=opt||{}; const song=SONGS[key]; if(!song) return null; if(!Aud.ensure()) return null; stop();
  const c=Aud.ctx, vars=varsFn(), lv=stageFn(), mi=Mus.info();
  const bpm=mi?mi.bpm:song.tempo, beat=60/bpm, scale=mi&&mi.scale.length===7?mi.scale:(MODES[song.mode]||MODES.minor);
  let T=(mi?mi.key:57)+12; while(T<57) T+=12; while(T>64) T-=12;
  const bus=Aud.bus(Aud.master,.55,.3); bus.gain.value=opt.vol==null?1:opt.vol; cur={bus,key};
  const midi=d=>{ const n=scale.length,o=Math.floor(d/n),i=((d%n)+n)%n; return T+scale[i]+12*o; };
  const fs=1.12-lv.v*.03, lines=song.lines.concat(song.lines.slice(-2)).map(l=>fill(l,vars));
  const perc=(song.mood==='anger'||song.mood==='joy'), prog=[0,5,3,4,0,3];
  let t=c.currentTime+.3, prevF=null; const t0=t;
  Mus.duck(lines.length*7);
  lines.forEach((text,li)=>{
   const syl=Aud.syllabify(text); if(!syl.length) return;
   const N=syl.length, last=li===lines.length-1;
   /* ритм */
   const beats=syl.map((s,i)=>i===N-1?(last?3:2):i===N-2?.75:(s.wordEnd&&Math.random()<.35?.75:.5)); beats[0]=Math.max(beats[0],.5);
   const total=beats.reduce((a,b)=>a+b,0)+.5;
   /* мелодия: блуждание к цели в конце строки */
   const endDeg=last?0:(li%2===0?[2,4,1][li%3]:[0,0,-2][li%3]); let deg=li%2===0?0:2, degs=[];
   for(let i=0;i<N;i++){ const left=N-1-i;
    if(i===N-1) deg=endDeg; else { const bias=Math.sign(endDeg-deg), step=pick([-2,-1,-1,0,1,1,2,bias,bias]); deg=clamp(deg+step,-3,8); if(left<=2) deg=Math.round(lerp(deg,endDeg,.5)); }
    degs.push(deg); }
   /* аккомпанемент */
   if(!mi){ const rd=prog[li%prog.length], root=midi(rd)-12, chord=[0,2,4].map(k=>midi(rd+k)-12); const lenS=total*beat;
    chord.forEach(m=>Aud.tone({t,type:'triangle',f:Aud.mtof(m),dur:lenS+.4,peak:.05,att:.35,dest:bus,filt:{f:900,q:1}}));
    Aud.tone({t,type:'sine',f:Aud.mtof(root-12),dur:lenS,peak:.14,att:.1,dest:bus});
    if(perc){ for(let b=0;b<Math.floor(total);b++){ const tb=t+b*beat; if(b%2===0) Aud.tone({t:tb,type:'sine',f:150,f2:44,dur:.22,peak:.45,att:.003,dest:bus}); else Aud.noise({t:tb,type:'bandpass',f:1800,q:.8,dur:.14,peak:.2,att:.002,dest:bus});
      Aud.noise({t:tb+beat/2,type:'highpass',f:7000,dur:.04,peak:.07,att:.001,dest:bus}); } } }
   /* голос */
   let tt=t; at(t,()=>emit({type:'line',i:li,n:lines.length,text}));
   syl.forEach((s,i)=>{
    const d=beats[i]*beat, f=Aud.mtof(midi(degs[i]))*Math.pow(2,(Math.random()-.5)*.012*2), onT=Math.min(d*.4,.04+s.on.length*.035);
    let tc=tt-.012; for(const ch of s.on) tc+=Aud.consonant(ch,tc,f,fs,bus)*.7;
    const vd=Math.max(.14,d-onT-(s.co?0.05:0)), vol=(i===0?1.3:1.15)*(opt.vol==null?1:opt.vol);
    const o={t:tt+onT*.6,f,dur:vd,vowel:s.vow,vol,fs,dest:bus,voices:2,glideFrom:prevF&&Math.abs(prevF-f)<f*.5?prevF:null,from:s.jot?I_FORM:null,vib:i===N-1?26:18,breath:.14,pan:rnd(-.1,.1)};
    Aud.voiceNote(o);
    if(lv.v>=3) Aud.voiceNote({t:o.t,f:f/2,dur:vd,vowel:s.vow,vol:vol*.4,fs:fs*.92,dest:bus,voices:1,vib:12,breath:0});
    if(lv.v>=4) Aud.voiceNote({t:o.t,f:f*1.5,dur:vd,vowel:s.vow,vol:vol*.2,fs,dest:bus,voices:1,vib:12,breath:0});
    if(s.co) for(let k=0;k<Math.min(2,s.co.length);k++) Aud.consonant(s.co[k],tt+d-.05+k*.04,f,fs,bus);
    prevF=f; const idx=i, tm=tt;
    at(tm,()=>emit({type:'syl',line:li,i:idx,n:N,frac:(idx+1)/N,text:s.text,pitch:degs[idx]}));
    tt+=d; });
   t+=total*beat;
  });
  const dur=t-t0; at(t+.4,()=>{ if(cur&&cur.key===key){ cur=null; try{bus.gain.setTargetAtTime(0,c.currentTime,.4);}catch(e){} emit({type:'end'}); } });
  emit({type:'start',name:song.name,mood:song.mood,dur});
  return {name:song.name,dur,mood:song.mood};
 }
 return {perform,stop,get active(){return !!cur;},
  set vars(f){varsFn=f;}, set stage(f){stageFn=f;}, set onEvent(f){evFn=f;}};
})();
