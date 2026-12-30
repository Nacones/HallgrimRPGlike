// PELEADOR generico: malla esculpida + armas + tela por cadenas + clips + ragdoll. Una clase = un `def` (heroes/<id>.js).
import { Fabric, clothDepthMaterial, CLOTH_PARS, CLOTH_POSITION } from './fabric.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  buildRig,
  setHand,
  updateHands,
  sculptMaterial,
  Animator,
  NEUTRAL,
  OFF,
  POSE_N,
  toVec,
  CH,
  compileClip,
  sampleClip,
  mocapLoco,
  mocapClip,
  mirrorPose,
} from './rig.js';
import { Ragdoll } from './ragdoll.js';
import { Dynamics } from './dynamics.js';
import { Blink, Liveliness } from './liveliness.js';
import { Stepper } from './steps.js';
import { flow } from './flow.js';
import { WRISTS } from '../data/wrist-data.js';
import { championMaterial } from './champion-material.js';
import {
  BLANK,
  SLOTS,
  acquireTextures,
  championTextureSize,
  filterIndex,
} from './champion-assets.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const D = Math.PI / 180;
export const lerp = (a, b, u) => a + (b - a) * u;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export { NEUTRAL, OFF, toVec, CH, mocapClip, mirrorPose };

// ============================================================ AYUDAS PARA CLIPS
// Convenio: azimut 0=frente, + hacia SU derecha (-X), en grados. elev = elevacion de la hoja.
export const mix = (a, b, u) => {
  const o = {};

  for (const k in { ...a, ...b }) {
    const p = a[k] || b[k];
    const q = b[k] || a[k];
    o[k] = p.map((x, i) => lerp(x, q[i], u));
  }

  return o;
};

export const dirAz = (az, el) => [
  -Math.sin(az * D) * Math.cos(el * D),
  Math.sin(el * D),
  Math.cos(az * D) * Math.cos(el * D),
];

/** barrido: interpola A->B en claves lineales mientras mano y hoja recorren un arco. a: {h:[az0,az1],b:[az0,az1],y:[..],el:[..],r:[..]}  */
export function sweep(t0, t1, n, A, B, a, first = 0) {
  const K = [];

  for (let i = first; i <= n; i++) {
    const u = i / n;
    const ub = u * u * (3 - 2 * u) * 0.45 + u * 0.55;
    const us = Math.min(1, u * 1.25);
    const us2 = us * (2 - us);
    const p = mix(A, B, us2);
    const h = lerp(a.h[0], a.h[1], u) * D;
    const r = lerp(a.r[0], a.r[1], u) + Math.sin(u * Math.PI) * (a.rb || 0);
    p.hR = [
      -Math.sin(h) * r + (a.cx || 0),
      lerp(a.y[0], a.y[1], u) + Math.sin(u * Math.PI) * (a.yb || 0),
      Math.cos(h) * r + (a.cz || 0),
    ];
    p.dR = dirAz(
      lerp(a.b[0], a.b[1], ub),
      lerp(a.el[0], a.el[1], ub) + Math.sin(u * Math.PI) * (a.elb || 0),
    );
    K.push({ t: lerp(t0, t1, u), ease: 'lin', ...p });
  }

  return K;
}

/** barrido vertical: angulos en el plano YZ (0=frente, 90=arriba, 180=atras) */
export function chop(t0, t1, n, A, B, a, first = 0) {
  const K = [];

  for (let i = first; i <= n; i++) {
    const u = i / n;
    const us = Math.min(1, u * 1.2);
    const p = mix(A, B, us * (2 - us));
    const ub = u * u * (3 - 2 * u) * 0.4 + u * 0.6;
    const h = lerp(a.h[0], a.h[1], u) * D;
    const b = lerp(a.b[0], a.b[1], ub) * D;
    const x = lerp(a.x[0], a.x[1], u);
    const r = lerp(a.r[0], a.r[1], u);
    p.hR = [
      x,
      lerp(a.cy[0], a.cy[1], u) + Math.sin(h) * r,
      lerp(a.cz[0], a.cz[1], u) + Math.cos(h) * r,
    ];
    const s = lerp(a.sx ? a.sx[0] : 0, a.sx ? a.sx[1] : 0, u);
    p.dR = [s, Math.sin(b), Math.cos(b)];

    if (a.two) {
      p.hL = [p.hR[0] + 0.05, p.hR[1] - p.dR[1] * 0.13, p.hR[2] - p.dR[2] * 0.13];
    }

    K.push({ t: lerp(t0, t1, u), ease: 'lin', ...p });
  }

  return K;
}

export const at = (a, u) => {
  const h = lerp(a.h[0], a.h[1], u) * D;
  const r = lerp(a.r[0], a.r[1], u);
  return {
    hR: [-Math.sin(h) * r + (a.cx || 0), lerp(a.y[0], a.y[1], u), Math.cos(h) * r + (a.cz || 0)],
    dR: dirAz(lerp(a.b[0], a.b[1], u), lerp(a.el[0], a.el[1], u)),
  };
};

/** captura real de levantarse ('levantar_bocarriba'|'levantar_bocabajo') adaptada: vuelve a la guardia, el arma no se hunde y el escudo se apoya plano mientras la mano esta baja */
export function getupClip(name, idle, { dur = 1.2, end = 0.95, dR = [-0.55, 0.1, 0.83] } = {}) {
  const H = toVec(idle, NEUTRAL);
  const c = mocapClip(name, { dur, end });
  c.events = c.events.filter((e) => e.name === 'end');
  c.fade = 0.25;
  const D = c.dense;
  const N = POSE_N;

  for (let f = 0; f < c.nf; f++) {
    const p = D.subarray(f * N, f * N + N);
    const t = f / (c.nf - 1);

    const sm = (a, b, x) => {
      x = clamp((x - a) / (b - a), 0, 1);
      return x * x * (3 - 2 * x);
    };

    const u = sm(0.7, 1, t);
    const a = sm(0.2, 0.75, p[OFF.hL + 1]);
    p[OFF.sN] = 0.3 + 0.25 * a;
    p[OFF.sN + 1] = 1 - 0.85 * a;
    p[OFF.sN + 2] = 0.2 + 0.6 * a;

    for (let i = 0; i < 3; i++) {
      p[OFF.dR + i] = dR[i];
    }

    for (let j = 0; j < N; j++) {
      p[j] += (H[j] - p[j]) * u;
    }

    const l = Math.hypot(p[OFF.dR], p[OFF.dR + 2]) || 1;
    const m = clamp((0.08 - p[OFF.hR + 1]) / 1.1, -1, 0.3) * 1.05;

    if (p[OFF.dR + 1] < m * l) {
      p[OFF.dR + 1] = m * l;
    }
  }

  return c;
}

/** CADENA CINETICA: desfasa cada canal del clip. Los pies y la cadera se adelantan, la columna y el pecho van detras, la mano manda y el arma y el brazo libre se rezagan.
 *  k escala el desfase (1 = golpe normal, 1.5 = pesado). Los eventos no se mueven. No usar en bucles. lead:{canal:segundos} cambia un canal. */
const LEAD = {
  fR: 0.04,
  aR: 0.034,
  kR: 0.04,
  fL: 0.04,
  aL: 0.034,
  kL: 0.04,
  hip: 0.03,
  hipR: 0.032,
  spR: 0.019,
  chR: 0.009,
  hdR: 0.012,
  hR: 0,
  eR: 0.004,
  dR: -0.005,
  hL: -0.014,
  eL: -0.012,
  sN: -0.014,
  dL: -0.014,
};

/** def.arcs={clip:[t0,t1,T0,T1]}: el arco escrito entre t0 y t1 se reparte entre T0 y T1 con arranque y salida suaves (velocidad en campana). Los eventos no se mueven. */
export function stretch(c, [a, b, A, B, k = 0.6]) {
  const E = (c.events || []).find((e) => e.name === 'end')?.t ?? c.dur;
  const z = Math.max(E, B + 0.03);

  const f = (t) => {
    if (t <= a) {
      return a > 0 ? (t * A) / a : 0;
    }

    if (t < b) {
      const u = (t - a) / (b - a);
      const s = 0.5 - Math.sin(Math.asin(clamp(1 - 2 * u, -1, 1)) / 3);
      return A + (B - A) * (u * (1 - k) + s * k);
    }

    if (t < z) {
      return B + ((z - B) * (t - b)) / (z - b);
    }

    return t;
  };

  return {
    ...c,
    arc: 1,
    ...(Array.isArray(c.spin) ? { spin: [f(c.spin[0]), f(c.spin[1]), c.spin[2]] } : {}),
    keys: c.keys.map((k) => ({ ...k, t: f(k.t) })),
    ...(c.sparse ? { sparse: c.sparse.map((k) => ({ ...k, t: f(k.t) })) } : {}),
  };
}

export function chain(clip, k = 1, lead = {}) {
  const c = compileClip(clip);
  const n = Math.ceil(clip.dur * 120);
  const v = new Float32Array(POSE_N);
  const keys = [];
  const T = clip.dur;

  for (let i = 0; i <= n; i++) {
    const t = (T * i) / n;
    const o = { t, ease: 'lin' };

    for (const ch in CH) {
      const w = Math.min(1, t / 0.05, (T - t) / 0.05);
      const l = (lead[ch] ?? LEAD[ch] * k) * w;
      sampleClip(c, clamp(t + l, 0, T), v);
      o[ch] = Array.from(v.subarray(OFF[ch], OFF[ch] + CH[ch]));
    }

    keys.push(o);
  }

  // pasos: el pie que cambia de sitio tarda algo mas (media movil de 50 ms), se levanta en arco, despega el talon y apoya primero el talon
  for (const S of 'RL') {
    const F = 'f' + S;
    const A = 'a' + S;
    const W = 3;
    const src = keys.map((q) => q[F]);
    keys.forEach((q, i) => {
      const m = [0, 0, 0];

      for (let d = -W; d <= W; d++) {
        const z = src[clamp(i + d, 0, n)];

        for (let a = 0; a < 3; a++) {
          m[a] += z[a] / (2 * W + 1);
        }
      }

      q[F] = m;
    });
    const sp = (i) =>
      i < 1
        ? 0
        : (Math.hypot(keys[i][F][0] - keys[i - 1][F][0], keys[i][F][2] - keys[i - 1][F][2]) * n) /
          T;

    for (let i = 1; i <= n; i++) {
      if (sp(i) < 0.5) {
        continue;
      }

      let e = i;

      while (e < n && sp(e + 1) >= 0.5) {
        e++;
      }

      let L = 0;

      for (let j = i; j <= e; j++) {
        L += (sp(j) * T) / n;
      }

      if (L > 0.06) {
        let u = 0;
        const h = Math.min(0.12, 0.03 + 0.14 * L);

        for (let j = i; j <= e; j++) {
          u += (sp(j) * T) / n / L;
          const k = Math.sin(Math.PI * Math.min(1, u));
          keys[j][F][1] += h * Math.pow(k, 0.7);
          keys[j][A] = [
            keys[j][A][0] + 0.45 * Math.sin(2 * Math.PI * u) * Math.min(1, L * 3),
            keys[j][A][1],
          ];
        }
      }

      i = e;
    }
  }

  return { ...clip, keys, sparse: clip.sparse || clip.keys };
}

