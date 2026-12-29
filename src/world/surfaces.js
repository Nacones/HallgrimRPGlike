// Superficies PBR de las tres tierras. La tarjeta gráfica las talla una vez al entrar: relieve → color, normal, oclusión y rugosidad.
// No se descarga ninguna imagen y al cambiar de tierra se reutiliza la misma memoria.
import * as THREE from 'three';

export const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';

// ruido periódico (hash entero: idéntico en todas las gráficas)
export const PN = `uniform float uS;varying vec2 v;
uint hu(uvec2 q){q=q*uvec2(1597334677u,3812015801u);uint n=(q.x^q.y)*1597334677u;n^=n>>15;return n*2246822519u;}
float hh(vec2 c){return float(hu(uvec2(ivec2(c)+ivec2(int(uS)*37+4000)))>>8)/16777215.;}
vec2 h2(vec2 c){return vec2(hh(c),hh(c+vec2(71.,113.)));}
float n2(vec2 p,vec2 P){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,P),b=mod(i+1.,P);
 return mix(mix(hh(a),hh(vec2(b.x,a.y)),f.x),mix(hh(vec2(a.x,b.y)),hh(b),f.x),f.y);}
float n1(vec2 p,float P){return n2(p,vec2(P));}
float fb(vec2 u,float P,int o){float s=0.,a=.5,t=0.;for(int i=0;i<o;i++){s+=a*n1(u*P+float(i)*.37*P,P);t+=a;a*=.52;P*=2.;}return s/t;}
float cresta(vec2 u,float P,int o){float s=0.,a=.5,t=0.;for(int i=0;i<o;i++){float n=1.-abs(n1(u*P+float(i)*.37*P,P)*2.-1.);s+=a*n*n;t+=a;a*=.5;P*=2.;}return s/t;}
vec3 vor(vec2 u,float P){vec2 p=u*P,i=floor(p),f=p-i;float d1=9.,d2=9.;float id=0.;vec2 mr=vec2(0.),mg=vec2(0.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 c=mod(i+g,P);vec2 r=g+h2(c)-f;float d=dot(r,r);if(d<d1){d1=d;mr=r;mg=g;id=hh(c+vec2(19.,7.));}}
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=mg+vec2(x,y);vec2 r=g+h2(mod(i+g,P))-f;vec2 q=r-mr;if(dot(q,q)>1e-4)d2=min(d2,dot(.5*(mr+r),normalize(q)));}
 return vec3(sqrt(d1),d2,id);}
// cara de cantero: cada celda es un plano inclinado a su manera · x altura, y distancia al borde, z cuál
vec3 cara(vec2 u,float P){vec2 p=u*P,i=floor(p),f=p-i;float d1=9.,d2=9.,id=0.,h=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 c=mod(i+g,P);vec2 r=g+h2(c)-f;float d=dot(r,r);
  if(d<d1){d2=d1;d1=d;id=hh(c+vec2(19.,7.));float a=id*6.2832*7.;h=dot(r,vec2(cos(a),sin(a)))*.62+fract(id*9.7)*.55;}else d2=min(d2,d);}
 return vec3(h,sqrt(d2)-sqrt(d1),id);}
vec2 tuerce(vec2 u,float P,float k){return (vec2(fb(u+.31,P,4),fb(u+.77,P,4))-.5)*k;}
float hoyos(vec2 u,float P,float c){vec3 q=vor(u+tuerce(u,P*.5,.4/P),P);float r=.10+.26*fract(q.z*7.3);return smoothstep(r,r*.35,q.x)*step(1.-c,q.z);}
float grieta(vec2 u,float P,float w){float e=vor(u,P).y;return 1.-smoothstep(0.,w,e);}
`;

