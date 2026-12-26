// ANOMALÍA (cuerpo): coloso de estatua rota que flota alrededor de una singularidad. Una sola malla con un hueso rígido por pieza; brazos con IK que se estiran por luz; todo se posa por código.
// Marco: F = del jefe hacia la cámara (+x,+z). lado -1 = brazo derecho del jefe (izquierda de la pantalla).
import * as THREE from 'three';
import { sculptMaterial } from '../../characters/rig.js';
import { ANOMALIA } from '../../data/anomalia-data.js';
import { source, texture } from '../anomaly-model.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const PI = Math.PI;

export const F = V(Math.SQRT1_2, 0, Math.SQRT1_2);
export const RT = V(Math.SQRT1_2, 0, -Math.SQRT1_2);
export const UP = V(0, 1, 0);
export const S = 13;
export const HS = 9.6;
export const HD = 16.5;
export const L1 = 0.53 * S;
export const L2 = 0.645 * S;

const dec = (b, T) => {
  const s = atob(b);
  const a = new Uint8Array(s.length);

  for (let i = 0; i < s.length; i++) {
    a[i] = s.charCodeAt(i);
  }

  return new T(a.buffer);
};

const E = {
  lin: (u) => u,
  in: (u) => u * u * u,
  in2: (u) => u * u,
  out: (u) => 1 - (1 - u) ** 3,
  io: (u) => u * u * (3 - 2 * u),
  back: (u) => {
    const c = 1.4;
    return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
  },
  slam: (u) => u * u * u * u,
};
const t1 = V();
const t2 = V();
const t3 = V();
const t4 = V();
const q1 = Q();
const q2 = Q();
const m1 = new THREE.Matrix4();
const e1 = new THREE.Euler();

const basis = (f, u, out) => {
  const z = t1.copy(f).normalize();
  const x = t2.crossVectors(u, z).normalize();
  const y = t3.crossVectors(z, x);
  return out.setFromRotationMatrix(m1.makeBasis(x, y, z));
};

const FX = [-0.135, -0.047, 0.042, 0.128];
const FZ = [0.355, 0.385, 0.38, 0.345];
const FL = [0.17, 0.135];
const FY = [-0.16, -0.05, 0.05, 0.17];
const FK = [0.92, 1.03, 1.0, 0.84];

