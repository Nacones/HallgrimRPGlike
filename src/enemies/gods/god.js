// Motor de los guardianes de la segunda mazmorra. Cada ataque es un generador: `yield s` espera s segundos; `yield`, un fotograma.
// La vida se detiene en unos umbrales (`gates`) y ahí empieza una mecánica propia que hay que resolver para seguir.
import { damageEnemy } from '../../combat/damage.js';
import * as THREE from 'three';
import { cameraDirector as CAM } from '../../core/camera.js';
import { NPC, options, toughness } from '../../core/config.js';
import { game, player } from '../../core/state.js';
import { hitStop, toScreen } from '../../core/feedback.js';
import { heal } from '../../combat/areas.js';
import { loseHealth } from '../../combat/defense.js';
import { favors } from '../../combat/favors.js';
import { ui } from '../../ui/interface.js';
import { buildAnomaly } from '../anomaly-model.js';
import { borrowLamp } from '../../world/lamps.js';
import { enemyContext } from '../enemy-context.js';
import { marksBlow, strongBlow, tuneWave } from '../shared/ground.js';
import { guide } from '../shared/guide.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const TAU = Math.PI * 2;
export const { clamp, lerp } = THREE.MathUtils;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (l) => l[(Math.random() * l.length) | 0];
export const sgn = () => (Math.random() < 0.5 ? -1 : 1);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const ease = (k) => k * k * (3 - 2 * k);
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** guardianes de Egipto que pelean cuerpo a cuerpo */
const GUARDS = ['osiris', 'bastet', 'hijo'];
const t1 = V();
const FAR = 9999;

/** cosa del escenario que se puede golpear: quistes, estatuas, cubos, esferas… */
export class Prop {
  constructor(god, mesh, pos, o = {}) {
    Object.assign(this, {
      god,
      type: 'objeto',
      label: o.label || '',
      limb: true,
      fixed: true,
      tier: 1,
      element: o.element ?? god.element,
      hp: o.hp || 1,
      maxHp: o.hp || 1,
      radius: o.r || 0.8,
      height: o.h || 1.6,
      dead: false,
      removed: false,
      state: 'move',
      stateT: 9,
      status: { burn: 0, freeze: 0, root: 0, slow: 0, blind: 0, curse: 0 },
      mark: null,
      exposed: 0,
      aware: true,
      off: !!o.off,
      t: 0,
      kick: 0,
      o,
    });
    this.pos = pos.clone().setY(0);
    this.vel = V();
    this.push = V();
    this.dir = V(0, 0, 1);
    this.root = new THREE.Group();
    this.root.position.copy(pos);

    if (mesh) {
      this.mesh = mesh;
      this.root.add(mesh);
    }

    god.scene.add(this.root);
    god.ctx.enemies.push(this);
    god.props.push(this);
  }
  setMark(e) {
    this.mark = e;
  }
  applyStatus() {}
  stun() {}
  parried() {
    this.o.parry?.(this);
  }
  hit(h) {
    if (this.dead || this.off) {
      return { killed: false };
    }

    this.kick = 1;

    if (this.o.hit?.(h, this) === false) {
      return { killed: false };
    }

    this.hp -= h.dmg || 0;

    if (this.hp <= 0) {
      this.break();
    }

    return { killed: false };
  }
  break() {
    if (!this.dead) {
      this.o.die?.(this);
      this.quit();
    }
  }
  quit() {
    this.dead = this.removed = true;
    this.root.removeFromParent();
    const i = this.god.props.indexOf(this);

    if (i >= 0) {
      this.god.props.splice(i, 1);
    }
  }
  update(dt) {
    this.t += dt;
    this.kick = Math.max(0, this.kick - dt * 5);
    this.root.position.x = this.pos.x + Math.sin(this.t * 60) * this.kick * 0.05;
    this.root.position.z = this.pos.z;
    this.o.tick?.(this, dt);
  }
  dispose() {
    this.root.removeFromParent();
  }
}

