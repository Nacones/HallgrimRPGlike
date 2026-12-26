// Capa de vida: nadie está quieto ni repite dos veces el mismo golpe. Se suma a cualquier clip, sin tocar los tiempos del combate.
import { OFF } from './rig.js';

const { sin, cos, PI, random, min, max, exp, abs, hypot } = Math;
const TAU = PI * 2;
const rnd = (a, b) => a + random() * (b - a);
const smooth = (x) => {
  const t = min(1, max(0, x));
  return t * t * (3 - 2 * t);
};

/** meseta suave: sube en `a`, se mantiene y baja en `b` (fracciones de 0 a 1) */
const plateau = (u, a = 0.3, b = 0.35) => smooth(u / a) * smooth((1 - u) / b);

// Gestos de reposo: [canal, eje, (u) => suma]. u va de 0 a 1. s es el lado (±1).
const GESTURES = [
  // mira a un lado, comprueba y vuelve
  {
    time: 2.6,
    run(O, u, s) {
      const p = plateau(u, 0.22, 0.25);
      O[OFF.hdR + 1] += s * 0.62 * p;
      O[OFF.hdR] += 0.05 * p;
      O[OFF.chR + 1] += s * 0.12 * plateau(u, 0.32, 0.3);
      O[OFF.spR + 1] += s * 0.05 * plateau(u, 0.38, 0.3);
    },
  },
  // rueda los hombros y suelta el cuello
  {
    time: 2.3,
    run(O, u, s) {
      const p = plateau(u, 0.2, 0.3);
      const a = u * TAU;
      O[OFF.hdR + 2] += s * 0.24 * p * sin(a);
      O[OFF.hdR] += 0.1 * p * (1 - cos(a)) * 0.5;
      O[OFF.chR + 2] += s * 0.07 * p * sin(a + 0.7);
      O[OFF.chR] -= 0.07 * p;
      O[OFF.hL + 1] += 0.035 * p * sin(a);
      O[OFF.hR + 1] += 0.035 * p * sin(a + PI * 0.6);
    },
  },
  // carga el peso en una pierna y afloja la otra
  {
    time: 3.4,
    run(O, u, s) {
      const p = plateau(u, 0.25, 0.3);
      O[OFF.hip] += s * 0.05 * p;
      O[OFF.hip + 1] -= 0.014 * p;
      O[OFF.hipR + 2] += s * 0.07 * p;
      O[OFF.spR + 2] -= s * 0.06 * p;
      O[OFF.chR + 2] -= s * 0.03 * p;
      O[OFF.hdR + 2] += s * 0.03 * p;
    },
  },
  // reacomoda el agarre del arma y la sopesa
  {
    time: 1.9,
    run(O, u) {
      const p = plateau(u, 0.25, 0.35);
      const w = sin(u * TAU * 1.5) * p;
      O[OFF.hR + 1] += 0.05 * p + 0.018 * w;
      O[OFF.hR + 2] += 0.03 * p;
      O[OFF.dR + 1] += 0.22 * p + 0.16 * w;
      O[OFF.hdR] += 0.16 * p;
      O[OFF.hdR + 1] -= 0.18 * p;
    },
  },
  // hincha el pecho: una bocanada larga
  {
    time: 2.8,
    run(O, u) {
      const p = plateau(u, 0.4, 0.45);
      O[OFF.chR] -= 0.09 * p;
      O[OFF.spR] -= 0.03 * p;
      O[OFF.hdR] -= 0.06 * p;
      O[OFF.hip + 1] += 0.008 * p;
      O[OFF.hR] -= 0.015 * p;
      O[OFF.hL] += 0.015 * p;
    },
  },
];

const ATTACK = /^(light|bash|heavy$|sk_)/;

