// Vharos a su verdadero tamaño: asoma por el borde de la sala y pelea con las manos, las fauces y la cadena.
// No ve. Golpea donde te oyó por última vez, así que quedarse quieto también es una forma de esquivar.
import * as THREE from 'three';
import { player } from '../../core/state.js';
import { cameraDirector as CAM } from '../../core/camera.js';
import { game } from '../../core/state.js';
import { options } from '../../core/config.js';
import { hitStop, toScreen } from '../../core/feedback.js';
import { BELLS } from '../../world/egypt-rooms.js';
import { createBody } from '../anomaly-body.js';
import { guide } from '../shared/guide.js';
import { borrowLamp } from '../../world/lamps.js';
import { createActor } from './actor.js';
import { loadAnomaly } from '../anomaly-model.js';
import {
  God,
  FAR,
  Prop,
  TAU,
  UP,
  V,
  clamp,
  ease,
  flat,
  lerp,
  pick,
  rnd,
  sgn,
  wrap,
} from './god.js';
import { only } from '../shared/ground.js';
import { cube, disc, dome, plasma, water, portal } from './props.js';

const S = 8.6;
const AMBAR = 0xffa640;
const VIO = 0x9a5cff;
export const F = V(Math.SQRT1_2, 0, Math.SQRT1_2);
export const RT = V(Math.SQRT1_2, 0, -Math.SQRT1_2);
export const RY = Math.PI / 4;
const EDGE = 9;
/** x a la derecha de la pantalla, d hacia la cámara */
export const W = (x, y, d) => V().addScaledVector(RT, x).addScaledVector(F, d).setY(y);
export const lat = (p) => p.x * RT.x + p.z * RT.z;
export const dep = (p) => p.x * F.x + p.z * F.z;
const HOME = W(0, -8.4, -17.5);
/** altura de la cabeza con la barbilla apoyada */
const CHIN = 2.9;
const D = {
  type: 'vharos',
  label: 'Vharos, el Perro de las Mil Ciegas',
  corto: 'Vharos',
  hp: 14000,
  scale: 1,
  element: 'tierra',
  color: VIO,
  radius: 0,
  height: 4,
  armor: 0.8,
  poise: 1700,
  gates: [0.82, 0.62, 0.42, 0.22, 0.05],
  quiet: [5],
  // el juicio rojo va con dos guardianes desde el principio
  many: [1],
  bound: 13,
  openT: 5,
  rest: [0.7, 0.55, 0.4, 0.3],
};

export async function load() {
  D.data = await loadAnomaly('vharos');
}

// posturas en metros del modelo; las manos se colocan aparte, en metros de la sala
const BASE = {
  hy: 0.02,
  hz: -0.02,
  hp: 0.22,
  tp: 0.3,
  np: -0.3,
  jaw: 0.08,
  frx: -0.6,
  flx: 0.6,
  frz: -0.2,
  flz: 0.1,
  gr: 0.6,
  gl: 0.6,
  tw: 0,
  hw: 0,
  nw: 0,
  nr: 0,
  tr: 0,
  hr: 0,
  hx: 0,
  lx: 0,
  ld: 0,
};
// la cadera arranca, el tronco la sigue y la cabeza llega la última; las piedras pesan y rebotan poco
const TUNE = {
  hy: [0.95, 0.72],
  hz: [0.95, 0.72],
  hp: [0.92, 0.72],
  hw: [0.9, 0.72],
  hr: [0.8, 0.6],
  hx: [0.8, 0.7],
  tp: [0.8, 0.64],
  tw: [0.8, 0.62],
  tr: [0.7, 0.55],
  np: [0.72, 0.46],
  nw: [0.75, 0.5],
  nr: [0.62, 0.42],
  jaw: [1.9, 0.42],
  gr: [1.7, 0.6],
  gl: [1.7, 0.6],
  lx: [0.62, 0.8],
  ld: [0.62, 0.8],
};

export class Limb extends Prop {
  constructor(g, name, o) {
    super(g, null, V(FAR, 0, FAR), { off: true, hp: 1e9, ...o });
    this.label = g.label;
    this.type = 'vharos_' + name;
    this.name = name;
    this.k = o.k;
  }
  hit(h) {
    if (!this.off) {
      this.god.hit({ ...h, dmg: (h.dmg || 0) * this.k }, this);
    }

    return { killed: false };
  }
  on(p, r) {
    this.off = false;
    this.radius = r;
    this.pos.copy(p).setY(0);
  }
  out() {
    this.off = true;
    this.pos.set(FAR, 0, FAR);
  }
  parried() {
    this.god.parried();
  }
}

export class Vharos extends God {
  /** `K`: { D, S, facing, hs, seat } para otro coloso con el mismo cuerpo y las mismas manos */
  constructor(scene, _, o, K = {}) {
    super(scene, K.D || D, o);
    this.S = K.S || S;
    this.facing = K.facing ?? RY;
    // lado de la pantalla en el que queda la mano derecha: -1 si nos da la cara
    this.hs = K.hs ?? -1;
    this.seat = K.seat || HOME;
    this.titan = true;
    this.off = true;
    this.free = true;
    this.fixed = true;
    this.pos.set(FAR, 0, FAR);
    this.body.remove(this.model.root);
    this.cu = createBody(this.model, this.S, {
      arm: K.arm || 1,
      // más allá del borde no hay suelo
      floor: (p) => (dep(p) < -EDGE ? -9 : 0),
    });
    this.body.add(this.cu.group);
    this.at = this.seat.clone().setY(this.seat.y - 26);
    this.lean = { x: 0, d: 0 };
    this.A = createActor(BASE, TUNE);
    this.T = { ...BASE };
    this.rate = 5;
    this.roar = 0;
    this.gaze = { w: 0, r: 0, t: 0 };
    this.ear = { p: V(2, 0, 2), k: 0, bell: null };
    this.noise = 0;
    this.maxMarks = 8;
    this.markName = 'Peso del corazón';
    this.markColor = '#ffb050';
    this.bells = [];
    this.look = { d: 62, el: 0.42, w: 0.76, y: 8.2, k: 1.9 };
    this.R = 40;
    this.arena = water(40, 0xb27a34);
    this.arena.position.set(0, 0.08, 0);
    this.arena.userData.u.uA.value = 0.97;
    scene.add(this.arena);
    this.extra.push(this.arena);
    this.lamp = borrowLamp(VIO, 210, 32, 1.7);
    this.extra.push(this.lamp);
    // luz propia para que su piedra se lea contra la noche
    this.rim = borrowLamp(0xffb878, 2600, 60, 1.7);
    this.rim.position.copy(W(15, 26, 4));
    this.extra.push(this.rim);
    this.sky();
    this.phase0 = o?.phase || 0;
  }
  sky() {
    const { rift } = game.titan;
    rift.g.visible = true;
    rift.u.uOpen.value = 1.3;
    rift.u.uK.value = 0.7;
    rift.u.uA.value.setRGB(0.58, 0.31, 0.11);
    rift.u.uB.value.setRGB(0.55, 0.3, 1.5);
    CAM.fogT = 1;
  }
  setup() {
    this.hand = {
      R: new Limb(this, 'manoR', { r: 2.6, h: 2.4, k: 1 }),
      L: new Limb(this, 'manoL', { r: 2.6, h: 2.4, k: 1 }),
    };
    this.face_ = new Limb(this, 'rostro', { r: 3, h: 3, k: 1.15 });
    this.pt = { R: W(-7.4, 0, -6.4), L: W(7.4, 0, -6.4) };
    this.to = { R: this.pt.R.clone(), L: this.pt.L.clone() };
    this.mv = {
      R: { m: 'libre', r: 4, v: V(), rest: true, wait: 2 },
      L: { m: 'libre', r: 4, v: V(), rest: true, wait: 3.4 },
    };

    for (const [x, z] of BELLS) {
      this.bells.push({ x, z, cd: 0, swing: 0 });
    }

    if (this.phase0 > 0) {
      this.gate = this.phase0;
      this.phase = Math.min(4, this.phase0 + 1);
      this.hp = this.maxHp * (this.D.gates[this.phase0 - 1] ?? 1);
    }
  }

  // ---------------- manos y cuerpo
  /** mueve una mano (en metros de la sala) */
  move(s, p, r = 5, g) {
    this.to[s].copy(p);
    const M = this.mv[s];
    M.m = 'libre';
    M.r = r;
    M.rest = false;

    if (g !== undefined) {
      this.T[s === 'R' ? 'gr' : 'gl'] = g;
    }
  }
  /** golpe: recorre un arco por encima y llega lanzada justo a los `T` segundos */
  strike(s, p, T = 0.2, g) {
    this.move(s, p, 30, g);
    const M = this.mv[s];
    Object.assign(M, { m: 'golpe', t: 0, T, a: this.pt[s].clone() });
  }
  /** la mano sigue un punto que se mueve */
  follow(s, p, g) {
    this.move(s, p, 30, g);
    this.mv[s].m = 'sigue';
  }
  /** levanta la mano y la vuelve a apoyar en otro sitio */
  plant(s, p, T = 0.55) {
    this.to[s].copy(p);
    const M = this.mv[s];
    Object.assign(M, { m: 'paso', t: 0, T, a: this.pt[s].clone(), rest: true });
  }
  set(o, r = 5) {
    Object.assign(this.T, BASE, { gr: this.T.gr, gl: this.T.gl }, o);
    this.rate = r;
  }
  rest(s) {
    this.move(s, W((s === 'R' ? 7.4 : -7.4) * this.hs, 0, -6.4), 5, 0.6);
    this.mv[s].rest = true;
    this.mv[s].wait = rnd(1.6, 3.4);
  }
  /** el peso del golpe sube por el brazo: hunde el tronco y sacude la cabeza */
  impact(k = 1, s = null) {
    const { A } = this;
    A.kick('hy', -0.5 * k);
    A.kick('tp', 0.7 * k);
    A.kick('np', -1.6 * k);
    A.kick('jaw', 1.2 * k);

    if (s) {
      A.kick('tr', (s === 'R' ? 1 : -1) * 0.8 * k);
      A.kick('nr', (s === 'R' ? -1 : 1) * 1.1 * k);
    }
  }
  home(r = 3) {
    this.set({}, r);
    this.lean = { x: 0, d: 0 };
    this.rest('R');
    this.rest('L');
  }
  /** la mano que tiene más cerca ese punto */
  side(p) {
    const x = lat(p) * -this.hs;
    return x < -0.5 ? 'R' : x > 0.5 ? 'L' : pick(['R', 'L']);
  }
  view(d, el, w, y, k = 1.9) {
    this.look = { d, el, w, y, k };
  }
  heard(lead = 0) {
    const p = this.ear.p.clone();

    if (this.ear.k > 0.3) {
      p.addScaledVector(player.vel, lead);
    }

    return this.inside(p);
  }
  inside(p, m = 1.4) {
    const b = 13 - m;
    p.x = clamp(p.x, -b, b);
    p.z = clamp(p.z, -b, b);
    const q = -dep(p) - (EDGE - m);

    if (q > 0) {
      p.addScaledVector(F, q);
    }

    return p.setY(0);
  }
  aim(lead = 0.2) {
    return this.inside(
      V(player.pos.x + player.vel.x * lead, 0, player.pos.z + player.vel.z * lead),
    );
  }
  blow(p, r = 3.6, k = 1) {
    const { fx } = this.ctx;
    fx.burst('stone', V(p.x, 0.1, p.z), null, 2.2 * k);
    fx.burst('dust', V(p.x, 0.1, p.z), null, 2.6 * k);
    fx.decal('crack', V(p.x, 0, p.z), r * 1.5);
    fx.nova(V(p.x, 0.05, p.z), { element: 'tierra', r: r * 1.25, dur: 0.42 });
    this.sfx('slam_huge', p, { pitch: 0.75 });
    this.ctx.shake(0.8 * k);
  }
  /** la mano queda clavada: se puede golpear */
  *window(s, p, T) {
    const l = this.hand[s];
    l.on(p, 2.7);
    this.tip('mano', 'Su mano quedó clavada: ¡golpéala!');
    guide.point('mano', p.clone(), { kind: 'golpea', r: 2.5, h: 3.6, label: 'Golpea la mano' });
    // tira de ella, pero no sale
    let k = 0.7;

    for (let t = 0; t < T; t += this.dt) {
      if ((k -= this.dt) < 0) {
        k = rnd(0.5, 0.8);
        this.A.kick('tp', -0.5);
        this.A.kick('hy', 0.35);
        this.A.kick('nr', sgn() * 0.8);
        this.ctx.fx.burst('dust', p, null, 0.7);
      }

      yield;
    }

    guide.unpoint('mano');
    l.out();
  }

