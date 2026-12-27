// FLUIDEZ: convierte un clip escrito como una fila de poses en un movimiento con inercia.
// Las poses siguen siendo las del autor y el golpe cae en el mismo instante; cambia cómo se llega y cómo se sale:
//  · nada se detiene en una pose de paso;
//  · la cadera arranca antes, luego la espalda y el pecho; la mano llega y el arma remata;
//  · las manos cuelgan del pecho, así que el giro del tronco las arrastra;
//  · la cabeza se queda mirando a su sitio mientras el cuerpo gira debajo;
//  · los cambios de apoyo se vuelven pasos, y al final el cuerpo se recoge hasta la guardia.
import * as THREE from 'three';
import { NEUTRAL, OFF, CH, POSE_N, compileClip } from './rig.js';
import { chestFrame, track } from './gesture.js';

const { min, max, abs, hypot, ceil } = Math;
const HZ = 120;
const clamp = (x, a, b) => min(b, max(a, x));

/** adelanto de cada parte respecto de la mano, en segundos, para un golpe normal */
const LEAD = {
  hip: 0.05,
  hipR: 0.055,
  spR: 0.032,
  chR: 0.01,
  gaze: 0.02,
  hR: 0,
  eR: 0,
  dR: -0.01,
  hL: -0.026,
  eL: -0.026,
  dL: -0.032,
  sN: -0.032,
  foot: 0.045,
};

const get = (v, k) => Array.from(v.subarray(OFF[k], OFF[k] + CH[k]));
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/** claves de control: las del autor más un punto intermedio donde el tramo era un latigazo o un frenazo */
function controls(clip, base) {
  const src = compileClip({ ...clip, keys: clip.sparse || clip.keys, dense: null }, base).K;
  const out = [];

  for (let i = 0; i < src.length; i++) {
    const a = src[i];
    out.push({ t: a.t, v: Float32Array.from(a.v) });
    const b = src[i + 1];

    if (!b || b.t - a.t < 0.07) {
      continue;
    }

    const u = 0.45;
    const e = b.e(u);

    // las curvas simétricas no necesitan ayuda: la curva por claves ya entra y sale suave
    if (abs(e - u) > 0.12) {
      const k = u + (clamp(e, 0.12, 0.92) - u) * 0.8;
      out.push({ t: a.t + (b.t - a.t) * u, v: a.v.map((x, j) => x + (b.v[j] - x) * k) });
    }
  }

  // aguante vivo: una pose repetida sigue cediendo un poco en la dirección que traía
  for (let i = 2; i < out.length; i++) {
    const p = out[i - 2].v;
    const a = out[i - 1];
    const b = out[i];

    if (b.t - a.t < 0.08) {
      continue;
    }

    let d = 0;

    for (const k of ['hip', 'hR', 'hL', 'chR']) {
      for (let j = OFF[k]; j < OFF[k] + 3; j++) {
        d = max(d, abs(b.v[j] - a.v[j]));
      }
    }

    if (d < 0.02) {
      for (const k of ['hip', 'hipR', 'spR', 'chR', 'hR', 'hL', 'dR']) {
        for (let j = OFF[k]; j < OFF[k] + 3; j++) {
          b.v[j] += clamp((a.v[j] - p[j]) * 0.07, -0.03, 0.03);
        }
      }
    }
  }

  return out;
}

/** pasos de un pie: cada tramo en que cambia de sitio es un solo paso */
function footSteps(C, side, lead) {
  const o = OFF['f' + side];
  const list = [];

  for (let i = 0; i + 1 < C.length; i++) {
    const d = (a, b) => hypot(C[b].v[o] - C[a].v[o], C[b].v[o + 2] - C[a].v[o + 2]);

    if (d(i, i + 1) < 0.02) {
      continue;
    }

    let e = i + 1;
    let y = max(C[i].v[o + 1], C[e].v[o + 1]);

    while (e + 1 < C.length && d(e, e + 1) >= 0.02 && C[e].v[o + 1] > 0.02) {
      e++;
      y = max(y, C[e].v[o + 1]);
    }

    // tramos muy cortos de un barrido: se juntan
    while (e + 1 < C.length && d(e, e + 1) >= 0.012 && C[e + 1].t - C[e].t < 0.03) {
      e++;
    }

    const L = d(i, e);

    if (L > 0.05) {
      const t1 = max(0.1, C[e].t - lead(C[e].t));
      const t0 = max(0, min(t1 - 0.1, max(C[i].t - lead(C[i].t), t1 - 0.12 - 0.25 * L)));
      list.push([t0, t1, C[e].v[o], C[e].v[o + 2], clamp(max(y, 0.035 + 0.12 * L), 0.035, 0.14)]);
    }

    i = e - 1;
  }

  return list;
}

