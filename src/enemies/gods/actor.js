// Cuerpos que no son humanos: cada postura es una lista de canales y cada canal es un muelle.
// Las posturas clave marcan el gesto; los muelles ponen el arrastre, el rebote y el peso.
const keyEase = {
  // sale despacio y llega lanzado: golpes
  in: (k) => k * k * k,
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
  let t = 0;
  let hold = false;
  let still = { ...base };
  // en los golpes los muelles se tensan para llegar a tiempo
  let snap = 0;
  const full = (p) => ({ ...mood, ...p });
  const seek = () => {
    if (!clip) {
      Object.assign(goal, still);
      return;
    }

    let a = from;
    let ta = 0;

    for (const [tb, pose, kind] of clip) {
      if (t < tb) {
        if (kind === 'in') {
          snap = 1;
        }

        const k = (keyEase[kind] || keyEase.io)((t - ta) / (tb - ta));

        for (const n of names) {
          goal[n] = a[n] + (pose[n] - a[n]) * k;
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
      snap = Math.max(0, snap - dt * 8);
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
