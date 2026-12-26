// Frenada y media vuelta para cualquier héroe: las manos parten de su propia guardia y solo cambia el peso del cuerpo.
import { fromPose, gesture } from '../../gesture.js';

/** `heft`: 1 pesado, 0.7 ligero. Un cuerpo ligero baja menos y se recoge antes. */
export function strideClips(IDLE, { heft = 1 } = {}) {
  const G = fromPose(IDLE);
  const g = (k, t) => [t, ...G[k]];
  const from = (k, t, d) => [t, ...G[k].map((x, i) => x + (d[i] || 0))];
  const home = (s, t0, t1, h) => [t0, t1, G['f' + s][0], G['f' + s][1], h];
  const w = heft;
  const C = {};

  for (const side of 'rl') {
    const right = side === 'r';
    const s = right ? -1 : 1;
    const rear = G.fR[1] < G.fL[1] ? 'R' : 'L';
    C['freno_' + side] = gesture({
      base: G,
      dur: 0.74,
      free: 0,
      soft: true,
      hip: [
        from('hip', 0, [0, -0.02, -0.03]),
        from('hip', 0.1, [s * 0.02, -0.08 * w, -0.08 * w]),
        from('hip', 0.22, [s * 0.03, -0.11 * w, 0.03]),
        from('hip', 0.38, [0, -0.03 * w, 0.03]),
        g('hip', 0.6),
      ],
      pel: [
        from('pel', 0, [-0.05, s * 0.08, 0]),
        from('pel', 0.1, [-0.15 * w, s * 0.1, s * 0.05]),
        from('pel', 0.24, [0.1 * w, 0.06, s * 0.03]),
        from('pel', 0.42, [0.02, 0.01, 0]),
        g('pel', 0.58),
      ],
      tor: [
        from('tor', 0, [0.02, s * -0.1, 0]),
        from('tor', 0.11, [-0.13 * w, s * -0.12, 0]),
        from('tor', 0.27, [0.2 * w, 0.06, 0]),
        from('tor', 0.44, [-0.03, -0.01, 0]),
        g('tor', 0.62),
      ],
      gaze: [g('gaze', 0), from('gaze', 0.24, [0.07, 0, 0]), g('gaze', 0.5)],
      hR: [
        from('hR', 0, [6, -0.02, -0.02]),
        from('hR', 0.14, [-10, 0.08, 0.02]),
        from('hR', 0.31, [5, -0.04, -0.01]),
        g('hR', 0.62),
      ],
      dR: [g('dR', 0), from('dR', 0.17, [6, 8, 0]), from('dR', 0.35, [-5, -8, 0]), g('dR', 0.64)],
      hL: [
        from('hL', 0, [-6, -0.02, 0]),
        from('hL', 0.13, [9, 0.07, 0.02]),
        from('hL', 0.3, [-5, -0.05, -0.01]),
        g('hL', 0.62),
      ],
      steps: right
        ? {
            R: [
              [0, 0.13, -0.18, 0.34, 0.07],
              ...(rear === 'R' ? [home('R', 0.42, 0.62, 0.06)] : [home('R', 0.44, 0.58, 0.04)]),
            ],
            L: [[0.12, 0.27, 0.18, rear === 'L' ? -0.18 : 0.02, 0.05], home('L', 0.58, 0.72, 0.04)],
          }
        : {
            L: [
              [0, 0.13, 0.17, 0.36, 0.07],
              ...(rear === 'L' ? [home('L', 0.42, 0.62, 0.06)] : [home('L', 0.44, 0.58, 0.04)]),
            ],
            R: [[0.13, 0.3, -0.2, rear === 'R' ? -0.2 : 0.02, 0.06], home('R', 0.58, 0.72, 0.04)],
          },
      events: [],
    });
    const step = (x) => (right ? -x : x);
    const A = [
      [0, 0.12, step(0.16), -0.28, 0.05],
      [0.2, 0.34, step(0.13), 0.38, 0.1],
    ];
    const B = [[0.06, 0.2, step(-0.14), 0.28, 0.09]];
    C['giro_' + side] = gesture({
      base: G,
      dur: 0.34,
      free: 0.17,
      soft: true,
      hip: [
        from('hip', 0, [0, -0.05, 0.02]),
        from('hip', 0.1, [0, -0.17 * w, 0.1]),
        from('hip', 0.22, [0, -0.09 * w, 0.09]),
        from('hip', 0.34, [0, -0.02, 0.03]),
      ],
      pel: [
        [0, 0.08, s * 0.2, s * 0.06],
        [0.11, 0.26 * w, s * 0.24, s * 0.1],
        [0.24, 0.22 * w, s * -0.2, 0],
        [0.34, 0.12, s * -0.22, 0],
      ],
      tor: [
        [0, 0.14, s * -0.3, 0],
        [0.12, 0.26 * w, s * -0.2, s * 0.08],
        [0.26, 0.18, s * 0.2, 0],
        [0.34, 0.14, s * 0.22, 0],
      ],
      gaze: [
        [0, 0.08, 0, 0],
        [0.34, 0.06, 0, 0],
      ],
      hR: [g('hR', 0), from('hR', 0.13, [14, 0.04, 0.02]), g('hR', 0.34)],
      dR: [g('dR', 0), from('dR', 0.14, [12, 6, 0]), g('dR', 0.34)],
      hL: [g('hL', 0), from('hL', 0.13, [-12, 0.02, 0.01]), g('hL', 0.34)],
      steps: right ? { R: A, L: B } : { L: A, R: B },
      events: [],
    });
  }

  return C;
}
