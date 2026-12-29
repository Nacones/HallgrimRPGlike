// Cernunnos, el Astado. El suelo pelea por él: raíces que persiguen, cercos que se cierran y manadas que cruzan el claro.
// De cerca baja las astas y embiste.
import { player } from '../../core/state.js';
import { loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { CERNUNNOS as P, CERNUNNOS_GUARDS as GUARDS } from './annwn-poses.js';
import { acorn, hole, sapling, thorns, whiteStag } from './annwn-props.js';
import { Duelist } from './duelist.js';
import { Prop, TAU, V, clamp, ease, flat, rnd, sgn, wrap } from './god.js';

const S = 2.15;
const D = {
  type: 'cernunnos',
  label: 'Cernunnos, el Astado',
  hp: 12800,
  scale: S,
  element: 'tierra',
  color: 0x70ff60,
  light: 0xe0ffd0,
  radius: 1.5,
  height: 4.4,
  armor: 0.58,
  poise: 1100,
  gates: [0.74, 0.46, 0.2],
  guards: ['druida', 'sabueso'],
  quiet: [1],
  bound: 13.4,
  far: 1.26,
};

export async function load() {
  D.data = await loadAnomaly('cernunnos');
}

const cape = (c) => ({
  n: [0, 1, 2, 3].map((i) => `cp${c}${i}`),
  k: 30,
  z: 5.4,
  g: 16,
  tip: V(0, -0.33, -0.035),
  limit: 0.7,
});

export class Cernunnos extends Duelist {
  constructor(scene, _, o) {
    super(scene, D, o, {
      S,
      P,
      guards: GUARDS,
      blade: [0.6, 1.1, 0.06],
      step: 0.36,
      cu: {
        chains: [
          cape('R'),
          cape('C'),
          cape('L'),
          { n: ['barba0', 'barba1'], k: 60, z: 6, g: 9, tip: V(0, -0.2, 0.02), limit: 0.5 },
        ],
      },
    });
    this.grown = [];
  }
  voice() {
    this.sfx('brute_roar', this.pos, { pitch: 0.55 });
    this.sfx('boss_phase', this.pos, { pitch: 0.6, vol: 0.6 });
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      raices: 2.4,
      cornada: d > 5 ? 2.6 : 1.4,
      cerco: 1.8,
      baculo: d < 7 ? 2.8 : 1,
      pisoton: d < 7 ? 2 : 1,
      manada: this.phase > 1 ? 1.9 : 0.9,
      semillas: 1.4,
    };
  }

  // ---------------- raíces
  /** una mata de púas brota en `p` y se hunde al rato */
  sprout(p, s = 1, stay = 0.7) {
    const m = thorns(s);
    m.position.set(p.x, -2.2 * s, p.z);
    this.scene.add(m);
    this.grown.push({ m, t: 0, s, stay });
    this.ctx.fx.burst('stone', p.clone().setY(0.1), null, 0.6 * s);
  }
  tend(dt) {
    for (const q of this.grown) {
      q.t += dt;
      const up = clamp(q.t / 0.12, 0, 1);
      const out = clamp((q.t - q.stay) / 0.5, 0, 1);
      q.m.position.y = -2.2 * q.s * (1 - (1 - (1 - up) ** 3)) - 2.2 * q.s * out * out;

      if (out >= 1) {
        q.m.removeFromParent();
        q.gone = true;
      }
    }

    this.grown = this.grown.filter((q) => !q.gone);
  }
  /** surco que serpentea hacia ti y va brotando */
  *furrow(from, ang, { v = 9, len = 15, w = 1.5, dmg = 28, home = 1.1 } = {}) {
    const p = from.clone();
    let a = ang;
    let gone = 0;
    let k = 0;
    let hit = false;
    const spots = [];

    while (gone < len || spots.length) {
      if (gone < len) {
        const to = Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
        a += clamp(wrap(to - a), -home * this.dt, home * this.dt);
        const go = v * this.dt;
        gone += go;
        k += go;
        p.x += Math.sin(a) * go;
        p.z += Math.cos(a) * go;

        if (Math.abs(p.x) > 13.6 || Math.abs(p.z) > 13.6) {
          gone = len;
        }

        if (k > 1.15) {
          k = 0;
          const q = p.clone();
          this.tele('circle', q, { r: w, dur: 0.42, soft: true });
          spots.push({ q, t: 0.42 });
        }
      }

      for (const s of spots) {
        s.t -= this.dt;

        if (s.t <= 0) {
          this.sprout(s.q, rnd(0.8, 1.05), 0.45);
          this.sfx('rocks', s.q, { pitch: 1.2, vol: 0.35 });

          if (!hit && flat(s.q, player.pos) < w + 0.2) {
            hit = this.area({ shape: 'circle', pos: s.q, r: w, dmg, heavy: false }) !== 'miss';
          }

          s.done = true;
        }
      }

      for (let i = spots.length - 1; i >= 0; i--) {
        if (spots[i].done) {
          spots.splice(i, 1);
        }
      }

      yield;
    }
  }
  *raices() {
    const T = 0.8 * this.fast;
    this.cu.play([
      [T * 0.6, P.plantaA],
      [T * 0.9, P.plantaA],
      [T, P.plantaB, 'in'],
      [T + 1.3, P.plantaB],
      [T + 1.9, this.stance()],
    ]);
    this.tip('raices', 'Las raíces te siguen, pero giran despacio: corre de lado');
    yield* this.face(T, 5);
    this.boom(this.pos.clone().addScaledVector(this.dir, 1.4), 2.2, 0.8);
    const n = 1 + this.phase;

    for (let i = 0; i < n; i++) {
      const a = this.ry + (i - (n - 1) / 2) * 0.8;
      this.run(
        this.furrow(this.pos.clone().addScaledVector(this.dir, 1.4), a, { v: 8.5 + i * 0.5 }),
        'eco',
      );
      yield 0.16;
    }

    yield 1.7;
  }
  /** las púas forman un corral que se cierra: hay un solo hueco */
  *cerco() {
    this.cu.play(
      [
        [0.5, P.llama],
        [1.9, P.llama],
        [2.4, this.stance()],
      ],
      {},
    );
    this.voice();
    const c = this.aim(0.1);
    const gap = rnd(0, TAU);
    const n = this.phase > 1 ? 4 : 3;
    this.tip('cerco', 'Sal por el hueco del cerco antes de que se cierre');
    guide.point('hueco', c.clone().add(V(Math.sin(gap) * 5, 0, Math.cos(gap) * 5)), {
      kind: 'ir',
      r: 1.3,
      label: 'Hueco',
      h: 1.8,
    });

    for (let i = 0; i < n; i++) {
      const R = 5 - i * 1.35;
      const T = (i ? 0.62 : 0.8) * this.fast;
      const m = Math.max(5, Math.round(R * 3.1));
      const L = [];

      for (let j = 0; j < m; j++) {
        const a = gap + ((j + 0.5) / m) * TAU;

        if (Math.abs(wrap(a - gap)) * R > 1.35) {
          L.push(V(c.x + Math.sin(a) * R, 0, c.z + Math.cos(a) * R));
        }
      }

      L.forEach((p) => this.tele('circle', p, { r: 0.85, dur: T, soft: true }));
      yield T;
      let hit = false;
      this.sfx('rocks', c, { pitch: 0.9, vol: 0.8 });

      for (const p of L) {
        this.sprout(p, 0.95, 2.2 - i * 0.3);

        if (!hit && flat(p, player.pos) < 1.15) {
          hit = this.area({ shape: 'circle', pos: p, r: 0.95, dmg: 30, heavy: false }) !== 'miss';
        }
      }
    }

    guide.unpoint('hueco');
    this.tele('circle', c, { r: 1.9, dur: 0.6 });
    yield 0.6;
    this.boom(c, 2, 0.8);
    this.sprout(c, 1.5, 0.6);
    this.area({ shape: 'circle', pos: c, r: 1.9, dmg: 44 });
    yield 0.9;
  }

  // ---------------- cuerpo a cuerpo
  *baculo() {
    const plan = [
      {
        a: P.tajoA,
        b: P.tajoB,
        c: P.tajoC,
        w: 0.84,
        dmg: 30,
        r: 5.6,
        arc: 2.4,
        go: 1.4,
        pitch: 0.55,
      },
      {
        a: P.revesA,
        b: P.revesB,
        c: P.revesC,
        w: 0.66,
        dmg: 30,
        r: 5.6,
        arc: 2.4,
        go: 1.4,
        pitch: 0.55,
      },
    ];

    if (this.phase > 1) {
      plan.push({
        a: P.puntaA,
        b: P.puntaB,
        w: 0.72,
        dmg: 34,
        r: 8,
        line: 1.7,
        go: 2.6,
        pitch: 0.6,
      });
    }

    plan.push({
      a: P.altoA,
      b: P.altoB,
      w: 1.02,
      circle: 3.1,
      r: 2.7,
      dmg: 48,
      then: (c) => {
        const n = this.phase > 1 ? 5 : 3;

        for (let i = 0; i < n; i++) {
          this.run(
            this.furrow(c.clone(), this.ry + (i - (n - 1) / 2) * 0.6, {
              len: 7,
              v: 11,
              home: 0,
              w: 1.2,
              dmg: 22,
            }),
            'eco',
          );
        }
      },
    });
    yield* this.chain(plan, { dist: 5, v: 5, rest: 1.1 });
  }
  /** baja la cabeza, escarba y carga */
  *cornada() {
    const n = this.phase > 2 ? 3 : this.phase;

    for (let i = 0; i < n; i++) {
      const T = (i ? 0.72 : 1.05) * this.fast;
      this.cu.play(
        [
          [T * 0.55, P.cornaA],
          [T, P.cornaA],
        ],
        { hold: true },
      );
      this.sfx('enemy_wind', this.pos, { pitch: 0.45 });
      yield* this.face(T * 0.55, 8);
      const d = this.dirTo(this.aim(0.22));
      this.ry = Math.atan2(d.x, d.z);
      const to = this.keep(
        this.pos.clone().addScaledVector(d, clamp(flat(this.pos, player.pos) + 4.5, 7, 16)),
      );
      this.tele('line', this.pos, { dir: d, len: flat(this.pos, to) + 2, w: 3.4, dur: T * 0.45 });
      yield T * 0.45;
      this.cu.play([[0.1, P.cornaB, 'in']], { hold: true });
      const o = this.pos.clone();
      const M = flat(o, to) / 16.5;
      let t = 0;
      let hit = false;

      while (t < M) {
        t += this.dt;
        const k = Math.min(1, t / M);
        this.pos.lerpVectors(o, to, k);

        if (!hit && flat(this.pos.clone().addScaledVector(d, 1.3), player.pos) < 2.3) {
          hit =
            this.area({
              shape: 'circle',
              pos: this.pos.clone().addScaledVector(d, 1.2),
              r: 2.3,
              dir: d,
              dmg: 44,
            }) !== 'miss';
        }

        yield;
      }

      // remata lanzando la cabeza hacia arriba
      this.cu.play(
        [
          [0.14, P.cornaC, 'out'],
          [0.5, P.cornaC],
          [0.95, i === n - 1 ? this.stance() : P.cornaA],
        ],
        { hold: i < n - 1 },
      );
      this.sfx('swing_heavy', this.pos, { pitch: 0.5 });
      this.ctx.shake(0.4);
      this.melee({ range: 4.6, arc: 1.7, dmg: 26, heavy: false });
      yield i === n - 1 ? 1.15 : 0.42;
    }
  }
  *pisoton() {
    yield* this.approach(6, 1.4, 4.6);
    const n = this.phase;

    for (let i = 0; i < n; i++) {
      const T = (i ? 0.62 : 0.95) * this.fast;
      this.cu.play([
        [T * 0.75, P.pisaA],
        [T, P.pisaB, 'in'],
        [T + 0.35, P.pisaB],
        [T + 0.8, this.stance()],
      ]);
      yield* this.face(T * 0.4, 5);
      this.tele('circle', this.pos, { r: 3.6, dur: T * 0.6 });
      yield T * 0.6;
      this.boom(this.pos, 3.6, 1);
      this.area({ shape: 'circle', pos: this.pos, r: 3.6, dmg: 40 });
      const g = rnd(0, TAU);
      this.wave(this.pos, {
        r0: 3.4,
        r1: 14,
        speed: 8,
        dmg: 26,
        fuerte: i === n - 1,
        gaps: [
          [g, 0.4],
          [g + Math.PI, 0.4],
        ],
      });
      yield 0.34;
    }

    yield 0.9;
  }
  /** ciervos blancos cruzan el claro en hilera */
  *manada() {
    this.cu.play([
      [0.5, P.llama],
      [2.2, P.llama],
      [2.8, this.stance()],
    ]);
    this.voice();
    const n = 2 + this.phase;
    const x = Math.random() < 0.5;

    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const c = clamp((x ? player.pos.z : player.pos.x) + rnd(-1.5, 1.5) + (i % 3) * 0.6, -11, 11);
      const off = [0, -5.2, 5.2]
        .filter((q) => Math.abs(c + q) < 12.5)
        .slice(0, this.phase > 1 ? 3 : 2);

      for (const q of off) {
        this.run(this.stampede(x, s, c + q), 'eco');
      }

      yield 1.05 * this.fast;
    }

    yield 1.1;
  }
  *stampede(x, s, c) {
    const d = x ? V(-s, 0, 0) : V(0, 0, -s);
    const o = x ? V(s * 14, 0, c) : V(c, 0, s * 14);
    const T = 1.05;
    this.tele('line', o, { dir: d, len: 28, w: 2.2, dur: T });
    yield T;
    const m = whiteStag(0xb0ffc0);
    this.scene.add(m);
    this.extra.push(m);
    m.rotation.y = Math.atan2(d.x, d.z);
    this.sfx('leap', o, { pitch: 1.2, vol: 0.6 });
    let u = 0;
    let hit = false;

    while (u < 28) {
      u += 23 * this.dt;
      m.position.copy(o).addScaledVector(d, u);
      m.userData.run(this.t);
      const q = V(player.pos.x - m.position.x, 0, player.pos.z - m.position.z);

      if (!hit && Math.abs(q.dot(d)) < 1.3 && Math.abs(q.x * d.z - q.z * d.x) < 1.15) {
        hit =
          this.area({
            shape: 'circle',
            pos: m.position.clone(),
            r: 1.4,
            dir: d,
            dmg: 32,
            heavy: false,
          }) !== 'miss';
      }

      yield;
    }

    m.removeFromParent();
    m.userData.m.dispose();
  }
  /** siembra: las semillas laten y revientan en cadena */
  *semillas() {
    const n = 5 + this.phase * 2;
    this.cu.play([
      [0.4, P.mandaR],
      [0.4 + n * 0.09, P.mandaL],
      [0.4 + n * 0.18, P.mandaR],
      [1.2 + n * 0.18, this.stance()],
    ]);
    yield 0.35;

    for (let i = 0; i < n; i++) {
      const p =
        i % 3 ? this.keep(this.aim(0.3).add(V(rnd(-3.4, 3.4), 0, rnd(-3.4, 3.4)))) : this.aim(0.45);
      this.drop(p, 1.8, 1 * this.fast, 26, (q) => {
        this.sprout(q, 1.15, 0.6);
        this.sfx('rocks', q, { pitch: 1.1, vol: 0.5 });
      });
      yield 0.18;
    }

    yield 1.1;
  }

  // ---------------- mecánicas
  /** tres ciervos de luz corren por el claro: hay que alcanzarlos */
  *gate1() {
    this.ward = this.free = true;
    yield* this.moveTo(V(0, 0, -11.2), 1, 1.6);
    this.ry = 0;
    this.cu.play([[0.6, P.llama]], { hold: true });
    const order = 'Alcanza a los tres ciervos blancos antes de que se vayan';
    const L = [0, 1, 2].map((i) => {
      const m = whiteStag(0xe8ffd0);
      this.scene.add(m);
      this.extra.push(m);
      const a = (i / 3) * TAU + 0.6;
      const q = {
        m,
        id: 'ciervo' + i,
        p: V(Math.sin(a) * 7, 0, Math.cos(a) * 7),
        a: a + 1.6,
        want: a + 1.6,
        v: 0,
        rest: rnd(0.5, 2),
        tired: 0,
        got: false,
      };
      m.position.copy(q.p);
      guide.point(q.id, () => q.p, { kind: 'toma', r: 1.5, h: 3.2, label: 'Alcánzalo' });
      return q;
    });
    yield* this.brief(
      'cernunnos-ciervos',
      'Los ciervos blancos',
      order,
      'Esquivar hacia ellos también vale. Se cansan si los acorralas',
    );
    const novice = guide.known('cernunnos-ciervos') < 1;
    const T = novice ? 30 : 24;
    let t = 0;
    let n = 0;
    let shot = 3;

    while (t < T && n < 3) {
      t += this.dt;
      this.ask(order, `Alcanzados: ${n} de 3`);
      this.enc.set('ciervos', {
        label: 'Se van del claro',
        frac: 1 - t / T,
        color: '#b0ffa0',
        tone: T - t < 6 ? 'peligro' : '',
      });

      for (const q of L) {
        if (q.got) {
          continue;
        }

        const d = flat(q.p, player.pos);
        const away = Math.atan2(q.p.x - player.pos.x, q.p.z - player.pos.z);

        // huye si te acercas; al rato se cansa y va más despacio
        if (d < 5.4) {
          q.tired = Math.min(1, q.tired + this.dt * (novice ? 0.34 : 0.26));
          q.want = away;
          q.rest = 0.9;
          q.v += ((novice ? 6.6 : 7.4) * (1 - 0.62 * q.tired) - q.v) * Math.min(1, this.dt * 6);
        } else {
          q.tired = Math.max(0, q.tired - this.dt * 0.1);
          q.rest -= this.dt;

          if (q.rest < 0) {
            q.rest = rnd(1, 2.4);
            q.want = rnd(0, TAU);
          }

          q.v += (2.4 - q.v) * Math.min(1, this.dt * 3);
        }

        // los bordes lo devuelven hacia dentro, de lado
        const r = Math.hypot(q.p.x, q.p.z);

        if (r > 10) {
          const inw = Math.atan2(-q.p.x, -q.p.z);
          const side = Math.sign(wrap(q.want - inw)) || 1;
          q.want = inw + side * 1.15;
        }

        q.a += clamp(wrap(q.want - q.a), -5 * this.dt, 5 * this.dt);
        q.p.x = clamp(q.p.x + Math.sin(q.a) * q.v * this.dt, -12.2, 12.2);
        q.p.z = clamp(q.p.z + Math.cos(q.a) * q.v * this.dt, -9.4, 12.2);
        q.m.position.copy(q.p);
        q.m.rotation.y = q.a;
        q.m.userData.run(this.t + q.rest, clamp(q.v / 6, 0.25, 1));
        q.m.userData.m.uniforms.uK.value = 1 - 0.45 * q.tired;

        if (d < 1.55) {
          q.got = true;
          n++;
          guide.unpoint(q.id);
          this.sfx('barrier_gain', q.p);
          this.sfx('rune_on', q.p, { pitch: 1 + n * 0.15 });
          this.ctx.fx.nova(q.p.clone().setY(0.05), { element: 'luz', r: 3.4, dur: 0.45 });
          this.ctx.fx.burst('embers', q.p.clone().setY(1.4), V(0, 1, 0), 2);
          q.m.removeFromParent();
        }
      }

      if ((shot -= this.dt) < 0) {
        shot = novice ? 2.8 : 2;
        this.run(
          this.furrow(V(rnd(-6, 6), 0, -9.4), rnd(-0.5, 0.5), { v: 8, len: 20, dmg: 22 }),
          'eco',
        );
      }

      yield;
    }

    this.enc.clear('ciervos');
    L.forEach((q) => {
      guide.unpoint(q.id);
      q.m.removeFromParent();
      q.m.userData.m.dispose();
    });
    this.ward = this.free = false;

    if (n >= 3) {
      this.win('Sin su manada está solo: ¡golpéalo!');
      yield* this.open(7);
    } else {
      this.fail(0.6, `Alcanzaste a ${n} de 3 ciervos`);
      this.cu.stop(0.4);
      yield 0.8;
    }

    this.fast = 0.92;
  }
  /** lleva las bellotas a los hoyos: cargado no puedes esquivar lejos */
  *gate2() {
    this.ward = this.free = true;
    yield* this.moveTo(V(0, 0, 0), 0.9, 2.2);
    this.cu.play(
      [
        [0.4, P.plantaA],
        [0.55, P.plantaB, 'in'],
      ],
      { hold: true },
    );
    this.boom(V(), 3, 1);
    const off = rnd(0, TAU);
    const H = [0, 1, 2].map((i) => {
      const a = off + (i / 3) * TAU;
      return new Prop(this, hole(), V(Math.sin(a) * 9.4, 0, Math.cos(a) * 9.4), { off: true });
    });
    const order = 'Recoge una bellota y llévala a un hoyo';
    let held = false;
    let n = 0;
    let nut = null;
    const mine = acorn();
    mine.visible = false;
    this.scene.add(mine);
    this.extra.push(mine);
    const lay = () => {
      if (nut || held || n >= 3) {
        return;
      }

      // siempre lejos del hoyo más cercano y a mano del campeón
      let p;

      for (let i = 0; i < 30; i++) {
        const a = rnd(0, TAU);
        p = V(Math.sin(a) * rnd(4.6, 7), 0, Math.cos(a) * rnd(4.6, 7));

        if (flat(p, player.pos) > 3.4 && H.every((h) => flat(h.pos, p) > 3.4)) {
          break;
        }
      }

      nut = new Prop(this, acorn(), p.clone().setY(0.8), {
        off: true,
        tick: (q, dt) => {
          q.mesh.rotation.y += dt * 1.6;
          q.mesh.position.y = Math.sin(q.t * 2.6) * 0.12;
        },
      });
      guide.point('bellota', p, { kind: 'toma', r: 1.3, h: 2.4, label: 'Bellota' });
    };
    lay();
    yield* this.brief('cernunnos-bellotas', 'Las tres bellotas', order, 'Si te golpean, se te cae');
    const novice = guide.known('cernunnos-bellotas') < 1;
    const T = novice ? 34 : 27;
    let t = 0;
    let next = 0.8;
    let spin = rnd(0, TAU);
    let hp = player.hp;

    while (t < T && n < 3) {
      t += this.dt;

      if (nut && flat(nut.pos, player.pos) < 1.5) {
        nut.quit();
        nut = null;
        held = true;
        hp = player.hp;
        guide.unpoint('bellota');
        this.sfx('barrier_gain', player.pos);
        H.forEach((h, i) => {
          if (!h.full) {
            guide.point('hoyo' + i, h.pos, { kind: 'ir', r: 1.5, h: 2.4, label: 'Plántala' });
          }
        });
      }

      if (held && player.hp < hp - player.maxHp * 0.04) {
        held = false;
        this.say('Se te cayó la bellota');
        H.forEach((_, i) => guide.unpoint('hoyo' + i));
      }

      hp = player.hp;

      if (held) {
        const h = H.find((q) => !q.full && flat(q.pos, player.pos) < 1.6);

        if (h) {
          h.full = true;
          held = false;
          n++;
          H.forEach((_, i) => guide.unpoint('hoyo' + i));
          const s = sapling();
          s.position.copy(h.pos);
          s.scale.setScalar(0.01);
          this.scene.add(s);
          this.extra.push(s);
          h.tree = s;
          this.sfx('rune_on', h.pos, { pitch: 0.9 + n * 0.15 });
          this.ctx.fx.nova(h.pos.clone().setY(0.05), { element: 'luz', r: 3.6, dur: 0.5 });
        }
      }

      H.forEach((h) => {
        if (h.tree) {
          const k = Math.min(1, h.tree.scale.x + this.dt * 2.4);
          h.tree.scale.setScalar(k);
        }
      });
      lay();
      mine.visible = held;
      mine.position.set(player.pos.x, 2.6 + Math.sin(this.t * 3) * 0.06, player.pos.z);
      mine.rotation.y = this.t * 2;
      this.ask(
        held ? 'Llévala a un hoyo sin que te golpeen' : order,
        `Plantadas: ${n} de 3`,
        held ? 'bien' : '',
      );
      this.enc.set('bellotas', {
        label: 'El bosque se cierra',
        frac: 1 - t / T,
        color: '#b0ffa0',
        tone: T - t < 6 ? 'peligro' : '',
      });
      this.guards({ zones: H.map((h) => ({ x: h.pos.x, z: h.pos.z, r: 1.8 })) });

      if (t > next) {
        // surcos en rueda: se cuelan entre ellos
        next = t + (novice ? 2.1 : 1.6);
        spin += 0.9;

        for (let i = 0; i < 4; i++) {
          this.run(
            this.furrow(V(), spin + (i / 4) * TAU, {
              v: 7.5,
              len: 12.5,
              home: 0.12,
              w: 1.25,
              dmg: 20,
            }),
            'eco',
          );
        }
      }

      yield;
    }

    this.enc.clear('bellotas');
    guide.unpoint('bellota');
    H.forEach((_, i) => guide.unpoint('hoyo' + i));
    nut?.quit();
    mine.removeFromParent();
    this.ward = this.free = false;

    if (n >= 3) {
      // los árboles nuevos lo atan
      this.win('Los brotes lo sujetan: ¡golpéalo!');
      yield* this.open(7);
    } else {
      this.fail(0.6, `Plantaste ${n} de 3 bellotas`);
      this.cu.stop(0.4);
      yield 0.8;
    }

    H.forEach((h) => {
      h.tree?.removeFromParent();
      h.quit();
    });
    this.fast = 0.84;
  }
  /** se clava en el centro: brazos de raíz giran a su alrededor mientras lo golpeas */
  *gate3() {
    yield* this.moveTo(V(0, 0, 0), 0.9, 2.2);
    this.cu.play(
      [
        [0.4, P.plantaA],
        [0.55, P.plantaB, 'in'],
      ],
      { hold: true },
    );
    this.boom(V(), 4, 1.2);
    yield* this.brief(
      'cernunnos-rueda',
      'La rueda de raíces',
      'Golpéalo sin parar hasta romper su barra blanca',
      'Gira con los brazos de raíz: van todos hacia el mismo lado',
    );
    guide.point('cern', () => this.pos, { kind: 'golpea', r: 2.2, h: 5.6 });
    let a = rnd(0, TAU);
    let k = 0;
    const s = sgn();
    let hurt = 0;
    const ok = yield* this.star(this.maxHp * 0.046, 20, 'Rompe su postura', {
      tick: (u) => {
        a += s * (0.5 + 0.35 * u) * this.dt;
        hurt -= this.dt;

        if ((k -= this.dt) < 0) {
          k = 0.24;

          for (let i = 0; i < 3; i++) {
            const b = a + (i * TAU) / 3 + s * 0.12;

            for (let r = 2.6; r < 13; r += 1.7) {
              const p = V(Math.sin(b - s * r * 0.045) * r, 0, Math.cos(b - s * r * 0.045) * r);
              this.sprout(p, 0.62 + r * 0.02, 0.2);

              if (hurt <= 0 && flat(p, player.pos) < 1.05) {
                hurt = 0.6;
                this.area({ shape: 'circle', pos: p, r: 0.95, dmg: 22, heavy: false });
              }
            }
          }
        }
      },
    });
    guide.unpoint('cern');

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
    guide.unpoint('hueco');
    guide.unpoint('cern');
  }

  // ---------------- entrada y vida
  entrance() {
    this.air = -6 * (1 - ease(clamp((this.stateT - 0.3) / 1.6, 0, 1)));
    this.enter(
      [
        [0.01, P.caido],
        [1.5, P.toma],
        [2.0, P.llama, 'out'],
        [3.2, P.llama],
        [3.9, GUARDS[0]],
      ],
      3.9,
      () => {
        this.sfx('rocks', this.pos, { pitch: 0.6 });

        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          this.sprout(this.pos.clone().add(V(Math.sin(a) * 2.6, 0, Math.cos(a) * 2.6)), 1.2, 2.4);
        }
      },
    );

    if (this.state === 'spawn' && !this.told && this.stateT > 1.9) {
      this.told = true;
      this.voice();
      this.ctx.shake(0.7);
    }

    if (this.state !== 'spawn') {
      this.entrance = null;
      this.air = 0;
    }
  }
  onRoar() {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      this.sprout(this.pos.clone().add(V(Math.sin(a) * 3.6, 0, Math.cos(a) * 3.6)), 1.1, 1);
    }
  }
  live(dt) {
    this.tend(dt);
  }
  clean() {
    this.grown.forEach((q) => q.m.removeFromParent());
    this.grown = [];
    super.clean();
  }
}

export const create = (s, t, o) => new Cernunnos(s, t, o);
