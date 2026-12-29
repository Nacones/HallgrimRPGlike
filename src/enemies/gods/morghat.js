// Mórghat, Señor del Lodo, a su verdadero tamaño: la sala es su espalda. Camina por el pantano con el campeón encima,
// se sacude para tirarlo y manda la mano a buscarlo. Se le arrancan los clavos, se suelta lo que pesa y se llega a la nuca.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { game, player } from '../../core/state.js';
import { cameraDirector as CAM } from '../../core/camera.js';
import { hitStop } from '../../core/feedback.js';
import { mud } from '../../run/mud.js';
import { buildAnomaly, loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { God, TAU, UP, V, clamp, ease, flat, lerp, rnd, sgn } from './god.js';
import { portal } from './props.js';
import { F, Limb, RT, RY, Vharos, W, dep, lat } from './vharos.js';

const S = 10;
const LODO = 0xb0d040;
/** la espalda se esculpió a cuatro metros por unidad y baja un poco para que sus losas no tapen los avisos */
const BACK = 4;
const SINK = -0.24;
const SWAMP = -15;
const D = {
  type: 'morghat',
  label: 'Mórghat, Señor del Lodo',
  corto: 'Mórghat',
  hp: 15000,
  scale: 1,
  element: 'tierra',
  color: LODO,
  radius: 0,
  height: 5,
  armor: 0.8,
  poise: 1400,
  gates: [0.7, 0.42, 0.16],
  bound: 13,
  guards: ['ahogado', 'sabueso'],
  many: [1],
  quiet: [2],
  few: [3],
  openT: 5,
  rest: [0.8, 0.55, 0.4, 0.3],
};
let BACKDATA = null;

export async function load() {
  [D.data, BACKDATA] = await Promise.all([loadAnomaly('morghat'), loadAnomaly('lomo')]);
}

const bronze = new THREE.MeshStandardMaterial({
  color: 0x9a7434,
  roughness: 0.42,
  metalness: 0.85,
});
const wood = new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.85 });
const stone = new THREE.MeshStandardMaterial({ color: 0x77765f, roughness: 0.9 });
const steel = new THREE.MeshStandardMaterial({ color: 0x8f9490, roughness: 0.4, metalness: 0.8 });
const shadowed = (g, m) => {
  const q = new THREE.Mesh(g, m);
  q.castShadow = q.receiveShadow = true;
  return q;
};

/** lanza hundida en el lomo: a ella se agarra uno cuando el coloso se sacude */
function lance() {
  const g = new THREE.Group();
  const s = shadowed(new THREE.CylinderGeometry(0.075, 0.09, 4.2, 10), wood);
  s.position.y = 1.7;
  const b = shadowed(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 12), bronze);
  b.position.y = 0.35;
  const cap = shadowed(new THREE.ConeGeometry(0.12, 0.4, 10), bronze);
  cap.position.y = 3.95;
  const rag = shadowed(
    new THREE.PlaneGeometry(0.75, 1.1, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c2a20, roughness: 0.95, side: 2 }),
  );
  rag.position.set(0.4, 2.9, 0);
  g.userData.rag = rag;
  g.add(s, b, cap, rag);
  return g;
}

/** clavo de bronce que sujeta la rueda de molino a su espalda */
function nail() {
  const g = new THREE.Group();
  const s = shadowed(new THREE.CylinderGeometry(0.26, 0.2, 2, 8), bronze);
  s.position.y = 0.7;
  const h = shadowed(new THREE.CylinderGeometry(0.62, 0.52, 0.34, 8), bronze);
  h.position.y = 1.8;
  const r = shadowed(new THREE.TorusGeometry(0.46, 0.09, 8, 24), steel);
  r.position.y = 1.25;
  r.rotation.x = 1.2;
  g.add(s, h, r);
  return g;
}

/** tronco muerto del pantano, para que se vea que el coloso avanza */
function trunks(n) {
  const L = [new THREE.CylinderGeometry(0.16, 0.95, 1, 8, 6).translate(0, 0.5, 0)];

  // ramas peladas que se abren hacia arriba
  for (let i = 0; i < 6; i++) {
    const h = 0.42 + i * 0.09;
    const a = i * 2.4;
    const g = new THREE.CylinderGeometry(0.02, 0.17 - i * 0.015, 2.6 - i * 0.24, 5, 3);
    g.translate(0, 1.3 - i * 0.12, 0).rotateX(0.95 - i * 0.08);
    // el alto del tronco se escala aparte: la rama se aplana para que no se estire
    g.scale(1, 0.09, 1).rotateY(a).translate(0, h, 0);
    L.push(g);
  }

  const g = mergeGeometries(L);
  const p = g.attributes.position;

  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) + Math.sin(y * 7) * 0.35 * y);
    p.setZ(i, p.getZ(i) + Math.cos(y * 5) * 0.3 * y);
  }

  g.computeVertexNormals();
  const m = new THREE.InstancedMesh(
    g,
    new THREE.MeshStandardMaterial({ color: 0x1b2118, roughness: 1 }),
    n,
  );
  m.frustumCulled = false;
  return m;
}