export class God {
  /** `D`: {id, type, label, hp, scale, element, color, radius, height, armor, gates, data, bound} */
  constructor(scene, D, { x = 0, z = -6 } = {}) {
    const hp = D.hp * NPC.god * toughness()[0];
    Object.assign(this, {
      scene,
      ctx: enemyContext,
      D,
      type: D.type,
      label: D.label,
      element: D.element,
      tier: 5,
      god: true,
      kit: { ai: 'melee' },
      hp,
      maxHp: hp,
      radius: D.radius,
      height: D.height,
      dead: false,
      removed: false,
      engaged: true,
      attacking: false,
      casting: null,
      bigT: 0,
      aware: true,
      exposed: 0,
      ward: false,
      poise: 0,
      poiseMax: D.poise || 900,
      phase: 1,
      mark: null,
      status: { burn: 0, freeze: 0, root: 0, slow: 0, blind: 0, curse: 0 },
      state: 'spawn',
      stateT: 0,
      stateD: 9,
      c: { mass: 12, scale: D.scale },
      swinging: false,
      launched: false,
      ragdolling: false,
      ry: 0,
      co: [],
      H: [],
      props: [],
      extra: [],
      gate: 0,
      marks: 0,
      maxMarks: 0,
      markT: 0,
      hist: [],
      n: 0,
      t: 0,
      fast: 1,
      speed: 0,
      air: 0,
      mode: 'intro',
      seen: {},
      gone: false,
    });
    this.pos = V(x, 0, z);
    this.vel = V();
    this.push = V();
    this.dir = V(0, 0, 1);
    this.root = new THREE.Group();
    this.root.position.copy(this.pos);
    scene.add(this.root);

    if (D.data) {
      this.model = buildAnomaly(D.data, { color: D.color });
      this.body = new THREE.Group();
      this.body.scale.setScalar(D.scale);
      this.body.add(this.model.root);
      this.root.add(this.body);
      this.B = this.model.bones;
      // luz propia: que su forma se lea en salas oscuras
      this.lampara = borrowLamp(D.light || D.color, 26, 11, 1.5, this.root);
      this.lampara.position.set(0, D.height * 1.25, D.radius * 2.2);
    }

    this.enc = ui.encounter;
    this.cine = ui.cine;
    game.duel = this;
    favors.reset(this);
    // un paso atrás: el cuerpo entero y lo que viene por los bordes
    CAM.to.dist *= D.far || 1.2;
    this.camD = CAM.to.dist;
  }