export class Liveliness {
  constructor({ calm = 1, breath = 0 } = {}) {
    this.calm = calm;
    this.breath = breath;
    this.phase = rnd(0, TAU);
    this.t = rnd(0, 50);
    this.still = 0;
    this.next = rnd(2, 4);
    this.gesture = null;
    this.last = -1;
    this.weight = 0;
    this.clip = null;
    this.twist = new Float32Array(6);
    this.vx = this.vz = this.lx = this.lz = 0;
    // golpe recibido: muelle amortiguado en el plano
    this.hx = this.hz = this.hvx = this.hvz = 0;
  }
  /** empujón en ejes del modelo (x a su izquierda, z al frente), 0..1 */
  impact(x, z, power = 1) {
    this.hvx += x * 9 * power;
    this.hvz += z * 9 * power;
  }
  /** O: pose de salida · anim: animador · loco: velocidad local · k: escala del cuerpo */
  apply(O, dt, anim, loco) {
    const t = (this.t += dt);
    const speed = hypot(loco.vx, loco.vz);
    const idle = !anim.cur && speed < 0.15;
    this.still = idle ? this.still + dt : 0;

    // vaivén de reposo: tres ondas lentas que no se repiten
    this.weight += ((idle ? 1 : 0) - this.weight) * (1 - exp(-dt * (idle ? 1.6 : 9)));

    if (this.weight > 0.01) {
      const w = this.weight * this.calm;
      const a = sin(t * 0.43) + 0.5 * sin(t * 0.91 + 1.7);
      const b = sin(t * 0.31 + 2.1) + 0.5 * sin(t * 0.73 + 0.4);
      O[OFF.hip] += 0.014 * a * w;
      O[OFF.hip + 2] += 0.008 * b * w;
      O[OFF.hipR + 2] += 0.02 * a * w;
      O[OFF.spR + 2] -= 0.022 * a * w;
      O[OFF.chR + 1] += 0.022 * b * w;
      O[OFF.hdR + 1] += (0.05 * sin(t * 0.27) + 0.03 * a) * w;
      O[OFF.hdR] += 0.018 * b * w;
    }

    // respiración visible: sube el pecho, luego los hombros y al final las manos
    if (this.breath && this.weight > 0.01) {
      this.phase += dt * 1.75;
      const w = this.weight * this.breath;
      const f = (d) => {
        const x = sin(this.phase - d);
        return x + 0.22 * sin(2 * (this.phase - d) + 0.5);
      };
      O[OFF.hip + 1] += 0.006 * f(0.5) * w;
      O[OFF.spR] -= 0.012 * f(0) * w;
      O[OFF.chR] -= 0.024 * f(0.15) * w;
      O[OFF.hdR] += 0.022 * f(0.5) * w;
      O[OFF.hL + 1] += 0.015 * f(0.55) * w;
      O[OFF.hL + 2] += 0.008 * f(0.8) * w;
      O[OFF.hR + 1] += 0.012 * f(0.7) * w;
      O[OFF.dR + 1] += 0.03 * f(1.1) * w;
    }

    // gestos sueltos cuando lleva un rato sin nada que hacer
    if (this.gesture) {
      const g = this.gesture;
      g.t += dt;
      g.w += ((idle ? 1 : 0) - g.w) * (1 - exp(-dt * (idle ? 6 : 14)));
      const u = g.t / g.def.time;

      if (u >= 1 || g.w < 0.02) {
        this.gesture = null;
        this.next = rnd(2.4, 6);
      } else {
        const before = g.buffer;
        before.set(O);
        g.def.run(O, u, g.side);

        for (let i = 0; i < O.length; i++) {
          O[i] = before[i] + (O[i] - before[i]) * g.w;
        }
      }
    } else if (this.still > 1.6 && (this.next -= dt) < 0) {
      let i = (random() * GESTURES.length) | 0;

      if (i === this.last) {
        i = (i + 1) % GESTURES.length;
      }

      this.last = i;
      this.gesture = {
        def: GESTURES[i],
        t: 0,
        w: 0.03,
        side: random() < 0.5 ? -1 : 1,
        buffer: new Float32Array(O.length),
      };
    }

    // cada golpe sale con el torso y la cadera un poco distintos
    const attack = anim.cur && ATTACK.test(anim.name) ? anim.cur : null;

    if (attack && (anim.t < dt * 1.5 || this.clip !== attack)) {
      for (let i = 0; i < 6; i++) {
        this.twist[i] = rnd(-1, 1);
      }
    }

    this.clip = attack;

    if (attack) {
      const p = sin(PI * min(1, anim.t / attack.dur));
      const r = this.twist;
      O[OFF.hip] += 0.022 * r[0] * p;
      O[OFF.hip + 1] += 0.018 * r[1] * p;
      O[OFF.spR + 1] += 0.055 * r[2] * p;
      O[OFF.chR + 2] += 0.05 * r[3] * p;
      O[OFF.hdR + 2] += 0.07 * r[4] * p;
      O[OFF.hR + 1] += 0.03 * r[5] * p;
    }

    // el cuerpo se inclina contra la aceleración: arranca echado adelante y frena echado atrás
    if (dt > 1e-5) {
      const k = 1 - exp(-dt * 7);
      const ax = min(1, max(-1, (loco.vx - this.lx) / dt / 26));
      const az = min(1, max(-1, (loco.vz - this.lz) / dt / 26));
      this.lx = loco.vx;
      this.lz = loco.vz;
      this.vx += (ax - this.vx) * k;
      this.vz += (az - this.vz) * k;
      const m = !anim.cur || anim.cur.mask === 'upper' ? 1 : 0.3;
      O[OFF.hipR] += 0.16 * this.vz * m;
      O[OFF.spR] += 0.12 * this.vz * m;
      O[OFF.hdR] -= 0.14 * this.vz * m;
      O[OFF.hipR + 2] -= 0.13 * this.vx * m;
      O[OFF.spR + 2] -= 0.07 * this.vx * m;
    }

    // sacudida del último golpe recibido
    if (abs(this.hx) + abs(this.hz) + abs(this.hvx) + abs(this.hvz) > 1e-3) {
      const d = min(dt, 0.033);
      this.hvx += (-170 * this.hx - 17 * this.hvx) * d;
      this.hvz += (-170 * this.hz - 17 * this.hvz) * d;
      this.hx += this.hvx * d;
      this.hz += this.hvz * d;
      O[OFF.hip] += 0.12 * this.hx;
      O[OFF.hip + 2] += 0.12 * this.hz;
      O[OFF.spR] += 0.5 * this.hz;
      O[OFF.chR] += 0.55 * this.hz;
      O[OFF.hdR] += 0.8 * this.hz;
      O[OFF.spR + 2] -= 0.45 * this.hx;
      O[OFF.chR + 2] -= 0.5 * this.hx;
      O[OFF.hdR + 2] -= 0.6 * this.hx;
    }
  }
}

/** Parpadeo: 0 abierto, 1 cerrado. A veces doble; con el esfuerzo entorna los ojos. */
export class Blink {
  constructor() {
    this.t = rnd(1, 4);
    this.k = 0;
  }
  update(dt, exert = 0) {
    this.t -= dt;

    if (this.t < -0.15) {
      this.t = random() < 0.18 ? 0.12 : rnd(1.8, 5.2);
    }

    const shut = this.t < 0 ? sin((PI * -this.t) / 0.15) : 0;
    this.k = max(shut, 0.2 + 0.14 * exert);
    return this.k;
  }
}
