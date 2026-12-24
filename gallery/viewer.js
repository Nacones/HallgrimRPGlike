// Visor de las cinco Anomalías. Los modelos vienen por piezas rígidas con huesos con nombre; aquí solo se posan y se iluminan.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (q) => document.querySelector(q);
const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const L = [
  {
    id: 'morghat',
    n: 'Mórghat',
    s: 'el Señor del Lodo',
    t: 'Surgió de una fosa común bajo la lluvia. No camina por odio: detenerse lo hunde más en la tierra.',
    bg: [0x5a4d6e, 0x15121c],
    suelo: [0x1a130c, 0.32],
    h: 3.4,
  },
  {
    id: 'silvara',
    n: 'Sílvara',
    s: 'la Madre de los Cien Nudos',
    t: 'Fue partera. Tras el colapso quiso coser y ordenar lo que no debía tocarse.',
    bg: [0x4c3574, 0x100b1a],
    suelo: [0x2a2622, 0.8],
    h: 4.05,
  },
  {
    id: 'vharos',
    n: 'Vharos',
    s: 'el Perro de las Mil Ciegas',
    t: 'Pasó la caída de los dioses en un sótano. Todavía escucha pasos en el piso de arriba.',
    bg: [0x46545a, 0x10151a],
    suelo: [0x17181a, 0.85],
    h: 3.2,
  },
  {
    id: 'oskael',
    n: 'Oskael',
    s: 'el Fuelle Ahorcado',
    t: 'Intentó tragarse todo el aire del cielo. Desde entonces vive ahogándose en su propia prisa.',
    bg: [0x6e4a58, 0x18101a],
    suelo: [0x241d19, 0.9],
    h: 3.7,
  },
  {
    id: 'bael',
    n: 'Bael-Nul',
    s: 'la Santa de Cal',
    t: 'Se plantó en el cruce de caminos el día que el cielo se rompió y dejó de esperar que algo mejorara.',
    bg: [0x565664, 0x14141b],
    suelo: [0x26272b, 0.28],
    h: 3.7,
  },
];
const canvas = $('#v');
const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.12;
const S = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
S.fog = new THREE.Fog(0x0a090d, 9, 26);
S.add(new THREE.HemisphereLight(0xb9b2c8, 0x4a3a30, 1.5));
const key = new THREE.DirectionalLight(0xffefda, 3.5);
key.position.set(-3.6, 6.4, 5.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {
  left: -3.2,
  right: 3.2,
  top: 4.4,
  bottom: -2.4,
  near: 1,
  far: 18,
});
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;
key.target.position.set(0, 1.5, 0);
S.add(key, key.target);
const rim = new THREE.DirectionalLight(0xa57cff, 2.0);
rim.position.set(3.5, 4.6, -5);
S.add(rim);
const rim2 = new THREE.DirectionalLight(0x8f80d8, 1.0);
rim2.position.set(-4.5, 2.2, -4);
S.add(rim2);
const cl = new THREE.PointLight(0xb080ff, 1.5, 5, 1.7);
S.add(cl);
const T = { value: 0 };
const EN = { value: 1 };
const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** k: 0 piedra con grietas de luz · 1 hierro · 2 madera · 3 hueso y tela · 4 pluma */
const solid = (k) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });

  m.onBeforeCompile = (s) => {
    s.uniforms.uT = T;
    s.uniforms.uE = EN;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rme;varying vec3 vR,vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rme;vP=position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n#define K ${k}\nvarying vec3 vR,vP;uniform float uT,uE;${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float px=length(fwidth(vP)),a1=n3(vP*22.),a2=n3(vP*61.+7.),a3=n3(vP*150.),fa=1.-smoothstep(.2,.7,px*150.),hgt=0.,crk=0.,rg=0.;
#if K==0
 float st=n3(vec3(vP.x*7.,vP.y*30.,vP.z*7.)),lk=abs(n3(vP*6.+19.)-.5+(n3(vP*21.)-.5)*.17),ln=abs(n3(vP*9.+4.)-.5+(n3(vP*33.)-.5)*.13),zn=smoothstep(.54,.66,n3(vP*2.7+11.));
 diffuseColor.rgb*=(.66+.46*a1)*(.84+.28*a2)*(.90+.2*st);float dk=smoothstep(.018+px,.002,ln)*smoothstep(.42,.6,n3(vP*4.+2.));diffuseColor.rgb*=1.-.62*dk;
 crk=smoothstep(.014+px*.7,.002,lk)*zn;float gh=smoothstep(.11,.0,lk)*zn;diffuseColor.rgb*=1.-.5*gh;crk+=gh*gh*.07;hgt=a1*.7+a2*.3+st*.12-dk*.6-gh*.6;rg=(a2-.5)*.3;
#elif K==1
 diffuseColor.rgb*=.55+.9*a1*(.6+.8*a2);hgt=a1*.3+a2*.35;rg=(a1-.5)*.5;
#elif K==2
 float gr=n3(vec3(vP.x*70.,vP.y*7.,vP.z*70.)),g2=n3(vec3(vP.x*190.,vP.y*11.,vP.z*190.));diffuseColor.rgb*=(.45+.85*gr)*(.75+.5*g2);hgt=gr*.6+g2*.3;
#else
 diffuseColor.rgb*=(.62+.55*a1)*(.8+.4*a2);hgt=a1*.3+a2*.3;
#endif`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vR.x+rg,.12,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vR.y;')
      .replace(
        '#include <normal_fragment_maps>',
        `{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float hx=dFdx(hgt),hy=dFdy(hgt);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1);normal=normalize(abs(d)*normal-sign(d)*(hx*r1+hy*r2)*${k === 0 ? '.016' : '.010'});}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance+=vec3(.62,.30,1.35)*(max(vR.z,0.)*3.+crk*2.6*(.65+.35*sin(uT*1.7+vP.y*9.)))*uE;',
      );
  };

  m.customProgramCacheKey = () => 'an' + k;
  return m;
};

const MAT = {
  roca: solid(0),
  mascara: solid(0),
  rueda: solid(0),
  hierro: solid(1),
  madera: solid(2),
  hueso: solid(3),
  tela: solid(3),
  pluma: solid(3),
};
MAT.tela.side = 2;
MAT.luz = new THREE.ShaderMaterial({
  uniforms: { uT: T, uE: EN },
  vertexShader:
    'varying vec3 p,n,w;void main(){p=position;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*q;}',
  fragmentShader: `varying vec3 p,n,w;uniform float uT,uE;${NOISE}void main(){float a=n3(p*14.+vec3(0.,-uT*1.5,uT*.3)),b=n3(p*33.+vec3(uT*.7,uT*2.1,0.)),f=pow(1.-abs(a*2.-1.),7.)+.7*pow(1.-abs(b*2.-1.),9.),r=abs(dot(normalize(n),normalize(-w)));gl_FragColor=vec4((vec3(.085,.030,.23)+vec3(.60,.26,1.45)*f*1.35+vec3(1.,.85,1.2)*pow(f,3.)*.55)*(.35+.65*r)*uE,1.);\n#include <tonemapping_fragment>\n}`,
});
MAT.venda = MAT.luz;
const fireM = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uT: T, uE: EN },
  vertexShader:
    'attribute vec4 a;varying vec2 v;varying float k;uniform float uT;void main(){v=uv;k=a.w;vec4 q=modelViewMatrix*vec4(position*0.,1.);q.xy+=(position.xy+vec2(0.,.42))*vec2(a.x,a.y);gl_Position=projectionMatrix*q;}',
  fragmentShader: `varying vec2 v;varying float k;uniform float uT,uE;${NOISE}void main(){vec2 u=v*2.-1.;float y=v.y,n=n3(vec3(u.x*2.4,y*2.6-uT*2.3,k))*.62+n3(vec3(u.x*6.,y*6.-uT*3.7,k+4.))*.38;float w=(1.-y)*.85+.05,d=1.-abs(u.x+(n-.5)*.9*y)/w;float f=clamp(d*1.7,0.,1.)*smoothstep(0.,.10,y)*smoothstep(1.,.35,y+(.5-n)*.8);f*=smoothstep(.22,.62,n+.35*(1.-y));gl_FragColor=vec4(mix(vec3(.30,.08,.92),vec3(.92,.55,1.5),pow(f,3.))*f*.72*uE,1.);}`,
});
const voidM = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: 2,
  uniforms: { uT: T, uE: EN },
  vertexShader:
    'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 v;uniform float uT,uE;${NOISE}void main(){float r=length(v),a=atan(v.y,v.x);if(r>1.)discard;float sw=r*7.-uT*1.5;float s=n3(vec3(cos(a+sw*.55)*2.2,sin(a+sw*.55)*2.2,r*5.-uT*.8)),q=n3(vec3(cos(a*2.+sw)*3.,sin(a*2.+sw)*3.,r*13.));float hole=smoothstep(.36,.44,r),ring=exp(-abs(r-.47)*17.);vec3 c=(vec3(.42,.17,1.10)*pow(s,1.5)*2.3+vec3(1.1,.8,1.5)*pow(q,3.)*1.5)*pow(1.-r,.75)*hole+vec3(1.5,1.05,2.1)*ring*hole;gl_FragColor=vec4(c*uE,max(1.-hole,smoothstep(1.,.62,r)*(.45+.55*s)));\n#include <tonemapping_fragment>\n}`,
});
// suelo y fondo
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(16, 64).rotateX(-PI / 2),
  new THREE.MeshStandardMaterial({ roughness: 0.8 }),
);
ground.receiveShadow = true;
S.add(ground);
ground.material.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vP;${NOISE}`)
    .replace(
      '#include <color_fragment>',
      '#include <color_fragment>\nvec2 g=vP.xz*1.05+.12*vec2(n3(vP*2.),n3(vP*2.+9.));g.x+=floor(g.y)*.43;vec2 e=abs(fract(g)-.5);float pw=length(fwidth(vP)),jt=smoothstep(.45,.49,max(e.x,e.y))*(1.-smoothstep(.02,.12,pw)),nn=n3(vP*2.2)*.75+mix(.5,n3(vP*7.),1.-smoothstep(.02,.08,pw))*.25;diffuseColor.rgb*=(.45+1.1*nn)*(1.-.75*jt)*(.75+.5*h3(vec3(floor(g),1.)));float hgt=nn*.35-jt;',
    )
    .replace(
      '#include <roughnessmap_fragment>',
      'float roughnessFactor=clamp(roughness+(nn-.5)*.55,.22,1.);',
    )
    .replace(
      '#include <normal_fragment_maps>',
      '{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float hx=dFdx(hgt),hy=dFdy(hgt);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1);normal=normalize(abs(d)*normal-sign(d)*(hx*r1+hy*r2)*.035);}',
    );
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(30, 32, 20),
  new THREE.ShaderMaterial({
    side: 1,
    depthWrite: false,
    fog: false,
    uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, uT: T },
    vertexShader:
      'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 a,b;uniform float uT;${NOISE}void main(){vec3 d=normalize(p);float n=n3(d*4.+uT*.02)*.6+n3(d*11.-uT*.03)*.4,k=smoothstep(.62,-.02,abs(d.y-.06));gl_FragColor=vec4(mix(b,a,k*(.55+n*1.5)),1.);\n#include <colorspace_fragment>\n}`,
  }),
);
S.add(sky);
const human = new THREE.Group();
{
  const m = new THREE.MeshStandardMaterial({ color: 0x8d8472, roughness: 0.9 });
  const c = (r1, l, x, y, z = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.CapsuleGeometry(r1, l, 5, 14), m);
    o.position.set(x, y, z);
    o.rotation.z = rz;
    o.castShadow = true;
    human.add(o);
  };
  c(0.095, 0.06, 0, 1.63);
  c(0.15, 0.32, 0, 1.22);
  c(0.13, 0.1, 0, 0.93);
  for (const x of [-1, 1]) {
    c(0.062, 0.66, x * 0.09, 0.42);
    c(0.048, 0.54, x * 0.24, 1.12, 0, x * 0.1);
  }
  human.visible = false;
  S.add(human);
}
const ESC = 5.2; // altura real pensada: el modelo mide ~3,5 y en el mundo unas cinco veces más
const comp = new EffectComposer(
  R,
  new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
);
comp.addPass(new RenderPass(S, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 1.0);
comp.addPass(bloom);
comp.addPass(new OutputPass());
const dec = (b, A) => {
  const s = atob(b);
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    a[i] = s.charCodeAt(i);
  }
  return new A(a.buffer);
};
const cache = {};
let M = null;
let cur = 0;
let want = 0;
let yaw = -0.35;
let pit = 0.1;
let dist = 1;
let vy = 0;
let drag = null;
let expl = 0;
let alive = true;
let auto = true;
let tq = 0;

