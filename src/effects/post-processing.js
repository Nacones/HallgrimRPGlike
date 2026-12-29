// HALLGRIM — posproceso propio, sin EffectComposer: escena MSAA → (½) oclusión + aire iluminado → resplandor progresivo → UN pase final.
// setScale(s) solo cambia viewport y scissor: no recrea memoria. Todo son uniformes: cambiar de calidad no recompila.
import * as THREE from 'three';
import { WU, createMirror } from '../world/water-light.js';
import { LU } from '../world/baked-light.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const NL = 6;
const LV = 6;
// La profundidad se lee por píxel exacto. A media resolución el centro cae justo entre dos píxeles y cada gráfica
// redondea a un lado distinto: con una lectura normal la oclusión dibujaba bandas negras en el suelo.
const VP = `uniform highp sampler2D tDepth;uniform mat4 uPI;uniform vec2 uUV,uPix;
vec3 vt(ivec2 t){t=clamp(t,ivec2(0),ivec2(uPix)-1);float d=texelFetch(tDepth,t,0).x;vec4 p=uPI*vec4((vec2(t)+.5)/uPix*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
ivec2 px2(vec2 u){return ivec2(floor(u*uPix-.25));}
vec3 vp(vec2 u){return vt(px2(u));}`;
// Un solo valor inválido (NaN o infinito) se convertía en una mancha blanca al difuminar el resplandor.
const SANO =
  'vec3 sano(vec3 c){return all(greaterThanEqual(c,vec3(-6e4)))&&all(lessThanEqual(c,vec3(6e4)))?c:vec3(0.);}';
// rgb = luz dispersada en la bruma por fuegos y hechizos (integral analítica) · a = oclusión
// Niebla con volumen: se recorre el tramo del rayo que cruza la bruma baja y en cada paso se pregunta si la luna llega
// y cuánta luz de fuego hay. Lo que tapa un pilar deja su sombra en el aire.
const FOG = `uniform highp sampler2DShadow tSh;uniform sampler2D tLA,tFN;uniform mat4 uVI,uSM;uniform vec3 uMoon,uFogC;uniform float uLE,uVol,uFT,uFogK;
vec3 fog(vec3 p,float j){vec3 o=uVI[3].xyz,w=(uVI*vec4(p,1.)).xyz,d=w-o;float L=length(d);d/=L;float yt=4.6;if(d.y<0.)L=min(L,(o.y+4.)/-d.y);float lejos=smoothstep(72.,46.,L);if(lejos<=0.)return vec3(0.);w=o+d*L; // en el abismo la bruma se queda a la altura del suelo
 if(o.y>yt&&w.y>yt)return vec3(0.);
 float a=o.y>yt?(yt-o.y)/d.y:0.,s=min(L-a,11.);if(s<=0.)return vec3(0.);a=L-s;float st=s/uVol;vec3 c=vec3(0.);
 for(int i=0;i<14;i++){float fi=float(i);if(fi>=uVol)break;vec3 q=o+d*(a+(fi+j)*st);
  float n=texture2D(tFN,q.xz*.031+vec2(uFT*.006,-uFT*.004)+q.y*.02).r*.65+texture2D(tFN,q.zx*.083-vec2(uFT*.011,uFT*.003)+q.y*.05).g*.35;
  float den=exp(-max(q.y,0.)*.52)*smoothstep(.30,.72,n)*2.2+.04;if(den<.075){c+=uFogC*den;continue;}vec4 m=uSM*vec4(q,1.);vec3 u=m.xyz/m.w;
  float lit=any(lessThan(u.xy,vec2(0.)))||any(greaterThan(u.xy,vec2(1.)))||u.z>1.?1.:texture(tSh,vec3(u.xy,u.z-.002));
  vec2 lu=q.xz/uLE+.5,le=step(abs(lu-.5),vec2(.47));vec3 la=texture2D(tLA,lu).rgb*exp(-max(q.y-.6,0.)*.75)*le.x*le.y;la/=1.+dot(la,vec3(.35));c+=(uMoon*lit+uFogC+la*.045)*den;}
 return c*st*uFogK*lejos;}`;