/** luz del material: contraluz de la grieta (violeta), fuego de la plataforma (cálido, bajo) y resplandor del abismo */
function material(tex) {
  const m = sculptMaterial({
    bump: 3.0,
    bumpScale: 26,
    emissive: 0xb79cff,
    rim: 0.0,
  });
  const u = m.userData.u;
  const b0 = m._obc;
  Object.assign(u, {
    uT: { value: 0 },
    uGl: { value: new THREE.Vector4(1, 1, 1, 1) },
    uFl: { value: new THREE.Vector4() },
    uEm2: { value: new THREE.Color(0xffc06a) },
    uRift: { value: 1 },
    uWarm: { value: 1 },
    uRiftC: { value: new THREE.Color(0.62, 0.5, 1.25) },
    tSt: { value: tex.map },
    tSn: { value: tex.normalMap },
    uCrk: { value: 1 },
    uCoreP: { value: new THREE.Vector3() },
    uCoreI: { value: 1 },
    tBc: { value: tex.map },
    tBn: { value: tex.map },
    tBo: { value: tex.map },
    uHQ: { value: 0 },
  });
  u.uEmI.value = 2.2;

  m.onBeforeCompile = (s) => {
    b0.call(m, s);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aG;attribute vec2 aUv;varying vec2 vUa;varying vec3 vWp;flat varying int vG;',
      )
      .replace(
        '#include <skinning_vertex>',
        '#include <skinning_vertex>\nvWp=transformed;vUa=aUv;vG=int(aG+.5);',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWp;flat varying int vG;uniform float uT,uRift,uWarm;uniform vec4 uGl,uFl;uniform vec3 uEm2,uRiftC;uniform sampler2D tSt;uniform float uCrk,uCoreI;uniform vec3 uCoreP;uniform sampler2D tBc,tBn,tBo;uniform float uHQ;varying vec2 vUa;float gCr=0.;',
      )
      .replace(
        'if(kd==0){diffuseColor.rgb*=.72+.56*nn;hgt=nn;}',
        `if(kd==0){vec3 tw=pow(abs(normalize(cross(dFdx(vP),dFdy(vP)))),vec3(5.));tw/=tw.x+tw.y+tw.z;float sc=vR.y>.3?3.4:2.1;vec3 q=vP*sc;vec3 st=texture2D(tSt,q.zy).rgb*tw.x+texture2D(tSt,q.xz).rgb*tw.y+texture2D(tSt,q.xy).rgb*tw.z;float sl=dot(st,vec3(.33));
        float me=smoothstep(.2,.5,vR.y),st2=n3(vec3(vP.x*9.,vP.y*46.,vP.z*9.));diffuseColor.rgb*=mix(mix(vec3(1.),st/.30,.85)*(.70+.5*nn)*(.86+.28*st2),vec3(.55+.9*nn),me);
        float a=abs(n3(vP*11.+3.)-.5+(n3(vP*31.)-.5)*.16),b=abs(n3(vP*23.+17.)-.5+(n3(vP*57.)-.5)*.14),zn=smoothstep(.50,.66,n3(vP*3.1+7.)),px=clamp(pxm*9.,0.,.05);float c1=smoothstep(.013+px*.6,.002,a)*zn,c2=smoothstep(.010+px*.5,.001,b)*smoothstep(.50,.74,n3(vP*4.3+31.))*.6;float gh=smoothstep(.10,.0,a)*zn;float cr=max(c1,c2)*(1.-me);
        gCr=(cr+gh*gh*.10*(1.-me))*uCrk;if(me>0.){float pa=n3(vP*17.)*.6+n3(vP*47.)*.4,gv=smoothstep(.35,.5,abs(fract((atan(vP.y,vP.x)*7.+vP.z*22.))-.5));diffuseColor.rgb*=mix(1.,(.35+1.1*smoothstep(.3,.75,pa))*(1.-.45*gv),me);sl=mix(sl,.33+pa*.22-gv*.16,me);}diffuseColor.rgb*=1.-.75*max(smoothstep(.10,.03,a)*zn,cr);hgt=nn*.55+sl*1.5+st2*.22-max(smoothstep(.06,.0,a)*zn,cr)*.7;rgM=(sl-.3)*.4;if(uHQ>.5){vec3 bo=texture2D(tBo,vUa).rgb;float lu=dot(texture2D(tBc,vUa).rgb,vec3(.33));diffuseColor.rgb*=mix(.32,1.08,bo.r*bo.r)*clamp(.45+lu*4.2,.55,1.6);rgM+=(bo.g-.8)*.5;}}`,
      )
      .replace(
        'totalEmissiveRadiance+=uEm*vR.z*uEmI;',
        `if(kd==0&&uHQ>.5){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vUa),s1=dFdy(vUa);vec3 a1=cross(q1,normal),a0=cross(normal,q0),tT=a1*s0.x+a0*s1.x,tB=a1*s0.y+a0*s1.y;float dd=max(dot(tT,tT),dot(tB,tB)),sc=dd==0.?0.:inversesqrt(dd);vec3 mm=texture2D(tBn,vUa).xyz*2.-1.;normal=normalize(tT*(mm.x*sc)-tB*(mm.y*sc)+normal*mm.z);}
       {float g=uGl[vG],w=.62+.38*sin(uT*1.9-vWp.y*.55+n3(vWp*.35)*6.);totalEmissiveRadiance+=mix(uEm,uEm2,clamp(g-1.6,0.,1.))*max(vR.z,gCr*(.55+.45*g))*uEmI*(w*g+max(0.,g-1.)*.5);
       vec3 wn=inverseTransformDirection(normal,viewMatrix),wv=normalize(cameraPosition-vWp);float nv=saturate(dot(wn,wv)),fr=pow(1.-nv,2.4),bk=smoothstep(-.25,.75,dot(wn,normalize(vec3(-.62,.55,-.62))));
       vec3 al=diffuseColor.rgb;totalEmissiveRadiance+=uRiftC*uRift*(al*1.9+.05)*fr*(.35+bk*1.8)*mix(1.,.5,vR.x);totalEmissiveRadiance+=uRiftC*uRift*al*.30*max(0.,dot(wn,vec3(-.35,.80,-.45)));
       vec3 cl=uCoreP-vWp;float cd=dot(cl,cl);totalEmissiveRadiance+=al*uRiftC*uCoreI*max(0.,dot(wn,cl*inversesqrt(cd+.1))*.85+.15)*9./(1.+cd*.055);totalEmissiveRadiance+=al*vec3(.30,.26,.42)*max(0.,dot(wn,vec3(.45,.62,.64)))*.55;
       float lo=smoothstep(11.,-1.,vWp.y);totalEmissiveRadiance+=al*vec3(1.35,.52,.17)*uWarm*lo*max(0.,dot(wn,normalize(vec3(.6,.12,.6)))*.8+.2)*1.25;totalEmissiveRadiance+=al*vec3(.30,.20,.75)*max(0.,-wn.y)*(.45+.5*smoothstep(4.,-8.,vWp.y));
       totalEmissiveRadiance+=vec3(.95,.86,1.)*uFl[vG]*(.10+fr*.9+vR.z);totalEmissiveRadiance*=smoothstep(-15.,-5.5,vWp.y);diffuseColor.rgb*=smoothstep(-14.,-4.,vWp.y);}`,
      );
  };

  m.customProgramCacheKey = () => 'anomalia5|luz';
  return m;
}

const energyMat = () =>
  new THREE.ShaderMaterial({
    name: 'tendon',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uT: { value: 0 },
      uC: { value: new THREE.Color(0.62, 0.46, 1.35) },
      uK: { value: 1 },
    },
    vertexShader:
      'attribute float aK;varying vec2 v;varying float k,f;void main(){v=uv;k=aK;vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);vec3 n=normalize((viewMatrix*instanceMatrix*vec4(normal,0.)).xyz);f=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader:
      'uniform float uT,uK;uniform vec3 uC;varying vec2 v;varying float k,f;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}void main(){float a=n(vec2(v.x*9.,v.y*3.-uT*3.1)),b=n(vec2(v.x*21.+4.,v.y*7.+uT*4.3));float s=pow(1.-abs(a*2.-1.),6.)+.6*pow(1.-abs(b*2.-1.),8.);float e=smoothstep(0.,.12,v.y)*smoothstep(1.,.88,v.y);gl_FragColor=vec4((uC*(s*1.6+.16)+vec3(1.)*pow(s,3.)*.8)*f*e*k*uK,1.);}',
  });
