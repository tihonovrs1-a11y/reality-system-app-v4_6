/* ───────── ЗВУК: голоса ядра, смех, формантное пение ───────── */
const Aud=(()=>{
 let ctx=null,master,comp,analyser,rev,dlyIn,noiseBuf,sfxBus,vocBus,musBus,vol=1,mute=false,drone=null,droneOn=false,lastTune=null;
 const mtof=m=>440*Math.pow(2,(m-69)/12);
 const cents=(f,c)=>f*Math.pow(2,c/1200);
 const SCALE=[0,150,350,550,700,850,1050,1200];   /* «инопланетный» строй в центах */
 const curve=k=>{const n=1024,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i*2/n-1;c[i]=(1+k)*x/(1+k*Math.abs(x));}return c;};
 function impulse(sec,decay){
  const rate=ctx.sampleRate,len=rate*sec|0,b=ctx.createBuffer(2,len,rate);
  for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,decay);}
  return b;
 }
 function bus(dest,rv,dl){
  const g=ctx.createGain(); g.connect(dest);
  if(rv){const s=ctx.createGain();s.gain.value=rv;g.connect(s);s.connect(rev);}
  if(dl){const s=ctx.createGain();s.gain.value=dl;g.connect(s);s.connect(dlyIn);}
  return g;
 }
 function ensure(){
  if(ctx){ if(ctx.state==='suspended') ctx.resume().catch(()=>{}); return ctx; }
  const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null;
  try{ctx=new AC({latencyHint:'interactive'});}catch(e){try{ctx=new AC();}catch(e2){return null;}}
  master=ctx.createGain(); master.gain.value=mute?0:vol;
  comp=ctx.createDynamicsCompressor(); comp.threshold.value=-16; comp.knee.value=14; comp.ratio.value=6; comp.attack.value=.004; comp.release.value=.22;
  analyser=ctx.createAnalyser(); analyser.fftSize=512; analyser.smoothingTimeConstant=.7;
  master.connect(comp); comp.connect(ctx.destination); comp.connect(analyser);
  const conv=ctx.createConvolver(); conv.buffer=impulse(3.2,2.6);
  rev=ctx.createGain(); rev.gain.value=1; const revOut=ctx.createGain(); revOut.gain.value=.55;
  rev.connect(conv); conv.connect(revOut); revOut.connect(master);
  const dly=ctx.createDelay(1.5); dly.delayTime.value=.34;
  const fb=ctx.createGain(); fb.gain.value=.36; const dlf=ctx.createBiquadFilter(); dlf.type='lowpass'; dlf.frequency.value=2800;
  dlyIn=ctx.createGain(); dlyIn.gain.value=1; dlyIn.connect(dly); dly.connect(dlf); dlf.connect(fb); fb.connect(dly); const dOut=ctx.createGain(); dOut.gain.value=.5; dlf.connect(dOut); dOut.connect(master);
  sfxBus=bus(master,.45,.3); vocBus=bus(master,.55,.3); musBus=ctx.createGain(); musBus.connect(master);
  noiseBuf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate); const nd=noiseBuf.getChannelData(0); for(let i=0;i<nd.length;i++) nd[i]=Math.random()*2-1;
  return ctx;
 }
 /* ---- кирпичики ---- */
 function tone(o){
  const t=o.t,osc=ctx.createOscillator(),g=ctx.createGain(); osc.type=o.type||'sine';
  osc.frequency.setValueAtTime(o.f,t); if(o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1,o.f2),t+o.dur);
  let node=osc;
  if(o.vib){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=o.vib;lg.gain.value=o.vibD||10;l.connect(lg);lg.connect(osc.detune);l.start(t);l.stop(t+o.dur+.1);}
  if(o.fm){const m=ctx.createOscillator(),mg=ctx.createGain();m.frequency.value=o.f*o.fm;mg.gain.value=o.fmI||50;m.connect(mg);mg.connect(osc.frequency);m.start(t);m.stop(t+o.dur+.1);}
  if(o.filt){const f=ctx.createBiquadFilter();f.type=o.filt.type||'lowpass';f.frequency.setValueAtTime(o.filt.f,t);if(o.filt.f2)f.frequency.exponentialRampToValueAtTime(o.filt.f2,t+o.dur);f.Q.value=o.filt.q||1;node.connect(f);node=f;}
  node.connect(g);
  let out=g; if(o.pan!=null&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=o.pan;g.connect(p);out=p;}
  out.connect(o.dest||sfxBus);
  g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(o.peak||.3,t+(o.att||.01)); g.gain.exponentialRampToValueAtTime(.0001,t+o.dur);
  osc.start(t); osc.stop(t+o.dur+.05);
 }
 function noise(o){
  const s=ctx.createBufferSource(); s.buffer=noiseBuf; s.loop=true;
  const f=ctx.createBiquadFilter(); f.type=o.type||'bandpass'; f.frequency.setValueAtTime(o.f,o.t);
  if(o.f2) f.frequency.exponentialRampToValueAtTime(o.f2,o.t+o.dur); f.Q.value=o.q||1;
  const g=ctx.createGain(); g.gain.setValueAtTime(.0001,o.t); g.gain.exponentialRampToValueAtTime(o.peak||.3,o.t+(o.att||.02)); g.gain.exponentialRampToValueAtTime(.0001,o.t+o.dur);
  s.connect(f); f.connect(g); g.connect(o.dest||sfxBus); s.start(o.t,Math.random()*1.5); s.stop(o.t+o.dur+.05);
 }
 function amTone(f,rate,depth,dur,peak,t,type){
  const o=ctx.createOscillator(); o.type=type||'sine'; o.frequency.value=f;
  const g=ctx.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+dur*.25); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  const l=ctx.createOscillator(); l.frequency.value=rate; const lg=ctx.createGain(); lg.gain.value=peak*depth; l.connect(lg); lg.connect(g.gain);
  o.connect(g); g.connect(sfxBus); o.start(t); l.start(t); o.stop(t+dur+.05); l.stop(t+dur+.05);
 }
 /* ---- словарь голосов существа ---- */
 const V={
  greet(lv){
   const t=ctx.currentTime,f=cents(120*lv.f0,pick([0,350,700]));
   const g=ctx.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.9,t+.3); g.gain.exponentialRampToValueAtTime(.0001,t+1.7); g.connect(vocBus);
   const f1=ctx.createBiquadFilter(),f2=ctx.createBiquadFilter();
   [f1,f2].forEach(x=>{x.type='bandpass';x.Q.value=7;x.connect(g);});
   f1.frequency.setValueAtTime(350,t); f1.frequency.exponentialRampToValueAtTime(720,t+1.2);
   f2.frequency.setValueAtTime(900,t); f2.frequency.exponentialRampToValueAtTime(2300,t+1.3);
   for(let i=0;i<lv.v+1;i++){
    const o=ctx.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(f*1.12,t+1.2); o.detune.value=(i-1)*9;
    const l=ctx.createOscillator(),lg=ctx.createGain(); l.frequency.value=5.5; lg.gain.value=22; l.connect(lg); lg.connect(o.detune);
    o.connect(f1); o.connect(f2); o.start(t); l.start(t); o.stop(t+1.8); l.stop(t+1.8);
   }
  },
  purr(lv){const t=ctx.currentTime;amTone(78*lv.f0,24,.9,2.2,.4,t,'sawtooth');amTone(156*lv.f0,24,.7,2.2,.12,t,'triangle');noise({t,type:'lowpass',f:200,dur:2,peak:.1,att:.3});},
  sigh(lv){const t=ctx.currentTime;noise({t,type:'lowpass',f:320,f2:110,dur:2.2,peak:.12,att:.8});tone({type:'sine',f:55*lv.f0,t,dur:2.2,peak:.14,att:.9});},
  chirp(lv){
   const t=ctx.currentTime,n=3+Math.floor(Math.random()*3),base=330*lv.f0;
   for(let i=0;i<n;i++){const c=SCALE[2+Math.floor(Math.random()*6)]+i*70;
    tone({type:'sine',f:cents(base,c),f2:cents(base,c+rnd(100,500)),t:t+i*.1,dur:.16,peak:.22,vib:18,vibD:30,pan:rnd(-.6,.6)});}
  },
  trill(lv){
   const t=ctx.currentTime,n=lv.v>3?12:8;
   for(let i=0;i<n;i++){tone({type:i%2?'triangle':'sine',f:cents(520*lv.f0,pick(SCALE)+(i%2?0:350)),t:t+i*.065,dur:.12,peak:.2,pan:rnd(-.8,.8),fm:2,fmI:60});}
  },
  growl(lv){
   const t=ctx.currentTime;
   tone({type:'sawtooth',f:62*lv.f0,f2:48*lv.f0,t,dur:.9,peak:.4,fm:.5,fmI:120,vib:30,vibD:60,filt:{f:700,f2:300,q:6}});
   noise({t,type:'bandpass',f:400,f2:1200,q:4,dur:.8,peak:.12});
   tone({type:'sine',f:640,t,dur:.5,peak:.12,fm:1.41,fmI:300});
  },
  drop(lv){
   const t=ctx.currentTime,b=t+.38;
   noise({t,type:'highpass',f:300,f2:6000,q:1,dur:.38,peak:.3,att:.3});
   tone({type:'sine',f:160,f2:38,t:b,dur:.9,peak:.7,att:.005});
   noise({t:b,type:'lowpass',f:2500,f2:200,dur:.5,peak:.35,att:.005});
   const o=ctx.createOscillator(); o.type='sawtooth'; o.frequency.value=49*lv.f0;
   const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1200; f.Q.value=12;
   const l=ctx.createOscillator(),lg=ctx.createGain(); l.frequency.value=4.67; lg.gain.value=2400; l.connect(lg); lg.connect(f.detune);
   const g=ctx.createGain(); g.gain.setValueAtTime(.0001,b); g.gain.exponentialRampToValueAtTime(.5,b+.02); g.gain.exponentialRampToValueAtTime(.0001,b+1.6);
   const ws=ctx.createWaveShaper(); ws.curve=curve(80);
   o.connect(f); f.connect(ws); ws.connect(g); g.connect(sfxBus); o.start(b); l.start(b); o.stop(b+1.7); l.stop(b+1.7);
  },
  panic(lv){const t=ctx.currentTime;for(let i=0;i<10;i++)tone({type:'sine',f:cents(720*lv.f0,rnd(0,700)),t:t+i*.05,dur:.07,peak:.15,vib:40,vibD:80,pan:rnd(-1,1)});},
  whimper(lv){const t=ctx.currentTime;tone({type:'triangle',f:300*lv.f0,f2:190*lv.f0,t,dur:1.2,peak:.28,att:.15,vib:5,vibD:50,filt:{f:900,q:3}});tone({type:'triangle',f:240*lv.f0,f2:150*lv.f0,t:t+.5,dur:1,peak:.16,att:.1,vib:5,vibD:50,filt:{f:700,q:3}});},
  /* то самое «открывающее» звучание гордости */
  fanfare(lv){
   const t=ctx.currentTime,deg=[0,350,700,1200,1900],base=196*lv.f0;
   deg.forEach((c,i)=>{const f=cents(base,c),s=t+i*.13;
    tone({type:'sawtooth',f,t:s,dur:1.1-i*.05,peak:.18,att:.02,filt:{f:2200,q:2}});
    tone({type:'sine',f:f*2,t:s,dur:1.1-i*.05,peak:.12,att:.02});});
  },
  riser(lv){
   const t=ctx.currentTime,b=t+1.2;
   noise({t,type:'highpass',f:200,f2:9000,q:1,dur:1.2,peak:.4,att:1});
   tone({type:'sine',f:80,f2:1400,t,dur:1.2,peak:.28,att:1});
   tone({type:'sawtooth',f:40,f2:700,t,dur:1.2,peak:.12,att:1,fm:2,fmI:80});
   tone({type:'sine',f:130,f2:34,t:b,dur:1.4,peak:.8,att:.005});
   noise({t:b,type:'lowpass',f:3000,f2:200,dur:1.2,peak:.5,att:.005});
   for(let i=0;i<lv.v;i++)tone({type:'sine',f:cents(220*lv.f0,SCALE[i*2]),t:b,dur:2.2,peak:.12,att:.3,pan:rnd(-.7,.7)});
  },
  thump(){const t=ctx.currentTime;tone({type:'sine',f:150,f2:42,t,dur:.22,peak:.6,att:.003});noise({t,type:'lowpass',f:2000,dur:.05,peak:.15,att:.002});},
  coin(){const t=ctx.currentTime;tone({type:'square',f:1318,t,dur:.09,peak:.08});tone({type:'square',f:1760,t:t+.07,dur:.3,peak:.08});},
  laugh(lv){Laugh.play(lv);}
 };
 /* ---- фоновое «дыхание»: FM-дрон под настроение (по желанию) ---- */
 function buildDrone(){
  const o1=ctx.createOscillator(); o1.type='sawtooth'; const o2=ctx.createOscillator(); o2.type='sawtooth'; const sub=ctx.createOscillator(); sub.type='sine';
  const mod=ctx.createOscillator(); const modG=ctx.createGain(); mod.connect(modG); modG.connect(o1.frequency);
  const pre=ctx.createGain(); pre.gain.value=.5;
  const g1=ctx.createGain(); g1.gain.value=.5; const g2=ctx.createGain(); g2.gain.value=.4; const gs=ctx.createGain(); gs.gain.value=.6;
  o1.connect(g1); g1.connect(pre); o2.connect(g2); g2.connect(pre); sub.connect(gs); gs.connect(pre);
  const harm=[1.5,2,3,4.01,5.02].map(r=>{const o=ctx.createOscillator();const g=ctx.createGain();g.gain.value=0;o.connect(g);g.connect(pre);return {o,g,r};});
  const clean=ctx.createGain(),dist=ctx.createGain(),ws=ctx.createWaveShaper(); ws.curve=curve(40); ws.oversample='2x';
  pre.connect(clean); pre.connect(ws); ws.connect(dist);
  const filt=ctx.createBiquadFilter(); filt.type='lowpass'; filt.frequency.value=900; filt.Q.value=2;
  clean.connect(filt); dist.connect(filt);
  const amp=ctx.createGain(); amp.gain.value=0; filt.connect(amp); amp.connect(master); amp.connect(rev);
  const lfo=ctx.createOscillator(); const lfoF=ctx.createGain(); lfo.connect(lfoF); lfoF.connect(filt.detune);
  const lfoA=ctx.createGain(); lfo.connect(lfoA); lfoA.connect(amp.gain);
  [o1,o2,sub,mod,lfo].concat(harm.map(h=>h.o)).forEach(o=>o.start());
  drone={o1,o2,sub,mod,modG,harm,filt,amp,lfo,lfoF,lfoA,clean,dist};
  try{ if(Aud.hook&&Aud.hook.droneBuild) Aud.hook.droneBuild(drone); }catch(e){}
 }
 function tuneDrone(a,lv,fast){
  if(!ctx||!drone) return; const t=ctx.currentTime,tc=fast?.08:.45,hk=Aud.hook,f0=a.f0*lv.f0*(hk&&hk.droneRoot?hk.droneRoot():1);
  drone.o1.frequency.setTargetAtTime(f0,t,tc); drone.o2.frequency.setTargetAtTime(f0,t,tc);
  drone.o2.detune.setTargetAtTime(a.det,t,tc); drone.o1.detune.setTargetAtTime(-a.det*.6,t,tc);
  drone.sub.frequency.setTargetAtTime(f0/2,t,tc);
  drone.mod.frequency.setTargetAtTime(f0*a.fm,t,tc); drone.modG.gain.setTargetAtTime(a.fmI,t,tc);
  drone.harm.forEach((h,i)=>{h.o.frequency.setTargetAtTime(f0*h.r,t,tc);h.g.gain.setTargetAtTime(i<lv.v-1?.16/(i+1):0,t,tc);});
  drone.filt.frequency.setTargetAtTime(a.cut*(1+(lv.v-1)*.12)*(hk&&hk.droneCut?hk.droneCut():1),t,tc); drone.filt.Q.setTargetAtTime(a.q,t,tc);
  drone.lfo.frequency.setTargetAtTime(a.lfo,t,tc); drone.lfoF.gain.setTargetAtTime(a.lfoD*900,t,tc);
  drone.dist.gain.setTargetAtTime(a.dist,t,tc); drone.clean.gain.setTargetAtTime(1-a.dist*.75,t,tc);
  const base=a.g*.2; drone.amp.gain.setTargetAtTime(droneOn?base:0,t,tc);
  drone.lfoA.gain.setTargetAtTime(droneOn?base*Math.min(.85,a.lfoD*.38):0,t,tc);
 }

 /* ---- голос: формантный синтез гласных ---- */
 const FORM={'а':[800,1200,2600],'о':[520,900,2500],'у':[330,800,2400],'и':[300,2300,3000],'э':[560,1850,2600],'ы':[380,1500,2500],
  'm':[250,1100,2300],'l':[380,1300,2500]};
 const VOW={'а':'а','я':'а','о':'о','ё':'о','у':'у','ю':'у','и':'и','ы':'ы','э':'э','е':'э'};
 const JOT={'я':1,'ю':1,'ё':1,'е':1};
 function voiceNote(o){ /* o: t,f,dur,vowel,vol,vib,fs,dest,pan,glideFrom,breath,voices */
  const t=o.t,dur=o.dur,vf=FORM[o.vowel]||FORM['а'],fs=(o.fs||1)*(Aud.hook&&Aud.hook.fs?Aud.hook.fs():1),v=o.vol==null?.35:o.vol;
  const env=ctx.createGain(); env.gain.setValueAtTime(.0001,t);
  env.gain.exponentialRampToValueAtTime(v,t+Math.min(.06,dur*.3)); env.gain.setValueAtTime(v,t+Math.max(.07,dur*.7)); env.gain.exponentialRampToValueAtTime(.0001,t+dur);
  let out=env; if(o.pan!=null&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=o.pan;env.connect(p);out=p;}
  out.connect(o.dest||vocBus);
  const G=[1,.55,.3];
  vf.forEach((fr,i)=>{const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(fr*fs*(o.from?o.from[i]/fr:1),t);
   if(o.from) bp.frequency.linearRampToValueAtTime(fr*fs,t+.06); bp.Q.value=[9,11,13][i];
   const g=ctx.createGain();g.gain.value=G[i]*(i===0?1.4:1); bp.connect(g); g.connect(env); o['_b'+i]=bp;});
  const nv=o.voices||2;
  for(let k=0;k<nv;k++){
   const os=ctx.createOscillator(); os.type='sawtooth';
   const f0=o.f,f1=o.f2||o.f;
   if(o.glideFrom){os.frequency.setValueAtTime(o.glideFrom,t);os.frequency.exponentialRampToValueAtTime(f0,t+.07);}
   else os.frequency.setValueAtTime(f0,t);
   if(f1!==f0) os.frequency.exponentialRampToValueAtTime(f1,t+dur);
   os.detune.value=(k-(nv-1)/2)*9;
   if(o.vib!==0){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=o.vibHz||5.6;lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(o.vib||22,t+Math.min(.35,dur*.6));l.connect(lg);lg.connect(os.detune);l.start(t);l.stop(t+dur+.05);}
   const og=ctx.createGain(); og.gain.value=.5/nv; os.connect(og); og.connect(o._b0); og.connect(o._b1); og.connect(o._b2);
   os.start(t); os.stop(t+dur+.05);
  }
  if(o.breath!==0){ const s=ctx.createBufferSource(); s.buffer=noiseBuf; s.loop=true; const bg=ctx.createGain(); bg.gain.value=o.breath==null?.18:o.breath;
   s.connect(bg); bg.connect(o._b0); bg.connect(o._b1); bg.connect(o._b2); s.start(t,Math.random()); s.stop(t+dur+.05); }
 }
 /* согласные: короткие шумовые и гудящие вставки перед гласной */
 const CONS={
  'с':{n:[6500,1.2,.055,.2]},'з':{n:[5500,1.2,.06,.15],v:1},'ш':{n:[3200,1,.07,.22]},'ж':{n:[2800,1,.07,.16],v:1},'щ':{n:[3600,1,.09,.2]},
  'ч':{n:[4200,1.4,.05,.22]},'ц':{n:[6000,1.5,.045,.22]},'х':{n:[1800,.7,.06,.16]},'ф':{n:[4500,.6,.055,.12]},'в':{n:[2500,.6,.05,.1],v:1},
  'п':{n:[1400,1,.025,.3]},'б':{n:[500,1,.03,.25],v:1},'т':{n:[3500,1,.022,.3]},'д':{n:[1800,1,.03,.22],v:1},'к':{n:[2200,1,.03,.3]},'г':{n:[900,1,.035,.22],v:1},
  'м':{m:'m'},'н':{m:'m'},'л':{m:'l'},'р':{m:'l',trill:1},'й':{m:'l'}
 };
 function consonant(ch,t,f,fs,dest){
  const c=CONS[ch]; if(!c) return .0;
  if(c.n){ noise({t,type:'bandpass',f:c.n[0],q:c.n[1]+3,dur:c.n[2],peak:c.n[3]*.6,att:.004,dest:dest||vocBus});
   if(c.v) voiceNote({t,f:f*.98,dur:c.n[2]+.03,vowel:'m',vol:.18,vib:0,breath:0,fs,dest,voices:1}); return c.n[2]*.8; }
  if(c.m){ voiceNote({t,f,dur:.07,vowel:c.m,vol:.28,vib:0,breath:0,fs,dest,voices:1}); return .06; }
  return 0;
 }
 /* ---- смех: серия «ха» с падающим тоном ---- */
 const Laugh={
  play(lv,opt){
   if(!ensure()) return 0; opt=opt||{};
   const SKL=Aud.hook&&Aud.hook.laugh?Aud.hook.laugh():null,t0=ctx.currentTime+.02,n=opt.n||5+Math.floor(Math.random()*4),gap=opt.gap||.125,base=(opt.f||300)*(lv?lv.f0:1)*(lv&&lv.v>3?.8:1)*(SKL?SKL.f:1),giggle=!!opt.giggle,times=[];
   for(let i=0;i<n;i++){
    const t=t0+i*gap*(1+i*.03), f=base*(1-i*.035)*(1+(Math.random()-.5)*.05), amp=Math.max(.1,1-i/(n+1)*.9);
    noise({t,type:'bandpass',f:giggle?2800:1900,q:1.2,dur:.05,peak:.2*amp,att:.004,dest:vocBus});
    voiceNote({t:t+.03,f:f*1.05,f2:f*.95,dur:.1,vowel:giggle?'и':((SKL&&SKL.vowel)||'а'),vol:1.7*amp,vib:0,breath:.25,fs:giggle?1.15:1,voices:2,pan:rnd(-.25,.25)});
    times.push(t-ctx.currentTime);
   }
   Mus.duck(n*gap+.4);
   return times;
  }
 };
 /* ---- слоги: разбиение русского текста ---- */
 const VOWELS='аеёиоуыэюя';
 const isV=c=>VOWELS.includes(c);
 function syllabify(text){
  const out=[], words=text.toLowerCase().replace(/[^а-яё\s-]/g,'').split(/[\s-]+/).filter(Boolean);
  let prefix='';
  words.forEach((w,wi)=>{
   const vi=[]; for(let i=0;i<w.length;i++) if(isV(w[i])) vi.push(i);
   if(!vi.length){prefix+=w;return;}
   const sy=[]; let start=0;
   for(let k=0;k<vi.length;k++){
    const i=vi[k]; let end;
    if(k===vi.length-1) end=w.length;
    else{
     const j=vi[k+1]; let e=i+1;
     while(e<j&&'йьъ'.includes(w[e])) e++;      /* й, ь, ъ уходят в коду */
     if(j-e>=2) e++;                              /* из кластера одна согласная в коду */
     end=e;
    }
    sy.push(w.slice(start,end)); start=end;
   }
   sy.forEach((s,k)=>{
    if(k===0&&prefix){s=prefix+s;prefix='';}
    const v=[...s].findIndex(c=>isV(c)), vc=s[v];
    out.push({text:s,on:s.slice(0,v).replace(/[ьъ]/g,''),v:vc,vow:VOW[vc]||'а',jot:!!JOT[vc]&&(v===0||k===0&&false),co:s.slice(v+1).replace(/[ьъ]/g,''),wordEnd:k===sy.length-1,wordStart:k===0,wi});
   });
  });
  return out;
 }
 return {
  get ctx(){return ctx;}, ensure, get ready(){return !!ctx;}, mtof, cents, curve, tone, noise, bus, voiceNote, consonant, syllabify, Laugh,
  get master(){return master;}, get rev(){return rev;}, get dlyIn(){return dlyIn;}, get musBus(){return musBus;}, get vocBus(){return vocBus;}, get sfxBus(){return sfxBus;},
  get analyser(){return analyser;}, get noiseBuf(){return noiseBuf;},
  setVolume(v,m){vol=v;mute=!!m; if(ctx) master.gain.setTargetAtTime(mute?0:vol,ctx.currentTime,.05);},
  setDrone(on){droneOn=!!on; if(on&&ensure()&&!drone) buildDrone(); if(lastTune) tuneDrone(lastTune.a,lastTune.lv,true); else if(drone&&!on) drone.amp.gain.setTargetAtTime(0,ctx.currentTime,.2);},
  tune(a,lv,fast){lastTune={a,lv}; if(droneOn&&ctx) tuneDrone(a,lv,fast);},
  play(name,lv){ if(mute) return; if(!ensure()) return; try{ if(Aud.hook&&Aud.hook.play&&Aud.hook.play(name,lv)) return; (V[name]||V.chirp)(lv);}catch(e){console.warn('core sfx',e);} },
   reDrone(){ if(!ctx||!drone) return; try{ if(Aud.hook&&Aud.hook.droneBuild) Aud.hook.droneBuild(drone); if(lastTune) tuneDrone(lastTune.a,lastTune.lv,false); }catch(e){} },
   get muted(){return mute;},
  level(){ if(!analyser) return 0; const d=new Uint8Array(analyser.fftSize); analyser.getByteTimeDomainData(d); let s=0; for(let i=0;i<d.length;i++){const x=(d[i]-128)/128;s+=x*x;} return Math.sqrt(s/d.length); }
 };
})();