function build(D) {
  const g = new THREE.Group();
  const B = {};
  const rest = {};
  for (const b in D.bones) {
    B[b] = new THREE.Group();
    B[b].name = b;
  }
  for (const b in D.bones) {
    const { p, r } = D.bones[b];
    const q = r ? D.bones[r].p : [0, 0, 0];
    B[b].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    rest[b] = B[b].position.clone();
    (r ? B[r] : g).add(B[b]);
  }
  let tr = 0;
  for (const p of D.parts) {
    const q = dec(p.pos, Uint16Array);
    const P = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) {
      P[i] = p.lo[i % 3] + (q[i] / 65535) * (p.hi[i % 3] - p.lo[i % 3]);
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(P, 3));
    G.setAttribute('normal', new THREE.BufferAttribute(dec(p.nor, Int8Array), 3, true));
    if (p.col) {
      const c = dec(p.col, Uint8Array);
      const C = new Float32Array(c.length);
      for (let i = 0; i < c.length; i++) {
        C[i] = (c[i] / 255) ** 2;
      }
      G.setAttribute('color', new THREE.BufferAttribute(C, 3));
      G.setAttribute('rme', new THREE.BufferAttribute(dec(p.rme, Uint8Array), 3, true));
    }
    G.setIndex(new THREE.BufferAttribute(dec(p.idx, Uint16Array), 1));
    tr += G.index.count / 3;
    const o = new THREE.Mesh(G, MAT[p.m] || MAT.roca);
    o.castShadow = o.receiveShadow = !/luz|venda/.test(p.m);
    B[p.b].add(o);
  }
  const vo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), voidM);
  vo.scale.setScalar(D.vr * 2.9);
  vo.renderOrder = 3;
  B.vortice.add(vo);
  for (const [b, p, s] of D.fuego) {
    for (let i = 0; i < 3; i++) {
      const G = new THREE.PlaneGeometry(1, 1);
      const a = new Float32Array(16);
      for (let k = 0; k < 4; k++) {
        a.set([s * (1.0 - i * 0.22), s * (1.7 - i * 0.3), 0, i * 3.7 + p[0]], k * 4);
      }
      G.setAttribute('a', new THREE.BufferAttribute(a, 4));
      const o = new THREE.Mesh(G, fireM);
      const q = D.bones[b].p;
      o.position.set(p[0] - q[0] + (i - 1) * s * 0.1, p[1] - q[1], p[2] - q[2] + 0.02 * i);
      o.frustumCulled = false;
      o.renderOrder = 4;
      B[b].add(o);
    }
  }
  return { g, B, rest, tr, D };
}