// Cada receta deja: h altura · g grieta · b dónde prende el musgo · a segunda tinta · t color propio · q rugosidad de más
export const RECIPES = {
  // losa de granito gastada por los pasos
  losa_norte: `float big=fb(v,3.,4),mid=fb(v+.13,9.,5),fine=fb(v+.7,64.,4),fin2=n1(v*420.,420.);vec2 w=tuerce(v,7.,.16);
   float m=smoothstep(.52,.64,fb(v+.5,3.,3));float cr=grieta(v+w,4.,.012+.012*mid)*m;float cf=grieta(v+w*1.5+.41,13.,.03)*smoothstep(.6,.74,fb(v+.9,4.,3));
   vec3 k=cara(v+w*.6,7.);float lasca=smoothstep(.56,.66,fb(v+.33,6.,4));
   float pit=max(hoyos(v,38.,.30),hoyos(v+.37,90.,.35)*.6)*smoothstep(.35,.6,mid);float ray=smoothstep(.76,.86,n2(vec2(v.x*3.+v.y*7.,v.y*4.-v.x*3.)*vec2(6.,80.),vec2(480.)))*.5;
   h=.60+(big-.5)*.26+(mid-.5)*.30+(fine-.5)*.10+(fin2-.5)*.035-lasca*(.10+k.x*.16)-cr*.42-cf*.17-pit*.12-ray*.03;
   float mica=smoothstep(.80,.92,n1(v*300.+3.,300.)),feld=smoothstep(.70,.86,n1(v*170.+9.,170.));
   t=vec3(1.)+vec3(.30,.28,.25)*feld-vec3(.42)*mica+vec3(.10,.03,-.05)*(k.z-.5)*lasca*2.+vec3(.16,.02,-.10)*smoothstep(.58,.78,fb(v+.83,5.,5));
   q=-.10*smoothstep(.5,.72,big)+.08*lasca-.14*mica;g=clamp(cr+cf*.6,0.,1.);b=smoothstep(.52,.66,fb(v+.61,5.,5));a=smoothstep(.45,.7,big);`,

  // sillar de granito labrado a cincel
  sillar_norte: `float big=fb(v,3.,4),mid=fb(v+.13,8.,5),fine=fb(v+.7,56.,4),fin2=n1(v*400.,400.);vec2 w=tuerce(v,6.,.12);
   vec3 A=cara(v+w,5.),B=cara(v+w*.8+.37,12.),C=cara(v+w*.5+.71,27.);
   float an=A.z*6.2832;vec2 dr=vec2(cos(an),sin(an));float cz=0.;{vec2 s=vec2(dot(v,vec2(7.,3.)),dot(v,vec2(-3.,7.)))*vec2(2.,9.);cz=smoothstep(.45,.85,n2(s+floor(A.z*4.)*11.,vec2(58.*9.)));}
   float cr=grieta(v+w*1.6,4.,.02)*smoothstep(.52,.66,fb(v+.5,3.,3));float pit=max(hoyos(v,30.,.22),hoyos(v+.37,84.,.30)*.6);
   h=.40+(big-.5)*.42+A.x*.26+B.x*.17+C.x*.07+(mid-.5)*.26+(fine-.5)*.13+(fin2-.5)*.04-cz*.055-cr*.42-pit*.12
     -.06*(1.-smoothstep(0.,.05,A.y))-.02*(1.-smoothstep(0.,.05,B.y));
   float mica=smoothstep(.80,.92,n1(v*290.+3.,290.)),feld=smoothstep(.68,.84,n1(v*150.+9.,150.));
   vec3 lq=vor(v+tuerce(v+.2,24.,.03),9.);float liq=smoothstep(.34,.26,lq.x+.10*(fb(v+.4,60.,3)-.5)*3.)*step(.70,lq.z);
   float an2=smoothstep(.10,.16,lq.x)*.4+.6;
   t=vec3(1.)+vec3(.26,.25,.22)*feld-vec3(.40)*mica+vec3(.12,.03,-.06)*(A.z-.5)*2.+vec3(.24,.05,-.12)*smoothstep(.60,.80,fb(v+.83,4.,5));
   t=mix(t,(lq.z>.86?vec3(1.75,1.35,.55):vec3(1.65,1.72,1.45))*an2,liq*.62);
   q=.06*liq-.12*mica;g=cr;b=smoothstep(.5,.66,fb(v+.61,4.,5))*(1.-liq);a=smoothstep(.45,.7,big);`,

  // losa de arenisca: lisa, picada por el viento
  losa_arena: `float big=fb(v,3.,4),mid=fb(v+.13,8.,5),fine=fb(v+.7,80.,3),gr=n1(v*460.,460.);vec2 w=tuerce(v,6.,.18);
   float cr=grieta(v+w,4.,.014)*smoothstep(.55,.66,fb(v+.5,3.,3));vec3 k=cara(v+w,8.);float lasca=smoothstep(.60,.70,fb(v+.33,5.,4));
   float ve=n2(vec2(v.x*2.+w.x*5.,v.y*26.+w.y*30.),vec2(2.,26.));float pit=hoyos(v,26.,.22)*smoothstep(.4,.6,mid);float pit2=hoyos(v+.37,80.,.4);
   h=.62+(big-.5)*.30+(mid-.5)*.22+(fine-.5)*.07+(gr-.5)*.05+(ve-.5)*.05-lasca*(.09+k.x*.10)-cr*.40-pit*.15-pit2*.06;
   t=vec3(1.)+vec3(.20,.10,-.02)*(ve-.5)*1.5+vec3(.20,.02,-.12)*smoothstep(.5,.75,fb(v+.83,4.,5))+vec3(.22,.24,.26)*smoothstep(.6,.8,fb(v+.18,7.,5))+(gr-.5)*.36;
   q=.08*lasca-.16*smoothstep(.52,.7,big);g=cr;b=0.;a=smoothstep(.45,.7,mid);`,

  // sillar de arenisca: capas, alvéolos y aristas comidas por el viento
  sillar_arena: `float big=fb(v,3.,4),mid=fb(v+.13,8.,5),fine=fb(v+.7,72.,3),gr=n1(v*430.,430.);vec2 w=tuerce(v,5.,.16);
   float y=v.y+w.y*.45;float c1=n2(vec2(v.x*3.+w.x*4.,y*11.),vec2(3.,11.)),c2=n2(vec2(v.x*5.+w.x*6.,y*34.),vec2(5.,34.)),c3=n2(vec2(v.x*8.,y*92.),vec2(8.,92.));
   float capa=c1*.5+c2*.34+c3*.16;vec3 al=vor(v*1.+w*.3,19.);float zona=smoothstep(.54,.68,fb(v+.27,4.,4));float alv=smoothstep(.42,.12,al.x)*zona;
   vec3 A=cara(v+w,4.);float cr=grieta(v+w*1.4,3.,.016)*smoothstep(.52,.64,fb(v+.5,3.,3));float pit=hoyos(v+.2,56.,.3);
   h=.46+(big-.5)*.40+(capa-.5)*.42+(mid-.5)*.20+A.x*.13+(fine-.5)*.09+(gr-.5)*.05-alv*.24-cr*.4-pit*.08;
   t=vec3(1.)+vec3(.34,.10,-.10)*(c1-.5)*1.3+vec3(.18,.16,.14)*(c2-.5)*1.4+vec3(.22,-.02,-.16)*smoothstep(.55,.8,fb(v+.83,4.,5))+(gr-.5)*.34-vec3(.22,.24,.24)*alv;
   q=.06*alv;g=cr;b=0.;a=smoothstep(.4,.7,c1);`,

  // losa de pizarra mojada
  losa_annwn: `float big=fb(v,3.,4),mid=fb(v+.13,8.,5),fine=fb(v+.7,60.,4),gr=n1(v*380.,380.);vec2 w=tuerce(v,5.,.2);
   float te=fb(v+w,4.,4)*7.;float es=(floor(te)+smoothstep(.0,.14,fract(te)))/7.;float hi=n2(vec2(v.x*9.+v.y*5.+w.x*9.,v.y*70.-v.x*20.),vec2(630.));
   float cr=grieta(v+w,4.,.016)*smoothstep(.50,.64,fb(v+.5,3.,3));float cf=grieta(v+w*1.5+.41,12.,.04)*smoothstep(.56,.72,fb(v+.9,4.,3));
   h=.42+es*.42+(big-.5)*.10+(mid-.5)*.16+(hi-.5)*.07+(fine-.5)*.09+(gr-.5)*.03-cr*.4-cf*.16;
   t=vec3(1.)+vec3(-.10,.02,.12)*(fb(v+.44,6.,4)-.5)*2.+vec3(.34,.12,-.16)*smoothstep(.60,.78,fb(v+.83,5.,5))+vec3(.20)*smoothstep(.66,.8,hi)*.6;
   q=-.12+.10*mid;g=clamp(cr+cf*.6,0.,1.);b=smoothstep(.46,.62,fb(v+.61,5.,5));a=smoothstep(.45,.7,big);`,

  // muro de pizarra: lajas que se abren
  sillar_annwn: `float big=fb(v,3.,4),mid=fb(v+.13,8.,5),fine=fb(v+.7,56.,4),gr=n1(v*380.,380.);vec2 w=tuerce(v,5.,.14);
   float y=v.y+w.y*.6;float te=y*9.+fb(v+.4,4.,3)*2.;float fl=floor(te);float fr=fract(te);float off=n2(vec2(v.x*4.+hh(vec2(mod(fl,9.),3.))*4.,mod(fl,9.)+.5),vec2(4.,9.));
   float te2=y*31.+fb(v+.8,7.,3)*3.;float fr2=fract(te2);float of2=n2(vec2(v.x*9.,mod(floor(te2),31.)+.5),vec2(9.,31.));
   vec3 A=cara(v+w,6.);float cr=grieta(v*vec2(1.,1.)+w*1.6,4.,.02)*smoothstep(.52,.66,fb(v+.5,3.,3));
   h=.34+off*.30+of2*.14+A.x*.18+(big-.5)*.24+(mid-.5)*.20+(fine-.5)*.11+(gr-.5)*.03-.17*(1.-smoothstep(0.,.10,min(fr,1.-fr)))-.07*(1.-smoothstep(0.,.16,min(fr2,1.-fr2)))-cr*.36;
   vec3 lq=vor(v+tuerce(v+.2,24.,.03),8.);float liq=smoothstep(.36,.28,lq.x+.10*(fb(v+.4,60.,3)-.5)*3.)*step(.66,lq.z);
   t=vec3(1.)+vec3(-.12,.02,.14)*(off-.5)*1.4+vec3(.30,.10,-.14)*smoothstep(.62,.80,fb(v+.83,4.,5));t=mix(t,vec3(1.45,1.72,1.30),liq*.55);
   q=-.06+.08*liq;g=cr;b=smoothstep(.42,.60,fb(v+.61,4.,5)+.10*smoothstep(.7,.95,fr));a=smoothstep(.45,.7,big);`,

  // hierro batido: huella de martillo, cascarilla y óxido
  hierro: `float big=fb(v,3.,4),mid=fb(v+.13,10.,5),fine=fb(v+.7,64.,3);vec3 f=vor(v+tuerce(v,8.,.04),13.);
   float ox=smoothstep(.47,.60,big*.5+mid*.5+(fine-.5)*.10);float pit=max(hoyos(v,46.,.5),hoyos(v+.4,110.,.4)*.6)*ox;float cas=smoothstep(.60,.63,fb(v+.55,15.,4))*(1.-ox);
   float ray=smoothstep(.80,.90,n2(vec2(v.x*5.+v.y*3.,v.y*5.-v.x*3.)*vec2(4.,70.),vec2(350.)));
   h=.5+(mid-.5)*.18+(fine-.5)*.09+f.x*f.x*.42+ox*(.07+.10*(fine-.5))-pit*.26+cas*.05-ray*.03;
   t=mix(vec3(1.)-vec3(.26)*cas+vec3(.5)*ray*(1.-ox),vec3(1.05,.82,.62)+vec3(.55,.20,-.10)*(n1(v*60.,60.)-.4),ox);q=-.14*ray*(1.-ox)+.10*cas;g=pit;b=0.;a=ox;`,

  // tabla vieja: vetas, nudos, rajas y carcoma
  madera: `float w=fb(v,3.,4);vec2 nk=vec2(0.);float nd=9.,nid=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 p=v*vec2(2.,7.);vec2 i=floor(p)+vec2(x,y);vec2 c=mod(i,vec2(2.,7.));vec2 d=(i+h2(c)-p)*vec2(1.,.42);float q=length(d);if(q<nd&&hh(c+5.)>.45){nd=q;nk=d;nid=hh(c);}}
   float nudo=smoothstep(.20,.03,nd);float dob=.055*exp(-nd*nd*22.)*sign(nk.y+1e-4);float yy=v.y+dob+(fb(v*vec2(1.,1.)+.3,4.,3)-.5)*.05;
   float an=n2(vec2(v.x*3.+w,yy*42.),vec2(3.,42.)),ve=n2(vec2(v.x*6.+w*2.,yy*130.),vec2(6.,130.)),fi=n2(vec2(v.x*14.,yy*380.),vec2(14.,380.));
   float raja=smoothstep(.80,.90,n2(vec2(v.x*3.+w,yy*36.+7.),vec2(3.,36.)))*(1.-nudo);float cc=vor(v,26.).x;float car=smoothstep(.13,.08,cc)*step(.86,vor(v,26.).z);
   float aro=sin(nd*95.)*.5+.5;h=.55+(an-.5)*.26+(ve-.5)*.24+(fi-.5)*.10-raja*.42-car*.4+nudo*(.10+aro*.06);
   t=vec3(1.)+vec3(.40,.33,.24)*(an-.5)*1.4+vec3(.24,.20,.16)*(ve-.5)*1.5-vec3(.42,.46,.48)*nudo*(.6+.4*aro)+vec3(.16,.18,.22)*smoothstep(.55,.8,fb(v+.6,4.,4));
   q=.05*an;g=clamp(raja+car,0.,1.);b=smoothstep(.55,.7,w);a=smoothstep(.3,.8,an);`,
};

