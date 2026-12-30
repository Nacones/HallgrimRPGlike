// GESTOS: clips escritos como se mueve un cuerpo, no como una fila de poses.
// Cada parte tiene sus propios tiempos; la cadera arranca, el tronco la sigue, el brazo cuelga del pecho y el arma llega al final.
// Los pies pisan en el mundo: un paso despega, vuela y aterriza, y entre pasos el pie no se mueve.
import * as THREE from 'three';
import { POSE_N, toVec } from './rig.js';

const { sin, cos, min, max, abs, hypot, atan2, asin, PI, ceil } = Math;
const RAD = PI / 180;
const HZ = 120;
const clamp = (x, a, b) => min(b, max(a, x));

// articulaciones de los campeones en reposo (metros)
export const HIP = new THREE.Vector3(0, 1.083, 0);
const SPINE = new THREE.Vector3(0, 0.118, 0);
const CHEST = new THREE.Vector3(0, 0.169, 0);
const NECK = new THREE.Vector3(0, 0.15, 0);
export const SHOULDER = [
  new THREE.Vector3(-0.217, 0.152, 0.005),
  new THREE.Vector3(0.217, 0.152, 0.005),
];
const REACH = 0.545;

/** Curva por claves [t, a, b, c…] con tiempos desiguales. Pasa por las claves sin frenar y solo se aquieta en los extremos. */
export function track(keys) {
  const n = keys.length;
  const w = keys[0].length - 1;
  const T = keys.map((k) => k[0]);
  const M = keys.map((_, i) =>
    Array.from({ length: w }, (_q, j) => {
      if (n < 2) {
        return 0;
      }

      const s = (a) => (keys[a + 1][j + 1] - keys[a][j + 1]) / (T[a + 1] - T[a]);

      if (i === 0 || i === n - 1) {
        return 0;
      }

      const a = s(i - 1);
      const b = s(i);

      if (a * b <= 0) {
        return 0;
      }

      const h0 = T[i] - T[i - 1];
      const h1 = T[i + 1] - T[i];
      const m = (a * h1 + b * h0) / (h0 + h1);
      return Math.sign(m) * min(abs(m), 3 * min(abs(a), abs(b)));
    }),
  );

  return (t, out = []) => {
    if (t <= T[0] || n < 2) {
      for (let j = 0; j < w; j++) {
        out[j] = keys[0][j + 1];
      }

      return out;
    }

    if (t >= T[n - 1]) {
      for (let j = 0; j < w; j++) {
        out[j] = keys[n - 1][j + 1];
      }

      return out;
    }

    let i = 0;

    while (t > T[i + 1]) {
      i++;
    }

    const h = T[i + 1] - T[i];
    const u = (t - T[i]) / h;
    const u2 = u * u;
    const u3 = u2 * u;

    for (let j = 0; j < w; j++) {
      out[j] =
        (2 * u3 - 3 * u2 + 1) * keys[i][j + 1] +
        (u3 - 2 * u2 + u) * h * M[i][j] +
        (3 * u2 - 2 * u3) * keys[i + 1][j + 1] +
        (u3 - u2) * h * M[i + 1][j];
    }

    return out;
  };
}

const E = new THREE.Euler();
const Q = () => new THREE.Quaternion();
const V = () => new THREE.Vector3();

/** marco del pecho para una cadera y un tronco dados */
export function chestFrame(hip, hipR, spR, chR, f = { o: V(), q: Q() }) {
  const q = f.q.setFromEuler(E.set(hipR[0], hipR[1], hipR[2]));
  const o = f.o.copy(HIP).add(new THREE.Vector3(hip[0], hip[1], hip[2]));
  o.add(SPINE.clone().applyQuaternion(q));
  q.multiply(Q().setFromEuler(E.set(spR[0], spR[1], spR[2])));
  o.add(CHEST.clone().applyQuaternion(q));
  q.multiply(Q().setFromEuler(E.set(chR[0], chR[1], chR[2])));
  return f;
}

const cyl = (v) => [atan2(-v.x, v.z) / RAD, v.y, hypot(v.x, v.z)];
const dirOf = (az, el) =>
  new THREE.Vector3(-sin(az * RAD) * cos(el * RAD), sin(el * RAD), cos(az * RAD) * cos(el * RAD));
const angOf = (v) => {
  const l = v.length() || 1;
  return [atan2(-v.x, v.z) / RAD, asin(clamp(v.y / l, -1, 1)) / RAD];
};

/** Una pose clásica (manos en el modelo) vista desde el pecho: sirve para empezar y acabar un gesto justo en la guardia. */
export function fromPose(p) {
  const f = chestFrame(p.hip, p.hipR, p.spR, p.chR);
  const iq = f.q.clone().invert();
  const neck = NECK.clone().applyQuaternion(f.q).add(f.o);
  const pt = (a) => new THREE.Vector3(...a).sub(neck).applyQuaternion(iq);
  const vec = (a) => new THREE.Vector3(...a).applyQuaternion(iq);
  return {
    hip: p.hip,
    pel: p.hipR,
    tor: [p.spR[0] + p.chR[0], p.spR[1] + p.chR[1], p.spR[2] + p.chR[2]],
    gaze: [
      p.hdR[0] + p.hipR[0] + p.spR[0] + p.chR[0],
      p.hdR[1] + p.hipR[1] + p.spR[1] + p.chR[1],
      p.hdR[2],
    ],
    hR: cyl(pt(p.hR)),
    hL: cyl(pt(p.hL)),
    dR: angOf(vec(p.dR)),
    sN: angOf(vec(p.sN)),
    dL: hypot(...(p.dL || [0])) > 0.01 ? angOf(vec(p.dL)) : null,
    eR: vec(p.eR).toArray(),
    eL: vec(p.eL).toArray(),
    fR: [p.fR[0], p.fR[2], p.aR[1]],
    fL: [p.fL[0], p.fL[2], p.aL[1]],
  };
}