// ============================================================ GEOMETRIA DE ARMAS
export class Geo {
  constructor() {
    this.p = [];
    this.c = [];
    this.r = [];
  }
  tri(a, b, c, col, r) {
    this.p.push(...a, ...b, ...c);

    for (let i = 0; i < 3; i++) {
      this.c.push(...(Array.isArray(col[0]) ? col[i] : col));
      this.r.push(...(Array.isArray(r[0]) ? r[i] : r));
    }
  }
  quad(a, b, c, d, col, r) {
    this.tri(a, b, c, col, r);
    this.tri(a, c, d, col, r);
  }
  // prisma: contornos A y B (mismo n, antihorario visto desde B)
  loft(A, B, col, r, capA, capB) {
    const n = A.length;

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.quad(A[i], A[j], B[j], B[i], col, r);
    }

    if (capA) {
      for (let i = 1; i < n - 1; i++) {
        this.tri(A[0], A[i + 1], A[i], col, r);
      }
    }

    if (capB) {
      for (let i = 1; i < n - 1; i++) {
        this.tri(B[0], B[i], B[i + 1], col, r);
      }
    }
  }
  box(c, h, col, r, rz = 0) {
    const cs = Math.cos(rz);
    const sn = Math.sin(rz);
    const P = (z) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) => [
        c[0] + x * h[0] * cs - y * h[1] * sn,
        c[1] + x * h[0] * sn + y * h[1] * cs,
        c[2] + z * h[2],
      ]);
    this.loft(P(-1), P(1), col, r, 1, 1);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('rme', new THREE.Float32BufferAttribute(this.r, 3));
    const k = [];

    for (let i = 0; i < this.r.length; i += 3) {
      k.push(this.r[i + 1] > 0.28 ? 3 : this.r[i + 2] > 0.5 ? 0 : 2);
    }

    g.setAttribute('srf', new THREE.Float32BufferAttribute(k, 1));
    g.computeVertexNormals();
    return g;
  }
}
export const FE = [0.4, 0.42, 0.46];
export const FED = [0.13, 0.135, 0.15];
export const EDGE = [0.72, 0.76, 0.82];
export const RUST = [0.17, 0.075, 0.035];
export const WOOD = [0.17, 0.095, 0.045];
export const LEA = [0.07, 0.036, 0.02];
export const GLY = [0.1, 0.3, 0.42];
export const mI = [0.38, 0.6, 0];
export const mD = [0.55, 0.45, 0];
export const mE = [0.2, 0.7, 0];
export const mW = [0.85, 0, 0];
export const mR = [0.5, 0, 1];
export const GL = [
  [
    [0, -1, 0, 1],
    [-0.8, 0.2, 0, 1],
    [0.8, 0.2, 0, 1],
  ],
  [
    [-0.6, -1, -0.6, 1],
    [-0.6, 1, 0.7, 0.3],
    [0.7, 0.3, -0.6, -0.2],
  ],
  [
    [0, -1, 0, 1],
    [-0.8, 0.7, 0.8, -0.1],
    [-0.8, 0, 0.8, -0.8],
  ],
  [
    [-0.7, -1, 0.7, 1],
    [0.7, -1, -0.7, 1],
  ],
  [
    [-0.6, -1, -0.6, 1],
    [0.6, -1, 0.6, 1],
    [-0.6, 0.4, 0.6, -0.4],
  ],
  [
    [0, -1, 0, 1],
    [0, 1, 0.8, 0.4],
    [0, 0.3, 0.8, -0.3],
  ],
];
/** anillo de n lados en el plano XY a la altura z (para Geo.loft) */
export const ringXY = (z, rx, ry = rx, n = 8, cx = 0, cy = 0, rot = 0.39) =>
  [...Array(n)].map((_, i) => {
    const a = (i / n) * Math.PI * 2 + rot;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z];
  });

