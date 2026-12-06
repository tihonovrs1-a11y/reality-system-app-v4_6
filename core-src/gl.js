/* ───────── РЕНДЕР НА ЧИСТОМ WEBGL (без библиотек, работает офлайн) ───────── */
const NOISE=`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const SH={};
SH.shellVS=NOISE+`
attribute vec3 aPos;
uniform mat4 uMV,uP; uniform mat3 uNM;
uniform float uTime,uPh,uAmp,uFreq,uSpike,uSharp,uSFreq,uJit,uPulse;
uniform vec4 uTouch;
varying vec3 vUnit; varying vec3 vNv; varying vec3 vVp; varying float vTip;
float gTip;
float field(vec3 p){
  float t=uPh;
  float n=snoise(p*uFreq+vec3(0.0,t,t*0.5))*0.62+snoise(p*uFreq*2.3-vec3(t*0.7,0.0,t*1.1))*0.28;
  float d=n*uAmp;
  float s=snoise(p*uSFreq+vec3(t*0.25,-t*0.15,t*0.2));
  s=clamp((s-0.12)/0.88,0.0,1.0);
  gTip=pow(s,uSharp);
  d+=gTip*uSpike;
  d+=snoise(p*11.0+vec3(uTime*23.0))*uJit;
  d+=uTouch.w*pow(max(dot(p,uTouch.xyz),0.0),10.0);
  return d;
}
vec3 dp(vec3 p){return p*(1.0+field(p))*uPulse;}
void main(){
  vec3 p=normalize(aPos);
  vec3 a=abs(p.y)<0.95?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0);
  vec3 tg=normalize(cross(a,p)); vec3 bt=cross(p,tg);
  float e=0.02;
  vec3 d0=dp(p); float tip0=gTip;
  vec3 d1=dp(normalize(p+tg*e));
  vec3 d2=dp(normalize(p+bt*e));
  vec3 n=normalize(cross(d1-d0,d2-d0));
  if(dot(n,p)<0.0) n=-n;
  vUnit=p; vTip=tip0;
  vec4 mv=uMV*vec4(d0,1.0);
  vVp=mv.xyz; vNv=normalize(uNM*n);
  gl_Position=uP*mv;
}`;
SH.shellFS=NOISE+`
uniform float uTime,uEnergy,uFres,uFil,uIrid,uDissolve,uWin,uFlash,uTip;
uniform vec3 uC1,uC2,uC3;
varying vec3 vUnit; varying vec3 vNv; varying vec3 vVp; varying float vTip;
void main(){
  vec3 N=normalize(vNv); vec3 V=normalize(-vVp);
  float ndv=max(dot(N,V),0.0);
  float fr=pow(1.0-ndv,uFres);
  float dn=snoise(vUnit*2.6+vec3(0.0,uTime*0.1,0.0))*0.5+0.5;
  float edge=0.0;
  if(uDissolve>0.001){ if(dn<uDissolve) discard; edge=smoothstep(uDissolve+0.09,uDissolve,dn); }
  float t=uTime*0.22;
  vec3 q=vUnit*2.1;
  float n1=snoise(q+vec3(t,-t*0.7,t*0.4));
  float n2=snoise(q*2.4-vec3(t*0.5,t,-t*0.3));
  float n3=snoise(q*5.0+vec3(-t*1.3,t,t*0.6));
  float fil=1.0-smoothstep(0.0,0.06,abs(n1*0.6+n2*0.3+n3*0.1));
  fil+=0.5*(1.0-smoothstep(0.0,0.035,abs(n2*0.5-n3*0.5)));
  fil*=uFil;
  float ph=n1*0.35+fr*1.2+ndv*0.6+uTime*0.04;
  vec3 irid=0.5+0.5*cos(6.28318*(ph+vec3(0.0,0.33,0.67)));
  vec3 body=mix(uC1,uC2,smoothstep(-0.7,0.7,n1));
  body*=0.45+0.55*(n2*0.5+0.5);
  body=mix(body,uC3*0.8,fr*0.55);
  vec3 col=body;
  col=mix(col,irid*(uC2*0.5+uC3*0.8)*1.3,uIrid*(0.25+0.75*fr));
  col+=fil*mix(uC3,vec3(1.0),0.45)*1.25;
  col+=uC3*fr*1.1;
  col+=(uC3*vTip*1.6+vec3(vTip*vTip)*0.5)*uTip;
  col+=uFlash*uC3;
  col+=edge*mix(uC3,vec3(1.0),0.5)*2.2;
  col*=uEnergy;
  col=1.0-exp(-col*1.25);
  float alpha=1.0-(uWin+0.06)*(1.0-fr)*(1.0-clamp(fil,0.0,1.0)*0.6);
  gl_FragColor=vec4(col,alpha);
}`;
SH.coreVS=`attribute vec3 aPos; uniform mat4 uMV,uP; uniform mat3 uNM; uniform float uPulse; varying vec3 vN; varying vec3 vP;
void main(){vP=aPos*0.62;vN=normalize(uNM*aPos);gl_Position=uP*uMV*vec4(aPos*0.62*uPulse,1.0);}`;
SH.coreFS=NOISE+`uniform vec3 uC2,uC3; uniform float uPh,uAmt; varying vec3 vN; varying vec3 vP;
void main(){
  float ndv=abs(normalize(vN).z);
  float n=snoise(vP*3.0+vec3(uPh*0.6))*0.5+0.5;
  float g=pow(ndv,2.2)*(0.55+0.7*n)*uAmt;
  gl_FragColor=vec4(mix(uC2,uC3,pow(ndv,3.0))*1.6,clamp(g,0.0,1.0));
}`;
SH.partVS=NOISE+`
attribute vec4 aSeed;
uniform mat4 uMV,uP;
uniform float uTime,uPh,uPW,uShell,uBurst,uPx,uKick;
varying float vA; varying float vH;
void main(){
  vec3 d=normalize(aSeed.xyz*2.0-1.0+0.0001);
  float a=uPh*(0.2+aSeed.w*0.7)+aSeed.x*6.283;
  float c=cos(a),s=sin(a);
  d=vec3(d.x*c-d.z*s,d.y,d.x*s+d.z*c);
  float f=uPh*0.25;
  vec3 fl=vec3(snoise(d*1.3+vec3(f)),snoise(d*1.3+vec3(7.1,f,3.3)),snoise(d*1.3+vec3(1.7,5.2,f)));
  d=normalize(d+fl*0.35);
  float r=uShell+aSeed.z*uPW*(0.6+0.4*sin(uTime*0.7+aSeed.y*6.283))+uBurst*(1.0+aSeed.y*3.5);
  vec4 mv=uMV*vec4(d*r,1.0);
  gl_Position=uP*mv;
  gl_PointSize=clamp((0.018+aSeed.w*0.05)*(1.0+uKick*1.2)*uPx/(-mv.z),1.0,40.0);
  vA=0.35+0.65*aSeed.y; vH=aSeed.w;
}`;
SH.partFS=`uniform vec3 uC2,uC3; uniform float uAlpha; varying float vA; varying float vH;
void main(){
  float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0) discard;
  float g=pow(1.0-d,2.0);
  gl_FragColor=vec4(mix(uC2,uC3,vH)*1.4+vec3(g*0.3),g*vA*uAlpha);
}`;
SH.galVS=`attribute vec3 aPos; attribute float aR; uniform mat4 uMV,uP; uniform float uPh,uPx,uSize; varying float vR;
void main(){
  float r=aPos.x; float ang=aPos.y+uPh*(1.6/(r*2.5+0.35));
  vec3 pos=vec3(cos(ang)*r,aPos.z,sin(ang)*r)*uSize;
  vec4 mv=uMV*vec4(pos,1.0);
  gl_Position=uP*mv;
  gl_PointSize=clamp((0.012+aR*0.03)*(1.0+(1.0-r)*1.5)*uPx/(-mv.z),1.0,24.0);
  vR=r;
}`;
SH.galFS=`uniform vec3 uC2,uC3; uniform float uAlpha; varying float vR;
void main(){
  float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0) discard;
  float g=pow(1.0-d,2.0);
  gl_FragColor=vec4(mix(uC3,uC2,smoothstep(0.0,0.9,vR))*1.5,g*uAlpha);
}`;
SH.torVS=`attribute vec4 aSeed; uniform mat4 uMV,uP; uniform float uPh,uPp,uPx,uR,uTwist,uAct,uSpin,uLag; varying float vH; varying float vG; varying float vA;
void main(){
  float th0=aSeed.x*6.28318;
  float th=th0+(uPh-uLag*0.55)*(0.6+aSeed.w*0.8);
  float fl=mix(uPp*(0.5+aSeed.w), uSpin*(0.85+aSeed.w*0.3)-uLag*(1.0+aSeed.w*0.3), uAct);
  float yb=aSeed.y*3.0; float ya=(floor(yb)+fract(yb)*0.3)/3.0;
  float q=mix(aSeed.y,ya,uAct)*6.28318+mix(th,th0,uAct)*uTwist+fl;
  float rr=uR*0.34*(0.35+0.65*aSeed.z)*(1.0+0.12*uAct*sin(th*4.0-uSpin*1.7));
  float cr=uR+rr*cos(q);
  vec3 pos=vec3(cr*cos(th),rr*sin(q),cr*sin(th));
  vec4 mv=uMV*vec4(pos,1.0);
  gl_Position=uP*mv;
  float stp=step(0.88,aSeed.w);
  gl_PointSize=clamp((0.016+aSeed.w*0.026)*(1.0+0.35*uAct+uAct*stp*0.9)*uPx/(-mv.z),1.0,14.0);
  vH=aSeed.w; vG=0.5+0.5*sin(th*3.0-mix(uPp*2.0,uSpin*2.0,uAct)); vA=uAct;
}`;
SH.torFS=`uniform vec3 uC2,uC3; uniform float uAlpha; varying float vH; varying float vG; varying float vA;
void main(){
  float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0) discard;
  float g=pow(1.0-d,1.8);
  vec3 col=mix(uC2,uC3,vG*0.6+vH*0.4);
  float stp=step(0.88,vH);
  col=mix(col,vec3(1.0,0.97,0.9),vA*(0.22*vG+0.6*stp));
  gl_FragColor=vec4(col*(1.15+0.35*vA),g*uAlpha*(0.4+0.6*vG)*(1.0+vA*stp*0.8));
}`;
/* ───────── ШЕЙДЕРЫ СКИНОВ (отдельные программы; при ошибке компиляции остаётся оригинал) ───────── */
const MOTIF_FN=`
uniform float uMot,uMotA,uMotS,uMotT; uniform vec3 uMotC,uMotD;
float h11(float x){return fract(sin(x*127.1)*43758.5453);}
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float lnn(float x,float w){float f=abs(fract(x)-0.5)*2.0;return smoothstep(1.0-w,1.0,f);}
vec3 motif(vec3 p,float t){
  float u=atan(p.z,p.x)/6.28318+0.5;
  float v=asin(clamp(p.y,-1.0,1.0))/3.14159+0.5;
  float S=uMotS; float T=uMotT;
  float m=0.0; float g=0.0; float alt=0.0;
  if(uMot<1.5){
    m=max(lnn(u*S,0.06),lnn(v*S*0.5,0.06));
  } else if(uMot<2.5){
    vec3 c=floor(p*S); float hh=h21(c.xy+c.z*7.3); vec3 f=abs(fract(p*S)-0.5)*2.0; float e=max(max(f.x,f.y),f.z);
    m=smoothstep(0.9,1.0,e)*0.9; g=step(0.72,hh)*(0.5+0.5*sin(t*T+hh*40.0))*0.9; alt=step(0.9,hh);
  } else if(uMot<3.5){
    float cl=floor(u*S*2.0); float sp=0.35+h11(cl)*0.8; float y=fract(v*S*0.5-t*sp*T*0.3+h11(cl+3.0));
    float trail=pow(1.0-y,3.0); float glyph=step(0.35,h21(vec2(cl,floor(v*S*1.5)+floor(t*3.0*sp))));
    alt=smoothstep(0.92,1.0,1.0-y); m=trail*glyph+alt*0.8; g=0.25;
  } else if(uMot<4.5){
    float sc=0.5+0.5*sin(v*S*40.0-t*T*2.0); float row=floor(v*S*1.2); float gl1=step(0.9,h21(vec2(row,floor(t*5.0))));
    float shift=lnn(u*S*2.0+gl1*3.0,0.3);
    m=sc*0.28+gl1*shift*0.9; alt=gl1; g=(1.0-sc)*0.15;
  } else if(uMot<5.5){
    float w=sin(v*S*6.28318+snoise(p*1.7)*3.0+t*0.05*T);
    m=smoothstep(0.55,1.0,w)*0.7+h21(floor(p.xy*70.0)+floor(p.z*70.0))*0.05;
    g=smoothstep(0.1,1.0,-w)*0.6; alt=smoothstep(0.7,1.0,w);
  } else if(uMot<6.5){
    float ang=atan(p.z,p.x); float rad=acos(clamp(p.y,-1.0,1.0));
    float s=sin(ang*3.0+rad*S*0.9-t*T); float eq=exp(-p.y*p.y*60.0);
    m=smoothstep(0.7,1.0,s)*0.55+eq*0.95; g=smoothstep(0.2,1.0,-s)*0.45*(1.0-eq); alt=eq;
  } else if(uMot<7.5){
    float a=abs(fract(u*S+t*0.03*T)-0.5)*2.0; float b=abs(fract(v*S*0.6)-0.5)*2.0; float k=abs(a-b);
    m=1.0-smoothstep(0.0,0.07,k); g=step(a,b)*0.5; alt=step(b,a);
  } else if(uMot<8.5){
    float ridge=1.0-abs(snoise(p*2.2+vec3(0.0,0.0,t*0.04*T))); float belt=lnn(v*S*0.5,0.05);
    m=max(pow(ridge,7.0)*0.6,belt*0.9); alt=belt; g=(1.0-ridge)*0.12;
  } else if(uMot<9.5){
    float r1=1.0-abs(snoise(p*3.0+vec3(0.0,t*0.05*T,0.0))); float r2=1.0-abs(snoise(p*5.5-vec3(t*0.04*T,0.0,2.0)));
    m=pow(r1,9.0)+pow(r2,12.0)*0.6; g=smoothstep(0.0,0.6,0.6-r1*0.6)*0.5; alt=smoothstep(0.55,0.75,snoise(p*1.1+vec3(3.0))*0.5+0.5);
  } else if(uMot<10.5){
    float d=acos(clamp(p.y,-1.0,1.0))/3.14159; float rg=floor(d*S); float wire=lnn(d*S,0.08)+lnn(u*20.0,0.05)*0.6;
    m=0.55+wire*0.45; alt=mod(rg,2.0); if(d<0.03){alt=1.0;m=1.0;}
  } else if(uMot<11.5){
    float row=floor(v*S); float cu=u*S*3.0; float hh=h21(vec2(floor(cu),row)); float bar=1.0-smoothstep(0.1,0.16,abs(fract(cu)-0.5));
    float belt=lnn(v*S,0.05);
    m=max(step(0.5,hh)*bar*0.85,belt*0.8); alt=belt; g=(1.0-bar)*0.2;
  } else if(uMot<12.5){
    float row=floor(v*S); float cu=u*S*2.5; float hh=h21(vec2(floor(cu),row)); float fu=fract(cu); float fv=fract(v*S);
    float bx=step(0.15,fu)*(1.0-step(0.85,fu))*step(0.2,fv)*(1.0-step(0.8,fv)); float belt=lnn(v*S,0.07);
    m=max(bx*step(0.45,hh)*0.85,belt*0.9); alt=belt; g=(1.0-bx)*0.18;
  } else if(uMot<13.5){
    vec2 gp=vec2(u*S*2.0,v*S); vec2 id=floor(gp); vec2 f=fract(gp)-0.5; float hh=h21(id);
    float dd=1.0-smoothstep(0.05,0.14,length(f)); float pulse=0.5+0.5*sin(t*T*2.0+hh*6.28318);
    float lh=lnn(gp.y+0.5,0.06)*step(0.5,h21(id+vec2(0.3,1.7))); float lv=lnn(gp.x+0.5,0.06)*step(0.5,h21(id+vec2(2.1,0.4)));
    m=max(dd*(0.5+0.5*pulse),max(lh,lv)*0.55); alt=step(0.85,hh);
  } else if(uMot<14.5){
    vec3 pa=normalize(vec3(0.7,0.3,0.5)); vec3 pb=normalize(vec3(-0.6,0.2,-0.7));
    float da=acos(clamp(dot(p,pa),-1.0,1.0)); float db=acos(clamp(dot(p,pb),-1.0,1.0));
    float w=sin(da*S*2.0-t*T*2.0)+sin(db*S*2.0-t*T*2.0);
    m=smoothstep(1.0,2.0,w); g=smoothstep(1.0,2.0,-w)*0.45; alt=0.5+0.5*sin(da*S-db*S);
  } else if(uMot<15.5){
    float fy=fract(v*S*0.5); float band=lnn(v*S*0.5,0.03); float nb=1.0-smoothstep(0.0,0.07,min(fy,1.0-fy));
    float ticks=lnn(u*S*8.0,0.25); float wedge=smoothstep(0.88,1.0,fract(u-t*0.08*T))*0.7;
    m=max(max(band*0.7,nb*ticks*0.8),wedge); alt=wedge;
  } else if(uMot<16.5){
    vec2 gp=vec2(u*S*2.0,v*S); vec2 id=floor(gp); float hh=h21(id); float gridl=max(lnn(gp.x,0.05),lnn(gp.y,0.05));
    float eqb=1.0-smoothstep(0.015,0.045,abs(p.y));
    m=max(gridl*0.8,eqb); g=step(0.5,hh)*0.4; alt=eqb;
  } else if(uMot<17.5){
    float c=sin(u*6.28318*S*0.5+snoise(vec3(p.x*1.5,p.y*2.0-t*0.08*T,p.z*1.5))*2.5+t*0.1*T);
    float band=smoothstep(0.1,1.0,c); float wl=smoothstep(-0.2,0.5,p.y);
    m=band*wl; alt=clamp(p.y*0.6+0.5,0.0,1.0); g=(1.0-wl)*0.15;
  } else if(uMot<18.5){
    float c1=1.0-abs(snoise(p*3.2+vec3(0.0,t*0.12*T,0.0))); float c2=1.0-abs(snoise(p*5.4-vec3(t*0.1*T,0.0,t*0.07*T)));
    m=clamp(pow(c1,10.0)+pow(c2,10.0),0.0,1.0); alt=c2;
  } else if(uMot<19.5){
    float r=1.0-abs(snoise(vec3(p.x*2.4,p.y*5.0,p.z*2.4)));
    vec2 fq=floor(p.xy*45.0); float ff=step(0.994,h21(fq+floor(p.z*37.0)))*(0.5+0.5*sin(t*3.0+h21(fq)*20.0));
    m=max(pow(r,9.0)*0.8,ff); alt=step(0.01,ff); g=(1.0-r)*0.1;
  } else if(uMot<20.5){
    vec3 sd=normalize(vec3(0.4,0.15,0.9)); vec3 ax=normalize(cross(sd,vec3(0.0,1.0,0.0))); vec3 ay=cross(ax,sd);
    float an=atan(dot(p,ay),dot(p,ax)); float fall=smoothstep(0.1,1.0,dot(p,sd)); float rays=0.5+0.5*sin(an*S+t*0.3*T);
    m=rays*fall; alt=1.0-fall;
  } else if(uMot<21.5){
    float w=0.5+0.5*sin(v*S*120.0+snoise(p*2.5)*7.0);
    m=pow(w,4.0)*0.45;
  } else if(uMot<22.5){
    float bl=max(snoise(p*1.6+vec3(0.0,t*0.1*T,0.0)),0.0); float sp1=pow(max(dot(p,normalize(vec3(-0.5,0.7,0.6))),0.0),20.0);
    m=pow(bl,2.5)*0.9+sp1; alt=sp1;
  } else if(uMot<23.5){
    float bb=1.0-smoothstep(0.0,0.1,abs(fract(u+v*0.7-t*0.05*T)-0.5));
    m=bb*0.8;
  } else {
    float s=sin(v*S*6.28318+sin(u*6.28318*3.0+t*T)*1.5); float pole=smoothstep(0.82,0.97,abs(p.y)); float spk=lnn(u*8.0,0.12)*pole;
    m=max(smoothstep(0.75,1.0,s)*0.7,spk); alt=pole; g=smoothstep(0.3,1.0,-s)*0.25;
  }
  return vec3(clamp(m,0.0,1.0),clamp(g,0.0,1.0),clamp(alt,0.0,1.0));
}
`;
(function(){
  const rp=(s,a,b)=>(s&&s.indexOf(a)>=0)?s.replace(a,b):null;
  SH.shellSVS=rp(SH.shellVS,'vec3 dp(vec3 p){return p*(1.0+field(p))*uPulse;}',
`uniform float uSup;
vec3 sup(vec3 p){ if(abs(uSup-2.0)<0.02) return p; vec3 a=pow(abs(p),vec3(uSup)); float k=pow(a.x+a.y+a.z,1.0/uSup); return p/max(k,0.0001); }
vec3 dp(vec3 p){return sup(p)*(1.0+field(p))*uPulse;}`);
  let f=rp(SH.shellFS,'void main(){\n  vec3 N=normalize(vNv);',MOTIF_FN+'void main(){\n  vec3 N=normalize(vNv);');
  f=rp(f,'  col*=uEnergy;',`  if(uMot>0.5&&uMotA>0.002){
    vec3 mm=motif(vUnit,uTime);
    vec3 pc=mix(uMotC,uMotD,mm.z);
    col=col*(1.0-mm.y*0.5*uMotA)+pc*mm.x*uMotA*1.15;
  }
  col*=uEnergy;`);
  SH.shellSFS=f;
  let pv=rp(SH.partVS,'uniform float uTime,uPh,uPW,uShell,uBurst,uPx,uKick;','uniform float uTime,uPh,uPW,uShell,uBurst,uPx,uKick; uniform float uPSt,uPSpd,uPDir;');
  pv=rp(pv,'  vec4 mv=uMV*vec4(d*r,1.0);',`  vec3 pp=d*r;
  if(uPSt>0.5&&uPSt<1.5){
    float an=aSeed.x*6.28318+uPh*0.05; float rad=uShell*0.8+aSeed.y*0.9+uBurst*0.5;
    float yy=fract(aSeed.z+uTime*uPSpd*(0.3+aSeed.w)*uPDir)*2.0-1.0;
    pp=vec3(cos(an)*rad,yy*1.9,sin(an)*rad);
  } else if(uPSt>1.5&&uPSt<2.5){
    float rad=1.25+aSeed.y*0.85+uBurst*0.4; float an=aSeed.x*6.28318+uPh*(0.8/rad)*uPDir;
    pp=vec3(cos(an)*rad,(aSeed.z-0.5)*0.14,sin(an)*rad);
  }
  vec4 mv=uMV*vec4(pp,1.0);`);
  pv=rp(pv,'vA=0.35+0.65*aSeed.y; vH=aSeed.w;','vA=0.35+0.65*aSeed.y; vH=aSeed.w; if(uPSt>0.5) vA*=1.0-smoothstep(1.2,1.9,abs(pp.y));');
  SH.partSVS=pv;
})();
SH.haloVS=`attribute vec3 aPos; uniform mat4 uMV,uP; varying vec2 vUv;
void main(){vUv=aPos.xy*0.5+0.5;gl_Position=uP*uMV*vec4(aPos,1.0);}`;
SH.haloFS=`uniform vec3 uC; uniform float uG; varying vec2 vUv;
void main(){float d=length(vUv-0.5)*2.0;float g=pow(max(1.0-d,0.0),2.4)*uG;gl_FragColor=vec4(uC,g);}`;
SH.starVS=`attribute vec3 aPos; attribute float aS; uniform mat4 uMV,uP; uniform float uTime,uPx; varying float vT;
void main(){
  vec4 mv=uMV*vec4(aPos,1.0);
  gl_Position=uP*mv;
  gl_PointSize=clamp((0.02+aS*0.05)*uPx/(-mv.z),1.4,6.0);
  vT=0.5+0.5*sin(uTime*(1.0+aS*3.0)+aS*40.0);
}`;
SH.starFS=`uniform vec3 uC; varying float vT;
void main(){
  float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0) discard;
  gl_FragColor=vec4(mix(vec3(0.65,0.75,1.0),uC,0.35),(0.15+0.5*vT)*pow(1.0-d,1.5));
}`;
SH.flatVS=`attribute vec3 aPos; uniform mat4 uMV,uP; void main(){gl_Position=uP*uMV*vec4(aPos,1.0);}`;
SH.flatFS=`uniform vec3 uC; uniform float uOp; void main(){gl_FragColor=vec4(uC,uOp);}`;

const M4={
 id(){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);},
 mul(a,b){const o=new Float32Array(16);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;},
 T(x,y,z){const m=M4.id();m[12]=x;m[13]=y;m[14]=z;return m;},
 S(s){const m=M4.id();m[0]=m[5]=m[10]=s;return m;},
 Rx(a){const c=Math.cos(a),s=Math.sin(a),m=M4.id();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;},
 Ry(a){const c=Math.cos(a),s=Math.sin(a),m=M4.id();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;},
 Rz(a){const c=Math.cos(a),s=Math.sin(a),m=M4.id();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;},
 persp(fov,asp,n,f){const t=1/Math.tan(fov/2),m=new Float32Array(16);
  m[0]=t/asp;m[5]=t;m[10]=(f+n)/(n-f);m[11]=-1;m[14]=2*f*n/(n-f);return m;},
 nm(m){/* вращение 3x3 без масштаба */
  const o=new Float32Array(9);
  for(let c=0;c<3;c++){const x=m[c*4],y=m[c*4+1],z=m[c*4+2],l=Math.hypot(x,y,z)||1;o[c*3]=x/l;o[c*3+1]=y/l;o[c*3+2]=z/l;}
  return o;}
};

const GLR=(function(){
 let gl=null,cv=null,W=1,H=1,ok=false,coarseMode=false;
 const FOV=38*Math.PI/180, CAMZ=7.55;
 const P={}, B={}; let last={body:null,rig:null,rigS:1,asp:1};
 function compile(type,src){
  const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
 }
 function prog(name,vs,fs){
  const hf='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  const p=gl.createProgram();
  gl.attachShader(p,compile(gl.VERTEX_SHADER,'precision highp float;\n'+vs));
  gl.attachShader(p,compile(gl.FRAGMENT_SHADER,hf+fs));
  gl.bindAttribLocation(p,0,'aPos'); gl.bindAttribLocation(p,0,'aSeed');
  gl.bindAttribLocation(p,1,'aR'); gl.bindAttribLocation(p,1,'aS');
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(name+': '+gl.getProgramInfoLog(p));
  const u={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name);}
  P[name]={p,u};
 }
 function buf(data,usage,isIdx){
  const b=gl.createBuffer(),t=isIdx?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
  gl.bindBuffer(t,b); gl.bufferData(t,data,usage||gl.STATIC_DRAW); return b;
 }
 let cur=null;
 function use(name,vals){
  const o=P[name]; if(cur!==name){gl.useProgram(o.p);cur=name;}
  for(const k in vals){const l=o.u[k]; if(l==null) continue; const v=vals[k];
   if(typeof v==='number') gl.uniform1f(l,v);
   else if(v.length===16) gl.uniformMatrix4fv(l,false,v);
   else if(v.length===9) gl.uniformMatrix3fv(l,false,v);
   else if(v.length===4) gl.uniform4fv(l,v);
   else if(v.length===3) gl.uniform3fv(l,v);
   else if(v.length===2) gl.uniform2fv(l,v);}
 }
 function attr(b,loc,size,stride,off){
  gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride||0,off||0);
 }
 function lanes(n){for(let i=0;i<2;i++){ if(i<n) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i);} }

 function ringGeo(inner,seg){
  const a=new Float32Array((seg+1)*6);
  for(let i=0;i<=seg;i++){const t=i/seg*Math.PI*2,c=Math.cos(t),s=Math.sin(t);
   a.set([c*inner,s*inner,0,c,s,0],i*6);}
  return {b:buf(a),n:(seg+1)*2};
 }
 function init(canvas,opt){
  cv=canvas; opt=opt||{}; coarseMode=!!opt.coarse;
  /* Safari: без MSAA и без принудительной дискретной видеокарты — иначе повторный показ холста (выход из «Только миссии») может подвисать на секунды */
  const SAF=/^((?!chrome|chromium|android|edg).)*safari/i.test(navigator.userAgent);
  gl=cv.getContext('webgl',{alpha:true,antialias:!(opt.coarse||SAF),premultipliedAlpha:true,depth:true,powerPreference:SAF?'default':'high-performance'})||
     cv.getContext('experimental-webgl');
  if(!gl) return false;
  try{
   prog('shell',SH.shellVS,SH.shellFS); prog('core',SH.coreVS,SH.coreFS); prog('part',SH.partVS,SH.partFS);
   prog('gal',SH.galVS,SH.galFS); prog('halo',SH.haloVS,SH.haloFS); prog('star',SH.starVS,SH.starFS); prog('flat',SH.flatVS,SH.flatFS); prog('tor',SH.torVS,SH.torFS);
  }catch(e){ console.warn('LivingCore shader error:',e.message); gl=null; return false; }
  /* скины: отдельные программы, при ошибке остаётся оригинальный рендер */
  try{ if(SH.shellSVS&&SH.shellSFS) prog('shellS',SH.shellSVS,SH.shellSFS); }catch(e){ delete P.shellS; try{console.warn('skin shell:',e.message);}catch(_){} }
  try{ if(SH.partSVS) prog('partS',SH.partSVS,SH.partFS); }catch(e){ delete P.partS; try{console.warn('skin part:',e.message);}catch(_){} }
  /* сфера */
  const Wd=opt.coarse?96:136, Hd=opt.coarse?64:92, vs=new Float32Array((Wd+1)*(Hd+1)*3), ix=new Uint16Array(Wd*Hd*6);
  let k=0; for(let i=0;i<=Hd;i++){const th=i/Hd*Math.PI;for(let j=0;j<=Wd;j++){const ph=j/Wd*Math.PI*2;
   vs[k++]=Math.sin(th)*Math.cos(ph);vs[k++]=Math.cos(th);vs[k++]=Math.sin(th)*Math.sin(ph);}}
  k=0; for(let i=0;i<Hd;i++)for(let j=0;j<Wd;j++){const a=i*(Wd+1)+j,b=a+Wd+1;
   ix[k++]=a;ix[k++]=a+1;ix[k++]=b; ix[k++]=b;ix[k++]=a+1;ix[k++]=b+1;}
  B.sphere=buf(vs); B.sphereIdx=buf(ix,gl.STATIC_DRAW,true); B.sphereN=ix.length;
  /* частицы */
  B.NP=opt.coarse?1800:3200;
  const ps=new Float32Array(B.NP*4); for(let i=0;i<ps.length;i++) ps[i]=Math.random();
  B.part=buf(ps);
  /* галактика */
  const NG=opt.coarse?2200:3600, gp=new Float32Array(NG*3), gr=new Float32Array(NG);
  for(let i=0;i<NG;i++){const r=Math.pow(Math.random(),.65),arm=i%3;
   gp[i*3]=r; gp[i*3+1]=r*5.2+arm*Math.PI*2/3+(Math.random()-.5)*.55*(1-r*.4); gp[i*3+2]=(Math.random()-.5)*.14*(1-r*.6); gr[i]=Math.random();}
  B.gal=buf(gp); B.galR=buf(gr); B.NG=NG;
  /* тор */
  B.NT=opt.coarse?1500:2600; const ts=new Float32Array(B.NT*4); for(let i=0;i<ts.length;i++) ts[i]=Math.random(); B.tor=buf(ts);
  /* звёзды */
  const NS=520, sp=new Float32Array(NS*3), ss=new Float32Array(NS);
  for(let i=0;i<NS;i++){const u=Math.random()*2-1,a=Math.random()*6.2832,s=Math.sqrt(1-u*u),r=8+Math.random()*12;
   sp[i*3]=s*Math.cos(a)*r;sp[i*3+1]=u*r;sp[i*3+2]=s*Math.sin(a)*r;ss[i]=Math.random();}
  B.star=buf(sp); B.starS=buf(ss); B.NS=NS;
  /* квад для гало */
  B.quad=buf(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]));
  /* кольца: широкие для волн, тонкие для орбит */
  B.ringW=ringGeo(.982,160); B.ringT=ringGeo(.993,200);
  /* решётка: меридианы и параллели радиуса 1.48 */
  const L=[],R=1.48,seg=64;
  for(let m=0;m<8;m++){const ph=m/8*Math.PI;for(let i=0;i<seg;i++){const a=i/seg*6.2832,b=(i+1)/seg*6.2832;
   L.push(Math.cos(ph)*Math.cos(a)*R,Math.sin(a)*R,Math.sin(ph)*Math.cos(a)*R, Math.cos(ph)*Math.cos(b)*R,Math.sin(b)*R,Math.sin(ph)*Math.cos(b)*R);}}
  for(let p=1;p<5;p++){const y=Math.cos(p/5*Math.PI)*R,rr=Math.sin(p/5*Math.PI)*R;for(let i=0;i<seg;i++){const a=i/seg*6.2832,b=(i+1)/seg*6.2832;
   L.push(Math.cos(a)*rr,y,Math.sin(a)*rr,Math.cos(b)*rr,y,Math.sin(b)*rr);}}
  B.cage=buf(new Float32Array(L)); B.cageN=L.length/3;

  /* клетки скинов: куб, октаэдр, икосаэдр, гиро-кольца */
  (function(){
   const mk=a=>({b:buf(new Float32Array(a)),n:a.length/3});
   const edges=(V,pred)=>{const o=[];for(let i=0;i<V.length;i++)for(let j=i+1;j<V.length;j++)if(pred(V[i],V[j]))o.push(...V[i],...V[j]);return o};
   const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
   const cv=[];for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])cv.push([x*.92,y*.92,z*.92]);
   const cube=edges(cv,(a,b)=>Math.abs(dist(a,b)-1.84)<.01);
   const ov=[[1.6,0,0],[-1.6,0,0],[0,1.6,0],[0,-1.6,0],[0,0,1.6],[0,0,-1.6]];
   const oct=edges(ov,(a,b)=>Math.abs(dist(a,b)-1.6*Math.SQRT2)<.01);
   const ph=(1+Math.sqrt(5))/2, iv=[];
   for(const a of[-1,1])for(const b of[-1,1]){iv.push([0,a,b*ph],[a,b*ph,0],[b*ph,0,a]);}
   const il=Math.hypot(1,ph), ivn=iv.map(v=>[v[0]/il*1.58,v[1]/il*1.58,v[2]/il*1.58]);
   let mn=1e9;for(let i=0;i<ivn.length;i++)for(let j=i+1;j<ivn.length;j++)mn=Math.min(mn,dist(ivn[i],ivn[j]));
   const ico=edges(ivn,(a,b)=>dist(a,b)<mn*1.02);
   const gy=[],N=72;
   for(let r=0;r<3;r++)for(let i=0;i<N;i++){const a0=i/N*6.28318,a1=(i+1)/N*6.28318,R=1.52+r*.05;
    const f=a=>r===0?[Math.cos(a)*R,Math.sin(a)*R,0]:r===1?[0,Math.cos(a)*R,Math.sin(a)*R]:[Math.sin(a)*R,0,Math.cos(a)*R];
    gy.push(...f(a0),...f(a1));}
   B.cages=[{b:B.cage,n:B.cageN},mk(cube),mk(oct),mk(ico),mk(gy)];
  })();
  /* разряды: динамический буфер */
  B.arcMax=7*14*2; B.arc=buf(new Float32Array(B.arcMax*3),gl.DYNAMIC_DRAW); B.arcN=0;
  gl.clearColor(0,0,0,0);
  ok=true; return true;
 }
 function setArcs(arr,count){
  if(!ok) return; gl.bindBuffer(gl.ARRAY_BUFFER,B.arc);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,arr.subarray(0,Math.min(arr.length,B.arcMax*3))); B.arcN=Math.min(count,B.arcMax);
 }
 function resize(w,h,dpr){
  if(!cv) return; W=Math.max(2,Math.round(w*dpr)); H=Math.max(2,Math.round(h*dpr));
  if(cv.width!==W) cv.width=W; if(cv.height!==H) cv.height=H; if(gl) gl.viewport(0,0,W,H);
 }
 function draw(R){
  if(!ok) return;
  const asp=W/H, Pm=M4.persp(FOV,asp,.1,60), V=M4.T(0,0,-CAMZ), sk=R.skin||null;
  const px=H/(2*Math.tan(FOV/2))*R.rigS;
  const Mrig=M4.mul(M4.mul(M4.mul(M4.T(R.rigX,R.rigY,0),M4.Rx(R.rigRX)),M4.Ry(R.rigRY)),M4.S(R.rigS));
  const Mb=M4.mul(M4.mul(M4.mul(Mrig,M4.Ry(R.bodyRY)),M4.Rx(R.bodyRX)),M4.S(R.bodyS));
  last={body:Mb,rig:Mrig,rigS:R.rigS,bodyS:R.bodyS,asp};
  const MVb=M4.mul(V,Mb), NM=M4.nm(Mb), c1=R.c1,c2=R.c2,c3=R.c3;
  gl.viewport(0,0,W,H); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND);
  const ADDB=()=>gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE);
  /* 1. гало и звёзды */
  ADDB(); lanes(1);
  use('halo',{uP:Pm,uMV:M4.mul(V,M4.mul(M4.mul(Mrig,M4.T(0,0,-.9)),M4.S(R.haloS||4.5))),uC:c2,uG:R.haloG});
  attr(B.quad,0,3); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  lanes(2);
  use('star',{uP:Pm,uMV:M4.mul(V,M4.Ry(R.starRot)),uTime:R.time,uPx:H/(2*Math.tan(FOV/2)),uC:c2});
  attr(B.star,0,3); attr(B.starS,1,1); gl.drawArrays(gl.POINTS,0,B.NS);
  /* 2. галактика и ядро внутри */
  const act0=R.torAct||0, Mg=M4.mul(M4.mul(M4.mul(Mb,M4.Rx(.55+((R.torRx||.55)-.55)*act0)),M4.Rz((R.torRz||0)*act0)),M4.Ry(R.galRot));
  if(R.galAlpha>.01){
   use('gal',{uP:Pm,uMV:M4.mul(V,Mg),uPh:R.galPh,uPx:px*R.bodyS*(1+act0*.6),uSize:.62*(1+act0*2.2),uC2:c2,uC3:c3,uAlpha:R.galAlpha});
   attr(B.gal,0,3); attr(B.galR,1,1); gl.drawArrays(gl.POINTS,0,B.NG);
  }
  if(R.torAlpha>.01){
   const Mt=M4.mul(M4.mul(Mb,M4.Rx(R.torRx)),M4.Rz(R.torRz)), act=R.torAct||0, np=act>.06?(coarseMode?2:3):1, lag=(R.torLag||0)*.3, wts=[1,.55,.3], MVt=M4.mul(V,Mt);
   for(let p=0;p<np;p++){
    use('tor',{uP:Pm,uMV:MVt,uPh:R.torPh,uPp:R.torPp,uPx:px*R.bodyS,uR:R.torR,uTwist:R.torTwist,uC2:c2,uC3:c3,uAlpha:R.torAlpha*(1+.7*act)*wts[p],uAct:act,uSpin:R.torSpin||0,uLag:p*lag});
    attr(B.tor,0,4); gl.drawArrays(gl.POINTS,0,B.NT);
   }
  }
  lanes(1);
  use('core',{uP:Pm,uMV:MVb,uNM:NM,uPulse:R.corePulse,uPh:R.ph,uAmt:R.coreAmt,uC2:c2,uC3:c3});
  attr(B.sphere,0,3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,B.sphereIdx); gl.drawElements(gl.TRIANGLES,B.sphereN,gl.UNSIGNED_SHORT,0);
  /* 3. оболочка */
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  use(sk&&P.shellS?'shellS':'shell',{uP:Pm,uMV:MVb,uNM:NM,uTime:R.time,uPh:R.ph,uAmp:R.amp,uFreq:R.freq,uSpike:R.spike,uSharp:R.sharp,uSFreq:R.sfreq,uJit:R.jit,uPulse:R.pulse,
   uTouch:R.touch,uEnergy:R.energy,uFres:R.fres,uFil:R.fil,uIrid:R.irid,uDissolve:R.dissolve,uWin:R.win,uFlash:R.flash,uTip:R.tip,uC1:c1,uC2:c2,uC3:c3,uSup:sk?sk.sup:2,uMot:sk?sk.mot:0,uMotA:sk?sk.motA:0,uMotS:sk?sk.motS:8,uMotT:sk?sk.motT:1,uMotC:sk?sk.motC:c3,uMotD:sk?sk.motD:c3});
  attr(B.sphere,0,3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,B.sphereIdx); gl.drawElements(gl.TRIANGLES,B.sphereN,gl.UNSIGNED_SHORT,0);
  gl.disable(gl.CULL_FACE); gl.depthMask(false); ADDB();
  /* 4. решётка, орбиты, волны, разряды, частицы */
  if(R.cageOp>.004){
   use('flat',{uP:Pm,uMV:M4.mul(V,M4.mul(M4.mul(Mb,M4.Ry(R.cageY)),M4.Rx(R.cageX))),uC:c2,uOp:R.cageOp});
   const cg=(B.cages&&sk&&B.cages[sk.cage|0])||{b:B.cage,n:B.cageN}; attr(cg.b,0,3); gl.drawArrays(gl.LINES,0,cg.n);
  }
  for(const o of R.orbits){ if(o.op<.004) continue;
   const M=M4.mul(M4.mul(M4.mul(M4.mul(Mb,M4.Rx(o.rx)),M4.Ry(o.ry)),M4.Rz(o.rz)),M4.S(o.r));
   use('flat',{uP:Pm,uMV:M4.mul(V,M),uC:c3,uOp:o.op}); attr(B.ringT.b,0,3); gl.drawArrays(gl.TRIANGLE_STRIP,0,B.ringT.n);
  }
  for(const w of R.waves){
   const M=M4.mul(M4.mul(M4.mul(M4.mul(Mrig,M4.Rx(w.rx)),M4.Ry(w.ry)),M4.Rz(w.rz)),M4.S(w.s));
   use('flat',{uP:Pm,uMV:M4.mul(V,M),uC:c3,uOp:w.op}); attr(B.ringW.b,0,3); gl.drawArrays(gl.TRIANGLE_STRIP,0,B.ringW.n);
  }
  if(B.arcN>0){
   use('flat',{uP:Pm,uMV:MVb,uC:c3,uOp:R.arcOp}); attr(B.arc,0,3); gl.drawArrays(gl.LINES,0,B.arcN);
  }
  lanes(1);
  use(sk&&P.partS?'partS':'part',{uPSt:sk?sk.pst:0,uPSpd:sk?sk.psp:0,uPDir:sk?sk.pdir:-1,uP:Pm,uMV:MVb,uTime:R.time,uPh:R.pph,uPW:R.pw,uShell:R.pshell,uBurst:R.burst,uPx:px*R.bodyS,uKick:R.kick,uC2:c2,uC3:c3,uAlpha:R.partAlpha});
  attr(B.part,0,4); gl.drawArrays(gl.POINTS,0,Math.max(1,Math.min(B.NP,R.partCount|0)));
 }
 /* луч от курсора (NDC) к сфере: возвращает точку в системе координат тела */
 function hit(nx,ny){
  if(!last.body) return null;
  const th=Math.tan(FOV/2), d=[nx*th*last.asp,ny*th,-1], l=Math.hypot(d[0],d[1],d[2]); d[0]/=l;d[1]/=l;d[2]/=l;
  const o=[0,0,CAMZ], c=[last.rig[12],last.rig[13],last.rig[14]], R=1.12*last.rigS*last.bodyS;
  const oc=[o[0]-c[0],o[1]-c[1],o[2]-c[2]], b=oc[0]*d[0]+oc[1]*d[1]+oc[2]*d[2], cc=oc[0]*oc[0]+oc[1]*oc[1]+oc[2]*oc[2]-R*R, disc=b*b-cc;
  if(disc<=0) return {inside:false,dist:Math.sqrt(Math.max(0,cc))/R};
  const t=-b-Math.sqrt(disc), h=[oc[0]+d[0]*t,oc[1]+d[1]*t,oc[2]+d[2]*t], hl=Math.hypot(h[0],h[1],h[2]); h[0]/=hl;h[1]/=hl;h[2]/=hl;
  const n=M4.nm(last.body); /* столбцы = оси тела в мире; локальные координаты = проекции на оси */
  return {inside:true,dist:0,rad:Math.min(1,Math.hypot(h[0],h[1])),dir:[h[0]*n[0]+h[1]*n[1]+h[2]*n[2], h[0]*n[3]+h[1]*n[4]+h[2]*n[5], h[0]*n[6]+h[1]*n[7]+h[2]*n[8]]};
 }
 return {init,resize,draw,setArcs,hit,ok:()=>ok,CAMZ,FOV,get NP(){return B.NP;}};
})();
