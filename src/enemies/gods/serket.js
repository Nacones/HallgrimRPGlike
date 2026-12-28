// Serket, la que Cierra las Gargantas. Su veneno se cuenta: ocho marcas y no vuelves a respirar. Los quistes del borde guardan la cura.
import { player } from '../../core/state.js';
import { buildAnomaly, loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { createActor } from './actor.js';
import { God, Prop, TAU, V, clamp, ease, flat, rnd, sgn, wrap } from './god.js';
import { createLegs } from './legs.js';
import { cyst, disc } from './props.js';

const VIO = 0xb050ff;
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
      carrera: this.phase > 1 ? 1.6 : 0.6,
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
  /** siete escorpiones: la sala se enciende por sectores y estalla en el mismo orden */
  *gate1() {
    this.ward = true;
    yield* this.leap(V());
    this.A.play([[0.5, P.conjura]], { hold: true });
    const seeing = 'Mira: siete franjas se encienden una tras otra';
    const going = 'Estallan en ese orden: ponte en la que acaba de estallar';
    yield* this.brief('serket1', 'Los siete escorpiones', seeing, 'Estallarán en el mismo orden');
    const novice = !guide.known('serket1');
    this.good = 0;
    const N = 7;

    for (let r = 0; r < 2; r++) {
      const L = Array.from({ length: N }, (_, i) => i).sort(() => Math.random() - 0.5);
      const a0 = rnd(0, TAU);
      const T = (r ? 0.5 : 0.62) + (novice ? 0.12 : 0);
      this.ask(seeing, `Ronda ${r + 1} de 2`);
      const dirs = L.map((i) => a0 + (i / N) * TAU);
      const say = (i) => ({
        dir: V(Math.sin(dirs[i]), 0, Math.cos(dirs[i])),
        r: 14.5,
        arc: (TAU / N) * 0.98,
      });

      for (let i = 0; i < N; i++) {
        this.tele('cone', V(), { ...say(i), dur: T });
        this.sfx('rune', player.pos, { pitch: 0.7 + i * 0.12 });
        this.enc.set('siete', { label: 'Memoriza', n: i + 1, max: N, color: '#c070ff' });
        yield T;
      }

      this.ask(going, `Ronda ${r + 1} de 2`);
      this.sfx('charge_boss', this.pos, { pitch: 1.3 });
      yield novice ? 1.3 : 0.8;

      for (let i = 0; i < N; i++) {
        const w = r ? 0.72 : 0.85;
        // el aviso rojo de la franja que toca y, en verde, la que ya es segura
        this.tele('cone', V(), { ...say(i), dur: 0.42 });
        this.A.play(
          [
            [0.3, P.conjura],
            [0.42, P.suelta, 'in'],
            [0.55, P.suelta],
            [w, P.conjura],
          ],
          {
            hold: true,
          },
        );
        yield 0.42;
        const m = Math.min(N - 1, i);
        guide.point('hueco', V(Math.sin(dirs[m]) * 6, 0, Math.cos(dirs[m]) * 6), {
          kind: 'ir',
          r: 1.5,
          label: i < N - 1 ? 'Ya es segura' : 'Quédate',
        });
        this.enc.set('siete', {
          label: 'Estallan en ese orden',
          n: N - i,
          max: N,
          color: '#ff8ad0',
          tone: 'peligro',
        });
        const o = say(i);
        this.ctx.fx.cone?.(V(0, 0.05, 0), o.dir, { element: 'sombra', r: 14, arc: o.arc });

        for (let k = 2; k < 14; k += 3) {
          this.ctx.fx.spikes?.(V().addScaledVector(o.dir, k), { element: 'sombra', r: 1.4 });
        }

        this.sfx('explosion', V().addScaledVector(o.dir, 6), { vol: 0.7 });
        this.ctx.shake(0.3);
        const a = Math.abs(wrap(Math.atan2(player.pos.x, player.pos.z) - dirs[i]));

        if (a < TAU / N / 2 && Math.hypot(player.pos.x, player.pos.z) > 0.8) {
          this.smite(novice ? 0.13 : 0.26);
          this.addMark(novice ? 1 : 2);
          this.ask('Te alcanzó: entra en la franja verde, la que acaba de estallar', '', 'mal');
        } else {
          this.good = (this.good || 0) + 1;
        }

        yield w - 0.42 + (novice ? 0.2 : 0);
      }

      guide.unpoint('hueco');
    }

    this.enc.clear('siete');
    this.ward = false;
    this.fast = 0.92;

    if (this.good >= 12) {
      this.win('Se quedó sin escorpiones: ¡golpéala ahora!');
      yield* this.open(6);
    } else {
      this.verdict(false, `Te alcanzaron ${14 - this.good} de 14: sigue la franja verde`);
      this.A.play([[0.6, {}]]);
      yield 0.8;
    }
  }
  /** espejismos: cuatro Serket y una sola con ojos de oro */
  *gate2() {
    this.ward = true;
    this.A.play([[0.5, P.conjura]], { hold: true });
    const order = 'Golpea a la que brilla en dorado: las moradas son falsas';
    yield* this.brief('serket2', 'Cuatro Serket', order, 'Romper una falsa te envenena');
    const novice = !guide.known('serket2');
    this.ctx.dim(0.7);
    let miss = 0;

    for (let r = 0; r < 2; r++) {
      this.ctx.fx.phase?.(this.pos, { element: 'sombra' });
      this.sfx('blackhole', this.pos, { vol: 0.6 });
      const a0 = rnd(0, TAU);
      const real = (Math.random() * 4) | 0;
      const at = (i) =>
        V(Math.sin(a0 + (i * TAU) / 4) * 8.4, 0, Math.cos(a0 + (i * TAU) / 4) * 8.4);
      const fakes = [];
      this.pos.copy(at(real));
      this.model.uniforms.uC.value.setHex(0xffb030);

      for (let i = 0; i < 4; i++) {
        if (i !== real) {
          const m = buildAnomaly(D.data, { color: VIO });
          m.root.scale.setScalar(S);
          const q = rig(m);
          const p = new Prop(this, m.root, at(i), {
            r: 1.6,
            h: 3,
            hp: this.maxHp * 0.0018,
            tick: (e, dt) => {
              const ry = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
              e.mesh.rotation.y = ry;
              q.update(dt, this.t + i * 2, { pos: e.pos, ry, air: 0 });
              m.frame(dt, this.ctx.camera);
            },
            die: (e) => {
              miss++;
              this.addMark(2);
              this.ctx.fx.nova(e.pos.clone().setY(0.05), { element: 'sombra', r: 4, dur: 0.4 });
              this.sfx('shatter', e.pos);
            },
          });
          p.model = m;
          q.A.play([[0.6, { ...P.conjura, arms: 0.7 }]], { hold: true });
          fakes.push(p);
        }
      }

      this.ward = false;
      this.A.play([[0.6, { ...P.conjura, arms: 0.7 }]], { hold: true });
      this.brk = { hp: this.maxHp * 0.0032, max: 1 };
      let t = 0;
      const T = 11 - r * 2 + (novice ? 3 : 0);
      this.ask(order, `Ronda ${r + 1} de 2`);

      while (t < T && this.brk.hp > 0) {
        t += this.dt;
        this.turnTo(player.pos, 9);

        // si tarda, se le señala
        if (t > T * (novice ? 0.35 : 0.6) && !guide.has('oro')) {
          guide.point('oro', this.pos.clone(), { kind: 'golpea', r: 2, h: 4.6, label: 'Es esta' });
        }

        this.enc.set('ojos', {
          label: 'Encuentra a la verdadera',
          frac: 1 - t / T,
          color: '#ffcf70',
          tone: T - t < 3 ? 'peligro' : '',
        });

        // las cuatro cuentan igual: si solo se librara la verdadera, el cielo la delataría
        this.skyfall({
          every: 2.1,
          r: 1.6,
          dur: 0.85,
          dmg: 24,
          zones: [0, 1, 2, 3].map((i) => ({ x: at(i).x, z: at(i).z, r: 2.6 })),
        });

        yield;
      }

      const ok = this.brk.hp <= 0;
      this.brk = null;
      guide.unpoint('oro');

      for (const p of fakes) {
        p.model.dispose();
        p.quit();
      }

      if (!ok) {
        miss += 2;
        this.addMark(novice ? 1 : 3);
        this.smite(novice ? 0.18 : 0.4);
      } else {
        this.pose('herida');
        this.sfx('crit', this.pos);
        this.ctx.slowmo(0.35);
      }

      yield 0.6;
    }

    this.enc.clear('ojos');
    this.model.uniforms.uC.value.setHex(VIO);
    this.ctx.dim(1);
    this.fast = 0.85;

    if (miss < 2) {
      this.win('Ya no puede esconderse: ¡golpéala ahora!');
      yield* this.open(6);
    } else {
      this.verdict(false, 'La verdadera es la que brilla en dorado, no en morado');
      this.A.play([[0.6, {}]]);
      yield 0.6;
    }
  }
  /** abrazo: el cerco se cierra y hay que parar tres picadas mientras rompes su postura */
  *gate3() {
    yield* this.leap(V());
    this.A.play([[0.5, P.acecha]], { hold: true });
    yield* this.brief(
      'serket3',
      'El abrazo',
      'Golpéala sin parar hasta romper su barra blanca',
      'Quédate dentro del cerco y para su aguijón: le quita un cuarto de la barra',
    );
    guide.point('serket', () => this.pos, { kind: 'golpea', r: 2, h: 5 });
    let R = 13;
    const ring = disc(0.985, 1.012, VIO, 1);
    const wall = disc(1.012, 2.6, VIO, 0.12);
    this.scene.add(ring, wall);
    this.extra.push(ring, wall);
    let k = 0;
    let s = 2;
    const ok = yield* this.star(this.maxHp * 0.045, 18, 'Rompe su postura', {
      tick: (f) => {
        R = 13 - 7.2 * f;
        ring.scale.set(R, 1, R);
        wall.scale.set(R, 1, R);
        this.turnTo(player.pos, 5);

        if (Math.hypot(player.pos.x, player.pos.z) > R && (k -= this.dt) < 0) {
          k = 0.6;
          this.area({ shape: 'circle', pos: player.pos.clone(), r: 1, dmg: 18, heavy: false });
          this.tip('cerco', 'El cerco envenena: quédate dentro');
        }

        if ((s -= this.dt) < 0) {
          s = 2.5;
          const p = this.aim(0.2);
          this.A.play(
            [
              [0.35, P.carga],
              [0.7, P.tensa],
              [0.84, P.clava, 'in'],
              [1.05, P.clava],
              [1.5, P.acecha],
            ],
            { hold: true },
          );
          this.tele('circle', p, { r: 1.8, dur: 0.85, unblockable: false });
          this.run(
            (function* (q) {
              yield 0.85;
              const r = q.area({
                shape: 'circle',
                pos: p,
                r: 1.8,
                dir: V(player.pos.x - q.pos.x, 0, player.pos.z - q.pos.z).normalize(),
                dmg: 40,
                unblockable: false,
              });

              if (r === 'parry' && q.brk) {
                q.brk.hp -= q.brk.max * 0.28;
                q.sfx('guard_break');
              }
            })(this),
          );
        }
      },
    });
    ring.removeFromParent();
    wall.removeFromParent();
    guide.unpoint('serket');

    if (ok) {
      this.cleanMarks(4);
      yield* this.open(6.5);
    } else {
      this.boom(V(), 8, 1.4);
      this.A.play([
        [0.1, P.ruge],
        [0.25, P.suelta, 'in'],
        [0.7, P.suelta],
        [1.2, {}],
      ]);
      this.fail(0.7, 'No rompiste su barra blanca a tiempo');
      this.addMark(2);
      yield 0.8;
    }

    this.fast = 0.76;
  }
  onRa() {
    for (const p of this.props.slice()) {
      if (p.egg) {
        p.break();
      }
    }
  }

  hit(h = {}) {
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

    for (const id of ['oro', 'hueco', 'serket']) {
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