  // ---------------- oído y campanas
  listen(dt) {
    const v = Math.hypot(player.vel.x, player.vel.z);
    const A = player.act;

    if (A && A !== this.la) {
      this.la = A;
      this.noise = Math.min(1, this.noise + (/dash/.test(A.name || '') ? 0.4 : 0.28));
    }

    const k = v > 0.6 ? v / 6.5 : 0;
    this.noise = clamp(this.noise + dt * (k ? k * 0.75 - 0.14 : -0.85), 0, 1);

    if (this.noise > 0.24 && !this.ear.bell) {
      this.ear.p.copy(player.pos).setY(0);
      this.ear.k = Math.max(this.ear.k, this.noise);
    }

    this.ear.k = Math.max(0, this.ear.k - dt * 0.25);

    for (const b of this.bells) {
      b.cd = Math.max(0, b.cd - dt);
      b.swing = Math.max(0, b.swing - dt * 0.5);
    }
  }
  bellNear(p) {
    return this.mode !== 'combate' || this.ear.bell
      ? null
      : this.bells.find((b) => !b.cd && Math.hypot(b.x - p.x, b.z - p.z) < 2.4);
  }
  ring(b) {
    b.cd = 26;
    b.swing = 1;
    const p = V(b.x, 0, b.z);
    this.sfx('shield_bounce', p, { pitch: 0.36, vol: 1.4 });
    this.ctx.fx.ring(p.clone().setY(0.08), { color: AMBAR, r0: 0.5, r1: 12, dur: 1.2 });
    this.ear.p.copy(p);
    this.ear.k = 1;
    this.ear.bell = b;
    this.say('Oyó la campana: apártate de ella');
  }

  // ---------------- cerebro
  menu() {
    if (this.ear.bell) {
      return { campana: 1 };
    }

    const p = this.phase;
    return {
      palma: 3,
      mordida: 2.4,
      rastrillo: 2,
      bola: 2.2,
      cepos: p > 1 ? 1.6 : 0.8,
      aullido: p > 1 ? 1.8 : 0.8,
      martillos: p > 2 ? 2 : 1,
      cadena: p > 1 ? 1.8 : 0.6,
      aplauso: 1.9,
      contra: this.n > 2 ? 2 : 0,
    };
  }