// Relieve → mapas. La oclusión mira en ocho direcciones a varias distancias: las juntas y alvéolos se hunden de verdad.
const SURF = `uniform sampler2D tH,tC;uniform float uB,uR,uM,uD;uniform vec3 uC,uC2;
layout(location=1) out highp vec4 oN;layout(location=2) out highp vec4 oO;
void main(){vec2 e=1./vec2(textureSize(tH,0));vec4 s=texture2D(tH,v);vec4 s2=texture2D(tC,v);float h=s.r;
 #define T(x,y) textureLod(tH,v+vec2(x,y)*e,0.).r
 float dx=(T(1.,0.)-T(-1.,0.))*2.+(T(1.,1.)-T(-1.,1.))+(T(1.,-1.)-T(-1.,-1.)),dy=(T(0.,1.)-T(0.,-1.))*2.+(T(1.,1.)-T(1.,-1.))+(T(-1.,1.)-T(-1.,-1.));
 vec3 n=normalize(vec3(-vec2(dx,dy)*.125*uB,1.));
 float oc=0.;for(int i=0;i<8;i++){float an=(float(i)+.5)*.7853982;vec2 d=vec2(cos(an),sin(an));float hz=0.;
  for(int k=1;k<6;k++){float r=.0011*pow(2.3,float(k));float q=textureLod(tH,v+d*r,float(k)*.8+uD).r-h;hz=max(hz,q*.085/r);}oc+=hz/sqrt(1.+hz*hz);}
 float ao=clamp(1.-oc*.125*1.25,0.,1.);
 float lo=textureLod(tH,v,3.5+uD).r,l2=textureLod(tH,v,5.5+uD).r;float peak=clamp((h-lo)*5.,0.,1.)*.6+clamp((h-l2)*2.5,0.,1.)*.5,hoyo=clamp((l2-h)*3.,0.,1.);
 float val=.70+.46*h+peak*.34;vec3 c=mix(uC,uC2,s.a*.75)*s2.rgb;c*=val*mix(1.,.28,s.g)*mix(.60,1.,ao);c=mix(c,c*vec3(.72,.62,.52),hoyo*.55);
 float r=uR+(.5-h)*.18-peak*.13+s.g*.1+(s2.a-.5);`;
