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
import { cube, disc, dome, plasma, water } from './props.js';

const S = 8.6;
const AMBAR = 0xffa640;
const VIO = 0x9a5cff;
const F = V(Math.SQRT1_2, 0, Math.SQRT1_2);
const RT = V(Math.SQRT1_2, 0, -Math.SQRT1_2);
const RY = Math.PI / 4;
const EDGE = 9;
/** x a la derecha de la pantalla, d hacia la cámara */
const W = (x, y, d) => V().addScaledVector(RT, x).addScaledVector(F, d).setY(y);
const lat = (p) => p.x * RT.x + p.z * RT.z;
const dep = (p) => p.x * F.x + p.z * F.z;
const HOME = W(0, -8.4, -17.5);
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
};

class Limb extends Prop {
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
  constructor(scene, _, o) {
    super(scene, D, o);
    this.titan = true;
    this.off = true;
    this.free = true;
    this.fixed = true;
    this.pos.set(FAR, 0, FAR);
    this.body.remove(this.model.root);
    this.cu = createBody(this.model, S, {
      // más allá del borde no hay suelo
      floor: (p) => (dep(p) < -EDGE ? -9 : 0),
    });
    this.body.add(this.cu.group);
    this.at = HOME.clone().setY(HOME.y - 26);
    this.lean = { x: 0, d: 0 };
    this.P = { ...BASE };
    this.T = { ...BASE };
    this.rate = 5;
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
    this.lamp = new THREE.PointLight(VIO, 210, 32, 1.7);
    scene.add(this.lamp);
    this.extra.push(this.lamp);
    // luz propia para que su piedra se lea contra la noche
    this.rim = new THREE.SpotLight(0xffb878, 2600, 60, 0.75, 0.7, 1.7);
    this.rim.position.copy(W(15, 26, 4));
    this.rim.target.position.copy(W(0, 6, -15));
    scene.add(this.rim, this.rim.target);
    this.extra.push(this.rim, this.rim.target);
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
    this.hr = { R: 4, L: 4 };

    for (const [x, z] of BELLS) {
      this.bells.push({ x, z, cd: 0, swing: 0 });
    }

    if (this.phase0 > 0) {
      this.gate = this.phase0;
      this.phase = Math.min(4, this.phase0 + 1);
      this.hp = this.maxHp * (D.gates[this.phase0 - 1] ?? 1);
    }
  }

  // ---------------- manos y cuerpo
  /** mueve una mano (en metros de la sala) */
  move(s, p, r = 5, g) {
    this.to[s].copy(p);
    this.hr[s] = r;

    if (g !== undefined) {
      this.T[s === 'R' ? 'gr' : 'gl'] = g;
    }
  }
  set(o, r = 5) {
    Object.assign(this.T, BASE, { gr: this.T.gr, gl: this.T.gl }, o);
    this.rate = r;
  }
  rest(s) {
    this.move(s, W(s === 'R' ? -7.4 : 7.4, 0, -6.4), 3, 0.6);
  }
  home(r = 3) {
    this.set({}, r);
    this.lean = { x: 0, d: 0 };
    this.rest('R');
    this.rest('L');
  }
  /** la mano que tiene más cerca ese punto */
  side(p) {
    return lat(p) < -0.5 ? 'R' : lat(p) > 0.5 ? 'L' : pick(['R', 'L']);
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
    this.tip('mano', 'Su mano quedó en el suelo: golpéala');
    yield T;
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
      this.set({ tw: s === 'R' ? -0.3 : 0.3, hp: 0.3, tp: 0.35, nw: s === 'R' ? 0.35 : -0.35 }, 5);
      this.move(s, C.clone().addScaledVector(F, -2).setY(12), 7, -0.8);
      this.sfx('charge_boss', C, { pitch: 0.7, vol: 0.6 });
      this.tele('circle', C, { r: 3.7, dur: T, soft: !fin });
      yield T - 0.2;
      this.move(s, C, 34, 0.2);
      this.set({ tw: s === 'R' ? 0.35 : -0.35, hp: 0.48, tp: 0.5 }, 16);
      yield 0.2;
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
    yield T - 0.22;
    this.lean = { x: lat(p), d: d + 10.4 };
    this.leanK = 15;
    this.set({ hy: -0.5, hp: 0.75, tp: 0.85, np: -0.75, jaw: 0.75 }, 15);
    yield 0.22;
    this.T.jaw = 0;
    this.area({ shape: 'circle', pos: p, r: 4.4, dmg: 56 });
    this.blow(p, 4.2, 1.1);
    this.sfx('jaws', p, { pitch: 0.4 });
    this.leanK = 0;
    this.view(48, 0.5, 0.52, 4.6, 1.6);
    this.face_.on(p, 3.2);
    this.exposed = 2.9;
    this.tip('fauces', 'Mordió la piedra: su cabeza es el mejor blanco');
    yield 2.9;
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
      this.move(s, W(g * a, 3.4, D0), 6, -0.5);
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
        this.move(s, W(g * x, 0.7, D0), 40, 0);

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
    this.move(s, C, 14, 0.5);
    yield 0.2;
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
      this.move('R', C.clone().addScaledVector(F, -5).setY(15), 8, 0.9);
      this.tele('circle', C, { r: 3.2, dur: T, soft: !fin });
      this.sfx('chain', C, { pitch: 0.6 });
      yield T - 0.24;
      this.cu.ball(C.clone().setY(1.2), 0.24);
      this.move('R', C.clone().addScaledVector(F, -4).setY(6), 16, 0.9);
      this.set({ tw: 0.45, hp: 0.5, tp: 0.5, np: -0.6 }, 14);
      yield 0.24;
      this.area({ shape: 'circle', pos: C, r: 3.2, ...only(fin, 52) });
      this.blow(C, 3.2);
      this.ctx.zone('burn', C, { r: 1.6, dur: 3.4, dps: 14, element: 'tierra' });
      yield 0.22;
    }

