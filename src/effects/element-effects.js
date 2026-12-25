// HALLGRIM — efectos elementales. Tres lotes propios (suelo, volumen y esferas) + sólidos instanciados compartidos con effects.js.
// Regla de legibilidad: núcleo pequeño, borde de color, cuerpo que TAPA (premultiplicado) en vez de sumar luz, vida corta.
import * as THREE from 'three';

const TAU = Math.PI * 2;

/* Colores LINEALES. c = borde/identidad · hot = núcleo · dk = cuerpo oscuro */
export const EL = {
  fuego: {
    i: 0,
    c: [1, 0.19, 0.022],
    hot: [1, 0.52, 0.1],
    dk: [0.2, 0.014, 0.003],
  },
  hielo: {
    i: 1,
    c: [0.15, 0.44, 0.74],
    hot: [0.62, 0.84, 0.96],
    dk: [0.03, 0.09, 0.16],
  },
  rayo: {
    i: 2,
    c: [0.95, 0.6, 0.19],
    hot: [1, 0.9, 0.66],
    dk: [0.1, 0.07, 0.02],
  },
  tierra: {
    i: 3,
    c: [0.23, 0.27, 0.07],
    hot: [0.66, 0.62, 0.3],
    dk: [0.05, 0.04, 0.022],
  },
  sombra: {
    i: 4,
    c: [0.31, 0.08, 0.68],
    hot: [0.66, 0.38, 0.94],
    dk: [0.006, 0.003, 0.012],
  },
  luz: { i: 5, c: [1, 0.66, 0.27], hot: [1, 0.9, 0.68], dk: [0.2, 0.15, 0.08] },
};

const IDS = Object.keys(EL);
const el = (id) => EL[id] || EL.fuego;

export const REACTIONS = [
  'vapor',
  'sobrecarga',
  'magma',
  'fuego_negro',
  'nova_solar',
  'superconductor',
  'permafrost',
  'noche_eterna',
  'prisma',
  'magnetismo',
  'tormenta_vacio',
  'juicio_celeste',
  'tumba',
  'floracion',
  'eclipse',
];
export const ZONES = [
  'lava',
  'burn',
  'frost',
  'storm',
  'roots',
  'caltrops',
  'sanctuary',
  'blackhole',
  'dome',
  'trap',
  'steam',
  'curse',
  'rod',
];
export const PROJ = [
  'arrowHero',
  'arrowHeavy',
  'arrowBoom',
  'dawn',
  'raven',
  'frostDagger',
  'bomb',
  'winterOrb',
  'shard',
  'skull',
  'soul',
  'holy',
  'moon',
];
export const STATUS = ['burn', 'freeze', 'root', 'slow', 'blind', 'curse', 'poison'];

const PDEF = {
  arrowHero: null,
  arrowHeavy: null,
  arrowBoom: 'fuego',
  dawn: 'luz',
  raven: 'sombra',
  frostDagger: 'hielo',
  bomb: 'fuego',
  winterOrb: 'hielo',
  shard: 'hielo',
  skull: 'sombra',
  soul: 'sombra',
  holy: 'luz',
  moon: 'sombra',
};
const STEEL = {
  i: 6,
  c: [0.42, 0.55, 0.7],
  hot: [0.8, 0.88, 1],
  dk: [0.05, 0.06, 0.07],
};
const ROCK = [0.06, 0.055, 0.048];
const BLACKSMOKE = [0.012, 0.01, 0.01];
const FROSTMIST = [0.17, 0.25, 0.33];
const STEAM = [0.34, 0.37, 0.4];
const MOSS = [0.05, 0.085, 0.02];
/** nube simulada de cada elemento: humo, brasa y cuánto brilla */
const CLOUD = [
  /* fuego */ { smoke: [0.085, 0.075, 0.07], hot: [1, 0.5, 0.1], heat: 1.3 },
  /* hielo */ { smoke: [0.2, 0.29, 0.38], hot: [0.3, 0.6, 0.9], heat: 0.25 },
  /* rayo */ { smoke: [0.1, 0.095, 0.085], hot: [1, 0.72, 0.3], heat: 0.8 },
  /* tierra */ { smoke: [0.12, 0.1, 0.075], hot: [0.5, 0.4, 0.15], heat: 0 },
  /* sombra */ { smoke: [0.045, 0.028, 0.075], hot: [0.5, 0.17, 1], heat: 0.9 },
  /* luz */ { smoke: [0.2, 0.16, 0.1], hot: [1, 0.72, 0.36], heat: 0.8 },
];
const SOOT = CLOUD[0].smoke;
const VOID = [0.31, 0.08, 0.68];
const POISON = [0.2, 0.5, 0.06];
const PRISM = [
  [1, 0.08, 0.05],
  [1, 0.42, 0.03],
  [0.75, 0.9, 0.08],
  [0.08, 0.9, 0.35],
  [0.08, 0.42, 1],
  [0.5, 0.1, 1],
];

/* ───────── shaders ───────── */
const TAIL = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
// textureLod: sin gradientes dentro de ramas, así D3D/ANGLE salta de verdad las que no tocan
const HEAD = `uniform sampler2D noise;uniform float uT;
#define N(p) textureLod(noise,p,.5)
#define S(a,b,x) smoothstep(a,b,x)
float h1(float x){return fract(sin(x*91.7)*437.58);}
vec3 fire(float h){return mix(mix(vec3(.05,.004,.001),vec3(.95,.105,.01),S(.05,.5,h)),vec3(1.75,.86,.2),S(.5,1.05,h));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ngon(vec2 p,float n){float a=atan(p.x,p.y),k=6.28318/n;return cos(floor(.5+a/k)*k-a)*length(p);}
vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
vec4 vor(vec2 p){vec2 g=floor(p),f=p-g,b=vec2(0.);float m=9.,m2=9.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 o=vec2(float(i),float(j)),c=o+h2(g+o)*.85-f;float d=dot(c,c);if(d<m){m2=m;m=d;b=g+o+h2(g+o)*.85;}else m2=min(m2,d);}return vec4(sqrt(m2)-sqrt(m),b,h1(b.x*.37+b.y*.71));} // borde, centro de celda, id
float seg(vec2 p,vec2 a,vec2 b){vec2 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.));}
`;
const OUT = `c*=I;a*=min(I,1.);float mm=max(c.r,max(c.g,c.b));c*=1./(1.+max(0.,mm-1.6)*.45);a=clamp(max(a,min(mm*.3,.8)),0.,1.);if(!(mm+a>.006))discard;gl_FragColor=vec4(c,a);${TAIL}}`;

export const EVS = `attribute vec3 iP,iX,iY,iC;attribute vec4 iQ,iR;varying vec2 vq;varying vec3 vC;flat varying vec4 vQ,vR;varying float vYw;void main(){vq=position.xy;vC=iC;vQ=iQ;vR=iR;vec3 w=iP+iX*vq.x+iY*vq.y;vYw=w.y;vec4 mv=viewMatrix*vec4(w,1.);mv.xyz+=normalize(-mv.xyz)*.05;gl_Position=projectionMatrix*mv;}`;

// SUELO. vQ=(tipo, t 0..1, semilla, I) vR=(crecimiento 0..1, radio en m, extra, extra)
const GFS =
  HEAD +
  `varying vec2 vq;varying vec3 vC;flat varying vec4 vQ,vR;varying float vYw;
void main(){vec2 q=clamp(vq,-.9999,.9999);int ty=int(vQ.x+.5);float t=vQ.y,s=vQ.z,I=vQ.w,r=length(q),R=max(vR.y,.2),gr=vR.x,a=0.;if(r>1.)discard;vec3 c=vec3(0.),H=mix(vC,vec3(max(vC.r,max(vC.g,vC.b))),.45);float an=atan(q.y,q.x)/6.28318;vec2 p=q*R*.13+s;float px=.02/R;float wr=S(.30,.60,N(p*3.7+vec2(0.,uT*.012)).g*.6+N(p*9.).r*.45);float wj=.55+1.1*N(p*5.3).b;
// trazo grabado a cincel: grosor irregular, roto a tramos y con brasa que sangra hacia la piedra
#define LN(d,w) ((1.-S(px*(w)*wj,px*((w)*wj+1.5),abs(d)))*(.30+.80*wr)+exp(-abs(d)*R*5.5)*.13*(.4+wr))
 float w=N(p*.8).r;float ed=1.-S(gr*.74,gr*.74+.16,r+(w-.5)*.42);
 if(ty==0){ // lava: costra negra que flota sobre roca fundida
  vec4 v=vor(q*R*1.25+(w-.5)*1.1+s*19.+uT*.05);float n=N(p*1.7-uT*.02).r;float cen=1.-S(.1,.9,r);float seam=1.-S(.03,.16+.26*n*cen,v.x);float h=seam*(.42+.55*n)+cen*.12*seam;
  float rim=ed*(1.-S(.0,.5,ed));c=fire(h*1.1)*seam*1.15*ed+(vec3(.016,.011,.009)*(.5+v.w)+vec3(.10,.008,.001)*(1.-S(0.,.5,v.x)))*(1.-seam)*ed+fire(.45)*rim*.7;a=ed*.96;}
 else if(ty==1){ // brasas en suelo quemado
  float n=N(p*2.6).r,fl=.6+.4*sin(uT*5.+n*30.);float em=S(.60,.82,n)*fl;float rim=ed*(1.-S(.05,.6,ed));c=fire(.2+em*.5)*em*.55*ed+fire(.45+.4*n)*rim*1.1;a=ed*.8;}
 else if(ty==2){ // hielo: placas angulosas, escarcha en helecho
  float sc=2.1;vec2 o=s*37.+vec2(3.);vec4 v=vor(q*R*sc+o);float cd=length(v.yz-o)/(R*sc);float ins=1.-S(gr*.86,gr*.861,cd);float ea=S(0.,.10,v.x);float fern=N(p*1.7+v.w).g;float out1=S(.45,1.,cd);
  c=vC*(.035+.16*v.w*v.w)+H*pow(fern,4.)*.22+H*(1.-ea)*(.10+.5*out1)+vC*S(.75,1.,v.w)*.12;c*=ins;a=ins*(.60+.25*(1.-ea));}
 else if(ty==3){ // tormenta: arcos rotos que cambian a golpes
  float tk=floor(uT*13.);float g=N(p*.55+vec2(h1(tk+s),h1(tk+7.))).g,g2=N(p*1.3+vec2(h1(tk+3.),h1(tk*1.3+s))).g;float bz=S(.78,.93,g)*S(.35,.6,h1(tk*.7+floor(an*5.)))+S(.86,.97,g2)*.45;float wob=(N(vec2(an*5.+h1(tk),.3+s)).g-.4)*.10;float ring=exp(-abs(r-gr*.92+wob)*R*24.);
  float in1=1.-S(gr*.9,gr*.95,r);c=(vC*bz*1.0+H*pow(bz,3.)*1.)*in1+vC*ring*1.1+H*ring*ring*.7;a=in1*.42+bz*.4*in1+ring*.5;}
 else if(ty==4){ // tierra removida y musgo
  float n=N(p*2.4).r,v=N(p*1.1+.4).g;float mo=S(.42,.85,n);c=(mix(vec3(.016,.012,.007),vec3(.045,.045,.014),mo)+vC*pow(v,5.)*.3)*ed;a=ed*.82;c+=vC*ed*(1.-S(.0,.35,ed))*.3;}
 else if(ty==5){ // abrojos: polvo y borde quebrado
  float n=N(p*2.).r;float dash=step(.42,fract(an*22.+uT*.03));c=vec3(.05,.045,.036)*ed*(.6+n)+vC*LN(r-gr*.93,1.2)*dash*.6;a=ed*.42+LN(r-gr*.93,1.2)*dash*.6;}
 else if(ty==6){ // santuario: octagrama tallado que respira
  float pu=.75+.25*sin(uT*2.2);vec2 z=rot(uT*.12)*q/max(gr,.01);float ln=LN(length(z)-.94,1.1)+LN(length(z)-.80,.3);ln=max(ln,LN(ngon(z,4.)-.56,.5));ln=max(ln,LN(ngon(rot(.7854)*z,4.)-.56,.5));float tk=step(.78,h1(floor(an*48.+uT*.9)+3.))*step(.82,length(z))*step(length(z),.92);ln=max(ln,tk*.8);ln=max(ln,LN(length(z)-.26,.6));
  float n=N(p*2.2).r;float ins=1.-S(gr*.94,gr*.96,r);float mo=S(.55,.7,n)*S(.2,.9,r);c=vec3(.03,.032,.026)*ins*.7+vec3(.05,.045,.012)*mo*ins+(vC*1.25+H*.25)*ln*pu;c+=vC*ins*pow(r,4.)*.22*pu;a=ins*.45+ln*.7;}
 else if(ty==7){ // agujero negro: disco de acreción
  float rr=max(r,.02);float sw=log(rr)*.55-uT*.35;float n=N(vec2(an*2.+sw,rr*.5-uT*.22+s)).r,g=N(vec2(an*3.+sw*1.6,rr*.35-uT*.3)).g;float disc=S(.16,.32,r)*(1.-S(.45,.98,r));float str=S(.42,.85,n)*.7+pow(g,3.);
  float core=1.-S(.20,.25,r);float phot=exp(-abs(r-.255)*R*13.);c=(vC*str*disc*.95+H*pow(g,5.)*disc*.8)*(1.-core)+(H*1.2+.25)*phot;a=max(core,(1.-S(.25,1.,r))*.88);c*=1.-core;}
 else if(ty==8){ // círculo de luz: geometría limpia
  vec2 z=rot(-uT*.18)*q/max(gr,.01),z2=rot(uT*.10)*q/max(gr,.01);float l=length(z);float ln=LN(l-.95,.7)+.6*LN(l-.88,.1)+.8*LN(ngon(z,3.)-.44,.25)+.8*LN(ngon(-z,3.)-.44,.25)+.5*LN(l-.44,.1);ln*=.72+.28*sin(an*12.566+uT*2.);float ray=LN((fract(an*24.+uT*.4)-.5)*r*.26,.7)*step(.885,l)*step(l,.945);ln=min(ln+ray*.8,1.2);float ins=1.-S(gr*.93,gr*.97,r);
  c=(vC*.75+H*.5)*ln+vC*ins*(.02+.10*pow(r,5.));a=ln*.55+ins*.06;}
 else if(ty==9){ // trampa: mandíbula rúnica de hielo
  float l=r/max(gr,.01);float k=an*12.;float tth=(1.-abs(fract(k)-.5)*2.);float d=l-(.88-tth*.24*vR.z);float ln=LN(l-.93,1.)+LN(d,.5)*step(l,.93);vec2 z=rot(.3)*q/max(gr,.01);ln=max(ln,LN(ngon(z,6.)-.36,.5));for(int i=0;i<3;i++)ln=max(ln,(1.-S(px,px*2.4,abs((rot(float(i)*1.0472)*z).x)))*step(l,.34));
  float ins=1.-S(.93,.96,l);float fern=N(p*2.).g;c=(vC*1.1+H*.35)*ln*(.8+.2*sin(uT*4.))+vC*ins*(.05+.2*pow(fern,3.));a=ins*.5+ln*.6;}
 else if(ty==10){c=vec3(.012,.014,.017)*ed+vec3(.10,.115,.13)*pow(N(p*1.3+uT*.03).r,2.)*ed*.5;a=ed*.5;} // mojado
 else if(ty==11){ // maldición: negro que traga el suelo, sigilo violeta
  float n=N(vec2(an*3.+s,r*.7-uT*.16)).r;float b=1.-S(gr*.70,gr*.95,r+(n-.5)*.5);vec2 z=rot(-uT*.25)*q/max(gr,.01);float ln=LN(ngon(-z,3.)-.33,.7)+LN(length(z)-.68,.5);ln=max(ln,LN(length(z)-.12,1.6));float eye=LN(length(vec2(z.x,abs(z.y)+.32))-.46,1.2)*step(abs(z.x),.34);ln=max(ln,eye);
  float rim=b*(1.-S(.0,.75,b));c=(vC*.75+H*.1)*ln*b*(.75+.25*sin(uT*3.))+vC*rim*.6;a=b*.88;}
 else if(ty>=12&&ty<=17){ // novas: frente expansivo propio de cada elemento
  float e=1.-pow(1.-t,2.4),F=mix(gr,.92,e),f=1.-t*t;int k=ty-12;
  if(k==0){float n=N(vec2(an*5.+s,r*.6-uT*.5)).r,g=N(vec2(an*9.+s,r*.9-uT*.8)).r;float d=F-r+(n-.5)*.24;float th=mix(.34,.16,t);float b=S(0.,.05,d)*(1.-S(th*.3,th,d));float h=b*(.45+.9*g)-t*.35;a=S(.08,.28,h);c=fire(h)*a*1.25*f;a*=.85*f;}
  else if(k==1){float k2=an*27.,sc=floor(k2);float rd=F*(.84+.16*h1(sc+floor(s*40.)));float d=rd-r*cos((fract(k2)-.5)*.23);float fr=exp(-abs(d)*R*9.);float spk=(1.-S(.0,.16*(1.-S(F*.2,F,r))+.02,abs(fract(k2)-.5)))*step(0.,d);float b=step(0.,d)*exp(-d*5.);c=(H*fr*1.0+vC*(b*.14+spk*.5*b))*f;a=(fr*.7+b*.35)*f;}
  else if(k==2){float tk=floor(uT*22.);float j=(N(vec2(an*7.+h1(tk),s)).g-.4)*.16+(N(vec2(an*17.,h1(tk+2.))).r-.5)*.08;float d=F-r+j;float l1=exp(-abs(d)*R*13.);float br=S(.80,.95,N(vec2(an*8.+s,r*.3+h1(tk))).g)*step(0.,d)*exp(-d*3.5);c=(H*pow(l1,2.)*1.2+vC*(l1*.9+br*1.2))*f;a=(l1*.7+br*.5+step(0.,d)*exp(-d*6.)*.25)*f;}
  else if(k==3){float n=N(vec2(an*6.+s,r*.7)).r,cl=vor(q*R*1.9+s*31.).x;float d=F-r+(n-.5)*.16;float b=S(0.,.04,d)*(1.-S(.1,.36,d));float ck=(1.-S(.02,.13,cl))*step(0.,d)*exp(-d*2.4);c=(vec3(.085,.075,.055)*b*(.5+n)+vC*ck*(.12+.65*wr*wr)+vC*exp(-abs(d)*R*9.)*.14)*f;a=(b*.75+ck*.6)*f;}
  else if(k==4){float n=N(vec2(an*4.+s,r*.6-uT*.25)).r;float d=F-r+(n-.5)*.26;float b=S(0.,.07,d)*(1.-S(.16,.55,d));float rim=exp(-abs(d-.02)*R*8.);c=(vC*rim*.75+H*pow(rim,4.)*.25)*f;a=max(b*.94,rim*.4)*f;}
  else{float d=F-r;float l1=LN(d,1.3*f+.1),l2=LN(d-.07,.2),l3=LN(d-.16,.1);float bk=S(t*.9-.1,t*.9+.15,N(vec2(an*6.+s,.2)).r);l1*=.35+.65*bk;float tk=step(.62,h1(floor(an*60.)+3.))*S(.085,.10,d)*(1.-S(.13,.145,d))*bk;l2*=bk;l3*=bk;float b=step(0.,d)*exp(-d*7.);c=((H*1.1+.1)*l1*1.25+vC*(l2*.7+l3*.4+tk*.35+b*.14))*f;a=(l1*.7+(l2+l3+tk)*.4+b*.1)*f;}}
 else if(ty==18){float f=pow(max(0.,1.-r),2.2);c=vC*f;a=f*vR.z;} // charco de luz (vR.z oscurece)
 else if(ty==19){float sw=an*3.+r*1.4-uT*.7;float b=pow(abs(sin(sw*3.14159)),10.)*(1.-S(.5,.95,r))*S(.08,.3,r);c=(vC*.9+H*.3)*(b*.8+LN(r-gr*.9,1.2)*.8);a=b*.3+LN(r-gr*.9,1.2)*.4;} // cura
 else if(ty==20){float l=r/max(gr,.01);float d=1.-S(.80,.86,l);float n=N(vec2(an*6.+s,l*.3-uT*.12)).g;float cor=S(.80,.86,l)*exp(-(l-.84)*(22.-16.*n));float ln=LN(l-.84,2.2);c=H*ln*1.0+vC*cor*.42;a=max(d*.93,cor*.3);} // eclipse
 else if(ty==21){float l=r;float ring=LN(l-.95,1.8);float cl=LN(l-(1.-t)*.95,2.6);float n=N(p*2.).r;c=vC*(ring*.8+cl*1.)+vC*step(l,.95)*(.015+.09*t*t)*(.4+n)*(.3+l*l);a=ring*.4+cl*.4+step(l,.95)*(.2+.25*t);} // aviso de caída
 else if(ty==22){ // abanico limpio (cono); vR.z = semiapertura en vueltas; mira a +X
  float e=1.-pow(1.-t,2.2);float in1=1.-S(vR.z-.012,vR.z,abs(an));float d=e-r;float ray=S(.55,.95,N(vec2(an*5.+s,.3)).r);float fr=exp(-abs(d-.04)*R*8.);c=(vC*(ray*.55+.12)+H*fr*.25)*in1*step(0.,d)*(1.-t)*(1.-S(.7,1.,r));a=(ray*.2+fr*.4)*in1*step(0.,d)*(1.-t);}
 else if(ty==23){ // anillo de choque por sectores: vR.x frente, vR.z semiarco sólido en rad (>3.2 = completo), t=1 se cierra
  float dm=(gr-r)*R*(t<.5?1.:-1.),full=step(3.2,vR.z),g=(vR.z-abs(an)*6.28318)*r*R,in1=max(full,S(0.,.08,g)),pm=max(fwidth(q.x),fwidth(q.y))*R;float n=N(vec2(an*floor(R*1.5)+s,r*R*.22-uT*.6)).r,n2=N(vec2(an*floor(R*4.)+s,r*R*.5-uT*1.1)).g;float ln=1.-S(.06+pm*.4,.06+pm*1.6,abs(dm)),ln2=1.-S(.02+pm*.4,.02+pm*1.4,abs(dm-.42-.2*n));
  float body=step(0.,dm)*(1.-S(.25,1.9,dm+(n-.5)*1.1))*(.25+n2*1.1),post=(1.-full)*exp(-abs(g)*14.)*exp(-abs(dm-.2)*2.8);c=(vC*(body*.75+ln2*.6)+(H*.7+vC*.6)*ln*1.15)*in1+(H*.8+.35)*post;a=clamp((ln+body*.6+.72*exp(-abs(dm-.3)*2.4))*in1+post*.8,0.,.95);}
 c*=S(-.06,.03,vYw+1.);${OUT}`;

