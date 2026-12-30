// GOLPES CAPTURADOS: animaciones completas (src/data/capturas-data.js) adaptadas a cada héroe.
// La captura pone el cuerpo; aquí se ajusta al esqueleto del campeón, a su arma, a los tiempos del juego y a lo que avanza el golpe.
import * as THREE from 'three';
import { CAPTURAS } from '../data/capturas-data.js';
import { NEUTRAL, OFF, POSE_N, mirrorPose, toVec } from './rig.js';
import { HIP, SHOULDER, chestFrame, track } from './gesture.js';
import { travelled } from './steps.js';

const { min, max, abs, hypot, atan2, ceil, floor, round, PI } = Math;
const HZ = 120;
const REACH = 0.545;
const HIP_X = 0.11;
const clamp = (x, a, b) => min(b, max(a, x));
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// dónde empieza cada dato dentro de un fotograma
const AT = { hip: 0, qH: 3, qS: 7, qC: 11, qN: 15 };
const ARM = 19;
const SIDE = 22;
const IN = { w: 0, e: 3, d: 6, u: 9, foot: 12, qF: 15, knee: 19 };

const open = new Map();

function frames(name) {
  let o = open.get(name);

  if (!o) {
    const c = CAPTURAS[name];
    const b = atob(c.q);
    o = { n: c.n, w: c.w, dur: c.dur, D: new Float32Array(c.n * c.w) };

    for (let j = 0; j < c.w; j++) {
      const k = (c.hi[j] - c.lo[j]) / 65535;

      for (let i = 0; i < c.n; i++) {
        const a = (j * c.n + i) * 2;
        o.D[i * c.w + j] = c.lo[j] + (b.charCodeAt(a) | (b.charCodeAt(a + 1) << 8)) * k;
      }
    }

    open.set(name, o);
  }

  return o;
}

/** fotograma en el instante t (curva por cuatro puntos) */
function look(c, t, out) {
  const { D, n, w } = c;
  const x = clamp(t / c.dur, 0, 1) * (n - 1);
  const i = min(n - 2, floor(x));
  const u = x - i;
  const a = max(0, i - 1) * w;
  const b = i * w;
  const e = b + w;
  const d = min(n - 1, i + 2) * w;

  for (let j = 0; j < w; j++) {
    const m0 = (D[e + j] - D[a + j]) / 2;
    const m1 = (D[d + j] - D[b + j]) / 2;
    const s = D[e + j] - D[b + j];
    out[j] = D[b + j] + u * (m0 + u * (3 * s - 2 * m0 - m1 + u * (m0 + m1 - 2 * s)));
  }

  return out;
}

const E = new THREE.Euler();

/** ángulos XYZ del giro q, seguidos de los anteriores: una vuelta entera no salta */
function angles(q, last) {
  E.setFromQuaternion(q.normalize(), 'XYZ');
  const near = (v, i) => (last ? v + round((last[i] - v) / (2 * PI)) * 2 * PI : v);
  const a = [E.x, E.y, E.z].map(near);

  if (!last) {
    return a;
  }

  const b = [E.x + PI, PI - E.y, E.z + PI].map(near);
  const far = (v) => abs(v[0] - last[0]) + abs(v[1] - last[1]) + abs(v[2] - last[2]);
  return far(b) < far(a) ? b : a;
}

// bultos del cuerpo vistos desde el pecho: cabeza, hombros y espalda; y la cadera
const BULK = [
  [0, 0.3, 0.03, 0.15],
  [-0.2, 0.14, 0, 0.12],
  [0.2, 0.14, 0, 0.12],
  [0, 0.05, -0.03, 0.17],
];
const PELVIS = 0.17;
const spot = new THREE.Vector3();

/** cuánto se hunde el cuerpo en el suelo */
function sink(hip, chest) {
  let low = HIP.y + hip[1] - PELVIS;

  for (const [x, y, z, r] of BULK) {
    low = min(low, spot.set(x, y, z).applyQuaternion(chest.q).y + chest.o.y - r);
  }

  return max(0, -low);
}

const UP = new THREE.Vector3(0, 1, 0);
const about = (y) => new THREE.Quaternion().setFromAxisAngle(UP, y);
/** hacia dónde mira la cadera, contando las vueltas */
const heading = (q, last) => {
  const y = 2 * atan2(q.y, q.w);
  return y + round(((last ?? 0) - y) / (2 * PI)) * 2 * PI;
};
const SIDEWAYS = new THREE.Vector3(1, 0, 0);

/**
 * Con la cadera de perfil los ángulos XYZ no saben inclinarla hacia delante sin retorcerse.
 * Ahí la endereza y devuelve lo que falta, para que lo doble la espalda.
 */