const SURF_END = {
  piedra: ` float ms=s.b*clamp((l2-h)*3.4+.42+(1.-ao)*.5,0.,1.)*uM;float mn=n1(v*110.,110.)*.6+n1(v*260.,260.)*.4;vec3 mc=mix(vec3(.026,.040,.011),vec3(.105,.125,.034),mn);
 c=mix(c,mc,smoothstep(.25,.75,ms+(mn-.5)*.35)*step(.01,uM));r=mix(r,.97,ms);
 gl_FragColor=vec4(c,1.);oN=vec4(n*.5+.5,1.);oO=vec4(ao,clamp(r,.08,1.),h,1.);}`,
  hierro: ` vec3 rc=mix(vec3(.050,.022,.012),vec3(.150,.062,.026),clamp(h*1.3-.25+n1(v*50.,50.)*.35,0.,1.));c=mix(uC*val*s2.rgb,rc*s2.rgb,s.a);r=mix(uR-peak*.18+(s2.a-.5),.90,s.a);
 gl_FragColor=vec4(c*mix(.5,1.,ao),1.);oN=vec4(n*.5+.5,1.);oO=vec4(ao,clamp(r,.14,1.),1.-s.a*.85,1.);}`,
};

/** lo que lleva cada tierra; el color base se queda casi gris porque cada cantera lo tiñe después */
const LANDS = {
  norte: {
    slab: [
      'losa_norte',
      { s: 3, c: [0.15, 0.143, 0.134], c2: [0.104, 0.106, 0.11], rough: 0.8, bump: 24, moss: 0.5 },
    ],
    stone: [
      'sillar_norte',
      {
        s: 11,
        c: [0.215, 0.208, 0.198],
        c2: [0.155, 0.16, 0.17],
        rough: 0.86,
        bump: 20,
        moss: 0.7,
      },
    ],
  },
  arena: {
    slab: [
      'losa_arena',
      { s: 5, c: [0.156, 0.147, 0.138], c2: [0.118, 0.112, 0.11], rough: 0.84, bump: 22, moss: 0 },
    ],
    stone: [
      'sillar_arena',
      { s: 17, c: [0.2, 0.19, 0.178], c2: [0.155, 0.146, 0.142], rough: 0.9, bump: 20, moss: 0 },
    ],
  },
  annwn: {
    slab: [
      'losa_annwn',
      { s: 7, c: [0.13, 0.136, 0.134], c2: [0.09, 0.1, 0.104], rough: 0.7, bump: 24, moss: 0.9 },
    ],
    stone: [
      'sillar_annwn',
      { s: 13, c: [0.19, 0.198, 0.192], c2: [0.132, 0.145, 0.152], rough: 0.8, bump: 20, moss: 1 },
    ],
  },
};
const COMMON = {
  iron: ['hierro', { s: 23, c: [0.125, 0.12, 0.118], rough: 0.48, bump: 10 }],
  wood: [
    'madera',
    {
      s: 31,
      c: [0.092, 0.061, 0.039],
      c2: [0.056, 0.04, 0.029],
      rough: 0.84,
      bump: 13,
      moss: 0.25,
    },
  ],
};