const coreMat = () =>
  new THREE.ShaderMaterial({
    name: 'nucleo',
    uniforms: {
      uT: { value: 0 },
      uC: { value: new THREE.Color(1.0, 0.78, 1.6) },
      uK: { value: 1 },
    },
    vertexShader:
      'varying vec3 n,p;void main(){n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader:
      'uniform vec3 uC;uniform float uK;varying vec3 n,p;void main(){float f=1.-abs(dot(normalize(n),normalize(p)));gl_FragColor=vec4(uC*(pow(f,5.)*5.*uK+pow(f,14.)*6.),1.);}',
  });
const discMat = () =>
  new THREE.ShaderMaterial({
    name: 'disco',
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uT: { value: 0 },
      uC: { value: new THREE.Color(0.7, 0.52, 1.5) },
      uC2: { value: new THREE.Color(1.6, 0.95, 0.42) },
      uK: { value: 1 },
    },
    vertexShader:
      'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform float uT,uK;uniform vec3 uC,uC2;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}void main(){float r=length(v),a=atan(v.y,v.x);if(r>1.||r<.36)discard;float sw=a*3./6.2832*3.;float s=n(vec2(r*16.-uT*.7,1.+sin(a+uT*1.6-r*9.)*2.2))*.6+n(vec2(r*44.,sin(a*2.-uT*2.4+r*14.)*3.))*.5;float e=smoothstep(.36,.44,r)*pow(1.-r,1.35)*3.;gl_FragColor=vec4(mix(uC,uC2,smoothstep(.62,.40,r)*.8)*(pow(s,2.2)*2.4+.06)*e*uK*(1.+.5*sin(a+uT*1.1)),1.);}',
  });

// curvas que arrancan paradas: a estas se les suma el impulso que traía el gesto anterior
const FROM_REST = new Set(['io', 'in', 'in2', 'slam']);
const CARRY = 0.38;

/** pista de una mano (o del torso): de A a B en un tiempo, con curva y arco */
class Track {
  constructor(o) {
    this.a = {};
    this.b = {};
    this.c = o;
    this.t = 1;
    this.d = 1;
    this.e = E.io;
    this.arc = 0;
    this.was = {};
    this.vel = {};
    this.mom = null;
    this.set(o);
  }
  set(o) {
    for (const k in o) {
      const v = o[k];

      for (const T of [this.a, this.b, this.c]) {
        T[k] = v?.isVector3 || v?.isQuaternion ? v.clone() : v;
      }
    }

    this.t = this.d = 1;
    this.halt();
  }
  /** se queda sin impulso: acaba de chocar o lo han colocado */
  halt() {
    this.mom = null;

    for (const k in this.c) {
      const v = this.c[k];

      if (v?.isVector3) {
        (this.was[k] ||= V()).copy(v);
        (this.vel[k] ||= V()).set(0, 0, 0);
      } else if (!v?.isQuaternion) {
        this.was[k] = v;
        this.vel[k] = 0;
      }
    }
  }
  /** mide a qué velocidad se mueve cada valor */
  gauge(dt) {
    if (!(dt > 0)) {
      return;
    }

    for (const k in this.was) {
      const v = this.c[k];

      if (v?.isVector3) {
        this.vel[k].subVectors(v, this.was[k]).divideScalar(dt).clampLength(0, 24);
        this.was[k].copy(v);
      } else {
        this.vel[k] = clamp((v - this.was[k]) / dt, -12, 12);
        this.was[k] = v;
      }
    }
  }
  go(d, o, ease = 'io', arc = 0) {
    this.mom = null;

    if (FROM_REST.has(ease)) {
      this.mom = {};

      for (const k in this.vel) {
        const v = this.vel[k];
        this.mom[k] = v?.isVector3 ? v.clone() : v;
      }
    }

    for (const k in this.c) {
      const v = this.c[k];
      const w = o[k] ?? this.b[k];

      if (v?.isVector3 || v?.isQuaternion) {
        this.a[k].copy(v);
        this.b[k].copy(w);
      } else {
        this.a[k] = v;
        this.b[k] = w;
      }
    }

    this.t = 0;
    this.d = Math.max(d, 0.001);
    this.e = E[ease];
    this.arc = arc;
    return this;
  }
  get done() {
    return this.t >= this.d;
  }
  up(dt) {
    if (this.t >= this.d) {
      if (this.t !== this.d + 1) {
        this.cp(1);
        this.t = this.d + 1;
        this.halt();
      }

      return;
    }

    this.t = Math.min(this.d, this.t + dt);
    this.cp(this.e(this.t / this.d), this.t / this.d);
    this.carry();
    this.gauge(dt);
  }
  /** el gesto anterior no se corta en seco: su impulso se apaga dentro del nuevo */
  carry() {
    const end = Math.min(CARRY, this.d);

    if (!this.mom || this.t >= end) {
      return;
    }

    const k = this.t * (1 - this.t / end) ** 2;

    for (const n in this.mom) {
      const m = this.mom[n];

      if (m?.isVector3) {
        const low = Math.min(this.a[n].y, this.b[n].y, this.c[n].y);
        this.c[n].addScaledVector(m, k);
        this.c[n].y = Math.max(low, this.c[n].y);
      } else {
        this.c[n] += m * k;
      }
    }
  }
  cp(k, u = k) {
    for (const n in this.c) {
      const a = this.a[n];
      const b = this.b[n];

      if (b?.isVector3) {
        this.c[n].lerpVectors(a, b, k);
      } else if (b?.isQuaternion) {
        this.c[n].slerpQuaternions(a, b, clamp(k, 0, 1));
      } else {
        this.c[n] = a + (b - a) * k;
      }
    }

    if (this.arc && this.c.p) {
      this.c.p.y += Math.sin(Math.min(1, u) * PI) * this.arc;
    }
  }
}

