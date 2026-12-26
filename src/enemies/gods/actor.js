// Cuerpos que no son humanos: cada postura es una lista de canales y cada canal es un muelle.
// Las posturas clave marcan el gesto; los muelles ponen el arrastre, el rebote y el peso.
const keyEase = {
  // sale despacio y llega lanzado: golpes
  in: (k) => k * k * (0.35 + 0.65 * k),
  // sale lanzado y se posa: reacciones y saltos
  out: (k) => 1 - (1 - k) ** 3,
  io: (k) => k * k * (3 - 2 * k),
};

/**
 * `base`: valor de cada canal en reposo. `tune`: {canal: [frecuencia en Hz, amortiguación]}.
 * Menos de 1 de amortiguación rebota; más frecuencia, menos retraso.
 */
export function createActor(base, tune = {}) {
  const names = Object.keys(base);
  const v = { ...base };
  const w = Object.fromEntries(names.map((n) => [n, 0]));
  const goal = { ...base };
  let mood = { ...base };
  let clip = null;
  let from = null;
  let slope = null;
  let t = 0;
  let hold = false;
  let still = { ...base };
  // en los golpes los muelles se tensan para llegar a tiempo
  let snap = 0;
  const full = (p) => ({ ...mood, ...p });
  /** pendiente de cada canal al cruzar una clave: solo se frena donde el gesto cambia de sentido */
  const slopes = (frames) => {
    const P = [[0, from], ...frames];
    return P.map(([tb, p], i) => {
      const m = {};
      const a = P[i - 1];
      const b = P[i + 1];

      for (const n of names) {
        // un golpe arranca de parado y tras el último gesto ya no hay adónde seguir
        if (!a || !b || b[2] === 'in') {
          m[n] = 0;
          continue;
        }

        const s0 = (p[n] - a[1][n]) / (tb - a[0]);
        const s1 = (b[1][n] - p[n]) / (b[0] - tb);
        m[n] = s0 * s1 <= 0 ? 0 : Math.sign(s0) * Math.min(Math.abs(s0), Math.abs(s1)) * 1.4;
      }

      return m;
    });
  };
  const seek = () => {
    if (!clip) {
      Object.assign(goal, still);
      return;
    }

    let a = from;
    let ta = 0;

    for (let i = 0; i < clip.length; i++) {
      const [tb, pose, kind] = clip[i];

      if (t < tb) {
        const h = tb - ta;
        const u = (t - ta) / h;

        if (kind === 'in' || kind === 'out') {
          if (kind === 'in') {
            snap = 1;
          }

          const k = keyEase[kind](u);

          for (const n of names) {
            goal[n] = a[n] + (pose[n] - a[n]) * k;
          }
        } else {
          // curva por claves: pasa por la postura sin detenerse en ella
          const m0 = slope[i];
          const m1 = slope[i + 1];
          const u2 = u * u;
          const u3 = u2 * u;

          for (const n of names) {
            goal[n] =
              a[n] * (2 * u3 - 3 * u2 + 1) +
              pose[n] * (3 * u2 - 2 * u3) +
              h * (m0[n] * (u3 - 2 * u2 + u) + m1[n] * (u3 - u2));
          }
        }

        return;
      }

      a = pose;
      ta = tb;
    }

    Object.assign(goal, a);
    still = hold ? a : mood;
    clip = null;
  };

  return {
    v,
    /** frames: [[segundos, postura, 'in' | 'out' | 'io']]. Al acabar vuelve al reposo, salvo con `hold` */
    play(frames, o = {}) {
      from = { ...goal };
      clip = frames.map(([s, p, k]) => [s, full(p), k]);
      slope = slopes(clip);
      hold = !!o.hold;
      t = 0;
    },
    /** postura de reposo */
    rest(p) {
      mood = { ...base, ...p };

      if (!clip) {
        still = mood;
      }
    },
    stop() {
      clip = null;
      still = mood;
    },
    /** empujón: velocidad que se suma a un canal */
    kick(n, x) {
      w[n] += x;
    },
    get busy() {
      return !!clip;
    },
    /** `gain` acelera todos los muelles a la vez, para los golpes */
    update(dt, gain = 1) {
      t += dt;
      // en cuanto el golpe llega, los muelles se aflojan: el impulso lleva el gesto un poco más allá
      snap = Math.max(0, snap - dt * 20);
      seek();
      const steps = Math.max(1, Math.ceil(dt * 120 * Math.min(3, gain * (1 + snap))));
      const h = dt / steps;

      for (const n of names) {
        const [f, z] = tune[n] || [3.2, 0.72];
        const o = f * 6.2832 * gain * (1 + 1.5 * snap);

        for (let i = 0; i < steps; i++) {
          w[n] = (w[n] + o * o * h * (goal[n] - v[n])) / (1 + 2 * z * o * h + o * o * h * h);
          v[n] += w[n] * h;
        }
      }
    },
  };
}