/** cada una se mueve como es: pesa, ordena, desconfía, se ahoga, no parpadea */
const rot = (b, x = 0, y = 0, z = 0) => {
  const o = M.B[b];
  if (o) {
    o.rotation.set(x, y, z);
  }
};
const sn = Math.sin;
const ph = { t: 0 };
const ANIM = {
  morghat(t) {
    const b = sn(t * 0.55);
    const d = 0.5 - 0.5 * Math.cos(t * 0.275);
    rot('torso', 0.07 + 0.05 * b + d * 0.06, sn(t * 0.21) * 0.05, 0);
    rot('head', 0.12 + d * 0.22, sn(t * 0.17) * 0.14, 0.03);
    rot('jaw', 0.1 + 0.1 * (0.5 + 0.5 * b));
    for (const [s, x] of [
      ['R', -1],
      ['L', 1],
    ]) {
      rot('ua' + s, -0.06 + 0.03 * sn(t * 0.5 + x), 0, x * 0.02);
      rot('la' + s, -0.05 + 0.04 * b);
    }
    rot('rueda', 0, 0, 0.02 * sn(t * 0.4));
    M.g.position.y = -0.05 - 0.035 * b;
  },
  silvara(t) {
    const q = Math.floor(t / 1.6);
    const k = clamp((t / 1.6 - q) * 5, 0, 1);
    const e = k * k * (3 - 2 * k);
    const P = [0, 0.22, 0, -0.22];
    const a = P[q % 4];
    const c = P[(q + 1) % 4];
    const y = a + (c - a) * e;
    rot('torso', 0.01, y * 0.25, 0);
    rot('head', 0.05, y, y * 0.18);
    rot('uaR', -0.1 - 0.08 * Math.abs(y) * 4, 0, 0);
    rot('laR', -0.16);
    rot('uaL', -0.05);
    rot('laL', -0.12);
    for (const r of [0, 1]) {
      for (let i = 0; i < 13; i++) {
        rot(`ros${r}_${i}`, 0.035 * sn(t * 1.3 - i * 0.35), 0, 0.03 * sn(t * 1.1 - i * 0.4 + r));
      }
    }
    for (let i = 0; i < 9; i++) {
      if (M.B['halo' + i]) {
        M.B['halo' + i].position.y = M.rest['halo' + i].y + 0.03 * sn(t * 1.2 + (i - 4) ** 2 * 0.2);
      }
    }
  },
  vharos(t) {
    const n = sn(t * 0.9) * sn(t * 2.3 + 1) + 0.5 * sn(t * 3.7);
    const s = Math.sign(n) * Math.min(1, Math.abs(n) * 2.6);
    const j = (ph.v = (ph.v || 0) + (s * 0.5 - (ph.v || 0)) * 0.16);
    rot('torso', 0.14, j * 0.3, 0.02);
    rot('head', 0.06, j * 0.9, j * -0.16);
    rot('jaw', 0.05 + 0.06 * sn(t * 7) ** 2);
    rot('uaR', -0.12, 0, -0.1);
    rot('laR', -0.2);
    rot('uaL', -0.32, 0, 0.16);
    rot('laL', -0.46 + 0.05 * sn(t * 5));
    for (let i = 0; i < 4; i++) {
      rot('mang' + i, 0.05 * sn(t * 1.5 - i * 0.5), 0, 0.09 * sn(t * 1.2 - i * 0.4));
    }
    rot('bola', 0, t * 0.3, 0);
    for (let i = 0; i < 6; i++) {
      const o = M.B['trampa' + i];
      if (o) {
        o.position.y = M.rest['trampa' + i].y + 0.035 * sn(t * 1.4 + i * 1.7);
        o.rotation.y = 0.3 * sn(t * 0.7 + i);
      }
    }
  },
  oskael(t) {
    const u = (t % 14) / 14;
    const f = 2.2 + u * u * 11;
    const d = (ph.o = (ph.o || 0) + f * ph.dt);
    const b = 0.5 + 0.5 * sn(d);
    rot('torso', 0.1 + 0.05 * b, 0, 0.012 * sn(d * 0.5));
    rot('head', -0.05 - 0.16 * b, 0.05 * sn(d * 0.37), 0);
    rot('jaw', 0.12 + 0.34 * b);
    for (const s of 'RL') {
      for (let i = 0; i < 6; i++) {
        rot(`cos${s}${i}`, 0, (s === 'R' ? -1 : 1) * (0.03 + 0.15 * b), 0);
      }
    }
    if (M.B.fuelle) {
      M.B.fuelle.scale.setScalar(0.9 + 0.16 * b);
    }
    for (const [s, x] of [
      ['R', -1],
      ['L', 1],
    ]) {
      rot('ua' + s, -0.1 - 0.05 * b, 0, x * (0.05 + 0.04 * b));
      rot('la' + s, -0.22 - 0.05 * b);
    }
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 3; k++) {
        rot(`cad${i}_${k}`, 0.07 * sn(d * 0.4 - k * 0.6), 0, 0.09 * sn(d * 0.33 - k * 0.5 + i));
      }
    }
  },
  bael(t) {
    const c = 7;
    const q = Math.floor(t / c);
    const k = clamp(((t % c) - (c - 0.28)) / 0.28, 0, 1);
    const h = (i) => {
      const a = Math.sin(i * 91.7) * 43758.5;
      return a - Math.floor(a) - 0.5;
    };
    const L = (s, m) => (h(q * 7 + s) * (1 - k) + h((q + 1) * 7 + s) * k) * m;
    if (k > 0 && k < 1) {
      M.g.position.x = 0.012 * sn(t * 170);
    } else {
      M.g.position.x = 0;
    }
    rot('torso', L(1, 0.16), L(2, 0.5), L(3, 0.14));
    rot('head', L(4, 0.3), 0, L(5, 0.4));
    rot('uaR', -0.15 + L(6, 0.5), 0, -0.08 + L(7, 0.2));
    rot('laR', -0.35 + L(8, 0.5));
    rot('uaL', -0.3 + L(9, 1.2), 0, 0.12 + L(10, 0.3));
    rot('laL', -0.5 + L(11, 1.0));
    rot(
      'inc',
      0.1 * sn(t * 0.9) - (-0.15 + L(6, 0.5)) - (-0.35 + L(8, 0.5)),
      0,
      0.13 * sn(t * 0.75),
    );
    for (let i = 0; i < 2; i++) {
      rot('cuervo' + i, 0, 0.5 * Math.sign(sn(t * (1.1 + i * 0.4) + i)), 0);
    }
  },
};