/** si los dos pies saltan a la vez sin ser un salto, uno espera al otro */
function stagger(R, L) {
  for (const a of R) {
    for (const b of L) {
      const o = min(a[1], b[1]) - max(a[0], b[0]);

      if (o > 0.6 * min(a[1] - a[0], b[1] - b[0])) {
        // el que más camino hace va primero
        const late = a[1] - a[0] < b[1] - b[0] ? a : b;
        late[0] += 0.07;
        late[1] += 0.07;
      }
    }
  }
}

/**
 * Empuja las poses: aleja el tronco, la cadera y los apoyos de la guardia para que la silueta se lea de lejos.
 * Las manos y el arma viajan con el pecho y la mirada no se mueve del objetivo.
 */
function exaggerate(C, idle, k) {
  const q = new THREE.Quaternion();

  for (const { v } of C) {
    const a = chestFrame(get(v, 'hip'), get(v, 'hipR'), get(v, 'spR'), get(v, 'chR'));
    const inv = a.q.clone().invert();

    // quien ya está doblado hacia delante no se dobla más: acabaría con la cara en el suelo
    const bent = v[OFF.hipR] + v[OFF.spR] + v[OFF.chR];
    const fold = clamp((0.75 - bent) / 0.4, 0, 1);

    for (const ch of ['hipR', 'spR', 'chR']) {
      for (let i = 0; i < 3; i++) {
        const j = OFF[ch] + i;
        const d = v[j] - idle[j];
        // una vuelta entera no se exagera
        const more = d * (k - 1) * clamp((1.7 - abs(d)) / 0.7, 0, 1) * (i || d < 0 ? 1 : fold);
        v[j] += more;
        v[OFF.hdR + i] -= more;
      }
    }

    // en cuclillas ya no baja más: se quedaría sin piernas
    const low = clamp((v[OFF.hip + 1] + 0.3) / 0.14, 0, 1);

    for (let i = 0; i < 3; i++) {
      const j = OFF.hip + i;
      v[j] += (v[j] - idle[j]) * (k - 1) * (i !== 1 ? 1 : v[j] > idle[j] ? 0.3 : low);
    }

    let wide = 0;

    for (const s of 'RL') {
      const j = OFF['f' + s];

      if (v[j + 1] < 0.05) {
        for (const i of [0, 2]) {
          v[j + i] += (v[j + i] - idle[j + i]) * (k - 1);
        }
      }

      wide += abs(v[j + 2] - idle[j + 2]);
    }

    // a más zancada, más peso abajo
    v[OFF.hip + 1] -= min(0.05, wide * 0.09) * (k - 1) * 4 * low;
    const b = chestFrame(get(v, 'hip'), get(v, 'hipR'), get(v, 'spR'), get(v, 'chR'));
    q.copy(b.q).multiply(inv);

    for (const ch of ['hR', 'hL']) {
      const h = v3(get(v, ch));
      const w = h.clone().sub(a.o).applyQuaternion(q).add(b.o);
      h.lerp(w, 0.7);
      v.set(h.toArray(), OFF[ch]);
    }

    for (const ch of ['dR', 'dL', 'sN', 'eR', 'eL']) {
      const h = v3(get(v, ch));
      h.lerp(h.clone().applyQuaternion(q), 0.7);
      v.set(h.toArray(), OFF[ch]);
    }
  }
}

/**
 * @param clip  clip por claves (o ya encadenado con chain())
 * @param o     idle: pose de guardia · push: cuánto se exageran las poses (1 = tal cual) · tail: segundos de recogida (0 = ninguna) · steps: pasos en el mundo · k: escala de los adelantos · ground: cuerpo en el suelo, sin pasos
 */
