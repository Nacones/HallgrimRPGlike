// Muñeco de trapo: 21 partículas (PBD, paso fijo 1/120 con interpolación y como mucho 4 pasos por fotograma: si baja el fps el trapo va algo más lento, nunca se acumula trabajo) + marcos rígidos de pelvis, pecho y cabeza.
// Uso:  const rd=new Ragdoll(rig,{mass:80,bounds:19.3,colliders,tools:{R:.8,L:.3},radii:{torso,pelvis,head,limb,tool}, toolMass:.018});
//  · cada fotograma, tras animar (opcional pero recomendado): rd.sample(dt)  -> recuerda la velocidad de cada hueso (~1 µs)
//  · rd.start({vel,impulse,point,spin})  vel = velocidad del cuerpo (m/s); impulse = Δv en m/s para 80 kg (se reparte alrededor de point);
//    spin = velocidad angular (rad/s, Vector3). La pose arranca idéntica a la animada: sin saltos.
//  · rd.update(dt) en lugar de animar. followRoot:true mueve rig.root (x,z) con la cadera; si es false, mueve tú root ANTES de update.
//  · levantarse: rd.facingUp ? 'getup_back' : 'getup_front'. Pasos: root.rotation.y=rd.heading; root.position=hipsPos (y=0); rd.release(.35);
//    anim.O: rd.capturePose(anim.O); anim.play(clip,{fade:.3}); y mientras rd.blending, tras anim.update: rd.blend(dt) (fundido exacto por hueso).
//    Convenio de clips: getup_front = tumbado boca abajo con la cabeza hacia +Z; getup_back = boca arriba con la cabeza hacia -Z.
//  · asentado = congelado: update() no hace NADA (rd.frozen). rd.freeze() lo congela ya (tope de muñecos). push() y sever() lo despiertan.
//  · mano sin arma = péndulo ligero de 10 cm con tope de 60 grados; con arma, la muñeca limita inclinación y giro del arma.
//  · rd.push(impulse,point) empuja un cuerpo (lo despierta). rd.sever('uaR'|'head'|'spine'|...) suelta esa parte. rd.stop() termina.
import * as THREE from 'three';
import { CFG } from '../core/config.js';
import { PARENT, OFF, BONES, twistForearm } from './rig.js';

const N = 21;
const H = 1 / 120;
const MAXSTEP = 4;
const IT = 3;
const G = 15;
const { min, max, sqrt, abs, cos, sin, atan2, acos } = Math;
// partículas: cadera R/L, cintura, pecho, hombro R/L, cuello, sienes R/L, codo, mano (R) (L), rodilla, tobillo (R) (L), punta de pie R/L, punta de arma R/L
const I = {
  ulR: 0,
  ulL: 1,
  spine: 2,
  chest: 3,
  uaR: 4,
  uaL: 5,
  neck: 6,
  eR: 7,
  eL: 8,
  laR: 9,
  haR: 10,
  laL: 11,
  haL: 12,
  llR: 13,
  ftR: 14,
  llL: 15,
  ftL: 16,
  toR: 17,
  toL: 18,
  wR: 19,
  wL: 20,
};
const JOINTS = [
  'ulR',
  'ulL',
  'spine',
  'chest',
  'uaR',
  'uaL',
  'neck',
  null,
  null,
  'laR',
  'haR',
  'laL',
  'haL',
  'llR',
  'ftR',
  'llL',
  'ftL',
];
const MASS = [
  0.1, 0.1, 0.13, 0.13, 0.085, 0.085, 0.07, 0.042, 0.042, 0.032, 0.024, 0.032, 0.024, 0.06, 0.028,
  0.06, 0.028, 0.014, 0.014, 0.016, 0.016,
];
const DIST = [
  0, 1, 0, 2, 1, 2, 2, 3, 3, 4, 3, 5, 4, 5, 4, 6, 5, 6, 3, 6, 6, 7, 6, 8, 7, 8, 4, 9, 9, 10, 5, 11,
  11, 12, 0, 13, 13, 14, 1, 15, 15, 16, 14, 17, 16, 18, 10, 19, 12, 20,
];
// [a,b,mín,máx] como fracción de la distancia de reposo: torsión de tronco y cuello, tobillo, muñeca
const RANGE = [17, 13, 0.84, 1.12, 18, 15, 0.84, 1.12, 19, 9, 0.72, 1.22, 20, 11, 0.72, 1.22];
// separación mínima [a,b, fracción de la suma de radios]
const SEP = [
  13, 15, 1, 14, 16, 1, 9, 3, 0.9, 11, 3, 0.9, 10, 3, 0.95, 12, 3, 0.95, 10, 2, 0.95, 12, 2, 0.95,
  13, 3, 0.95, 15, 3, 0.95, 14, 2, 0.9, 16, 2, 0.9, 10, 6, 0.8, 12, 6, 0.8,
];
// torsión e inclinación lateral [eje A izq, der, eje B izq, der, tope rad]: pelvis-pecho, pecho-cabeza
const TW = [
  [1, 0, 5, 4, 0.75],
  [5, 4, 8, 7, 1.05],
];
// conos [articulación, punta1, punta2, apoyo1, apoyo2, marco(0 pelvis,1 pecho), eje xyz, semiángulo]
const CONE = [
  [2, 3, 3, 0, 1, 0, 0, 0.97, 0.22, 0.5],
  [3, 6, 6, 2, 2, 0, 0, 0.95, 0.3, 0.8],
  [6, 7, 8, 3, 3, 1, 0, 0.97, 0.2, 0.72],
  [4, 9, 9, 5, 3, 1, -0.72, -0.3, 0.62, 1.72],
  [5, 11, 11, 4, 3, 1, 0.72, -0.3, 0.62, 1.72],
  [0, 13, 13, 1, 2, 0, -0.22, -0.8, 0.52, 1.18],
  [1, 15, 15, 0, 2, 0, 0.22, -0.8, 0.52, 1.18],
];
// bisagras [raíz, media, punta, marco, eje de reposo xyz, polo de reposo z (+1 rodilla, -1 codo), torsión máx, flexión máx]
const HINGE = [
  [0, 13, 14, 0, 0, -1, 0, 1, 0.6, 2.45],
  [1, 15, 16, 0, 0, -1, 0, 1, 0.6, 2.45],
  [4, 9, 10, 1, -0.7071, -0.7071, 0, -1, 1.5, 2.5],
  [5, 11, 12, 1, 0.7071, -0.7071, 0, -1, 1.5, 2.5],
];
const CUT = {
  head: [7, 8],
  neck: [7, 8],
  uaR: [9, 10, 19],
  uaL: [11, 12, 20],
  laR: [10, 19],
  laL: [12, 20],
  haR: [19],
  haL: [20],
  ulR: [13, 14, 17],
  ulL: [15, 16, 18],
  llR: [14, 17],
  llL: [16, 18],
  spine: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 19, 20],
  chest: [4, 5, 6, 7, 8, 9, 10, 11, 12, 19, 20],
};
const SKIP = {
  head: ['neck', 'head'],
  neck: ['neck', 'head'],
  uaR: ['uaR', 'laR', 'haR'],
  uaL: ['uaL', 'laL', 'haL'],
  laR: ['laR', 'haR'],
  laL: ['laL', 'haL'],
  haR: ['haR'],
  haL: ['haL'],
  ulR: ['ulR', 'llR', 'ftR'],
  ulL: ['ulL', 'llL', 'ftL'],
  llR: ['llR', 'ftR'],
  llL: ['llL', 'ftL'],
  spine: ['spine', 'chest', 'neck', 'head', 'shR', 'uaR', 'laR', 'haR', 'shL', 'uaL', 'laL', 'haL'],
  chest: ['chest', 'neck', 'head', 'shR', 'uaR', 'laR', 'haR', 'shL', 'uaL', 'laL', 'haL'],
};
const BI = {};
BONES.forEach((b, i) => (BI[b] = i));
const PI_ = BONES.map((b) => (PARENT[b] ? BI[PARENT[b]] : -1));
const NB = BONES.length;
// ---- cuaterniones en arreglos planos
const WQ = new Float64Array(NB * 4);
const WP = new Float64Array(NB * 3);
const bq = new Float64Array(4);
const T3 = new Float64Array(3);
const FR = new Float64Array(18);
const RP = new Float64Array(N * 3);