// VOLUMEN. vQ=(tipo,t,semilla,I) vR=(e0..e3)
const VFS =
  HEAD +
  `varying vec2 vq;varying vec3 vC;flat varying vec4 vQ,vR;varying float vYw;
void main(){vec2 q=clamp(vq,-.9999,.9999);int ty=int(vQ.x+.5);float t=vQ.y,s=vQ.z,I=vQ.w,r=length(q),a=0.;vec3 c=vec3(0.),H=mix(vC,vec3(max(vC.r,max(vC.g,vC.b))),.6);
 if(ty==0){ // lengua de fuego (vR.x: 0 fuego, 1 fuego negro, 2 color propio)
  float y=q.y*.5+.5;float n=N(vec2(q.x*.18+s,y*.30*vR.y-uT*.85)).r,g=N(vec2(q.x*.36+s*2.3,y*.55*vR.y-uT*1.35)).r;float x=q.x+(n-.5)*1.5*y;float w=.60*pow(max(1.-y,0.),.62)*(.55+.45*S(0.,.22,y));float bl=step(.5,vR.x)*step(vR.x,1.5);x=mix(x,q.x+(n-.5)*.75*y,bl);w*=1.+.25*bl;float d=(w-abs(x))/.6;float h=d*(1.15+.7*bl)+(g-.5)*mix(1.25,.8,bl)-y*.22-t*.8;
  a=S(.04,.2,h)*S(0.,.06,y)*S(0.,.1,1.-abs(q.x));if(vR.x<.5)c=fire(h*.95+.12)*a*1.25;else if(vR.x<1.5){float e=S(.04,.14,h)*(1.-S(.12,.40,h));c=(vC*e*.85+fire(.6)*e*S(.52,.66,n)*.9)*a+vec3(.004,.002,.007)*a;}else c=mix(vC*.8,H*1.35,S(.4,.95,h))*a;a*=vR.x>.5&&vR.x<1.5?.97:.82;}
 else if(ty==1){ // tramo de rayo (vR.x = semilargo/semiancho)
  float d=length(vec2(max(abs(q.x)*vR.x-(vR.x-1.),0.),q.y));if(d>1.)discard;float co=1.-S(.07,.17,d),g=pow(1.-d,2.6);c=(H*1.15+.35)*co*1.5+vC*g*.75;a=co*.9+g*.22;}
 else if(ty==2){ // columna de luz limpia
  float y=q.y*.5+.5,wd=max(vR.x,.02),x=abs(q.x)/wd;float n=N(vec2(q.x*.5+s,uT*.05)).r;float co=1.-S(.10,.17,x),b1=1.-S(.44,.50,x),e2=exp(-abs(x-.62)*40.),e3=exp(-abs(x-.80)*60.)*.6;float top=1.-S(.35,1.,y);
  c=(H*co*1.05+vC*(b1*(.05+.16*S(.5,.8,n))+e2*.32+e3*.25+exp(-y*12.)*exp(-x*2.2)*.5))*top;a=(co*.75+b1*.2+e2*.3)*top;}
 else if(ty==3){ // orbe de vacío: absorbe
  float an=atan(q.y,q.x)/6.28318;float d=r/.46;float n=N(vec2(an*3.+s+uT*.12,r*.5-uT*.3)).r;float td=d+(n-.5)*.75*S(.8,1.4,d);float co=1.-S(.93,1.,d);float smk=(1.-S(.95,1.95,td));float ph=exp(-abs(d-1.02)*15.);c=vC*(smk*(1.-smk)*1.6*(1.-co))+(H*1.2)*ph;a=max(co,smk*.75);c*=S(0.,.15,1.-r);a*=S(0.,.12,1.-r);}
 else if(ty==4){ // orbe facetado de hielo
  float d=r/.62;if(d<1.){vec3 n=vec3(q/.62,sqrt(max(0.,1.-d*d)));n.xz=rot(uT*1.1)*n.xz;n.xy=rot(.5)*n.xy;float b1=-1.,b2=-1.;vec3 f=n;for(int i=0;i<10;i++){float fi=float(i);float y=1.-(fi+.5)/10.;float ph=fi*2.39996,sr=sqrt(1.-y*y);vec3 ax=vec3(cos(ph)*sr,y,sin(ph)*sr);float dd=dot(ax,n);if(dd<0.){dd=-dd;ax=-ax;}if(dd>b1){b2=b1;b1=dd;f=ax;}else b2=max(b2,dd);}float l=clamp(dot(f,normalize(vec3(-.4,.7,.5))),0.,1.);float e=.35+.9*h1(f.x*3.+f.y*5.+f.z*7.);float cr=1.-S(.0,.035,b1-b2);c=vC*(.04+.42*l*e)+H*(pow(l,6.)*.6+cr*.28)+vC*pow(d,4.)*.9;a=.93;}
  float g=exp(-max(d-1.,0.)*7.)*step(1.,d);c+=vC*g*.38*S(0.,.2,1.-r);a=max(a,g*.15);}
 else if(ty==5){ // sigilo: vR.x elemento, se dibuja girando
  float rv=S(0.,.05,t*2.2-abs(atan(q.y,q.x))/3.14159*.9);vec2 z=rot(vR.y+uT*.5)*q;float px=vR.z;int e=int(vR.x+.5);
#define LV(d,w) (1.-S(px*(w),px*((w)+1.4),abs(d)))
  float ln=LV(r-.9,.8)+LV(r-.76,.1);if(e==0)ln=max(ln,LV(ngon(z,3.)-.38,1.3));else if(e==1){ln=max(ln,LV(ngon(z,6.)-.6,1.2));for(int i=0;i<3;i++)ln=max(ln,LV((rot(float(i)*1.0472)*z).x,.8)*step(r,.7));}else if(e==2)ln=max(ln,max(LV(ngon(z,5.)-.3,1.1),LV(ngon(-z,5.)-.52,1.)));else if(e==3)ln=max(ln,max(LV(ngon(z,4.)-.5,1.6),LV(ngon(rot(.785)*z,4.)-.3,1.)));else if(e==4)ln=max(ln,max(LV(length(z-vec2(.16,0.))-.42,1.4),LV(length(z)-.55,1.)));else{ln=max(ln,LV(ngon(z,3.)-.38,1.));ln=max(ln,LV(ngon(-z,3.)-.38,1.));ln=max(ln,LV(r-.3,.8));}
  c=(vC*1.1+H*.4)*ln*rv;a=ln*.6*rv;}
 else if(ty==6){ // haz canalizado: vR.x largo en m, vR.y elemento
  float u=q.x*.5+.5,L=vR.x,y=q.y,x=u*L;float ends=S(0.,.25/L,u)*S(0.,.12/L,1.-u);int e=int(vR.y+.5);float n=N(vec2(x*.12-uT*1.6,y*.2+s)).r,g=N(vec2(x*.3-uT*2.4,y*.35+s)).r;
  if(e==5){float sp=.17+.05*sin(x*2.2-uT*14.);float co=1.-S(.07,.13,abs(y));vec3 pr=vec3(exp(-pow((y-sp)*9.,2.)),exp(-pow(y*7.,2.))*.6,exp(-pow((y+sp)*9.,2.)));vec3 pr2=.22*vec3(exp(-pow((y+sp*2.2)*8.,2.))*.5,exp(-pow((y-sp*2.)*8.,2.))*.35,exp(-pow((y-sp*2.6)*8.,2.))*.5);c=(vec3(1.05,.96,.78)*co*1.25+(vC*1.1*exp(-y*y*11.)+pr*vec3(.30,.14,.26)+pr2)*(.45+.75*n))*ends;a=(co*.85+.3*exp(-y*y*6.))*ends;}
  else if(e==4){float w=.45+(n-.5)*.4;float b=1.-S(w-.12,w,abs(y));float rim=exp(-abs(abs(y)-w+.04)*18.);c=vC*rim*1.4*ends;a=max(b*.96,rim*.4)*ends;}
  else if(e==0){float h=.9-abs(y)*1.5+(g-.5)*1.3;a=S(.05,.25,h)*ends;c=fire(h)*a*1.2;a*=.85;}
  else{float co=1.-S(.08,.2,abs(y+(n-.5)*.2)),b=exp(-y*y*9.)*(.3+g);c=((H+.1)*co+vC*b*.9)*ends;a=(co*.8+b*.35)*ends;}}
 else if(ty==7){ // iconos de marca y estado
  float d=1.;vec2 z=q*1.35;int e=int(vR.x+.5);
  if(e==0){float y=z.y+.05;float w=.5*pow(clamp((.85-y)/1.5,0.,1.),.8)*S(-.8,-.35,y);d=abs(z.x+.12*sin(y*4.))-w;d=max(d,-(length((z-vec2(.02,-.42))*vec2(1.3,.8))-.15));}
  else if(e==1){d=9.;for(int i=0;i<3;i++){vec2 u=abs(rot(float(i)*1.0472)*z);d=min(d,max(u.x-.07,u.y-.8));d=min(d,seg(u,vec2(0.,.42),vec2(.2,.62))-.055);}}
  else if(e==2){d=min(min(seg(z,vec2(.22,.8),vec2(-.28,.02)),seg(z,vec2(-.28,.02),vec2(.28,.02))),seg(z,vec2(.28,.02),vec2(-.2,-.8)))-.10;}
  else if(e==3){d=ngon(z+vec2(0.,.08),3.)-.36;d=max(d,-(ngon(z+vec2(0.,.12),3.)-.17));}
  else if(e==4){d=max(length(z)-.7,-(length(z-vec2(.32,.16))-.58));}
  else if(e==5){d=length(z)-.3;float an=atan(z.y,z.x)/6.28318*8.;d=min(d,max(abs(fract(an)-.5)*r*.9-.07,abs(r*1.35-.62)-.18));}
  else if(e==6){d=abs(length(z)-.55)-.09;d=min(d,seg(z,vec2(-.6,-.6),vec2(.6,.6))-.09);} // ciego
  else{d=min(seg(z,vec2(-.5,.35),vec2(0.,0.)),seg(z,vec2(.5,.35),vec2(0.,0.)))-.1;d=min(d,min(seg(z,vec2(-.5,-.15),vec2(0.,-.5)),seg(z,vec2(.5,-.15),vec2(0.,-.5)))-.1);} // lento
  float bk=1.-S(.88,.96,ngon(rot(.7854)*q,4.)*1.35);float rm=S(.78,.84,ngon(rot(.7854)*q,4.)*1.35)*bk;float f=1.-S(-.03,.06,d);c=(vC*1.05+H*.10)*max(f,rm*.5);a=bk*.86;c*=bk;}
 else if(ty==8){ // corona de eclipse
  float an=atan(q.y,q.x)/6.28318,d=r/.42;float n=N(vec2(an*5.+s,uT*.06)).r,g=N(vec2(an*13.+s,uT*.09)).g;float co=1.-S(.97,1.01,d);float ray=step(1.,d)*exp(-(d-1.)*(9.-8.*n*S(.2,.8,g)));float ph=exp(-abs(d-1.03)*26.);c=(vC*ray*.7+H*ph*1.15)*S(0.,.25,1.-r);a=max(co,ray*.35);c*=1.-co;}
 else if(ty==9){ // lanza de luz / flecha del alba: punta en +x
  float u=q.x*.5+.5;float w=.55*pow(u,.8)*(1.-S(.80,1.,u))+.02;float d=w-abs(q.y);float co=1.-S(.0,.10,abs(q.y)-.05*u);float ed=exp(-abs(d)*22.)*u;float b=S(0.,.05,d)*(.12+.3*u);c=((H+.15)*co*u*1.1+vC*(ed*.9+b))*S(0.,.04,1.-u);a=(co*.7*u+b*.5+ed*.3)*S(0.,.04,1.-u);}
 else if(ty==10){ // tornado de humo negro
  float y=q.y*.5+.5;float sw=sin(y*7.-uT*9.+s*20.)*.16*(.3+y);float w=.20+.62*y*y+.12*(1.-S(0.,.2,y));float n=N(vec2((q.x-sw)*.5/w*.5+uT*.8+s,y*.55-uT*.3)).r,g=N(vec2((q.x-sw)*.3/w+uT*1.3,y*1.1-uT*.2)).g;float x=abs(q.x-sw)/w;float d=1.3-x+(n-.5)*.9-t*.8;float b=S(.0,.16,d)*(1.-S(.7,1.,y))*S(0.,.05,y);float rim=b*(1.-S(.1,.38,d));c=vC*(rim*.8+pow(g,4.)*b*.4);a=b*.97;}
 else if(ty==11){ // calavera de sombra
  vec2 z=q*vec2(1.,1.)-vec2(0.,-.08);float sk=length(z*vec2(1.,.92)-vec2(0.,.08))-.42;float jw=max(abs(z.x)-.24+.10*(-z.y-.3),abs(z.y+.38)-.2);float d=min(sk,jw);float ey=length((vec2(abs(z.x),z.y)-vec2(.18,.03))*vec2(1.,1.15))-.115;float ns=ngon(-(z+vec2(0.,.17)),3.)-.035;float te=max(abs(fract(z.x*8.)-.5)*.12-.012,abs(z.y+.45)-.10);float cut=min(ey,ns);
  float n=N(vec2(q.x*.3+s,q.y*.3-uT*.6)).r;float hl=1.-S(.0,.55,d+(n-.5)*.4);float b=1.-S(-.02,.03,d);float lit=.35+.65*S(-.5,.5,z.y-z.x*.4);vec3 bone=vec3(.13,.11,.17)*lit;c=mix(vC*hl*(1.-hl)*1.7,bone,b);c=mix(c,vec3(.0),b*(1.-S(0.,.03,cut))+0.);c=mix(c,vec3(0.),b*(1.-S(0.,.02,te))*.8);c+=(vC*.7+H*.7)*(1.-S(-.075,-.02,ey))*1.6;a=max(b*.96,hl*.65);float f=S(0.,.15,1.-r);c*=f;a*=f;}
 else if(ty==12){ // rayo de color (prisma), nace en -x
  float u=q.x*.5+.5;float w=.12+.75*u;float d=1.-abs(q.y)/w;float b=S(0.,.35,d);float co=exp(-pow(q.y/(w*.28),2.));c=(vC*b*.6+(vC*.5+H*.35)*co*.8)*pow(1.-u,1.1)*S(0.,.06,u);a=b*.35*pow(1.-u,1.1);}
 else if(ty==13){ // géiser: chorro de fuego con base estrecha
  float y=q.y*.5+.5;float n=N(vec2(q.x*.25+s,y*.4-uT*1.1)).r,g=N(vec2(q.x*.5+s,y*.8-uT*1.8)).r;float w=(.22+.5*y)*(1.-t*.5);float d=1.-abs(q.x+(n-.5)*.7*y)/w;float h=d*.75+(g-.5)*1.3-S(.35,1.,y)*.9-t*.75+.2;a=S(.04,.24,h)*S(0.,.03,y);c=fire(h*.95)*a*1.2;a*=.86;}
 c*=S(-.05,.05,vYw);a*=S(-.05,.05,vYw);${OUT}`;

const SVS = `attribute vec3 iP,iX,iY,iC,aB;attribute vec4 iQ,iR;varying vec3 vN,vV,vB,vC,vL;flat varying vec4 vQ,vR;varying float vYw;void main(){vC=iC;vQ=iQ;vR=iR;vB=aB;vL=position;vec3 w=iP+position*iX;vYw=w.y;vN=normalize(position/max(iX,vec3(.001)));vV=normalize(cameraPosition-w);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const SFS =
  HEAD +
  `varying vec3 vN,vV,vB,vC,vL;flat varying vec4 vQ,vR;varying float vYw;
