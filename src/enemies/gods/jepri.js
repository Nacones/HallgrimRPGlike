// Jepri, el que Empuja el Sol. Su caparazón no se abre a golpes: hay que devolverle el sol y dejarlo patas arriba.
import { aim, player } from '../../core/state.js';
import { damageEnemy } from '../../combat/damage.js';
import { loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { createActor } from './actor.js';
import { God, Prop, TAU, UP, V, clamp, ease, flat, lerp, rnd, sgn, wrap } from './god.js';
import { createLegs } from './legs.js';
import { disc, obelisk, plasma } from './props.js';
import { spawnScarab } from './scarab.js';

const SOL = 0xff9a2c;
const OBEL = [
  [-6.4, -2.4],
  [6.4, -2.4],
  [-4.2, 6],
  [4.2, 6],
];
const D = {
  type: 'jepri',
  label: 'Jepri, el que Empuja el Sol',
  hp: 13000,
  scale: 1.35,
  element: 'fuego',
  color: SOL,
  light: 0xffd0a0,
  radius: 1.9,
  height: 2.6,
  armor: 0.42,
  poise: 1500,
  gates: [0.76, 0.5, 0.24],
  bound: 14,
  openT: 5,
};

/** canales del cuerpo en reposo. Inclinación negativa: la frente se levanta */
const REST = {
  y: 0,
  z: 0,
  pitch: 0,
  roll: 0,
  yaw: 0,
  thorax: 0,
  head: 0,
  frontR: 0,
  frontL: 0,
  reach: 0,
  wing: 0,
  flip: 0,
  tuck: 0,
  curl: 0,
};
const TUNE = {
  y: [3.4, 0.6],
  z: [4, 0.75],
  pitch: [3.6, 0.62],
  roll: [3, 0.55],
  yaw: [4, 0.7],
  thorax: [3, 0.5],
  head: [2.8, 0.42],
  frontR: [5, 0.62],
  frontL: [5, 0.62],
  reach: [5, 0.7],
  wing: [2.8, 0.5],
  flip: [1.7, 0.42],
  tuck: [3, 0.8],
  curl: [0.9, 1],
};
const P = {
  // carga el peso atrás y levanta la frente
  alza: {
    y: 0.16,
    z: -0.3,
    pitch: -0.42,
    thorax: -0.26,
    head: -0.3,
    frontR: 1.1,
    frontL: 1.1,
    wing: 0.12,
  },
  empuja: {
    y: -0.12,
    z: 0.75,
    pitch: 0.12,
    thorax: 0.1,
    head: 0.2,
    frontR: 0.5,
    frontL: 0.5,
    reach: 1,
  },
  cargaR: {
    y: 0.05,
    z: -0.35,
    pitch: -0.24,
    roll: 0.17,
    yaw: -0.34,
    thorax: -0.18,
    head: -0.2,
    frontR: 1.25,
  },
  tajoR: {
    y: -0.16,
    z: 0.6,
    pitch: 0.14,
    roll: -0.1,
    yaw: 0.3,
    thorax: 0.12,
    head: 0.12,
    frontR: 0.25,
    reach: 0.9,
  },
  cargaL: {
    y: 0.05,
    z: -0.35,
    pitch: -0.24,
    roll: -0.17,
    yaw: 0.34,
    thorax: -0.18,
    head: -0.2,
    frontL: 1.25,
  },
  tajoL: {
    y: -0.16,
    z: 0.6,
    pitch: 0.14,
    roll: 0.1,
    yaw: -0.3,
    thorax: 0.12,
    head: 0.12,
    frontL: 0.25,
    reach: 0.9,
  },
  sube: {
    y: 0.3,
    z: -0.5,
    pitch: -0.62,
    thorax: -0.34,
    head: -0.35,
    frontR: 1.35,
    frontL: 1.35,
    wing: 0.22,
  },
  clava: {
    y: -0.3,
    z: 0.8,
    pitch: 0.24,
    thorax: 0.2,
    head: 0.3,
    frontR: 0.05,
    frontL: 0.05,
    reach: 1,
  },
  agacha: { y: -0.42, z: -0.1, pitch: 0.1, thorax: 0.1, head: 0.2, wing: 0.25 },
  vuela: { y: 0.1, pitch: -0.3, thorax: 0.12, head: 0.3, wing: 1, tuck: 1 },
  pica: { y: 0, pitch: 0.55, thorax: 0.1, head: 0.1, wing: 0.55, tuck: 0.75 },
  cae: { y: -0.5, pitch: 0.12, thorax: 0.16, head: 0.3, wing: 0.4 },
  abre: {
    y: 0.22,
    z: -0.2,
    pitch: -0.2,
    thorax: -0.2,
    head: -0.3,
    wing: 0.8,
    frontR: 0.35,
    frontL: 0.35,
  },
  cava: {
    y: -0.35,
    z: 0.3,
    pitch: 0.42,
    thorax: 0.22,
    head: 0.35,
    frontR: 0.5,
    frontL: 0.5,
    reach: 0.6,
  },
  golpe: {
    y: 0.1,
    z: -0.7,
    pitch: -0.36,
    roll: 0.22,
    thorax: -0.3,
    head: -0.4,
    wing: 0.35,
    frontR: 0.8,
    frontL: 0.5,
  },
};
/** seis patas en dos trípodes alternos */
const LEGS = [
  ['R', -1],
  ['L', 1],
].flatMap(([s, g]) =>
  [
    [0.62, 0.72],
    [0.95, 0.05],
    [0.78, -0.72],
  ].map(([ex, ez], i) => ({
    f: `f${s}${i}`,
    t: `t${s}${i}`,
    tip: V(g * (ex * 0.42 + 0.2), -1.26, ez * 0.42 + (i ? -0.05 : 0.16)),
    group: (i + (g > 0 ? 1 : 0)) % 2,
    side: g,
  })),
);

export async function load() {
  D.data = await loadAnomaly('jepri');
}

export class Jepri extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.air = -4;
    this.tilt = { x: 0, z: 0 };
    this.prev = this.pos.clone();
    this.vel3 = V();
    this.act3 = createActor(REST, TUNE);
    this.legs = createLegs(this.model, LEGS, D.scale, {
      reach: 0.9,
      onStep: (p, v) => {
        if (v > 1.5 && Math.random() < 0.5) {
          this.ctx.fx.burst('dust', p, null, 0.3);
        }

        this.sfx('footstep_stone', p, { pitch: 0.9, vol: 0.35 });
      },
    });
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      sol: this.ball ? 0 : 3.2,
      pinzas: d < 6 ? 3 : 1,
      vuelo: 1.8,
      tunel: 2,
      enjambre: this.phase > 1 && this.scarabs() < 3 ? 1.6 : 0,
      lluvia: this.phase > 1 ? 1.5 : 0,
    };
  }
  scarabs() {
    return this.ctx.enemies.filter((e) => e.type === 'escarabajo' && !e.dead).length;
  }

  // ---------------- ataques
  /** empuja un sol que rebota; un golpe tuyo se lo devuelve */
  *sol() {
    yield* this.face(0.5, 6);
    this.act3.play([[0.55, P.alza]], { hold: true });
    const s = plasma(1.25, SOL);
    const at = () => this.pos.clone().addScaledVector(this.dir, 3);
    const b = new Prop(this, s, at().setY(1.3), {
      r: 1.3,
      h: 2.4,
      hp: 1e9,
      hit: (h, p) => this.strike(p),
      tick: (p, dt) => this.roll(p, dt),
    });
    b.vel.set(0, 0, 0);
    b.hold = true;
    this.ball = b;
    s.scale.setScalar(0.1);
    this.sfx('charge_boss', this.pos, { pitch: 1.2 });
    let t = 0;

    while (t < 0.95 * this.fast) {
      t += this.dt;
      s.scale.setScalar(ease(clamp(t / 0.7, 0.1, 1)));
      this.turnTo(player.pos, 3);
      b.pos.copy(at());
      yield;
    }

    this.tip('sol', 'Golpea el sol para devolvérselo');
    this.tele('line', this.pos, { dir: this.dir, len: 18, w: 2.6, dur: 0.55 });
    this.act3.play([
      [0.4, { ...P.alza, z: -0.55, pitch: -0.5 }],
      [0.52, P.empuja, 'in'],
      [0.85, P.empuja],
      [1.4, {}],
    ]);
    yield 0.5;
    b.hold = false;
    b.vel.copy(this.dir).multiplyScalar(9 + this.phase * 1.2);
    b.life = 11;
    this.sfx('whirl', this.pos, { pitch: 0.6 });
    yield 0.8;
  }
  /** el jugador golpea el sol */
  strike(p) {
    if (p.hold || p.lock > 0) {
      return false;
    }

    const to = V(this.pos.x - p.pos.x, 0, this.pos.z - p.pos.z).normalize();
    // corrige hacia el dios si apuntas más o menos hacia él
    p.vel.copy(aim);

    if (p.vel.dot(to) > 0.35) {
      p.vel.copy(to);
    }

    p.vel.multiplyScalar(19);
    p.mine = true;
    p.lock = 0.35;
    p.life = 5;
    this.sfx('shield_bounce', p.pos, { pitch: 0.8 });
    this.ctx.shake(0.35);
    this.ctx.fx.nova(p.pos.clone().setY(0.05), { element: 'luz', r: 3, dur: 0.3 });
    return false;
  }
  roll(p, dt) {
    p.mesh.userData.tick(dt);

    if (p.hold) {
      return;
    }

    p.lock = Math.max(0, (p.lock || 0) - dt);
    p.life -= dt;
    p.pos.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += p.vel.length() * dt * 0.6;
    const B = 13;

    for (const k of ['x', 'z']) {
      if (Math.abs(p.pos[k]) > B) {
        p.pos[k] = Math.sign(p.pos[k]) * B;
        p.vel[k] *= -1;
        this.sfx('slam', p.pos, { pitch: 1.3, vol: 0.6 });
        this.ctx.fx.burst('embers', p.pos.clone().setY(1), UP, 1.4);
      }
    }

    if ((p.tr = (p.tr || 0) - dt) < 0) {
      p.tr = 0.24;
      this.ctx.fx.burst('embers', p.pos.clone().setY(0.3), UP, 0.6);

      if (this.phase > 1 && !p.mine) {
        this.ctx.zone('burn', p.pos, { r: 1, dur: 2.6, dps: 14, element: 'fuego' });
      }
    }

    const boom = () => {
      this.ctx.fx.nova(p.pos.clone().setY(0.05), { element: 'fuego', r: 4, dur: 0.45 });
      this.sfx('explosion', p.pos);
      this.ball = null;
      p.quit();
    };

    if (p.mine && flat(p.pos, this.pos) < 2.9 && this.air < 1.5 && !this.under) {
      boom();

      if (this.mode === 'combate') {
        this.interrupt(this.volcado());
      }

      return;
    }

    if (!p.mine && flat(p.pos, player.pos) < 1.7) {
      const r = this.area({ shape: 'circle', pos: p.pos.clone(), r: 1.4, dmg: 46 });

      if (r === 'hit') {
        return boom();
      }
    }

    if (p.life <= 0) {
      if (!p.mine) {
        this.area({ shape: 'circle', pos: p.pos.clone(), r: 3.6, dmg: 40 });
      }

      boom();
    }
  }
  *volcado() {
    this.ctx.slowmo(0.5);
    this.ctx.shake(0.8);
    this.sfx('guard_break');
    yield* this.open(6, 'Patas arriba: su vientre no tiene coraza');
  }
  *pinzas() {
    yield* this.approach(4.2, 2, 6.5);
    const n = this.phase > 2 ? 3 : 2;
    const F = [];
    let t = 0;

    // un solo gesto: cada tajo se carga con el cuerpo que dejó el anterior
    for (let i = 0; i < n; i++) {
      const fin = i === n - 1;
      const T = 0.16 + (fin ? 0.72 : 0.5) * this.fast;
      const [a, b] = fin ? [P.sube, P.clava] : i % 2 ? [P.cargaL, P.tajoL] : [P.cargaR, P.tajoR];
      F.push([t + T * 0.55, a], [t + T * 0.82, a], [t + T - 0.02, b, 'in'], [t + T + 0.14, b]);
      t += T + 0.22;
    }

    F.push([t + 0.25, P.clava], [t + 0.8, {}]);
    this.act3.play(F);

    for (let i = 0; i < n; i++) {
      yield* this.face(0.16, 9);
      const fin = i === n - 1;
      const T = (fin ? 0.72 : 0.5) * this.fast;
      this.tele('cone', this.pos, { r: 5.4, arc: fin ? 1.5 : 1.9, dur: T, unblockable: false });
      yield T;
      this.sfx('swing_heavy', this.pos, { pitch: fin ? 0.55 : 0.75 });
      this.melee({ range: 5.2, arc: fin ? 1.6 : 2, dmg: fin ? 46 : 32, heavy: fin });
      const p = this.pos.clone().addScaledVector(this.dir, 3.4);
      this.ctx.fx.burst('dust', p, null, 1.4);

      if (fin) {
        this.ctx.fx.burst('stone', p, null, 1.2);
        this.ctx.fx.decal('crack', p, 2.4);
        this.sfx('slam', p, { pitch: 0.7 });
      }

      this.ctx.shake(fin ? 0.45 : 0.2);
      yield 0.22;
    }

    yield 0.6;
  }
  /** se agacha, abre los élitros y salta al aire */
  *rise(h, T = 0.6) {
    this.flying = true;
    this.act3.play(
      [
        [0.2, P.agacha],
        [0.34, P.vuela, 'out'],
      ],
      { hold: true },
    );
    this.sfx('whirl', this.pos, { pitch: 1.5 });
    yield 0.2;
    this.ctx.fx.burst('dust', this.pos, null, 2);
    let t = 0;

    while (t < T) {
      t += this.dt;
      this.air = h * (1 - (1 - Math.min(1, t / T)) ** 2.4);
      yield;
    }
  }
  *vuelo() {
    yield* this.rise(4.5);
    const n = 2 + this.phase;

    for (let i = 0; i < n; i++) {
      const to = this.aim(0.35);
      const T = 0.85 * this.fast;
      this.tele('circle', to, { r: 3.3, dur: T });
      const a = this.pos.clone();
      let t = 0;
      this.act3.play(
        [
          [T * 0.5, P.vuela],
          [T * 0.76, { ...P.vuela, pitch: -0.55, y: 0.5 }],
          [T * 0.86, P.pica, 'in'],
          [T, P.cae, 'in'],
          [T + 0.16, P.cae],
        ],
        { hold: true },
      );

      while (t < T) {
        t += this.dt;
        const u = Math.min(1, t / T);
        this.turnTo(to, 6);
        this.pos.lerpVectors(a, to, ease(Math.min(1, u * 1.25)));
        this.air = u < 0.8 ? 4.5 + Math.sin(u * 9) * 0.2 : 4.5 * (1 - ((u - 0.8) / 0.2) ** 2);
        yield;
      }

      this.air = 0;
      this.act3.kick('y', -3);
      this.boom(to, 3.3);
      this.area({ shape: 'circle', pos: to, r: 3.3, dmg: 44 });
      yield 0.14;

      if (i < n - 1) {
        this.act3.play([[0.12, P.vuela, 'out']], { hold: true });
        t = 0;

        while (t < 0.28) {
          t += this.dt;
          this.air = ease(Math.min(1, t / 0.28)) * 4.5;
          yield;
        }
      }
    }

    this.air = 0;
    this.flying = false;
    this.act3.play([
      [0.25, P.cae],
      [0.75, {}],
    ]);
    yield 0.9;
  }
  /** se entierra y sale bajo tus pies */
  *tunel() {
    this.flying = true;
    this.act3.play(
      [
        [0.2, P.alza, 'out'],
        [0.42, P.cava, 'in'],
      ],
      { hold: true },
    );
    yield 0.22;
    this.ctx.fx.burst('dust', this.pos, null, 2.4);
    this.sfx('quake', this.pos, { vol: 0.7 });
    let t = 0;

    while (t < 0.5) {
      t += this.dt;
      this.air = -4 * (t / 0.5) ** 2;
      yield;
    }

    this.under = this.ward = true;
    const T = 1.7 + this.phase * 0.3;
    t = 0;
    let k = 0;

    while (t < T) {
      t += this.dt;
      const d = V(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z);
      const l = d.length() || 1;
      this.pos.addScaledVector(d, (Math.min(l, (6.5 + this.phase) * this.dt) / l) * 1);

      if ((k -= this.dt) < 0) {
        k = 0.12;
        this.ctx.fx.burst('dust', this.pos, null, 1);
        this.ctx.fx.burst('stone', this.pos, null, 0.5);
        this.ctx.shake(0.05);
      }

      yield;
    }

    const p = this.pos.clone();
    this.tele('circle', p, { r: 3.6, dur: 0.62 });
    yield 0.5;
    t = 0;

    // sale disparado de la tierra
    while (t < 0.12) {
      t += this.dt;
      this.air = -4 * (1 - Math.min(1, t / 0.12)) ** 1.4;
      yield;
    }

    this.under = this.ward = false;
    this.act3.play([
      [0.06, P.sube, 'out'],
      [0.24, { ...P.sube, tuck: 0.6, wing: 0.7 }],
      [0.42, P.cae, 'in'],
      [0.6, P.cae],
      [1.1, {}],
    ]);
    this.boom(p, 3.6, 1.2);
    this.area({ shape: 'circle', pos: p, r: 3.6, dmg: 52 });
    this.wave(p, { r0: 3.4, r1: 11, speed: 9, dmg: 24 });
    t = 0;

    while (t < 0.35) {
      t += this.dt;
      this.air = Math.sin(Math.min(1, t / 0.35) * Math.PI) * 1.8;
      yield;
    }

    this.air = 0;
    this.flying = false;
    this.pose('');
    yield 0.8;
  }
  *enjambre() {
    this.act3.play([
      [0.3, P.agacha],
      [0.55, P.abre, 'out'],
      [1.4, P.abre],
      [1.9, {}],
    ]);
    this.sfx('enemy_wind', this.pos, { pitch: 1.6 });
    this.say('Aplasta a sus crías antes de que lleguen a él: lo curan');

    for (let i = 0; i < 2 + this.phase; i++) {
      const a = rnd(0, TAU);
      spawnScarab(this.scene, this, V(Math.sin(a) * 12, 0, Math.cos(a) * 12));
      yield 0.22;
    }

    yield 0.6;
  }
  *lluvia() {
    this.act3.play([
      [0.3, P.agacha],
      [0.55, P.abre, 'out'],
      [2.6, P.abre],
      [3.1, {}],
    ]);
    this.sfx('charge_boss', this.pos, { pitch: 1.4 });

    for (let i = 0; i < 7 + this.phase * 2; i++) {
      const p = i % 3 ? this.keep(this.aim().add(V(rnd(-4, 4), 0, rnd(-4, 4)))) : this.aim(0.3);
      this.drop(p, 1.9, 0.95, 28, (q) => {
        this.ctx.fx.strike(q, { element: 'fuego', scale: 1.1 });
        this.sfx('explosion', q, { vol: 0.4, pitch: 1.4 });
      });
      yield 0.24 * this.fast;
    }

    yield 0.9;
  }

  // ---------------- mecánicas
  /** amanecer: la luz lo quema todo salvo la sombra de los obeliscos */
  *gate1() {
    this.ward = true;
    this.ball?.quit();
    this.ball = null;
    yield* this.glide(V(0, 0, -9));
    this.ry = 0;
    this.act3.play(
      [
        [0.4, P.cae, 'out'],
        [0.9, P.sube],
      ],
      { hold: true },
    );
    const sun = plasma(2.2, SOL);
    sun.position.set(0, 6.2, -9);
    this.scene.add(sun);
    this.extra.push(sun);
    const L = OBEL.map(([x, z]) => {
      const m = obelisk();
      const p = new Prop(this, m, V(x, -5, z), { r: 0.95, h: 4.6, off: true });
      const c = { x, z, r: 0.95, h: 4 };
      this.ctx.colliders.push(c);
      p.c = c;
      const w = disc(0, 1, 0x4c7cff, 0.4);
      const a = Math.atan2(x, z + 9);
      w.scale.set(1.15, 1, 4.6);
      w.rotation.y = a;
      w.position.set(x + Math.sin(a) * 4, 0.07, z + Math.cos(a) * 4);
      this.scene.add(w);
      this.extra.push(w);
      p.shade = w;
      p.n = OBEL.findIndex((o) => o[0] === x && o[1] === z);
      return p;
    });
    let t = 0;

    while (t < 1.1) {
      t += this.dt;

      for (const p of L) {
        p.root.position.y = -5 * (1 - ease(Math.min(1, t)));
      }

      this.ctx.shake(0.04);
      yield;
    }

    // la sombra más cercana queda marcada; si estás dentro, la tarjeta lo dice
    const spot = (p) => {
      const a = Math.atan2(p.pos.x, p.pos.z + 9);
      return V(p.pos.x + Math.sin(a) * 3.4, 0, p.pos.z + Math.cos(a) * 3.4);
    };
    // la sombra es una franja larga: dos círculos la cubren
    const shade = (p) => {
      const a = Math.atan2(p.pos.x, p.pos.z + 9);
      return [2.4, 5.4].map((d) => ({
        x: p.pos.x + Math.sin(a) * d,
        z: p.pos.z + Math.cos(a) * d,
        r: 1.9,
      }));
    };
    const order = 'Escóndete detrás de un obelisco, en su sombra azul';
    const novice = !guide.known('jepri1');
    let burned = 0;
    L.forEach((p, i) =>
      guide.point('sombra' + i, spot(p), { kind: 'ir', r: 1.2, label: 'Sombra' }),
    );
    yield* this.brief('jepri1', 'Amanecer', order, 'El sol estalla tres veces');

    for (let n = 0; n < 3; n++) {
      const T = [5, 4, 3.4][n] + (novice ? 0.9 : 0);
      t = 0;

      while (t < T) {
        t += this.dt;
        sun.userData.tick(this.dt * (1 + (t / T) * 4));
        sun.scale.setScalar(1 + 0.5 * (t / T) + 0.04 * Math.sin(t * 20));
        const safe = L.some((p) => p.c && this.shaded(p));
        this.ask(
          safe ? 'A salvo: no salgas de la sombra' : order,
          `Estallido ${n + 1} de 3`,
          safe ? 'bien' : '',
        );
        this.enc.set('sol', {
          label: 'El sol estalla',
          frac: 1 - t / T,
          color: '#ffb040',
          tone: T - t < 1.6 ? 'peligro' : '',
        });

        // antes del estallido, el cielo se calla: es hora de correr a la sombra
        if (T - t > 1.7) {
          this.skyfall({
            every: 2 - n * 0.2,
            r: 1.8,
            dur: 0.9,
            dmg: 24,
            zones: L.filter((p) => p.c).flatMap(shade),
            then: (q) => this.ctx.fx.strike(q, { element: 'fuego', scale: 0.9 }),
          });
        }

        yield;
      }

      const ok = L.some((p) => p.c && this.shaded(p));
      this.ctx.fx.nova(V(0, 0.05, -9), { element: 'fuego', r: 26, dur: 0.8 });
      this.sfx('explosion', V(0, 0, -9), { pitch: 0.6 });
      this.ctx.shake(1);

      if (!ok) {
        burned++;
        this.smite(novice ? 0.26 : 0.55);
        this.ask('Te alcanzó la luz: ponte donde el obelisco tape el sol', '', 'mal');
      }

      // cada estallido se lleva un obelisco, y nunca el mismo rincón
      const v = L.filter((p) => p.c);
      this.fell(v[(Math.random() * v.length) | 0]);

      if (n === 1) {
        const q = L.filter((p) => p.c);
        this.fell(q[(Math.random() * q.length) | 0]);
      }

      yield 0.7;
    }

    this.enc.clear('sol');
    L.filter((p) => p.c).forEach((p) => this.fell(p));
    sun.removeFromParent();
    this.ward = false;
    this.fast = 0.92;

    if (burned < 3) {
      this.win(
        burned ? 'El sol se apagó: ¡golpéalo ahora!' : 'Ni un rayo te tocó: ¡golpéalo ahora!',
      );
      yield* this.open(burned ? 5 : 6.5);
    } else {
      this.verdict(false, 'La luz te alcanzó las tres veces: la sombra cae detrás del obelisco');
      this.act3.play([[0.6, {}]]);
      yield 0.8;
    }
  }
  /** vuela hasta `p` y se posa */
  *glide(p) {
    yield* this.rise(2.6, 0.3);
    const a = this.pos.clone();
    let t = 0;

    while (t < 0.75) {
      t += this.dt;
      const u = Math.min(1, t / 0.75);
      this.pos.lerpVectors(a, p, ease(u)).setY(0);
      this.air = 2.6 * (1 - u ** 3);
      yield;
    }

    this.air = 0;
    this.flying = false;
    this.act3.kick('y', -3);
    this.ctx.fx.burst('dust', this.pos, null, 1.8);
    this.sfx('slam', this.pos, { pitch: 0.8, vol: 0.7 });
  }
  shaded(p) {
    const a = V(p.pos.x, 0, p.pos.z + 9);
    const b = V(player.pos.x, 0, player.pos.z + 9);
    const l = a.length();
    a.normalize();
    const al = b.dot(a);
    return al > l && al < l + 9 && Math.abs(b.x * a.z - b.z * a.x) < 1.45;
  }
  fell(p) {
    if (!p?.c) {
      return;
    }

    const i = this.ctx.colliders.indexOf(p.c);

    if (i >= 0) {
      this.ctx.colliders.splice(i, 1);
    }

    p.c = null;
    p.shade.removeFromParent();
    guide.unpoint('sombra' + p.n);
    this.ctx.fx.burst('rocks', p.pos.clone().setY(1.4), UP, 1.4);
    this.sfx('rocks', p.pos);
    p.quit();
  }
  /** doce soles: ruedan hacia él y hay que cruzarse en su camino */
  *gate2() {
    this.ward = true;
    this.ball?.quit();
    this.ball = null;
    yield* this.glide(V());
    this.act3.play(
      [
        [0.3, P.cae, 'out'],
        [0.8, P.abre],
      ],
      { hold: true },
    );
    const order = 'Toca los soles pequeños antes de que lleguen a Jepri';
    yield* this.brief(
      'jepri2',
      'Las doce horas',
      order,
      'Basta con pasar por encima. Si traga cinco, estalla',
    );
    let eaten = 0;
    let left = 12;
    const mk = (i) => {
      const a = i * 2.399;
      const s = plasma(0.62, 0xffc040);
      const id = 'hora' + i;
      const q = new Prop(this, s, V(Math.sin(a) * 13, 0.9, Math.cos(a) * 13), {
        off: true,
        tick: (p, dt) => {
          s.userData.tick(dt);
          const l = Math.hypot(p.pos.x, p.pos.z);
          const v = (2.5 + i * 0.09) * dt;
          p.pos.x -= (p.pos.x / l) * v;
          p.pos.z -= (p.pos.z / l) * v;

          if (flat(p.pos, player.pos) < 1.45) {
            this.sfx('soul_in', p.pos);
            this.ctx.fx.nova(p.pos.clone().setY(0.05), { element: 'luz', r: 2, dur: 0.3 });
            left--;
            guide.unpoint(id);
            p.quit();
          } else if (l < 2) {
            eaten++;
            left--;
            guide.unpoint(id);
            this.act3.kick('y', 3);
            this.act3.kick('wing', 5);
            this.sfx('level_up', this.pos, { pitch: 0.6 });
            this.ctx.fx.nova(V(0, 0.05, 0), { element: 'fuego', r: 4, dur: 0.4 });
            p.quit();
          }
        },
      });
      guide.point(id, () => q.pos, { kind: 'toma', r: 1.1, h: 2.2, label: 'Tócalo' });
    };

    let i = 0;
    let k = 0;
    let w = 0;

    while (left > 0) {
      if (i < 12 && (k -= this.dt) < 0) {
        k = 1.45;
        mk(i++);
      }

      if ((w -= this.dt) < 0) {
        w = 4.6;
        const a0 = Math.atan2(player.pos.x, player.pos.z) + 0.9 * sgn();

        for (const q of [0, Math.PI]) {
          const d = V(Math.sin(a0 + q), 0, Math.cos(a0 + q));
          this.tele('line', V(), { dir: d, len: 16, w: 2, dur: 1.1 });
        }

        this.run(
          (function* (g) {
            yield 1.1;

            for (const q of [0, Math.PI]) {
              const d = V(Math.sin(a0 + q), 0, Math.cos(a0 + q));
              g.ctx.fx.fissure(V(), d, { element: 'fuego', len: 15, dur: 1 });
              g.area({ shape: 'line', pos: V(), dir: d, len: 16, w: 2, dmg: 30, heavy: false });
            }

            g.sfx('explosion', g.pos, { vol: 0.5 });
          })(this),
        );
      }

      this.ask(order, `Faltan ${left}`);
      this.enc.set('soles', {
        label: 'Horas que alcanzó',
        n: eaten,
        max: 5,
        color: '#ff8a3a',
        tone: eaten > 2 ? 'peligro' : '',
      });

      if (eaten >= 5) {
        break;
      }

      yield;
    }

    this.enc.clear('soles');

    for (const p of this.props.slice()) {
      p.quit();
    }

    this.ward = false;
    this.fast = 0.84;

    if (eaten >= 5) {
      this.ctx.fx.nova(V(0, 0.05, 0), { element: 'fuego', r: 24, dur: 0.8 });
      this.fail(0.6, 'Tragó cinco soles: corta el paso al más cercano a él');
      this.hp = Math.min(this.maxHp * 0.6, this.hp + this.maxHp * 0.04);
      yield 1;
    } else {
      this.win('Las horas son tuyas: ¡golpéalo ahora!');
      yield* this.open(eaten ? 5 : 7);
    }
  }
  /** estrella blanca: se enrosca sobre el último sol */
  *gate3() {
    this.ball?.quit();
    this.ball = null;
    yield* this.glide(V());
    this.act3.play(
      [
        [0.3, P.cae, 'out'],
        [0.9, P.sube],
      ],
      { hold: true },
    );
    yield* this.brief(
      'jepri3',
      'El último sol',
      'Golpéalo sin parar hasta romper su barra blanca',
      'Las olas de fuego tienen huecos: crúzalas por ahí o esquivando',
    );
    guide.point('jepri', () => this.pos, { kind: 'golpea', r: 2.2, h: 4 });
    const s = plasma(1.5, 0xfff0c0);
    s.position.set(0, 4.6, 0);
    this.scene.add(s);
    this.extra.push(s);
    let k = 1.4;
    const ok = yield* this.star(this.maxHp * 0.05, 17, 'Rompe su postura', {
      tick: (f) => {
        s.userData.tick(this.dt);
        s.scale.setScalar(0.6 + f * 1.7);

        if ((k -= this.dt) < 0) {
          k = 1.9 - f * 0.7;
          this.wave(V(), {
            r0: 2,
            r1: 14,
            speed: 7.5,
            dmg: 26,
            gaps: [
              [rnd(0, TAU), 0.55],
              [rnd(0, TAU), 0.55],
            ],
          });
        }
      },
    });
    s.removeFromParent();
    guide.unpoint('jepri');

    if (!ok) {
      this.ctx.fx.nova(V(0, 0.05, 0), { element: 'fuego', r: 26, dur: 0.9 });
      this.sfx('explosion', V(), { pitch: 0.5 });
      this.fail(0.85, 'No rompiste su barra blanca a tiempo');
      yield 0.8;
    } else {
      yield* this.open(6.5);
    }

    this.fast = 0.76;
  }
  onRa() {
    this.ball?.quit();
    this.ball = null;

    for (const e of this.ctx.enemies.slice()) {
      if (e.type === 'escarabajo' && !e.dead) {
        damageEnemy(e, 9999, { el: null, noReact: true, dot: true });
      }
    }
  }
  onKill() {
    this.onRa();
  }

  hit(h = {}) {
    const r = super.hit(h);

    if (h.stagger !== 0 && !this.dead) {
      const k = h.heavy ? 1 : 0.45;
      this.act3.kick('roll', sgn() * 1.6 * k);
      this.act3.kick('y', -1.4 * k);
      this.act3.kick('head', 2.4 * k);
    }

    return r;
  }

  // ---------------- cuerpo
  pose(n, T = 0) {
    const A = this.act3;

    if (n === 'caido') {
      // sale despedido, gira en el aire y queda pataleando boca arriba; al final se balancea y se voltea
      A.play([
        [0.12, P.golpe, 'out'],
        [0.34, { ...P.golpe, y: 1, flip: 0.45 }, 'out'],
        [0.62, { flip: 1, wing: 0.15 }, 'in'],
        [T - 0.75, { flip: 1, wing: 0.12 }],
        [T - 0.55, { flip: 0.9, wing: 0.4 }],
        [T - 0.32, { flip: 1.1, wing: 0.7 }],
        [T - 0.05, { flip: 0, y: 0.7, wing: 0.5 }, 'in'],
        [T + 0.2, P.cae],
        [T + 0.6, {}],
      ]);
      this.run(
        (function* (g) {
          yield 0.62;
          g.sfx('slam', g.pos, { pitch: 0.6 });
          g.ctx.shake(0.35);
          g.ctx.fx.burst('dust', g.pos, null, 2);
        })(this),
        'eco',
      );
    } else if (n === 'cambio') {
      A.play([
        [0.12, P.golpe, 'out'],
        [0.5, P.golpe],
        [0.95, P.agacha],
        [1.3, { ...P.agacha, y: -0.5, wing: 0 }],
        [1.5, { ...P.sube, wing: 1 }, 'out'],
        [2.4, { ...P.sube, wing: 1 }],
        [2.9, {}],
      ]);
      this.run(
        (function* (g) {
          yield 1.42;
          g.sfx('brute_roar', g.pos, { pitch: 1.25, vol: 0.9 });
          g.sfx('explosion', g.pos, { pitch: 0.7, vol: 0.7 });
          g.ctx.shake(0.7);
          g.ctx.fx.nova(g.pos.clone().setY(0.05), { element: 'fuego', r: 8, dur: 0.6 });

          for (let i = 0; i < 5; i++) {
            g.ctx.fx.burst('embers', g.pos.clone().setY(1.6), UP, 2);
            yield 0.16;
          }
        })(this),
        'eco',
      );
    } else if (n === 'muerte') {
      A.play(
        [
          [0.14, P.golpe, 'out'],
          [0.5, { ...P.sube, wing: 0.9 }],
          [0.95, { ...P.golpe, y: 0.8, flip: 0.45 }],
          [1.3, { flip: 1, wing: 0.5 }, 'in'],
          [3.4, { flip: 1, wing: 0.25, curl: 1 }],
        ],
        { hold: true },
      );
    } else if (!n && A.busy && this.mode !== 'combate') {
      A.play([[Math.max(0.3, T), {}]]);
    }
  }
  onStop() {
    this.under = this.ward = this.flying = false;

    if (this.state !== 'spawn') {
      this.act3.play([[0.35, {}]]);
    }

    for (let i = 0; i < 12; i++) {
      guide.unpoint('hora' + i);
    }

    guide.unpoint('jepri');
  }
  animate(dt) {
    const { B } = this;
    const A = this.act3;

    if (this.state === 'spawn') {
      // rompe el suelo empujando con la frente, se sacude y abre las alas
      const u = clamp((this.stateT - 0.25) / 0.75, 0, 1);
      this.air =
        u < 1
          ? -4 + 4.7 * (1 - (1 - u) ** 2.2)
          : 0.7 * (1 - clamp((this.stateT - 1) / 0.18, 0, 1) ** 2);

      if (!this.born) {
        this.born = true;
        this.sfx('quake', this.pos);
        A.play([
          [0.02, P.sube],
          [0.95, { ...P.sube, tuck: 0.5 }],
          [1.18, P.cae, 'in'],
          [1.45, P.cae],
          [1.7, { roll: 0.2, wing: 0.3 }],
          [1.85, { roll: -0.2, wing: 0.3 }],
          [2.0, { roll: 0.12, wing: 0.4 }],
          [2.3, { ...P.abre, wing: 1 }, 'out'],
          [3.2, { ...P.abre, wing: 1 }],
          [3.7, {}],
        ]);
      }

      if (!this.fell1 && this.stateT > 1.18) {
        this.fell1 = true;
        this.boom(this.pos, 3, 0.7);
      }

      if (!this.said && this.stateT > 2.25) {
        this.said = true;
        this.sfx('brute_roar', this.pos, { pitch: 1.3, vol: 0.8 });
      }

      if (this.air < 0 && Math.random() < dt * 18) {
        this.ctx.fx.burst('dust', this.pos, null, 1.8);
        this.ctx.fx.burst('stone', this.pos, null, 0.6);
      }

      if (this.mode === 'intro' && this.stateT > 3.5 && this.ctx.ai !== false) {
        this.state = 'move';
      }
    } else if (this.dead) {
      this.air = Math.max(0, this.air - dt * 9);
    } else if (!this.flying) {
      this.air -= clamp(this.air, -dt * 9, dt * 9);
    }

    A.update(dt);
    const v = A.v;
    // la inercia del cuerpo: al arrancar se recuesta, al frenar se vence hacia delante
    const g1 = this.vel3;
    const k = 1 - Math.exp(-dt * 7);
    const vx = dt > 0 ? (this.pos.x - this.prev.x) / dt : 0;
    const vz = dt > 0 ? (this.pos.z - this.prev.z) / dt : 0;
    this.prev.copy(this.pos);
    const cs = Math.cos(this.ry);
    const sn = Math.sin(this.ry);
    const f = clamp(vx * sn + vz * cs, -14, 14);
    const r = clamp(vx * cs - vz * sn, -14, 14);
    const ax = f - g1.z;
    const ar = r - g1.x;
    g1.z += ax * k;
    g1.x += ar * k;
    const fly = clamp(this.air / 1.2, 0, 1);
    this.tilt.x += (-ax * 0.035 + fly * g1.z * 0.035 - this.tilt.x) * k;
    this.tilt.z += (ar * 0.03 - fly * g1.x * 0.04 - this.tilt.z) * k;
    const flip = v.flip;
    const up = 1 - clamp(flip, 0, 1);
    const S = D.scale;
    const breath = Math.sin(this.t * 1.9);
    const bd = this.body;
    const rock = flip > 0.8 && !this.dead ? Math.sin(this.t * 5.2) * 0.11 : 0;
    bd.rotation.set(
      (v.pitch + this.tilt.x) * up + breath * 0.012,
      v.yaw,
      v.roll + this.tilt.z + flip * Math.PI + rock,
      'YXZ',
    );
    const arc = Math.sin(clamp(flip, 0, 1) * Math.PI);
    bd.position.set(
      0,
      (v.y + breath * 0.025) * S +
        clamp(flip, 0, 1.1) * 1.62 * S +
        arc * 1.1 +
        fly * Math.sin(this.t * 6) * 0.1,
      v.z * S * up,
    );

    // patas: pisan de verdad mientras está en pie; en el aire se recogen y boca arriba patalean
    const kick = flip > 0.45 && !this.dead ? 1 : 0;
    const tuck = Math.max(v.tuck, fly);
    const curl = v.curl;

    for (const [i, l] of this.legs.legs.entries()) {
      const { side: g } = l;
      const n = i % 3;
      const front = n ? 0 : g < 0 ? v.frontR : v.frontL;
      const q = this.t * (11 + n * 1.3) + n * 2.1 + g;
      const w = kick * (0.55 + 0.45 * Math.sin(this.t * 1.7 + n));
      l.f.rotation.set(
        -front * 0.6 + (n ? 0 : v.reach * 0.35),
        g *
          (front * 0.35 -
            v.reach * (n ? 0 : 0.45) +
            tuck * (n - 0.6) * 0.42 +
            curl * (n - 1) * -0.3) +
          Math.sin(q) * 0.3 * w,
        g * (front * 0.66 + tuck * 0.2 + curl * 0.75 + Math.sin(q * 0.9 + 1) * 0.26 * w),
      );
      l.t.rotation.set(
        0,
        0,
        -g * (front * 0.5 + tuck * 0.75 + curl * 1.5 + Math.max(0, Math.sin(q + 0.8)) * 0.5 * w),
      );
    }

    this.root.updateMatrixWorld(true);
    this.legs.update(
      dt,
      { pos: this.pos, ry: this.ry + v.yaw * 0.4 },
      {
        hold: clamp(1 - flip * 3, 0, 1) * (this.air < -0.4 ? 0 : 1 - clamp(this.air / 0.5, 0, 1)),
        lift: [
          clamp(v.frontR * 1.6 + v.reach * 0.5, 0, 1),
          0,
          0,
          clamp(v.frontL * 1.6 + v.reach * 0.5, 0, 1),
          0,
          0,
        ],
      },
    );

    // élitros y alas: vibran al volar y tiemblan cuando respira
    const wing = clamp(v.wing, -0.05, 1.25);
    const fast = clamp((fly + (wing > 0.85 ? 0.5 : 0)) * wing, 0, 1);
    const buzz = Math.sin(this.t * 74) * 0.55 * fast;

    for (const [s, g] of [
      ['R', -1],
      ['L', 1],
    ]) {
      const m = wing + breath * 0.012;
      B['eli' + s].rotation.set(-m * 0.55, g * m * 0.75, g * m * 0.42);
      const a = B['ala' + s];
      a.scale.setScalar(lerp(0.62, 1.55, clamp(wing, 0, 1)));
      a.rotation.set(-wing * 0.15, g * wing * 1.15, g * (wing * 0.3 + buzz));
      B['ant' + s].rotation.set(
        Math.sin(this.t * 2.3 + g) * 0.16 - v.head * 0.7 - this.tilt.x * 2,
        g * Math.sin(this.t * 1.7 + g * 2) * 0.12,
        0,
      );
    }

    const lk = wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry);
    this.look =
      (this.look || 0) + (clamp(lk, -0.4, 0.4) * up - (this.look || 0)) * (1 - Math.exp(-dt * 6));
    B.head.rotation.set(v.head + Math.sin(this.t * 1.7) * 0.05, this.look, 0);
    B.torax.rotation.set(v.thorax, this.look * 0.35, 0);
    this.glow = 0.9 + wing * 0.6 + Math.max(0, v.frontR + v.frontL) * 0.15;
  }
}

export const create = (s, t, o) => new Jepri(s, t, o);