const AIR = `${VP}${SANO}${FOG}uniform vec2 uP;uniform float uN,uAO;uniform vec4 uL[${NL}];uniform vec3 uC[${NL}];varying vec2 v;
void main(){ivec2 T=px2(v);vec3 p=vt(T);float ao=1.;
 if(uAO>0.){
  vec3 r=vt(T+ivec2(1,0))-p,l=p-vt(T-ivec2(1,0)),t=vt(T+ivec2(0,1))-p,b=p-vt(T-ivec2(0,1));
  vec3 n=cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b);n/=max(length(n),1e-9);
  float a=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2831853,occ=0.,w=0.;
  vec2 R=uP*.5/-p.z;
  for(int i=0;i<10;i++){float fi=float(i);if(fi>=uN)break;float k=(fi+.5)/uN;float an=a+fi*2.39996;k=mix(.05,.75,k*k);
   vec3 d=vp(v+vec2(cos(an),sin(an))*R*k)-p;float l2=dot(d,d);
   occ+=max(0.,dot(d,n)*inversesqrt(l2+1e-4)-.1)*(1.-smoothstep(.25,1.4,l2));}
  ao=clamp(1.-occ*2.35/uN,0.,1.);}
 float L=length(p);vec3 rd=p/L,air=vec3(0.);
 for(int i=0;i<${NL};i++){if(uL[i].w<=0.)continue;vec3 q=uL[i].xyz;float b=dot(q,rd);float h2=max(dot(q,q)-b*b,.0)+.12;float h=sqrt(h2);
  float I=(atan((L-b)/h)+atan(b/h))/h;float f=smoothstep(uL[i].w,0.,h);air+=uC[i]*I*f*f;}
 if(uVol>0.)air+=fog(p,fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))));
 gl_FragColor=vec4(sano(air),ao>=0.&&ao<=1.?ao:1.);}`;
const BLUR = `${VP}uniform sampler2D tS;uniform vec2 uPx;varying vec2 v;
void main(){float z=vp(v).z;vec4 s=vec4(0.);float w=0.;
 for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 u=v+(vec2(x,y)-1.5)*uPx;float k=1./(.02+abs(vp(u).z-z));s+=texture2D(tS,u*uUV)*k;w+=k;}
 gl_FragColor=s/w;}`;
const CL = `${SANO}uniform sampler2D tS;uniform vec2 uPx,uMax;varying vec2 v;vec3 S(vec2 o){return sano(textureLod(tS,min(v*uMax+o*uPx,uMax-uPx*.5),0.).rgb);}`;
const DOWN = `${CL}uniform float uTh;float kw(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b)));}
void main(){vec3 a=S(vec2(-2.,-2.)),b=S(vec2(0.,-2.)),c=S(vec2(2.,-2.)),d=S(vec2(-2.,0.)),e=S(vec2(0.)),f=S(vec2(2.,0.)),g=S(vec2(-2.,2.)),h=S(vec2(0.,2.)),i=S(vec2(2.,2.)),j=S(vec2(-1.,-1.)),k=S(vec2(1.,-1.)),l=S(vec2(-1.,1.)),m=S(vec2(1.,1.));vec3 o;
 if(uTh>0.){vec3 q0=(j+k+l+m)*.25,q1=(a+b+d+e)*.25,q2=(b+c+e+f)*.25,q3=(d+e+g+h)*.25,q4=(e+f+h+i)*.25;
  float w0=kw(q0)*.5,w1=kw(q1)*.125,w2=kw(q2)*.125,w3=kw(q3)*.125,w4=kw(q4)*.125;o=(q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4);
  float br=max(o.r,max(o.g,o.b));float s=clamp(br-uTh+.35,0.,.7);s=s*s/1.4;o*=max(s,br-uTh)/max(br,1e-4);o=min(o,vec3(14.));}
 else o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;
 gl_FragColor=vec4(max(o,0.),1.);}`;
