// PESO: lo que un cuerpo hace solo, sin que nadie lo dibuje. Se suma a cualquier gesto y no toca pies ni tiempos de golpe.
//  · arrastre: tronco, cabeza, brazos y arma siguen a la pose como masas con muelle; se retrasan al arrancar y se pasan un poco al frenar
//  · giro: al cambiar de rumbo mandan los ojos, luego el pecho y al final la cadera; al correr en curva el cuerpo se tumba hacia dentro
//  · retención: una pose sostenida nunca está quieta (micromovimiento de una persona real) y una carga se tensa cada vez más
//  · mordida: al acertar, el arma se frena en la carne y el tirón sube por el brazo
import { CH, idleNoise, OFF, POSE_N } from './rig.js';

const { sin, cos, min, max, exp, abs, atan2, PI } = Math;
const clamp = (x, a, b) => min(b, max(a, x));
const wrap = (a) => atan2(sin(a), cos(a));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// canal: [frecuencia Hz, amortiguación, cuánto se nota, cuánto acompaña a la velocidad (1 = no se retrasa, solo se pasa al frenar)]
const DRAG = {
  hip: [4.6, 0.62, 0.3, 0.5],
  hipR: [4.6, 0.6, 0.22, 0.5],
  spR: [4.4, 0.55, 0.34, 0.55],
  chR: [4.0, 0.5, 0.42, 0.55],
  hdR: [4.2, 0.46, 0.5, 0.4],
  hR: [5.6, 0.46, 0.45, 0.85],
  dR: [5.6, 0.46, 0.45, 0.85],
  eR: [5.6, 0.46, 0.45, 0.85],
  hL: [5.6, 0.46, 0.45, 0.85],
  dL: [5.6, 0.46, 0.45, 0.85],
  eL: [5.6, 0.46, 0.45, 0.85],
  sN: [5.6, 0.46, 0.45, 0.85],
};
const HANDS = ['hR', 'dR', 'eR', 'hL', 'dL', 'eL', 'sN'];
const HOLD = ['hip', 'hipR', 'spR', 'chR', 'hdR', 'hR', 'hL'];
const TURN = ['hipR', 'spR', 'chR'].flatMap((k) => [0, 1, 2].map((i) => OFF[k] + i));