function upright(q, y) {
  E.setFromQuaternion(tilt(q, y), 'YXZ');
  const top = 1.1 * abs(Math.cos(y));
  const x = clamp(E.x, -top, top);
  const lost = E.x - x;
  E.x = x;
  q.setFromEuler(E).premultiply(about(y));
  return lost;
}

/** ángulos XYZ con el rumbo en Y y la inclinación pequeña en X y Z: los que puede mezclar el resto del juego */
function standing(q, y, last) {
  E.setFromQuaternion(q.normalize(), 'XYZ');
  const turns = (a) => a + round((y - a) / (2 * PI)) * 2 * PI;
  const small = (a) => a - round(a / (2 * PI)) * 2 * PI;
  const a = [E.x, turns(E.y), E.z];
  const b = [small(E.x + PI), turns(PI - E.y), small(E.z + PI)];
  const cost = (v) =>
    abs(v[0]) +
    abs(v[2]) +
    (last ? 0.3 * (abs(v[0] - last[0]) + abs(v[1] - last[1]) + abs(v[2] - last[2])) : 0);
  return cost(b) < cost(a) ? b : a;
}

/** lo que se inclina, sin el rumbo */
const tilt = (q, y) => about(-y).multiply(q);

/**
 * Hornea un golpe capturado a un clip denso.
 * o = {
 *   base            guardia del héroe: ahí termina
 *   time            [[instante del clip, instante de la captura], …]
 *   lunge, reach    ventana [t0, t1] en que avanza el cuerpo y cuántos metros
 *   feet            'steps' = pisan en el mundo; 'body' = van con el cuerpo (saltos, volteretas, patadas)
 *   mirror          cambia de mano
 *   air             altura del salto respecto de la captura
 *   hold            { R, L }: cuánto conserva cada brazo su sitio de guardia respecto del pecho (0..1, o claves [t, valor])
 *   blade           { R, L }: [t, x, y, z] dirección del arma desde el pecho; sin ella manda la mano capturada
 *   home            [t0, t1] vuelta a la guardia
 *   roll            voltereta: la cadera da la vuelta sobre sí misma
 *   turns           vueltas enteras que completa al volver a la guardia
 *   turnBy          giro que endereza la captura (radianes)
 * }
 */
