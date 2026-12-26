// ANOMALÍA: jefe gigante. Aquí vive el combate: guion de ataques, ventanas cuerpo a cuerpo en sus manos, brazos que se quiebran, asalto al núcleo, tres fases, remate y cámara.
// Los ataques son generadores: `yield s` espera s segundos de juego; `yield` espera un fotograma. Las manos y el núcleo son blancos con la misma interfaz que un enemigo.
import { NPC, toughness } from '../../core/config.js';
import * as THREE from 'three';
import { Colossus, F, RT, UP } from './titan-body.js';
import { ECO } from '../shared/ground.js';
import { guide } from '../shared/guide.js';
import { createRift } from '../../world/rift.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const rnd = (a, b) => a + Math.random() * (b - a);
const PI = Math.PI;
const TAU = PI * 2;
const FAR = 9999;
const EDGE = 9;
const sgn = () => (Math.random() < 0.5 ? -1 : 1);
/** z hacia la cámara medido desde el cuerpo: el borde de la plataforma está en ZE */

export const TITAN = {
  hp: 20000,
  dmg: {
    palma: 44,
    barrido: 40,
    puno: 34,
    garra: 38,
    rayo: 13,
    palmada: 48,
    roca: 26,
    vacio: 46,
    agarre: 58,
    colapso: 40,
    eco: 26,
  },
  phases: [1, 0.66, 0.33],
};

class Limb {
  constructor(B, side, kind = 'mano') {
    Object.assign(this, {
      B,
      side,
      kind,
      type: 'anomalia_' + kind,
      label: 'Anomalía',
      tier: 5,
      limb: true,
      fixed: true,
      off: true,
      hp: 1,
      maxHp: 1,
      radius: 2.0,
      height: 2.2,
      dead: false,
      removed: false,
      state: 'move',
      stateT: 9,
      status: { burn: 0, freeze: 0, root: 0, slow: 0, blind: 0, curse: 0 },
      mark: null,
      exposed: 0,
      aware: true,
      g: 0,
      G: 1,
      k: 1,
    });
    this.pos = V(FAR, 0, FAR);
    this.vel = V();
    this.dir = F.clone();
    this.root = new THREE.Group();
    this.at = V(FAR, 0, FAR);
  }
  get element() {
    return this.B.element;
  }
  get phase() {
    return this.B.phase;
  }
  on(p, r = 2, k = 1) {
    this.off = false;
    this.at.copy(p).setY(0);
    this.pos.copy(this.at);
    this.radius = r;
    this.k = k;
    this.root.position.copy(this.pos);
  }
  out() {
    this.off = true;
    this.at.set(FAR, 0, FAR);
    this.pos.copy(this.at);
    this.exposed = 0;
    this.vel.set(0, 0, 0);
  }
  setMark(e) {
    this.mark = e;
  }
  applyStatus(n, s) {
    if (n === 'curse' || n === 'burn') {
      this.status[n] = Math.max(this.status[n], s);
    }
  }
  stun() {}
  parried() {
    this.B.onParry(this);
  }
  hit(h) {
    if (!this.off) {
      this.B.take(h, this);
    }

    return { killed: false };
  }
  update(dt) {
    for (const k in this.status) {
      if (this.status[k] > 0) {
        this.status[k] -= dt;
      }
    }

    this.vel.set(0, 0, 0);
    this.pos.copy(this.at);
    this.root.position.copy(this.at);
  }
  dispose() {
    this.root.removeFromParent();
    this.removed = true;
  }
}

