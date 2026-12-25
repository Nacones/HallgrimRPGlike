// Vharos, el Perro de las Mil Ciegas. No ve: oye. Su piedra solo se abre cuando se estrella o cuando lo golpean sin que te haya oído.
import * as THREE from 'three';
import { NPC } from '../../core/config.js';
import { BELLS } from '../../world/egypt-rooms.js';
import { buildAnomaly, loadAnomaly } from '../anomaly-model.js';
import { createBody } from '../anomaly-body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const t1 = V();
const t2 = V();
const UP = V(0, 1, 0);
const { clamp } = THREE.MathUtils;
const rnd = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const S = 1.42;
const AMBAR = 0xffa640;
const VIO = 0x9a5cff;
const ARMOR = 0.4;
const HEAR = 0.3;

let data = null;

export async function loadVharos() {
  data ??= await loadAnomaly('vharos');
  return data;
}

// ---- poses: metros del modelo, sin escalar
const RAISE = {
  hp: 0.02,
  hy: -0.06,
  hz: -0.1,
  tp: 0.02,
  np: -0.34,
  jaw: 0.5,
  frz: -0.3,
  flz: 0.22,
  frx: -0.62,
  flx: 0.62,
};
const P = {
  olfatea: { np: -0.36, nw: 0.75, nr: 0.3, tp: 0.7, jaw: 0.02, hy: -0.26 },
  olfatea2: { np: -0.3, nw: -0.8, nr: -0.3, tp: 0.7, jaw: 0.02, hy: -0.26 },
  ruge: {
    ...RAISE,
    mrx: -1.35,
    mry: 1.5,
    mrz: 0.55,
    mlx: 1.35,
    mly: 1.5,
    mlz: 0.55,
    gr: -0.7,
    gl: -0.7,
    jaw: 0.72,
    np: -0.75,
  },
  // zarpazo derecho e izquierdo
  zdA: {
    hp: 0.2,
    tp: 0.3,
    tw: -0.75,
    hw: -0.25,
    np: -0.4,
    nw: 0.7,
    mrx: -1.45,
    mry: 1.75,
    mrz: -0.15,
    gr: -0.8,
    jaw: 0.3,
  },
  zdB: {
    hp: 0.42,
    tp: 0.62,
    tw: 0.75,
    hw: 0.3,
    np: -0.7,
    nw: -0.5,
    mrx: 0.35,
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
    jaw: 0.3,
  },
  ziB: {
    hp: 0.42,
    tp: 0.62,
    tw: -0.75,
    hw: -0.3,
    np: -0.7,
    nw: 0.5,
    mlx: -0.35,
    mly: 0.55,
    mlz: 1.55,
    gl: -0.5,
    jaw: 0.5,
    flz: 0.3,
    hz: 0.06,
  },
  // salto
  saltoA: { hy: -0.46, hz: -0.32, hp: 0.5, tp: 0.66, np: -0.85, jaw: 0.3, mrz: 0.78, mlz: 0.72 },
  saltoB: {
    hy: 0.02,
    hz: 0.1,
    hp: 0.62,
    tp: 0.1,
    np: -0.62,
    jaw: 0.6,
    mrx: -0.8,
    mry: 1.7,
    mrz: 1.35,
    mlx: 0.8,
    mly: 1.7,
    mlz: 1.35,
    gr: -0.8,
    gl: -0.8,
    frz: -0.75,
    flz: -0.6,
    fry: 0.36,
    fly: 0.42,
  },
  saltoC: {
    hy: -0.52,
    hz: 0,
    hp: 0.5,
    tp: 0.78,
    np: -0.75,
    jaw: 0.35,
    mrx: -0.6,
    mry: 0.3,
    mrz: 1.22,
    mlx: 0.6,
    mly: 0.3,
    mlz: 1.22,
    frz: -0.1,
    flz: 0.16,
    frx: -0.66,
    flx: 0.66,
  },
  // embestida
  cargaA: {
    hy: -0.34,
    hz: -0.38,
    hp: 0.42,
    tp: 0.78,
    np: -0.7,
    jaw: 0.15,
    mrz: 0.75,
    mlz: 0.95,
    frz: -0.45,
  },
  cargaB: {
    hy: -0.36,
    hz: -0.44,
    hp: 0.4,
    tp: 0.8,
    np: -0.8,
    jaw: 0.35,
    mrz: 0.95,
    mlz: 0.7,
    frz: 0.02,
  },
  // golpe contra la campana
  choque: {
    hy: -0.5,
    hz: -0.3,
    hp: -0.1,
    tp: 0.35,
    np: 0.5,
    nr: 0.5,
    jaw: 0.45,
    mrx: -1.1,
    mry: 0.36,
    mrz: 0.35,
    mlx: 1.05,
    mly: 0.36,
    mlz: 0.55,
    frx: -0.72,
    flx: 0.7,
    frz: 0.25,
    flz: 0.4,
  },
  aturdido: {
    hy: -0.62,
    hz: -0.2,
    hp: 0.3,
    tp: 0.9,
    np: -0.1,
    nr: 0.35,
    jaw: 0.3,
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
  // cadena
  cadA: {
    hp: 0.16,
    tp: 0.25,
    tw: -0.95,
    hw: -0.35,
    np: -0.35,
    nw: 0.8,
    mrx: -1.5,
    mry: 1.3,
    mrz: -0.45,
    gr: 0.9,
    jaw: 0.3,
  },
  cadB: {
    hp: 0.22,
    tp: 0.28,
    tw: 0.2,
    np: -0.45,
    mrx: -1.55,
    mry: 1.25,
    mrz: 0.75,
    gr: 0.9,
    mlx: 1.1,
    mly: 0.8,
    mlz: 0.7,
    jaw: 0.6,
  },
  // muerte
  caeA: {
    ...RAISE,
    mrx: -0.5,
    mry: 2.3,
    mrz: 0.65,
    mlx: 0.5,
    mly: 2.3,
    mlz: 0.65,
    gr: -0.4,
    gl: -0.4,
    np: 0.35,
    jaw: 0.6,
  },
  caeB: {
    hy: -0.92,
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

export class Vharos {
  constructor(scene, type, { x = 0, z = 0 } = {}) {
    const hp = 7800 * NPC.hp;
    Object.assign(this, {
      scene,
      type: 'vharos',
      label: 'Vharos, el Perro de las Mil Ciegas',
      tier: 5,
      element: 'tierra',
      kit: { ai: 'melee' },
      hp,
      maxHp: hp,
      radius: 1.35,
      height: 3.6,
      dead: false,
      removed: false,
      disposed: false,
      engaged: true,
      attacking: false,
      casting: null,
      bigT: 0,
      aware: true,
      exposed: 0,
      poise: 0,
      poiseMax: 0,
      phase: 1,
      mark: null,
      status: { burn: 0, freeze: 0, root: 0, slow: 0, blind: 0, curse: 0 },
      state: 'spawn',
      stateT: 0,
      stateD: 2.4,
      c: { mass: 9, scale: S },
      swinging: false,
      launched: false,
      ragdolling: false,
      ry: Math.PI,
      tl: [],
      /** lo último que oyó y cuán seguro está de ello (0 a 1) */
      ear: { p: V(0, 0, 4), k: 0, t: 0, bell: null },
      noise: 0,
      speed: 0,
      gap: 1,
      judge: 13,
      bells: BELLS.map(([bx, bz]) => ({ x: bx, z: bz, cd: 0, swing: 0 })),
      last: null,
      seen: {},
    });
    this.pos = V(x, 0, z);
    this.vel = V();
    this.push = V();
    this.dir = V(0, 0, 1);
    this.root = new THREE.Group();
    this.root.position.copy(this.pos);
    this.model = buildAnomaly(data, { color: VIO });
    this.body = createBody(this.model, S);
    this.root.add(this.body.group);
    scene.add(this.root);
    this.lamp = new THREE.PointLight(VIO, 9, 8, 1.8);
    this.lamp.position.set(0, 2.3, 1.2);
    this.root.add(this.lamp);
    this.body.play(
      [
        [0.01, P.caeB, 'out'],
        [0.7, P.caeB],
        [1.35, P.ruge, 'out'],
        [2.1, P.ruge],
        [2.4, {}],
      ],
      {},
    );
  }
  sfx(n, p, o) {
    this.ctx?.sfx?.(n, p || this.pos, o);
  }
  set(s, d = 0) {
    this.state = s;
    this.stateT = 0;
    this.stateD = d;
  }
  at(t, fn) {
    this.tl.push({ t, fn });
  }
  tip(id, text) {
    if (!this.seen[id]) {
      this.seen[id] = true;
      this.ctx.say?.(text);
    }
  }
  tele(shape, pos, o) {
    const h = this.ctx?.fx?.telegraph?.(shape, pos.clone(), {
      dir: this.dir,
      element: 'sombra',
      unblockable: true,
      ...o,
    });
    (this.H ??= []).push(h);
    this.sfx('telegraph');
    return h;
  }
  area(o) {
    return this.ctx.areaHit({ e: this, element: this.element, dir: this.dir, ...o });
  }
  setMark(el) {
    this.mark = el || null;
  }
  alert() {}
  stun() {}
  parried() {
    this.wound(1.6);
  }
  applyStatus(n, s) {
    if (this.dead || !(n in this.status) || /freeze|root/.test(n)) {
      return;
    }

    this.status[n] = s > 0 ? Math.max(this.status[n], s * (n === 'slow' ? 0.4 : 1)) : 0;
  }
  cancel() {
    this.tl.length = 0;
    this.act = null;
    this.attacking = false;
    this.leap = null;

    for (const h of this.H || []) {
      h?.end?.();
    }

    this.H = null;
  }

  // ---- oído
  /** algo sonó en `p`: cuanto más fuerte, más seguro está de dónde */
  hear(p, k, bell = null) {
    const e = this.ear;

    if (e.bell && !bell) {
      return;
    }

    if (k >= e.k * 0.8) {
      e.p.set(p.x, 0, p.z);
      e.k = Math.min(1, Math.max(e.k, k));
      e.t = 0;
      e.bell = bell;
    }
  }
  listen(dt) {
    const p = this.ctx.player;
    const v = Math.hypot(p.vel?.x || 0, p.vel?.z || 0);
    const A = p.act;

    if (A && A !== this.lastAct && p.alive) {
      this.lastAct = A;
      const n = A.name || '';
      this.noise = Math.min(
        1,
        this.noise + (/dash/.test(n) ? 0.42 : /parry|block/.test(n) ? 0 : 0.3),
      );
    }

    const k = v > 0.6 ? (p.stealth > 0 ? 0.1 : v / 6.5) : 0;
    this.noise = clamp(this.noise + dt * (k ? k * 0.62 - 0.16 : -0.95), 0, 1);

    if (p.alive && this.noise > HEAR) {
      this.hear(p.pos, this.noise);
    }

    const e = this.ear;
    e.t += dt;
    e.k = Math.max(0, e.k - dt * (e.bell ? 0 : 0.2));

    for (const b of this.bells) {
      b.cd = Math.max(0, b.cd - dt);
      b.swing = Math.max(0, b.swing - dt * 0.5);
    }
  }
  /** campana al alcance de la mano, o null */
  bellNear(p) {
    return (
      this.dead || this.state === 'spawn'
        ? []
        : this.bells.filter((b) => !b.cd && Math.hypot(b.x - p.x, b.z - p.z) < 2.3)
    )[0];
  }
  ring(b) {
    b.cd = 20;
    b.swing = 1;
    const p = V(b.x, 0, b.z);
    this.sfx('shield_bounce', p, { pitch: 0.42, vol: 1.3 });
    this.sfx('rune', p, { pitch: 0.5 });
    this.ctx.fx.ring(p.clone().setY(0.08), { color: AMBAR, r0: 0.5, r1: 9, dur: 1.1 });
    this.ear.bell = null;
    this.hear(p, 1, b);
    this.noise = 0;
    this.gap = Math.min(this.gap, 0.25);
    this.tip('bell', 'Va hacia la campana. Apártate de su camino');
  }

  // ---- daño
  hit(h = {}) {
    if (this.dead || this.state === 'spawn') {
      return { killed: false };
    }

    const dot = h.stagger === 0 && !h.knock;
    let k = this.exposed > 0 ? 1.15 : ARMOR;

    if (!dot && !(this.exposed > 0) && this.ear.k < 0.12 && this.state === 'move') {
      // no sabía que estabas ahí
      k = 1.7;
      this.wound(1.1);
      this.sfx('crit');
      this.ctx.fx.burst('parry', t1.copy(this.pos).setY(2), UP, 1.4);
      this.tip('ciego', 'Golpe a ciegas: si no te oye, su piedra no se cierra');
    } else if (!dot && k === ARMOR) {
      this.tip('armor', 'Su piedra aguanta. Hazlo chocar contra una campana');
    }

    this.hp = Math.max(0, this.hp - (h.dmg || 0) * k);
    this.model.uniforms.uF.value = dot ? 0.15 : k > 1 ? 0.8 : 0.3;

    if (!dot) {
      this.noise = Math.min(1, this.noise + 0.12);
      this.hear(this.ctx.player.pos, 0.6);
    }

    if (this.hp <= 0) {
      this.kill();
      return { killed: true };
    }

    const f = this.hp / this.maxHp;
    const ph = f <= 0.33 ? 3 : f <= 0.66 ? 2 : 1;

    if (ph > this.phase) {
      this.next = ph;
    }

    return { killed: false };
  }
  /** se tambalea: la grieta del pecho queda abierta */
  wound(s) {
    this.cancel();
    this.exposed = s;
    this.set('stun', s);
    this.speed = 0;
    this.body.play(
      [
        [0.14, P.choque, 'out'],
        [0.6, P.aturdido],
        [Math.max(0.7, s - 0.35), P.aturdido],
        [s, {}],
      ],
      {},
    );
  }
  kill() {
    this.dead = true;
    this.cancel();
    this.exposed = 0;
    this.set('dead');
    this.light(1);
    this.body.play(
      [
        [0.35, P.caeA, 'out'],
        [1.5, P.caeA],
        [2.1, P.caeB, 'in'],
      ],
      { hold: true },
    );
    this.sfx('enemy_die');
    this.sfx('brute_roar', this.pos, { pitch: 0.55 });
  }
  /** la sala se apaga con él en la última fase */
  light(k) {
    this.dark = k;
    this.ctx.dim?.(k);
  }

  // ---- ataques
  begin(name, dur) {
    this.cancel();
    this.act = name;
    this.last = name;
    this.attacking = true;
    this.speed = 0;
    this.set('attack', dur);
  }
  face(p, k = 1) {
    const w = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
    this.ry += wrap(w - this.ry) * k;
    this.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));
  }
  zarpazo() {
    const q = this.phase > 1 ? 0.86 : 1;
    this.begin('zarpazo', 2.35 * q);
    this.face(this.ear.p);
    const T = [0.72 * q, 1.42 * q];
    this.body.play([
      [T[0] - 0.14, P.zdA],
      [T[0] + 0.05, P.zdB, 'snap'],
      [T[0] + 0.2, P.zdB],
      [T[1] - 0.14, P.ziA],
      [T[1] + 0.05, P.ziB, 'snap'],
      [T[1] + 0.35, P.ziB],
      [2.3 * q, {}],
    ]);
    const cut = (t, dur) => {
      this.at(t - dur, () => {
        this.face(this.ear.p, 0.7);
        this.tele('cone', this.pos, { r: 5, arc: 2.1, dur, unblockable: false });
      });
      this.at(t, () => {
        this.sfx('swing_heavy', this.pos, { pitch: 0.6 });
        this.lunge = 0.12;
        this.ctx.meleeHit({
          pos: this.pos.clone(),
          dir: this.dir.clone(),
          range: 4.7,
          arc: 2.1,
          dmg: 36,
          heavy: true,
          e: this,
        });
      });
    };
    cut(T[0], 0.62 * q);
    cut(T[1], 0.55 * q);
  }
  salto() {
    const q = [1, 0.9, 0.8][this.phase - 1];
    const to = t1.copy(this.ear.p).clone();
    const B = 13.4;
    to.x = clamp(to.x, -B, B);
    to.z = clamp(to.z, -B, B);
    const A = 0.62 * q;
    const F = 0.62;
    this.begin('salto', A + F + 1.15);
    this.face(to);
    this.body.play([
      [A * 0.75, P.saltoA],
      [A, P.saltoA],
      [A + 0.2, P.saltoB, 'out'],
      [A + F - 0.1, P.saltoB],
      [A + F + 0.05, P.saltoC, 'snap'],
      [A + F + 0.55, P.saltoC],
      [A + F + 1.1, {}],
    ]);
    this.tele('circle', to, { r: 3.3, dur: A + F });
    this.at(A, () => {
      this.leap = { a: this.pos.clone(), b: to, t: 0, d: F };
      this.sfx('leap');
      this.ctx.fx.burst('dust', this.pos, null, 1.8);
    });
    this.at(A + F, () => {
      this.leap = null;
      this.sfx('slam_huge');
      this.ctx.shake(0.55);
      this.ctx.fx.burst('rocks', to.clone().setY(0.2), UP, 1.3);
      this.ctx.fx.shockring?.(to.clone(), { r0: 1, r1: 6, dur: 0.5, element: 'tierra' });
      this.area({ shape: 'circle', pos: to, r: 3.3, dmg: 58, heavy: true, unblockable: true });
    });
  }
  cadena() {
    const q = this.phase > 2 ? 0.85 : 1;
    this.begin('cadena', 2.75 * q);
    this.face(this.ear.p);
    const H = 0.95 * q;
    this.body.play([
      [H - 0.05, P.cadA],
      [H + 0.1, P.cadB, 'out'],
      [H + 0.95, P.cadB],
      [H + 1.25, P.aturdido],
      [2.7 * q, {}],
    ]);
    this.tele('ring', this.pos, { r: 6.6, r0: 2.5, dur: H + 0.12 });
    this.sfx('enemy_wind');
    this.at(H, () => {
      this.spin = 0.9;
      this.sfx('whirl', this.pos, { pitch: 0.7 });
      this.ctx.fx.whirl?.(this.pos, { r: 6, dur: 0.9, element: 'sombra' });
    });

    for (const t of [0.12, 0.5]) {
      this.at(H + t, () => {
        this.area({
          shape: 'ring',
          pos: this.pos,
          r: 6.6,
          r0: 2.5,
          dmg: 38,
          heavy: true,
          unblockable: true,
        });
        this.ctx.shake(0.25);
      });
    }

    this.tip('cadena', 'La cadena barre lejos: pégate a él o sal del círculo');
  }
  embestida(bell) {
    const q = [1, 0.88, 0.76][this.phase - 1];
    this.begin('embestida', 6);
    this.face(this.ear.p);
    const A = 0.95 * q;
    this.body.play([
      [A * 0.35, P.cargaA],
      [A * 0.65, P.cargaB],
      [A * 0.95, P.cargaA],
    ]);
    const len = bell ? Math.hypot(bell.x - this.pos.x, bell.z - this.pos.z) : 16;
    this.tele('line', this.pos, { len, w: 3, dur: A });
    this.sfx('charge_boss');
    this.at(A, () => {
      this.rush = { v: 15 + this.phase * 1.5, left: len + (bell ? 0 : 1), hit: false, bell };
      this.sfx('brute_roar', this.pos, { pitch: 0.7 });
    });
  }
  /** el juicio: media sala se hunde y luego hay que callar */
  juicio() {
    this.begin('juicio', 6.1);
    const s = Math.random() < 0.5 ? 1 : -1;
    const ctx = this.ctx;
    this.body.play([
      [0.5, P.saltoA],
      [0.95, P.ruge, 'out'],
      [2.6, P.ruge],
      [3.1, P.olfatea],
      [4.1, P.olfatea2],
      [5.2, P.olfatea],
      [6, {}],
    ]);
    ctx.say?.('El platillo cae: pasa al otro lado y quédate quieto');
    this.sfx('boss_phase', this.pos, { pitch: 0.7 });
    const c = V(s * 8.5, 0, -17);
    const line = { shape: 'line', pos: c, dir: V(0, 0, 1), len: 34, w: 17 };
    this.at(0.4, () => this.tele('line', c, { dir: line.dir, len: 34, w: 17, dur: 2.2 }));
    this.at(2.6, () => {
      this.sfx('quake', c);
      ctx.shake(0.6);

      for (let i = 0; i < 7; i++) {
        const p = V(s * rnd(1.5, 15), 0, rnd(-14, 14));
        ctx.fx.geyser?.(p, { element: 'tierra', scale: 1.3 });
        ctx.fx.burst('dust', p, null, 1.3);
      }

      this.area({ ...line, dmg: 62, heavy: true, unblockable: true });
    });
    this.at(2.9, () => {
      this.weigh = 2.2;
      this.sfx('rune', ctx.player.pos, { pitch: 0.6 });
      ctx.fx.ring(ctx.player.pos.clone().setY(0.06), { color: AMBAR, r0: 3.4, r1: 0.6, dur: 2.2 });
      ctx.say?.('Pesa tu corazón. No te muevas');
    });
    this.at(5.1, () => {
      this.weigh = 0;
      const p = ctx.player;

      if (this.noise > 0.2) {
        ctx.fx.pillar?.(p.pos.clone().setY(0.03), { color: VIO, h: 7, dur: 0.6 });
        this.sfx('thunder', p.pos);
        this.area({
          shape: 'circle',
          pos: p.pos.clone(),
          r: 2,
          dmg: 66,
          heavy: true,
          unblockable: true,
        });
        this.hear(p.pos, 1);
      } else {
        ctx.fx.pillar?.(p.pos.clone().setY(0.03), { color: AMBAR, h: 5, dur: 0.7 });
        this.sfx('barrier_gain', p.pos);
        this.wound(2.6);
      }
    });
  }
  aullido() {
    this.begin('aullido', 2.5);
    this.body.play([
      [0.4, P.saltoA],
      [0.85, P.ruge, 'out'],
      [2, P.ruge],
      [2.45, {}],
    ]);
    const { ctx } = this;
    this.at(0.8, () => {
      this.sfx('brute_roar', this.pos, { pitch: 0.5, vol: 1.3 });
      ctx.shake(0.4);

      if (this.phase > 2) {
        const n = ctx.enemies.filter((e) => !e.dead && e !== this).length;

        for (let i = n; i < 2; i++) {
          const m = ctx.spawnEnemy('momia', {
            x: (i ? 1 : -1) * 12,
            z: rnd(-4, 4),
            element: 'sombra',
          });

          if (m) {
            m.vuelta = m.aware = true;
          }
        }
      }

      const c = ctx.player.pos.clone();
      const n = 3 + this.phase * 2;

      // cepos: cierran donde pisas
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3);
        const r = i ? rnd(2, 5.5) : 0;
        const p = V(
          clamp(c.x + Math.sin(a) * r, -15, 15),
          0,
          clamp(c.z + Math.cos(a) * r, -15, 15),
        );
        const d = 0.95 + i * 0.09;
        this.tele('circle', p, { r: 1.35, dur: d });
        this.at(0.8 + d, () => {
          ctx.fx.jaws?.(p, V(0, 0, 1), { element: 'sombra', r: 1.2 });
          this.sfx('jaws', p);
          this.area({ shape: 'circle', pos: p, r: 1.35, dmg: 30, heavy: false, unblockable: true });
        });
      }
    });
  }

  // ---- bucle
  update(dt, ctx) {
    this.ctx = ctx;

    if (this.removed) {
      return;
    }

    this.stateT += dt;
    this.exposed = Math.max(0, this.exposed - dt);

    for (const k in this.status) {
      this.status[k] = Math.max(0, this.status[k] - dt);
    }

    const { body } = this;
    let turn = 0;
    let look = 0;

    if (this.dead) {
      this.model.uniforms.uE.value = Math.max(0, 1 - this.stateT / 3.2) + 0.02;

      if (this.stateT > 2 && !this.fell) {
        this.fell = true;
        this.sfx('slam_huge');
        ctx.shake(0.6);
        ctx.fx.burst('dust', this.pos, null, 2.4);
      }

      if (this.stateT > 4) {
        this.root.position.y = -((this.stateT - 4) ** 2) * 0.5;
      }

      if (this.stateT > 7) {
        this.removed = true;
      }

      this.lamp.intensity *= Math.exp(-dt * 1.4);
      body.update(dt, { camera: ctx.camera });
      return;
    }

    const ai = ctx.ai !== false && ctx.player.alive;
    this.listen(dt);

    if (this.state === 'spawn') {
      if (this.stateT > 1 && !this.said) {
        this.said = true;
        this.sfx('brute_roar', this.pos, { pitch: 0.55 });
      }

      if (this.stateT >= this.stateD) {
        this.set('move');
        this.gap = 1.2;
      }
    } else if (this.state === 'stun') {
      if (this.stateT >= this.stateD) {
        this.set('move');
        this.gap = 0.5;
        this.ear.k = 0;
        this.ear.bell = null;
      }
    } else if (this.state === 'attack') {
      for (const k of this.tl.slice()) {
        if (this.stateT >= k.t && this.tl.includes(k)) {
          this.tl.splice(this.tl.indexOf(k), 1);
          k.fn();

          if (this.state !== 'attack') {
            break;
          }
        }
      }

      if (this.rush) {
        this.charge(dt, ctx);
      }

      if (this.leap) {
        const l = this.leap;
        l.t += dt;
        const k = Math.min(1, l.t / l.d);
        this.pos.lerpVectors(l.a, l.b, k);
        this.air = Math.sin(k * Math.PI) * 3.2;
      } else {
        this.air = 0;
      }

      if (this.spin > 0) {
        this.spin -= dt;
        this.ry += dt * 13;
      }

      if (this.lunge > 0) {
        this.lunge -= dt;
        this.pos.addScaledVector(this.dir, dt * 9);
      }

      if (this.state === 'attack' && this.stateT >= this.stateD) {
        this.H = null;
        this.act = null;
        this.attacking = false;
        this.set('move');
        this.gap = [1.25, 0.95, 0.65][this.phase - 1];
      }
    } else if (ai) {
      [turn, look] = this.roam(dt, ctx);
    }

    if (this.state !== 'attack') {
      this.air = 0;
      this.rush = this.leap = null;
      this.spin = 0;
    }

    const B = 14.2;
    this.pos.x = clamp(this.pos.x, -B, B);
    this.pos.z = clamp(this.pos.z, -B, B);
    this.pos.y = 0;
    this.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));
    this.root.position.copy(this.pos).setY(this.air || 0);
    this.root.rotation.y = this.ry;
    const glow =
      this.exposed > 0 ? 1.7 + 0.5 * Math.sin(this.stateT * 14) : 0.75 + this.ear.k * 0.5;
    this.model.uniforms.uE.value += (glow - this.model.uniforms.uE.value) * (1 - Math.exp(-dt * 8));
    this.lamp.intensity = 9 * this.model.uniforms.uE.value;
    body.update(dt, {
      v: this.rush ? this.rush.v * 0.8 : this.speed,
      turn,
      look,
      camera: ctx.camera,
    });
  }
  charge(dt, ctx) {
    const r = this.rush;

    if (this.body.busy) {
      this.body.stop(0.12);
    }

    if (!r.bell) {
      // corrige un poco hacia lo que oye
      const w = Math.atan2(this.ear.p.x - this.pos.x, this.ear.p.z - this.pos.z);
      const da = wrap(w - this.ry);

      if (Math.abs(da) < 0.8) {
        this.ry += clamp(da, -0.5 * dt, 0.5 * dt);
      }
    }

    this.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));
    const s = r.v * dt;
    this.pos.addScaledVector(this.dir, s);
    r.left -= s;

    if ((r.step = (r.step || 0) - dt) < 0) {
      r.step = 0.16;
      ctx.fx.burst('dust', this.pos, null, 1);
      this.sfx('footstep_stone', this.pos, { pitch: 0.6 });
      ctx.shake(0.06);
    }

    if (!r.hit) {
      const p = ctx.player.pos;
      const front = t2.copy(this.pos).addScaledVector(this.dir, 1);

      if (Math.hypot(p.x - front.x, p.z - front.z) < 1.9) {
        const q = this.area({
          shape: 'circle',
          pos: front.clone(),
          r: 1.9,
          dmg: 54,
          heavy: true,
          unblockable: true,
        });
        r.hit = q !== 'miss' && q !== 'dodged';
      }
    }

    // se estrella con una campana, lo haya llamado o no
    const b = this.bells.find((q) => Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 1.9);

    if (b) {
      this.rush = null;
      b.cd = 24;
      b.swing = 1.6;
      this.ear.bell = null;
      this.ear.k = 0;
      const p = V(b.x, 1.6, b.z);
      this.sfx('shield_bounce', p, { pitch: 0.3, vol: 1.5 });
      this.sfx('guard_break', p);
      ctx.shake(0.7);
      ctx.slowmo(0.35);
      ctx.fx.burst('sparks', p, UP, 2.4);
      ctx.fx.ring(p.clone().setY(0.08), { color: AMBAR, r0: 0.6, r1: 7, dur: 0.8 });
      this.wound(5.2);
      ctx.say?.('¡Se abrió! Golpea ahora');
      return;
    }

    const wall = Math.max(Math.abs(this.pos.x), Math.abs(this.pos.z)) > 13.9;

    if (r.left <= 0 || wall) {
      this.rush = null;
      this.ear.bell = null;

      if (wall) {
        this.sfx('slam_huge');
        ctx.shake(0.4);
        ctx.fx.burst('rocks', t2.copy(this.pos).setY(1.4), UP, 1);
        this.wound(1.9);
      } else {
        this.stateD = this.stateT + 0.55;
        this.body.play([
          [0.2, P.saltoC, 'out'],
          [0.55, {}],
        ]);
      }
    }
  }
  /** camina hacia el último ruido; si no oye nada, olfatea y ronda */
  roam(dt, ctx) {
    const e = this.ear;

    if (this.next) {
      this.phase = this.next;
      this.next = 0;

      if (this.phase === 3) {
        this.light(0.42);
        ctx.say?.('Apagó la sala. Ahora los dos están ciegos');
      }

      this.judge = 5;
      this.aullido();
      return [0, 0];
    }

    this.gap -= dt;
    this.judge -= dt;
    let to = e.p;
    const sure = e.k > 0.12 || e.bell;

    if (!sure) {
      if (!this.goal || Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) < 1.4) {
        if (!this.sniff) {
          this.sniff = 2;
          this.body.play([
            [0.5, P.olfatea],
            [1, P.olfatea],
            [1.45, P.olfatea2],
            [1.95, P.olfatea2],
          ]);
          this.sfx('enemy_wind', this.pos, { pitch: 1.4, vol: 0.6 });
          this.tip('quieto', 'No te ve. Si te quedas quieto, te pierde');
        }

        this.sniff -= dt;
        this.speed *= Math.exp(-dt * 8);

        if (this.sniff > 0) {
          return [0, 0];
        }

        this.sniff = 0;
        this.goal = V(rnd(-10, 10), 0, rnd(-10, 10));
      }

      to = this.goal;
    } else {
      this.goal = null;
      this.sniff = 0;
    }

    const dx = to.x - this.pos.x;
    const dz = to.z - this.pos.z;
    const d = Math.hypot(dx, dz) || 0.01;
    const da = wrap(Math.atan2(dx, dz) - this.ry);
    const rate = (sure ? 3 + this.phase * 0.4 : 1.6) * dt;
    this.ry += clamp(da, -rate, rate);

    if (this.gap <= 0 && Math.abs(da) < 0.5) {
      if (this.phase > 1 && this.judge <= 0 && !e.bell) {
        this.judge = this.phase > 2 ? 19 : 23;
        this.juicio();
        return [0, 0];
      }

      if (e.bell) {
        this.embestida(e.bell);
        return [0, 0];
      }

      if (e.k > 0.4) {
        const o =
          d < 4.4
            ? ['zarpazo', 'zarpazo', 'cadena', 'salto']
            : d < 8
              ? ['salto', 'embestida', 'cadena']
              : ['embestida', 'embestida', 'salto'];

        if (this.phase > 2) {
          o.push('aullido');
        }

        const l = o.filter((n) => n !== this.last || n === 'zarpazo');
        this[l[(Math.random() * l.length) | 0]]();
        return [0, 0];
      }
    }

    const want = Math.abs(da) > 1 ? 0.4 : d < 2.6 ? 0 : sure ? 4.4 + this.phase * 0.7 : 1.9;
    this.speed += (want - this.speed) * (1 - Math.exp(-dt * 4));
    this.pos.addScaledVector(t2.set(Math.sin(this.ry), 0, Math.cos(this.ry)), this.speed * dt);

    if (sure && d < 2.6 && e.k <= 0.4) {
      e.k = Math.max(0, e.k - dt * 0.6);
    }

    return [clamp(da, -1, 1), clamp(da, -0.6, 0.6)];
  }
  dispose() {
    if (this.disposed) {
      return;
    }

    this.disposed = this.removed = true;
    this.ctx?.dim?.(1);
    this.root.removeFromParent();
    this.model.dispose();
  }
}

export const createVharos = (scene, type, o) => new Vharos(scene, type, o);