  // ---------------- motor de guiones
  run(g, tag = 'atk') {
    const o = { g, w: 0, tag, done: false };
    this.co.push(o);
    return o;
  }
  *all(...gs) {
    const l = gs.map((g) => this.run(g));

    while (l.some((o) => !o.done)) {
      yield;
    }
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
  stopAll(all) {
    for (const o of this.co) {
      if (all || o.tag === 'atk') {
        o.done = true;
      }
    }

    for (const h of this.H) {
      h?.end?.();
    }

    this.H.length = 0;
    this.beam?.end();
    this.beam = null;
    this.unframe();
    this.speed = 0;
    this.goal = null;
    this.attacking = false;
    this.act = null;
    this.swift = null;
    this.onStop?.();
  }
  interrupt(g) {
    this.stopAll();
    this.brain = this.run(this.main(g));
  }

  // ---------------- utilidades de ataque
  sfx(n, p, o) {
    this.ctx.sfx(n, p || this.pos, o);
  }
  say(t) {
    this.cine.hint(t);
  }
  tip(id, t) {
    if (!this.seen[id]) {
      this.seen[id] = 1;
      this.say(t);
    }
  }
  /** marca en el suelo. Sin `dir`, o con la propia `this.dir`, sigue al cuerpo hasta que cae el golpe */
  tele(shape, pos, o) {
    const h = this.ctx.fx.telegraph(shape, V().copy(pos), {
      element: this.element,
      unblockable: true,
      ...o,
      dir: o.dir || this.dir,
    });
    h.follow = !o.dir || o.dir === this.dir;
    h.stick = h.follow && pos === this.pos && (o.stick ?? shape === 'cone');
    this.H.push(h);

    if (this.H.length > 26) {
      this.H.shift();
    }

    return h;
  }
  /** daño en zona. Si toca, suma marcas */
  area(o) {
    if (marksBlow(o)) {
      strongBlow(this, game.time);
    }

    const r = this.ctx.areaHit({ e: this, heavy: true, unblockable: true, dir: this.dir, ...o });

    if (r === 'hit' && o.marks !== 0) {
      this.addMark(o.marks || 1);
    }

    return r;
  }
  melee(o) {
    const r = this.ctx.meleeHit({
      pos: this.pos.clone(),
      dir: this.dir.clone(),
      heavy: true,
      e: this,
      ...o,
    });

    if (r === 'hit' && o.marks !== 0) {
      this.addMark(o.marks || 1);
    }

    return r;
  }
  /** aviso y golpe en un círculo, sin esperar */
  drop(p, r, dur, dmg, then, o = {}) {
    const q = p.clone().setY(0);
    this.tele('circle', q, { r, dur, ...o });
    return this.run(
      (function* (g) {
        yield dur;
        g.area({ shape: 'circle', pos: q, r, dmg, sky: true, ...o });
        then?.(q);
      })(this),
      o.tag || 'atk',
    );
  }
  /** sitios donde los guardianes no pueden entrar: refugios y objetivos de la mecánica, { x, z, r } */
  guards({ zones }) {
    this.guardZones = zones;
  }
  /**
   * Quien estorba durante una mecánica: guardianes fuertes que pelean de cerca. Ninguno llama nada del cielo.
   * El motor lo llama en cada fotograma mientras hay una mecánica abierta. D.quiet: mecánicas que van sin ellos.
   */
  muster(dt) {
    if (!this.mec || this.D.quiet?.includes(this.gate)) {
      return;
    }

    if (this.guardOf !== this.gate) {
      this.guardOf = this.gate;
      this.guardN = 0;
      this.guardT = this.D.many?.includes(this.gate) ? 0.4 : 2.4;
      this.guardZones = [];
    }

    const zones = this.guardZones;
    const alive = this.ctx.enemies.filter((e) => e.guardian && !e.dead).length;
    // de dos en dos desde la segunda mecánica; uno solo cuando hay que romperle la barra al dios
    const together =
      (this.gate > 1 || this.D.many?.includes(this.gate)) &&
      !this.brk &&
      !this.D.few?.includes(this.gate)
        ? 2
        : 1;

    if (alive >= together || this.guardN >= together * 2 || (this.guardT -= dt) > 0) {
      return;
    }

    if (this.sentry(this.guardSpot(zones))) {
      this.guardT = this.D.many?.includes(this.gate) ? 1.2 : 5;
      this.guardN++;
    }
  }
  /** hace entrar un guardián en `p` */
  sentry(p) {
    if (!p) {
      return null;
    }

    const kinds = this.D.guards || GUARDS;
    this.turnN = (this.turnN ?? this.gate) + 1;
    const e = this.ctx.spawnEnemy(kinds[this.turnN % kinds.length], {
      x: p.x,
      z: p.z,
      element: this.element,
    });

    if (!e?.pos) {
      return null;
    }

    Object.assign(e, { guardian: true, add: true, aware: true, costra: 0, costraMax: 0 });
    e.hp = e.maxHp *= 0.8;
    this.ctx.fx.ring(p.clone().setY(0.05), { color: this.D.color, r0: 0.4, r1: 3, dur: 0.6 });
    this.ctx.fx.burst('dust', p.clone().setY(0.1), null, 1.6);
    this.sfx('enemy_wind', p);
    this.tip('guardias', 'Acude un guardián. Cumple la orden primero, o quítalo de en medio');
    return e;
  }
  /** al resolver la mecánica, y al morir el dios, los guardianes caen */
  dismiss() {
    for (const e of this.ctx.enemies.slice()) {
      if (e.guardian && !e.dead) {
        damageEnemy(e, 1e9, { el: null, noReact: true, dot: true });
      }
    }
  }
  /** entra lejos del campeón y nunca encima de un sitio donde haya que estar */
  guardSpot(zones) {
    for (let i = 0; i < 24; i++) {
      const a = rnd(0, TAU);
      const d = rnd(6, 10);
      const p = V(player.pos.x + Math.sin(a) * d, 0, player.pos.z + Math.cos(a) * d);
      const q = this.inside ? this.inside(p) || p : this.keep(p, 1);

      if (
        q?.x !== undefined &&
        flat(q, player.pos) > 5 &&
        flat(q, this.pos) > this.radius + 1.2 &&
        !zones.some((z) => flat(q, z) < (z.r ?? 2) + 1.2)
      ) {
        return V(q.x, 0, q.z);
      }
    }

    return null;
  }
  boom(p, r = 3, k = 1, element = this.element) {
    const { fx } = this.ctx;
    fx.burst('stone', V(p.x, 0.1, p.z), null, 1.4 * k);
    fx.burst('dust', V(p.x, 0.1, p.z), null, 1.8 * k);
    fx.decal('crack', V(p.x, 0, p.z), r * 1.4);
    fx.nova(V(p.x, 0.05, p.z), { element, r: r * 1.1, dur: 0.4 });
    this.sfx('slam_huge', p, { vol: 0.9 * k });
    this.ctx.shake(0.5 * k);
  }
  /** anillo por el suelo; se cruza por sus huecos o esquivando */
  wave(p, o = {}) {
    const { r0, r1, speed, w, gaps, dmg, heavy, marks, soft } = tuneWave(
      this,
      {
        r0: 0.5,
        r1: 12,
        speed: 7,
        w: 0.8,
        gaps: [],
        dmg: 26,
        heavy: true,
        ...o,
      },
      game.time,
    );
    const pos = V(p.x, 0, p.z);
    const dur = Math.abs(r1 - r0) / speed;
    const h = this.ctx.fx.shockring(pos, {
      r0,
      r1,
      dur,
      w,
      soft,
      element: this.element,
      gap: gaps[0] ? gaps[0][1] * 2 : 0,
      gapDir: gaps[0] ? gaps[0][0] : 0,
      gaps: gaps.map((g) => [g[0], g[1] * 2]),
    });
    this.sfx('wave', pos, { pitch: 0.7, vol: 0.7 });
    return this.run(
      (function* (g) {
        let t = 0;
        let hit = false;

        while (t < dur) {
          t += g.dt;
          const r = r0 + (r1 - r0) * Math.min(1, t / dur);
          const x = player.pos.x - pos.x;
          const z = player.pos.z - pos.z;
          const a = Math.atan2(x, z);

          if (
            !hit &&
            Math.abs(Math.hypot(x, z) - r) < w / 2 + 0.2 &&
            !gaps.some((q) => Math.abs(wrap(a - q[0])) < q[1])
          ) {
            const s = g.area({
              shape: 'ring',
              onda: true,
              marks,
              pos,
              r: r + w / 2,
              r0: Math.max(0, r - w / 2),
              dir: V(x, 0, z).normalize(),
              dmg,
              heavy,
            });
            hit = s !== 'miss';
          }

          yield;
        }

        h?.end?.();
      })(this),
      'eco',
    );
  }
  aim(lead = 0.2) {
    const { pos, vel } = player;
    return this.keep(V(pos.x + vel.x * lead, 0, pos.z + vel.z * lead), 0.3);
  }
  /** dirección desde el dios hasta `p` */
  dirTo(p) {
    return V(p.x - this.pos.x, 0, p.z - this.pos.z).normalize();
  }
  keep(p, m = 1) {
    const b = (this.D.bound || 13.5) - m;
    p.x = clamp(p.x, -b, b);
    p.z = clamp(p.z, -b, b);
    return p;
  }
  /** daño de sala que solo se evita cumpliendo la mecánica */
  smite(frac) {
    if (!player.alive || player.cine) {
      return;
    }

    loseHealth(player.maxHp * frac * favors.guard(), true);
    game.hurtFlash = 1;
    this.ctx.shake(0.8);
  }
  *face(T = 0.4, rate = 7, p = null) {
    let t = 0;

    while (t < T) {
      t += this.dt;
      this.turnTo(p || player.pos, rate);
      yield;
    }
  }
  turnTo(p, rate) {
    const d = wrap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.ry);
    this.ry += clamp(d, -rate * this.dt, rate * this.dt);
    return Math.abs(d);
  }
  /** se acerca (o se coloca) hasta quedar a `dist` */
  *approach(dist = 4, T = 2.4, v = 5) {
    let t = 0;

    while (t < T) {
      t += this.dt;
      const d = flat(this.pos, player.pos);
      const a = this.turnTo(player.pos, 4);

      if (d < dist && a < 0.5) {
        break;
      }

      this.speed +=
        ((d < dist ? 0 : a > 1.2 ? v * 0.35 : v) - this.speed) * Math.min(1, this.dt * 5);
      yield;
    }

    this.speed = 0;
  }
  *moveTo(p, T, h = 0, k = ease) {
    const a = this.pos.clone();
    let t = 0;

    while (t < T) {
      t = Math.min(T, t + this.dt);
      const u = k(t / T);
      this.pos.lerpVectors(a, p, u).setY(0);
      this.air = Math.sin((t / T) * Math.PI) * h;
      yield;
    }

    this.air = 0;
  }
  /** queda abierto: recibe daño completo y no actúa */
  *open(T, text) {
    this.exposed = T;
    this.attacking = false;
    this.poise = 0;

    if (text) {
      this.say(text);
    }

    this.pose('caido', T);
    yield T;
    this.exposed = 0;
    this.pose('', 0.4);
    yield 0.4;
  }
  /** estrella blanca: una postura que hay que romper antes de que acabe el tiempo */
  *star(max, T, label = 'Rompe su postura', o = {}) {
    this.brk = { hp: max, max, only: o.only };

    if (!this.mec) {
      this.cine.title('Estrella blanca', label);
    }

    this.sfx('boss_phase', this.pos, { pitch: 1.2 });
    let t = 0;

    while (t < T && this.brk.hp > 0) {
      t += this.dt;
      this.enc.set('estrella', {
        label: `${label}: ${Math.ceil(T - t)}`,
        frac: this.brk.hp / max,
        color: '#fff2cf',
        tone: T - t < 4 ? 'peligro' : '',
      });
      o.tick?.(t / T);
      yield;
    }

    const ok = this.brk.hp <= 0;
    this.brk = null;
    this.enc.clear('estrella');

    if (ok) {
      this.win();
    }

    return ok;
  }
  // ---------------- cambio de fase
  *threshold(n) {
    yield* this.change(n);
    yield* this['gate' + n]();
  }
  /** la cámara baja y lo rodea mientras se rehace; nadie pega ni recibe */
  *change(n) {
    this.ctx.clearShots?.();
    this.ctx.slowmo(0.7);
    this.sfx('boss_phase', this.pos, { pitch: 0.8 });
    this.pose('cambio', 2.6);
    yield* this.scene_(2.6, n % 2 ? 1 : -1);
    this.pose('', 0.4);
  }
  /** plano corto alrededor del dios durante `T` segundos */
  *scene_(T, side = 1, { r = 2.5, low = 0.32, look = 0.6, fov = 38 } = {}) {
    const h = this.height * 1.15;
    const b = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    this.cine.bars(true);
    this.framed = true;
    player.cine = { p: player.pos.clone(), ry: b + Math.PI, run: 0 };
    let t = 0;

    while (t < T) {
      t += this.dt;
      const k = ease(Math.min(1, t / T));
      const a = b + side * (0.75 - k * 0.55);
      const d = h * r * (1.12 - 0.22 * k);
      CAM.cine = {
        p: V(
          this.pos.x + Math.sin(a) * d,
          Math.max(0.7, h * (low + 0.1 * k)),
          this.pos.z + Math.cos(a) * d,
        ),
        l: V(this.pos.x, h * look + Math.max(0, this.air), this.pos.z),
        cut: t < 0.05,
        in: 0.4,
        fov,
      };
      yield;
    }

    this.unframe();
  }
  /** plano fijo desde arriba que enseña toda la sala mientras el campeón se mueve libre */
  wide(on = true) {
    this.framed = on;
    CAM.cine = on ? { p: V(15.5, 25, 16.5), l: V(0, 0, 0.6), in: 0.8, fov: 40 } : null;
  }
  unframe() {
    if (this.framed) {
      this.framed = false;
      CAM.cine = null;
      player.cine = null;
      this.cine.bars(false);
    }
  }
  // ---------------- guía: qué hacer, dónde y por qué se falló
  /** presenta la mecánica y deja leerla; la primera vez, con calma, y nada ataca mientras tanto */
  *brief(id, title, todo, step = '') {
    const n = guide.known(id);
    this.mec = { id, title };
    this.ctx.clearShots?.();
    guide.mission({ id, title, todo, step });
    this.sfx('rune_on', player.pos);
    yield n > 1 ? 0.9 : n ? 1.7 : 3;
  }
  /** cambia la orden sin cambiar de mecánica */
  ask(todo, step = '', tone = '') {
    if (this.mec) {
      guide.mission({ ...this.mec, todo, step, tone });
    }
  }
  /** cierra la tarjeta con el resultado */
  verdict(good, text) {
    const m = this.mec;

    if (!m) {
      return;
    }

    guide.clear();
    guide.learn(m.id, good ? 2 : 1);
    guide.mission({
      id: m.id,
      title: good ? 'Bien hecho' : 'Fallaste',
      todo: text,
      tone: good ? 'bien' : 'mal',
    });
    this.mec = null;
    this.run(
      (function* () {
        yield good ? 2 : 4.2;
        guide.clear();
      })(),
      'eco',
    );
  }
  /** falló: dice por qué. La primera vez que ves una mecánica el castigo es menos de la mitad */
  fail(frac, why) {
    const novice = this.mec && guide.known(this.mec.id) < 1;
    this.smite(novice ? frac * 0.42 : frac);
    this.verdict(false, why);
  }
  /** la mecánica salió bien: destello, favor divino y algo de aire */
  win(text) {
    const { fx } = this.ctx;
    hitStop(0.09);
    this.ctx.slowmo(0.5);
    this.ctx.shake(0.6);
    fx.nova(this.pos.clone().setY(0.05), { element: 'luz', r: 7, dur: 0.5 });
    this.sfx('guard_break');
    this.sfx('crit');
    favors.add(38);
    this.verdict(true, text || 'Ahora golpéalo');
    this.dismiss();
    heal(player.maxHp * 0.12);
  }
  /** secuencia de teclas contra el reloj. `stay`: al terminar, el jugador sigue en la escena */
  *keys(n, T, stay = false) {
    const K = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
    const L = Array.from({ length: n }, () => pick(K));
    let i = 0;
    let bad = 0;
    player.cine ??= { p: player.pos.clone(), ry: player.ry };
    this.qte = {
      press: (c) => {
        const a = { ArrowUp: 'KeyW', ArrowLeft: 'KeyA', ArrowDown: 'KeyS', ArrowRight: 'KeyD' }[c];

        if ((a || c) === L[i]) {
          i++;
          this.sfx('ui_click', player.pos);
          this.sfx('rune', player.pos, { pitch: 0.9 + i * 0.12, vol: 0.6 });
        } else if (K.includes(a || c)) {
          bad = 0.35;
          i = 0;
          this.sfx('resist', player.pos);
        }
      },
    };
    let t = 0;

    while (t < T && i < n) {
      t += this.dt;
      bad = Math.max(0, bad - this.dt);
      this.enc.seq(L, i, 1 - t / T, bad > 0);
      yield;
    }

    if (stay) {
      this.qte = null;
      this.enc.seq(null);
    } else {
      this.freePlayer();
    }

    return i >= n;
  }
  freePlayer() {
    this.qte = null;
    this.enc.seq(null);

    if (player.cine) {
      player.cine = null;
    }
  }
  *beamSweep(from, a0, a1, T, o = {}) {
    const { fx } = this.ctx;
    const el = o.element || this.element;
    const w = o.w || 1.3;
    const len = o.len || 30;
    const b = (this.beam = fx.beam({ element: el, width: w }));
    let t = 0;
    let k = 0;
    this.sfx('charge_boss', player.pos, { pitch: 0.6 });

    while (t < T) {
      t += this.dt;
      const a = lerp(a0, a1, (o.ease || ((x) => x))(Math.min(1, t / T)));
      const O = from();
      const d = V(Math.sin(a), 0, Math.cos(a));
      b.set(O, V(O.x, 0.25, O.z).addScaledVector(d, len));
      const px = player.pos.x - O.x;
      const pz = player.pos.z - O.z;
      const al = px * d.x + pz * d.z;

      if ((k -= this.dt) < 0 && al > 0 && al < len && Math.abs(px * d.z - pz * d.x) < w + 0.3) {
        k = 0.25;
        this.area({
          shape: 'circle',
          pos: player.pos.clone().addScaledVector(d, -0.3),
          r: 1,
          dmg: o.dmg || 20,
          heavy: false,
          marks: o.marks,
        });
      }

      if (Math.random() < this.dt * 24) {
        fx.burst('sparks', V(O.x, 0.1, O.z).addScaledVector(d, rnd(3, len * 0.7)), null, 0.6);
      }

      this.ctx.shake(0.04);
      o.tick?.(d, O);
      yield;
    }

    b.end();
    this.beam = null;
  }