const UP = `${CL}uniform float uK;void main(){vec3 o=S(vec2(0.))*4.+(S(vec2(-1.,0.))+S(vec2(1.,0.))+S(vec2(0.,-1.))+S(vec2(0.,1.)))*2.+S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.));gl_FragColor=vec4(o/16.*uK,1.);}`;
const FINAL = `uniform sampler2D tS,tB,tA;${VP}${SANO}uniform vec2 uPx,uBM,uAPx,uAUV,uRes;uniform float uBloom,uAO,uAir,uSharp,uFxaa,uExp,uTime,hurt,slow,flash,uHN,uAsp;
uniform vec4 uH[8];uniform float uHI[8];uniform vec3 uLift,uGain,uMidC;uniform float uSat;varying vec2 v;
vec3 S(vec2 u){return sano(textureLod(tS,clamp(u*uUV,uPx*.5,uUV-uPx*.5),0.).rgb);}
vec3 tw(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 ti(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.002);}
vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
vec3 aces(vec3 c){const mat3 i=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);return clamp(o*rrt(i*(c*uExp/.6)),0.,1.);}
vec3 toSRGB(vec3 c){return mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 u=v,d=v-.5;float r2=dot(d,d);vec2 px=uPx/uUV;
 if(uHN>0.)for(int i=0;i<8;i++){if(float(i)>=uHN)break;vec2 q=(v-uH[i].xy)*vec2(uAsp,1.);float r=length(q)/uH[i].z;if(r<1.){float k=(1.-r)*(1.-r);
   float w=.55+.45*sin(r*17.-uTime*13.+q.y*60.);u-=normalize(q+1e-5)*vec2(1./uAsp,1.)*k*smoothstep(0.,.25,r)*w*uHI[i]*.011;}}
 vec3 c=S(u);float ca=.0011+slow*.013+hurt*.006;vec2 cd=d*r2*4.*ca;
 vec3 n=S(u+vec2(0.,px.y)),s=S(u-vec2(0.,px.y)),e=S(u+vec2(px.x,0.)),w=S(u-vec2(px.x,0.));
 if(dot(cd,cd)>px.x*px.x*.04){c.r=S(u-cd).r;c.b=S(u+cd).b;}
 vec3 tc=tw(c),tn=tw(n),ts=tw(s),te=tw(e),tW=tw(w);const vec3 Y=vec3(.299,.587,.114);
 if(uFxaa>.5){float ln=dot(tn,Y),ls=dot(ts,Y),le=dot(te,Y),lw=dot(tW,Y),lc=dot(tc,Y);float mx=max(lc,max(max(ln,ls),max(le,lw))),mn=min(lc,min(min(ln,ls),min(le,lw)));
  if(mx-mn>max(.015,mx*.12)){vec2 g=vec2(ln-ls,-(le-lw));g=normalize(g+1e-5)*px;vec3 a=tw(S(u+g*.5)),b=tw(S(u-g*.5)),a2=tw(S(u+g*1.5)),b2=tw(S(u-g*1.5));tc=mix(tc,(a+b)*.35+(a2+b2)*.15,.8);}}
 vec3 lo=min(tc,min(min(tn,ts),min(te,tW))),hi=max(tc,max(max(tn,ts),max(te,tW)));vec3 am=sqrt(clamp(min(lo,1.-hi)/max(hi,1e-3),0.,1.));
 vec3 wg=-am*uSharp;tc=clamp((tc+(tn+ts+te+tW)*wg)/(1.+4.*wg),0.,.998);c=ti(tc);
 float lum=max(c.r,max(c.g,c.b));
 if(uAO+uAir>0.){float z=vp(u).z;vec4 A=vec4(0.);float W=0.;vec2 g=u/uAPx-.5,f=fract(g);g=(floor(g)+.5)*uAPx;
  for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec2 q=g+o*uAPx;float k=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y)/(.03+abs(vp(q).z-z))+1e-5;A+=textureLod(tA,q*uAUV,0.)*k;W+=k;}A/=W;
  float ao=mix(1.,A.a,uAO*(1.-smoothstep(.5,1.7,lum))*clamp(textureLod(tS,clamp(u*uUV,uPx*.5,uUV-uPx*.5),0.).a,0.,1.));c*=mix(vec3(ao),vec3(1.),vec3(.16,.09,.06)*(1.-ao)*2.);c+=A.rgb*uAir;}
 c+=textureLod(tB,min(v*uBM,uBM),0.).rgb*uBloom;
 c=toSRGB(aces(c));float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(l),c,uSat);
 c+=uLift*(1.-smoothstep(0.,.42,l));c*=mix(vec3(1.),uMidC,smoothstep(.05,.3,l)*(1.-smoothstep(.35,.8,l)));c*=mix(vec3(1.),uGain,smoothstep(.3,.9,l));
 c=mix(c,c*c*(3.-2.*c),.24);
 c=mix(c,vec3(l)*vec3(.82,.92,1.1),slow*.7);
 c*=1.-smoothstep(.13,.62,r2*(1.+hurt*.4))*.55;
 float ed=smoothstep(.06,.42,r2);c=mix(c,vec3(.36,.015,.01)+c*.25,clamp(hurt*(ed*.95+.08),0.,1.));
 c=mix(c,vec3(1.,.96,.88),clamp(flash,0.,1.)*.85);
 float gt=floor(uTime*24.);float g=ign(gl_FragCoord.xy+gt*vec2(5.588,3.17))+ign(gl_FragCoord.yx+gt*vec2(2.31,7.7)+31.)-1.;c+=g*(.021*(1.-l*.65));
 gl_FragColor=vec4(c,1.);}`;