export class Dynamics {
  /** weight: 1 = persona ligera con arma corta; más = más masa, más lento y más arrastre */
  constructor({ weight = 1, tense = 1 } = {}) {
    this.tense = tense;
    this.J = [];

    for (const k in DRAG) {
      const [f, z, g, r] = DRAG[k];
      const w = 2 * PI * f * Math.pow(weight, -0.6);

      for (let i = 0; i < CH[k]; i++) {
        this.J.push({ j: OFF[k] + i, w, z, r, g: min(0.62, g * Math.pow(weight, 0.5)) });
      }
    }

    this.arm = this.J.map(({ j }) => (HANDS.some((k) => j >= OFF[k] && j < OFF[k] + 3) ? 1 : 0));
    this.y = new Float32Array(POSE_N);
    this.v = new Float32Array(POSE_N);
    this.x = new Float32Array(POSE_N);
    this.p = new Float32Array(POSE_N);
    this.on = false;
    this.yaw = null;
    this.rate = 0;
    this.lag = 0;
    this.bank = 0;
    this.still = 0;
    this.hold = 0;
    this.bump = 0;
    this.t = Math.random() * 9;
  }
  reset() {
    this.on = false;
    this.yaw = null;
    this.lag = this.bank = this.rate = this.bump = 0;
  }
  /** el arma ha tocado algo: 0..1 */
  bite(k = 1) {
    const { v, J, arm } = this;

    for (let i = 0; i < J.length; i++) {
      v[J[i].j] *= arm[i] ? -0.42 * k : 1 - 0.7 * k;
    }

    this.bump = max(this.bump, k);
  }
  /**
   * @param O     pose de salida (se modifica)
   * @param o     { yaw, speed, clip, time, idle, striking } rumbo y velocidad de la raíz, gesto en curso
   */
  apply(O, dt, o) {
    if (dt < 1e-5) {
      return;
    }

    this.t += dt;
    this.turn(O, dt, o);
    this.keep(O, dt, o);
    this.drag(O, dt, o);
  }
  turn(O, dt, { yaw, speed, clip }) {
    if (this.yaw === null || abs(wrap(yaw - this.yaw)) > 2.8) {
      this.yaw = yaw;
      this.lag = 0;
    }

    const step = wrap(yaw - this.yaw);
    this.yaw = yaw;
    const top = clip ? 0.55 : 0.95;
    // el cuerpo se queda mirando donde estaba y alcanza a la raíz con un muelle sin rebote
    this.lag = clamp(this.lag + step, -top, top) * exp(-dt * (clip ? 13 : 8.5));
    this.rate += (step / dt - this.rate) * (1 - exp(-dt * 14));
    const want = clip ? 0 : clamp(this.rate * speed * 0.011, -0.3, 0.3);
    this.bank += (want - this.bank) * (1 - exp(-dt * (abs(want) > abs(this.bank) ? 10 : 5.5)));
    const d = this.lag;

    if (abs(d) > 1e-3) {
      O[OFF.hipR + 1] -= d * 0.52;
      O[OFF.spR + 1] += d * 0.16;
      O[OFF.chR + 1] += d * 0.16;
      O[OFF.hdR + 1] += d * 0.34; // los ojos llegan antes que la raíz
      const a = d * 0.2;
      const c = cos(a);
      const s = sin(a);

      for (const k of ['hR', 'hL', 'dR', 'dL', 'sN', 'eR', 'eL']) {
        const j = OFF[k];
        const x = O[j];
        const z = O[j + 2];
        O[j] = c * x - s * z;
        O[j + 2] = s * x + c * z;
      }
    }

    const b = this.bank;

    if (abs(b) > 1e-3) {
      O[OFF.hip] += b * 0.16;
      O[OFF.hipR + 2] -= b * 0.55;
      O[OFF.spR + 2] -= b * 0.3;
      O[OFF.chR + 2] -= b * 0.15;
      O[OFF.hdR + 2] += b * 0.7;
      O[OFF.hR] += b * 0.3;
      O[OFF.hL] += b * 0.3;
    }
  }
  /** poses sostenidas y cargas */
  keep(O, dt, { clip, time, idle, charge }) {
    // cuánto se mueve la pose escrita: por debajo de un umbral es una retención
    let m = 0;

    for (const k of HOLD) {
      for (let i = 0; i < 3; i++) {
        m = max(m, abs(O[OFF[k] + i] - this.x[OFF[k] + i]) / dt);
      }
    }

    const quiet = clip && this.on ? 1 - smooth(0.25, 1.1, m) : 0;
    this.hold += (quiet - this.hold) * (1 - exp(-dt * (quiet > this.hold ? 7 : 16)));

    for (const k of HOLD) {
      for (let i = 0; i < 3; i++) {
        this.x[OFF[k] + i] = O[OFF[k] + i];
      }
    }

    if (this.hold > 0.01) {
      idleNoise(O, this.t * 1.15, this.hold * 0.85);
    }

    const kick = clip?.recoil;

    if (kick && time > kick[0] && time < kick[1] + 0.12) {
      // sostiene un chorro de fuerza: empuja hacia atrás a oleadas y todo el brazo vibra
      const e = smooth(0, 0.12, time - kick[0]) * smooth(0, 0.12, kick[1] + 0.12 - time) * kick[2];
      const a = sin(time * 7.3) * 0.6 + sin(time * 11.9 + 1.3) * 0.4;
      const b = sin(time * 83) * 0.6 + sin(time * 127 + 0.7) * 0.4;
      O[OFF.hip + 2] -= (0.02 + 0.022 * a) * e;
      O[OFF.hip + 1] -= 0.012 * (1 + sin(time * 5.1)) * e;
      O[OFF.spR] -= 0.04 * a * e;
      O[OFF.chR] -= (0.05 * a - 0.012 * b) * e;
      O[OFF.chR + 1] += 0.05 * sin(time * 6.1 + 2) * e;
      O[OFF.hdR] += 0.05 * a * e;

      for (const k of ['hR', 'hL']) {
        O[OFF[k] + 1] += (0.007 * b - 0.012 * a) * e;
        O[OFF[k] + 2] -= (0.02 * a + 0.006 * b) * e;
      }
    }

    if (charge && idle) {
      // se enrosca más allá de la pose: la aleja un poco más de la guardia y hunde el peso
      const p = (1 - exp(-time * 1.7)) * this.tense;
      const sh = smooth(0.7, 1.5, time) * this.tense;

      for (const k of ['hipR', 'spR', 'chR']) {
        for (let i = 0; i < 3; i++) {
          const j = OFF[k] + i;
          O[j] += (O[j] - idle[j]) * 0.14 * p;
        }
      }

      for (const k of ['hR', 'hL']) {
        for (let i = 0; i < 3; i++) {
          const j = OFF[k] + i;
          O[j] += clamp(O[j] - idle[j], -0.4, 0.4) * 0.1 * p;
        }
      }

      O[OFF.hip + 1] -= 0.045 * p;
      const q = sin(this.t * 61) * 0.6 + sin(this.t * 87 + 1) * 0.4;
      O[OFF.hR + 1] += 0.0055 * q * sh;
      O[OFF.hL + 1] += 0.0045 * sin(this.t * 73) * sh;
      O[OFF.chR] += 0.006 * q * sh;
    }
  }
  drag(O, dt, { free }) {
    const { y, v, p, J, arm } = this;

    if (!this.on) {
      this.on = true;
      y.set(O);
      p.set(O);
      v.fill(0);
      return;
    }

    // un gesto que dio vueltas enteras se reenrosca: la masa va con él
    for (const j of TURN) {
      const w = Math.round((O[j] - y[j]) / (2 * PI)) * 2 * PI;
      y[j] += w;
      p[j] += Math.round((O[j] - p[j]) / (2 * PI)) * 2 * PI;
    }

    this.bump *= exp(-dt * 7);
    const more = 1 + this.bump * 0.9;
    const n = dt > 0.02 ? Math.ceil(dt / 0.0125) : 1;
    const h = dt / n;

    for (let i = 0; i < J.length; i++) {
      const { j, w, z, r, g } = J[i];
      const x = O[j];
      const u = clamp((x - p[j]) / dt, -40, 40) * r;

      for (let q = 0; q < n; q++) {
        v[j] += (w * w * (x - y[j]) - 2 * z * w * (v[j] - u)) * h;
        y[j] += v[j] * h;
      }

      const k = min(0.8, g * (arm[i] ? more : 1)) * (free && arm[i] ? 0.35 : 1);
      p[j] = x;
      O[j] = x + (y[j] - x) * k;
    }
  }
}