  // ---------------- ataques
  *palma(o = {}) {
    const n = o.n || (this.phase > 2 ? 3 : 2);

    for (let i = 0; i < n; i++) {
      const fin = i === n - 1;
      const C = this.heard(0.25);
      const s = this.side(C);
      const T = (fin ? 1.15 : 0.95) * this.fast;
      this.view(62, 0.42, 0.72, 7.6);
      this.reach(C);
      this.set(
        {
          tw: s === 'R' ? -0.42 : 0.42,
          tr: s === 'R' ? -0.14 : 0.14,
          hp: 0.12,
          tp: 0.12,
          np: -0.36,
          nw: s === 'R' ? 0.4 : -0.4,
          jaw: 0.35,
        },
        6,
      );
      this.move(s, C.clone().addScaledVector(F, -3.5).setY(13), 7, -0.8);
      this.sfx('charge_boss', C, { pitch: 0.7, vol: 0.6 });
      this.tele('circle', C, { r: 3.7, dur: T, soft: !fin });
      yield T - 0.24;
      this.set(
        { tw: s === 'R' ? 0.35 : -0.35, tr: s === 'R' ? 0.12 : -0.12, hp: 0.5, tp: 0.54, np: -0.5 },
        15,
      );
      this.strike(s, C, 0.24, 0.2);
      yield 0.24;
      this.impact(fin ? 1.2 : 0.8, s);
      // de la serie solo castiga la última palma
      this.area({ shape: 'circle', pos: C, r: 3.7, ...only(fin, 50) });
      this.blow(C);

      if (this.phase > 2) {
        this.wave(C, {
          r0: 3,
          r1: 10,
          speed: 8,
          dmg: 22,
          fuerte: false,
          gaps: [
            [rnd(0, TAU), 0.5],
            [rnd(0, TAU), 0.5],
          ],
        });
      }

      if (fin) {
        this.view(50, 0.48, 0.55, 5.6, 1.6);
        yield* this.window(s, C, 2.5);
      } else {
        yield 0.22;
      }

      this.rest(s);
    }

    this.home();
  }
  /** inclina el tronco hacia donde va a golpear */
  reach(p) {
    this.lean = {
      x: clamp(lat(p) * 0.5, -5, 5),
      d: clamp(dep(p) + 4.5, 0, 9),
    };
  }
  /** las fauces bajan sobre la sala */
  *mordida() {
    const C = this.heard(0.2);
    const d = clamp(dep(C), -7, 3);
    const p = this.inside(W(clamp(lat(C), -7, 7), 0, d));
    const T = 1.25 * this.fast;
    this.view(60, 0.44, 0.7, 7);
    this.lean = { x: lat(p), d: -1 };
    this.set({ hp: 0, tp: -0.05, np: -0.5, jaw: 0.85, hy: 0.12 }, 5);
    this.sfx('brute_roar', p, { pitch: 0.5, vol: 0.8 });
    this.tele('circle', p, { r: 4.4, dur: T });
    // las dos manos se afirman antes de dejar caer todo el peso
    this.move('R', this.inside(W(lat(p) - 7.5, 0, d - 2)), 6, 0.6);
    this.move('L', this.inside(W(lat(p) + 7.5, 0, d - 2)), 6, 0.6);
    this.roar = 0.7;
    yield T - 0.22;
    this.lean = { x: lat(p), d: d + 10.4 };
    this.leanK = 15;
    this.set({ hy: -0.5, hp: 0.75, tp: 0.85, np: -0.75, jaw: 0.75 }, 15);
    yield 0.22;
    this.T.jaw = 0;
    this.impact(1.6);
    this.area({ shape: 'circle', pos: p, r: 4.4, dmg: 56 });
    this.blow(p, 4.2, 1.1);
    this.sfx('jaws', p, { pitch: 0.4 });
    this.leanK = 0;
    this.view(48, 0.5, 0.52, 4.6, 1.6);
    this.face_.on(p, 3.2);
    this.exposed = 2.9;
    this.tip('fauces', 'Mordió la piedra: su cabeza es el mejor blanco');
    guide.point('cara', p.clone(), { kind: 'golpea', r: 3, h: 5, label: 'Golpea la cabeza' });

    for (let i = 0; i < 4; i++) {
      yield 0.72;
      this.A.kick('np', sgn() * 1.4);
      this.A.kick('nr', sgn() * 1.6);
      this.ctx.fx.burst('stone', p, null, 0.8);
    }

    guide.unpoint('cara');
    this.face_.out();
    this.home();
    yield 0.4;
  }
  /** las dos manos barren desde los lados; queda libre el centro, o los bordes */
  *rastrillo() {
    const dentro = Math.random() < 0.5;
    const D0 = clamp(dep(this.heard()), -4, 5);
    this.view(64, 0.45, 0.68, 6.6);
    this.lean = { x: 0, d: D0 + 5 };
    const w = 6.6;
    const a = dentro ? 1.6 : 13;
    const b = dentro ? 13 : 1.6;

    for (const [s, g] of [
      ['R', -1],
      ['L', 1],
    ]) {
      this.move(s, W(g * (a + (dentro ? 0 : 1.6)), 3.4, D0), 6, -0.5);
      this.tele('line', W(g * a, 0.03, D0), {
        dir: RT.clone().multiplyScalar(g * (dentro ? 1 : -1)),
        len: 11.4,
        w,
        dur: 1.2 * this.fast,
      });
    }

    this.set({ hp: 0.4, tp: 0.45, np: -0.5 }, 5);
    yield 1.2 * this.fast;
    this.sfx('whirl', player.pos, { pitch: 0.5 });
    let t = 0;
    let hit = false;
    let k = 0;

    while (t < 0.62) {
      t += this.dt;
      const u = ease(Math.min(1, t / 0.62));
      const x = lerp(a, b, u);
      const L = lat(player.pos);

      for (const [s, g] of [
        ['R', -1],
        ['L', 1],
      ]) {
        this.follow(s, W(g * x, 0.7, D0), 0);

        if (!hit && Math.abs(L - g * x) < 1.9 && Math.abs(dep(player.pos) - D0) < w / 2 + 0.3) {
          hit =
            this.area({ shape: 'circle', pos: W(g * x, 0, dep(player.pos)), r: 2.4, dmg: 42 }) !==
            'miss';
        }

        if (k <= 0) {
          this.ctx.fx.burst('dust', W(g * x, 0.1, D0 + rnd(-3, 3)), null, 1.4);
          this.ctx.fx.burst('sparks', W(g * x, 0.2, D0 + rnd(-3, 3)), null, 0.8);
        }
      }

      k = k <= 0 ? 0.05 : k - this.dt;
      this.ctx.shake(0.04);
      yield;
    }

    const s = this.side(player.pos);
    const g = s === 'R' ? -1 : 1;
    const C = this.inside(W(g * Math.min(b, 9.5), 0, D0), 2.6);
    this.strike(s, C, 0.24, 0.5);
    yield 0.24;
    this.impact(0.7, s);
    this.view(50, 0.5, 0.52, 5.4, 1.6);
    yield* this.window(s, C, 2.3);
    this.home();
  }
  /** la bola de la cadena cae tres veces donde te oyó */
  *bola() {
    const n = 2 + Math.min(2, this.phase - 1);
    this.view(62, 0.42, 0.72, 7.4);
    let C;

    for (let i = 0; i < n; i++) {
      C = this.heard(0.35);
      this.reach(C);
      const fin = i === n - 1;
      const T = (i ? 0.85 : 1.2) * this.fast;
      this.set({ tw: -0.5, hp: 0.1, tp: 0.1, np: -0.2, nw: 0.4 }, 6);
      const up = C.clone().addScaledVector(F, -5).setY(15);
      this.move('R', up, 8, 0.9);
      this.tele('circle', C, { r: 3.2, dur: T, soft: !fin });
      this.sfx('chain', C, { pitch: 0.6 });
      // la voltea por encima, cada vez más deprisa
      let a = this.swing || 0;

      for (let t = 0; t < T - 0.26; t += this.dt) {
        const u = t / (T - 0.26);
        a += this.dt * lerp(4, 13, u);
        const r = 5.2 * ease(clamp(t / 0.4, 0, 1));
        this.cu.ball(
          this.pt.R.clone().add(V(Math.sin(a) * r, 1.2 - 3 * (1 - r / 5.2), Math.cos(a) * r)),
          0,
        );
        this.T.hx = Math.sin(a) * 0.03;
        yield;
      }

      this.swing = a;
      this.cu.ball(C.clone().setY(1.2), 0.24);
      this.strike('R', C.clone().addScaledVector(F, -4).setY(5), 0.24, 0.9);
      this.set({ tw: 0.45, hp: 0.5, tp: 0.5, np: -0.6 }, 14);
      yield 0.24;
      this.impact(fin ? 1 : 0.6, 'R');
      this.area({ shape: 'circle', pos: C, r: 3.2, ...only(fin, 52) });
      this.blow(C, 3.2);
      this.ctx.zone('burn', C, { r: 1.6, dur: 3.4, dps: 14, element: 'tierra' });
      yield 0.22;
    }

    // la bola queda hundida
    this.hand.R.on(C, 2.2);
    this.tip('bola', 'La bola quedó hundida: ¡golpéala!');
    guide.point('mano', C.clone(), { kind: 'golpea', r: 2.2, h: 3.2, label: 'Golpea la bola' });

    for (let i = 0; i < 3; i++) {
      this.move(
        'R',
        C.clone()
          .addScaledVector(F, -5)
          .setY(4 + i),
        5,
        0.9,
      );
      this.A.kick('tp', -0.6);
      this.A.kick('tw', -0.5);
      this.sfx('chain', C, { pitch: 0.8, vol: 0.6 });
      // tira con todo el cuerpo, la cadena aguanta y él cede
      this.set({ tw: -0.15 - i * 0.1, hp: 0.08, tp: 0.02, np: -0.15, hy: 0.14, jaw: 0.5 }, 7);
      yield 0.36;
      this.set({ tw: 0.32, hp: 0.4, tp: 0.4, np: -0.5, hy: -0.12, jaw: 0.15 }, 4.5);
      yield 0.37;
    }

    guide.unpoint('mano');
    this.hand.R.out();
    this.cu.ball(null);
    this.home();
  }
  /** la cadena barre a ras de suelo: se cruza esquivando o por donde aún no pasa */
  *cadena() {
    this.view(66, 0.46, 0.66, 6.4);
    const g = sgn();
    this.lean = { x: 0, d: 3 };
    this.set({ tw: -0.7 * g, hp: 0.3, tp: 0.4, np: -0.4 }, 6);
    this.move('R', W(-9 * g, 3, -7), 6, 0.9);
    const O = W(0, 0, -EDGE);
    const n = this.phase > 2 ? 3 : 2;
    const at = (a) => V(Math.sin(RY + a), 0, Math.cos(RY + a));

    for (let k = 0; k < n; k++) {
      const q = k % 2 ? -g : g;
      const a0 = -1.35 * q;
      const T = 1.05 * this.fast;
      this.tele('cone', O, { dir: F, r: 24, arc: 2.75, dur: k ? T * 0.6 : T });
      this.say(q > 0 === g > 0 ? 'La cadena viene barriendo' : 'Vuelve del otro lado');
      yield k ? T * 0.6 : T;
      this.sfx('whirl', player.pos, { pitch: 0.5 });
      this.sfx('chain', player.pos, { pitch: 0.7 });
      let t = 0;
      let hit = false;
      let z = 0;
      const D1 = 0.85;

      while (t < D1) {
        t += this.dt;
        const a = lerp(a0, -a0, t / D1);
        const d = at(a);
        const tip = O.clone().addScaledVector(d, 17);
        this.cu.ball(tip.setY(0.9), 0);
        this.follow('R', O.clone().addScaledVector(d, 3).setY(2.6), 0.9);
        this.T.tw = clamp(-a * 0.55, -0.8, 0.8);
        this.T.nw = clamp(a * 0.4, -0.5, 0.5);
        this.rate = 11;
        const x = player.pos.x - O.x;
        const y = player.pos.z - O.z;
        const pa = wrap(Math.atan2(x, y) - RY);

        if (!hit && Math.abs(wrap(pa - a)) < 0.13) {
          hit =
            this.area({
              shape: 'circle',
              pos: player.pos.clone().addScaledVector(V(d.z, 0, -d.x), -q * 0.4),
              r: 1,
              dmg: 44,
            }) !== 'miss';
        }

        if ((z -= this.dt) < 0) {
          z = 0.035;

          for (const r of [4, 8, 12, 16]) {
            this.ctx.fx.burst('sparks', O.clone().addScaledVector(d, r).setY(0.15), null, 0.8);
          }

          this.ctx.fx.burst('dust', O.clone().addScaledVector(d, rnd(4, 17)), null, 1.2);
        }

        this.ctx.shake(0.04);
        yield;
      }
    }

    this.cu.ball(null);
    this.home();
    yield 0.7;
  }
  *cepos() {
    this.view(62, 0.44, 0.7, 7);
    this.set({ hp: 0.05, tp: 0, np: -0.75, jaw: 0.7 }, 5);
    this.move('R', W(-9, 9, -7), 4, -0.7);
    this.move('L', W(9, 9, -7), 4, -0.7);
    this.sfx('brute_roar', player.pos, { pitch: 0.45 });
    this.roar = 2.6;
    this.ctx.shake(0.4);

    for (let i = 0; i < 9 + this.phase * 2; i++) {
      const p = i % 3 ? this.inside(this.aim().add(V(rnd(-5, 5), 0, rnd(-5, 5)))) : this.aim(0.3);
      this.drop(p, 1.6, 0.95, 28, (q) => {
        this.ctx.fx.jaws?.(q, V(0, 0, 1), { element: 'sombra', r: 1.5 });
        this.sfx('jaws', q, { vol: 0.6 });
      });
      yield 0.2 * this.fast;
    }

    this.home();
    yield 0.9;
  }
  *aullido() {
    this.view(66, 0.43, 0.76, 8);
    // toma aire hundiéndose y lo suelta echando la cabeza atrás
    this.set({ hp: 0.42, tp: 0.5, np: 0.25, jaw: 0.02, hy: -0.12 }, 6);
    this.move('R', W(-8.4, 0, -7), 6, 0.6);
    this.move('L', W(8.4, 0, -7), 6, 0.6);
    this.sfx('charge_boss', player.pos, { pitch: 0.5, vol: 0.7 });
    yield 0.62 * this.fast;
    this.set({ hp: -0.12, tp: -0.22, np: -0.9, jaw: 1, hy: 0.12 }, 12);
    yield 0.18 * this.fast;
    this.roar = 1.7 + this.phase * 0.85;
    this.sfx('brute_roar', W(0, 0, -8), { pitch: 0.4, vol: 1.3 });
    const C = W(0, 0, -EDGE);

    for (let i = 0; i < 2 + this.phase; i++) {
      const a = RY + rnd(-0.75, 0.75);
      this.wave(C, {
        r0: 2,
        r1: 25,
        speed: 11,
        w: 1,
        dmg: 34,
        fuerte: i === 1 + this.phase,
        gaps: [
          [a, 0.2],
          [a + (a > RY ? -0.75 : 0.75), 0.16],
        ],
      });
      this.ctx.shake(0.4);
      yield 0.85 * this.fast;
    }

    this.home();
    yield 1;
  }
  /** nudillos alternos que abren grietas hacia la cámara */
  *martillos() {
    this.view(62, 0.44, 0.7, 7);
    const n = 3 + this.phase;

    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 'L' : 'R';
      const x = clamp(lat(this.heard(0.3)), -9.5, 9.5);
      const C = W(x, 0, -EDGE + 2.6);
      const T = 0.78 * this.fast;
      this.lean = { x: x * 0.45, d: 1 };
      this.set(
        { tw: s === 'R' ? -0.36 : 0.36, tr: s === 'R' ? -0.12 : 0.12, hp: 0.14, tp: 0.16 },
        9,
      );
      this.move(s, W(x, 11, -EDGE - 1), 9, 0.9);
      this.tele('line', C, { dir: F, len: 22, w: 2.8, dur: T, soft: i < n - 1 });
      yield T - 0.18;
      this.strike(s, C, 0.18, 0.9);
      this.set(
        { tw: s === 'R' ? 0.32 : -0.32, tr: s === 'R' ? 0.1 : -0.1, hp: 0.44, tp: 0.48 },
        16,
      );
      yield 0.18;
      this.impact(0.8, s);
      this.blow(C, 2.6, 0.7);
      this.ctx.fx.fissure(C, F, { element: 'tierra', len: 20, dur: 0.9 });
      this.area({ shape: 'line', pos: C, dir: F, len: 22, w: 2.8, ...only(i === n - 1, 44) });

      if (i === n - 1) {
        this.view(50, 0.5, 0.54, 5.6, 1.6);
        yield* this.window(s, C, 2.4);
      } else {
        yield 0.1;
      }
    }