export function flow(
  clip,
  { idle, tail = 0.3, steps = true, k = 1, lunge = null, ground = false, hit = 0, push = 1 } = {},
) {
  if (clip.free !== undefined || (clip.dense && !clip.sparse)) {
    return clip;
  }

  const upper = clip.mask === 'upper';
  const loop = !!clip.loop;
  const C = controls(clip, NEUTRAL);
  if (push !== 1 && !clip.spin) {
    exaggerate(C, idle, push);
  }

  const T0 = clip.dur;
  let T = T0;

  if (C[C.length - 1].t < T0 - 1e-3) {
    C.push({ t: T0, v: Float32Array.from(C[C.length - 1].v) });
  }

  if (tail && !upper && !loop) {
    T = T0 + tail;
    const end = Float32Array.from(idle);
    const last = C[C.length - 1].v;

    // tras dar vueltas completas, la guardia queda a la vuelta más cercana: no se desenrosca
    for (const ch of ['hipR', 'spR', 'chR']) {
      for (let j = OFF[ch]; j < OFF[ch] + 3; j++) {
        end[j] += Math.round((last[j] - end[j]) / (2 * Math.PI)) * 2 * Math.PI;
      }
    }

    C.push({ t: T, v: end });
  }

  hit ||= (clip.events || []).find((e) => e.name === 'hit' && e.t > 0.02)?.t ?? 0.2;
  const q = loop ? 0 : k * clamp(hit / 0.2, 0.45, 1.35);
  const edge = (t) => clamp(min(t / 0.07, (T - t) / 0.12), 0, 1);
  const lead = (ch) => (t) => (LEAD[ch] || 0) * q * edge(t);

  // ── cuerpo
  const tr = {};

  for (const ch of ['hip', 'hipR', 'spR', 'chR', 'kR', 'kL', 'fR', 'fL', 'aR', 'aL']) {
    tr[ch] = track(C.map((c) => [c.t, ...get(c.v, ch)]));
  }

  const L = {};

  for (const ch of ['hip', 'hipR', 'spR', 'chR']) {
    L[ch] = lead(ch);
  }

  const torso = (t) => [
    tr.hip(t + L.hip(t)),
    tr.hipR(t + L.hipR(t)),
    tr.spR(t + L.spR(t)),
    tr.chR(t + L.chR(t)),
  ];
  const gaze = track(
    C.map((c) => {
      const s = [0, 1, 2].map((i) =>
        ['hipR', 'spR', 'chR', 'hdR'].reduce((a, ch) => a + c.v[OFF[ch] + i], 0),
      );
      return [c.t, ...s];
    }),
  );

  // ── manos, codos y armas vistos desde el pecho
  const F = C.map((c) =>
    chestFrame(get(c.v, 'hip'), get(c.v, 'hipR'), get(c.v, 'spR'), get(c.v, 'chR')),
  );
  const I = F.map((f) => f.q.clone().invert());
  const rel = {};
  const fix = {};

  for (const ch of ['hR', 'hL']) {
    rel[ch] = track(
      C.map((c, i) => [c.t, ...v3(get(c.v, ch)).sub(F[i].o).applyQuaternion(I[i]).toArray()]),
    );
    const l = lead(ch);
    // el tronco va adelantado: se corrige para que la mano pase justo por donde el autor la puso
    fix[ch] = track(
      C.map((c) => {
        const f = chestFrame(...torso(c.t));
        const p = v3(rel[ch](c.t + l(c.t)))
          .applyQuaternion(f.q)
          .add(f.o);
        const w = v3(get(c.v, ch)).sub(p);
        return [c.t, w.x, w.y, w.z];
      }),
    );
  }

  const none = {};

  for (const ch of ['dR', 'dL', 'sN', 'eR', 'eL']) {
    none[ch] = C.every((c) => hypot(...get(c.v, ch)) < 1e-3);
    const keep = ch[0] === 'e';
    rel[ch] = track(
      C.map((c, i) => {
        const v = v3(get(c.v, ch));

        if (!keep) {
          v.normalize();
        }

        return [c.t, ...v.applyQuaternion(I[i]).toArray()];
      }),
    );
  }

  // la dirección del arma en los golpes se respeta tal cual en el modelo
  const aim = track(C.map((c) => [c.t, ...v3(get(c.v, 'dR')).normalize().toArray()]));

  const nf = max(2, ceil(T * HZ) + 1);
  const D = new Float32Array(nf * POSE_N);
  const f = { o: new THREE.Vector3(), q: new THREE.Quaternion() };
  const put = (p, ch, a) => {
    for (let i = 0; i < CH[ch]; i++) {
      p[OFF[ch] + i] = a[i];
    }
  };
  const Lf = lead('foot');

  for (let n = 0; n < nf; n++) {
    const t = (n / (nf - 1)) * T;
    const p = D.subarray(n * POSE_N, (n + 1) * POSE_N);
    const [hip, hipR, spR, chR] = torso(t);
    chestFrame(hip, hipR, spR, chR, f);
    put(p, 'hip', hip);
    put(p, 'hipR', hipR);
    put(p, 'spR', spR);
    put(p, 'chR', chR);
    const g = gaze(t + lead('gaze')(t));
    put(p, 'hdR', [
      clamp(g[0] - hipR[0] - spR[0] - chR[0], -0.85, 0.7),
      clamp(g[1] - hipR[1] - spR[1] - chR[1], -1.2, 1.2),
      clamp(g[2] - hipR[2] - spR[2] - chR[2], -0.5, 0.5),
    ]);

    for (const ch of ['hR', 'hL']) {
      const v = v3(rel[ch](t + lead(ch)(t)))
        .applyQuaternion(f.q)
        .add(f.o);
      const w = fix[ch](t);
      put(p, ch, [v.x + w[0], v.y + w[1], v.z + w[2]]);
    }

    for (const ch of ['dR', 'dL', 'sN', 'eR', 'eL']) {
      if (none[ch]) {
        put(p, ch, get(C[0].v, ch));
        continue;
      }

      const v = v3(rel[ch](t + lead(ch)(t))).applyQuaternion(f.q);

      if (ch === 'dR') {
        const a = aim(t + lead(ch)(t));
        v.x += a[0];
        v.y += a[1];
        v.z += a[2];
      }

      if (ch[0] !== 'e') {
        v.normalize();
      }

      put(p, ch, v.toArray());
    }

    for (const ch of ['kR', 'kL', 'fR', 'fL', 'aR', 'aL']) {
      put(p, ch, tr[ch](t + Lf(t)));
    }

    for (let j = 0; j < POSE_N; j++) {
      if (!Number.isFinite(p[j])) {
        p[j] = C[0].v[j];
      }
    }
  }

  // ── apoyos
  const up = (s) => max(...C.map((c) => c.v[OFF['f' + s] + 1]));
  const airborne =
    clip.spin ||
    clip.air ||
    ground ||
    max(...C.map((c) => c.v[OFF.hip + 1])) > 0.14 ||
    max(up('R'), up('L')) > 0.2 ||
    C.some((c) => {
      const y = min(c.v[OFF.fR + 1], c.v[OFF.fL + 1]);
      return y > 0.12 || (y > 0.05 && c.v[OFF.hip + 1] > 0.04);
    });
  let plan = null;

  if (steps && !upper && !loop && !airborne) {
    const R = footSteps(C, 'R', Lf);
    const Lt = footSteps(C, 'L', Lf);
    stagger(R, Lt);
    const h = idle || C[0].v;
    plan = {
      home: [
        [h[OFF.fR], h[OFF.fR + 2]],
        [h[OFF.fL], h[OFF.fL + 2]],
      ],
      R,
      L: Lt,
    };
  } else {
    lift(D, nf, T, C);
  }

  const { keys, sparse, K, ...rest } = clip;
  void [keys, sparse, K];
  return {
    ...rest,
    flow: true,
    dur: T,
    free: T > T0 ? T0 : undefined,
    dense: D,
    nf,
    lunge: lunge ?? rest.lunge,
    // sin tirón al entrar: la mezcla nunca es más corta que esto
    fade: rest.fade ?? (upper || loop ? undefined : clamp(hit * 0.6, 0.06, 0.12)),
    ...(plan ? { steps: plan } : {}),
  };
}

/** sin pasos en el mundo: el pie que cambia de sitio a ras de suelo al menos se levanta en arco */
function lift(D, nf, T, C) {
  for (const s of 'RL') {
    const o = OFF['f' + s];

    for (const [t0, t1, , , h] of footSteps(C, s, () => 0)) {
      for (let n = ceil((t0 / T) * (nf - 1)); n <= (t1 / T) * (nf - 1); n++) {
        const u = ((n / (nf - 1)) * T - t0) / (t1 - t0);
        const j = n * POSE_N + o + 1;
        D[j] = max(D[j], h * Math.sin(Math.PI * clamp(u, 0, 1)));
      }
    }
  }
}