async function load(i) {
  want = i;
  [...$('#n').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  const q = L[i];
  $('#t h1').textContent = q.n;
  $('#t h2').textContent = q.s;
  $('#t p').textContent = q.t;
  if (!cache[q.id]) {
    $('#l').style.opacity = 1;
    try {
      cache[q.id] = build((await import(`./data/${q.id}.js`)).default);
    } catch (e) {
      console.error(e);
      $('#l').textContent = 'No se pudo cargar este modelo. Recarga la página.';
      return;
    }
  }
  $('#l').style.opacity = 0;
  if (want !== i) {
    return;
  }
  if (M) {
    S.remove(M.g);
  }
  M = cache[q.id];
  cur = i;
  S.add(M.g);
  for (const k in ph) {
    delete ph[k];
  }
  sky.material.uniforms.a.value.set(q.bg[0]);
  sky.material.uniforms.b.value.set(q.bg[1]);
  S.fog.color.set(q.bg[1]);
  ground.material.color.set(q.suelo[0]).multiplyScalar(1.8);
  ground.material.roughness = q.suelo[1];
  dist = 1;
  if (location.hash.slice(1) !== q.id) {
    history.replaceState?.(null, '', '#' + q.id);
  }
}

L.forEach((q, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = q.n;
  b.onclick = () => load(i);
  $('#n').append(b);
});
$('#d').oninput = (e) => {
  expl = +e.target.value;
};
const tog = (id, f) => {
  const b = $(id);
  b.onclick = () => {
    const v = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', v);
    f(v);
  };
};
tog('#b1', (v) => {
  human.visible = v;
});
tog('#b2', (v) => {
  alive = v;
});
tog('#b3', (v) => {
  auto = v;
});
canvas.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!drag) {
    return;
  }
  vy = (e.clientX - drag[0]) * 0.007;
  yaw += vy;
  pit = clamp(pit + (e.clientY - drag[1]) * 0.004, -0.12, 1.1);
  drag = [e.clientX, e.clientY];
};
canvas.onpointerup = canvas.onpointercancel = () => {
  drag = null;
};
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    dist = clamp(dist * (1 + Math.sign(e.deltaY) * 0.09), 0.32, 1.7);
  },
  { passive: false },
);
addEventListener('keydown', (e) => {
  const k = +e.key;
  if (k >= 1 && k <= 5) {
    load(k - 1);
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (e.target.id !== 'd') {
      load((want + (e.key === 'ArrowDown' ? 1 : 4)) % 5);
    }
  }
});
addEventListener('hashchange', () => {
  const i = L.findIndex((q) => '#' + q.id === location.hash);
  if (i >= 0 && i !== want) {
    load(i);
  }
});

