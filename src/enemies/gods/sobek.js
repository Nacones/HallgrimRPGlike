// Sobek, Señor del Agua que Sube. Cada umbral inunda un poco más la sala: fuera de lo seco se nada mal y algo muerde.
import { player } from '../../core/state.js';
import { loadAnomaly } from '../anomaly-model.js';
import { createBody } from '../anomaly-body.js';
import { God, Prop, TAU, UP, V, clamp, ease, flat, lerp, rnd, sgn, wrap } from './god.js';
import { island, statue, water } from './props.js';

const AGUA = 0x40c8b0;
const S = 1.38;
const D = {
  type: 'sobek',
  label: 'Sobek, Señor del Agua que Sube',
  hp: 15000,
  scale: S,
  element: 'hielo',
  color: AGUA,
  light: 0xc8ffe8,
  radius: 1.5,
  height: 3.9,
  armor: 0.6,
  poise: 1150,
  gates: [0.76, 0.5, 0.24],
  bound: 14,
};

export async function load() {
  D.data = await loadAnomaly('sobek');
}

// poses en metros del modelo, con las mismas llaves que anomaly-body.js
const ERG = {
  hp: 0.06,
  hy: -0.08,
  hz: -0.06,
  tp: 0.12,
  np: -0.2,
  frz: -0.24,
  flz: 0.2,
  frx: -0.6,
  flx: 0.6,
};
const P = {
  ruge: {
    ...ERG,
    mrx: -1.3,
    mry: 1.5,
    mrz: 0.5,
    mlx: 1.3,
    mly: 1.5,
    mlz: 0.5,
    gr: -0.7,
    gl: -0.7,
    jaw: 0.62,
    np: -0.75,
  },
  zdA: {
    hp: 0.2,
    tp: 0.3,
    tw: -0.8,
    hw: -0.25,
    np: -0.4,
    nw: 0.7,
    mrx: -1.45,
    mry: 1.75,
    mrz: -0.15,
    gr: -0.8,
    jaw: 0.25,
  },
  zdB: {
    hp: 0.42,
    tp: 0.62,
    tw: 0.8,
    hw: 0.3,
    np: -0.7,
    nw: -0.5,
    mrx: 0.4,
    mry: 0.55,
    mrz: 1.55,
    gr: -0.5,
    jaw: 0.5,
    frz: 0.22,
    hz: 0.06,
  },
  ziA: {
    hp: 0.2,
    tp: 0.3,
    tw: 0.8,
    hw: 0.25,
    np: -0.4,
    nw: -0.7,
    mlx: 1.45,
    mly: 1.75,
    mlz: -0.15,
    gl: -0.8,
    jaw: 0.25,
  },
  ziB: {
    hp: 0.42,
    tp: 0.62,
    tw: -0.8,
    hw: -0.3,
    np: -0.7,
    nw: 0.5,
    mlx: -0.4,
    mly: 0.55,
    mlz: 1.55,
    gl: -0.5,
    jaw: 0.5,
    flz: 0.3,
    hz: 0.06,
  },
  muerdeA: { hy: -0.4, hz: -0.42, hp: 0.5, tp: 0.55, np: -0.55, jaw: 0.75, mrz: 0.55, mlz: 0.5 },
  muerdeB: {
    hy: -0.5,
    hz: 0.2,
    hp: 0.66,
    tp: 0.74,
    np: -1.15,
    jaw: 0.0,
    mrx: -1.1,
    mrz: 0.5,
    mlx: 1.1,
    mlz: 0.5,
    frz: -0.75,
  },
  colaA: { hw: -0.9, tw: -0.4, hp: 0.3, tp: 0.5, nw: 0.6, hy: -0.26 },
  colaB: { hw: 0.9, tw: 0.4, hp: 0.3, tp: 0.5, nw: -0.6, hy: -0.26 },
  golpeA: {
    ...ERG,
    mrx: -0.5,
    mry: 2.5,
    mrz: 0.35,
    mlx: 0.5,
    mly: 2.5,
    mlz: 0.35,
    gr: 0.6,
    gl: 0.6,
    np: 0.1,
    jaw: 0.4,
  },
  golpeB: {
    hy: -0.5,
    hp: 0.55,
    tp: 0.8,
    np: -0.85,
    mrx: -0.4,
    mry: 0.24,
    mrz: 1.35,
    mlx: 0.4,
    mly: 0.24,
    mlz: 1.35,
    gr: 0.8,
    gl: 0.8,
    jaw: 0.5,
    frz: -0.1,
    flz: 0.16,
  },
  caido: {
    hy: -0.62,
    hz: -0.2,
    hp: 0.3,
    tp: 0.95,
    np: -0.1,
    nr: 0.35,
    jaw: 0.35,
    mrx: -0.95,
    mry: 0.3,
    mrz: 1.0,
    mlx: 0.9,
    mly: 0.3,
    mlz: 1.1,
    frz: -0.2,
    flz: 0.15,
    frx: -0.66,
    flx: 0.66,
  },
  canto: {
    ...ERG,
    mrx: -1.0,
    mry: 2.1,
    mrz: 0.8,
    mlx: 1.0,
    mly: 2.1,
    mlz: 0.8,
    gr: -0.6,
    gl: -0.6,
    np: -0.5,
    jaw: 0.3,
  },
  muere: {
    hy: -0.95,
    hz: -0.1,
    hp: 0.5,
    tp: 0.95,
    np: 0.25,
    jaw: 0.35,
    mrx: -0.75,
    mry: 0.2,
    mrz: 1.05,
    mlx: 0.7,
    mly: 0.2,
    mlz: 1.2,
    frz: -0.75,
    flz: -0.6,
    fry: 0.1,
    fly: 0.1,
  },
};