/** sombras sueltas: tamaño del mapa y si las hogueras también proyectan */
export const SHADOWS = {
  baja: { sh: 1024, point: false },
  media: { sh: 2048, point: false },
  alta: { sh: 3072, point: false },
  ultra: { sh: 4096, point: true },
};

const Q = {
  // msaa, sombra, AO (muestras), nitidez, fxaa, tope de dpr
  ultra: {
    msaa: 4,
    sh: 4096,
    ao: 10,
    vol: 12,
    ref: [0.5, 1],
    sharp: 0.13,
    fxaa: 0,
    cap: 2,
    point: true,
    heat: true,
  },
  alta: {
    msaa: 2,
    sh: 2048,
    ao: 6,
    vol: 7,
    ref: [0.34, 2],
    sharp: 0.12,
    fxaa: 1,
    cap: 1.25,
    heat: true,
  },
  media: { msaa: 0, sh: 2048, ao: 0, sharp: 0.1, fxaa: 1, cap: 1, heat: true },
  baja: { msaa: 0, sh: 1024, ao: 0, sharp: 0.08, fxaa: 1, cap: 0.8 },
};

export function createPost(renderer, scene, camera) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace; // el tonemapping real va en el pase final
  const HF = THREE.HalfFloatType;
  const mkRT = (o = {}) =>
    new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, ...o });
  const main = mkRT({
    depthBuffer: true,
    samples: 4,
    depthTexture: new THREE.DepthTexture(4, 4),
  });
  const airA = mkRT();
  const airB = mkRT();
  const down = [];
  const up = [];
  const small = {}; // media precisión: con 11 bits el resplandor hacía bandas en lo oscuro

  for (let i = 0; i < LV; i++) {
    down.push(mkRT(small));

    if (i < LV - 1) {
      up.push(mkRT(small));
    }
  }

  const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
  const U = (value) => ({ value });
  const quad = new FullScreenQuad();
  const mat = (f, uniforms, o = {}) =>
    new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: f,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      ...o,
    });
  const uD = U(main.depthTexture);
  const uPI = U(null);
  const uUV = U(V2(1, 1));
  const uPix = U(V2(1, 1)); // tamaño útil de la escena en píxeles
  const uA = U(airB.texture);
  const Lp = Array.from({ length: NL }, () => new THREE.Vector4());
  const Lc = Array.from({ length: NL }, () => new THREE.Vector3());
  const mAir = mat(AIR, {
    tDepth: uD,
    uPI,
    uUV,
    uPix,
    uP: U(V2()),
    uN: U(8),
    uAO: U(1),
    uL: U(Lp),
    uC: U(Lc),
    tSh: U(null),
    tLA: LU.tLA,
    uLE: LU.uLE,
    uVI: U(camera.matrixWorld),
    uSM: U(new THREE.Matrix4()),
    uMoon: U(new THREE.Vector3()),
    uFogC: U(new THREE.Vector3()),
    tFN: U(null),
    uVol: U(0),
    uFT: U(0),
    uFogK: U(0),
  });
  const mirror = createMirror(renderer, scene, camera, LU);
  /** lo que el jugador deja encendido en Opciones */
  const wish = { reflejos: true, niebla: true };
  const mBlur = mat(BLUR, {
    tDepth: uD,
    uPI,
    uUV,
    uPix,
    tS: U(airA.texture),
    uPx: U(V2()),
  });
  const mDown = mat(DOWN, {
    tS: U(null),
    uPx: U(V2()),
    uMax: U(V2(1, 1)),
    uTh: U(0),
  });
  const mUp = mat(
    UP,
    { tS: U(null), uPx: U(V2()), uMax: U(V2(1, 1)), uK: U(1) },
    {
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      transparent: true,
    },
  );
  const mCopy = mat(UP, {
    tS: U(null),
    uPx: U(V2()),
    uMax: U(V2(1, 1)),
    uK: U(1),
  });
  const Hh = Array.from({ length: 8 }, () => new THREE.Vector4());
  const mF = mat(FINAL, {
    tS: U(main.texture),
    tB: U(up[0].texture),
    tA: uA,
    tDepth: uD,
    uPI,
    uUV,
    uPix,
    uPx: U(V2()),
    uBM: U(V2(1, 1)),
    uAPx: U(V2()),
    uAUV: U(V2(1, 1)),
    uRes: U(V2()),
    uBloom: U(0.09),
    uAO: U(0.9),
    uAir: U(1),
    uSharp: U(0.13),
    uFxaa: U(0),
    uExp: U(1),
    uTime: U(0),
    hurt: U(0),
    slow: U(0),
    flash: U(0),
    uHN: U(0),
    uAsp: U(1),
    uH: U(Hh),
    uHI: U(new Float32Array(8)),
    uLift: U(new THREE.Vector3(-0.006, 0.003, 0.016)),
    uGain: U(new THREE.Vector3(1.05, 1, 0.94)),
    uMidC: U(new THREE.Vector3(1, 1, 1)),
    uSat: U(0.97),
  });
  const u = mF.uniforms;
  const s0 = renderer.getSize(V2());
  let W = s0.x;
  let H = s0.y;
  let DPR = renderer.getPixelRatio();
  let wide = false;
  let q = Q.alta;
  let scale = 1;
  let aoOn = true;
  let fw = 4;
  let fh = 4;
  let pw = 0;
  let ph = 0;

  const view = (rt, w, h) => {
    rt.viewport.set(0, 0, w, h);
    rt.scissor.set(0, 0, w, h);
    rt.scissorTest = w < rt.width || h < rt.height;
  };

  const lw = (rt) => rt.viewport.z / rt.width;
  const lh = (rt) => rt.viewport.w / rt.height;

  function layout() {
    // tamaños útiles dentro de los destinos ya creados
    const w = Math.max(8, Math.round(fw * scale));
    const h = Math.max(8, Math.round(fh * scale));
    const hw = Math.ceil(w / 2);
    const hh = Math.ceil(h / 2);
    view(main, w, h);
    view(airA, hw, hh);
    view(airB, hw, hh);

    for (let i = 0, a = hw, b = hh; i < LV; i++) {
      view(down[i], a, b);

      if (i < LV - 1) {
        view(up[i], a, b);
      }

      a = Math.max(2, Math.ceil(a / 2));
      b = Math.max(2, Math.ceil(b / 2));
    }

    uUV.value.set(w / fw, h / fh);
    uPix.value.set(w, h);
    u.uPx.value.set(1 / fw, 1 / fh);
    u.uAPx.value.set(1 / hw, 1 / hh);
    u.uAUV.value.set(lw(airB), lh(airB));
    u.uBM.value.set(lw(up[0]), lh(up[0]));
    u.uAsp.value = w / h;
  }

  function setSize(w, h, dpr = DPR) {
    W = w;
    H = h;
    DPR = dpr;
    const d = Math.min(dpr, q.cap);
    renderer.setPixelRatio(d);
    renderer.setSize(w, h, false);
    fw = Math.max(8, Math.floor(w * d));
    fh = Math.max(8, Math.floor(h * d));

    if (fw !== pw || fh !== ph) {
      pw = fw;
      ph = fh;
      main.setSize(fw, fh);
      let a = Math.ceil(fw / 2);
      let b = Math.ceil(fh / 2);
      airA.setSize(a, b);
      airB.setSize(a, b);

      for (let i = 0; i < LV; i++) {
        down[i].setSize(a, b);

        if (i < LV - 1) {
          up[i].setSize(a, b);
        }

        a = Math.max(2, Math.ceil(a / 2));
        b = Math.max(2, Math.ceil(b / 2));
      }
    }

    u.uRes.value.set(fw, fh);
    layout();
  }

  /** en `alta` el FXAA ya suaviza los bordes: con el cielo abierto sobra el multimuestreo */
  function antialias() {
    const n = wide && q.trim ? 0 : q.msaa;

    if (main.samples !== n) {
      main.samples = n;
      main.dispose();
    }
  }

  /** escenas a cielo abierto, las más caras del juego */
  function openSky(v) {
    if (v !== wide) {
      wide = v;
      antialias();
    }
  }

  /** `over`: ajustes que el jugador puso a mano por encima del nivel */
  function quality(name, over = {}) {
    const base = Q[name] || Q.alta;
    q = {
      ...base,
      ...over,
      plain: base === Q.baja,
      trim: base === Q.alta && over.msaa === undefined,
    };
    antialias();

    u.uSharp.value = q.sharp;
    u.uFxaa.value = q.fxaa;
    mAir.uniforms.uN.value = q.ao || 1;
    mirror.set(...(wish.reflejos && q.ref ? q.ref : [0]));
    scene.userData.setShadowQuality?.(q.sh, !!q.point);
    setSize(W, H, DPR);
  }

  const pass = (m, rt) => {
    quad.material = m;
    renderer.setRenderTarget(rt);
    quad.render(renderer);
  };

  const tv = new THREE.Vector3();

  function render(rdt = 0.016) {
    u.uTime.value = (u.uTime.value + rdt) % 100;
    const ac = renderer.autoClear;
    const sa = renderer.shadowMap.autoUpdate;
    renderer.autoClear = true;
    mirror.update(fw * scale, fh * scale, !!scene.userData.mirror);
    renderer.setRenderTarget(main);
    renderer.render(scene, camera);
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    uPI.value = camera.projectionMatrixInverse;
    const P = camera.projectionMatrix.elements;
    // bruma iluminada
    const air = scene.userData.air;
    let any = false;

    for (let i = 0; i < NL; i++) {
      const l = air?.[i];

      if (l && l.k > 0.001) {
        tv.copy(l.p).applyMatrix4(camera.matrixWorldInverse);
        Lp[i].set(tv.x, tv.y, tv.z, l.r);
        Lc[i].set(l.c.r * l.k, l.c.g * l.k, l.c.b * l.k);
        any = true;
      } else {
        Lp[i].w = 0;
      }
    }

    const moon = scene.userData.moon;
    const sh = moon?.shadow.map?.depthTexture;
    const fg = scene.userData.fog;
    const vol = wish.niebla && fg && sh && scene.userData.noise ? q.vol || 0 : 0;
    const M = mAir.uniforms;
    M.uVol.value = wide ? Math.min(vol, 6) : vol;

    if (vol) {
      M.tSh.value = sh;
      M.tFN.value = scene.userData.noise;
      M.uSM.value.copy(moon.shadow.matrix);
      const k = moon.intensity * 0.0135;
      M.uMoon.value.set(moon.color.r * k, moon.color.g * k, moon.color.b * k);
      M.uFogC.value.set(...(fg.warm ? [0.003, 0.0022, 0.0015] : [0.0014, 0.0019, 0.0028]));
      M.uFT.value = WU.uWt.value;
      M.uFogK.value = fg.k * 0.42;
      any = true;
    }

    const ao = aoOn && q.ao > 0;
    u.uAO.value = ao ? 0.92 : 0;
    u.uAir.value = any && !q.plain ? 1 : 0;
    mAir.uniforms.uAO.value = ao ? 1 : 0;

    if (u.uAO.value + u.uAir.value > 0) {
      mAir.uniforms.uP.value.set(P[0], P[5]);
      pass(mAir, airA);
      mBlur.uniforms.uPx.value.copy(u.uAPx.value);
      pass(mBlur, airB);
    }

    // resplandor
    let src = main;

    for (let i = 0; i < LV; i++) {
      const m = mDown.uniforms;
      m.tS.value = src.texture;
      m.uPx.value.set(1 / src.width, 1 / src.height);
      m.uMax.value.set(lw(src), lh(src));
      m.uTh.value = i ? 0 : 1.05;
      pass(mDown, down[i]);
      src = down[i];
    }

    for (let i = LV - 2; i >= 0; i--) {
      const c = mCopy.uniforms;
      const m = mUp.uniforms;
      const d = down[i];
      const s = i === LV - 2 ? down[LV - 1] : up[i + 1];
      c.tS.value = d.texture;
      c.uPx.value.set(1 / d.width, 1 / d.height);
      c.uMax.value.set(lw(d), lh(d));
      pass(mCopy, up[i]);
      m.tS.value = s.texture;
      m.uPx.value.set(1 / s.width, 1 / s.height);
      m.uMax.value.set(lw(s), lh(s));
      m.uK.value = 0.92;
      pass(mUp, up[i]);
    }

    // distorsión de calor/ondas publicada por fx
    const ht = scene.userData.heat;
    let n = 0;

    if (ht && q.heat) {
      for (let i = 0; i < ht.n && i < 8; i++) {
        tv.set(ht.pos[i * 4], ht.pos[i * 4 + 1], ht.pos[i * 4 + 2]).applyMatrix4(
          camera.matrixWorldInverse,
        );
        const z = -tv.z;
        const rr = (ht.pos[i * 4 + 3] * P[5] * 0.5) / Math.max(z, 1);
        tv.applyMatrix4(camera.projectionMatrix);

        if (Math.abs(tv.x) < 1.6 && Math.abs(tv.y) < 1.6 && ht.I[i]) {
          Hh[n].set(tv.x * 0.5 + 0.5, tv.y * 0.5 + 0.5, rr, 0);
          u.uHI.value[n++] = ht.I[i];
        }
      }
    }

    u.uHN.value = n;
    const g = scene.userData.grade;

    if (g) {
      u.uLift.value.copy(g.lift);
      u.uGain.value.copy(g.gain);
      u.uMidC.value.copy(g.mid);
      u.uSat.value = g.sat;
    }

    pass(mF, null);
    renderer.autoClear = ac;
    renderer.shadowMap.autoUpdate = sa;
  }

  quality('alta');
  return {
    main,
    setSize,
    quality,
    openSky,
    render,
    /** resolución dinámica 0.5..1 sin recrear destinos */
    setScale(s) {
      s = Math.min(1, Math.max(0.5, s));

      if (Math.abs(s - scale) > 0.004) {
        scale = s;
        layout();
      }
    },
    get scale() {
      return scale;
    },
    set(k, v) {
      if (k === 'exposure') {
        u.uExp.value = v;
      } else if (k === 'bloom') {
        u.uBloom.value = v;
      } else if (k === 'ao') {
        aoOn = !!v;
      } else if (k in wish) {
        wish[k] = !!v;
        mirror.set(...(wish.reflejos && q.ref ? q.ref : [0]));
      } else if (k === 'sharp') {
        u.uSharp.value = v;
      } else if (u[k]) {
        u[k].value = v;
      }
    },
    debug: {
      mF,
      mAir,
      get memMB() {
        const px = fw * fh;
        return (
          (px * (8 * (q.msaa || 0) + 4 * (q.msaa || 0) + 12) +
            (px / 4) * 16 +
            (px / 4) * 1.33 * 16) /
          1048576
        );
      },
    },
  };
}