// Las runas de arma deben mirar hacia fuera: corrige el sentido de cada triangulo emisivo
export function fixRunes(geo, normalOf) {
  const p = geo.attributes.position;
  const r = geo.attributes.rme;
  const a = V();
  const b = V();
  const c = V();
  const n = V();

  for (let i = 0; i < p.count; i += 3) {
    if (r.getZ(i) < 0.9) {
      continue;
    }

    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(c.clone().sub(a));

    if (n.dot(normalOf(a)) < 0) {
      p.setXYZ(i + 1, c.x, c.y, c.z);
      p.setXYZ(i + 2, b.x, b.y, b.z);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

// ============================================================ TELA Y PELO (verlet por cadenas, buffers fijos, paso variable)
// tipos: cone/up = desvio maximo (coseno) respecto a la forma de reposo y subida maxima (seno); rigidez hacia la forma de reposo, amortiguacion por 1/60 s, viento, gravedad y capsulas del cuerpo que la frenan [huesoA,huesoB,rA,rB]
const TORSO = [
  ['spine', 'chest', 0.17, 0.2],
  ['chest', 'neck', 0.2, 0.13],
  ['hips', 'spine', 0.17, 0.17],
];
const LEGS = [
  ['ulR', 'llR', 0.128, 0.1],
  ['ulL', 'llL', 0.128, 0.1],
  ['llR', 'ftR', 0.1, 0.08],
  ['llL', 'ftL', 0.1, 0.08],
];

export const CLOTH_KINDS = {
  skirt: {
    cone: 0.25,
    up: 0.1,
    stiff: 0.075,
    damp: 0.9,
    wind: 0.5,
    g: 11,
    caps: LEGS,
  },
  robe: {
    cone: 0.2,
    up: 0.15,
    stiff: 0.07,
    damp: 0.88,
    wind: 0.6,
    g: 11,
    caps: LEGS,
  },
  cape: {
    cone: 0.45,
    up: 0.3,
    vmax: 0.085,
    stiff: 0.055,
    damp: 0.9,
    wind: 1,
    g: 11,
    caps: TORSO,
  },
  braid: {
    cone: -0.2,
    up: 0.5,
    stiff: 0.045,
    damp: 0.925,
    wind: 0.35,
    g: 12,
    caps: [
      ['chest', 'neck', 0.225, 0.16],
      ['neck', 'head', 0.12, 0.12],
    ],
  },
  hair: {
    cone: 0.2,
    up: 0.4,
    stiff: 0.1,
    damp: 0.9,
    wind: 0.8,
    g: 9,
    caps: [
      ['chest', 'neck', 0.21, 0.14],
      ['neck', 'head', 0.11, 0.115],
    ],
  },
  sleeve: {
    cone: 0.2,
    up: 0.5,
    stiff: 0.09,
    damp: 0.89,
    wind: 0.6,
    g: 10,
    caps: [],
  },
  scarf: {
    cone: -0.3,
    up: 0.35,
    stiff: 0.03,
    damp: 0.93,
    wind: 1.8,
    g: 6.5,
    caps: TORSO,
  },
};

class Cloth {
  constructor(rig, chains, kinds, legs) {
    this.rig = rig;
    const sc = (this.sc = rig.scale || 1);
    let tot = 0;
    let nb = 0;
    this.K = {};
    const caps = (this.capL = []);
    this.ch = chains.map((c) => {
      let k = c.kind;

      if (!CLOTH_KINDS[k] && !kinds?.[k]) {
        k = 'skirt';
      }

      if (!this.K[k]) {
        const d = {
          ...(CLOTH_KINDS[k] || CLOTH_KINDS.skirt),
          ...(kinds?.[k] || {}),
        };
        d.k0 = caps.length;

        const body =
          d.caps === LEGS && legs
            ? LEGS.map(([a, b], i) => [a, b, legs[i > 1 ? 2 : 0], legs[i > 1 ? 3 : 1]])
            : d.caps;

        for (const q of body) {
          caps.push({
            a: rig.B[q[0]],
            b: rig.B[q[1]],
            r0: q[2] * sc,
            r1: q[3] * sc,
          });
        }

        d.k1 = caps.length;
        this.K[k] = d;
      }

      const K = this.K[k];
      const o = {
        on: true,
        slot: c.hueco || 'pelo',
        par: rig.B[c.p],
        K,
        kind: k,
        stiff: c.stiff ?? K.stiff,
        damp: c.damp ?? K.damp,
        s: tot,
        b: nb,
        m: c.pts.length,
        len: [],
        dir: [],
        ph: tot * 1.7,
        rest: c.pts.map((p) => V(...p).sub(rig.J[c.p])),
      };

      // de qué lado de la pierna cuelga: hacia fuera del cuerpo
      const end = c.pts[c.pts.length - 1];
      o.side = K.caps === LEGS ? V(end[0], 0, end[2] - rig.J.hips.z).normalize() : null;
      o.out = V();
      o.laps = [0, 0];
      o.lift = 0.012 + (c.nivel || 0) * 0.02;

      for (let i = 0; i < o.m - 1; i++) {
        const d = o.rest[i + 1].clone().sub(o.rest[i]);
        o.len.push(d.length() * sc);
        o.dir.push(d.normalize());
      }

      tot += o.m;
      nb += o.m - 1;
      return o;
    });
    // uniones laterales punto i con punto i: c.link='nombre de cadena' (vale para corros cerrados); las 'cape' se unen solas por orden
    const lk = [];
    const own = [];
    chains.forEach((c, i) => {
      let j = c.link != null ? chains.findIndex((x) => x.n === c.link) : -1;

      if (j < 0 && c.link == null && c.kind === 'cape') {
        j = chains.findIndex((x, k) => k > i && x.kind === 'cape');
      }

      if (j >= 0 && j !== i) {
        for (let k = 1; k < Math.min(this.ch[i].m, this.ch[j].m); k++) {
          lk.push(
            (this.ch[i].s + k) * 3,
            (this.ch[j].s + k) * 3,
            V(...c.pts[k]).distanceTo(V(...chains[j].pts[k])) * sc,
          );
          own.push(i);
        }
      }
    });
    this.lk = Float32Array.from(lk);
    this.lkOwner = own;
    this.P = new Float32Array(tot * 3);
    this.O = new Float32Array(tot * 3);
    this.T = new Float32Array(tot * 3);
    const bones = [];
    const inv = [];
    chains.forEach((c) => {
      for (let i = 0; i < c.pts.length - 1; i++) {
        const b = new THREE.Bone();
        b.matrixAutoUpdate = false;
        b.matrixWorldAutoUpdate = false;
        bones.push(b);
        inv.push(new THREE.Matrix4().makeTranslation(-c.pts[i][0], -c.pts[i][1], -c.pts[i][2]));
      }
    });
    this.bones = bones;
    this.inverses = inv;
    this.first = true;
    this.h = 1 / 60;
    this.tt = 0;
    this.v = V();
    this.w = V();
    this.q = new THREE.Quaternion();
    this.q2 = new THREE.Quaternion();
    this.one = V(sc, sc, sc);
    this.ps = V();
    this.cp = new Float32Array(caps.length * 8);
    this.wind = V(0.5, 0, 0.35);
  }
  reset() {
    this.first = true;
  }
  /** solo se simula la tela de las prendas puestas */
  wear(on) {
    for (const c of this.ch) {
      c.on = on(c.slot);
    }

    this.first = true;
  }
  update(dt) {
    const { P, O, T, v, w, cp, capL, ch } = this;

    for (let k = 0; k < capL.length; k++) {
      const K = capL[k];
      const e = K.a.matrixWorld.elements;
      const f = K.b.matrixWorld.elements;
      const j = k * 8;
      cp[j] = e[12];
      cp[j + 1] = e[13];
      cp[j + 2] = e[14];
      cp[j + 3] = f[12] - e[12];
      cp[j + 4] = f[13] - e[13];
      cp[j + 5] = f[14] - e[14];
      cp[j + 6] = K.r0;
      cp[j + 7] = K.r1;
    }

    for (let ci = 0; ci < ch.length; ci++) {
      const c = ch[ci];

      if (!c.on) {
        continue;
      }

      const M = c.par.matrixWorld;

      if (c.side) {
        c.out.copy(c.side).transformDirection(M).setY(0).normalize();
      }

      for (let i = 0; i < c.m; i++) {
        v.copy(c.rest[i]).applyMatrix4(M);
        const j = (c.s + i) * 3;
        T[j] = v.x;
        T[j + 1] = v.y;
        T[j + 2] = v.z;
      }

      c.seat = 0;

      if (c.side) {
        this.drape(c, 0, dt);
        this.drape(c, 1, dt);
      }
    }

    if (!this.first && Math.hypot(P[0] - T[0], P[1] - T[1], P[2] - T[2]) > 1.6) {
      this.first = true;
    }

    if (this.first) {
      P.set(T);
      O.set(T);
      this.first = false;
    }

    if (dt > 1e-6) {
      const d = Math.min(dt, 0.05);
      const n = Math.ceil(d * 75 - 1e-6);
      const h = d / n;

      for (let i = 0; i < n; i++) {
        this.step(h, 1 / (n - i));
      }
    }

    for (let ci = 0; ci < ch.length; ci++) {
      const c = ch[ci];

      if (!c.on) {
        continue;
      }

      const s = c.s * 3;
      P[s] = T[s];
      P[s + 1] = T[s + 1];
      P[s + 2] = T[s + 2];
      this.q.setFromRotationMatrix(c.par.matrixWorld);

      for (let i = 0; i < c.m - 1; i++) {
        const j = s + i * 3;
        v.copy(c.dir[i]).applyQuaternion(this.q);
        w.set(P[j + 3] - P[j], P[j + 4] - P[j + 1], P[j + 5] - P[j + 2]).normalize();
        this.q2.setFromUnitVectors(v, w).multiply(this.q);
        this.bones[c.b + i].matrixWorld.compose(
          this.ps.set(P[j], P[j + 1], P[j + 2]),
          this.q2,
          this.one,
        );
      }
    }
  }
  /** muslo levantado: la falda se tiende encima, llega a la rodilla y desde ahí cae */
  drape(c, leg, dt) {
    const { T, cp } = this;
    const q = (c.K.k0 + leg) * 8;
    const L = Math.hypot(cp[q + 3], cp[q + 4], cp[q + 5]) || 1;
    const ax = cp[q + 3] / L;
    const ay = cp[q + 4] / L;
    const az = cp[q + 5] / L;
    const n = c.out;
    // cuánto se ha levantado el muslo y si esta parte de la falda le cae encima
    const flat = Math.hypot(ax, az);
    const hx = ax / (flat || 1);
    const hz = az / (flat || 1);
    const s = c.s * 3;
    const ox = T[s] - cp[q];
    const oz = T[s + 2] - cp[q + 2];
    const side = Math.abs(ox * hz - oz * hx) / this.sc;
    const sm = (x) => {
      x = clamp(x, 0, 1);
      return x * x * (3 - 2 * x);
    };
    // se tiende deprisa y resbala despacio
    const to =
      sm((flat - 0.7) / 0.22) * sm((hx * n.x + hz * n.z - 0.25) / 0.4) * sm((0.27 - side) / 0.12);
    const g = (c.laps[leg] +=
      (to - c.laps[leg]) * (1 - Math.exp(-dt * (to > c.laps[leg] ? 30 : 9))));

    if (g < 0.01) {
      return;
    }

    // hacia arriba del muslo, un poco hacia el lado del que cuelga
    const up0 = 0.5 * (ax * n.x + az * n.z) + ay;
    let mx = 0.5 * n.x - ax * up0;
    let my = 1 - ay * up0;
    let mz = 0.5 * n.z - az * up0;
    const m = Math.hypot(mx, my, mz) || 1;
    mx /= m;
    my /= m;
    mz /= m;
    const R = cp[q + 6] + c.lift + 0.015;
    const rise = Math.max(0, R - (ox * mx + (T[s + 1] - cp[q + 1]) * my + oz * mz));
    let len = 0;

    for (let i = 1; i < c.m; i++) {
      const j = s + i * 3;
      len += c.len[i - 1];
      const on = Math.min(len, L * 0.98);
      const up = rise * Math.min(1, len / 0.16);
      // dobla por delante de la rótula antes de caer
      const knee = (cp[q + 7] + c.lift + 0.03) * sm((len / L - 0.72) / 0.36);
      const x = T[s] + ax * on + mx * up + hx * knee;
      const y = T[s + 1] + ay * on + my * up - Math.max(0, len - on - knee);
      const z = T[s + 2] + az * on + mz * up + hz * knee;
      T[j] += (x - T[j]) * g;
      T[j + 1] += (y - T[j + 1]) * g;
      T[j + 2] += (z - T[j + 2]) * g;
    }

    c.seat = Math.max(c.seat, g);
  }
  // h variable: velocidad reescalada por h/hAnterior => misma tela a 30, 60 o 144 Hz y en camara lenta
  step(h, f) {
    const { P, O, T, cp } = this;
    const r = Math.min(2.5, h / this.h);
    const n60 = h * 60;
    const k2 = n60 * n60;
    this.h = h;
    this.tt += h;
    const t = this.tt;
    const gu = 0.55 + 0.45 * Math.sin(t * 0.63) * Math.sin(t * 1.37 + 1);

    for (let ci = 0; ci < this.ch.length; ci++) {
      const c = this.ch[ci];

      if (!c.on) {
        continue;
      }

      const K = c.K;
      const dm = Math.pow(c.damp, n60) * r;
      const g = -K.g * h * h;
      const wa = K.wind * h * h * 3.2;
      const s = c.s * 3;
      const n = c.side && c.out;
      const wx = wa * (this.wind.x * gu + 0.5 * Math.sin(t * 2.3 + c.ph));
      const wz = wa * (this.wind.z * gu + 0.5 * Math.sin(t * 1.9 + c.ph * 1.3));
      const mx = (K.vmax || 0.14) * n60;
      const cone = K.cone ?? -1;
      const upm = K.up ?? 1;
      P[s] += (T[s] - P[s]) * f;
      P[s + 1] += (T[s + 1] - P[s + 1]) * f;
      P[s + 2] += (T[s + 2] - P[s + 2]) * f;

      for (let i = 1; i < c.m; i++) {
        const j = s + i * 3;
        const u = i / (c.m - 1);
        const kf = Math.min(0.6, (c.stiff * (1.25 - u * 0.8) + c.seat * 0.3) * k2);

        for (let a = 0; a < 3; a++) {
          const x = P[j + a];
          P[j + a] =
            x +
            clamp((x - O[j + a]) * dm, -mx, mx) +
            (a === 1 ? g : (a ? wz : wx) * u) +
            (T[j + a] - x) * kf;
          O[j + a] = x;
        }
      }

      for (let it = 0; it < 2; it++) {
        for (let i = 1; i < c.m; i++) {
          const j = s + i * 3;
          const l0 = c.len[i - 1];
          let dx = P[j] - P[j - 3];
          let dy = P[j + 1] - P[j - 2];
          let dz = P[j + 2] - P[j - 1];
          const q = 1 / Math.max(1e-5, Math.sqrt(dx * dx + dy * dy + dz * dz));
          dx *= q;
          dy *= q;
          dz *= q;

          {
            const rx = (T[j] - T[j - 3]) / l0;
            const ry = (T[j + 1] - T[j - 2]) / l0;
            const rz = (T[j + 2] - T[j - 1]) / l0;
            const co = dx * rx + dy * ry + dz * rz;

            if (co < cone) {
              const k = (cone - co) * 1.1;
              dx += rx * k;
              dy += ry * k;
              dz += rz * k;
            }

            const m = Math.max(upm, ry + 0.12);

            if (dy > m) {
              dy = m;
            }
          }

          const L = l0 / Math.max(1e-5, Math.sqrt(dx * dx + dy * dy + dz * dz));
          P[j] = P[j - 3] + dx * L;
          P[j + 1] = P[j - 2] + dy * L;
          P[j + 2] = P[j - 1] + dz * L;

          for (let k = K.k0; k < K.k1; k++) {
            const q = k * 8;
            const bx = cp[q + 3];
            const by = cp[q + 4];
            const bz = cp[q + 5];
            const ax = P[j] - cp[q];
            const ay = P[j + 1] - cp[q + 1];
            const az = P[j + 2] - cp[q + 2];
            let u = (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz + 1e-9);
            u = u < 0 ? 0 : u > 1 ? 1 : u;
            const ex = ax - bx * u;
            const ey = ay - by * u;
            const ez = az - bz * u;
            // en la cadera la tela va ceñida: el muslo solo empuja más abajo
            const hip = n && k < K.k0 + 2 ? Math.min(1, 0.78 + u * 0.63) : 1;
            const R = (cp[q + 6] + (cp[q + 7] - cp[q + 6]) * u) * hip + c.lift;
            const d2 = ex * ex + ey * ey + ez * ez;

            if (n) {
              // falda: si la pierna se le adelantó, la tela vuelve por su lado
              let nx = n.x;
              let ny = n.y;
              let nz = n.z;

              if (c.seat > 0.05 && k < K.k0 + 2) {
                // con el muslo levantado la tela sale por arriba, no por delante
                const l = 1 / (bx * bx + by * by + bz * bz + 1e-9);
                const f = c.laps[k - K.k0];

                // lo que cuelga más allá de la rodilla es cosa de la pantorrilla
                if (u > 0.96 && f > 0.4) {
                  continue;
                }

                nx *= 1 - 0.5 * f;
                ny = f;
                nz *= 1 - 0.5 * f;
                const d = (bx * nx + by * ny + bz * nz) * l * f;
                nx -= bx * d;
                ny -= by * d;
                nz -= bz * d;
                const m = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
                nx *= m;
                ny *= m;
                nz *= m;
              }

              const en = ex * nx + ey * ny + ez * nz;
              const et = d2 - en * en;
              // como una lona sobre un poste: fuera del poste, la tela cae en pendiente
              const w = et < R * R ? 0 : Math.sqrt(et) - R;
              const need = w > R * 0.7 ? 0 : (w ? -3 * w : Math.sqrt(R * R - et)) - en;

              if (need > 0 && need < 0.6) {
                P[j] += nx * need;
                P[j + 1] += ny * need;
                P[j + 2] += nz * need;
                O[j] += (P[j] - O[j]) * 0.3;
                O[j + 1] += (P[j + 1] - O[j + 1]) * 0.3;
                O[j + 2] += (P[j + 2] - O[j + 2]) * 0.3;
              }

              continue;
            }

            if (d2 < R * R && d2 > 1e-8) {
              const m = R / Math.sqrt(d2) - 1;
              P[j] += ex * m;
              P[j + 1] += ey * m;
              P[j + 2] += ez * m;
              /* roce: pierde parte de la velocidad al tocar el cuerpo */ O[j] +=
                (P[j] - O[j]) * 0.12;
              O[j + 1] += (P[j + 1] - O[j + 1]) * 0.12;
              O[j + 2] += (P[j + 2] - O[j + 2]) * 0.12;
            }
          }

          if (P[j + 1] < 0.035) {
            P[j + 1] = 0.035;
            O[j] += (P[j] - O[j]) * 0.4;
            O[j + 2] += (P[j + 2] - O[j + 2]) * 0.4;
          }
        }
      }
    }

    const lk = this.lk;

    for (let q = 0; q < lk.length; q += 3) {
      if (!this.ch[this.lkOwner[q / 3]].on) {
        continue;
      }

      const j = lk[q];
      const k = lk[q + 1];
      const L = lk[q + 2];
      const dx = P[k] - P[j];
      const dy = P[k + 1] - P[j + 1];
      const dz = P[k + 2] - P[j + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5;
      const m = ((d - L) / d) * (d > L ? 0.5 : 0.15);
      P[j] += dx * m;
      P[j + 1] += dy * m;
      P[j + 2] += dz * m;
      P[k] -= dx * m;
      P[k + 1] -= dy * m;
      P[k + 2] -= dz * m;
    }
  }
}

// ============================================================ ESTELA (ghost)
const GHV =
  '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN,vW;void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 wp=modelMatrix*vec4(transformed,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*objectNormal);gl_Position=projectionMatrix*viewMatrix*wp;}';
const GHF =
  'uniform vec3 uC;uniform float opacity;varying vec3 vN,vW;void main(){vec3 e=normalize(cameraPosition-vW);float f=1.-abs(dot(normalize(vN),e));gl_FragColor=vec4(uC*(.03+.5*f*f)*opacity,1.);\n#include <colorspace_fragment>\n}';
// ============================================================ MATERIALES
const PELO =
  'float sr=n3(vec3(vP.x*150.,vP.y*17.,vP.z*150.)),sr2=n3(vec3(vP.x*62.+7.,vP.y*8.,vP.z*62.));nn=sr*.55+sr2*.45;diffuseColor.rgb*=.34+1.3*nn;';

/** sculptMaterial + transparencia por tramado (sin recompilar ni ordenar). o: opciones de sculptMaterial + {fur:bool} */
export function fighterMat(o = {}) {
  const m = sculptMaterial(o);
  const base = m.onBeforeCompile;
  const k0 = m.customProgramCacheKey();
  m.userData.u.uAl = { value: 1 };

  m.onBeforeCompile = (s) => {
    base(s);
    s.uniforms.uAl = m.userData.u.uAl;
    s.fragmentShader = s.fragmentShader
      .replace(
        'void main() {',
        'uniform float uAl;\nvoid main() {\nif(uAl<.999&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>uAl)discard;',
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight*=.3+.7*uAl;\n#include <opaque_fragment>',
      );

    if (o.fur) {
      s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb*=.72+.56*nn;', PELO);
    }
  };

  m.customProgramCacheKey = () => k0 + '|f' + (o.fur ? 1 : 0);
  return m;
}

const MATS = {
  hard: { bump: 0.16, bumpScale: 46, rim: 1.25, rimColor: 0x86b6e0 },
  fur: { bump: 0.18, bumpScale: 60, rim: 1.3, rimColor: 0x9cc4ea, fur: true },
  weapon: { bump: 0.08, bumpScale: 34, rim: 0.5, rimColor: 0xa8d4ff },
  shield: { bump: 0.18, bumpScale: 30, rim: 0.45, rimColor: 0x86b6e0 },
};

const wpL = (d) => d.dual;
const FADE = {
  heavy_charge: 0.17,
  heavy: 0.1,
  intro: 0.02,
  dash: 0.05,
  parry: 0.035,
  hurt: 0.04,
  knock: 0.05,
  sk_sombra: 0.1,
  block: 0.1,
  swap: 0.001,
};

/** peleadores con texturas en memoria, del más antiguo al más reciente */
const dressed = new Set();

/** `model` viene de loadChampion(def.id): cuerpo, prendas, armas y cadenas de tela. */
export function createFighter(scene, def, model, opt = {}) {
  const HD = def.hand;
  const rig = buildRig({
    scale: def.scale || 1,
    rest: model.rest,
  });
  const root = rig.root;
  root.name = def.id;
  scene.add(root);
  const mats = [];
  const emC = def.emissive ?? 0x59c8ff;
  const sc = def.scale || 1;

  const mk = (o = {}) => {
    const m = fighterMat({
      emissive: emC,
      ...(typeof o === 'string' ? MATS[o] : o),
    });

    if (o.side) {
      m.side = o.side;
    }

    if (def.dq) {
      m.userData.u.uDQ.value = def.dq;
    }

    mats.push(m);
    return m;
  };

  // ---- cuerpo y prendas: dos mallas que comparten esqueleto (huesos + cadenas de tela)
  const cloth = new Cloth(rig, model.chains, def.clothKinds, model.legs);
  const skeleton = new THREE.Skeleton(
    [...rig.skeleton.bones, ...cloth.bones],
    [...rig.skeleton.boneInverses, ...cloth.inverses],
  );
  const mkChampion = (o) => {
    const m = championMaterial({ emissive: emC, ...o });
    m.userData.u.uDQ.value = def.dq ?? 0.9;
    mats.push(m);
    return m;
  };
  const skinM = mkChampion({ rim: 0.45, normalScale: 0.9, lid: def.lid });
  const legs = Array.from({ length: 8 }, () => new THREE.Vector4());
  const torso = Array.from({ length: 3 }, () => new THREE.Vector4());
  // faldas, túnicas y capas de todos los trajes que lleve puestos
  const fabric = new Fabric(rig, model.legs, model.back);
  const gearM = mkChampion({
    rim: 0.55,
    legs: model.legs ? legs : null,
    torso,
    cloth: fabric.add(model),
  });
  const weaponM = mkChampion({ rim: 0.4 });
  const offhandM = model.escudo || model.armaL ? mkChampion({ rim: 0.4 }) : null;
  // lo que trae malla y texturas propias (el arco de Ylva)
  const extraM = model.extra ? mkChampion({ rim: 0.45 }) : null;
  const body = [];

  const skinned = ({ geometry }, material, bones = skeleton) => {
    const g = new THREE.BufferGeometry();

    for (const n in geometry.attributes) {
      g.setAttribute(n, geometry.attributes[n]);
    }

    g.setIndex(new THREE.BufferAttribute(geometry.index.array.slice(), 1));
    const s = new THREE.SkinnedMesh(g, material);
    s.castShadow = s.receiveShadow = true;
    s.frustumCulled = false;
    rig.model.add(s);
    s.bind(bones, new THREE.Matrix4());
    body.push(s);
    return s;
  };
  const skinMesh = skinned(model.body, skinM);
  const gearMesh = skinned(model.gear, gearM);
  gearMesh.customDepthMaterial = clothDepthMaterial(fabric.add(model));

  if (HD) {
    for (const s of 'RL') {
      const h = rig.hand[s];
      const v = (x) => V(...x);
      const a = HD.ax[s];
      h.base = Float32Array.from([...HD.base[s], 0]);
      h.ax = {
        d: v(a.d),
        u: v(a.u),
        a: v(a.a),
        f: v(a.f),
        z: [0, 1, 2, 3].map((k) => v(a['z' + k])),
      };
      h.puno = HD.puno[s];
      const p = HD.piv[s];
      (s === 'R' ? rig.weaponR : rig.weaponL).position
        .set(0, 0, p[2])
        .addScaledVector(h.ax.d, p[0])
        .addScaledVector(h.ax.u, p[1]);
      rig.grip[s] = HD.alpha[s];
      rig.grip['s' + s] = HD.alpha[s] ? 0.34 : 0.12;
    }
  }

  // ---- armas
  const kit = {
    THREE,
    V,
    D,
    Geo,
    GL,
    ringXY,
    fixRunes,
    mergeGeometries,
    sculptMaterial: mk,
    mat: mk,
    rig,
    def,
    extra: model.extra && { meshes: model.extra.meshes, mat: extraM },
    /** malla con sombras a partir de geometria + material (o nombre: 'weapon'|'hard'|'fur'|'shield') */ mesh(
      g,
      m = 'weapon',
    ) {
      const o = new THREE.Mesh(g, m.isMaterial ? m : mk(m));
      o.castShadow = o.receiveShadow = true;
      return o;
    },
  };
  const wp = def.weapon?.(kit) || {};

  // armas de Blender: hoja por +Z; el giro las pone en línea con el puño
  for (const [k, name, turn, m] of [
    ['R', 'armaR', -135, weaponM],
    ['L', 'armaL', -45, offhandM],
    ['shield', 'escudo', 0, offhandM],
  ]) {
    if (model[name]) {
      wp[k] = kit.mesh(model[name].geometry, m);
      wp[k].rotation.z = turn * D;
      wp[k].name = name;
    }
  }

  if (model.armaR) {
    wp.glow = [weaponM];
    wp.glowL = offhandM ? [offhandM] : undefined;
  }

  const wm = [];
  const shm = [];
  const holder = new THREE.Group();
  const armS = new THREE.Object3D();
  const backS = new THREE.Object3D();
  const sh = wp.shield || null;

  if (wp.R) {
    rig.weaponR.add(wp.R);
  }

  if (wp.L) {
    rig.weaponL.add(wp.L);
  }

  root.add(holder);

  if (sh) {
    holder.add(sh);
    armS.position.z = 0.065;
    rig.shield.add(armS);
    rig.B.chest.add(backS);
    backS.position.set(0.02, 0.06, -0.31);
    backS.rotation.set(0.12, Math.PI, 0.5);
    sh.traverse((m) => {
      if (m.isMesh) {
        shm.push(m);
      }
    });
  }

  for (const s of [rig.weaponR, rig.weaponL]) {
    s.traverse((m) => {
      if (m.isMesh) {
        wm.push(m);
      }
    });
  }

  if (wp.body) {
    wp.body.traverse((m) => {
      if (m.isMesh) {
        wm.push(m);
      }
    });
  }

  const glR = wp.glow || [];
  const glL = wp.glowL || glR;
  const hardM = gearM;

  for (const m of [...glR, ...glL]) {
    if (!mats.includes(m)) {
      mats.push(m);
    }
  }

  // ---- animacion
  const GR = /getup|knock|death/;
  const loco = { vx: 0, vz: 0 };
  const H = { run: false, onStep: null };
  const IDL = toVec(def.idle, NEUTRAL);
  const clips = def.clips;
  Object.entries(def.arcs || {}).forEach(([n, q]) => {
    if (clips[n]?.keys && !clips[n].arc) {
      clips[n] = stretch(clips[n], q);
    }
  });
  const PUSH = /^(light|bash|patada|heavy|sk_|puerta)/;
  const TAIL = [
    [/^(death|knock|getup)/, 0],
    [/^(light|bash|patada)/, 0.34],
    [/^heavy$/, 0.42],
    [/^sk_/, 0.36],
    [/^(dash|hurt)$/, 0.32],
    [/./, 0.24],
  ];

  for (const n in clips) {
    const c = clips[n];

    if (def.rigid?.includes(n) || c.mask === 'upper') {
      continue;
    }

    const hit = c.events?.filter((e) => e.name === 'hit').pop()?.t;
    clips[n] = flow(c, {
      idle: IDL,
      tail: TAIL.find(([r]) => r.test(n))[1],
      k: c.bow ? 0.5 : 1,
      push: PUSH.test(n) && !c.bow ? (def.push ?? 1) : 1,
      ground: /^(death|knock|getup)/.test(n),
      lunge: /^(light|heavy$|bash|patada)/.test(n) && hit ? [0, hit + 0.15] : null,
    });
  }

  const WB = { ...WRISTS[def.wrists], ...WRISTS[def.id] };
  const mst = { vx: 0, vz: 0 };
  // la guardia se afloja cuando no hay peligro: esta pose viaja entre las dos
  const RLX = def.relax ? toVec(def.relax, NEUTRAL) : null;
  const guardia = Float32Array.from(IDL);
  const gait = mocapLoco(mst, {
    idle: guardia,
    arms: def.arms,
    J: rig.J,
    onStep: (v) => H.onStep?.(v),
    ...(def.loco || {}),
  });
  const anim = new Animator(rig, clips, gait);
  anim.stepper = new Stepper(rig);
  anim.stepper.onLand = () => H.onStep?.(1.5);
  rig.ext = { R: 0, L: 0 };
  rig.twoOK = !wp.L && !sh;

  for (const n in anim.clips) {
    const c = anim.clips[n];
    const e =
      c.reach ??
      (def.reach !== false && /^(light|bash|heavy$|sk_)/.test(n) && !c.bow && c.mask !== 'upper');

    if (e) {
      c.ev = (c.events || []).filter((q) => q.name === 'hit').map((q) => q.t);
      c.extL ??= !!wpL(def);
    }
  }

  for (const n in WB) {
    if (anim.clips[n] && !anim.clips[n].wrist) {
      const b = WB[n];
      const c = anim.clips[n];
      c.wrist = { dt: 1 / 60, R: b.R, L: b.L };

      if (b.bR || b.bL) {
        c.blade = { dt: 1 / 60, R: b.bR, L: b.bL };
      }
    }
  }

  // durante las mezclas la hoja gira en arco (slerp) por fuera del cuerpo, en vez de cruzarlo en linea recta
  const u0 = V();
  const u1 = V();
  const um = V();
  const u2 = V();

  const arc = (a, b, t, o) => {
    const d = clamp(a.dot(b), -1, 1);
    const th = Math.acos(d);
    const s = Math.sin(th);

    if (s < 1e-3) {
      return o.copy(b);
    }

    return o
      .copy(a)
      .multiplyScalar(Math.sin((1 - t) * th) / s)
      .addScaledVector(b, Math.sin(t * th) / s);
  };

  const arcDir = (O, k, g, t) => {
    u0.fromArray(anim.F, k);
    u1.fromArray(anim.A, k);

    if (u0.lengthSq() < 0.01 || u1.lengthSq() < 0.01) {
      return;
    }

    u0.normalize();
    u1.normalize();

    if (u0.dot(u1) < -0.1) {
      um.copy(u0).add(u1).multiplyScalar(0.4);

      if (u1.x * g > 0.15) {
        um.x += 0.25 * g;
        um.y += 0.3;
        um.z += 0.9;
      } else {
        um.x -= 0.8 * g;
        um.y += 0.35;
      }

      um.normalize();

      if (t < 0.5) {
        arc(u0, um, t * 2, u2);
      } else {
        arc(um, u1, t * 2 - 1, u2);
      }
    } else {
      arc(u0, u1, t, u2);
    }

    O[k] = u2.x;
    O[k + 1] = u2.y;
    O[k + 2] = u2.z;
  };

  // porte: en marcha el arma la lleva el antebrazo (def.arms.carry={R:[pronacion,desviacion,mango],L}); en guardia o golpe manda el clip
  const CW = def.arms?.carry || {};

  for (const s of 'RL') {
    if (CW[s]) {
      rig.carryX[s] = CW[s];
    }
  }

  const cw0 = CW.w ?? 0.55;

  const life = new Liveliness({ calm: def.calm, breath: def.breath });
  const mass = new Dynamics({ weight: def.weight, tense: def.tense });
  const blink = new Blink();

  const CHARGE = /^heavy_charge$/;
  const still = { idle: IDL };
  let riding = 0;
  let ride = 0;

  anim.additive = (O, dt) => {
    life.apply(O, dt, anim, loco);

    {
      const c = anim.cur;
      const v = Math.hypot(loco.vx, loco.vz) / sc;
      const a = clamp((v - 0.4) / 1.2, 0, 1);
      const b = clamp((v - 2) / 1.6, 0, 1);
      const w =
        c && !c.run ? 0 : H.run ? 0 : Math.max(a * a * (3 - 2 * a) * cw0, b * b * (3 - 2 * b));
      const k = 1 - Math.exp(-dt * (w > rig.carry.R ? 9 : c?.soft ? 7 : 16));
      rig.carry.R += ((CW.R ? w : 0) - rig.carry.R) * k;
      rig.carry.L += ((CW.L ? w : 0) - rig.carry.L) * k;
    }

    if (anim.fT < 1) {
      const t = anim.fT * anim.fT * (3 - 2 * anim.fT);
      arcDir(O, OFF.dR, 1, t);
      arcDir(O, OFF.dL, -1, t);
    }

    def.additive?.(O, dt, f);

    // montado: las piernas abrazan el lomo; de cintura para arriba, lo que mande el gesto
    ride += (riding - ride) * (1 - Math.exp(-dt * 14));

    if (ride > 0.01) {
      const put = (k, i, x) => {
        O[OFF[k] + i] += (x - O[OFF[k] + i]) * ride;
      };

      for (const [s, g] of [
        ['R', -1],
        ['L', 1],
      ]) {
        put('f' + s, 0, g * 0.43);
        put('f' + s, 1, 0.3);
        put('f' + s, 2, 0.1);
        put('a' + s, 0, 0.15);
        put('a' + s, 1, g * 0.3);
      }

      put('hip', 0, 0);
      put('hip', 1, 0);
      put('hip', 2, 0);
    }

    {
      const c = anim.cur;
      still.yaw = root.rotation.y;
      still.speed = Math.hypot(loco.vx, loco.vz);
      still.clip = c;
      still.time = anim.t;
      still.charge = c && CHARGE.test(anim.name);
      still.free = c && c.bow;
      mass.apply(O, dt, still);
    }

    {
      const c = anim.cur;
      let w = 0;

      if (c && c.ev) {
        for (let i = 0; i < c.ev.length; i++) {
          const d = anim.t - c.ev[i];
          w = Math.max(w, clamp(1 + (d < 0 ? d + 0.03 : 0.11 - d) / 0.09, 0, 1));
        }
      }

      w = w * w * (3 - 2 * w);
      rig.ext.R += (w - rig.ext.R) * (anim.fT < 1 && w < rig.ext.R ? 0.35 : 1);
      rig.ext.L = c && c.extL ? rig.ext.R : 0;
    }

    // arremetida: si la raiz avanza deprisa durante un golpe, los pies vuelan bajo (el delantero mas) en vez de patinar
    if (dt > 1e-5) {
      const v = Math.min(9, Math.hypot(root.position.x - lx, root.position.z - lz) / dt);
      const c = anim.cur;
      const t =
        c && !c.steps && !c.captured && c.mask !== 'upper' && !GR.test(anim.name)
          ? clamp((v - 1.6) / 2, 0, 1)
          : 0;
      hop += (t - hop) * (1 - Math.exp(-dt * (t > hop ? 70 : 22)));
    }

    if (hop > 0.01) {
      const a = OFF.fR;
      const b = OFF.fL;
      const r = O[a + 2] > O[b + 2];
      O[a + 1] += hop * (r ? 0.085 : 0.05);
      O[b + 1] += hop * (r ? 0.05 : 0.085);
      O[r ? OFF.aL : OFF.aR] += hop * 0.25;
    }

    // las manos nunca entran en el tronco: capsula pelvis-hombros que sigue la inclinacion
    const o = OFF.hip;
    const a = O[OFF.hipR] + (O[OFF.spR] + O[OFF.chR]) * 0.5;
    const b = O[OFF.hipR + 2] + (O[OFF.spR + 2] + O[OFF.chR + 2]) * 0.5;
    const J = rig.J.hips;
    const px = O[o];
    const py = J.y + O[o + 1] - 0.04;
    const pz = J.z + O[o + 2];
    const h = rig.J.neck.y - J.y - 0.02;
    const ux = -Math.sin(b);
    const uy = Math.cos(a) * Math.cos(b);
    const uz = Math.sin(a) * Math.cos(b);
    const Rt = def.torsoR ?? 0.215;

    for (let i = 0; i < 2; i++) {
      const k = i ? OFF.hL : OFF.hR;
      const g = i ? 1 : -1;
      const x = O[k] - px;
      const y = O[k + 1] - py;
      const z = O[k + 2] - pz;
      const t = clamp(x * ux + y * uy + z * uz, 0, h);
      const ex = x - ux * t;
      const ey = y - uy * t;
      const ez = z - uz * t;
      const d = Math.hypot(ex, ey, ez);

      if (d < Rt) {
        const m = Rt - d;

        if (d > 0.03) {
          O[k] += (ex / d) * m;
          O[k + 1] += (ey / d) * m;
          O[k + 2] += (ez / d) * m;
        } else {
          O[k] += g * m;
        }
      }
    }
  };

  let hop = 0;
  let struck = null;
  let lastPace = 0;
  let topPace = 0;
  const lastV = { x: 0, z: 0 };
  let gS = 0;
  let gH = 0;
  let gSt = 0;
  let gHt = 0;
  let fl = 0;
  let bw = 0;
  let tt = 0;
  let lx = 1e9;
  let lz = 0;
  let alpha = 1;
  let shade = true;
  const flC = new THREE.Color(1, 1, 1);
  const tA = V();
  const tB = V();
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const mI4 = new THREE.Matrix4();
  const scv = V();
  const hN = V();
  const hT = V();

  function placeShield() {
    armS.matrixWorld.decompose(tA, qA, scv);
    hN.set(0, 0, 1).applyQuaternion(qA);
    hT.set(0.09, -0.09, 0).applyMatrix4(rig.B.haL.matrixWorld).sub(tA);
    tA.addScaledVector(hN, clamp(hT.dot(hN) + 0.05, 0, 0.24)); // el puno queda detras de la madera

    if (bw > 0.001) {
      backS.matrixWorld.decompose(tB, qB, scv);
      const u = bw * bw * (3 - 2 * bw);
      tA.lerp(tB, u);
      tA.x += Math.sin(u * Math.PI) * 0.25 * Math.cos(root.rotation.y);
      tA.z -= Math.sin(u * Math.PI) * 0.25 * Math.sin(root.rotation.y);
      qA.slerp(qB, u);
    }

    mI4.copy(root.matrixWorld).invert();
    holder.matrix.compose(tA, qA, scv).premultiply(mI4);
    holder.matrix.decompose(holder.position, holder.quaternion, holder.scale);
    holder.updateMatrixWorld(true);
  }

  // ---- dedos: def.hands={R,L} postura habitual; clip.hands={R|L:[[t,'postura'],...]} la cambia a lo largo del clip
  const HR = def.hands?.R || 'puno';
  const HL = def.hands?.L || (wp.L || sh ? 'puno' : 'relajada');
  const SD = ['R', 'L'];

  const fingers = (dt) => {
    if (!HD) {
      return;
    }

    const c = anim.cur;

    for (let i = 0; i < 2; i++) {
      const s = SD[i];
      let p = i ? HL : wp.pose || HR;

      if (down) {
        p = (i ? wp.L : wp.R) ? p : 'relajada';
      } else if (i && sh && !holder.visible) {
        p = 'relajada';
      } else if (i && rig.two > 0.5) {
        p = 'puno';
      }

      const K = !down && c && c.hands && c.hands[s];

      if (K) {
        for (let j = 0; j < K.length; j++) {
          if (anim.t >= K[j][0]) {
            p = K[j][1];
          }
        }
      }

      setHand(rig, s, p, K ? 24 : down ? 5 : 14);
    }

    updateHands(rig, dt);
  };

  // ---- ragdoll
  let down = false;
  let auto = false;
  let dT = 0;
  const env = { bounds: 19.3, colliders: opt.colliders || [] };
  const B1 = wp.blade || [0.17, 1.055];
  const rd = new Ragdoll(rig, {
    scale: sc,
    mass: def.mass || 80,
    bounds: env.bounds,
    colliders: env.colliders,
    followRoot: true,
    tools: {
      R: wp.R ? B1[1] * sc * 0.85 : 0,
      L: wp.bladeL ? wp.bladeL[1] * sc * 0.85 : 0,
    },
  });

  // recoloca la raiz bajo la cadera mirando segun el cuerpo (los huesos no se mueven en el mundo) y deja preparado el fundido
  const lift = () => {
    const up = rd.facingUp;
    root.rotation.y = rd.heading;
    root.position.y = 0;
    rd.release(0.4);
    rd.capturePose(anim.O);
    anim.F.set(anim.O);
    down = false;
    return up;
  };

  // tumbado o arrodillandose: ninguna articulacion queda bajo el suelo (se levanta el cuerpo entero lo justo)
  const GB = [
    ['llR', 0.075],
    ['llL', 0.075],
    ['hips', 0.14],
    ['chest', 0.15],
    ['haR', 0.05],
    ['haL', 0.05],
  ].map((a) => [rig.B[a[0]], a[1] * sc]);

  const guard = () => {
    rig.model.updateMatrixWorld(true);
    let d = 0;

    for (let i = 0; i < GB.length; i++) {
      d = Math.max(d, GB[i][1] - (GB[i][0].matrixWorld.elements[13] - root.position.y));
    }

    if (d > 0) {
      rig.B.hips.position.y += Math.min(d, 0.3) / sc;
    }
  };

  // ---- equipo
  const worn = new Set(SLOTS);
  /** prendas de otro traje sobre el mismo esqueleto: modelo → capa. Los tres trajes comparten cuerpo y huesos */
  const layers = new Map();
  /** hueco → modelo del que sale la prenda, cuando no es la de este traje */
  let borrowed = {};

  function layerOf(m) {
    if (!layers.has(m)) {
      const cl = new Cloth(rig, m.chains, def.clothKinds, m.legs);
      const mat = mkChampion({
        rim: 0.55,
        legs: m.legs ? legs : null,
        torso,
        cloth: fabric.add(m),
      });
      mat.userData.u.uBack = gearM.userData.u.uBack;
      mat.userData.u.uFwd = gearM.userData.u.uFwd;
      const mesh = skinned(
        m.gear,
        mat,
        new THREE.Skeleton(
          [...rig.skeleton.bones, ...cl.bones],
          [...rig.skeleton.boneInverses, ...cl.inverses],
        ),
      );
      mesh.customDepthMaterial = clothDepthMaterial(fabric.add(m));
      layers.set(m, { model: m, cloth: cl, mat, mesh, tex: null });
    }

    return layers.get(m);
  }

  const paintLayers = () => {
    for (const l of layers.values()) {
      const size = l.mesh.visible && held ? held.size : 0;

      if ((l.tex?.size || 0) === size) {
        continue;
      }

      const old = l.tex;
      const t = (l.tex = size ? { size, set: acquireTextures(l.model.id, 'ropa', size) } : null);

      if (t) {
        t.set.ready.then((x) => {
          if (l.tex === t) {
            l.mat.userData.setMaps(x);
          }

          old?.set.release();
        });
      } else {
        l.mat.userData.setMaps(BLANK);
        old.set.release();
      }
    }
  };

  const dress = () => {
    let bits = 0;
    const lent = new Map();
    SLOTS.forEach((s, i) => {
      if (!worn.has(s)) {
        return;
      }

      if (borrowed[s]) {
        lent.set(borrowed[s], (lent.get(borrowed[s]) || 0) | (1 << i));
      } else {
        bits |= 1 << i;
      }
    });

    // la piel se esconde bajo lo que de verdad lleva encima
    const covers = [[model.body.mask, bits], ...[...lent].map(([m, b]) => [m.body.mask, b])];
    const skin = model.body.mask;
    const hidden = skin && lent.size ? new Uint8Array(skin.length) : null;

    if (hidden) {
      for (const [mask, b] of covers) {
        for (let i = 0; i < hidden.length; i++) {
          hidden[i] |= mask[i] & b;
        }
      }
    }

    for (const [mesh, source, test] of [
      [
        skinMesh,
        hidden ? { ...model.body, mask: hidden } : model.body,
        hidden ? (x) => !x : (x) => !(x & bits),
      ],
      [gearMesh, model.gear, (x) => x & bits],
      ...[...lent].map(([m, b]) => [layerOf(m).mesh, m.gear, (x) => x & b]),
    ]) {
      if (source.mask) {
        const r = filterIndex(source.geometry.index.array, source.mask, test);
        const ix = mesh.geometry.index;
        ix.array.set(r.array);
        ix.needsUpdate = true;
        mesh.geometry.setDrawRange(0, r.count);
      }
    }

    gearMesh.visible = bits !== 0;
    cloth.wear((s) => s === 'pelo' || (worn.has(s) && !borrowed[s]));

    for (const l of layers.values()) {
      l.mesh.visible = lent.has(l.model);
      l.cloth.wear((s) => s !== 'pelo' && worn.has(s) && borrowed[s] === l.model);
    }

    fabric.wear((m, s) => worn.has(s) && (borrowed[s] ?? model) === m);

    paintLayers();
  };

  let held = null;
  let painted = false;
  let tries = 0;

  // ---- calma: baja la guardia, y si la espera se alarga hace algo suyo
  // clip.twirl=[[t0,t1,vueltas]]: el arma da vueltas en el puño
  const spun = wp.R ? wp.R.rotation.x : 0;
  let spinning = false;

  const twirl = () => {
    const w = anim.cur?.twirl;

    if (!wp.R || (!w && !spinning)) {
      return;
    }

    let a = 0;

    for (const [t0, t1, n] of w || []) {
      const u = clamp((anim.t - t0) / (t1 - t0), 0, 1);

      if (u > 0 && u < 1) {
        a = n * Math.PI * 2 * (u * u * (3 - 2 * u));
      }
    }

    spinning = a !== 0;
    wp.R.rotation.x = spun + a;
  };

  // estirón: en los dos o tres cuadros más rápidos del tajo la hoja se alarga, como la pintaría un animador
  const smears = [
    [wp.R, rig.weaponR],
    [wp.L, rig.weaponL],
  ]
    .filter(([m]) => m && def.smear !== false)
    .map(([m, at]) => ({ m, at, z: m.scale.z, k: 0, last: V(), on: false }));
  const edge = V();

  const smear = (dt) => {
    if (dt < 1e-4) {
      return;
    }

    for (const s of smears) {
      const e = s.at.matrixWorld.elements;
      edge.set(e[8], e[9], e[10]).normalize();
      const speed = s.on && anim.cur?.ev ? edge.distanceTo(s.last) / dt : 0;
      s.last.copy(edge);
      s.on = true;
      const to = clamp((speed - 13) / 55, 0, 0.26);
      s.k += (to - s.k) * (1 - Math.exp(-dt * (to > s.k ? 60 : 26)));
      s.m.scale.z = s.z * (1 + s.k);
    }
  };

  let rest = 3; // segundos sin pelear
  let ease0 = 0;
  let bored = 0;
  let nextBreak = 4 + Math.random() * 5;
  let lastBreak = 0;

  const ease = (dt, pace) => {
    if (!RLX) {
      return;
    }

    const c = anim.cur;
    const own = !c || /^(pausa|freno|giro)/.test(anim.name);
    rest = own && !f.alert ? rest + dt : 0;

    if (f.alert && c && /^pausa/.test(anim.name)) {
      anim.stop(0.16);
    }

    const to = rest > 2.6 ? 1 : 0;

    if (to !== ease0) {
      ease0 += (to - ease0) * (1 - Math.exp(-dt * (to ? 2.2 : 9)));

      if (Math.abs(to - ease0) < 2e-3) {
        ease0 = to;
      }

      const u = ease0 * ease0 * (3 - 2 * ease0);

      for (let j = 0; j < POSE_N; j++) {
        guardia[j] = IDL[j] + (RLX[j] - IDL[j]) * u;
      }
    }

    bored = !c && ease0 === 1 && pace < 0.05 && f.mayBreak ? bored + dt : 0;
    f.mayBreak = false;

    if (bored > nextBreak) {
      const k = lastBreak === 1 ? 2 : 1;
      lastBreak = Math.random() < 0.8 ? k : lastBreak || 1;
      bored = 0;
      nextBreak = 6 + Math.random() * 8;
      anim.play('pausa' + lastBreak);
    }
  };

  const f = {
    def,
    rig,
    /** hay peligro cerca: mantiene la guardia alta */
    alert: false,
    /** permiso, cuadro a cuadro, para distraerse mientras espera */
    mayBreak: false,
    /** huecos con prenda puesta */
    worn,
    /** pone o quita una prenda: cambia la apariencia al instante */
    equip(slot, on = true) {
      if (worn.has(slot) !== !!on) {
        worn[on ? 'add' : 'delete'](slot);
        dress();
      }
    },
    /** deja puestas exactamente estas prendas */
    setOutfit(slots, from = {}) {
      worn.clear();
      borrowed = Object.fromEntries(
        Object.entries(from).filter(
          ([, m]) => m && m !== model && m.body.mask?.length === model.body.mask?.length,
        ),
      );

      for (const s of slots) {
        worn.add(s);
      }

      dress();
    },
    /** carga las texturas al tamaño pedido y suelta las anteriores */
    async loadTextures(size = championTextureSize()) {
      if (held?.size === size) {
        return held.done;
      }

      const old = held;
      const skin = acquireTextures(model.skin, 'piel', size);
      const gear = acquireTextures(model.id, 'ropa', size);
      const extra = extraM && acquireTextures(model.skin, model.extra.kind, size);
      const mine = (held = { size, skin, gear, extra });
      paintLayers();
      mine.done = Promise.all([skin.ready, gear.ready, extra?.ready]).then(([a, b, c]) => {
        if (held !== mine) {
          return;
        }

        painted = true;
        rig.model.visible = true;
        skinM.userData.setMaps(a);

        for (const m of [gearM, weaponM, offhandM]) {
          m?.userData.setMaps(b);
        }

        extraM?.userData.setMaps(c);

        old?.skin.release();
        old?.gear.release();
        old?.extra?.release();
      });
      mine.done.catch((e) => {
        console.warn('texturas', model.id, e.message);

        // sin texturas se ve liso, nunca invisible, y lo vuelve a intentar más liviano
        if (held === mine) {
          rig.model.visible = true;
          held = null;

          if ((tries = (tries || 0) + 1) < 4) {
            setTimeout(() => f.loadTextures(Math.min(size, 1024)).catch(() => {}), 1500 * tries);
          }
        }
      });
      dressed.delete(f);
      dressed.add(f);

      // Los que no se ven bajan a la talla pequeña, pero siguen pintados para volver al instante.
      for (const o of [...dressed].filter((q) => !q.root.visible && q !== f).slice(0, -2)) {
        o.shrinkTextures();
      }

      return mine.done;
    },
    shrinkTextures() {
      const small = Math.min(1024, championTextureSize());

      if (held && held.size > small) {
        dressed.delete(f);
        f.loadTextures(small);
        dressed.delete(f);
      }
    },
    dropTextures() {
      painted = false;
      dressed.delete(f);

      for (const m of [skinM, gearM, weaponM, offhandM, extraM]) {
        m?.userData.setMaps(BLANK);
      }

      held?.skin.release();
      held?.gear.release();
      held?.extra?.release();
      held = null;
      paintLayers();
    },
    root,
    anim,
    loco,
    cloth,
    fabric,
    CLIPS: clips,
    weapon: wp,
    env,
    shieldMesh: sh,
    mats,
    body,
    /** fn(velocidad): se llama en cada apoyo de pie */ set onStep(x) {
      H.onStep = x;
    },
    get onStep() {
      return H.onStep;
    },
    play(name, o = {}) {
      if (down) {
        lift();
      }

      const real = name === 'hurt' && struck && clips[struck] ? struck : name;
      const c = clips[real];
      const time = anim.play(real, {
        fade: c?.fade ?? FADE[name] ?? 0.08,
        hold: name === 'death',
        ...o,
      });
      anim.name = name; // de cara al juego es el mismo gesto
      struck = null;
      return time;
    },
    stop(x) {
      anim.stop(x);
    },
    get playing() {
      return anim.playing;
    },
    /** punto del mundo (Vector3 vivo) al que mira la cabeza, o null */ set lookAt(v) {
      rig.lookAt = v;
    },
    get lookAt() {
      return rig.lookAt;
    },
    update(dt, rdt = dt) {
      tt += rdt;
      fingers(dt);

      if (down) {
        dT += dt;
        rd.colliders = env.colliders;
        rd.bounds = env.bounds;
        rd.update(dt);
        root.updateMatrixWorld(true);

        if (auto && ((rd.settled && dT > 0.45) || dT > 2.4)) {
          f.getUp();
        }
      } else {
        // la recuperación de un gesto se corta en cuanto hay que caminar
        const pace = Math.hypot(loco.vx, loco.vz);

        if (anim.cur?.free >= 0 && anim.t >= anim.cur.free && pace > 0.4 && pace >= lastPace) {
          anim.stop(0.2);
        }

        // frenada y media vuelta: solo si quien lo mueve dice hacia dónde quiere ir (loco.wish)
        if (def.halt && !anim.cur && loco.wish && topPace > 4) {
          const w = loco.wish;
          const l = Math.hypot(w.x, w.z);
          const swing = rig.B.ftR.matrixWorld.elements[13] > rig.B.ftL.matrixWorld.elements[13];

          if (l < 0.1) {
            anim.play(swing ? 'freno_r' : 'freno_l', { fade: 0.13 });
            topPace = 0;
          } else {
            const v = Math.hypot(lastV.x, lastV.z);

            if ((w.x * lastV.x + w.z * lastV.z) / (l * v) < -0.5) {
              anim.play(swing ? 'giro_r' : 'giro_l', { fade: 0.1 });
              topPace = 0;
            }
          }
        }

        ease(dt, pace);
        topPace = anim.cur ? 0 : Math.max(pace, topPace * Math.exp(-dt * 12));

        if (pace > 1) {
          lastV.x = loco.gx ?? 0;
          lastV.z = loco.gz ?? 0;
        }

        lastPace = pace;

        H.run = !!clips[anim.playing]?.run;
        mst.vx = H.run ? 0 : loco.vx / sc;
        mst.vz = H.run ? Math.max(6.5, loco.vz / sc) : loco.vz / sc;
        loco.sprint = mst.sprint || 0;

        {
          const x =
            anim.cur && anim.playing !== 'block'
              ? 1
              : Math.min(0.6, Math.hypot(loco.vx, loco.vz) * 0.09);
          rig.exert += (x - rig.exert) * (1 - Math.exp(-dt * (x > rig.exert ? 1.2 : 0.22)));
        }

        anim.update(dt);

        if (GR.test(anim.playing || '')) {
          guard();
        }

        if (rd.blending) {
          rd.blend(dt);
        }

        twirl();
        smear(dt);
        const c = anim.cur;
        const on = c && c.back && anim.t >= c.back[0] && anim.t < c.back[1];
        bw = clamp(bw + (on ? dt / 0.13 : -dt / 0.12), 0, 1);
        root.updateMatrixWorld(true);

        if (Math.hypot(root.position.x - lx, root.position.z - lz) > 2) {
          rd.resetSample();
          mass.reset();
        }

        rd.sample(dt);
      }

      skinM.userData.u.uLid.value = blink.update(rdt, rig.exert);
      wp.tick?.(f, dt, rdt);
      def.tick?.(f, dt, rdt);

      if (cloth) {
        if (Math.hypot(root.position.x - lx, root.position.z - lz) > 2) {
          fabric.reset();
          cloth.reset();
          layers.forEach((l) => l.cloth.reset());
        }

        cloth.update(dt);
        fabric.update(dt);
        layers.forEach((l) => l.mesh.visible && l.cloth.update(dt));

        if (model.legs) {
          const e = rig.B.hips.matrixWorld.elements;
          const l = Math.hypot(e[8], e[10]) || 1;
          const f = rig.B.chest.matrixWorld.elements;
          gearM.userData.u.uBack.value.set(-f[8], -f[9], -f[10]).normalize();
          ['hips', 'chest', 'neck'].forEach((b, i) => {
            torso[i].setFromMatrixPosition(rig.B[b].matrixWorld).w = model.back[i] * sc;
          });
          gearM.userData.u.uFwd.value.set(e[8] / l, e[10] / l, rig.J.hips.z);
          LEGS.forEach(([a, b], i) => {
            const k = i > 1 ? 2 : 0;
            legs[i * 2].setFromMatrixPosition(rig.B[a].matrixWorld).w = model.legs[k] * sc;
            legs[i * 2 + 1].setFromMatrixPosition(rig.B[b].matrixWorld).w = model.legs[k + 1] * sc;
          });
        }
      }

      lx = root.position.x;
      lz = root.position.z;

      if (sh) {
        placeShield();
      }

      const k = 1 - Math.exp(-rdt * 22);
      gS += (gSt - gS) * k;
      gH += (gHt - gH) * k;
      const pu = 1 + 0.18 * Math.sin(tt * 2.6);

      for (let i = 0; i < glR.length; i++) {
        glR[i].userData.u.uEmI.value = 0.5 * pu + gS * 3.6;
      }

      if (glL !== glR) {
        for (let i = 0; i < glL.length; i++) {
          glL[i].userData.u.uEmI.value = 0.45 * pu + gH * 3.2;
        }
      }

      hardM.userData.u.uEmI.value = 0.75 * pu + Math.max(gS, gH) * 1.5;

      if (fl > 0) {
        fl = Math.max(0, fl - rdt * 6);
      }

      for (let i = 0; i < mats.length; i++) {
        const u = mats[i].userData.u;
        u.uFlash.value = fl * 0.85;
        u.uFlashC.value.copy(flC);
      }
    },
    // ---- puntos utiles (mundo)
    bladePoints(b, t) {
      if (wp.points) {
        return wp.points(1, b, t);
      }

      const B = wp.blade || [0.17, 1.055];
      rig.weaponR.updateWorldMatrix(true, false);
      const m = rig.weaponR.matrixWorld;
      b.set(0, 0, B[0]).applyMatrix4(m);
      t.set(0, 0, B[1]).applyMatrix4(m);
      return b;
    },
    offBladePoints(b, t) {
      if (wp.points) {
        return wp.points(-1, b, t);
      }

      const B = wp.bladeL;

      if (!B) {
        return null;
      }

      rig.weaponL.updateWorldMatrix(true, false);
      const m = rig.weaponL.matrixWorld;
      b.set(0, 0, B[0]).applyMatrix4(m);
      t.set(0, 0, B[1]).applyMatrix4(m);
      return b;
    },
    /** puno en el mundo: 'R' o 'L' */ handPos(s, o) {
      return o.setFromMatrixPosition(rig['weapon' + s].matrixWorld);
    },
    shieldPos(o) {
      return o.setFromMatrixPosition(sh ? holder.matrixWorld : rig.weaponL.matrixWorld);
    },
    setShieldVisible(b) {
      holder.visible = !!b;
    },
    get shieldVisible() {
      return !!sh && holder.visible;
    },
    hipsPos(o) {
      return o.setFromMatrixPosition(rig.B.hips.matrixWorld);
    },
    /** sacude el cuerpo según de dónde venga el golpe (dir en el mundo) */
    impact(dir, power = 1) {
      const c = Math.cos(root.rotation.y);
      const n = Math.sin(root.rotation.y);
      const x = dir.x * c - dir.z * n;
      const z = dir.x * n + dir.z * c;
      life.impact(x, z, power);
      // hacia dónde lo empuja: decide con qué gesto lo encaja
      struck =
        Math.abs(x) > Math.abs(z) * 1.2 ? (x > 0 ? 'hurt_r' : 'hurt_l') : z > 0 ? 'hurt_b' : null;
    },
    /** el golpe ha dado en carne: el arma se frena y el tirón sube por el brazo (0..1) */
    bite(power = 1) {
      mass.bite(clamp(power, 0, 1));
    },
    // ---- aspecto
    setSwordGlow(x) {
      gSt = clamp(x, 0, 1);
    },
    setShieldGlow(x) {
      gHt = clamp(x, 0, 1);
    },
    flash(col, a = 1) {
      flC.set(col ?? 0xffffff);
      fl = clamp(a, 0, 1);
    },
    /** a horcajadas sobre algo (1) o de pie (0) */
    mount(k) {
      riding = k;
    },
    setDissolve(x) {
      for (const m of mats) {
        m.userData.u.uDis.value = x;
      }
    },
    /** `size` es el lado de las texturas que se cargan al aparecer (0 = ninguna) */
    setVisible(b, size = championTextureSize()) {
      // nunca se enseña sin pintar: aparece en cuanto llegan sus texturas
      rig.model.visible = painted || !size;

      if (b && !root.visible) {
        cloth.reset();
        fabric.reset();
        rd.resetSample();
      }

      root.visible = !!b;

      if (b && size) {
        f.loadTextures(size).catch(() => {});
      }
    },
    /** los compañeros del fuego no proyectan sombra en calidad media o baja */
    setShadow(b) {
      shade = b;
      f.setAlpha(alpha);
    },
    /** 1 = opaco; <1 = tramado translucido y oscuro (no recompila) */ setAlpha(x) {
      alpha = clamp(x, 0, 1);
      const cs = shade && alpha > 0.45;

      for (const m of mats) {
        m.userData.u.uAl.value = alpha;
      }

      for (const a of [body, wm, shm]) {
        for (const m of a) {
          m.castShadow = cs;
        }
      }
    },
    get alpha() {
      return alpha;
    },
    /** copia sitio, giro y marcha de otro peleador (cambio de clase) */ syncFrom(o) {
      root.position.copy(o.root.position);
      root.rotation.y = o.root.rotation.y;
      loco.vx = o.loco.vx;
      loco.vz = o.loco.vz;
      rd.resetSample();
      mass.reset();
      cloth?.reset();
      fabric.reset();
      return f;
    },
    // ---- trapo
    /** cae como trapo. impulse m/s. o:{auto:true => se levanta solo al asentarse, point, spin} */
    ragdoll(impulse, o = {}) {
      if (down) {
        rd.push(impulse, o.point);
        auto = !!o.auto;
        return true;
      }

      anim.stop(0);
      bw = 0;
      root.updateMatrixWorld(true);
      rd.start({ impulse, point: o.point, spin: o.spin });
      down = true;
      auto = !!o.auto;
      dT = 0;
      return true;
    },
    get ragdolling() {
      return down;
    },
    get settled() {
      return !!(down && rd.settled);
    },
    getUp() {
      if (!down) {
        return null;
      }

      const n = lift() ? 'getup_back' : 'getup_front';
      anim.play(n, { fade: 0.32 });
      f.onGetUp?.(n);
      return n;
    },
    /** vuelve de la muerte a la guardia: sin trapo, opaco, con escudo */ reset() {
      f.resetPose();
      f.setDissolve(0);
      f.setAlpha(1);
      f.setSwordGlow(0);
      f.setShieldGlow(0);
      f.setShieldVisible(true);
      rig.exert = 0;
      f.update(1e-3);
    },
    /** corta el trapo sin animacion */ resetPose() {
      rd.stop();
      rd.blending = false;
      down = false;
      mass.reset();
      anim.stop(0);

      for (const b in rig.B) {
        rig.B[b].scale.setScalar(1);
      }

      cloth?.reset();
      fabric.reset();
    },
    /** estatua translucida de la pose actual. userData.setOpacity(x) la desvanece; userData.dispose() */
    ghost(color = emC) {
      root.updateMatrixWorld(true);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uC: { value: new THREE.Color(color) },
          opacity: { value: 0.5 },
        },
        vertexShader: GHV,
        fragmentShader: GHF,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      Object.defineProperty(mat, 'opacity', {
        get: () => mat.uniforms.opacity.value,
        set: (x) => {
          mat.uniforms.opacity.value = x;
        },
      });
      const g = new THREE.Group();
      const sk = [];
      const own = new Map();
      const frozen = [];

      for (const m of body) {
        if (!m.visible) {
          continue;
        }

        let s = own.get(m.skeleton);

        if (!s) {
          m.skeleton.update();
          s = new THREE.Skeleton(m.skeleton.bones, m.skeleton.boneInverses);
          s.boneMatrices.set(m.skeleton.boneMatrices.subarray(0, s.boneMatrices.length));
          s.update = () => {};
          own.set(m.skeleton, s);
          sk.push(s);
        }

        let paint = mat;
        const u = m.customDepthMaterial && m.material.userData.cloth;

        if (u) {
          // la tela se queda como estaba en ese instante
          // textura propia: `clone()` comparte la imagen y cambiarla dejaría clavada la tela del campeón
          const { data, width, height } = u.uCl.value.image;
          const t = new THREE.DataTexture(
            data.slice(),
            width,
            height,
            THREE.RGBAFormat,
            THREE.FloatType,
          );
          t.needsUpdate = true;
          paint = mat.clone();
          paint.uniforms = { ...mat.uniforms, uCl: { value: t }, uClG: u.uClG, uClS: u.uClS };
          paint.vertexShader = GHV.replace('void main(){', CLOTH_PARS + 'void main(){').replace(
            '#include <skinning_vertex>',
            '#include <skinning_vertex>\nclRun();' + CLOTH_POSITION,
          );
          frozen.push(paint, t);
        }

        const c = new THREE.SkinnedMesh(m.geometry, paint);
        c.frustumCulled = false;
        c.bindMode = THREE.DetachedBindMode;
        c.bind(s, new THREE.Matrix4());
        g.add(c);
      }

      const st = (m) => {
        const c = new THREE.Mesh(m.geometry, mat);
        c.matrixAutoUpdate = false;
        c.matrix.copy(m.matrixWorld);
        c.frustumCulled = false;
        g.add(c);
      };

      const vis = (m) => {
        for (let o = m; o && o !== root; o = o.parent) {
          if (!o.visible) {
            return false;
          }
        }

        return true;
      };

      for (const m of [...wm, ...shm]) {
        if (vis(m)) {
          st(m);
        }
      }

      g.userData = {
        mat,
        setOpacity(x) {
          mat.uniforms.opacity.value = x;
        },
        dispose() {
          g.removeFromParent();
          mat.dispose();
          frozen.forEach((x) => x.dispose());

          for (const s of sk) {
            s.dispose();
          }
        },
      };
      return g;
    },
    tris() {
      let n = 0;

      for (const m of [...body, ...wm, ...shm]) {
        n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
      }

      return n;
    },
  };
  dress();
  f.update(1e-4, 1e-4);
  return f;
}