/**
 * Hornea un gesto a un clip denso.
 * g = { dur, base, hip, pel, tor, gaze, hR, dR, eR, hL, sN, eL, tR, tL, steps:{R,L}, events, free, lunge, … }
 *  hip  [t,x,y,z]        desplazamiento de la cadera
 *  pel  [t,x,y,z]        giro de la pelvis
 *  tor  [t,x,y,z]        giro del tronco respecto de la pelvis
 *  gaze [t,x,y,z]        hacia dónde mira la cabeza, en el modelo
 *  hR/hL [t,az,y,r]      mano respecto del pecho: azimut en grados (+ a su derecha), altura y distancia
 *  dR/sN [t,az,el]       hoja / cara del escudo respecto del pecho
 *  tR/tL [t,pitch,yaw]   talón y giro de cada pie sobre la punta
 *  steps.R/L [t0,t1,x,z,alto]  pasos
 *  pR/pL [t,x,y,z]       en vez de pasos: los pies van con el cuerpo (deslizamientos y saltos)
 */
export function gesture(g) {
  const B = g.base;
  const K = {};

  for (const k of ['hip', 'pel', 'tor', 'gaze', 'hR', 'hL', 'eR', 'eL']) {
    K[k] = track(g[k] || [[0, ...B[k]]]);
  }

  // las direcciones viajan por la esfera, no por sus ángulos: así no hay tirones al pasar sobre la cabeza
  for (const k of B.dL ? ['dR', 'sN', 'dL'] : ['dR', 'sN']) {
    const f = track((g[k] || [[0, ...B[k]]]).map(([t, az, el]) => [t, ...dirOf(az, el).toArray()]));
    K[k] = (t) => new THREE.Vector3(...f(t)).normalize();
  }

  for (const s of 'RL') {
    K['t' + s] = track(g['t' + s] || [[0, 0, B['f' + s][2]]]);
  }

  const fly = !!g.pR;

  if (fly) {
    K.pR = track(g.pR);
    K.pL = track(g.pL);
  }

  const nf = ceil(g.dur * HZ) + 1;
  const D = new Float32Array(nf * POSE_N);
  const f = { o: V(), q: Q() };

  for (let i = 0; i < nf; i++) {
    const t = (i / (nf - 1)) * g.dur;
    const hip = K.hip(t);
    const pel = K.pel(t);
    const a = K.tor(t);
    const b = K.tor(t - 0.014); // el pecho llega un instante después que la cintura
    const spR = [a[0] * 0.5, a[1] * 0.42, a[2] * 0.5];
    const chR = [b[0] * 0.5, b[1] * 0.58, b[2] * 0.5];
    const gz = K.gaze(t);
    chestFrame(hip, pel, spR, chR, f);
    const neck = NECK.clone().applyQuaternion(f.q).add(f.o);
    const hand = (k, side) => {
      const c = K[k](t);
      const v = new THREE.Vector3(-sin(c[0] * RAD) * c[2], c[1], cos(c[0] * RAD) * c[2]);
      const s = SHOULDER[side].clone().sub(NECK);
      const d = v.sub(s);
      const l = d.length();

      if (l > REACH - 0.06) {
        d.multiplyScalar((REACH - 0.06 * Math.exp(-(l - REACH + 0.06) / 0.06)) / l);
      }

      return d.add(s).applyQuaternion(f.q).add(neck).toArray();
    };
    const dir = (k) => K[k](t).applyQuaternion(f.q).toArray();
    const hint = (k) => new THREE.Vector3(...K[k](t)).applyQuaternion(f.q).toArray();
    const tr = K.tR(t);
    const tl = K.tL(t);
    const yaw = pel[1] + a[1];
    D.set(
      toVec({
        hip,
        hipR: pel,
        spR,
        chR,
        hdR: [clamp(gz[0] - pel[0] - a[0], -0.75, 0.6), clamp(gz[1] - yaw, -1.15, 1.15), gz[2]],
        hR: hand('hR', 0),
        dR: dir('dR'),
        eR: hint('eR'),
        hL: hand('hL', 1),
        dL: B.dL ? dir('dL') : [0, 0, 0],
        eL: hint('eL'),
        sN: dir('sN'),
        fR: fly ? K.pR(t) : [B.fR[0], 0, B.fR[1]],
        fL: fly ? K.pL(t) : [B.fL[0], 0, B.fL[1]],
        aR: tr,
        aL: tl,
        kR: g.kR || [-0.4, 0, 1],
        kL: g.kL || [0.25, 0, 1],
      }),
      i * POSE_N,
    );
  }

  return {
    dur: g.dur,
    dense: D,
    reach: false,
    nf,
    events: g.events,
    free: g.free,
    loop: g.loop,
    from: g.from,
    lunge: g.lunge,
    soft: g.soft,
    hands: g.hands,
    twirl: g.twirl,
    recoil: g.recoil,
    fade: g.fade,
    steps: !fly && {
      home: [B.fR, B.fL],
      R: g.steps?.R || [],
      L: g.steps?.L || [],
    },
  };
}
