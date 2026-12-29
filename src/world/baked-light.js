// HALLGRIM — luz horneada. Todas las luces fijas de una sala (fuego, velas, lava, ventanales, setas…) se calculan UNA vez, con sus sombras, en un mapa visto desde arriba:
// textura A = color de la luz + oclusión de contacto; textura B = dirección dominante y a qué distancia está la fuente. Suelo, muros, objetos y personajes la leen con dos muestras, cueste lo que cueste la sala.
import * as THREE from 'three';
import { CAUSTIC, MIRROR, NW, WU } from './water-light.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const NLAMP = 40;
export const NCOL = 48;
export const NCH = 7;
export const SIZE = 512;

const V4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
black.needsUpdate = true;

export const LU = {
  tLA: { value: black },
  tLB: { value: black },
  uLE: { value: 40 },
  uVI: { value: new THREE.Matrix4() },
  uLK: { value: 1 },
  uCh: { value: V4(NCH) },
  uChN: { value: 0 },
  uHe: { value: new THREE.Vector4(0, 0, 0, 0.7) },
  /** rebote suave junto al héroe y contraluz: toman el color del cielo de cada sala */
  uHC: { value: new THREE.Vector3(0.8, 0.88, 1) },
  uCielo: { value: new THREE.Vector3(0.17, 0.22, 0.35) },
};

const PARS = `uniform sampler2D tLA,tLB;uniform mat4 uVI;uniform float uLE,uLK;uniform vec4 uHe;uniform vec3 uHC,uCielo;uniform vec4 uWa[${NW}];uniform int uWn;vec3 gLa=vec3(0.),gLd=vec3(0.,1.,0.);${CAUSTIC}`;
const FLOORPARS = `uniform vec4 uCh[${NCH}];uniform int uChN;${MIRROR}`;
const body = (
  floor,
) => `{ vec3 lW=(uVI*vec4(-vViewPosition,1.)).xyz,lN=normalize((uVI*vec4(normal,0.)).xyz),lV=normalize(uVI[3].xyz-lW);
 vec2 lu=(lW.xz${floor ? '' : '+lN.xz*.55'})/uLE+.5;vec4 la=texture2D(tLA,lu);vec4 lb4=texture2D(tLB,lu);vec3 lb=lb4.xyz;vec3 hq=uHe.xyz-lW;float hd2=dot(hq,hq);reflectedLight.directDiffuse+=uHC*uHe.w*max(0.,1.-hd2*.042)*(.35+.65*max(0.,dot(lN,hq*inversesqrt(hd2+.01))))*material.diffuseContribution;float conf=length(lb);vec3 lD=lb/max(conf,.001);
 // dónde está la llama que más alumbra este punto: a la altura de cada cosa la luz llega desde ahí y con su distancia
 vec3 lF=vec3(lW.x,0.,lW.z)+lD*lb4.w;float cal=smoothstep(.12,.6,(la.r-la.b)/max(la.r,.001)),fas=lF.x*1.7+lF.z*2.3;
 la.rgb*=1.+cal*(.045*sin(uWt*9.1+fas)+.035*sin(uWt*21.7+fas*1.9)+.03*sin(uWt*4.3+fas*.7));
 ${
   floor
     ? `float sh=1.;vec2 hd=lD.xz/max(length(lD.xz),.01);float sl=length(lD.xz)/max(lD.y,.22);
 for(int i=0;i<${NCH};i++){if(i>=uChN)break;vec2 q=lW.xz-uCh[i].xy;if(dot(q,q)>20.)continue;float r=uCh[i].z,al=-dot(q,hd),pe=abs(q.x*hd.y-q.y*hd.x),L=uCh[i].w*sl;
  float s=smoothstep(r+.10+max(al,0.)*.16,r*.30,pe)*smoothstep(-r*1.1,r*.4,al)*smoothstep(L+r,L*.25,al);sh*=1.-s*.78*smoothstep(.25,.8,conf);}
 la.rgb*=sh;reflectedLight.indirectDiffuse*=la.a;reflectedLight.directDiffuse*=mix(1.,la.a,.6);`
     : 'reflectedLight.directDiffuse+=uCielo*max(0.,dot(lN,vec3(-.70,.46,-.54)))*material.diffuseContribution;vec3 lT=lF-lW;float lr=max(length(lT),.35);la.rgb*=mix(mix(1.35,.42,smoothstep(1.6,6.5,lW.y)),clamp((1.+.42*lb4.w*lb4.w)/(1.+.42*lr*lr),.05,2.7),smoothstep(.25,.7,conf));lD=mix(lD,lT/lr,smoothstep(.25,.7,conf));lD/=max(length(lD),.001);'
 }
 float nd=dot(lN,lD);nd=mix(.42+.30*lN.y,max(0.,nd*${floor ? '.86+.14' : '.72+.28'}),conf);
 vec3 Hh=normalize(lD+lV+vec3(0.,1e-4,0.));float gl=1.-roughnessFactor,sp=pow(max(0.,dot(lN,Hh)),mix(10.,150.,gl*gl))*(.10+2.6*gl*gl)*conf;${floor ? 'reflectedLight.indirectSpecular+=(la.rgb*.16+vec3(.020,.026,.036))*gWet*(.35+.65*pow(1.-max(0.,dot(lN,lV)),2.));if(uRS>0.&&gWet>.03)reflectedLight.indirectSpecular+=mirror(lW.xz,lN.xz*.05)*smoothstep(.03,.7,gWet)*(.55+.45*pow(1.-max(0.,dot(lN,lV)),3.));' : ''}
 gLa=la.rgb*uLK;gLd=normalize((vec4(lD,0.)*uVI).xyz+vec3(0.,0.,1e-4));
 // cáusticas: el agua devuelve luz al suelo, los muros y los cuerpos que tiene cerca
 for(int i=0;i<${NW};i++){if(i>=uWn)break;vec2 cq=max(abs(lW.xz-uWa[i].xy)-uWa[i].zw,vec2(0.));float cd=length(cq)+max(lW.y,0.)*.45;if(cd>2.8)continue;
  float ck=smoothstep(2.8,.15,cd)*${floor ? '1.' : '(.35+.65*clamp(.55-lN.y*.6,0.,1.))'};reflectedLight.directDiffuse+=caustic(lW.xz+lW.y*vec2(.55,.8))*ck*(la.rgb*.5+vec3(.03,.05,.06))*material.diffuseContribution;}
 reflectedLight.directDiffuse+=la.rgb*uLK*nd*material.diffuseContribution;reflectedLight.directSpecular+=la.rgb*uLK*sp*mix(vec3(.10),material.specularColorBlended*2.2,metalnessFactor); }`;