void main(){if(vYw<0.)discard;int ty=int(vQ.x+.5);float t=vQ.y,s=vQ.z,I=vQ.w,a=0.;vec3 c=vec3(0.),n=normalize(vN),H=mix(vC,vec3(max(vC.r,max(vC.g,vC.b))),.5);float f=1.-clamp(dot(n,normalize(vV)),0.,1.);vec3 fn=normalize(cross(dFdx(vL),dFdy(vL))+1e-9);float mb=min(vB.x,min(vB.y,vB.z));float ln=1.-S(.012,.045,mb);if(ty==0){float an=atan(vL.z,vL.x)/6.28318,k=an*34.+uT*.05,id=floor(k),gx=fract(k)-.5,gy=(vL.y-.30)/.20,e=h1(id+3.),w=N(vec2(an*5.,vL.y*.7)).r;float st=max(1.-S(.05,.12,abs(gx+.16)),max(1.-S(.05,.13,abs(gx+.02-(gy-(e>.5?.72:.28))*(e>.3?.95:-.95))),e>.6?1.-S(.05,.13,abs(gx+.02+(gy-.4)*.9)):0.));st*=S(.02,.10,gy)*S(.98,.90,gy);ln=st*step(0.,gy)*step(gy,1.)+(1.-S(.004,.013,abs(vL.y-.275)))+(1.-S(.004,.013,abs(vL.y-.525)))+.5*(1.-S(.003,.010,abs(vL.y-.80)));ln*=.35+.9*S(.3,.6,w);}vec2 u=vL.xy*.23+vL.z*.17+s;vec3 bw=abs(vL);bw/=bw.x+bw.y+bw.z;
#define TP(k,o) (N(vL.yz*(k)+s+(o)).r*bw.x+N(vL.xz*(k)+s*2.+(o)).r*bw.y+N(vL.xy*(k)+s*3.-(o)).r*bw.z)
 float nz=TP(.30,uT*.03);
 if(ty==0){float bd=exp(-abs(fract(uT*.35+s)*1.5-.2-vL.y)*9.);c=vC*(pow(f,3.5)*.75+ln*(.10+.55*bd+.35*pow(f,2.))+vR.x*(.15+ln))+H*pow(f,9.)*.7;a=.03+pow(f,3.)*.3+ln*.12;float ba=1.-S(0.,.16,vYw);c+=vC*ba*.45;}
 else if(ty==1){float e=S(t*1.2-.25,t*1.2,nz*.9+.05);float rm=pow(f,2.6);c=(vC*rm*1.5*(.5+nz)+H*pow(f,8.)*.6)*e;a=(.95-.35*rm)*e;}
 else if(ty==2){float k=(1.-t);c=(vC*pow(f,4.)*1.1+H*pow(f,10.)*.5)*k*k;a=pow(f,3.)*.3*k*k;}
 else if(ty==3){float g=TP(.75,uT*.35);float h=1.05-f*.5-t*1.5+(nz-.5)*2.+(g-.5)*1.1;a=S(.03,.2,h);c=fire(h*.9)*a*1.15;a*=.9;}
 else{float g=N(u*3.).g;float fl=pow(abs(dot(fn,normalize(vec3(-.35,.75,.45)))),3.);c=vC*(pow(f,2.)*.5+.03+.30*fl)+H*(pow(g,4.)*.22+pow(f,6.)*.22+fl*fl*.16);a=.26+pow(f,2.)*.4+fl*.14;float pl=S(.40,.56,nz+(1.-vL.y)*.10+ln*.05);float cr=1.-S(0.,.10,abs(nz+(1.-vL.y)*.10-.47));c=c*pl*1.15+H*cr*.35;a=mix(a*.12,min(1.,a*1.5),pl);float k=1.-t*t;c*=k;a*=k;}
 ${OUT}`;

/* ───────── geometrías ───────── */
function geoRoot(finish, r) {
  // raíz curva con espinas, base en y=0
  const P = [];
  const G = [];
  const path = [];
  const n = 7;
  const m = 5;

  for (let i = 0; i <= n; i++) {
    const k = i / n;
    path.push([
      0.34 * Math.sin(k * 2.3) * k,
      k * (1 - 0.12 * k),
      0.1 * Math.sin(k * 5),
      0.11 * (1 - k) ** 0.8 + 0.004,
    ]);
  }

  const ring = (p, i) => {
    const o = [];

    for (let j = 0; j < m; j++) {
      const a = (j / m) * TAU + i * 0.35;
      const q = p[3] * (0.8 + (0.4 * ((j * 7 + i * 3) % 5)) / 4);
      o.push([p[0] + Math.cos(a) * q, p[1] - Math.cos(a) * q * 0.25, p[2] + Math.sin(a) * q]);
    }

    return o;
  };

  const tri = (a, b, c, g) => {
    P.push(...a, ...b, ...c);
    G.push(g, g, g);
  };

  for (let i = 0; i < n; i++) {
    const A = ring(path[i], i);
    const B = ring(path[i + 1], i + 1);

    for (let j = 0; j < m; j++) {
      const k = (j + 1) % m;
      const g = 0.12 * (i % 2);
      tri(A[j], B[k], A[k], g);
      tri(A[j], B[j], B[k], g);
    }
  }

  for (let i = 1; i < n; i++) {
    const p = path[i];
    const a = i * 2.4;
    const w = p[3];
    const L = 0.11 + 0.03 * (i % 3);
    const t = [p[0] + Math.cos(a) * (w + L), p[1] + 0.05, p[2] + Math.sin(a) * (w + L)];
    const b1 = [p[0] + Math.cos(a + 0.7) * w, p[1] - 0.04, p[2] + Math.sin(a + 0.7) * w];
    const b2 = [p[0] + Math.cos(a - 0.7) * w, p[1] - 0.04, p[2] + Math.sin(a - 0.7) * w];
    const b3 = [p[0] + Math.cos(a) * w, p[1] + 0.05, p[2] + Math.sin(a) * w];
    tri(b1, t, b2, 0.8);
    tri(b2, t, b3, 0.8);
    tri(b3, t, b1, 0.8);
  }

  return finish(P, G);
}

function geoSlab(finish, r) {
  // laja/menhir quebrado, base y=0, alto 1
  const P = [];
  const G = [];
  const B = [
    [-0.3, -0.14],
    [0.02, -0.18],
    [0.31, -0.1],
    [0.28, 0.13],
    [-0.03, 0.17],
    [-0.32, 0.1],
  ];
  const H = [0.9, 1, 0.82, 0.78, 0.97, 0.86];
  const lv = [0, 0.45, 0.8];

  const tri = (a, b, c, ga, gb, gc) => {
    P.push(...a, ...b, ...c);
    G.push(ga, gb, gc);
  };

  const R = lv.map((y, l) =>
    B.map(([x, z], i) => [
      x * (1 - l * 0.06) + (r() - 0.5) * 0.05,
      y * (0.9 + 0.1 * H[i]),
      z * (1 - l * 0.08) + (r() - 0.5) * 0.04,
    ]),
  );
  const top = B.map(([x, z], i) => [x * 0.72 + (r() - 0.5) * 0.05, H[i], z * 0.7]);
  const rows = [...R, top];
  const g = [0.9, 0.15, 0, 0.1];

  for (let l = 0; l < 3; l++) {
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      tri(rows[l][i], rows[l + 1][j], rows[l][j], g[l], g[l + 1], g[l]);
      tri(rows[l][i], rows[l + 1][i], rows[l + 1][j], g[l], g[l + 1], g[l + 1]);
    }
  }

  for (let i = 1; i < 5; i++) {
    tri(top[0], top[i + 1], top[i], 0, 0, 0);
  }

  return finish(P, G);
}

function geoLeaf(finish) {
  // pétalo/hoja, base en el origen, se abre hacia +z
  const P = [];
  const G = [];
  const n = 6;
  const L = [];
  const C = [];
  const R = [];

  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const w = 0.26 * Math.sin(Math.PI * k ** 0.8) * (1 - 0.2 * k);
    const y = k * 0.95;
    const z = 0.4 * k * k;
    C.push([0, y, z - 0.05 * Math.sin(k * 3)]);
    L.push([-w, y, z + 0.06]);
    R.push([w, y, z + 0.06]);
  }

  const t = (a, b, c, g) => {
    P.push(...a, ...b, ...c, ...a, ...c, ...b);

    for (let i = 0; i < 6; i++) {
      G.push(g);
    }
  };

  for (let i = 0; i < n; i++) {
    const g = 0.15 + (0.6 * i) / n;
    t(C[i], L[i], L[i + 1], g);
    t(C[i], L[i + 1], C[i + 1], g);
    t(C[i], R[i + 1], R[i], g);
    t(C[i], C[i + 1], R[i + 1], g);
  }

  return finish(P, G);
}

function geoRaven(finish) {
  // mira a +Z; envergadura ~1.1; aFlap = batido
  const P = [];
  const G = [];
  const F = [];

  const t2 = (a, b, c, g = 0) => {
    for (const p of [a, b, c, a, c, b]) {
      P.push(p[0], p[1], p[2]);
      G.push(g);
      F.push(p[3] || 0);
    }
  };

  const b = [
    [0, 0.02, 0.34],
    [0.075, 0, 0.12],
    [0, 0.08, 0.1],
    [-0.075, 0, 0.12],
    [0, -0.07, 0.08],
    [0.05, 0, -0.22],
    [0, 0.04, -0.22],
    [-0.05, 0, -0.22],
    [0, -0.03, -0.22],
  ];
  t2(b[0], b[1], b[2]);
  t2(b[0], b[2], b[3]);
  t2(b[0], b[3], b[4]);
  t2(b[0], b[4], b[1]);

  for (const [i, j] of [
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 1],
  ]) {
    t2(b[i], b[j], b[j + 4]);
    t2(b[i], b[j + 4], b[i + 4]);
  }

  t2([0, 0.015, 0.46], [0.025, 0.02, 0.32], [-0.025, 0.02, 0.32], 0.3);
  t2([0.03, 0.055, 0.3], [0.045, 0.03, 0.27], [0.02, 0.06, 0.26], 3);
  t2([-0.03, 0.055, 0.3], [-0.045, 0.03, 0.27], [-0.02, 0.06, 0.26], 3);
  t2([0, 0.02, -0.2], [0.12, 0.01, -0.5], [0, 0.01, -0.54]);
  t2([0, 0.02, -0.2], [-0.12, 0.01, -0.5], [0, 0.01, -0.54]);

  for (const s of [-1, 1]) {
    const a = [s * 0.05, 0.03, 0.16, 0];
    const c = [s * 0.05, 0.03, -0.12, 0];
    const d = [s * 0.32, 0.05, 0.24, 0.6];
    const e = [s * 0.34, 0.04, -0.1, 0.6];
    t2(a, c, d);
    t2(d, c, e);

    for (let i = 0; i < 4; i++) {
      const k = i / 4;
      const x1 = s * (0.36 + 0.22 * (1 - k * 0.55));
      const z1 = 0.16 - k * 0.42;
      t2(
        [d[0], d[1], d[2] - k * 0.3, 0.6],
        [d[0], d[1], d[2] - (k + 0.3) * 0.3, 0.6],
        [x1, 0.03, z1, 1.25],
        0.06,
      );
    }
  }

  const g = finish(P, G);
  g.setAttribute('aFlap', new THREE.Float32BufferAttribute(F, 1));
  return g;
}

function geoDagger(finish) {
  const P = [];
  const G = [];

  const t = (a, b, c, g) => {
    P.push(...a, ...b, ...c);
    G.push(...g);
  };

  const tip = [0, 0, 0.42];
  const w = 0.055;
  const h = 0.018;
  const A = [
    [w, 0, 0],
    [0, h, 0],
    [-w, 0, 0],
    [0, -h, 0],
  ];
  const g = [1, 0.6, 0.6];

  for (let i = 0; i < 4; i++) {
    t(tip, A[(i + 1) % 4], A[i], g);
    t([0, 0, -0.03], A[i], A[(i + 1) % 4], [0.3, 0.5, 0.5]);
  }

  const box = (x, y, z0, z1) => {
    const q = [
      [-x, -y],
      [x, -y],
      [x, y],
      [-x, y],
    ];

    for (let i = 0; i < 4; i++) {
      const a = q[i];
      const b = q[(i + 1) % 4];
      t([...a, z0], [...b, z0], [...b, z1], [0, 0, 0]);
      t([...a, z0], [...b, z1], [...a, z1], [0, 0, 0]);
    }
  };

  box(0.1, 0.02, -0.05, -0.015);
  box(0.018, 0.018, -0.2, -0.05);
  return finish(P, G);
}

function geoBomb(finish) {
  const b = new THREE.IcosahedronGeometry(0.16, 2);
  const p = b.attributes.position;
  const P = [];
  const G = [];

  for (let i = 0; i < p.count; i++) {
    P.push(p.getX(i), p.getY(i), p.getZ(i));
    G.push(Math.abs(p.getY(i)) < 0.022 || Math.abs(p.getX(i)) < 0.016 ? 1 : 0);
  }

  const c = new THREE.CylinderGeometry(0.045, 0.055, 0.07, 7).toNonIndexed().translate(0, 0.18, 0)
    .attributes.position;

  for (let i = 0; i < c.count; i++) {
    P.push(c.getX(i), c.getY(i), c.getZ(i));
    G.push(0.2);
  }

  return finish(P, G);
}

function geoCaltrop(finish) {
  const P = [];
  const G = [];
  const D = [
    [0, 1, 0],
    [0.94, -0.33, 0],
    [-0.47, -0.33, 0.82],
    [-0.47, -0.33, -0.82],
  ];

  const t = (a, b, c, g) => {
    P.push(...a, ...b, ...c);
    G.push(g, 0, 0);
  };

  for (const d of D) {
    const D3 = new THREE.Vector3(...d);
    const u = new THREE.Vector3(0.3, 0.5, 0.8).cross(D3).normalize();
    const v = u.clone().cross(D3).normalize();
    const q = [];

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      q.push(
        u
          .clone()
          .multiplyScalar(Math.cos(a) * 0.22)
          .addScaledVector(v, Math.sin(a) * 0.22)
          .addScaledVector(D3, -0.12)
          .toArray(),
      );
    }

    for (let i = 0; i < 3; i++) {
      t(d, q[i], q[(i + 1) % 3], 1);
      t(d, q[(i + 1) % 3], q[i], 1);
    }
  }

  return finish(P, G);
}

/* ───────── módulo ───────── */
export function createElements(K) {
  const {
    volumes,
    emit,
    matter,
    glow,
    T,
    D,
    rnd,
    clamp,
    sst,
    cnt,
    batch,
    bcard,
    timedB,
    solid,
    putSolid,
    prop,
    debris,
    putDecal,
    smoke,
    sparks,
    flash,
    pulse,
    camR,
    camU,
    camF,
    getRib,
    pushRib,
    finish,
    BURST,
    tcard,
    seeded,
    FL,
  } = K;
  const { BOUNCE, FLICK, SOFT, COOL } = FL;
  const VOIDM = 2;
  const FIREM = 3;
  const quadG = () => K.quad(new THREE.InstancedBufferGeometry());
  const Gb = batch(quadG(), 110, EVS, GFS, 3);
  const Vb = batch(quadG(), 900, EVS, VFS, 12.5);
  const sg = (() => {
    const b = new THREE.IcosahedronGeometry(1, 2);
    const g = new THREE.InstancedBufferGeometry();
    const n = b.attributes.position.count;
    const B = new Float32Array(n * 3);

    for (let i = 0; i < n; i++) {
      B[i * 3 + (i % 3)] = 1;
    }

    g.setAttribute('position', b.attributes.position);
    g.setAttribute('aB', new THREE.BufferAttribute(B, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    return g;
  })();
  const Sb = batch(sg, 28, SVS, SFS, 11, THREE.FrontSide);
  const r5 = seeded(77);
  const root = solid(geoRoot(finish, r5), 200, 0x6b4c30, 0.9, 0, 0.1, true);
  const slab = solid(geoSlab(finish, r5), 90, 0x5a5650, 0.92, 0, 0.05, true);
  const leaf = solid(geoLeaf(finish), 48, 0x4c6a24, 0.7, 0, 0.25, false);
  const raven = solid(geoRaven(finish), 16, 0x14121c, 0.5, 0.1, 0.9, true);
  const dagger = solid(geoDagger(finish), 48, 0x5b6a78, 0.3, 0.6, 0.3, false);
  const bomb = solid(geoBomb(finish), 16, 0x2a2624, 0.55, 0.5, 0.08, true);
  const caltrop = solid(geoCaltrop(finish), 90, 0x77706a, 0.6, 0.3, 0.12, true);
  const { ice, stone, arrows } = K.solids;
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const Q2 = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S = new THREE.Vector3();
  const V = new THREE.Vector3();
  const W = new THREE.Vector3();
  const O = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const ZERO = new THREE.Vector3();
  const PT = [];

  {
    const r = seeded(4);

    for (let i = 0; i < 72; i++) {
      const a = i * 2.39996 + r() * 0.5;
      const q = Math.sqrt((i + 0.5) / 72);
      PT.push([Math.cos(a), Math.sin(a), q, r(), r()]);
    }
  }

  const at = (p) => (p.isObject3D ? p.getWorldPosition(O) : O.copy(p));

  /* primitivas de dibujo */
  const flat = (ty, x, z, R, rot, c, t, seed, I, e0 = 1, e2 = 0, y = 0.05) => {
    const co = Math.cos(rot) * R;
    const si = Math.sin(rot) * R;
    bcard(Gb, ty, x, y, z, co, 0, -si, si, 0, co, c, t, seed, I, e0, R, e2, 0);
  };

  const bill = (ty, x, y, z, w, h, c, t, seed, I, e0 = 0, e1 = 0, e2 = 0) =>
    bcard(
      Vb,
      ty,
      x,
      y,
      z,
      camR.x * w,
      camR.y * w,
      camR.z * w,
      camU.x * h,
      camU.y * h,
      camU.z * h,
      c,
      t,
      seed,
      I,
      e0,
      e1,
      e2,
      0,
    );
  const stand = (ty, x, y, z, w, h, c, t, seed, I, e0 = 0, e1 = 1, e2 = 0) =>
    bcard(
      Vb,
      ty,
      x,
      y + h * 0.5,
      z,
      camR.x * w,
      0,
      camR.z * w,
      0,
      h * 0.5,
      0,
      c,
      t,
      seed,
      I,
      e0,
      e1,
      e2,
      0,
    );

  const along = (ty, ax, ay, az, bx, by, bz, w, c, t, seed, I, e0 = 0, e1 = 0, e2 = 0) => {
    const dx = (bx - ax) * 0.5;
    const dy = (by - ay) * 0.5;
    const dz = (bz - az) * 0.5;
    V.set(dx, dy, dz).cross(camF);
    const l = V.length() || 1;
    V.multiplyScalar(w / l);
    bcard(
      Vb,
      ty,
      ax + dx,
      ay + dy,
      az + dz,
      dx,
      dy,
      dz,
      V.x,
      V.y,
      V.z,
      c,
      t,
      seed,
      I,
      e0,
      e1,
      e2,
      0,
    );
  };

  // temporizadas (fade=1: entrada rápida y salida suave)
  const tFlat = (ty, x, z, R, c, I, dur, e0 = 1, e2 = 0, fade = 1, rot = rnd(TAU)) => {
    const o = timedB(Gb, ty, 0, x, 0.05, z, 1, 1, c, I, dur);
    const co = Math.cos(rot) * R;
    const si = Math.sin(rot) * R;
    o.X.set(co, 0, -si);
    o.Y.set(si, 0, co);
    o.e0 = e0;
    o.e1 = R;
    o.e2 = e2;
    o.fade = fade;
    return o;
  };

  const tStand = (ty, x, y, z, w, h, c, I, dur, e0 = 0, e1 = 1, grow = 0) => {
    const o = timedB(Vb, ty, 2, x, y, z, w, h * 0.5, c, I, dur);
    o.e0 = e0;
    o.e1 = e1;
    o.e2 = 0;
    o.grow = grow;
    o.fade = 0;
    return o;
  };

  const tBill = (ty, x, y, z, w, h, c, I, dur, e0 = 0, e1 = 0, e2 = 0, grow = 0) => {
    const o = timedB(Vb, ty, 1, x, y, z, w, h, c, I, dur);
    o.e0 = e0;
    o.e1 = e1;
    o.e2 = e2;
    o.grow = grow;
    o.fade = 1;
    return o;
  };

  const tShell = (ty, x, y, z, R, c, I, dur, grow = 0.6, sy = 1) => {
    const o = timedB(Sb, ty, 0, x, y, z, 1, 1, c, I, dur);
    o.X.set(R, R * sy, R);
    o.Y.set(0, 0, 0);
    o.grow = grow;
    o.e0 = o.e1 = o.e2 = 0;
    o.fade = 0;
    return o;
  };

  const tDir = (ty, x, y, z, dx, dy, dz, L, w, c, I, dur, e0 = 0, e1 = 0) => {
    const o = timedB(
      Vb,
      ty,
      0,
      x + dx * L * 0.5,
      y + dy * L * 0.5,
      z + dz * L * 0.5,
      1,
      1,
      c,
      I,
      dur,
    );
    o.X.set(dx * L * 0.5, dy * L * 0.5, dz * L * 0.5);
    o.Y.copy(o.X).cross(camF).normalize().multiplyScalar(w);
    o.e0 = e0;
    o.e1 = e1;
    o.e2 = 0;
    o.fade = 1;
    return o;
  };

  /* partículas con carácter */
  const mt = (
    tile,
    x,
    y,
    z,
    vx,
    vy,
    vz,
    life,
    s0,
    s1,
    c,
    k,
    a,
    grav,
    drag,
    st,
    fl,
    tb = 0,
    sp = 0,
    mode = 0,
  ) => {
    emit(
      matter,
      tile,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      life,
      s0,
      s1,
      c,
      k,
      a,
      grav,
      drag,
      st,
      fl,
      tb,
      sp,
      mode,
    );
  };

  const gl = (
    tile,
    x,
    y,
    z,
    vx,
    vy,
    vz,
    life,
    s0,
    s1,
    c,
    k,
    a,
    grav,
    drag,
    st,
    fl,
    tb = 0,
    sp = 0,
  ) => emit(glow, tile, x, y, z, vx, vy, vz, life, s0, s1, c, k, a, grav, drag, st, fl, tb, sp);
  const SM = [2, 3, 13];

  function puff(n, x, y, z, R, sp, up, s0, s1, life, c, k, a, mode = 0, drag = 2.4) {
    for (let i = cnt(n); i--;) {
      const b = rnd(TAU);
      const v = sp * rnd(0.4, 1);
      const q = R * Math.sqrt(Math.random());
      mt(
        SM[(Math.random() * 3) | 0],
        x + Math.cos(b) * q,
        y + rnd(-0.05, 0.12),
        z + Math.sin(b) * q,
        Math.cos(b) * v,
        up * rnd(0.4, 1.2),
        Math.sin(b) * v,
        life * rnd(0.65, 1.2),
        s0 * rnd(1, 1.5),
        s1 * rnd(1, 1.5),
        c,
        k * rnd(0.7, 1.15),
        a,
        -0.05,
        drag,
        0,
        SOFT,
        0.3,
        rnd(-1.2, 1.2),
        mode,
      );
    }
  }

  const flames = (n, x, y, z, R, sp, up, s, life) =>
    puff(n, x, y, z, R, sp, up, s * 0.6, s * 1.25, life, EL.fuego.c, 1, 1, FIREM, 2);
  const dark = (n, x, y, z, R, sp, up, s, life) =>
    puff(n, x, y, z, R, sp, up, s * 0.6, s * 1.6, life, VOID, 1, 0.95, VOIDM, 2);

  const embers = (n, x, y, z, R, c = EL.fuego.hot, up = 1.4, life = 1) => {
    for (let i = cnt(n); i--;) {
      const a = rnd(TAU);
      const q = R * Math.sqrt(Math.random());
      gl(
        T.ember,
        x + Math.cos(a) * q,
        y + rnd(0.2),
        z + Math.sin(a) * q,
        rnd(-0.5, 0.5),
        up * rnd(0.3, 1.2),
        rnd(-0.5, 0.5),
        life * rnd(0.6, 1.3),
        rnd(0.022, 0.042),
        0.008,
        c,
        3.2,
        1,
        -0.5,
        0.9,
        0.02,
        FLICK | COOL,
        3,
      );
    }
  };

  const motes = (n, x, y, z, R, c, up = 0.8, life = 1.1, tile = T.mote) => {
    for (let i = cnt(n); i--;) {
      const a = rnd(TAU);
      const q = R * Math.sqrt(Math.random());
      gl(
        tile,
        x + Math.cos(a) * q,
        y + rnd(0.6),
        z + Math.sin(a) * q,
        0,
        up * rnd(0.5, 1.3),
        0,
        life * rnd(0.6, 1.2),
        rnd(0.045, 0.085),
        0.02,
        c,
        1.9,
        1,
        0,
        0.3,
        0,
        FLICK,
        0.5,
        0,
      );
    }
  };

  const shards = (n, x, y, z, v, up, s, c = EL.hielo.hot) => {
    for (let i = cnt(n); i--;) {
      const a = rnd(TAU);
      const q = v * rnd(0.4, 1);
      mt(
        T.crystal,
        x,
        y,
        z,
        Math.cos(a) * q,
        up * rnd(0.3, 1),
        Math.sin(a) * q,
        rnd(0.45, 0.95),
        s * rnd(0.6, 1.3),
        s * 0.3,
        c,
        rnd(0.4, 0.9),
        1,
        11,
        0.5,
        0,
        BOUNCE,
        0,
        rnd(-14, 14),
      );
    }
  };

  const leaves = (n, x, y, z, v, up) => {
    for (let i = cnt(n); i--;) {
      const a = rnd(TAU);
      const q = v * rnd(0.3, 1);
      mt(
        T.leaf,
        x,
        y,
        z,
        Math.cos(a) * q,
        up * rnd(0.4, 1),
        Math.sin(a) * q,
        rnd(0.8, 1.6),
        rnd(0.05, 0.09),
        0.04,
        MOSS,
        rnd(0.8, 2.6),
        1,
        3,
        1.6,
        0,
        0,
        2,
        rnd(-7, 7),
      );
    }
  };

  const feathers = (n, x, y, z, v) => {
    for (let i = cnt(n); i--;) {
      const a = rnd(TAU);
      const q = v * rnd(0.3, 1);
      mt(
        T.feather,
        x,
        y,
        z,
        Math.cos(a) * q,
        rnd(0.4, 2.4),
        Math.sin(a) * q,
        rnd(0.7, 1.4),
        rnd(0.09, 0.15),
        0.07,
        [0.02, 0.014, 0.035],
        rnd(0.7, 1.6),
        1,
        2.2,
        2.2,
        0,
        0,
        2.4,
        rnd(-5, 5),
      );
    }
  };

  const rocks = (n, x, y, z, v, up, s, c = EL.tierra.c, I = 0.1) => {
    for (let i = cnt(n); i--;) {
      const a = rnd(TAU);
      const q = v * rnd(0.3, 1);
      debris(
        false,
        x + Math.cos(a) * 0.15,
        y + 0.05,
        z + Math.sin(a) * 0.15,
        Math.cos(a) * q,
        up * rnd(0.4, 1),
        Math.sin(a) * q,
        s * rnd(0.4, 1.2),
        c,
        I,
      );
    }
  };

  /* ───── rayos: polilínea quebrada que se rehace a golpes ───── */
  const BN = 25;
  const bolts = Array.from({ length: 44 }, () => ({
    on: false,
    a: new THREE.Vector3(),
    b: new THREE.Vector3(),
    p: new Float32Array(BN * 3),
    br: new Float32Array(3 * 5 * 3),
    nb: 0,
    n: 12,
    t: 0,
    dur: 1,
    next: 0,
    w: 0.1,
    c: EL.rayo.c,
    I: 1,
    j: 0.16,
    d: 0,
  }));
  let bi = 0;

  function bolt(ax, ay, az, bx, by, bz, w, dur, c, br = 2, delay = 0, j = 0.16) {
    const o = bolts[bi];
    bi = (bi + 1) % bolts.length;
    o.on = true;
    o.a.set(ax, ay, az);
    o.b.set(bx, by, bz);
    o.t = -delay;
    o.dur = dur;
    o.next = 0;
    o.w = w;
    o.c = c;
    o.nb = br;
    o.j = j;
    return o;
  }

  function shape(o) {
    const p = o.p;
    const L = o.a.distanceTo(o.b);
    const n = (o.n = L > 5 ? 24 : 12);
    o.a.toArray(p, 0);
    o.b.toArray(p, n * 3);

    for (let st = n >> 1, am = o.j * L; st >= 1; st = st >> 1, am *= 0.55) {
      for (let i = st; i < n; i += st * 2) {
        const l = (i - st) * 3;
        const h = Math.min(i + st, n) * 3;
        const m = i * 3;

        for (let k = 0; k < 3; k++) {
          p[m + k] = (p[l + k] + p[h + k]) * 0.5 + rnd(-am, am);
        }
      }

      if (st === 3) {
        for (let i = 1; i < n; i++) {
          if (i % 3) {
            const l = ((i / 3) | 0) * 9;
            const h = l + 9;
            const k = (i % 3) / 3;

            for (let m = 0; m < 3; m++) {
              p[i * 3 + m] = p[l + m] + (p[h + m] - p[l + m]) * k + rnd(-am * 0.7, am * 0.7);
            }
          }
        }

        break;
      }
    }

    for (let b = 0; b < o.nb && b < 3; b++) {
      const i = 2 + ((Math.random() * (n - 4)) | 0);
      const s = i * 3;
      W.set(
        p[s + 3] - p[s] + rnd(-1, 1) * L * 0.12,
        p[s + 4] - p[s + 1] + rnd(-1, 0.6) * L * 0.1,
        p[s + 5] - p[s + 2] + rnd(-1, 1) * L * 0.12,
      )
        .normalize()
        .multiplyScalar(L * rnd(0.05, 0.1));
      let x = p[s];
      let y = p[s + 1];
      let z = p[s + 2];

      for (let k = 0; k < 5; k++) {
        const q = (b * 5 + k) * 3;
        o.br[q] = x;
        o.br[q + 1] = y;
        o.br[q + 2] = z;
        const m = L * 0.035;
        x += W.x + rnd(-m, m);
        y += W.y + rnd(-m, m);
        z += W.z + rnd(-m, m);
      }
    }
  }

  function seg(p, i, j, w, c, I) {
    const dx = p[j] - p[i];
    const dy = p[j + 1] - p[i + 1];
    const dz = p[j + 2] - p[i + 2];
    const L = Math.hypot(dx, dy, dz);

    if (L < 1e-4) {
      return;
    }

    const e = (L * 0.5 + w * 0.55) / L;
    V.set(dx, dy, dz).cross(camF);
    const l = V.length();

    if (l < 1e-5) {
      return;
    }

    V.multiplyScalar(w / l);
    bcard(
      Vb,
      1,
      (p[i] + p[j]) * 0.5,
      (p[i + 1] + p[j + 1]) * 0.5,
      (p[i + 2] + p[j + 2]) * 0.5,
      dx * e,
      dy * e,
      dz * e,
      V.x,
      V.y,
      V.z,
      c,
      0,
      0,
      I,
      Math.max(1, (L * e) / w),
      0,
      0,
      0,
    );
  }

  function stepBolts(dt) {
    for (const o of bolts) {
      if (!o.on) {
        continue;
      }

      o.t += dt;

      if (o.t < 0) {
        continue;
      }

      if (o.t >= o.dur) {
        o.on = false;
        continue;
      }

      if (o.t >= o.next) {
        shape(o);
        o.next = o.t + rnd(0.035, 0.07);
        o.I = rnd(0.55, 1.25);
      }

      const k = o.t / o.dur;
      const I = o.I * (1 - k * k);
      const w = o.w * (1 - 0.45 * k);

      for (let i = 0; i < o.n; i++) {
        seg(o.p, i * 3, i * 3 + 3, w * (0.75 + 0.25 * Math.sin(i * 2.1)), o.c, I);
      }

      for (let b = 0; b < o.nb; b++) {
        for (let i = 0; i < 4; i++) {
          seg(o.br, (b * 5 + i) * 3, (b * 5 + i + 1) * 3, w * (0.62 - i * 0.11), o.c, I * 0.8);
        }
      }
    }
  }

  /* agenda para coreografías */
  const sch = [];

  const later = (d, f) => {
    sch.push({ t: d, f });
  };

  function stepSch(dt) {
    for (let i = 0; i < sch.length; i++) {
      const s = sch[i];
      s.t -= dt;

      if (s.t <= 0) {
        sch[i] = sch[sch.length - 1];
        sch.pop();
        i--;
        s.f();
      }
    }
  }

  /* ───── impactos ───── */
  function boom(x, y, z, s = 1) {
    tShell(3, x, Math.max(y, 0.25 * s), z, 0.34 * s + 0.16, EL.fuego.c, 1, 0.27, 0.8);
    volumes.spawn('explosion', x, Math.max(0, y - 0.3), z, {
      size: 3.4 * s,
      hot: EL.fuego.hot,
      heat: 0.8,
      smoke: SOOT,
      alpha: 0.8,
      from: 0.12,
      delay: 0.06,
      dur: 1.5,
    });
    flames(8 * s, x, y + 0.1, z, 0.35 * s, 3.4 * s, 1.6, 0.36 * s, 0.4);
    sparks(22 * s, x, y + 0.1, z, 0, 0.7, 0, 1, 3, 11, EL.fuego.c, 4.5, 0.55, 0.022);
    embers(10 * s, x, y, z, 0.6 * s, EL.fuego.hot, 2);

    if (y < 1.2) {
      nova0(x, z, EL.fuego, 1.9 * s, 0.36, 0.8);
      putDecal(D.scorch, x, z, 2.1 * s, 2.1 * s, rnd(TAU), 12, 0, EL.fuego.c, 2, 0.8, 0.05);
      rocks(5 * s, x, y, z, 4, 5, 0.12);
    }

    pulse(x, y + 0.5, z, EL.fuego.c, 26 * s, 0.28);
  }

  const nova0 = (x, z, e, R, dur, I = 1, r0 = 0.12) =>
    tFlat(12 + e.i, x, z, R / 0.92, e.c, I, dur, r0, 0, 0);
  const HIT = {
    fuego(x, y, z, s, d) {
      flames(6 * s, x, y, z, 0.1, 1.6, 1.2, 0.24 * s, 0.38);
      sparks(12 * s, x, y, z, d.x, 0.5, d.z, 0.9, 2, 8, EL.fuego.c, 4, 0.45, 0.019);
      smoke(2, x, y + 0.1, z, 0.6, 1, 0.14, 0.4, 0.7, BLACKSMOKE, 1, 0.5);
      embers(5 * s, x, y, z, 0.2);
      pulse(x, y, z, EL.fuego.c, 11 * s, 0.16);
    },
    hielo(x, y, z, s, d) {
      shards(12 * s, x, y, z, 4, 4, 0.05 * s);

      for (let i = cnt(3 * s); i--;) {
        debris(
          true,
          x,
          y,
          z,
          d.x * 2 + rnd(-2, 2),
          rnd(1, 3.4),
          d.z * 2 + rnd(-2, 2),
          rnd(0.07, 0.15) * s,
          EL.hielo.c,
          0.8,
        );
      }

      puff(3, x, y, z, 0.1, 1.1, 0.3, 0.12 * s, 0.42 * s, 0.6, FROSTMIST, 0.8, 0.45);
      flash(T.snow, x, y, z, 0.3 * s, 0.42 * s, EL.hielo.hot, 1.1, 0.16);
      pulse(x, y, z, EL.hielo.c, 10 * s, 0.14);
    },
    rayo(x, y, z, s) {
      for (let i = cnt(4); i--;) {
        const a = rnd(TAU);
        const l = rnd(0.5, 1.1) * s;
        bolt(
          x,
          y,
          z,
          x + Math.cos(a) * l,
          y + rnd(-0.5, 0.7) * s,
          z + Math.sin(a) * l,
          0.05,
          0.16,
          EL.rayo.c,
          1,
          0,
          0.22,
        );
      }

      flash(T.star, x, y, z, 0.5 * s, 0.2 * s, EL.rayo.hot, 1.3, 0.1);
      sparks(10 * s, x, y, z, 0, 0.3, 0, 1, 3, 10, EL.rayo.c, 4, 0.28, 0.015);
      pulse(x, y, z, EL.rayo.c, 14 * s, 0.1);
    },
    tierra(x, y, z, s, d) {
      rocks(5 * s, x, y, z, 2.6, 3.4, 0.11 * s);
      smoke(4 * s, x, y, z, 1.2, 0.4, 0.14 * s, 0.5 * s, 0.8, ROCK, 1, 0.55);
      leaves(4 * s, x, y, z, 2, 2.4);
    },
    sombra(x, y, z, s) {
      dark(6 * s, x, y, z, 0.12, 1.5, 0.5, 0.24 * s, 0.5);
      tBill(3, x, y, z, 0.34 * s, 0.34 * s, VOID, 1, 0.18, 0, 0, 0, 0.5);

      for (let i = cnt(6 * s); i--;) {
        gl(
          T.wisp,
          x,
          y,
          z,
          rnd(-2.4, 2.4),
          rnd(-0.6, 2),
          rnd(-2.4, 2.4),
          rnd(0.2, 0.45),
          0.07,
          0.12,
          VOID,
          1.4,
          0.8,
          0,
          2.5,
          0.01,
          0,
        );
      }
    },
    luz(x, y, z, s) {
      tcard(8, 1, x, y, z, 0.62 * s, 0.62 * s, EL.luz.c, 0.8, 0.2);
      flash(T.star, x, y, z, 0.55 * s, 0.22 * s, EL.luz.hot, 1.1, 0.14);
      motes(6 * s, x, y - 0.2, z, 0.35 * s, EL.luz.c);
      pulse(x, y, z, EL.luz.c, 12 * s, 0.14);
    },
  };
  const Dv = new THREE.Vector3();

  function impact(pos, dir, { element = 'fuego', scale = 1 } = {}) {
    if (dir) {
      Dv.copy(dir);
    } else {
      Dv.set(0, 0, 0);
    }

    HIT[EL[element] ? element : 'fuego'](pos.x, pos.y, pos.z, scale, Dv);
  }

  /* ───── zonas ───── */
  const ZG = {
    lava: 0,
    burn: 1,
    frost: 2,
    storm: 3,
    roots: 4,
    caltrops: 5,
    sanctuary: 6,
    blackhole: 7,
    dome: 8,
    trap: 9,
    steam: 10,
    curse: 11,
    rod: 3,
  };
  const ZE = {
    lava: 'fuego',
    burn: 'fuego',
    frost: 'hielo',
    storm: 'rayo',
    roots: 'tierra',
    caltrops: 'tierra',
    sanctuary: 'tierra',
    blackhole: 'sombra',
    dome: 'luz',
    trap: 'hielo',
    steam: 'fuego',
    curse: 'sombra',
    rod: 'rayo',
  };
  const zones = Array.from({ length: 22 }, () => ({
    on: false,
    gen: 0,
    kind: '',
    pos: new THREE.Vector3(),
    r: 2,
    t: 0,
    dur: 1,
    out: 0.45,
    e: EL.fuego,
    seed: 0,
    acc: 0,
    a2: 0,
    rot: 0,
    hit: 0,
  }));

  function zone(kind, pos, { r = 2, dur = 4, element } = {}) {
    let z = zones.find((z) => !z.on);

    if (!z) {
      z = zones[0];

      for (const o of zones) {
        if (o.dur - o.t < z.dur - z.t) {
          z = o;
        }
      }
    }

    const g = ++z.gen;
    z.on = true;
    z.kind = ZG[kind] === undefined ? 'burn' : kind;
    at(pos);
    z.pos.copy(O);
    z.r = r;
    z.t = 0;
    z.dur = dur;
    z.e = el(element || ZE[z.kind]);
    z.seed = Math.random();
    z.acc = z.a2 = 0;
    z.rot = rnd(TAU);
    z.hit = 0;
    open(z);
    return {
      pos: z.pos,
      get alive() {
        return z.on && z.gen === g;
      },
      end() {
        if (z.gen === g && z.on) {
          z.dur = Math.min(z.dur, z.t + z.out);
        }
      },
      pulse(k = 1) {
        if (z.gen === g) {
          z.hit = k;
        }
      },
    };
  }

  function open(z) {
    const { x, z: Z } = z.pos;
    const r = z.r;
    const k = z.kind;

    if (k === 'lava') {
      flames(6, x, 0.15, Z, r * 0.6, 1, 1.6, 0.3, 0.5);
      rocks(6, x, 0, Z, 3, 4, 0.13, EL.fuego.c, 1.4);
    } else if (k === 'frost' || k === 'trap') {
      puff(5, x, 0.12, Z, r * 0.4, r * 1.2, 0.25, 0.2, 0.6, 0.8, FROSTMIST, 0.8, 0.4);
      shards(8, x, 0.2, Z, 3, 3, 0.05);
    } else if (k === 'roots' || k === 'sanctuary' || k === 'caltrops') {
      smoke(6, x, 0.12, Z, r, 0.5, 0.22, 0.7, 0.9, ROCK, 1, 0.5);
      rocks(6, x, 0, Z, r * 1.2, 3.6, 0.12);
    } else if (k === 'dome') {
      nova0(x, Z, EL.luz, r * 1.15, 0.4, 0.8);
      motes(12, x, 0.1, Z, r, EL.luz.c, 1.6);
    } else if (k === 'blackhole' || k === 'curse') {
      dark(7, x, 0.3, Z, r * 0.4, r, 0.4, 0.4, 0.6);
    } else if (k === 'steam') {
      puff(10, x, 0.3, Z, r * 0.5, r * 1.3, 1, 0.4, 1, 1.1, STEAM, 0.8, 0.5);
    }
  }

  function dZone(z, dt) {
    z.t += dt;

    if (z.t >= z.dur) {
      z.on = false;
      return;
    }

    const { x, z: Z } = z.pos;
    const r = z.r;
    const k = z.kind;
    const c = z.e.c;
    const gr = 1 - (1 - clamp(z.t / 0.32)) ** 3;
    const f = clamp((z.dur - z.t) / z.out);
    const T0 = K.time;
    z.hit = Math.max(0, z.hit - dt * 4);
    flat(
      ZG[k],
      x,
      Z,
      r / (k === 'blackhole' ? 0.8 : 0.93),
      k === 'frost' ? z.rot : 0,
      c,
      0,
      z.seed,
      f,
      gr,
      k === 'trap' ? 1 : 0,
    );
    z.acc += dt * K.qual;
    const area = r * r;
    let n;

    if (k === 'burn' || k === 'lava') {
      const la = k === 'lava';
      n = Math.min(la ? 9 : 24, 5 + area * (la ? 1 : 3)) | 0;

      for (let i = 0; i < n; i++) {
        const p = PT[(i * 5 + ((z.seed * 72) | 0)) % 72];
        const q = p[2] * r * 0.82 * gr;
        const h =
          (la ? 0.5 : 0.85) * (0.55 + 0.8 * p[3]) * (0.8 + 0.2 * Math.sin(T0 * 6 + i * 2)) * gr * f;
        stand(
          0,
          x + p[0] * q,
          0,
          Z + p[1] * q,
          h * 0.5,
          h * 1.35,
          c,
          (1 - f) * 0.5,
          p[4],
          1,
          0,
          0.6,
        );
      }

      const e = la ? 5 : 9;

      while (z.acc > 1 / (e * r)) {
        z.acc -= 1 / (e * r);
        const p = PT[(Math.random() * 72) | 0];

        if (Math.random() < 0.22) {
          mt(
            SM[(Math.random() * 3) | 0],
            x + p[0] * p[2] * r * 0.8,
            0.5,
            Z + p[1] * p[2] * r * 0.8,
            0,
            rnd(0.6, 1.3),
            0,
            rnd(0.7, 1.3),
            0.12,
            0.4,
            BLACKSMOKE,
            1,
            0.4 * f,
            0,
            0.6,
            0,
            SOFT,
            0.3,
            rnd(-1, 1),
          );
        } else {
          gl(
            T.ember,
            x + p[0] * p[2] * r * 0.8,
            0.1,
            Z + p[1] * p[2] * r * 0.8,
            rnd(-0.3, 0.3),
            rnd(0.6, 1.9),
            rnd(-0.3, 0.3),
            rnd(0.5, 1.1),
            rnd(0.02, 0.036),
            0.008,
            EL.fuego.hot,
            3,
            1,
            -0.4,
            0.8,
            0.02,
            FLICK | COOL,
            3,
          );
        }
      }

      if (la) {
        z.a2 += dt;

        if (z.a2 > 0.45) {
          z.a2 = 0;
          const p = PT[(Math.random() * 72) | 0];
          sparks(
            5,
            x + p[0] * p[2] * r * 0.6,
            0.08,
            Z + p[1] * p[2] * r * 0.6,
            0,
            1,
            0,
            0.4,
            2,
            4.5,
            EL.fuego.c,
            3.6,
            0.6,
            0.026,
          );
        }
      }
    } else if (k === 'frost' || k === 'trap') {
      n = k === 'trap' ? 6 : Math.min(16, 6 + area * 0.8) | 0;

      for (let i = 0; i < n; i++) {
        const p = PT[(i * 7 + ((z.seed * 72) | 0)) % 72];
        const tr = k === 'trap';
        const a = tr ? (i / n) * TAU + z.rot : 0;
        const q = tr ? r * 0.84 : r * (0.35 + 0.55 * p[2]);
        const px = tr ? Math.cos(a) : p[0];
        const pz = tr ? Math.sin(a) : p[1];
        const h = (tr ? 0.34 : 0.2 + 0.34 * p[3]) * gr * f;
        M.compose(
          S.set(x + px * q, -0.04, Z + pz * q),
          Q.setFromEuler(E.set(pz * (tr ? -0.7 : 0.45), p[4] * 6, px * (tr ? 0.7 : -0.45))),
          W.set(h, h, h),
        );
        putSolid(ice, M, c, 0.5);
      }

      while (z.acc > 0.12 / r) {
        z.acc -= 0.12 / r;
        const p = PT[(Math.random() * 72) | 0];

        if (Math.random() < 0.35) {
          mt(
            SM[(Math.random() * 3) | 0],
            x + p[0] * p[2] * r,
            0.08,
            Z + p[1] * p[2] * r,
            rnd(-0.2, 0.2),
            0.12,
            rnd(-0.2, 0.2),
            rnd(1, 1.7),
            0.14,
            0.42,
            FROSTMIST,
            0.7,
            0.28 * f,
            0,
            0.4,
            0,
            SOFT,
            0.1,
            rnd(-0.5, 0.5),
          );
        } else {
          gl(
            T.snow,
            x + p[0] * p[2] * r,
            rnd(0.2, 1.2),
            Z + p[1] * p[2] * r,
            0,
            -0.25,
            0,
            rnd(0.6, 1.2),
            0.035,
            0.02,
            EL.hielo.hot,
            1.2,
            0.9,
            0,
            0.2,
            0,
            FLICK,
            0.5,
            2,
          );
        }
      }
    } else if (k === 'storm') {
      z.a2 -= dt;

      if (z.a2 <= 0) {
        z.a2 = rnd(0.07, 0.2) / Math.min(1.5, r * 0.5);
        const p = PT[(Math.random() * 72) | 0];
        const p2 = PT[(Math.random() * 72) | 0];
        const q = r * 0.9;

        if (Math.random() < 0.5) {
          bolt(
            x + p[0] * p[2] * q,
            0.06,
            Z + p[1] * p[2] * q,
            x + p2[0] * p2[2] * q,
            0.06 + rnd(0.5),
            Z + p2[1] * p2[2] * q,
            0.055,
            rnd(0.09, 0.17),
            c,
            1,
            0,
            0.15,
          );
        } else {
          const h = rnd(0.9, 1.7);
          bolt(
            x + p[0] * p[2] * q + rnd(-0.3, 0.3),
            h,
            Z + p[1] * p[2] * q,
            x + p[0] * p[2] * q,
            0.03,
            Z + p[1] * p[2] * q,
            0.05,
            0.12,
            c,
            1,
            0,
            0.17,
          );
        }

        sparks(
          3,
          x + p[0] * p[2] * q,
          0.08,
          Z + p[1] * p[2] * q,
          0,
          0.8,
          0,
          0.8,
          2,
          5,
          c,
          3.5,
          0.3,
          0.014,
        );
      }
    } else if (k === 'roots') {
      n = Math.min(20, 7 + area * 1.4) | 0;

      for (let i = 0; i < n; i++) {
        const p = PT[(i * 11 + ((z.seed * 72) | 0)) % 72];
        const o = clamp((z.t - i * 0.018) / 0.2);
        const b = 1 + 2.2 * (o - 1) ** 3 + 1.2 * (o - 1) ** 2;
        const h = (0.75 + 0.75 * p[3]) * b * f;
        const q = r * (0.2 + 0.72 * p[2]);

        if (h < 0.02) {
          continue;
        }

        M.compose(
          S.set(x + p[0] * q, -0.05, Z + p[1] * q),
          Q.setFromEuler(
            E.set(Math.sin(T0 * 1.7 + i) * 0.06, Math.atan2(p[1], -p[0]) + p[4] * 0.9, 0),
          ),
          W.set(h * 1.15, h, h * 1.15),
        );
        putSolid(root, M, c, 0.35 + 0.15 * Math.sin(T0 * 3 + i));
      }

      while (z.acc > 0.3 / r) {
        z.acc -= 0.3 / r;
        const p = PT[(Math.random() * 72) | 0];
        mt(
          T.leaf,
          x + p[0] * p[2] * r,
          rnd(0.2, 0.8),
          Z + p[1] * p[2] * r,
          rnd(-0.3, 0.3),
          rnd(0.2, 0.8),
          rnd(-0.3, 0.3),
          1.1,
          0.05,
          0.03,
          MOSS,
          rnd(1, 2.4),
          1,
          0.9,
          1,
          0,
          0,
          1.5,
          4,
        );
      }
    } else if (k === 'caltrops') {
      n = Math.min(26, 9 + area * 2) | 0;

      for (let i = 0; i < n; i++) {
        const p = PT[(i * 5 + ((z.seed * 72) | 0)) % 72];
        const o = clamp((z.t - i * 0.008) / 0.3);
        const q = r * 0.88 * p[2] * (0.2 + 0.8 * o);
        const s = (0.19 + 0.08 * p[3]) * f;
        M.compose(
          S.set(x + p[0] * q, 0.05 + s * 0.33 + Math.sin(o * Math.PI) * 0.7, Z + p[1] * q),
          Q.setFromEuler(E.set((1 - o) * 7, p[4] * 6, 0)),
          W.set(s, s, s),
        );
        putSolid(caltrop, M, c, 0.9);
      }
    } else if (k === 'sanctuary') {
      n = 8;

      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.39;
        const o = clamp((z.t - i * 0.03) / 0.22);
        const b = 1 + 2.4 * (o - 1) ** 3 + 1.4 * (o - 1) ** 2;
        const h = (i % 2 ? 0.62 : 0.95) * f;
        M.compose(
          S.set(x + Math.cos(a) * r * 0.94, -h * (1 - b), Z + Math.sin(a) * r * 0.94),
          Q.setFromEuler(E.set(0, -a + Math.PI / 2, ((i % 3) - 1) * 0.07)),
          W.set(h * 0.75, h, h * 0.75),
        );
        putSolid(slab, M, c, 0.9 + 0.4 * Math.sin(T0 * 2.2 + i), 0.9, 1.02, 0.8);
      }

      while (z.acc > 0.16 / r) {
        z.acc -= 0.16 / r;
        const p = PT[(Math.random() * 72) | 0];
        gl(
          Math.random() < 0.4 ? T.plus : T.mote,
          x + p[0] * p[2] * r * 0.85,
          0.1,
          Z + p[1] * p[2] * r * 0.85,
          0,
          rnd(0.4, 1),
          0,
          rnd(0.8, 1.4),
          0.06,
          0.03,
          EL.tierra.hot,
          1.3,
          1,
          0,
          0,
          0,
          0,
          0.3,
        );
      }
    } else if (k === 'blackhole') {
      const h = 0.95;
      const R = Math.min(0.95, r * 0.3) * gr * f * (1 + 0.04 * Math.sin(T0 * 13));
      bill(3, x, h, Z, R / 0.46, R / 0.46, c, 0, z.seed, 1);
      const wx = R * 3;
      bcard(
        Gb,
        7,
        x,
        h,
        Z,
        wx,
        0,
        wx * 0.12,
        -wx * 0.12,
        wx * 0.22,
        wx,
        c,
        0,
        z.seed + 0.3,
        0.9 * f * gr,
        1,
        wx,
        0,
        0,
      );

      while (z.acc > 0.035) {
        z.acc -= 0.035;
        const a = rnd(TAU);
        const q = r * rnd(0.7, 1.05);
        const vx = -Math.cos(a) * r * 1.5 - Math.sin(a) * 2.2;
        const vz = -Math.sin(a) * r * 1.5 + Math.cos(a) * 2.2;

        if (Math.random() < 0.4) {
          mt(
            SM[(Math.random() * 3) | 0],
            x + Math.cos(a) * q,
            rnd(0.1, 0.5),
            Z + Math.sin(a) * q,
            vx,
            0.7,
            vz,
            0.55,
            0.22,
            0.08,
            VOID,
            1,
            0.8 * f,
            0,
            0.2,
            0,
            SOFT,
            0,
            2,
            VOIDM,
          );
        } else if (Math.random() < 0.25) {
          mt(
            T.chip,
            x + Math.cos(a) * q,
            0.1,
            Z + Math.sin(a) * q,
            vx,
            1.2,
            vz,
            0.6,
            0.045,
            0.015,
            ROCK,
            1.2,
            1,
            -1,
            0,
            0,
            0,
            0,
            9,
          );
        } else {
          gl(
            T.spark,
            x + Math.cos(a) * q,
            rnd(0.1, 0.9),
            Z + Math.sin(a) * q,
            vx,
            0.4,
            vz,
            0.5,
            0.018,
            0.006,
            VOID,
            2.4,
            1,
            0,
            0,
            0.06,
            0,
          );
        }
      }
    } else if (k === 'dome') {
      const R = r * gr;
      bcard(Sb, 0, x, 0, Z, R, R * 0.92, R, 0, 0, 0, c, 0, z.seed, f, z.hit, 0, 0, 0);

      while (z.acc > 0.09) {
        z.acc -= 0.09;
        const p = PT[(Math.random() * 72) | 0];
        gl(
          T.mote,
          x + p[0] * r * 0.95,
          0.05,
          Z + p[1] * r * 0.95,
          0,
          rnd(0.5, 1.2),
          0,
          1.1,
          0.055,
          0.02,
          c,
          1.6,
          1,
          0,
          0,
          0,
          FLICK,
          0.3,
        );
      }
    } else if (k === 'rod') {
      const hh = 2.05 * clamp(z.t / 0.1) * (0.3 + 0.7 * f);
      const top = hh + 0.1;
      const bt = Math.abs(Math.sin(T0 * 9));
      M.compose(
        S.set(x, hh * 0.5 - 0.08, Z),
        Q.setFromEuler(E.set(Math.PI / 2 + 0.06, 0, 0.05)),
        W.set(2.5, 2.5, 2.5),
      );
      putSolid(arrows, M, c, 2.2 + bt * 2);

      for (let i = 0; i < 3; i++) {
        const a = z.rot + (i / 3) * TAU;
        const q = 0.34;
        const h = 0.5 * f;
        M.compose(
          S.set(x + Math.cos(a) * q, -0.04, Z + Math.sin(a) * q),
          Q.setFromEuler(E.set(-Math.sin(a) * 0.3, -a, Math.cos(a) * 0.3)),
          W.set(h * 0.6, h, h * 0.6),
        );
        putSolid(slab, M, c, 0.5);
      }

      for (let i = 0; i < 2; i++) {
        const R1 = (0.42 - i * 0.14) * f;
        const y1 = top - 0.35 - i * 0.55;
        bcard(Vb, 5, x, y1, Z, R1, 0, 0, 0, 0, R1, c, 1, 0, 0.9, 2, T0 * (i ? -5 : 4), 0.05, 0);
      }

      bill(5, x, top + 0.12, Z, 0.2 + 0.05 * bt, 0.2 + 0.05 * bt, c, 1, 0, f, 2, T0 * 6, 0.07);
      z.a2 -= dt;

      if (z.a2 <= 0) {
        z.a2 = rnd(0.09, 0.2);
        const a = rnd(TAU);
        const q = r * rnd(0.55, 0.98);
        bolt(
          x,
          top,
          Z,
          x + Math.cos(a) * q,
          0.04,
          Z + Math.sin(a) * q,
          0.055,
          rnd(0.1, 0.18),
          c,
          2,
          0,
          0.13,
        );
        sparks(
          4,
          x + Math.cos(a) * q,
          0.06,
          Z + Math.sin(a) * q,
          0,
          0.8,
          0,
          0.8,
          2,
          6,
          c,
          3.4,
          0.3,
          0.014,
        );

        if (Math.random() < 0.3) {
          pulse(x, top, Z, c, 9, 0.12);
        }
      }
    } else if (k === 'steam') {
      while (z.acc > 0.05 / r) {
        z.acc -= 0.05 / r;
        const p = PT[(Math.random() * 72) | 0];
        mt(
          SM[(Math.random() * 3) | 0],
          x + p[0] * p[2] * r * 0.8,
          0.1,
          Z + p[1] * p[2] * r * 0.8,
          rnd(-0.3, 0.3),
          rnd(0.4, 1.2),
          rnd(-0.3, 0.3),
          rnd(1, 1.7),
          0.22,
          0.75,
          STEAM,
          0.75,
          0.3 * f,
          -0.1,
          0.5,
          0,
          SOFT,
          0.4,
          rnd(-0.6, 0.6),
        );
      }
    } else if (k === 'curse') {
      while (z.acc > 0.07 / r) {
        z.acc -= 0.07 / r;
        const p = PT[(Math.random() * 72) | 0];

        if (Math.random() < 0.6) {
          mt(
            SM[(Math.random() * 3) | 0],
            x + p[0] * r * 0.85,
            0.1,
            Z + p[1] * r * 0.85,
            -p[0] * 0.4,
            rnd(0.4, 1),
            -p[1] * 0.4,
            rnd(0.7, 1.2),
            0.14,
            0.34,
            VOID,
            1,
            0.8 * f,
            0,
            0.5,
            0,
            SOFT,
            0.4,
            1,
            VOIDM,
          );
        } else {
          gl(
            T.rune + ((Math.random() * 3) | 0),
            x + p[0] * p[2] * r * 0.7,
            0.1,
            Z + p[1] * p[2] * r * 0.7,
            0,
            rnd(0.4, 0.9),
            0,
            1,
            0.09,
            0.07,
            VOID,
            1.8,
            1,
            0,
            0,
            0,
            0,
          );
        }
      }
    }
  }

  /* ───── novas, rayos del cielo, conos, picos ───── */
  function nova(pos, { element = 'fuego', r = 4, dur = 0.5 } = {}) {
    const e = el(element);
    const { x, z } = at(pos);
    const n = Math.round(r * 5);
    nova0(x, z, e, r, dur, 1.1);
    volumes.spawn('ring', x, 0, z, { size: r * 2.3, ...CLOUD[e.i], alpha: 0.8 });

    const ringp = (k, f) => {
      for (let i = cnt(k); i--;) {
        const a = ((i + rnd()) / k) * TAU;
        f(Math.cos(a), Math.sin(a), a);
      }
    };

    const v = (r / dur) * 0.8;

    if (e.i === 0) {
      ringp(n * 1.3, (c, s) =>
        mt(
          SM[(Math.random() * 3) | 0],
          x + c * 0.3,
          0.2,
          z + s * 0.3,
          c * v,
          rnd(0.4, 1.4),
          s * v,
          dur * rnd(0.8, 1.3),
          0.2,
          0.46,
          e.c,
          1,
          1,
          0,
          1.6,
          0,
          SOFT,
          0,
          2,
          FIREM,
        ),
      );
      embers(n, x, 0.2, z, r * 0.7, e.hot, 1.6);
      putDecal(D.scorch, x, z, r * 1.2, r * 1.2, rnd(TAU), 9, 0.1, e.c, 1.4, 0.5, 0.3);
    } else if (e.i === 1) {
      for (let ring = 1; ring <= 2; ring++) {
        const q = r * (ring === 1 ? 0.5 : 0.88);
        const k = Math.round(q * 5);

        for (let i = 0; i < k; i++) {
          const a = ((i + rnd(-0.3, 0.3)) / k) * TAU;
          const h = rnd(0.35, 0.8) * (ring === 1 ? 0.75 : 1);
          prop(
            true,
            x + Math.cos(a) * q,
            z + Math.sin(a) * q,
            h,
            h,
            h,
            Math.sin(a) * 0.6,
            0,
            -Math.cos(a) * 0.6,
            dur * (ring === 1 ? 0.22 : 0.6),
            rnd(0.7, 1),
            e.c,
            0.8,
          );
        }
      }

      ringp(n, (c, s) =>
        mt(
          SM[(Math.random() * 3) | 0],
          x,
          0.12,
          z,
          c * v,
          0.2,
          s * v,
          dur * 1.8,
          0.2,
          0.6,
          FROSTMIST,
          0.8,
          0.4,
          0,
          1.4,
          0,
          SOFT,
        ),
      );
      shards(n, x, 0.4, z, r * 1.6, 3, 0.05);
      tFlat(2, x, z, r, e.c, 0.8, 2.2, 1);
    } else if (e.i === 2) {
      ringp(9, (c, s, a) => {
        const L = r * rnd(0.7, 1);
        bolt(
          x + c * 0.3,
          0.5,
          z + s * 0.3,
          x + c * L,
          0.06,
          z + s * L,
          0.075,
          rnd(0.14, 0.26),
          e.c,
          2,
          rnd(0.06),
          0.13,
        );
      });
      ringp(n, (c, s) =>
        gl(
          T.spark,
          x + c,
          0.2,
          z + s,
          c * v,
          rnd(1, 4),
          s * v,
          0.35,
          0.016,
          0.006,
          e.c,
          3.4,
          1,
          8,
          1,
          0.03,
          BOUNCE,
        ),
      );
    } else if (e.i === 3) {
      const k = Math.round(r * 4);

      for (let i = 0; i < k; i++) {
        const a = ((i + rnd(-0.3, 0.3)) / k) * TAU;
        const q = r * rnd(0.72, 0.9);
        const h = rnd(0.4, 0.8);
        prop(
          false,
          x + Math.cos(a) * q,
          z + Math.sin(a) * q,
          rnd(0.35, 0.6),
          h,
          rnd(0.3, 0.5),
          Math.sin(a) * 0.5,
          -a,
          -Math.cos(a) * 0.5,
          dur * 0.55,
          rnd(0.6, 0.85),
          e.c,
          0.25,
        );
      }

      ringp(n, (c, s) =>
        mt(
          SM[(Math.random() * 3) | 0],
          x,
          0.15,
          z,
          c * v,
          0.5,
          s * v,
          dur * 2,
          0.25,
          0.8,
          ROCK,
          1,
          0.55,
          0,
          1.6,
          0,
          SOFT,
        ),
      );
      rocks(9, x, 0, z, r * 1.5, 5, 0.14);
      putDecal(D.crackR, x, z, r * 1.5, r * 1.5, rnd(TAU), 8, 0, e.c, 0.9, 0.7, 0.15);
      leaves(8, x, 0.3, z, r, 3);
    } else if (e.i === 4) {
      ringp(n * 1.3, (c, s) =>
        mt(
          SM[(Math.random() * 3) | 0],
          x + c * 0.3,
          0.25,
          z + s * 0.3,
          c * v,
          rnd(0.2, 0.8),
          s * v,
          dur * rnd(1, 1.6),
          0.24,
          0.6,
          VOID,
          1,
          0.95,
          0,
          1.6,
          0,
          SOFT,
          0.4,
          1,
          VOIDM,
        ),
      );
      tBill(3, x, 0.9, z, 1, 1, VOID, 1, dur * 0.7, 0, 0, 0, 0.4);
    } else {
      tFlat(8, x, z, r * 0.62, e.c, 0.9, dur * 1.6, 1);
      motes(n, x, 0.1, z, r * 0.8, e.c, 1.6, 0.9);
      ringp(8, (c, s) =>
        tDir(9, x + c * 0.3, 0.5, z + s * 0.3, c, 0, s, r * 0.7, 0.13, e.c, 0.8, dur * 0.6),
      );
    }

    pulse(x, 0.8, z, e.c, e.i === 4 ? 8 : 15 + r * 2, dur);
  }

  function strike(pos, { element = 'rayo', scale = 1 } = {}) {
    const e = el(element);
    const { x, z } = at(pos);
    const s = scale;

    if (e.i === 2) {
      const tx = x - 2.4;
      const tz = z - 1.2;
      bolt(tx, 13, tz, x, 0, z, 0.29 * s, 0.24, e.c, 3, 0, 0.08);
      bolt(tx + 0.4, 13, tz, x, 0, z, 0.17 * s, 0.28, e.c, 3, 0.04, 0.12);

      for (let i = 0; i < 6; i++) {
        const a = ((i + rnd()) / 6) * TAU;
        const l = rnd(0.9, 1.7) * s;
        bolt(
          x,
          0.08,
          z,
          x + Math.cos(a) * l,
          0.04,
          z + Math.sin(a) * l,
          0.06,
          rnd(0.14, 0.3),
          e.c,
          1,
          0.03,
          0.17,
        );
      }

      nova0(x, z, e, 1.9 * s, 0.3, 1);
      sparks(26 * s, x, 0.1, z, 0, 0.9, 0, 1, 3, 11, e.c, 4.2, 0.5, 0.019);
      rocks(5 * s, x, 0, z, 3.4, 4.5, 0.1, e.c, 0.4);
      putDecal(D.crackR, x, z, 1.9 * s, 1.9 * s, rnd(TAU), 8, 0, e.c, 2.6, 0.4, 0.05);
      putDecal(D.scorch, x, z, 1.6 * s, 1.6 * s, rnd(TAU), 9, 0, e.c, 0.4, 0.4, 0);
      smoke(3, x, 0.2, z, 0.8, 0.8, 0.2, 0.6, 0.9, BLACKSMOKE, 1, 0.5);
    } else if (e.i === 5) {
      tStand(2, x, 0, z, 0.95 * s, 9, e.c, 0.95, 0.55, 0.75).narrow = 1;
      tFlat(8, x, z, 1.7 * s, e.c, 1.1, 0.8, 1);
      nova0(x, z, e, 2.4 * s, 0.45, 0.9);
      motes(16 * s, x, 0.1, z, 1.2 * s, e.c, 2.2, 1);

      for (let i = cnt(8); i--;) {
        const a = rnd(TAU);
        gl(
          T.rune + (i % 3),
          x + Math.cos(a) * 0.9 * s,
          0.2,
          z + Math.sin(a) * 0.9 * s,
          0,
          rnd(1, 2),
          0,
          0.9,
          0.1,
          0.06,
          e.c,
          1.7,
          1,
          0,
          0.8,
          0,
          0,
        );
      }
    } else if (e.i === 0) {
      tStand(13, x, 0, z, 0.95 * s, 4.4 * s, e.c, 1, 0.55, 0);
      boom(x, 0.1, z, 1.1 * s);
    } else if (e.i === 1) {
      for (let i = 0; i < 3; i++) {
        const h = (i ? 1.1 : 2) * s;
        const a = i * 2.1;
        prop(
          true,
          x + (i ? Math.cos(a) * 0.4 : 0),
          z + (i ? Math.sin(a) * 0.4 : 0),
          h * 0.85,
          h,
          h * 0.85,
          i ? Math.sin(a) * 0.5 : 0.05,
          rnd(6),
          i ? -Math.cos(a) * 0.5 : 0,
          0,
          0.95,
          e.c,
          1,
        );
      }

      nova(O, { element: 'hielo', r: 1.8 * s, dur: 0.35 });
    } else if (e.i === 3) {
      nova(O, { element: 'tierra', r: 2 * s, dur: 0.35 });
      prop(slab, x, z, 1.5 * s, 1.9 * s, 1.5 * s, 0.1, rnd(6), 0.08, 0, 1, e.c, 0.8);
    } else {
      tStand(10, x, 0, z, 1.1 * s, 4.4 * s, VOID, 1, 0.6);
      nova0(x, z, e, 2.2 * s, 0.4);
      dark(9, x, 0.3, z, 0.4, 2.6, 1, 0.4, 0.7);
    }

    pulse(x, 1.2, z, e.c, e.i === 4 ? 9 : 34 * s, 0.22);
  }

  function lightning(a, b, { element = 'rayo', width = 1, dur = 0.22 } = {}) {
    const e = el(element);
    width *= 0.15;
    bolt(a.x, a.y, a.z, b.x, b.y, b.z, width, dur, e.c, 2, 0, 0.1);
    bolt(a.x, a.y, a.z, b.x, b.y, b.z, width * 0.55, dur * 0.75, e.c, 1, 0.02, 0.17);
    flash(T.star, b.x, b.y, b.z, 0.42, 0.16, e.hot, 1.2, 0.1);
    sparks(7, b.x, b.y, b.z, 0, 0.3, 0, 1, 2, 8, e.c, 3.6, 0.3, 0.015);
    pulse(b.x, b.y, b.z, e.c, 13, 0.12);
  }

  function spikes(pos, dir, { element = 'hielo', len = 6 } = {}) {
    const e = el(element);
    const { x, z } = at(pos);
    const l = Math.hypot(dir.x, dir.z) || 1;
    const dx = dir.x / l;
    const dz = dir.z / l;
    const px = dz;
    const pz = -dx;
    const yaw = Math.atan2(dx, dz);
    const n = Math.round(len / 0.42);
    const sp = 0.022;
    const ang = Math.atan2(-dz, dx);

    for (let i = 0; i < n; i++) {
      const k = i / n;
      const q = 0.5 + i * 0.42;
      const w = 0.35 + 0.55 * k;
      const d = i * sp;
      const cx = x + dx * q;
      const cz = z + dz * q;
      const big = i === n - 1;

      if (e.i === 1 || e.i === 4) {
        const vo = e.i === 4;

        for (let j = 0; j < 3; j++) {
          const o = (j - 1) * w * rnd(0.5, 0.9);
          const h =
            (j === 1 ? rnd(0.95, 1.45) : rnd(0.45, 0.85)) * (0.75 + 0.4 * k) * (big ? 1.35 : 1);
          const p = prop(
            true,
            cx + px * o,
            cz + pz * o,
            h * 0.85,
            h,
            h * 0.85,
            rnd(0.2, 0.42),
            yaw + rnd(-0.25, 0.25),
            (j - 1) * -0.35,
            d + rnd(0.03),
            rnd(0.75, 1),
            e.c,
            vo ? 0.32 : 0.75,
          );

          if (vo) {
            p.tn = -1;
          }
        }
      } else if (e.i === 3) {
        for (let j = 0; j < 3; j++) {
          const o = (j - 1) * w * rnd(0.55, 0.95);
          const h = (j === 1 ? rnd(1, 1.45) : rnd(0.55, 0.9)) * (0.8 + 0.35 * k);
          prop(
            j === 1 ? slab : i & 1 ? root : false,
            cx + px * o,
            cz + pz * o,
            h * (j === 1 ? 0.62 : 0.8),
            h,
            h * (j === 1 ? 0.8 : 0.8),
            rnd(0.3, 0.55),
            yaw + (j === 1 ? rnd(-0.2, 0.2) : rnd(6)),
            (j - 1) * -0.3,
            d + rnd(0.03),
            rnd(0.75, 1),
            e.c,
            0.5,
          );
        }
      }

      later(d, () => {
        if (e.i === 0) {
          if (i % 2 === 0) {
            tStand(
              13,
              cx + px * rnd(-0.2, 0.2),
              0,
              cz + pz * rnd(-0.2, 0.2),
              0.42,
              rnd(1.3, 2),
              e.c,
              1,
              0.5,
            );
          }

          flames(2, cx, 0.1, cz, 0.2, 0.8, 1.6, 0.24, 0.45);
          embers(3, cx, 0.1, cz, 0.3);
        } else if (e.i === 1) {
          puff(1.4, cx, 0.1, cz, 0.2, 0.9, 0.3, 0.16, 0.5, 0.7, FROSTMIST, 0.8, 0.4);
          shards(3, cx, 0.3, cz, 2.4, 3.4, 0.045);
        } else if (e.i === 2) {
          bolt(
            cx + rnd(-0.5, 0.5),
            rnd(1.6, 2.6),
            cz + rnd(-0.5, 0.5),
            cx,
            0.02,
            cz,
            0.09,
            0.17,
            e.c,
            2,
            0,
            0.14,
          );
          sparks(4, cx, 0.06, cz, dx * 0.4, 0.9, dz * 0.4, 0.7, 2, 6, e.c, 3.6, 0.35, 0.016);
        } else if (e.i === 3) {
          smoke(1.5, cx, 0.12, cz, 1.1, 0.5, 0.18, 0.55, 0.8, ROCK, 1, 0.5, dx, dz);
          rocks(1.6, cx, 0, cz, 2.2, 4.4, 0.1);
        } else if (e.i === 4) {
          dark(1.8, cx, 0.15, cz, 0.2, 0.9, 0.7, 0.24, 0.6);
        } else {
          const o = tStand(2, cx, 0, cz, 0.2, rnd(1.7, 2.4), e.c, 0.95, 0.38, 0.9);
          o.narrow = 1;
          motes(2, cx, 0.1, cz, 0.3, e.c, 1.4, 0.7);
        }

        if (big || i % 4 === 0) {
          pulse(cx, 0.7, cz, e.c, e.i === 4 ? 6 : e.i === 3 ? 4 : 13, 0.2);
        }
      });
    }

    const mx = x + dx * (len * 0.5 + 0.3);
    const mz = z + dz * (len * 0.5 + 0.3);

    if (e.i !== 5) {
      putDecal(
        D.crackL,
        mx,
        mz,
        len * 1.05,
        Math.min(1.7, len * 0.32),
        ang,
        8,
        0,
        e.c,
        e.i === 0 ? 3.4 : e.i === 3 ? 0.8 : 1.7,
        e.i === 0 ? 1.4 : 0.6,
        0.3,
      );
    }
  }

  function cone(pos, dir, { element = 'fuego', len = 4 } = {}) {
    const e = el(element);
    const { x, y, z } = at(pos);
    const l = Math.hypot(dir.x, dir.z) || 1;
    const dx = dir.x / l;
    const dz = dir.z / l;
    const a0 = Math.atan2(dz, dx);
    const Y = y > 0.3 ? y : 1.1;
    const v = len * 3.4;

    const shoot = (n, f) => {
      for (let i = cnt(n); i--;) {
        const a = a0 + rnd(-0.42, 0.42);
        const k = rnd(0.45, 1);
        f(Math.cos(a), Math.sin(a), k);
      }
    };

    if (e.i === 5) {
      for (let i = 0; i < 7; i++) {
        const a = a0 + (i - 3) * 0.135;
        tDir(
          9,
          x,
          Y,
          z,
          Math.cos(a),
          -0.05,
          Math.sin(a),
          len * (1 - Math.abs(i - 3) * 0.06),
          0.16,
          e.c,
          0.75,
          0.3,
        );
      }
    } else {
      tFlat(22, x, z, len, e.c, e.i === 4 ? 0.28 : 0.32, 0.34, 1, 0.07, 0, -a0);
    }

    if (e.i === 0) {
      for (let w = 0; w < 4; w++) {
        later(w * 0.035, () =>
          shoot(8, (c, s, k) =>
            mt(
              SM[(Math.random() * 3) | 0],
              x + c * 0.3,
              Y,
              z + s * 0.3,
              c * v * k,
              rnd(-1.2, 0.5),
              s * v * k,
              rnd(0.3, 0.5),
              0.12,
              0.48,
              e.c,
              1,
              1,
              -1,
              2.4,
              0,
              SOFT,
              0,
              3,
              FIREM,
            ),
          ),
        );
      }

      shoot(14, (c, s, k) =>
        gl(
          T.ember,
          x,
          Y,
          z,
          c * v * k,
          rnd(-0.5, 1.5),
          s * v * k,
          rnd(0.4, 0.9),
          0.03,
          0.01,
          e.hot,
          3,
          1,
          1,
          2,
          0.02,
          FLICK | COOL,
        ),
      );
    } else if (e.i === 1) {
      shoot(34, (c, s, k) =>
        mt(
          T.crystal,
          x + c * 0.3,
          Y + rnd(-0.2, 0.2),
          z + s * 0.3,
          c * v * k * 1.3,
          rnd(-1, 1),
          s * v * k * 1.3,
          rnd(0.25, 0.4),
          rnd(0.06, 0.11),
          0.03,
          e.hot,
          rnd(0.5, 1),
          1,
          2,
          1.2,
          0.012,
          0,
        ),
      );
      shoot(16, (c, s, k) =>
        mt(
          SM[(Math.random() * 3) | 0],
          x,
          Y,
          z,
          c * v * k,
          rnd(-1, 0.2),
          s * v * k,
          rnd(0.45, 0.75),
          0.14,
          0.6,
          FROSTMIST,
          0.85,
          0.4,
          0,
          2.4,
          0,
          SOFT,
          0,
          1,
        ),
      );
    } else if (e.i === 2) {
      for (let i = 0; i < 6; i++) {
        const a = a0 + (i - 2.5) * 0.15;
        const L = len * rnd(0.75, 1);
        bolt(
          x,
          Y,
          z,
          x + Math.cos(a) * L,
          rnd(0.1, 0.9),
          z + Math.sin(a) * L,
          0.075,
          rnd(0.14, 0.26),
          e.c,
          2,
          rnd(0.05),
          0.11,
        );
      }
    } else if (e.i === 3) {
      shoot(12, (c, s, k) =>
        debris(
          false,
          x + c * 0.4,
          0.3,
          z + s * 0.4,
          c * v * k * 0.7,
          rnd(1.4, 4),
          s * v * k * 0.7,
          rnd(0.08, 0.2),
          e.c,
          0.15,
        ),
      );
      shoot(12, (c, s, k) =>
        mt(
          SM[(Math.random() * 3) | 0],
          x,
          0.3,
          z,
          c * v * k,
          rnd(0.1, 0.8),
          s * v * k,
          rnd(0.7, 1),
          0.2,
          0.75,
          ROCK,
          1,
          0.5,
          0,
          2.4,
          0,
          SOFT,
        ),
      );
    } else if (e.i === 4) {
      shoot(26, (c, s, k) =>
        mt(
          SM[(Math.random() * 3) | 0],
          x + c * 0.3,
          Y - 0.2,
          z + s * 0.3,
          c * v * k,
          rnd(-1, 0.3),
          s * v * k,
          rnd(0.45, 0.7),
          0.16,
          0.55,
          VOID,
          1,
          0.95,
          0,
          2.3,
          0,
          SOFT,
          0,
          2,
          VOIDM,
        ),
      );
      shoot(10, (c, s, k) =>
        gl(
          T.wisp,
          x,
          Y,
          z,
          c * v * k,
          0,
          s * v * k,
          0.4,
          0.1,
          0.16,
          VOID,
          1.3,
          0.8,
          0,
          1.5,
          0.01,
          0,
        ),
      );
    }

    pulse(x + dx * len * 0.4, 1, z + dz * len * 0.4, e.c, e.i === 4 ? 6 : 18, 0.25);
  }

  /* ───── meteorito ───── */
  const mets = Array.from({ length: 6 }, () => ({
    on: false,
    x: 0,
    z: 0,
    t: 0,
    d: 1,
    s: 1,
    seed: 0,
    acc: 0,
  }));

  function meteor(pos, { delay = 0.9, scale = 1 } = {}) {
    const m = mets.find((m) => !m.on) || mets[0];
    at(pos);
    m.on = true;
    m.x = O.x;
    m.z = O.z;
    m.t = 0;
    m.d = Math.max(delay, 0.05);
    m.s = scale;
    m.seed = Math.random();
    m.acc = 0;
  }

  function stepMets(dt) {
    for (const m of mets) {
      if (!m.on) {
        continue;
      }

      m.t += dt;
      const k = m.t / m.d;
      const s = m.s;

      if (k >= 1) {
        m.on = false;
        const { x, z } = m;
        boom(x, 0.2, z, 1.75 * s);
        nova0(x, z, EL.fuego, 3.6 * s, 0.45, 1);
        tFlat(0, x, z, 1.7 * s, EL.fuego.c, 1, 2.6, 1);
        putDecal(D.crackR, x, z, 4 * s, 4 * s, rnd(TAU), 10, 0, EL.fuego.c, 3.2, 1.2, 0.08);

        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + rnd(-0.2, 0.2);
          const q = 1.45 * s;
          const h = rnd(0.5, 0.95) * s;
          prop(
            false,
            x + Math.cos(a) * q,
            z + Math.sin(a) * q,
            h * 0.8,
            h,
            h * 0.6,
            Math.sin(a) * 0.7,
            -a,
            -Math.cos(a) * 0.7,
            0,
            1.6,
            EL.fuego.c,
            1.6,
          );
        }

        rocks(12, x, 0.2, z, 6, 7, 0.2, EL.fuego.c, 1.4);
        pulse(x, 1.4, z, EL.fuego.c, 60, 0.45);
        continue;
      }

      flat(21, m.x, m.z, 2.1 * s, 0, EL.fuego.c, k, m.seed, 0.9);
      const f = clamp((m.t - Math.max(0, m.d - 0.62)) / Math.min(0.62, m.d));

      if (f <= 0) {
        continue;
      }

      const h = 1 - f;
      const x = m.x - 5.5 * h;
      const y = 0.3 + 14 * h;
      const z = m.z + 1.5 * h;
      const R = 1.05 * s;
      M.compose(S.set(x, y, z), Q.setFromEuler(E.set(m.t * 5, m.t * 3, 0)), W.set(R, R, R));
      putSolid(stone, M, EL.fuego.c, 2.4, 0.5, 0.4, 0.35);
      const tx = -0.36;
      const ty = 0.92;
      const tz = 0.1;

      for (let i = 0; i < 3; i++) {
        const L = (2.7 - i * 0.5) * s;
        const w = (0.95 - i * 0.2) * s;
        V.set(tx, ty, tz).cross(camF).normalize().multiplyScalar(w);
        bcard(
          Vb,
          0,
          x + tx * L * 0.36,
          y + ty * L * 0.36,
          z + tz * L * 0.36,
          V.x,
          V.y,
          V.z,
          tx * L * 0.5,
          ty * L * 0.5,
          tz * L * 0.5,
          EL.fuego.c,
          0,
          m.seed + i * 0.3,
          1,
          0,
          1.2,
          0,
          0,
        );
      }

      m.acc += dt * 70 * K.qual;

      while (m.acc > 1) {
        m.acc--;
        const u = rnd(1.4);

        if (Math.random() < 0.4) {
          mt(
            SM[(Math.random() * 3) | 0],
            x + tx * u,
            y + ty * u,
            z + tz * u,
            rnd(-0.4, 0.4),
            0.4,
            rnd(-0.4, 0.4),
            rnd(0.5, 0.9),
            0.25 * s,
            0.6 * s,
            BLACKSMOKE,
            1,
            0.6,
            0,
            1,
            0,
            SOFT,
            0,
            1,
          );
        } else {
          gl(
            T.ember,
            x + rnd(-0.4, 0.4),
            y + u,
            z + rnd(-0.4, 0.4),
            rnd(-1, 1),
            rnd(0, 2),
            rnd(-1, 1),
            rnd(0.4, 0.9),
            0.036,
            0.01,
            EL.fuego.hot,
            3,
            1,
            2,
            1,
            0.02,
            FLICK | COOL,
          );
        }
      }
    }
  }

  /* ───── haz canalizado ───── */
  const beams = Array.from({ length: 6 }, () => ({
    on: false,
    gen: 0,
    a: new THREE.Vector3(),
    b: new THREE.Vector3(),
    e: EL.luz,
    w: 0.3,
    t: 0,
    out: -1,
    seed: 0,
    acc: 0,
    z: 0,
    set: false,
  }));

  function beam({ element = 'luz', width = 0.5 } = {}) {
    const b = beams.find((b) => !b.on) || beams[0];
    const g = ++b.gen;
    b.on = true;
    b.e = el(element);
    b.w = width;
    b.t = 0;
    b.out = -1;
    b.seed = Math.random();
    b.acc = b.z = 0;
    b.set = false;
    return {
      set(from, to) {
        if (b.gen === g) {
          b.a.copy(from);
          b.b.copy(to);
          b.set = true;
        }
      },
      end() {
        if (b.gen === g && b.out < 0) {
          b.out = 0;
        }
      },
    };
  }

  function stepBeams(dt) {
    for (const b of beams) {
      if (!b.on) {
        continue;
      }

      b.t += dt;
      let f = clamp(b.t / 0.08);

      if (b.out >= 0) {
        b.out += dt;
        f = 1 - b.out / 0.16;

        if (f <= 0) {
          b.on = false;
          continue;
        }
      }

      if (!b.set) {
        continue;
      }

      const { a, b: q, e } = b;
      const L = a.distanceTo(q);
      const w = b.w * (1.15 + 0.12 * Math.sin(b.t * 40)) * f;
      const c = e.c;
      along(6, a.x, a.y, a.z, q.x, q.y, q.z, w, c, 0, b.seed, 1, L, e.i);

      if (e.i === 5) {
        for (let i = 0; i < 6; i++) {
          const an = b.t * 1.4 + (i / 6) * TAU;
          const l = (0.75 + 0.2 * Math.sin(b.t * 9 + i * 2)) * f;
          along(
            12,
            q.x,
            q.y,
            q.z,
            q.x + camR.x * Math.cos(an) * l + camU.x * Math.sin(an) * l,
            q.y + camR.y * Math.cos(an) * l + camU.y * Math.sin(an) * l,
            q.z + camR.z * Math.cos(an) * l + camU.z * Math.sin(an) * l,
            0.15,
            PRISM[i],
            0,
            0,
            1,
          );
        }

        bill(5, a.x, a.y, a.z, 0.36, 0.36, c, 1, 0, f, 5, b.t * 2, 0.035);
      }

      flat(18, q.x, q.z, 1.2, 0, c, 0, 0, 0.5 * f);
      flash(T.glow, q.x, q.y, q.z, 0.22, 0.22, e.hot, 0.55 * f, 0.03);
      b.acc += dt * 45 * K.qual;

      while (b.acc > 1) {
        b.acc--;
        const p = PRISM[(Math.random() * 6) | 0];
        gl(
          T.spark,
          q.x,
          q.y,
          q.z,
          rnd(-4, 4),
          rnd(0, 4),
          rnd(-4, 4),
          0.3,
          0.016,
          0.006,
          e.i === 5 ? p : c,
          2.6,
          1,
          6,
          1,
          0.035,
          BOUNCE,
        );
        const u = rnd();

        if (Math.random() < 0.4) {
          if (e.i === 4) {
            dark(
              1,
              a.x + (q.x - a.x) * u,
              a.y + (q.y - a.y) * u,
              a.z + (q.z - a.z) * u,
              0.1,
              0.5,
              0.3,
              0.2,
              0.4,
            );
          } else {
            motes(
              1,
              a.x + (q.x - a.x) * u,
              a.y + (q.y - a.y) * u - 0.3,
              a.z + (q.z - a.z) * u,
              0.15,
              c,
              0.3,
              0.5,
            );
          }
        }
      }

      b.z -= dt;

      if (b.z <= 0) {
        b.z = 0.12;
        pulse(q.x, q.y, q.z, c, 16, 0.16);

        if (e.i === 2) {
          bolt(a.x, a.y, a.z, q.x, q.y, q.z, 0.09, 0.13, c, 2, 0, 0.08);
        }
      }
    }
  }

  /* ───── órbitas ───── */
  const orbs = Array.from({ length: 8 }, () => ({
    on: false,
    gen: 0,
    o: null,
    e: EL.fuego,
    r: 1.6,
    t: 0,
    dur: 1,
    seed: 0,
    rib: [null, null, null],
    rg: [0, 0, 0],
    acc: 0,
  }));

  function orbit(target, { element = 'fuego', r = 1.7, dur = 5 } = {}) {
    const o = orbs.find((o) => !o.on) || orbs[0];
    relOrb(o);
    const g = ++o.gen;
    o.on = true;
    o.o = target;
    o.e = el(element);
    o.r = r;
    o.t = 0;
    o.dur = dur;
    o.seed = rnd(TAU);
    o.acc = 0;

    for (let i = 0; i < 3; i++) {
      o.rib[i] = getRib(true, o.e.i === 4 ? VOID : o.e.c, 0.24, 0.3, o.e.i === 4 ? 0.8 : 0.85);
      o.rg[i] = o.rib[i] ? o.rib[i].gen : -1;
    }

    return {
      end() {
        if (o.gen === g && o.on) {
          o.dur = Math.min(o.dur, o.t + 0.3);
        }
      },
    };
  }

  function relOrb(o) {
    for (let i = 0; i < 3; i++) {
      if (o.rib[i] && o.rib[i].gen === o.rg[i]) {
        o.rib[i].open = false;
      }

      o.rib[i] = null;
    }
  }

  function stepOrbs(dt) {
    for (const o of orbs) {
      if (!o.on) {
        continue;
      }

      o.t += dt;

      if (o.t >= o.dur) {
        o.on = false;
        relOrb(o);
        continue;
      }

      if (o.o.isObject3D) {
        o.o.getWorldPosition(W);
      } else {
        W.copy(o.o);
      }

      const X = W.x;
      const Y0 = o.o.isObject3D ? W.y : 0;
      const Z = W.z;
      const f = clamp(o.t / 0.25) * clamp((o.dur - o.t) / 0.3);
      const R = o.r * (0.4 + 0.6 * f);
      const i0 = o.e.i;
      const c = o.e.c;
      o.acc += dt * 26 * K.qual;
      flat(18, X, Z, o.r * 1.5, 0, c, 0, 0, 0.16 * f);

      for (let i = 0; i < 3; i++) {
        const a = o.seed + o.t * 4.6 + (i / 3) * TAU;
        const x = X + Math.cos(a) * R;
        const z = Z + Math.sin(a) * R;
        const y = Y0 + 0.85 + 0.14 * Math.sin(o.t * 5 + i * 2);
        const rb = o.rib[i];

        if (rb && rb.gen === o.rg[i] && dt > 0) {
          pushRib(rb, x, y, z, x, y + 1, z);
          rb.len += R * 4.6 * dt;
        }

        if (i0 === 0) {
          M.compose(S.set(x, y, z), Q.setFromAxisAngle(UP, -a), W.set(0.95, 0.95, 0.95));
          putSolid(bomb, M, c, 2.4, 0.7, 0.55, 0.4);
          stand(0, x, y - 0.02, z, 0.24 * f, 0.72 * f, c, 0, i * 0.3, 1, 0, 0.8);
          stand(0, x, y - 0.02, z, 0.16 * f, 0.46 * f, c, 0, i * 0.3 + 0.5, 1, 0, 0.8);
        } else if (i0 === 1) {
          M.compose(
            S.set(x, y - 0.2, z),
            Q.setFromEuler(E.set(0, o.t * 4, 0.3)),
            W.set(0.45, 0.5, 0.45),
          );
          putSolid(ice, M, c, 1);
        } else if (i0 === 2) {
          if (Math.random() < dt * 9) {
            bolt(
              x,
              y,
              z,
              x + rnd(-0.7, 0.7),
              rnd(0.1, 1.2),
              z + rnd(-0.7, 0.7),
              0.05,
              0.1,
              c,
              1,
              0,
              0.2,
            );
          }

          flash(T.star, x, y, z, 0.3, 0.2, o.e.hot, 0.9, 0.03);
        } else if (i0 === 3) {
          M.compose(
            S.set(x, y, z),
            Q.setFromEuler(E.set(o.t * 3, o.t * 2, i)),
            W.set(0.4, 0.4, 0.4),
          );
          putSolid(stone, M, c, 0.8);
        } else if (i0 === 4) {
          bill(3, x, y, z, 0.36 * f, 0.36 * f, c, 0, i * 0.3, 1);
        } else {
          bill(5, x, y, z, 0.24 * f, 0.24 * f, c, 1, 0, 1, 5, o.t * 3, 0.05);
        }
      }

      while (o.acc > 1) {
        o.acc--;
        const i = (Math.random() * 3) | 0;
        const a = o.seed + o.t * 4.6 + (i / 3) * TAU;
        const x = X + Math.cos(a) * R;
        const z = Z + Math.sin(a) * R;

        if (i0 === 0) {
          embers(1, x, Y0 + 0.85, z, 0.08, EL.fuego.hot, 0.9, 0.6);
        } else if (i0 === 4) {
          dark(1, x, Y0 + 0.85, z, 0.05, 0.2, 0.2, 0.16, 0.45);
        } else {
          gl(
            i0 === 1 ? T.snow : T.mote,
            x,
            Y0 + 0.85,
            z,
            0,
            0.3,
            0,
            0.6,
            0.045,
            0.02,
            o.e.hot,
            1.2,
            1,
            0,
            0,
            0,
            FLICK,
          );
        }
      }
    }
  }

  /* ───── marcas y estados (seguimiento de objetivos) ───── */
  const MK = Array.from({ length: 72 }, () => ({
    o: null,
    h: 2,
    e: null,
    t: 0,
    st: 0,
    sh: 2,
    acc: 0,
    seed: Math.random(),
    k: 0,
  }));

  const slot = (o, make) => {
    let f = null;

    for (const m of MK) {
      if (m.o === o) {
        return m;
      }

      if (!f && !m.o) {
        f = m;
      }
    }

    if (!make || !f) {
      return null;
    }

    f.o = o;
    f.e = null;
    f.st = 0;
    f.t = f.acc = f.k = 0;
    f.seed = Math.random();
    return f;
  };

  function mark(target, height, element) {
    const m = slot(target, !!element);

    if (!m) {
      return;
    }

    m.h = height ?? 2.2;
    const e = element ? el(element) : null;

    if (m.e !== e) {
      m.t = 0;
    }

    m.e = e;

    if (!e && !m.st) {
      m.o = null;
    }
  }

  function status(target, height, name, on = true) {
    const b = STATUS.indexOf(name);

    if (b < 0) {
      return;
    }

    const m = slot(target, on);

    if (!m) {
      return;
    }

    m.sh = height ?? 1.9;
    const had = (m.st >> b) & 1;

    if (b === 6) {
      m.pz = on === true ? 3 : +on || 0;
    }

    if (on) {
      m.st |= 1 << b;
    } else {
      m.st &= ~(1 << b);
    }

    if (b === 1 && had !== +!!on) {
      target.getWorldPosition(W);

      if (on) {
        m.k = 0;
        puff(3, W.x, 0.3, W.z, 0.3, 0.8, 0.4, 0.16, 0.45, 0.7, FROSTMIST, 0.8, 0.4);
      } else {
        shards(14, W.x, 1, W.z, 3.4, 3.4, 0.06);

        for (let i = 5; i--;) {
          debris(
            true,
            W.x,
            rnd(0.3, 1.4),
            W.z,
            rnd(-2.4, 2.4),
            rnd(1, 3),
            rnd(-2.4, 2.4),
            rnd(0.1, 0.2),
            EL.hielo.c,
            0.7,
          );
        }
      }
    }

    if (!m.st && !m.e) {
      m.o = null;
    }
  }

  function stepMarks(dt) {
    for (const m of MK) {
      const o = m.o;

      if (!o) {
        continue;
      }

      if (!o.parent) {
        m.o = null;
        m.e = null;
        m.st = 0;
        continue;
      }

      m.t += dt;
      o.getWorldPosition(W);
      const x = W.x;
      const y = W.y;
      const z = W.z;

      if (m.e) {
        const p = clamp(m.t / 0.16);
        const s = 0.19 * (1 + 1.2 * (1 - p) ** 2);
        bill(
          7,
          x,
          y + m.h + 0.03 * Math.sin(m.t * 3),
          z,
          s,
          s,
          m.e.c,
          0,
          0,
          clamp(m.t / 0.05),
          m.e.i,
        );
      }

      if (!m.st) {
        continue;
      }

      m.acc += dt * K.qual;
      m.k = Math.min(1, m.k + dt * 6);
      const tick = m.acc > 0.11;

      if (tick) {
        m.acc = 0;
      }

      const H = m.sh;
      const w = H * 0.19;

      if (m.st & 1) {
        for (let i = 0; i < 3; i++) {
          const a = m.seed * 9 + i * 2.1;
          const h = H * (0.36 + 0.08 * i);
          stand(
            0,
            x + Math.cos(a) * w,
            y + H * (0.08 + 0.22 * i),
            z + Math.sin(a) * w,
            h * 0.3,
            h,
            EL.fuego.c,
            0.1,
            m.seed + i * 0.37,
            0.9,
            0,
            0.7,
          );
        }

        if (tick) {
          embers(1, x, y + H * 0.5, z, w * 1.3, EL.fuego.hot, 1.6, 0.7);
        }
      }

      if (m.st & 2) {
        const k = m.k;

        for (let i = 0; i < 6; i++) {
          const a = m.seed * 9 + (i / 6) * TAU;
          const h = H * (0.4 + 0.17 * (i % 3)) * k;
          M.compose(
            S.set(x + Math.cos(a) * w * 1.15, y - 0.04, z + Math.sin(a) * w * 1.15),
            Q.setFromEuler(E.set(Math.sin(a) * 0.22, a * 3, -Math.cos(a) * 0.22)),
            W.set(h * 0.85, h, h * 0.85),
          );
          putSolid(ice, M, EL.hielo.c, 0.6);
        }

        bcard(
          Sb,
          4,
          x,
          y + H * 0.46,
          z,
          w * 1.6,
          H * 0.54 * k,
          w * 1.6,
          0,
          0,
          0,
          EL.hielo.c,
          0,
          m.seed,
          0.8,
          0,
          0,
          0,
          0,
        );

        if (tick) {
          gl(
            T.snow,
            x + rnd(-w, w) * 1.6,
            y + rnd(H),
            z + rnd(-w, w) * 1.6,
            0,
            -0.3,
            0,
            0.7,
            0.04,
            0.02,
            EL.hielo.hot,
            1.1,
            1,
            0,
            0,
            0,
            FLICK,
          );
        }
      }

      if (m.st & 4) {
        for (let i = 0; i < 5; i++) {
          const a = m.seed * 9 + (i / 5) * TAU;
          const h = H * (0.36 + 0.12 * (i & 1)) * m.k;
          M.compose(
            S.set(x + Math.cos(a) * w * 1.9, y - 0.05, z + Math.sin(a) * w * 1.9),
            Q.setFromEuler(E.set(0, -a + Math.PI, -0.25)),
            W.set(h * 1.3, h, h * 1.1),
          );
          putSolid(root, M, EL.tierra.c, 0.4);
        }

        flat(4, x, z, w * 3.4, m.seed * 6, EL.tierra.c, 0, m.seed, 0.85, m.k);
      }

      if (m.st & 8) {
        flat(19, x, z, w * 2.8, 0, EL.hielo.c, 0, m.seed, 0.55, 1);

        if (tick) {
          mt(
            SM[(Math.random() * 3) | 0],
            x + rnd(-w, w),
            y + 0.1,
            z + rnd(-w, w),
            0,
            0.15,
            0,
            0.9,
            0.12,
            0.34,
            FROSTMIST,
            0.7,
            0.35,
            0,
            0,
            0,
            SOFT,
          );
        }
      }

      if (m.st & 16) {
        for (let i = 0; i < 4; i++) {
          const a = m.t * 3.2 + (i / 4) * TAU;
          V.set(Math.cos(a), 0, Math.sin(a));
          const s = 0.075;
          bill(7, x + V.x * w * 0.9, y + H * 0.97, z + V.z * w * 0.9, s, s, EL.luz.c, 0, 0, 0.9, 5);
        }

        if (tick) {
          motes(1, x, y + H * 0.8, z, w, EL.luz.c, 0.3, 0.5);
        }
      }

      if (m.st & 64) {
        const pz = m.pz || 1;
        flat(18, x, z, w * (2 + pz * 0.16), 0, POISON, 0, 0, 0.1 + 0.025 * pz);
        m.pa = (m.pa || 0) + dt * (5 + pz * 3.2) * K.qual;

        while (m.pa > 1) {
          m.pa--;
          const a = rnd(TAU);
          const q = w * rnd(0.6, 1.35);
          const X1 = x + Math.cos(a) * q;
          const Z1 = z + Math.sin(a) * q;
          const Y1 = y + H * rnd(0.25, 0.9);

          if (Math.random() < 0.5) {
            mt(
              T.drop,
              X1,
              Y1,
              Z1,
              0,
              -0.2,
              0,
              0.8,
              rnd(0.02, 0.036),
              0.018,
              POISON,
              rnd(0.35, 0.7),
              1,
              7,
              0,
              0.03,
              0,
            );
          } else {
            gl(
              T.mote,
              X1,
              Y1,
              Z1,
              rnd(-0.15, 0.15),
              rnd(0.4, 1),
              rnd(-0.15, 0.15),
              rnd(0.4, 0.8),
              0.03,
              0.055,
              POISON,
              1.5,
              0.9,
              0,
              0,
              0,
              FLICK,
              0.6,
            );
          }
        }

        if (tick && Math.random() < 0.25 + pz * 0.06) {
          mt(
            SM[(Math.random() * 3) | 0],
            x + rnd(-w, w),
            y + rnd(0.3, H * 0.7),
            z + rnd(-w, w),
            0,
            0.5,
            0,
            0.8,
            0.1,
            0.3,
            [0.03, 0.09, 0.015],
            1,
            0.4,
            0,
            0,
            0,
            SOFT,
            0.3,
            1,
          );
        }
      }

      if (m.st & 32) {
        flat(11, x, z, w * 3.4, 0, VOID, 0, m.seed, 0.9, m.k);

        if (tick) {
          mt(
            SM[(Math.random() * 3) | 0],
            x + rnd(-w, w),
            y + rnd(0.2, H * 0.7),
            z + rnd(-w, w),
            0,
            rnd(0.4, 0.9),
            0,
            0.7,
            0.1,
            0.28,
            VOID,
            1,
            0.8,
            0,
            0,
            0,
            SOFT,
            0.5,
            1,
            VOIDM,
          );
        }
      }
    }
  }

  /* ───── manos, relevo y cura ───── */
  function castHand(pos, element) {
    const e = el(element);
    const { x, y, z } = at(pos);
    tBill(5, x, y, z, 0.34, 0.34, e.c, 0.8, 0.38, e.i, rnd(6), 0.02, 0.35);

    if (e.i === 0) {
      flames(3, x, y, z, 0.05, 0.4, 0.9, 0.15, 0.35);
      embers(4, x, y, z, 0.12);
    } else if (e.i === 1) {
      shards(5, x, y, z, 1.4, 1.4, 0.035);
      puff(2, x, y, z, 0.05, 0.4, 0.1, 0.08, 0.25, 0.5, FROSTMIST, 0.8, 0.4);
    } else if (e.i === 2) {
      for (let i = 0; i < 3; i++) {
        bolt(
          x,
          y,
          z,
          x + rnd(-0.45, 0.45),
          y + rnd(-0.4, 0.45),
          z + rnd(-0.45, 0.45),
          0.035,
          0.13,
          e.c,
          0,
          i * 0.03,
          0.22,
        );
      }
    } else if (e.i === 3) {
      rocks(3, x, y, z, 1, 2, 0.05);
      leaves(4, x, y, z, 1, 1.4);
    } else if (e.i === 4) {
      dark(4, x, y, z, 0.06, 0.5, 0.3, 0.15, 0.45);
    } else {
      motes(5, x, y - 0.3, z, 0.2, e.c, 0.6, 0.6);
    }
  }

  function swap(pos, color) {
    const { x, z } = at(pos);
    const c = color === undefined ? EL.luz.c : K.toCol(color);
    tFlat(17, x, z, 1.7, c, 1, 0.42, 0.1, 0, 0);
    smoke(6, x, 0.15, z, 1.6, 0.5, 0.2, 0.6, 0.7, ROCK, 0.9, 0.45);

    for (let i = 0; i < 3; i++) {
      tStand(
        2,
        x + Math.cos(i * 2.1) * 0.5,
        0,
        z + Math.sin(i * 2.1) * 0.5,
        0.14,
        2.3,
        c,
        0.7,
        0.34,
        0.9,
      ).narrow = 1;
    }

    for (let i = cnt(14); i--;) {
      const a = (i / 14) * TAU;
      gl(
        T.spark,
        x + Math.cos(a) * 0.6,
        0.1,
        z + Math.sin(a) * 0.6,
        -Math.sin(a) * 2,
        rnd(2, 5),
        Math.cos(a) * 2,
        rnd(0.25, 0.5),
        0.016,
        0.006,
        c,
        3,
        1,
        3,
        1.5,
        0.035,
        0,
      );
    }

    pulse(x, 1, z, c, 14, 0.25);
  }

  function heal(pos) {
    const { x, z } = at(pos);
    tFlat(19, x, z, 1.25, [0.62, 0.85, 0.28], 0.9, 1, 1);

    for (let i = cnt(9); i--;) {
      const a = rnd(TAU);
      const q = rnd(0.25, 0.7);
      gl(
        T.plus,
        x + Math.cos(a) * q,
        rnd(0.1, 0.6),
        z + Math.sin(a) * q,
        0,
        rnd(0.9, 1.7),
        0,
        rnd(0.6, 1),
        rnd(0.08, 0.12),
        0.05,
        [0.6, 0.9, 0.25],
        1.5,
        1,
        0,
        0.6,
        0,
        0,
      );
    }

    motes(9, x, 0.1, z, 0.7, EL.luz.c, 1.5, 0.9);
    tStand(2, x, 0, z, 0.75, 2.6, [0.75, 0.85, 0.4], 0.45, 0.55, 0.9);
    pulse(x, 1, z, [0.7, 0.8, 0.35], 9, 0.4);
  }

  /* ───── 15 reacciones ───── */
  const polar = (n, f) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + rnd(-0.18, 0.18)) / n) * TAU;
      f(Math.cos(a), Math.sin(a), a, i);
    }
  };

  const F = EL.fuego;
  const I_ = EL.hielo;
  const Y_ = EL.rayo;
  const G_ = EL.tierra;
  const L_ = EL.luz;
  const REACT = {
    vapor(x, z) {
      tFlat(10, x, z, 2.8, F.c, 1, 2.2, 1);
      tShell(2, x, 0.2, z, 1, [0.6, 0.68, 0.75], 0.35, 0.22, 1.4, 0.6);
      polar(8, (c, s) => {
        for (let i = cnt(6); i--;) {
          const v = rnd(2, 10);
          mt(
            SM[i % 3],
            x + c * 0.3,
            0.35,
            z + s * 0.3,
            c * v,
            rnd(0.3, 1.4),
            s * v,
            rnd(0.7, 1.2),
            0.25,
            0.95,
            STEAM,
            rnd(0.6, 1),
            0.45,
            -0.2,
            3.2,
            0,
            SOFT,
            0.2,
            rnd(-1, 1),
          );
        }
      });

      for (let w = 0; w < 5; w++) {
        later(w * 0.06, () =>
          puff(4, x, 0.3, z, 0.4, 0.9, 6.5, 0.34, 1, 1, STEAM, 0.9, 0.42, 0, 1.8),
        );
      }

      shards(9, x, 0.6, z, 4, 4, 0.05);
      embers(8, x, 0.3, z, 0.5, F.hot, 2.4, 0.7);
      pulse(x, 1, z, [0.8, 0.6, 0.5], 16, 0.3);
    },
    sobrecarga(x, z) {
      boom(x, 0.5, z, 1.35);
      polar(9, (c, s) => {
        const L = rnd(2.2, 3.3);
        bolt(
          x + c * 0.4,
          0.7,
          z + s * 0.4,
          x + c * L,
          0.05,
          z + s * L,
          0.1,
          rnd(0.2, 0.38),
          Y_.c,
          3,
          rnd(0.08),
          0.14,
        );
      });
      nova0(x, z, Y_, 3.3, 0.36, 1);
      later(0.12, () =>
        polar(5, (c, s) => {
          const q = rnd(1.2, 2.4);
          bolt(
            x + c * q,
            0.05,
            z + s * q,
            x + c * q + rnd(-0.8, 0.8),
            rnd(0.6, 1.5),
            z + s * q + rnd(-0.8, 0.8),
            0.06,
            0.2,
            Y_.c,
            1,
            rnd(0.1),
            0.2,
          );
        }),
      );
      sparks(20, x, 0.6, z, 0, 0.4, 0, 1, 5, 14, Y_.c, 3.8, 0.45, 0.02);
      pulse(x, 1.2, z, Y_.c, 44, 0.3);
    },
    magma(x, z) {
      tFlat(0, x, z, 2.7, F.c, 1, 2.4, 1);
      putDecal(D.crackR, x, z, 5, 5, rnd(TAU), 8, 0, F.c, 3, 1.1, 0.12);
      polar(9, (c, s, a, i) => {
        const q = 1.15 + (i % 2) * 0.75;
        const h = rnd(0.75, 1.2);
        prop(
          i % 3 ? false : slab,
          x + c * q,
          z + s * q,
          h * 0.7,
          h,
          h * 0.6,
          s * 0.55,
          -a,
          -c * 0.55,
          i * 0.012,
          rnd(1, 1.4),
          F.c,
          2.2,
        );
      });
      prop(slab, x, z, 1.1, 1.6, 1.1, 0.05, rnd(6), 0.1, 0, 1.3, F.c, 2.6);

      for (let i = cnt(22); i--;) {
        const a = rnd(TAU);
        const v = rnd(1.5, 4.5);
        gl(
          T.ember,
          x,
          0.4,
          z,
          Math.cos(a) * v,
          rnd(3.5, 7.5),
          Math.sin(a) * v,
          rnd(0.8, 1.3),
          rnd(0.05, 0.1),
          0.03,
          F.c,
          2.6,
          1,
          12,
          0.2,
          0.02,
          BOUNCE | COOL,
        );
      }

      polar(4, (c, s) => tStand(13, x + c * 1.1, 0, z + s * 1.1, 0.42, 1.5, F.c, 1, 0.5));
      smoke(6, x, 0.4, z, 1.6, 1.4, 0.3, 0.8, 1.2, BLACKSMOKE, 1, 0.6);
      pulse(x, 1, z, F.c, 36, 0.4);
    },
    fuego_negro(x, z) {
      tFlat(11, x, z, 2.6, VOID, 0.8, 1.7, 1);
      polar(13, (c, s, a, i) =>
        later(i * 0.014, () => {
          const q = i % 2 ? 1.75 : 1.05;
          const h = rnd(1.4, 2.3);
          tStand(0, x + c * q, 0, z + s * q, h * 0.34, h, VOID, 1, rnd(0.85, 1.2), 1, 0.55);
        }),
      );
      tStand(0, x - 0.5, 0, z - 0.5, 0.95, 3.2, VOID, 1, 1.1, 1, 0.7);
      dark(9, x, 0.3, z, 0.8, 2, 1.8, 0.42, 0.9);
      embers(12, x, 0.2, z, 1.6, F.hot, 2, 1);

      for (let i = cnt(14); i--;) {
        mt(
          T.flake,
          x + rnd(-1.4, 1.4),
          rnd(0.2, 1),
          z + rnd(-1.4, 1.4),
          0,
          rnd(1, 2.4),
          0,
          rnd(0.9, 1.6),
          rnd(0.03, 0.06),
          0.015,
          [0.01, 0.008, 0.012],
          1,
          1,
          -0.2,
          0.5,
          0,
          0,
          3,
          5,
        );
      }

      pulse(x, 1, z, F.c, 9, 0.6);
    },
    nova_solar(x, z) {
      tShell(3, x, 1.15, z, 0.5, F.c, 1.05, 0.5, 1);
      tcard(8, 1, x, 1.15, z, 1.9, 1.9, L_.c, 0.75, 0.42);
      nova0(x, z, L_, 3.6, 0.5, 1);
      later(0.07, () => nova0(x, z, F, 3.1, 0.55, 1));
      polar(12, (c, s, a, i) =>
        tDir(
          9,
          x + c * 0.55,
          1.1,
          z + s * 0.55,
          c,
          -0.06,
          s,
          i % 2 ? 1.5 : 2.4,
          i % 2 ? 0.1 : 0.15,
          i % 2 ? F.hot : L_.c,
          0.8,
          0.42,
        ),
      );
      tFlat(8, x, z, 2.1, L_.c, 0.9, 0.9, 1);
      motes(14, x, 0.2, z, 2, L_.c, 2, 1);
      embers(16, x, 0.8, z, 0.6, F.hot, 2.5, 1);
      flames(8, x, 0.6, z, 0.4, 5, 0.6, 0.3, 0.45);
      pulse(x, 1.4, z, L_.c, 46, 0.4);
    },
    superconductor(x, z) {
      nova0(x, z, I_, 3.3, 0.42, 1.1);
      tFlat(2, x, z, 3, I_.c, 0.9, 1.9, 1);
      const Pn = [];
      polar(8, (c, s, a, i) => {
        const q = 2;
        const h = i % 2 ? 1.15 : 0.8;
        Pn.push([x + c * q, h * 0.85, z + s * q]);
        prop(
          true,
          x + c * q,
          z + s * q,
          h * 0.8,
          h,
          h * 0.8,
          s * 0.25,
          rnd(6),
          -c * 0.25,
          0.06,
          1.15,
          I_.c,
          1,
        );
      });
      prop(true, x, z, 1.35, 1.75, 1.35, 0, rnd(6), 0.05, 0, 1.15, I_.c, 1.1);

      for (let w = 0; w < 6; w++) {
        later(0.12 + w * 0.12, () => {
          for (let k = 0; k < 3; k++) {
            const a = Pn[(w * 3 + k * 2) % 8];
            const b = k === 0 ? [x, 1.5, z] : Pn[(w * 3 + k * 2 + 1) % 8];
            bolt(a[0], a[1], a[2], b[0], b[1], b[2], 0.075, 0.15, Y_.c, 1, k * 0.02, 0.13);
          }
        });
      }

      shards(16, x, 0.8, z, 5, 4, 0.06);
      puff(6, x, 0.15, z, 0.6, 3.4, 0.3, 0.22, 0.7, 1, FROSTMIST, 0.8, 0.4);
      pulse(x, 1, z, I_.c, 26, 0.3);
    },
    permafrost(x, z) {
      tFlat(2, x, z, 3, I_.c, 1, 2.4, 1);
      polar(10, (c, s, a, i) => {
        const h = rnd(1.05, 1.4);
        prop(
          i % 2 ? slab : true,
          x + c * 1.55,
          z + s * 1.55,
          h * 0.95,
          h,
          h * 0.95,
          -s * 0.38,
          Math.PI / 2 - a,
          c * 0.38,
          i * 0.018,
          1.6,
          I_.c,
          i % 2 ? 0.6 : 0.8,
        );
      });
      polar(12, (c, s) => {
        const h = rnd(0.3, 0.6);
        prop(
          Math.random() < 0.5,
          x + c * 2.4,
          z + s * 2.4,
          h,
          h,
          h,
          s * 0.7,
          rnd(6),
          -c * 0.7,
          0.1,
          1.3,
          I_.c,
          0.5,
        );
      });
      smoke(7, x, 0.15, z, 3, 0.4, 0.25, 0.85, 1.1, ROCK, 1, 0.5);
      puff(7, x, 0.3, z, 1, 1, 0.5, 0.25, 0.7, 1.3, FROSTMIST, 0.85, 0.45);
      rocks(9, x, 0.1, z, 4, 5, 0.16, I_.c, 0.2);
      shards(10, x, 0.6, z, 4, 4, 0.06);
      putDecal(D.crackR, x, z, 4.6, 4.6, rnd(TAU), 8, 0, I_.c, 1.3, 0.8, 0.1);
      pulse(x, 1, z, I_.c, 18, 0.3);
    },
    noche_eterna(x, z) {
      tFlat(18, x, z, 4, [0, 0, 0], 1, 1.7, 1, 1.3);
      nova0(x, z, EL.sombra, 3, 0.5);
      tShell(1, x, 1, z, 0.85, [0.16, 0.24, 1], 1, 1, 0.35);
      polar(9, (c, s, a, i) => {
        const h = rnd(0.9, 1.5);
        const p = prop(
          true,
          x + c * 1.9,
          z + s * 1.9,
          h * 0.8,
          h,
          h * 0.8,
          -s * 0.7,
          rnd(6),
          c * 0.7,
          0.05 + i * 0.015,
          1.35,
          I_.c,
          0.9,
        );
        p.tn = -1;
      });

      for (let i = cnt(34); i--;) {
        const a = rnd(TAU);
        const q = rnd(0.4, 2.6);
        gl(
          T.snow,
          x + Math.cos(a) * q,
          rnd(1.4, 3),
          z + Math.sin(a) * q,
          -Math.sin(a) * 0.8,
          rnd(-1.4, -0.6),
          Math.cos(a) * 0.8,
          rnd(0.9, 1.7),
          rnd(0.035, 0.065),
          0.02,
          I_.hot,
          1.1,
          1,
          0,
          0.2,
          0,
          FLICK,
          0.8,
          2,
        );
      }

      dark(8, x, 0.3, z, 1.2, 1.2, 0.5, 0.42, 1);
    },
    prisma(x, z) {
      prop(true, x, z, 1.5, 2, 1.5, 0, rnd(6), 0, 0, 1.25, L_.hot, 0.55);
      const a0 = rnd(TAU);

      for (let i = 0; i < 6; i++) {
        const a = a0 + (i / 6) * TAU;
        const c = Math.cos(a);
        const s = Math.sin(a);
        later(0.08 + i * 0.035, () => {
          tDir(12, x + c * 0.15, 1.1, z + s * 0.15, c, -0.14, s, 3.5, 0.42, PRISM[i], 1.15, 0.75);
          motes(3, x + c * 2, 0.4, z + s * 2, 0.5, PRISM[i], 0.9, 0.8);
          sparks(4, x + c * 2.8, 0.5, z + s * 2.8, c, 0.4, s, 0.7, 1, 4, PRISM[i], 2.6, 0.5, 0.018);
        });
      }

      nova0(x, z, L_, 2.8, 0.5, 0.8);
      tBill(5, x, 1.15, z, 0.9, 0.9, L_.c, 0.7, 0.7, 1, 0, 0.02, 0.5);
      flash(T.star, x, 1.35, z, 1.1, 0.5, L_.hot, 1.1, 0.2);
      shards(10, x, 1, z, 4, 3, 0.06, [0.8, 0.85, 0.95]);
      pulse(x, 1.2, z, L_.c, 24, 0.35);
    },
    magnetismo(x, z) {
      tFlat(3, x, z, 2.7, Y_.c, 0.9, 1, 1);
      putDecal(D.crackR, x, z, 3.6, 3.6, rnd(TAU), 7, 0, Y_.c, 1.2, 0.8, 0.1);
      addRing(x, z, 0.95);

      for (let w = 0; w < 7; w++) {
        later(0.06 + w * 0.11, () => {
          const a = rnd(TAU);
          const b = a + rnd(1.2, 2.4);
          const q = 2.1 * (1 - w * 0.1);
          bolt(
            x + Math.cos(a) * q,
            1.2,
            z + Math.sin(a) * q,
            x + Math.cos(b) * q,
            1.2,
            z + Math.sin(b) * q,
            0.075,
            0.16,
            Y_.c,
            1,
            0,
            0.18,
          );
          bolt(
            x + Math.cos(b) * q,
            1.2,
            z + Math.sin(b) * q,
            x,
            0.9,
            z,
            0.05,
            0.13,
            Y_.c,
            1,
            0.02,
            0.15,
          );
        });
      }

      later(0.95, () => {
        BURST.stone(x, 1, z, 1.3, ZERO);
        nova0(x, z, G_, 2.8, 0.4);
        nova0(x, z, Y_, 2.4, 0.3, 0.9);
        sparks(24, x, 1, z, 0, 0.3, 0, 1, 4, 11, Y_.c, 4, 0.5, 0.02);
        pulse(x, 1, z, Y_.c, 34, 0.25);
      });
      smoke(5, x, 0.1, z, 1.4, 1, 0.2, 0.6, 1, ROCK, 1, 0.45);
    },
    tormenta_vacio(x, z) {
      tFlat(11, x, z, 2.8, VOID, 1, 1.4, 1);
      tStand(10, x, 0, z, 1.7, 4.2, VOID, 1, 1.25);

      for (let w = 0; w < 8; w++) {
        later(0.08 + w * 0.13, () => {
          const a = rnd(TAU);
          const q = rnd(0.9, 2.3);
          const X = x + Math.cos(a) * q;
          const Z = z + Math.sin(a) * q;
          bolt(
            x + rnd(-0.4, 0.4),
            3.6,
            z + rnd(-0.4, 0.4),
            X,
            0.03,
            Z,
            0.1,
            0.17,
            w % 2 ? [0.62, 0.26, 1] : Y_.c,
            3,
            0,
            0.13,
          );
          sparks(4, X, 0.06, Z, 0, 0.9, 0, 0.8, 2, 6, w % 2 ? VOID : Y_.c, 3.2, 0.35, 0.016);
          pulse(X, 0.5, Z, VOID, 16, 0.12);
        });
      }

      for (let w = 0; w < 9; w++) {
        later(w * 0.1, () =>
          polar(cnt(3), (c, s) =>
            mt(
              SM[w % 3],
              x + c * 2.3,
              rnd(0.2, 1.6),
              z + s * 2.3,
              -s * 5 - c * 3,
              0.8,
              c * 5 - s * 3,
              0.7,
              0.2,
              0.4,
              VOID,
              1,
              0.85,
              0,
              0.6,
              0,
              SOFT,
              0,
              2,
              VOIDM,
            ),
          ),
        );
      }
    },
    juicio_celeste(x, z) {
      tFlat(8, x, z, 2.5, L_.c, 1.1, 1.3, 1);
      const o = tFlat(8, x, z, 1.25, L_.c, 0.8, 1, 1);
      o.y = 4.4;
      later(0.14, () => {
        tStand(2, x, 0, z, 1.05, 10, L_.c, 1, 0.6, 0.75).narrow = 1;
        nova0(x, z, L_, 3.3, 0.5, 1);

        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU;
          bolt(
            x + Math.cos(a) * 0.9,
            6,
            z + Math.sin(a) * 0.9,
            x + Math.cos(a + 1.2) * 1.5,
            0.03,
            z + Math.sin(a + 1.2) * 1.5,
            0.11,
            0.28,
            Y_.c,
            2,
            i * 0.045,
            0.08,
          );
        }

        nova0(x, z, Y_, 2.5, 0.34, 0.9);
        sparks(20, x, 0.2, z, 0, 1, 0, 0.9, 4, 11, Y_.c, 3.6, 0.5, 0.02);
        motes(18, x, 0.1, z, 1.8, L_.c, 2.6, 1);
        putDecal(D.rune, x, z, 3.6, 3.6, rnd(TAU), 2, 0, L_.c, 1.6, 0.8, 0.05);
        pulse(x, 1.6, z, L_.c, 50, 0.35);
      });
    },
    tumba(x, z) {
      tFlat(18, x, z, 3.4, [0, 0, 0], 1, 1.6, 1, 1.1);
      putDecal(D.crackR, x, z, 4, 4, rnd(TAU), 8, 0, VOID, 2, 1, 0.12);
      polar(7, (c, s, a, i) => {
        const h = 1.55 + (i % 3) * 0.16;
        const p = prop(
          slab,
          x + c * 1.45,
          z + s * 1.45,
          1.35,
          h,
          1.2,
          -s * 0.3,
          Math.PI / 2 - a,
          c * 0.3,
          i * 0.035,
          1.5,
          VOID,
          0.4,
        );
        p.rise = 0.13;
      });
      later(0.3, () => {
        smoke(6, x, 0.2, z, 2.6, 0.5, 0.25, 0.8, 1, ROCK, 1, 0.55);
        rocks(8, x, 1.2, z, 2.4, 2, 0.15, VOID, 0.4);
        dark(8, x, 0.8, z, 0.5, 1, 1.4, 0.45, 0.9);

        for (let i = cnt(7); i--;) {
          gl(
            T.rune + (i % 3),
            x + rnd(-0.8, 0.8),
            rnd(0.8, 1.4),
            z + rnd(-0.8, 0.8),
            0,
            rnd(0.6, 1.3),
            0,
            1,
            0.12,
            0.08,
            VOID,
            1.9,
            1,
            0,
            0.3,
            0,
            0,
          );
        }
      });
      pulse(x, 0.8, z, VOID, 6, 0.5);
    },
    floracion(x, z) {
      tFlat(4, x, z, 2.8, G_.c, 1, 2, 1);
      flower(x, z, 1.5);
      polar(8, (c, s, a) => {
        const h = rnd(0.6, 1);
        prop(
          root,
          x + c * 2,
          z + s * 2,
          h * 1.1,
          h,
          h * 1.1,
          0,
          -a + rnd(-0.4, 0.4),
          0,
          rnd(0.05, 0.15),
          1.35,
          G_.c,
          0.5,
        );
      });
      nova0(x, z, L_, 2.9, 0.5, 0.55);
      leaves(26, x, 0.7, z, 4, 4.4);
      motes(24, x, 0.2, z, 1.9, L_.c, 1.4, 1.3);

      for (let i = cnt(8); i--;) {
        gl(
          T.mote,
          x,
          0.9,
          z,
          rnd(-2, 2),
          rnd(1, 3),
          rnd(-2, 2),
          1.1,
          0.09,
          0.03,
          G_.hot,
          1.6,
          1,
          0.5,
          1.2,
          0,
          FLICK,
          1,
        );
      }

      pulse(x, 1, z, G_.hot, 18, 0.6);
    },
    eclipse(x, z) {
      tFlat(20, x, z, 2.9, L_.c, 0.72, 1.35, 1);
      const o = tBill(8, x, 2.75, z, 1.7, 1.7, L_.c, 1.1, 1.3);
      o.grow = 0.12;
      later(0.42, () => {
        tStand(10, x, 0, z, 0.6, 2.6, VOID, 0.9, 0.7);
        polar(8, (c, s) =>
          tDir(9, x + c * 0.6, 0.35, z + s * 0.6, c, 0, s, 2.1, 0.13, L_.c, 0.8, 0.4),
        );
        nova0(x, z, EL.sombra, 3.4, 0.5);
        later(0.05, () => nova0(x, z, L_, 3.4, 0.5, 0.9));
        motes(10, x, 0.2, z, 2, L_.c, 1.6, 0.9);
        pulse(x, 2, z, L_.c, 24, 0.4);
      });
      dark(7, x, 2.4, z, 0.5, 1.1, 0.2, 0.38, 0.9);
    },
  };
  // coreografías continuas: piedras orbitando (magnetismo) y flor (floración)
  const rings = Array.from({ length: 5 }, () => ({
    on: false,
    x: 0,
    z: 0,
    t: 0,
    d: 1,
  }));
  const flowers = Array.from({ length: 4 }, () => ({
    on: false,
    x: 0,
    z: 0,
    t: 0,
    d: 1,
    seed: 0,
  }));

  function addRing(x, z, d) {
    const r = rings.find((r) => !r.on) || rings[0];
    r.on = true;
    r.x = x;
    r.z = z;
    r.t = 0;
    r.d = d;
  }

  function flower(x, z, d) {
    const f = flowers.find((f) => !f.on) || flowers[0];
    f.on = true;
    f.x = x;
    f.z = z;
    f.t = 0;
    f.d = d;
    f.seed = rnd(TAU);
  }

  function stepChoreo(dt) {
    for (const r of rings) {
      if (!r.on) {
        continue;
      }

      r.t += dt;
      const k = r.t / r.d;

      if (k >= 1) {
        r.on = false;
        continue;
      }

      const up = 1 - (1 - clamp(k * 2.4)) ** 3;
      const inw = k > 0.78 ? 1 - ((k - 0.78) / 0.22) ** 2 * 0.9 : 1;

      for (let i = 0; i < 14; i++) {
        const p = PT[i * 3];
        const a = (i / 14) * TAU + r.t * (3 + 5 * k);
        const q = (1.7 + 0.7 * p[3]) * inw;
        const y = (0.35 + 1.5 * p[4]) * up;
        const s = 0.22 + 0.26 * p[3];
        M.compose(
          S.set(r.x + Math.cos(a) * q, y, r.z + Math.sin(a) * q),
          Q.setFromEuler(E.set(r.t * 4 + i, r.t * 3, i)),
          W.set(s, s, s),
        );
        putSolid(stone, M, Y_.c, 0.16);
      }
    }

    for (const f of flowers) {
      if (!f.on) {
        continue;
      }

      f.t += dt;
      const k = f.t / f.d;

      if (k >= 1) {
        f.on = false;
        continue;
      }

      const o = 1 - (1 - clamp(f.t / 0.38)) ** 3;
      const out = 1 - sst(0.75, 1, k);

      for (let l = 0; l < 3; l++) {
        const n = 7 - l;
        const s = (1.75 - l * 0.38) * o * out;

        for (let i = 0; i < n; i++) {
          const a = f.seed + (i / n) * TAU + l * 0.45;
          const tilt = (1.25 - l * 0.38) * o;
          M.compose(
            S.set(f.x + Math.sin(a) * 0.1, 0.12 + l * 0.12, f.z + Math.cos(a) * 0.1),
            Q.setFromEuler(E.set(tilt, a, 0, 'YXZ')),
            W.set(s, s, s),
          );
          putSolid(leaf, M, l ? L_.c : G_.c, l ? 0.3 : 0.12, l ? 6 : 1.6, l ? 3.2 : 1.4, l ? 6 : 1);
        }
      }

      flat(18, f.x, f.z, 1.6, 0, L_.c, 0, 0, 0.1 * o * out);
    }
  }

  function reaction(name, pos) {
    const f = REACT[name];

    if (!f) {
      return;
    }

    at(pos);
    f(O.x, O.z);
  }

  /* ───── proyectiles elementales ───── */
  const isEl = (k) => PDEF[k] !== undefined;

  const pInit = (p, k, element) => {
    p.e = element ? el(element) : PDEF[k] ? el(PDEF[k]) : STEEL;
    p.c = p.e.c;
  };

  const RW = {
    arrowHero: [0.07, 0.13, 0.9],
    arrowHeavy: [0.13, 0.2, 1],
    arrowBoom: [0.12, 0.2, 1],
    dawn: [0.42, 0.26, 0.9],
    raven: [0.2, 0.3, 0.7],
    frostDagger: [0.08, 0.13, 1],
    bomb: [0.08, 0.22, 0.9],
    shard: [0.07, 0.12, 0.9],
    holy: [0.16, 0.2, 0.9],
  };

  function pStart(p) {
    const w = RW[p.kind];

    if (w) {
      p.r1 = getRib(true, p.c, w[0], w[1], w[2]);
    }
  }

  function pUpdate(p, dt, P, X, Z, s, d) {
    const k = p.kind;
    const e = p.e;
    const c = p.c;

    if (p.r1 && dt > 0) {
      const b = k === 'raven' ? -0.3 : -0.12;
      pushRib(p.r1, P.x + Z.x * b, P.y + Z.y * b, P.z + Z.z * b, P.x, P.y + 1, P.z);
      p.r1.len += d;
    }

    p.step +=
      (k === 'skull' || k === 'soul'
        ? dt * 85
        : k === 'winterOrb'
          ? dt * 34
          : k === 'bomb'
            ? dt * 40
            : d *
              (k === 'dawn'
                ? 5
                : k === 'raven'
                  ? 6
                  : k === 'arrowBoom'
                    ? 6
                    : k === 'holy'
                      ? 3
                      : k === 'moon'
                        ? 7
                        : 1.4)) * K.qual;

    while (p.step > 1) {
      p.step--;
      const u = rnd(d);
      const x = P.x - Z.x * u;
      const y = P.y;
      const z = P.z - Z.z * u;

      if (k === 'arrowHero' || k === 'arrowHeavy') {
        if (e.i === 2 && Math.random() < 0.25) {
          bolt(
            x,
            y,
            z,
            x + rnd(-0.5, 0.5),
            y + rnd(-0.5, 0.5),
            z + rnd(-0.5, 0.5),
            0.035,
            0.1,
            c,
            0,
            0,
            0.2,
          );
        } else {
          gl(
            T.ember,
            x,
            y,
            z,
            rnd(-0.3, 0.3),
            rnd(-0.2, 0.4),
            rnd(-0.3, 0.3),
            rnd(0.15, 0.35),
            0.013,
            0.005,
            c,
            2.4,
            1,
            0.4,
            2,
            0.01,
            0,
          );
        }
      } else if (k === 'arrowBoom') {
        if (Math.random() < 0.5) {
          mt(
            SM[(Math.random() * 3) | 0],
            x,
            y,
            z,
            rnd(-0.3, 0.3),
            rnd(0.2, 0.8),
            rnd(-0.3, 0.3),
            rnd(0.16, 0.34),
            0.13,
            0.1,
            c,
            1,
            1,
            0,
            1,
            0,
            SOFT,
            0,
            2,
            FIREM,
          );
        } else {
          embers(1, x, y - 0.1, z, 0.06, F.hot, 0.6, 0.5);
        }
      } else if (k === 'dawn') {
        gl(
          Math.random() < 0.7 ? T.mote : T.spark,
          x + X.x * rnd(-0.3, 0.3),
          y + rnd(-0.25, 0.25),
          z + X.z * rnd(-0.3, 0.3),
          Z.x * 2,
          rnd(-0.2, 0.7),
          Z.z * 2,
          rnd(0.3, 0.7),
          0.05,
          0.02,
          c,
          1.7,
          1,
          0,
          1.5,
          0,
          FLICK,
          0.4,
        );
      } else if (k === 'raven') {
        mt(
          SM[(Math.random() * 3) | 0],
          x - Z.x * 0.25,
          y,
          z - Z.z * 0.25,
          rnd(-0.2, 0.2),
          rnd(-0.1, 0.3),
          rnd(-0.2, 0.2),
          rnd(0.25, 0.5),
          0.15,
          0.12,
          VOID,
          0.8,
          0.8,
          0,
          1,
          0,
          SOFT,
          0.3,
          1,
          VOIDM,
        );

        if (Math.random() < 0.07) {
          feathers(1, x, y, z, 0.5);
        }
      } else if (k === 'frostDagger' || k === 'shard') {
        if (Math.random() < 0.4) {
          mt(
            SM[(Math.random() * 3) | 0],
            x,
            y,
            z,
            0,
            0.1,
            0,
            0.35,
            0.05,
            0.16,
            FROSTMIST,
            0.8,
            0.35,
            0,
            1,
            0,
            SOFT,
          );
        } else {
          gl(
            T.snow,
            x,
            y,
            z,
            rnd(-0.3, 0.3),
            rnd(-0.3, 0.2),
            rnd(-0.3, 0.3),
            0.35,
            0.03,
            0.012,
            e.hot,
            1.2,
            1,
            0,
            1,
            0,
            0,
          );
        }
      } else if (k === 'bomb') {
        gl(
          T.spark,
          P.x,
          P.y + 0.22,
          P.z,
          rnd(-1.4, 1.4),
          rnd(0.6, 2.6),
          rnd(-1.4, 1.4),
          rnd(0.12, 0.26),
          0.012,
          0.005,
          F.hot,
          3.4,
          1,
          6,
          0,
          0.03,
          0,
        );

        if (Math.random() < 0.25) {
          smoke(1, P.x, P.y + 0.25, P.z, 0.1, 0.4, 0.05, 0.16, 0.45, BLACKSMOKE, 1, 0.5);
        }
      } else if (k === 'winterOrb') {
        const a = rnd(TAU);
        const q = rnd(0.3, 0.9);

        if (Math.random() < 0.4) {
          mt(
            SM[(Math.random() * 3) | 0],
            P.x + Math.cos(a) * 0.3,
            P.y - 0.2,
            P.z + Math.sin(a) * 0.3,
            Math.cos(a) * 0.5,
            -0.4,
            Math.sin(a) * 0.5,
            0.8,
            0.12,
            0.42,
            FROSTMIST,
            0.8,
            0.32,
            0,
            1,
            0,
            SOFT,
          );
        } else {
          gl(
            T.snow,
            P.x + Math.cos(a) * q,
            P.y + rnd(-0.5, 0.5),
            P.z + Math.sin(a) * q,
            -Math.sin(a) * 2,
            -0.2,
            Math.cos(a) * 2,
            0.5,
            0.04,
            0.015,
            e.hot,
            1.2,
            1,
            0,
            0.5,
            0,
            FLICK,
          );
        }
      } else if (k === 'skull' || k === 'soul') {
        mt(
          SM[(Math.random() * 3) | 0],
          x + rnd(-0.1, 0.1),
          y + rnd(-0.1, 0.1),
          z + rnd(-0.1, 0.1),
          -Z.x * 0.6,
          rnd(0.1, 0.6),
          -Z.z * 0.6,
          rnd(0.35, 0.6),
          0.19 * (k === 'soul' ? 0.7 : 1),
          0.13,
          c,
          0.8,
          0.8,
          0,
          1,
          0,
          SOFT,
          0.4,
          1,
          VOIDM,
        );
      } else if (k === 'moon') {
        const q = rnd(-1, 1);
        const wx = x + X.x * q * 2.1 * s - Z.x * q * q * 1.3;
        const wz = z + X.z * q * 2.1 * s - Z.z * q * q * 1.3;
        trailBit(e, wx, y + rnd(-0.1, 0.1), wz, X.x * q * 3 + Z.x * 2, 0, X.z * q * 3 + Z.z * 2);

        if (Math.random() < 0.3) {
          mt(
            T.chip,
            wx,
            0.05,
            wz,
            rnd(-1, 1),
            rnd(1, 3),
            rnd(-1, 1),
            0.7,
            0.035,
            0.02,
            ROCK,
            1.3,
            1,
            11,
            0,
            0,
            BOUNCE,
            0,
            9,
          );
        }
      } else if (k === 'holy') {
        gl(
          T.mote,
          x,
          y,
          z,
          rnd(-0.3, 0.3),
          rnd(-0.1, 0.5),
          rnd(-0.3, 0.3),
          rnd(0.3, 0.6),
          0.045,
          0.015,
          c,
          1.6,
          1,
          0,
          1,
          0,
          FLICK,
        );
      }
    }
  }

  function pDraw(p, P, X, Y, Z, s, pop) {
    const k = p.kind;
    const e = p.e;
    const c = p.c;
    const t = p.t;
    const spear = (L, w, I, o = 0.35) =>
      along(
        9,
        P.x - Z.x * L * (1 - o),
        P.y - Z.y * L * (1 - o),
        P.z - Z.z * L * (1 - o),
        P.x + Z.x * L * o,
        P.y + Z.y * L * o,
        P.z + Z.z * L * o,
        w,
        c,
        0,
        p.seed,
        I,
      );

    if (k === 'arrowHero') {
      putSolid(arrows, p.obj.matrixWorld, c, 1.6);
      spear(1 * s, 0.08 * s, 0.5);
    } else if (k === 'arrowHeavy') {
      M.copy(p.obj.matrixWorld).scale(W.set(1.35, 1.35, 1.35));
      putSolid(arrows, M, c, 2.4);
      spear(1.9 * s, 0.2 * s, 0.8);
      flat(18, P.x, P.z, 0.8, 0, c, 0, 0, 0.18);
    } else if (k === 'arrowBoom') {
      M.copy(p.obj.matrixWorld).scale(W.set(1.15, 1.15, 1.15));
      putSolid(arrows, M, c, 3);

      for (let i = 0; i < 2; i++) {
        const L = (0.95 - i * 0.3) * s;
        const w = (0.24 - i * 0.06) * s;
        V.copy(Z).cross(camF).normalize().multiplyScalar(w);
        bcard(
          Vb,
          0,
          P.x + Z.x * (0.42 - L * 0.5),
          P.y,
          P.z + Z.z * (0.42 - L * 0.5),
          V.x,
          V.y,
          V.z,
          -Z.x * L * 0.5,
          0,
          -Z.z * L * 0.5,
          c,
          0,
          p.seed + i * 0.4,
          1,
          0,
          0.8,
          0,
          0,
        );
      }

      flat(18, P.x, P.z, 1, 0, c, 0, 0, 0.3);
    } else if (k === 'dawn') {
      spear(4.2 * s * pop, 0.62 * s, 1, 0.25);
      spear(2.4 * s * pop, 0.3 * s, 0.7, 0.3);

      for (let i = 0; i < 2; i++) {
        const R = (0.62 - i * 0.2) * s * pop;
        const b = -0.35 - i * 0.7;
        bcard(
          Vb,
          5,
          P.x + Z.x * b,
          P.y,
          P.z + Z.z * b,
          X.x * R,
          X.y * R,
          X.z * R,
          Y.x * R,
          Y.y * R,
          Y.z * R,
          c,
          1,
          0,
          0.75 - i * 0.25,
          5,
          t * (i ? -4 : 3),
          0.03,
          0,
        );
      }

      flat(18, P.x, P.z, 1.7, 0, c, 0, 0, 0.32);
    } else if (k === 'raven') {
      const b = Math.sin(t * 6 + p.seed * 9) * 0.25;
      M.compose(
        S.set(P.x, P.y + b * 0.3, P.z),
        Q.setFromRotationMatrix(p.obj.matrixWorld).multiply(Q2.setFromEuler(E.set(0, 0, b))),
        W.set(1.15 * s, 1.15 * s, 1.15 * s),
      );
      putSolid(raven, M, c, 1);
    } else if (k === 'frostDagger') {
      M.copy(p.obj.matrixWorld).scale(W.set(1.35, 1.35, 1.35));
      putSolid(dagger, M, c, 1.8);
      spear(0.8 * s, 0.09, 0.5);
    } else if (k === 'bomb') {
      M.compose(P, Q.setFromEuler(E.set(t * 7, t * 3, 0)), W.set(1.15 * s, 1.15 * s, 1.15 * s));
      putSolid(bomb, M, c, 1.3 + Math.sin(t * 26) * 0.9);
    } else if (k === 'winterOrb') {
      const R = 0.72 * s * pop;
      bill(4, P.x, P.y, P.z, R, R, c, 0, p.seed, 1);

      for (let i = 0; i < 5; i++) {
        const a = t * 4.2 + (i / 5) * TAU;
        const q = 0.66 * s;
        const h = 0.3 * s;
        M.compose(
          S.set(
            P.x + Math.cos(a) * q,
            P.y - 0.12 + 0.14 * Math.sin(t * 5 + i * 1.7),
            P.z + Math.sin(a) * q,
          ),
          Q.setFromEuler(E.set(0, -a, 1.2)),
          W.set(h, h, h),
        );
        putSolid(ice, M, c, 0.8);
      }

      flat(18, P.x, P.z, 1.5, 0, c, 0, 0, 0.3);
      flat(2, P.x, P.z, 0.95 * s, t * 0.3, c, 0, p.seed, 0.45, 1);
    } else if (k === 'shard') {
      M.compose(
        S.set(P.x - Z.x * 0.2, P.y, P.z - Z.z * 0.2),
        Q.setFromUnitVectors(UP, Z),
        W.set(0.42 * s, 0.52 * s, 0.42 * s),
      );
      putSolid(ice, M, c, 1.2);
    } else if (k === 'skull') {
      const R = 0.44 * s * pop;
      bill(11, P.x, P.y, P.z, R, R, c, 0, p.seed, 1);
      flat(18, P.x, P.z, 0.9, 0, c, 0, 0, 0.2, 1, 0.5);
    } else if (k === 'soul') {
      const R = 0.34 * s * pop;
      bill(3, P.x, P.y, P.z, R, R, c, 0, p.seed, 1);
    } else if (k === 'moon') {
      const w = 2.35 * s * (0.5 + 0.5 * pop);
      const sh = e.i === 4 ? 0.5 : 1;

      for (let i = 0; i < 3; i++) {
        const q = w * (1 - i * 0.1);
        const b = i * 0.3 * s;
        K.card(
          0,
          P.x - Z.x * b,
          P.y + (i === 1 ? -0.12 : i ? 0.12 : 0),
          P.z - Z.z * b,
          X.x * q,
          X.y * q,
          X.z * q,
          Z.x * q,
          Z.y * q,
          Z.z * q,
          c,
          0.02 + i * 0.2,
          p.seed + i * 0.3,
          (i ? 0.6 : 1.35) * (0.5 + 0.5 * pop),
          i ? 1 : 1.35,
        );
      }

      bcard(
        Gb,
        18,
        P.x - Z.x * 0.3,
        0.05,
        P.z - Z.z * 0.3,
        X.x * w * 1.15,
        0,
        X.z * w * 1.15,
        Z.x * w * 0.7,
        0,
        Z.z * w * 0.7,
        c,
        0,
        0,
        0.3 * sh,
        1,
        w,
        0.8,
        0,
      );
    } else if (k === 'holy') {
      spear(1.4 * s * pop, 0.2 * s, 0.9);
      bill(5, P.x, P.y, P.z, 0.2 * s, 0.2 * s, c, 1, 0, 0.8, 5, t * 5, 0.07);
      flat(18, P.x, P.z, 0.8, 0, c, 0, 0, 0.22);
    }
  }

  function pEnd(p, x, y, z, Z, s, hit) {
    const k = p.kind;
    const e = p.e;
    const id = IDS[e.i];
    Dv.set(-Z.x * 0.6, 0, -Z.z * 0.6);

    if (k === 'arrowBoom' || k === 'bomb') {
      boom(x, Math.min(y, 0.8), z, (k === 'bomb' ? 1.05 : 1.2) * s);
      return;
    }

    if (!hit) {
      if (k === 'winterOrb') {
        HIT.hielo(x, y, z, 1.6, Dv);
      }

      return;
    }

    if (k === 'arrowHero' || k === 'arrowHeavy') {
      const h = k === 'arrowHeavy';

      if (id) {
        HIT[id](x, y, z, h ? 1.1 : 0.65, Dv);
      }

      sparks(h ? 14 : 7, x, y, z, Dv.x, 0.3, Dv.z, 0.8, 1.5, h ? 9 : 6, STEEL.c, 3.2, 0.3, 0.015);

      for (let i = cnt(4); i--;) {
        mt(
          T.chip,
          x,
          y,
          z,
          Dv.x * 3 + rnd(-1.4, 1.4),
          rnd(0.6, 2.6),
          Dv.z * 3 + rnd(-1.4, 1.4),
          0.8,
          0.02,
          0.014,
          [0.12, 0.07, 0.04],
          1,
          1,
          12,
          0.3,
          0.012,
          BOUNCE,
          0,
          12,
        );
      }

      if (h) {
        flash(T.flash, x, y, z, 0.15, 0.42, e.hot, 1.1, 0.09);
      }
    } else if (k === 'dawn') {
      HIT.luz(x, y, z, 1.7, Dv);
      O.set(x, 0, z);
      nova0(x, z, L_, 2, 0.36, 0.9);
    } else if (k === 'moon') {
      HIT[id || 'sombra'](x, y, z, 1.7, Dv);
      O.set(x, 0, z);
      nova0(x, z, e.i < 6 ? e : EL.sombra, 1.8, 0.32, 0.8);
    } else if (k === 'raven') {
      HIT.sombra(x, y, z, 0.9, Dv);
      feathers(8, x, y, z, 2.4);
    } else if (k === 'winterOrb') {
      O.set(x, 0, z);
      nova(O, { element: 'hielo', r: 2.2, dur: 0.4 });
      HIT.hielo(x, y, z, 1.8, Dv);
    } else {
      HIT[id || 'fuego'](x, y, z, k === 'skull' ? 1.2 : 0.8, Dv);
    }
  }

  /* estela elemental: partículas por metro */
  function trailBit(e, x, y, z, dx, dy, dz) {
    if (e.i === 0) {
      mt(
        SM[(Math.random() * 3) | 0],
        x,
        y,
        z,
        dx * 0.4,
        0.8,
        dz * 0.4,
        rnd(0.18, 0.34),
        0.06,
        0.17,
        e.c,
        1,
        1,
        0,
        1,
        0,
        SOFT,
        0,
        2,
        FIREM,
      );
    } else if (e.i === 1) {
      mt(
        T.crystal,
        x,
        y,
        z,
        dx * 0.5,
        rnd(1),
        dz * 0.5,
        0.35,
        0.04,
        0.012,
        e.hot,
        0.8,
        1,
        7,
        0,
        0,
        0,
        0,
        9,
      );
    } else if (e.i === 2) {
      if (Math.random() < 0.3) {
        bolt(
          x,
          y,
          z,
          x + rnd(-0.35, 0.35),
          y + rnd(-0.35, 0.35),
          z + rnd(-0.35, 0.35),
          0.03,
          0.09,
          e.c,
          0,
          0,
          0.2,
        );
      }
    } else if (e.i === 3) {
      mt(
        T.chip,
        x,
        y,
        z,
        dx * 0.4,
        rnd(0.8),
        dz * 0.4,
        0.5,
        0.03,
        0.015,
        ROCK,
        1.5,
        1,
        11,
        0,
        0,
        BOUNCE,
        0,
        9,
      );
    } else if (e.i === 4) {
      mt(
        SM[(Math.random() * 3) | 0],
        x,
        y,
        z,
        dx * 0.3,
        0.2,
        dz * 0.3,
        0.4,
        0.08,
        0.22,
        VOID,
        1,
        0.85,
        0,
        1,
        0,
        SOFT,
        0.4,
        1,
        VOIDM,
      );
    } else {
      gl(T.mote, x, y, z, dx * 0.2, 0.4, dz * 0.2, 0.45, 0.045, 0.015, e.c, 1.6, 1, 0, 1, 0, FLICK);
    }
  }

  function step(dt) {
    stepSch(dt);

    for (const z of zones) {
      if (z.on) {
        dZone(z, dt);
      }
    }

    stepMets(dt);
    stepBeams(dt);
    stepOrbs(dt);
    stepMarks(dt);
    stepChoreo(dt);
    stepBolts(dt);
  }

  function clear() {
    for (const a of [zones, mets, beams, bolts, rings, flowers]) {
      for (const o of a) {
        o.on = false;

        if (o.gen !== undefined) {
          o.gen++;
        }
      }
    }

    for (const o of orbs) {
      o.on = false;
      o.gen++;
      o.rib[0] = o.rib[1] = o.rib[2] = null;
    }

    for (const m of MK) {
      m.o = null;
      m.e = null;
      m.st = 0;
    }

    sch.length = 0;
  }

  return {
    step,
    clear,
    isEl,
    pInit,
    pStart,
    pUpdate,
    pDraw,
    pEnd,
    trailBit,
    EL,
    HIT,
    prim: {
      flat,
      bill,
      stand,
      along,
      tFlat,
      tStand,
      tBill,
      tShell,
      tDir,
      mt,
      gl,
      puff,
      flames,
      dark,
      embers,
      motes,
      shards,
      leaves,
      rocks,
      bolt,
      later,
      nova0,
      nova,
      boom,
      PT,
      Gb,
      Vb,
      Sb,
      root,
      slab,
      C: { VOID, ROCK, BLACKSMOKE, FROSTMIST, STEEL, POISON, CLOUD },
    },
    api: {
      zone,
      nova,
      strike,
      lightning,
      beam,
      meteor,
      spikes,
      cone,
      orbit,
      castHand,
      mark,
      status,
      reaction,
      swap,
      heal,
      impact,
      boom: (p, s = 1) => {
        at(p);
        boom(O.x, O.y, O.z, s);
      },
    },
  };
}
