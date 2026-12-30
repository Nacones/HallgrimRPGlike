// Esqueleto humanoide + poses guiadas por IK + animador. Compartido por heroe y enemigos.
import * as THREE from 'three';
import { RIM_LIGHT, SKIN_LIGHT } from './skin-light.js';
import { MOCAP } from '../data/mocap-data.js';
import { CARRERAS } from '../data/carreras-data.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();

// Articulaciones de reposo (modelo, metros). El personaje mira a +Z; su DERECHA es -X. A-pose 45 grados.
export const REST = {
  hips: [0, 1.0, 0],
  spine: [0, 1.12, 0],
  chest: [0, 1.32, 0],
  neck: [0, 1.6, 0],
  head: [0, 1.68, 0.01],
  shR: [-0.06, 1.53, 0],
  uaR: [-0.22, 1.52, 0],
  laR: [-0.42, 1.32, 0],
  haR: [-0.6, 1.14, 0],
  shL: [0.06, 1.53, 0],
  uaL: [0.22, 1.52, 0],
  laL: [0.42, 1.32, 0],
  haL: [0.6, 1.14, 0],
  ulR: [-0.11, 0.95, 0],
  llR: [-0.12, 0.52, 0.01],
  ftR: [-0.12, 0.09, -0.01],
  ulL: [0.11, 0.95, 0],
  llL: [0.12, 0.52, 0.01],
  ftL: [0.12, 0.09, -0.01],
};
// Huesos OPCIONALES de mano (solo si rest los trae: los calcula tools/hands.py). NO estan en BONES. fw = gemelo del antebrazo que lleva la pronacion hacia la muneca.
// dedos: i indice, m medio, r anular, p menique, t pulgar; 1..3 falanges desde la palma.
export const HBONES = [];

for (const s of 'RL') {
  HBONES.push('fw' + s);

  for (const f of 'imrpt') {
    for (let k = 1; k < 4; k++) {
      HBONES.push(f + k + s);
    }
  }
}

// Huesos AUXILIARES (solo si rest los trae): no se posan, se deducen de los grandes para que cada articulación conserve su volumen.
// rib costillar · esp tramo medio de la columna · de hombro · ut giro del brazo · el codo · gl ingle · tu giro del muslo · kn rodilla · to puntera
export const AUX = ['rib'];
const AUX_AT = { de: 'sh', ut: 'ua', el: 'ua', gl: 'hips', tu: 'ul', kn: 'ul', to: 'ft' };

for (const s of 'RL') {
  AUX.push(...Object.keys(AUX_AT).map((k) => k + s));
}

AUX.push('esp');

export const PARENT = {
  hips: null,
  spine: 'hips',
  chest: 'spine',
  neck: 'chest',
  head: 'neck',
  shR: 'chest',
  uaR: 'shR',
  laR: 'uaR',
  haR: 'laR',
  shL: 'chest',
  uaL: 'shL',
  laL: 'uaL',
  haL: 'laL',
  ulR: 'hips',
  llR: 'ulR',
  ftR: 'llR',
  ulL: 'hips',
  llL: 'ulL',
  ftL: 'llL',
};
export const BONES = Object.keys(REST);
// ---- POSE: todo en espacio del MODELO (metros), salvo rotaciones euler XYZ (rad)
// hip: desplazamiento de cadera; hipR,spR,chR,hdR: euler locales; hR/hL: posicion de la mano; dR/dL: direccion de la hoja/arma de esa mano ([0,0,0] = sigue al antebrazo)
// eR/eL: hacia donde apunta el codo; fR/fL: posicion del pie (y=0 en el suelo); aR/aL: [cabeceo,giro] del pie; kR/kL: hacia donde apunta la rodilla; sN: normal del escudo (mano izq.)
export const CH = {
  hip: 3,
  hipR: 3,
  spR: 3,
  chR: 3,
  hdR: 3,
  hR: 3,
  dR: 3,
  eR: 3,
  hL: 3,
  dL: 3,
  eL: 3,
  sN: 3,
  fR: 3,
  aR: 2,
  kR: 3,
  fL: 3,
  aL: 2,
  kL: 3,
};
export const OFF = {};

let N = 0;

for (const k in CH) {
  OFF[k] = N;
  N += CH[k];
}

export const POSE_N = N;
export const UPPER = ['spR', 'chR', 'hdR', 'hR', 'dR', 'eR', 'hL', 'dL', 'eL', 'sN'];

export function toVec(p, base) {
  const o = base ? Float32Array.from(base) : new Float32Array(N);

  for (const k in p) {
    if (k in OFF) {
      for (let i = 0; i < CH[k]; i++) {
        o[OFF[k] + i] = p[k][i];
      }
    }
  }

  return o;
}

export const NEUTRAL = toVec({
  hR: [-0.32, 0.98, 0.12],
  dR: [-0.1, -0.25, 1],
  eR: [-0.6, -0.5, -1],
  hL: [0.32, 0.98, 0.12],
  eL: [0.6, -0.5, -1],
  sN: [0.4, 0, 1],
  fR: [-0.13, 0, 0],
  kR: [-0.15, 0, 1],
  fL: [0.13, 0, 0],
  kL: [0.15, 0, 1],
});

export function buildRig({ scale = 1, rest = {} } = {}) {
  const J = {};

  for (const b of BONES) {
    J[b] = V(...(rest[b] || REST[b]));
  }

  const root = new THREE.Group();
  const model = new THREE.Group();
  model.scale.setScalar(scale);
  root.add(model);
  const bones = [];
  const B = {};

  for (const b of BONES) {
    const o = new THREE.Bone();
    o.name = b;
    B[b] = o;
    bones.push(o);
    const p = PARENT[b];

    if (p) {
      B[p].add(o);
      o.position.copy(J[b]).sub(J[p]);
    } else {
      model.add(o);
      o.position.copy(J[b]);
    }
  }

  // sockets: weaponR/weaponL en la mano: la hoja sale por +Z local, el filo va por la direccion del antebrazo. shield: normal = +Z local, arriba = +Y local.
  const wR = new THREE.Group();
  const wL = new THREE.Group();
  const shield = new THREE.Group();
  B.haR.add(wR);
  B.haL.add(wL);
  B.laL.add(shield);
  shield.position.copy(J.haL).sub(J.laL).multiplyScalar(0.75);

  for (const [w, h, l] of [
    [wR, 'haR', 'laR'],
    [wL, 'haL', 'laL'],
  ]) {
    w.position.copy(J[h]).sub(J[l]).setLength(0.07);
  }

  const hand = rest.i1R ? {} : null;

  if (hand) {
    for (const b of HBONES) {
      const o = new THREE.Bone();
      const s = b.at(-1);
      const k = +b[1];
      const p = b[0] === 'f' ? 'la' + s : k === 1 ? 'ha' + s : b[0] + (k - 1) + s;
      J[b] = V(...(rest[b] || J['la' + s]));
      o.name = b;
      B[b] = o;
      bones.push(o);
      B[p].add(o);
      o.position.copy(J[b]).sub(J[p]);
    }

    for (const s of 'RL') {
      hand[s] = newHand();
    }
  }

  const aux = !!rest.rib;

  if (aux) {
    for (const b of AUX) {
      const at = AUX_AT[b.slice(0, 2)];
      const p = b === 'rib' ? 'chest' : b === 'esp' ? 'spine' : at === 'hips' ? at : at + b.at(-1);
      const o = new THREE.Bone();
      J[b] = V(...rest[b]);
      o.name = b;
      B[b] = o;
      bones.push(o);
      B[p].add(o);
      o.position.copy(J[b]).sub(J[p]);
    }
  }

  const skeleton = new THREE.Skeleton(
    bones,
    bones.map((b) => new THREE.Matrix4().makeTranslation(-J[b.name].x, -J[b.name].y, -J[b.name].z)),
  );
  const len = (a, b) => J[a].distanceTo(J[b]);
  const L = {
    arR: [len('uaR', 'laR'), len('laR', 'haR')],
    arL: [len('uaL', 'laL'), len('laL', 'haL')],
    leR: [len('ulR', 'llR'), len('llR', 'ftR')],
    leL: [len('ulL', 'llL'), len('llL', 'ftL')],
  };
  return {
    root,
    model,
    B,
    J,
    L,
    skeleton,
    weaponR: wR,
    weaponL: wL,
    shield,
    scale,
    pose: Float32Array.from(NEUTRAL),
    anat: { ...ANAT },
    carry: { R: 0, L: 0 },
    carryX: { R: [-0.2, 0.05, 0], L: [-0.2, 0.05, 0] },
    lookAt: null,
    exert: 0,
    st: newState(),
    hand,
    aux,
    /** cuánto despega cada talón: derecha, izquierda */
    toe: [0, 0],
    grip: { R: 0, L: 0, sR: 0.35, sL: 0.35 },
    two: null,
  };
}

// ==== CAPA ANATOMICA ==== Se aplica sola a todo clip. Ajuste por personaje: rig.anat.xxx (0 = apagado, 1 = pleno). rig.anat.on=0 -> solo IK.
// torso: reparto y tope de torsion/flexion cadera-columna-pecho · head: topes de cuello · clav: ritmo escapulo-humeral · elbow: plano natural del codo
// forearm: parte del giro de muneca que absorbe el antebrazo · humerus: idem humero · wrist: tope de desviacion de muneca (el arma conserva su direccion exacta girando en el puno)
// knee: rodilla alineada con el pie · foot: suela sobre el suelo, giro sobre la puntera y talon que se despega · pelvis: caida hacia la pierna libre · com: centro de masa sobre los apoyos
// spring: inercia y solape · lock: pies bloqueados en el mundo · look: mirada a rig.lookAt (Vector3 en mundo o null) · breath: respiracion (rig.exert 0..1 = esfuerzo)
export const ANAT = {
  on: 1,
  torso: 1,
  head: 1,
  clav: 1,
  elbow: 1,
  forearm: 0.55,
  humerus: 0.3,
  wrist: 1,
  knee: 1,
  foot: 1,
  pelvis: 1,
  com: 0.35,
  spring: 1,
  lock: 1,
  look: 1,
  breath: 1,
};
// limites (rad) usados por la capa y por tools/animation/anatomy_check.mjs
export const LIMITS = {
  twist: 0.8,
  flexF: 1.25,
  flexB: 0.6,
  side: 0.5,
  headY: 1.35,
  headF: 0.85,
  headB: 1.0,
  headZ: 0.6,
  elbow: 2.618,
  knee: 2.618,
  wristDev: 0.6,
  pron: 1.5,
  dorsi: 0.56,
  plantar: 0.95,
};

const newArm = () => ({
  x: new Float64Array(5),
  g: new Float64Array(3),
  on: 0,
  err: 0,
  a: 0,
  n: V(),
});

function newState() {
  const f = () => ({
    lk: 0,
    cool: 0,
    lx: 0,
    lz: 0,
    lr: 0,
    ox: 0,
    oz: 0,
    or: 0,
    px: 0,
    pz: 0,
    mx: 0,
    mz: 0,
    li: 0,
  });
  return {
    init: 0,
    s: new Float32Array(24),
    v: new Float32Array(24),
    R: f(),
    L: f(),
    dt: -1,
    aR: newArm(),
    aL: newArm(),
    rx: 0,
    rz: 0,
    ry: 0,
    vx: 0,
    vz: 0,
    fx: 0,
    fz: 0,
    br: 0,
    brS: 0,
    lw: 0,
    ly: 0,
    lp: 0,
  };
}

const e = new THREE.Euler();
const q1 = Q();
const q2 = Q();
const q3 = Q();
const q4 = Q();
const q5 = Q();
const m4 = new THREE.Matrix4();
const t = [...Array(14)].map(() => V());
const h = [...Array(14)].map(() => V());
const qh = [...Array(6)].map(() => Q());
const WQ = {};
const WP = {};

for (const b of BONES) {
  WQ[b] = Q();
  WP[b] = V();
}

const { abs, min, max, sin, cos, exp, sqrt, sign, atan2, acos, hypot, PI } = Math;
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);