function patch(s, m) {
  if (
    s.fragmentShader.includes('tLA') ||
    !s.fragmentShader.includes('#include <lights_fragment_end>')
  ) {
    return;
  }

  const floor = m.name === 'suelo';

  for (const k in LU) {
    s.uniforms[k] = LU[k];
  }

  for (const k in WU) {
    s.uniforms[k] = WU[k];
  }

  s.fragmentShader =
    PARS +
    (floor ? FLOORPARS : '') +
    '\n' +
    s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n' + body(floor),
    );
}

// Todos los MeshStandardMaterial, presentes y futuros, leen el mapa sin que cada módulo tenga que saberlo.
{
  const P = THREE.MeshStandardMaterial.prototype;
  Object.defineProperty(P, 'onBeforeCompile', {
    configurable: true,
    get() {
      const m = this;
      const f = m._obc;

      return (s, r) => {
        f?.call(m, s, r);
        patch(s, m);
      };
    },
    set(f) {
      this._obc = f;
    },
  });

  P.customProgramCacheKey = function () {
    return (this._obc ? this._obc.toString() : '') + '|luz';
  };
}

const FS = `precision highp float;layout(location=0) out vec4 A;layout(location=1) out vec4 B;in vec2 v;uniform float uE;uniform vec2 uH;uniform int nL,nC,nG;
uniform vec4 L[${NLAMP}],K[${NLAMP}],C[${NCOL}],G[16],GK[16],GX[16];
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float occ(vec2 p,vec3 l){float o=1.;vec2 d=l.xz-p;float D=dot(d,d);if(D<.01)return 1.;for(int i=0;i<${NCOL};i++){if(i>=nC)break;vec4 c=C[i];vec2 q=c.xy-p;float t=clamp(dot(q,d)/D,0.,1.);if(length(l.xz-c.xy)<c.z+.25)continue;if(length(q)<c.z*.8)continue;float hh=l.y*t;if(t<=0.||hh>c.w)continue;float e=length(q-d*t);
  float pen=.10+.5*length(q)/(length(q)+length(d)*(1.-t)+.5);o*=1.-(1.-smoothstep(c.z*.86-pen*.35,c.z*.86+pen,e))*smoothstep(c.w,c.w*.7,hh);}return o;}
void main(){vec2 p=(v-.5)*uE;vec3 sum=vec3(0.),dir=vec3(0.);float tot=0.,lej=0.;
 for(int i=0;i<${NLAMP};i++){if(i>=nL)break;vec3 l=L[i].xyz;vec3 d=vec3(l.x-p.x,l.y,l.z-p.y);float d2=dot(d,d),R=L[i].w;if(d2>R*R)continue;float dl=sqrt(d2),w=1.-pow(dl/R,4.);float a=w*w/(1.+d2*.42)*(.30+.70*l.y/dl);
  if(a*K[i].a<.002)continue;a*=K[i].a*mix(.10,1.,occ(p,l));vec3 c=K[i].rgb*a;sum+=c;float y=dot(c,vec3(.3,.6,.1));dir+=d/dl*y;tot+=y;lej+=dl*y;}
 // ventanales proyectados: G=x,z,ángulo,tipo · GX=ancho,largo,suavidad,semilla
 for(int i=0;i<16;i++){if(i>=nG)break;vec2 q=p-G[i].xy;float a=G[i].z,ca=cos(a),sa=sin(a);q=vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca);vec2 s=GX[i].xy;float f=GX[i].z;vec2 e=smoothstep(s+f,s-f,abs(q));float k=e.x*e.y;if(k<=0.)continue;vec3 c=GK[i].rgb;int T=int(G[i].w+.5);
  if(T==1){vec2 u=q/s;float m=smoothstep(.02,.07,abs(u.x))*smoothstep(.02,.05,abs(fract(u.y*1.5+.5)-.5));float ar=1.-smoothstep(.9,1.05,length(vec2(u.x,max(0.,(-u.y-.45)*1.8))));k*=mix(.18,1.,m)*ar;}
  else if(T==2){vec2 u=q/s;float r=length(u);if(r>1.)k=0.;float an=atan(u.y,u.x),n=r<.36?6.:12.;float id=floor(an/6.2832*n)+(r<.36?0.:20.);float hh=h1(vec2(id,GX[i].w));vec3 pal=hh<.34?vec3(1.,.13,.10):hh<.6?vec3(.45,.16,1.):hh<.8?vec3(.10,.42,1.):vec3(1.,.62,.14);c*=pal*1.5;
   float le=smoothstep(.0,.05,abs(fract(an/6.2832*n+.5)-.5)*r)*smoothstep(.02,.05,abs(r-.36))*smoothstep(1.,.95,r)*smoothstep(.02,.05,abs(r-.12));k*=mix(.05,1.,le);}
  else if(T==3){float r=length(q/s);k=smoothstep(1.,1.-f,r);k*=.75+.25*smoothstep(.3,.6,abs(sin(atan(q.y,q.x)*4.)));}
  else if(T==4){vec2 u=fract(q/.62)-.5;k*=smoothstep(.40,.33,max(abs(u.x),abs(u.y)));}
  c*=k*GK[i].a;sum+=c;float y=dot(c,vec3(.3,.6,.1));dir+=normalize(vec3(-.42,1.05,-.36))*y;tot+=y;lej+=14.*y;}
 float ao=1.;for(int i=0;i<${NCOL};i++){if(i>=nC)break;float e=length(p-C[i].xy)-C[i].z;ao*=1.-.62*exp(-max(e,0.)*2.1)*smoothstep(0.,1.4,C[i].w);}
 ao*=1.-.55*exp(-max(0.,p.x+uH.x)*1.05);ao*=1.-.55*exp(-max(0.,p.y+uH.y)*1.05);ao*=1.-.25*exp(-max(0.,uH.x-p.x)*1.4);ao*=1.-.25*exp(-max(0.,uH.y-p.y)*1.4);
 A=vec4(sum*mix(.55,1.,ao),ao);B=vec4(dir/max(tot,.0005),lej/max(tot,.0005));}`;