export function createTitan(X) {
  const { renderer, scene, room, camera, P, CAM, fx, ui, sfx, shake, enemies, hitStop } = X;
  const c = new Colossus(scene, room.tex.stone);
  const rift = createRift(room);
  scene.add(rift.g);
  rift.sky.position.copy(F).multiplyScalar(-54).setY(-8);
  const SKY = { y: -8 };
  const cine = ui.cine;
  let B = null;

  const show = (v) => {
    c.setVisible(v);
    rift.g.visible = v;
  };

  show(false);
  const orient = (f, u) => c.Q(f, u);
  const lat = (p) => p.x * RT.x + p.z * RT.z;
  const dep = (p) => p.x * F.x + p.z * F.z;
  const W = (x, y, d) => V().addScaledVector(RT, x).addScaledVector(F, d).setY(y); // coordenadas de plataforma: x lateral, d profundidad (+ hacia la cámara)

  class Boss {
    constructor(ctx, o = {}) {
      Object.assign(this, {
        ctx,
        type: 'anomalia',
        label: 'Anomalía',
        titan: true,
        tier: 5,
        off: true,
        fixed: true,
        hp: TITAN.hp,
        maxHp: TITAN.hp * NPC.god * toughness()[0],
        radius: 0,
        height: 4,
        dead: false,
        removed: false,
        state: 'move',
        stateT: 9,
        status: {},
        mark: null,
        phase: 1,
        element: 'sombra',
        exposed: 0,
        ward: false,
        aware: true,
        poise: 0,
        poiseMax: 100,
        co: [],
        H: [],
        t: 0,
        last: '',
        hist: [],
        sp: 1,
        busy: false,
        mode: 'intro',
        prompt: null,
        cam: null,
        qte: null,
        rocks: [],
        echoes: 0,
        n: 0,
        asaltos: 0,
      });
      this.pos = V(FAR, 0, FAR);
      this.vel = V();
      this.dir = F.clone();
      this.root = new THREE.Group();
      this.hands = { [-1]: new Limb(this, -1), 1: new Limb(this, 1) };
      this.fore = {
        [-1]: new Limb(this, -1, 'brazo'),
        1: new Limb(this, 1, 'brazo'),
      };
      this.head = new Limb(this, 0, 'rostro');
      this.limbs = [this.hands[-1], this.hands[1], this.fore[-1], this.fore[1], this.head];

      for (const s of [-1, 1]) {
        this.hands[s].G = this.gauge();
      }

      this.broken = { [-1]: false, 1: false };
      c.reset();
      show(true);
      rift.u.uOpen.value = 1;
      rift.u.uK.value = 0.72;
      rift.u.uA.value.setRGB(0.62, 0.42, 1.55);
      rift.u.uB.value.setRGB(1.9, 0.95, 0.34);
      CAM.fogT = 1;

      if (o.phase > 1) {
        this.setPhase(o.phase, true);
      }

      this.brain = this.run(this.main(o));
    }
    gauge() {
      return this.maxHp * (0.1 + 0.02 * this.asaltos);
    }
    // ---------------- motor de guiones
    run(g, tag = 'atk') {
      const o = { g, w: 0, tag, done: false };
      this.co.push(o);
      return o;
    }
    *all(...gs) {
      const L = gs.map((g) => this.run(g));

      while (L.some((o) => !o.done)) {
        yield;
      }
    }
    stopAll(tag = 'atk') {
      for (const o of this.co) {
        if (o.tag === tag) {
          o.done = true;
        }
      }

      for (const h of this.H) {
        h?.end?.();
      }

      this.H.length = 0;
      this.beam?.end?.();
      this.beam = null;

      for (const r of this.rocks) {
        if (r.e) {
          r.e.over = null;
        }
      }

      this.rocks.length = 0;
      this.void?.end?.();
      this.void = null;

      for (const s of [-1, 1]) {
        c.arm[s].amp = 0;
      }
    }
    interrupt(g) {
      this.stopAll();
      this.release();

      for (const l of this.limbs) {
        l.out();
      }

      this.brain = this.run(this.main({ first: g }));
    }
    release() {
      if (this.held) {
        this.held = false;
        P.cine = null;
      }

      this.qte = null;
      this.shot = null;
      guide.unpoint('mano-1');
      guide.unpoint('mano1');
      cine.qte(null);
      cine.bars(false);
    }
    tick(dt) {
      for (const o of this.co.slice()) {
        if (o.done) {
          continue;
        }

        o.w -= dt;
        let n = 0;

        while (o.w <= 1e-6 && !o.done && n++ < 8) {
          const r = o.g.next();

          if (r.done) {
            o.done = true;
            break;
          }

          if (typeof r.value === 'number') {
            o.w += r.value;
          } else {
            o.w = 0;
            break;
          }
        }
      }

      this.co = this.co.filter((o) => !o.done);
    }
    // ---------------- utilidades
    tele(shape, pos, o) {
      const h = fx.telegraph(shape, pos, {
        unblockable: true,
        element: this.element,
        ...o,
      });
      this.H.push(h);

      if (this.H.length > 24) {
        this.H.shift();
      }

      return h;
    }
    area(o) {
      return this.ctx.areaHit({
        e: this,
        heavy: true,
        unblockable: true,
        ...o,
        dmg: o.dmg,
      });
    }
    glow(s, v) {
      this.gT = this.gT || {};
      this.gT[s] = v;
    }
    aim(lead = 0.25) {
      const p = this.ctx.player.pos;
      const v = P.vel;
      return V(p.x + v.x * lead, 0, p.z + v.z * lead);
    }
    keep(p, m = 1.2) {
      const b = 13 - m;
      p.x = clamp(p.x, -b, b);
      p.z = clamp(p.z, -b, b);
      const d = -dep(p) - (EDGE - m);

      if (d > 0) {
        p.addScaledVector(F, d);
      }

      return p;
    }
    /** pose de una mano plantada con la palma en C: los dedos siguen la línea del brazo */
    plant(s, C, o = {}) {
      const S = c.arm[s].S;
      const f = V(C.x - S.x, 0, C.z - S.z)
        .normalize()
        .lerp(F, 0.35)
        .normalize();

      if (o.f) {
        f.copy(o.f);
      }

      const fist = o.c > 0.6;
      return {
        p: V()
          .copy(C)
          .addScaledVector(f, fist ? -2.6 : -2.9)
          .setY(fist ? 1.35 : 0.85),
        q: orient(
          V()
            .copy(f)
            .setY(fist ? -0.1 : -0.03),
          UP,
        ),
        c: o.c ?? 0.1,
        sp: o.sp ?? 1,
      };
    }
    lift(s, C, h = 11, o = {}) {
      const S = c.arm[s].S;
      const f = V(C.x - S.x, 0, C.z - S.z)
        .normalize()
        .lerp(F, 0.35)
        .normalize();
      const fist = o.c > 0.6;
      return {
        p: V()
          .copy(C)
          .addScaledVector(f, fist ? -2 : -2.6)
          .setY(h),
        q: orient(
          V()
            .copy(f)
            .setY(fist ? 0.35 : 0.55),
          V().copy(UP).addScaledVector(f, -0.45),
        ),
        c: o.c ?? 0.02,
        sp: o.sp ?? 1,
      };
    }
    free(s) {
      return !this.broken[s];
    }
    side(p = P.pos) {
      let s = lat(p) < -1 ? -1 : lat(p) > 1 ? 1 : sgn();

      if (this.broken[s]) {
        s = -s;
      }

      return s;
    }
    impact(p, r = 3.4, k = 1) {
      fx.burst('stone', V(p.x, 0.1, p.z), null, 2.2 * k);
      fx.burst('dust', V(p.x, 0.1, p.z), null, 2.2 * k);
      fx.decal('crack', V(p.x, 0, p.z), r * 1.5);
      fx.nova(V(p.x, 0.05, p.z), { element: 'sombra', r: r * 1.25, dur: 0.42 });
      fx.ring(V(p.x, 0.06, p.z), {
        color: 0xc9b4ff,
        r0: r * 0.5,
        r1: r * 1.9,
        dur: 0.5,
      });
      sfx('slam_huge', p, { pitch: 0.8, vol: 1 });
      shake(0.85 * k);
      room.pulseLight(V(p.x, 2, p.z), 0xb79cff, 26 * k, 0.35);
      room.shakeDust?.(1);
    }
    /** abre una ventana: la mano queda clavada y se puede golpear */
    *window(s, C, T, o = {}) {
      const l = this.hands[s];
      l.on(C, o.r || 2.05, o.k || 1);
      this.glow(s, 1.9);
      this.hint('mano', 'Su mano está clavada: ¡golpéala!');
      guide.point('mano' + s, C.clone().setY(0), {
        kind: 'golpea',
        r: 2.3,
        h: 3.4,
        label: 'Golpea la mano',
      });
      let t = 0;
      const a = c.arm[s];
      a.amp = 0.03;

      while (t < T) {
        t += this.dt;
        a.amp = t > T - 0.5 ? 0.09 : 0.03;
        yield;
      }

      guide.unpoint('mano' + s);
      a.amp = 0;
      l.out();
      this.glow(s, 1);
    }
    hint(id, t) {
      if (this.hs?.[id]) {
        return;
      }

      (this.hs = this.hs || {})[id] = 1;
      cine.hint(t);
    }
    look(d, el, w, y = 7.4, k = 2.0) {
      this.cam = { d, el, w, y, k };
    }
    roar(v = 1) {
      c.body.go(0.35, { jaw: 1, hl: -0.22 }, 'out');
      sfx('brute_roar', V(), { pitch: 0.42, vol: v });
      sfx('boss_phase', V(), { pitch: 0.6, vol: 0.8 * v });
      c.shake = 1;
      shake(0.9 * v);
      room.scare?.(P.pos, 30);
    }
    // ---------------- daño
    take(h, l) {
      if (this.dead || this.mode === 'evento' || this.mode === 'vencido') {
        return;
      }

      const d = h.dmg * l.k;
      this.hp -= d;
      const g = l.side < 0 ? 1 : l.side > 0 ? 2 : 3;
      c.u.uFl.value.setComponent(
        g,
        Math.min(1, c.u.uFl.value.getComponent(g) + (h.stagger === 0 ? 0.12 : h.heavy ? 0.9 : 0.5)),
      );

      if (l.side && l.kind === 'mano' && !this.broken[l.side]) {
        const H = this.hands[l.side];
        H.g += d;

        if (H.g >= H.G) {
          this.pendBreak = l.side;
        }
      }

      const lim = this.phase < 3 ? TITAN.phases[this.phase] * this.maxHp : 0;

      if (this.hp <= lim) {
        this.hp = lim;

        if (this.phase < 3) {
          this.pendPhase = this.phase + 1;
        } else {
          this.pendEnd = true;
        }
      }
    }
    onParry(l) {
      if (!l.side) {
        return;
      }

      const H = this.hands[l.side];
      H.g += H.G * 0.22;
      cine.hint('¡Parada perfecta! El brazo cede');
    }
    // ---------------- cerebro
    *main(o = {}) {
      if (o.first) {
        yield* o.first;
      } else if (o.short) {
        yield* this.introShort();
      } else {
        yield* this.intro();
      }

      if (this.dead) {
        return;
      }

      this.mode = 'combate';

      for (;;) {
        this.busy = true;
        const m = this.pick();
        this.last = m;
        this.hist.push(m);

        if (this.hist.length > 2) {
          this.hist.shift();
        }

        this.n++;
        yield* this[m]();
        this.busy = false;
        const s = [0.75, 0.5, 0.32][this.phase - 1];
        c.body.go(0.8, {
          lean: 0.15,
          yaw: 0,
          roll: 0,
          y: 3.9,
          f: 0,
          jaw: 0,
          hl: 0,
        });
        yield s;
      }
    }
    pick() {
      const d = dep(P.pos);
      const both = !this.broken[-1] && !this.broken[1];
      const L = {
        palma: 3,
        punos: both ? 2.4 : 0,
        barrido: d > -4 ? 2.2 : 1,
        garra: 1.8,
        rayo: both ? 1.7 : 0,
        palmada: both ? 1.6 : 0,
        lluvia: both ? 1.5 : 0.8,
      };

      if (this.phase > 1) {
        L.vacio = 1.7;
        L.agarre = 2;
      }

      if (this.phase > 2) {
        L.colapso = both ? 2.4 : 0;
      }

      for (const h of this.hist) {
        if (L[h]) {
          L[h] *= h === this.last ? 0 : 0.35;
        }
      }

      if (this.n === 0) {
        return 'palma';
      }

      if (this.n === 1) {
        return 'barrido';
      }

      let S = 0;

      for (const k in L) {
        S += L[k];
      }

      let r = Math.random() * S;

      for (const k in L) {
        if ((r -= L[k]) <= 0) {
          return k;
        }
      }

      return 'palma';
    }
    // ---------------- ataques
    *palma(o = {}) {
      const s = o.s || this.side();
      const H = c.hand(s);
      const sp = this.sp;
      this.look(60, 0.43, 0.74, 7.6);
      const L = this.lift(s, this.aim(), 12.5);
      H.go(0.62 * sp, L, 'io', 2);
      c.body.go(0.6 * sp, { lean: -0.06, yaw: -s * 0.16, hl: 0.1 });
      sfx('charge_boss', P.pos, { pitch: 0.7, vol: 0.7 });
      yield 0.5 * sp;
      const C = this.keep(this.aim(0.1));
      const T = 1.05 * sp;
      const h = this.tele('circle', C, { r: 3.5, dur: T });
      let t = 0;

      while (t < T - 0.42) {
        t += this.dt;
        const k = 1 - Math.exp(-this.dt * 5);
        this.keep(C.lerp(this.aim(0.12), k));
        h.pos.copy(C);
        H.c.p.lerp(this.lift(s, C, 12.8 + t).p, k);
        yield;
      }

      H.go(0.4, this.plant(s, C, { c: 0.06 }), 'slam');
      c.body.go(0.38, { lean: 0.3, yaw: s * 0.1 }, 'in2');
      yield 0.4;
      this.area({ shape: 'circle', pos: C, r: 3.5, dmg: TITAN.dmg.palma });
      this.impact(C, 3.5);
      c.kick(5);

      if (this.phase > 1) {
        this.echo(C, 3.7);
      }

      this.run(this.window(s, C, 2.5 - 0.2 * this.phase));
      this.look(48, 0.5, 0.52, 5.4, 1.6);
      yield 2.5 - 0.2 * this.phase;
      c.rest(s, 0.9);
    }
    /** eco: el tiempo tartamudea y el golpe se repite */
    echo(C, r) {
      const p = C.clone();
      this.run(
        (function* (B) {
          yield 0.35;
          c.glitch = 0.3;
          B.tele('circle', p, { r, dur: 0.95, element: 'rayo', soft: true });
          B.hint('eco', 'Los golpes dejan un eco: no te quedes en el mismo sitio');
          yield 0.95;

          if (B.dead) {
            return;
          }

          B.area({
            shape: 'circle',
            pos: p,
            r,
            dmg: TITAN.dmg.eco * 0.4,
            heavy: false,
          });
          fx.nova(p.clone().setY(0.05), {
            element: 'sombra',
            r: r * 1.15,
            dur: 0.4,
          });
          fx.pillar(p.clone().setY(0.03), { color: 0xb79cff, h: 6, dur: 0.5 });
          sfx('reaction_eclipse', p, { vol: 0.5 });
          shake(0.35);
        })(this),
        'eco',
      );
    }
    *barrido() {
      const s = this.broken[1] ? -1 : this.broken[-1] ? 1 : sgn();
      const H = c.hand(s);
      const sp = this.sp;
      const D = clamp(dep(P.pos), -4.5, 8);
      const a = s * 15;
      const b = -s * 12.5;
      this.look(62, 0.47, 0.66, 6.4);
      const Q0 = orient(
        V().copy(F).setY(-0.06),
        V().copy(RT).multiplyScalar(s).addScaledVector(UP, 0.22),
      );
      H.go(0.8 * sp, { p: W(a, 2.6, D - 3), q: Q0, c: 0.12, sp: 0.3 }, 'io', 3);
      c.body.go(0.8 * sp, { yaw: s * 0.22, lean: 0.2, roll: -s * 0.06 });
      yield 0.55 * sp;
      const A = W(a, 0.03, D);
      this.tele('line', A, {
        dir: V().copy(RT).multiplyScalar(-s),
        len: 28,
        w: 7.4,
        dur: 1.0 * sp,
      });
      sfx('whirl', P.pos, { pitch: 0.5, vol: 0.8 });
      yield 0.72 * sp;
      H.go(0.22, { p: W(a + s * 2.5, 2.2, D - 3) }, 'out');
      yield 0.24;
      const T = 0.95;
      H.go(T, { p: W(b, 1.5, D - 3) }, 'io');
      c.body.go(T, { yaw: -s * 0.26, roll: s * 0.05 }, 'io');
      sfx('charge_boss', P.pos, { pitch: 1.2 });
      let hit = false;
      let t = 0;
      let k = 0;

      while (t < T) {
        t += this.dt;
        const x = lat(H.c.p);

        if (!hit && Math.abs(lat(P.pos) - x) < 1.9 && Math.abs(dep(P.pos) - D) < 3.9) {
          const q = W(x, 0, dep(P.pos));

          if (
            this.ctx.areaHit({
              e: this,
              shape: 'circle',
              pos: q,
              r: 2.4,
              dmg: TITAN.dmg.barrido,
              heavy: true,
              unblockable: true,
            }) !== 'dodge'
          ) {
            hit = true;
          }
        }

        if ((k -= this.dt) < 0) {
          k = 0.05;
          fx.burst('dust', W(x, 0.1, D + rnd(-3, 3)), null, 1.2);
          fx.burst('sparks', W(x, 0.2, D + rnd(-3, 3)), V().copy(RT).multiplyScalar(-s), 0.8);
        }

        shake(0.03);
        yield;
      }

      const C = this.keep(W(b * 0.92, 0, D), 2);
      H.go(
        0.3,
        this.plant(s, C, {
          c: 0.16,
          f: V()
            .copy(F)
            .addScaledVector(RT, -s * 0.45)
            .normalize(),
        }),
        'in2',
      );
      yield 0.3;
      shake(0.4);
      fx.burst('stone', C, null, 1.4);
      sfx('rocks', C);
      this.look(50, 0.5, 0.5, 5.2);
      yield* this.window(s, C, 2.1);
      c.rest(s, 1);
    }
    *punos() {
      const n = 3 + this.phase;
      const sp = this.sp;
      this.look(58, 0.47, 0.66, 6.6);
      let s = this.side();
      let C;
      const up = (q) =>
        c.hand(q).go(0.42 * sp, { ...this.lift(q, this.aim(), 11, { c: 1 }) }, 'io', 1);
      up(1);
      up(-1);
      yield 0.45 * sp;

      for (let i = 0; i < n; i++) {
        const fin = i === n - 1;
        const q = s;
        C = this.keep(this.aim(0.32));
        const T = (fin ? 0.82 : 0.6) * sp;
        // solo el último puño castiga; los demás marcan el ritmo
        this.tele('circle', C, { r: fin ? 3.3 : 2.7, dur: T, soft: !fin });
        c.hand(q).go(T - 0.2, this.lift(q, C, fin ? 13.5 : 10.5, { c: 1 }), 'io');
        c.body.go(T - 0.2, { yaw: -q * 0.12, lean: -0.02 });
        yield T - 0.2;
        c.hand(q).go(0.2, this.plant(q, C, { c: 1, sp: 0 }), 'in');
        c.body.go(0.2, { yaw: q * 0.14, lean: 0.26 }, 'in2');
        yield 0.2;
        this.area({
          shape: 'circle',
          pos: C,
          r: fin ? 3.3 : 2.7,
          dmg: TITAN.dmg.puno * (fin ? 1.35 : ECO),
          heavy: fin,
        });
        this.impact(C, fin ? 3.3 : 2.5, fin ? 1 : 0.6);
        c.kick(fin ? 5 : 2.5);

        if (this.phase > 2 && i % 2) {
          this.echo(C, 2.9);
        }

        if (fin) {
          this.look(48, 0.5, 0.5, 5.2);
          c.rest(-q, 1);
          yield* this.window(q, C, 2.7, { r: 1.9 });
          c.rest(q, 0.9);
        } else {
          const w = q;
          this.run(
            (function* (B) {
              yield 0.12;
              c.hand(w).go(0.4 * sp, B.lift(w, B.aim(), 10.5, { c: 1 }), 'io');
            })(this),
          );
          s = -s;
          yield 0.1 * sp;
        }
      }
    }
    *garra() {
      const s = this.side();
      const H = c.hand(s);
      const sp = this.sp;
      const dir = V().copy(F).negate();
      const X0 = clamp(lat(P.pos), -8, 8);
      this.look(60, 0.47, 0.66, 6.6);
      const far = 10.5 - Math.abs(X0) * 0.45;
      const base = W(X0, 0, far);
      H.go(
        0.7 * sp,
        {
          p: W(X0, 9, far - 5),
          q: orient(V().copy(F).setY(-0.35), V().copy(UP).addScaledVector(F, 0.35)),
          c: 0.3,
          sp: 1.3,
        },
        'io',
        3,
      );
      yield 0.45 * sp;
      const lanes = [-3.1, -1.05, 1.05, 3.1];
      const len = far + EDGE - 0.6;

      for (const l of lanes) {
        this.tele('line', W(X0 + l, 0.03, far), {
          dir,
          len,
          w: 1.25,
          dur: 1.0 * sp,
        });
      }

      this.hint('garra', 'Cabes entre los surcos de sus dedos');
      yield 0.72 * sp;
      const Q1 = orient(V().copy(F).setY(-0.75).normalize(), V().copy(UP).addScaledVector(F, 0.8));
      H.go(0.26, { p: W(X0, 4.6, far - 3.6), q: Q1, c: 0.42 }, 'in');
      yield 0.26;
      shake(0.6);
      fx.burst('stone', base, null, 1.6);
      sfx('jaws', base, { pitch: 0.6 });
      const T = 0.62;
      H.go(T, { p: W(X0, 4.2, -EDGE + 1.0) }, 'in2');
      c.body.go(T, { lean: -0.05, f: -1 }, 'io');
      let t = 0;
      let k = 0;
      let hit = false;

      while (t < T) {
        t += this.dt;
        const d = dep(H.c.p) + 3;

        if (
          !hit &&
          Math.abs(dep(P.pos) - d) < 2 &&
          lanes.some((l) => Math.abs(lat(P.pos) - X0 - l) < 1.0)
        ) {
          hit = true;
          this.area({
            shape: 'circle',
            pos: P.pos.clone().addScaledVector(F, 0.4),
            r: 1.4,
            dmg: TITAN.dmg.garra,
          });
        }

        if ((k -= this.dt) < 0) {
          k = 0.04;

          for (const l of lanes) {
            const q = W(X0 + l, 0.1, d);
            fx.burst('sparks', q, dir, 0.8);
            fx.burst('dust', q, null, 0.8);
          }
        }

        shake(0.05);
        yield;
      }

      for (const l of lanes) {
        fx.fissure?.(W(X0 + l, 0, far), dir, {
          element: 'sombra',
          len,
          dur: 2.4,
        });
      }

      if (this.phase > 1) {
        for (const l of lanes) {
          for (let i = 0; i < 4; i++) {
            this.ctx.zone('curse', W(X0 + l, 0, far - 2 - (i * len) / 4.4), {
              r: 1.0,
              dur: 3.2,
              dps: 16,
              element: 'sombra',
            });
          }
        }
      }

      const C = this.keep(W(X0, 0, -EDGE + 3.4), 1.5);
      H.go(0.3, this.plant(s, C, { c: 0.55, f: F }), 'io');
      c.body.go(0.6, { f: 0, lean: 0.2 });
      yield 0.3;
      this.look(50, 0.48, 0.55, 6);
      yield* this.window(s, C, 2.4);
      c.rest(s, 0.9);
    }
    *rayo() {
      const sp = this.sp;
      const hx = 7.6;
      this.look(62, 0.42, 0.68, 7);
      const G = {};

      for (const s of [-1, 1]) {
        G[s] = W(s * hx, 0, -EDGE + 3);
        c.hand(s).go(0.7, this.plant(s, G[s], { c: 0.5, f: F }), 'in2', 5);
      }

      c.body.go(0.8, { lean: 0.22, f: 1.4, y: 3.4 });
      yield 0.72;

      for (const s of [-1, 1]) {
        fx.burst('stone', G[s], null, 1.4);
        this.hands[s].on(G[s], 2.0, 0.85);
        this.glow(s, 1.9);
        c.arm[s].amp = 0.02;
      }

      shake(0.6);
      sfx('slam_huge', G[1], { pitch: 1.1 });
      this.hint('rayo', 'Mientras dispara no puede soltarse: ¡castiga sus manos!');
      c.body.go(1.1, { coreK: 3.4, jaw: 0.5 }, 'in2');
      sfx('blackhole', V(), { pitch: 1.2, vol: 0.9 });
      let ang = (lat(P.pos) > 0 ? -1 : 1) * 0.62;
      const org = () => c.coreP;
      const O = W(0, 0, -EDGE);
      this.tele('line', O, {
        dir: V(Math.sin(PI / 4 + ang), 0, Math.cos(PI / 4 + ang)),
        len: 26,
        w: 2,
        dur: 1.15 * sp,
      });
      yield 1.15 * sp;
      this.beam = fx.beam({ element: 'sombra', width: 1.5 });
      const b2 = fx.beam({ element: 'hielo', width: 0.5 });
      const b1 = this.beam;
      this.beam = {
        end() {
          b1.end();
          b2.end();
        },
      };
      sfx('charge_boss', P.pos, { pitch: 0.5 });
      let t = 0;
      let k = 0;
      let z = 0;
      let w = 0;
      const T = 4.2;

      while (t < T) {
        t += this.dt;
        const want = Math.atan2(P.pos.x - O.x, P.pos.z - O.z) - PI / 4;
        const dv = clamp((want - ang) * 2.6, -0.44 - 0.06 * this.phase, 0.44 + 0.06 * this.phase);
        w += (dv - w) * (1 - Math.exp(-this.dt * 3));
        ang += w * this.dt;
        const d = V(Math.sin(PI / 4 + ang), 0, Math.cos(PI / 4 + ang));
        const e = O.clone().addScaledVector(d, 27).setY(0.3);
        const a = org().clone().addScaledVector(F, 1.2);
        b1.set(a, e);
        b2.set(a, e);
        const px = P.pos.x - O.x;
        const pz = P.pos.z - O.z;
        const al = px * d.x + pz * d.z;
        const la = Math.abs(px * d.z - pz * d.x);

        if ((k -= this.dt) < 0 && al > 0 && la < 1.25 + P.radius) {
          k = 0.22;
          this.area({
            shape: 'circle',
            pos: P.pos.clone().addScaledVector(d, -0.3),
            r: 1,
            dmg: TITAN.dmg.rayo,
            heavy: false,
          });
        }

        if ((z -= this.dt) < 0) {
          z = 0.05;
          const q = O.clone().addScaledVector(d, rnd(3, 24)).setY(0.1);
          fx.burst('sparks', q, null, 0.7);
          fx.burst('stone', q, null, 0.35);

          if (Math.random() < 0.35) {
            fx.decal('scorch', q, 2.4);
          }
        }

        shake(0.045);
        yield;
      }

      this.beam?.end();
      this.beam = null;
      c.body.go(0.8, { coreK: 1, jaw: 0, f: 0 });
      this.look(52, 0.47, 0.56, 6);
      yield 1.3;

      for (const s of [-1, 1]) {
        this.hands[s].out();
        this.glow(s, 1);
        c.arm[s].amp = 0;
        c.rest(s, 1);
      }

      yield 0.3;
    }
    *palmada() {
      const sp = this.sp;
      const D = clamp(dep(P.pos), -4, 8);
      this.look(62, 0.46, 0.66, 6.6);

      for (const s of [-1, 1]) {
        c.hand(s).go(
          0.8 * sp,
          {
            p: W(s * 15.5, 3.2, D - 3),
            q: orient(
              V().copy(F).setY(-0.02),
              V().copy(RT).multiplyScalar(s).addScaledVector(UP, 0.1),
            ),
            c: 0.04,
            sp: 0.25,
          },
          'io',
          2,
        );
      }

      c.body.go(0.8 * sp, { lean: 0.24, f: 1.5 });
      yield 0.5 * sp;
      let x = clamp(lat(P.pos), -9, 9);
      const T = 1.0 * sp;
      this.tele('line', W(-15, 0.03, D), { dir: RT, len: 30, w: 6.6, dur: T });
      const g = this.tele('circle', W(x, 0.03, D), { r: 3.6, dur: T });
      let t = 0;

      while (t < T - 0.34) {
        t += this.dt;
        x += (clamp(lat(P.pos), -9, 9) - x) * (1 - Math.exp(-this.dt * 4));
        g.pos.copy(W(x, 0.03, D));
        yield;
      }

      for (const s of [-1, 1]) {
        c.hand(s).go(0.34, { p: W(x + s * 0.75, 2.0, D - 3) }, 'in');
      }

      yield 0.34;
      const C = W(x, 0, D);

      if (Math.abs(dep(P.pos) - D) < 3.6) {
        this.area({ shape: 'circle', pos: C, r: 3.5, dmg: TITAN.dmg.palmada });
      }

      this.impact(C, 3.4, 1.1);
      hitStop(0.08);
      c.kick(4);
      this.wave(C, 13, 1.25, this.phase > 1 ? 3 : 2);
      this.look(50, 0.5, 0.5, 5.2);
      this.run(
        (function* (B) {
          yield 0.18;

          for (const s of [-1, 1]) {
            const q = B.keep(W(x + s * 3.2, 0, D), 1.5);
            c.hand(s).go(0.35, B.plant(s, q, { c: 0.12, f: F }), 'io');
            B['q' + s] = q;
          }
        })(this),
      );
      yield 0.55;
      yield* this.all(this.window(-1, this['q-1'], 2.0), this.window(1, this.q1, 2.0));
      c.rest(1, 0.9);
      c.rest(-1, 0.9);
    }
    /** eco del impacto que corre por el suelo: empuja a moverse, casi no duele */
    wave(C, r1, dur, ng, el = 'sombra') {
      const a0 = rnd(0, TAU);
      const gaps = [];

      for (let i = 0; i < ng; i++) {
        const a = a0 + (i * TAU) / ng;
        gaps.push([V(Math.sin(a), 0, Math.cos(a)), 0.62, a]);
      }

      const h = fx.shockring(C.clone(), {
        r0: 1.5,
        r1,
        dur,
        gaps,
        element: el,
        soft: true,
      });
      sfx('wave', C, { pitch: 0.6 });
      let hit = false;
      this.run(
        (function* (B) {
          let t = 0;

          while (t < dur) {
            t += B.dt;
            const r = 1.5 + ((r1 - 1.5) * t) / dur;
            const x = P.pos.x - C.x;
            const z = P.pos.z - C.z;
            const d = Math.hypot(x, z);

            if (!hit && Math.abs(d - r) < 0.55) {
              const a = Math.atan2(x, z);

              if (
                !gaps.some((g) => Math.abs(((((a - g[2]) % TAU) + TAU * 1.5) % TAU) - PI) < 0.31)
              ) {
                hit = true;
                B.area({
                  shape: 'circle',
                  pos: P.pos.clone().addScaledVector(V(x, 0, z).normalize(), -0.4),
                  r: 1,
                  dmg: 24 * ECO,
                  heavy: false,
                });
              }
            }

            yield;
          }
        })(this),
        'eco',
      );
      return h;
    }
    *lluvia() {
      const s = this.side();
      const o = -s;

      const both = this.free(o);
      const C = this.keep(W(s * 5.6, 0, clamp(dep(P.pos), -4, 3)), 2);
      this.look(62, 0.44, 0.66, 7);
      c.hand(s).go(0.7, this.plant(s, C, { c: 0.1 }), 'in2', 4);

      if (both) {
        c.hand(o).go(
          0.9,
          {
            p: c.W(o * 8, 19, 5),
            q: orient(
              V().copy(UP).addScaledVector(F, 0.25),
              V()
                .copy(F)
                .negate()
                .addScaledVector(RT, o * 0.3),
            ),
            c: 0.75,
            sp: 0.6,
          },
          'io',
        );
      }

      c.body.go(0.9, { lean: 0.02, hl: -0.12, coreK: 1.9 });
      yield 0.7;
      this.impact(C, 2.6, 0.5);
      const T = 4.6;
      this.run(this.window(s, C, T, { k: 0.9 }));
      this.hint('lluvia', 'La mano que lo sostiene está al alcance');
      sfx('quake', V(), { vol: 0.8 });
      let t = 0;
      let k = 0.3;
      let i = 0;
      const pool = c.sh.filter((e) => e.k);

      while (t < T - 0.5) {
        t += this.dt;

        if ((k -= this.dt) <= 0) {
          k = [0.42, 0.34, 0.27][this.phase - 1];
          const p = this.keep(i++ % 3 === 0 ? this.aim(0.55) : W(rnd(-12, 12), 0, rnd(-7, 11)), 1);
          const e = pool.find((q) => !q.over);
          this.rock(p, e, 1.05);
        }

        if (both) {
          c.arm[o].amp = 0.05;
        }

        yield;
      }

      c.arm[o].amp = 0;
      c.body.go(0.6, { coreK: 1, hl: 0, lean: 0.15 });

      if (both) {
        c.rest(o, 1.1);
      }

      yield 0.5;
      c.rest(s, 0.9);
    }
    rock(p, e, T) {
      const r = 1.9;
      const st = V(p.x + rnd(-3, 1), 24, p.z + rnd(-3, 1));
      this.tele('circle', p, { r, dur: T });
      const R = { e, t: 0 };

      if (e) {
        e.over = { p: e.b.position.clone(), a: 0, s: 0.95 };
      }

      this.rocks.push(R);
      const f0 = e ? e.b.position.clone() : st;
      this.run(
        (function* (B) {
          let t = 0;

          while (t < T) {
            t += B.dt;
            const u = t / T;

            if (e?.over) {
              if (u < 0.45) {
                e.over.p.lerpVectors(f0, st, (u / 0.45) * (2 - u / 0.45));
              } else {
                const v = (u - 0.45) / 0.55;
                e.over.p.lerpVectors(st, p, v * v);
              }

              e.over.a += B.dt * 4;
            }

            yield;
          }

          B.area({ shape: 'circle', pos: p, r, dmg: TITAN.dmg.roca });
          fx.burst('stone', p.clone().setY(0.3), null, 1.8);
          fx.nova(p.clone().setY(0.05), {
            element: 'sombra',
            r: r * 1.2,
            dur: 0.3,
          });
          fx.decal('crack', p, 3);
          sfx('explosion', p, { vol: 0.55, pitch: 0.8 });
          shake(0.22);

          if (e) {
            e.over = null;
          }
        })(this),
      );
    }
    *vacio() {
      const C = V(1.2, 0.03, 1.2);
      const R = 6;

      const s = this.side();
      const both = this.free(-s);
      const G = this.keep(W(s * 7.2, 0, -5.4), 1.5);
      this.look(60, 0.5, 0.58, 5.6);

      if (both) {
        c.hand(-s).go(
          1,
          {
            p: c.W(-s * 5, 11, 12),
            q: orient(V().copy(F).setY(-0.5), V().copy(UP).addScaledVector(F, 0.6)),
            c: 0.2,
            sp: 1.4,
          },
          'io',
        );
      }

      c.hand(s).go(0.8, this.plant(s, G, { c: 0.15 }), 'in2', 3);
      c.body.go(0.9, { coreK: 2.6, lean: 0.2, jaw: 0.35 });
      yield 0.8;
      this.impact(G, 2.4, 0.5);
      const T = 4.4;
      const z = (this.void = fx.zone('blackhole', C, {
        r: R,
        dur: T,
        element: 'sombra',
      }));
      sfx('blackhole', C, { pitch: 0.7 });
      this.tele('circle', C, { r: R, dur: T });
      this.run(this.window(s, G, T + 0.6));
      this.hint('vacio', 'La sima te arrastra: aléjate antes de que se cierre');
      let t = 0;
      let k = 0.9;

      while (t < T) {
        t += this.dt;
        const x = C.x - P.pos.x;
        const y = C.z - P.pos.z;
        const d = Math.hypot(x, y) || 1;

        if (P.alive && !P.cine) {
          const f = (d < 1 ? 0 : 1) * (2.2 + (3.2 * t) / T) * this.dt;
          P.pos.x += (x / d) * f;
          P.pos.z += (y / d) * f;
        }

        if ((k -= this.dt) < 0) {
          k = 1.15 - 0.1 * this.phase;
          const p = this.keep(this.aim(0.4), 1);
          this.rock(
            p,
            c.sh.find((e) => e.k && !e.over),
            1.0,
          );
        }

        shake(0.02);
        yield;
      }

      z?.end?.();
      this.void = null;
      this.area({ shape: 'circle', pos: C, r: R, dmg: TITAN.dmg.vacio });
      fx.nova(C, { element: 'sombra', r: R * 1.3, dur: 0.5 });
      fx.strike(C, { element: 'sombra', scale: 2 });
      this.impact(C, 5, 1.2);

      if (this.phase > 2) {
        this.wave(C, 14, 1.3, 2);
      }

      c.body.go(0.7, { coreK: 1, jaw: 0 });
      yield 0.7;
      c.rest(s, 0.9);

      if (both) {
        c.rest(-s, 0.9);
      }
    }
    *agarre() {
      const s = this.side();
      const H = c.hand(s);
      const sp = this.sp;
      this.look(56, 0.46, 0.62, 6.4);

      const pose = (p) => {
        const d = V(p.x - c.arm[s].S.x, 0, p.z - c.arm[s].S.z)
          .normalize()
          .lerp(F, 0.4)
          .normalize();
        return {
          d,
          p: V().copy(p).addScaledVector(d, -8.5).setY(4.4),
          q: orient(
            V().copy(d).setY(-0.22),
            V()
              .copy(UP)
              .addScaledVector(RT, s * 0.5),
          ),
          c: 0.02,
          sp: 1.6,
        };
      };

      let q = pose(this.aim(0));
      H.go(0.7 * sp, q, 'io', 2);
      this.glow(s, 2.6);
      sfx('telegraph', P.pos, { pitch: 0.5 });
      const T = 1.15 * sp;
      const C = this.keep(this.aim(0.05));
      const h = this.tele('circle', C, { r: 2.6, dur: T, element: 'fuego' });
      this.hint('agarre', 'Va a agarrarte: esquiva justo antes');
      let t = 0;

      while (t < T - 0.3) {
        t += this.dt;
        const k = 1 - Math.exp(-this.dt * 6);
        this.keep(C.lerp(this.aim(0.1), k));
        h.pos.copy(C);
        q = pose(C);

        if (t > 0.5 * sp) {
          H.c.p.lerp(q.p, k);
          H.c.q.slerp(q.q, k);
        }

        yield;
      }

      H.go(
        0.28,
        {
          p: V().copy(C).addScaledVector(q.d, -3.4).setY(1.6),
          q: orient(
            V().copy(q.d).setY(-0.08),
            V()
              .copy(UP)
              .addScaledVector(RT, s * 0.5),
          ),
          c: 0.15,
        },
        'in',
      );
      yield 0.28;
      const near = Math.hypot(P.pos.x - C.x, P.pos.z - C.z) < 2.6;
      const ok = near && P.alive && P.iframes <= 0 && P.act?.name !== 'dash' && !this.ctx.god;
      H.go(0.14, { c: 0.78 }, 'out');
      shake(0.5);
      fx.burst('dust', C, null, 1.6);

      if (!ok) {
        sfx('swing_heavy', C, { pitch: 0.6 });
        yield 0.15;
        H.go(0.3, this.plant(s, C, { c: 0.7 }), 'in2');
        yield 0.3;
        this.impact(C, 2.4, 0.6);
        this.look(48, 0.5, 0.5, 5.2);
        this.glow(s, 1.9);
        yield* this.window(s, C, 3.0);
        c.rest(s, 0.9);
        return;
      }

      // atrapado
      this.held = true;
      sfx('jaws', C, { pitch: 0.7 });
      X.cancelAct();
      const grip = V();
      P.cine = {
        p: P.pos.clone(),
        ry: PI / 4 + PI,
        clip: 'knock',
        up: () => {
          grip
            .set(0, -0.1, 0.29)
            .multiplyScalar(9.6)
            .applyQuaternion(c.arm[s].pa.quaternion)
            .add(c.arm[s].pa.position);
          P.cine.p.copy(grip).addScaledVector(UP, 0.78);
        },
      };
      const T2 = c.W(s * 2.5, 12.5, 10.5);
      H.go(
        0.75,
        {
          p: T2,
          q: orient(
            V().copy(RT).multiplyScalar(-s).addScaledVector(F, 0.25),
            V().copy(F).addScaledVector(UP, 0.1),
          ),
          c: 0.8,
        },
        'io',
      );
      c.body.go(0.7, { lean: 0.08, jaw: 0.55, hl: 0.05 });
      this.shot = () => ({
        p: V()
          .copy(grip)
          .addScaledVector(F, 13)
          .addScaledVector(RT, -s * 5.5)
          .addScaledVector(UP, 2.2),
        l: V().copy(c.headP).lerp(grip, 0.6),
        in: 0.6,
        fov: 38,
      });
      cine.bars(true);
      let n = 0;
      const N = 9;
      this.qte = {
        key: 'mash',
        n: 0,
        N,
        press: () => {
          n++;
          c.arm[s].amp = 0.1;
          sfx('block', P.pos, { pitch: 1 + n * 0.05, vol: 0.6 });
        },
      };
      t = 0;
      const TM = 2.7;

      while (t < TM && n < N) {
        t += this.dt;
        cine.qte({
          kind: 'mash',
          key: 'X',
          label: 'Libérate',
          frac: n / N,
          time: 1 - t / TM,
        });
        c.arm[s].amp = Math.max(0.02, c.arm[s].amp - this.dt * 0.2);
        yield;
      }

      cine.qte(null);
      this.qte = null;
      c.arm[s].amp = 0;

      if (n >= N) {
        H.go(0.18, { c: 0.05 }, 'out');
        fx.burst('parry', grip.clone(), F, 2);
        sfx('guard_break', P.pos);
        shake(0.7);
        this.hands[s].g += this.hands[s].G * 0.3;
        c.body.go(0.3, { jaw: 1, hl: -0.2 });
      } else {
        H.go(0.12, { c: 1 }, 'in');
        sfx('hit_heavy', P.pos, { pitch: 0.6 });
        hitStop(0.09);
        X.damage(TITAN.dmg.agarre * (this._dk || 1) * P.armor);
        yield 0.35;
        H.go(0.25, { c: 0.05, p: T2.clone().addScaledVector(F, 3).setY(10) }, 'in2');
      }

      const a = P.cine ? P.cine.p.clone() : P.pos.clone();
      const L = this.keep(W(lat(a) * 0.6, 0, 4), 2);

      if (P.cine) {
        P.cine.up = null;
        let u = 0;

        while (u < 1 && P.cine) {
          u = Math.min(1, u + this.dt / 0.55);
          P.cine.p.lerpVectors(a, L, u);
          P.cine.p.y = a.y * (1 - u) * (1 - u * 0.2) + Math.sin(u * PI) * 1.2;
          yield;
        }

        P.pos.copy(L);
        P.pos.y = 0;
        P.cine = null;
        this.held = false;
        P.iframes = 1.2;
        X.play(n >= N ? 'dash' : 'knock');
        fx.burst('dust', L, null, 1.6);
        shake(0.4);
      }

      this.shot = null;
      cine.bars(false);
      this.glow(s, 1);
      const C2 = this.keep(W(s * 4, 0, -1), 1.5);
      H.go(0.5, this.plant(s, C2, { c: 0.2 }), 'in2');
      yield 0.5;

      if (n >= N) {
        this.impact(C2, 2.4, 0.6);
        yield* this.window(s, C2, 3.4);
      }

      c.rest(s, 0.9);
      c.body.go(0.6, { jaw: 0, hl: 0 });
    }
    *colapso() {
      const sp = this.sp;
      this.look(64, 0.42, 0.66, 7.4);

      for (const s of [-1, 1]) {
        c.hand(s).go(
          0.9 * sp,
          {
            p: c.W(s * 4.4, 20, 9),
            q: orient(V().copy(F).setY(0.3), UP),
            c: 1,
            sp: 0,
          },
          'io',
        );
      }

      c.body.go(0.9 * sp, { lean: -0.18, hl: -0.15, coreK: 2.4, y: 5 });
      sfx('charge_boss', V(), { pitch: 0.45 });
      this.roar(0.6);
      yield 0.9 * sp;
      const C = W(0, 0, clamp(dep(P.pos), -3, 5));
      this.tele('circle', C, { r: 5, dur: 0.95 * sp });
      yield 0.72 * sp;

      for (const s of [-1, 1]) {
        c.hand(s).go(0.23, this.plant(s, W(s * 2.3, 0, dep(C)), { c: 1, sp: 0, f: F }), 'in');
      }

      c.body.go(0.23, { lean: 0.34, y: 3.4 }, 'in');
      yield 0.23;
      this.area({
        shape: 'circle',
        pos: C,
        r: 5,
        dmg: TITAN.dmg.colapso * 1.3,
      });
      this.impact(C, 5, 1.2);
      hitStop(0.09);
      c.kick(7);

      for (let i = 0; i < 3; i++) {
        this.wave(C, 17, 1.7, 3 - (i === 2 ? 1 : 0));

        if (i < 2) {
          yield 0.62;
        }
      }

      this.look(50, 0.5, 0.5, 5);
      c.body.go(0.5, { coreK: 1, jaw: 0 });
      yield* this.all(
        this.window(-1, W(-2.3, 0, dep(C)), 2.7, { r: 1.9 }),
        this.window(1, W(2.3, 0, dep(C)), 2.7, { r: 1.9 }),
      );
      c.rest(1, 1);
      c.rest(-1, 1);
    }
    // ---------------- brazo quebrado y asalto
    *quiebre(s) {
      this.mode = 'combate';
      const l = this.hands[s];
      const H = c.hand(s);
      this.broken[s] = true;
      l.g = 0;
      c.rest(-s, 0.8);
      sfx('guard_break', P.pos, { pitch: 0.6 });
      sfx('shatter', P.pos, { pitch: 0.5 });

      for (let i = 0; i < 4; i++) {
        fx.burst(
          'stone',
          H.c.p.clone().addScaledVector(V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)), 2),
          null,
          2.4,
        );
      }

      this.ctx.slowmo(0.9);
      hitStop(0.09);
      shake(1);
      this.roar(0.8);
      this.glow(s, 3);
      H.go(
        0.55,
        {
          p: H.c.p.clone().addScaledVector(UP, 5).addScaledVector(F, -3),
          c: 0.3,
        },
        'out',
      );
      c.body.go(0.55, { lean: -0.05, roll: s * 0.1, yaw: -s * 0.2 }, 'out');
      cine.note('Brazo quebrado', 'Está expuesto');
      yield 0.6;
      const C = this.keep(W(s * 3.6, 0, 1.2), 1.5);
      const pose = this.plant(s, C, { c: 0.22, sp: 1.2 });
      pose.p.y = 1.0;
      H.go(0.5, pose, 'in');
      c.body.go(0.6, { lean: 0.46, roll: s * 0.14, f: 3.2, y: 2.2, hl: 0.25, jaw: 0.35 }, 'in2');
      yield 0.5;
      this.impact(C, 3, 1);
      this.area({ shape: 'circle', pos: C, r: 2.6, dmg: 20 });
      this.look(44, 0.46, 0.5, 5.2, 2.4);
      l.on(C, 2.2, 1.15);
      l.exposed = 9;
      const m = V().copy(c.arm[s].W).lerp(c.arm[s].E, 0.42);
      this.fore[s].on(V(m.x, 0, m.z), 1.6, 0.8);
      this.fore[s].exposed = 9;
      const T = 7.5;
      let t = 0;
      let go = false;
      this.prompt = {
        key: 'X',
        label: 'Asalto al corazón',
        at: () => V().copy(C).setY(3.6),
        r: 4.6,
        act: () => {
          go = true;
        },
      };

      while (t < T && !go) {
        t += this.dt;
        c.arm[s].amp = 0.02 + 0.02 * Math.sin(t * 9);
        this.pendBreak = 0;
        yield;
      }

      this.prompt = null;
      c.arm[s].amp = 0;
      l.out();
      this.fore[s].out();
      l.exposed = 0;
      this.glow(s, 1);

      if (go) {
        yield* this.asalto(s);
      } else {
        c.body.go(0.9, { lean: 0.15, roll: 0, f: 0, y: 3.9, hl: 0, jaw: 0 });
        c.rest(s, 1.1);
      }

      this.broken[s] = false;
      this.asaltos++;

      for (const q of [-1, 1]) {
        this.hands[q].G = this.gauge();
      }

      this.look(60, 0.43, 0.74);
      yield 0.9;
    }
    /** toma de la mano al hombro y salto al pecho */
    *climb(s, dest) {
      const A = c.arm[s];
      const a = P.pos.clone();
      const up = (p, h) => V().copy(p).addScaledVector(UP, h);
      const K = [
        a,
        up(V().copy(A.W).addScaledVector(F, 1.2), 1.0),
        up(V().copy(A.W).lerp(A.E, 0.45), 1.9),
        up(A.E, 1.7),
        up(V().copy(A.E).lerp(A.S, 0.55), 2.0),
      ];
      const cur = new THREE.CatmullRomCurve3(K, false, 'centripetal');
      const Tr = 1.35;
      X.cancelAct();
      P.cine = { p: a.clone(), ry: P.ry, run: 7.5 };
      sfx('dash');

      this.shot = () => {
        const p = P.cine?.p || a;
        return {
          p: V()
            .copy(p)
            .addScaledVector(F, 13)
            .addScaledVector(RT, s * 9)
            .setY(p.y + 6),
          l: V().copy(p).lerp(c.coreP, 0.35),
          in: 0.55,
          fov: 32,
        };
      };

      let t = 0;
      let st = 0;
      const q = V();

      while (t < Tr) {
        t += this.dt;
        const u = Math.min(1, t / Tr);
        cur.getPoint(u, P.cine.p);
        cur.getTangent(u, q);
        P.cine.ry = Math.atan2(q.x, q.z);

        if ((st -= this.dt) < 0) {
          st = 0.16;
          fx.burst('sparks', P.cine.p, null, 0.5);
          sfx('footstep_stone', P.pos, { vol: 0.6, pitch: 1.1 });
        }

        yield;
      }

      const b = P.cine.p.clone();
      P.cine.run = 0;
      X.play('dash', { fade: 0.05 });
      this.ctx.slowmo(0.5);
      t = 0;
      const Tj = 0.55;

      while (t < Tj) {
        t += this.dt;
        const u = Math.min(1, t / Tj);
        const D = dest();
        P.cine.p.lerpVectors(b, D, u);
        P.cine.p.y += Math.sin(u * PI) * 2.6;
        P.cine.ry = Math.atan2(-F.x, -F.z);
        yield;
      }

      this.hang = dest;
      P.cine.up = () => P.cine.p.copy(this.hang());
    }
    /** golpes cronometrados. Devuelve los aciertos */
    *timed(n, o = {}) {
      let ok = 0;
      const clips = ['light1', 'light2', 'light3', 'heavy'];

      for (let i = 0; i < n; i++) {
        const fin = i === n - 1;
        const T = (o.T || 0.95) - i * 0.06;
        const w0 = 0.6;
        const w1 = 0.97;
        let t = 0;
        let r = null;
        this.qte = {
          key: 'hit',
          press: () => {
            if (r === null) {
              r = t / T >= w0 && t / T <= w1;
            }
          },
        };
        X.play(fin ? 'heavy_charge' : 'idle', { hold: true });

        while (t < T && r === null) {
          t += this.rdt;
          cine.qte({
            kind: 'anillo',
            key: 'Clic',
            frac: t / T,
            w0,
            w1,
            at: this.sc(this.hang().setY(this.hang().y + 1.6)),
          });
          yield;
        }

        this.qte = null;
        cine.qte({ kind: r ? 'bien' : 'mal' });

        if (r) {
          ok++;
          X.play(clips[fin ? 3 : i % 3], { fade: 0.03 });
          yield 0.14;
          const p = o.hit ? o.hit() : c.coreP.clone();
          fx.burst('parry', p, F, 1.6 + i * 0.4);
          fx.burst('stone', p, F, 1.6);
          fx.nova(p, { element: 'luz', r: 4 + i, dur: 0.35 });
          sfx('crit', P.pos);
          sfx('hit_heavy', P.pos, { pitch: 0.7 });
          hitStop(0.09);
          shake(0.7 + i * 0.1);
          c.kick(-4 - i);
          c.u.uFl.value.set(0.5, 0.3, 0.3, 0.8);
          this.ctx.slowmo(0.35);
          o.dmg?.(i, fin);
          yield fin ? 0.3 : 0.26;
        } else {
          sfx('block', P.pos, { pitch: 0.7 });

          if (o.need) {
            i--;
            yield 0.25;
          } else {
            yield 0.2;
          }
        }
      }

      cine.qte(null);
      return ok;
    }
    sc(p) {
      return X.toScreen(p);
    }
    *land(L, clip = 'dash') {
      const a = P.cine.p.clone();
      P.cine.up = null;
      X.play(clip, { fade: 0.05 });
      let u = 0;

      while (u < 1) {
        u = Math.min(1, u + this.dt / 0.75);
        P.cine.p.lerpVectors(a, L, u);
        P.cine.p.y = a.y * (1 - u) + Math.sin(u * PI) * 3.4;
        yield;
      }

      P.pos.copy(L).setY(0);
      P.cine = null;
      P.ry = PI / 4 + PI;
      P.iframes = 1.3;
      fx.burst('dust', L, null, 2);
      fx.ring(V(L.x, 0.06, L.z), { color: 0xffd27a, r0: 0.4, r1: 5, dur: 0.5 });
      sfx('body_fall', L, { vol: 0.7 });
      shake(0.5);
    }
    *asalto(s) {
      this.mode = 'asalto';
      cine.bars(true);
      const lip = () => V(0, -0.235, 0.245).applyMatrix4(c.torso.matrix).addScaledVector(F, 0.55);
      yield* this.climb(s, lip);
      this.shot = () => ({
        p: V()
          .copy(c.coreP)
          .addScaledVector(F, 12.5)
          .addScaledVector(RT, -s * 6)
          .addScaledVector(UP, 1.5),
        l: V().copy(c.coreP).addScaledVector(UP, 0.2),
        in: 0.4,
        fov: 34,
      });
      c.body.go(0.4, { lean: 0.1, y: 4.2, f: 1.5, coreK: 2.4 }, 'out');
      this.roar(0.5);
      const n = 3;
      const ok = yield* this.timed(n, {
        dmg: (i, fin) => this.core(this.maxHp * (fin ? 0.034 : 0.018)),
      });

      if (ok === n) {
        cine.note('Asalto perfecto', 'Su corazón se resquebraja');
      }

      c.body.go(0.5, { lean: -0.22, f: -2.4, jaw: 1, hl: -0.3, coreK: 3 }, 'out');
      this.roar(1);
      fx.nova(c.coreP.clone(), { element: 'luz', r: 9, dur: 0.5 });
      yield* this.land(this.keep(W(s * 1.5, 0, 6), 2));
      this.shot = null;
      cine.bars(false);
      this.mode = 'combate';

      if (ok === n) {
        X.heal(P.maxHp * 0.12);
      }

      c.rest(s, 1.3);
      c.body.go(1.2, {
        lean: 0.15,
        roll: 0,
        f: 0,
        y: 3.9,
        jaw: 0,
        hl: 0,
        coreK: 1,
      });
      yield 0.5;
    }
    core(d) {
      const p = this.sc(c.coreP.clone().setY(c.coreP.y + 1.5));
      ui.damage(p.x, p.y, Math.round(d), 'crit', '#cbb4ff');
      this.take({ dmg: d, heavy: true }, { k: 1, side: 0, kind: 'nucleo' });
    }
    // ---------------- eventos
    setPhase(n, quiet) {
      this.phase = n;
      this.sp = [1, 0.88, 0.78][n - 1];
      X.checkpoint?.(n);

      if (n >= 2) {
        rift.u.uOpen.value = 1.7;
        c.u.uCrk.value = 1.5;
      }

      if (n >= 3) {
        rift.u.uOpen.value = 2.6;
        rift.u.uA.value.setRGB(1.25, 0.42, 0.95);
        rift.u.uB.value.setRGB(2.2, 0.8, 0.35);
        c.u.uCrk.value = 2.2;
        c.u.uEm.value.setRGB(1, 0.5, 0.62);
        c.tm.uniforms.uC.value.setRGB(1.35, 0.42, 0.62);
        c.u.uRiftC.value.setRGB(1.05, 0.45, 0.85);
      } else {
        c.u.uEm.value.set(0xb79cff);
        c.tm.uniforms.uC.value.setRGB(0.62, 0.46, 1.35);
        c.u.uRiftC.value.setRGB(0.62, 0.5, 1.25);

        if (n === 1) {
          c.u.uCrk.value = 1;
        }
      }

      if (quiet) {
        this.hp = TITAN.phases[n - 1] * this.maxHp;
      }
    }
    *fase(n) {
      this.mode = 'evento';

      for (const s of [-1, 1]) {
        this.broken[s] = false;
        this.hands[s].g = 0;
        this.glow(s, 1.6);
      }

      cine.bars(true);
      this.ctx.clearShots();
      c.glitch = 0.8;
      this.ctx.slowmo(0.8);

      for (const s of [-1, 1]) {
        c.hand(s).go(
          1.2,
          {
            p: c.W(s * 13, 17, 5),
            q: orient(
              V()
                .copy(UP)
                .addScaledVector(RT, s * 0.4)
                .addScaledVector(F, 0.3),
              V().copy(F).negate().addScaledVector(UP, 0.3),
            ),
            c: 0.1,
            sp: 1.6,
          },
          'io',
        );
      }

      c.body.go(1.3, {
        lean: -0.2,
        y: 6.5,
        coreK: 3.2,
        halo: 0.4,
        hl: -0.18,
        yaw: 0,
        roll: 0,
        f: -1,
      });
      this.shot = () => ({
        p: V().copy(P.pos).addScaledVector(F, 15).setY(3.4),
        l: V().copy(c.headP).lerp(c.coreP, 0.45),
        in: 1.0,
        fov: 40,
      });
      sfx('quake', V(), { vol: 1 });
      yield 1.4;
      this.roar(1.2);
      this.setPhase(n);
      fx.nova(V(1.2, 0.05, 1.2), { element: 'sombra', r: 16, dur: 0.9 });
      cine.title(
        n === 2 ? 'El tiempo tartamudea' : 'La máscara cede',
        n === 2 ? 'Sus golpes dejan un eco' : 'Debajo no hay nadie. Nunca lo hubo',
      );

      for (let i = 0; i < 6; i++) {
        fx.strike(this.keep(W(rnd(-10, 10), 0, rnd(-6, 9))), {
          element: 'sombra',
          scale: 1.6,
        });
        sfx('thunder', V(), { pitch: 0.6, vol: 0.6 });
        shake(0.4);
        yield 0.22;
      }

      for (const s of [-1, 1]) {
        c.hand(s).go(0.34, this.plant(s, W(s * 6.4, 0, -4.6), { c: 1, sp: 0, f: F }), 'in');
      }

      c.body.go(0.34, { lean: 0.32, y: 3.4, halo: 1 }, 'in');
      yield 0.34;

      for (const s of [-1, 1]) {
        this.impact(W(s * 6.4, 0, -4.6), 4.4, 1.2);
      }

      hitStop(0.09);

      for (let i = 0; i < 5; i++) {
        fx.decal('crack', W(rnd(-9, 9), 0, rnd(-6, 8)), rnd(5, 8));
      }

      this.wave(W(0, 0, -5), 20, 1.6, 3);
      yield 0.6;
      this.shot = null;
      cine.bars(false);
      this.mode = 'combate';
      this.look(60, 0.43, 0.74);
      c.rest(1, 1.1);
      c.rest(-1, 1.1);
      c.body.go(1, { lean: 0.15, y: 3.9, f: 0, coreK: 1, jaw: 0, hl: 0 });
      yield 1;
    }
    *intro() {
      this.mode = 'evento';
      cine.bars(true);
      cine.skip(true);
      c.body.set({ y: -25, lean: 0.3, halo: 0, coreK: 0.2 });

      for (const s of [-1, 1]) {
        c.hand(s).set({
          p: c.W(s * 7, -22, 4),
          q: orient(V().copy(UP), V().copy(F).negate()),
          c: 0.5,
          sp: 1,
        });
      }

      const O = P.pos.clone();
      let T = 0;

      this.shot = () => {
        T += this.rdt;
        const k = clamp((T - 3.4) / 2.2, 0, 1);
        const e = k * k * (3 - 2 * k);
        return {
          p: V()
            .copy(O)
            .addScaledVector(F, 8.5 + e * 6)
            .addScaledVector(RT, 2.4 - e * 2.4)
            .setY(2.3 + e * 0.6),
          l: W(0, 2 + e * 10.5, -10),
          cut: T < 0.1,
          in: 0.01,
          fov: 38 + e * 4,
        };
      };

      audioHush(true);
      rift.u.uOpen.value = 0.2;
      rift.u.uK.value = 0.25;
      yield 1.0;
      sfx('quake', V(), { vol: 0.9 });
      let t = 0;

      while (t < 1.0) {
        t += this.dt;
        shake(0.05);
        rift.u.uOpen.value = 0.2 + t * 0.8;
        rift.u.uK.value = 0.25 + 0.47 * t;
        yield;
      }

      for (const s of [-1, 1]) {
        const C = W(s * 6.8, 0, -EDGE + 2.4);
        const up = this.plant(s, C, { c: 0.35, f: F });
        c.hand(s).go(
          0.6,
          {
            p: up.p.clone().setY(9),
            q: orient(V().copy(F).setY(0.6), V().copy(UP).addScaledVector(F, -0.5)),
            c: 0.05,
          },
          'out',
        );
        yield 0.62;
        c.hand(s).go(0.24, up, 'in');
        yield 0.24;
        this.impact(C, 3, 0.9);
        yield 0.35;
      }

      c.body.go(2.1, { y: 4.4, lean: 0.12, halo: 0.5, coreK: 1 }, 'io');
      sfx('rocks', V(), { pitch: 0.6 });
      t = 0;

      while (t < 2.1) {
        t += this.dt;
        shake(0.035);
        c.look.copy(P.pos);
        yield;
      }

      yield 0.25;
      this.roar(1.2);
      c.body.go(0.5, { halo: 1 }, 'out');
      audioHush(false);
      cine.title('Anomalía', 'Hijo de un latido robado');
      yield 1.9;
      yield* this.introEnd();
    }
    *introEnd() {
      cine.skip(false);
      this.shot = null;
      cine.bars(false);
      rift.u.uOpen.value = 1;
      rift.u.uK.value = 0.72;
      c.body.go(1, { y: 3.9, lean: 0.15, halo: 1, coreK: 1, jaw: 0, hl: 0 });
      c.rest(1, 1.2);
      c.rest(-1, 1.2);
      this.look(60, 0.43, 0.74);
      audioHush(false);
      yield 0.9;
    }
    *introShort() {
      this.mode = 'evento';
      c.body.set({ y: 0, lean: 0.3 });
      this.look(60, 0.43, 0.74);
      c.body.go(1.1, { y: 3.9, lean: 0.15 });
      yield 0.7;
      this.roar(0.8);
      yield 0.5;
      yield* this.introEnd();
    }
    skip() {
      if (this.mode !== 'evento' || !this.brain || this.n || !cine.skipping) {
        return;
      }

      this.stopAll();
      c.body.set({ y: 3.9, lean: 0.15, halo: 1, coreK: 1 });

      for (const s of [-1, 1]) {
        c.rest(s, 0);
      }

      this.brain = this.run(this.main({ first: this.introEnd() }));
    }
    *vencido() {
      this.mode = 'vencido';
      this.hp = 0;
      this.ctx.clearShots();

      for (const s of [-1, 1]) {
        this.broken[s] = false;
        this.glow(s, 0.5);
      }

      this.ctx.slowmo(1.2);
      hitStop(0.09);
      this.roar(1);
      c.glitch = 1.2;
      const G = {};

      for (const s of [-1, 1]) {
        G[s] = W(s * 6.6, 0, -4.2);
        c.hand(s).go(
          1.0,
          this.plant(s, G[s], {
            c: 0.3,
            f: V()
              .copy(F)
              .addScaledVector(RT, -s * 0.35)
              .normalize(),
          }),
          'in2',
          2,
        );
      }

      yield 1.0;

      for (const s of [-1, 1]) {
        this.impact(G[s], 3, 0.8);
      }

      c.body.go(
        1.3,
        {
          lean: 0.62,
          f: 4.2,
          y: 1.2,
          hl: 0.3,
          jaw: 0.25,
          coreK: 0.5,
          halo: 0.2,
        },
        'in2',
      );
      yield 1.3;
      shake(1);
      this.impact(W(0, 0, -6.5), 3, 0.7);
      this.look(46, 0.4, 0.6, 6, 2.2);
      let go = false;
      const s = lat(P.pos) < 0 ? -1 : 1;
      this.prompt = {
        key: 'X',
        label: 'Dormirlo',
        at: () => V().copy(c.headP).lerp(P.pos, 0.35).setY(4.4),
        r: 99,
        act: () => {
          go = true;
        },
      };
      cine.note('Anomalía se arrodilla', 'Dale lo que pide');

      while (!go) {
        c.arm[1].amp = c.arm[-1].amp = 0.02;
        yield;
      }

      this.prompt = null;
      c.arm[1].amp = c.arm[-1].amp = 0;
      yield* this.remate(s);
    }
    *remate(s) {
      cine.bars(true);
      const brow = () =>
        V(0.02, 0.02, 0.2)
          .multiplyScalar(16.5)
          .applyQuaternion(c.mask.quaternion)
          .add(c.mask.position)
          .addScaledVector(UP, -1.2);
      yield* this.climb(s, brow);
      this.shot = () => ({
        p: V()
          .copy(c.headP)
          .addScaledVector(F, 13)
          .addScaledVector(RT, s * 6)
          .addScaledVector(UP, 2.5),
        l: V().copy(c.headP).addScaledVector(UP, -0.4),
        in: 0.4,
        fov: 34,
      });
      c.body.go(0.5, { lean: 0.4, y: 2.6, jaw: 0.6 }, 'out');
      this.roar(0.7);
      yield* this.timed(4, {
        need: true,
        T: 1.05,
        hit: () => brow().addScaledVector(F, -0.5),
        dmg: (i, fin) => {
          c.glitch = 0.5;
          c.u.uGl.value.setW(2 + i);

          if (fin) {
            this.ctx.slowmo(1.6);
            X.flash(0.5);
            fx.nova(c.headP.clone(), { element: 'luz', r: 14, dur: 0.7 });
          }
        },
      });
      c.body.go(0.6, { lean: -0.3, y: 5.4, f: -3, jaw: 1, hl: -0.35, coreK: 5, halo: 0.1 }, 'out');
      this.roar(1.3);

      for (const q of [-1, 1]) {
        c.hand(q).go(
          0.9,
          {
            p: c.W(q * 12, 15, 2),
            q: orient(
              V()
                .copy(UP)
                .addScaledVector(RT, q * 0.5),
              V().copy(F).negate(),
            ),
            c: 0.3,
            sp: 1.6,
          },
          'out',
        );
      }

      yield* this.land(this.keep(W(0, 0, 7), 2));
      P.cine = { p: P.pos.clone(), ry: PI / 4 + PI };
      X.play('land');
      // colapso: el núcleo se lo traga entero
      this.shot = () => ({
        p: V().copy(P.pos).addScaledVector(F, 24).setY(9),
        l: W(0, 8, -12),
        in: 1.4,
        fov: 38,
      });
      yield 0.5;
      c.shatter();
      c.suck = 0;
      sfx('shatter', V(), { pitch: 0.4 });
      sfx('blackhole', V(), { pitch: 0.5, vol: 1 });
      let t = 0;
      const T = 4.4;

      while (t < T) {
        t += this.dt;
        const u = t / T;
        c.suck = clamp((u - 0.12) * 1.6, 0, 1.25);
        c.core.scale.setScalar(1 + u * 1.9);
        c.cm.uniforms.uK.value = c.dm.uniforms.uK.value = 2 + u * 5;
        rift.u.uOpen.value = 2.6 * (1 - u * 0.2);
        shake(0.05 + u * 0.05);

        if (Math.random() < this.dt * 9) {
          fx.burst(
            'sparks',
            c.coreP.clone().addScaledVector(V(rnd(-1, 1), rnd(-1, 1), 0), 4),
            null,
            1.4,
          );
        }

        yield;
      }

      X.flash(1);
      this.ctx.slowmo(1.4);
      sfx('explosion', V(), { pitch: 0.5 });
      sfx('thunder', V(), { pitch: 0.4 });
      shake(1);
      fx.nova(V(0, 0.05, 0), { element: 'luz', r: 22, dur: 1.1 });
      c.setVisible(false);
      t = 0;

      while (t < 2.6) {
        t += this.dt;
        const u = Math.min(1, t / 2.4);
        rift.u.uOpen.value = 2 * (1 - u) ** 2;
        rift.u.uK.value = 0.9 - 0.45 * u;
        rift.u.uA.value.lerp(new THREE.Color(0.34, 0.44, 0.8), this.dt * 1.6);
        rift.u.uB.value.lerp(new THREE.Color(1.9, 1.15, 0.5), this.dt * 1.6);
        yield;
      }

      this.shot = null;
      cine.bars(false);
      P.cine = null;
      this.dead = true;
      this.mode = 'muerto';
      X.onDefeat?.(this);
    }
    // ---------------- cada fotograma
    update(dt, ctx) {
      this.dt = dt;
      this.rdt = X.rdt();
      this.t += dt;
      this.god = false;

      if (ctx.ai !== false || this.mode !== 'combate' || this.busy) {
        this.tick(dt);
      }

      if (this.mode === 'combate' && !this.held) {
        if (this.pendEnd && this.mode === 'combate') {
          this.pendEnd = false;
          this.interrupt(this.vencido());
        } else if (this.pendPhase && this.mode === 'combate') {
          const n = this.pendPhase;
          this.pendPhase = 0;
          this.pendBreak = 0;
          this.interrupt(this.fase(n));
        } else if (this.pendBreak && this.mode === 'combate') {
          const s = this.pendBreak;
          this.pendBreak = 0;

          if (!this.broken[s]) {
            this.interrupt(this.quiebre(s));
          }
        }
      }

      if (!P.alive && this.mode !== 'muerto') {
        if (this.held) {
          this.release();
        }

        this.prompt = null;
        cine.qte(null);
      }

      const G = c.u.uGl.value;

      for (const s of [-1, 1]) {
        const w = this.gT?.[s] ?? 1;
        const i = s < 0 ? 1 : 2;
        G.setComponent(i, G.getComponent(i) + (w - G.getComponent(i)) * (1 - Math.exp(-dt * 7)));
      }

      if (this.mode !== 'vencido') {
        const hw = 1 + (this.phase - 1) * 0.5;
        G.setW(G.w + (hw - G.w) * (1 - Math.exp(-dt * 4)));
        G.setX(G.x + (1 + (this.phase - 1) * 0.25 - G.x) * (1 - Math.exp(-dt * 4)));
      }

      if (P.cine) {
        P.iframes = Math.max(P.iframes, 0.3);
      }

      const L = this.limbs;

      for (const l of L) {
        l.exposed = l.off ? 0 : l.exposed;
      }

      const s = Math.max(this.hands[-1].g / this.hands[-1].G, this.hands[1].g / this.hands[1].G);
      this.poise = clamp(s, 0, 1) * 100;
      this.exposed = this.broken[-1] || this.broken[1] ? 1 : 0;

      // cámara
      if (!this.cam) {
        this.look(60, 0.43, 0.74);
      }

      const K = X.opts.camDin === false ? { d: 58, el: 0.47, w: 0.62, y: 6.2, k: 1.4 } : this.cam;
      const sh = this.shot?.();
      CAM.cine = sh || null;

      if (!sh) {
        const T = CAM.to;
        const dx = lat(P.pos);
        const dd = dep(P.pos);
        T.dist = K.d + 3 + Math.max(0, dd) * 0.55;
        T.el = K.el;
        T.w = K.w;
        T.foc
          .copy(F)
          .multiplyScalar(-6.0 + dd * 0.42)
          .addScaledVector(RT, dx * 0.16)
          .setY(K.y);
        CAM.k = K.k;
      }

      // indicación de acción
      const pr = this.prompt;

      if (pr && P.alive && !P.cine) {
        const q = pr.at();
        const n = Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < pr.r;
        const sc = this.sc(q);
        cine.prompt({ key: pr.key, label: pr.label, x: sc.x, y: sc.y, on: n });
      } else {
        cine.prompt(null);
      }
    }
    key(code) {
      if (code === 'KeyX' || code === 'Pad') {
        const pr = this.prompt;

        if (this.qte?.key === 'mash') {
          this.qte.press();
          return true;
        }

        if (this.qte) {
          this.qte.press();
          return true;
        }

        if (pr && P.alive && !P.cine) {
          const q = pr.at();

          if (Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < pr.r) {
            pr.act();
            return true;
          }
        }
      }

      if ((code === 'Space' || code === 'Enter') && cine.skipping) {
        this.skip();
        return true;
      }

      return !!P.cine || !!this.qte;
    }
    click(b) {
      if (this.qte) {
        if (b === 0) {
          this.qte.press();
        }

        return true;
      }

      return !!P.cine;
    }
    hit() {
      return { killed: false };
    }
    stun() {}
    applyStatus() {}
    setMark() {}
    parried() {}
    dispose() {
      if (this.gone) {
        return;
      }

      this.gone = this.removed = true;
      this.stopAll();
      this.stopAll('eco');
      this.release();

      for (const l of this.limbs) {
        l.dispose();
      }

      P.cine = null;
      CAM.def();
      cine.clear();
      show(false);

      if (B === this) {
        B = null;
      }

      audioHush(false);
    }
  }

  const audioHush = (v) => X.audio.setBoss?.(!v);
  return {
    c,
    rift,
    idle() {
      rift.u.uOpen.value = 1.1;
      rift.u.uK.value = 0.72;

      for (const s of [-1, 1]) {
        const C = W(s * 7.6, 0, -EDGE + 2.2);
        c.update(0.016);
        c.hand(s).set({
          p: V().copy(C).addScaledVector(F, -2.9).setY(0.95),
          q: orient(V().copy(F).setY(-0.05), UP),
          c: 0.34,
          sp: 1,
        });
      }

      c.body.set({ y: 4.6, lean: 0.2, f: 0.6 });

      for (let i = 0; i < 90; i++) {
        c.update(1 / 60);
      }
    },
    get boss() {
      return B;
    },
    show,
    SKY,
    spawn(ctx, o) {
      B = new Boss(ctx, o);
      enemies.push(B, ...B.limbs);
      CAM.snap();
      return B;
    },
    /** presentación en La Mesa: primero solo el cielo; luego sube el coloso */
    fondo(v, k = 0.72, open = 1) {
      rift.g.visible = v;

      if (!v) {
        c.setVisible(false);
        return;
      }

      rift.u.uK.value = k;
      rift.u.uOpen.value = open;
    },
    asoma() {
      c.reset();
      show(true);
      rift.u.uK.value = 0.74;
      rift.u.uOpen.value = 1.5;
      c.body.set({ y: -25, lean: 0.3, halo: 0, coreK: 0.2 });

      for (const s of [-1, 1]) {
        c.hand(s).set({
          p: c.W(s * 7, -22, 4),
          q: orient(V().copy(UP), V().copy(F).negate()),
          c: 0.5,
          sp: 1,
        });
      }

      c.update(0.016);
      c.body.go(4.6, { y: 4.4, lean: 0.22, halo: 1, coreK: 1.2 });

      for (const s of [-1, 1]) {
        c.rest(s, 4.2);
      }
    },
    /** en cada fotograma, antes de dibujar */
    frame(dt, t) {
      if (!rift.g.visible) {
        return;
      }

      if (B) {
        c.look.lerp(P.cine ? P.cine.p : P.pos, 1 - Math.exp(-dt * 4));
      }

      if (c.rig.visible) {
        c.update(dt);
      }

      rift.place(camera);
      rift.update(t, renderer);
    },
    key: (e) => !!B?.key(e.code),
    click: (b) => !!B?.click(b),
    /** hay una prueba de reflejos en pantalla */
    get reflejos() {
      return !!B?.qte;
    },
    warm(draw) {
      show(true);
      c.update(0.016);
      draw();
      show(false);
    },
  };
}
