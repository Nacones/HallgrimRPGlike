// Each-Uisge, el Caballo del Lago. Nunca se queda quieto: embiste, cocea y se mete en una poza para salir por otra.
// Su piel se pega a quien lo toca, y la brida es lo único que lo obliga a obedecer.
import { game, player } from '../../core/state.js';
import { hitStop } from '../../core/feedback.js';
import { loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { God, TAU, V, clamp, flat, pick, rnd, sgn, wrap } from './god.js';
import { createSteed } from './steed.js';

const S = 1.62;
const D = {
  type: 'uisge',
  label: 'Each-Uisge, el Caballo del Lago',
  hp: 11600,
  scale: S,
  element: 'hielo',
  color: 0x60f0e0,
  light: 0xc8fff8,
  radius: 1.5,
  height: 3.6,
  armor: 0.62,
  poise: 950,
  gates: [0.68, 0.34],
  guards: ['ahogado'],
  quiet: [1, 2],
  bound: 13.4,
  far: 1.24,
  rest: [0.7, 0.5, 0.35],
};
/** las cuatro pozas de la sala */
export const POOLS = [
  [-9.4, -8],
  [9.4, -8],
  [-9.4, 8.4],
  [9.4, 8.4],
].map(([x, z]) => V(x, 0, z));

export async function load() {
  D.data = await loadAnomaly('uisge');
}

const P = {
  '': {},
  alza: { rear: 1, neck: -0.35, head: 0.3, jaw: 0.5, ear: 0.8 },
  cae: { rear: -0.12, crouch: 0.5, neck: 0.5, head: -0.2, jaw: 0.3 },
  rasca: { crouch: 0.22, neck: 0.5, head: 0.2, ear: 1, paw: 1, jaw: 0.1 },
  cocea: { kick: 1, neck: 0.55, head: -0.1, ear: 1, jaw: 0.3 },
  recoge: { crouch: 0.75, neck: 0.25, ear: 1 },
  muerdeA: { neck: -0.5, head: 0.4, jaw: 0.62, ear: 1, crouch: 0.2 },
  muerdeB: { neck: 0.75, head: -0.45, jaw: -0.02, ear: 1, crouch: 0.3 },
  relincha: { neck: -0.5, head: -0.35, jaw: 0.66, ear: 0.6, crouch: 0.1 },
  caido: { crouch: 1.35, neck: 0.75, head: 0.3, roll: 0.16, jaw: 0.24, ear: 0.8 },
  golpe: { rear: 0.35, neck: -0.7, head: 0.5, roll: -0.2, jaw: 0.5, ear: 1 },
};

export class Uisge extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.body.remove(this.model.root);
    this.body.scale.setScalar(1);
    this.lampara.intensity = 40;
    this.lampara.distance = 15;
    this.lampara.position.set(1.6, 4.4, 4);
    this.st = createSteed(this.model, S, { step: (p, k) => this.hoof(p, k) });
    this.body.add(this.st.group);
    this.air = -4;
    this.trail = [];
  }
  hoof(p, k) {
    if (!this.ctx || this.air < -0.3) {
      return;
    }

    this.sfx('footstep_stone', p, { pitch: 0.85, vol: 1.2 * k });
    this.ctx.fx.burst('ice', p, null, 0.35 * k);
    this.ctx.shake(0.03 * k);
  }
  neigh(k = 1) {
    this.sfx('enemy_wind', this.pos, { pitch: 1.5, vol: k });
    this.sfx('brute_roar', this.pos, { pitch: 1.45, vol: 0.7 * k });
  }
  menu() {
    const d = flat(this.pos, player.pos);
    const a = Math.abs(
      wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry),
    );
    return {
      embestida: d > 5 ? 3 : 1.4,
      coz: d < 5 && a > 1.7 ? 6 : 0.2,
      pisoton: d < 6 ? 2.6 : 0.8,
      mordida: d < 6 && a < 1.2 ? 2.6 : 0.6,
      poza: 1.9,
      ronda: this.phase > 1 ? 1.7 : 0.8,
      rocio: 1.2,
    };
  }

  // ---------------- moverse
  /** galopa hasta `to`; curva suave y sin patinar */
  *gallop(to, v = 15, { width = 0, dmg = 40, near = null } = {}) {
    const o = this.pos.clone();
    const len = flat(o, to);
    const T = len / v;
    let t = 0;
    let hit = false;

    while (t < T) {
      t += this.dt;
      const k = Math.min(1, t / T);
      this.pos.lerpVectors(o, to, k < 0.12 ? k * k * 4.2 + k * 0.4 : k);

      if (width && !hit && flat(this.pos, player.pos) < width) {
        hit =
          this.area({ shape: 'circle', pos: this.pos.clone(), r: width, dir: this.dir, dmg }) !==
          'miss';
      }

      near?.(k);
      yield;
    }

    return hit;
  }
  splash(p, k = 1) {
    this.ctx.fx.geyser(p, { element: 'hielo', scale: 1.7 * k });
    this.ctx.fx.nova(p.clone().setY(0.05), { element: 'hielo', r: 3.4 * k, dur: 0.45 });
    this.sfx('wave', p, { pitch: 0.75, vol: k });
  }

  // ---------------- ataques
  /** embiste en línea, derrapa y vuelve a embestir */
  *embestida() {
    const n = 1 + this.phase;

    for (let i = 0; i < n; i++) {
      const T = (i ? 0.66 : 0.95) * this.fast;
      this.A.play([
        [0.16, { ...P.rasca, paw: 0 }],
        [0.34, P.rasca],
        [0.5, { ...P.rasca, paw: 0 }],
        [T, P.recoge],
      ]);
      yield* this.face(T * 0.5, 9);
      const d = this.dirTo(this.aim(0.28));
      this.ry = Math.atan2(d.x, d.z);
      const to = this.keep(
        this.pos.clone().addScaledVector(d, clamp(flat(this.pos, player.pos) + 6, 8, 20)),
      );
      this.tele('line', this.pos, { dir: d, len: flat(this.pos, to) + 1.4, w: 2.9, dur: T * 0.5 });
      yield T * 0.5;
      this.neigh(0.7);
      yield* this.gallop(to, 18, { width: 2.1, dmg: 40 });
      // clava los cascos
      this.A.play([
        [0.1, { rear: 0.22, crouch: 0.4, neck: -0.3 }, 'out'],
        [0.5, {}],
      ]);
      this.sfx('grind_stone', this.pos, { pitch: 1.3 });
      this.ctx.fx.burst('dust', this.pos, null, 1.6);
      yield 0.32;
    }

    yield 0.75;
  }
  /** cocea a quien se le pone detrás */
  *coz() {
    const T = 0.55 * this.fast;
    this.A.play([
      [T * 0.8, P.recoge],
      [T, P.recoge],
      [T + 0.12, P.cocea, 'in'],
      [T + 0.34, P.cocea],
      [T + 0.8, {}],
    ]);
    this.tip('coz', 'Cocea a quien se le pone detrás');
    this.tele('cone', this.pos, { dir: this.dir.clone().negate(), r: 5.6, arc: 1.9, dur: T + 0.1 });
    yield T + 0.1;
    this.sfx('slam_huge', this.pos, { pitch: 1.2 });
    this.ctx.shake(0.4);
    this.area({
      shape: 'cone',
      pos: this.pos,
      dir: this.dir.clone().negate(),
      r: 5.6,
      arc: 1.9,
      dmg: 46,
    });
    yield 0.7;
  }
  /** se encabrita y cae con los cascos: onda por el suelo */
  *pisoton() {
    yield* this.approach(4.6, 1.5, 6);
    const n = this.phase > 1 ? 2 : 1;

    for (let i = 0; i < n; i++) {
      const T = (i ? 0.72 : 0.98) * this.fast;
      this.A.play([
        [T * 0.55, P.alza, 'out'],
        [T * 0.9, P.alza],
        [T + 0.06, P.cae, 'in'],
        [T + 0.5, P.cae],
        [T + 0.95, {}],
      ]);
      this.neigh();
      yield* this.face(T * 0.5, 4);
      const c = this.keep(this.pos.clone().addScaledVector(this.dir, 2.2), 0.4);
      this.tele('circle', c, { r: 3.4, dur: T * 0.5 + 0.06 });
      yield T * 0.5 + 0.06;
      this.boom(c, 3.3, 1);
      this.splash(c, 0.9);
      this.area({ shape: 'circle', pos: c, r: 3.4, dmg: 48 });
      this.wave(c, { r0: 3.2, r1: 13, speed: 8.4, dmg: 26, fuerte: i === n - 1 });
      yield 0.5;
    }

    yield 0.7;
  }
  *mordida() {
    yield* this.approach(4.4, 1, 6.5);
    const n = 1 + this.phase;

    for (let i = 0; i < n; i++) {
      const T = (i ? 0.42 : 0.62) * this.fast;
      this.A.play([
        [T * 0.85, P.muerdeA],
        [T, P.muerdeB, 'in'],
        [T + 0.22, P.muerdeB],
        [T + 0.55, {}],
      ]);
      this.tele('cone', this.pos, { r: 4.9, arc: 1.3, dur: T, unblockable: false });
      yield* this.face(T * 0.75, 8);
      yield T * 0.25;
      this.sfx('jaws', this.pos, { pitch: 0.8 });
      this.run(this.moveTo(this.keep(this.pos.clone().addScaledVector(this.dir, 1.2)), 0.16));
      this.melee({ range: 4.8, arc: 1.4, dmg: 30, heavy: i === n - 1 });
      yield 0.2;
    }

    yield 0.7;
  }
  /** se hunde en la poza más cercana y sale embistiendo por otra: el agua que hierve lo delata */
  *poza() {
    const from = POOLS.slice().sort((a, b) => flat(a, this.pos) - flat(b, this.pos))[0];
    yield* this.dive(from);
    const n = this.phase;

    for (let i = 0; i < n; i++) {
      const at = pick(POOLS.filter((q) => q !== this.lastPool && flat(q, player.pos) > 4));
      this.lastPool = at;
      const T = 1.15 * this.fast;
      this.pos.copy(at);
      this.tip('poza', 'El agua que hierve dice por dónde va a salir');
      guide.point('sale', at, { kind: 'evita', r: 2.4, label: 'Sale de aquí', h: 1.8 });
      this.sfx('zone_hielo', at);
      let t = 0;
      let k = 0;

      while (t < T * 0.5) {
        t += this.dt;

        if ((k -= this.dt) < 0) {
          k = 0.12;
          this.ctx.fx.burst(
            'ice',
            at.clone().add(V(rnd(-1.8, 1.8), 0.1, rnd(-1.8, 1.8))),
            null,
            0.7,
          );
        }

        yield;
      }

      const d = this.dirTo(this.aim(0.3));
      const to = this.keep(at.clone().addScaledVector(d, clamp(flat(at, player.pos) + 5, 9, 19)));
      this.ry = Math.atan2(d.x, d.z);
      this.tele('line', at, { dir: d, len: flat(at, to) + 1, w: 3, dur: T * 0.5 });
      yield T * 0.5;
      guide.unpoint('sale');
      this.splash(at, 1.2);
      this.neigh();
      this.ward = false;
      this.A.play([
        [0.18, { tuck: 1, neck: -0.2, jaw: 0.5 }, 'out'],
        [0.5, {}],
      ]);
      this.run(this.surface(0.34));
      yield* this.gallop(to, 18, { width: 2.2, dmg: 42 });

      if (i < n - 1) {
        yield 0.2;
        const next = POOLS.slice().sort((a, b) => flat(a, this.pos) - flat(b, this.pos))[0];
        yield* this.dive(next);
      }
    }

    this.free = false;
    this.A.play([
      [0.1, { rear: 0.2, crouch: 0.35 }, 'out'],
      [0.5, {}],
    ]);
    yield 1.05;
  }
  /** galopa hasta la poza y se zambulle */
  *dive(p) {
    this.free = true;
    const d = this.dirTo(p);

    if (flat(this.pos, p) > 1) {
      yield* this.face(0.25, 12, p);
      this.ry = Math.atan2(d.x, d.z);
      yield* this.gallop(p, 16);
    }

    this.splash(p);
    this.ward = true;
    let t = 0;

    while (t < 0.3) {
      t += this.dt;
      this.air = -5 * (t / 0.3);
      yield;
    }
  }
  *surface(T) {
    let t = 0;

    while (t < T) {
      t += this.dt;
      const k = Math.min(1, t / T);
      this.air = -4 * (1 - k) ** 2 + Math.sin(k * Math.PI) * 0.9;
      yield;
    }

    this.air = 0;
  }
  /** da una vuelta al ruedo: cada tramo escupe un chorro hacia el centro */
  *ronda() {
    this.free = true;
    const s = sgn();
    const R = 10.6;
    const a0 = Math.atan2(this.pos.x, this.pos.z);
    yield* this.face(0.3, 10, V(Math.sin(a0) * R, 0, Math.cos(a0) * R));
    yield* this.gallop(V(Math.sin(a0) * R, 0, Math.cos(a0) * R), 14);
    this.tip('ronda', 'Los chorros van hacia el centro: colócate entre dos');
    const lap = TAU * (this.phase > 1 ? 1.25 : 0.9);
    let a = 0;
    let next = 0.4;

    while (a < lap) {
      const da = (15 / R) * this.dt;
      a += da;
      const u = a0 + s * a;
      this.pos.set(Math.sin(u) * R, 0, Math.cos(u) * R);
      this.ry = u + (s * Math.PI) / 2;

      if (a > next) {
        next += this.phase > 1 ? 0.52 : 0.66;
        const p = this.pos.clone();
        const dir = this.dirTo(V(rnd(-2, 2), 0, rnd(-2, 2)));
        const T = 1.05;
        this.tele('line', p, { dir, len: 19, w: 1.5, dur: T });
        this.run(
          (function* (g) {
            yield T;

            for (let i = 1; i < 10; i++) {
              g.ctx.fx.geyser(p.clone().addScaledVector(dir, i * 2), {
                element: 'hielo',
                scale: 0.8,
              });
            }

            g.sfx('wave', p, { pitch: 1.2, vol: 0.5 });
            g.area({ shape: 'line', pos: p, dir, len: 19, w: 1.5, dmg: 30, heavy: false });
          })(this),
          'eco',
        );
      }

      if (flat(this.pos, player.pos) < 1.9 && !(this.brush > this.t)) {
        this.brush = this.t + 0.8;
        this.area({ shape: 'circle', pos: this.pos.clone(), r: 1.9, dir: this.dir, dmg: 34 });
      }

      yield;
    }

    this.free = false;
    this.A.play([
      [0.1, { rear: 0.2, crouch: 0.35 }, 'out'],
      [0.5, {}],
    ]);
    yield 1;
  }
  /** se sacude el agua: gotas por toda la sala, dos de cada tres hacia ti */
  *rocio() {
    this.A.play([
      [0.3, P.relincha],
      [0.5, { ...P.relincha, roll: 0.24 }],
      [0.7, { ...P.relincha, roll: -0.24 }],
      [0.9, { ...P.relincha, roll: 0.24 }],
      [1.1, { ...P.relincha, roll: -0.2 }],
      [1.5, {}],
    ]);
    this.neigh();
    yield 0.4;
    const n = 6 + this.phase * 3;

    for (let i = 0; i < n; i++) {
      const p =
        i % 3
          ? this.aim(0.4).add(V(rnd(-1.6, 1.6), 0, rnd(-1.6, 1.6)))
          : this.keep(V(rnd(-12, 12), 0, rnd(-12, 12)));
      this.drop(this.keep(p), 1.7, 0.95 * this.fast, 24, (q) => {
        this.ctx.fx.geyser(q, { element: 'hielo', scale: 0.95 });
      });
      yield 0.14;
    }

    yield 1.1;
  }

  // ---------------- mecánicas
  /** la brida: golpéalo de frente cuando brilla, justo antes de que te arrolle */
  *gate1() {
    this.ward = true;
    this.free = true;
    const R = 10.4;
    const order = 'Cuando la brida brille, golpéalo de frente';
    yield* this.gallop(V(0, 0, -R), 15);
    yield* this.brief('uisge-brida', 'La brida', order, 'Tres golpes la rompen. Si dudas, esquiva');
    const novice = guide.known('uisge-brida') < 1;
    let good = 0;
    let ang = Math.PI;

    for (let i = 0; i < 6 && good < 3; i++) {
      // da media vuelta y elige de dónde viene
      const s = sgn();
      const lap = rnd(0.7, 1.5);
      let a = 0;

      while (a < lap) {
        a += (14 / R) * this.dt;
        const u = ang + s * a;
        this.pos.set(Math.sin(u) * R, 0, Math.cos(u) * R);
        this.ry = u + (s * Math.PI) / 2;
        this.ask(order, `Correas rotas: ${good} de 3`);
        yield;
      }

      const T = novice ? 0.95 : 0.72;
      this.A.play([
        [0.2, P.rasca],
        [0.45, { ...P.rasca, paw: 0 }],
        [T, P.recoge],
      ]);
      yield* this.face(T * 0.6, 14);
      const d = this.dirTo(player.pos);
      this.ry = Math.atan2(d.x, d.z);
      const to = this.keep(this.pos.clone().addScaledVector(d, 21), 0.6);
      this.tele('line', this.pos, { dir: d, len: flat(this.pos, to), w: 2.8, dur: T * 0.4 });
      yield T * 0.4;
      this.neigh();
      const o = this.pos.clone();
      const M = flat(o, to) / (novice ? 13 : 15.5);
      let t = 0;
      let hit = false;
      this.counter = null;

      while (t < M) {
        t += this.dt;
        this.pos.lerpVectors(o, to, Math.min(1, t / M));
        const q = flat(this.pos, player.pos);

        if (!this.counter && q < 7.6) {
          // el instante se estira: es el momento de golpear
          this.counter = 'espera';
          this.ctx.slowmo(novice ? 0.75 : 0.5);
          this.sfx('rune_on', this.pos, { pitch: 1.4 });
          this.ctx.fx.ring(this.pos.clone().setY(0.06), {
            color: 0x4aa8ff,
            r0: 3.4,
            r1: 0.6,
            dur: 0.5,
          });
          guide.point('brida', () => this.st.at('head', V()).setY(0), {
            kind: 'golpea',
            r: 1.6,
            h: 5.6,
            label: '¡Ahora!',
          });
        }

        this.glowB = this.counter === 'espera' ? 5 : 0;

        if (this.counter === 'rota') {
          break;
        }

        if (!hit && q < 2.1) {
          hit = true;
          this.counter = 'tarde';
          guide.unpoint('brida');

          if (player.iframes <= 0) {
            this.smite(novice ? 0.16 : 0.3);
            player.push.addScaledVector(d, 11);
          }
        }

        yield;
      }

      guide.unpoint('brida');
      this.glowB = 0;

      if (this.counter === 'rota') {
        good++;
        this.sfx('chain', this.pos);
        this.sfx('guard_break', this.pos);
        this.ctx.fx.burst('sparks', this.st.at('head', V()), null, 2);
        this.ctx.fx.nova(this.pos.clone().setY(0.05), { element: 'luz', r: 5, dur: 0.45 });
        this.ctx.shake(0.6);
        this.A.play([
          [0.1, P.golpe, 'out'],
          [0.6, P.golpe],
          [1.1, {}],
        ]);
        yield* this.moveTo(this.keep(this.pos.clone().addScaledVector(d, -3.5), 0.6), 0.5, 0.6);
        yield 0.4;
      }

      this.counter = null;
      ang = Math.atan2(this.pos.x, this.pos.z);
      yield* this.gallop(V(Math.sin(ang) * R, 0, Math.cos(ang) * R), 13);
    }

    this.ward = this.free = false;

    if (good >= 3) {
      this.B.brida.scale.setScalar(0.001);
      this.win('Sin brida no sabe a quién obedecer: ¡golpéalo!');
      yield* this.open(7.5);
    } else {
      this.fail(0.6, `Rompiste ${good} de 3 correas`);
      yield 0.6;
    }

    this.fast = 0.9;
  }
  /** su piel se pega: galopa contigo encima. Cada combinación acertada es un golpe en el lomo, y sale la siguiente */
  *gate2() {
    this.ward = this.free = true;
    yield* this.gallop(
      this.keep(player.pos.clone().addScaledVector(this.dirTo(player.pos), -2.4)),
      14,
    );
    this.sfx('jaws', this.pos, { pitch: 0.6 });
    const order = 'Pulsa las teclas que salen, en orden, y golpéalo desde su lomo';
    yield* this.brief(
      'uisge-lomo',
      'Pegado a su lomo',
      order,
      'Si se acaba el tiempo, te hunde en la poza',
    );
    const novice = guide.known('uisge-lomo') < 1;
    const NEED = 4;
    const ROUNDS = 6;
    const R = 8.2;
    const ride = { dip: 0, buck: 0, v: 11 };
    let hits = 0;
    player.cine = { p: player.pos.clone(), ry: player.ry, run: 0 };
    const from = player.pos.clone();
    const go = this.run(
      (function* (g) {
        let u = Math.atan2(g.pos.x, g.pos.z);
        let t = 0;
        const o = g.pos.clone();
        const seat = V();

        while (true) {
          t += g.dt;
          u += (ride.v / R) * g.dt;
          const near = Math.min(1, t / 0.8);
          const q = g.pos.clone();
          g.pos.lerpVectors(
            o,
            V(Math.sin(u) * R, 0, Math.cos(u) * R),
            near * near * (3 - 2 * near),
          );

          if (flat(q, g.pos) > 0.01) {
            const to = Math.atan2(g.pos.x - q.x, g.pos.z - q.z);
            g.ry += wrap(to - g.ry) * Math.min(1, g.dt * 9);
          }

          g.air = -ride.dip;
          const C = player.cine;

          if (C) {
            // sentado en el lomo de verdad: sigue al hueso, no a una altura fija
            g.st.saddle(seat);
            const k = Math.min(1, t / 0.45);
            C.p.lerpVectors(from, seat, k).y += Math.sin(k * Math.PI) * 1.3;
            C.ry = g.ry;
          }

          yield;
        }
      })(this),
      'monta',
    );
    game.hero.mount?.(1);
    yield 0.7;

    for (let i = 0; i < ROUNDS && hits < NEED; i++) {
      this.ask(order, `Golpes: ${hits} de ${NEED}`);
      ride.v = 11 + i * 0.7;
      const ok = yield* this.keys(
        (novice ? 3 : 4) + Math.min(2, i >> 1),
        (novice ? 5.4 : 4.4) - i * 0.18,
        true,
      );

      if (!player.alive) {
        break;
      }

      if (ok) {
        hits++;
        yield* this.lomazo(ride);
      } else {
        yield* this.chapuzon(ride, novice);
      }
    }

    go.done = true;
    game.hero.mount?.(0);
    this.air = 0;
    const land = this.keep(this.pos.clone().multiplyScalar(0.55), 1).setY(0);
    const won = hits >= NEED;

    if (won) {
      this.neigh();
      this.A.play([
        [0.12, P.alza, 'out'],
        [0.7, P.alza],
        [0.9, P.cae, 'in'],
        [1.3, {}],
      ]);
    }

    // baja de un salto, con el caballo ya vencido
    if (player.cine) {
      const a = player.cine.p.clone();
      let t = 0;

      while (t < 0.5) {
        t += this.dt;
        const k = Math.min(1, t / 0.5);
        player.cine.p.lerpVectors(a, land, k).y += Math.sin(k * Math.PI) * 0.9;
        yield;
      }
    }

    this.freePlayer();
    player.pos.copy(land);
    player.iframes = Math.max(player.iframes || 0, 0.8);
    this.ward = this.free = false;

    if (won) {
      this.win('Se quedó sin aire antes que tú: ¡golpéalo!');
      yield* this.open(7);
    } else {
      this.verdict(false, `Le diste ${hits} golpes; hacían falta ${NEED}`);
      yield 0.8;
    }

    this.fast = 0.8;
  }
  /** golpe desde el lomo: no te bajas, él lo acusa y sigue galopando */
  *lomazo(ride) {
    const h = game.hero;
    h.play?.('heavy', { speed: 1.7, fade: 0.06 });
    yield 0.26;
    const p = this.st.at('cuello0', V());
    this.ward = false;
    this.hit({ dmg: this.maxHp * 0.03, heavy: true, stagger: 1 });
    this.ward = true;
    hitStop(0.07);
    this.sfx('hit_heavy', p, { pitch: 0.8 });
    this.sfx('guard_break', p, { vol: 0.6 });
    this.ctx.fx.burst('blood', p, null, 1.6);
    this.ctx.fx.burst('sparks', p, null, 1.4);
    this.ctx.fx.nova(this.pos.clone().setY(0.05), { element: 'luz', r: 3.6, dur: 0.35 });
    this.ctx.shake(0.45);
    this.neigh(0.8);
    this.A.play([
      [0.1, { ...P.golpe, rear: 0.12 }, 'out'],
      [0.3, { ...P.golpe, rear: 0.12 }],
      [0.6, {}],
    ]);
    ride.v *= 0.8;
    yield 0.42;
  }
  /** falló la combinación: te mete en el agua, pero sigues agarrado */
  *chapuzon(ride, novice) {
    this.neigh();
    this.splash(this.pos, 1.3);
    let t = 0;

    while (t < 0.8) {
      t += this.dt;
      ride.dip = Math.sin(Math.min(1, t / 0.8) * Math.PI) * 2.2;
      yield;
    }

    ride.dip = 0;
    this.splash(this.pos, 1.1);
    // en plena escena no se recibe daño: se cuenta fuera de ella
    const scene = player.cine;
    player.cine = null;
    this.smite(novice ? 0.14 : 0.26);

    if (player.alive) {
      player.cine = scene;
    }

    yield 0.3;
  }
  hit(h = {}) {
    if (this.counter === 'espera' && h.stagger !== 0) {
      // de frente, no a la grupa
      const a = Math.abs(
        wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry),
      );

      if (a < 1.5) {
        this.counter = 'rota';
      }
    }

    const r = super.hit(h);

    if (h.stagger !== 0 && !this.dead) {
      this.A.kick('neck', (h.heavy ? 5 : 1.8) * sgn());
      this.A.kick('roll', (h.heavy ? 2 : 0.7) * sgn());
    }

    return r;
  }
  /** con la mecánica en marcha el golpe de la brida atraviesa su piel */
  onWard() {
    if (this.counter === 'espera') {
      this.hit({ dmg: 0, heavy: true, stagger: 1 });
    }
  }
  onStop() {
    this.ward = this.free = false;
    this.air = this.state === 'spawn' ? this.air : 0;
    game.hero?.mount?.(0);
    this.counter = null;
    this.glowB = 0;
    guide.unpoint('sale');
    guide.unpoint('brida');

    for (const o of this.co) {
      if (o.tag === 'monta') {
        o.done = true;
      }
    }

    if (this.state !== 'spawn') {
      this.air = 0;
    }
  }

  // ---------------- cuerpo
  get A() {
    return this.st.A;
  }
  pose(n, T = 0.6) {
    if (n === 'caido') {
      this.A.play([
        [0.16, P.golpe, 'out'],
        [0.45, P.golpe],
        [0.95, P.caido, 'in'],
        [Math.max(1.1, T - 0.5), P.caido],
        [T + 0.1, {}],
      ]);
    } else if (n === 'cambio') {
      this.A.play([
        [0.14, P.golpe, 'out'],
        [0.5, P.golpe],
        [1, P.recoge],
        [1.45, P.alza, 'out'],
        [2.3, P.alza],
        [2.5, P.cae, 'in'],
        [2.9, {}],
      ]);
      this.run(
        (function* (g) {
          yield 1.4;
          g.neigh();
          yield 1.05;
          g.boom(g.pos, 4, 1);
          g.splash(g.pos, 1.3);
        })(this),
        'eco',
      );
    } else if (n === 'muerte') {
      this.A.rest({ crouch: 2.1, neck: 0.9, head: 0.5, roll: 0.5, jaw: 0.2 });
      this.A.play([
        [0.2, P.alza, 'out'],
        [0.8, P.alza],
        [1.5, P.caido, 'in'],
      ]);
    } else if (!n && this.mode !== 'combate') {
      this.A.play([[0.4, {}]]);
    }
  }
  animate(dt) {
    if (this.state === 'spawn') {
      if (!this.said && this.stateT > 0.4) {
        this.said = true;
        this.splash(this.pos, 1.6);
        this.neigh();
        this.A.play([
          [0.3, { tuck: 1, neck: -0.3 }],
          [0.9, P.alza, 'out'],
          [2.1, P.alza],
          [2.3, P.cae, 'in'],
          [2.9, {}],
        ]);
      }

      const k = clamp((this.stateT - 0.4) / 0.7, 0, 1);
      this.air = this.said ? -4 * (1 - k) ** 2 : -4;

      if (this.stateT > 2.35 && !this.hitFloor) {
        this.hitFloor = true;
        this.boom(this.pos.clone().addScaledVector(this.dir, 1.6), 3, 0.7);
      }

      if (this.stateT > 3.1 && this.ctx.ai !== false) {
        this.state = 'move';
        this.air = 0;
      }
    }

    if (this.dead && this.stateT > 2.4) {
      this.air = -Math.min(5, (this.stateT - 2.4) * 1.1);
    }

    const look = wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry);
    this.st.update(dt, {
      pos: this.pos,
      ry: this.ry,
      air: this.air,
      look: this.exposed || this.dead ? 0 : look,
      camera: this.ctx.camera,
    });
    this.glow = 1 + (this.glowB || 0) * (0.6 + 0.4 * Math.sin(this.t * 22));
  }
}

export const create = (s, t, o) => new Uisge(s, t, o);
