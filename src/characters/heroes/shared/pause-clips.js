// PAUSAS: lo que hace cada campeón cuando nadie lo mira. Solo salen lejos del peligro y se cortan al primer paso.
import { fromPose, gesture } from '../../gesture.js';

/** `at` = pose relajada de la que parte y a la que vuelve (la misma que sostiene mientras espera) */
export function pauseClips(at, defs) {
  const G = fromPose(at);
  const g = (k, t) => [t, ...G[k]];
  const from = (k, t, ...d) => [t, ...G[k].map((x, i) => x + (d[i] || 0))];
  const C = {};
  defs({ g, from, G }).forEach((d, i) => {
    const T = d.dur;
    const o = { base: G, free: 0, fade: 0.32, soft: true, ...d };

    // cada parte empieza y acaba en la pose relajada
    for (const k of ['hip', 'pel', 'tor', 'gaze', 'hR', 'dR', 'eR', 'hL', 'eL', 'sN', 'dL']) {
      if (o[k]) {
        o[k] = [g(k, 0), ...o[k], g(k, T - 0.05)];
      }
    }

    C['pausa' + (i + 1)] = gesture(o);
  });
  return C;
}