    // la bola queda hundida
    this.hand.R.on(C, 2.2);
    this.tip('bola', 'La bola quedó hundida: golpéala, siente cada eslabón');
    yield 2.2;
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
        this.move('R', O.clone().addScaledVector(d, 3).setY(2.6), 30, 0.9);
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
    this.set({ hp: -0.1, tp: -0.2, np: -0.85, jaw: 0.95, hy: 0.1 }, 6);
    this.move('R', W(-8.4, 0, -7), 6, 0.6);
    this.move('L', W(8.4, 0, -7), 6, 0.6);
    yield 0.8 * this.fast;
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
      this.move(s, W(x, 9, -EDGE), 9, 0.9);
      this.tele('line', C, { dir: F, len: 22, w: 2.8, dur: T, soft: i < n - 1 });
      yield T - 0.14;
      this.move(s, C, 34, 0.9);
      this.set({ tw: s === 'R' ? 0.3 : -0.3, hp: 0.42, tp: 0.45 }, 14);
      yield 0.14;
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
  /** acude a la campana: la rompe de un puñetazo y se queda sin mano un rato */
  *campana() {
    const b = this.ear.bell;
    const p = this.inside(V(b.x, 0, b.z));
    const s = this.side(p);
    this.view(60, 0.44, 0.66, 6.6);
    this.reach(p);
    this.move(s, p.clone().setY(13), 7, 0.9);
    this.tele('circle', p, { r: 4, dur: 1.1 });
    yield 0.9;
    this.move(s, p, 34, 0.9);
    yield 0.2;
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
    this.lean = { x: lat(p), d: dep(p) + 10.4 };
    this.set({ hy: -0.5, hp: 0.75, tp: 0.9, np: -0.5, jaw: 0.35, nr: 0.2 }, 6);
    this.move('R', this.inside(W(-8, 0, -3)), 5, 0.4);
    this.move('L', this.inside(W(8, 0, -3)), 5, 0.4);
    yield 0.45;
    this.blow(p, 4);
    this.view(48, 0.5, 0.52, 4.8, 1.6);
    this.face_.on(p, 3.3);
    this.hand.R.on(this.to.R, 2.4);
    this.hand.L.on(this.to.L, 2.4);
    this.exposed = T;
    this.poise = 0;
    this.say(text || 'Cayó: golpea su cabeza');
    yield T;
    this.exposed = 0;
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
  /** cada umbral empieza igual: se yergue, ruge y tiñe el cielo */
  *rise(t, s, color) {
    this.out();
    this.mode = 'mecanica';
    this.home();
    this.view(70, 0.4, 0.84, 9.6);
    this.set({ hp: -0.1, tp: -0.15, np: -0.7, jaw: 0.95, hy: 0.12 }, 5);
    this.move('R', W(-10, 13, -9), 4, -0.8);
    this.move('L', W(10, 13, -9), 4, -0.8);
    this.sfx('boss_phase', player.pos, { pitch: 0.7 });
    this.model.uniforms.uC.value.set(color);
    const { rift } = game.titan;
    const c = new THREE.Color(color);
    rift.u.uA.value.setRGB(c.r * 0.8 + 0.08, c.g * 0.8 + 0.05, c.b * 0.8 + 0.05);
    this.ctx.shake(0.8);
    yield 0.7;
    this.sfx('brute_roar', player.pos, { pitch: 0.42, vol: 1.3 });
    this.cine.title(t, s);
    game.run?.titanPhase?.(this.gate);
    yield 1.3;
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
  /** rojo: cúpula, amuleto y cúpula otra vez */
  *gate1() {
    yield* this.rise('El juicio rojo', 'Entra en la cúpula antes de que hable', 0xff3a20);
    const spot = () => this.inside(W(rnd(-8, 8), 0, rnd(-3, 7)), 3);
    const mk = (p) => {
      const d = dome(2.5, AMBAR);
      d.position.copy(p);
      this.scene.add(d);
      this.extra.push(d);
      return d;
    };
    const wait = function* (g, d, T, label) {
      let t = 0;
      let k = 0.8;

      while (t < T) {
        t += g.dt;
        d.userData.tick(g.dt);
        g.enc.set('rojo', {
          label,
          frac: 1 - t / T,
          color: '#ff6a4a',
          tone: T - t < 1.5 ? 'peligro' : '',
        });

        if ((k -= g.dt) < 0) {
          k = 0.8;
          g.drop(g.aim(0.3), 1.7, 0.85, 24, null);
        }

        yield;
      }

      g.enc.clear('rojo');
    };
    const shot = function* (g, d) {
      const safe = flat(player.pos, d.position) < 2.7;

      if (safe) {
        // dentro, el ámbar te deja quieto mientras pasa
        player.cine = { p: player.pos.clone(), ry: player.ry };
        g.held = true;
      } else {
        g.smite(0.8);
      }

      yield* g.laser(1.7);

      if (g.held) {
        g.held = false;
        player.cine = null;
      }

      return safe;
    };
    let d = mk(spot());
    yield* wait(this, d, 4.6, 'Va a hablar');
    const a = yield* shot(this, d);
    d.removeFromParent();
    // tres amuletos: solo uno brilla de verdad
    this.say('Toma el amuleto que late. Los otros mienten');
    let got = 0;
    const good = (Math.random() * 3) | 0;
    const L = [0, 1, 2].map((i) => {
      const p = this.inside(W(-8 + i * 8, 0, rnd(-2, 7)), 2);
      const m = plasma(0.42, i === good ? AMBAR : 0xc07a30);
      return new Prop(this, m, p.setY(1.1), {
        off: true,
        tick: (q, dt) => {
          m.userData.tick(dt * (i === good ? 2.4 : 0.5));
          m.scale.setScalar(i === good ? 1 + 0.28 * Math.sin(q.t * 9) : 0.92);

          if (flat(q.pos, player.pos) < 1.4) {
            if (i === good) {
              got = 1;
              this.sfx('soul_in', q.pos);
              this.sfx('barrier_gain', q.pos);
              L.forEach((z) => !z.dead && z.quit());
            } else {
              this.ctx.fx.nova(q.pos.clone().setY(0.05), { element: 'sombra', r: 3, dur: 0.4 });
              this.sfx('explosion', q.pos);
              this.addMark(2);
              q.quit();
            }
          }
        },
      });
    });
    yield* this.palma({ n: 2 });
    this.set({ hp: -0.1, tp: -0.15, np: -0.7, jaw: 0.9 }, 5);
    d = mk(spot());
    this.say(
      got ? 'Vuelve a la cúpula: el amuleto hará el resto' : 'Aún falta el amuleto que late',
    );
    yield* wait(this, d, 5, got ? 'Lleva el amuleto a la cúpula' : 'Va a hablar otra vez');
    L.forEach((z) => !z.dead && z.quit());
    const b = yield* shot(this, d);
    d.removeFromParent();
    this.fast = 0.94;
    this.paint();

    if (a && b && got) {
      this.win('Su propia voz le volvió a la cara');
      this.cleanMarks(4);
      yield* this.open(7);
    } else {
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
    yield* this.rise(
      'El juicio azul',
      'Rompe un cubo, entra en su luz y repite la palabra',
      0x3a7cff,
    );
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
        },
      });
    });
    let aura = 0;
    let t = 0;
    let k = 1;
    let bad = 0;
    const T = 19;

    while (t < T && !aura) {
      const t0 = this.t;
      const z = zones.find((q) => flat(q.position, player.pos) < 1.9);

      if (z && !(bad > this.t)) {
        this.ctx.clearShots?.();
        const ok = yield* this.keys(5, 4.5);

        if (ok) {
          aura = 1;
          this.sfx('ward_on', player.pos);
          this.ctx.fx.barrier?.(game.hero.root, true);
          this.cine.note('La palabra te cubre');
        } else {
          bad = this.t + 1.2;
          this.addMark(1);
          this.cine.note('Palabra equivocada');
        }
      } else if ((k -= this.dt) < 0) {
        k = 1;
        this.drop(this.aim(0.3), 1.8, 0.9, 26, null);
        this.drop(this.inside(this.aim().add(V(rnd(-5, 5), 0, rnd(-5, 5)))), 1.8, 0.9, 26, null);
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
    zones.forEach((q) => q.removeFromParent());
    this.tele('cone', W(0, 0, -EDGE), { dir: F, r: 26, arc: 3, dur: 1.2 });
    yield 1.2;

    if (!aura) {
      this.smite(0.85);
    }

    yield* this.laser(1.8, { element: 'rayo' });
    this.ctx.fx.barrier?.(game.hero.root, false);
    this.fast = 0.88;
    this.paint();

    if (aura) {
      this.win('Su silencio se rompió');
      this.cleanMarks(4);
      yield* this.open(6.5);
    } else {
      this.home();
      yield 0.6;
    }
  }
  /** dorado: esfera oscura, orbe que hay que interceptar y suelo donde pesa de verdad */
  *gate3() {
    yield* this.rise('El juicio dorado', 'Rompe la esfera negra y corta el paso al orbe', 0xffc030);
    let firm = false;
    const dm = plasma(0.9, 0x7a40ff, 0xffd060, 1);
    const ds = new Prop(this, dm, this.inside(W(sgn() * 9.5, 0, 7), 1.6).setY(1.3), {
      r: 1.1,
      h: 2.2,
      hp: this.maxHp * 0.008,
      tick: (q, dt) => dm.userData.tick(dt),
      die: (q) => {
        firm = true;
        this.sfx('shatter', q.pos);
        this.cine.note('Pies firmes', 'El rugido no te moverá');
      },
    });
    let t = 0;

    while (t < 9 && !firm) {
      t += this.dt;
      this.enc.set('oro', {
        label: 'Rompe la esfera negra',
        frac: 1 - t / 9,
        color: '#ffd060',
        tone: t > 6 ? 'peligro' : '',
      });

      if (Math.random() < this.dt * 1.5) {
        this.drop(this.aim(0.3), 1.7, 0.9, 25, null);
      }

      yield;
    }

    this.enc.clear('oro');

    if (!ds.dead) {
      ds.quit();
    }

    // rugido: sin pies firmes, sales despedido y pierdes el orbe
    this.set({ hp: 0.1, tp: 0.1, np: -0.6, jaw: 1 }, 10);
    this.sfx('brute_roar', player.pos, { pitch: 0.36, vol: 1.4 });
    this.ctx.shake(0.9);
    this.ctx.fx.shockring?.(W(0, 0, -8), { r0: 2, r1: 22, dur: 0.6, element: 'tierra' });

    if (!firm) {
      player.push?.addScaledVector(F, 24);
      this.smite(0.25);
      this.addMark(2);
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
    this.say('¡Corta el paso al orbe!');

    while (!cut && !lost) {
      yield;
    }

    void orb;

    if (lost) {
      this.sfx('level_up', player.pos, { pitch: 0.5 });
      this.smite(0.5);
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
    let k = 1.6;
    const ok = yield* this.star(this.maxHp * 0.032, 15, 'Golpéalo desde el suelo dorado', {
      tick: () => {
        this.gold = flat(player.pos, C) < 3.6;
        ring.material.opacity = this.gold ? 1 : 0.45;

        if ((k -= this.dt) < 0) {
          k = 2.1;
          this.drop(this.aim(0.1), 2, 0.95, 26, null);
        }
      },
      only: () => this.gold,
    });
    ring.removeFromParent();
    edge.removeFromParent();
    this.face_.out();
    this.fast = 0.82;
    this.paint();

    if (ok) {
      this.cleanMarks(4);
      yield* this.open(7);
    } else {
      this.smite(0.6);
      this.home();
      yield 0.6;
    }
  }
  /** la balanza: media sala se hunde a cada compás mientras corre la estrella */
  *gate4() {
    yield* this.rise(
      'El corazón y la pluma',
      'Rompe su postura y pasa de plato en plato',
      0xf4e6ff,
    );
    this.set({ hy: -0.3, hp: 0.5, tp: 0.6, np: -0.6, jaw: 0.3 }, 5);
    this.lean = { x: 0, d: 6 };
    this.move('R', W(-7, 0, -5), 5, 0.6);
    this.move('L', W(7, 0, -5), 5, 0.6);
    this.face_.on(W(0, 0, -5), 3);
    this.hand.R.on(W(-7, 0, -5), 2.5);
    this.hand.L.on(W(7, 0, -5), 2.5);
    let k = 1.2;
    let s = sgn();
    const ok = yield* this.star(this.maxHp * 0.05, 22, 'Rompe su postura', {
      tick: (f) => {
        if ((k -= this.dt) < 0) {
          k = lerp(3, 2.2, f);
          s = -s;
          const g = s;
          const o = W(g * 7, 0, -11);
          this.tele('line', o, { dir: F, len: 27, w: 14, dur: 1.35 });
          this.run(
            (function* (q) {
              yield 1.35;
              q.sfx('quake', player.pos);
              q.ctx.shake(0.5);

              for (let i = 0; i < 6; i++) {
                q.ctx.fx.geyser(W(g * rnd(1, 11), 0, rnd(-7, 11)), {
                  element: 'tierra',
                  scale: 1.4,
                });
              }

              if (lat(player.pos) * g > 0.2) {
                q.smite(0.3);
                q.addMark(1);
              }
            })(this),
          );
        }
      },
    });
    this.out();
    this.fast = 0.76;
    this.paint();

    if (ok) {
      this.cleanMarks(4);
      yield* this.open(7);
    } else {
      this.blow(W(0, 0, 0), 9, 1.5);
      this.smite(0.85);
      this.home();
      yield 0.8;
    }
  }
  /** final: la sala se hunde en la arena y hay que aguantar hasta el último golpe */
  *gate5() {
    yield* this.rise('La arena reclama la sala', 'Aguanta en lo que quede de piedra', 0xff7a30);
    this.R = 13;
    this.sfx('quake', player.pos);
    const C = V(1.2, 0, 1.2);
    let t = 0;
    const T = 24;
    let k = 0.4;
    let w = 0;

    while (t < T) {
      t += this.dt;
      this.R = lerp(13, 5.6, ease(Math.min(1, t / (T * 0.85))));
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
          k = 0.95;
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
              yield 0.85;
              g.move(s, p, 32, 0.3);
              yield 0.5;
              g.move(s, W(s === 'R' ? -9 : 9, 8, -8), 5, -0.6);
            })(this),
          );
          k = 1.15;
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
          k = 1.3;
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
    this.lean = { x: 0, d: dep(p) + 10.4 };
    this.set({ hy: -0.55, hp: 0.8, tp: 0.95, np: -0.35, jaw: 0.3, nr: 0.25 }, 3);
    this.move('R', this.inside(W(-7.5, 0, -2)), 3, 0.3);
    this.move('L', this.inside(W(7.5, 0, -2)), 3, 0.3);
    this.view(46, 0.46, 0.56, 5, 1.8);
    yield 0.9;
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
    let u = 0;
    this.shot = () => ({
      p: player.pos.clone().addScaledVector(F, 11).addScaledVector(RT, 5).setY(4.4),
      l: this.cu.at('head', V()).setY(3.4),
      in: 1.1,
      fov: 36,
    });
    yield 1.5;
    hitStop(0.12);
    this.sfx('crit', p);
    this.sfx('shatter', p, { pitch: 0.5 });
    this.sfx('brute_roar', p, { pitch: 0.34 });
    this.ctx.fx.nova(p.clone().setY(0.05), { element: 'luz', r: 14, dur: 0.8 });
    game.flash = options.destellos ? 0.15 : 0.6;
    this.ctx.shake(1);
    this.set({ hy: 0, hp: -0.2, tp: -0.3, np: -0.9, jaw: 1 }, 5);
    this.lean = { x: 0, d: 0 };
    this.move('R', W(-9, 16, -10), 4, -0.8);
    this.move('L', W(9, 16, -10), 4, -0.8);
    this.shot = () => ({
      p: player.pos.clone().addScaledVector(F, 24).setY(8),
      l: W(0, 8, -14),
      in: 1.2,
      fov: 38,
    });
    yield 1.6;

    // se deshace hacia abajo, como arena de un reloj
    while (u < 3.6) {
      u += this.dt;
      this.at.y = HOME.y - u * u * 2.4;
      this.model.uniforms.uE.value = Math.max(0, 1.4 - u * 0.45);
      this.ctx.shake(0.06);

      if (Math.random() < this.dt * 16) {
        this.ctx.fx.burst('dust', W(rnd(-9, 9), 0.2, rnd(-8.5, -5)), null, 2);
      }

      const { rift } = game.titan;
      rift.u.uA.value.lerp(new THREE.Color(1.1, 0.8, 0.45), this.dt);
      yield;
    }

    this.shot = null;
    this.cine.bars(false);
    player.cine = null;
    this.dead = true;
    this.mode = 'muerto';
    this.clean();
    game.run?.giantDown?.(this);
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
      this.move(s, p, 26, 0.6);
      yield 0.2;
      this.blow(p, 3, 0.8);
      yield 0.25;
    }

    this.set({ hp: 0.2, tp: 0.4, np: -0.2, nw: 0.6, nr: 0.3 }, 3);
    this.sfx('enemy_wind', player.pos, { pitch: 1.3 });
    yield 1.1;
    this.set({ hp: 0.3, tp: 0.4, np: -0.3, nw: -0.6, nr: -0.3 }, 3);
    yield 1;
    this.set({ hp: -0.1, tp: -0.1, np: -0.8, jaw: 1, hy: 0.1 }, 6);
    yield 0.35;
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
    this.gold = false;
    this.prompt = null;
    this.leanK = 0;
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

    return super.hit(h);
  }
  animate(dt) {
    this.root.position.set(0, 0, 0);
    this.root.rotation.y = 0;

    if (!this.hand) {
      return;
    }

    if (this.mode === 'combate') {
      this.listen(dt);
    }

    const u = this.arena.userData.u;
    u.uT.value += dt * 0.6;
    u.uR.value += (this.R - u.uR.value) * (1 - Math.exp(-dt * 2.5));
    this.arena.visible = u.uR.value < 24;

    // tronco
    const b = this.body;
    const lk = 1 - Math.exp(-dt * (this.leanK || 4));
    this.lx = (this.lx || 0) + (this.lean.x - (this.lx || 0)) * lk;
    this.ld = (this.ld || 0) + (this.lean.d - (this.ld || 0)) * lk;
    b.position.copy(this.at).addScaledVector(RT, this.lx).addScaledVector(F, this.ld);
    b.position.y += Math.sin(this.t * 1.1) * 0.12;
    b.rotation.y = RY;
    b.updateMatrixWorld(true);
    const k = 1 - Math.exp(-dt * this.rate);

    for (const q in this.T) {
      this.P[q] = (this.P[q] ?? 0) + (this.T[q] - (this.P[q] ?? 0)) * k;
    }

    for (const q of ['tw', 'hw', 'nw', 'nr', 'tr', 'hr']) {
      if (!(q in this.T)) {
        this.P[q] = (this.P[q] || 0) * (1 - k);
      }
    }

    // manos: de metros de la sala a metros del modelo
    const pose = { ...this.P };

    for (const [s, m] of [
      ['R', 'mr'],
      ['L', 'ml'],
    ]) {
      const q = this.pt[s];
      q.lerp(this.to[s], 1 - Math.exp(-dt * this.hr[s]));
      const v = b.worldToLocal(q.clone()).divideScalar(S);
      pose[m + 'x'] = v.x;
      pose[m + 'y'] = v.y + 0.42;
      pose[m + 'z'] = v.z;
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