const LANCES = [
  [-7.4, -2.6],
  [7.4, -2.6],
  [-6, 6.4],
  [6, 6.4],
];
const NAILS = [
  [0, -5.4],
  [-4.9, 3.2],
  [4.9, 3.2],
];

export class Morghat extends Vharos {
  constructor(scene, _, o) {
    super(scene, _, o, { D, S, arm: 1.75, facing: RY + Math.PI, hs: 1, seat: W(0, -19.6, -17.5) });
    this.deaf = true;
    this.maxMarks = 0;
    this.lances = [];
    this.nails = [];
    this.gait = 0;
    this.rise_ = 0;
    this.drop_ = 0;
    this.B.rueda.scale.setScalar(0.001);
    this.rim.color.setHex(0xc8e0a0);
    this.rim.intensity = 1300;
    // la espalda
    const back = (this.back = buildAnomaly(BACKDATA, { color: LODO }));
    back.root.scale.setScalar(BACK);
    back.root.rotation.y = RY;
    back.root.position.y = SINK;
    scene.add(back.root);
    // el pantano que queda abajo y los troncos que van pasando
    this.swamp = new THREE.Mesh(
      new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x2c3524, roughness: 0.3, metalness: 0 }),
    );
    this.swamp.position.y = SWAMP;
    this.woods = trunks(46);
    this.path = Array.from({ length: 46 }, (_v, i) => ({
      x: (i % 2 ? 1 : -1) * rnd(19, 52),
      d: rnd(-70, 40),
      h: rnd(9, 19),
      r: rnd(0.7, 1.5),
      a: rnd(0, TAU),
    }));
    scene.add(this.swamp, this.woods);
    this.scenery = [back.root, this.swamp, this.woods];
    this.wound = portal(0xc8ff60, 0x3a5a10);
    this.wound.rotation.x = -Math.PI / 2;
    this.wound.position.y = 0.1;
    this.wound.scale.setScalar(0.001);
    this.wound.visible = false;
    scene.add(this.wound);
    this.scenery.push(this.wound);

    for (const [x, d] of LANCES) {
      const m = lance();
      m.position.copy(W(x, SINK, d));
      m.rotation.set(rnd(-0.12, 0.12), rnd(0, TAU), rnd(-0.12, 0.12));
      scene.add(m);
      this.scenery.push(m);
      this.lances.push({ p: W(x, 0, d), m });
    }

    for (const [x, d] of NAILS) {
      const m = nail();
      m.position.copy(W(x, SINK, d));
      m.rotation.set(rnd(-0.2, 0.2), rnd(0, TAU), rnd(-0.2, 0.2));
      scene.add(m);
      this.scenery.push(m);
      this.nails.push({ p: W(x, 0, d), m, k: 0, out: false });
    }
  }
  sky() {
    const { rift } = game.titan;
    rift.g.visible = true;
    // aquí no hay ruinas flotando: solo el cielo
    this.ruins = rift.g.children.filter((m) => m !== rift.sky && m.visible);
    this.ruins.forEach((m) => {
      m.visible = false;
    });
    rift.u.uOpen.value = 0.62;
    rift.u.uK.value = 0.4;
    rift.u.uA.value.setRGB(0.2, 0.36, 0.16);
    rift.u.uB.value.setRGB(0.75, 0.95, 0.5);
    CAM.fogT = 1;
  }
  setup() {
    super.setup();
    this.llaga = new Limb(this, 'llaga', { r: 3.2, h: 1.6, k: 1.25 });
    this.bells.length = 0;
    this.pt = { R: W(11, 0, -9), L: W(-11, 0, -9) };
    this.to = { R: this.pt.R.clone(), L: this.pt.L.clone() };
    this.rest('R');
    this.rest('L');

    if (this.gate > 0) {
      this.unwheel(true);
    }
  }
  // ---------------- cuerpo
  rest(s) {
    this.move(s, W(s === 'R' ? 12.5 : -12.5, 0.4, -9.5), 4, 0.7);
    this.mv[s].rest = false;
  }
  /** dentro del lomo: un redondel, sin salirse por los flancos */
  inside(p, m = 1.4) {
    const r = Math.hypot(p.x, p.z);
    const R = 13.6 - m;

    if (r > R) {
      p.x *= R / r;
      p.z *= R / r;
    }

    const q = -dep(p) - (9.6 - m);

    if (q > 0) {
      p.addScaledVector(F, q);
    }

    return p.setY(0);
  }
  /** echa el hombro atrás para llegar más lejos */
  reach(p) {
    this.lean = { x: clamp(lat(p) * 0.35, -4, 4), d: clamp(dep(p) + 5, 0, 7) * 0.7 };
  }
  heard(lead = 0) {
    return this.aim(lead);
  }
  menu() {
    return {
      manotazo: 3,
      barrida: 2,
      sacudida: 2.4,
      lodo: 1.6,
      trepan: this.ctx.enemies.some((e) => e.guardian && !e.dead) ? 0 : 1.8,
      soplo: this.phase > 1 ? 2 : 0.8,
    };
  }
  // ---------------- ataques
  /** la mano pasa por encima del hombro y te busca */
  *manotazo() {
    const n = this.phase > 2 ? 3 : 2;

    for (let i = 0; i < n; i++) {
      const fin = i === n - 1;
      const C = this.aim(0.3);
      const s = this.side(C);
      const T = (fin ? 1.1 : 0.85) * this.fast;
      this.view(60, 0.5, 0.62, 3.4);
      this.reach(C);
      this.move(s, C.clone().addScaledVector(F, -2).setY(13), 8, -0.8);
      this.set({ tw: (s === 'R' ? 1 : -1) * 0.3, np: -0.1, nw: (s === 'R' ? -1 : 1) * 0.9 }, 6);
      this.sfx('charge_boss', C, { pitch: 0.6, vol: 0.6 });
      this.tele('circle', C, { r: 3.4, dur: T });
      yield T - 0.24;
      this.strike(s, C, 0.24, 0.2);
      yield 0.24;
      this.impact(1, s);
      this.area({ shape: 'circle', pos: C, r: 3.4, dmg: fin ? 46 : 32 });
      this.blow(C, 3.4);

      if (fin) {
        yield* this.window(s, C, 2.8);
      } else {
        yield 0.12;
      }

      this.rest(s);
    }

    this.home();
  }
  /** barre el lomo de lado a lado */
  *barrida() {
    const n = this.phase > 1 ? 2 : 1;
    let g = sgn();

    for (let i = 0; i < n; i++) {
      const d = clamp(dep(player.pos), -7, 9);
      const s = g > 0 ? 'R' : 'L';
      const a = W(g * 14, 0.3, d);
      const b = W(-g * 13, 0.3, d);
      this.reach(W(0, 0, d));
      this.move(s, a.clone().setY(4), 8, 0.9);
      this.tele('line', a, {
        dir: RT.clone().multiplyScalar(-g),
        len: 28,
        w: 4,
        dur: 1.05 * this.fast,
      });
      this.sfx('enemy_wind', player.pos, { pitch: 0.45 });
      yield 1.05 * this.fast;
      this.sfx('whirl', player.pos, { pitch: 0.45 });
      this.ctx.shake(0.4);
      let t = 0;
      let hit = false;

      while (t < 0.55) {
        t += this.dt;
        const q = a.clone().lerp(b, ease(Math.min(1, t / 0.55)));
        this.follow(s, q, 0.9);

        if (Math.random() < this.dt * 40) {
          this.ctx.fx.burst('stone', q, UP, 0.8);
        }

        if (!hit && Math.abs(lat(player.pos) - lat(q)) < 2 && Math.abs(dep(player.pos) - d) < 2.1) {
          hit =
            this.area({
              shape: 'circle',
              pos: player.pos.clone(),
              r: 1,
              dir: RT.clone().multiplyScalar(-g),
              dmg: 40,
            }) !== 'miss';
        }

        yield;
      }

      this.rest(s);
      g = -g;
      yield 0.25;
    }

    yield 0.3;
  }
  /** se sacude entero. Quien no esté agarrado a una lanza sale despedido */
  *sacudida(quick = false) {
    const g = sgn();
    const T = (guide.known('sacudida') ? 2.3 : 3.2) * (quick ? 0.85 : 1);
    this.view(66, 0.5, 0.5, 2);
    this.tip('sacudida', 'Se va a sacudir: corre a una lanza y no te separes de ella');
    this.sfx('brute_roar', player.pos, { pitch: 0.4 });
    this.lances.forEach((q, i) =>
      guide.point('lanza' + i, q.p, { kind: 'ir', r: 1.7, h: 4.6, label: 'Agárrate' }),
    );
    let t = 0;

    while (t < T) {
      t += this.dt;
      const f = t / T;
      CAM.rollT = Math.sin(t * 5) * 0.03 * f + g * 0.05 * f;
      this.enc.set('sacude', {
        label: this.held_() ? 'Agarrado: no te sueltes' : 'Se va a sacudir',
        frac: 1 - f,
        color: this.held_() ? '#6dffd6' : '#ffb050',
        tone: !this.held_() && T - t < 1 ? 'peligro' : '',
      });

      if (Math.random() < this.dt * 14) {
        this.ctx.fx.burst('dust', W(rnd(-11, 11), 0.1, rnd(-8, 10)), null, 0.9);
      }

      this.ctx.shake(0.05 + 0.1 * f);
      yield;
    }

    this.enc.clear('sacude');
    this.lances.forEach((_, i) => guide.unpoint('lanza' + i));
    const L = this.held_();
    this.sfx('quake', player.pos, { vol: 1.3 });
    this.ctx.shake(1);
    CAM.rollT = g * 0.34;
    // los suyos no se agarran a nada
    this.dismiss();
    const a = player.pos.clone();

    if (L) {
      const p = L.p.clone().addScaledVector(RT, -g * 0.55);
      player.cine = { p, ry: Math.atan2(L.p.x - p.x, L.p.z - p.z), run: 0 };
      this.held = true;
      game.hero.play('hurt', { speed: 0.35 });
      yield 0.75;
      CAM.rollT = -g * 0.3;
      this.sfx('quake', player.pos, { pitch: 1.1 });
      this.ctx.shake(0.8);
      p.addScaledVector(RT, g * 1.1);
      yield 0.75;
      guide.learn('sacudida', 2);
    } else {
      // rueda por el flanco, cae y él mismo lo recoge
      const to = W(g * 19, -7, clamp(dep(a), -5, 7));
      player.cine = { p: a.clone(), ry: player.ry, run: 0 };
      this.held = true;
      game.hero.play('hurt', { speed: 0.3 });
      t = 0;

      while (t < 1.05) {
        t += this.dt;
        const f = Math.min(1, t / 1.05);
        player.cine.p.set(
          lerp(a.x, to.x, f),
          -7 * Math.max(0, (f - 0.55) * 2.2) ** 2,
          lerp(a.z, to.z, f),
        );
        player.cine.ry += this.dt * 7;
        yield;
      }

      this.sfx('wave', to, { pitch: 0.7 });
      // en plena escena no se recibe daño: se cuenta fuera de ella
      const scene = player.cine;
      player.cine = null;
      this.smite(guide.known('sacudida') ? 0.32 : 0.16);

      if (!player.alive) {
        this.held = false;
        CAM.rollT = 0;
        return;
      }

      player.cine = scene;
      guide.learn('sacudida', 1);
      this.cine.note(
        'Caíste al lodo',
        'La próxima vez, agárrate a una lanza antes de que se sacuda',
      );
      const back = this.inside(W(g * 6, 0, 3));
      player.cine.p.copy(back).setY(7);
      t = 0;

      while (t < 0.45) {
        t += this.dt;
        player.cine.p.y = 7 * (1 - (t / 0.45) ** 2);
        yield;
      }

      player.cine.p.y = 0;
      this.ctx.fx.burst('stone', back, UP, 1.4);
    }

    CAM.rollT = 0;
    this.held = false;
    player.cine = null;
    player.iframes = Math.max(player.iframes || 0, 0.8);
    // con la sacudida también se cae el barro que llevabas
    mud.load(-2);
    this.home();
    yield 0.5;
  }
  held_() {
    return this.lances.find((q) => flat(q.p, player.pos) < 1.7);
  }
  /** el lodo revienta entre las losas */
  *lodo() {
    for (let i = 0; i < 4; i++) {
      const p = this.aim(i * 0.3);
      this.drop(p, 2.2, 0.8, 22, (q) => {
        this.ctx.fx.geyser(q, { element: 'tierra', scale: 1.1 });

        if (mud.pits.length < 6) {
          const m = mud.pit(q.x, q.z, 2.2, 1.9, 0.4);
          mud.timers.push({ t: 9, f: () => mud.drain(m) });
        }
      });
      yield 0.4;
    }

    yield 0.9;
  }
  /** los ahogados que lleva encima trepan hasta el campeón */
  *trepan() {
    this.tip('trepan', 'Trepan por sus costillas. Cuando se sacuda, caerán también');

    for (let i = 0; i < (this.phase > 1 ? 3 : 2); i++) {
      const p = this.inside(W(rnd(9, 11) * (i % 2 ? 1 : -1), 0, rnd(-3, 7)), 1);
      this.ctx.fx.burst('stone', p, UP, 1.2);
      this.sentry(p);
      yield 0.35;
    }

    yield 0.5;
  }
  /** gira la cabeza y sopla: media espalda queda bajo el aliento */
  *soplo() {
    const n = this.phase > 2 ? 3 : this.phase > 1 ? 2 : 1;
    let g = sgn();

    for (let i = 0; i < n; i++) {
      this.view(64, 0.48, 0.5, 4);
      this.set({ np: -0.1, nw: -g * 1.7, nr: g * 0.3, jaw: 0.3 }, 6);
      const o = W(g * 6.4, 0, -11);
      const T = 1.25 * this.fast;
      this.tele('line', o, { dir: F, len: 26, w: 12.6, dur: T });
      this.sfx('enemy_wind', player.pos, { pitch: 0.4 });
      yield T;
      this.set({ np: 0.15, nw: -g * 2, nr: g * 0.3, jaw: 1 }, 14);
      this.roar = 0.7;
      this.sfx('wave', player.pos, { pitch: 0.55, vol: 1.2 });
      this.ctx.shake(0.6);

      for (let k = 0; k < 7; k++) {
        this.ctx.fx.geyser(W(g * rnd(1.5, 11), 0, rnd(-8, 9)), { element: 'tierra', scale: 1.2 });
      }

      this.area({ shape: 'line', pos: o, dir: F, len: 26, w: 12.6, dmg: 38 });
      g = -g;
      yield 0.5;
    }

    this.home();
    yield 0.3;
  }
  // ---------------- la llaga
  /** la rueda se suelta y debajo queda la herida */
  unwheel(now = false) {
    this.bare = true;
    this.wound.visible = true;
    this.nails.forEach((q) => {
      q.m.visible = false;
      q.out = true;
    });

    if (now) {
      this.back.bones.rueda.scale.setScalar(0.001);
      this.wound.scale.setScalar(3.3);
      return;
    }

    this.run(
      (function* (g) {
        const w = g.back.bones.rueda;
        g.sfx('shatter', V(), { pitch: 0.5 });
        g.sfx('chain', V());
        let t = 0;

        while (t < 1.6) {
          t += g.dt;
          // salta, rueda por el flanco y se pierde en el pantano
          w.position.set(
            t * t * 2.6,
            Math.sin(Math.min(1, t / 0.9) * Math.PI) * 0.9 - Math.max(0, t - 0.7) * 2.4,
            0,
          );
          w.rotation.z = -t * 3.4;
          g.wound.scale.setScalar(3.3 * ease(Math.min(1, t / 0.9)));
          yield;
        }

        w.scale.setScalar(0.001);
      })(this),
      'eco',
    );
  }
  *open(T, text) {
    this.exposed = T;
    this.poise = 0;
    this.say(
      text || (this.bare ? 'La llaga quedó abierta: ¡golpéala!' : 'Se frenó: golpéale las manos'),
    );
    this.view(52, 0.54, 0.5, 1.6, 1.6);

    if (this.bare) {
      this.llaga.on(V(), 3.3);
      guide.point('llaga', V(), { kind: 'golpea', r: 3.1, h: 3, label: 'Golpea la llaga' });
    } else {
      for (const s of ['R', 'L']) {
        const p = W(s === 'R' ? 6 : -6, 0, 0);
        this.strike(s, p, 0.4, 0.2);
        this.hand[s].on(p, 2.8);
      }

      guide.point('mano', () => this.to.R, {
        kind: 'golpea',
        r: 2.6,
        h: 3.6,
        label: 'Golpea las manos',
      });
    }

    this.limp = true;
    yield T;
    this.limp = false;
    this.exposed = 0;
    this.out();
    this.home();
    yield 0.4;
  }
  out() {
    super.out();
    this.llaga?.out();
    guide.unpoint('llaga');
    guide.unpoint('mano');
  }
  // ---------------- cambios de fase
  *turn() {
    this.out();
    this.home();
    this.ctx.slowmo(0.6);
    this.sfx('boss_phase', player.pos, { pitch: 0.7 });
    this.sfx('brute_roar', player.pos, { pitch: 0.42, vol: 1.2 });
    this.set({ np: -0.5, nw: 1.2, jaw: 1 }, 8);
    this.roar = 1.2;
    this.ctx.shake(0.9);
    game.run?.titanPhase?.(this.gate);
    yield 1.1;
    this.home();
  }
  /** tres clavos sujetan la rueda: hay que arrancarlos con los suyos encima */
  *gate1() {
    yield* this.turn();
    const order = 'Quédate junto a un clavo hasta arrancarlo';
    this.nails.forEach((q, i) =>
      guide.point('clavo' + i, q.p, { kind: 'toma', r: 1.9, h: 3, label: 'Arráncalo' }),
    );
    yield* this.brief(
      'morghat-clavos',
      'Los tres clavos',
      order,
      'Sujetan la rueda que tapa su llaga',
    );
    const novice = !guide.known('morghat-clavos');
    const T = novice ? 46 : 36;
    let t = 0;
    let k = 3;
    let r = 11;

    while (t < T && this.nails.some((q) => !q.out)) {
      t += this.dt;
      const n = this.nails.filter((q) => !q.out).length;
      let near = null;

      for (const [i, q] of this.nails.entries()) {
        if (q.out) {
          continue;
        }

        if (flat(q.p, player.pos) < 1.9) {
          near = q;
          q.k = Math.min(1, q.k + this.dt / 2.3);
          q.m.position.y = SINK + q.k * 0.9 + Math.sin(this.t * 40) * 0.03;
          q.m.rotation.y += this.dt * 1.6;

          if (Math.random() < this.dt * 12) {
            this.ctx.fx.burst('sparks', q.p.clone().setY(0.5), UP, 0.6);
          }

          if (q.k >= 1) {
            q.out = true;
            q.m.visible = false;
            guide.unpoint('clavo' + i);
            this.sfx('guard_break', q.p);
            this.sfx('brute_roar', q.p, { pitch: 0.6, vol: 0.8 });
            this.ctx.fx.geyser(q.p, { element: 'tierra', scale: 1.4 });
            this.ctx.shake(0.7);
            hitStop(0.08);
          }
        } else {
          q.k = Math.max(0, q.k - this.dt * 0.12);
        }
      }

      this.ask(near ? 'Tira: ya cede' : order, `Quedan ${n}`, near ? 'bien' : '');
      this.enc.set(
        'clavos',
        near
          ? { label: 'Arrancando el clavo', frac: near.k, color: '#8fd0ff' }
          : {
              label: 'Tiempo',
              frac: 1 - t / T,
              color: '#d8e070',
              tone: T - t < 8 ? 'peligro' : '',
            },
      );
      this.guards({ zones: this.nails.map((q) => ({ x: q.p.x, z: q.p.z, r: 2 })) });

      if ((k -= this.dt) < 0) {
        k = 3.2;
        this.swat(this.aim(0.3), 2.6, 32);
      }

      if ((r -= this.dt) < 0) {
        r = 15;
        yield* this.sacudida(true);
      }

      yield;
    }

    this.enc.clear('clavos');
    this.nails.forEach((_, i) => guide.unpoint('clavo' + i));
    const ok = this.nails.every((q) => q.out);
    this.unwheel();
    yield 1;
    this.fast = 0.92;

    if (ok) {
      this.win('La rueda cayó: ¡golpea la llaga!');
      yield* this.open(8);
    } else {
      this.fail(0.4, 'Se arrancó la rueda él solo: quédate junto a cada clavo hasta que salte');
      yield 0.8;
    }
  }
  /** la llaga te traga. Para salir hay que dejar una pieza en el fondo */
  *gate2() {
    yield* this.turn();
    yield* this.brief(
      'morghat-suelta',
      'Suelta algo',
      'Pisa la pieza que vas a dejar. Te la devuelve al caer',
      'Pesas demasiado: la llaga tira de ti',
    );
    mud.load(2);
    const L = game.run?.sueltas?.() || [];
    const n = Math.max(1, L.length);
    const a0 = rnd(0, TAU);
    const lost = Array.from({ length: n }, (_, i) => {
      const a = a0 + (i / n) * TAU;
      const p = this.inside(V(Math.sin(a) * 9.6, 0, Math.cos(a) * 9.6));
      const m = shadowed(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 28), bronze);
      m.rotation.x = 0.5;
      this.scene.add(m);
      this.extra.push(m);
      guide.point('pieza' + i, p, {
        kind: 'toma',
        r: 1.3,
        h: 2,
        label: L[i]?.name || 'El oro que pesa',
      });
      return { p, m, it: L[i] || null };
    });
    let got = null;
    let t = 0;
    let s = 1.2;
    const T = 13;

    while (t < T && !got) {
      t += this.dt;
      const l = Math.hypot(player.pos.x, player.pos.z) || 1;
      player.push.addScaledVector(
        V(-player.pos.x / l, 0, -player.pos.z / l),
        (9 + t * 0.7) * this.dt,
      );
      this.wound.rotation.z += this.dt * 2;

      if (l < 2.4 && (s -= this.dt) < 0) {
        s = 0.6;
        this.smite(0.06);
        this.tip('llaga-traga', 'La llaga te muerde: sal del centro');
      }

      for (const q of lost) {
        q.m.position.set(q.p.x, 0.75 + Math.sin(this.t * 3 + q.p.x) * 0.12, q.p.z);
        q.m.rotation.y += this.dt * 1.6;

        if (flat(q.p, player.pos) < 1.4) {
          got = q;
        }
      }

      this.enc.set('suelta', {
        label: 'La llaga se cierra sobre ti',
        frac: 1 - t / T,
        color: '#ffe08a',
        tone: T - t < 4 ? 'peligro' : '',
      });
      yield;
    }

    this.enc.clear('suelta');
    lost.forEach((q, i) => {
      q.m.removeFromParent();
      guide.unpoint('pieza' + i);
    });

    if (!got) {
      this.fail(
        0.5,
        'No soltaste nada, y el lodo se quedó contigo. Pisa una de las piezas que brillan',
      );
      yield 1;
      return;
    }

    if (got.it) {
      game.run.suelta(got.it.slot);
      this.cine.note(`Dejaste ${got.it.name}`, 'La recuperas si lo vences');
    }

    mud.load(-2);
    this.ctx.fx.nova(got.p.clone().setY(0.05), { element: 'luz', r: 3, dur: 0.5 });
    this.fast = 0.84;
    this.win('Más ligero que él: ¡golpea la llaga!');
    yield* this.open(7.5);
  }
  /** la nuca: subir hasta la cabeza y no soltarla */
  *gate3() {
    yield* this.turn();
    const p = W(0, 0, -7.4);
    this.view(54, 0.46, 0.45, 4.6, 1.6);
    this.set({ np: 0.62, nw: 0, jaw: 0.4, hp: -0.1 }, 5);
    guide.point('nuca', p, { kind: 'golpea', r: 3, h: 4.4, label: 'Golpéale la nuca' });
    yield* this.brief(
      'morghat-nuca',
      'La nuca',
      'Sube hasta la cabeza y golpéala sin parar',
      'Si se sacude, agárrate y vuelve',
    );
    this.face_.on(p, 3.2);
    let k = 2.5;
    let q = 7;
    const ok = yield* this.star(this.maxHp * 0.045, 24, 'Rompe su nuca', {
      tick: () => {
        if ((k -= this.dt) < 0) {
          k = 2.7;
          this.swat(this.aim(0.2), 2.6, 34);
        }

        if ((q -= this.dt) < 0) {
          q = 4.6;
          this.wave(W(0, 0, -8), {
            r0: 2,
            r1: 22,
            speed: 9,
            dmg: 26,
            gaps: [[RY + rnd(-0.5, 0.5), 0.3]],
          });
        }
      },
    });
    this.out();
    guide.unpoint('nuca');
    this.fast = 0.76;

    if (ok) {
      yield* this.open(7, 'Se tambalea: ¡la llaga!');
    } else {
      this.fail(0.6, 'No le rompiste la nuca a tiempo');
      yield* this.sacudida(true);
    }
  }
  // ---------------- final
  kill() {
    if (this.ending) {
      this.hp = 1;
      return;
    }

    this.ending = true;
    this.hp = 1;
    this.interrupt(this.fin());
  }
  *fin() {
    this.mode = 'evento';
    this.ctx.clearShots?.();
    this.dismiss();
    this.ctx.slowmo(1);
    CAM.rollT = 0;
    this.set({ np: 0.75, jaw: 0.3, hp: 0 }, 4);
    this.sfx('brute_roar', player.pos, { pitch: 0.36 });
    this.cine.note('Mórghat se detiene', 'Sube a su nuca y termina');
    const p = W(0, 0, -7);
    let go = false;
    guide.point('final', p, { kind: 'ir', r: 2, h: 3.4, label: 'La nuca' });
    this.prompt = {
      key: 'X',
      label: 'Clavarle la lanza',
      at: () => p.clone().setY(3),
      r: 3.4,
      act: () => {
        go = true;
      },
    };

    while (!go) {
      yield;
    }

    this.prompt = null;
    guide.unpoint('final');
    this.cine.bars(true);
    const spear = lance();
    this.scene.add(spear);
    this.scenery.push(spear);
    const at = p.clone().addScaledVector(F, 1.2);
    player.cine = { p: at.clone(), ry: RY + Math.PI, run: 0 };
    game.hero.play('heavy_charge', { fade: 0.15 });
    this.shot = () => ({
      p: at.clone().addScaledVector(F, 5.4).addScaledVector(RT, 4.2).setY(3.4),
      l: at.clone().addScaledVector(F, -1.4).setY(1.6),
      in: 0.8,
      fov: 40,
    });
    let t = 0;

    while (t < 1.5) {
      t += this.dt;
      const f = ease(clamp((t - 1.05) / 0.2, 0, 1));
      spear.position
        .copy(p)
        .addScaledVector(F, 0.3)
        .setY(3.4 - f * 3.6);
      spear.rotation.set(0, 0, 0);
      player.cine.p.y = Math.sin(clamp(t / 1.1, 0, 1) * Math.PI) * 1.8;
      yield;
    }

    hitStop(0.16);
    this.sfx('crit', p);
    this.sfx('slam_huge', p);
    this.sfx('shatter', p, { pitch: 0.5 });
    this.ctx.fx.geyser(p, { element: 'tierra', scale: 2.2 });
    this.ctx.fx.nova(p.clone().setY(0.05), { element: 'luz', r: 12, dur: 0.8 });
    this.ctx.shake(1);
    this.roar = 2;
    this.sfx('brute_roar', p, { pitch: 0.3, vol: 1.4 });
    this.set({ np: -0.8, jaw: 1, hp: -0.2 }, 8);
    this.move('R', W(13, 12, -10), 5, -0.8);
    this.move('L', W(-13, 12, -10), 5, -0.8);
    yield 0.7;
    this.shot = () => ({ p: W(20, 13, 24), l: W(0, 0, -5), in: 1.4, fov: 42 });
    const raft = shadowed(new THREE.CylinderGeometry(3.3, 3.2, 0.5, 56), stone);
    const band = shadowed(new THREE.TorusGeometry(3.28, 0.09, 8, 72).rotateX(Math.PI / 2), bronze);
    band.position.y = 0.2;
    raft.add(band);
    this.scene.add(raft);
    this.scenery.push(raft);
    this.move('R', W(12, -14, -12), 1.1, 0.8);
    this.move('L', W(-12, -14, -12), 1.1, 0.8);
    t = 0;
    const from = player.cine.p.clone();
    const home = W(0, 0, 0);

    // se hunde poco a poco: el pantano sube y la rueda vuelve a flote bajo los pies del campeón
    while (t < 5.2) {
      t += this.dt;
      const f = ease(clamp(t / 4.8, 0, 1));
      this.rise_ = f;
      this.drop_ = f * 9;
      this.at.y = this.seat.y - f * 16;
      this.model.uniforms.uE.value = Math.max(0, 1.2 - f * 1.2);
      CAM.rollT = Math.sin(t * 1.4) * 0.08 * (1 - f);
      raft.position.y = lerp(-1.2, -0.25, ease(clamp((t - 2.2) / 2, 0, 1)));
      this.ctx.shake(0.07);
      const j = ease(clamp((t - 0.6) / 1.4, 0, 1));
      player.cine.p.set(
        lerp(from.x, home.x, j),
        Math.sin(j * Math.PI) * 2 + 0.12 * f,
        lerp(from.z, home.z, j),
      );

      if (Math.random() < this.dt * 14) {
        this.ctx.fx.geyser(W(rnd(-13, 13), 0, rnd(-9, 11)), {
          element: 'tierra',
          scale: rnd(0.8, 1.5),
        });
      }

      yield;
    }

    CAM.rollT = 0;
    this.shot = null;
    this.cine.bars(false);
    player.cine = null;
    this.pos.set(0, 0, -2);
    this.done = true;
    mud.pits.forEach((q) => mud.drain(q));
    God.prototype.kill.call(this);
    game.run?.onKill?.(this);
  }
  // ---------------- entrada
  *intro() {
    this.setup();
    this.mode = 'evento';
    this.at.copy(this.seat);
    CAM.fogT = 1;

    if (this.phase0 > 0) {
      this.view(60, 0.5, 0.6, 3.4);
      yield 1;
      this.state = 'move';
      return;
    }

    this.cine.bars(true);
    const O = player.pos.clone();
    player.cine = { p: O.clone(), ry: RY + Math.PI, run: 0 };
    let T = 0;
    // de los pies al horizonte: el suelo respira, anda y tiene cabeza
    this.shot = () => {
      T += game.frameDt;
      const e = ease(clamp((T - 1.4) / 4.2, 0, 1));
      return {
        p: O.clone()
          .addScaledVector(F, 4 + e * 19)
          .addScaledVector(RT, 2 + e * 13)
          .setY(1.2 + e * 15),
        l: W(0, 0.8 + e * 1.5, 5 - e * 10),
        cut: T < 0.05,
        in: 0.01,
        fov: 40 + e * 6,
      };
    };
    yield 0.8;

    for (let i = 0; i < 3; i++) {
      this.sfx('quake', player.pos, { vol: 0.5 + i * 0.25 });
      this.ctx.shake(0.3 + i * 0.15);
      this.ctx.fx.burst('dust', W(rnd(-5, 5), 0.1, rnd(0, 6)), UP, 1.4);
      yield 0.95;
    }

    this.set({ np: -0.4, nw: 1.7, nr: -0.2, jaw: 0.3 }, 3);
    yield 1.1;
    this.roar = 1.8;
    this.set({ np: -0.5, nw: 1.9, jaw: 1 }, 7);
    this.sfx('brute_roar', player.pos, { pitch: 0.36, vol: 1.4 });
    this.ctx.shake(1);
    this.cine.title(
      'Mórghat',
      'Un ejército soltó sus escudos para poder seguir. Él los recogió todos',
    );
    yield 2.3;
    this.shot = null;
    this.cine.bars(false);
    player.cine = null;
    this.home();
    this.view(60, 0.5, 0.6, 3.4);
    this.state = 'move';
    this.say('Estás en su espalda. Cuando se sacuda, agárrate a una lanza');
    yield 0.8;
  }
  // ---------------- cada fotograma
  onStop() {
    super.onStop();
    CAM.rollT = 0;

    for (const id of ['sacude', 'clavos', 'suelta']) {
      this.enc?.clear(id);
    }

    for (const id of [
      'llaga',
      'nuca',
      'lanza0',
      'lanza1',
      'lanza2',
      'lanza3',
      'clavo0',
      'clavo1',
      'clavo2',
      'pieza0',
      'pieza1',
      'pieza2',
    ]) {
      guide.unpoint(id);
    }
  }
  animate(dt) {
    super.animate(dt);
    const walk = this.done || this.mode === 'mecanica' ? 0.35 : 1;
    this.pace =
      (this.pace ?? 1) + ((this.ending ? 0 : walk) - (this.pace ?? 1)) * (1 - Math.exp(-dt * 1.2));
    const old = Math.floor(this.gait);
    this.gait += dt * 0.42 * this.pace;
    const s = Math.sin(this.gait * TAU);

    // cada pisada se nota arriba
    if (Math.floor(this.gait) !== old && this.pace > 0.5) {
      this.ctx.shake(0.16);
      this.sfx('quake', player.pos, { vol: 0.3, pitch: 0.7 });
    }

    if (!this.shot) {
      CAM.to.foc.y += Math.abs(s) * 0.35 * this.pace;
      CAM.roll += (Math.cos(this.gait * Math.PI) * 0.012 * this.pace - 0) * dt * 3;
    }

    this.back.frame(dt, this.ctx.camera);
    this.back.uniforms.uE.value =
      0.7 + 0.25 * Math.sin(this.t * 1.3) + (this.exposed > 0 ? 0.6 : 0) - this.rise_ * 0.7;
    this.back.root.position.y = SINK - this.drop_;
    this.wound.userData.tick(dt);
    this.wound.position.y = 0.1 - this.drop_;
    this.swamp.position.y = lerp(SWAMP, -0.1, this.rise_);

    for (const q of this.lances) {
      q.m.position.y = SINK - this.drop_;
      q.m.userData.rag.rotation.y = Math.sin(this.t * 2 + q.p.x) * 0.35;
    }

    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const base = this.swamp.position.y - 0.4;
    this.path.forEach((q, i) => {
      q.d += dt * 3.4 * this.pace;

      if (q.d > 42) {
        q.d -= 112;
        q.x = (i % 2 ? 1 : -1) * rnd(19, 52);
      }

      const p = W(q.x, base, q.d);
      this.woods.setMatrixAt(i, M.compose(p, Q.setFromAxisAngle(UP, q.a), V(q.r, q.h, q.r)));
    });
    this.woods.instanceMatrix.needsUpdate = true;
  }
  onKill() {
    for (const q of mud.pits) {
      mud.drain(q);
    }
  }
  dispose() {
    if (this.gone) {
      return;
    }

    super.dispose();
    this.ruins.forEach((m) => {
      m.visible = true;
    });
    CAM.rollT = CAM.roll = 0;
    this.back.dispose();

    for (const m of this.scenery) {
      m.removeFromParent();
    }

    this.woods.dispose();
  }
}

export const create = (scene, type, o) => new Morghat(scene, type, o);