function mul(o, oi, a, ai, b, bi) {
  const x = a[ai];
  const y = a[ai + 1];
  const z = a[ai + 2];
  const w = a[ai + 3];
  const X = b[bi];
  const Y = b[bi + 1];
  const Z = b[bi + 2];
  const W = b[bi + 3];
  o[oi] = x * W + w * X + y * Z - z * Y;
  o[oi + 1] = y * W + w * Y + z * X - x * Z;
  o[oi + 2] = z * W + w * Z + x * Y - y * X;
  o[oi + 3] = w * W - x * X - y * Y - z * Z;
}

function rot(q, i, x, y, z) {
  const a = q[i];
  const b = q[i + 1];
  const c = q[i + 2];
  const w = q[i + 3];
  const tx = 2 * (b * z - c * y);
  const ty = 2 * (c * x - a * z);
  const tz = 2 * (a * y - b * x);
  T3[0] = x + w * tx + b * tz - c * ty;
  T3[1] = y + w * ty + c * tx - a * tz;
  T3[2] = z + w * tz + a * ty - b * tx;
}

/** cuaternión de la base (X=eje primario, Y≈secundario) */
function basis(ax, ay, az, bx, by, bz) {
  let l = 1 / (sqrt(ax * ax + ay * ay + az * az) || 1);
  ax *= l;
  ay *= l;
  az *= l;
  let cx = ay * bz - az * by;
  let cy = az * bx - ax * bz;
  let cz = ax * by - ay * bx;
  l = cx * cx + cy * cy + cz * cz;

  if (l < 1e-10) {
    if (abs(ay) < 0.9) {
      cx = -az;
      cy = 0;
      cz = ax;
    } else {
      cx = 0;
      cy = az;
      cz = -ay;
    }

    l = cx * cx + cy * cy + cz * cz;
  }

  l = 1 / sqrt(l);
  cx *= l;
  cy *= l;
  cz *= l;
  const yx = cy * az - cz * ay;
  const yy = cz * ax - cx * az;
  const yz = cx * ay - cy * ax;
  const tr = ax + yy + cz;
  let s;

  if (tr > 0) {
    s = 0.5 / sqrt(tr + 1);
    bq[3] = 0.25 / s;
    bq[0] = (yz - cy) * s;
    bq[1] = (cx - az) * s;
    bq[2] = (ay - yx) * s;
  } else if (ax > yy && ax > cz) {
    s = 2 * sqrt(1 + ax - yy - cz);
    bq[3] = (yz - cy) / s;
    bq[0] = 0.25 * s;
    bq[1] = (yx + ay) / s;
    bq[2] = (cx + az) / s;
  } else if (yy > cz) {
    s = 2 * sqrt(1 + yy - ax - cz);
    bq[3] = (cx - az) / s;
    bq[0] = (yx + ay) / s;
    bq[1] = 0.25 * s;
    bq[2] = (cy + yz) / s;
  } else {
    s = 2 * sqrt(1 + cz - ax - yy);
    bq[3] = (ay - yx) / s;
    bq[0] = (cx + az) / s;
    bq[1] = (cy + yz) / s;
    bq[2] = 0.25 * s;
  }
}

const LW = new Float64Array(6);
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();