function size() {
  const w = innerWidth;
  const h = innerHeight;
  const d = Math.min(devicePixelRatio || 1, 1.6);
  R.setPixelRatio(d);
  R.setSize(w, h, false);
  comp.setPixelRatio(d);
  comp.setSize(w, h);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}

addEventListener('resize', size);
size();
const wp = V();
const cq = new THREE.Quaternion();
let t0 = 0;
let dsm = 1;
let hy = 1.8;

function step(dt) {
  T.value += dt;
  if (!M) {
    return;
  }
  ph.dt = dt;
  const q = L[cur];
  if (auto && !drag) {
    yaw += dt * 0.16;
  } else if (!drag) {
    yaw += vy;
    vy *= 0.92;
  }
  if (alive) {
    tq += dt;
    ANIM[q.id](tq);
  }
  for (const b in M.rest) {
    const o = M.B[b];
    const r = M.rest[b];
    const k =
      1 + expl * (/^f[RL]\d/.test(b) ? 1.1 : /^(ros|cad|mang|halo|esq)/.test(b) ? 0.35 : 0.62);
    if (/^(halo|trampa)/.test(b)) {
      o.position.x = r.x * k;
      o.position.z = r.z * k;
    } else if (/^esq/.test(b)) {
      const a = T.value * 0.1 + r.y * 3;
      o.position.set(r.x * k, r.y + 0.05 * sn(T.value * 0.8 + r.x * 9), r.z * k);
      o.rotation.set(a, a * 0.7, 0);
    } else {
      o.position.copy(r).multiplyScalar(k);
    }
  }
  const vo = M.B.vortice;
  vo.getWorldPosition(wp);
  cl.position.copy(wp);
  cl.position.z += 0.5;
  vo.children[vo.children.length - 1].rotation.z = 0;
  dsm += (dist - dsm) * Math.min(1, dt * 9);
  hy += (q.h * 0.5 - hy) * Math.min(1, dt * 5);
  const D = q.h * 2.12 * dsm * (cam.aspect < 0.9 ? 1.55 : 1) * (1 + expl * 0.62);
  const zk = clamp((1 - dsm) / 0.55, 0, 1);
  const y = hy + expl * 1.0 + zk * q.h * 0.27;
  cam.position.set(
    Math.sin(yaw) * Math.cos(pit) * D,
    y + Math.sin(pit) * D,
    Math.cos(yaw) * Math.cos(pit) * D,
  );
  cam.position.y = Math.max(0.12, cam.position.y);
  cam.lookAt(0, y, 0);
  if (cam.aspect > 1.2) {
    cam.translateX(D * 0.035);
  }
  human.position.set(1.5, 0, 0.35);
  human.scale.setScalar(1 / ESC);
  cam.getWorldQuaternion(cq);
}

const frame = (n) => {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (n - t0) / 1000 || 0);
  t0 = n;
  step(dt);
  comp.render();
};
const h0 = L.findIndex((q) => '#' + q.id === location.hash);
const first = load(Math.max(0, h0));
window.__v = {
  load,
  step,
  draw: () => comp.render(),
  set(o) {
    if (o.yaw != null) {
      yaw = o.yaw;
    }
    if (o.pit != null) {
      pit = o.pit;
    }
    if (o.dist) {
      dist = dsm = o.dist;
    }
    if (o.expl != null) {
      expl = o.expl;
    }
    if (o.auto != null) {
      auto = o.auto;
    }
    if (o.h != null) {
      human.visible = o.h;
    }
    hy = L[cur].h * 0.5;
  },
  get M() {
    return M;
  },
  first,
};
if (!location.search.includes('test')) {
  requestAnimationFrame(frame);
}