    this.home();
  }
  /** da una palmada donde te oyó: se sale hacia la cámara o hacia él, nunca de lado */
  *aplauso() {
    const C = this.heard(0.2);
    const T = 1.15 * this.fast;
    const x = lat(C);
    const z = dep(C);
    this.view(62, 0.45, 0.68, 6.6);
    this.reach(C);
    this.set({ hp: 0.2, tp: 0.2, np: -0.4, jaw: 0.4 }, 6);
    this.move('R', W(x - 11, 5, z - 1), 7, -0.7);
    this.move('L', W(x + 11, 5, z - 1), 7, -0.7);
    this.tele('line', W(x - 9.5, 0.03, z), { dir: RT, len: 19, w: 4.8, dur: T });
    this.sfx('charge_boss', C, { pitch: 0.6, vol: 0.6 });
    this.tip('aplauso', 'Va a dar una palmada: aléjate hacia arriba o hacia abajo');
    yield T - 0.24;
    this.set({ hp: 0.5, tp: 0.55, np: -0.55 }, 16);
    this.strike('R', W(x - 1.5, 1.2, z), 0.24, 0);
    this.strike('L', W(x + 1.5, 1.2, z), 0.24, 0);
    yield 0.24;
    this.impact(1.2);
    this.area({ shape: 'line', pos: W(x - 9.5, 0, z), dir: RT, len: 19, w: 4.8, dmg: 48 });
    this.blow(C, 3.4);
    this.sfx('thunder', C, { pitch: 0.7, vol: 0.7 });

    if (this.phase > 1) {
      this.wave(C, {
        r0: 2,
        r1: 11,
        speed: 8,
        dmg: 22,
        fuerte: false,
        gaps: [
          [RY, 0.45],
          [RY + Math.PI, 0.45],
        ],
      });
    }

    this.view(50, 0.5, 0.52, 5.4, 1.6);
    this.hand.L.on(W(x + 1.8, 0, z), 2.2);
    yield* this.window('R', W(x - 1.2, 0, z), 2.2);
    this.hand.L.out();
    this.home();
  }
  /** arrastra una mano encendida: si la golpeas a tiempo, se la quiebras; si no, arrasa su franja */
  *contra() {
    const x = clamp(lat(player.pos), -8, 8);
    const s = this.side(player.pos);
    const g = s === 'R' ? -1 : 1;
    const C = this.inside(W(x, 0, clamp(dep(player.pos) - 4.6, -6.5, 4)), 2);
    this.view(56, 0.46, 0.62, 6);
    this.lean = { x: x * 0.4, d: clamp(dep(C) + 5, 0, 8) };
    this.set({ tw: g * 0.3, tr: g * 0.1, hp: 0.3, tp: 0.34, np: -0.5, nr: g * 0.25, jaw: 0.3 }, 6);
    this.move(s, C.clone().setY(5), 8, 0.9);
    yield 0.5;
    this.strike(s, C, 0.2, 0.95);
    yield 0.2;
    this.impact(0.5, s);
    this.ctx.fx.burst('dust', C, null, 1.4);
    const T = (guide.known('contra') ? 1.55 : 2.1) * this.fast;
    this.ctx.fx.nova(C.clone().setY(0.05), { element: 'hielo', r: 4.5, dur: 0.5 });
    this.sfx('ward_on', C, { pitch: 0.8 });
    this.sfx('charge_boss', C, { pitch: 1.4, vol: 0.8 });
    guide.point('contra', C.clone(), { kind: 'toma', r: 2.6, h: 3.6, label: '¡Golpéala ya!' });
    this.tip('contra', 'Mano azul: golpéala antes de que ataque para romperle la guardia');
    this.tele('line', C, { dir: F, len: 22, w: 5.4, dur: T + 0.2 });
    this.hand[s].on(C, 2.8);
    this.counter = 'espera';
    let k = 0;

    for (let t = 0; t < T && this.counter === 'espera'; t += this.dt) {
      if ((k -= this.dt) < 0) {
        k = 0.12;
        this.ctx.fx.burst('ice', C.clone().add(V(rnd(-2, 2), 0.4, rnd(-2, 2))), UP, 0.7);
        this.A.kick('tr', sgn() * 0.12);
      }

      yield;
    }

    guide.unpoint('contra');
    this.hand[s].out();

    if (this.counter === 'rota') {
      this.counter = null;
      guide.learn('contra', 2);
      this.stopSoft();
      hitStop(0.14);
      this.ctx.slowmo(0.6);
      this.ctx.shake(0.9);
      this.sfx('guard_break', C);
      this.sfx('shatter', C, { pitch: 0.6 });
      this.ctx.fx.nova(C.clone().setY(0.05), { element: 'hielo', r: 8, dur: 0.6 });
      this.move(s, C.clone().addScaledVector(F, -7).setY(13), 14, -1);
      this.set(
        { tw: -g * 0.5, tr: -g * 0.2, hp: -0.12, tp: -0.2, np: 0.2, nr: -g * 0.4, jaw: 1 },
        13,
      );
      this.roar = 0.9;
      this.sfx('brute_roar', C, { pitch: 0.55 });
      yield 0.8;
      yield* this.open(4.6, '¡Bien! Le rompiste la guardia: golpea su cabeza');
      return;
    }

    this.counter = null;
    guide.learn('contra', 1);
    this.move(s, C.clone().addScaledVector(F, -2.5).setY(0.8), 14, 0.9);
    yield 0.16;
    this.strike(s, W(x, 0.6, 11), 0.3, 0.9);
    this.set({ tw: -g * 0.35, hp: 0.62, tp: 0.6, np: -0.7 }, 14);
    this.lean = { x: x * 0.5, d: 9 };
    this.leanK = 11;
    this.sfx('whirl', C, { pitch: 0.45 });
    yield 0.1;
    this.ctx.fx.fissure(C, F, { element: 'tierra', len: 20, dur: 0.9 });
    this.area({ shape: 'line', pos: C, dir: F, len: 22, w: 5.4, dmg: 52 });
    this.ctx.shake(0.7);
    yield 0.5;
    this.leanK = 0;
    this.home();
    yield 0.5;
  }
  /** acude a la campana: la rompe de un puñetazo y se queda sin mano un rato */
  *campana() {
    const b = this.ear.bell;
    const p = this.inside(V(b.x, 0, b.z));
    const s = this.side(p);
    this.view(60, 0.44, 0.66, 6.6);
    this.reach(p);
    this.move(s, p.clone().setY(13), 7, 0.9);
    this.tele('circle', p, { r: 4, dur: 1.1 });
    this.set({ tw: s === 'R' ? -0.45 : 0.45, hp: 0.1, tp: 0.1, np: -0.5, jaw: 0.6 }, 6);
    this.roar = 0.8;
    yield 0.86;
    this.strike(s, p, 0.24, 0.9);
    this.set({ tw: s === 'R' ? 0.4 : -0.4, hp: 0.52, tp: 0.56 }, 16);
    yield 0.24;
    this.impact(1.6, s);
    this.area({ shape: 'circle', pos: p, r: 4, dmg: 54 });
    this.blow(p, 4);
    this.sfx('shield_bounce', p, { pitch: 0.28, vol: 1.6 });
    this.ctx.slowmo(0.35);
    this.ear.bell = null;
    this.ear.k = 0;
    this.exposed = 4.6;
    this.say('El bronce le partió la mano: golpéala');
    this.set({ np: 0.2, jaw: 0.5, nr: 0.3, hp: 0.5, tp: 0.5 }, 5);
    yield* this.window(s, p, 4.6);
    this.home();
  }
  /** la cabeza cae sobre la sala, sin fuerzas */
  *open(T, text) {
    const p = this.inside(W(clamp(lat(player.pos) * 0.4, -4, 4), 0, -3));
    // se tambalea, busca apoyo y la cabeza cae a plomo
    this.set({ hy: 0.05, hp: 0.05, tp: 0, np: 0.1, jaw: 0.7, nr: 0.3, tr: 0.1 }, 7);
    this.move('R', this.inside(W(-8, 0, -3)), 7, 0.4);
    this.move('L', this.inside(W(8, 0, -3)), 9, 0.4);
    yield 0.35;
    // cae de rodillas: los brazos aguantan el peso y la barbilla queda sobre las losas, con la cara a la vista
    this.lean = { x: lat(p), d: dep(p) + 12 };
    this.leanK = 9;
    this.set({ hy: -0.46, hp: 0.6, tp: 0.46, np: -0.72, jaw: 0.55, nr: sgn() * 0.22 }, 10);
    this.chin = true;
    yield 0.35;
    this.leanK = 0;
    this.impact(1.8);
    this.blow(p, 4);
    guide.point('cara', p.clone(), { kind: 'golpea', r: 3.2, h: 5, label: 'Golpea la cabeza' });
    this.view(50, 0.44, 0.52, 4.8, 1.6);
    this.face_.on(p, 3.3);
    this.hand.R.on(this.to.R, 2.4);
    this.hand.L.on(this.to.L, 2.4);
    this.exposed = T;
    this.poise = 0;
    this.say(text || 'Cayó: golpea su cabeza');
    this.limp = true;
    yield T - 0.5;
    this.limp = this.chin = false;
    // sacude la cabeza antes de levantarse
    this.A.kick('nr', 3);
    this.A.kick('nw', -2);
    yield 0.5;
    this.exposed = 0;
    guide.unpoint('cara');
    this.out();
    this.home();
    yield 0.6;
  }
  out() {
    this.hand.R.out();
    this.hand.L.out();
    this.face_.out();
  }

  // ---------------- mecánicas
  *threshold(n) {
    yield* this['gate' + n]();
  }
  /** cambio de fase: se lleva la mano a la cara, estrella los puños contra el borde y ruge con otra luz */
  *rise(color) {
    this.out();
    this.mode = 'mecanica';
    this.ctx.clearShots?.();
    this.home();
    this.view(70, 0.4, 0.84, 9.6);
    this.cine.bars(true);
    this.framed = true;
    player.cine = { p: player.pos.clone(), ry: RY + Math.PI };
    const O = player.pos.clone();
    const g = lat(O) > 0 ? -1 : 1;
    let T = 0;
    this.shot = () => {
      T += game.frameDt;
      const e = ease(clamp(T / 3.4, 0, 1));
      return {
        p: O.clone()
          .addScaledVector(F, 11 - e * 2)
          .addScaledVector(RT, g * (7 - e * 9))
          .setY(2.4 + e * 1.8),
        l: W(0, 6.4 + e * 2.4, -13),
        cut: T < 0.05,
        in: 0.3,
        fov: 46 - e * 4,
      };
    };
    // encaja el golpe: la mano a la cara, el cuerpo hacia atrás
    this.ctx.slowmo(0.6);
    this.sfx('boss_phase', player.pos, { pitch: 0.7 });
    this.sfx('brute_roar', player.pos, { pitch: 0.62, vol: 0.8 });
    this.set({ hy: 0.06, hp: -0.06, tp: 0.02, tw: 0.28, np: 0.12, nr: -0.32, jaw: 0.6 }, 9);
    this.move('R', W(-2.2, 9.4, -9.5), 9, 0.7);
    this.A.kick('np', -2.5);
    yield 0.95;
    // se yergue con los dos puños en alto
    this.set({ hy: 0.14, hp: -0.12, tp: -0.2, np: -0.45, jaw: 0.3 }, 6);
    this.move('R', W(-8.5, 16, -9), 7, 0.9);
    this.move('L', W(8.5, 16, -9), 7, 0.9);
    yield 0.75;
    this.set({ hy: -0.1, hp: 0.5, tp: 0.55, np: -0.5, jaw: 0.1 }, 16);
    this.strike('R', W(-7.4, 0, -6.4), 0.24, 0.95);
    this.strike('L', W(7.4, 0, -6.4), 0.24, 0.95);
    yield 0.24;
    this.impact(1.8);
    this.blow(W(-7.4, 0, -6.4), 4);
    this.blow(W(7.4, 0, -6.4), 4);
    this.model.uniforms.uC.value.set(color);
    this.model.uniforms.uF.value = 1.2;
    const { rift } = game.titan;
    const c = new THREE.Color(color);
    rift.u.uA.value.setRGB(c.r * 0.8 + 0.08, c.g * 0.8 + 0.05, c.b * 0.8 + 0.05);
    this.ctx.shake(1);
    yield 0.35;
    // y ruge
    this.set({ hp: -0.14, tp: -0.24, np: -0.9, jaw: 1, hy: 0.14 }, 11);
    this.roar = 1.3;
    this.sfx('brute_roar', player.pos, { pitch: 0.42, vol: 1.3 });
    game.run?.titanPhase?.(this.gate);
    yield 1.25;
    this.shot = null;
    this.unframe();
    this.set({ hp: -0.02, tp: -0.05, np: -0.5, jaw: 0.35, hy: 0.08 }, 4);
    this.rest('R');
    this.rest('L');
  }
  *laser(T, o = {}) {
    const { fx } = this.ctx;
    const from = () => this.cu.at('head', V()).addScaledVector(F, 3);
    const b = (this.beam = fx.beam({ element: o.element || 'fuego', width: 3.4 }));
    this.sfx('blackhole', player.pos, { pitch: 1.2 });
    this.sfx('explosion', player.pos, { pitch: 0.6 });
    let t = 0;

    while (t < T) {
      t += this.dt;
      const x = Math.sin(t * 5) * 11;
      b.set(from(), W(x, 0.2, 5));
      this.ctx.shake(0.12);

      if (Math.random() < this.dt * 40) {
        const p = W(rnd(-11, 11), 0.1, rnd(-8, 10));
        fx.burst('embers', p, UP, 1.3);
        fx.decal('scorch', p, 2.6);
      }

      yield;
    }

    b.end();
    this.beam = null;
  }
  /** golpe de mano donde pisas, sin cortar lo que esté haciendo */
  swat(p, r = 2.5, dmg = 34) {
    const s = this.side(p);
    this.move(s, p.clone().setY(11), 9, -0.6);
    this.drop(p, r, 0.9, dmg, (q) => this.blow(q, r, 0.7), { marks: 0 });
    this.run(
      (function* (g) {
        yield 0.7;
        g.strike(s, p, 0.2, 0.3);
        yield 0.2;
        g.impact(0.6, s);
        yield 0.3;
        g.move(s, W(s === 'R' ? -9 : 9, 8, -8), 6, -0.6);
      })(this),
    );
  }
  /** rojo: cuatro gritos seguidos. Cada vez la cúpula está más lejos, engaña, huye o se encoge */
  *gate1() {
    yield* this.rise(0xff3a20);
    const novice = !guide.known('vharos-gritos');
    const far = (from) => {
      let best = null;

      for (let i = 0; i < 14; i++) {
        const p = this.inside(W(rnd(-10, 10), 0, rnd(-4, 9)), 3);

        if (!best || Math.abs(flat(p, from) - 11) < Math.abs(flat(best, from) - 11)) {
          best = p;
        }
      }

      return best;
    };
    const mk = (p, r = 2.5, color = AMBAR) => {
      const d = dome(r, color);
      d.position.copy(p);
      d.userData.r = r;
      this.scene.add(d);
      this.extra.push(d);
      return d;
    };
    const ROUNDS = [
      { todo: 'Corre a la cúpula de luz antes del grito', T: 3.1 },
      { todo: 'La morada es falsa: entra en la dorada', T: 3.3, fake: true },
      { todo: 'La cúpula se mueve: ve con ella', T: 3.4, flee: 4.6 },
      { todo: 'Se mueve y se encoge: no te salgas', T: 3.6, flee: 5.4, r: 2.7, end: 1.6 },
    ];
    let d = mk(far(player.pos));
    guide.point('cupula', d.position, { kind: 'ir', r: 2.4, label: 'Entra aquí' });
    yield* this.brief('vharos-gritos', 'El juicio rojo', ROUNDS[0].todo, 'Cuatro gritos seguidos');
    let miss = 0;
    let k = 0.5;

    for (const [n, R] of ROUNDS.entries()) {
      const step = `Grito ${n + 1} de 4`;
      const T = R.T + (novice ? 0.9 : 0);
      d ??= mk(far(player.pos), R.r);
      const trap = R.fake ? mk(far(d.position), 2.5, 0xa040ff) : null;
      const v = V(rnd(-1, 1), 0, rnd(-1, 1)).setLength(R.flee || 0);
      let t = 0;

      while (t < T) {
        t += this.dt;
        const f = t / T;
        d.userData.tick(this.dt);
        trap?.userData.tick(this.dt);

        if (R.flee) {
          // rebota en el borde de la sala
          const q = d.position.clone().addScaledVector(v, this.dt);
          const c = this.inside(q.clone(), 3);

          if (Math.abs(c.x - q.x) > 1e-4) {
            v.x *= -1;
          }

          if (Math.abs(c.z - q.z) > 1e-4) {
            v.z *= -1;
          }

          d.position.copy(c);
        }

        const r = lerp(d.userData.r, R.end || d.userData.r, f);
        d.scale.setScalar(r / d.userData.r);
        guide.point('cupula', d.position, { kind: 'ir', r, label: 'Entra aquí' });
        const safe = flat(player.pos, d.position) < r;
        this.ask(safe ? 'A salvo: quédate dentro' : R.todo, step, safe ? 'bien' : '');
        this.enc.set('rojo', {
          label: 'Va a gritar',
          frac: 1 - f,
          color: '#ff6a4a',
          tone: T - t < 1.1 ? 'peligro' : '',
        });
        this.guards({
          zones: [{ x: d.position.x, z: d.position.z, r: 2.5 }],
        });

        // las manos no paran mientras corres
        if ((k -= this.dt) < 0 && T - t > 1) {
          k = 1.25;
          this.swat(this.aim(0.45));
        }

        yield;
      }

      const end = R.end || d.userData.r;
      const safe = flat(player.pos, d.position) < end + 0.4;
      this.enc.clear('rojo');
      guide.unpoint('cupula');

      if (!safe) {
        miss++;
        this.smite(novice ? 0.28 : 0.5);
        this.addMark(1);
        this.ask('Te alcanzó el grito: entra antes de que se vacíe la barra', step, 'mal');
      } else {
        player.iframes = Math.max(player.iframes || 0, 1);
      }

      this.roar = 1;
      this.set({ hp: -0.1, tp: -0.15, np: -0.7, jaw: 1 }, 8);
      yield* this.laser(1.05);
      d.removeFromParent();
      trap?.removeFromParent();
      d = null;
    }

    this.fast = 0.94;
    this.paint();

    if (miss < 2) {
      this.win('Su propia voz le volvió a la cara: ¡golpéalo ahora!');
      this.cleanMarks(4);
      yield* this.open(miss ? 5.5 : 7.5);
    } else {
      this.verdict(false, `Te alcanzaron ${miss} de 4 gritos: corre a la luz dorada`);
      this.home();
      yield 0.6;
    }
  }
  paint() {
    this.model.uniforms.uC.value.setHex(VIO);
    this.sky();
  }
  /** azul: cubos, palabra y barrido mortal */
  *gate2() {
    yield* this.rise(0x3a7cff);
    const novice = !guide.known('vharos2');
    const steps = [
      'Rompe uno de los cubos azules',
      'Entra en la luz azul que dejó el cubo',
      'Pulsa las teclas en el orden que aparecen',
    ];
    const zones = [];
    const L = [
      [-9.5, 4],
      [9.5, 4],
      [-4.5, 10],
      [4.5, 10],
    ].map(([x, d]) => {
      const p = this.inside(W(x, 0, d), 1.8);
      const m = cube();
      return new Prop(this, m, p, {
        r: 1,
        h: 2.2,
        hp: this.maxHp * 0.006,
        tick: (q, dt) => m.userData.tick(dt, q.t),
        die: (q) => {
          this.sfx('shatter', q.pos);
          this.ctx.fx.nova(q.pos.clone().setY(0.05), { element: 'hielo', r: 3, dur: 0.4 });
          const h = dome(2.1, 0x4c8cff);
          h.position.copy(q.pos).setY(0);
          this.scene.add(h);
          this.extra.push(h);
          zones.push(h);
          h.gid = 'luz' + zones.length;
          guide.point(h.gid, h.position.clone(), { kind: 'ir', r: 2, label: 'Entra aquí' });
        },
      });
    });
    const mark = () =>
      L.forEach((q, i) => {
        if (q.dead || zones.length) {
          guide.unpoint('cubo' + i);
        } else if (!guide.has('cubo' + i)) {
          guide.point('cubo' + i, q.pos.clone(), {
            kind: 'golpea',
            r: 1.4,
            h: 3,
            label: 'Rómpelo',
          });
        }
      });
    mark();
    yield* this.brief('vharos2', 'El juicio azul', steps[0], 'La palabra te cubrirá del rayo');
    let aura = 0;
    let t = 0;
    let bad = 0;
    const T = novice ? 26 : 19;

    while (t < T && !aura) {
      const t0 = this.t;
      const z = zones.find((q) => flat(q.position, player.pos) < 1.9);

      if (z && !(bad > this.t)) {
        this.ctx.clearShots?.();
        this.ask(steps[2], 'Paso 3 de 3');
        const ok = yield* this.keys(novice ? 4 : 5, novice ? 6.5 : 4.8);

        if (ok) {
          aura = 1;
          this.sfx('ward_on', player.pos);
          this.ctx.fx.barrier?.(game.hero.root, true);
          zones.forEach((q) => guide.unpoint(q.gid));
          this.ask('La palabra te cubre: aguanta el rayo', '', 'bien');
        } else {
          bad = this.t + 1.2;
          this.addMark(1);
          this.ask('Palabra equivocada: sal, vuelve a entrar y repítela', '', 'mal');
        }
      } else {
        this.guards({
          zones: [
            ...zones.map((q) => ({ x: q.position.x, z: q.position.z, r: 2.1 })),
            ...L.filter((q) => !q.dead).map((q) => ({ x: q.pos.x, z: q.pos.z, r: 1.6 })),
          ],
        });
      }

      mark();

      if (!aura && !(bad > this.t)) {
        this.ask(steps[zones.length ? 1 : 0], `Paso ${zones.length ? 2 : 1} de 3`);
      }

      this.enc.set('azul', {
        label: aura ? 'Cubierto' : 'Falta la palabra',
        frac: 1 - t / T,
        color: '#6aa8ff',
        tone: T - t < 6 ? 'peligro' : '',
      });
      zones.forEach((q) => q.userData.tick(this.dt));
      yield;
      t += this.t - t0;
    }

    this.enc.clear('azul');
    L.forEach((q) => !q.dead && q.quit());
    zones.forEach((q) => {
      guide.unpoint(q.gid);
      q.removeFromParent();
    });
    L.forEach((_, i) => guide.unpoint('cubo' + i));
    this.tele('cone', W(0, 0, -EDGE), { dir: F, r: 26, arc: 3, dur: 1.2 });
    yield 1.2;

    if (!aura) {
      this.fail(
        0.8,
        zones.length
          ? 'No completaste la palabra dentro de la luz'
          : 'No rompiste ningún cubo a tiempo',
      );
    }

    yield* this.laser(1.8, { element: 'rayo' });
    this.ctx.fx.barrier?.(game.hero.root, false);
    this.fast = 0.88;
    this.paint();

    if (aura) {
      this.win('Su silencio se rompió: ¡golpéalo ahora!');
      this.cleanMarks(4);
      yield* this.open(6.5);
    } else {
      this.home();
      yield 0.6;
    }
  }
  /** dorado: esfera oscura, orbe que hay que interceptar y suelo donde pesa de verdad */
  *gate3() {
    yield* this.rise(0xffc030);
    let firm = false;
    const dm = plasma(0.9, 0x7a40ff, 0xffd060, 1);
    const ds = new Prop(this, dm, this.inside(W(sgn() * 9.5, 0, 7), 1.6).setY(1.3), {
      r: 1.1,
      h: 2.2,
      hp: this.maxHp * 0.008,
      tick: (q, dt) => dm.userData.tick(dt),
      die: (q) => {
        firm = true;
        guide.unpoint('esfera');
        this.sfx('shatter', q.pos);
        this.ask('Pies firmes: el rugido no te moverá', 'Paso 1 de 3', 'bien');
      },
    });
    guide.point('esfera', ds.pos.clone(), { kind: 'golpea', r: 1.6, h: 3.2, label: 'Rómpela' });
    yield* this.brief('vharos3', 'El juicio dorado', 'Rompe la esfera negra', 'Paso 1 de 3');
    let t = 0;

    while (t < 9 && !firm) {
      t += this.dt;
      this.enc.set('oro', {
        label: 'Rompe la esfera negra',
        frac: 1 - t / 9,
        color: '#ffd060',
        tone: t > 6 ? 'peligro' : '',
      });

      this.guards({ zones: [{ x: ds.pos.x, z: ds.pos.z, r: 1.8 }] });

      yield;
    }

    this.enc.clear('oro');
    guide.unpoint('esfera');

    if (!ds.dead) {
      ds.quit();
    }

    // rugido: sin pies firmes, sales despedido y pierdes el orbe
    this.roar = 1.2;
    this.set({ hp: 0.1, tp: 0.1, np: -0.6, jaw: 1 }, 10);
    this.sfx('brute_roar', player.pos, { pitch: 0.36, vol: 1.4 });
    this.ctx.shake(0.9);
    this.ctx.fx.shockring?.(W(0, 0, -8), { r0: 2, r1: 22, dur: 0.6, element: 'tierra' });

    if (!firm) {
      player.push?.addScaledVector(F, 24);
      this.smite(guide.known('vharos3') ? 0.25 : 0.12);
      this.addMark(1);
    }

    let cut = false;
    let lost = false;
    const om = plasma(1, 0xffc030);
    const x0 = rnd(-7, 7);
    const orb = new Prop(this, om, this.inside(W(x0, 0, 12), 0.6).setY(1.4), {
      off: true,
      tick: (q, dt) => {
        om.userData.tick(dt);
        q.pos.addScaledVector(F, -dt * 3.7);
        q.pos.addScaledVector(RT, Math.sin(q.t * 1.8) * dt * 4);

        if (flat(q.pos, player.pos) < 1.7) {
          cut = true;
          this.sfx('soul_in', q.pos, { pitch: 0.7 });
          this.ctx.fx.nova(q.pos.clone().setY(0.05), { element: 'luz', r: 4, dur: 0.4 });
          q.quit();
        } else if (dep(q.pos) < -EDGE) {
          lost = true;
          q.quit();
        }
      },
    });
    guide.point('orbe', () => (orb.dead ? null : orb.pos), {
      kind: 'toma',
      r: 1.5,
      h: 3,
      label: 'Tócalo',
    });
    this.ask('Toca el orbe dorado antes de que llegue a su boca', 'Paso 2 de 3');

    while (!cut && !lost) {
      yield;
    }

    guide.unpoint('orbe');

    if (lost) {
      this.sfx('level_up', player.pos, { pitch: 0.5 });
      this.fail(0.5, 'El orbe llegó a su boca: ponte en su camino');
      this.hp = Math.min(this.maxHp * D.gates[2] * 1.15, this.hp + this.maxHp * 0.05);
      this.fast = 0.82;
      this.paint();
      this.home();
      yield 0.8;
      return;
    }

    // suelo dorado: solo desde ahí se le quiebra la postura
    const C = this.inside(W(rnd(-5, 5), 0, -4.5), 3);
    const ring = disc(0, 3.4, 0xffc030, 0.4);
    const edge = disc(3.3, 3.55, 0xffd880, 1.5);
    ring.position.add(C);
    edge.position.add(C);
    this.scene.add(ring, edge);
    this.extra.push(ring, edge);
    this.lean = { x: lat(C), d: 5 };
    this.set({ hy: -0.4, hp: 0.6, tp: 0.7, np: -0.7, jaw: 0.4 }, 5);
    this.face_.on(C.clone().addScaledVector(F, -2.6), 3);
    guide.point('oro', C.clone(), { kind: 'ir', r: 3.4, h: 0.6, label: 'Pisa aquí' });
    const ok = yield* this.star(this.maxHp * 0.032, 15, 'Golpéalo desde el suelo dorado', {
      tick: () => {
        this.gold = flat(player.pos, C) < 3.6;
        this.ask(
          this.gold
            ? 'Ahora sí: golpea su cabeza sin salir del suelo dorado'
            : 'Entra al suelo dorado: desde fuera no le haces nada',
          'Paso 3 de 3',
          this.gold ? 'bien' : '',
        );
        ring.material.opacity = this.gold ? 1 : 0.45;

        this.guards({ zones: [{ x: C.x, z: C.z, r: 3.4 }] });
      },
      only: () => this.gold,
    });
    guide.unpoint('oro');
    ring.removeFromParent();
    edge.removeFromParent();
    this.face_.out();
    this.fast = 0.82;
    this.paint();

    if (ok) {
      this.cleanMarks(4);
      yield* this.open(7);
    } else {
      this.fail(0.6, 'No rompiste su barra blanca desde el suelo dorado');
      this.home();
      yield 0.6;
    }
  }
  /** la balanza: media sala se hunde a cada compás mientras corre la estrella */
  *gate4() {
    yield* this.rise(0xf4e6ff);
    this.set({ hy: -0.3, hp: 0.5, tp: 0.6, np: -0.6, jaw: 0.3 }, 5);
    this.lean = { x: 0, d: 6 };
    this.move('R', W(-7, 0, -5), 5, 0.6);
    this.move('L', W(7, 0, -5), 5, 0.6);
    this.face_.on(W(0, 0, -5), 3);
    this.hand.R.on(W(-7, 0, -5), 2.5);
    this.hand.L.on(W(7, 0, -5), 2.5);
    const order = 'Golpea cabeza y manos hasta romper la barra blanca';
    const flee = 'Tu mitad se hunde: ¡cruza a la mitad verde!';
    yield* this.brief(
      'vharos4',
      'El corazón y la pluma',
      order,
      'La mitad roja se hunde: cambia de lado',
    );
    const novice = !guide.known('vharos4');
    guide.point('cara', W(0, 0, -5), { kind: 'golpea', r: 3, h: 5, label: 'Golpéalo' });
    let k = 1.2;
    let s = sgn();
    const ok = yield* this.star(this.maxHp * 0.05, 22, 'Rompe su postura', {
      tick: (f) => {
        if ((k -= this.dt) < 0) {
          k = lerp(3, 2.2, f);
          s = -s;
          const g = s;
          const o = W(g * 7, 0, -11);
          const T = novice ? 1.7 : 1.4;
          this.tele('line', o, { dir: F, len: 27, w: 14, dur: T });
          this.T.hr = g * 0.1;
          this.T.tr = g * 0.12;
          this.run(
            (function* (q) {
              for (let t = 0; t < T; t += q.dt) {
                const wrong = lat(player.pos) * g > 0;

                if (wrong) {
                  guide.point('plato', W(-g * 5, 0, clamp(dep(player.pos), -6, 7)), {
                    kind: 'ir',
                    r: 2,
                    label: 'A salvo',
                  });
                } else {
                  guide.unpoint('plato');
                }

                q.ask(wrong ? flee : order, '', wrong ? 'mal' : '');
                yield;
              }

              guide.unpoint('plato');
              q.ask(order);
              q.impact(0.8);
              q.sfx('quake', player.pos);
              q.ctx.shake(0.5);

              for (let i = 0; i < 6; i++) {
                q.ctx.fx.geyser(W(g * rnd(1, 11), 0, rnd(-7, 11)), {
                  element: 'tierra',
                  scale: 1.4,
                });
              }

              if (lat(player.pos) * g > 0.2) {
                q.smite(novice ? 0.14 : 0.28);
                q.addMark(1);
              }
            })(this),
          );
        }
      },
    });
    this.out();
    guide.unpoint('cara');
    guide.unpoint('plato');
    this.fast = 0.76;
    this.paint();

    if (ok) {
      this.cleanMarks(4);
      yield* this.open(7);
    } else {
      this.blow(W(0, 0, 0), 9, 1.5);
      this.fail(0.85, 'No rompiste su barra blanca a tiempo');
      this.home();
      yield 0.8;
    }
  }
  /** final: la sala se hunde en la arena y hay que aguantar hasta el último golpe */
  *gate5() {
    yield* this.rise(0xff7a30);
    this.R = 13;
    this.sfx('quake', player.pos);
    const C = V(1.2, 0, 1.2);
    const order = 'Aguanta dentro del círculo de piedra';
    guide.point('piedra', C.clone(), { kind: 'ir', r: 1.6, label: 'Quédate cerca' });
    yield* this.brief(
      'vharos5',
      'La arena reclama la sala',
      order,
      'No hay que golpear: solo esquiva',
    );
    let t = 0;
    const T = 24;
    let k = 0.4;
    let w = 0;

    while (t < T) {
      t += this.dt;
      this.R = lerp(13, 5.6, ease(Math.min(1, t / (T * 0.85))));
      const out = Math.hypot(player.pos.x - C.x, player.pos.z - C.z) > this.R;
      this.ask(out ? '¡Vuelve a la piedra! La arena te traga' : order, '', out ? 'mal' : '');

      if (!out && guide.has('piedra')) {
        guide.unpoint('piedra');
      } else if (out && !guide.has('piedra')) {
        guide.point('piedra', C.clone(), { kind: 'ir', r: 1.6, label: 'Vuelve' });
      }

      this.enc.set('hundir', {
        label: `La arena sube: aguanta ${Math.ceil(T - t)}`,
        frac: 1 - t / T,
        color: '#ffb050',
        tone: 'peligro',
      });

      if ((k -= this.dt) < 0) {
        const m = (Math.random() * 3) | 0;

        if (m === 0) {
          // guadañazo de la cadena
          const a = rnd(0, Math.PI);
          const d = V(Math.sin(a), 0, Math.cos(a));
          const o = C.clone()
            .addScaledVector(d, -14)
            .addScaledVector(V(d.z, 0, -d.x), rnd(-2.5, 2.5));
          this.tele('line', o, { dir: d, len: 28, w: 3, dur: 0.95 });
          this.run(
            (function* (g) {
              yield 0.95;
              g.ctx.fx.fissure(o, d, { element: 'sombra', len: 27, dur: 0.6 });
              g.sfx('chain', player.pos, { pitch: 0.8 });
              g.area({ shape: 'line', pos: o, dir: d, len: 28, w: 3, dmg: 34, marks: 0 });
            })(this),
          );
          k = 1.5;
        } else if (m === 1) {
          const p = this.aim(0.3);
          const s = this.side(p);
          this.move(s, p.clone().setY(11), 8, -0.6);
          this.drop(
            p,
            2.7,
            1,
            38,
            (q) => {
              this.blow(q, 2.7, 0.7);
            },
            { marks: 0 },
          );
          this.run(
            (function* (g) {
              yield 0.78;
              g.strike(s, p, 0.22, 0.3);
              yield 0.22;
              g.impact(0.6, s);
              yield 0.35;
              g.move(s, W(s === 'R' ? -9 : 9, 8, -8), 5, -0.6);
            })(this),
          );
          k = 1.8;
        } else {
          const g = rnd(0, TAU);
          this.wave(C, {
            r0: 0.6,
            r1: 14,
            speed: 6.5,
            dmg: 26,
            heavy: false,
            gaps: [
              [g, 0.42],
              [g + Math.PI, 0.42],
            ],
          });
          k = 1.9;
        }
      }

      if (Math.hypot(player.pos.x - C.x, player.pos.z - C.z) > this.R + 0.2) {
        if ((w += this.dt) > 0.4) {
          w = 0;
          this.smite(0.09);
          this.tip('arena', 'La arena te traga: vuelve a la piedra');
        }
      }

      yield;
    }

    this.enc.clear('hundir');
    guide.unpoint('piedra');
    this.win('Aguantaste: Vharos ya no puede más');
    this.R = 40;
    yield* this.fin();
  }
  /** se derrumba sobre la sala y pide el último golpe */
  *fin() {
    this.stopSoft();
    this.mode = 'evento';
    this.cleanMarks(99);
    this.ctx.clearShots?.();
    this.ctx.slowmo(1.1);
    this.hp = 1;
    const p = W(0, 0, -2.5);
    this.lean = { x: 0, d: dep(p) + 12 };
    // un brazo cede, luego el otro, y el cuerpo se viene abajo
    this.view(46, 0.46, 0.56, 5, 1.8);
    this.move('R', this.inside(W(-7.5, 0, -2)), 6, 0.3);
    this.set({ hy: -0.1, hp: 0.4, tp: 0.4, tr: 0.22, hr: 0.1, np: -0.1, nr: 0.4, jaw: 0.5 }, 5);
    this.lean = { x: -2, d: dep(p) + 5 };
    yield 0.6;
    this.blow(this.to.R, 3, 0.7);
    this.move('L', this.inside(W(7.5, 0, -2)), 6, 0.3);
    this.set({ hy: -0.25, hp: 0.55, tp: 0.6, tr: -0.16, np: -0.2, nr: -0.2, jaw: 0.5 }, 5);
    yield 0.6;
    this.blow(this.to.L, 3, 0.7);
    this.lean = { x: 0, d: dep(p) + 12 };
    this.set({ hy: -0.46, hp: 0.62, tp: 0.48, np: -0.7, jaw: 0.4, nr: 0.25 }, 7);
    this.chin = true;
    yield 0.6;
    this.impact(1.6);
    this.limp = true;
    this.blow(p, 5, 1.3);
    this.cine.note('Vharos ya no escucha', 'Acércate y ciérrale los oídos');
    let go = false;
    this.prompt = {
      key: 'X',
      label: 'Cerrarle los oídos',
      at: () => p.clone().setY(4),
      r: 7,
      act: () => {
        go = true;
      },
    };

    while (!go) {
      yield;
    }

    this.prompt = null;
    this.cine.bars(true);
    player.cine = { p: player.pos.clone(), ry: RY + Math.PI };
    this.shot = () => ({
      p: player.pos.clone().addScaledVector(F, 11).addScaledVector(RT, 5).setY(4.4),
      l: this.cu.at('head', V()).setY(3.4),
      in: 1.1,
      fov: 36,
    });
    yield 1.5;
    this.limp = false;
    this.roar = 1.6;
    hitStop(0.12);
    this.sfx('crit', p);
    this.sfx('shatter', p, { pitch: 0.5 });
    this.sfx('brute_roar', p, { pitch: 0.34 });
    this.ctx.fx.nova(p.clone().setY(0.05), { element: 'luz', r: 14, dur: 0.8 });
    game.flash = options.destellos ? 0.15 : 0.6;
    this.ctx.shake(1);
    this.set({ hy: 0, hp: -0.2, tp: -0.3, np: -0.9, jaw: 1 }, 7);
    this.lean = { x: 0, d: 0 };
    this.move('R', W(-9, 16, -10), 4, -0.8);
    this.move('L', W(9, 16, -10), 4, -0.8);
    this.shot = () => ({
      p: player.pos.clone().addScaledVector(F, 24).setY(8),
      l: W(0, 8, -14),
      in: 1.2,
      fov: 38,
    });
    this.limp = this.chin = false;
    yield 1.5;
    yield* this.drag();
    this.shot = null;
    this.dead = true;
    this.mode = 'muerto';
    this.clean();
    game.run?.giantDown?.(this);
  }
  /** último aliento: abre un hueco negro, atrapa al campeón y lo arroja dentro mientras se deshace */
  *drag() {
    const { hero } = game;
    const hole = portal();
    const Q = W(7.5, 8.2, -4);
    hole.position.copy(Q);
    hole.scale.setScalar(0.001);
    this.scene.add(hole);
    this.extra.push(hole);
    let open = 0;
    let size = 0;
    let on = true;
    // el hueco gira hacia la cámara y tira de todo lo suelto
    this.run(
      (function* (g) {
        while (on) {
          size += (open - size) * (1 - Math.exp(-g.dt * 4));
          hole.scale.setScalar(Math.max(0.001, size));
          hole.quaternion.copy(g.ctx.camera.quaternion);
          hole.userData.tick(g.dt);

          if (open > 1 && Math.random() < g.dt * 22) {
            const p = Q.clone().add(V(rnd(-7, 7), rnd(-6, 4), rnd(-7, 7)));
            g.ctx.fx.burst('embers', p, Q.clone().sub(p).normalize(), 1);
          }

          yield;
        }
      })(this),
      'eco',
    );
    this.set({ hy: -0.12, hp: 0.35, tp: 0.35, np: -0.6, jaw: 0.5 }, 5);
    this.cine.note('Su último aliento', 'No piensa irse solo');
    this.sfx('enemy_wind', player.pos, { pitch: 0.4, vol: 1.2 });
    yield 0.8;

    // la mano sale de lado y se cierra sobre él
    const at = player.pos.clone();
    this.shot = () => ({
      p: at.clone().addScaledVector(F, 9).addScaledVector(RT, 7).setY(4.2),
      l: at.clone().setY(2.6),
      in: 0.5,
      fov: 44,
    });
    this.strike('R', at.clone().setY(0.4), 0.34, 0.9);
    yield 0.34;
    this.impact(1.2, 'R');
    this.ctx.shake(0.8);
    hitStop(0.1);
    this.sfx('jaws', at, { pitch: 0.5 });
    this.sfx('slam_huge', at);
    this.ctx.fx.burst('dust', at, UP, 2.4);
    hero.play('hurt', { speed: 0.25 });
    this.T.gr = 1.1;
    let free = null;
    const palm = V();
    player.cine = {
      p: at.clone(),
      ry: RY + Math.PI,
      up: () => {
        const C = player.cine;

        if (free) {
          free.t += game.frameDt;
          const k = clamp(free.t / 0.62, 0, 1);
          C.p.lerpVectors(free.a, Q, k * k * 0.4 + k * 0.6);
          C.p.y += Math.sin(k * Math.PI) * 1.4;
          C.ry += game.frameDt * 16;
          hero.setDissolve(clamp((k - 0.55) / 0.45, 0, 1));
          return;
        }

        this.cu.at('haR', palm);
        C.p.lerp(palm.addScaledVector(F, 1.7).add(V(0, -1.5, 0)), 0.5);
      },
    };
    yield 0.35;
    // lo levanta hasta su cara
    this.move('R', W(-2.6, 10.5, -4.5), 4, 1.1);
    this.set({ hy: 0, hp: 0.1, tp: 0.12, np: -0.35, jaw: 0.7 }, 4);
    let T = 0;
    this.shot = () => {
      T += game.frameDt;
      const e = ease(clamp(T / 3, 0, 1));
      return {
        p: W(-7 + e * 9, 6.5 + e * 2.5, 13 + e * 3),
        l: W(0.5 + e * 2.4, 8.2, -6),
        in: 0.6,
        fov: 46,
      };
    };
    yield 1.1;
    this.roar = 1;
    this.sfx('brute_roar', player.pos, { pitch: 0.36 });
    yield 0.5;
    // detrás se abre la noche
    open = 5.2;
    this.sfx('blackhole', Q, { pitch: 0.55, vol: 1.3 });
    this.sfx('zone_sombra', Q, { pitch: 0.5 });
    this.ctx.shake(0.5);
    yield 1.3;
    // coge impulso y lo arroja
    this.move('R', W(-8.5, 12, -7), 6, 1.1);
    this.set({ hy: 0.02, hp: -0.1, tp: -0.1, tw: -0.5, np: -0.4, jaw: 0.4 }, 7);
    yield 0.55;
    this.set({ hy: -0.1, hp: 0.3, tp: 0.35, tw: 0.55, np: -0.5, jaw: 1 }, 16);
    this.strike('R', W(3, 8.6, -3.4), 0.26, -0.8);
    this.sfx('whirl', player.pos, { pitch: 0.5 });
    yield 0.2;
    free = { t: 0, a: player.cine.p.clone() };
    this.sfx('leap', player.pos, { pitch: 0.7 });
    yield 0.62;
    this.sfx('explosion', Q, { pitch: 0.45 });
    this.ctx.fx.nova(Q, { element: 'sombra', r: 8, dur: 0.6 });
    this.ctx.shake(1);
    open = 6.4;
    yield 0.25;
    // el hueco se cierra tras él y el coloso se vuelve arena
    open = 0;
    let u = 0;

    while (u < 1.7) {
      u += this.dt;
      this.at.y = HOME.y - u * u * 5;
      this.model.uniforms.uE.value = Math.max(0, 1.4 - u);
      this.ctx.shake(0.08);

      if (Math.random() < this.dt * 24) {
        this.ctx.fx.burst('dust', W(rnd(-9, 9), 0.2, rnd(-8.5, -5)), null, 2);
      }

      yield;
    }

    on = false;
  }
  stopSoft() {
    for (const h of this.H) {
      h?.end?.();
    }

    this.H.length = 0;
    this.out();
  }
  kill() {
    this.hp = 1;
  }

  // ---------------- entrada
  *intro() {
    this.setup();
    this.mode = 'evento';

    if (this.phase0 > 0) {
      this.at.copy(HOME);
      this.view(62, 0.42, 0.76, 8.2);
      yield 0.8;
      this.sfx('brute_roar', player.pos, { pitch: 0.45 });
      yield 0.8;
      this.state = 'move';
      this.paintMarks();
      return;
    }

    this.cine.bars(true);
    const O = player.pos.clone();
    let T = 0;
    this.shot = () => {
      T += game.frameDt;
      const e = ease(clamp((T - 2.6) / 2.4, 0, 1));
      return {
        p: O.clone()
          .addScaledVector(F, 8.5 + e * 9)
          .addScaledVector(RT, 2.4 - e * 2.4)
          .setY(2.2 + e * 1.4),
        l: W(0, 1.6 + e * 9, -11),
        cut: T < 0.1,
        in: 0.01,
        fov: 38 + e * 5,
      };
    };
    // primero solo se oye: un golpe, otro, y las campanas que tiemblan
    yield 0.9;

    for (let i = 0; i < 3; i++) {
      this.sfx('quake', player.pos, { vol: 0.5 + i * 0.25 });
      this.ctx.shake(0.25 + i * 0.12);
      this.bells.forEach((b) => {
        b.swing = 0.6;
      });
      this.sfx('shield_bounce', player.pos, { pitch: 0.3, vol: 0.25 });
      yield 0.62;
    }

    let t = 0;
    this.move('R', W(-7.4, 8, -9), 9, -0.6);
    this.move('L', W(7.4, 8, -9), 9, -0.6);

    while (t < 1.6) {
      t += this.dt;
      this.at.y = lerp(HOME.y - 26, HOME.y, ease(Math.min(1, t / 1.6)));
      this.ctx.shake(0.05);
      yield;
    }

    for (const s of ['R', 'L']) {
      const p = W(s === 'R' ? -7.4 : 7.4, 0, -6.4);
      this.strike(s, p, 0.3, 0.6);
      yield 0.3;
      this.impact(0.9, s);
      this.blow(p, 3, 0.8);
      yield 0.28;
    }

    this.set({ hp: 0.2, tp: 0.4, np: -0.2, nw: 0.6, nr: 0.3 }, 3);
    this.sfx('enemy_wind', player.pos, { pitch: 1.3 });
    yield 1.1;
    this.set({ hp: 0.3, tp: 0.4, np: -0.3, nw: -0.6, nr: -0.3 }, 3);
    yield 1;
    this.set({ hp: -0.1, tp: -0.1, np: -0.8, jaw: 1, hy: 0.1 }, 6);
    yield 0.35;
    this.roar = 2;
    this.sfx('brute_roar', player.pos, { pitch: 0.38, vol: 1.4 });
    this.sfx('boss_phase', player.pos, { pitch: 0.6 });
    this.ctx.shake(1);
    this.cine.title('Vharos', 'El Perro de las Mil Ciegas');
    yield 2.1;
    this.shot = null;
    this.cine.bars(false);
    this.home();
    this.view(62, 0.42, 0.76, 8.2);
    this.state = 'move';
    this.say('No ve: golpea donde te oyó. Las campanas lo engañan');
    this.paintMarks();
    yield 0.8;
  }

  // ---------------- cada fotograma
  onStop() {
    this.gold = this.limp = this.chin = false;
    this.counter = null;
    this.prompt = null;
    this.leanK = 0;

    if (this.mode !== 'evento') {
      this.shot = null;
    }

    for (const id of ['mano', 'cara', 'contra', 'oido']) {
      guide.unpoint(id);
    }

    this.cu?.ball(null);

    if (this.hand) {
      this.out();
    }

    if (this.held) {
      this.held = false;
      player.cine = null;
    }
  }
  hit(h, l) {
    if (!l && !h.heavy) {
      return { killed: false };
    }

    if (l && this.counter === 'espera' && h.stagger !== 0) {
      this.counter = 'rota';
    }

    if (l && h.stagger !== 0 && this.A) {
      const k = h.heavy ? 1 : 0.35;

      if (l === this.face_) {
        this.A.kick('np', -0.9 * k);
        this.A.kick('nr', sgn() * 1.1 * k);
        this.A.kick('jaw', 1.4 * k);
      } else {
        this.A.kick(l === this.hand.R ? 'gr' : 'gl', -1.6 * k);
        this.A.kick('tr', (l === this.hand.R ? 1 : -1) * 0.3 * k);
      }
    }

    return super.hit(h);
  }
  /** cada mano: libre (muelle), golpe (arco lanzado), paso (se levanta y se apoya) o sigue (a un punto en marcha) */
  hands(dt) {
    for (const s of ['R', 'L']) {
      const M = this.mv[s];
      const q = this.pt[s];
      const to = this.to[s];

      if (M.m === 'golpe' || M.m === 'paso') {
        M.t += dt;
        const u = clamp(M.t / M.T, 0, 1);

        if (M.m === 'golpe') {
          // primero avanza, luego cae: la trayectoria es un arco y no una recta
          const h = u ** 1.25;
          const y = u ** 2.6;
          q.set(lerp(M.a.x, to.x, h), lerp(M.a.y, to.y, y), lerp(M.a.z, to.z, h));
        } else {
          const h = ease(clamp((u - 0.15) / 0.75, 0, 1));
          q.lerpVectors(M.a, to, h);
          q.y += Math.sin(Math.PI * u ** 0.8) * 1.7;
        }

        if (u >= 1) {
          if (M.m === 'paso') {
            this.ctx.fx.burst('dust', q, null, 0.8);
            this.sfx('slam', q, { pitch: 0.55, vol: 0.45 });
            this.ctx.shake(0.1);
            this.A.kick('tr', (s === 'R' ? 1 : -1) * 0.22);
          }

          M.m = 'libre';
          M.r = 9;
          M.v.set(0, 0, 0);
        }

        continue;
      }

      if (M.m === 'sigue') {
        q.lerp(to, 1 - Math.exp(-dt * 30));
        M.v.set(0, 0, 0);
        continue;
      }

      // al subir despega antes de viajar; al bajar llega primero encima y luego se posa
      const up = to.y > q.y + 0.5;
      const n = Math.max(1, Math.ceil(dt * 120));
      const h = dt / n;

      for (const c of ['x', 'y', 'z']) {
        const o = M.r * 1.05 * (c === 'y' ? (up ? 1.2 : 0.85) : up ? 0.85 : 1.15);
        const z = c === 'y' && !up ? 0.95 : 0.78;

        for (let i = 0; i < n; i++) {
          M.v[c] = (M.v[c] + o * o * h * (to[c] - q[c])) / (1 + 2 * z * o * h + o * o * h * h);
          q[c] += M.v[c] * h;
        }
      }

      if (to.y >= 0 && q.y < 0 && this.at.y > this.seat.y - 4) {
        q.y = 0;
        M.v.y = 0;
      }

      // en reposo, cada tanto cambia el apoyo y acompaña al tronco
      if (M.rest && this.mode !== 'evento' && !this.limp) {
        M.wait -= dt;
        const g = s === 'R' ? this.hs : -this.hs;
        const other = this.mv[s === 'R' ? 'L' : 'R'];
        const home = W(g * 7.4 + this.lean.x * 0.7, 0, -6.4 + clamp(this.lean.d * 0.35, 0, 2));

        if (other.m !== 'paso' && (M.wait < 0 || flat(home, to) > 2.4)) {
          M.wait = rnd(2.6, 4.6);
          home.add(V(rnd(-0.9, 0.9), 0, rnd(-0.5, 0.5)));
          this.plant(s, home, rnd(0.5, 0.65));
        }
      }
    }
  }
  /** ciego: busca con el oído. Mueve la cabeza a saltos, la ladea y se queda quieto escuchando */
  attend(dt) {
    const G = this.gaze;

    if ((G.t -= dt) < 0) {
      const { p, k } = this.ear;
      const calm = this.mode === 'combate' && !this.attacking;
      G.t = k > 0.3 ? rnd(0.18, 0.4) : rnd(0.6, 1.3);
      const w = clamp(Math.atan2(lat(p) - this.A.v.lx, dep(p) + 14), -0.8, 0.8);
      G.w = k > 0.2 ? w : clamp(w + rnd(-0.5, 0.5), -0.8, 0.8);
      G.r = k > 0.3 ? -Math.sign(w || 1) * rnd(0.05, 0.16) : sgn() * rnd(0.12, calm ? 0.36 : 0.2);
    }
  }
  animate(dt) {
    this.root.position.set(0, 0, 0);
    this.root.rotation.y = 0;

    if (!this.hand) {
      return;
    }

    if (this.deaf) {
      // no hay oído que engañar
    } else if (this.mode === 'combate') {
      this.listen(dt);
      const lost = flat(this.ear.p, player.pos) > 2 && this.ear.k > 0.05 && !(this.exposed > 0);

      if (lost && !this.ear.bell) {
        guide.point('oido', this.ear.p.clone(), {
          kind: 'evita',
          r: 1.1,
          h: 1.6,
          quiet: true,
          label: 'Cree que estás aquí',
        });
      } else {
        guide.unpoint('oido');
      }

      this.enc.set('ruido', {
        label: this.noise > 0.24 ? 'Te oye' : 'No te oye',
        frac: clamp(this.noise, 0.03, 1),
        color: this.noise > 0.24 ? '#ff9a5a' : '#6dffd6',
      });
    } else if (guide.has('oido')) {
      guide.unpoint('oido');
      this.enc.clear('ruido');
    }

    const u = this.arena.userData.u;
    u.uT.value += dt * 0.6;
    u.uR.value += (this.R - u.uR.value) * (1 - Math.exp(-dt * 2.5));
    this.arena.visible = u.uR.value < 24;

    // tronco, cuello y dedos
    const { A } = this;
    this.attend(dt);
    this.roar = Math.max(0, this.roar - dt);
    const live = this.limp ? 0.25 : 1;
    const look = this.limp ? 0 : this.attacking ? 0.45 : 1;
    A.rest({
      ...this.T,
      nw: this.T.nw + this.gaze.w * look,
      nr: this.T.nr + this.gaze.r * look,
      lx: this.lean.x,
      ld: this.lean.d,
      gr: this.T.gr,
      gl: this.T.gl,
    });
    A.update(dt, Math.max(1, this.rate / 5, (this.leanK || 0) / 4.4));
    const { v } = A;
    const b = this.body;
    b.position.copy(this.at).addScaledVector(RT, v.lx).addScaledVector(F, v.ld);
    const breath = Math.sin(this.t * 1.35);
    // caído, la barbilla descansa en el suelo: ni lo atraviesa ni se queda en el aire
    const head = this.chin ? this.cu.at('head', V()).y : CHIN;
    this.rest_ = clamp(
      (this.rest_ || 0) * (this.chin ? 1 : Math.exp(-dt * 5)) + (CHIN - head) * dt * 5,
      -3,
      4,
    );
    b.position.y += this.rest_ + breath * 0.14 * live;
    b.rotation.y = this.facing;
    b.updateMatrixWorld(true);
    this.hands(dt);

    // manos: de metros de la sala a metros del modelo
    const pose = { ...v };
    const quake = clamp(this.roar * 3, 0, 1);
    pose.tp += breath * 0.022 * live;
    pose.hy += breath * 0.008 * live;
    pose.np +=
      (-breath * 0.02 + Math.sin(this.t * 0.83) * 0.02) * live +
      quake * Math.sin(this.t * 37) * 0.028;
    pose.nw += quake * Math.sin(this.t * 31 + 1) * 0.03;
    pose.nr += quake * Math.sin(this.t * 27 + 2) * 0.025;
    pose.jaw = clamp(
      v.jaw + (0.03 + 0.03 * Math.sin(this.t * 2.7)) * live + quake * Math.sin(this.t * 43) * 0.05,
      0,
      1.12,
    );
    // el lado que carga el brazo en alto se levanta; el otro soporta el peso
    pose.tr += clamp((this.pt.R.y - this.pt.L.y) * -0.012, -0.16, 0.16);
    pose.hr += clamp((this.pt.R.y - this.pt.L.y) * -0.005, -0.07, 0.07);

    for (const [s, m] of [
      ['R', 'mr'],
      ['L', 'ml'],
    ]) {
      const q = this.pt[s].clone();

      // en alto tiembla del esfuerzo
      if (q.y > 6 && this.mv[s].m === 'libre') {
        q.y += Math.sin(this.t * 23 + (s === 'R' ? 0 : 2)) * 0.05;
      }

      const p = b.worldToLocal(q).divideScalar(this.S);
      pose[m + 'x'] = p.x;
      pose[m + 'y'] = p.y + 0.42;
      pose[m + 'z'] = p.z;
    }

    this.cu.pose(pose, dt, this.ctx.camera);
    this.lamp.position.copy(this.cu.at('torso', V())).addScaledVector(F, 5);
    this.lamp.color.copy(this.model.uniforms.uC.value);

    // cámara
    const sh = this.shot?.();
    CAM.cine = sh || null;

    if (!sh) {
      const K = options.camDin === false ? { d: 60, el: 0.46, w: 0.64, y: 6.4, k: 1.4 } : this.look;
      const T = CAM.to;
      const d = dep(player.pos);
      T.dist = K.d + 3 + Math.max(0, d) * 0.55;
      T.el = K.el;
      T.w = K.w;
      T.foc
        .copy(F)
        .multiplyScalar(-6.4 + d * 0.42)
        .addScaledVector(RT, lat(player.pos) * 0.16)
        .setY(K.y);
      CAM.k = K.k;
    }

    // indicación
    const pr = this.prompt;

    if (pr && player.alive && !player.cine) {
      const q = pr.at();
      const s = toScreen(q.clone());
      this.cine.prompt({
        key: pr.key,
        label: pr.label,
        x: s.x,
        y: s.y,
        on: Math.hypot(player.pos.x - q.x, player.pos.z - q.z) < pr.r,
      });
      this.asked = true;
    } else if (this.asked) {
      this.asked = false;
      this.cine.prompt(null);
    }
  }
  /** su cámara la lleva `animate` */
  watch() {}
  key(e) {
    const pr = this.prompt;

    if (e.code === 'KeyX' && pr && player.alive && !player.cine) {
      const q = pr.at();

      if (Math.hypot(player.pos.x - q.x, player.pos.z - q.z) < pr.r) {
        pr.act();
      }

      return true;
    }

    return super.key(e);
  }
  dispose() {
    if (this.gone) {
      return;
    }

    super.dispose();
    this.cine.bars(false);
    this.cine.prompt(null);
    player.cine = null;
    CAM.def();
    const { rift } = game.titan;

    if (!game.titan.boss) {
      rift.g.visible = false;
      rift.u.uA.value.setRGB(0.62, 0.42, 1.55);
      rift.u.uB.value.setRGB(1.9, 0.95, 0.34);
    }
  }
}

export const create = (s, t, o) => new Vharos(s, t, o);