let rt = null;
let quad = null;
let mat = null;
const tc = new THREE.Color();

/** lamps:[{x,y,z,c,i,r}] · gobos:[{x,z,w,l,a,t,c,i,s}] (t: 0 liso 1 ojiva 2 rosetón 3 óculo 4 reja) · cols:[{x,z,r,h}] */
export function bakeLight(
  renderer,
  { ext = 40, hx = 20, hz = 20, lamps = [], gobos = [], cols = [] },
) {
  if (!rt) {
    rt = new THREE.WebGLRenderTarget(SIZE, SIZE, {
      count: 2,
      type: THREE.HalfFloatType,
      depthBuffer: false,
    });
    quad = new FullScreenQuad();
    mat = new THREE.ShaderMaterial({
      name: 'horno',
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: FS,
      uniforms: {
        uE: { value: 40 },
        uH: { value: new THREE.Vector2() },
        nL: { value: 0 },
        nC: { value: 0 },
        nG: { value: 0 },
        L: { value: V4(NLAMP) },
        K: { value: V4(NLAMP) },
        C: { value: V4(NCOL) },
        G: { value: V4(16) },
        GK: { value: V4(16) },
        GX: { value: V4(16) },
      },
    });
    quad.material = mat;
  }

  const u = mat.uniforms;
  u.uE.value = ext;
  u.uH.value.set(hx, hz);
  u.nL.value = Math.min(NLAMP, lamps.length);
  u.nC.value = Math.min(NCOL, cols.length);
  u.nG.value = Math.min(16, gobos.length);

  if (lamps.length > NLAMP || cols.length > NCOL || gobos.length > 16) {
    console.warn('luz: sobran elementos', lamps.length, cols.length, gobos.length);
  }

  for (let i = 0; i < u.nL.value; i++) {
    const q = lamps[i];
    tc.set(q.c);
    u.L.value[i].set(q.x, q.y, q.z, q.r || 9);
    u.K.value[i].set(tc.r, tc.g, tc.b, q.i);
  }

  for (let i = 0; i < u.nC.value; i++) {
    const q = cols[i];
    u.C.value[i].set(q.x, q.z, q.r, q.h ?? 3);
  }

  for (let i = 0; i < u.nG.value; i++) {
    const q = gobos[i];
    tc.set(q.c);
    u.G.value[i].set(q.x, q.z, q.a || 0, q.t || 0);
    u.GK.value[i].set(tc.r, tc.g, tc.b, q.i);
    u.GX.value[i].set(q.w / 2, q.l / 2, q.s ?? 0.25, q.seed || 1);
  }

  const old = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  quad.render(renderer);
  renderer.setRenderTarget(old);
  LU.tLA.value = rt.textures[0];
  LU.tLB.value = rt.textures[1];
  LU.uLE.value = ext;
}

/** cada fotograma: cámara y personajes que proyectan sombra de antorcha */
export function updateLight(camera, t, hero, foes, k = 0.7) {
  LU.uVI.value.copy(camera.matrixWorld);
  WU.uWt.value = t;

  if (hero) {
    LU.uHe.value.set(hero.x + 1.5, 3.4, hero.z + 0.6, k);
  }

  let n = 0;
  const S = LU.uCh.value;

  if (hero) {
    S[n++].set(hero.x, hero.z, 0.34, 1.75);
  }

  for (let i = 0; i < foes.length && n < NCH; i++) {
    const e = foes[i];

    if (e.dead || Math.abs(e.pos.x - hero.x) + Math.abs(e.pos.z - hero.z) > 24) {
      continue;
    }

    S[n++].set(e.pos.x, e.pos.z, (e.radius || 0.4) * 0.85, (e.height || 1.8) * 0.95);
  }

  LU.uChN.value = n;
}
