// Golpe recibido, según de dónde viene. El cuerpo no "hace" nada: el golpe lo empuja, la cabeza se queda atrás un instante,
// el pie de apoyo sale a buscar el equilibrio y el tronco se dobla sobre la herida antes de volver a la guardia.
import { fromPose, gesture } from '../../gesture.js';

/** `heft`: 1 pesado (aguanta, se dobla más y se mueve menos), 0.7 ligero (sale más despedido) */
export function flinchClips(IDLE, { heft = 1 } = {}) {
  const G = fromPose(IDLE);
  const g = (k, t) => [t, ...G[k]];
  const from = (k, t, d) => [t, ...G[k].map((x, i) => x + (d[i] || 0))];
  const out = 1.35 - 0.35 * heft;
  const rear = G.fR[1] < G.fL[1] ? 'R' : 'L';
  const front = rear === 'R' ? 'L' : 'R';
  const home = (s, t0, t1, h = 0.05) => [t0, t1, G['f' + s][0], G['f' + s][1], h];
  const to = (s, t0, t1, dx, dz, h = 0.05) => [
    t0,
    t1,
    G['f' + s][0] + dx * out,
    G['f' + s][1] + dz * out,
    h,
  ];
  const base = {
    base: G,
    dur: 0.78,
    free: 0.32,
    fade: 0.035,
    events: [{ t: 0.19, name: 'end' }],
  };
  const C = {};

  // de frente: el pecho se va atrás, la cabeza da el latigazo y luego se encoge
  C.hurt = gesture({
    ...base,
    hip: [
      from('hip', 0, [0, -0.02, -0.03]),
      from('hip', 0.06, [-0.02, -0.07, -0.15 * out]),
      from('hip', 0.2, [-0.02, -0.14 * heft, -0.13 * out]),
      from('hip', 0.42, [0, -0.05, -0.04]),
      g('hip', 0.74),
    ],
    pel: [
      from('pel', 0, [-0.06, 0.05, 0]),
      from('pel', 0.06, [-0.2, 0.2, 0.07]),
      from('pel', 0.21, [0.14, 0.06, 0.03]),
      g('pel', 0.66),
    ],
    tor: [
      from('tor', 0, [-0.12, 0.08, 0.02]),
      from('tor', 0.055, [-0.46, 0.36, 0.13]),
      from('tor', 0.19, [0.42 * heft, 0.12, 0.04]),
      from('tor', 0.36, [0.22, 0.02, 0]),
      from('tor', 0.56, [-0.04, 0, 0]),
      g('tor', 0.76),
    ],
    gaze: [
      from('gaze', 0, [0.12, 0, 0]),
      from('gaze', 0.05, [0.2, -0.05, -0.05]),
      from('gaze', 0.11, [-0.42, -0.3, 0.2]),
      from('gaze', 0.24, [0.3, -0.06, 0.06]),
      g('gaze', 0.56),
    ],
    hR: [
      from('hR', 0, [-3, 0.02, 0.02]),
      from('hR', 0.09, [16, 0.14, 0.05]),
      from('hR', 0.24, [-12, 0.04, -0.05]),
      from('hR', 0.44, [4, -0.02, 0.01]),
      g('hR', 0.74),
    ],
    dR: [g('dR', 0), from('dR', 0.11, [14, 20]), from('dR', 0.28, [-10, -12]), g('dR', 0.72)],
    hL: [
      from('hL', 0, [3, 0.02, 0.02]),
      from('hL', 0.1, [-22, 0.16, 0.05]),
      from('hL', 0.25, [16, -0.1, -0.12]),
      from('hL', 0.46, [-4, 0.02, 0.01]),
      g('hL', 0.76),
    ],
    steps: {
      [rear]: [to(rear, 0.01, 0.14, 0, -0.17), home(rear, 0.4, 0.56)],
      [front]: [to(front, 0.15, 0.27, 0, -0.07, 0.03), home(front, 0.5, 0.64)],
    },
  });

  // por la espalda: el pecho se adelanta, la cabeza cae atrás y un pie frena la caída
  C.hurt_b = gesture({
    ...base,
    hip: [
      from('hip', 0, [0, -0.01, 0.03]),
      from('hip', 0.07, [0.02, -0.03, 0.17 * out]),
      from('hip', 0.2, [0.02, -0.15 * heft, 0.2 * out]),
      from('hip', 0.44, [0, -0.05, 0.06]),
      g('hip', 0.76),
    ],
    pel: [
      from('pel', 0, [0.06, 0, 0]),
      from('pel', 0.07, [0.1, -0.12, -0.04]),
      from('pel', 0.22, [0.26, 0, 0]),
      g('pel', 0.68),
    ],
    tor: [
      from('tor', 0, [-0.1, 0, 0]),
      from('tor', 0.06, [-0.42, -0.2, -0.08]),
      from('tor', 0.22, [0.4, -0.04, 0]),
      from('tor', 0.42, [0.14, 0, 0]),
      from('tor', 0.6, [-0.04, 0, 0]),
      g('tor', 0.78),
    ],
    gaze: [
      from('gaze', 0, [-0.2, 0, 0]),
      from('gaze', 0.07, [-0.55, 0.08, -0.1]),
      from('gaze', 0.22, [0.34, 0, 0]),
      from('gaze', 0.4, [0.05, 0, 0]),
      g('gaze', 0.6),
    ],
    hR: [
      g('hR', 0),
      from('hR', 0.09, [34, 0.08, -0.02]),
      from('hR', 0.25, [-6, -0.1, 0.06]),
      g('hR', 0.72),
    ],
    dR: [g('dR', 0), from('dR', 0.11, [20, 10]), from('dR', 0.28, [-8, -14]), g('dR', 0.7)],
    hL: [
      g('hL', 0),
      from('hL', 0.1, [-38, 0.06, 0.04]),
      from('hL', 0.26, [4, -0.1, 0.08]),
      g('hL', 0.74),
    ],
    steps: {
      [rear]: [to(rear, 0.02, 0.17, 0, 0.46, 0.07), home(rear, 0.4, 0.58, 0.07)],
      [front]: [to(front, 0.2, 0.3, 0, 0.05, 0.02), home(front, 0.58, 0.68, 0.03)],
    },
  });

  // de lado: s=+1 empuja hacia su izquierda (el golpe entra por su derecha)
  for (const [name, s] of [
    ['hurt_r', 1],
    ['hurt_l', -1],
  ]) {
    const near = s > 0 ? 'L' : 'R';
    const far = s > 0 ? 'R' : 'L';
    C[name] = gesture({
      ...base,
      hip: [
        from('hip', 0, [0.03 * s, -0.02, 0]),
        from('hip', 0.07, [0.15 * s * out, -0.06, -0.03]),
        from('hip', 0.2, [0.14 * s * out, -0.13 * heft, -0.02]),
        from('hip', 0.44, [0.04 * s, -0.05, 0]),
        g('hip', 0.76),
      ],
      pel: [
        from('pel', 0, [0, 0, -0.05 * s]),
        from('pel', 0.07, [0, 0.16 * s, -0.16 * s]),
        from('pel', 0.22, [0.08, 0.06 * s, 0.05 * s]),
        g('pel', 0.66),
      ],
      tor: [
        from('tor', 0, [0, 0, 0.08 * s]),
        from('tor', 0.06, [-0.06, 0.32 * s, 0.34 * s]),
        from('tor', 0.2, [0.24, 0.1 * s, -0.12 * s]),
        from('tor', 0.42, [0.08, 0, 0.03 * s]),
        g('tor', 0.76),
      ],
      gaze: [
        from('gaze', 0, [0, 0, 0.1 * s]),
        from('gaze', 0.06, [0.05, -0.1 * s, 0.36 * s]),
        from('gaze', 0.15, [0.05, 0.3 * s, -0.3 * s]),
        from('gaze', 0.32, [0.12, 0, 0.05 * s]),
        g('gaze', 0.6),
      ],
      hR: [
        g('hR', 0),
        from('hR', 0.1, [s > 0 ? 22 : 30, 0.1, 0.04]),
        from('hR', 0.25, [-10, -0.05, -0.05]),
        g('hR', 0.72),
      ],
      dR: [g('dR', 0), from('dR', 0.12, [16, 16]), from('dR', 0.28, [-8, -10]), g('dR', 0.7)],
      hL: [
        g('hL', 0),
        from('hL', 0.1, [s > 0 ? -30 : -22, 0.1, 0.05]),
        from('hL', 0.26, [12, -0.06, -0.08]),
        g('hL', 0.74),
      ],
      steps: {
        [near]: [to(near, 0.01, 0.13, 0.2 * s, 0), home(near, 0.42, 0.58)],
        [far]: [to(far, 0.15, 0.27, 0.12 * s, 0, 0.04), home(far, 0.52, 0.66)],
      },
    });
  }

  return C;
}