  // ---------------- marcas: al llenarse, mueres
  addMark(n = 1) {
    if (!this.maxMarks || favors.pure()) {
      return;
    }

    this.marks = Math.min(this.maxMarks, this.marks + n);
    this.markT = 0;

    if (this.marks >= this.maxMarks && player.alive) {
      this.marks = 0;
      this.onFull ? this.onFull() : this.smite(9);
    }

    this.paintMarks();
  }
  cleanMarks(n = 99) {
    if (this.marks > 0) {
      this.marks = Math.max(0, this.marks - n);
      this.sfx('barrier_gain', player.pos, { vol: 0.5 });
      this.ctx.fx.burst('embers', V(player.pos.x, 1, player.pos.z), UP, 0.8);
      this.paintMarks();
    }
  }
  paintMarks() {
    if (this.maxMarks) {
      this.enc.set('marcas', {
        label: this.markName || 'Marcas',
        n: this.marks,
        max: this.maxMarks,
        color: this.markColor || '#ff7a5a',
        tone: this.marks >= this.maxMarks - 2 ? 'peligro' : '',
      });
    }
  }

  // ---------------- cerebro
  *main(first) {
    if (first) {
      yield* first;
    } else {
      yield* this.intro();
    }

    this.mode = 'combate';
    this.state = 'move';
    this.stateT = 0;

    while (!this.dead) {
      const m = this.choose();
      this.last = m;
      this.hist.push(m);

      if (this.hist.length > 2) {
        this.hist.shift();
      }

      this.n++;
      this.attacking = true;
      this.act = m;
      yield* this[m]();
      this.attacking = false;
      this.act = null;
      this.pose('', 0.3);
      yield (this.D.rest || [0.9, 0.65, 0.45, 0.35])[Math.min(this.phase - 1, 3)];
    }
  }
  choose() {
    const L = this.menu();

    for (const h of this.hist) {
      if (L[h]) {
        L[h] *= h === this.last ? 0 : 0.35;
      }
    }

    let s = 0;

    for (const k in L) {
      s += L[k];
    }

    let r = Math.random() * s;

    for (const k in L) {
      if ((r -= L[k]) <= 0 && L[k] > 0) {
        return k;
      }
    }

    return Object.keys(L)[0];
  }
  *intro() {
    yield 0.4;
  }
  pose() {}

