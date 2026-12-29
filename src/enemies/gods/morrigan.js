// La Morrígan, la que Elige. Tres hermanas en un solo cuerpo. Pelea desde el aire: plumas, pasadas rasantes y picadas.
// Cuando clava la lanza en el suelo y tira de ella es cuando se la puede tocar de verdad.
import { player } from '../../core/state.js';
import { buildAnomaly, loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { MORRIGAN as P, MORRIGAN_GUARDS as GUARDS } from './annwn-poses.js';
import { Flock, feather, pyre } from './annwn-props.js';
import { createBiped } from './biped.js';
import { Duelist } from './duelist.js';
import { Prop, TAU, V, clamp, ease, flat, lerp, rnd } from './god.js';

const S = 2.0;
const D = {
  type: 'morrigan',
  label: 'La Morrígan, la que Elige',
  hp: 13000,
  scale: S,
  element: 'rayo',
  color: 0xff3a48,
  light: 0xffd8e0,
  radius: 1.2,
  height: 3.8,
  armor: 0.62,
  poise: 1000,
  gates: [0.74, 0.46, 0.2],
  guards: ['banshee', 'sabueso'],
  quiet: [1, 3],
  bound: 13.4,
  far: 1.28,
  rest: [0.7, 0.5, 0.38, 0.3],
};

export async function load() {
  D.data = await loadAnomaly('morrigan');
}

const hair = (c) => ({
  n: [0, 1, 2].map((i) => `pe${c}${i}`),
  k: 40,
  z: 5,
  g: 10,
  tip: V(0, -0.24, -0.02),
  limit: 0.6,
});
const CHAINS = [
  hair('R'),
  hair('C'),
  hair('L'),
  { n: ['cp0', 'cp1', 'cp2'], k: 26, z: 5, g: 14, tip: V(0, -0.27, -0.03), limit: 0.9 },
];
/** alas plegadas: giros de hombro, codo y mano. Abiertas, todo a cero */
const FOLD = [
  [0, 0.9, 0.5],
  [0, -0.3, -0.8],
  [0, 0, -0.55],
];

/** alas de un cuerpo: `open` 0 plegadas, 1 extendidas; `beat`, fuerza del aleteo */
function wings() {
  const w = { open: 0, to: 0, beat: 0, beatTo: 0, t: Math.random() * 5, rate: 1 };
  w.apply = (dt, B) => {
    w.open += (w.to - w.open) * (1 - Math.exp(-dt * 7));
    w.beat += (w.beatTo - w.beat) * (1 - Math.exp(-dt * 6));
    w.t += dt * lerp(1, 2.5, w.beat) * w.rate;
    const k = 1 - w.open;

    for (const s of ['R', 'L']) {
      const g = s === 'R' ? -1 : 1;

      for (let i = 0; i < 3; i++) {
        // el aleteo baja con fuerza y la punta llega tarde
        const u = Math.sin(w.t * TAU - i * 0.85);
        const beat = (u > 0 ? u : u * 0.7) * [0.5, 0.42, 0.5][i] * w.beat;
        const idle = Math.sin(w.t * 1.3 - i * 0.6) * 0.03;
        const f = FOLD[i];
        B[`al${i}${s}`].rotation.set(
          f[0] * k,
          (f[1] * k + (i === 0 ? 0.16 * w.beat * Math.cos(w.t * TAU) : 0)) * g,
          (f[2] * k + beat + idle) * g,
        );
      }
    }
  };
  return w;
}

export class Morrigan extends Duelist {
  constructor(scene, _, o) {
    const w = wings();
    super(scene, D, o, {
      S,
      P,
      guards: GUARDS,
      blade: [0.8, 1.38, 0.04],
      step: 0.95,
      air0: 7,
      cu: { chains: CHAINS, after: (dt, B) => w.apply(dt, B) },
    });
    this.w = w;
    this.flocks = [];
    this.darts = [];
    this.sis = [];
    this.high = 0;
    this.y = 7;
  }
  voice() {
    this.sfx('enemy_wind', this.pos, { pitch: 1.9 });
    this.sfx('brute_roar', this.pos, { pitch: 1.7, vol: 0.7 });
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      lanza: d < 7 ? 2.6 : 1.4,
      picada: 2.6,
      plumas: d > 4 ? 2.4 : 1.4,
      rasante: 2,
      vendaval: d < 6 ? 2.2 : 0.7,
      bandada: this.phase > 1 && !this.hunt ? 1.6 : 0.5,
    };
  }

  // ---------------- volar
  /** sube o baja a `h` metros y ajusta las alas */
  fly(h) {
    this.high = h;
    this.w.to = h > 0.3 ? 1 : 0;
    this.w.beatTo = h > 0.3 ? 1 : 0;
  }
  *rise(h, T = 0.4) {
    this.fly(h);
    this.cu.play([[T, P.vuela]], { hold: true });
    this.sfx('leap', this.pos, { pitch: 1.1 });
    this.ctx.fx.burst('dust', this.pos, null, 1.2);
    yield T;
  }
  *land() {
    this.fly(0);
    this.cu.play([
      [0.25, P.picaB],
      [0.6, this.stance()],
    ]);
    yield 0.4;
  }
  /** pluma que vuela en línea y se clava */
  dart(from, dir, len, { T = 0.55, w = 0.8, dmg = 22 } = {}) {
    const o = from.clone().setY(0);
    this.tele('line', o, { dir, len, w, dur: T, unblockable: false });
    this.run(
      (function* (g) {
        yield T;
        const m = feather();
        m.rotation.y = Math.atan2(dir.x, dir.z);
        g.scene.add(m);
        const q = { m, t: 0 };
        g.darts.push(q);
        let u = 0;
        let hit = false;

        while (u < len) {
          u += 30 * g.dt;
          const k = Math.min(1, u / len);
          m.position.copy(o).addScaledVector(dir, Math.min(u, len));
          m.position.y = lerp(from.y, 0.3, k);
          m.rotation.z += g.dt * 9;
          const x = player.pos.x - m.position.x;
          const z = player.pos.z - m.position.z;

          if (
            !hit &&
            Math.abs(x * dir.x + z * dir.z) < 1 &&
            Math.abs(x * dir.z - z * dir.x) < w * 0.6 + 0.2
          ) {
            hit = true;
            const r = g.area({
              shape: 'circle',
              pos: m.position.clone().setY(0),
              r: 1,
              dir,
              dmg,
              heavy: false,
              unblockable: false,
            });

            if (r !== 'miss') {
              break;
            }
          }

          yield;
        }

        q.stuck = true;
        m.position.y = 0.35;
        m.rotation.x = 0.7;
      })(this),
      'eco',
    );
  }

  // ---------------- ataques
  /** en el suelo: estocadas rápidas que avanzan, y un revés con el ala */
  *lanza() {
    this.fly(0);
    const n = 1 + this.phase;
    const plan = [];

    for (let i = 0; i < n; i++) {
      plan.push({
        a: P.puntaA,
        b: P.puntaB,
        w: i ? 0.4 : 0.66,
        dmg: 24,
        r: 7,
        line: 1.5,
        go: 2.2,
        pitch: 1.15,
      });
    }

    plan.push({
      a: P.revesA,
      b: P.revesB,
      c: P.revesC,
      w: 0.6,
      dmg: 32,
      r: 5.4,
      arc: 2.6,
      go: 1,
      pitch: 0.95,
      heavy: true,
      then: () => (this.w.beat = 1.4),
    });
    yield* this.chain(plan, { dist: 6, v: 7.5, rest: 0.75 });
  }
  /** sube hasta perderse y cae con la lanza por delante */
  *picada() {
    const n = this.phase;
    this.tip('picada', 'Su sombra te sigue y luego se detiene: ahí va a caer');

    for (let i = 0; i < n; i++) {
      this.ward = this.free = true;
      this.fly(11);
      this.cu.play(
        [
          [0.3, P.vuela, 'out'],
          [0.7, P.picaA],
        ],
        { hold: true },
      );
      this.sfx('leap', this.pos, { pitch: 1.2 });
      this.ctx.fx.burst('dust', this.pos, null, 1.8);
      yield i ? 0.4 : 0.6;
      const at = this.aim();
      let t = 0;
      const F = (i ? 0.55 : 0.85) * this.fast;
      guide.point('sombra', () => at, { kind: 'evita', r: 2.6, label: 'Cae aquí', h: 1.6 });

      while (t < F) {
        t += this.dt;
        at.lerp(this.aim(0.15), 1 - Math.exp(-this.dt * 8));
        this.pos.set(at.x, 0, at.z);
        yield;
      }

      const L = 0.52 * this.fast;
      this.tele('circle', at, { r: 2.7, dur: L });
      yield L * 0.62;
      this.voice();
      this.dive = true;
      this.slash(0.4, 2);
      this.w.to = 0.25;
      this.w.beatTo = 0;
      yield L * 0.38;
      this.dive = false;
      this.y = this.high = 0;
      guide.unpoint('sombra');
      this.ward = this.free = false;
      this.boom(at, 2.7, 1.1);
      this.sfx('thunder', at, { vol: 0.5 });
      this.area({ shape: 'circle', pos: at, r: 2.7, dmg: 48 });

      if (this.phase > 1) {
        const o = rnd(0, TAU);

        for (let j = 0; j < 6; j++) {
          const a = o + (j * TAU) / 6;
          this.dart(at.clone().setY(1), V(Math.sin(a), 0, Math.cos(a)), 9, { T: 0.4, dmg: 18 });
        }
      }

      if (i < n - 1) {
        this.cu.play(
          [
            [0.08, P.picaB, 'in'],
            [0.4, P.picaB],
          ],
          { hold: true },
        );
        yield 0.42;
      }
    }

    // la lanza se quedó clavada
    this.tip('clavada', 'Clavó la lanza. ¡Golpéala mientras tira de ella!');
    const T = 1.9;
    this.cu.play([
      [0.08, P.picaB, 'in'],
      [0.45, P.arranca],
      [0.75, P.picaB],
      [1.05, P.arranca],
      [1.4, P.picaB],
      [1.75, P.golpe, 'out'],
      [2.2, this.stance()],
    ]);
    this.exposed = T;
    yield T + 0.3;
  }
  /** abanicos de plumas desde el aire */
  *plumas() {
    yield* this.rise(1.7);
    const n = 2 + this.phase;
    const m = this.phase > 1 ? 7 : 5;

    for (let i = 0; i < n; i++) {
      const T = 0.5 * this.fast;
      yield* this.face(0.16, 9);
      this.cu.play(
        [
          [0.18, P.manda],
          [T * 0.8, P.manda],
          [T, P.suelta, 'in'],
          [T + 0.24, P.suelta],
          [T + 0.5, P.vuela],
        ],
        { hold: true },
      );
      const from = this.pos.clone().setY(2.6);

      for (let j = 0; j < m; j++) {
        const a = this.ry + (j - (m - 1) / 2 + (i % 2 ? 0.5 : 0)) * 0.24;
        this.dart(from, V(Math.sin(a), 0, Math.cos(a)), 15, { T });
      }

      this.sfx('enemy_wind', this.pos, { pitch: 1.5, vol: 0.6 });
      yield T;
      this.sfx('swing_light', this.pos, { pitch: 1.4 });
      yield 0.24;
    }

    yield* this.land();
    yield 0.8;
  }
  /** cruza la sala a ras de suelo con las alas abiertas */
  *rasante() {
    const n = 1 + this.phase;
    this.free = true;
    this.tip('rasante', 'Sus alas cubren mucho: esquiva de frente, a través de ella');

    for (let i = 0; i < n; i++) {
      const s =
        Math.atan2(this.pos.x - player.pos.x, this.pos.z - player.pos.z) + (i ? rnd(-0.6, 0.6) : 0);
      const from = V(
        clamp(player.pos.x + Math.sin(s) * 14, -13.5, 13.5),
        0,
        clamp(player.pos.z + Math.cos(s) * 14, -13.5, 13.5),
      );
      this.fly(2.6);
      this.w.beatTo = 1;
      this.cu.play([[0.3, P.vuela]], { hold: true });
      yield* this.moveTo(from, i ? 0.42 : 0.6);
      const T = 0.72 * this.fast;
      const d = this.dirTo(this.aim(0.25));
      const to = V(clamp(from.x + d.x * 25, -13.6, 13.6), 0, clamp(from.z + d.z * 25, -13.6, 13.6));
      this.ry = Math.atan2(d.x, d.z);
      this.tele('line', from, { dir: d, len: flat(from, to), w: 4.4, dur: T });
      this.cu.play(
        [
          [T * 0.8, P.puntaA],
          [T, P.nada],
        ],
        { hold: true },
      );
      yield T;
      this.voice();
      this.high = 0.5;
      this.w.beatTo = 0;
      this.w.to = 1;
      const M = flat(from, to) / 24;
      let t = 0;
      let hit = false;
      let k = 0;

      while (t < M) {
        t += this.dt;
        this.pos.lerpVectors(from, to, Math.min(1, t / M));

        if ((k -= this.dt) < 0) {
          k = 0.05;
          this.ctx.fx.burst('dust', this.pos.clone().setY(0.1), null, 0.9);
        }

        const x = player.pos.x - this.pos.x;
        const z = player.pos.z - this.pos.z;

        if (!hit && Math.abs(x * d.x + z * d.z) < 1.2 && Math.abs(x * d.z - z * d.x) < 2.3) {
          hit =
            this.area({
              shape: 'circle',
              pos: player.pos.clone().addScaledVector(d, -0.4),
              r: 1.2,
              dir: d,
              dmg: 40,
            }) !== 'miss';
        }

        yield;
      }

      this.high = 2.6;
      this.w.beatTo = 1;
    }

    yield* this.moveTo(this.keep(this.pos.clone().multiplyScalar(0.6)), 0.5);
    this.free = false;
    yield* this.land();
    yield 0.9;
  }
  /** un aletazo te aparta; el aire que vuelve trae las plumas */
  *vendaval() {
    const T = 0.75 * this.fast;
    this.fly(0.7);
    this.cu.play(
      [
        [T * 0.7, P.manda],
        [T, P.suelta, 'in'],
        [T + 0.4, P.suelta],
        [T + 0.8, P.vuela],
      ],
      { hold: true },
    );
    this.tele('circle', this.pos, { r: 5.6, dur: T });
    yield* this.face(T, 5);
    this.w.beat = 1.8;
    this.sfx('wave', this.pos, { pitch: 1.5 });
    this.ctx.fx.nova(this.pos.clone().setY(0.05), { element: 'rayo', r: 7, dur: 0.4 });
    this.ctx.fx.burst('dust', this.pos, null, 3);
    const d = V(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z);
    this.area({ shape: 'circle', pos: this.pos, r: 5.6, dmg: 28, dir: d.clone().normalize() });

    if (d.length() < 9 && player.iframes <= 0) {
      player.push.addScaledVector(d.normalize(), 13);
    }

    yield 0.35;
    const n = 8 + this.phase * 2;
    const o = rnd(0, TAU);

    for (let i = 0; i < n; i++) {
      const a = o + (i / n) * TAU;
      const q = this.pos.clone().add(V(Math.sin(a) * 12, 1.4, Math.cos(a) * 12));
      this.dart(q, V(-Math.sin(a), 0, -Math.cos(a)), 11, { T: 0.75 + (i % 2) * 0.35, dmg: 20 });
    }

    yield 1.3;
    yield* this.land();
    yield 0.75;
  }
  /** una bandada te busca por la sala; se dispersa a golpes */
  *bandada() {
    this.cu.play([
      [0.4, P.manda],
      [1.1, P.manda],
      [1.6, this.stance()],
    ]);
    this.voice();
    yield 0.5;

    if (this.hunt) {
      yield 0.6;
      return;
    }

    const c = this.pos.clone().setY(2.4);
    const f = new Flock(this.scene, 22, (i, t, out) => {
      const a = t * (3 + (i % 5) * 0.5) + i * 1.7;
      out.set(
        c.x + Math.sin(a) * (0.5 + (i % 4) * 0.28),
        1.1 + Math.sin(a * 0.7 + i) * 0.7,
        c.z + Math.cos(a) * (0.5 + (i % 4) * 0.28),
      );
    });
    this.flocks.push(f);
    const max = 260 + this.phase * 90;
    const p = new Prop(this, null, this.pos, {
      r: 1.3,
      h: 2.2,
      hp: max,
      element: 'sombra',
      label: 'Bandada',
    });
    this.hunt = p;
    this.tip('bandada', 'Golpea la bandada para dispersarla');
    this.run(
      (function* (g) {
        let t = 0;
        let k = 0.8;
        const v = V();

        while (t < 9 && !p.dead) {
          t += g.dt;
          v.lerp(
            V(player.pos.x - c.x, 0, player.pos.z - c.z)
              .normalize()
              .multiplyScalar(3.4 + t * 0.22),
            1 - Math.exp(-g.dt * 2.2),
          );
          c.addScaledVector(v, g.dt);
          p.pos.set(c.x, 0, c.z);

          if ((k -= g.dt) < 0 && flat(c, player.pos) < 1.5) {
            k = 0.55;
            g.area({ shape: 'circle', pos: p.pos, r: 1.5, dmg: 13, heavy: false, marks: 0 });
          }

          yield;
        }

        g.scatter(f, c);
        p.quit();
        g.hunt = null;
      })(this),
      'eco',
    );
    yield 1;
  }
  /** la bandada se abre y se pierde en lo alto */
  scatter(f, c) {
    this.sfx('enemy_wind', c, { pitch: 2, vol: 0.6 });
    this.ctx.fx.burst('ash', c.clone().setY(1.2), null, 1.4);
    const t0 = f.t;
    f.at = (i, t, out) => {
      const u = t - t0;
      out.set(
        c.x + Math.sin(i * 2.4) * (1 + u * 9),
        1.4 + u * (6 + (i % 4) * 1.4),
        c.z + Math.cos(i * 2.4) * (1 + u * 9),
      );
    };
    f.die = 1.4;
  }

  // ---------------- mecánicas
  /** otro cuerpo igual al suyo */
  sister() {
    const model = buildAnomaly(D.data, { color: D.color });
    const w = wings();
    const cu = createBiped(model, S, { chains: CHAINS, after: (dt, B) => w.apply(dt, B) });
    this.scene.add(cu.group);
    const q = { model, cu, w, pos: V(), ry: 0, air: 0, glow: 1 };
    this.sis.push(q);
    return q;
  }
  dropSisters() {
    for (const q of this.sis) {
      q.cu.group.removeFromParent();
      q.model.dispose();
    }

    this.sis = [];
  }
  /** son tres y cambian de sitio: solo una sangra */
  *gate1() {
    this.free = this.ward = true;
    this.off = true;
    yield* this.moveTo(V(0, 0, 0), 0.7);
    this.voice();
    const A = [this, this.sister(), this.sister()];
    A.slice(1).forEach((q) => q.pos.copy(this.pos));
    this.ctx.fx.burst('ash', this.pos.clone().setY(1.6), null, 4);
    const spot = (i) =>
      V(Math.sin((i / 3) * TAU + Math.PI) * 5.6, 0, Math.cos((i / 3) * TAU + Math.PI) * 5.6);
    let where = [0, 1, 2];
    const pose = (p, hold = true) => A.forEach((q) => q.cu.play([[0.3, p]], { hold }));
    const go = function* (g, T, swap) {
      const from = A.map((q) => q.pos.clone());
      let t = 0;

      while (t < T) {
        t += g.dt;
        const k = ease(Math.min(1, t / T));
        A.forEach((q, i) => {
          const to = spot(where[i]);
          // en arco por fuera, para que se puedan seguir con la vista
          q.pos.lerpVectors(from[i], to, k);

          if (swap && from[i].distanceTo(to) > 1) {
            const mid = from[i].clone().add(to).multiplyScalar(0.5);
            const out = mid.length() > 0.5 ? mid.normalize() : V(1, 0, 0);
            const side = swap[0] === i ? 1 : -1;
            q.pos.addScaledVector(out, Math.sin(k * Math.PI) * 2.6 * side);
          }

          q.pos.y = 0;
          q.ry = Math.atan2(player.pos.x - q.pos.x, player.pos.z - q.pos.z);
        });
        yield;
      }
    };
    A.forEach((q) => {
      q.w.to = 1;
      q.w.beatTo = 0.5;
    });
    pose(P.vuela);
    yield* go(this, 0.6);
    const order = 'Sigue con la vista a la que brilla y golpéala';
    yield* this.brief(
      'morrigan-hermanas',
      'Las tres hermanas',
      order,
      'Las otras dos estallan en cuervos',
    );
    const novice = guide.known('morrigan-hermanas') < 1;
    this.wide(true);
    let good = 0;
    let chosen = -1;
    const zones = A.map(
      (q, i) =>
        new Prop(this, null, q.pos, {
          r: 1.5,
          h: 3.8,
          hp: 1e9,
          off: true,
          element: null,
          label: 'La Morrígan',
          hit: (h) => {
            if (h.stagger !== 0 && chosen < 0) {
              chosen = i;
            }

            return false;
          },
        }),
    );
    const sync = () => zones.forEach((z, i) => z.pos.copy(A[i].pos));

    for (let r = 0; r < 3; r++) {
      // enseña cuál es
      this.ask(order, `Aciertos: ${good} de ${r}`);
      this.shine = 1;
      this.sfx('rune_on', this.pos);
      guide.point('ella', () => this.pos, { kind: 'ir', r: 1.8, h: 5, label: 'Es esta' });
      let t = 0;

      while (t < (novice ? 1.7 : 1.2)) {
        t += this.dt;
        this.ctx.fx.ring(this.pos.clone().setY(0.06), {
          color: 0xffe08a,
          r0: 1.2,
          r1: 2.6,
          dur: 0.3,
        });
        yield 0.25;
        t += 0.25;
      }

      guide.unpoint('ella');
      this.shine = 0;
      yield 0.3;
      const n = 3 + r * 2;

      for (let i = 0; i < n; i++) {
        const a = (Math.random() * 3) | 0;
        const b = (a + 1 + ((Math.random() * 2) | 0)) % 3;
        const next = where.slice();
        [next[a], next[b]] = [where[b], where[a]];
        where = next;
        this.sfx('swing_light', V(), { pitch: 0.9 + r * 0.1 });
        yield* go(this, (novice ? 0.82 : 0.66) - r * 0.09, [a, b]);
      }

      chosen = -1;
      zones.forEach((z) => (z.off = false));
      sync();
      this.ask('¿Cuál era? Golpéala', `Aciertos: ${good} de ${r}`);
      A.forEach((q, i) =>
        guide.point('q' + i, q.pos, { kind: 'golpea', r: 1.6, h: 4.6, label: '¿Es esta?' }),
      );
      const T = novice ? 7 : 5;
      t = 0;

      while (t < T && chosen < 0) {
        t += this.dt;
        this.enc.set('elige', {
          label: 'Elige',
          frac: 1 - t / T,
          color: '#ff8a90',
          tone: T - t < 2 ? 'peligro' : '',
        });
        yield;
      }

      this.enc.clear('elige');
      zones.forEach((z) => (z.off = true));
      A.forEach((_, i) => guide.unpoint('q' + i));

      if (chosen === 0) {
        good++;
        this.sfx('crit', this.pos);
        this.ctx.fx.nova(this.pos.clone().setY(0.05), { element: 'luz', r: 4, dur: 0.4 });
        this.ctx.slowmo(0.3);
        this.cu.play(
          [
            [0.12, P.golpe, 'out'],
            [0.6, P.golpe],
            [0.9, P.vuela],
          ],
          { hold: true },
        );
        this.ask('¡Era ella!', `Aciertos: ${good} de ${r + 1}`, 'bien');
      } else {
        const q = chosen > 0 ? A[chosen].pos : player.pos;
        this.ctx.fx.burst('ash', q.clone().setY(1.4), null, 3);
        this.sfx('explosion', q);
        this.shine = 1;
        this.smite(novice ? 0.13 : 0.25);
        this.ask(
          chosen < 0 ? 'Tardaste en elegir' : 'Esa no era',
          `Aciertos: ${good} de ${r + 1}`,
          'mal',
        );
      }

      yield 1.1;
      this.shine = 0;
    }

    this.wide(false);
    zones.forEach((z) => z.quit());
    this.sis.forEach((q) => this.ctx.fx.burst('ash', q.pos.clone().setY(1.6), null, 3));
    this.dropSisters();
    this.fly(0);
    this.off = this.ward = this.free = false;

    if (good >= 2) {
      this.win('Las hermanas la dejaron sola: ¡golpéala!');
      yield* this.open(7);
    } else {
      this.verdict(false, `Acertaste ${good} de 3; hacían falta 2`);
      this.cu.stop(0.4);
      yield 0.8;
    }

    this.fast = 0.92;
  }
  /** la bandada tapa la luna: enciende las tres hogueras quedándote junto a ellas */
  *gate2() {
    this.ward = this.free = true;
    this.fly(5.4);
    this.cu.play([[0.5, P.manda]], { hold: true });
    yield* this.moveTo(V(0, 0, 0), 0.8);
    const off = rnd(0, TAU);
    const L = [0, 1, 2].map((i) => {
      const a = off + (i / 3) * TAU;
      const m = pyre();
      const p = new Prop(this, m, V(Math.sin(a) * 8.2, 0, Math.cos(a) * 8.2), { off: true });
      p.id = 'fuego' + i;
      p.k = 0;
      guide.point(p.id, p.pos, { kind: 'ir', r: 2.4, h: 3, label: 'Enciéndela' });
      return p;
    });
    const f = new Flock(this.scene, 90, (i, t, out) => {
      const a = i * 0.7 + t * (0.9 + (i % 7) * 0.09);
      const r = 7.4 + ((i * 37) % 100) * 0.07;
      out.set(Math.sin(a) * r, 4.6 + Math.sin(i + t) * 0.7 + (i % 5) * 0.4, Math.cos(a) * r);
    });
    this.flocks.push(f);
    const order = 'Quédate junto a cada hoguera hasta que prenda';
    yield* this.brief(
      'morrigan-hogueras',
      'Las tres hogueras',
      order,
      'El fuego espanta a los cuervos',
    );
    const novice = guide.known('morrigan-hogueras') < 1;
    const T = novice ? 34 : 27;
    const NEED = novice ? 2 : 2.4;
    let t = 0;
    let n = 0;
    let next = 1.2;

    while (t < T && n < 3) {
      t += this.dt;
      this.ctx.dim?.(lerp(0.62, 0.3, t / T) + n * 0.12);
      let near = null;

      for (const p of L) {
        const u = p.mesh.userData.u;
        u.uT.value += this.dt;

        if (!p.lit) {
          const on = flat(p.pos, player.pos) < 2.6;
          near = on ? p : near;
          p.k = clamp(p.k + (on ? this.dt / NEED : -this.dt * 0.12), 0, 1);

          if (p.k >= 1) {
            p.lit = true;
            n++;
            guide.unpoint(p.id);
            this.sfx('explosion', p.pos, { pitch: 1.2, vol: 0.7 });
            this.ctx.fx.nova(p.pos.clone().setY(0.05), { element: 'fuego', r: 4.4, dur: 0.5 });
            this.ctx.fx.burst('embers', p.pos.clone().setY(1), V(0, 1, 0), 3);
          }
        }

        u.uK.value += ((p.lit ? 1.15 : p.k * 0.6) - u.uK.value) * Math.min(1, this.dt * 5);
      }

      this.ask(
        near ? 'Aguanta aquí: está prendiendo' : order,
        `Encendidas: ${n} de 3`,
        near ? 'bien' : '',
      );
      this.enc.set(
        'prende',
        near
          ? { label: 'Prende', frac: near.k, color: '#ffb060' }
          : {
              label: 'Los cuervos tapan la luna',
              frac: 1 - t / T,
              color: '#ff8a90',
              tone: T - t < 6 ? 'peligro' : '',
            },
      );
      this.guards({ zones: L.map((p) => ({ x: p.pos.x, z: p.pos.z, r: 2.4 })) });

      if (t > next) {
        next = t + (novice ? 2.1 : 1.6);
        const o = rnd(0, TAU);

        for (let i = 0; i < 3; i++) {
          const a = o + i * 0.5;
          const q = V(player.pos.x + Math.sin(a) * 9, 1.8, player.pos.z + Math.cos(a) * 9);
          const d = V(player.pos.x - q.x, 0, player.pos.z - q.z).normalize();
          this.dart(q, d, 13, { T: 0.9 + i * 0.12, dmg: 16 });
        }
      }

      yield;
    }

    this.enc.clear('prende');
    L.forEach((p) => guide.unpoint(p.id));
    this.ctx.dim?.(1);
    this.scatter(f, V(0, 0, 0));
    this.fly(0);
    yield 0.4;
    this.ward = this.free = false;

    if (n >= 3) {
      this.boom(V(), 3, 1);
      this.win('Sin su bandada cae al suelo: ¡golpéala!');
      yield* this.open(7);
    } else {
      this.fail(0.65, `Encendiste ${n} de 3 hogueras`);
      this.cu.stop(0.4);
      yield 0.8;
    }

    L.forEach((p) => p.quit());
    this.fast = 0.84;
  }
  /** suspendida en el centro, su aleteo te echa hacia los cuervos: avanza y rompe su postura */
  *gate3() {
    this.free = true;
    this.fly(1.2);
    this.cu.play([[0.5, P.manda]], { hold: true });
    yield* this.moveTo(V(0, 0, 0), 0.8);
    const f = new Flock(this.scene, 80, (i, t, out) => {
      const a = i * 0.0785 + t * 1.5;
      out.set(
        Math.sin(a) * (11.4 + (i % 4) * 0.5),
        0.6 + (i % 6) * 0.42,
        Math.cos(a) * (11.4 + (i % 4) * 0.5),
      );
    });
    this.flocks.push(f);
    yield* this.brief(
      'morrigan-viento',
      'Contra el viento',
      'Avanza contra el viento y golpéala hasta romper la barra blanca',
      'No dejes que te eche contra los cuervos',
    );
    guide.point('morr', () => this.pos, { kind: 'golpea', r: 2, h: 5.4 });
    let gust = 2.4;
    let push = 0;
    let bite = 0;
    let i = 0;
    const ok = yield* this.star(this.maxHp * 0.044, 20, 'Rompe su postura', {
      tick: () => {
        const p = player.pos;
        const l = Math.hypot(p.x, p.z) || 1;
        this.turnTo(p, 3);
        push = Math.max(1.5, push - this.dt * 5);

        if (!player.act || player.act.name !== 'dash') {
          p.x += (p.x / l) * push * this.dt;
          p.z += (p.z / l) * push * this.dt;
        }

        bite -= this.dt;

        if (l > 10.6 && bite < 0) {
          bite = 0.5;
          this.area({ shape: 'circle', pos: p.clone(), r: 1, dmg: 20, heavy: false });
        }

        if ((gust -= this.dt) < 0) {
          gust = 2.7;
          i++;
          this.tele('circle', this.pos, { r: 7, dur: 0.8, soft: true });
          this.ask('Viene una ráfaga: esquiva hacia ella', '', 'mal');
          this.run(
            (function* (g) {
              g.cu.play(
                [
                  [0.55, P.manda],
                  [0.8, P.suelta, 'in'],
                  [1.2, P.suelta],
                  [1.6, P.manda],
                ],
                { hold: true },
              );
              yield 0.8;
              g.w.beat = 1.9;
              g.sfx('wave', g.pos, { pitch: 1.5 });
              g.ctx.fx.nova(g.pos.clone().setY(0.05), { element: 'rayo', r: 9, dur: 0.4 });

              if (player.iframes <= 0) {
                push = 9;
              }

              const o = i * 0.35;

              for (let j = 0; j < 6; j++) {
                const a = o + (j / 6) * TAU;
                g.dart(g.pos.clone().setY(2), V(Math.sin(a), 0, Math.cos(a)), 11, {
                  T: 0.35,
                  dmg: 18,
                });
              }

              g.ask('Avanza y golpéala hasta romper la barra blanca');
            })(this),
          );
        }
      },
    });
    guide.unpoint('morr');
    this.scatter(f, V(0, 0, 0));
    this.fly(0);
    this.free = false;

    if (ok) {
      yield* this.open(7);
    } else {
      this.boom(V(), 9, 1.5);
      this.fail(0.8, 'No rompiste su barra blanca a tiempo');
      yield 0.8;
    }

    this.fast = 0.76;
  }
  reset() {
    this.off = false;
    this.shine = 0;
    this.dive = false;
    guide.unpoint('sombra');
    guide.unpoint('morr');
    guide.unpoint('ella');
    this.ctx?.dim?.(1);
    this.dropSisters();

    if (this.state !== 'spawn') {
      this.fly(0);
    }
  }
  pose(n, T) {
    if (n === 'caido' || n === 'muerte') {
      this.fly(0);
      this.w.to = 0.45;
    } else if (n === 'cambio') {
      this.w.to = 1;
      this.run(
        (function* (g) {
          yield 1.5;
          g.w.beat = 1.6;
          yield 1.2;
          g.w.to = 0;
        })(this),
        'eco',
      );
    } else if (!n && !this.high) {
      this.w.to = 0;
    }

    super.pose(n, T);
  }

  // ---------------- entrada y vida
  entrance() {
    if (this.state !== 'spawn') {
      this.entrance = null;

      if (this.introFlock) {
        this.scatter(this.introFlock, this.pos.clone());
        this.introFlock = null;
      }

      return;
    }

    this.high = this.stateT < 1.7 ? lerp(8, 0.4, ease(clamp(this.stateT / 1.7, 0, 1))) : 0;
    this.w.to = this.stateT < 3 ? 1 : 0;
    this.w.beatTo = this.stateT < 1.7 ? 1 : 0;
    this.enter(
      [
        [0.01, P.vuela],
        [1.5, P.vuela],
        [1.75, P.picaB, 'in'],
        [2.2, P.picaB],
        [2.6, P.manda, 'out'],
        [3.3, P.manda],
        [3.9, GUARDS[0]],
      ],
      3.9,
      () => {
        this.voice();
        const c = this.pos.clone();
        const f = new Flock(this.scene, 60, (i, t, out) => {
          const a = i * 0.9 + t * 2.4;
          const r = 1.6 + (i % 9) * 0.5;
          out.set(c.x + Math.sin(a) * r, 0.6 + ((i * 7) % 40) * 0.13, c.z + Math.cos(a) * r);
        });
        this.flocks.push(f);
        this.introFlock = f;
      },
    );

    if (this.introFlock && this.stateT > 2.3) {
      this.scatter(this.introFlock, this.pos.clone());
      this.introFlock = null;
      this.boom(this.pos, 3, 0.7);
    }
  }
  live(dt) {
    // la altura va con peso; en picada, no
    const v = this.dive ? 0 : this.high;
    this.y += (v - this.y) * (1 - Math.exp(-dt * (this.dive ? 16 : 5)));

    if (!(this.dead && this.stateT > 3.2)) {
      this.air = this.y + (this.high > 0.3 && !this.dive ? Math.sin(this.t * 2.6) * 0.12 : 0);
    }

    this.glow = 1 + this.shineK() * 4;

    for (const q of this.sis) {
      q.air = this.air;
      q.cu.group.position.set(q.pos.x, q.air, q.pos.z);
      q.cu.group.rotation.y = q.ry;
      q.cu.update(dt, {
        pos: q.pos,
        ry: q.ry,
        air: q.air,
        look: 0,
        camera: this.ctx.camera,
      });
      q.model.uniforms.uE.value = 1;
    }

    for (const f of this.flocks) {
      f.update(dt);

      if (f.die !== undefined && (f.die -= dt) < 0) {
        f.end();
        f.gone = true;
      }
    }

    this.flocks = this.flocks.filter((f) => !f.gone);

    for (const q of this.darts) {
      if (q.stuck && (q.t += dt) > 1.1) {
        q.m.position.y -= dt * 0.9;

        if (q.t > 1.9) {
          q.m.removeFromParent();
          q.gone = true;
        }
      }
    }

    this.darts = this.darts.filter((q) => !q.gone);
  }
  shineK() {
    return this.shine || 0;
  }
  clean() {
    this.flocks.forEach((f) => f.end());
    this.flocks = [];
    this.darts.forEach((q) => q.m.removeFromParent());
    this.darts = [];
    this.hunt = null;
    this.dropSisters();
    super.clean();
  }
}

export const create = (s, t, o) => new Morrigan(s, t, o);