export class Sobek extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.body.remove(this.model.root);
    this.body.scale.setScalar(1);
    this.cu = createBody(this.model, S);
    this.body.add(this.cu.group);
    this.dry = 40;
    this.dryTo = 40;
    this.wet = 0;
    this.tail = 0;
    this.agua = water();
    scene.add(this.agua);
    this.extra.push(this.agua);
    this.air = -5;
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      zarpas: d < 7 ? 3 : 1,
      mordida: d > 4 ? 2.6 : 1.4,
      cola: d < 6 ? 2 : 0.4,
      mazazo: 1.8,
      olas: 1.5,
      geiseres: this.phase > 1 ? 1.6 : 0.8,
      zambullida: this.phase > 1 ? 1.9 : 0,
    };
  }

  // ---------------- ataques
  *zarpas() {
    yield* this.approach(4, 2.4, 6 + this.phase * 0.5);
    const n = 1 + this.phase;
    const q = 0.62 * this.fast;

    for (let i = 0; i < n; i++) {
      const R = i % 2 === 0;
      this.cu.play([
        [q * 0.72, R ? P.zdA : P.ziA],
        [q + 0.04, R ? P.zdB : P.ziB, 'snap'],
        [q + 0.24, R ? P.zdB : P.ziB],
        [q + 0.7, {}],
      ]);
      this.tele('cone', this.pos, { r: 5, arc: 2, dur: q, unblockable: false });
      yield* this.face(q * 0.7, 6);
      yield q * 0.3;
      this.sfx('swing_heavy', this.pos, { pitch: 0.6 });
      this.run(this.moveTo(this.keep(this.pos.clone().addScaledVector(this.dir, 1)), 0.12));
      this.melee({ range: 4.8, arc: 2.1, dmg: 34 });
      this.ctx.shake(0.2);
      yield 0.14;
    }

    yield 0.55;
  }
  /** se lanza con la boca abierta; si falla, queda con los dientes en el suelo */
  *mordida() {
    const T = 0.85 * this.fast;
    this.cu.play(
      [
        [T * 0.6, P.muerdeA],
        [T, P.muerdeA],
      ],
      { hold: true },
    );
    this.sfx('enemy_wind', this.pos, { pitch: 0.5 });
    const len = 9;
    yield* this.face(T * 0.45, 8);
    this.tele('line', this.pos, { dir: this.dir, len: len + 2, w: 2.8, dur: T * 0.55 });
    yield T * 0.55;
    this.sfx('leap', this.pos, { pitch: 0.7 });
    const to = this.keep(this.pos.clone().addScaledVector(this.dir, len));
    const a = this.pos.clone();
    let t = 0;
    let hit = false;

    while (t < 0.34) {
      t += this.dt;
      this.pos.lerpVectors(a, to, Math.min(1, t / 0.34));
      const f = this.pos.clone().addScaledVector(this.dir, 1.6);

      if (!hit && flat(f, player.pos) < 1.9) {
        const r = this.area({ shape: 'circle', pos: f, r: 1.9, dmg: 52 });
        hit = r === 'hit';
      }

      yield;
    }

    this.cu.play([
      [0.1, P.muerdeB, 'snap'],
      [1.2, P.muerdeB],
      [1.6, {}],
    ]);
    this.sfx('jaws', this.pos, { pitch: 0.6 });
    this.ctx.shake(0.35);

    if (hit) {
      yield 0.6;
    } else {
      this.tip('morder', 'Falló: sus dientes quedaron en la piedra');
      this.exposed = 1.5;
      yield 1.5;
    }
  }
  *cola() {
    const T = 0.8 * this.fast;
    this.cu.play([
      [T, P.colaA],
      [T + 0.35, P.colaB, 'out'],
      [T + 0.8, {}],
    ]);
    this.tele('ring', this.pos, { r: 6.4, r0: 2.2, dur: T + 0.08 });
    yield T;
    this.sfx('whirl', this.pos, { pitch: 0.6 });
    this.ctx.fx.whirl?.(this.pos, { r: 6, element: 'hielo' });
    let t = 0;

    while (t < 0.32) {
      t += this.dt;
      this.ry += this.dt * 19;
      this.tail = 1;
      yield;
    }

    this.area({ shape: 'ring', pos: this.pos, r: 6.4, r0: 2.2, dmg: 40 });
    yield 0.6;
  }
  /** dos puños al suelo: tres anillos con huecos */
  *mazazo() {
    yield* this.approach(6, 1.6, 6);
    const T = 0.95 * this.fast;
    this.cu.play([
      [T * 0.7, P.golpeA],
      [T, P.golpeA],
      [T + 0.1, P.golpeB, 'in'],
      [T + 1.1, P.golpeB],
      [T + 1.6, {}],
    ]);
    yield* this.face(T * 0.5, 5);
    const C = this.pos.clone().addScaledVector(this.dir, 2.6);
    this.tele('circle', C, { r: 3, dur: T * 0.5 + 0.1 });
    yield T * 0.5 + 0.1;
    this.boom(C, 3);
    this.area({ shape: 'circle', pos: C, r: 3, dmg: 50 });

    for (let i = 0; i < this.phase; i++) {
      const g = rnd(0, TAU);
      this.wave(C, {
        r0: 2,
        r1: 15,
        speed: 8.5,
        dmg: 26,
        gaps: [
          [g, 0.42],
          [g + Math.PI, 0.42],
        ],
      });
      yield 0.62;
    }

    yield 0.7;
  }
  /** murallas de agua que cruzan la sala con un paso abierto */
  *olas() {
    this.cu.play([
      [0.7, P.canto],
      [3.2, P.canto],
      [3.7, {}],
    ]);
    this.sfx('wave', this.pos, { pitch: 0.5 });
    const n = 1 + this.phase;

    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const x = i % 4 < 2;
      const gap = clamp((x ? player.pos.z : player.pos.x) + rnd(3.5, 6.5) * sgn(), -10, 10);
      this.run(this.ola(x, s, gap), 'eco');
      yield 1.35 * this.fast;
    }

    yield 1.2;
  }
  *ola(x, s, gap) {
    const { fx } = this.ctx;
    const dir = x ? V(-s, 0, 0) : V(0, 0, -s);
    const B = 14.5;
    const W = 1.9;

    for (const [a, b] of [
      [-B, gap - W],
      [gap + W, B],
    ]) {
      if (b - a > 0.5) {
        const c = (a + b) / 2;
        this.tele('line', x ? V(s * B, 0, c) : V(c, 0, s * B), {
          dir,
          len: B * 2,
          w: b - a,
          dur: 1.15,
        });
      }
    }

    this.tip('ola', 'Cruza la ola por donde se abre');
    yield 1.15;
    this.sfx('wave', player.pos, { pitch: 0.8 });
    let u = s * B;
    let hit = false;
    let k = 0;

    while (Math.abs(u) <= B + 0.1) {
      u -= s * 15 * this.dt;

      if ((k -= this.dt) < 0) {
        k = 0.07;

        for (let v = -B + 1; v < B; v += 2.6) {
          if (Math.abs(v - gap) > W) {
            fx.geyser(x ? V(u, 0, v) : V(v, 0, u), { element: 'hielo', scale: 0.75 });
          }
        }
      }

      const p = player.pos;
      const al = x ? p.x : p.z;
      const la = x ? p.z : p.x;

      if (!hit && Math.abs(al - u) < 0.9 && Math.abs(la - gap) > W - 0.3) {
        const r = this.area({
          shape: 'circle',
          pos: p.clone().addScaledVector(dir, -0.4),
          r: 1,
          dir,
          dmg: 38,
        });
        hit = r !== 'miss';
      }

      if (u * s < -B) {
        break;
      }

      yield;
    }
  }
  *geiseres() {
    this.cu.play([
      [0.5, P.canto],
      [2.4, P.canto],
      [2.9, {}],
    ]);

    for (let i = 0; i < 6 + this.phase * 2; i++) {
      const p = i % 2 ? this.keep(this.aim().add(V(rnd(-4, 4), 0, rnd(-4, 4)))) : this.aim(0.4);
      this.drop(p, 1.8, 0.9 * this.fast, 27, (q) => {
        this.ctx.fx.geyser(q, { element: 'hielo', scale: 1.3 });
        this.sfx('zone_hielo', q);
      });
      yield 0.26;
    }

    yield 1;
  }
  /** se hunde en el agua y salta desde el borde */
  *zambullida() {
    const s = [V(0, 0, -1), V(1, 0, 0), V(-1, 0, 0)][(Math.random() * 3) | 0];
    this.cu.play([[0.4, P.muerdeA]], { hold: true });
    yield* this.moveTo(s.clone().multiplyScalar(13.4), 0.8, 2.6);
    this.ctx.fx.geyser(this.pos, { element: 'hielo', scale: 2 });
    this.ward = this.free = true;
    let t = 0;

    while (t < 0.4) {
      t += this.dt;
      this.air = -5 * (t / 0.4);
      yield;
    }

    const n = this.phase;

    for (let i = 0; i < n; i++) {
      const a = Math.atan2(player.pos.x, player.pos.z) + rnd(-1, 1);
      const o = V(clamp(Math.sin(a) * 20, -13.4, 13.4), 0, clamp(Math.cos(a) * 20, -13.4, 13.4));
      this.pos.copy(o);
      const to = this.aim(0.3);
      this.ry = Math.atan2(to.x - o.x, to.z - o.z);
      const d = V(Math.sin(this.ry), 0, Math.cos(this.ry));
      const len = flat(o, to) + 1;
      this.tele('line', o, { dir: d, len, w: 3, dur: 0.95 * this.fast });
      this.sfx('zone_hielo', o);
      yield 0.95 * this.fast;
      this.ctx.fx.geyser(o, { element: 'hielo', scale: 1.8 });
      this.sfx('leap', o, { pitch: 0.6 });
      this.ward = false;
      this.run(
        (function* (g) {
          let u = 0;

          while (u < 0.55) {
            u += g.dt;
            g.air =
              lerp(-3, 0, Math.min(1, u / 0.12)) +
              Math.sin((Math.min(u, 0.55) / 0.55) * Math.PI) * 2.4;
            yield;
          }

          g.air = 0;
        })(this),
      );
      const q = o.clone();
      t = 0;

      while (t < 0.55) {
        t += this.dt;
        this.pos.lerpVectors(q, to, Math.min(1, t / 0.55));
        yield;
      }

      this.cu.play(
        [
          [0.08, P.muerdeB, 'snap'],
          [0.6, P.muerdeB],
          [1, i === n - 1 ? {} : P.muerdeA],
        ],
        { hold: i < n - 1 },
      );
      this.boom(to, 3, 0.9);
      this.area({ shape: 'circle', pos: to, r: 3, dmg: 46 });
      yield 0.55;

      if (i < n - 1) {
        t = 0;
        this.ward = true;
        this.ctx.fx.geyser(this.pos, { element: 'hielo', scale: 1.6 });

        while (t < 0.25) {
          t += this.dt;
          this.air = -5 * (t / 0.25);
          yield;
        }
      }
    }

    this.ward = this.free = false;
    this.air = 0;
    yield 0.8;
  }
  onStop() {
    this.ward = this.free = false;

    if (this.state !== 'spawn') {
      this.air = 0;
    }
  }

  // ---------------- mecánicas
  flood(r, text) {
    this.dryTo = r;
    this.sfx('wave', V(), { pitch: 0.4 });
    this.ctx.shake(0.5);
    this.say(text);
  }
  /** tres estatuas que hay que girar hacia él antes de que termine su canto */
  *gate1() {
    this.ward = true;
    yield* this.moveTo(V(0, 0, 0), 0.9, 2.4);
    this.cu.play([[0.6, P.canto]], { hold: true });
    this.flood(11.8, 'El agua sube');
    this.cine.title('Los tres vigías', 'Golpéalos hasta que miren a Sobek');
    let done = 0;
    const L = [0, 1, 2].map((i) => {
      const a = (i / 3) * TAU + 0.5;
      const m = statue(['guardian', 'chacal', 'guardian'][i], i === 1 ? 1.1 : 1.35);
      const want = a + Math.PI;
      const st = 1 + ((Math.random() * 3) | 0);
      const p = new Prop(this, m, V(Math.sin(a) * 9, 0, Math.cos(a) * 9), {
        r: 1.05,
        h: 2.6,
        hp: 1e9,
        hit: (h, q) => {
          if (h.stagger === 0 || q.lock > 0 || q.ok) {
            return false;
          }

          q.lock = 0.55;
          q.step = (q.step + 1) % 4;
          this.sfx('grind_stone', q.pos);
          this.sfx('rocks', q.pos, { pitch: 1.3, vol: 0.6 });
          return false;
        },
        tick: (q, dt) => {
          q.lock = Math.max(0, (q.lock || 0) - dt);
          const to = want + (q.step * TAU) / 4;
          q.a += wrap(to - q.a) * (1 - Math.exp(-dt * 9));
          m.userData.spin.rotation.y = q.a;
          const ok = q.step === 0 && q.lock <= 0;

          if (ok && !q.ok) {
            q.ok = true;
            done++;
            this.sfx('rune_on', q.pos);
            this.sfx('barrier_gain', q.pos);
          }

          m.userData.m.emissiveIntensity +=
            ((q.ok ? 0.9 : 0) - m.userData.m.emissiveIntensity) * dt * 5;
          m.userData.ray.material.color.setHex(q.ok ? 0x60ffd8 : 0xff8a50);
        },
      });
      p.step = st;
      p.a = want + (st * TAU) / 4;
      return p;
    });
    const T = 17;
    let t = 0;
    let k = 1.5;

    while (t < T && done < 3) {
      t += this.dt;
      this.enc.set('canto', {
        label: `Canto de Sobek: vigías ${done} de 3`,
        frac: 1 - t / T,
        color: '#50e0c8',
        tone: T - t < 5 ? 'peligro' : '',
      });

      if ((k -= this.dt) < 0) {
        k = 1.5;
        this.drop(this.aim(0.3), 1.8, 0.95, 24, (q) =>
          this.ctx.fx.geyser(q, { element: 'hielo', scale: 1.2 }),
        );
      }

      yield;
    }

    this.enc.clear('canto');
    this.ward = false;

    if (done >= 3) {
      for (const p of L) {
        this.ctx.fx.strike(this.pos, { element: 'luz', scale: 1.2 });
        this.sfx('thunder', p.pos, { vol: 0.5 });
        yield 0.18;
      }

      this.win('Los vigías lo vieron');
      L.forEach((p) => p.break());
      yield* this.open(7, 'Cegado por los suyos: golpea');
    } else {
      this.boom(V(), 8, 1.4);
      this.smite(0.65);
      L.forEach((p) => p.break());
      yield 1;
    }

    this.fast = 0.92;
  }
  /** la gran crecida: solo se está a salvo en la isla encendida */
  *gate2() {
    this.ward = this.free = true;
    this.cu.play([[0.5, P.ruge]], { hold: true });
    yield* this.moveTo(V(0, 0, -13.4), 1, 3);
    this.ry = 0;
    this.cu.play([[0.5, P.canto]], { hold: true });
    this.cine.title('La crecida', 'Sube a la isla que se enciende');
    const I = [
      [-7, -3],
      [7, -3],
      [-6.5, 7],
      [6.5, 7],
      [0, 2],
    ].map(([x, z]) => {
      const m = island(2.1);
      m.position.set(x, -0.5, z);
      this.scene.add(m);
      this.extra.push(m);
      return m;
    });
    const tick = (n) => {
      I.forEach((m, i) => {
        m.position.y += (0 - m.position.y) * this.dt * 3;
        m.userData.ring.material.opacity = i === n ? 0.75 + 0.25 * Math.sin(this.t * 10) : 0.06;
      });
    };
    let prev = -1;
    let t = 0;

    while (t < 0.8) {
      t += this.dt;
      tick(-1);
      yield;
    }

    for (let n = 0; n < 5; n++) {
      let q;

      do {
        q = (Math.random() * 5) | 0;
      } while (q === prev);

      prev = q;
      const T = [4.2, 3.7, 3.3, 3, 2.7][n];
      t = 0;
      let k = 0.5;
      this.sfx('rune_on', I[q].position);

      while (t < T) {
        t += this.dt;
        tick(q);
        this.enc.set('crecida', {
          label: `La crecida: ${n + 1} de 5`,
          frac: 1 - t / T,
          color: '#50e0c8',
          tone: T - t < 1.2 ? 'peligro' : '',
        });

        if ((k -= this.dt) < 0) {
          k = 1;
          this.drop(this.aim(0.35), 1.6, 0.8, 22, (p) =>
            this.ctx.fx.geyser(p, { element: 'hielo', scale: 1 }),
          );
        }

        yield;
      }

      const ok = flat(player.pos, I[q].position) < 2.3;
      this.sfx('wave', V(), { pitch: 0.5, vol: 1.2 });
      this.ctx.shake(0.8);

      for (let i = 0; i < 16; i++) {
        const p = V(rnd(-13, 13), 0, rnd(-13, 13));

        if (flat(p, I[q].position) > 2.8) {
          this.ctx.fx.geyser(p, { element: 'hielo', scale: 1.5 });
        }
      }

      this.ctx.fx.nova(I[q].position.clone().setY(0.05), { element: 'luz', r: 2.6, dur: 0.5 });

      if (!ok) {
        this.smite(0.42);
      } else {
        this.good = (this.good || 0) + 1;
      }

      yield 0.35;
    }

    this.enc.clear('crecida');
    t = 0;

    while (t < 0.5) {
      t += this.dt;
      I.forEach((m) => {
        m.position.y -= this.dt * 1.4;
      });
      yield;
    }

    I.forEach((m) => m.removeFromParent());
    this.ward = false;
    this.flood(10.2, 'Queda menos suelo seco');
    yield* this.moveTo(V(0, 0, -4), 0.7, 2.5);
    this.free = false;
    this.fast = 0.85;

    if (this.good >= 4) {
      this.win('La crecida no te llevó');
      yield* this.open(5.5, 'Se quedó sin aliento');
    } else {
      yield 0.8;
    }
  }
  /** remolino: te arrastra hacia sus dientes hasta que rompes su postura */
  *gate3() {
    yield* this.moveTo(V(0, 0, 0), 0.9, 2.5);
    this.flood(8.8, 'El remolino tira de ti: no dejes de correr');
    this.cu.play([[0.6, P.ruge]], { hold: true });
    const { fx } = this.ctx;
    let k = 0;
    let w = 1.2;
    const ok = yield* this.star(this.maxHp * 0.045, 18, 'Rompe su postura', {
      tick: () => {
        const p = player.pos;
        const l = Math.hypot(p.x, p.z) || 1;
        const v = l > 2.6 ? 2.7 : 0;

        if (!player.act || player.act.name !== 'dash') {
          p.x += ((-p.x / l) * v - (p.z / l) * 1.4) * this.dt;
          p.z += ((-p.z / l) * v + (p.x / l) * 1.4) * this.dt;
        }

        this.ry += this.dt * 1.6;

        if ((k -= this.dt) < 0) {
          k = 0.09;
          const a = rnd(0, TAU);
          const r = rnd(4, 9);
          fx.burst('ice', V(Math.sin(a) * r, 0.1, Math.cos(a) * r), null, 0.5);
        }

        if ((w -= this.dt) < 0) {
          w = 2.3;
          this.tele('circle', V(), { r: 3.4, dur: 0.8 });
          this.run(
            (function* (g) {
              yield 0.8;
              g.cu.play(
                [
                  [0.08, P.muerdeB, 'snap'],
                  [0.4, P.muerdeB],
                  [0.7, P.ruge],
                ],
                { hold: true },
              );
              g.sfx('jaws', g.pos, { pitch: 0.6 });
              g.area({ shape: 'circle', pos: V(), r: 3.4, dmg: 40 });
            })(this),
          );
        }
      },
    });

    if (ok) {
      yield* this.open(6.5, 'El remolino se deshizo: golpea');
    } else {
      this.boom(V(), 9, 1.5);
      this.smite(0.85);
      yield 0.8;
    }

    this.fast = 0.76;
  }
  onKill() {
    this.dryTo = 40;
  }
  clean() {
    super.clean();
  }

  // ---------------- cuerpo
  pose(n, T = 0) {
    if (n === 'caido') {
      this.cu.play([
        [0.25, P.caido, 'out'],
        [T - 0.3, P.caido],
        [T, {}],
      ]);
    } else if (n === 'muerte') {
      this.cu.play(
        [
          [0.4, P.ruge, 'out'],
          [1.4, P.ruge],
          [2.1, P.muere, 'in'],
        ],
        { hold: true },
      );
    } else if (!n && this.cu.busy) {
      this.cu.stop(0.3);
    }
  }
  animate(dt) {
    if (this.state === 'spawn') {
      this.air = -5 * (1 - ease(clamp(this.stateT / 1.3, 0, 1)));

      if (!this.said && this.stateT > 0.2) {
        this.said = true;
        this.ctx.fx.geyser(this.pos, { element: 'hielo', scale: 2.2 });
        this.sfx('wave', this.pos, { pitch: 0.5 });
        this.cu.play([
          [1.2, P.muerdeA],
          [1.6, P.ruge, 'out'],
          [2.9, P.ruge],
          [3.3, {}],
        ]);
      }

      if (this.stateT > 2.2 && this.ctx.ai !== false) {
        this.state = 'move';
      }
    }

    const u = this.agua.userData.u;
    this.dry += (this.dryTo - this.dry) * (1 - Math.exp(-dt * 0.9));
    u.uT.value += dt;
    u.uR.value = this.dry;

    // fuera de lo seco se avanza despacio y muerden
    if (
      !this.dead &&
      this.mode === 'combate' &&
      Math.hypot(player.pos.x, player.pos.z) > this.dry + 0.3
    ) {
      this.wet += dt;

      if (this.wet > 0.7) {
        this.wet = 0;
        this.tip('agua', 'Sal del agua: algo muerde ahí abajo');
        this.ctx.fx.jaws?.(player.pos.clone(), UP.clone().set(0, 0, 1), { element: 'hielo', r: 1 });
        this.sfx('jaws', player.pos);
        this.area({ shape: 'circle', pos: player.pos.clone(), r: 1, dmg: 16, heavy: false });
      }
    } else {
      this.wet = Math.max(0, this.wet - dt * 2);
    }

    const d = wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry);
    this.cu.update(dt, {
      v: this.speed,
      turn: 0,
      look: clamp(d, -0.6, 0.6) * (this.exposed ? 0 : 1),
      camera: this.ctx.camera,
    });
    this.tail = Math.max(0, this.tail - dt * 1.2);
    const B = this.B;

    for (let i = 0; i < 7; i++) {
      const w = Math.sin(this.t * (1.7 + this.speed * 0.3) - i * 0.62) * (0.1 + this.speed * 0.018);
      B[`cola${i}`].rotation.set(i ? -0.05 : 0.2, w - this.tail * 0.24, 0);
    }
  }
}

export const create = (s, t, o) => new Sobek(s, t, o);