  // ---------------- daño
  hit(h = {}) {
    if (this.dead || this.state === 'spawn' || this.mode === 'evento') {
      return { killed: false };
    }

    const dot = h.stagger === 0 && !h.knock;
    const d = h.dmg || 0;

    if (this.brk && !dot && this.brk.only?.() !== false) {
      this.brk.hp -= d * (h.heavy ? 1.6 : 1);
    }

    const k =
      (this.exposed > 0 ? 1.15 : (this.D.armor ?? 0.55)) * favors.wound() * (this.soft ?? 1);
    this.hp -= d * k;

    if (this.model) {
      this.model.uniforms.uF.value = dot ? 0.12 : this.exposed > 0 ? 0.8 : 0.32;
    }

    if (!dot && !(this.exposed > 0) && !this.brk && this.mode === 'combate') {
      this.addPoise(d * (h.heavy ? 1.4 : 0.8));
    }

    const g = this.D.gates;
    const lim = this.gate < g.length ? g[this.gate] * this.maxHp : 0;

    if (this.hp <= lim) {
      if (lim > 0) {
        this.hp = lim;
        this.pendGate = true;
      } else if (this.brk || this.mode === 'mecanica') {
        this.hp = 1;
      } else {
        this.kill();
        return { killed: true };
      }
    }

    return { killed: false };
  }
  addPoise(n) {
    this.poise += n;

    if (this.poise >= this.poiseMax) {
      this.poise = 0;
      this.pendBreak = true;
    }
  }
  setMark(el) {
    this.mark = el || null;
  }
  alert() {}
  stun() {}
  parried() {
    favors.add(14);
    this.addPoise(this.poiseMax * 0.22);
    this.onParry?.();
  }
  applyStatus(n, s) {
    if (!this.dead && n in this.status && !/freeze|root/.test(n)) {
      this.status[n] = s > 0 ? Math.max(this.status[n], s * (n === 'slow' ? 0.4 : 1)) : 0;
    }
  }
  kill() {
    this.hp = 0;
    this.dead = true;
    this.state = 'dead';
    this.stateT = 0;
    this.stopAll(true);
    this.freePlayer();
    this.clean();
    this.sfx('enemy_die');
    this.sfx('brute_roar', this.pos, { pitch: 0.55 });
    this.pose('muerte', 9);

    this.dismiss();
    this.onKill?.();
  }
  /** retira todo lo que el combate puso en la sala */
  clean() {
    for (const p of this.props.slice()) {
      p.quit();
    }

    for (const o of this.extra) {
      o.removeFromParent();
    }

    this.extra.length = 0;
    this.maxMarks = 0;
    this.enc.clear();
    guide.clear();
    this.mec = null;
    this.ctx?.dim?.(1);

    if (this.ctx) {
      this.ctx.hold = null;
    }
  }