export function capture(name, o) {
  const src = frames(name);
  const clock = track(o.time);
  const dur = o.dur ?? o.time.at(-1)[0];
  const nf = ceil(dur * HZ) + 1;
  const base = toVec(o.base, NEUTRAL);

  if (o.mirror) {
    mirrorPose(base);
  }

  const air = o.air ?? 1;
  const [L0, L1] = o.lunge || [0, dur];
  const reach = o.reach ?? 0;
  const at = [];
  const course = [];
  const F = new Float32Array(src.w);
  // recorrido de la cadera en la captura
  const from = look(src, clock(0)[0], F).slice(AT.hip, AT.hip + 3);
  const to = look(src, clock(L1)[0], F).slice(AT.hip, AT.hip + 3);
  const path = to[2] - from[2];
  const k = abs(path) > 0.2 ? clamp(reach / path, 0, 1) : 0;
  const last = {};
  const D = new Float32Array(nf * POSE_N);
  const g = { o: new THREE.Vector3(), q: new THREE.Quaternion() };
  const quat = (i) => new THREE.Quaternion(F[i], F[i + 1], F[i + 2], F[i + 3]).normalize();
  const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.turnBy || 0);
  const vec = (i) => new THREE.Vector3(F[i], F[i + 1], F[i + 2]);
  const hold = {};

  for (const s of 'RL') {
    const h = o.hold?.[o.mirror ? (s === 'R' ? 'L' : 'R') : s] ?? 0;
    hold[s] = track(typeof h === 'number' ? [[0, h]] : h);
  }

  // la guardia, vista desde su pecho
  const G = chestFrame(
    ...['hip', 'hipR', 'spR', 'chR'].map((c) => Array.from(base.subarray(OFF[c], OFF[c] + 3))),
    { o: new THREE.Vector3(), q: new THREE.Quaternion() },
  );
  const back = G.q.clone().invert();
  const rest = (c, point) => {
    const v = new THREE.Vector3(...base.subarray(OFF[c], OFF[c] + 3));
    return (point ? v.sub(G.o) : v).applyQuaternion(back);
  };
  const guard = {};

  for (const s of 'RL') {
    guard[s] = { h: rest('h' + s, true), e: rest('e' + s), d: rest('d' + s) };
  }

  guard.sN = rest('sN');

  for (let i = 0; i < nf; i++) {
    const t = (i / (nf - 1)) * dur;
    look(src, clock(t)[0], F);
    const p = D.subarray(i * POSE_N, (i + 1) * POSE_N);
    p.set(base);
    const put = (c, a) => a.forEach((x, j) => (p[OFF[c] + j] = x));
    const v = (n) => {
      const a = vec(n);
      return a.applyQuaternion(spin);
    };

    // cadera: el camino lo pone el juego; aquí queda lo que se adelanta o se retrasa respecto de él
    const gone = travelled(t, L0, L1) * reach;
    const z = ((F[AT.hip + 2] - from[2]) * k - gone) * 0.6;
    const y = F[AT.hip + 1];
    const lift = y > 0 ? y * air : y;
    const hip = [clamp(F[AT.hip] - from[0], -0.25, 0.25), lift, clamp(z, -0.3, 0.3)];
    const qH = spin.clone().multiply(quat(AT.qH));
    course.push((last.yaw = heading(qH, last.yaw)));
    const bend = o.roll ? 0 : upright(qH, last.yaw);
    const hipR = (last.H = o.roll ? angles(qH, last.H) : standing(qH, last.yaw, last.H));
    const qS = quat(AT.qS);

    if (bend) {
      qS.premultiply(new THREE.Quaternion().setFromAxisAngle(SIDEWAYS, bend));
    }

    const spR = (last.S = angles(qS, last.S));
    const chR = (last.C = angles(quat(AT.qC), last.C));
    const hdR = (last.N = angles(quat(AT.qN), last.N));
    put('hip', hip);
    put('hipR', hipR);
    put('spR', spR);
    put('chR', chR);
    put(
      'hdR',
      hdR.map((x) => clamp(x, -1.1, 1.1)),
    );
    chestFrame(hip, hipR, spR, chR, g);
    // en una voltereta la espalda rueda por encima del suelo, no a través de él
    const under = sink(hip, g);

    if (under > 0) {
      hip[1] += under;
      g.o.y += under;
      put('hip', hip);
    }

    const foot = {};

    for (const s of 'RL') {
      const q = s === 'R' ? 0 : 1;
      const b = ARM + q * SIDE;
      const w = hold[s](t)[0];
      const h = vec(b + IN.w).multiplyScalar(REACH);
      const l = h.length();

      if (l > REACH * 0.96) {
        h.multiplyScalar((REACH * 0.96) / l);
      }

      h.add(SHOULDER[q]).lerp(guard[s].h, w).applyQuaternion(g.q).add(g.o);
      put('h' + s, h.toArray());
      const e = vec(b + IN.e)
        .lerp(guard[s].e, w)
        .applyQuaternion(g.q);
      put('e' + s, e.normalize().toArray());

      if (guard[s].d.lengthSq() > 0.01) {
        const d = vec(b + IN.d)
          .lerp(guard[s].d, w)
          .applyQuaternion(g.q);
        put('d' + s, d.normalize().toArray());
      }

      const f = v(b + IN.foot);
      const qF = spin.clone().multiply(quat(b + IN.qF));
      const toe = new THREE.Vector3(0, 0, 1).applyQuaternion(qF);
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(qF);
      const near = (a, c) =>
        last[c] === undefined ? a : a + round((last[c] - a) / (2 * PI)) * 2 * PI;
      // cabeceo medido en el plano del pie, para que no salte al apuntar hacia abajo
      const yaw = (last['y' + s] = near(atan2(-side.z, side.x), 'y' + s));
      const level = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const pitch = (last['p' + s] = near(atan2(-toe.y, toe.dot(level)), 'p' + s));
      foot[s] = {
        x: f.x - F[AT.hip] + hip[0] + (s === 'R' ? -1 : 1) * (HIP_X - 0.1),
        y: max(0, f.y + (y > 0 ? lift - y : 0)),
        z: f.z - F[AT.hip + 2] + hip[2],
        w: f.z,
        wx: f.x,
        pitch,
        yaw,
      };
      put('f' + s, [foot[s].x, foot[s].y, foot[s].z]);
      put('a' + s, [pitch, yaw]);
      put('k' + s, v(b + IN.knee).toArray());
    }

    const n = vec(ARM + SIDE + IN.u)
      .lerp(guard.sN, hold.L(t)[0])
      .applyQuaternion(g.q);
    put('sN', n.normalize().toArray());

    for (const s of 'RL') {
      const B = o.blade?.[o.mirror ? (s === 'R' ? 'L' : 'R') : s];

      if (B) {
        const d = new THREE.Vector3(...track(B)(t));

        if (o.mirror) {
          d.x *= -1;
        }

        put('d' + s, d.applyQuaternion(g.q).normalize().toArray());
      }
    }

    at.push({ t, foot });
  }

  const list = o.feet === 'steps' ? walk(at, reach, L0, L1, base) : null;

  // vuelta a la guardia, sin desandar las vueltas dadas
  const [h0, h1] = o.home || [dur - 0.3, dur];
  const end = Float32Array.from(base);
  const whole = (a, b) => round((a - b) / (2 * PI)) * 2 * PI;

  for (const c of ['spR', 'chR', 'hdR', 'aR', 'aL']) {
    for (let j = OFF[c]; j < OFF[c] + (c[0] === 'a' ? 2 : 3); j++) {
      end[j] += whole(D[(nf - 1) * POSE_N + j], end[j]);

      // un giro que sigue hasta completar la vuelta
      if (o.turns && c[0] === 'a' && j === OFF[c] + 1) {
        end[j] = base[j] + o.turns * 2 * PI;
      }
    }
  }

  // la cadera vuelve en dos partes, rumbo e inclinación: así no se tuerce a mitad de un giro
  const qEnd = new THREE.Quaternion().setFromEuler(
    E.set(...base.subarray(OFF.hipR, OFF.hipR + 3), 'XYZ'),
  );
  const yEnd = heading(qEnd);
  const goal = yEnd + (o.turns ? o.turns * 2 * PI : whole(course[nf - 1], yEnd));
  const lean = tilt(qEnd, yEnd);
  let was = null;

  for (let i = 0; i < nf; i++) {
    const p = D.subarray(i * POSE_N, (i + 1) * POSE_N);
    const u = smooth(h0, h1, at[i].t);

    if (u > 0) {
      const now = Array.from(p.subarray(OFF.hipR, OFF.hipR + 3));
      const q = new THREE.Quaternion().setFromEuler(E.set(...now, 'XYZ'));
      const y = course[i] + (goal - course[i]) * u;
      q.copy(tilt(q, course[i]).slerp(lean, u)).premultiply(about(y));

      if (!o.roll) {
        upright(q, y);
      }
      was = o.roll ? angles(q, was ?? now) : standing(q, y, was ?? now);

      for (let j = 0; j < POSE_N; j++) {
        p[j] += (end[j] - p[j]) * u;
      }

      p.set(was, OFF.hipR);
    }

    if (o.mirror) {
      mirrorPose(p);
    }

    o.touch?.(p, at[i].t);
  }

  const steps = list && {
    home: [
      [base[OFF.fR], base[OFF.fR + 2]],
      [base[OFF.fL], base[OFF.fL + 2]],
    ],
    R: list.R,
    L: list.L,
  };

  if (steps && o.mirror) {
    const swap = (a) => a.map((s) => [s[0], s[1], -s[2], s[3], s[4]]);
    [steps.R, steps.L] = [swap(steps.L), swap(steps.R)];
    steps.home = [
      [-steps.home[1][0], steps.home[1][1]],
      [-steps.home[0][0], steps.home[0][1]],
    ];
  }

  return {
    dur,
    dense: D,
    nf,
    reach: false,
    captured: true,
    steps: steps || false,
    lunge: o.lunge,
    events: o.events,
    free: o.free,
    fade: o.fade ?? 0.1,
    hands: o.hands,
    soft: o.soft,
  };
}