const ss = (a, b, x) => {
  x = cl((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

const wrap = (a) => (a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a);

/** tope suave: identidad hasta lim-m, despues se acerca a lim sin alcanzarlo */
const soft = (x, lim, m) => {
  const a = abs(x);
  return a <= lim - m ? x : sign(x) * (lim - m * exp(-(a - lim + m) / m));
};

// parte de un giro que absorbe el hueso vecino; continua al cruzar +-180

function fk(r, b, lq) {
  const o = r.B[b];
  const p = PARENT[b];

  if (lq) {
    o.quaternion.copy(lq);
  }

  if (p) {
    WQ[b].copy(WQ[p]).multiply(o.quaternion);
    WP[b].copy(o.position).applyQuaternion(WQ[p]).add(WP[p]);
  } else {
    WQ[b].copy(o.quaternion);
    WP[b].copy(o.position);
  }
}

function setW(r, b, wq) {
  const p = PARENT[b];
  r.B[b].quaternion.copy(q3.copy(WQ[p]).invert().multiply(wq));
  fk(r, b);
}

function basis(x, y, out) {
  // quat cuyo eje primario=x(normalizado) y secundario aprox y
  const X = t[10].copy(x).normalize();
  const Z = t[11].crossVectors(X, y);

  if (Z.lengthSq() < 1e-6) {
    Z.set(0.01, 0, 1).cross(X);
  }

  Z.normalize();
  const Y = t[12].crossVectors(Z, X);
  return out.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
}

// recorta el alcance a los angulos articulares reales: flexion maxima 150 grados y extension casi completa con llegada suave (sin tiron al estirar)
function reach(D, l1, l2, sf) {
  const mn = sqrt(l1 * l1 + l2 * l2 - 1.732 * l1 * l2);
  const mx = (l1 + l2) * 0.999;
  const z = (l1 + l2) * sf;
  let d = D;

  if (z > 0 && D > mx - z) {
    d = mx - z * exp(-(D - mx + z) / z);
  } else if (D > mx) {
    d = mx;
  }

  return d < mn ? mn : d;
}

function mid(S, target, P, l1, l2, sf, out, end) {
  // codo/rodilla (out) y extremo (end); P se devuelve ortonormalizado
  const d = t[0].copy(target).sub(S);
  let D = d.length();

  if (D < 1e-5) {
    d.set(0, -1, 0);
    D = 1;
  }

  const n = t[1].copy(d).divideScalar(D);
  D = reach(D, l1, l2, sf);
  P.addScaledVector(n, -P.dot(n));

  if (P.lengthSq() < 1e-6) {
    P.set(0, 0, -1).addScaledVector(n, n.z);
  }

  P.normalize();
  const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D);
  out
    .copy(S)
    .addScaledVector(n, l1 * ca)
    .addScaledVector(P, l1 * sqrt(max(0, 1 - ca * ca)));
  end.copy(S).addScaledVector(n, D);
}

const cK = V();
const cE = V();
const cP = V();
const cO = V();

/** el antebrazo no entra en el pecho: aparta el codo y, si la mano va libre, también la mano */
function clearTorso(S, hand, pole, l, ci, held) {
  for (let n = 0; n < 3; n++) {
    mid(S, hand, cO.copy(pole), l[0], l[1], 0.02, cK, cE);
    let worst = 0;

    for (let i = 1; i < 4; i++) {
      const p = cP
        .lerpVectors(cK, cE, i * 0.32)
        .sub(WP.chest)
        .applyQuaternion(ci);
      const y = max(0, -p.y - 0.24, p.y - 0.15) / 0.1;
      const x = p.x / 0.165;
      const z = p.z / 0.13;
      const f = hypot(x, y, z);

      if (1 - f > worst) {
        worst = 1 - f;
        // siempre sale por delante o por el costado, nunca por la espalda
        cO.set(x * 0.6, 0, max(z, 0) + 0.5).normalize();
      }
    }

    if (worst <= 0) {
      return;
    }

    cO.applyQuaternion(WQ.chest);
    pole.addScaledVector(cO, worst * 1.6);
    hand.addScaledVector(cO, worst * 0.15 * (1 - held * 0.45));
  }
}

function limb(r, a, b, c, target, P, l, restPole, sf) {
  fk(r, a);
  const S = WP[a];
  const k = t[3];
  const end = t[4];
  mid(S, target, P, l[0], l[1], sf, k, end);
  const ru = t[5].copy(r.J[b]).sub(r.J[a]);
  const rl = t[6].copy(r.J[c]).sub(r.J[b]);
  basis(ru, restPole, q1).invert();
  basis(t[7].copy(k).sub(S), P, q2);
  qh[0].copy(q2).multiply(q1);
  basis(rl, restPole, q1).invert(); // el eje de la bisagra es fijo: con el codo muy cerrado P queda casi paralelo al antebrazo y antes lo volteaba 180 grados
  const fv = t[7].copy(end).sub(k);
  const hz = t[8].copy(end).sub(S).cross(P);

  if (hz.lengthSq() > 1e-8) {
    basis(fv, t[9].crossVectors(hz, fv), q2);
  } else {
    basis(fv, P, q2);
  }

  qh[1].copy(q2).multiply(q1);
  setW(r, a, qh[0]);
  setW(r, b, qh[1]);
}

// ==== MUNECA Y ANTEBRAZO ==== Marco de la mano en reposo: d = dedos (eje del antebrazo), u = dorso, z = pulgar.
// Incognitas x: 0 pronosupinacion (+ supina) · 1 flexoextension (+ extiende) · 2 desviacion (+ cubital) · 3 juego del mango en el puno · 4 giro del codo alrededor de la linea hombro-mano.
// Minimos cuadrados amortiguados (dual 3x3) con arranque en la solucion anterior: si el arma pide algo imposible, cede el arma, nunca la muneca.
// Con arma la muneca es FIRME: apenas ~15 grados de juego. El giro lo ponen antebrazo y codo; si aun asi no llega, cede la direccion del arma.
export const WRIST = {
  supi: 1.45,
  pron: -1.4,
  flex: -0.22,
  ext: 0.27,
  uln: 0.48,
  rad: -0.36,
  sl0: -0.1,
  sl1: 0.24,
  rate: [24, 8, 12, 4, 14],
};

const HANDV = 15;
const WD = new Float64Array(3);
const LAM = [0.02, 0.42, 0.16, 0.22, 0.03];
const wx = new Float64Array(5);
const wy = new Float64Array(5);
const wL = new Float64Array(5);
const w0 = new Float64Array(5);
const wlo = new Float64Array(5);
const whi = new Float64Array(5);
const WJ = new Float64Array(15);
const WT = new Float64Array(3);
const WN3 = new Float64Array(3);

/** t: direccion del arma en (d,u,z) del antebrazo neutro; n: eje hombro-mano en el mismo marco; ch: quiralidad (R -1, L +1); al: angulo del mango en el puno; it: iteraciones. Escribe wx */
function wristIter(ch, al, it) {
  const x = wx;

  for (let q = 0; q < it; q++) {
    // objetivo visto desde el antebrazo girado x4
    const c = cos(x[4]);
    const s = -sin(x[4]) * ch;
    const n0 = WN3[0];
    const n1 = WN3[1];
    const n2 = WN3[2];
    const k = (n0 * WT[0] + n1 * WT[1] + n2 * WT[2]) * (1 - c);
    const t0 = WT[0] * c + (n1 * WT[2] - n2 * WT[1]) * s + n0 * k;
    const t1 = WT[1] * c + (n2 * WT[0] - n0 * WT[2]) * s + n1 * k;
    const t2 = WT[2] * c + (n0 * WT[1] - n1 * WT[0]) * s + n2 * k;
    const be = al + x[2] + x[3];
    const sb = sin(be);
    const cb = cos(be);
    const se = sin(x[1]);
    const ce = cos(x[1]);
    const sp = sin(x[0]);
    const cp = cos(x[0]);
    const g0 = sb * ce;
    const g1 = cb * sp + sb * se * cp;
    const g2 = cb * cp - sb * se * sp;
    const J = WJ;
    J[0] = 0;
    J[1] = g2;
    J[2] = -g1;
    J[3] = -sb * se;
    J[4] = sb * ce * cp;
    J[5] = -sb * ce * sp;
    J[6] = J[9] = cb * ce;
    J[7] = J[10] = -sb * sp + cb * se * cp;
    J[8] = J[11] = -sb * cp - cb * se * sp;
    J[12] = ch * (n1 * t2 - n2 * t1);
    J[13] = ch * (n2 * t0 - n0 * t2);
    J[14] = ch * (n0 * t1 - n1 * t0);
    let c0 = g0 - t0;
    let c1 = g1 - t1;
    let c2 = g2 - t2;
    let a = 1;
    let b = 0;
    let d = 0;
    let e = 1;
    let f = 0;
    let g = 1;

    for (let i = 0; i < 5; i++) {
      const h = (whi[i] - wlo[i]) * 0.5;
      const m = (whi[i] + wlo[i]) * 0.5;
      const o = h > 1e-6 ? (x[i] - m) / h : 0;
      const o2 = o * o;
      const o4 = o2 * o2;
      const o8 = o4 * o4;
      const L = 1 / (wL[i] * (1 + 10 * o8 * o8));
      const D = x[i] - w0[i];
      const j = i * 3;
      const p = J[j];
      const q1 = J[j + 1];
      const r = J[j + 2];
      wy[i] = L;
      c0 -= p * D;
      c1 -= q1 * D;
      c2 -= r * D;
      a += L * p * p;
      b += L * p * q1;
      d += L * p * r;
      e += L * q1 * q1;
      f += L * q1 * r;
      g += L * r * r;
    }

    const A = e * g - f * f;
    const B = d * f - b * g;
    const C = b * f - d * e;
    const det = 1 / (a * A + b * B + d * C);
    const y0 = (A * c0 + B * c1 + C * c2) * det;
    const y1 = (B * c0 + (a * g - d * d) * c1 + (b * d - a * f) * c2) * det;
    const y2 = (C * c0 + (b * d - a * f) * c1 + (a * e - b * b) * c2) * det;

    for (let i = 0; i < 5; i++) {
      const j = i * 3;
      const v = w0[i] - wy[i] * (J[j] * y0 + J[j + 1] * y1 + J[j + 2] * y2);
      x[i] = cl(x[i] + cl(v - x[i], -0.7, 0.7) * 0.85, wlo[i], whi[i]);
    }
  }
}

/** direccion del arma que resulta de x (sin giro de codo) en (d,u,z) */
function wristDir(x, al, o) {
  const be = al + x[2] + x[3];
  const sb = sin(be);
  const cb = cos(be);
  const se = sin(x[1]);
  const sp = sin(x[0]);
  const cp = cos(x[0]);
  o[0] = sb * cos(x[1]);
  o[1] = cb * sp + sb * se * cp;
  o[2] = cb * cp - sb * se * sp;
  return o;
}

function wristLimits(slack, k) {
  wlo[0] = WRIST.pron;
  whi[0] = WRIST.supi;
  wlo[1] = WRIST.flex;
  whi[1] = WRIST.ext;
  wlo[2] = WRIST.rad;
  whi[2] = WRIST.uln;

  if (slack > 0.5) {
    wlo[3] = -0.45;
    whi[3] = 1.1;
  } else {
    wlo[3] = max(WRIST.sl0, -slack * 1.7);
    whi[3] = min(WRIST.sl1, slack);
  }

  for (let i = 0; i < 5; i++) {
    wL[i] = LAM[i];
  }

  if (slack > 0.5) {
    wL[3] = 0.05;
  }
}

/** Orientacion de la mano respecto del antebrazo neutro: q = giro(d,pron)*giro(z,ext)*giro(u,desv) */
function handQuat(x, ch, fa, ux, out) {
  return out
    .setFromAxisAngle(fa, -ch * x[0])
    .multiply(q4.setFromAxisAngle(fwd, ch * x[1]))
    .multiply(q4.setFromAxisAngle(ux, ch * x[2]));
}

// ---- DEDOS. Postura: [indice MCP,PIP,DIP, medio x3, anular x3, menique x3, separacion, pulgar: oposicion, aduccion, MCP, IP, extension natural de muneca]. Angulos absolutos (0 = dedo recto).
export const HANDS = {
  relajada: [
    0.34, 0.6, 0.34, 0.42, 0.7, 0.4, 0.5, 0.78, 0.42, 0.56, 0.82, 0.44, 0.02, 0.22, 0.12, 0.28,
    0.32, -0.04,
  ],
  abierta: [
    0.02, 0.12, 0.06, 0.05, 0.12, 0.06, 0.08, 0.14, 0.08, 0.1, 0.18, 0.1, 0.55, -0.3, -0.25, 0.05,
    0.05, 0.3,
  ],
  garra: [
    -0.1, 0.85, 0.55, -0.02, 0.9, 0.6, 0.04, 0.92, 0.6, 0.08, 0.95, 0.6, 0.7, 0.15, -0.2, 0.45,
    0.55, 0.38,
  ],
  puno: [
    1.1, 1.45, 0.75, 1.18, 1.55, 0.8, 1.22, 1.55, 0.8, 1.25, 1.5, 0.75, -0.15, 0.75, 0.35, 0.55,
    0.75, 0.18,
  ],
  // tres dedos enganchan la cuerda por la primera falange y el pulgar se recoge en la palma
  cuerda: [
    0.42, 1.12, 0.5, 0.46, 1.18, 0.52, 0.52, 1.14, 0.5, 1.0, 1.25, 0.6, -0.12, 0.5, 0.25, 0.45, 0.6,
    0.04,
  ],
  // mano que acaba de soltar la flecha: se abre sin ponerse tiesa
  suelta: [
    0.16, 0.34, 0.18, 0.2, 0.38, 0.2, 0.26, 0.44, 0.24, 0.34, 0.5, 0.28, 0.2, 0.0, 0.0, 0.18, 0.2,
    0.02,
  ],
  pinza: [
    0.62, 0.95, 0.42, 0.62, 1.0, 0.45, 0.66, 1.0, 0.45, 1.05, 1.2, 0.6, -0.05, 0.15, 0.1, 0.25,
    0.25, 0.05,
  ],
  bendicion: [
    0.05, 0.12, 0.05, 0.08, 0.14, 0.05, 1.05, 1.35, 0.7, 1.15, 1.4, 0.7, 0.1, 0.7, 0.35, 0.55, 0.7,
    0.18,
  ],
  plana: [
    0.04, 0.08, 0.03, 0.04, 0.08, 0.03, 0.06, 0.09, 0.04, 0.08, 0.12, 0.05, 0.0, -0.05, 0.15, 0.05,
    0.08, 0.05,
  ],
};

const HN = 18;
const newHand = () => ({
  c: Float32Array.from(HANDS.relajada),
  t: HANDS.relajada,
  k: 1,
  dirty: 1,
  base: null,
});

/** Postura de dedos objetivo. rig.hand[s].base = angulos esculpidos (los pone el peleador). rate: 1/s */
export function setHand(r, s, p, rate = 16) {
  const h = r.hand?.[s];

  if (!h) {
    return;
  }

  h.t = typeof p === 'string' ? (p === 'puno' && h.puno) || HANDS[p] : p;
  h.rate = rate;
}

export function updateHands(r, dt) {
  if (!r.hand) {
    return;
  }

  for (let q = 0; q < 2; q++) {
    const s = SIDES[q];
    const h = r.hand[s];
    const ch = q ? 1 : -1;
    const c = h.c;
    const T = h.t;
    const k = dt >= 1 ? 1 : 1 - exp(-dt * (h.rate || 16));
    let m = 0;

    for (let i = 0; i < HN; i++) {
      const e_ = T[i] - c[i];

      if (e_ > 0.0015 || e_ < -0.0015) {
        m = 1;
      }

      c[i] += e_ * k;
    }

    if (!m && !h.dirty) {
      continue;
    }

    h.dirty = 0;
    const b = h.base || ZB;
    const ax = h.ax;
    const B = r.B;

    for (let f = 0; f < 4; f++) {
      const sp = (1.4 - f) * 0.16 * (c[12] - b[12]);

      for (let j = 0; j < 3; j++) {
        const o = B[FN[q][f][j]];
        o.quaternion.setFromAxisAngle(ax.z[f], -ch * (c[f * 3 + j] - b[f * 3 + j]));

        if (!j) {
          o.quaternion.premultiply(q4.setFromAxisAngle(ax.u, -ch * sp));
        }
      }
    }

    B[FN[q][4][0]].quaternion
      .setFromAxisAngle(ax.d, ch * (c[13] - b[13]))
      .multiply(q4.setFromAxisAngle(ax.a, c[14] - b[14]));
    B[FN[q][4][1]].quaternion.setFromAxisAngle(ax.f, c[15] - b[15]);
    B[FN[q][4][2]].quaternion.setFromAxisAngle(ax.f, c[16] - b[16]);
  }
}

const ZB = new Float32Array(HN);
const FN = ['R', 'L'].map((s) => [...'imrpt'].map((f) => [1, 2, 3].map((k) => f + k + s)));
/** Reparte la pronacion: el gemelo del antebrazo sigue el giro axial de la mano (tambien en trapo) */
const fa_ = V();

export function twistForearm(r) {
  if (!r.hand) {
    return;
  }

  for (let q = 0; q < 2; q++) {
    const s = SIDES[q];
    const o = r.B['ha' + s].quaternion;
    fa_
      .copy(r.J['ha' + s])
      .sub(r.J['la' + s])
      .normalize();
    r.B['fw' + s].quaternion.setFromAxisAngle(fa_, twistAng(o, fa_) * 0.78);
  }

  if (r.aux) {
    helpers(r);
  }
}

const Q0 = Q();

/** la mitad del giro en la articulación y el hueso largo destorcido junto a su raíz: hombros, codos y rodillas no se hunden */
function helpers(r) {
  const { B, J } = r;

  for (let q = 0; q < 2; q++) {
    const s = SIDES[q];

    for (const [half, bone, twist, end] of [
      ['de', 'ua', 'ut', 'la'],
      ['el', 'la', null, null],
      ['gl', 'ul', 'tu', 'll'],
      ['kn', 'll', null, null],
    ]) {
      const o = B[bone + s].quaternion;
      B[half + s].quaternion.copy(Q0).slerp(o, 0.5);

      if (twist) {
        fa_
          .copy(J[end + s])
          .sub(J[bone + s])
          .normalize();
        B[twist + s].quaternion.setFromAxisAngle(fa_, twistAng(o, fa_) * -0.6);
      }
    }

    // el talón se levanta y la puntera se queda en el suelo
    const lift = min(0.85, max(-0.12, r.toe[q]));
    B['to' + s].quaternion.setFromAxisAngle(right, -lift * 0.85);
  }

  B.esp.quaternion.copy(Q0).slerp(B.chest.quaternion, 0.5);
  B.rib.position
    .copy(J.rib)
    .sub(J.chest)
    .addScaledVector(fwd, 0.006 * (r.st.brS || 0))
    .addScaledVector(up, 0.004 * (r.st.brS || 0));
}

const back = V(0, 0, -1);
const fwd = V(0, 0, 1);
const up = V(0, 1, 0);
const right = V(1, 0, 0);
const SIDES = ['R', 'L'];
const SB = {
  R: {
    sh: 'shR',
    ua: 'uaR',
    la: 'laR',
    ha: 'haR',
    ul: 'ulR',
    ll: 'llR',
    ft: 'ftR',
    g: -1,
  },
  L: {
    sh: 'shL',
    ua: 'uaL',
    la: 'laL',
    ha: 'haL',
    ul: 'ulL',
    ll: 'llL',
    ft: 'ftL',
    g: 1,
  },
};
const P = new Float32Array(N);
const gv = (o, v) => v.set(P[o], P[o + 1], P[o + 2]);
const ge = (o, q) => q.setFromEuler(e.set(P[o], P[o + 1], P[o + 2]));
const twistAng = (q, ax) => wrap(2 * atan2(q.x * ax.x + q.y * ax.y + q.z * ax.z, q.w));
const O_ = OFF;
const FT = { toe: 0.135, heel: 0.055 };
// altura minima del tobillo para que la suela no atraviese el suelo, segun el cabeceo del pie
const soleY = (p, k) =>
  p > 0 ? FT.toe * sin(min(p, 1.57)) + k * cos(p) : FT.heel * sin(-p) + k * cos(p);
// plano natural del codo segun donde esta la mano (espacio del pecho, x hacia fuera, en largos de brazo). Cuadratica ajustada a 2752 posturas de captura real: error mediano 12 grados
const EK = [
  0.419, -0.235, 0.573, 0.242, -0.239, 0.201, -0.249, 0.392, 0.188, -0.159, -0.428, -0.215, -0.01,
  -0.411, -0.204, 0.484, -0.093, -0.338, 0.228, 0.309, -0.394, -0.533, 0.676, 0.314, 0.665, -0.002,
  0.141, -0.274, -0.011, 0.283,
];

function elbowPole(x, y, z, o) {
  x = cl(x, -0.86, 0.99);
  y = cl(y, -1, 0.95);
  z = cl(z, -0.4, 1);
  const f = (i) =>
    EK[i] +
    EK[i + 1] * x +
    EK[i + 2] * y +
    EK[i + 3] * z +
    EK[i + 4] * x * x +
    EK[i + 5] * y * y +
    EK[i + 6] * z * z +
    EK[i + 7] * x * y +
    EK[i + 8] * x * z +
    EK[i + 9] * y * z;
  return o.set(f(0), f(10), f(20));
}

function applyPoseRaw(r, p, A) {
  P.set(p);
  const on = A.on ? 1 : 0;
  const st = r.st;
  let up1;

  {
    // ---- torso
    const c = cos(P[O_.hipR]) * cos(P[O_.hipR + 2]);
    up1 = on * ss(0.3, 0.75, c);
    const H = O_.hipR;
    const S = O_.spR;
    const C = O_.chR;

    if (on && A.torso) {
      const k = A.torso;
      const L = LIMITS;

      {
        const a = P[S + 1] + P[C + 1];
        const b = soft(a, L.twist, 0.3);
        P[H + 1] += (a - b) * k * up1;
        const s1 = b * 0.42;
        const s2 = b * 0.58;
        P[S + 1] += (s1 - P[S + 1]) * k;
        P[C + 1] += (s2 - P[C + 1]) * k;
      }

      {
        const a = P[S] + P[C];
        const b = a > 0 ? soft(a, L.flexF, 0.35) : soft(a, L.flexB, 0.25);
        const s1 = (P[S] + b * 0.5) * 0.5 + (b - a) * 0.5 * 0.5;
        const s2 = b - s1;
        P[H] += (a - b) * 0.5 * k * up1;
        P[S] += (s1 - P[S]) * k;
        P[C] += (s2 - P[C]) * k;
      }

      {
        const a = P[S + 2] + P[C + 2];
        const b = soft(a, L.side, 0.2);
        P[S + 2] += (b * 0.5 - P[S + 2]) * k;
        P[C + 2] += (b * 0.5 - P[C + 2]) * k;
      }
    }

    if (on && A.head) {
      const d = O_.hdR;
      const L = LIMITS;
      P[d + 1] = soft(P[d + 1], L.headY, 0.35);
      P[d] = P[d] > 0 ? soft(P[d], L.headF, 0.3) : soft(P[d], L.headB, 0.3);
      P[d + 2] = soft(P[d + 2], L.headZ, 0.2);
    }

    if (on && A.pelvis) {
      // la pelvis cae hacia la pierna libre y la columna lo compensa
      const f = cl((P[O_.fL + 1] - P[O_.fR + 1]) / 0.14, -1, 1) * up1 * A.pelvis;
      P[H + 2] -= f * 0.065;
      P[S + 2] += f * 0.05;
    }
  }

  const H = r.B.hips;
  const W0 = WP.hips;
  H.position.copy(r.J.hips).add(gv(O_.hip, t[13]));
  fk(r, 'hips', ge(O_.hipR, q1));
  fk(r, 'spine', ge(O_.spR, q1));
  fk(r, 'chest', ge(O_.chR, q1));

  // ---- pies: suela, puntera
  for (let i = 0; i < 2; i++) {
    const s = SIDES[i];
    const a = O_['a' + s];
    const F = h[i];
    gv(O_['f' + s], F);
    const k = r.J[SB[s].ft].y;
    const pi = P[a];
    const yw = P[a + 1];
    let y = F.y + k;

    if (on && A.foot && up1 > 0) {
      const c = A.foot * up1;
      const need = soleY(pi, k);

      if (need > y) {
        y += (need - y) * c;
      }

      if (pi > 0) {
        const g = c * ss(0.1, 0.0, F.y);
        const f = (FT.toe * (1 - cos(pi)) + k * sin(pi)) * g;
        F.x += sin(yw) * f;
        F.z += cos(yw) * f;
      }
    }

    F.y = y;
  }

  if (up1 > 0) {
    // ---- apoyo: el centro de masa busca el poligono de apoyo y la pelvis baja si una pierna plantada no llega
    const wr = ss(0.16, 0.02, P[O_.fR + 1]);
    const wl = ss(0.16, 0.02, P[O_.fL + 1]);
    const ws = wr + wl;
    let dx = 0;
    let dz = 0;
    let dy = 0;

    if (ws > 0.01 && A.com) {
      const cx = W0.x * 0.55 + WP.chest.x * 0.45;
      const cz = W0.z * 0.55 + WP.chest.z * 0.45;
      const k = wl / ws;
      const sx = h[0].x + (h[1].x - h[0].x) * k;
      const sz = h[0].z + 0.03 + (h[1].z - h[0].z) * k;
      const hx = 0.09 + abs(h[1].x - h[0].x) * 0.5 * min(1, 2 * min(wr, wl));
      const hz = 0.15 + abs(h[1].z - h[0].z) * 0.5 * min(1, 2 * min(wr, wl));
      const ex = cx - sx;
      const ez = cz - sz;
      const g = A.com * up1 * min(1, ws);
      dx = -soft(sign(ex) * max(0, abs(ex) - hx), 0.12, 0.1) * g;
      dz = -soft(sign(ez) * max(0, abs(ez) - hz), 0.14, 0.1) * g;
    }

    if (A.foot) {
      for (let i = 0; i < 2; i++) {
        const s = SIDES[i];
        const b = SB[s];
        fk(r, b.ul);
        const hj = WP[b.ul];
        const l = r.L['le' + s];
        const R = (l[0] + l[1]) * 0.985;
        const ax = h[i].x - hj.x - dx;
        const az = h[i].z - hj.z - dz;
        const q = R * R - ax * ax - az * az;
        const top = h[i].y + (q > 0 ? sqrt(q) : 0);
        const dd = (hj.y - top) * (i ? wl : wr);

        if (dd > dy) {
          dy = dd;
        }
      }
    }

    dy = soft(dy, 0.12, 0.08) * up1 * A.foot;

    if (dx || dy || dz) {
      H.position.x += dx;
      H.position.y -= dy;
      H.position.z += dz;
      fk(r, 'hips');
      fk(r, 'spine');
      fk(r, 'chest');
    }
  }

  // ---- mirada
  if (on && st.lw > 0.001) {
    const k = st.lw * A.look;
    const d = O_.hdR;
    P[d] += (st.lp - P[d]) * k;
    P[d + 1] += (st.ly - P[d + 1]) * k;
    P[d + 2] *= 1 - k * 0.6;
  }

  ge(O_.hdR, q2);
  q1.identity().slerp(q2, 0.4);
  fk(r, 'neck', q1);
  q1.identity().slerp(q2, 0.6);
  fk(r, 'head', q1);
  const ci = q5.copy(WQ.chest).invert();

  for (let i = 0; i < 2; i++) {
    const s = SIDES[i];
    const b = SB[s];
    const g = b.g;
    const hand = gv(O_['h' + s], h[2]);
    const pole = gv(O_['e' + s], h[3]);
    const l = r.L['ar' + s];
    const LL = l[0] + l[1];
    // la mano viaja, no se teletransporta: velocidad maxima humana respecto al pecho (los tajos rapidos quedan en ~HANDV m/s)
    const av = i ? st.aL : st.aR;
    const off =
      i && on && r.twoOK
        ? h[12].set(P[O_.hL] - P[O_.hR], P[O_.hL + 1] - P[O_.hR + 1], P[O_.hL + 2] - P[O_.hR + 2])
        : null;

    if (on) {
      const c = h[7].copy(hand).sub(WP.chest).applyQuaternion(ci);
      const m = HANDV * st.dt;

      if (!av.hp) {
        av.hp = V();
      }

      if (st.dt > 0 && av.hon) {
        const d = h[8].copy(c).sub(av.hp);
        const l = d.length();

        if (l > m * 0.35) {
          c.copy(av.hp).addScaledVector(d, (m * Math.tanh(l / m)) / l);
        }
      }

      av.hp.copy(c);
      av.hon = 1;
      hand.copy(c).applyQuaternion(WQ.chest).add(WP.chest);
    } else {
      av.hon = 0;
    }

    q1.identity();
    fk(r, b.sh, q1);
    fk(r, b.ua);

    if (on) {
      const S = WP[b.ua];
      // ritmo escapulo-humeral: a partir de ~35 grados de elevacion la clavicula aporta 1/3; se adelanta al alcanzar y cede atras al armar el golpe
      mid(S, hand, h[4].copy(pole), l[0], l[1], 0, h[5], h[6]);
      const d = h[7].copy(h[5]).sub(S).applyQuaternion(ci).divideScalar(l[0]);
      const el = acos(cl(-d.y, -1, 1));
      const D = h[8].copy(hand).sub(S).length() / LL;
      const ov = ss(0.86, 1.12, D);
      const n = h[9]
        .copy(hand)
        .sub(S)
        .applyQuaternion(ci)
        .divideScalar(LL * max(D, 0.01));
      const ra =
        (cl((el - 0.6) * 0.31, 0, 0.58) +
          ov * max(0, n.y) * 0.2 -
          ov * max(0, -n.y) * 0.08 +
          st.brS * 0.02) *
        A.clav;
      const pr = cl(d.z * 0.24 + ov * n.z * 0.3 - max(0, -n.x * g) * -0.12, -0.32, 0.46) * A.clav;
      fk(r, b.sh, q1.setFromEuler(e.set(-ra * 0.25, -g * pr, g * ra)));
      fk(r, b.ua);
    } else {
      const dy = hand.y - WP[b.ua].y;
      const dz = hand.z - WP[b.ua].z;
      fk(
        r,
        b.sh,
        q1.setFromEuler(e.set(0, -g * cl(dz * 0.45, -0.3, 0.4), g * cl(dy * 0.6, -0.1, 0.5))),
      );
      fk(r, b.ua);
    }

    const S = WP[b.ua];
    // a dos manos: si las dos manos comparten arma, la izquierda cierra el puno sobre el mango de verdad (no solo la muneca cerca)
    let tw2 = 0;

    if (off) {
      const d = O_.dR;
      const l = O_.dL;
      const n1 = hypot(P[d], P[d + 1], P[d + 2]);
      const n2 = hypot(P[l], P[l + 1], P[l + 2]);
      const sp = n1 > 0.1 ? (off.x * P[d] + off.y * P[d + 1] + off.z * P[d + 2]) / n1 : 0;
      const q = sqrt(max(0, off.lengthSq() - sp * sp));

      if (n1 > 0.1 && n2 > 0.1) {
        tw2 =
          ss(0.2, 0.1, q) *
          ss(0.55, 0.42, abs(sp)) *
          ss(0.9, 0.97, (P[d] * P[l] + P[d + 1] * P[l + 1] + P[d + 2] * P[l + 2]) / (n1 * n2));

        if (tw2 > 0 && st.aL.q) {
          const W = t[8].copy(r.weaponR.position).applyQuaternion(WQ.haR).add(WP.haR);
          const z = t[9].set(0, 0, 1).applyQuaternion(r.weaponR.quaternion).applyQuaternion(WQ.haR);
          W.addScaledVector(z, sp).sub(h[7].copy(r.weaponL.position).applyQuaternion(st.aL.q));
          hand.lerp(W, tw2);
          P[l] += (z.x * n2 - P[l]) * tw2;
          P[l + 1] += (z.y * n2 - P[l + 1]) * tw2;
          P[l + 2] += (z.z * n2 - P[l + 2]) * tw2;
        }
      }

      r.two = tw2;
    }

    if (on && r.ext && ((r.ext[s] > 0.001 && !tw2) || av.ev)) {
      // golpe: la mano viaja con el tronco que se lanza y el brazo se extiende (los arcos estan escritos para un tronco erguido)
      const D = h[7].set(0, 0, 0);

      if (r.ext[s] > 0.001 && !tw2) {
        D.copy(WP.chest).sub(r.J.chest);
        D.y = 0;
        D.z = max(D.z, 0) + 0.12;
        D.normalize();
        const q = h[8].copy(hand).sub(S);
        const B = q.dot(D);
        const R2 = LL * 0.84;
        const C = q.lengthSq() - R2 * R2;
        D.multiplyScalar(C < 0 ? min((-B + sqrt(B * B - C)) * r.ext[s], 0.55) : 0);
      }

      const E = av.ev || (av.ev = V());

      if (st.dt > 0) {
        const d = h[8].copy(D).sub(E);
        const l = d.length();
        const m = 6.5 * st.dt;
        E.addScaledVector(d, l > m ? m / l : 1);
      } else {
        E.copy(D);
      }

      hand.add(E);
    }

    let a0 = 0;
    const ar = i ? st.aL : st.aR;

    if (on && A.elbow) {
      // el codo parte de su plano natural (sin saltos: gira a velocidad limitada) y el solucionador lo aparta hacia el del clip o hacia lo que pida la muneca
      const u = h[4].copy(hand).sub(S).applyQuaternion(ci).divideScalar(LL);
      const nn = elbowPole(u.x * g, u.y, u.z, h[5]);
      nn.x *= g;
      nn.applyQuaternion(WQ.chest);
      const n = h[6].copy(hand).sub(S);

      if (n.lengthSq() > 1e-5) {
        n.normalize();
        nn.addScaledVector(n, -nn.dot(n));
        pole.addScaledVector(n, -pole.dot(n));

        if (pole.lengthSq() > 1e-5) {
          pole.normalize();
        }

        const ln = nn.length();
        nn.addScaledVector(pole, 1 - ss(0.08, 0.35, ln));

        if (nn.lengthSq() < 1e-6) {
          nn.copy(pole);
        }

        nn.normalize();

        if (st.dt >= 0 && ar.on) {
          const pv = h[10].copy(ar.n).applyQuaternion(WQ.chest);
          pv.addScaledVector(n, -pv.dot(n));

          if (pv.lengthSq() > 0.01) {
            pv.normalize();
            const d = atan2(h[7].crossVectors(pv, nn).dot(n), pv.dot(nn));
            const m = 16 * st.dt;

            if (abs(d) > m) {
              nn.copy(pv).applyAxisAngle(n, sign(d) * m);
            }
          }
        }

        ar.n.copy(nn).applyQuaternion(ci);

        if (pole.lengthSq() > 1e-5) {
          let a = atan2(h[7].crossVectors(nn, pole).dot(n), nn.dot(pole));

          if (abs(a) > 2.3 && st.dt >= 0 && a * ar.a < 0) {
            a -= sign(a) * 2 * PI;
          }

          a0 = soft(a, 1.35, 0.5);
          ar.a = a0;

          if (A.elbow < 1) {
            a0 += (a - a0) * (1 - A.elbow);
          }
        }

        if (A.wrist) {
          pole.copy(nn);
        } else {
          pole.copy(nn).applyAxisAngle(n, a0);
        }
      }
    }

    if (on) {
      clearTorso(S, hand, pole, l, ci, tw2);
    }

    limb(r, b.ua, b.la, b.ha, hand, pole, l, back, on ? 0.02 : 0);
    const dv = gv(O_['d' + s], h[8]);
    const sock = s === 'R' ? r.weaponR : r.weaponL;
    const fa = h[9].copy(r.J[b.ha]).sub(r.J[b.la]).normalize();
    const ux = h[11].set(-g * fa.y, g * fa.x, 0).normalize();
    let has = dv.lengthSq() > 1e-4;
    let shd = 0;

    if (!on || !A.wrist) {
      // solo IK: la mano obedece al arma
      fk(r, b.ha, q1.identity());

      if (has) {
        dv.normalize();
        const cur = h[10].copy(fa).applyQuaternion(WQ[b.la]);
        basis(fwd, fa, qh[2]).invert();
        setW(r, b.ha, basis(dv, cur, qh[3]).multiply(qh[2]));
      }

      sock.quaternion.identity();
    } else {
      const F = qh[4].copy(WQ[b.la]);
      const Fi = qh[5].copy(F).invert();
      const al = r.grip[s] + (r.grip.R - r.grip[s]) * tw2;
      const hp = r.hand?.[s];

      if (!has && i) {
        gv(O_.sN, t[8]);

        if (t[8].lengthSq() > 1e-4) {
          dv.crossVectors(t[9].copy(fa).applyQuaternion(F), t[8].normalize());

          if (dv.lengthSq() > 0.05) {
            has = true;
            shd = 1;
          }
        }
      } // asa del escudo: el puno se cierra en su plano

      wristLimits(i ? max(r.grip.sL, 0.3 * tw2) : r.grip.sR);
      w0[0] = has ? 0 : -0.35;
      w0[1] = hp ? hp.c[17] : 0.05;
      w0[2] = has ? 0 : 0.08;
      w0[3] = 0;
      w0[4] = a0 * 0.9;
      wlo[4] = min(-1.5, a0 - 0.01);
      whi[4] = max(1.5, a0 + 0.01);

      if (shd) {
        wlo[4] = a0 - 0.3;
        whi[4] = a0 + 0.3;
      } else if (!A.elbow) {
        wlo[4] = -0.01;
        whi[4] = 0.01;
      }

      const cold = st.dt < 0 || !ar.on;
      ar.on = 1;

      if (cold) {
        wx.set(w0);
      } else {
        wx.set(ar.x);
      }

      if (r.hint) {
        const H = r.hint[s];

        if (H && H[2] > 0.01) {
          const k = H[2];
          w0[0] += (H[0] - w0[0]) * k;
          w0[4] += (H[1] - w0[4]) * k;
          wL[0] += 0.1 * k;
          wL[4] += 0.1 * k;

          if (k > 0.35) {
            wx[0] = w0[0];
            wx[4] = w0[4];
          }
        }
      } // camino planificado (tools/wrist_bake.mjs)

      if (ar.rec) {
        ar.rec.a0 = a0;
        ar.rec.lo = wlo[4];
        ar.rec.hi = whi[4];
        ar.rec.al = al;
        ar.rec.has = has && !shd;
      }

      wx[4] = cl(wx[4], wlo[4], whi[4]);
      const cy = r.carry ? r.carry[s] : 0;

      if (cy <= 0.001) {
        ar.cw = 0;
      }

      if (has && !shd && cy > 0.001) {
        const cr = r.carryX[s];
        wy[0] = cr[0];
        wy[1] = 0.04;
        wy[2] = cr[1];
        wy[3] = cr[2];
        const o = wristDir(wy, al, WD);
        /* desde el plano natural del codo */ dv.normalize();
        t[8].copy(fa).multiplyScalar(o[0]).addScaledVector(ux, o[1]);
        t[8].z += o[2];
        t[8].applyQuaternion(F);

        {
          const I = ar.cd || (ar.cd = V());

          if (st.dt > 0 && ar.cw) {
            I.lerp(t[8], 1 - Math.exp(-st.dt * 4)).normalize();
            t[8].lerp(I, 0.55).normalize();
          } else {
            I.copy(t[8]);
          }

          ar.cw = 1;
        }

        const dt_ = dv.dot(t[8]);

        if (dt_ < -0.6) {
          dv.addScaledVector(up, 0.35);
        }

        dv.lerp(t[8], cy);

        if (dv.lengthSq() < 1e-4) {
          dv.copy(t[8]);
        }

        w0[0] += (cr[0] - w0[0]) * cy;
        wL[0] += 0.05 * cy;
        wL[4] += 0.4 * cy;
      }

      if (has) {
        dv.normalize();
        const T = t[8].copy(dv).applyQuaternion(Fi);
        const n = t[9].copy(hand).sub(S);

        if (n.lengthSq() < 1e-6) {
          n.set(0, -1, 0);
        }

        n.normalize().applyQuaternion(Fi);
        WT[0] = T.dot(fa);
        WT[1] = T.dot(ux);
        WT[2] = T.z;
        WN3[0] = n.dot(fa);
        WN3[1] = n.dot(ux);
        WN3[2] = n.z;

        if (ar.rec) {
          ar.rec.T = WT.slice();
          ar.rec.N = WN3.slice();
        }

        wristIter(g, al, cold ? 14 : r.hint ? 6 : 4);
      } else {
        wx.set(w0);

        if (wx[4] < wlo[4]) {
          wx[4] = wlo[4];
        }

        if (wx[4] > whi[4]) {
          wx[4] = whi[4];
        }
      }

      if (!cold) {
        for (let q = 0; q < 5; q++) {
          const m = (q === 3 && r.grip.sR > 0.5 ? 45 : WRIST.rate[q]) * st.dt;
          const d = cl(wx[q] - ar.x[q], -m, m);
          wx[q] = ar.x[q] + d;
        }
      }

      ar.x.set(wx);

      if (abs(wx[4]) > 1e-3) {
        const n = t[9].copy(hand).sub(S).normalize();
        pole.applyAxisAngle(n, wx[4]);
        limb(r, b.ua, b.la, b.ha, hand, pole, l, back, 0.02);
        F.copy(WQ[b.la]);
      }

      const HQ = F.clone ? qh[0].copy(F).multiply(handQuat(wx, g, fa, ux, qh[1])) : 0;
      setW(r, b.la, qh[2].copy(F).multiply(q4.setFromAxisAngle(fa, -g * wx[0] * 0.4)));
      fk(r, b.ha, q1.identity());
      setW(r, b.ha, HQ);

      if (i) {
        (ar.q || (ar.q = Q())).copy(HQ);
      }

      sock.quaternion.setFromAxisAngle(ux, g * (al + wx[3]));

      if (has) {
        ar.err = acos(
          cl(t[8].set(0, 0, 1).applyQuaternion(sock.quaternion).applyQuaternion(HQ).dot(dv), -1, 1),
        );
      } else {
        ar.err = 0;
      }
    }

    // ---- pierna
    const F = h[i];
    const a = O_['a' + s];
    const kp = gv(O_['k' + s], h[3]);
    const ll = r.L['le' + s];
    let pi = P[a];
    const yw = P[a + 1];

    if (on && A.knee && up1 > 0) {
      const m = hypot(kp.x, kp.z);

      if (m > 1e-3) {
        const w = wrap(atan2(kp.x, kp.z) - yw);
        const n = yw + soft(w, 0.55, 0.3);
        const gk = A.knee * up1 * ss(1.35, 0.9, abs(pi));
        kp.x += (sin(n) * m - kp.x) * gk;
        kp.z += (cos(n) * m - kp.z) * gk;
      }
    }

    if (on && A.knee) {
      // bisagra: la rodilla se dobla en el plano sagital del muslo tambien con la pierna recogida atras u horizontal
      fk(r, b.ul);
      const m = hypot(kp.x, kp.z);
      const l1 = hypot(m, kp.y) || 1;
      const kk = ss(0.75, 0.45, abs(kp.y) / l1) * A.knee;
      const n = h[5].copy(F).sub(WP[b.ul]).normalize();
      const fx = kp.x / (m || 1);
      const fz = kp.z / (m || 1);
      kp.divideScalar(l1);
      kp.lerp(h[6].set(fz, 0, -fx).cross(n).negate(), kk);
    }

    h[4].copy(kp);
    limb(r, b.ul, b.ll, b.ft, F, kp, ll, fwd, 0);

    if (on && A.foot) {
      // tobillo: si la tibia se inclina mas de lo que cede, se despega el talon; en el aire no se estira de mas
      const sh = h[5].copy(WP[b.ll]);
      fk(r, b.ft, q1.identity());
      sh.sub(WP[b.ft]).normalize();
      const cp = cos(pi);
      const an = acos(cl(sin(yw) * cp * sh.x - sin(pi) * sh.y + cos(yw) * cp * sh.z, -1, 1));
      const ds = PI / 2 - an;
      let x = ds - LIMITS.dorsi * 0.8;

      if (x > 0) {
        x = min(x, 0.9) * A.foot * up1;
        const k = r.J[b.ft].y;
        const y0 = soleY(pi, k);
        const np = pi + x * 0.9;

        if (F.y < soleY(np, k) + 0.02 && pi > -0.1) {
          const g = ss(0.12, 0.02, F.y - y0);
          const f = (FT.toe * (cos(max(0, pi)) - cos(np)) + k * (sin(np) - sin(max(0, pi)))) * g;
          F.x += sin(yw) * f;
          F.z += cos(yw) * f;
          F.y += (max(F.y, soleY(np, k)) - F.y) * up1;
          pi = np;
          limb(r, b.ul, b.ll, b.ft, F, h[4], ll, fwd, 0);
        }
      } else if (-ds > LIMITS.plantar) {
        pi -= (-ds - LIMITS.plantar) * 0.8 * A.foot;
      }
    }

    e.set(pi, yw, 0, 'YXZ');
    setW(r, b.ft, q2.setFromEuler(e));
    e.order = 'XYZ';
  }

  const n = gv(O_.sN, h[2]);

  if (n.lengthSq() > 1e-4) {
    n.normalize();
    const x = h[3].crossVectors(up, n);

    if (x.lengthSq() < 1e-4) {
      x.set(1, 0, 0);
    }

    x.normalize();
    const y = h[4].crossVectors(n, x);
    r.shield.quaternion.copy(
      q3
        .copy(WQ.laL)
        .invert()
        .multiply(q2.setFromRotationMatrix(m4.makeBasis(x, y, n))),
    );
  }
}

export function applyPose(r, p) {
  applyPoseRaw(r, p, r.anat);
  r.toe[0] = P[O_.aR];
  r.toe[1] = P[O_.aL];
  r.st.dt = -1;
  twistForearm(r);
}

// ---- PARTE DINAMICA (la llama Animator): inercia, respiracion, mirada y pies bloqueados. Modifica p.
// canales con muelle: [canal, componentes, cantidad]
const SPR = [
  ['chR', 3, 0.2],
  ['hL', 3, 0.1],
  ['hR', 3, 0.05],
  ['eR', 3, 0.35],
  ['eL', 3, 0.35],
];
const WN = 17;
const ZT = 0.55;

export function anatDynamics(r, p, dt) {
  const A = r.anat;
  const st = r.st;

  if (!A.on) {
    return;
  }

  const root = r.root;
  const S = r.scale;
  const ry = root.rotation.y;
  const cy = cos(ry);
  const sy = sin(ry);
  const rx = root.position.x;
  const rz = root.position.z;
  const jump = hypot(rx - st.rx, rz - st.rz) > 1.2 || !st.init || dt > 0.12;
  const sub = dt > 1e-5;

  if (jump) {
    st.init = 1;
    st.vx = st.vz = st.fx = st.fz = 0;
  } else if (sub) {
    const k = 1 - exp(-dt * 30);
    const k2 = 1 - exp(-dt * 7);
    st.vx += ((rx - st.rx) / dt - st.vx) * k;
    st.vz += ((rz - st.rz) / dt - st.vz) * k;
    st.fx += (st.vx - st.fx) * k2;
    st.fz += (st.vz - st.fz) * k2;
  }

  st.dt = jump ? -1 : dt;

  // respiracion
  if (A.breath) {
    st.br += dt * (1.7 + 2.8 * r.exert);
    const b = sin(st.br) + 0.25 * sin(2 * st.br + 0.6);
    st.brS = b * (0.5 + 0.9 * r.exert) * A.breath;
    p[O_.chR] -= st.brS * 0.014;
    p[O_.hdR] += st.brS * 0.009;
    p[O_.hR + 1] += st.brS * 0.004;
    p[O_.hL + 1] += st.brS * 0.004;
  } else {
    st.brS = 0;
  }

  // muelles: el valor sigue al objetivo con retraso y rebote; se mezcla una parte
  {
    const s = st.s;
    const v = st.v;
    const ns = dt > 0.018 ? 2 : 1;
    const hh = min(dt, 0.05) / ns;
    let j = 0;

    // cabeza: conserva su orientacion cuando gira el tronco (inercia y reflejo de la mirada)
    for (let a = 0; a < 2; a++, j++) {
      const x = p[O_.hipR + a] + p[O_.spR + a] + p[O_.chR + a];

      if (jump) {
        s[j] = x;
        v[j] = 0;
      } else if (sub) {
        for (let i = 0; i < ns; i++) {
          v[j] += ((x - s[j]) * WN * WN * 1.3 - 2 * 0.75 * WN * 1.14 * v[j]) * hh;
          s[j] += v[j] * hh;
        }
      }

      p[O_.hdR + a] += cl((s[j] - x) * 0.45, -0.4, 0.4) * A.spring;
    }

    for (let c = 0; c < SPR.length; c++) {
      const o = O_[SPR[c][0]];
      const m = SPR[c][2] * A.spring;

      for (let a = 0; a < 3; a++, j++) {
        const x = p[o + a];

        if (jump) {
          s[j] = x;
          v[j] = 0;
        } else if (sub) {
          for (let i = 0; i < ns; i++) {
            v[j] += ((x - s[j]) * WN * WN - 2 * ZT * WN * v[j]) * hh;
            s[j] += v[j] * hh;
          }
        }

        p[o + a] = x + (s[j] - x) * m;
      }
    }

    if (A.spring) {
      // el tronco se rezaga al acelerar o frenar
      const ax = cl(st.vx - st.fx, -6, 6);
      const az = cl(st.vz - st.fz, -6, 6);
      const lx = (ax * cy - az * sy) * 0.014 * A.spring;
      const lz = (ax * sy + az * cy) * 0.014 * A.spring;
      p[O_.chR] -= lz;
      p[O_.spR] -= lz * 0.5;
      p[O_.chR + 2] += lx;
      p[O_.spR + 2] += lx * 0.5;
      p[O_.hdR] += lz;
      p[O_.hdR + 2] -= lx;
    }
  }

  // mirada
  if (r.lookAt && A.look) {
    const dx = r.lookAt.x - rx;
    const dz = r.lookAt.z - rz;
    const mx = dx * cy - dz * sy;
    const mz = dx * sy + dz * cy;
    const d = hypot(dx, dz);
    const ty = p[O_.hipR + 1] + p[O_.spR + 1] + p[O_.chR + 1];
    const tp = p[O_.hipR] + p[O_.spR] + p[O_.chR];
    const yw = wrap(atan2(mx, mz) - ty);
    const hy = root.position.y + 1.68 * S;
    const ok = abs(yw) < 2.1 && d > 0.3 && abs(p[O_.hipR]) < 0.9;
    const k = 1 - exp(-dt * 9);
    st.lw += ((ok ? 0.85 : 0) - st.lw) * k;

    if (ok) {
      const pt = cl(atan2(hy - r.lookAt.y, d) - tp, -0.9, 0.7);

      if (jump || st.lw < 0.02) {
        st.ly = yw;
        st.lp = pt;
      }

      st.ly += (cl(yw, -1.25, 1.25) - st.ly) * k;
      st.lp += (pt - st.lp) * k;
    }
  } else if (st.lw > 0) {
    st.lw *= exp(-dt * 9);
  }

  // pies
  if (A.lock && !r.stepping) {
    let hx = 0;
    let hz = 0;

    for (let i = 0; i < 2; i++) {
      const s = SIDES[i];
      const f = st[s];
      const o = O_['f' + s];
      const a = O_['a' + s];
      const k = r.J[SB[s].ft].y;
      const x = p[o];
      const y = p[o + 1];
      const z = p[o + 2];
      const wx = rx + (cy * x + sy * z) * S;
      const wz = rz + (cy * z - sy * x) * S;
      const wr = ry + p[a + 1];

      if (jump || hypot(wx - f.px, wz - f.pz) > 1.5) {
        f.lk = f.cool = 0;
        f.ox = f.oz = f.or = f.li = 0;
      } else if (sub) {
        const ws = hypot(wx - f.px, wz - f.pz) / dt;
        const ms = (hypot(x - f.mx, z - f.mz) * S) / dt;
        const con = y + k - soleY(p[a], k) < 0.03;
        // paso automatico: un pie que cambia de sitio a ras de suelo se levanta en arco
        const li = con ? cl((min(ws, ms) - 0.45) * 0.034, 0, 0.075) : 0;
        f.li += (li - f.li) * (1 - exp(-dt * (li > f.li ? 70 : 16)));

        if (f.lk) {
          f.ox = f.lx - wx;
          f.oz = f.lz - wz;
          f.or = wrap(f.lr - wr);
          const d = hypot(f.ox, f.oz);

          if (!con || d > 0.24 * S || abs(f.or) > 0.65 || ws > 4.5) {
            f.lk = 0;
            f.cool = con && ws < 4.5 ? 1 : 0;
          }
        } else {
          const q = exp(-dt * (ws > 4.5 ? 30 : 15));
          f.ox *= q;
          f.oz *= q;
          f.or *= q;

          if (f.cool && hypot(f.ox, f.oz) < 0.025 * S && abs(f.or) < 0.06) {
            f.cool = 0;
          }

          if (con && !f.cool && ws < 2 && f.li < 0.045) {
            f.lk = 1;
            f.lx = wx + f.ox;
            f.lz = wz + f.oz;
            f.lr = wr + f.or;
          }
        }
      }

      f.px = wx;
      f.pz = wz;
      f.mx = x;
      f.mz = z;
      const ox = ((cy * f.ox - sy * f.oz) / S) * A.lock;
      const oz = ((sy * f.ox + cy * f.oz) / S) * A.lock;
      p[o] += ox;
      p[o + 2] += oz;
      p[a + 1] += f.or * A.lock;
      p[o + 1] +=
        (f.li + (f.cool ? min(0.06, hypot(ox, oz) * 0.45 + abs(f.or) * 0.09) : 0)) * A.lock;
      hx += ox;
      hz += oz;
    }

    p[O_.hip] += hx * 0.2;
    p[O_.hip + 2] += hz * 0.2;
  }

  st.rx = rx;
  st.rz = rz;
  st.ry = ry;
}

// ---- CLIPS: {dur,loop,mask:'full'|'upper',keys:[{t,ease?,...canales}],events:[{t,name}]}. t en segundos. Canales omitidos: heredan de la clave anterior (la 1a, de base).
export const EASE = {
  lin: (x) => x,
  in: (x) => x * x * x,
  out: (x) => 1 - (1 - x) ** 3,
  io: (x) => x * x * (3 - 2 * x),
  snap: (x) => 1 - (1 - x) ** 5,
  back: (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2,
};

export function compileClip(c, base = NEUTRAL) {
  if (c.dense) {
    return c;
  }

  let prev = base;
  const K = c.keys.map((k) => {
    const v = toVec(k, prev);
    prev = v;
    return { t: k.t, v, e: EASE[k.ease || 'io'] };
  });
  return { ...c, K };
}

export function sampleClip(c, t, out) {
  if (c.dense) {
    const D = c.dense;
    const x = cl(t / c.dur, 0, 1) * (c.nf - 1);
    const i = min(c.nf - 2, Math.floor(x));
    const u = x - i;
    const a = i * N;

    for (let j = 0; j < N; j++) {
      out[j] = D[a + j] + (D[a + N + j] - D[a + j]) * u;
    }

    return out;
  }

  const K = c.K;
  const n = K.length;

  if (t <= K[0].t) {
    out.set(K[0].v);
    return out;
  }

  if (t >= K[n - 1].t) {
    out.set(K[n - 1].v);
    return out;
  }

  let i = 0;

  while (t > K[i + 1].t) {
    i++;
  }

  const a = K[i];
  const b = K[i + 1];
  const u = b.e((t - a.t) / (b.t - a.t));
  const p0 = K[Math.max(0, i - 1)].v;
  const p3 = K[Math.min(n - 1, i + 2)].v;
  const u2 = u * u;
  const u3 = u2 * u;

  // Catmull-Rom suave (tension .5) => arcos en manos y arma
  for (let j = 0; j < N; j++) {
    const A = a.v[j];
    const C = b.v[j];
    const m0 = (C - p0[j]) * 0.35;
    const m1 = (p3[j] - A) * 0.35;
    out[j] =
      (2 * u3 - 3 * u2 + 1) * A + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * C + (u3 - u2) * m1;
  }

  return out;
}

const upSet = new Uint8Array(N);

for (const k of UPPER) {
  for (let i = 0; i < CH[k]; i++) {
    upSet[OFF[k] + i] = 1;
  }
}

const FEET = [];

for (const k of ['fR', 'aR', 'fL', 'aL']) {
  for (let i = 0; i < CH[k]; i++) {
    FEET.push(OFF[k] + i);
  }
}

const TURNS = [];

for (const k of ['hipR', 'spR', 'chR', 'hdR']) {
  for (let i = 0; i < 3; i++) {
    TURNS.push(OFF[k] + i);
  }
}

TURNS.push(OFF.aR + 1, OFF.aL + 1);

export class Animator {
  // base(out,dt): funcion que escribe la locomocion en out. clips: {nombre:clip}
  constructor(rig, clips, base) {
    this.rig = rig;
    this.base = base;
    this.clips = {};

    for (const k in clips) {
      this.clips[k] = compileClip(clips[k]);
    }

    this.cur = null;
    this.w = 0;
    this.fadeOut = 0;
    this.A = new Float32Array(N);
    this.S = new Float32Array(N);
    this.O = Float32Array.from(NEUTRAL);
    this.F = Float32Array.from(NEUTRAL);
    this.fT = 1;
    this.fD = 1;
    this.onEvent = null;
    this.additive = null;
    this.W = new Float32Array(N);
    // inercia: velocidad que llevaba el cuerpo y lo que falta por absorber
    this.P = Float32Array.from(NEUTRAL);
    this.V = new Float32Array(N);
    this.D = new Float32Array(N);
    this.U = new Float32Array(N);
    this.fresh = false;
  }
  /** la próxima pose se alcanza sin tirones: se conserva el impulso con el que se venía */
  carry(fade) {
    this.F.set(this.O);
    this.fT = 0;
    this.fD = Math.max(fade, 1e-3);
    this.fresh = true;
  }
  play(name, { fade = 0.08, speed = 1, out = 0.18, hold = false } = {}) {
    const c = this.clips[name];

    if (!c) {
      throw Error('clip ' + name);
    }

    const feet = this.stepper;

    if (feet) {
      if (c.steps) {
        feet.begin(c, this.O);
      } else {
        feet.end();
      }
    }

    this.carry(c.fade ?? fade);
    this.cur = c;
    this.name = name;
    this.t = 0;
    this.speed = speed;
    this.out = out;
    this.hold = hold;
    this.done = false;
    return (c.free ?? c.dur) / speed;
  }
  stop(fade = 0.18) {
    if (!this.cur) {
      return;
    }

    this.stepper?.end();
    this.carry(fade);
    this.cur = null;
    this.name = null;
  }
  get playing() {
    return this.cur ? this.name : null;
  }
  update(dt) {
    const { A, S, O } = this;
    const waiting = this.fresh;
    this.base(A, dt);

    if (this.cur) {
      const c = this.cur;
      const pt = this.t;
      this.t += dt * this.speed;

      if (c.events) {
        for (const ev of c.events) {
          if (ev.t >= pt && ev.t < this.t && this.onEvent) {
            this.onEvent(ev.name, ev);
          }
        }
      }

      if (this.cur === c) {
        if (c.loop && this.t >= c.dur) {
          // `from`: la entrada se ve una vez y luego solo se repite la parte sostenida
          const from = c.from || 0;
          this.t = from + ((this.t - from) % (c.dur - from));
        }

        sampleClip(c, this.t, S);

        if (c.steps && this.stepper) {
          this.stepper.apply(c, this.t, S, dt);
        }

        if (c.blade) {
          this.edge(c, S);
        }

        if (c.mask === 'upper') {
          for (let j = 0; j < N; j++) {
            if (upSet[j]) {
              A[j] = S[j];
            }
          }
        } else {
          A.set(S);
        }

        if (!c.loop && this.t >= c.dur) {
          this.done = true;

          if (!this.hold) {
            this.stop(this.out);
          }
        }
      }
    }

    if (this.fresh && !waiting) {
      // el cambio ocurrió en este mismo cuadro: A aún es la pose vieja. Se sigue con el impulso y se mezcla desde el próximo
      for (let j = 0; j < N; j++) {
        O[j] = this.F[j] + cl(this.V[j], -6, 6) * dt;
      }

      this.F.set(O);
    } else if (this.fT < 1) {
      const { D, U, F } = this;

      if (this.fresh) {
        this.fresh = false;
        const top = 2.2 / this.fD;

        // un gesto que dio vueltas enteras acaba mirando al mismo sitio: no hay que desandarlas
        for (const j of TURNS) {
          const w = Math.round((F[j] - A[j]) / (2 * PI)) * 2 * PI;
          F[j] -= w;
          this.P[j] -= w;
        }

        for (let j = 0; j < N; j++) {
          D[j] = F[j] - A[j];
          // el impulso se limita: continúa el gesto sin pasarse de largo
          const m = abs(D[j]) * top + 0.25;
          U[j] = cl(this.V[j], -m, m);
        }
      }

      // muelle con amortiguación crítica: a los fD segundos queda menos del 2 %
      this.fT = Math.min(1, this.fT + dt / this.fD);
      const w = 6 / this.fD;
      const t = this.fT * this.fD;
      const e = Math.exp(-w * t) * (1 - ss(0.75, 1, this.fT));

      for (let j = 0; j < N; j++) {
        O[j] = A[j] + (D[j] + (U[j] + w * D[j]) * t) * e;
      }
    } else {
      O.set(A);
    }

    this.rig.stepping = !!(this.stepper?.on && this.cur?.steps);

    if (this.rig.stepping) {
      // los pies ya son continuos por si mismos: mezclarlos los haria patinar
      for (const j of FEET) {
        O[j] = A[j];
      }
    }

    if (dt > 1e-4) {
      const k = min(1, dt * 40);

      for (let j = 0; j < N; j++) {
        this.V[j] += ((O[j] - this.P[j]) / dt - this.V[j]) * k;
        this.P[j] = O[j];
      }
    }

    const W = this.W;
    W.set(O);

    if (this.additive) {
      this.additive(W, dt);
    }

    {
      const c = this.cur;
      const rv = c && c.rv;
      const E = this.rig.ext;

      if (rv || this._rx) {
        let w = 0;

        if (rv) {
          for (const h of rv) {
            const d = this.t - h;
            w = max(w, cl(1 + (d < 0 ? d + 0.02 : 0.22 - d) / 0.11, 0, 1));
          }
        }

        w = w * w * (3 - 2 * w);
        this._rx = w > 0 || !!rv;
        (E || (this.rig.ext = { R: 0, L: 0 })).R = w;
      }
    }

    /* c.rv: instantes de estocada en que el brazo se extiende del todo */ anatDynamics(
      this.rig,
      W,
      dt,
    );
    this.hint();
    applyPose(this.rig, W);
  }
  /** clip.blade={dt,R:[x,y,z,...],L}: direccion de arma horneada (tools/wrist_bake.mjs), siempre alcanzable con la muneca firme. Si la izquierda empuna la misma asta, la acompana */
  edge(c, S) {
    const w = c.blade;
    const a0 = O_.dR;
    const b0 = O_.dL;
    const h = O_.hR;
    const l = O_.hL;

    for (let q = 0; q < 2; q++) {
      const A = w[SIDES[q]];

      if (!A) {
        continue;
      }

      const o = q ? b0 : a0;
      const n = A.length / 3 - 1;
      const x = cl(this.t / w.dt, 0, n);
      const i = min(n - 1, Math.floor(x));
      const u = x - i;
      let X = A[i * 3] + (A[i * 3 + 3] - A[i * 3]) * u;
      let Y = A[i * 3 + 1] + (A[i * 3 + 4] - A[i * 3 + 1]) * u;
      let Z = A[i * 3 + 2] + (A[i * 3 + 5] - A[i * 3 + 2]) * u;
      const m = hypot(X, Y, Z) || 1;
      X /= m;
      Y /= m;
      Z /= m;

      if (!q && this.rig.twoOK) {
        const k = hypot(S[a0], S[a0 + 1], S[a0 + 2]) || 1;
        const dx = S[a0] / k;
        const dy = S[a0 + 1] / k;
        const dz = S[a0 + 2] / k;
        const lx = S[l] - S[h];
        const ly = S[l + 1] - S[h + 1];
        const lz = S[l + 2] - S[h + 2];
        const s = lx * dx + ly * dy + lz * dz;
        const e = hypot(lx - dx * s, ly - dy * s, lz - dz * s);
        const g = ss(0.12, 0.06, e) * ss(0.6, 0.45, abs(s));

        if (g > 0) {
          S[l] += (X - dx) * s * g;
          S[l + 1] += (Y - dy) * s * g;
          S[l + 2] += (Z - dz) * s * g;
          S[b0] += (X - S[b0]) * g;
          S[b0 + 1] += (Y - S[b0 + 1]) * g;
          S[b0 + 2] += (Z - S[b0 + 2]) * g;
        }
      }

      S[o] = X;
      S[o + 1] = Y;
      S[o + 2] = Z;
    }
  }
  /** clip.wrist={dt,R:[pron,giroCodo,...],L} -> preferencia de muneca y codo en este instante */
  hint() {
    const c = this.cur;
    const H = this.rig.hint;
    const w = c && c.wrist;

    if (!w) {
      if (H) {
        H.R[2] = H.L[2] = 0;
      }

      return;
    }

    const h = H || (this.rig.hint = { R: [0, 0, 0], L: [0, 0, 0] });
    const k = EASE.io(this.fT);

    for (let q = 0; q < 2; q++) {
      const a = w[SIDES[q]];
      const o = h[SIDES[q]];

      if (!a) {
        o[2] = 0;
        continue;
      }

      const n = a.length / 2 - 1;
      const x = cl(this.t / w.dt, 0, n);
      const i = min(n - 1, Math.floor(x));
      const u = x - i;
      o[0] = a[i * 2] + (a[i * 2 + 2] - a[i * 2]) * u;
      o[1] = a[i * 2 + 1] + (a[i * 2 + 3] - a[i * 2 + 1]) * u;
      o[2] = k;
    }
  }
}

// Locomocion por defecto: state={vx,vz} velocidad en espacio LOCAL del personaje (m/s, escala 1). Ajustable por personaje.
export function makeLocomotion(
  state,
  {
    idle = NEUTRAL,
    stride = 0.62,
    lift = 0.16,
    crouch = 0.06,
    bob = 0.035,
    lean = 0.05,
    arm = 0.14,
    width = 1,
  } = {},
) {
  let ph = 0;
  let w = 0;
  let tt = 0;

  return (o, dt) => {
    o.set(idle);
    tt += dt;
    const s = Math.hypot(state.vx, state.vz);
    w += (Math.min(1, s / 1.2) - w) * (1 - Math.exp(-dt * 12));
    const st = stride * Math.min(1, 0.45 + s / 7);
    ph += ((dt * s) / (st * 2)) * Math.PI * 2 * 0.9;
    const dx = s > 0.01 ? state.vx / s : 0;
    const dz = s > 0.01 ? state.vz / s : 1;
    const br = Math.sin(tt * 1.9);
    o[OFF.hip + 1] += -crouch * w + Math.abs(Math.cos(ph)) * bob * w + br * 0.006 * (1 - w);
    o[OFF.chR] += br * 0.018 * (1 - w);
    o[OFF.hR + 1] += br * 0.008;
    o[OFF.hL + 1] += br * 0.008;
    o[OFF.hipR] += dz * lean * Math.min(s, 6) * w * 0.5;
    o[OFF.hipR + 2] -= dx * lean * Math.min(s, 6) * w * 0.4;
    o[OFF.hipR + 1] += Math.sin(ph) * 0.12 * w * dz;
    o[OFF.chR + 1] -= Math.sin(ph) * 0.2 * w * dz;

    for (const [k, a, p] of [
      ['fR', 'aR', ph],
      ['fL', 'aL', ph + Math.PI],
    ]) {
      const c = Math.cos(p);
      const sn = Math.sin(p);
      const i = OFF[k];
      const rx = o[i];
      const rz = o[i + 2];
      o[i] = rx * (1 - w) + w * (rx * 0.75 * width + dx * c * st * 0.8);
      o[i + 2] = rz * (1 - w) + w * (dz * c * st * 0.8);
      o[i + 1] += Math.max(0, -sn) * lift * w * (0.6 + s * 0.12);
      o[OFF[a]] +=
        (Math.max(0, -sn) * 0.7 - Math.max(0, c) * 0.25 * Math.max(0, sn + 0.3)) *
        w *
        Math.sign(dz || 1);
      o[OFF[a] + 1] *= 1 - w;
    }

    o[OFF.hR + 2] -= Math.cos(ph) * arm * w * dz;
    o[OFF.hL + 2] += Math.cos(ph) * arm * w * dz;
  };
}

// ==== CAPTURA REAL ==== (CMU, ver tools/mocap.py). MOCAP.clips: tajos, reveses, estocadas, mazazo, lanzar, conjurar, arco, golpes, tropiezo, caida, levantarse, guardias. MOCAP.cycles: ciclos de 32 fases.
export { MOCAP };
export const MOCAP_CLIPS = Object.keys(MOCAP.clips);

const unpacked = new Map();

function unpack(c) {
  let o = unpacked.get(c);

  if (o) {
    return o;
  }

  const b = atob(c.q);
  const n = c.n;
  o = new Float32Array(n * N);

  for (let j = 0; j < N; j++) {
    const k = (c.hi[j] - c.lo[j]) / 65535;

    for (let i = 0; i < n; i++) {
      const a = (j * n + i) * 2;
      o[i * N + j] = c.lo[j] + (b.charCodeAt(a) | (b.charCodeAt(a + 1) << 8)) * k;
    }
  }

  unpacked.set(c, o);
  return o;
}

function catm(D, n, x, j, loop) {
  const i = Math.floor(x);
  const u = x - i;
  const g = (q) => D[(loop ? ((q % n) + n) % n : cl(q, 0, n - 1)) * N + j];
  const a = g(i - 1);
  const b = g(i);
  const c = g(i + 1);
  const d = g(i + 2);
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}

/** Espejo izquierda-derecha de una pose (in situ) */
export function mirrorPose(p) {
  for (const [a, b, n] of [
    ['hR', 'hL', 3],
    ['dR', 'dL', 3],
    ['eR', 'eL', 3],
    ['fR', 'fL', 3],
    ['kR', 'kL', 3],
    ['aR', 'aL', 2],
  ]) {
    for (let i = 0; i < n; i++) {
      const x = O_[a] + i;
      const y = O_[b] + i;
      const s = (n === 3 ? i === 0 : i === 1) ? -1 : 1;
      const t = p[x];
      p[x] = p[y] * s;
      p[y] = t * s;
    }
  }

  p[O_.hip] *= -1;

  for (const k of ['hipR', 'spR', 'chR', 'hdR']) {
    p[O_[k] + 1] *= -1;
    p[O_[k] + 2] *= -1;
  }

  p[O_.sN] *= -1;
  return p;
}

/** Clip de captura real listo para Animator/compileClip. opts:
 *  dur, hit, end: segundos del clip final (el tiempo real se deforma: preparacion legible y golpe rapido). speed: alternativa simple (x veces la captura).
 *  from,to: recorte en segundos de la captura. snap: rapidez extra en el impacto (2). mask:'upper' = solo tronco y brazos. mirror: zurdo.
 *  set:{canal:[..]} fija canales (sN, hL, eL, dL...). dL:true conserva la direccion de la mano izquierda (por defecto libre). twoHand:true pone la izquierda en la empunadura.
 *  gain: exagera el gesto (1). crouch: baja la cadera (m). blade: largo del arma, para que la punta no entre al suelo (.95). home: pose vector a la que vuelve al final (home, homeT s). events: extra. */
export function mocapClip(
  name,
  {
    dur,
    hit,
    end,
    speed = 1,
    from = 0,
    to,
    snap = 2,
    mask,
    mirror,
    set,
    dL,
    twoHand,
    gain = 1,
    crouch = 0,
    blade = 0.95,
    home,
    homeT = 0.15,
    events,
    loop,
  } = {},
) {
  const c = MOCAP.clips[name];

  if (!c) {
    throw Error('captura desconocida: ' + name + ' (' + MOCAP_CLIPS.join(', ') + ')');
  }

  const D = unpack(c);
  const n = c.n;
  const fps = (n - 1) / c.dur;
  to = min(to ?? c.dur, c.dur);
  loop ??= c.loop;
  const sh = c.hit != null && c.hit > from && c.hit < to ? c.hit : null;
  dur ??= (to - from) / speed;
  const h1 = sh == null ? null : (hit ?? ((sh - from) / (to - from)) * dur);
  const m = sh == null ? 0 : (snap * (to - from)) / dur;

  const her = (t, T, a, b, m0, m1) => {
    const u = t / T;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * a +
      (u3 - 2 * u2 + u) * T * m0 +
      (-2 * u3 + 3 * u2) * b +
      (u3 - u2) * T * m1
    );
  };

  const mA = sh == null ? 0 : min(m, (2.9 * (sh - from)) / h1, (2.9 * (to - sh)) / (dur - h1));
  const src = (t) =>
    sh == null
      ? from + ((to - from) * t) / dur
      : t < h1
        ? her(t, h1, from, sh, (0.35 * (sh - from)) / h1, mA)
        : her(t - h1, dur - h1, sh, to, mA, (0.25 * (to - sh)) / (dur - h1));
  const F = max(2, Math.ceil(dur * 60) + 1);
  const out = new Float32Array(F * N);
  const mean = new Float32Array(N);

  for (let j = 0; j < N; j++) {
    for (let i = 0; i < n; i++) {
      mean[j] += D[i * N + j] / n;
    }
  }

  for (let f = 0; f < F; f++) {
    const p = out.subarray(f * N, f * N + N);
    const x = src((dur * f) / (F - 1)) * fps;

    for (let j = 0; j < N; j++) {
      p[j] = catm(D, n, x, j, false);
    }

    if (gain !== 1) {
      for (const k of ['hipR', 'spR', 'chR', 'hR', 'hL']) {
        for (let i = 0; i < 3; i++) {
          const j = O_[k] + i;
          p[j] = mean[j] + (p[j] - mean[j]) * gain;
        }
      }
    }

    p[O_.hip + 1] -= crouch;

    if (mirror) {
      mirrorPose(p);
    }

    for (const k of ['dR', 'dL']) {
      const d = O_[k];
      const y = p[O_[k === 'dR' ? 'hR' : 'hL'] + 1] + p[d + 1] * blade;

      if (y < 0.05) {
        p[d + 1] += (0.05 - y) / blade;
      }
    }

    if (twoHand) {
      const a = O_.hR;
      const d = O_.dR;
      const l = O_.hL;
      const q = hypot(p[d], p[d + 1], p[d + 2]) || 1;

      for (let i = 0; i < 3; i++) {
        p[l + i] = p[a + i] - (p[d + i] / q) * 0.14;
        p[O_.dL + i] = 0;
      }
    } else if (!dL) {
      p[O_.dL] = p[O_.dL + 1] = p[O_.dL + 2] = 0;
    }

    if (set) {
      for (const k in set) {
        for (let i = 0; i < CH[k]; i++) {
          p[O_[k] + i] = set[k][i];
        }
      }
    }

    if (home) {
      const u = ss(dur - homeT, dur, (dur * f) / (F - 1));

      for (let j = 0; j < N; j++) {
        p[j] += (home[j] - p[j]) * u;
      }
    }
  }

  const ev = [];

  if (h1 != null) {
    ev.push({ t: h1, name: 'hit' });
  }

  if (!loop) {
    ev.push({
      t: end ?? (h1 != null ? h1 + (dur - h1) * 0.45 : dur * 0.85),
      name: 'end',
    });
  }

  if (events) {
    ev.push(...events);
  }

  ev.sort((a, b) => a.t - b.t);
  return {
    dur,
    loop: !!loop,
    mask: mask || 'full',
    events: ev,
    dense: out,
    nf: F,
  };
}

let NOISE = null;

/** suma a la pose lo que se mueve una persona de verdad cuando cree estar quieta (captura de guardia menos su media) */
export function idleNoise(O, t, k) {
  if (!NOISE) {
    const c = MOCAP.clips.idle_guardia;
    const D = unpack(c);
    const m = new Float32Array(N);

    for (let i = 0; i < c.n; i++) {
      for (let j = 0; j < N; j++) {
        m[j] += D[i * N + j] / c.n;
      }
    }

    const J = ['hip', 'hipR', 'spR', 'chR', 'hdR', 'hR', 'hL'].flatMap((n) =>
      [0, 1, 2].map((i) => O_[n] + i),
    );
    NOISE = { c, D, m, J };
  }

  const { c, D, m, J } = NOISE;
  const x = ((t * (c.n - 1)) / c.dur) % (c.n - 1);

  for (const j of J) {
    O[j] += (catm(D, c.n - 1, x, j, true) - m[j]) * k;
  }
}

/** Locomocion con captura real: misma firma que makeLocomotion. state={vx,vz} local (m/s, escala 1).
 *  idle: pose de guardia (objeto vector) · arms:{run:{hR,dR,hL,dL..}} colocacion de brazos corriendo (sin ella se conserva la guardia) · armSwing: balanceo · free:true = brazos 100% capturados al moverse
 *  idleClip/idleGain: vida en reposo capturada (cambio de peso) · lean, crouch, width, bounce · yaw: giro maximo de cadera hacia la marcha · onStep(vel) en cada apoyo (tambien asignable: fn.onStep=)
 *  La zancada se escala con la velocidad: el pie apoyado retrocede exactamente a la velocidad de marcha (no patina). */
/**
 * Brazos de la carrera, llevados por el pecho: acompañan al tronco por mucho que se incline.
 * arms = cuánto mandan sobre la colocación de carrera del héroe; swing = cuánto balancean; blade = hacia dónde apunta el arma
 */
function chestArms({ clip, arms = {}, swing = {}, out = 0, blade = {} }, body) {
  const { arms: A, n } = CARRERAS[clip];
  const mean = new Float32Array(12);

  for (let i = 0; i < n * 12; i++) {
    mean[i % 12] += A[i] / n;
  }

  const hips = Q();
  const low = Q();
  const chest = Q();
  const at = V();
  const p = V();
  const joint = (k) => (body ? body[k].clone() : V(...REST[k]));
  const pelvis = joint('hips');
  const J = {
    spine: joint('spine').sub(pelvis),
    chest: joint('chest').sub(joint('spine')),
    uaR: joint('uaR').sub(joint('chest')),
    uaL: joint('uaL').sub(joint('chest')),
  };
  const turn = (o, k, q) => q.setFromEuler(e.set(o[k], o[k + 1], o[k + 2], 'XYZ'));

  return (o, ph, w) => {
    turn(o, O_.hipR, hips);
    turn(o, O_.spR, low).premultiply(hips);
    turn(o, O_.chR, chest).premultiply(low);
    at.set(o[O_.hip], o[O_.hip + 1], o[O_.hip + 2]).add(pelvis);
    at.add(p.copy(J.spine).applyQuaternion(hips)).add(p.copy(J.chest).applyQuaternion(low));
    const x = (ph % 1) * n;
    const a = Math.floor(x) % n;
    const b = (a + 1) % n;
    const u = x - Math.floor(x);

    for (let q = 0; q < 2; q++) {
      const s = q ? 'L' : 'R';
      const g = q ? 1 : -1;
      const k = w * (arms[s] ?? 1);
      const sw = swing[s] ?? 1;
      const c = (i) => {
        const j = q * 6 + i;
        const v = A[a * 12 + j] + (A[b * 12 + j] - A[a * 12 + j]) * u;
        return mean[j] + (v - mean[j]) * sw;
      };
      const put = (key, amount) => {
        const i = O_[key + s];
        o[i] += (p.x - o[i]) * amount;
        o[i + 1] += (p.y - o[i + 1]) * amount;
        o[i + 2] += (p.z - o[i + 2]) * amount;
      };
      p.set(c(0) + g * out, c(1), c(2))
        .add(J['ua' + s])
        .applyQuaternion(chest)
        .add(at);
      put('h', k);
      p.set(c(3), c(4), c(5)).applyQuaternion(chest);
      put('e', k);

      if (blade[s]) {
        p.set(...blade[s]).applyQuaternion(chest);
        put('d', k);
      }
    }
  };
}

export function mocapLoco(
  state,
  {
    idle = NEUTRAL,
    arms,
    armSwing = 0.55,
    armSwingL = armSwing,
    free = false,
    idleClip = 'idle_guardia',
    idleGain = 0.55,
    lean = 1,
    crouch = 0.02,
    width = 1,
    bounce = 1,
    twist = 1,
    yaw = 0.8,
    onStep = null,
    gait = 1,
    /** carrera a fondo: { clip: 'sprint'|'sombra', tilt, arms: {R,L}, swing: {R,L}, stride } */
    sprint = null,
    /** articulaciones en reposo del cuerpo que corre */
    J = null,
  } = {},
) {
  const C = sprint ? { ...MOCAP.cycles, sprint: CARRERAS[sprint.clip] } : MOCAP.cycles;
  const PHN = C.walk.n;
  const cy = {};

  for (const k in C) {
    const D = unpack(C[k]);
    const m = new Float32Array(N);

    for (let i = 0; i < PHN; i++) {
      for (let j = 0; j < N; j++) {
        m[j] += D[i * N + j] / PHN;
      }
    } // vuelo de cada pie (0 apoyo .. 1 avanzando): da holgura sobre el suelo cuando se acelera el ciclo

    const ax = k === 'side' ? 0 : 2;
    const sg = k === 'back' ? -1 : 1;
    const sl = [new Float32Array(PHN), new Float32Array(PHN)];

    for (let f = 0; f < 2; f++) {
      const j = (f ? O_.fL : O_.fR) + ax;

      for (let i = 0; i < PHN; i++) {
        let v = 0;

        for (let q = -1; q <= 1; q++) {
          v +=
            ((D[((i + q + 1 + PHN) % PHN) * N + j] - D[((i + q - 1 + PHN) % PHN) * N + j]) *
              sg *
              PHN) /
            2 /
            3;
        }

        sl[f][i] = ss(-0.35, 0.9, v / C[k].L);
      }
    }

    cy[k] = { D, m, sl, L: C[k].L, v: C[k].L / C[k].T };
  }

  let lfR = 0;
  let lfL = 0;
  const ic = MOCAP.clips[idleClip];
  const ID = unpack(ic);
  const im = new Float32Array(N);

  for (let i = 0; i < ic.n; i++) {
    for (let j = 0; j < N; j++) {
      im[j] += ID[i * N + j] / ic.n;
    }
  }

  const G = new Float32Array(N);
  const M = new Float32Array(N);
  const X = new Float32Array(N);
  const IJ = [];

  for (const k of ['hip', 'hipR', 'spR', 'chR', 'hdR', 'hR', 'hL']) {
    for (let i = 0; i < 3; i++) {
      IJ.push(O_[k] + i);
    }
  }

  const SA = sprint && chestArms(sprint, J);
  const run = arms?.run || null;
  const RK = run ? Object.keys(run).filter((k) => k in O_) : [];
  let ph = -1;
  let w0f = 0;
  let tt = Math.random() * 20;
  let sx = 0;
  let sz = 0;
  let bw = 0;
  let bk = 0;
  let w = 0;
  let rn = 0;

  const add = (c, k, p, mir) => {
    const D = c.D;
    const x = (((p % 1) + (mir ? 0.5 : 0)) % 1) * PHN;
    const i = Math.floor(x) % PHN;
    const u = x - Math.floor(x);
    const a = i * N;
    const b = ((i + 1) % PHN) * N;
    const s0 = c.sl[mir ? 1 : 0];
    const s1 = c.sl[mir ? 0 : 1];
    const i2 = (i + 1) % PHN;
    lfR += k * (s0[i] + (s0[i2] - s0[i]) * u);
    lfL += k * (s1[i] + (s1[i2] - s1[i]) * u);

    if (!mir) {
      for (let j = 0; j < N; j++) {
        G[j] += k * (D[a + j] + (D[b + j] - D[a + j]) * u);
        M[j] += k * c.m[j];
      }
    } else {
      for (let j = 0; j < N; j++) {
        X[j] = D[a + j] + (D[b + j] - D[a + j]) * u;
      }

      mirrorPose(X);

      for (let j = 0; j < N; j++) {
        G[j] += k * X[j];
      }

      X.set(c.m);
      mirrorPose(X);

      for (let j = 0; j < N; j++) {
        M[j] += k * X[j];
      }
    }
  };

  const fn = (o, dt) => {
    tt += dt;
    const k = 1 - exp(-dt * 11);
    sx += (state.vx - sx) * k;
    sz += (state.vz - sz) * k;
    const s = hypot(sx, sz);
    const w0 = w;
    w = ss(0.05, 0.9, s);
    o.set(idle);
    const iw = (1 - w) * idleGain;

    if (iw > 0.001) {
      const x = ((tt * (ic.n - 1)) / ic.dur) % (ic.n - 1);

      for (let q = 0; q < IJ.length; q++) {
        const j = IJ[q];
        o[j] += (catm(ID, ic.n - 1, x, j, true) - im[j]) * iw;
      }
    }

    state.w = w;

    if (w < 0.002) {
      ph = -1;
      w0f = 0;
      state.sprint = 0;
      return;
    }

    if (ph < 0) {
      // arranque: entra en la fase cuyos pies se parecen a la guardia y con el pie de atras a punto de despegar (no hay tiron ni patinazo)
      const dx = sx / (s || 1);
      const dz = sz / (s || 1);
      const a = idle[O_.fR] * dx + idle[O_.fR + 2] * dz;
      const b = idle[O_.fL] * dx + idle[O_.fL + 2] * dz;
      const D = cy.walk.D;
      let m = 1e9;

      for (let i = 0; i < PHN; i++) {
        const zr = D[i * N + O_.fR + 2] * 0.8;
        const zl = D[i * N + O_.fL + 2] * 0.8;
        const yr = D[i * N + O_.fR + 1];
        const yl = D[i * N + O_.fL + 1];
        const i2 = (i + 2) % PHN;
        const back = a < b;
        const up = back ? D[i2 * N + O_.fR + 1] - yr : D[i2 * N + O_.fL + 1] - yl;
        const c =
          abs(zr - a) +
          abs(zl - b) +
          (back ? yl : yr) * 4 +
          (back ? yr : yl) * 1.5 -
          max(0, min(up, 0.03)) * 3;

        if (c < m) {
          m = c;
          ph = i / PHN;
        }
      }
    }

    w0f += (w - w0f) * (w > w0f ? 1 - exp(-dt * 26) : 1);
    const al = atan2(sx, sz);
    const aa = abs(al);

    if (bk ? aa < 1.75 : aa > 2.05) {
      bk = bk ? 0 : 1;
    }

    if (w0 < 0.05) {
      bw = bk;
    } else {
      bw += (bk - bw) * (1 - exp(-dt * 10));
    }

    const ab = wrap(al + PI);
    const dx = sx / s;
    const dz = sz / s;
    const side = abs(dx);
    const vv = s / gait;
    const j1 = ss(1.5, 2.9, vv);
    const r1 = ss(2.9, 3.9, vv);
    const sw = ss(0.55, 1, side) * (1 - ss(1.1, 2.2, s));
    const f0 = (1 - bw) * (1 - sw);
    const b0 = bw * (1 - sw);
    const wW = f0 * (1 - j1);
    const wJ = f0 * j1 * (1 - r1);
    // a fondo y de frente entra la carrera propia; de lado se queda la capturada, que cruza bien los pies
    const wS = sprint ? f0 * ss(3.4, 4.5, vv) * (1 - ss(0.35, 0.75, side)) : 0;
    const wR = f0 * r1 - wS;
    let L0 = wW * cy.walk.L + wJ * cy.jog.L + wR * cy.run.L + b0 * cy.back.L + sw * cy.side.L;
    let v0 = wW * cy.walk.v + wJ * cy.jog.v + wR * cy.run.v + b0 * cy.back.v + sw * cy.side.v;

    if (wS > 0.001) {
      L0 += wS * cy.sprint.L * (sprint.stride ?? 1);
      v0 += wS * cy.sprint.v;
    }

    let ks = cl(Math.pow(vv / v0, 0.6), 0.4, 1.45) * (1 - 0.22 * side * (1 - sw));
    const L = L0 * ks * gait;
    let fr = s / L;
    const fm = 2.35;

    if (fr > fm) {
      ks *= fr / fm;
      fr = fm;
    }

    const p0 = ph;
    ph = (ph + dt * fr) % 1;

    if (
      fn.onStep &&
      ((p0 < 0.05 && ph >= 0.05) || (p0 < 0.55 && ph >= 0.55) || (ph < p0 && p0 < 0.05))
    ) {
      fn.onStep(s);
    }

    G.fill(0);
    M.fill(0);
    lfR = lfL = 0;

    if (wW > 0.001) {
      add(cy.walk, wW, ph);
    }

    if (wJ > 0.001) {
      add(cy.jog, wJ, ph);
    }

    if (wR > 0.001) {
      add(cy.run, wR, ph);
    }

    if (wS > 0.001) {
      add(cy.sprint, wS, ph);
    }

    if (b0 > 0.001) {
      add(cy.back, b0, ph);
    }

    // pies en ejes de marcha: a lo largo (escalado) y a lo ancho (sigue a la cadera)
    const hy = cl(bw > 0.5 ? ab : al, -1.35, 1.35) * 0.62 * (1 - sw);
    const hyc = cl(hy, -yaw, yaw);
    const ch = cos(hyc);
    const shh = sin(hyc);
    const sg = 1 - 2 * bw;
    const g0 = G[O_.fR];
    const g1 = G[O_.fR + 2];
    const g2 = G[O_.fL];
    const g3 = G[O_.fL + 2];

    let rx;
    let rz;
    let lx;
    let lz;

    {
      const a = g1 * ks * sg * gait;
      const b = g3 * ks * sg * gait;
      const wd = width * (1 + 0.25 * side);
      const ar = g0 * wd;
      const al2 = g2 * wd;
      rx = dx * a + ch * ar;
      rz = dz * a - shh * ar;
      lx = dx * b + ch * al2;
      lz = dz * b - shh * al2;
    }

    if (sw > 0.001) {
      const m = dx < 0;
      const f = 1 - sw > 0.001 ? 1 / (1 - sw) : 0;
      rx *= f * (1 - sw);
      const kk = ks * gait;
      add(cy.side, sw, ph, m);
      const D = m ? -1 : 1; // el ciclo lateral ya contiene cruce de pies
      const srx = (G[O_.fR] - g0) * kk;
      const srz = G[O_.fR + 2] - g1;
      const slx = (G[O_.fL] - g2) * kk;
      const slz = G[O_.fL + 2] - g3;
      rx += srx * side;
      rz += srz + srx * D * dz;
      lx += slx * side;
      lz += slz + slx * D * dz;
    }

    const mx = (j, x) => {
      o[j] += (x - o[j]) * w;
    };

    const guard = 1 - rn;
    const bn = bounce + ((sprint?.bounce ?? 1) - bounce) * wS;
    const tw = twist + (1 - twist) * wS;
    const up = sprint ? (sprint.tilt - 1) * wS : 0;
    const yS = min(1.35, 0.75 + 0.25 * ks);
    rn += ((bw < 0.5 && side < 0.95 ? ss(2, 3.6, s) * (1 - 0.5 * side) : 0) - rn) * k;
    mx(O_.hip, G[O_.hip] * 0.8);
    mx(
      O_.hip + 1,
      M[O_.hip + 1] +
        (G[O_.hip + 1] - M[O_.hip + 1]) * bn +
        idle[O_.hip + 1] * 0.35 -
        crouch -
        max(0, ks - 1) * 0.07,
    );
    mx(O_.hip + 2, G[O_.hip + 2] * sg + dz * 0.01 * s);
    const ln = cl((s - 1) * 0.03, 0, 0.16) * lean;
    const iy = idle[O_.hipR + 1] * guard * 0.6;
    mx(O_.hipR, G[O_.hipR] + (wS && cy.sprint.m[O_.hipR] * up) + dz * ln * 0.6 * (1 - wS));
    mx(O_.hipR + 1, G[O_.hipR + 1] * 1.1 * tw + hyc + iy);
    mx(O_.hipR + 2, G[O_.hipR + 2] * tw - dx * ln * 0.7);

    for (let q = 0; q < 2; q++) {
      const S = O_[q ? 'chR' : 'spR'];
      mx(
        S,
        G[S] * (0.8 + 0.2 * wS) +
          (wS && cy.sprint.m[S] * up) +
          (idle[S] * 0.3 + dz * ln * 0.35) * (1 - wS),
      );
      mx(S + 1, G[S + 1] * 1.15 * tw - hyc * 0.5 + idle[S + 1] * guard * 0.6);
      mx(S + 2, G[S + 2] + dx * ln * 0.15);
    }

    {
      const H = O_.hdR;
      const yw = o[O_.hipR + 1] + o[O_.spR + 1] + o[O_.chR + 1];
      const pt = o[O_.hipR] + o[O_.spR] + o[O_.chR];
      mx(H, -pt * 0.75 + 0.02);
      mx(H + 1, -yw * 0.9);
      mx(H + 2, -(o[O_.hipR + 2] + o[O_.spR + 2] + o[O_.chR + 2]) * 0.5);
    }

    // brazos: guardia -> colocacion de carrera, mas el balanceo capturado
    const bobY = (G[O_.hip + 1] - M[O_.hip + 1]) * bn;
    const fz = dz * ln * 0.75;

    if (free) {
      for (const c of FREEK) {
        for (let i = 0; i < 3; i++) {
          mx(O_[c] + i, G[O_[c] + i]);
        }
      }
    } else {
      for (let q = 0; q < RK.length; q++) {
        const c = RK[q];
        const a = run[c];
        const i0 = O_[c];

        for (let i = 0; i < 3; i++) {
          o[i0 + i] += (a[i] - o[i0 + i]) * rn;
        }
      }

      for (let q = 0; q < 2; q++) {
        const as = (q ? armSwingL : armSwing) * (0.55 + 0.45 * abs(dz)) * (0.7 + 0.3 * ks);
        const H = q ? O_.hL : O_.hR;
        o[H] += (G[H] - M[H]) * as * w;
        o[H + 1] += ((G[H + 1] - M[H + 1]) * as + bobY * (1 - as)) * w;
        o[H + 2] += ((G[H + 2] - M[H + 2]) * as + fz) * w;
      }

      o[O_.dR + 1] += (G[O_.hR + 2] - M[O_.hR + 2]) * 0.35 * w * (1 - wS);
    }

    if (wS > 0.001) {
      SA(o, ph, wS * w);
    }

    state.sprint = wS * w;

    o[O_.fR] += (rx - o[O_.fR]) * w0f;
    o[O_.fR + 2] += (rz - o[O_.fR + 2]) * w0f;
    o[O_.fL] += (lx - o[O_.fL]) * w0f;
    o[O_.fL + 2] += (lz - o[O_.fL + 2]) * w0f;
    const lf = 0.01 + 0.045 * bw * ss(1, 3, s);
    o[O_.fR + 1] = (G[O_.fR + 1] * yS + lfR * lf) * w;
    o[O_.fL + 1] = (G[O_.fL + 1] * yS + lfL * lf) * w;
    const pk = 0.45 + 0.55 * max(abs(dz), sw);

    for (let q = 0; q < 2; q++) {
      const a = q ? O_.aL : O_.aR;
      const kn = q ? O_.kL : O_.kR;
      const g = q ? 1 : -1;
      mx(a, G[a] * pk);
      mx(a + 1, G[a + 1] * 0.7 + hyc * 0.95 + g * 0.06);
      const kx = G[kn];
      const kz = max(0.3, G[kn + 2]);
      mx(kn, kx * ch + kz * shh + g * 0.08);
      mx(kn + 1, 0);
      mx(kn + 2, kz * ch - kx * shh);
    }
    state.w = w;
    state.ph = ph < 0 ? 0 : ph;
  };

  fn.onStep = onStep;
  return fn;
}

const FREEK = ['hR', 'eR', 'hL', 'eL'];

// ---- MALLAS esculpidas (tools/sculpt.py)
const dec = (s, T) => {
  const b = atob(s);
  const u = new Uint8Array(b.length);

  for (let i = 0; i < b.length; i++) {
    u[i] = b.charCodeAt(i);
  }

  return new T(u.buffer);
};

const geoCache = new Map();

export function partGeometry(p) {
  if (geoCache.has(p)) {
    return geoCache.get(p);
  }

  const g = new THREE.BufferGeometry();
  const q = dec(p.pos, Uint16Array);
  const P = new Float32Array(q.length);

  for (let i = 0; i < q.length; i++) {
    const a = i % 3;
    P[i] = p.lo[a] + (q[i] / 65535) * (p.hi[a] - p.lo[a]);
  }

  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(dec(p.nor, Int8Array), 3, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(dec(p.si, Uint8Array), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(dec(p.sw, Uint8Array), 4, true));
  const c = dec(p.col, Uint8Array);
  const C = new Float32Array(c.length);

  for (let i = 0; i < c.length; i++) {
    C[i] = (c[i] / 255) ** 2;
  }

  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('rme', new THREE.BufferAttribute(dec(p.rme, Uint8Array), 3, true));

  if (p.srf) {
    g.setAttribute('srf', new THREE.BufferAttribute(Float32Array.from(dec(p.srf, Uint8Array)), 1));
  }

  g.setIndex(new THREE.BufferAttribute(dec(p.idx, p.wide ? Uint32Array : Uint16Array), 1));
  g.computeBoundingSphere();
  geoCache.set(p, g);
  return g;
}

// Material: color de vertice + rugosidad/metal/emision por vertice + detalle procedural en espacio de reposo por TIPO de superficie (atributo opcional srf: 0 generico, 1 piel, 2 cuero, 3 metal, 4 tela, 5 hueso).
// Cada frecuencia se apaga al acercarse al tamano del pixel (no centellea). bump/bumpScale son uniforms: todos los materiales comparten programa. opts: {bump, bumpScale, emissive, rim}
// Piel con cuaterniones duales (uDQ 0..1): al girar o doblar una articulacion la seccion conserva su grosor; con la mezcla lineal de matrices se aplasta. uDQ=0 deja la mezcla lineal de siempre (mismo programa).
export const DQ_GLSL =
  '\nuniform float uDQ;\n#ifdef USE_SKINNING\nvec4 qMat(mat4 m,out vec3 sc){sc=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));vec3 a=m[0].xyz/sc.x,b=m[1].xyz/sc.y,c=m[2].xyz/sc.z;float t=a.x+b.y+c.z;vec4 q;\n if(t>0.){float s=sqrt(t+1.)*2.;q=vec4((b.z-c.y)/s,(c.x-a.z)/s,(a.y-b.x)/s,.25*s);}\n else if(a.x>b.y&&a.x>c.z){float s=sqrt(1.+a.x-b.y-c.z)*2.;q=vec4(.25*s,(a.y+b.x)/s,(c.x+a.z)/s,(b.z-c.y)/s);}\n else if(b.y>c.z){float s=sqrt(1.+b.y-a.x-c.z)*2.;q=vec4((a.y+b.x)/s,.25*s,(b.z+c.y)/s,(c.x-a.z)/s);}\n else{float s=sqrt(1.+c.z-a.x-b.y)*2.;q=vec4((c.x+a.z)/s,(b.z+c.y)/s,.25*s,(a.y-b.x)/s);}return q;}\nvec4 qMul(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}\nvec3 qRot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}\nvec4 dqR,dqD;\nvoid dqAdd(mat4 m,float w,vec4 r0,vec3 o){if(w<=0.)return;vec3 s;vec4 q=qMat(m,s);if(dot(q,r0)<0.)q=-q;dqR+=q*w;dqD+=.5*qMul(vec4((m*vec4(o,1.)).xyz-qRot(q,o),0.),q)*w;}\n#endif\n';
export const DQ_NOR = `#ifdef USE_SKINNING
if(uDQ>0.){vec3 s0;vec4 r0=qMat(boneMatX,s0);dqR=vec4(0.);dqD=vec4(0.);vec3 o=vec3(0.);dqAdd(boneMatX,skinWeight.x,r0,o);dqAdd(boneMatY,skinWeight.y,r0,o);dqAdd(boneMatZ,skinWeight.z,r0,o);dqAdd(boneMatW,skinWeight.w,r0,o);
 float L=length(dqR);dqR/=L;dqD/=L;vec3 nq=(bindMatrixInverse*vec4(qRot(dqR,(bindMatrix*vec4(normal,0.)).xyz),0.)).xyz;objectNormal=normalize(mix(normalize(objectNormal),normalize(nq),uDQ));}
#endif
`;
export const DQ_POS = `#ifdef USE_SKINNING
if(uDQ>0.){vec3 tq=2.*(dqR.w*dqD.xyz-dqD.w*dqR.xyz+cross(dqR.xyz,dqD.xyz));transformed=mix(transformed,(bindMatrixInverse*vec4(qRot(dqR,skinVertex.xyz)+tq,1.)).xyz,uDQ);}
#endif
`;

export function sculptMaterial({
  bump = 0.35,
  bumpScale = 38,
  emissive = 0x59c8ff,
  rim = 0.25,
  rimColor = 0x8fb4d8,
} = {}) {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
  });
  const u = (m.userData.u = {
    uFlash: { value: 0 },
    uFlashC: { value: new THREE.Color(1, 1, 1) },
    uEm: { value: new THREE.Color(emissive) },
    uEmI: { value: 3 },
    uDis: { value: 0 },
    uRim: { value: rim },
    uRimC: { value: new THREE.Color(rimColor) },
    uBmp: { value: new THREE.Vector2(bump * 0.02, bumpScale) },
    uDQ: { value: 0 },
  });

  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 rme;attribute float srf;varying vec3 vR,vP;flat varying float vK;' +
          DQ_GLSL,
      )
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n' + DQ_NOR)
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + DQ_POS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rme;vP=position;vK=srf;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vR,vP;flat varying float vK;uniform vec2 uBmp;uniform float uFlash,uEmI,uDis,uRim;uniform vec3 uFlashC,uEm,uRimC;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float pxm=length(fwidth(vP)),nn=n3(vP*uBmp.y)*.6+mix(.5,n3(vP*uBmp.y*2.7),1.-smoothstep(.35,.9,pxm*uBmp.y*2.7))*.4,rgM=0.,hgt;int kd=int(vK+.5);
#define LOD(f) (1.-smoothstep(.22,.62,pxm*(f)))
if(kd==0){diffuseColor.rgb*=.72+.56*nn;hgt=nn;}
else if(kd==1){float l=LOD(420.),po=l>0.?n3(vP*420.):.5,ar=LOD(210.),wr=ar>0.?n3(vP*vec3(210.,95.,210.)):.5;
 diffuseColor.rgb*=mix(vec3(1.),vec3(1.10,.93,.88),smoothstep(.45,.8,nn))*(.86+.28*nn);diffuseColor.rgb*=1.-.16*l*smoothstep(.42,.12,po);hgt=nn*.30+(po-.5)*.055*l+(wr-.5)*.10*ar;rgM=(nn-.5)*.25-.10*l*(po-.5)-.07;}
else if(kd==2){float l=LOD(170.),g=l>0.?abs(n3(vP*170.)*2.-1.):.5,c=LOD(60.)*(1.-smoothstep(.0,.10,abs(n3(vP*60.+9.)-.5)));
 float cr=(1.-smoothstep(.0,.35,g))*l;diffuseColor.rgb*=(.74+.52*nn)*(1.-.34*cr)*(1.-.30*c);diffuseColor.rgb+=diffuseColor.rgb*.55*smoothstep(.62,.9,nn);hgt=nn*.45-.10*cr-.14*c;rgM=(nn-.5)*.4+.20*cr-.06;}
else if(kd==3){float l=LOD(330.),a=l>0.?n3(vec3(dot(vP,vec3(.62,.71,.33))*330.,dot(vP,vec3(-.7,.6,.2))*16.,vP.z*22.)):.5,b=l>0.?n3(vec3(dot(vP,vec3(-.35,.52,.78))*290.,dot(vP,vec3(.8,.5,.1))*13.,vP.y*17.)):.5,s1=smoothstep(.70,.90,a)*l,s2=smoothstep(.74,.92,b)*l,dn=n3(vP*52.);
 diffuseColor.rgb*=(.74+.50*nn)*(1.+.55*(s1+s2*.7));hgt=nn*.22+dn*.30-(s1+s2)*.05;rgM=(nn-.5)*.38+(a-.5)*.16*l-.10*(s1+s2);}
else if(kd==4){float l=LOD(260.),y=vP.y*260.*6.2832,x=(vP.x*.82+vP.z*.57)*260.*6.2832,wv=l>0.?sin(x)*sin(y):0.,z=LOD(120.),fz=z>0.?n3(vP*vec3(120.,70.,120.)):.5;
 diffuseColor.rgb*=(.70+.60*nn)*(1.+.20*wv*l)*(1.+(fz-.5)*.45*z);hgt=nn*.55+wv*.045*l+(fz-.5)*.14*z;rgM=.08;}
else{float l=LOD(150.),g=l>0.?n3(vec3(vP.x*150.,vP.y*22.,vP.z*150.)):.5,c=LOD(34.)*(1.-smoothstep(.0,.045,abs(n3(vP*34.+3.)-.5)));
 diffuseColor.rgb*=(.80+.40*nn)*(1.-.22*(1.-g)*l)*(1.-.55*c);hgt=nn*.35+(g-.5)*.10*l-.16*c;rgM=(nn-.5)*.3+.15*c;}
float hx=dFdx(hgt),hy=dFdy(hgt);vec3 bX=dFdx(-vViewPosition),bY=dFdy(-vViewPosition); // antes del discard
if(uDis>0.){float d=n3(vP*14.)*.7+n3(vP*40.)*.3;if(d<uDis)discard;}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor=clamp(vR.x+(kd==0?(nn-.5)*.35:rgM),.08,1.);',
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vR.y;')
      .replace(
        '#include <normal_fragment_maps>',
        `{vec3 r1=cross(bY,normal),r2=cross(normal,bX);float det=dot(bX,r1);vec3 bN=abs(det)*normal-sign(det)*(hx*r1+hy*r2)*uBmp.x;float bL=dot(bN,bN);if(bL>1e-16)normal=bN*inversesqrt(bL);}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance+=uEm*vR.z*uEmI;{float nv=dot(normalize(vViewPosition),normal),fr=pow(1.-saturate(nv),3.)*smoothstep(-.3,.05,nv);totalEmissiveRadiance+=uRimC*fr*uRim*(.4+diffuseColor.rgb);if(kd==1)totalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.05,.03)*(1.-fr);}
if(uDis>0.){float d=n3(vP*14.)*.7+n3(vP*40.)*.3;totalEmissiveRadiance+=vec3(1.,.35,.08)*4.*smoothstep(.06,0.,d-uDis);}`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n${SKIN_LIGHT('kd==1')}${RIM_LIGHT}`,
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight=mix(outgoingLight,uFlashC,uFlash);\n#include <opaque_fragment>',
      );
  };

  m.customProgramCacheKey = () => 'sculpt5';
  return m;
}

// Un SkinnedMesh por parte, enlazado al rig. mats: material unico o {nombreParte:material}
export function buildSkinned(rig, data, mats) {
  const out = {};

  for (const p of data.parts) {
    const m = new THREE.SkinnedMesh(
      partGeometry(p),
      mats.isMaterial ? mats : mats[p.name] || mats.default,
    );
    m.name = p.name;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    rig.model.add(m);
    m.bind(rig.skeleton, new THREE.Matrix4());
    out[p.name] = m;
  }

  return out;
}

/** solo para tools/wrist_bake.mjs: mejor muneca con pronacion y giro de codo fijos. Devuelve el error (rad) */
export function _wristProbe(side, rec, phi, w, slack = 0.35) {
  wristLimits(slack, 1);
  w0.fill(0);
  w0[1] = 0.1;
  w0[0] = phi;
  w0[4] = w;
  wx.set(w0);
  wlo[0] = whi[0] = phi;
  wlo[4] = whi[4] = w;
  WT.set(rec.T);
  WN3.set(rec.N);
  const ch = side === 'R' ? -1 : 1;
  wristIter(ch, rec.al, 5);
  const c = cos(w);
  const s = -sin(w) * ch;
  const N = WN3;
  const T = WT;
  const k = (N[0] * T[0] + N[1] * T[1] + N[2] * T[2]) * (1 - c);
  const G = wristDir(wx, rec.al, [0, 0, 0]);
  return acos(
    cl(
      G[0] * (T[0] * c + (N[1] * T[2] - N[2] * T[1]) * s + N[0] * k) +
        G[1] * (T[1] * c + (N[2] * T[0] - N[0] * T[2]) * s + N[1] * k) +
        G[2] * (T[2] * c + (N[0] * T[1] - N[1] * T[0]) * s + N[2] * k),
      -1,
      1,
    ),
  );
}
