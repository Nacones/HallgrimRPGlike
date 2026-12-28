// Serket, la que Cierra las Gargantas. Su veneno se cuenta: ocho marcas y no vuelves a respirar. Los quistes del borde guardan la cura.
import { player } from '../../core/state.js';
import { hitStop } from '../../core/feedback.js';
import { loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { createActor } from './actor.js';
import { God, Prop, TAU, V, clamp, ease, flat, rnd, sgn, wrap } from './god.js';
import { createLegs } from './legs.js';
import { cyst, obelisk, seal } from './props.js';

const VIO = 0xb050ff;
const BLUE = 0x40a8ff;
const SEAL_R = 1.8;
/** cuatro sellos que se distinguen por color, por forma y por nota */
const SEALS = [
  { x: -5.4, z: -4, color: 0xff5040, form: 'triangulo', pitch: 0.7 },
  { x: 5.4, z: -4, color: 0x4aa8ff, form: 'cuadrado', pitch: 0.9 },
  { x: -5.4, z: 6, color: 0x58e070, form: 'circulo', pitch: 1.15 },
  { x: 5.4, z: 6, color: 0xffc840, form: 'estrella', pitch: 1.4 },
];

/** ¿está `c` en la línea que va de `a` a `b`? */
function between(c, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = Math.hypot(dx, dz) || 1;
  const f = ((c.x - a.x) * dx + (c.z - a.z) * dz) / l;
  const s = Math.abs((c.x - a.x) * dz - (c.z - a.z) * dx) / l;
  return f > 2 && f < l && s < 1.5;
}
const S = 1.3;
const D = {
  type: 'serket',
  label: 'Serket, la que Cierra las Gargantas',
  hp: 18000,
  scale: S,
  element: 'sombra',
  color: VIO,
  light: 0xe0b8ff,
  radius: 1.7,
  height: 3.1,
  armor: 0.6,
  poise: 1200,
  gates: [0.76, 0.5, 0.24],
  // los sellos piden calma; el nido trae los suyos
  quiet: [1, 2],
  few: [3],
  bound: 14,
};

export async function load() {
  D.data = await loadAnomaly('serket');
}

/** la cola, nudo a nudo: en reposo, alzada, clavada, vencida y en barrido */
const TAIL = {
  '': [0, 0, 0, 0, 0, 0, 0],
  carga: [-0.36, -0.24, -0.14, 0.04, 0.2, 0.26, 0.34],
  tensa: [-0.46, -0.32, -0.2, 0, 0.24, 0.34, 0.46],
  clava: [0.62, 0.42, 0.16, -0.12, -0.26, -0.3, -0.42],
  caido: [-0.5, -0.45, -0.4, -0.35, -0.2, 0, 0.1],
  muerta: [-0.62, -0.56, -0.5, -0.42, -0.3, -0.2, -0.1],
  viva: [-0.1, -0.06, -0.02, 0.04, 0.08, 0.1, 0.12],
};
const cola = (n, k = 1) => Object.fromEntries(TAIL[n].map((q, i) => ['t' + i, q * k]));
const REST = {
  ...cola(''),
  tyaw: 0,
  y: 0,
  z: 0,
  pitch: 0,
  roll: 0,
  yaw: 0,
  torso: 0,
  chest: 0,
  head: 0,
  // pinzas: abiertas (claw), hacia dónde barren (sweep) y cuánto se estiran (reach)
  clawR: 0.25,
  clawL: 0.25,
  sweepR: 0,
  sweepL: 0,
  up: 0,
  arms: 0,
  down: 0,
  curl: 0,
};
const TUNE = {
  // la base manda y la punta llega tarde: así restalla
  t0: [4.6, 0.75],
  t1: [4.5, 0.68],
  t2: [4.4, 0.6],
  t3: [4.3, 0.54],
  t4: [4.2, 0.48],
  t5: [4.1, 0.43],
  t6: [4, 0.4],
  tyaw: [1.6, 0.35],
  y: [3.2, 0.6],
  z: [4.2, 0.7],
  pitch: [3.4, 0.6],
  roll: [2.6, 0.5],
  yaw: [3.8, 0.7],
  torso: [3, 0.55],
  chest: [2.7, 0.5],
  head: [2.4, 0.45],
  clawR: [6.5, 0.6],
  clawL: [6.5, 0.6],
  sweepR: [4.4, 0.62],
  sweepL: [4.4, 0.62],
  up: [3.4, 0.6],
  arms: [2.4, 0.55],
  down: [2.6, 0.6],
  curl: [0.8, 1],
};
const P = {
  // el aguijón: recoge todo el cuerpo hacia atrás y lo suelta de golpe
  carga: {
    ...cola('carga'),
    y: 0.1,
    z: -0.35,
    pitch: -0.14,
    torso: -0.2,
    chest: -0.12,
    arms: 0.45,
    up: 0.25,
  },
  tensa: {
    ...cola('tensa'),
    y: -0.06,
    z: -0.5,
    pitch: -0.18,
    torso: -0.26,
    chest: -0.18,
    arms: 0.6,
    up: 0.3,
  },
  clava: {
    ...cola('clava'),
    y: -0.2,
    z: 0.5,
    pitch: 0.12,
    torso: 0.34,
    chest: 0.2,
    head: -0.2,
    arms: 0.1,
    up: -0.1,
  },
  // pinzas: la que golpea se abre hacia fuera con todo el torso detrás
  abreR: {
    ...cola('viva'),
    z: -0.25,
    yaw: -0.3,
    roll: 0.08,
    torso: -0.08,
    clawR: 1,
    clawL: 0.1,
    sweepR: -1.1,
    sweepL: 0.2,
    up: 0.12,
    tyaw: 0.6,
  },
  cierraR: {
    ...cola('viva'),
    y: -0.1,
    z: 0.55,
    yaw: 0.34,
    roll: -0.08,
    torso: 0.18,
    clawR: 0,
    clawL: 0.3,
    sweepR: 1,
    sweepL: -0.2,
    tyaw: -0.8,
  },
  abreL: {
    ...cola('viva'),
    z: -0.25,
    yaw: 0.3,
    roll: -0.08,
    torso: -0.08,
    clawL: 1,
    clawR: 0.1,
    sweepL: -1.1,
    sweepR: 0.2,
    up: 0.12,
    tyaw: -0.6,
  },
  cierraL: {
    ...cola('viva'),
    y: -0.1,
    z: 0.55,
    yaw: -0.34,
    roll: 0.08,
    torso: 0.18,
    clawL: 0,
    clawR: 0.3,
    sweepL: 1,
    sweepR: -0.2,
    tyaw: 0.8,
  },
  abrazo: {
    ...cola('carga'),
    y: 0.18,
    z: -0.45,
    pitch: -0.16,
    torso: -0.26,
    chest: -0.2,
    clawR: 1.1,
    clawL: 1.1,
    sweepR: -1.2,
    sweepL: -1.2,
    up: 0.35,
    arms: 0.9,
  },
  aprieta: {
    ...cola('viva'),
    y: -0.2,
    z: 0.7,
    pitch: 0.1,
    torso: 0.36,
    chest: 0.2,
    clawR: 0,
    clawL: 0,
    sweepR: 1.05,
    sweepL: 1.05,
    arms: 0.2,
  },
  // conjuro: alza los brazos humanos y arquea el pecho
  conjura: {
    ...cola('carga', 0.8),
    y: 0.22,
    torso: -0.16,
    chest: -0.22,
    head: -0.25,
    arms: 1,
    up: 0.2,
    clawR: 0.5,
    clawL: 0.5,
  },
  suelta: {
    ...cola('viva'),
    y: -0.18,
    z: 0.3,
    torso: 0.28,
    chest: 0.18,
    head: 0.1,
    arms: 0.35,
    clawR: 0,
    clawL: 0,
  },
  acecha: { ...cola('carga', 0.7), y: -0.16, torso: 0.1, clawR: 0.6, clawL: 0.6, arms: 0.3 },
  embiste: {
    ...cola('viva'),
    y: -0.26,
    z: 0.3,
    pitch: 0.1,
    torso: 0.34,
    clawR: 1,
    clawL: 1,
    sweepR: -0.3,
    sweepL: -0.3,
    arms: 0.1,
  },
  golpe: {
    ...cola('caido', 0.6),
    y: 0.08,
    z: -0.6,
    pitch: -0.2,
    roll: 0.12,
    torso: -0.36,
    chest: -0.3,
    head: -0.4,
    arms: 0.8,
    clawR: 0.7,
    clawL: 0.7,
  },
  caido: {
    ...cola('caido'),
    y: -0.05,
    z: -0.1,
    torso: 0.5,
    chest: 0.24,
    head: 0.4,
    down: 1,
    clawR: 0.6,
    clawL: 0.6,
    up: -0.2,
  },
  ruge: {
    ...cola('tensa', 0.9),
    y: 0.3,
    pitch: -0.12,
    torso: -0.24,
    chest: -0.26,
    head: -0.4,
    arms: 1.15,
    up: 0.45,
    clawR: 1.1,
    clawL: 1.1,
    sweepR: -0.7,
    sweepL: -0.7,
  },
};
/** ocho patas en dos grupos cruzados */
const LEGS = [
  ['R', -1],
  ['L', 1],
].flatMap(([s, g]) =>
  [0, 1, 2, 3].map((i) => {
    const b = 0.55 - 0.42 * i;
    return {
      f: `f${s}${i}`,
      t: `t${s}${i}`,
      tip: V(g * 0.6, -1.36, b * 0.7),
      group: (i + (g > 0 ? 1 : 0)) % 2,
      side: g,
    };
  }),
);

/** mueve un cuerpo de Serket: vale para ella y para sus espejismos */
function rig(model, onStep) {
  const { bones: B, rest } = model;
  const A = createActor(REST, TUNE);
  const legs = createLegs(model, LEGS, S, { reach: 0.8, onStep });
  const last = V();
  const vel = V();
  let known = false;
  let gaze = 0;
  return {
    A,
    /** `W`: {pos, ry, air} en la sala */
    update(dt, t, W, look = 0) {
      A.update(dt);
      const { v } = A;
      const k = 1 - Math.exp(-dt * 7);

      if (known && dt > 0) {
        vel.lerp(
          V((W.pos.x - last.x) / dt, 0, (W.pos.z - last.z) / dt).clampLength(0, 16),
          1 - Math.exp(-dt * 10),
        );
      }

      last.copy(W.pos);
      known = true;
      const cs = Math.cos(W.ry);
      const sn = Math.sin(W.ry);
      const f = vel.x * sn + vel.z * cs;
      const r = vel.x * cs - vel.z * sn;
      gaze += (look - gaze) * k;
      const breath = Math.sin(t * 1.5);
      const live = 1 - v.curl;

      // la cola va por detrás de cada giro y de cada frenazo
      for (let i = 0; i < 7; i++) {
        B['cola' + i].rotation.set(
          v['t' + i] + Math.sin(t * 1.6 - i * 0.6) * 0.04 * live - f * 0.006 * i,
          (Math.sin(t * 1.1 - i * 0.5) * 0.06 + v.tyaw * 0.13 - r * 0.012) * live,
          0,
        );
      }

      for (const [s, g] of [
        ['R', -1],
        ['L', 1],
      ]) {
        const q = (Math.sin(t * 1.3 + g) * 0.05 + Math.sin(t * 2.9 + g * 2) * 0.02) * live;
        const e = v['sweep' + s] * -g;
        const c = clamp(v['claw' + s], -0.05, 1.2);
        // la pinza que ataca se abre hacia fuera y cierra por delante
        B[`q${s}0`].rotation.set(
          -v.up * 0.5,
          g * (0.12 + q) + e * 0.55,
          g * (0.16 + v.up * 0.5 - v.down * 0.4),
        );
        B[`q${s}1`].rotation.set(-0.1 + q - v.up * 0.4, g * 0.2 + e * 0.5, 0);
        B[`q${s}2`].rotation.set(0, e * 0.4, 0);
        B[`q${s}3`].rotation.set(0, -g * c * 1.1 + g * 0.2, 0);
        const w = Math.sin(t * 2.1 + g * 0.8) * 0.06 * v.arms;
        B['ua' + s].rotation.set(
          -0.25 - v.arms * 0.7 + w,
          0,
          g * (0.1 + v.arms * 1.15) + breath * 0.02 * g,
        );
        B['la' + s].rotation.set(-0.35 - v.arms * 0.5 - w, 0, g * v.arms * 0.45);
      }

      B.cuerpo.position.set(
        0,
        0.95 + v.y - v.down * 0.42 + breath * 0.014 * live,
        rest.cuerpo.z + v.z,
      );
      B.cuerpo.rotation.set(
        v.pitch + clamp(f, -8, 8) * 0.012,
        v.yaw * 0.5,
        v.roll - clamp(r, -8, 8) * 0.014,
        'YXZ',
      );
      B.torso.rotation.set(0.05 + v.torso, v.yaw * 0.6 + gaze * 0.4, -r * 0.012);
      B.pecho.rotation.set(v.chest + breath * 0.022 * live, gaze * 0.25, 0);
      B.head.rotation.set(v.head, gaze * 0.4 - v.yaw * 0.4, Math.sin(t * 0.7) * 0.05 * live);

      // patas: pisan de verdad; en el aire se abren, vencida resbalan hacia fuera y muerta se encogen
      const air = clamp((W.air || 0) / 0.5, 0, 1);

      for (const [i, l] of legs.legs.entries()) {
        const n = i % 4;
        l.f.rotation.set(0, l.side * (n - 1.5) * -0.1 * air, l.side * (air * 0.35 + v.curl * 0.8));
        l.t.rotation.set(0, 0, -l.side * (air * 0.5 + v.curl * 1.6));
      }

      B.cuerpo.updateWorldMatrix(true, false);
      legs.update(dt, W, {
        hold: (W.air || 0) < -0.4 ? 0 : (1 - air) * (1 - clamp(v.curl * 1.5, 0, 1)),
        spread: 1 + v.down * 0.22,
      });
    },
  };
}

export class Serket extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.rig = rig(this.model, (p) => {
      this.sfx('footstep_stone', p, { pitch: 1.1, vol: 0.28 });
    });
    this.A = this.rig.A;
    this.maxMarks = 8;
    this.markName = 'Veneno';
    this.markColor = '#c070ff';
    this.eggT = 6;
    this.air = -4;
    this.pools = [];
    this.cols = [];
    this.counter = null;
  }
  onFull() {
    this.cine.note('La garganta se cierra');
    this.smite(9);
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      aguijon: 3,
      pinzas: d < 7 ? 2.8 : 1.2,
      escupe: d > 5 ? 2.2 : 1,
      danza: 1.8,
      radios: this.phase > 1 ? 2 : 0.8,
      carrera: this.phase > 1 ? 1.2 : 0.6,
      embate: 2,
    };
  }
  // ---------------- ataques
  /** picadas rápidas; la última se puede parar y deja la cola clavada */
  *aguijon() {
    yield* this.approach(6.5, 1.8, 6.5);
    const n = 1 + this.phase;

    for (let i = 0; i < n; i++) {
      const fin = i === n - 1;
      const T = (fin ? 0.85 : 0.6) * this.fast;
      const p = this.aim(0.2);

      if (flat(p, this.pos) > 7) {
        const d = V(p.x - this.pos.x, 0, p.z - this.pos.z).normalize();
        p.copy(this.pos).addScaledVector(d, 7);
      }

      this.A.play(
        [
          [T * 0.45, P.carga],
          [T - 0.13, fin ? P.tensa : P.carga],
          [T - 0.02, P.clava, 'in'],
          [T + 0.12, P.clava],
        ],
        { hold: true },
      );
      this.tele('circle', p, { r: 1.7, dur: T, unblockable: !fin });
      yield* this.face(T, 7, p);
      this.sfx('swing_light', p, { pitch: 0.7 });
      this.ctx.fx.burst('stone', p, null, 0.8);
      this.ctx.shake(0.15);
      const r = this.area({
        shape: 'circle',
        pos: p,
        r: 1.7,
        dir: V(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z).normalize(),
        dmg: fin ? 46 : 28,
        unblockable: !fin,
        heavy: fin,
      });

      if (r === 'parry') {
        this.ctx.slowmo(0.4);
        this.sfx('guard_break');
        this.tip('parada', 'Su aguijón quedó clavado: ¡golpéala!');
        // tira de la cola, que no sale
        const no = { ...P.clava, down: 0.55 };
        const si = { ...P.clava, down: 0.35, z: -0.2, torso: -0.1 };
        this.A.play([
          [0.15, { ...P.golpe, ...cola('clava') }, 'out'],
          [0.6, no],
          [1.0, si],
          [1.3, no],
          [1.9, si],
          [2.2, no],
          [2.9, si],
          [3.2, no],
          [3.8, P.golpe, 'out'],
          [4.3, {}],
        ]);
        this.exposed = 4;
        yield 4;
        break;
      }

      if (r === 'miss') {
        this.ctx.zone('curse', p, { r: 1.5, dur: 3, dps: 12, element: 'sombra' });
      }

      yield fin ? 0.35 : 0.16;

      if (fin) {
        this.A.play([[0.55, {}]]);
        yield 0.45;
      }
    }
  }
  *pinzas() {
    yield* this.approach(4.6, 2.2, 7);
    const n = this.phase + 1;
    const T = 0.58 * this.fast;
    const E = 0.8 * this.fast;
    const F = [];
    let t = 0;

    for (let i = 0; i < n; i++) {
      const [a, b] = i % 2 ? [P.abreL, P.cierraL] : [P.abreR, P.cierraR];
      F.push([t + T * 0.55, a], [t + T * 0.8, a], [t + T, b, 'in']);
      t += T + 0.2;
    }

    F.push([t + E * 0.5, P.abrazo], [t + E * 0.84, P.abrazo], [t + E, P.aprieta, 'in']);
    F.push([t + E + 0.35, P.aprieta], [t + E + 0.9, {}]);
    this.A.play(F);

    for (let i = 0; i < n; i++) {
      this.tele('cone', this.pos, { r: 5.4, arc: 1.7, dur: T, unblockable: false });
      yield* this.face(T, 6);
      this.sfx('jaws', this.pos, { pitch: 0.9 });
      this.melee({ range: 5.2, arc: 1.8, dmg: 32 });
      this.ctx.shake(0.14);
      yield 0.2;
    }

    // abrazo final con las dos: solo se esquiva hacia atrás o por el centro
    this.tele('cone', this.pos, { r: 6, arc: 2.6, dur: E });
    yield E;
    this.sfx('jaws', this.pos, { pitch: 0.6 });
    this.ctx.shake(0.35);
    this.area({ shape: 'cone', pos: this.pos, r: 6, arc: 2.6, dmg: 40, marks: 2 });
    yield 0.8;
  }
  *escupe() {
    const n = 5 + (this.phase > 2 ? 2 : 0);
    const m = this.phase > 1 ? 2 : 1;
    const T = 0.85 * this.fast;
    const F = [[0.4, P.conjura]];

    for (let k = 0; k < m; k++) {
      const t = 0.45 + k * (T + 0.35);
      F.push([t + T - 0.14, P.conjura], [t + T, P.suelta, 'in'], [t + T + 0.2, P.suelta]);
    }

    F.push([0.45 + m * (T + 0.35) + 0.5, {}]);
    this.A.play(F);
    yield* this.face(0.45, 7);

    for (let k = 0; k < m; k++) {
      const a0 = this.ry;
      const off = k ? 0.17 : 0;
      const L = Array.from({ length: n }, (_, i) => a0 + (i - (n - 1) / 2) * 0.34 + off);

      for (const a of L) {
        this.tele('line', this.pos, {
          dir: V(Math.sin(a), 0, Math.cos(a)),
          len: 15,
          w: 1.3,
          dur: T,
        });
      }

      yield T;
      this.sfx('zone_sombra', this.pos);
      this.ctx.shake(0.2);

      for (const a of L) {
        const d = V(Math.sin(a), 0, Math.cos(a));
        this.ctx.fx.fissure(this.pos, d, { element: 'sombra', len: 14, dur: 0.9 });
        this.area({
          shape: 'line',
          pos: this.pos,
          dir: d,
          len: 15,
          w: 1.3,
          dmg: 28,
          heavy: false,
        });
      }

      yield 0.35;
    }

    yield 0.6;
  }
  /** rodea a su presa mientras siembra charcos por donde pasa */
  *danza() {
    const g = sgn();
    this.A.play([[0.4, { ...P.acecha, tyaw: g * 1.2, yaw: -g * 0.2 }]], { hold: true });
    let t = 0;
    let k = 0.4;
    const T = 2.8;

    while (t < T) {
      t += this.dt;
      const d = flat(this.pos, player.pos) || 1;
      const a = Math.atan2(this.pos.x - player.pos.x, this.pos.z - player.pos.z);
      const na = a + (g * 7.5 * this.dt) / Math.max(4, d);
      const r = d + (6 - d) * Math.min(1, this.dt * 2);
      this.pos.set(player.pos.x + Math.sin(na) * r, 0, player.pos.z + Math.cos(na) * r);
      this.turnTo(player.pos, 9);

      if ((k -= this.dt) < 0) {
        k = 0.75 - this.phase * 0.1;
        const T = 0.7 * this.fast;
        this.A.play(
          [
            [0.12, P.carga],
            [Math.min(T, 0.42), { ...P.clava, z: 0.2 }, 'in'],
            [Math.min(T, 0.42) + 0.2, { ...P.acecha, tyaw: g * 1.2, yaw: -g * 0.2 }],
          ],
          { hold: true },
        );
        this.drop(this.aim(0.35), 1.6, T, 26, () => this.ctx.shake(0.12));
      }

      yield;
    }

    this.A.play([[0.5, {}]]);
    yield 0.5;
  }
  /** ocho radios que giran: se baila entre ellos */
  *radios() {
    yield* this.leap(V());
    this.A.play([[0.4, P.conjura]], { hold: true });
    this.sfx('charge_boss', this.pos, { pitch: 1.1 });
    let a0 = Math.random() * TAU;

    for (let k = 0; k < 2 + this.phase; k++) {
      const T = (k ? 0.8 : 1.15) * this.fast;

      for (let i = 0; i < 6; i++) {
        const a = a0 + (i / 6) * TAU;
        this.tele('line', this.pos, {
          dir: V(Math.sin(a), 0, Math.cos(a)),
          len: 17,
          w: 2.4,
          dur: T,
        });
      }

      this.A.play(
        [
          [T - 0.14, P.conjura],
          [T, P.suelta, 'in'],
          [T + 0.12, P.suelta],
          [T + 0.4, P.conjura],
        ],
        { hold: true },
      );
      yield T;
      this.sfx('explosion', this.pos, { vol: 0.5, pitch: 1.2 });
      this.ctx.shake(0.25);
      let hit = false;

      for (let i = 0; i < 6; i++) {
        const a = a0 + (i / 6) * TAU;
        const d = V(Math.sin(a), 0, Math.cos(a));
        this.ctx.fx.fissure(this.pos, d, { element: 'sombra', len: 15, dur: 0.6 });

        if (!hit) {
          hit =
            this.area({ shape: 'line', pos: this.pos, dir: d, len: 17, w: 2.4, dmg: 30 }) !==
            'miss';
        }
      }

      a0 += TAU / 12;
    }

    this.A.play([[0.6, {}]]);
    yield 0.8;
  }
  *carrera() {
    for (let i = 0; i < this.phase; i++) {
      const T = 0.75 * this.fast;
      yield* this.face(0.25, 12);
      const len = 15;
      this.tele('line', this.pos, { dir: this.dir, len, w: 3.4, dur: T });
      this.A.play(
        [
          [T * 0.6, { ...P.abrazo, y: -0.2, up: 0.1 }],
          [T - 0.06, { ...P.abrazo, y: -0.28, z: -0.6, up: 0.1 }],
          [T + 0.06, P.embiste, 'in'],
          [T + 0.44, P.embiste],
          [T + 0.54, P.aprieta, 'in'],
          [T + 0.75, P.aprieta],
          [T + 1.1, {}],
        ],
        { hold: true },
      );
      yield T;
      const a = this.pos.clone();
      const to = this.keep(a.clone().addScaledVector(this.dir, len), 1);
      let t = 0;
      let hit = false;
      this.sfx('leap', this.pos, { pitch: 0.8 });

      while (t < 0.5) {
        t += this.dt;
        this.pos.lerpVectors(a, to, ease(Math.min(1, t / 0.5)));

        if (!hit && flat(this.pos, player.pos) < 2.1) {
          hit = this.area({ shape: 'circle', pos: this.pos.clone(), r: 2, dmg: 40 }) !== 'miss';
        }

        yield;
      }

      this.sfx('jaws', this.pos, { pitch: 0.7 });
      this.ctx.fx.burst('dust', this.pos, null, 1.6);
      yield 0.24;
    }

    yield 0.6;
  }

  /** salta encogiendo las patas y cae sobre todas a la vez */
  *leap(p, T = 0.75, h = 2) {
    this.A.play(
      [
        [0.2, { ...P.acecha, y: -0.42 }],
        [0.34, { ...P.acecha, y: 0.2 }, 'out'],
        [T + 0.1, { ...P.acecha, y: 0.1 }],
        [T + 0.24, { ...P.acecha, y: -0.4 }, 'in'],
        [T + 0.55, {}],
      ],
      { hold: true },
    );
    yield 0.22;
    this.ctx.fx.burst('dust', this.pos, null, 1.4);
    yield* this.moveTo(p, T, h);
    this.A.kick('y', -3);
    this.sfx('slam', this.pos, { pitch: 0.9, vol: 0.7 });
    this.ctx.shake(0.25);
    this.ctx.fx.burst('dust', this.pos, null, 1.8);
  }

  // ---------------- quistes y cura
  egg() {
    const n = this.props.filter((p) => p.egg).length;

    if (n >= 3) {
      return;
    }

    let p;
    let k = 0;

    do {
      const a = rnd(0, TAU);
      p = V(Math.sin(a) * 12.4, 0, Math.cos(a) * 12.4);
    } while (++k < 20 && this.props.some((q) => q.egg && flat(q.pos, p) < 7));

    const m = cyst(VIO);
    const e = new Prop(this, m, p, {
      r: 0.95,
      h: 1.3,
      hp: this.maxHp * 0.0027,
      tick: (q, dt) => m.userData.tick(dt, q.t),
      die: (q) => {
        guide.unpoint(q.gid);
        this.pool(q.pos);
      },
    });
    e.egg = true;
    this.ctx.fx.burst('dust', p, null, 1);
    this.tip('quiste', 'Rompe los quistes del borde: su charco limpia el veneno');
  }
  pool(p) {
    this.sfx('shatter', p);
    this.ctx.fx.nova(p.clone().setY(0.05), { element: 'luz', r: 3, dur: 0.4 });
    this.ctx.fx.zone('sanctuary', p.clone().setY(0.03), { r: 2.4, dur: 6, element: 'luz' });
    this.pools.push({ p: p.clone(), t: 6, k: 0 });
  }

  // ---------------- mecánicas
  /** los cuatro sellos: ella enciende un orden y hay que pisarlo igual. Cada error es veneno */
  *gate1() {
    this.ward = true;
    yield* this.leap(V(0, 0, -10.5));
    this.ry = 0;
    this.A.play([[0.5, P.conjura]], { hold: true });
    const L = SEALS.map((o) => {
      const m = seal(o.color, o.form);
      m.position.set(o.x, 0, o.z);
      this.scene.add(m);
      this.extra.push(m);
      return { ...o, m, k: 0, want: 0 };
    });
    const glow = () => {
      for (const s of L) {
        s.k += (s.want - s.k) * Math.min(1, this.dt * 12);
        s.m.userData.set(s.k);
      }
    };
    const pulse = this.run(
      (function* () {
        for (;;) {
          glow();
          yield;
        }
      })(),
      'sellos',
    );
    this.wide();
    const look = 'Mira en qué orden se encienden los sellos';
    const go = 'Ahora písalos tú en el mismo orden';
    yield* this.brief('serket-sellos', 'Los cuatro sellos', look, 'Cada error te envenena');
    const novice = !guide.known('serket-sellos');
    const order = [];
    let miss = 0;

    for (let r = 0; r < 3; r++) {
      // el orden no cambia entre rondas: solo crece
      while (order.length < 2 + r + (novice ? 0 : 1)) {
        let n;

        do {
          n = (Math.random() * 4) | 0;
        } while (n === order[order.length - 1]);

        order.push(n);
      }

      const N = order.length;
      this.ask(look, `Ronda ${r + 1} de 3`);
      yield 0.7;

      for (const [i, n] of order.entries()) {
        const s = L[n];
        s.want = 1;
        this.sfx('rune_on', s.m.position, { pitch: s.pitch });
        guide.point('sello', s.m.position, { kind: 'toma', r: 1.8, h: 1.4, label: `${i + 1}` });
        yield novice ? 0.95 : 0.75;
        s.want = 0;
        guide.unpoint('sello');
        yield 0.2;
      }

      this.sfx('ward_on', player.pos);
      // el sello que ya se pisa al empezar no cuenta hasta salir de él
      let on = L.findIndex((s) => flat(s.m.position, player.pos) < SEAL_R);
      let at = 0;
      let bad = 0;
      let t = 0;
      const T = novice ? 9 : 7;

      while (at < N) {
        t += this.dt;
        const want = L[order[at]];
        this.enc.set('sellos', { label: 'Sellos', n: at, max: N, color: '#6dffd6' });
        this.enc.set('prisa', {
          label: 'Pisa el siguiente',
          frac: 1 - t / T,
          color: '#c070ff',
          tone: T - t < 2.5 ? 'peligro' : '',
        });

        if (!guide.has('sello')) {
          this.ask(go, `Vas por el ${at + 1} de ${N}`);
        }

        const n = L.findIndex((s) => flat(s.m.position, player.pos) < SEAL_R);
        const step = n !== on && n >= 0;
        on = n;

        if (step && n === order[at]) {
          const s = L[n];
          at++;
          t = 0;
          guide.unpoint('sello');
          s.k = 1.3;
          this.sfx('soul_in', s.m.position, { pitch: 0.9 + at * 0.12 });
          this.ctx.fx.nova(s.m.position.clone().setY(0.05), { element: 'luz', r: 2.6, dur: 0.35 });
        } else if (step || t >= T) {
          miss++;
          bad++;
          t = 0;
          this.addMark(1);
          this.smite(novice ? 0.05 : 0.09);
          this.sfx('zone_sombra', player.pos);
          this.ctx.fx.nova(player.pos.clone().setY(0.05), { element: 'sombra', r: 2.4, dur: 0.4 });
          this.ask(
            step ? 'Ese no era: pisa el que está señalado' : 'Tardaste: pisa el que está señalado',
            'Te envenenaste',
            'mal',
          );
          guide.point('sello', want.m.position, { kind: 'ir', r: 1.8, h: 2, label: 'Era este' });
        }

        yield;
      }

      if (!bad) {
        this.cleanMarks(2);
      }

      this.ask(
        bad ? 'Ronda superada' : '¡Orden perfecto! Se te limpia el veneno',
        `Ronda ${r + 1} de 3`,
        'bien',
      );
      yield 0.9;
    }

    this.enc.clear('sellos');
    this.enc.clear('prisa');
    pulse.done = true;
    this.wide(false);
    L.forEach((s) => s.m.removeFromParent());
    this.ward = false;
    this.fast = 0.92;

    if (miss < 3) {
      this.win(miss ? 'Recordaste casi todo: ¡golpéala ahora!' : '¡Memoria perfecta! Golpéala');
      yield* this.open(miss ? 5 : 7.5);
    } else {
      this.verdict(false, `Fallaste ${miss} sellos: mira primero y luego písalos en ese orden`);
      this.A.play([[0.6, {}]]);
      yield 0.8;
    }
  }
  /** el nido: cuatro capullos con su cuenta atrás; el que llega a cero suelta un guardián */
  *gate2() {
    this.ward = true;
    yield* this.leap(V());
    this.A.play([[0.5, P.conjura]], { hold: true });
    const order = 'Rompe los capullos antes de que se abran';
    let left = 4;
    let born = 0;
    let live = false;
    const turn = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    const novice = !guide.known('serket-nido');
    const L = turn.map((n, i) => {
      const a = (n + 0.5) * (TAU / 4);
      const m = cyst(VIO);
      const id = 'capullo' + n;
      m.scale.setScalar(1.7);
      const T = 9 + i * 5 + (novice ? 3 : 0);
      const p = new Prop(this, m, V(Math.sin(a) * 9.6, 0, Math.cos(a) * 9.6), {
        r: 1.5,
        h: 2.3,
        hp: this.maxHp * 0.006,
        tick: (q, dt) => {
          m.userData.tick(dt, q.t);

          if (!live) {
            return;
          }

          q.left -= dt;
          m.scale.setScalar(1.7 + 0.5 * (1 - q.left / T) + (q.left < 3 ? rnd(0, 0.09) : 0));
          guide.point(id, q.pos, {
            kind: 'golpea',
            r: 1.9,
            h: 3.2,
            label: `Se abre en ${Math.max(0, Math.ceil(q.left))}`,
          });

          if (q.left <= 0) {
            born++;
            left--;
            guide.unpoint(id);
            this.sfx('shatter', q.pos, { pitch: 0.6 });
            this.ctx.fx.nova(q.pos.clone().setY(0.05), { element: 'sombra', r: 4, dur: 0.5 });
            this.addMark(1);

            // nunca más de tres a la vez: el resto llega como veneno
            if (this.ctx.enemies.filter((e) => e.guardian && !e.dead).length < 3) {
              this.sentry(q.pos.clone());
            } else {
              this.addMark(1);
            }

            this.ask('Se abrió un capullo: ¡rompe los demás!', '', 'mal');
            q.quit();
          }
        },
        die: (q) => {
          left--;
          guide.unpoint(id);
          this.cleanMarks(1);
          this.sfx('shatter', q.pos);
          this.ctx.fx.nova(q.pos.clone().setY(0.05), { element: 'luz', r: 3, dur: 0.4 });
        },
      });
      p.left = T;
      p.nest = true;
      this.ctx.fx.burst('dust', p.pos, null, 1.6);
      return p;
    });
    yield* this.brief('serket-nido', 'El nido', order, 'De cada uno que se abra sale un guardián');
    live = true;
    // uno ya está despierto y cuida el nido
    this.sentry(this.guardSpot(L.map((p) => ({ x: p.pos.x, z: p.pos.z, r: 1.6 }))));
    let k = 2.6;

    while (left > 0) {
      this.ask(order, `Quedan ${left}`);

      if ((k -= this.dt) < 0) {
        k = 3.4;
        const T = 1;
        const d = this.dirTo(this.aim(0.15));
        this.A.play(
          [
            [T - 0.14, P.conjura],
            [T, P.suelta, 'in'],
            [T + 0.2, P.suelta],
            [T + 0.6, P.conjura],
          ],
          { hold: true },
        );
        this.tele('line', this.pos, { dir: d, len: 16, w: 1.7, dur: T });
        this.run(
          (function* (g) {
            yield T;
            g.sfx('zone_sombra', g.pos);
            g.ctx.fx.fissure(g.pos, d, { element: 'sombra', len: 15, dur: 0.8 });
            g.area({ shape: 'line', pos: g.pos, dir: d, len: 16, w: 1.7, dmg: 28, heavy: false });
          })(this),
        );
      }

      this.turnTo(player.pos, 4);
      yield;
    }

    this.ward = false;
    this.fast = 0.85;

    if (born < 2) {
      this.win(born ? 'El nido cayó: ¡golpéala ahora!' : '¡No nació ninguno! Golpéala');
      yield* this.open(born ? 5.5 : 7);
    } else {
      this.verdict(false, `Se abrieron ${born} de 4: empieza por el de menos cuenta`);
      this.A.play([[0.6, {}]]);
      yield 0.6;
    }
  }
  /** la embestida: corre a ciegas en línea recta. Con una columna en medio, se estrella */
  *gate3() {
    this.ward = true;
    yield* this.leap(V());
    this.A.play([[0.5, P.acecha]], { hold: true });
    const L = [
      [-5.8, -5.8],
      [5.8, -5.8],
      [-5.8, 5.8],
      [5.8, 5.8],
    ].map(([x, z]) => {
      const p = new Prop(this, obelisk(), V(x, -5, z), { r: 0.95, h: 4.6, off: true });
      p.c = { x, z, r: 0.95, h: 4 };
      this.ctx.colliders.push(p.c);
      this.cols.push(p);
      return p;
    });

    for (let t = 0; t < 0.9;) {
      t += this.dt;

      for (const p of L) {
        p.root.position.y = -5 * (1 - ease(Math.min(1, t / 0.9)));
      }

      this.ctx.shake(0.04);
      yield;
    }

    const order = 'Ponte detrás de una columna para que se estrelle';
    const stay = 'Bien: espera ahí, se va a estrellar';
    yield* this.brief('serket-embestida', 'La embestida', order, 'Estréllala tres veces');
    const novice = !guide.known('serket-embestida');
    let crash = 0;
    let run = 0;
    const max = novice ? 11 : 9;

    while (crash < 3 && run < max && this.cols.length) {
      run++;
      const T = novice ? 2.6 : [2.1, 1.8, 1.5][crash];
      this.model.uniforms.uC.value.setHex(0xff4030);
      this.A.play([[T * 0.6, { ...P.abrazo, y: -0.2, up: 0.1 }]], { hold: true });
      this.sfx('charge_boss', this.pos, { pitch: 1.2 });
      const sheltered = () => this.cols.find((p) => between(p.pos, this.pos, player.pos));

      // apunta: la guía lleva detrás de la columna más a mano
      for (let t = 0; t < T;) {
        t += this.dt;
        this.turnTo(player.pos, 9);
        const ok = sheltered();
        const c =
          ok ||
          this.cols
            .filter((p) => flat(p.pos, this.pos) > 3.2)
            .sort((a, b) => flat(a.pos, player.pos) - flat(b.pos, player.pos))[0];

        if (c) {
          const d = V(c.pos.x - this.pos.x, 0, c.pos.z - this.pos.z).normalize();
          guide.point('refugio', this.keep(c.pos.clone().addScaledVector(d, 2.6), 0.6), {
            kind: 'ir',
            r: 1.4,
            label: ok ? 'Quédate' : 'Detrás de esta',
          });
        }

        this.ask(ok ? stay : order, `Choques: ${crash} de 3`, ok ? 'bien' : '');
        this.enc.set('embiste', {
          label: 'Va a embestir',
          frac: 1 - t / T,
          color: '#ff7a5a',
          tone: T - t < 0.8 ? 'peligro' : '',
        });
        yield;
      }

      // fija la línea y corre
      const d = this.dirTo(player.pos);
      const lock = 0.55;
      this.tele('line', this.pos, { dir: d, len: 24, w: 3, dur: lock });
      this.A.play(
        [
          [lock - 0.06, { ...P.abrazo, y: -0.28, z: -0.6, up: 0.1 }],
          [lock + 0.06, P.embiste, 'in'],
        ],
        { hold: true },
      );
      yield lock;
      guide.unpoint('refugio');
      this.enc.clear('embiste');
      this.sfx('leap', this.pos, { pitch: 0.7 });
      let hit = false;
      let col = null;
      const lim = 13;

      for (let s = 0; s < 26 && !col;) {
        const v = 27 * this.dt;
        s += v;
        this.pos.addScaledVector(d, v);
        col = this.cols.find((p) => flat(p.pos, this.pos) < 2.2);

        if (!col && !hit && flat(this.pos, player.pos) < 2) {
          hit = true;
          this.area({ shape: 'circle', pos: this.pos.clone(), r: 2.1, dmg: 44, marks: 2 });
        }

        if (Math.abs(this.pos.x) > lim || Math.abs(this.pos.z) > lim) {
          break;
        }

        yield;
      }

      this.model.uniforms.uC.value.setHex(VIO);

      if (col) {
        crash++;
        hitStop(0.1);
        this.topple(col);
        this.boom(this.pos.clone(), 3, 1, 'tierra');
        this.sfx('guard_break', this.pos);
        this.ask('¡Se estrelló! Golpéala', `Choques: ${crash} de 3`, 'bien');

        if (crash < 3) {
          this.ward = false;
          this.exposed = 2.6;
          this.pose('caido', 2.6);
          yield 2.6;
          this.ward = true;
        }
      } else {
        this.ctx.fx.burst('dust', this.pos, null, 1.8);
        this.ask(hit ? 'Te arrolló: pon una columna en medio' : order, '', hit ? 'mal' : '');
        this.A.play([
          [0.12, P.aprieta, 'in'],
          [0.5, P.acecha],
        ]);
        yield 0.7;
      }
    }

    this.cols.slice().forEach((p) => this.topple(p));
    this.ward = false;
    this.fast = 0.76;

    if (crash >= 3) {
      this.cleanMarks(4);
      this.win('Se partió el caparazón: ¡acaba con ella!');
      yield* this.open(8);
    } else {
      this.fail(0.5, 'Pon una columna entre ella y tú antes de que corra');
      this.addMark(2);
      this.A.play([[0.6, {}]]);
      yield 0.8;
    }
  }
  /** la columna se viene abajo y deja de estorbar */
  topple(p) {
    this.cols.splice(this.cols.indexOf(p), 1);
    const i = this.ctx.colliders.indexOf(p.c);

    if (i >= 0) {
      this.ctx.colliders.splice(i, 1);
    }

    this.ctx.fx.burst('stone', V(p.pos.x, 1, p.pos.z), null, 2.6);
    this.ctx.fx.burst('dust', V(p.pos.x, 0.5, p.pos.z), null, 2.6);
    this.sfx('slam_huge', p.pos, { vol: 0.8 });
    p.quit();
  }
  /** caparazón azul: si la golpeas antes de que corra, se derrumba; si no, arrolla */
  *embate() {
    yield* this.approach(6, 1.4, 6);
    const T = (guide.known('embate') ? 1.35 : 1.9) * this.fast;
    this.model.uniforms.uC.value.setHex(BLUE);
    this.sfx('ward_on', this.pos, { pitch: 0.8 });
    this.ctx.fx.nova(this.pos.clone().setY(0.05), { element: 'hielo', r: 4.5, dur: 0.5 });
    this.tip('embate', 'Se puso azul: golpéala antes de que corra y caerá');
    guide.point('embate', () => this.pos, { kind: 'toma', r: 2.4, h: 4.4, label: '¡Golpéala ya!' });
    this.A.play([[T * 0.5, { ...P.abrazo, y: -0.2, up: 0.1 }]], { hold: true });
    this.counter = 'espera';
    this.tele('line', this.pos, { dir: this.dir, len: 16, w: 3.4, dur: T });

    for (let t = 0; t < T && this.counter === 'espera'; t += this.dt) {
      yield;
    }

    const broke = this.counter === 'rota';
    this.counter = null;
    guide.unpoint('embate');
    this.model.uniforms.uC.value.setHex(VIO);
    guide.learn('embate', broke ? 2 : 1);

    if (broke) {
      hitStop(0.12);
      this.ctx.slowmo(0.5);
      this.ctx.shake(0.7);
      this.sfx('guard_break', this.pos);
      this.ctx.fx.nova(this.pos.clone().setY(0.05), { element: 'hielo', r: 7, dur: 0.6 });
      this.cleanMarks(1);
      yield* this.open(4, '¡Bien! La frenaste en seco: golpéala');
      return;
    }

    this.A.play(
      [
        [0.06, P.embiste, 'in'],
        [0.5, P.embiste],
        [0.6, P.aprieta, 'in'],
        [0.8, P.aprieta],
        [1.2, {}],
      ],
      { hold: true },
    );
    const a = this.pos.clone();
    const to = this.keep(a.clone().addScaledVector(this.dir, 15), 1);
    let hit = false;
    this.sfx('leap', this.pos, { pitch: 0.8 });

    for (let t = 0; t < 0.5;) {
      t += this.dt;
      this.pos.lerpVectors(a, to, ease(Math.min(1, t / 0.5)));

      if (!hit && flat(this.pos, player.pos) < 2.1) {
        hit =
          this.area({ shape: 'circle', pos: this.pos.clone(), r: 2, dmg: 44, marks: 2 }) !== 'miss';
      }

      yield;
    }

    yield 0.8;
  }
  onRa() {
    for (const p of this.props.slice()) {
      if (p.egg) {
        p.break();
      }
    }
  }

  hit(h = {}) {
    if (this.counter === 'espera' && h.stagger !== 0) {
      this.counter = 'rota';
    }

    const r = super.hit(h);

    if (h.stagger !== 0 && !this.dead) {
      const k = h.heavy ? 1 : 0.45;
      this.A.kick('torso', -2.4 * k);
      this.A.kick('roll', sgn() * 1.3 * k);
      this.A.kick('head', -3 * k);
      this.A.kick('tyaw', sgn() * 6 * k);
    }

    return r;
  }

  // ---------------- cuerpo
  pose(n, T = 0) {
    const { A } = this;

    if (n === 'caido') {
      const hondo = { ...P.caido, torso: 0.62, chest: 0.3 };
      A.play([
        [0.12, P.golpe, 'out'],
        [0.4, P.golpe],
        [0.75, P.caido, 'in'],
        [1.6, hondo],
        [2.6, P.caido],
        [Math.max(2.8, T - 1), hondo],
        [Math.max(3, T - 0.45), { ...P.acecha, down: 0.3 }],
        [T + 0.2, {}],
      ]);
    } else if (n === 'herida') {
      A.play([
        [0.1, P.golpe, 'out'],
        [0.5, {}],
      ]);
    } else if (n === 'cambio') {
      A.play([
        [0.12, P.golpe, 'out'],
        [0.55, { ...P.caido, down: 0.7 }],
        [1.05, { ...P.caido, down: 0.8 }],
        [1.35, P.ruge, 'out'],
        [2.4, P.ruge],
        [2.9, {}],
      ]);
      this.run(
        (function* (g) {
          yield 1.25;
          g.sfx('enemy_wind', g.pos, { pitch: 1.5, vol: 1.1 });
          g.sfx('brute_roar', g.pos, { pitch: 1.5, vol: 0.7 });
          g.ctx.shake(0.6);
          g.ctx.fx.nova(g.pos.clone().setY(0.05), { element: 'sombra', r: 8, dur: 0.6 });

          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU;
            g.ctx.fx.spikes?.(V(g.pos.x + Math.sin(a) * 4, 0, g.pos.z + Math.cos(a) * 4), {
              element: 'sombra',
              r: 1.4,
            });
          }
        })(this),
        'eco',
      );
    } else if (n === 'muerte') {
      A.play(
        [
          [0.16, P.golpe, 'out'],
          [0.6, { ...P.ruge, torso: -0.4 }],
          [1.1, P.caido, 'in'],
          [2.0, { ...P.caido, ...cola('muerta'), roll: 0.14 }],
          [
            3.4,
            {
              ...P.caido,
              ...cola('muerta'),
              torso: 0.95,
              chest: 0.5,
              head: 0.7,
              roll: 0.24,
              curl: 0.55,
              clawR: 0,
              clawL: 0,
            },
          ],
        ],
        { hold: true },
      );
    } else if (!n && A.busy && this.mode !== 'combate') {
      A.play([[Math.max(0.35, T), {}]]);
    }
  }
  onStop() {
    this.ward = false;

    if (this.state !== 'spawn') {
      this.air = 0;
      this.A.play([[0.35, {}]]);
    }

    this.counter = null;
    this.model.uniforms.uC.value.setHex(VIO);
    this.cols.slice().forEach((p) => this.topple(p));

    for (const id of [
      'sello',
      'refugio',
      'embate',
      'capullo0',
      'capullo1',
      'capullo2',
      'capullo3',
    ]) {
      guide.unpoint(id);
    }
  }
  animate(dt) {
    if (this.state === 'spawn') {
      // primero asoma la cola, luego el resto del cuerpo de un tirón
      const t = this.stateT;
      this.air =
        t < 0.9
          ? -4 + 1.7 * ease(clamp(t / 0.7, 0, 1))
          : -2.3 * (1 - clamp((t - 0.9) / 0.35, 0, 1)) ** 2;

      if (!this.born) {
        this.born = true;
        this.sfx('quake', this.pos, { pitch: 1.2 });
        this.A.play([
          [0.02, P.tensa],
          [0.9, P.tensa],
          [1.15, P.clava, 'in'],
          [1.5, { ...P.clava, y: -0.3 }],
          [1.95, P.acecha],
          [2.25, P.ruge, 'out'],
          [3.1, P.ruge],
          [3.7, {}],
        ]);
      }

      if (!this.slam && t > 1.18) {
        this.slam = true;
        this.boom(this.pos.clone().addScaledVector(this.dir, 3), 2.4, 0.7);
      }

      if (!this.said && t > 2.2) {
        this.said = true;
        this.sfx('enemy_wind', this.pos, { pitch: 1.5, vol: 1 });
      }

      if (this.air < -0.1 && Math.random() < dt * 18) {
        this.ctx.fx.burst('dust', this.pos, null, 1.6);
        this.ctx.fx.burst('stone', this.pos, null, 0.5);
      }

      if (t > 3.4 && this.ctx.ai !== false) {
        this.state = 'move';
        this.paintMarks();
      }
    } else if (!this.dead) {
      if ((this.eggT -= dt) < 0) {
        this.eggT = this.marks > 3 ? 7 : 12;
        this.egg();
      }

      // con mucho veneno, la guía señala dónde curarse
      const sick = this.marks >= 4 && !this.mec;

      for (const p of this.props) {
        if (p.egg) {
          p.gid ??= 'quiste' + (this.eggN = (this.eggN || 0) + 1);

          if (sick && !p.dead) {
            guide.point(p.gid, p.pos, { kind: 'golpea', r: 1.2, h: 2.4, label: 'Rompe: cura' });
          } else {
            guide.unpoint(p.gid);
          }
        }
      }

      for (const p of this.pools.slice()) {
        p.t -= dt;

        if (flat(p.p, player.pos) < 2.4 && (p.k -= dt) < 0) {
          p.k = 0.45;
          this.cleanMarks(1);
        }

        if (p.t <= 0) {
          this.pools.splice(this.pools.indexOf(p), 1);
        }
      }
    }

    const l = wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry);
    this.root.updateMatrixWorld(true);
    this.rig.update(
      dt,
      this.t,
      { pos: this.pos, ry: this.ry, air: this.air },
      this.exposed || this.dead ? 0 : clamp(l, -0.9, 0.9),
    );
    this.glow = 0.9 + clamp(this.A.v.arms, 0, 1.2) * 0.8;
  }
}

export const create = (s, t, o) => new Serket(s, t, o);