/** los pasos de la captura: dónde y cuándo deja cada pie el suelo y dónde vuelve a pisar */
function walk(at, reach, L0, L1, base) {
  const out = {};
  const n = at.length;

  for (const s of 'RL') {
    const y = at.map((a) => a.foot[s].y);
    const speed = at.map((a, i) => {
      const b = at[min(n - 1, i + 2)].foot[s];
      const c = at[max(0, i - 2)].foot[s];
      return hypot(b.w - c.w, b.wx - c.wx) / (at[min(n - 1, i + 2)].t - at[max(0, i - 2)].t);
    });
    const down = at.map((_, i) => y[i] < 0.13 && speed[i] < 1.1);
    const list = [];

    for (let i = 0; i < n; i++) {
      if (down[i]) {
        continue;
      }

      let e = i;

      while (e + 1 < n && !down[e + 1]) {
        e++;
      }

      const b = at[min(n - 1, e + 1)];
      const f = b.foot[s];
      const left = (1 - travelled(b.t, L0, L1)) * reach;
      const top = max(...y.slice(i, e + 1));

      if (b.t - at[i].t > 0.05) {
        list.push([at[i].t, max(b.t, at[i].t + 0.1), f.x, f.z - left, clamp(top, 0.05, 0.3)]);
      }

      i = e;
    }

    out[s] = list;
  }

  // y al final, a la guardia: primero un pie y luego el otro
  const T = at.at(-1).t;
  let t = T - 0.42;

  for (const s of 'LR') {
    const list = out[s].filter((q) => q[1] < t);
    const x = base[OFF['f' + s]];
    const z = base[OFF['f' + s] + 2];
    list.push([t, t + 0.18, x, z, 0.07]);
    out[s] = list;
    t += 0.2;
  }

  return out;
}
