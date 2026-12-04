/* ───────── ГЕНЕРАТИВНАЯ МУЗЫКА: 8 жанров, ничего не записано заранее ───────── */
const Mus=(()=>{
 const Q={min:[0,3,7],maj:[0,4,7],min7:[0,3,7,10],maj7:[0,4,7,11],min9:[0,3,7,10,14],maj9:[0,4,7,11,14],dom7:[0,4,7,10],dom9:[0,4,7,10,14],sus2:[0,2,7]};
 const SC={min:[0,2,3,5,7,8,10],dorian:[0,2,3,5,7,9,10],pm:[0,3,5,7,10],pM:[0,2,4,7,9]};
 let R=null,vol=.7,onBeat=null,duckG=null;
 const mt=(type,role)=>{ const h=Aud.hook; if(!h||!h.mtype||type==='sine') return type; return h.mtype(type,role); };
 const mtof=m=>440*Math.pow(2,(m-69)/12);
 const ctx=()=>Aud.ctx;
 function adsr(g,t,a,peak,dur,r,sus){
  const p=g.gain; a=Math.min(a,dur*.6); sus=sus==null?1:sus;
  p.setValueAtTime(.0001,t); p.linearRampToValueAtTime(peak,t+a); p.setValueAtTime(peak*sus,t+dur); p.linearRampToValueAtTime(.0001,t+dur+r);
 }
 function beat(kind,v,t){ if(!onBeat) return; const d=Math.max(0,(t-ctx().currentTime)*1000); setTimeout(()=>{ if(R&&onBeat) onBeat(kind,v); },d); }
 /* ---- ударные ---- */
 function kick(t,v,o){ o=o||{}; const c=ctx(),os=c.createOscillator(),g=c.createGain();
  os.type='sine'; os.frequency.setValueAtTime(o.f0||160,t); os.frequency.exponentialRampToValueAtTime(o.f1||46,t+(o.drop||.11)); os.frequency.exponentialRampToValueAtTime(30,t+(o.len||.3));
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(v,t+.004); g.gain.exponentialRampToValueAtTime(.0001,t+(o.len||.3));
  os.connect(g); g.connect(R.drum); os.start(t); os.stop(t+(o.len||.3)+.05);
  Aud.noise({t,type:'lowpass',f:2500,dur:.02,peak:v*.18,att:.001,dest:R.drum}); beat('kick',v,t); }
 function snare(t,v,o){ o=o||{}; Aud.noise({t,type:'bandpass',f:o.f||1900,q:.8,dur:o.dur||.17,peak:v*.5,att:.002,dest:R.snareB});
  Aud.tone({t,type:'triangle',f:o.tf||200,f2:140,dur:.12,peak:v*.28,att:.002,dest:R.snareB}); beat('snare',v,t); }
 function hat(t,v,open){ Aud.noise({t,type:'highpass',f:7500,q:.6,dur:open?.2:.045,peak:v*.22,att:.001,dest:R.hatB}); }
 function clap(t,v){ for(let i=0;i<3;i++) Aud.noise({t:t+i*.011,type:'bandpass',f:1300,q:1.2,dur:i<2?.02:.16,peak:v*.3,att:.001,dest:R.snareB}); beat('snare',v,t); }
 function tom(t,f,v){ Aud.tone({t,type:'sine',f:f*1.3,f2:f*.62,dur:.32,peak:v,att:.003,dest:R.drum}); Aud.noise({t,type:'lowpass',f:900,dur:.07,peak:v*.2,att:.002,dest:R.drum}); beat('kick',v*.8,t); }
 function duck(t,amt,rel){ [R.padB,R.bassB].forEach(b=>{ if(!b) return; const p=b.gain; p.cancelScheduledValues(t); p.setValueAtTime(1-amt,t); p.linearRampToValueAtTime(1,t+rel); }); }
 /* ---- тональные голоса ---- */
 function pad(t,notes,dur,o){ o=o||{}; const c=ctx(),f=c.createBiquadFilter(),g=c.createGain(),mix=c.createGain(),nv=o.voices||2,r=o.rel||2;
  f.type='lowpass'; f.frequency.setValueAtTime(o.cut||1000,t); if(o.cut2) f.frequency.linearRampToValueAtTime(o.cut2,t+dur); f.Q.value=o.q||.7;
  mix.gain.value=1/(notes.length*nv); mix.connect(f); f.connect(g); g.connect(o.bus||R.padB); adsr(g,t,o.att||1.5,o.vol||.05,dur,r,1);
  notes.forEach(m=>{ for(let k=0;k<nv;k++){ const os=c.createOscillator(); os.type=mt(o.type||'sawtooth','pad'); os.frequency.value=mtof(m); os.detune.value=(k-(nv-1)/2)*(o.det||9)*2;
   if(o.vib){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=o.vib;lg.gain.value=o.vibD||8;l.connect(lg);lg.connect(os.detune);l.start(t);l.stop(t+dur+r+.1);}
   os.connect(mix); os.start(t); os.stop(t+dur+r+.1); } }); }
 function bassNote(t,m,dur,o){ o=o||{}; const c=ctx(),os=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();
  os.type=mt(o.type||'sawtooth','bass'); os.frequency.setValueAtTime(mtof(m),t); f.type='lowpass'; f.Q.value=o.q||3;
  f.frequency.setValueAtTime(o.c0||300,t); f.frequency.exponentialRampToValueAtTime(o.c1||900,t+Math.min(.06,dur)); f.frequency.exponentialRampToValueAtTime(o.c0||300,t+dur);
  os.connect(f); f.connect(g); g.connect(o.bus||R.bassB); adsr(g,t,.005,o.vol||.2,dur,.04,.8); os.start(t); os.stop(t+dur+.1);
  if(o.sub){const s=c.createOscillator(),sg=c.createGain();s.type='sine';s.frequency.value=mtof(m-12);s.connect(sg);sg.connect(o.bus||R.bassB);adsr(sg,t,.01,(o.vol||.2)*.8,dur,.05,1);s.start(t);s.stop(t+dur+.1);} }
 function pluck(t,m,dur,o){ o=o||{}; const c=ctx(),os=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();
  os.type=mt(o.type||'triangle','pad'); os.frequency.value=mtof(m); f.type='lowpass'; f.frequency.setValueAtTime(o.cut||2400,t); f.frequency.exponentialRampToValueAtTime(Math.max(200,(o.cut||2400)*.25),t+dur);
  os.connect(f); f.connect(g); g.connect(o.bus||R.leadB);
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(o.vol||.06,t+.004); g.gain.exponentialRampToValueAtTime(.0001,t+dur); os.start(t); os.stop(t+dur+.05); }
 function rhodes(t,m,dur,vol){ const c=ctx(),f=mtof(m),o1=c.createOscillator(),o2=c.createOscillator(),md=c.createOscillator(),mg=c.createGain(),g=c.createGain(),g2=c.createGain();
  o1.type='sine'; o1.frequency.value=f; o2.type='sine'; o2.frequency.value=f*2.003; md.type='sine'; md.frequency.value=f*14; mg.gain.setValueAtTime(f*.9,t); mg.gain.exponentialRampToValueAtTime(1,t+.12);
  md.connect(mg); mg.connect(o1.frequency); o1.connect(g); o2.connect(g2); g2.gain.value=.22; g2.connect(g); g.connect(R.keysB);
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+.006); g.gain.exponentialRampToValueAtTime(vol*.35,t+.3); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  [o1,o2,md].forEach(o=>{o.start(t);o.stop(t+dur+.05);}); }
 function bell(t,m,vol,dur){ dur=dur||3.5; const c=ctx(),f=mtof(m),o=c.createOscillator(),md=c.createOscillator(),mg=c.createGain(),g=c.createGain();
  o.type='sine'; o.frequency.value=f; md.type='sine'; md.frequency.value=f*3.5; mg.gain.setValueAtTime(f*1.6,t); mg.gain.exponentialRampToValueAtTime(1,t+dur*.7); md.connect(mg); mg.connect(o.frequency);
  o.connect(g); g.connect(R.leadB); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+.01); g.gain.exponentialRampToValueAtTime(.0001,t+dur); o.start(t);md.start(t);o.stop(t+dur+.05);md.stop(t+dur+.05); }
 function bowl(t,m,vol){ const c=ctx(),f=mtof(m),g=c.createGain(); g.connect(R.leadB);
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+.02); g.gain.exponentialRampToValueAtTime(.0001,t+7);
  [1,2.756,5.404,8.933].forEach((r,i)=>{ const o=c.createOscillator(),pg=c.createGain(); o.type='sine'; o.frequency.value=f*r*(1+(Math.random()-.5)*.002); pg.gain.value=1/(i+1)/1.5; o.connect(pg); pg.connect(g); o.start(t); o.stop(t+7.2);
   if(i<2){const b=c.createOscillator(),bg=c.createGain();b.type='sine';b.frequency.value=f*r+2.2+i;bg.gain.value=pg.gain.value*.6;b.connect(bg);bg.connect(g);b.start(t);b.stop(t+7.2);} }); }
 function wobble(t,m,dur,rate,vol,o){ o=o||{}; const c=ctx(),f=mtof(m),o1=c.createOscillator(),o2=c.createOscillator(),fl=c.createBiquadFilter(),ws=c.createWaveShaper(),g=c.createGain(),lfo=c.createOscillator(),lg=c.createGain();
  o1.type='sawtooth'; o1.frequency.value=f; o2.type='square'; o2.frequency.value=f*1.005; o2.detune.value=-7;
  fl.type='lowpass'; fl.Q.value=o.q||9; fl.frequency.value=o.base||320; lfo.type=o.lfoType||'sine'; lfo.frequency.value=rate; lg.gain.value=o.depth||2600; lfo.connect(lg); lg.connect(fl.detune);
  ws.curve=Aud.curve(o.dist||24); ws.oversample='2x'; const mx=c.createGain(); mx.gain.value=.5; o1.connect(mx); o2.connect(mx); mx.connect(fl); fl.connect(ws); ws.connect(g); g.connect(R.bassB);
  adsr(g,t,.008,vol,dur,.06,1); const sub=c.createOscillator(),sg=c.createGain(); sub.type='sine'; sub.frequency.value=f/2; sub.connect(sg); sg.connect(R.bassB); adsr(sg,t,.01,vol*.9,dur,.06,1);
  [o1,o2,lfo,sub].forEach(x=>{x.start(t);x.stop(t+dur+.12);}); }
 function riser(t,dur,v){ Aud.noise({t,type:'highpass',f:300,f2:9000,q:1,dur,peak:v||.25,att:dur*.9,dest:R.fxB}); Aud.tone({t,type:'sawtooth',f:90,f2:1600,dur,peak:(v||.25)*.35,att:dur*.9,dest:R.fxB,filt:{f:700,f2:6000,q:2}}); }
 function stab(t,notes,dur,vol){ const c=ctx(); notes.forEach(m=>{ const os=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain(); os.type='sawtooth'; os.frequency.value=mtof(m);
  f.type='lowpass'; f.Q.value=5; f.frequency.setValueAtTime(3800,t); f.frequency.exponentialRampToValueAtTime(400,t+dur); os.connect(f); f.connect(g); g.connect(R.leadB);
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol/notes.length,t+.005); g.gain.exponentialRampToValueAtTime(.0001,t+dur); os.start(t); os.stop(t+dur+.05); }); }
 const chordNotes=(key,root,q,lo,hi)=>Q[q].map(i=>{ let m=key+root+i; while(m<lo) m+=12; while(m>hi) m-=12; return m; }).sort((a,b)=>a-b);

 /* ---- жанры ---- */
 const G={};
 G.ambient=()=>{ const prog=[[0,'min9'],[8,'maj7'],[5,'min7'],[10,'maj'],[3,'maj7'],[7,'min7']]; let ci=0,wind=0;
  return {bpm:56,swing:0,
   step(s,t,bar){ const sd=60/56/4;
    if(s===0&&bar%2===0){ const ch=prog[ci%prog.length]; ci+=1+((Math.random()*2)|0); const n=chordNotes(R.key,ch[0],ch[1],55,76);
     pad(t,n,sd*32+1,{type:'sawtooth',cut:520,cut2:900,att:3,rel:4,vol:.05,voices:3,det:7}); pad(t,[R.key-12+ch[0]],sd*32+1,{type:'sine',att:3,rel:4,vol:.07,voices:1,cut:300}); }
    if(s===0&&bar%4===1) Aud.noise({t,type:'bandpass',f:rnd(500,900),f2:rnd(300,700),q:.8,dur:9,peak:.025,att:4,dest:R.fxB});
    if(s%2===0&&Math.random()<.1){ const sc=SC.pm,deg=sc[(Math.random()*sc.length)|0]+12*(2+((Math.random()*2)|0)); bell(t,R.key+deg+12,.05+Math.random()*.03,rnd(3,5)); beat('note',.2,t); } } }; };
 G.focus=()=>{ const prog=[[0,'min7'],[8,'maj7'],[3,'maj7'],[10,'dom7']]; let ch=null,arp=0;
  return {bpm:70,swing:0,
   step(s,t,bar){ const sd=60/70/4;
    if(s===0&&bar%4===0){ ch=prog[(bar/4|0)%prog.length]; const n=chordNotes(R.key,ch[0],ch[1],52,70); pad(t,n,sd*64,{type:'triangle',cut:900,att:2,rel:3,vol:.05,voices:2}); }
    if(!ch) return; const tones=chordNotes(R.key,ch[0],ch[1],60,84);
    if(s%2===0){ const m=tones[arp%tones.length]; arp+= (s%8===0?1:(Math.random()<.5?1:2)); pluck(t,m+(arp%7===0?12:0),.4,{type:'sine',cut:1600,vol:s%8===0?.07:.045}); }
    if(s===0) bassNote(t,R.key-24+ch[0],sd*7,{type:'sine',c0:200,c1:280,vol:.17,q:.5});
    if(s===0||s===8){ kick(t,.28,{f0:110,f1:50,len:.22}); }
    if(s===4||s===12) hat(t,.05); } }; };
 G.lofi=()=>{ const A=[[0,'min9'],[5,'min7'],[10,'dom9'],[3,'maj9']],B=[[3,'maj9'],[10,'dom9'],[0,'min9'],[7,'min7']],prog=Math.random()<.5?A:B; let hiss=null;
  return {bpm:76,swing:.2,
   init(){ const c=ctx(),s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(); s.buffer=Aud.noiseBuf; s.loop=true; f.type='highpass'; f.frequency.value=5200; g.gain.value=.006; s.connect(f); f.connect(g); g.connect(R.fxB); s.start(); R.stoppers.push(()=>{try{s.stop();}catch(e){}}); },
   step(s,t,bar){ const sd=60/76/4,ch=prog[bar%4],n=chordNotes(R.key,ch[0],ch[1],55,74),h=()=>(Math.random()-.5)*.02;
    if(s===0) n.forEach((m,i)=>rhodes(t+i*.012+h(),m,sd*7,.07));
    if(s===10&&Math.random()<.75) n.slice(1,4).forEach((m,i)=>rhodes(t+i*.01+h(),m+12*(i===2?1:0),sd*4,.05));
    if(s===0||s===8||(s===11&&Math.random()<.4)) bassNote(t,R.key-24+ch[0]+(s===11?7:0),sd*(s===0?6:3),{type:'triangle',c0:220,c1:380,vol:.2,q:.5});
    if(s===0||s===10||(s===7&&Math.random()<.5)) kick(t,.55,{f0:120,f1:48,len:.26});
    if(s===4||s===12) snare(t,.35,{f:1500,dur:.14});
    if(s%2===0) hat(t,.07+Math.random()*.05); else if(Math.random()<.15) hat(t,.03);
    if(Math.random()<.1) Aud.noise({t,type:'highpass',f:3000,dur:.012,peak:.05,att:.001,dest:R.fxB});
    if((s===2||s===6||s===14)&&Math.random()<.22){ const sc=SC.pm,d=sc[(Math.random()*sc.length)|0]; pluck(t,R.key+d+60,.5,{type:'triangle',cut:2200,vol:.055}); beat('note',.2,t); } } }; };
 G.synth=()=>{ const prog=[[0,'min'],[8,'maj'],[3,'maj'],[10,'maj']]; let ai=0;
  return {bpm:100,swing:0,
   step(s,t,bar){ const sd=60/100/4,ch=prog[bar%4],n=chordNotes(R.key,ch[0],ch[1],57,72),wide=n.concat(n.map(x=>x+12));
    if(s===0) pad(t,n,sd*16+.4,{type:'sawtooth',cut:1400,att:.4,rel:.8,vol:.035,voices:3,det:8});
    if(s%4===0){ kick(t,.85,{f0:150,f1:48,len:.26}); duck(t,.45,.2); }
    if(s===4||s===12) snare(t,.55);
    if(s%4===2) hat(t,.12,true); else if(s%2===1) hat(t,.05);
    if(s%2===0) bassNote(t,R.key-24+ch[0],sd*1.8,{type:'sawtooth',c0:220,c1:1100,vol:.2,q:4});
    const L2=wide.length,per=L2*2-2,pp=ai%per,up=wide[pp<L2?pp:per-pp]; ai++;
    pluck(t,up+12,.2,{type:'sawtooth',cut:3200,vol:.045,bus:R.leadB});
    if(s===0&&bar%4===0) beat('bar',.6,t); } }; };
 G.techno=()=>{ const prog=[[0,'min7'],[0,'min7'],[8,'maj7'],[7,'min7']];
  return {bpm:124,swing:0,
   step(s,t,bar){ const sd=60/124/4,ch=prog[(bar/2|0)%4],n=chordNotes(R.key,ch[0],ch[1],55,72);
    if(s===0&&bar%4===0) pad(t,n,sd*64,{type:'sawtooth',cut:500,cut2:1100,att:3,rel:2,vol:.035,voices:2});
    if(s%4===0){ kick(t,.95,{f0:170,f1:50,len:.24}); duck(t,.5,.16); }
    if(s%4===2) hat(t,.18,true); else hat(t,s%2?.07:.03);
    if(s===4||s===12) clap(t,.42);
    if(s%4===3){ bassNote(t,R.key-24+ch[0]+(Math.random()<.2?7:0),sd*.9,{type:'sawtooth',c0:180,c1:1500,vol:.2,q:6}); }
    if((s===6||s===9||s===14)&&Math.random()<.65){ stab(t,n.slice(0,3).map(x=>x+12),.18,.08); }
    if(bar%8===7&&s===0) riser(t,sd*16,.2); } }; };
 G.dub=()=>{ const CY=['intro','drop','break','drop'],LEN={intro:4,drop:8,break:2},TOT=22; let notes=[0,0,0,3];
  const sec=bar=>{ let b=bar%TOT; for(const k of CY){ if(b<LEN[k]) return {k,b,len:LEN[k]}; b-=LEN[k]; } return {k:'drop',b:0,len:8}; };
  return {bpm:140,swing:0,
   step(s,t,bar){ const sd=60/140/4,S=sec(bar),k=S.k,last=S.b===S.len-1;
    if(k==='intro'||k==='break'){
     if(s===0&&S.b%2===0){ const n=chordNotes(R.key,0,'min',50,70); pad(t,n,sd*32,{type:'sawtooth',cut:350,cut2:1800,att:1.4,rel:1.5,vol:.06,voices:3}); }
     if(s===0&&S.b===0&&k==='intro') beat('bar',.8,t);
     if(s%4===0&&k==='intro'&&S.b>1) hat(t,.06); if(last&&s===0) riser(t,sd*16,.3);
     if(last&&s>=8){ snare(t,.22+(s-8)*.07); if(s>=12) snare(t+sd/2,.3+(s-12)*.06); }
     return; }
    /* drop */
    if(s===0){ if(S.b===0){ riser(t,.001,.01); Aud.tone({t,type:'sine',f:90,f2:30,dur:.9,peak:.9,att:.002,dest:R.drum}); beat('drop',1,t); }
     if(S.b%2===0) notes=[0,S.b%4===0?3:5,(Math.random()<.5?7:10),S.b%4===0?0:-2]; }
    if(s===0||s===10) { kick(t,s===0?.95:.7,{f0:160,f1:44,len:.34}); duck(t,.6,.22); }
    if(s===8) snare(t,.8,{f:1700,dur:.24,tf:180});
    if(s%2===0&&s!==8) hat(t,.07+((s%4===2)?.05:0)); else if(Math.random()<.35) hat(t,.04);
    if(s===0||s===8){ const hz=(140/60)*([2,3,4,1][(S.b+(s?1:0))%4]); const idx=(S.b*2+(s?1:0))%4;
     const m=R.key-12+notes[idx%notes.length]; wobble(t,m,sd*(s===0?8:8)-.02,hz,.22,{base:300,depth:2800,q:9,dist:26}); }
    if(s===0&&S.b%2===1) stab(t,chordNotes(R.key,0,'min',64,82),.45,.1);
    if(last&&s>=12){ snare(t,.3+(s-12)*.1); } } }; };
 G.epic=()=>{ const prog=[[0,'min'],[8,'maj'],[3,'maj'],[10,'maj']]; let ch=prog[0];
  return {bpm:84,swing:0,
   step(s,t,bar){ const sd=60/84/4,inten=Math.min(1,(bar%16)/8+.15);
    if(s===0&&bar%2===0){ ch=prog[(bar/2|0)%4]; const n=chordNotes(R.key,ch[0],ch[1],50,74); pad(t,n.concat([n[0]-12,n[0]+12]),sd*32,{type:'sawtooth',cut:900,cut2:2200,att:1.3,rel:2,vol:.06,voices:3,vib:5,vibD:9});
     Aud.voiceNote({t,f:mtof(R.key+ch[0]+24),dur:sd*30,vowel:bar%4===0?'о':'а',vol:.12,vib:16,fs:1,dest:R.padB,voices:3,breath:.1}); bassNote(t,R.key-24+ch[0],sd*30,{type:'sine',c0:180,c1:200,vol:.2,q:.3}); }
    if(s===0){ tom(t,64,.95); duck(t,.35,.2); if(bar%8===0) Aud.noise({t,type:'highpass',f:6000,dur:3.5,peak:.1,att:1.6,dest:R.fxB}); }
    if(s===6||s===10) tom(t,76,.4+inten*.3); if(s===8) tom(t,58,.85);
    if(bar%4===3&&s>=8) tom(t,96-s*2,.35+(s-8)*.04);
    if(s%2===0&&inten>.4){ const n=chordNotes(R.key,ch[0],ch[1],64,88); pluck(t,n[(s/2)%n.length]+12,.3,{type:'triangle',cut:3000,vol:.035*inten}); }
    if(s===12&&inten>.6) clap(t,.35*inten); } }; };
 G.cosmos=()=>{ const prog=[[0,'sus2'],[5,'min7'],[10,'maj7'],[3,'maj7']],V=['у','о','а'];
  return {bpm:46,swing:0,
   step(s,t,bar){ const sd=60/46/4;
    if(s===0&&bar%2===0){ const ch=prog[(bar/2|0)%4],n=chordNotes(R.key,ch[0],ch[1],48,70);
     pad(t,[R.key-12+ch[0]],sd*32+2,{type:'sine',att:3,rel:4,vol:.08,voices:1,cut:300});
     n.slice(0,3).forEach((m,i)=>Aud.voiceNote({t:t+i*.5,f:mtof(m+12),dur:sd*28,vowel:V[(bar/2+i)%3|0],vol:.07,vib:10,vibHz:4.6,fs:1+i*.04,dest:R.padB,voices:2,breath:.12,pan:(i-1)*.5}));
     Aud.noise({t,type:'bandpass',f:rnd(300,700),f2:rnd(500,1100),q:.7,dur:sd*30,peak:.03,att:sd*14,dest:R.fxB}); }
    if(s%4===0&&Math.random()<.32){ const sc=SC.pm,d=sc[(Math.random()*sc.length)|0]; bowl(t,R.key+d+24,.1); beat('note',.4,t); }
    if(s%2===1&&Math.random()<.09) bell(t,R.key+SC.pM[(Math.random()*5)|0]+48,.03,4.5); } }; };

 const KEYS={ambient:[45,47,50],focus:[45,48,50],lofi:[45,47,48,52],synth:[45,48,50],techno:[43,45,48],dub:[40,41,43],epic:[43,45,47],cosmos:[45,48,52]};
 const MODE={dub:'min',epic:'min',synth:'min',techno:'min',ambient:'min',focus:'dorian',lofi:'dorian',cosmos:'pm'};
 const MOODSEED={ambient:'calm',focus:'curious',lofi:'bliss',synth:'joy',techno:'playful',dub:'rage',epic:'pride',cosmos:'tender'};
 let timer=null;
 function tick(){
  if(!R||!Aud.ctx) return; const c=Aud.ctx,now=c.currentTime,P=R.pat;
  if(R.nextT<now-.5) R.nextT=now+.05; /* вкладка спала: не догоняем */
  while(R.nextT<now+.28){
   const s=R.step%16,bar=Math.floor(R.step/16),sd=60/P.bpm/4,sw=(s%2===1)?P.swing*sd:0;
   try{ P.step(s,R.nextT+sw,bar); }catch(e){ console.warn('music step',e); }
   R.step++; R.nextT+=sd; }
 }
 function start(genre){
  if(!G[genre]) return false; const c=Aud.ensure(); if(!c) return false;
  if(R) stop(true);
  const out=c.createGain(); out.gain.value=0; duckG=c.createGain(); duckG.gain.value=1; out.connect(duckG); if(Aud.hook&&Aud.hook.mfx) Aud.hook.mfx(c,duckG,Aud.musBus); else duckG.connect(Aud.musBus);
  const mkb=(rv,dl,g)=>{ if(Aud.hook&&Aud.hook.mrv){ rv=rv*Aud.hook.mrv(); dl=dl*Aud.hook.mdl(); } const b=c.createGain(); b.gain.value=g==null?1:g; b.connect(out); if(rv){const s=c.createGain();s.gain.value=rv;b.connect(s);s.connect(Aud.rev);} if(dl){const s=c.createGain();s.gain.value=dl;b.connect(s);s.connect(Aud.dlyIn);} return b;};
  const keys=KEYS[genre];
  R={genre,out,step:0,bar:0,nextT:c.currentTime+.12,key:keys[(Math.random()*keys.length)|0]+(Aud.hook&&Aud.hook.mkey?Aud.hook.mkey():0),mode:MODE[genre],stoppers:[],
   padB:mkb(.5,.12),bassB:mkb(.05,0),drum:mkb(.06,0),snareB:mkb(.35,.1),hatB:mkb(.12,0),keysB:mkb(.4,.2),leadB:mkb(.4,.35),fxB:mkb(.5,.1)};
  R.pat=G[genre](); if(R.pat.init) R.pat.init();
  if(genre==='dub') R.step=3*16; /* сразу последний такт интро: райзер и дроп */
  out.gain.setTargetAtTime(1,c.currentTime,.5);
  Aud.musBus.gain.value=vol; timer=setInterval(tick,40); tick();
  return true;
 }
 function stop(quick){
  if(!R) return; const c=Aud.ctx,r=R; R=null; clearInterval(timer); timer=null;
  try{ r.out.gain.setTargetAtTime(0,c.currentTime,quick?.05:.3); }catch(e){}
  r.stoppers.forEach(f=>f()); setTimeout(()=>{ try{r.out.disconnect();}catch(e){} },quick?200:1800);
 }
 return {
  start,stop,
  get playing(){return !!R;}, get genre(){return R?R.genre:null;},
  info(){ return R?{genre:R.genre,key:R.key,bpm:R.pat.bpm,mode:R.mode,scale:SC[R.mode]||SC.min}:null; },
  setVol(v){ vol=v; if(Aud.ctx) Aud.musBus.gain.setTargetAtTime(v,Aud.ctx.currentTime,.05); },
  duck(sec){ if(!duckG||!Aud.ctx) return; const t=Aud.ctx.currentTime; duckG.gain.cancelScheduledValues(t); duckG.gain.setTargetAtTime(.4,t,.06); duckG.gain.setTargetAtTime(1,t+sec,.5); },
  set onBeat(f){onBeat=f;}, moodFor:g=>MOODSEED[g], SC, mtof
 };
})();
