// Apofis, la Hora sin Sol. Rodea la sala entera y solo su cabeza se deja golpear. Lejos de la lámpara, la noche te va borrando.
import { player } from '../../core/state.js';
import { loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { borrowLamp } from '../../world/lamps.js';
import { createActor } from './actor.js';
import { God, Prop, TAU, UP, V, clamp, ease, flat, lerp, rnd, sgn, wrap } from './god.js';
import { disc, plasma, spear } from './props.js';

const ASCUA = 0xff5030;
const S = 2.1;
const NS = 26;
const LS = 0.62 * S;
const R0 = 14.6;
const D = {
  type: 'apofis',
  label: 'Apofis, la Hora sin Sol',
  hp: 7800,
  scale: S,
  element: 'sombra',
  color: ASCUA,
  light: 0xffb090,
  radius: 1.7,
  height: 2.8,
  armor: 0.75,
  poise: 1300,
  gates: [0.76, 0.5, 0.24],
  bound: 18,
};

/** la cabeza y el cuello, en muelles: la masa del cráneo se adelanta, frena tarde y cabecea */
const REST = { h: 0.9, jaw: 0.05, bow: 0, nod: 0, roll: 0, back: 0, shake: 0 };
const TUNE = {
  h: [1.15, 0.55],
  jaw: [3.6, 0.5],
  bow: [1.5, 0.6],
  nod: [2.2, 0.42],
  roll: [1.6, 0.5],
  back: [2, 0.6],
  shake: [2, 1],
};

export async function load() {
  D.data = await loadAnomaly('apofis');
}

export class Apofis extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.free = true;
    this.ang = Math.PI;
    this.pos.set(0, 0, -R0);
    this.A = createActor(REST, TUNE);
    this.lampara.intensity = 60;
    this.lampara.distance = 15;
    this.A.v.h = -3;
    this.hyTo = 0.6;
    this.jawTo = 0.05;
    this.bowTo = 0;
    this.backTo = 0;
    this.gulp = -1;
    this.lastRy = 0;
    this.spin = 1;
    this.cruise = 5;
    this.trail = [];

    // la cola empieza ya tendida por el borde
    for (let i = 0; i < 240; i++) {
      const a = Math.PI - (i * 0.2) / R0;
      this.trail.push(V(Math.sin(a) * R0, 0, Math.cos(a) * R0));
    }

    this.seg = Array.from({ length: NS }, (_, i) => this.B[`s${String(i).padStart(2, '0')}`]);

    for (const b of [this.B.head, ...this.seg]) {
      this.model.root.add(b);
    }

    this.maxMarks = 9;
    this.markName = 'Olvido';
    this.markColor = '#ff7050';
    // la lámpara de Ra
    this.lampR = 9;
    this.lampOn = true;
    const m = plasma(0.55, 0xffb040);
    this.lamp = new Prop(this, m, V(0, 1.5, 0), {
      r: 0.8,
      h: 2,
      hp: 1e9,
      hit: (h) => {
        if (this.lampOn && h.stagger !== 0) {
          this.lampR = Math.min(11, this.lampR + (h.heavy ? 1.1 : 0.6));
          this.sfx('rune', V(), { pitch: 1.2, vol: 0.4 });
        }

        return false;
      },
      tick: (p, dt) => m.userData.tick(dt),
    });
    this.halo = disc(0.985, 1.015, 0xffc060, 1.3);
    this.fill = disc(0, 0.985, 0xffa040, 0.1);
    this.light = borrowLamp(0xffb060, 60, 16, 1.6);
    this.light.position.set(0, 3, 0);
    scene.add(this.halo, this.fill);
    this.extra.push(this.halo, this.fill, this.light);
  }
  menu() {
    return {
      colmillo: 3.4,
      cruce: 2,
      aliento: 1.8,
      charcos: 1.5,
      esferas: this.phase > 1 ? 1.8 : 0.6,
      coletazo: 1.7,
    };
  }

  // ---------------- movimiento
  /** avanza la cabeza hasta `p`, dejando rastro */
  put(p) {
    this.pos.copy(p).setY(0);

    if (this.nose < 0) {
      this.trail[0] = this.trail[0].clone().lerp(this.trail[1], -this.nose / 0.2);
      this.nose = 0;
    }

    // un punto cada veinte centímetros: así el cuerpo nunca se estira
    for (let n = 0; n < 60; n++) {
      const a = this.trail[0];
      const l = flat(this.pos, a);

      if (l < 0.2) {
        break;
      }

      this.trail.unshift(
        V(a.x + ((this.pos.x - a.x) / l) * 0.2, 0, a.z + ((this.pos.z - a.z) / l) * 0.2),
      );
    }

    if (this.trail.length > 330) {
      this.trail.length = 330;
    }

    this.nose = flat(this.pos, this.trail[0]);
  }
  /** reptar por el borde durante un rato */
  *prowl(T, v = this.cruise) {
    let t = 0;

    while (t < T) {
      t += this.dt;
      this.ang += (this.spin * v * this.dt) / R0;
      const to = V(Math.sin(this.ang) * R0, 0, Math.cos(this.ang) * R0);
      const d = V(to.x - this.pos.x, 0, to.z - this.pos.z);
      const l = d.length();
      const s = Math.min(l, (v + l * 2) * this.dt);

      if (l > 1e-3) {
        this.put(this.pos.clone().addScaledVector(d, s / l));
        const w = wrap(Math.atan2(d.x, d.z) - this.ry);
        this.ry += w * Math.min(1, this.dt * 6);
      }

      this.fake = v;
      yield;
    }

    this.fake = 0;
  }
  *thrust(p, T, k = ease) {
    const a = this.pos.clone();
    let t = 0;

    while (t < T) {
      t += this.dt;
      this.put(a.clone().lerp(p, k(Math.min(1, t / T))));
      yield;
    }
  }
  /** recoge el cuerpo por donde vino hasta quedar en el borde */
  *recoil(n, T) {
    let t = 0;
    let done = 0;

    while (t < T && this.trail.length > 60) {
      t += this.dt;
      const far = ease(Math.min(1, t / T)) * n;
      const want = Math.floor(far);

      while (done < want && this.trail.length > 60) {
        this.trail.shift();
        done++;
      }

      // entre punto y punto también se mueve
      const f = this.trail.length > 60 ? far - want : 0;
      this.pos.copy(this.trail[0]).lerp(this.trail[1], f);
      this.nose = -f * 0.2;
      yield;
    }

    this.ang = Math.atan2(this.pos.x, this.pos.z);
  }
  /** asoma la cabeza hacia dentro de la sala mientras encara al jugador */
  *loom(T, k = 0.8) {
    const a = this.pos.clone();
    const p = a.clone().setLength(Math.min(a.length(), R0 * k));
    let t = 0;

    while (t < T) {
      t += this.dt;
      this.put(a.clone().lerp(p, ease(Math.min(1, t / T))));
      this.turnTo(player.pos, 7);
      yield;
    }
  }
  dirTo(p) {
    return V(p.x - this.pos.x, 0, p.z - this.pos.z).normalize();
  }

  // ---------------- ataques
  *colmillo() {
    yield* this.prowl(rnd(0.5, 1.3), 10);
    const n = this.phase > 1 ? 2 + (this.phase > 3 ? 1 : 0) : 1;

    for (let i = 0; i < n; i++) {
      const fin = i === n - 1;
      // recoge el cuello en S, abre la boca al final y se estira de golpe
      this.hyTo = 3.3;
      this.bowTo = 1;
      this.backTo = 1.1;
      this.jawTo = 0.2;
      this.sfx('enemy_wind', this.pos, { pitch: 0.4 });
      const T = (i ? 0.75 : 1.05) * this.fast;
      const len0 = this.trail.length;
      yield* this.loom(T * 0.5);
      this.jawTo = 0.85;
      const d = this.dirTo(player.pos);
      const L = Math.min(18, flat(this.pos, player.pos) + 2.5);
      this.ry = Math.atan2(d.x, d.z);
      this.tele('line', this.pos, { dir: d, len: L + 1, w: 3, dur: T * 0.5 });
      yield T * 0.5;
      this.hyTo = 0.5;
      this.bowTo = this.backTo = 0;
      this.A.kick('nod', 5);
      this.sfx('leap', this.pos, { pitch: 0.5 });
      const to = this.pos.clone().addScaledVector(d, L);
      this.lunge = { d, hit: false, dmg: 50 };
      yield* this.thrust(to, 0.3, (k) => k);
      this.lunge = null;
      this.jawTo = 0;
      this.A.kick('nod', -7);
      this.A.kick('h', 5);
      this.sfx('jaws', this.pos, { pitch: 0.5 });
      this.boom(this.pos, 2.6, 0.8);

      if (fin) {
        this.tip('colmillo', 'Sus colmillos quedaron clavados: golpea la cabeza');
        this.exposed = 2.7 - this.phase * 0.2;
        this.hyTo = 0.1;
        // forcejea para sacar los colmillos
        const E = 2.7 - this.phase * 0.2;

        for (let e = 0; e < E - 0.1; e += 0.55) {
          yield 0.55;
          this.A.kick('nod', -4);
          this.A.kick('roll', sgn() * 5);
          this.ctx.fx.burst('stone', this.pos, null, 0.6);
        }
      } else {
        yield 0.15;
      }

      this.hyTo = 0.8;
      yield* this.recoil(Math.max(0, this.trail.length - len0), fin ? 0.8 : 0.4);
    }
  }
  /** cruza la sala de lado a lado: el cuerpo es un muro que pasa */
  *cruce() {
    yield* this.prowl(0.8, 11);

    for (let i = 0; i < (this.phase > 2 ? 2 : 1); i++) {
      const off = this.aim(0.4);
      const d = this.dirTo(off);
      const len = 2 * R0 * Math.max(0.35, -(this.pos.x * d.x + this.pos.z * d.z) / R0);
      this.tele('line', this.pos, { dir: d, len, w: 3.4, dur: 1.1 * this.fast });
      this.sfx('charge_boss', this.pos, { pitch: 0.7 });
      this.hyTo = 1.6;
      this.bowTo = 0.8;
      this.backTo = 1.2;
      yield 1.1 * this.fast;
      this.ry = Math.atan2(d.x, d.z);
      this.hyTo = 0.4;
      this.bowTo = this.backTo = 0;
      this.jawTo = 0.5;
      this.lunge = { d, hit: false, dmg: 46 };
      this.wall = true;
      yield* this.thrust(this.pos.clone().addScaledVector(d, len), 0.75, (k) => k);
      this.lunge = null;
      this.jawTo = 0.05;
      this.ang = Math.atan2(this.pos.x, this.pos.z);
      this.spin = sgn();
      yield* this.prowl(1.6, 13);
      this.wall = false;
    }

    yield* this.prowl(0.8, 7);
  }
  *aliento() {
    yield* this.prowl(0.5, 8);
    // aspira hacia atrás con la boca cerrada y suelta el aliento
    this.hyTo = 3.6;
    this.bowTo = 0.7;
    this.backTo = 1.3;
    this.jawTo = 0.1;
    const len0 = this.trail.length;
    yield* this.loom(0.7);
    const a = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const g = sgn();
    const w = 0.95;
    this.tele('cone', this.pos, { r: 26, arc: w * 2, dir: this.dir, dur: 1 * this.fast });
    yield 0.72 * this.fast;
    this.jawTo = 0.95;
    this.backTo = -0.4;
    this.bowTo = 0.25;
    const ry = this.ry;
    const side = wrap(a - g * w - ry);

    // gira hacia el lado por donde empieza a barrer
    for (let t = 0; t < 0.28 * this.fast; t += this.dt) {
      this.ry = ry + side * ease(Math.min(1, t / (0.26 * this.fast)));
      yield;
    }

    this.ry = a - g * w;
    yield* this.beamSweep(() => V(this.pos.x, 2.2, this.pos.z), a - g * w, a + g * w, 2.1, {
      w: 1.5,
      dmg: 24,
      tick: (d) => {
        this.ry = Math.atan2(d.x, d.z);
      },
    });

    if (this.phase > 2) {
      yield 0.25;
      yield* this.beamSweep(() => V(this.pos.x, 2.2, this.pos.z), a + g * w, a - g * w, 1.6, {
        w: 1.5,
        dmg: 24,
        tick: (d) => {
          this.ry = Math.atan2(d.x, d.z);
        },
      });
    }

    this.jawTo = 0.05;
    this.hyTo = 0.8;
    this.bowTo = this.backTo = 0;
    yield* this.recoil(Math.max(0, this.trail.length - len0), 0.8);
    yield 0.2;
  }
  *charcos() {
    this.hyTo = 2.8;
    this.jawTo = 0.6;

    for (let i = 0; i < 5 + this.phase; i++) {
      this.ang += this.spin * 0.05;
      const p = i % 2 ? this.aim(0.5) : this.aim(0).add(V(rnd(-3, 3), 0, rnd(-3, 3)));
      this.sfx('zone_sombra', p, { vol: 0.4 });
      this.drop(p, 1.9, 0.9, 25, (q) => {
        this.ctx.zone('curse', q, { r: 1.8, dur: 4.5, dps: 14, element: 'sombra' });
      });
      yield* this.prowl(0.3, 6);
    }

    this.jawTo = 0.05;
    this.hyTo = 0.8;
    yield 0.4;
  }
  /** soles muertos que buscan la lámpara: hay que apagarlos a golpes o cruzándose */
  *esferas() {
    this.hyTo = 3;
    this.jawTo = 0.7;
    this.say('Que las esferas no toquen la lámpara');
    const n = 3 + this.phase;

    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU);
      const m = plasma(0.6, 0x7a2cff, 0xff6040, 1);
      const id = 'esfera' + (this.orb = (this.orb || 0) + 1);
      const orb = new Prop(this, m, V(Math.sin(a) * 13, 1.1, Math.cos(a) * 13), {
        r: 0.8,
        h: 1.8,
        hp: this.maxHp * 0.0022,
        die: (p) => {
          guide.unpoint(id);
          this.ctx.fx.nova(p.pos.clone().setY(0.05), { element: 'sombra', r: 2, dur: 0.3 });
          this.sfx('soul_out', p.pos);
        },
        tick: (p, dt) => {
          m.userData.tick(dt);
          const l = Math.hypot(p.pos.x, p.pos.z) || 1;
          p.pos.x -= (p.pos.x / l) * dt * 2.1;
          p.pos.z -= (p.pos.z / l) * dt * 2.1;

          if (flat(p.pos, player.pos) < 1.1) {
            this.area({ shape: 'circle', pos: p.pos.clone(), r: 1, dmg: 16, heavy: false });
            p.break();
          } else if (l < 1) {
            guide.unpoint(id);
            this.lampR = Math.max(3, this.lampR - 2);
            this.sfx('shatter', V());
            this.ctx.fx.nova(V(0, 0.05, 0), { element: 'sombra', r: 5, dur: 0.4 });
            p.quit();
          }
        },
      });
      orb.gid = id;
      guide.point(id, () => (orb.dead ? null : orb.pos), {
        kind: 'golpea',
        r: 1,
        h: 2.4,
        label: 'Rómpela',
      });
      this.A.kick('nod', 4);
      yield* this.prowl(0.55, 6);
    }

    this.jawTo = 0.05;
    this.hyTo = 0.8;
  }
  /** la cola cae como un látigo en tres franjas */
  *coletazo() {
    this.hyTo = 1.6;

    for (let i = 0; i < 2 + this.phase; i++) {
      const a = rnd(0, TAU);
      const o = V(Math.sin(a) * 14, 0, Math.cos(a) * 14);
      const p = this.aim(0.35);
      const d = V(p.x - o.x, 0, p.z - o.z).normalize();
      this.tele('line', o, { dir: d, len: 27, w: 2.6, dur: 0.95 * this.fast });
      this.run(
        (function* (g) {
          yield 0.95 * g.fast;
          g.ctx.fx.fissure(o, d, { element: 'tierra', len: 26, dur: 0.9 });
          g.sfx('slam_huge', p, { vol: 0.6 });
          g.ctx.shake(0.35);
          g.area({ shape: 'line', pos: o, dir: d, len: 27, w: 2.6, dmg: 34 });
        })(this),
      );
      yield* this.prowl(0.6 * this.fast, 7);
    }

    yield* this.prowl(1, 6);
  }

  // ---------------- mecánicas
  /** se traga la luz: cuatro brasas la devuelven */
  *gate1() {
    this.ward = true;
    this.wall = false;
    yield* this.home();
    this.hyTo = 3.2;
    this.jawTo = 0.3;
    this.bowTo = 1;
    this.backTo = 1.2;
    yield* this.face(0.7, 6, V());
    this.jawTo = 0.95;
    this.bowTo = this.backTo = 0;
    this.hyTo = 0.9;
    yield* this.thrust(this.pos.clone().multiplyScalar(0.16), 0.5);
    this.jawTo = 0;
    // el bulto de la luz le baja por el cuerpo
    this.gulp = 0;
    this.hyTo = 3;
    this.A.kick('nod', -8);
    this.sfx('jaws', V(), { pitch: 0.4 });
    this.lampOn = false;
    this.lamp.root.visible = false;
    this.ctx.dim(0.34);
    yield* this.recoil(70, 0.9);
    let got = 0;
    const B = [];

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + rnd(-0.5, 0.5);
      const m = plasma(0.3, 0xffb040);
      const p = new Prop(this, m, V(Math.sin(a) * rnd(7, 11), 0.9, Math.cos(a) * rnd(7, 11)), {
        off: true,
        tick: (q, dt) => {
          m.userData.tick(dt);

          if (flat(q.pos, player.pos) < 1.3) {
            got++;
            this.sfx('soul_in', q.pos, { pitch: 0.8 + got * 0.15 });
            this.cleanMarks(2);
            this.ctx.dim(0.34 + got * 0.12);
            guide.unpoint('brasa' + i);
            q.quit();
          }
        },
      });
      B.push(p);
      guide.point('brasa' + i, p.pos, { kind: 'toma', r: 1.2, h: 2.2, label: 'Brasa' });
    }

    const order = 'Recoge las cuatro brasas para devolver la luz';
    yield* this.brief('apofis1', 'Se tragó la luz', order, 'Basta con pasar por encima');
    let t = 0;
    const T = guide.known('apofis1') ? 20 : 27;

    while (t < T && got < 4) {
      const d = this.aim(0.3);
      this.ask(order, `Llevas ${got} de 4`);
      this.enc.set('brasas', {
        label: `Brasas: ${got} de 4`,
        frac: 1 - t / T,
        color: '#ffb040',
        tone: T - t < 6 ? 'peligro' : '',
      });
      const o = this.pos.clone();
      const v = this.dirTo(d);
      this.tele('line', o, { dir: v, len: 26, w: 2.6, dur: 1 });
      const t0 = this.t;
      yield 1;
      this.ctx.fx.fissure(o, v, { element: 'sombra', len: 25, dur: 0.7 });
      this.sfx('swing_heavy', player.pos, { pitch: 0.5 });
      this.area({ shape: 'line', pos: o, dir: v, len: 26, w: 2.6, dmg: 30 });
      yield* this.prowl(0.75, 14);
      t += this.t - t0;
    }

    B.forEach((p, i) => {
      guide.unpoint('brasa' + i);

      if (!p.dead) {
        p.quit();
      }
    });
    this.enc.clear('brasas');
    this.lampOn = true;
    this.lamp.root.visible = true;
    this.ward = false;
    this.fast = 0.92;
    this.ctx.dim(1);

    if (got >= 4) {
      this.lampR = 11;
      this.win('Volvió la luz: ¡golpea su cabeza!');
      yield* this.fallen(6);
    } else {
      this.lampR = 5;
      this.fail(0.6, `Encontraste ${got} de 4 brasas a tiempo`);
      yield 0.6;
    }
  }
  /** vuelve al borde y se coloca al fondo */
  *home() {
    const r = Math.hypot(this.pos.x, this.pos.z);

    if (r < R0 - 1) {
      const d = this.pos.clone().normalize();
      yield* this.thrust(d.multiplyScalar(R0), 0.6);
    }

    this.ang = Math.atan2(this.pos.x, this.pos.z);
    const far = Math.abs(wrap(Math.PI - this.ang));
    this.spin = Math.sign(wrap(Math.PI - this.ang)) || 1;
    yield* this.prowl((far * R0) / 15, 15);
  }
  /** cae sobre la sala, abierto */
  *fallen(T) {
    yield* this.face(0.3, 9, V());
    const n = this.trail.length;
    // se yergue herido, se dobla y cae a plomo
    this.hyTo = 4;
    this.jawTo = 0.9;
    this.A.kick('nod', -6);
    this.sfx('brute_roar', this.pos, { pitch: 0.7, vol: 0.8 });
    yield 0.45;
    this.hyTo = 0.05;
    this.jawTo = 0.35;
    yield* this.thrust(this.pos.clone().multiplyScalar(0.42), 0.45, (k) => k * k);
    this.A.kick('h', 7);
    this.A.kick('nod', 6);
    this.A.kick('roll', sgn() * 4);
    this.boom(this.pos, 3);
    this.exposed = T;
    this.poise = 0;
    this.say('Cayó: golpea su cabeza');
    this.limp = true;
    yield T;
    this.limp = false;
    this.exposed = 0;
    this.hyTo = 1;
    yield* this.recoil(Math.max(0, this.trail.length - n), 0.8);
  }
  *open(T) {
    yield* this.fallen(T);
  }
  /** las lanzas de Set: se arrojan cuando abre la boca */
  *gate2() {
    this.ward = true;
    yield* this.home();
    this.hyTo = 4.2;
    yield* this.thrust(this.pos.clone().multiplyScalar(0.72), 0.5);
    const wait = 'Ponte junto a una lanza y espera a que Apofis abra la boca';
    const now = '¡Ahora! Golpea la lanza';
    let ok = 0;
    let bad = 0;
    let open = false;
    const spots = [
      [-9, 2],
      [9, 2],
      [-5, 9],
      [5, 9],
    ];
    const mk = ([x, z]) => {
      const m = spear(0xff6a4a);
      return new Prop(this, m, V(x, 0, z), {
        r: 0.9,
        h: 3,
        hp: 1e9,
        hit: (h, p) => {
          if (p.fly || h.stagger === 0) {
            return false;
          }

          p.fly = true;
          p.off = true;
          m.userData.ring.visible = false;
          this.sfx('swing_heavy', p.pos, { pitch: 1.2 });
          const a = p.pos.clone();
          const good = open;
          this.run(
            (function* (g) {
              let t = 0;

              while (t < 0.32) {
                t += g.dt;
                const u = Math.min(1, t / 0.32);
                p.pos.lerpVectors(a, g.pos, u);
                p.root.position.y = lerp(0.5, 3, u);
                m.lookAt(g.pos.x, 3.4, g.pos.z);
                m.rotateX(Math.PI / 2);
                yield;
              }

              if (good) {
                ok++;
                g.sfx('crit', g.pos);
                g.sfx('hit_heavy', g.pos, { pitch: 0.6 });
                g.ctx.shake(0.7);
                g.ctx.slowmo(0.3);
                g.model.uniforms.uF.value = 1.4;
                g.A.kick('nod', -9);
                g.A.kick('roll', sgn() * 8);
                g.A.kick('h', 4);
                g.ctx.fx.burst('bloodBig', V(g.pos.x, 3.2, g.pos.z), UP, 1.4);
              } else {
                bad++;
                g.sfx('block', g.pos);
                g.cine.note('Rebotó: tenía la boca cerrada');
              }

              p.quit();
              yield 2.4;
              mk([x, z]);
            })(this),
            'eco',
          );
          return false;
        },
        tick: () => {
          m.userData.ring.material.color.setHex(open ? 0x80ff90 : 0xff6a4a);
        },
      });
    };

    spots.forEach(mk);
    const sign = () =>
      spots.forEach(([x, z], i) => {
        const p = this.props.find((q) => q.pos.x === x && q.pos.z === z && !q.fly);

        if (p) {
          guide.point('lanza' + i, V(x, 0, z), {
            kind: open ? 'golpea' : 'ir',
            r: 1.4,
            h: 4,
            label: open ? '¡Golpea!' : 'Espera aquí',
          });
        } else {
          guide.unpoint('lanza' + i);
        }
      });
    sign();
    yield* this.brief('apofis2', 'Las lanzas de Set', wait, 'Con la boca cerrada, la lanza rebota');
    let t = 0;
    const T = guide.known('apofis2') ? 34 : 42;
    let c = 0;

    while (t < T && ok < 4) {
      t += this.dt;
      c += this.dt;
      const w = c % 3.4;
      open = w > 1.8;
      sign();
      this.ask(open ? now : wait, `Clavadas: ${ok} de 4`, open ? 'bien' : '');
      this.jawTo = open ? 0.95 : 0.05;
      this.hyTo = open ? 3.6 : 4.3;
      this.bowTo = open ? 0.1 : 0.6;
      this.backTo = open ? -0.5 : 0.8;
      this.turnTo(player.pos, 2.2);
      this.enc.set('lanzas', {
        label: `Lanzas clavadas: ${ok} de 4`,
        frac: 1 - t / T,
        color: '#ff8a5a',
        tone: T - t < 8 ? 'peligro' : '',
      });

      this.skyfall({
        every: 2.3,
        r: 1.8,
        dur: 0.95,
        dmg: 27,
        zones: spots.map(([x, z]) => ({ x, z, r: 1.8 })),
      });

      if (open && !this.puff) {
        this.puff = true;
        this.sfx('enemy_wind', this.pos, { pitch: 0.5 });
      } else if (!open) {
        this.puff = false;
      }

      yield;
    }

    for (const p of this.props.slice()) {
      if (p !== this.lamp) {
        p.quit();
      }
    }

    this.enc.clear('lanzas');
    spots.forEach((_, i) => guide.unpoint('lanza' + i));
    this.bowTo = this.backTo = 0;
    this.jawTo = 0.05;
    this.ward = false;
    this.fast = 0.85;
    void bad;

    if (ok >= 4) {
      this.win('Las lanzas lo clavaron: ¡golpea su cabeza!');
      yield* this.fallen(6.5);
    } else {
      this.boom(V(), 9, 1.4);
      this.fail(0.65, `Clavaste ${ok} de 4: golpea la lanza solo con la boca abierta`);
      yield 0.6;
    }
  }
  /** se enrosca y aprieta: el anillo de su cuerpo se cierra sobre ti */
  *gate3() {
    yield* this.home();
    yield* this.brief(
      'apofis3',
      'La hora final',
      'Persigue su cabeza y golpéala hasta romper la barra blanca',
      'El anillo de su cuerpo se cierra: no lo toques',
    );
    guide.point('cabeza', () => this.pos, { kind: 'golpea', r: 2, h: 5 });
    this.wall = true;
    this.coil = { r: 12.5, a: this.ang };
    this.hyTo = 2.2;
    const ok = yield* this.star(this.maxHp * 0.045, 19, 'Rompe su postura', {
      tick: (f) => {
        const c = this.coil;
        c.r = lerp(12, 5.4, f);
        c.a += (this.dt * 4.2) / c.r;
        this.pos.set(Math.sin(c.a) * c.r, 0, Math.cos(c.a) * c.r);
        this.ry = c.a + Math.PI / 2 + 0.75;

        this.skyfall({
          every: 2.5 - f * 0.5,
          r: 1.7,
          dur: 0.85,
          dmg: 26,
          zones: [{ x: this.pos.x, z: this.pos.z, r: 2 }],
        });
      },
    });
    guide.unpoint('cabeza');
    this.coil = null;
    this.wall = false;
    // el rastro se rehace con la forma de la espiral
    const a = Math.atan2(this.pos.x, this.pos.z);
    const r = Math.hypot(this.pos.x, this.pos.z);
    this.trail = Array.from({ length: 240 }, (_, i) => {
      const s = i * 0.2;
      const q = r + Math.min(R0 - r, s * 0.35);
      const w = a - s / Math.max(r, q);
      return V(Math.sin(w) * q, 0, Math.cos(w) * q);
    });

    if (ok) {
      yield* this.fallen(6.5);
    } else {
      this.boom(V(), 9, 1.5);
      this.fail(0.85, 'No rompiste su barra blanca antes de que apretara');
      yield 0.6;
    }

    yield* this.home();
    this.fast = 0.76;
  }
  onRa() {
    this.lampR = 11;

    for (const p of this.props.slice()) {
      if (p !== this.lamp && !p.off) {
        p.break();
      }
    }
  }
  onStop() {
    this.lunge = null;
    this.wall = this.limp = false;
    this.jawTo = 0.05;
    this.bowTo = this.backTo = 0;

    for (const p of this.props) {
      if (p.gid) {
        guide.unpoint(p.gid);
      }
    }
  }
  /** vuelve al borde, se alza y ruge sobre la sala */
  *change(n) {
    this.ctx.clearShots?.();
    this.ctx.slowmo(0.6);
    this.A.kick('nod', -8);
    this.A.kick('roll', sgn() * 7);
    this.jawTo = 0.9;
    this.sfx('boss_phase', this.pos, { pitch: 0.7 });
    yield 0.5;
    yield* this.home();
    this.hyTo = 4.4;
    this.bowTo = 1;
    this.backTo = 1.2;
    this.jawTo = 0.05;
    this.run(
      (function* (g) {
        yield 1.1;
        g.hyTo = 3.2;
        g.bowTo = 0.1;
        g.backTo = -0.8;
        g.jawTo = 1;
        g.roar = 1.2;
        g.sfx('brute_roar', g.pos, { pitch: 0.5, vol: 1.2 });
        g.sfx('thunder', g.pos, { vol: 0.5 });
        g.ctx.shake(0.9);
        g.ctx.fx.nova(g.pos.clone().setY(0.05), { element: 'sombra', r: 10, dur: 0.7 });
      })(this),
      'eco',
    );
    this.run(this.face(2.4, 5, V()));
    yield* this.scene_(2.6, n % 2 ? 1 : -1, { r: 2.9, low: 0.35, look: 1.05, fov: 42 });
    this.jawTo = 0.05;
    this.bowTo = this.backTo = 0;
    this.hyTo = 1;
  }
  hit(h = {}) {
    const r = super.hit(h);

    if (h.stagger !== 0 && !this.dead) {
      const k = h.heavy ? 1 : 0.4;
      this.A.kick('nod', -5 * k);
      this.A.kick('roll', sgn() * 5 * k);
      this.A.kick('jaw', 4 * k);
    }

    return r;
  }

  // ---------------- cuerpo
  pose(n) {
    if (n === 'muerte') {
      this.dying = true;
    } else if (!n) {
      this.hyTo = 0.9;
    }
  }
  animate(dt) {
    this.root.position.set(0, 0, 0);
    this.root.rotation.y = 0;
    this.body.position.set(0, 0, 0);

    if (this.state === 'spawn') {
      // la cabeza asoma detrás del borde, mira y ruge
      const t = this.stateT;
      this.hyTo = t < 0.3 ? -3 : t < 1.7 ? 3.9 : t < 3 ? 2.8 : 1.6;
      this.bowTo = t > 0.6 && t < 1.7 ? 1 : 0;
      this.backTo = t > 0.6 && t < 1.7 ? 1 : t < 3 ? -0.6 : 0;
      this.jawTo = t > 1.7 && t < 3 ? 1 : 0.05;
      this.ry = 0;

      if (!this.said && t > 1.75) {
        this.said = true;
        this.roar = 1.2;
        this.sfx('brute_roar', this.pos, { pitch: 0.5, vol: 1.1 });
        this.ctx.shake(0.8);
      }

      if (t > 3.3 && this.ctx.ai !== false) {
        this.state = 'move';
        this.paintMarks();
      }
    }

    if (this.dead) {
      // se alza una última vez, se retuerce y se desploma
      const t = this.stateT;
      this.hyTo = t < 0.9 ? 4.4 : 0;
      this.jawTo = t < 1 ? 1 : 0.4;
      this.bowTo = t < 0.9 ? 0.9 : 0;

      if (t < 0.9) {
        this.ry += Math.sin(t * 11) * dt * 2.4;
      } else if (!this.fell1 && t > 1.45) {
        this.fell1 = true;
        this.A.kick('h', 5);
        this.A.kick('roll', 5);
        this.boom(this.pos, 4, 1.2);
      }

      this.sunk = (this.sunk || 0) + Math.max(0, t - 2.8) * dt * 0.9;
    }

    const { A } = this;
    this.roar = Math.max(0, (this.roar || 0) - dt);
    const turn = dt > 0 ? clamp(wrap(this.ry - this.lastRy) / dt, -5, 5) : 0;
    this.lastRy = this.ry;
    A.rest({
      h: this.hyTo,
      jaw: this.jawTo,
      bow: this.bowTo,
      back: this.backTo,
      // se ladea al girar, como quien toma una curva
      roll: this.limp || this.dead ? 0.32 : -turn * 0.09,
      shake: this.roar > 0 ? 1 : 0,
    });
    A.update(dt * (this.lunge ? 2.4 : 1));
    const { v } = A;
    const hy = (this.hy = v.h);
    const { seg, B } = this;
    const y0 = 0.62 * S * 0.8;
    const calm = this.limp || this.dead ? 0.15 : 1;
    const sway = Math.sin(this.t * 1.15) * 0.22 * clamp(hy / 3, 0, 1) * calm;
    const cs = Math.cos(this.ry);
    const sn = Math.sin(this.ry);
    // `pos` es donde golpea; la cabeza puede quedar algo más atrás al recogerse
    const head = V(
      this.pos.x - sn * v.back + cs * sway,
      Math.max(0.3, y0 + Math.max(hy, -4)) + Math.sin(this.t * 1.7) * 0.06 * calm,
      this.pos.z - cs * v.back - sn * sway,
    );

    if (hy < -1) {
      head.y = y0 + hy;
    }

    B.head.position.copy(head).divideScalar(S);
    B.head.position.y -= (this.sunk || 0) / S;
    const quake = v.shake * Math.sin(this.t * 41) * 0.05;
    // la cabeza baja la mirada cuanto más alta está
    B.head.rotation.set(
      clamp(hy * 0.16, 0, 0.6) -
        v.jaw * 0.22 +
        v.nod +
        Math.sin(this.t * 1.3) * 0.04 * calm +
        quake,
      this.ry + sway * 0.25 + quake * 1.4,
      v.roll,
      'YXZ',
    );
    // su luz va con la cabeza
    this.lampara.position.set(
      head.x + sn * 3.2 + cs * 1.4,
      head.y + 2.6,
      head.z + cs * 3.2 - sn * 1.4,
    );
    B.jaw.rotation.x = clamp(v.jaw, -0.02, 1.15) * 0.85;

    if (this.gulp >= 0 && (this.gulp += dt * 6) > NS + 3) {
      this.gulp = -1;
    }

    const back = V(-Math.sin(this.ry), 0, -Math.cos(this.ry));
    const P = [];
    // la onda se acumula: si dependiera del tiempo total, al cambiar de marcha saltaría todo el cuerpo
    this.swim = (this.swim || 0) + ((this.fake || 0) - (this.swim || 0)) * (1 - Math.exp(-dt * 5));
    this.ripple = (this.ripple || 0) + dt * (1.2 + this.swim * 0.25);

    for (let i = 0; i < NS + 1; i++) {
      const s = 0.35 * S + i * LS;
      let p;

      if (this.coil) {
        const c = this.coil;
        const w = c.a - s / c.r;
        const q = c.r + (s / 36) * 0.9 * 0;
        p = V(Math.sin(w) * q, 0, Math.cos(w) * q);
      } else {
        // `nose`: lo que la cabeza va por delante del último punto del rastro
        const e = (s - (this.nose || 0)) / 0.2;
        const j = clamp(e, 0, this.trail.length - 1.01);
        const a = e < 0 ? this.pos : this.trail[j | 0];
        const b = e < 0 ? this.trail[0] : this.trail[(j | 0) + 1];
        p = a.clone().lerp(b, e < 0 ? s / Math.max(1e-3, this.nose) : j % 1);
        // ondula de lado, menos cerca de la cabeza
        const am = Math.min(1, s / 7) * 0.34;
        // la dirección se mide en un tramo largo: donde el rastro dobla, la onda gira con él poco a poco
        const n = this.trail.length - 1;
        const u = this.trail[Math.max(0, (j | 0) - 5)];
        const o = this.trail[Math.min(n, (j | 0) + 6)];
        const tx = u.x - o.x;
        const tz = u.z - o.z;
        const l = Math.hypot(tx, tz) || 1;
        // y donde el rastro vuelve sobre sí mismo se calma, para no cambiar de lado de golpe
        const w = Math.sin(s * 0.75 - this.ripple) * am * clamp(l / 1.6 - 0.2, 0, 1);
        p.x += (tz / l) * w;
        p.z -= (tx / l) * w;
      }

      const near = Math.max(0, 1 - s / 8);
      // el cuello sale de la nuca y no de lado
      p.lerp(V(head.x, 0, head.z).addScaledVector(back, s), near * near * near);
      // recogido en S: dos curvas opuestas entre la nuca y el suelo
      const bow = v.bow * Math.sin((s / 9) * TAU) * ease(clamp(near * 1.5, 0, 1)) * 1.5;
      p.x += cs * bow;
      p.z -= sn * bow;
      const arch = v.bow * Math.sin(clamp(s / 7, 0, 1) * Math.PI) * 0.7;
      p.y =
        y0 * lerp(1, 0.35, i / NS) +
        hy * ease(near) +
        arch * clamp(hy / 2, 0, 1) -
        (this.sunk || 0);
      P.push(p);
    }

    this.slither(head, P, dt);
    B.head.position.copy(head).divideScalar(S);
    B.head.position.y -= (this.sunk || 0) / S;

    for (let i = 0; i < NS; i++) {
      const b = seg[i];
      const p = P[i];
      const q = i ? P[i - 1] : head;
      const n = P[i + 1];
      const x = q.x - n.x;
      const y = q.y - n.y;
      const z = q.z - n.z;
      b.position.copy(p).divideScalar(S);
      b.rotation.set(-Math.atan2(y, Math.hypot(x, z)), Math.atan2(x, z), 0, 'YXZ');
      // respira por anillos; al tragar, el bulto baja por el cuerpo
      const g = this.gulp >= 0 ? 0.42 * Math.exp(-(((i - this.gulp) / 1.6) ** 2)) : 0;
      const k = 1 + 0.025 * Math.sin(this.t * 1.8 - i * 0.5) * calm + g;
      b.scale.set(k, k, 1);
    }

    if (this.dead) {
      this.light.intensity = 60;
      this.lampR += dt * 6;
      return;
    }

    // golpe de la cabeza en carrera
    const L = this.lunge;

    if (L && !L.hit && flat(this.pos, player.pos) < 2.2) {
      const r = this.area({ shape: 'circle', pos: this.pos.clone(), r: 2.2, dir: L.d, dmg: L.dmg });
      L.hit = r !== 'miss';
    }

    // roce del cuerpo
    this.rub = Math.max(0, (this.rub || 0) - dt);

    if (this.mode !== 'intro' && this.rub <= 0) {
      for (let i = 3; i < NS - 4; i++) {
        const d = flat(P[i], player.pos);

        if (d < 1.5 && (this.wall || Math.hypot(P[i].x, P[i].z) < R0 + 1)) {
          this.rub = 0.7;
          const v = V(player.pos.x - P[i].x, 0, player.pos.z - P[i].z).normalize();

          if (!this.wall) {
            v.set(-player.pos.x, 0, -player.pos.z).normalize();
          }

          this.area({
            shape: 'circle',
            pos: player.pos.clone().addScaledVector(v, -0.4),
            r: 1,
            dir: v,
            dmg: this.wall ? 34 : 20,
          });
          player.push?.addScaledVector(v, 7);
          break;
        }
      }
    }

    this.shine(dt);
  }
  /** si el cuerpo cambia de golpe de recorrido, llega al nuevo deslizándose en vez de aparecer allí */
  slither(head, P, dt) {
    const all = [head, ...P];
    const last = this.shape;
    const slip = (this.slip ||= all.map(() => V()));
    // lo que se mueve en este cuadro la parte más inquieta del cuello
    const step = last ? Math.max(...all.slice(0, 5).map((p, i) => last.now[i].distanceTo(p))) : 0;
    const now = all.slice(0, 5).map((p) => p.clone());

    if (last && dt > 0) {
      const jump = last.coil !== !!this.coil || step > Math.max(1.2, last.v * 3);

      if (jump) {
        all.forEach((p, i) => slip[i].subVectors(last.p[i], p));
      }

      const k = Math.exp(-dt * 6);
      all.forEach((p, i) => p.add(slip[i].multiplyScalar(k)));
    }

    this.shape = {
      coil: !!this.coil,
      v: step,
      now,
      p: all.map((p) => p.clone()),
    };
  }
  /** la lámpara mengua sola; fuera de su luz se acumula olvido */
  shine(dt) {
    const low = this.lampOn && this.mode === 'combate' && this.lampR < 5;

    if (low && !guide.has('lampara')) {
      guide.point('lampara', V(), { kind: 'golpea', r: 1.5, h: 3.2, label: 'Aviva la luz' });
    } else if (
      guide.has('lampara') &&
      (!this.lampOn || this.mode !== 'combate' || this.lampR > 7)
    ) {
      guide.unpoint('lampara');
    }

    if (this.lampOn && this.mode === 'combate') {
      this.lampR = Math.max(3.2, this.lampR - dt * (0.1 + this.phase * 0.03));
    }

    const r = this.lampOn ? this.lampR : 0.01;
    this.shown = (this.shown ?? r) + (r - (this.shown ?? r)) * (1 - Math.exp(-dt * 4));
    this.halo.scale.set(this.shown, 1, this.shown);
    this.fill.scale.set(this.shown, 1, this.shown);
    this.light.intensity = this.lampOn ? 26 + this.shown * 5 : 0;
    this.light.distance = this.shown * 1.7 + 2;
    const active = this.mode === 'combate' || !this.lampOn;

    if (!active) {
      return;
    }

    if (Math.hypot(player.pos.x, player.pos.z) > r) {
      if ((this.dk = (this.dk || 0) + dt) > (this.lampOn ? 1.5 : 3.2)) {
        this.dk = 0;
        this.addMark(1);
        this.tip('noche', 'Vuelve a la luz. Si mengua, golpea la lámpara para avivarla');
      }
    } else {
      this.dk = 0;

      if ((this.lk = (this.lk || 0) + dt) > 0.9) {
        this.lk = 0;
        this.cleanMarks(1);
      }
    }
  }
}

export const create = (s, t, o) => new Apofis(s, t, o);