export class Ragdoll {
  constructor(
    rig,
    {
      scale = rig.scale,
      mass = 80,
      bounds = 19.3,
      colliders = null,
      tools = {},
      radii = {},
      followRoot = false,
      toolMass = 0.018,
    } = {},
  ) {
    this.toolMass = toolMass;
    this.rig = rig;
    this.s = scale;
    this.mass = mass;
    this.bounds = bounds;
    this.colliders = colliders;
    this.followRoot = followRoot;
    this.tools = tools;
    this.active = false;
    this.blending = false;
    this.x = new Float64Array(N * 3);
    this.p = new Float64Array(N * 3);
    this.v = new Float64Array(N * 3);
    this.r = new Float64Array(N);
    this.w = new Float64Array(N);
    this.on = new Uint8Array(N);
    this.hit = new Uint8Array(N);
    this.vn = new Float64Array(N);
    this.dl = new Float64Array(DIST.length / 2);
    this.rg = new Float64Array(RANGE.length / 2);
    this.pole = new Float64Array(12);
    this.M = new Float64Array(NB * 4);
    this.skip = new Uint8Array(NB);
    this.ho = new Float64Array(3);
    this.s0 = new Float64Array(NB * 3);
    this.sv = new Float64Array(NB * 3);
    this.sOk = 0;
    this.coneX = new Float64Array(CONE.length);
    this.hingX = new Float64Array(4);
    this.cap = new Float64Array(NB * 4);
    this.capH = new Float64Array(3);
    const J = rig.J;
    const S = scale;
    const R = this.r;
    const sh = J.uaL.x * S;
    const hp = J.ulL.x * S;
    const to = radii.torso ?? max(0.105 * S, sh * 0.52);
    const pe = radii.pelvis ?? max(0.1 * S, hp * 1.0);
    const li = (radii.limb ?? 0.05) * S;
    const hd = radii.head ?? 0.095 * S;
    R[0] = R[1] = pe;
    R[2] = pe * 1.02;
    R[3] = to;
    R[4] = R[5] = to * 0.8;
    R[6] = min(to, 0.085 * S);
    R[7] = R[8] = hd;
    R[9] = R[11] = li;
    R[10] = R[12] = li * 0.95;
    R[13] = R[15] = li * 1.25;
    R[14] = R[16] = min(J.ftR.y * S, li * 1.3);
    R[17] = R[18] = li * 0.7;
    R[19] = R[20] = radii.tool ?? 0.035 * S;
    // geometría de reposo para rangos
    const rp = (this.rest = new Float64Array(N * 3));
    JOINTS.forEach((b, i) => {
      if (b) {
        rp[i * 3] = J[b].x * S;
        rp[i * 3 + 1] = J[b].y * S;
        rp[i * 3 + 2] = J[b].z * S;
      }
    });
    this.headO = [0.075, J.head.y - J.neck.y + 0.1, J.head.z - J.neck.z + 0.01];

    for (const [i, x] of [
      [7, -1],
      [8, 1],
    ]) {
      rp[i * 3] = x * this.headO[0] * S;
      rp[i * 3 + 1] = (J.neck.y + this.headO[1]) * S;
      rp[i * 3 + 2] = (J.neck.z + this.headO[2]) * S;
    }

    for (const [i, j] of [
      [17, 14],
      [18, 16],
    ]) {
      rp[i * 3] = rp[j * 3];
      rp[i * 3 + 1] = rp[j * 3 + 1] - 0.05 * S;
      rp[i * 3 + 2] = rp[j * 3 + 2] + 0.15 * S;
    }

    for (const [i, j, t] of [
      [19, 10, tools.R || 0],
      [20, 12, tools.L || 0],
    ]) {
      rp[i * 3] = rp[j * 3];
      rp[i * 3 + 1] = rp[j * 3 + 1];
      rp[i * 3 + 2] = rp[j * 3 + 2] + t * S;
    }

    for (let k = 0; k < RANGE.length; k += 4) {
      const d = this._d(rp, RANGE[k], RANGE[k + 1]);
      this.rg[k / 2] = d * RANGE[k + 2];
      this.rg[k / 2 + 1] = d * RANGE[k + 3];
    }
  }
  _d(a, i, j) {
    i *= 3;
    j *= 3;
    return Math.hypot(a[i] - a[j], a[i + 1] - a[j + 1], a[i + 2] - a[j + 2]);
  }
  // cinemática directa en mundo de los 19 huesos -> WQ, WP
  _fk() {
    const { B, root, model } = this.rig;
    const s = model.scale.x;
    const Q = root.quaternion;

    for (let i = 0; i < NB; i++) {
      const o = B[BONES[i]];
      const q = o.quaternion;
      const p = o.position;
      const k = PI_[i];
      bq[0] = q.x;
      bq[1] = q.y;
      bq[2] = q.z;
      bq[3] = q.w;

      if (k < 0) {
        T3[0] = Q.x;
        T3[1] = Q.y;
        T3[2] = Q.z;
        RQ[0] = Q.x;
        RQ[1] = Q.y;
        RQ[2] = Q.z;
        RQ[3] = Q.w;
        mul(WQ, 0, RQ, 0, bq, 0);
        rot(
          RQ,
          0,
          p.x * s + model.position.x,
          p.y * s + model.position.y,
          p.z * s + model.position.z,
        );
        WP[0] = T3[0] + root.position.x;
        WP[1] = T3[1] + root.position.y;
        WP[2] = T3[2] + root.position.z;
      } else {
        mul(WQ, i * 4, WQ, k * 4, bq, 0);
        rot(WQ, k * 4, p.x * s, p.y * s, p.z * s);
        WP[i * 3] = WP[k * 3] + T3[0];
        WP[i * 3 + 1] = WP[k * 3 + 1] + T3[1];
        WP[i * 3 + 2] = WP[k * 3 + 2] + T3[2];
      }
    }
  }
  /** guarda la velocidad de cada hueso (llamar cada fotograma tras animar) */
  sample(dt) {
    if (!(dt > 1e-5) || this.active) {
      return;
    }

    this._fk();
    const a = this.s0;
    const v = this.sv;
    const h = 1 / dt;

    if (this.sOk) {
      for (let i = 0; i < NB * 3; i++) {
        v[i] = v[i] * 0.4 + (WP[i] - a[i]) * h * 0.6;
        a[i] = WP[i];
      }

      this.sOk = 2;
    } else {
      a.set(WP);
      v.fill(0);
      this.sOk = 1;
    }
  }
  /** olvida la muestra (tras teletransporte o si se dejó de llamar a sample) */
  resetSample() {
    this.sOk = 0;
  }
  start({ vel = null, impulse = null, point = null, spin = null, stiff = 45 } = {}) {
    this.stiff = stiff;
    const { x, v, on, w } = this;
    const S = this.s;
    this._fk();
    this.blending = false;
    this.active = true;
    this.settled = false;
    this.t = 0;
    this.acc = 0;
    this.still = 0;
    this.ground = 0;
    this.skip.fill(0);
    on.fill(1);
    this.frozen = false;
    w19(this);

    const put = (i, b, X, Y, Z) => {
      const k = BI[b];
      rot(WQ, k * 4, X * S, Y * S, Z * S);
      x[i * 3] = WP[k * 3] + T3[0];
      x[i * 3 + 1] = WP[k * 3 + 1] + T3[1];
      x[i * 3 + 2] = WP[k * 3 + 2] + T3[2];
    };

    for (let i = 0; i < 17; i++) {
      if (JOINTS[i]) {
        put(i, JOINTS[i], 0, 0, 0);
      }
    }

    const hy = this.rig.J.head;
    const ny = this.rig.J.neck;
    const ho = this.headO;
    put(7, 'head', -ho[0], ho[1] - (hy.y - ny.y), 0.01);
    put(8, 'head', ho[0], ho[1] - (hy.y - ny.y), 0.01);
    put(17, 'ftR', 0, -0.05, 0.15);
    put(18, 'ftL', 0, -0.05, 0.15);

    for (const [i, b, k, o] of [
      [19, 'haR', this.tools.R, this.rig.weaponR],
      [20, 'haL', this.tools.L, this.rig.weaponL],
    ]) {
      if (k) {
        _v.set(0, 0, k / S).applyQuaternion(o.quaternion);
      } else {
        const J = this.rig.J;
        const l = b.at(-1);
        _v.copy(J['ha' + l])
          .sub(J['la' + l])
          .setLength(0.1);
      }

      put(i, b, _v.x, _v.y, _v.z);
    }

    for (let i = 0; i < N; i++) {
      w[i] = 1 / MASS[i];
    }

    w[19] = 1 / (this.tools.R ? this.toolMass : 0.011);
    w[20] = 1 / (this.tools.L ? this.toolMass : 0.011);

    for (let k = 0; k < DIST.length; k += 2) {
      this.dl[k / 2] = this._d(x, DIST[k], DIST[k + 1]);
    }

    // velocidades: las de la animación (si hubo sample) o la general
    const ok = this.sOk === 2;
    const sv = this.sv;
    const vx = vel ? vel.x : 0;
    const vy = vel ? vel.y : 0;
    const vz = vel ? vel.z : 0;

    for (let i = 0; i < N; i++) {
      const b =
        i < 17 && JOINTS[i]
          ? JOINTS[i]
          : i < 9
            ? 'head'
            : i === 17
              ? 'ftR'
              : i === 18
                ? 'ftL'
                : i === 19
                  ? 'haR'
                  : 'haL';
      const k = BI[b] * 3;
      let a = vx;
      let c = vy;
      let d = vz;

      if (ok) {
        a = vel ? sv[k] * 0.55 + vx : sv[k];
        c = vel ? sv[k + 1] * 0.55 + vy : sv[k + 1];
        d = vel ? sv[k + 2] * 0.55 + vz : sv[k + 2];
      }

      const l = Math.hypot(a, c, d);
      const m = max(8, Math.hypot(vx, vy, vz) * 1.25);
      const f = l > m ? m / l : 1;
      v[i * 3] = a * f;
      v[i * 3 + 1] = c * f;
      v[i * 3 + 2] = d * f;
    }

    this.sOk = 0;

    if (spin) {
      const c = [0, 0, 0];

      for (let i = 0; i < N; i++) {
        for (let j = 0; j < 3; j++) {
          c[j] += x[i * 3 + j] / N;
        }
      }

      for (let i = 0; i < N; i++) {
        const a = x[i * 3] - c[0];
        const b = x[i * 3 + 1] - c[1];
        const d = x[i * 3 + 2] - c[2];
        v[i * 3] += spin.y * d - spin.z * b;
        v[i * 3 + 1] += spin.z * a - spin.x * d;
        v[i * 3 + 2] += spin.x * b - spin.y * a;
      }
    }

    if (impulse) {
      this.push(impulse, point);
    }

    // polos iniciales y desfase base->hueso: la pose arranca idéntica
    this._frames(x);

    for (let h = 0; h < 4; h++) {
      const b = ['ulR', 'ulL', 'uaR', 'uaL'][h];
      const z = h < 2 ? 1 : -1;
      rot(WQ, BI[b] * 4, 0, 0, z);
      this.pole.set(T3, h * 3);
    }

    const M = this.M;
    const inv = new Float64Array(4);
    this._bases(x, (b, i) => {
      inv[0] = -bq[0];
      inv[1] = -bq[1];
      inv[2] = -bq[2];
      inv[3] = bq[3];
      mul(M, i * 4, inv, 0, WQ, i * 4);
    });

    {
      const h = BI.hips * 3;
      const a = (x[0] + x[3]) / 2;
      const b = (x[1] + x[4]) / 2;
      const c = (x[2] + x[5]) / 2;
      const i = BI.hips * 4;
      inv[0] = -WQ[i];
      inv[1] = -WQ[i + 1];
      inv[2] = -WQ[i + 2];
      inv[3] = WQ[i + 3];
      rot(inv, 0, WP[h] - a, WP[h + 1] - b, WP[h + 2] - c);
      this.ho.set(T3);
    }

    // la animación puede exceder los límites: holgura inicial que se cierra en .35 s
    for (let k = 0; k < CONE.length; k++) {
      const C = CONE[k];
      this.coneX[k] = max(0, this._coneAng(C) - C[9]);
    }

    for (let h = 0; h < 4; h++) {
      this.hingX[h] = 0;
    }

    this.p.set(x);
    this.wq0 = null;
  }
  /** empuje posterior (golpes a cadáveres, explosiones) */
  push(imp, point) {
    if (!imp) {
      return;
    }

    const { x, v } = this;
    const k = 80 / this.mass;
    let lo = 1e9;
    let hi = -1e9;

    for (let i = 0; i < 19; i++) {
      const y = x[i * 3 + 1];
      lo = min(lo, y);
      hi = max(hi, y);
    }

    for (let i = 0; i < N; i++) {
      const y = (x[i * 3 + 1] - lo) / (hi - lo || 1);
      let f = 0.5 + 0.55 * y;

      if (point) {
        const d =
          Math.hypot(x[i * 3] - point.x, x[i * 3 + 1] - point.y, x[i * 3 + 2] - point.z) / this.s;
        f += 0.8 * Math.exp(-d * d * 7);
      }

      v[i * 3] += imp.x * k * f;
      v[i * 3 + 1] += imp.y * k * f;
      v[i * 3 + 2] += imp.z * k * f;
    }

    this.frozen = false;

    if (this.settled) {
      this.settled = false;
      this.still = 0;
      this.t = 0.4;
      this.ground = 0;
    }
  }
  // marcos de pelvis (0) y pecho (9): X izquierda, Y arriba, Z frente
  _frames(x) {
    for (let f = 0; f < 2; f++) {
      const a = f ? 12 : 0;
      const b = f ? 15 : 3;
      const o = f * 9;
      let X = x[b] - x[a];
      let Y = x[b + 1] - x[a + 1];
      let Z = x[b + 2] - x[a + 2];
      let l = 1 / (sqrt(X * X + Y * Y + Z * Z) || 1);
      X *= l;
      Y *= l;
      Z *= l;
      let ux;
      let uy;
      let uz;

      if (f) {
        ux = x[18] - x[9];
        uy = x[19] - x[10];
        uz = x[20] - x[11];
      } else {
        ux = x[6] - (x[0] + x[3]) / 2;
        uy = x[7] - (x[1] + x[4]) / 2;
        uz = x[8] - (x[2] + x[5]) / 2;
      }

      const d = ux * X + uy * Y + uz * Z;
      ux -= d * X;
      uy -= d * Y;
      uz -= d * Z;
      l = 1 / (sqrt(ux * ux + uy * uy + uz * uz) || 1);
      ux *= l;
      uy *= l;
      uz *= l;
      FR[o] = X;
      FR[o + 1] = Y;
      FR[o + 2] = Z;
      FR[o + 3] = ux;
      FR[o + 4] = uy;
      FR[o + 5] = uz;
      FR[o + 6] = Y * uz - Z * uy;
      FR[o + 7] = Z * ux - X * uz;
      FR[o + 8] = X * uy - Y * ux;
    }
  }
  _coneAng(C) {
    const x = this.x;
    const o = C[5] * 9;
    const A = C[0] * 3;
    const B = C[1] * 3;
    const D = C[2] * 3;
    const sx = (x[B] + x[D]) / 2 - x[A];
    const sy = (x[B + 1] + x[D + 1]) / 2 - x[A + 1];
    const sz = (x[B + 2] + x[D + 2]) / 2 - x[A + 2];
    const l = sqrt(sx * sx + sy * sy + sz * sz) || 1;
    const n = Math.hypot(C[6], C[7], C[8]);
    let d = 0;

    for (let j = 0; j < 3; j++) {
      d +=
        ((FR[o + j] * C[6] + FR[o + 3 + j] * C[7] + FR[o + 6 + j] * C[8]) / n) *
        (j === 0 ? sx : j === 1 ? sy : sz);
    }

    return acos(max(-1, min(1, d / l)));
  }
  _limits() {
    const { x, w, on, pole } = this;
    const rel = max(0, 1 - this.t / 0.35);
    this._frames(x);

    for (let k = 0; k < 2; k++) {
      const T = TW[k];
      const a = T[0] * 3;
      const b = T[1] * 3;
      const c = T[2] * 3;
      const d = T[3] * 3;

      if (!on[T[2]] || !on[T[0]]) {
        continue;
      }

      let ux = x[a] - x[b];
      let uy = x[a + 1] - x[b + 1];
      let uz = x[a + 2] - x[b + 2];
      let vx = x[c] - x[d];
      let vy = x[c + 1] - x[d + 1];
      let vz = x[c + 2] - x[d + 2];
      const lu = sqrt(ux * ux + uy * uy + uz * uz) || 1e-6;
      const lv = sqrt(vx * vx + vy * vy + vz * vz) || 1e-6;
      ux /= lu;
      uy /= lu;
      uz /= lu;
      vx /= lv;
      vy /= lv;
      vz /= lv;
      const cs = ux * vx + uy * vy + uz * vz;
      const lim = T[4] + rel * 1.5;

      if (cs >= cos(min(lim, 3))) {
        continue;
      }

      const an = acos(max(-1, min(1, cs)));
      let px = vx - cs * ux;
      let py = vy - cs * uy;
      let pz = vz - cs * uz;
      let l = sqrt(px * px + py * py + pz * pz);

      if (l < 1e-3) {
        px = FR[3];
        py = FR[4];
        pz = FR[5];
        l = 1;
      }

      px /= l;
      py /= l;
      pz /= l;
      // reparte el giro según la inercia de cada par y aplica pares opuestos
      const ex = min(0.5, an - lim);
      const Ia = (lu * lu) / (w[T[0]] + w[T[1]]);
      const Ib = (lv * lv) / (w[T[2]] + w[T[3]]);
      const ga = ((ex * Ib) / (Ia + Ib)) * lu * 0.5;
      const gb = ((ex * Ia) / (Ia + Ib)) * lv * 0.5;
      const qx = cos(an) * px - sin(an) * ux;
      const qy = cos(an) * py - sin(an) * uy;
      const qz = cos(an) * pz - sin(an) * uz;
      x[a] += px * ga;
      x[a + 1] += py * ga;
      x[a + 2] += pz * ga;
      x[b] -= px * ga;
      x[b + 1] -= py * ga;
      x[b + 2] -= pz * ga;
      x[c] -= qx * gb;
      x[c + 1] -= qy * gb;
      x[c + 2] -= qz * gb;
      x[d] += qx * gb;
      x[d + 1] += qy * gb;
      x[d + 2] += qz * gb;
    }

    for (let k = 0; k < CONE.length; k++) {
      const C = CONE[k];
      const A = C[0] * 3;
      const B = C[1] * 3;
      const D = C[2] * 3;
      const O = C[3] * 3;
      const P = C[4] * 3;

      if (!on[C[1]] || !on[C[0]]) {
        continue;
      }

      const o = C[5] * 9;
      let ax = FR[o] * C[6] + FR[o + 3] * C[7] + FR[o + 6] * C[8];
      let ay = FR[o + 1] * C[6] + FR[o + 4] * C[7] + FR[o + 7] * C[8];
      let az = FR[o + 2] * C[6] + FR[o + 5] * C[7] + FR[o + 8] * C[8];
      let l = 1 / sqrt(ax * ax + ay * ay + az * az);
      ax *= l;
      ay *= l;
      az *= l;
      const sx = (x[B] + x[D]) / 2 - x[A];
      const sy = (x[B + 1] + x[D + 1]) / 2 - x[A + 1];
      const sz = (x[B + 2] + x[D + 2]) / 2 - x[A + 2];
      const L = sqrt(sx * sx + sy * sy + sz * sz) || 1e-6;
      const c = (sx * ax + sy * ay + sz * az) / L;
      const lim = C[9] + this.coneX[k] * rel;

      if (c >= cos(lim)) {
        continue;
      }

      const px = sx / L - c * ax;
      const py = sy / L - c * ay;
      const pz = sz / L - c * az;
      l = sqrt(px * px + py * py + pz * pz);

      if (l < 1e-5) {
        continue;
      }

      l = sin(lim) / l;
      const cl = cos(lim);
      const dx = (cl * ax + px * l) * L - sx;
      const dy = (cl * ay + py * l) * L - sy;
      const dz = (cl * az + pz * l) * L - sz;
      const ox = (x[O] + x[P]) / 2;
      const oy = (x[O + 1] + x[P + 1]) / 2;
      const oz = (x[O + 2] + x[P + 2]) / 2;
      const a = min(1.6, L / (Math.hypot(x[A] - ox, x[A + 1] - oy, x[A + 2] - oz) || 1));
      this._bend(C[0], C[1], C[2], C[3], C[4], a, dx * 0.8, dy * 0.8, dz * 0.8);
    }

    for (let h = 0; h < 4; h++) {
      const C = HINGE[h];
      const O = C[0] * 3;
      const A = C[1] * 3;
      const B = C[2] * 3;
      const o = C[3] * 9;

      if (!on[C[1]]) {
        continue;
      }

      let tx = x[A] - x[O];
      let ty = x[A + 1] - x[O + 1];
      let tz = x[A + 2] - x[O + 2];
      const L1 = sqrt(tx * tx + ty * ty + tz * tz) || 1e-6;
      tx /= L1;
      ty /= L1;
      tz /= L1;
      // polo de referencia: giro mínimo del eje de reposo al actual
      const ax = FR[o] * C[4] + FR[o + 3] * C[5];
      const ay = FR[o + 1] * C[4] + FR[o + 4] * C[5];
      const az = FR[o + 2] * C[4] + FR[o + 5] * C[5];
      const fx = FR[o + 6] * C[7];
      const fy = FR[o + 7] * C[7];
      const fz = FR[o + 8] * C[7];
      const q = max(0.08, 1 + ax * tx + ay * ty + az * tz);
      const k = ((ax + tx) * fx + (ay + ty) * fy + (az + tz) * fz) / q;
      let rx = fx - k * (ax + tx);
      let ry = fy - k * (ay + ty);
      let rz = fz - k * (az + tz);
      let d = rx * tx + ry * ty + rz * tz;
      rx -= d * tx;
      ry -= d * ty;
      rz -= d * tz;
      let l = 1 / (sqrt(rx * rx + ry * ry + rz * rz) || 1);
      rx *= l;
      ry *= l;
      rz *= l;
      let sx;
      let sy;
      let sz;
      let L2 = 0;
      let Px = pole[h * 3];
      let Py = pole[h * 3 + 1];
      let Pz = pole[h * 3 + 2];
      const low = on[C[2]];

      if (low) {
        sx = x[B] - x[A];
        sy = x[B + 1] - x[A + 1];
        sz = x[B + 2] - x[A + 2];
        L2 = sqrt(sx * sx + sy * sy + sz * sz) || 1e-6;
        sx /= L2;
        sy /= L2;
        sz /= L2;
        d = sx * tx + sy * ty + sz * tz;
        const bx = d * tx - sx;
        const by = d * ty - sy;
        const bz = d * tz - sz;
        const sn = sqrt(bx * bx + by * by + bz * bz);
        const u = min(1, max(0, (sn - 0.06) / 0.25));

        if (u > 0 && bx * Px + by * Py + bz * Pz > 0) {
          Px += (bx / sn - Px) * u;
          Py += (by / sn - Py) * u;
          Pz += (bz / sn - Pz) * u;
        }
      }

      d = Px * tx + Py * ty + Pz * tz;
      Px -= d * tx;
      Py -= d * ty;
      Pz -= d * tz;
      l = sqrt(Px * Px + Py * Py + Pz * Pz);

      if (l < 1e-4) {
        Px = rx;
        Py = ry;
        Pz = rz;
      } else {
        Px /= l;
        Py /= l;
        Pz /= l;
      }

      const qx = ty * rz - tz * ry;
      const qy = tz * rx - tx * rz;
      const qz = tx * ry - ty * rx;
      const cs = Px * rx + Py * ry + Pz * rz;
      const ss = Px * qx + Py * qy + Pz * qz;
      const tw = C[8] + rel * 1.2;
      let ph = atan2(ss, cs);

      if (ph > tw || ph < -tw) {
        ph = ph > 0 ? tw : -tw;
        const c = cos(ph);
        const s = sin(ph);
        Px = rx * c + qx * s;
        Py = ry * c + qy * s;
        Pz = rz * c + qz * s;
      }

      pole[h * 3] = Px;
      pole[h * 3 + 1] = Py;
      pole[h * 3 + 2] = Pz;

      if (!low) {
        continue;
      }

      const th = max(
        0.04,
        min(C[9], atan2(-(sx * Px + sy * Py + sz * Pz), sx * tx + sy * ty + sz * tz)),
      );
      const c = cos(th);
      const s = sin(th);
      const dx = (c * tx - s * Px - sx) * L2;
      const dy = (c * ty - s * Py - sy) * L2;
      const dz = (c * tz - s * Pz - sz) * L2;

      if (dx * dx + dy * dy + dz * dz < 1e-8) {
        continue;
      }

      const f = 0.85 * (1 - rel * 0.6);
      this._bend(C[1], C[2], C[2], C[0], C[0], L2 / L1, dx * f, dy * f, dz * f);
    }
  }
  // corrección angular de 3 puntos: conserva momento lineal y (casi) angular
  _bend(A, B, D, O, P, a, dx, dy, dz) {
    const { x, w } = this;
    const db = B === D;
    const op = O === P;
    const wb = db ? w[B] : (w[B] + w[D]) / 4;
    const wo = op ? w[O] : (w[O] + w[P]) / 4;
    const b = 1 + a;
    const l = 1 / (wb + b * b * w[A] + a * a * wo);
    const kb = db ? l : l * 0.5;
    const ko = op ? l * a : l * a * 0.5;

    const f = (i, k) => {
      k *= w[i];
      i *= 3;
      x[i] += dx * k;
      x[i + 1] += dy * k;
      x[i + 2] += dz * k;
    };

    f(B, kb);

    if (!db) {
      f(D, kb);
    }

    f(A, -l * b);
    f(O, ko);

    if (!op) {
      f(P, ko);
    }
  }
  _step() {
    const { x, p, v, w, r, on, hit, vn } = this;
    const h = H;
    this.t += h;
    p.set(x);
    // rozamiento articular: músculo muerto, más firme al principio
    const jd = 1 - Math.exp(-h * (10 + this.stiff * max(0, 1 - this.t / 0.5)));

    for (let k = 0; k < 11; k++) {
      const c = k < 7 ? CONE[k] : HINGE[k - 7];
      const A = k < 7 ? c[0] : c[1];
      const B = k < 7 ? c[1] : c[2];
      const O = k < 7 ? c[4] : c[0];

      if (!on[A] || !on[B]) {
        continue;
      }

      const two = k === 2;
      const D = two ? 8 : B;
      const wb = two ? w[B] * 0.5 : w[B];
      const wo = w[O];
      const l = jd / (wb + 4 * w[A] + wo);

      for (let j = 0; j < 3; j++) {
        const e = ((v[B * 3 + j] + v[D * 3 + j]) / 2 - 2 * v[A * 3 + j] + v[O * 3 + j]) * l;
        v[B * 3 + j] -= e * wb;

        if (two) {
          v[D * 3 + j] -= e * wb;
        }

        v[A * 3 + j] += 2 * e * w[A];
        v[O * 3 + j] -= e * wo;
      }
    }

    for (let k = 0; k < 2; k++) {
      const A = k ? 12 : 10;
      const B = k ? 20 : 19;
      const O = k ? 11 : 9;

      if (!on[A] || !on[B]) {
        continue;
      }

      const wb = w[B];
      const wo = w[O];
      const l = (jd * 0.8) / (wb + 4 * w[A] + wo);

      for (let j = 0; j < 3; j++) {
        const e = (v[B * 3 + j] - 2 * v[A * 3 + j] + v[O * 3 + j]) * l;
        v[B * 3 + j] -= e * wb;
        v[A * 3 + j] += 2 * e * w[A];
        v[O * 3 + j] -= e * wo;
      }
    }

    const late = max(0, this.ground - 0.9);
    const air = Math.exp(-h * (0.25 + late * 5));

    for (let i = 0; i < N; i++) {
      const k = i * 3;
      hit[i] = 0;

      if (!on[i]) {
        continue;
      }

      v[k + 1] -= G * h;
      let a = v[k] * air;
      let b = v[k + 1] * air;
      let c = v[k + 2] * air;
      const l = a * a + b * b + c * c;

      if (l > 484) {
        const f = 22 / sqrt(l);
        a *= f;
        b *= f;
        c *= f;
      }

      v[k] = a;
      v[k + 1] = b;
      v[k + 2] = c;
      vn[i] = b;
      x[k] += a * h;
      x[k + 1] += b * h;
      x[k + 2] += c * h;
    }

    const D = DIST;
    const dl = this.dl;
    const RG = RANGE;
    const rg = this.rg;

    for (let it = 0; it < IT; it++) {
      this._limits();

      if (it === 1) {
        if (this.tools.R) {
          this._wrist(2, 19);
        }

        if (this.tools.L) {
          this._wrist(3, 20);
        }
      }

      if (it < 3) {
        for (let k = 0; k < RG.length; k += 4) {
          const a = RG[k];
          const b = RG[k + 1];

          if (!on[a] || !on[b]) {
            continue;
          }

          this._range(a, b, rg[k / 2], rg[k / 2 + 1], 0.7);
        }

        if (it === 1) {
          for (let k = 0; k < SEP.length; k += 3) {
            const a = SEP[k];
            const b = SEP[k + 1];

            if (on[a] && on[b]) {
              this._range(a, b, (r[a] + r[b]) * SEP[k + 2], 9, 0.35);
            }
          }
        }
      }

      for (let u = 0; u < 2; u++) {
        for (let k = 0; k < D.length; k += 2) {
          const a = D[k];
          const b = D[k + 1];

          if (!on[a] || !on[b]) {
            continue;
          }

          const i = a * 3;
          const j = b * 3;
          const X = x[j] - x[i];
          const Y = x[j + 1] - x[i + 1];
          const Z = x[j + 2] - x[i + 2];
          const l = sqrt(X * X + Y * Y + Z * Z) || 1e-6;
          const wa = w[a];
          const wb = w[b];
          const f = (l - dl[k / 2]) / (l * (wa + wb));
          x[i] += X * f * wa;
          x[i + 1] += Y * f * wa;
          x[i + 2] += Z * f * wa;
          x[j] -= X * f * wb;
          x[j + 1] -= Y * f * wb;
          x[j + 2] -= Z * f * wb;
        }
      }

      for (let i = 0; i < N; i++) {
        if (on[i] && x[i * 3 + 1] < r[i]) {
          x[i * 3 + 1] = r[i];
          hit[i] = 1;
        }
      }

      if (it === 1 && (this.tick = (this.tick || 0) + 1) & 1) {
        this._walls();
      }
    }

    // velocidades, rebote mínimo y rozamiento de Coulomb
    let e = 0;
    let gr = 0;
    const ih = 1 / h;

    for (let i = 0; i < N; i++) {
      if (!on[i]) {
        continue;
      }

      const k = i * 3;
      let a = (x[k] - p[k]) * ih;
      let b = (x[k + 1] - p[k + 1]) * ih;
      let c = (x[k + 2] - p[k + 2]) * ih;

      if (hit[i]) {
        gr++;
        const im = max(0, -vn[i]);

        if (b > im * 0.08) {
          b = im * 0.08;
        }

        const l = sqrt(a * a + c * c);
        const fr = 0.75 * (im + G * h * 1.6);
        const f = l > fr ? 1 - fr / l : 0;
        a *= f;
        c *= f;
        b = abs(b) < 0.02 ? 0 : b;
      }

      v[k] = a;
      v[k + 1] = b;
      v[k + 2] = c;
      e += MASS[i] * (a * a + b * b + c * c);
    }

    if (gr) {
      this.ground += h;
    }

    this.still = e < 0.035 ? this.still + h : max(0, this.still - h * 0.5);

    if (this.still > 0.18 || this.ground > 1.7) {
      this.settled = true;
      v.fill(0);
      p.set(x);
    }
  }
  _range(a, b, lo, hi, k) {
    const { x, w } = this;
    const i = a * 3;
    const j = b * 3;
    const X = x[j] - x[i];
    const Y = x[j + 1] - x[i + 1];
    const Z = x[j + 2] - x[i + 2];
    const q = X * X + Y * Y + Z * Z;

    if (q >= lo * lo && q <= hi * hi) {
      return;
    }

    const l = sqrt(q) || 1e-6;
    const wa = w[a];
    const wb = w[b];
    const f = (k * (l - (l < lo ? lo : hi))) / (l * (wa + wb));
    x[i] += X * f * wa;
    x[i + 1] += Y * f * wa;
    x[i + 2] += Z * f * wa;
    x[j] -= X * f * wb;
    x[j + 1] -= Y * f * wb;
    x[j + 2] -= Z * f * wb;
  }
  _walls() {
    const { x, r, on, colliders: C } = this;
    // hasta el pie del muro: un brazo puede apoyarse en el pretil, el cuerpo no lo cruza
    const Bx = Math.min(this.bounds, CFG.hx) + 0.3;
    const Bz = Math.min(this.bounds, CFG.hz) + 0.3;
    const cut = CFG.cut ? CFG.cut + 0.3 : 0;
    const cx = x[6];
    const cz = x[8];

    for (let i = 0; i < N; i++) {
      if (!on[i]) {
        continue;
      }

      const k = i * 3;
      const m = Bx - r[i];
      const mz = Bz - r[i];

      if (x[k] > m) {
        x[k] = m;
      } else if (x[k] < -m) {
        x[k] = -m;
      }

      if (x[k + 2] > mz) {
        x[k + 2] = mz;
      } else if (x[k + 2] < -mz) {
        x[k + 2] = -mz;
      }

      if (cut) {
        const d = -(x[k] + x[k + 2]) * Math.SQRT1_2 - cut + r[i];

        if (d > 0) {
          x[k] += d * Math.SQRT1_2;
          x[k + 2] += d * Math.SQRT1_2;
        }
      }
    }

    if (C) {
      for (let c = 0; c < C.length; c++) {
        const o = C[c];
        const X = cx - o.x;
        const Z = cz - o.z;
        const q = o.r + 2.2 * this.s;

        if (X * X + Z * Z > q * q) {
          continue;
        }

        for (let i = 0; i < N; i++) {
          if (!on[i]) {
            continue;
          }

          const k = i * 3;
          const a = x[k] - o.x;
          const b = x[k + 2] - o.z;
          const R = o.r + r[i] * 0.8;
          const d = a * a + b * b;

          if (d < R * R) {
            const l = sqrt(d) || 1e-3;
            const f = R / l;
            x[k] = o.x + a * f;
            x[k + 2] = o.z + b * f;
          }
        }
      }
    }
  }
  /** congela ya: coste cero hasta push()/sever() */
  freeze() {
    if (this.active && !this.settled) {
      this.settled = true;
      this.v.fill(0);
      this.p.set(this.x);
    }
  }
  update(dt) {
    if (!this.active || this.frozen) {
      return;
    }

    if (!this.settled && dt > 0) {
      this.acc += min(dt, MAXSTEP * H);

      while (this.acc >= H && !this.settled) {
        this.acc -= H;
        this._step();
      }
    }

    let x = this.x;

    if (!this.settled) {
      const u = this.acc / H;
      const p = this.p;

      for (let i = 0; i < N * 3; i++) {
        RP[i] = p[i] + (x[i] - p[i]) * u;
      }

      x = RP;
    } else {
      this.frozen = true;
    }

    this._write(x);
  }
  // segundo eje del segmento distal de una bisagra: se mantiene perpendicular aunque el codo pase de 90 grados (antes el antebrazo se volteaba)
  _low(x, h) {
    const C = HINGE[h];
    const O = C[0] * 3;
    const A = C[1] * 3;
    const B = C[2] * 3;
    const p = this.pole;
    let tx = x[A] - x[O];
    let ty = x[A + 1] - x[O + 1];
    let tz = x[A + 2] - x[O + 2];
    let l = 1 / (sqrt(tx * tx + ty * ty + tz * tz) || 1);
    tx *= l;
    ty *= l;
    tz *= l;
    let fx = x[B] - x[A];
    let fy = x[B + 1] - x[A + 1];
    let fz = x[B + 2] - x[A + 2];
    l = 1 / (sqrt(fx * fx + fy * fy + fz * fz) || 1);
    fx *= l;
    fy *= l;
    fz *= l;
    const X = p[h * 3];
    const Y = p[h * 3 + 1];
    const Z = p[h * 3 + 2];
    const c = fx * tx + fy * ty + fz * tz;
    const s = -(fx * X + fy * Y + fz * Z);
    LW[0] = c * X + s * tx;
    LW[1] = c * Y + s * ty;
    LW[2] = c * Z + s * tz;
    LW[3] = fx;
    LW[4] = fy;
    LW[5] = fz;
  }
  // giro del arma en el antebrazo: pronosupinacion real, sin dar vueltas
  _wrist(h, tip) {
    const { x, on, w } = this;

    if (!on[tip]) {
      return;
    }

    const C = HINGE[h];
    const B = C[2] * 3;
    const T = tip * 3;
    this._low(x, h);
    let ax = x[T] - x[B];
    let ay = x[T + 1] - x[B + 1];
    let az = x[T + 2] - x[B + 2];
    const [qx, qy, qz, fx, fy, fz] = LW;
    const k = ax * fx + ay * fy + az * fz;
    ax -= k * fx;
    ay -= k * fy;
    az -= k * fz;
    const r = sqrt(ax * ax + ay * ay + az * az);

    if (r < 1e-3) {
      return;
    }

    const sg = (h === 2 ? this.tools.R : this.tools.L) < 0 ? 1 : -1;
    const zx = qx * sg;
    const zy = qy * sg;
    const zz = qz * sg;
    const ux = fy * zz - fz * zy;
    const uy = fz * zx - fx * zz;
    const uz = fx * zy - fy * zx;
    const lim = 1.5 + max(0, 1 - this.t / 0.35) * 1.6;
    const a = atan2(ax * ux + ay * uy + az * uz, ax * zx + ay * zy + az * zz);

    if (a < lim && a > -lim) {
      return;
    }

    const b = a > 0 ? lim : -lim;
    const c = cos(b) * r;
    const s = sin(b) * r;
    const g = 0.7;
    const sh = (w[C[2]] / (w[C[2]] + w[tip])) * 0.5;
    const dx = (zx * c + ux * s - ax) * g;
    const dy = (zy * c + uy * s - ay) * g;
    const dz = (zz * c + uz * s - az) * g;
    x[T] += dx * (1 - sh);
    x[T + 1] += dy * (1 - sh);
    x[T + 2] += dz * (1 - sh);
    x[B] -= dx * sh;
    x[B + 1] -= dy * sh;
    x[B + 2] -= dz * sh;
  }
  // bases por hueso a partir de las partículas; llama f(hueso, índice) con el resultado en bq
  _bases(x, f) {
    this._frames(x);
    const F = FR;
    const P = this.pole;

    const S = (b, a, c, px, py, pz) => {
      const i = BI[b];

      if (this.skip[i]) {
        return;
      }

      a *= 3;
      c *= 3;
      basis(x[c] - x[a], x[c + 1] - x[a + 1], x[c + 2] - x[a + 2], px, py, pz);
      f(b, i);
    };

    basis(F[0], F[1], F[2], F[3], F[4], F[5]);
    f('hips', BI.hips);
    S('spine', 2, 3, F[6] + F[15], F[7] + F[16], F[8] + F[17]);

    if (!this.skip[BI.chest]) {
      basis(F[9], F[10], F[11], F[12], F[13], F[14]);
      f('chest', BI.chest);
    }

    if (!this.skip[BI.neck]) {
      const X = (x[21] + x[24]) / 2 - x[18];
      const Y = (x[22] + x[25]) / 2 - x[19];
      const Z = (x[23] + x[26]) / 2 - x[20];
      basis(x[24] - x[21], x[25] - x[22], x[26] - x[23], X, Y, Z);
      f('neck', BI.neck);
      f('head', BI.head);
    }

    S('uaR', 4, 9, P[6], P[7], P[8]);
    S('uaL', 5, 11, P[9], P[10], P[11]);
    this._low(x, 2);
    S('laR', 9, 10, LW[0], LW[1], LW[2]);

    if (!this.tools.R) {
      S('haR', 10, 19, LW[0], LW[1], LW[2]);
    }

    this._low(x, 3);
    S('laL', 11, 12, LW[0], LW[1], LW[2]);

    if (!this.tools.L) {
      S('haL', 12, 20, LW[0], LW[1], LW[2]);
    }

    if (this.tools.R) {
      S('haR', 10, 19, x[30] - x[27], x[31] - x[28], x[32] - x[29]);
    }

    if (this.tools.L) {
      S('haL', 12, 20, x[36] - x[33], x[37] - x[34], x[38] - x[35]);
    }

    S('ulR', 0, 13, P[0], P[1], P[2]);
    S('ulL', 1, 15, P[3], P[4], P[5]);
    this._low(x, 0);
    S('llR', 13, 14, LW[0], LW[1], LW[2]);
    this._low(x, 1);
    S('llL', 15, 16, LW[0], LW[1], LW[2]);
    S('ftR', 14, 17, x[39] - x[42], x[40] - x[43], x[41] - x[44]);
    S('ftL', 16, 18, x[45] - x[48], x[46] - x[49], x[47] - x[50]);
  }
  _write(x) {
    const { rig } = this;
    const { B, root, model } = rig;
    const Q = root.quaternion;
    this._bases(
      x,
      (this._wf ||= (b, i) => {
        mul(WQ, i * 4, bq, 0, this.M, i * 4);
      }),
    );

    {
      const h = this.ho;
      rot(WQ, BI.hips * 4, h[0], h[1], h[2]);
      const X = (x[0] + x[3]) / 2 + T3[0];
      const Y = (x[1] + x[4]) / 2 + T3[1];
      const Z = (x[2] + x[5]) / 2 + T3[2];

      if (this.followRoot) {
        root.position.x = X;
        root.position.z = Z;
      }

      RQ[0] = -Q.x;
      RQ[1] = -Q.y;
      RQ[2] = -Q.z;
      RQ[3] = Q.w;
      rot(RQ, 0, X - root.position.x, Y - root.position.y, Z - root.position.z);
      const s = 1 / model.scale.x;
      B.hips.position.set(
        (T3[0] - model.position.x) * s,
        (T3[1] - model.position.y) * s,
        (T3[2] - model.position.z) * s,
      );
    }

    for (let i = 0; i < NB; i++) {
      const o = B[BONES[i]];
      const k = PI_[i];
      const b = BONES[i];
      const q = o.quaternion;

      if (b === 'shR' || b === 'shL' || this.skip[i]) {
        bq[0] = q.x;
        bq[1] = q.y;
        bq[2] = q.z;
        bq[3] = q.w;

        if (k >= 0) {
          mul(WQ, i * 4, WQ, k * 4, bq, 0);
        }

        continue;
      }

      if (k >= 0) {
        RQ[0] = -WQ[k * 4];
        RQ[1] = -WQ[k * 4 + 1];
        RQ[2] = -WQ[k * 4 + 2];
        RQ[3] = WQ[k * 4 + 3];
      } else {
        RQ[0] = -Q.x;
        RQ[1] = -Q.y;
        RQ[2] = -Q.z;
        RQ[3] = Q.w;
      }

      mul(bq, 0, RQ, 0, WQ, i * 4);
      const l = 1 / (Math.hypot(bq[0], bq[1], bq[2], bq[3]) || 1);
      q.set(bq[0] * l, bq[1] * l, bq[2] * l, bq[3] * l);
    }

    twistForearm(rig);
  }
  stop() {
    this.active = false;
  }
  sever(b) {
    for (const i of CUT[b] || []) {
      this.on[i] = 0;
    }

    for (const k of SKIP[b] || []) {
      this.skip[BI[k]] = 1;
    }

    this.frozen = false;

    if (this.settled) {
      this.settled = false;
      this.still = 0;
      this.ground = 1;
    }
  }
  get facingUp() {
    this._frames(this.x);
    const c = this.on[4] ? FR[16] * 1.4 : 0;
    return c + FR[7] > 0;
  }
  /** rotation.y que debe tener root para que el clip getup_* case con el cuerpo tumbado */
  get heading() {
    const x = this.x;
    const a = this.on[6] ? 6 : 2;
    const m = this.facingUp ? -1 : 1;
    return atan2((x[a * 3] - (x[0] + x[3]) / 2) * m, (x[a * 3 + 2] - (x[2] + x[5]) / 2) * m);
  }
  /** ya tocó el suelo con el tronco */
  get grounded() {
    return this.x[7] < this.r[2] * 2.2 || this.x[10] < this.r[3] * 2;
  }
  get speed() {
    const v = this.v;
    return Math.hypot(v[6], v[7], v[8]);
  }
  hipsPos(out) {
    const x = this.x;
    return out.set((x[0] + x[3]) / 2, (x[1] + x[4]) / 2, (x[2] + x[5]) / 2);
  }
  /** Termina el ragdoll y guarda la pose mundial de los huesos para fundirla con la animación (llamar DESPUÉS de recolocar root). */
  release(dur = 0.35) {
    this.active = false;
    this.blending = true;
    this.bt = 0;
    this.bd = dur;
    const { rig, cap } = this;
    const { B } = rig;
    this._write(this.x);

    for (let i = 0; i < NB; i++) {
      const q = B[BONES[i]].quaternion;
      cap[i * 4] = q.x;
      cap[i * 4 + 1] = q.y;
      cap[i * 4 + 2] = q.z;
      cap[i * 4 + 3] = q.w;
    }

    const p = B.hips.position;
    this.last ||= new Float64Array(NB * 4);
    this.last.set(cap);
    this.capH[0] = p.x;
    this.capH[1] = p.y;
    this.capH[2] = p.z;
  }
  blend(dt) {
    if (!this.blending) {
      return;
    }

    this.bt += dt;
    let u = this.bt / this.bd;

    if (u >= 1) {
      this.blending = false;
      return;
    }

    u = u * u * (3 - 2 * u);
    const {
      rig: { B },
      cap,
      capH,
    } = this;

    for (let i = 0; i < NB; i++) {
      const q = B[BONES[i]].quaternion;
      const k = i * 4;
      const L = this.last; // el signo se decide una vez y se conserva: si el giro ronda 180 grados no cambia de lado a mitad del fundido
      let sx = q.x;
      let sy = q.y;
      let sz = q.z;
      let sw = q.w;

      if (sx * L[k] + sy * L[k + 1] + sz * L[k + 2] + sw * L[k + 3] < 0) {
        sx = -sx;
        sy = -sy;
        sz = -sz;
        sw = -sw;
      }

      L[k] = sx;
      L[k + 1] = sy;
      L[k + 2] = sz;
      L[k + 3] = sw;
      const d = max(-1, min(1, cap[k] * sx + cap[k + 1] * sy + cap[k + 2] * sz + cap[k + 3] * sw));
      const th = acos(d);
      const sn = sin(th);
      let a = 1 - u;
      let b = u;

      if (sn > 0.02) {
        a = sin((1 - u) * th) / sn;
        b = sin(u * th) / sn;
      }

      q.set(
        cap[k] * a + sx * b,
        cap[k + 1] * a + sy * b,
        cap[k + 2] * a + sz * b,
        cap[k + 3] * a + sw * b,
      ).normalize();
    }

    const p = B.hips.position;
    p.set(
      capH[0] + (p.x - capH[0]) * u,
      capH[1] + (p.y - capH[1]) * u,
      capH[2] + (p.z - capH[2]) * u,
    );
  }
  /** pose actual de los huesos como vector POSE de rig.js (espacio del modelo) */
  capturePose(out) {
    const { rig } = this;
    const { B, J, model, root } = rig;
    this._fk();
    const s = 1 / model.scale.x;
    const Q = root.quaternion;

    const mp = (i, o) => {
      RQ[0] = -Q.x;
      RQ[1] = -Q.y;
      RQ[2] = -Q.z;
      RQ[3] = Q.w;
      rot(
        RQ,
        0,
        WP[i * 3] - root.position.x,
        WP[i * 3 + 1] - root.position.y,
        WP[i * 3 + 2] - root.position.z,
      );
      o[0] = (T3[0] - model.position.x) * s;
      o[1] = (T3[1] - model.position.y) * s;
      o[2] = (T3[2] - model.position.z) * s;
      return o;
    };

    const md = (i, x, y, z) => {
      rot(WQ, i * 4, x, y, z);
      RQ[0] = -Q.x;
      RQ[1] = -Q.y;
      RQ[2] = -Q.z;
      RQ[3] = Q.w;
      rot(RQ, 0, T3[0], T3[1], T3[2]);
      return [T3[0], T3[1], T3[2]];
    };

    const put = (k, a) => {
      for (let j = 0; j < a.length; j++) {
        out[OFF[k] + j] = a[j];
      }
    };

    const eu = (q) => {
      _e.setFromQuaternion(q, 'XYZ');

      const w = (a) => {
        a %= 6.283185;
        return a > Math.PI ? a - 6.283185 : a < -Math.PI ? a + 6.283185 : a;
      };

      const a = [_e.x, _e.y, _e.z];
      const b = [w(_e.x + Math.PI), w(Math.PI - _e.y), w(_e.z + Math.PI)];
      const n = (t) => abs(t[0]) * 0.6 + abs(t[1]) + abs(t[2]);
      return n(a) <= n(b) ? a : b;
    };

    const h = B.hips.position;
    put('hip', [h.x - J.hips.x, h.y - J.hips.y, h.z - J.hips.z]);
    put('hipR', eu(B.hips.quaternion));
    put('spR', eu(B.spine.quaternion));
    put('chR', eu(B.chest.quaternion));
    put('hdR', eu(_q.copy(B.neck.quaternion).multiply(B.head.quaternion)));

    for (const S of 'RL') {
      const L = (a, b, c, z) => {
        const A = mp(BI[a], []);
        const M = mp(BI[b], []);
        const C = mp(BI[c], []);
        const d = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        const l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
        const k = ((M[0] - A[0]) * d[0] + (M[1] - A[1]) * d[1] + (M[2] - A[2]) * d[2]) / l;
        const e = [M[0] - A[0] - d[0] * k, M[1] - A[1] - d[1] * k, M[2] - A[2] - d[2] * k];
        const m = Math.hypot(...e);
        return [C, m > 0.02 ? e.map((t) => t / m) : md(BI[a], 0, 0, z)];
      };

      const [ha, el] = L('ua' + S, 'la' + S, 'ha' + S, -1);
      put('h' + S, ha);
      put('e' + S, el);
      put('d' + S, md(BI['ha' + S], 0, 0, 1));
      const [ft, kn] = L('ul' + S, 'll' + S, 'ft' + S, 1);
      ft[1] -= J['ft' + S].y;
      put('f' + S, ft);
      put('k' + S, kn);
      const i = BI['ft' + S] * 4;
      _q.set(WQ[i], WQ[i + 1], WQ[i + 2], WQ[i + 3]).premultiply(_q2.copy(Q).invert());
      _e.setFromQuaternion(_q, 'YXZ');
      put('a' + S, [_e.x, _e.y]);
      _e.order = 'XYZ';
    }

    _v.set(0, 0, 1).applyQuaternion(rig.shield.quaternion);
    put('sN', md(BI.laL, _v.x, _v.y, _v.z));
    return out;
  }
}

const RQ = new Float64Array(4);

/** topes codo-punta segun haya arma (35..100 grados respecto del antebrazo) o mano vacia (0..60) */
function w19(o) {
  const S = o.s;
  const J = o.rig.J;

  for (const [i, s] of [
    [2, 'R'],
    [3, 'L'],
  ]) {
    const l = J['la' + s].distanceTo(J['ha' + s]) * S;
    const t = abs(o.tools[s]) || 0.1 * S;
    const neg = o.tools[s] < 0;
    const d = (a) => sqrt(l * l + t * t + 2 * l * t * cos(a));
    o.rg[i * 2] = neg ? d(2.54) : o.tools[s] ? d(1.75) : d(1.05);
    o.rg[i * 2 + 1] = neg ? d(1.39) : o.tools[s] ? d(0.6) : 9;
  }
}

/** lista de partículas y utilidades solo para pruebas */
export const _debug = { I, DIST, HINGE, CONE, N };
