// Crom Cruach, el Encorvado. Un ídolo clavado en mitad del llano: no camina. Pelean sus dos manos sueltas, sus tres caras y
// las doce piedras que lo rodean. Todo es geometría: hay que leer el suelo y girar con él.
import { player } from '../../core/state.js';
import { buildAnomaly, loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { createActor } from './actor.js';
import { God, TAU, V, clamp, ease, flat, lerp, pick, rnd, sgn, wrap } from './god.js';

const S = 1.7;
const D = {
  type: 'crom',
  label: 'Crom Cruach, el Encorvado',
  hp: 12200,
  scale: S,
  element: 'luz',
  color: 0xffc040,
  light: 0xffe0a0,
  radius: 1.7,
  height: 4.4,
  armor: 0.5,
  poise: 1150,
  gates: [0.74, 0.46, 0.2],
  guards: ['gorro', 'druida'],
  quiet: [2],
  few: [1, 3],
  bound: 13.6,
  far: 1.3,
  rest: [0.8, 0.6, 0.45, 0.35],
};
const RING = 11.4;
let stone = null;

export async function load() {
  [D.data, stone] = await Promise.all([loadAnomaly('crom'), loadAnomaly('idolo')]);
}

const REST = { nod: 0, jaw: 0, y: 0, tilt: 0, halo: 0, sway: 0 };
const TUNE = {
  nod: [1.8, 0.5],
  jaw: [3, 0.5],
  y: [1.6, 0.55],
  tilt: [1.4, 0.5],
  halo: [1, 0.8],
  sway: [1.2, 0.5],
};
const POSE = {
  '': {},
  mira: { nod: -0.06, jaw: 0.4, y: 0.12, halo: 1 },
  pega: { nod: 0.2, y: -0.06 },
  canta: { nod: -0.24, jaw: 0.7, y: 0.2, halo: 1 },
  cambio: { nod: -0.3, jaw: 0.8, y: 0.3, halo: 1.6 },
  caido: { nod: 0.5, tilt: 0.14, y: -0.3, jaw: 0.2 },
  muerte: { nod: 0.6, tilt: 0.3, y: -0.9, jaw: 0.3 },
};
/** dónde esperan las manos */
const HOVER = { R: V(-3, 2.1, 1.6), L: V(3, 2.1, 1.6) };

export class Crom extends God {
  constructor(scene, _, o) {
    super(scene, D, { ...o, x: 0, z: 0 });
    this.pos.set(0, 0, 0);
    this.free = true;
    this.fixed = true;
    this.lampara.intensity = 44;
    this.lampara.distance = 17;
    this.lampara.position.set(1.5, 5.4, 4.6);
    this.A = createActor(REST, TUNE);
    /** a qué ángulo apunta la primera de las tres caras */
    this.face0 = 0;
    this.faceTo = 0;
    this.faceV = 3;
    this.hand = {
      R: { p: HOVER.R.clone(), to: HOVER.R.clone(), v: 5, rx: 0, rz: 0, grip: 0, busy: false },
      L: { p: HOVER.L.clone(), to: HOVER.L.clone(), v: 5, rx: 0, rz: 0, grip: 0, busy: false },
    };
    this.beams = [];
    this.stones = [];

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const m = buildAnomaly(stone, { color: D.color });
      m.root.position.set(Math.sin(a) * RING, 0, Math.cos(a) * RING);
      m.root.rotation.y = a + Math.PI;
      m.root.scale.setScalar(1.05 + 0.12 * Math.sin(i * 2.4));
      scene.add(m.root);
      this.stones.push({ m, a, p: m.root.position, lit: 0, to: 0.12, y: -2.4, out: false });
    }
  }
  menu() {
    const d = Math.hypot(player.pos.x, player.pos.z);
    return {
      manotazos: 2.6,
      palmada: 2,
      miradas: 1.9,
      cuerdas: 2,
      sol: d < 7 ? 2 : 1,
      temblor: d < 6 ? 1.8 : 0.9,
      barrido: d < 7 ? 2 : 0.8,
    };
  }

  // ---------------- manos
  put(s, p, v = 7, rx = 0, rz = 0) {
    const h = this.hand[s];
    h.to.copy(p);
    h.v = v;
    h.rx = rx;
    h.rz = rz;
    h.busy = true;
  }
  let(s) {
    this.hand[s].busy = false;
  }
  /** la mano se planta sobre `p` y cae. Devuelve dónde cayó */
  *slam(s, { follow = 0.5, lock = 0.45, r = 2.5, dmg = 40, wave = false, bound = 12.6 } = {}) {
    const at = this.aim(0.15);
    this.put(s, at.clone().setY(3.3), 9, -0.25);
    let t = 0;

    while (t < follow) {
      t += this.dt;
      const to = this.aim(0.2);
      at.lerp(to, 1 - Math.exp(-this.dt * 9));
      at.x = clamp(at.x, -bound, bound);
      at.z = clamp(at.z, -bound, bound);
      this.hand[s].to.set(at.x, 3.3, at.z);
      yield;
    }

    this.tele('circle', at, { r, dur: lock });
    this.sfx('enemy_wind', at, { pitch: 0.6, vol: 0.7 });
    this.hand[s].to.set(at.x, 4.1, at.z);
    yield lock * 0.72;
    this.put(s, at.clone().setY(0.35), 34, 0.1);
    yield lock * 0.28;
    this.boom(at, r, 0.9);
    this.A.kick('nod', 1.6);
    this.area({ shape: 'circle', pos: at, r, dmg });

    if (wave) {
      this.wave(at, { r0: r, r1: 10, speed: 8, dmg: 24, fuerte: false });
    }

    return at;
  }

  // ---------------- ataques
  *manotazos() {
    this.pose('pega', 2);
    const n = 2 + this.phase;
    const f = this.fast;

    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 'L' : 'R';
      const o = i % 2 ? 'R' : 'L';
      this.let(o);
      yield* this.slam(s, {
        follow: (i ? 0.34 : 0.6) * f,
        lock: 0.52 * f,
        wave: i === n - 1 && this.phase > 1,
      });
      yield 0.12;
    }

    // la última mano queda clavada: es un buen momento
    yield 0.9;
    this.let('R');
    this.let('L');
    yield 0.4;
  }
  /** las dos palmas se cierran sobre ti */
  *palmada() {
    const n = this.phase > 1 ? 2 : 1;

    for (let i = 0; i < n; i++) {
      const c = this.aim(0.2);
      const a = i ? this.lastA + Math.PI / 2 : rnd(0, Math.PI);
      this.lastA = a;
      const d = V(Math.sin(a), 0, Math.cos(a));
      const T = (i ? 0.75 : 1) * this.fast;
      const L = 6.6;
      this.put('R', c.clone().addScaledVector(d, -L).setY(1), 8, 0, -1.35);
      this.put('L', c.clone().addScaledVector(d, L).setY(1), 8, 0, 1.35);
      this.tele('line', c.clone().addScaledVector(d, -L), { dir: d, len: L * 2, w: 3, dur: T });
      this.sfx('enemy_wind', c, { pitch: 0.55 });
      yield T - 0.14;
      this.put('R', c.clone().addScaledVector(d, -0.5).setY(1), 38, 0, -1.35);
      this.put('L', c.clone().addScaledVector(d, 0.5).setY(1), 38, 0, 1.35);
      yield 0.14;
      this.boom(c, 2.4, 1);
      this.sfx('thunder', c, { vol: 0.6 });
      this.area({
        shape: 'line',
        pos: c.clone().addScaledVector(d, -L),
        dir: d,
        len: L * 2,
        w: 3,
        dmg: 46,
      });
      yield 0.5;
    }

    yield 0.5;
    this.let('R');
    this.let('L');
    yield 0.4;
  }
  /** tres miradas, una por cara, que giran como las aspas de un molino */
  *miradas(
    T = 4.6 + this.phase * 0.5,
    { rate = 0.62 + this.phase * 0.08, flips = this.phase > 1 ? 1 : 0, dmg = 20 } = {},
  ) {
    this.pose('mira', T + 1);
    this.tip('miradas', 'Gira en el mismo sentido que sus miradas y no te alcanzan');
    let s = sgn();
    this.sfx('charge_boss', this.pos, { pitch: 0.7 });

    for (let i = 0; i < 3; i++) {
      const a = this.face0 + (i * TAU) / 3;
      this.tele('line', this.pos, { dir: V(Math.sin(a), 0, Math.cos(a)), len: 17, w: 1.7, dur: 1 });
    }

    this.faceV = 0;
    yield 1;
    this.beams = [0, 1, 2].map(() => this.ctx.fx.beam({ element: 'luz', width: 1.05 }));
    let t = 0;
    let hurt = 0;
    let v = 0;
    let turnAt = flips ? T * 0.52 : 1e9;

    while (t < T) {
      t += this.dt;
      hurt -= this.dt;

      if (t > turnAt) {
        // avisa y cambia de sentido
        turnAt = 1e9;
        s = -s;
        this.sfx('grind_stone', this.pos, { pitch: 0.7 });
        this.ctx.fx.ring(this.pos.clone().setY(0.06), { color: 0xffe08a, r0: 2, r1: 8, dur: 0.5 });
      }

      v += (s * rate - v) * Math.min(1, this.dt * 2.6);
      this.face0 += v * this.dt;
      this.faceTo = this.face0;
      this.sweep(dmg, hurt <= 0, () => (hurt = 0.3));
      this.ctx.shake(0.03);
      yield;
    }

    this.endBeams();
    this.faceV = 3;
    this.pose('', 0.5);
    yield 0.8;
  }
  /** dibuja los rayos y pega a quien esté debajo */
  sweep(dmg, can, hit) {
    this.beams.forEach((b, i) => {
      const a = this.face0 + (i * TAU) / 3;
      const d = V(Math.sin(a), 0, Math.cos(a));
      const O = V(d.x * 0.75, 3.45 + this.A.v.y, d.z * 0.75);
      b.set(O, V(d.x * 17, 0.1, d.z * 17));
      const { x, z } = player.pos;
      const al = x * d.x + z * d.z;

      if (can && al > 0.6 && Math.abs(x * d.z - z * d.x) < 1.15) {
        hit();
        this.area({
          shape: 'circle',
          pos: player.pos.clone().addScaledVector(d, -0.3),
          r: 1,
          dmg,
          heavy: false,
        });
      }

      if (Math.random() < this.dt * 14) {
        this.ctx.fx.burst('sparks', d.clone().multiplyScalar(rnd(4, 14)).setY(0.1), null, 0.5);
      }
    });
  }
  endBeams() {
    this.beams.forEach((b) => b.end());
    this.beams = [];
  }
  /** las piedras se hablan: cuerdas de luz de una a otra */
  *cuerdas() {
    this.pose('canta', 3);
    this.sfx('rune_on', this.pos, { pitch: 0.6 });
    const n = 2 + this.phase;

    for (let i = 0; i < n; i++) {
      const k = i % 3;
      const T = 0.95 * this.fast;
      const pairs = [];

      if (k === 0) {
        // paralelas
        const a = (Math.random() * 12) | 0;

        for (const j of [1, 2, 3, 4, 5]) {
          pairs.push([a + j, a - j]);
        }
      } else if (k === 1) {
        // estrella
        const a = (Math.random() * 3) | 0;

        for (const j of [0, 3, 6, 9]) {
          pairs.push([a + j, a + j + 5]);
        }
      } else {
        // la que te apunta y sus vecinas
        const near = Math.round((Math.atan2(player.pos.x, player.pos.z) / TAU) * 12);

        for (const j of [-1, 0, 1]) {
          pairs.push([near + j, near + 6 - j * 2]);
        }
      }

      for (const [a, b] of pairs) {
        this.cord(this.stones[((a % 12) + 12) % 12], this.stones[((b % 12) + 12) % 12], T);
      }

      yield T * 0.95;
    }

    yield 1;
  }
  cord(a, b, T) {
    const o = a.p.clone();
    const d = V().subVectors(b.p, o);
    const len = d.length();
    d.normalize();
    a.to = b.to = 1;
    this.tele('line', o, { dir: d, len, w: 1.2, dur: T });
    this.run(
      (function* (g) {
        yield T;
        const q = g.ctx.fx.beam({ element: 'luz', width: 0.8 });
        g.beams2 = (g.beams2 || []).concat(q);
        q.set(o.clone().setY(1.2), b.p.clone().setY(1.2));
        g.sfx('zone_hielo', o, { pitch: 1.6, vol: 0.4 });
        g.area({ shape: 'line', pos: o, dir: d, len, w: 1.2, dmg: 28, heavy: false });
        yield 0.16;
        q.end();
        a.to = b.to = 0.12;
      })(this),
      'eco',
    );
  }
  /** doce rayos del aro: primero unos huecos, luego los otros */
  *sol() {
    const n = this.phase > 1 ? 3 : 2;
    const o = rnd(0, TAU);
    this.pose('canta', 1 + n);
    this.tip('sol', 'Un hueco se llena y el de al lado queda libre: da un paso');

    for (let i = 0; i < n; i++) {
      const T = (i ? 0.78 : 1.1) * this.fast;

      for (let j = 0; j < 6; j++) {
        const a = o + (j * TAU) / 6 + (i % 2 ? TAU / 12 : 0);
        this.tele('cone', this.pos, {
          dir: V(Math.sin(a), 0, Math.cos(a)),
          r: 13,
          arc: TAU / 12,
          dur: T,
        });
      }

      yield T;
      this.sfx('explosion', this.pos, { pitch: 1.1, vol: 0.8 });
      this.ctx.shake(0.35);
      this.ctx.fx.nova(this.pos.clone().setY(0.05), { element: 'luz', r: 12, dur: 0.35 });
      const k = TAU / 6;
      const rel = wrap(Math.atan2(player.pos.x, player.pos.z) - o - (i % 2 ? k / 2 : 0));
      const u = Math.abs(rel - Math.round(rel / k) * k);

      if (u < TAU / 24) {
        this.area({ shape: 'circle', pos: this.pos, r: 13, dmg: 38 });
      }

      yield 0.18;
    }

    yield 0.9;
  }
  /** golpea con las dos manos el suelo a sus pies: anillos con huecos */
  *temblor() {
    this.pose('pega', 1.4);
    this.put('R', V(-2.4, 5, 1.5), 7);
    this.put('L', V(2.4, 5, 1.5), 7);
    const T = 1 * this.fast;
    this.tele('circle', this.pos, { r: 4.6, dur: T });
    yield T - 0.12;
    this.put('R', V(-2.4, 0.4, 1.5), 36);
    this.put('L', V(2.4, 0.4, 1.5), 36);
    yield 0.12;
    this.boom(this.pos, 4.6, 1.2);
    this.area({ shape: 'circle', pos: this.pos, r: 4.6, dmg: 46 });
    const n = this.phase + 1;

    for (let i = 0; i < n; i++) {
      const g = rnd(0, TAU);
      this.wave(this.pos, {
        r0: 4,
        r1: 14,
        speed: 7.6,
        dmg: 26,
        fuerte: false,
        gaps: [0, 1, 2].map((q) => [g + (q * TAU) / 3, 0.3]),
      });
      yield 0.72;
    }

    this.let('R');
    this.let('L');
    yield 0.7;
  }
  /** una mano barre media sala a ras de suelo */
  *barrido() {
    const s = sgn() > 0 ? 'R' : 'L';
    const g = s === 'R' ? 1 : -1;
    const to = Math.atan2(player.pos.x, player.pos.z);
    const a0 = to - g * 1.5;
    const a1 = to + g * 1.5;
    const R = clamp(Math.hypot(player.pos.x, player.pos.z), 4, 10);
    const T = 1 * this.fast;
    this.put(s, V(Math.sin(a0) * R, 0.8, Math.cos(a0) * R), 9, 0, 0);
    this.tele('cone', this.pos, {
      dir: V(Math.sin(to), 0, Math.cos(to)),
      r: R + 2,
      r0: R - 2,
      arc: 3,
      dur: T,
    });
    this.sfx('grind_stone', this.pos, { pitch: 0.6 });
    yield T;
    const M = 0.55;
    let t = 0;
    let hit = false;

    while (t < M) {
      t += this.dt;
      const a = lerp(a0, a1, ease(Math.min(1, t / M)));
      const p = V(Math.sin(a) * R, 0.6, Math.cos(a) * R);
      this.put(s, p, 40);
      this.ctx.fx.burst('dust', p.clone().setY(0.1), null, 0.8);

      if (!hit && flat(p, player.pos) < 2.3) {
        hit =
          this.area({
            shape: 'circle',
            pos: p.clone().setY(0),
            r: 2.2,
            dir: V(Math.cos(a) * g, 0, -Math.sin(a) * g),
            dmg: 40,
          }) !== 'miss';
      }

      yield;
    }

    yield 0.3;
    this.let(s);
    yield 0.8;
  }

  // ---------------- mecánicas
  /** que sus propias manos rompan las tres piedras que lo alimentan */
  *gate1() {
    this.ward = true;
    const first = (Math.random() * 4) | 0;
    const L = [0, 4, 8].map((k) => this.stones[(first + k) % 12]);
    const order = 'Ponte junto a una piedra encendida y apártate cuando la mano caiga';
    L.forEach((q, i) => {
      q.to = 2.4;
      guide.point('piedra' + i, q.p.clone().multiplyScalar(0.84), {
        kind: 'ir',
        r: 2,
        h: 3.8,
        label: 'Trae aquí la mano',
      });
    });
    yield* this.brief(
      'crom-piedras',
      'Las piedras encendidas',
      order,
      'Su mano te sigue: que la rompa ella',
    );
    const novice = guide.known('crom-piedras') < 1;
    const N = novice ? 11 : 9;
    let good = 0;

    for (let i = 0; i < N && good < 3; i++) {
      this.ask(order, `Piedras rotas: ${good} de 3`);
      this.enc.set('golpes', {
        label: 'Le quedan golpes',
        n: N - i,
        max: N,
        color: '#ffd060',
        tone: N - i < 3 ? 'peligro' : '',
      });
      const s = i % 2 ? 'L' : 'R';
      this.let(i % 2 ? 'R' : 'L');
      const at = yield* this.slam(s, {
        follow: novice ? 1.15 : 0.9,
        lock: novice ? 0.78 : 0.62,
        r: 2.7,
        dmg: novice ? 24 : 38,
        bound: 11,
      });
      const q = L.find((z) => !z.out && flat(z.p, at) < 4);

      if (q) {
        good++;
        guide.unpoint('piedra' + L.indexOf(q));
        this.crack(q);
      }

      this.guards({
        zones: L.filter((z) => !z.out).map((z) => ({ x: z.p.x * 0.84, z: z.p.z * 0.84, r: 2.2 })),
      });
      yield 0.3;
    }

    L.forEach((q, i) => {
      guide.unpoint('piedra' + i);
      q.to = 0.12;
    });
    this.enc.clear('golpes');
    this.let('R');
    this.let('L');
    this.ward = false;

    if (good >= 3) {
      this.win('Rompió lo que le daba fuerza: ¡golpéalo!');
      yield* this.open(7);
    } else {
      this.fail(0.6, `Se rompieron ${good} de 3 piedras`);
      yield 0.8;
    }

    this.fast = 0.92;
  }
  crack(q) {
    q.out = true;
    q.to = 0;
    this.boom(q.p, 2.6, 1);
    this.sfx('shatter', q.p);
    this.sfx('guard_break', q.p);
    this.ctx.fx.burst('stone', q.p.clone().setY(1.4), null, 2.4);
    this.ctx.fx.nova(q.p.clone().setY(0.05), { element: 'luz', r: 4, dur: 0.4 });
    this.A.kick('nod', -3);
  }
  /** el peso de quienes se arrodillaron: si te quedas quieto, te hunde */
  *gate2() {
    this.ward = true;
    this.put('R', V(-2.6, 5.4, 2), 5, -0.4);
    this.put('L', V(2.6, 5.4, 2), 5, -0.4);
    this.pose('canta', 20);
    const order = 'No te quedes quieto: sigue caminando';
    yield* this.brief('crom-rodillas', 'No te arrodilles', order, 'El que se para, se arrodilla');
    const novice = guide.known('crom-rodillas') < 1;
    const T = novice ? 15 : 18;
    let t = 0;
    let load = 0;
    let down = 0;
    const last = player.pos.clone();
    let next = 0.8;
    let spin = 0;
    const s = sgn();
    this.beams = [0, 1, 2].map(() => this.ctx.fx.beam({ element: 'luz', width: 0.9 }));
    this.faceV = 0;
    let hurt = 1;

    while (t < T) {
      t += this.dt;
      const v = flat(last, player.pos) / Math.max(this.dt, 1e-3);
      last.copy(player.pos);
      load = clamp(load + this.dt * (v > 1.6 ? -0.75 : novice ? 0.62 : 0.8), 0, 1);
      this.ask(
        load > 0.45 ? '¡Muévete!' : order,
        `Aguanta: ${Math.ceil(T - t)}`,
        load > 0.45 ? 'mal' : '',
      );
      this.enc.set('peso', {
        label: 'Te vence el peso',
        frac: load,
        color: '#ffd060',
        tone: load > 0.55 ? 'peligro' : '',
      });
      spin +=
        (s * (novice ? 0.34 : 0.44) * (t > T / 2 ? -1 : 1) - spin) * Math.min(1, this.dt * 1.4);
      this.face0 += spin * this.dt;
      this.faceTo = this.face0;
      hurt -= this.dt;
      this.sweep(novice ? 12 : 18, hurt <= 0, () => (hurt = 0.35));

      if (load >= 1) {
        load = 0;
        down++;
        this.sfx('slam_huge', player.pos);
        this.ctx.fx.nova(player.pos.clone().setY(0.05), { element: 'luz', r: 3, dur: 0.4 });
        this.smite(novice ? 0.14 : 0.26);
      }

      if (t > next && t < T - 1.6) {
        next = t + (novice ? 1.9 : 1.5);
        this.drop(this.aim(0.35), 2.1, 1.05, 26, (p) => this.boom(p, 2, 0.4));
      }

      yield;
    }

    this.endBeams();
    this.faceV = 3;
    this.enc.clear('peso');
    this.let('R');
    this.let('L');
    this.ward = false;

    if (down < 2) {
      this.win('No pudo doblarte: ¡golpéalo!');
      yield* this.open(6.5);
    } else {
      this.verdict(false, `Te arrodillaste ${down} veces`);
      yield 0.8;
    }

    this.fast = 0.84;
  }
  /** solo una cara está despierta: hay que ir donde mira */
  *gate3() {
    const order = 'Ponte frente a la cara encendida y golpéala';
    yield* this.brief('crom-caras', 'La cara despierta', order, 'Las otras dos son piedra');
    this.pose('mira', 24);
    this.faceV = 2.4;
    let hold = 0;
    let round = 0;
    const front = () => Math.abs(wrap(Math.atan2(player.pos.x, player.pos.z) - this.face0)) < 0.62;
    const at = () => V(Math.sin(this.face0) * 3.6, 0, Math.cos(this.face0) * 3.6);
    guide.point('cara', at, { kind: 'golpea', r: 1.9, h: 5, label: 'Esta cara' });
    this.awake = true;
    const ok = yield* this.star(this.maxHp * 0.04, 22, 'Rompe la cara despierta', {
      only: front,
      tick: () => {
        this.ask(front() ? '¡Golpéala!' : order, '', front() ? 'bien' : '');

        if ((hold -= this.dt) < 0) {
          // gira a otro lado y castiga donde estabas
          hold = 4.4 - Math.min(1.2, round * 0.3);
          round++;
          const a = this.faceTo;
          this.faceTo = a + pick([-1, 1]) * rnd(1.7, 2.6);
          this.sfx('grind_stone', this.pos, { pitch: 0.8 });

          if (round > 1) {
            this.tele('cone', this.pos, {
              dir: V(Math.sin(a), 0, Math.cos(a)),
              r: 8.4,
              arc: 1.5,
              dur: 1,
            });
            this.run(
              (function* (g) {
                yield 1;
                g.boom(V(Math.sin(a) * 4, 0, Math.cos(a) * 4), 3, 0.7);
                g.area({
                  shape: 'cone',
                  pos: g.pos,
                  dir: V(Math.sin(a), 0, Math.cos(a)),
                  r: 8.4,
                  arc: 1.5,
                  dmg: 38,
                });
              })(this),
            );
          }
        }
      },
    });
    this.awake = false;
    guide.unpoint('cara');
    this.faceV = 3;

    if (ok) {
      yield* this.open(7);
    } else {
      this.boom(this.pos, 9, 1.4);
      this.fail(0.7, 'No rompiste la cara despierta a tiempo');
      yield 0.8;
    }

    this.fast = 0.76;
  }
  onStop() {
    this.ward = false;
    this.awake = false;
    this.endBeams();
    this.beams2?.forEach((b) => b.end());
    this.beams2 = [];
    this.faceV = 3;
    this.let('R');
    this.let('L');
    guide.unpoint('cara');

    for (const q of this.stones) {
      q.to = q.out ? 0 : 0.12;
    }
  }

  // ---------------- cuerpo
  pose(n, T = 0.6) {
    const p = { ...REST, ...POSE[n] };

    if (n === 'caido' || n === 'muerte') {
      this.A.rest(POSE[n]);
      this.A.stop();
      this.put('R', V(-2.7, 0.3, 2.2), 6, 0.1);
      this.put('L', V(2.7, 0.3, 2.2), 6, 0.1);
      return;
    }

    this.A.rest({});

    if (!n) {
      this.A.stop();
      this.let('R');
      this.let('L');
      return;
    }

    this.A.play([
      [Math.min(0.45, T * 0.4), p, 'out'],
      [T, p, 'io'],
    ]);

    if (n === 'cambio') {
      this.put('R', V(-3.6, 4.6, 1), 5, -0.6, 0.4);
      this.put('L', V(3.6, 4.6, 1), 5, -0.6, -0.4);
    }
  }
  animate(dt) {
    const { A, B } = this;
    const t = this.t;

    if (this.state === 'spawn') {
      // las piedras salen de la tierra una tras otra; luego, él
      this.stones.forEach((q, i) => {
        if (this.stateT > 0.2 + i * 0.09 && q.y < 0) {
          if (q.y < -2.3) {
            this.ctx.fx.burst('dust', q.p.clone().setY(0.1), null, 1.6);
            this.sfx('rocks', q.p, { pitch: 0.9 + i * 0.03, vol: 0.5 });
          }

          q.y = Math.min(0, q.y + dt * 6);
        }
      });
      this.air = -5 * (1 - ease(clamp((this.stateT - 1.1) / 1.2, 0, 1)));

      if (!this.said && this.stateT > 1.2) {
        this.said = true;
        this.sfx('brute_roar', this.pos, { pitch: 0.5 });
        this.ctx.shake(0.8);
        this.boom(this.pos, 4, 0.8);
      }

      if (!this.up && this.stateT > 2.2) {
        this.up = true;
        this.pose('canta', 1.2);
      }

      if (this.stateT > 3.4 && this.ctx.ai !== false) {
        this.state = 'move';
      }
    }

    // quien se salta la entrada lo encuentra ya de pie, con sus piedras fuera
    if (this.state !== 'spawn' && !this.dead && !this.risen) {
      this.risen = true;
      this.air = 0;
      this.stones.forEach((q) => (q.y = Math.max(q.y, 0)));
    }

    if (this.dead) {
      this.air = -Math.min(5.4, Math.max(0, this.stateT - 1.6) * 1.1);
    }

    A.update(dt);
    const { v } = A;
    const br = Math.sin(t * 0.9);
    this.ry = 0;

    // la cara más cercana busca al jugador cuando nadie manda otra cosa
    if (this.faceV > 0 && !this.dead) {
      if (!this.awake && !this.exposed) {
        const to = Math.atan2(player.pos.x, player.pos.z);
        const d = wrap(to - this.faceTo);
        this.faceTo += d - Math.round(d / (TAU / 3)) * (TAU / 3);
      }

      const d = this.awake ? this.faceTo - this.face0 : wrap(this.faceTo - this.face0);
      this.face0 += clamp(d, -this.faceV * dt, this.faceV * dt);
    }

    B.cuerpo.position.set(0, v.y * 0.6 + br * 0.012, 0);
    B.cuerpo.rotation.set(v.tilt * 0.6 + br * 0.006, 0, v.tilt * 0.5 + Math.sin(t * 0.7) * 0.008);
    B.cabeza.rotation.set(v.nod * 0.5, this.face0, Math.sin(t * 0.8) * 0.02, 'YXZ');
    B.cabeza.position.y = this.model.rest.cabeza.y + v.y * 0.35 + br * 0.015;
    B.halo.rotation.z = this.spin = (this.spin || 0) + dt * (0.16 + v.halo * 1.5);
    const pulse = 1 + 0.02 * Math.sin(t * 5) * v.halo;
    B.halo.scale.setScalar(pulse);

    // manos: van a su sitio con peso y nunca están del todo quietas
    for (const s of ['R', 'L']) {
      const h = this.hand[s];
      const g = s === 'R' ? 1 : -1;

      if (!h.busy) {
        const a = Math.atan2(player.pos.x, player.pos.z);
        h.to.set(
          Math.sin(a - g * 1.15) * 3.5,
          2.1 + Math.sin(t * 1.3 + g) * 0.22,
          Math.cos(a - g * 1.15) * 3.5,
        );
        h.v = 3.2;
        h.rx = h.rz = 0;
      }

      h.p.lerp(h.to, 1 - Math.exp(-dt * h.v));
      const b = B['mano' + s];
      b.position.set(h.p.x / S, h.p.y / S - B.cuerpo.position.y, h.p.z / S);
      const a = Math.atan2(h.p.x, h.p.z);
      h.yaw = (h.yaw ?? a) + wrap(a - (h.yaw ?? a)) * (1 - Math.exp(-dt * 8));
      h.x =
        (h.x ?? 0) + (h.rx + Math.sin(t * 1.1 + g) * 0.05 - (h.x ?? 0)) * (1 - Math.exp(-dt * 8));
      h.z =
        (h.z ?? 0) +
        (h.rz + Math.sin(t * 0.9 + g * 2) * 0.06 - (h.z ?? 0)) * (1 - Math.exp(-dt * 8));
      b.rotation.set(h.x, h.yaw, h.z, 'YXZ');
    }

    for (const q of this.stones) {
      q.lit += (q.to - q.lit) * (1 - Math.exp(-dt * 5));

      if (q.out || this.dead) {
        q.y = Math.max(-2.6, q.y - dt * (q.out ? 1.6 : 0.9));
      }

      q.p.y = q.y;
      q.m.uniforms.uE.value = q.lit * (1 + 0.15 * Math.sin(t * 6 + q.a));
      q.m.frame(dt, this.ctx.camera);
    }

    this.glow = this.exposed ? 0.4 : 1 + v.halo * 0.8 + (this.awake ? 0.8 : 0);
  }
  clean() {
    this.endBeams();
    super.clean();
  }
  dispose() {
    this.stones.forEach((q) => {
      q.m.root.removeFromParent();
      q.m.dispose();
    });
    this.stones = [];
    super.dispose();
  }
}

export const create = (s, t, o) => new Crom(s, t, o);