  // ---------------- cada fotograma
  update(dt, ctx) {
    this.ctx = ctx;
    this.dt = dt;
    this.t += dt;
    this.stateT += dt;

    if (this.removed) {
      return;
    }

    this.exposed = Math.max(0, this.exposed - dt);

    for (const k in this.status) {
      this.status[k] = Math.max(0, this.status[k] - dt);
    }

    if (!this.dead) {
      if (!this.brain) {
        this.brain = this.run(this.main());
      }

      if (ctx.ai !== false) {
        if (this.pendGate && this.mode === 'combate') {
          const n = ++this.gate;
          this.pendGate = this.pendBreak = false;
          this.phase = n + 1;
          this.mode = 'mecanica';
          this.poise = 0;
          game.run?.save?.();
          this.interrupt(this.threshold(n));
        } else if (this.pendBreak && this.mode === 'combate') {
          this.pendBreak = false;
          hitStop(0.08);
          this.sfx('guard_break');
          this.interrupt(this.open(this.D.openT || 4.6, 'Postura rota: golpea'));
        }

        this.tick(dt);
        this.muster(dt);
      }

      if (this.maxMarks && this.marks && (this.markT += dt) > 14) {
        this.cleanMarks(1);
        this.markT = 8;
      }

      favors.update(dt);
      this.enc.favor?.(favors);
    }

    if (!player.alive && this.qte) {
      this.freePlayer();
    }

    this.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));

    for (const h of this.H) {
      if (h.follow && h.alive && h.t < 1) {
        h.dir.copy(this.dir);

        if (h.stick) {
          h.pos.set(this.pos.x, h.pos.y, this.pos.z);
        }
      }
    }

    if (this.speed) {
      this.pos.addScaledVector(this.dir, this.speed * dt * (this.status.slow > 0 ? 0.8 : 1));
    }

    if (!this.free) {
      this.keep(this.pos, 0.4);
    }

    this.root.position.set(this.pos.x, this.air, this.pos.z);
    this.root.rotation.y = this.ry;
    this.animate(dt);
    this.watch();

    if (this.model) {
      const U = this.model.uniforms;
      const to = this.dead
        ? Math.max(0, 1 - this.stateT / 2.6)
        : this.exposed > 0
          ? 1.7 + 0.5 * Math.sin(this.t * 14)
          : (this.glow ?? 1);
      U.uE.value += (to - U.uE.value) * (1 - Math.exp(-dt * 8));
      this.model.frame(dt, ctx.camera);
    }
  }
  animate() {}
  /** encuadre del duelo: el jugador manda, pero el dios nunca se sale del cuadro */
  watch() {
    const T = CAM.to;
    const d = flat(this.pos, player.pos);
    const on = !this.dead && options.camDin !== false;
    T.foc.copy(this.pos).setY(1 + this.height * 0.3);
    T.w = on ? 0.32 * clamp((d - 1.5) / 5, 0, 1) : 0;
    T.dist = this.camD * (1 + (on ? 0.2 * clamp((d - 7) / 12, 0, 1) : 0));
    CAM.k = 1.7;
  }

  // ---------------- entrada
  key(e) {
    if (this.qte) {
      this.qte.press(e.code);
      return true;
    }

    return favors.key(e.code);
  }
  get reflejos() {
    return !!this.qte;
  }
  screen(p) {
    return toScreen(t1.copy(p));
  }
  dispose() {
    if (this.gone) {
      return;
    }

    this.gone = this.removed = true;
    this.stopAll(true);
    this.freePlayer();
    this.clean();
    favors.hide();

    if (game.duel === this) {
      game.duel = null;
    }

    CAM.def();
    this.lampara?.release();
    this.root.removeFromParent();
    this.model?.dispose();
  }
}

export { FAR };