/** lado en píxeles según el detalle elegido */
export const DETAIL = {
  baja: { slab: 512, stone: 512, iron: 256, wood: 256, floor: 1024, aniso: 2 },
  media: { slab: 1024, stone: 1024, iron: 512, wood: 512, floor: 2048, aniso: 4 },
  alta: { slab: 2048, stone: 2048, iron: 512, wood: 1024, floor: 3072, aniso: 8 },
  ultra: { slab: 2048, stone: 2048, iron: 1024, wood: 1024, floor: 4096, aniso: 16 },
};

/** `run(destino, fragmento, uniformes)` dibuja un cuadro entero */
export function createSurfaces(run) {
  const sets = {};
  const progs = {};
  let land = null;
  let detail = null;

  for (const k of ['slab', 'stone', 'iron', 'wood']) {
    const rt = new THREE.WebGLRenderTarget(8, 8, {
      count: 3,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
    });
    rt.textures[0].colorSpace = THREE.SRGBColorSpace;
    const [map, normalMap, orm] = rt.textures;
    sets[k] = { rt, maps: { map, normalMap, roughnessMap: orm, aoMap: orm }, key: '' };
  }

  sets.iron.maps.metalnessMap = sets.iron.maps.roughnessMap;

  function carve(k, [recipe, o], n, aniso) {
    const s = sets[k];
    const key = `${recipe}|${n}|${aniso}`;

    if (s.key === key) {
      return false;
    }

    s.key = key;
    const hrt = new THREE.WebGLRenderTarget(n, n, {
      count: 2,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
    });
    run(
      hrt,
      `${PN}layout(location=1) out highp vec4 oT;void main(){float h=0.,g=0.,b=0.,a=0.,q=0.;vec3 t=vec3(1.);${RECIPES[recipe]}gl_FragColor=vec4(h,g,b,a);oT=vec4(max(t,0.),q+.5);}`,
      { uS: { value: o.s } },
    );

    for (const t of s.rt.textures) {
      t.anisotropy = aniso;
    }

    if (s.rt.width !== n) {
      s.rt.setSize(n, n);
    } else {
      s.rt.dispose();
    }

    run(s.rt, PN + SURF + SURF_END[recipe === 'hierro' ? 'hierro' : 'piedra'], {
      uS: { value: o.s },
      tH: { value: hrt.textures[0] },
      tC: { value: hrt.textures[1] },
      uB: { value: (o.bump * n) / 512 },
      uD: { value: Math.log2(n / 1024) },
      uR: { value: o.rough },
      uM: { value: o.moss || 0 },
      uC: { value: new THREE.Vector3(...o.c) },
      uC2: { value: new THREE.Vector3(...(o.c2 || o.c)) },
    });
    hrt.dispose();
    return true;
  }

  return {
    sets,
    progs,
    get land() {
      return land;
    },
    get detail() {
      return detail;
    },
    /** talla lo que falte para esa tierra y ese detalle; no hace nada si ya está */
    use(newLand = land, newDetail = detail) {
      land = LANDS[newLand] ? newLand : 'norte';
      detail = DETAIL[newDetail] ? newDetail : 'alta';
      const D = DETAIL[detail];
      let n = 0;

      for (const [k, r] of Object.entries({ ...LANDS[land], ...COMMON })) {
        n += carve(k, r, D[k], D.aniso);
      }

      return n;
    },
  };
}
