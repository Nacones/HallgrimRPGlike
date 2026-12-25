// Jepri, el que Empuja el Sol. Su caparazón no se abre a golpes: hay que devolverle el sol y dejarlo patas arriba.
import { aim, player } from '../../core/state.js';
import { damageEnemy } from '../../combat/damage.js';
import { loadAnomaly } from '../anomaly-model.js';
import { God, Prop, TAU, UP, V, clamp, ease, flat, lerp, rnd, sgn, wrap } from './god.js';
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

export async function load() {
  D.data = await loadAnomaly('jepri');
}

export class Jepri extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.air = -4;
    this.wing = 0;
    this.flip = 0;
    this.lift = 0;
    this.gait = 0;
    this.legs = [];

    for (const s of ['R', 'L']) {
      for (let i = 0; i < 3; i++) {
        this.legs.push({
          g: s === 'R' ? -1 : 1,
          i,
          f: this.B[`f${s}${i}`],
          t: this.B[`t${s}${i}`],
          ph: ((i + (s === 'R' ? 0 : 1)) % 2) * 0.5,
        });
      }
    }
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
    this.pose('alza');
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
    yield 0.5;
    this.pose('empuja', 0.4);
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

    for (let i = 0; i < n; i++) {
      yield* this.face(0.16, 9);
      const fin = i === n - 1;
      const T = (fin ? 0.72 : 0.5) * this.fast;
      this.tele('cone', this.pos, { r: 5.4, arc: fin ? 1.5 : 1.9, dur: T, unblockable: false });
      this.pose('sube', T);
      yield T;
      this.pose('clava', 0.2);
      this.sfx('swing_heavy', this.pos, { pitch: 0.7 });
      this.melee({ range: 5.2, arc: fin ? 1.6 : 2, dmg: fin ? 46 : 32, heavy: fin });
      this.ctx.fx.burst('dust', this.pos.clone().addScaledVector(this.dir, 3.4), null, 1.4);
      this.ctx.shake(0.25);
      yield 0.22;
    }

    yield 0.6;
  }
  *vuelo() {
    this.pose('vuela');
    this.sfx('whirl', this.pos, { pitch: 1.5 });
    let t = 0;

    while (t < 0.6) {
      t += this.dt;
      this.air = ease(t / 0.6) * 4.5;
      yield;
    }

    const n = 2 + this.phase;

    for (let i = 0; i < n; i++) {
      const to = this.aim(0.35);
      const T = 0.85 * this.fast;
      this.tele('circle', to, { r: 3.3, dur: T });
      const a = this.pos.clone();
      t = 0;

      while (t < T) {
        t += this.dt;
        const u = Math.min(1, t / T);
        this.turnTo(to, 6);
        this.pos.lerpVectors(a, to, ease(Math.min(1, u * 1.25)));
        this.air = u < 0.8 ? 4.5 : 4.5 * (1 - ((u - 0.8) / 0.2) ** 2);
        yield;
      }

      this.air = 0;
      this.boom(to, 3.3);
      this.area({ shape: 'circle', pos: to, r: 3.3, dmg: 44 });
      yield 0.12;

      if (i < n - 1) {
        t = 0;

        while (t < 0.25) {
          t += this.dt;
          this.air = (t / 0.25) * 4.5;
          yield;
        }
      }
    }

    this.air = 0;
    this.pose('');
    yield 0.9;
  }
  /** se entierra y sale bajo tus pies */
  *tunel() {
    this.pose('alza');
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
    yield 0.62;
    this.under = this.ward = false;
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
    this.pose('');
    yield 0.8;
  }
  *enjambre() {
    this.pose('abre', 1.4);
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
    this.pose('abre', 2.4);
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
    this.pose('vuela');
    yield* this.moveTo(V(0, 0, -9), 1, 3);
    this.ry = 0;
    this.pose('alza');
    this.cine.title('Amanecer', 'Pon un obelisco entre el sol y tú');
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

    for (let n = 0; n < 3; n++) {
      const T = [5, 4, 3.4][n];
      t = 0;
      let k = 0.6;

      while (t < T) {
        t += this.dt;
        sun.userData.tick(this.dt * (1 + (t / T) * 4));
        sun.scale.setScalar(1 + 0.5 * (t / T) + 0.04 * Math.sin(t * 20));
        this.enc.set('sol', {
          label: 'El sol estalla',
          frac: 1 - t / T,
          color: '#ffb040',
          tone: T - t < 1.6 ? 'peligro' : '',
        });

        if ((k -= this.dt) < 0) {
          k = 0.85 - n * 0.15;
          this.drop(this.aim(0.3), 1.8, 0.9, 24, (q) =>
            this.ctx.fx.strike(q, { element: 'fuego', scale: 0.9 }),
          );
        }

        yield;
      }

      const ok = L.some((p) => p.c && this.shaded(p));
      this.ctx.fx.nova(V(0, 0.05, -9), { element: 'fuego', r: 26, dur: 0.8 });
      this.sfx('explosion', V(0, 0, -9), { pitch: 0.6 });
      this.ctx.shake(1);

      if (!ok) {
        this.smite(0.62);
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
    this.win('El sol se apaga un instante');
    yield* this.open(5.5, 'Quedó sin sol: golpea');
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
    this.ctx.fx.burst('rocks', p.pos.clone().setY(1.4), UP, 1.4);
    this.sfx('rocks', p.pos);
    p.quit();
  }
  /** doce soles: ruedan hacia él y hay que cruzarse en su camino */
  *gate2() {
    this.ward = true;
    this.ball?.quit();
    this.ball = null;
    this.pose('vuela');
    yield* this.moveTo(V(0, 0, 0), 0.9, 3);
    this.pose('abre', 30);
    this.cine.title('Las doce horas', 'Tócalas antes de que lleguen a él');
    let eaten = 0;
    let left = 12;
    const mk = (i) => {
      const a = i * 2.399;
      const s = plasma(0.62, 0xffc040);
      new Prop(this, s, V(Math.sin(a) * 13, 0.9, Math.cos(a) * 13), {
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
            p.quit();
          } else if (l < 2) {
            eaten++;
            left--;
            this.sfx('level_up', this.pos, { pitch: 0.6 });
            this.ctx.fx.nova(V(0, 0.05, 0), { element: 'fuego', r: 4, dur: 0.4 });
            p.quit();
          }
        },
      });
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
      this.cine.note('Se tragó las horas');
      this.ctx.fx.nova(V(0, 0.05, 0), { element: 'fuego', r: 24, dur: 0.8 });
      this.smite(0.6);
      this.hp = Math.min(this.maxHp * 0.6, this.hp + this.maxHp * 0.04);
      yield 1;
    } else {
      this.win('Las horas son tuyas');
      yield* this.open(eaten ? 5 : 7, 'Tiene hambre: golpea');
    }
  }
  /** estrella blanca: se enrosca sobre el último sol */
  *gate3() {
    this.ball?.quit();
    this.ball = null;
    this.pose('vuela');
    yield* this.moveTo(V(0, 0, 0), 0.9, 3);
    this.pose('alza');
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

    if (!ok) {
      this.ctx.fx.nova(V(0, 0.05, 0), { element: 'fuego', r: 26, dur: 0.9 });
      this.sfx('explosion', V(), { pitch: 0.5 });
      this.smite(0.85);
      yield 0.8;
    } else {
      yield* this.open(6.5, 'Se partió el último sol');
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

  // ---------------- cuerpo
  pose(n, T = 0) {
    this.po = n;
    this.poT = 0;
    this.poD = T;
  }
  animate(dt) {
    const { B } = this;
    this.poT += dt;

    if (this.state === 'spawn') {
      this.air = Math.min(0, -4 + this.stateT * 2.4);

      if (this.air < 0 && Math.random() < dt * 14) {
        this.ctx.fx.burst('dust', this.pos, null, 1.8);
      }

      if (this.mode === 'intro' && this.stateT > 2.2 && this.ctx.ai !== false) {
        this.state = 'move';
      }
    }

    const n = this.po;
    const to = (k, v, r = 8) => {
      this[k] += (v - this[k]) * (1 - Math.exp(-dt * r));
    };
    to('flip', n === 'caido' || n === 'muerte' ? 1 : 0, n === 'caido' ? 7 : 5);
    to('wing', n === 'vuela' ? 1 : n === 'abre' ? 0.75 : 0, 7);
    to(
      'lift',
      n === 'alza' ? 1 : n === 'sube' ? 1.25 : n === 'clava' ? -0.3 : n === 'empuja' ? 0.3 : 0,
      n === 'clava' ? 26 : 9,
    );
    const f = ease(clamp(this.flip, 0, 1));
    const bd = this.body;
    const S = D.scale;
    bd.rotation.set(-this.lift * 0.24 * (1 - f), 0, f * Math.PI);
    bd.position.y = f * 1.62 * S + Math.sin(f * Math.PI) * 1.3 + this.lift * 0.2;
    const walk = this.speed + (this.air > 0.5 ? 0 : 0);
    this.gait += dt * (walk ? walk * 0.42 : 0);
    const amp = clamp(walk / 3, 0, 1);
    const kick = f > 0.3 && !this.dead ? 1 : 0;
    const fly = this.air > 0.6 ? 1 : 0;

    for (const l of this.legs) {
      const w = (this.gait + l.ph) * TAU;
      const front = l.i === 0 ? this.lift : 0;
      const up =
        Math.max(0, Math.sin(w)) * 0.32 * amp + front * 0.62 + fly * 0.3 + (this.dead ? 0.7 : 0);
      const sw = Math.cos(w) * 0.34 * amp - front * l.g * 0 - fly * 0.4;
      l.f.rotation.set(
        -front * 0.55,
        -l.g * (sw - front * 0.35) + kick * Math.sin(this.t * 13 + l.i * 2 + l.g) * 0.28,
        l.g * (up + kick * Math.sin(this.t * 11 + l.i * 1.7) * 0.22),
      );
      l.t.rotation.z = -l.g * (up * 0.8 + fly * 0.5 + (this.dead ? 1.1 : 0));
    }

    const buzz = this.wing > 0.5 && n === 'vuela' ? Math.sin(this.t * 74) * 0.55 : 0;

    for (const [s, g] of [
      ['R', -1],
      ['L', 1],
    ]) {
      const e = B['eli' + s];
      const a = B['ala' + s];
      e.rotation.set(-this.wing * 0.55, g * this.wing * 0.75, g * this.wing * 0.42);
      a.scale.setScalar(lerp(0.62, 1.55, this.wing));
      a.rotation.set(-this.wing * 0.15, g * this.wing * 1.15, g * (this.wing * 0.3 + buzz));
      B['ant' + s].rotation.set(Math.sin(this.t * 2.3 + g) * 0.16, 0, 0);
    }

    B.head.rotation.x = Math.sin(this.t * 1.7) * 0.05 - this.lift * 0.25;
    B.torax.rotation.x = -this.lift * 0.16;
    const lk = wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry);
    B.head.rotation.y = clamp(lk, -0.35, 0.35) * (1 - f);
    this.glow = 0.9 + this.wing * 0.6 + this.lift * 0.3;
  }
}

export const create = (s, t, o) => new Jepri(s, t, o);