export class Colossus {
  constructor(scene, tex) {
    const G = {};

    for (const p of ANOMALIA.parts) {
      const q = dec(p.pos, Uint16Array);
      const P = new Float32Array(q.length);

      for (let i = 0; i < q.length; i++) {
        const a = i % 3;
        P[i] = p.lo[a] + (q[i] / 65535) * (p.hi[a] - p.lo[a]);
      }

      const N = dec(p.nor, Int8Array);

      for (let i = 0; i < N.length; i += 3) {
        if (!N[i] && !N[i + 1] && !N[i + 2]) {
          N[i + 1] = 127;
        }
      }

      G[p.name] = {
        P,
        N,
        C: dec(p.col, Uint8Array),
        R: dec(p.rme, Uint8Array),
        U: dec(p.uv, Uint16Array),
        I: p.wide ? dec(p.idx, Uint32Array) : dec(p.idx, Uint16Array),
      };
    }

    this.bones = [];
    this.names = {};
    this.rig = new THREE.Group();
    this.rig.name = 'anomalia';

    const B = (n, par) => {
      const b = new THREE.Bone();
      b.name = n;
      (par || this.rig).add(b);
      this.names[n] = b;
      this.bones.push(b);
      return b;
    };

    const body = [];
    const arms = [];
    const put = (L, part, bone, g, mir) =>
      L.push({ part: G[part], i: this.bones.indexOf(bone), g, mir });
    this.torso = B('torso');
    put(body, 'torso', this.torso, 0);
    this.mask = B('mask');
    put(body, 'mask', this.mask, 3);
    this.jaw = B('jaw', this.mask);
    put(body, 'jaw', this.jaw, 3);
    this.arm = {};

    for (const s of [-1, 1]) {
      const k = s < 0 ? 0 : 1;
      const g = s < 0 ? 1 : 2;
      const a = (this.arm[s] = {
        s,
        sh: B('sh' + s),
        ua: B('ua' + s),
        fa: B('fa' + s),
        pa: B('pa' + s),
        f: [],
        S: V(),
        E: V(),
        W: V(),
        off: 0,
        amp: 0,
      });
      put(arms, 'hombro' + k, a.sh, g);
      put(arms, 'brazo0', a.ua, g);
      put(arms, 'ante' + k, a.fa, g);
      put(arms, 'palma', a.pa, g, s > 0);

      for (let i = 0; i < 4; i++) {
        const f = [];
        let par = a.pa;

        for (let j = 0; j < 3; j++) {
          const b = B(`f${s}${i}${j}`, par);
          put(arms, 'fal' + j, b, g, s > 0);

          if (!j) {
            b.position.set(FX[i] * (s < 0 ? 1 : -1), -0.004, FZ[i]);
            b.scale.setScalar(FK[i]);
          } else {
            b.position.set(0, 0, FL[j - 1]);
          }

          f.push(b);
          par = b;
        }

        a.f.push(f);
      }

      const th = [];
      let par = a.pa;

      for (let j = 0; j < 2; j++) {
        const b = B(`t${s}${j}`, par);
        put(arms, j ? 'fal2' : 'fal0', b, g, s > 0);

        if (!j) {
          b.position.set(0.165 * (s < 0 ? 1 : -1), -0.03, 0.15);
          b.scale.setScalar(1.02);
        } else {
          b.position.set(0, 0, FL[0]);
        }

        th.push(b);
        par = b;
      }

      a.th = th;
      a.hand = new Track({ p: V(), q: Q(), c: 0.3, sp: 0.3 });
    }

    this.sh = [];

    for (let i = 0; i < 27; i++) {
      const k = i < 13 ? 0 : i < 19 ? 1 : 2;
      const b = B('e' + i);
      put(body, 'esq' + k, b, 0);
      this.sh.push({
        b,
        k,
        i,
        r: Math.random(),
        a: Math.random() * 6.28,
        w: 0.5 + Math.random(),
      });
    }

    this.mat = material(tex);
    this.u = this.mat.userData.u;
    // piedra horneada en Blender: llega después; mientras tanto se usa la calculada
    const url = (k) => `${source.base}coloso_${k}.webp`;
    this.ready = Promise.all([texture(url('c'), true), texture(url('n')), texture(url('o'))]).then(
      ([c, n, o]) => {
        this.u.tBc.value = c;
        this.u.tBn.value = n;
        this.u.tBo.value = o;
        this.u.uHQ.value = 1;
      },
      () => {},
    );
    const skel = new THREE.Skeleton(
      this.bones,
      this.bones.map(() => new THREE.Matrix4()),
    );
    this.meshes = [body, arms].map((L, k) => {
      const m = new THREE.SkinnedMesh(this.merge(L), this.mat);
      m.bind(skel, new THREE.Matrix4());
      m.frustumCulled = false;
      m.castShadow = !!k;
      m.receiveShadow = !!k;
      m.name = k ? 'brazos' : 'cuerpo';
      this.rig.add(m);
      return m;
    });
    // luz entre piezas
    const cg = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true)
      .translate(0, 0.5, 0)
      .rotateX(PI / 2);
    this.NT = 9;
    this.tk = new THREE.InstancedBufferAttribute(new Float32Array(this.NT), 1);
    cg.setAttribute('aK', this.tk);
    this.tm = energyMat();
    this.ten = new THREE.InstancedMesh(cg, this.tm, this.NT);
    this.ten.frustumCulled = false;
    this.ten.renderOrder = 6;
    this.rig.add(this.ten);
    this.core = new THREE.Group();
    this.cm = coreMat();
    this.dm = discMat();
    const sp = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), this.cm);
    const d1 = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), this.dm);
    d1.rotation.x = -0.35;
    d1.renderOrder = 7;
    const d2 = d1.clone();
    d2.rotation.x = -1.35;
    d2.scale.setScalar(0.82);
    this.core.add(sp, d1, d2);
    this.rig.add(this.core);
    this.ball = sp;

    for (const m of [sp, d1, d2]) {
      m.frustumCulled = false;
    }

    this.home = V().copy(F).multiplyScalar(-17.2);
    this.body = new Track({
      y: 3.9,
      f: 0,
      x: 0,
      lean: 0.15,
      yaw: 0,
      roll: 0,
      jaw: 0,
      coreK: 1,
      halo: 1,
      hl: 0,
    });
    this.sp = {
      yaw: 0,
      lean: 0,
      x: 0,
      vy: 0,
      hy: 0,
      hp: 0,
      hr: 0,
      jaw: 0,
      kick: 0,
      kv: 0,
      bx: 0,
      by: 0,
      bz: 0,
    };
    this.look = V(0, 1, 0);
    this.t = 0;
    this.free = null;
    this.shake = 0;
    this.glitch = 0;
    this.gt = 0;

    for (const s of [-1, 1]) {
      this.rest(s, 0);
    }

    scene.add(this.rig);
  }
  merge(L) {
    let nv = 0;
    let ni = 0;

    for (const { part: p } of L) {
      nv += p.P.length / 3;
      ni += p.I.length;
    }

    const P = new Float32Array(nv * 3);
    const N = new Int8Array(nv * 3);
    const C = new Float32Array(nv * 3);
    const R = new Uint8Array(nv * 3);
    const SI = new Uint8Array(nv * 4);
    const SW = new Uint8Array(nv * 4);
    const GA = new Float32Array(nv);
    const U = new Uint16Array(nv * 2);
    const I = new Uint32Array(ni);
    let o = 0;
    let k = 0;

    for (const { part: p, i, g, mir } of L) {
      const n = p.P.length / 3;
      P.set(p.P, o * 3);
      N.set(p.N, o * 3);
      R.set(p.R, o * 3);
      U.set(p.U, o * 2);

      for (let j = 0; j < n * 3; j++) {
        C[o * 3 + j] = (p.C[j] / 255) ** 2;
      }

      if (mir) {
        for (let j = 0; j < n; j++) {
          P[(o + j) * 3] *= -1;
          N[(o + j) * 3] *= -1;
        }
      }

      for (let j = 0; j < n; j++) {
        SI[(o + j) * 4] = i;
        SW[(o + j) * 4] = 255;
        GA[o + j] = g;
      }

      for (let j = 0; j < p.I.length; j += 3) {
        I[k++] = p.I[j] + o;
        I[k++] = p.I[j + (mir ? 2 : 1)] + o;
        I[k++] = p.I[j + (mir ? 1 : 2)] + o;
      }

      o += n;
    }

    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(P, 3));
    G.setAttribute('normal', new THREE.BufferAttribute(N, 3, true));
    G.setAttribute('color', new THREE.BufferAttribute(C, 3));
    G.setAttribute('rme', new THREE.BufferAttribute(R, 3, true));
    G.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4));
    G.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true));
    G.setAttribute('aUv', new THREE.BufferAttribute(U, 2, true));
    G.setAttribute('aG', new THREE.BufferAttribute(GA, 1));
    G.setIndex(new THREE.BufferAttribute(I, 1));
    G.boundingSphere = new THREE.Sphere(V(), 60);
    return G;
  }
  get tris() {
    return this.meshes.reduce((a, m) => a + m.geometry.index.count / 3, 0);
  }
  /** punto del mundo desde coordenadas del jefe: x lateral (+ = derecha de pantalla), y altura, z hacia la cámara desde su cuerpo */
  W(x, y, z, o = V()) {
    return o.copy(this.home).addScaledVector(RT, x).addScaledVector(F, z).setY(y);
  }
  /** orientación de mano: f = hacia dónde apuntan los dedos, u = dorso */
  Q(f, u) {
    return basis(f, u, Q());
  }
  hand(s) {
    return this.arm[s].hand;
  }
  /** mano en vigilancia junto al cuerpo */
  restPose(s) {
    return {
      p: this.W(s * 11.2, 5.0, 6.6),
      q: this.Q(
        V()
          .copy(F)
          .multiplyScalar(0.75)
          .addScaledVector(UP, -0.55)
          .addScaledVector(RT, -s * 0.35),
        V()
          .copy(UP)
          .multiplyScalar(0.8)
          .addScaledVector(F, 0.5)
          .addScaledVector(RT, s * 0.25),
      ),
      c: 0.34,
      sp: 0.5,
    };
  }
  rest(s, d = 1.1) {
    const o = this.restPose(s);

    if (d) {
      this.hand(s).go(d, o, 'io', 1.2);
    } else {
      this.hand(s).set(o);
    }

    return this;
  }
  kick(v) {
    this.sp.kv += v;
  }
  setVisible(v) {
    this.rig.visible = v;
  }
  /** separa todas las piezas para la muerte: cada una vuela por su cuenta hacia el núcleo */
  shatter() {
    if (this.free) {
      return;
    }

    this.rig.updateMatrixWorld(true);
    this.free = this.bones.map((b) => {
      const p = V();
      const q = Q();
      const s = V();
      b.matrixWorld.decompose(p, q, s);
      return {
        b,
        p,
        q,
        s,
        v: V(p.x - this.coreP.x, 0, p.z - this.coreP.z)
          .normalize()
          .multiplyScalar(2 + Math.random() * 5)
          .setY(1 + Math.random() * 5),
        w: V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.6),
        d: p.distanceTo(this.coreP),
      };
    });

    for (const f of this.free) {
      this.rig.attach(f.b);
    }
  }
  reset() {
    if (this.free) {
      for (const f of this.free) {
        f.b.scale.setScalar(1);
      }

      this.free = null;

      if (this.names.jaw) {
        this.mask.add(this.jaw);
      }

      for (const s of [-1, 1]) {
        const a = this.arm[s];

        for (let i = 0; i < 4; i++) {
          let par = a.pa;

          for (let j = 0; j < 3; j++) {
            const b = a.f[i][j];
            par.add(b);
            b.quaternion.identity();

            if (!j) {
              b.position.set(FX[i] * (s < 0 ? 1 : -1), -0.004, FZ[i]);
              b.scale.setScalar(FK[i]);
            } else {
              b.position.set(0, 0, FL[j - 1]);
            }

            par = b;
          }
        }

        let par = a.pa;
        a.th.forEach((b, j) => {
          par.add(b);

          if (!j) {
            b.position.set(0.165 * (s < 0 ? 1 : -1), -0.03, 0.15);
            b.scale.setScalar(1.02);
          } else {
            b.position.set(0, 0, FL[0]);
          }

          par = b;
        });
      }

      this.jaw.scale.setScalar(1);
    }

    this.body.set({
      y: 3.9,
      f: 0,
      x: 0,
      lean: 0.15,
      yaw: 0,
      roll: 0,
      jaw: 0,
      coreK: 1,
      halo: 1,
      hl: 0,
    });

    for (const s of [-1, 1]) {
      this.rest(s, 0);
      this.arm[s].amp = 0;
    }

    for (const k in this.sp) {
      this.sp[k] = 0;
    }

    for (const e of this.sh) {
      e.over = null;
    }

    this.suck = 0;
    this.u.uGl.value.set(1, 1, 1, 1);
    this.u.uFl.value.set(0, 0, 0, 0);
    this.u.uDis.value = 0;
    this.core.scale.setScalar(1);
    this.core.visible = this.ten.visible = true;
    this.shake = this.glitch = 0;
  }
  coreP = V();
  headP = V();
  headF = V();
  update(dt) {
    const T = (this.t += dt);
    const B = this.body;
    const sp = this.sp;
    const b = B.c;
    const k = (r) => 1 - Math.exp(-dt * r);
    B.up(dt);
    this.u.uT.value =
      this.tm.uniforms.uT.value =
      this.cm.uniforms.uT.value =
      this.dm.uniforms.uT.value =
        T;
    const fl = this.u.uFl.value;
    fl.multiplyScalar(Math.exp(-dt * 9));
    this.cm.uniforms.uK.value = this.dm.uniforms.uK.value =
      b.coreK * (1 + 0.12 * Math.sin(T * 5.3));

    if (this.free) {
      return this.flying(dt);
    }

    // el torso acompaña a las manos, con peso
    const hr = this.arm[-1].hand.c.p;
    const hl = this.arm[1].hand.c.p;
    const lx = (p) => t4.copy(p).sub(this.home).dot(RT);
    const lz = (p) => t4.copy(p).sub(this.home).dot(F);
    const xr = lx(hr);
    const xl = lx(hl);
    const zr = lz(hr);
    const zl = lz(hl);
    const yaw = clamp((zr - zl) * 0.032, -0.42, 0.42);
    const lean = clamp(
      (Math.max(zr, zl) - 9) * 0.018 - (Math.max(hr.y, hl.y) - 9) * 0.014,
      -0.16,
      0.22,
    );
    const ox = clamp((xr + xl) * 0.13, -2.2, 2.2);
    sp.yaw += (yaw - sp.yaw) * k(3.4);
    sp.lean += (lean - sp.lean) * k(3.8);
    sp.x += (ox - sp.x) * k(3);
    sp.kv += (-sp.kick * 60 - sp.kv * 7) * dt;
    sp.kick += sp.kv * dt;
    this.shake = Math.max(0, this.shake - dt * 1.4);
    const br = Math.sin(T * 0.9);
    const L = b.lean + sp.lean + sp.kick * 0.06 + br * 0.012;
    const Y = b.yaw + sp.yaw + Math.sin(T * 0.43) * 0.025;
    const R = b.roll + Math.sin(T * 0.61) * 0.012 - sp.x * 0.018;
    const jx = this.shake * Math.sin(T * 61) * 0.12;
    this.torso.position
      .copy(this.home)
      .addScaledVector(RT, b.x + sp.x + jx)
      .addScaledVector(F, b.f - Math.abs(sp.kick) * 0.5)
      .setY(b.y + br * 0.16 - sp.kick * 0.5);
    this.torso.quaternion.setFromEuler(e1.set(L, PI / 4 + Y, R, 'YXZ'));
    this.torso.scale.setScalar(S);
    this.torso.updateMatrix();
    const TM = this.torso.matrix;
    const TQ = this.torso.quaternion;
    // cabeza: sigue al objetivo con retraso
    const neck = t1.set(0, 0.455, 0.0).applyMatrix4(TM).clone();
    const d = V().copy(this.look).sub(neck);
    const hd = Math.hypot(d.x, d.z);
    const wy = clamp(Math.atan2(d.x, d.z) - PI / 4 - Y, -0.75, 0.75);
    const wp = clamp(Math.atan2(-d.y, hd) - L, -0.35, 0.62);
    sp.hy += (wy - sp.hy) * k(3.2);
    sp.hp += (wp - sp.hp) * k(3.2);
    sp.jaw += (b.jaw - sp.jaw) * k(9);
    q1.setFromEuler(
      e1.set(sp.hp + b.hl - sp.jaw * 0.22, sp.hy, Math.sin(T * 0.7) * 0.03 + sp.hy * 0.12, 'YXZ'),
    );
    this.mask.quaternion.copy(TQ).multiply(q1);
    this.mask.scale.setScalar(HD);
    this.mask.position
      .copy(neck)
      .add(t2.set(0, 0.175, 0.075).multiplyScalar(HD).applyQuaternion(this.mask.quaternion));
    this.mask.position.y += Math.sin(T * 1.1) * 0.1;
    this.jaw.quaternion.setFromEuler(e1.set(sp.jaw * 0.52, 0, 0));
    this.jaw.position.set(
      0,
      -0.095 * (1 - Math.cos(sp.jaw * 0.52)) - sp.jaw * 0.035,
      -sp.jaw * 0.02,
    );
    this.headP.copy(this.mask.position);
    this.headF.set(0, 0, 1).applyQuaternion(this.mask.quaternion);
    this.core.position.set(0, -0.045, 0.15).applyMatrix4(TM);
    this.coreP.copy(this.core.position);
    this.u.uCoreP.value.copy(this.coreP).addScaledVector(F, 0.6);
    this.u.uCoreI.value = b.coreK;
    this.core.quaternion.copy(TQ);
    this.ball.scale.setScalar(1.02 + 0.05 * Math.sin(T * 3.1));
    let n = 0;

    const ten = (A, C, r, kk) => {
      const L = t4.subVectors(C, A);
      const l = L.length();

      if (l < 0.02) {
        l;
      }

      m1.identity();
      q2.setFromUnitVectors(t3.set(0, 0, 1), L.multiplyScalar(1 / (l || 1)));
      m1.compose(A, q2, t2.set(r, r, Math.max(l, 0.01)));
      this.ten.setMatrixAt(n, m1);
      this.tk.array[n++] = kk;
    };

    for (const s of [-1, 1]) {
      const a = this.arm[s];
      const H = a.hand;
      H.up(dt);
      const c = H.c;
      a.W.copy(c.p);

      if (a.amp) {
        a.W.x += Math.sin(T * 47 + s) * a.amp;
        a.W.y += Math.sin(T * 39) * a.amp * 0.6;
        a.W.z += Math.cos(T * 43) * a.amp;
      }

      a.S.set(s * 0.615, 0.275, -0.02).applyMatrix4(TM);
      const D = t1.subVectors(a.W, a.S);
      const dl = D.length() || 1;
      D.multiplyScalar(1 / dl);
      const st = Math.max(1, dl / ((L1 + L2) * 0.985));
      const l1 = L1 * st;
      const l2 = L2 * st;
      const ca = clamp((l1 * l1 + dl * dl - l2 * l2) / (2 * l1 * dl), -1, 1);
      const pole = t2
        .copy(RT)
        .multiplyScalar(s * 0.95)
        .addScaledVector(UP, 0.75)
        .addScaledVector(F, -0.25);
      pole.addScaledVector(D, -pole.dot(D)).normalize();
      a.E.copy(a.S)
        .addScaledVector(D, l1 * ca)
        .addScaledVector(pole, l1 * Math.sqrt(1 - ca * ca));
      const pl = pole.clone();
      a.sh.position.copy(a.S);
      a.sh.quaternion.copy(TQ);

      {
        const lift = clamp((a.E.y - a.S.y) / L1, -0.6, 0.9);
        q1.setFromEuler(
          e1.set(-clamp((lz(a.E) - lz(a.S)) / L1, -0.4, 0.8) * 0.25, 0, s * lift * 0.45),
        );
        a.sh.quaternion.multiply(q1);
      }

      a.sh.scale.setScalar(S);

      const seg = (b, A, C, len, u) => {
        const f = t4.subVectors(C, A);
        const l = f.length();
        f.multiplyScalar(1 / l);
        const g = (l - len) * 0.5;
        b.position.copy(A).addScaledVector(f, g);
        basis(f.clone(), u, b.quaternion);
        b.scale.setScalar(S);
        return g;
      };

      const g1 = seg(a.ua, a.S, a.E, L1, pl);
      const g2 = seg(a.fa, a.E, a.W, L2, pl);
      a.pa.position.copy(a.W);
      a.pa.quaternion.copy(c.q);
      a.pa.scale.setScalar(HS);
      const cu = c.c;
      const sgn = s < 0 ? 1 : -1;

      for (let i = 0; i < 4; i++) {
        const w = Math.sin(T * (1.1 + i * 0.17) + i * 1.3 + s) * 0.045 * (1 - cu * 0.6);
        const f = a.f[i];
        f[0].quaternion.setFromEuler(
          e1.set(cu * 1.42 + w, sgn * FY[i] * c.sp * (1 - cu * 0.8), 0, 'YXZ'),
        );
        f[1].quaternion.setFromEuler(e1.set(cu * 1.62 + w * 0.7 + 0.06, 0, 0));
        f[2].quaternion.setFromEuler(e1.set(cu * 1.05 + 0.04, 0, 0));
      }

      a.th[0].quaternion.setFromEuler(
        e1.set(
          0.18 + cu * 0.55,
          sgn * (0.8 - cu * 1.05 + c.sp * 0.22),
          sgn * (-0.5 + cu * 0.1),
          'YXZ',
        ),
      );
      a.th[1].quaternion.setFromEuler(e1.set(0.12 + cu * 0.85, sgn * -cu * 0.25, 0, 'YXZ'));
      const gl = this.u.uGl.value.getComponent(s < 0 ? 1 : 2);
      const ek = 0.55 + (st - 1) * 1.6 + (gl - 1) * 0.4;
      ten(
        a.S,
        t1.copy(a.ua.position).addScaledVector(V().subVectors(a.E, a.S).normalize(), 0.4),
        0.062 * S,
        ek,
      );
      ten(
        V()
          .copy(a.E)
          .addScaledVector(V().subVectors(a.S, a.E).normalize(), g1 + 0.5),
        V()
          .copy(a.E)
          .addScaledVector(V().subVectors(a.W, a.E).normalize(), g2 + 0.5),
        0.06 * S,
        ek,
      );
      ten(
        V()
          .copy(a.W)
          .addScaledVector(V().subVectors(a.E, a.W).normalize(), g2 + 0.5),
        V()
          .copy(a.W)
          .addScaledVector(V(0, 0, 1).applyQuaternion(c.q), 0.15),
        0.064 * S,
        ek,
      );
    }

    ten(
      t1.set(0, 0.34, -0.02).applyMatrix4(TM).clone(),
      V()
        .copy(this.mask.position)
        .addScaledVector(V(0, -0.12 * HD, -0.03 * HD).applyQuaternion(this.mask.quaternion), 1),
      0.07 * S,
      0.7,
    );
    ten(
      t1.set(0, -0.5, -0.04).applyMatrix4(TM).clone(),
      V().copy(this.torso.position).setY(-14),
      0.1 * S,
      0.55,
    );
    ten(this.coreP.clone(), V().copy(this.coreP).addScaledVector(F, -0.01), 0.01, 0);
    this.ten.instanceMatrix.needsUpdate = this.tk.needsUpdate = true;

    // corona flotante y restos en órbita
    for (const e of this.sh) {
      const o = e.b;

      if (e.over) {
        o.position.copy(e.over.p);
        o.quaternion.setFromEuler(e1.set(e.over.a, e.over.a * 0.7, e.a));
        o.scale.setScalar(S * e.over.s);
        continue;
      }

      if (e.k === 0) {
        const m = 13;
        const a = (e.i / m) * PI * 2 + T * 0.07;
        const rr = (0.62 + 0.05 * Math.sin(T * 0.8 + e.i * 2.1)) * S * (1 + (1 - b.halo) * 1.6);
        o.position
          .set(Math.cos(a) * rr, Math.sin(a) * rr, -0.3 * S)
          .applyQuaternion(TQ)
          .add(t1.copy(neck).addScaledVector(UP, 2.6));
        q1.setFromEuler(
          e1.set(0.15 * Math.sin(T + e.i), 0.3 * Math.sin(T * 0.5 + e.i), a - PI / 2),
        );
        o.quaternion.copy(TQ).multiply(q1);
        o.scale.setScalar(S * (0.62 + (0.3 * ((e.i * 5) % 4)) / 3) * clamp(b.halo * 1.5, 0.001, 1));
      } else {
        const w = T * (0.1 + 0.16 * e.w) + e.a;
        const rr = 6 + e.r * 8;
        const y = -1.5 - e.r * 6 + Math.sin(T * 0.6 * e.w + e.a) * 1.2 + (e.i % 5 === 0 ? 7 : 0);
        o.position
          .copy(this.home)
          .addScaledVector(RT, Math.cos(w) * rr * 1.25)
          .addScaledVector(F, Math.sin(w) * rr * 0.45 - 2.5)
          .setY(y);
        o.quaternion.setFromEuler(e1.set(w * 1.3, w, e.a));
        o.scale.setScalar(S * (0.7 + e.r * 0.7));
      }
    }

    if (this.glitch > 0) {
      this.glitch -= dt;

      if ((this.gt -= dt) < 0) {
        this.gt = 0.045;
        this.gs = Math.random();
      }

      if (this.gs > 0.35) {
        for (const n of ['mask', 'sh-1', 'sh1', 'torso']) {
          const o = this.names[n];
          const a = Math.sin(this.gs * 91 + n.length * 7) * 0.5 * Math.min(1, this.glitch * 3);
          o.position.addScaledVector(RT, a * 2.2);
          o.position.y += a * 0.8;
        }
      }
    }
  }
  flying(dt) {
    const c = this.coreP;
    const k = this.suck || 0;

    for (const f of this.free) {
      const D = t1.subVectors(c, f.p);
      const l = D.length() || 0.01;
      f.v.multiplyScalar(Math.exp(-dt * (0.7 - k * 0.4)));
      f.v.addScaledVector(D, ((k * (26 + 90 / (l + 1))) / l) * dt * 1.0);
      f.p.addScaledVector(f.v, dt);
      q1.setFromEuler(e1.set(f.w.x * dt, f.w.y * dt, f.w.z * dt));
      f.q.premultiply(q1);
      f.b.position.copy(f.p);
      f.b.quaternion.copy(f.q);
      const z = k > 0 ? clamp((l - 0.6) / 5, 0, 1) : 1;
      f.z = Math.min(f.z ?? 1, z);
      f.b.scale.copy(f.s).multiplyScalar(Math.max(0.0001, f.z));
    }
  }
  dispose() {
    this.rig.removeFromParent();
  }
}
export { E as EASE, lerp };
