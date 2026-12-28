// Mórghat, Señor del Lodo. No corre: hace que todo venga a él. Cada fase deja menos sitio donde pararse.
import * as THREE from 'three';
import { game, player } from '../../core/state.js';
import { mud } from '../../run/mud.js';
import { inside } from '../../run/mud-rules.js';
import { loadAnomaly } from '../anomaly-model.js';
import { createActor } from './actor.js';
import { God, TAU, V, clamp, flat, rnd, wrap } from './god.js';

const S = 1.45;
const D = {
  type: 'morghat',
  label: 'Mórghat, Señor del Lodo',
  hp: 21000,
  scale: S,
  element: 'tierra',
  color: 0xb0d040,
  light: 0xd8e090,
  radius: 1.7,
  height: 5,
  armor: 0.6,
  poise: 1250,
  gates: [0.65, 0.3],
  bound: 15,
  far: 1.35,
  rest: [1, 0.7, 0.5],
};

export async function load() {
  D.data = await loadAnomaly('morghat');
}

const REST = {
  y: 0,
  z: 0,
  pitch: 0.08,
  yaw: 0,
  roll: 0,
  head: 0,
  hyaw: 0,
  jaw: 0.05,
  // hombro adelante, hombro afuera y codo de cada brazo
  aR: 0.1,
  aL: 0.1,
  oR: 0.12,
  oL: 0.12,
  eR: -0.35,
  eL: -0.35,
  tR: 0,
  tL: 0,
  knee: 0.1,
  fist: 0.4,
  open: 1,
  wheel: 0,
};
const slow = [2.2, 0.62];
const fast = [3.6, 0.6];
const TUNE = {
  y: [2.4, 0.55],
  z: [2.8, 0.7],
  pitch: slow,
  yaw: slow,
  roll: [1.8, 0.45],
  head: [2, 0.45],
  hyaw: [1.8, 0.5],
  jaw: [3, 0.45],
  aR: fast,
  aL: fast,
  oR: [3.2, 0.55],
  oL: [3.2, 0.55],
  eR: [3, 0.48],
  eL: [3, 0.48],
  knee: [2.6, 0.6],
  fist: [4, 0.7],
  open: [3, 0.6],
  wheel: [1.2, 0.9],
};
const P = {
  // puño derecho por encima de la cabeza y al suelo, con el tronco detrás
  alzaR: {
    pitch: -0.26,
    yaw: -0.3,
    y: 0.08,
    aR: -2.75,
    eR: -0.7,
    oR: 0.35,
    aL: 0.35,
    head: -0.15,
    fist: 1,
  },
  caeR: {
    pitch: 0.62,
    yaw: 0.26,
    y: -0.3,
    z: 0.4,
    aR: -0.95,
    eR: -0.12,
    oR: 0.05,
    aL: 0.6,
    knee: 0.5,
    head: -0.35,
    fist: 1,
  },
  alzaL: {
    pitch: -0.26,
    yaw: 0.3,
    y: 0.08,
    aL: -2.75,
    eL: -0.7,
    oL: 0.35,
    aR: 0.35,
    head: -0.15,
    fist: 1,
  },
  caeL: {
    pitch: 0.62,
    yaw: -0.26,
    y: -0.3,
    z: 0.4,
    aL: -0.95,
    eL: -0.12,
    oL: 0.05,
    aR: 0.6,
    knee: 0.5,
    head: -0.35,
    fist: 1,
  },
  dos: {
    pitch: -0.36,
    y: 0.12,
    aR: -2.9,
    aL: -2.9,
    eR: -0.6,
    eL: -0.6,
    oR: 0.2,
    oL: 0.2,
    head: -0.3,
    jaw: 0.4,
    fist: 1,
  },
  caen: {
    pitch: 0.78,
    y: -0.42,
    z: 0.45,
    aR: -1.05,
    aL: -1.05,
    eR: -0.1,
    eL: -0.1,
    oR: 0,
    oL: 0,
    knee: 0.65,
    head: -0.5,
    fist: 1,
  },
  cargaB: {
    yaw: -0.85,
    pitch: 0.1,
    roll: 0.08,
    aR: 0.2,
    oR: 1.25,
    eR: -0.35,
    aL: -0.7,
    eL: -0.9,
    hyaw: 0.6,
  },
  barre: {
    yaw: 0.85,
    pitch: 0.34,
    roll: -0.1,
    z: 0.35,
    aR: -1.35,
    oR: 0.35,
    eR: -0.1,
    aL: 0.5,
    hyaw: -0.5,
    knee: 0.35,
  },
  // el tirón: abre los brazos y el pecho
  traga: {
    pitch: -0.24,
    y: -0.06,
    aR: -0.55,
    aL: -0.55,
    oR: 1.15,
    oL: 1.15,
    eR: -0.75,
    eL: -0.75,
    open: 2.1,
    jaw: 0.5,
    head: -0.2,
    knee: 0.3,
    wheel: 1,
  },
  aplasta: {
    pitch: 0.42,
    y: -0.2,
    z: 0.3,
    aR: -1.35,
    aL: -1.35,
    oR: -0.25,
    oL: -0.25,
    eR: -0.8,
    eL: -0.8,
    open: 0.6,
    knee: 0.45,
  },
  hunde: {
    pitch: 0.5,
    y: -0.55,
    aR: -0.7,
    aL: -0.7,
    oR: 0.5,
    oL: 0.5,
    eR: -0.2,
    eL: -0.2,
    knee: 0.8,
    head: -0.4,
    wheel: 0.6,
  },
  ruge: {
    pitch: -0.3,
    y: 0.1,
    aR: -0.3,
    aL: -0.3,
    oR: 0.9,
    oL: 0.9,
    eR: -1,
    eL: -1,
    jaw: 0.75,
    head: -0.45,
    open: 1.6,
    wheel: 0.5,
  },
  cambio: {
    pitch: -0.3,
    y: 0.1,
    aR: -0.3,
    aL: -0.3,
    oR: 0.9,
    oL: 0.9,
    eR: -1,
    eL: -1,
    jaw: 0.75,
    head: -0.45,
    open: 1.8,
    wheel: 0.8,
  },
  caido: {
    pitch: 0.66,
    y: -0.72,
    aR: -0.5,
    aL: -0.35,
    oR: 0.4,
    oL: 0.3,
    eR: -0.25,
    eL: -0.3,
    knee: 1.05,
    head: 0.35,
    open: 0.5,
  },
  muerte: {
    pitch: 0.95,
    y: -1.05,
    aR: -0.4,
    aL: -0.5,
    oR: 0.5,
    oL: 0.4,
    knee: 1.35,
    head: 0.5,
    open: 0.1,
  },
};

const plank = new THREE.MeshStandardMaterial({ color: 0x57412a, roughness: 0.8 });
const bronze = new THREE.MeshStandardMaterial({
  color: 0x9a7434,
  roughness: 0.42,
  metalness: 0.85,
});

/** balsa: un escudo enorme cruzado de tablas */
function raftMesh(r) {
  const g = new THREE.Group();

  for (let i = -2; i <= 2; i++) {
    const l = Math.sqrt(1 - (i / 3) ** 2) * r * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(l, 0.12, (r * 2) / 5.4), plank);
    b.position.set(Math.sin(i * 7) * 0.08, 0, (i * r * 2) / 5.2);
    b.rotation.y = Math.sin(i * 5) * 0.03;
    b.castShadow = b.receiveShadow = true;
    g.add(b);
  }

  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.06, 6, 40), bronze);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.07;
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 10).scale(1, 0.45, 1), bronze);
  boss.position.y = 0.08;
  g.add(rim, boss);
  return g;
}

/** la rueda de molino que lleva a la espalda, para lanzarla */
function wheelMesh() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x7c7a68, roughness: 0.9 });
  const s = new THREE.Shape();
  s.absarc(0, 0, 1.15, 0, TAU, false);
  const h = new THREE.Path();
  h.absarc(0, 0, 0.24, 0, TAU, true);
  s.holes.push(h);
  const m = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.42,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
      curveSegments: 40,
    }).translate(0, 0, -0.21),
    stone,
  );
  m.castShadow = true;
  g.add(m);

  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.56), bronze);
    n.position.set(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0);
    n.rotation.z = a + 0.5;
    g.add(n);
  }

  return g;
}

const RAFTS = [
  [-7.4, -5.2],
  [0.4, -8.8],
  [7.6, -4.4],
  [8.2, 4.8],
  [0, 8.6],
  [-8, 4.6],
];

export class Morghat extends God {
  constructor(scene, _, o) {
    super(scene, D, o);
    this.A = createActor(REST, TUNE);
    this.step = 0;
    this.spin = 0;
    this.look = 0;
    this.rafts = [];
    this.sunk = 0;
  }
  *intro() {
    yield 1;
    this.tip('morghat', 'Su pecho tira de todo. Los golpes fuertes le rompen las cadenas');
    yield 0.4;
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      punos: d < 7 ? 3 : 1.4,
      barrido: d < 6 ? 2.6 : 0.8,
      rueda: d > 5 ? 2.6 : 1.2,
      tiron: 2.2,
      charcos: this.phase < 2 ? 1.6 : 0,
      marea: this.phase > 1 ? 1.8 : 0,
    };
  }
  /** tira del campeón; el peso ancla solo en parte: el lodo es suyo */
  pull(v) {
    const d = V(this.pos.x - player.pos.x, 0, this.pos.z - player.pos.z);
    const l = d.length();

    if (l > 1.6 && player.leapT <= 0) {
      const k = [1, 0.7, 0.4][mud.lvl];
      player.push.addScaledVector(d.normalize(), v * 7 * k * this.dt);
    }

    return l;
  }
  // ---------------- ataques
  *punos() {
    yield* this.approach(5, 2, 3.6);
    const n = this.phase > 1 ? 3 : 2;

    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 'L' : 'R';
      const w = i ? 0.62 : 0.85;
      this.moves([
        [w * 0.8, P['alza' + s], 'io'],
        [w, P['alza' + s]],
        [w + 0.14, P['cae' + s], 'in'],
        [w + 0.4, P['cae' + s]],
      ]);
      this.sfx('enemy_wind');
      yield* this.face(w - 0.25, 3);
      const p = this.pos.clone().addScaledVector(this.fwd(), 4);
      this.tele('circle', p, { r: 2.7, dur: 0.39 });
      yield 0.39;
      this.area({ shape: 'circle', pos: p, r: 2.7, dmg: 30 });
      this.boom(p, 2.6, 0.8);
      yield 0.34;
    }

    if (this.phase > 1) {
      this.moves([
        [0.6, P.dos, 'io'],
        [0.8, P.dos],
        [0.95, P.caen, 'in'],
        [1.5, P.caen],
      ]);
      const p = this.pos.clone().addScaledVector(this.fwd(), 3.4);
      this.tele('circle', p, { r: 3.6, dur: 0.95 });
      yield 0.95;
      this.area({ shape: 'circle', pos: p, r: 3.6, dmg: 36 });
      this.boom(p, 3.6);
      this.wave(p, { r0: 3, r1: 15, speed: 8, dmg: 24 });
      yield 0.7;
    }

    yield 0.4;
  }
  /** se puede parar */
  *barrido() {
    yield* this.approach(4.4, 1.8, 3.8);
    this.moves([
      [0.65, P.cargaB, 'io'],
      [0.85, P.cargaB],
      [1.08, P.barre, 'in'],
      [1.4, P.barre],
    ]);
    this.sfx('enemy_wind', null, { pitch: 0.7 });
    yield* this.face(0.55, 3);
    this.tele('cone', this.pos, {
      r: 5.4,
      arc: 2.6,
      dir: this.fwd(),
      dur: 0.45,
      unblockable: false,
    });
    yield 0.45;
    this.sfx('swing_heavy');
    this.melee({ range: 5.4, arc: 2.6, dmg: 32 });
    yield 0.75;
  }
  /** suelta la rueda: va, rebota en el muro y vuelve a su espalda */
  *rueda() {
    this.moves([
      [0.6, P.cargaB, 'io'],
      [0.9, P.cargaB],
      [1.08, P.barre, 'in'],
      [1.5, P.barre],
    ]);
    yield* this.face(0.5, 5);
    const d = this.fwd();
    this.tele('line', this.pos, { dir: d, len: 24, w: 2.4, dur: 0.6 });
    yield 0.6;
    const m = wheelMesh();
    this.scene.add(m);
    this.extra.push(m);
    this.B.rueda.scale.setScalar(0.001);
    this.sfx('slam_huge', null, { pitch: 1.2 });
    const p = this.pos.clone().addScaledVector(d, 2);
    const back = this.phase > 1;
    let v = 13;
    let t = 0;
    let hit = 0;
    let home = false;

    while (t < 5) {
      t += this.dt;

      if (home) {
        const q = V(this.pos.x - p.x, 0, this.pos.z - p.z);

        if (q.length() < 1.6) {
          break;
        }

        d.copy(q.normalize());
        v = Math.min(16, v + this.dt * 14);
      }

      p.addScaledVector(d, v * this.dt);

      if (!home && (Math.abs(p.x) > 14.4 || Math.abs(p.z) > 14.4)) {
        home = true;
        v = 0;
        this.boom(p, 1.6, 0.6);

        if (back) {
          this.wave(p, { r0: 1, r1: 9, speed: 7, dmg: 20 });
        }

        yield 0.35;
      }

      m.position.set(p.x, 1.15, p.z);
      m.rotation.set(0, Math.atan2(d.x, d.z) - Math.PI / 2, 0);
      m.rotateZ((home ? 1 : -1) * t * 11);
      hit -= this.dt;

      if (hit < 0 && flat(p, player.pos) < 1.7) {
        hit = 1;
        this.area({ shape: 'circle', pos: p.clone(), r: 1.7, dmg: 30 });
      }

      if (Math.random() < this.dt * 14) {
        this.ctx.fx.burst('dust', V(p.x, 0.1, p.z), null, 0.7);
      }

      yield;
    }

    m.removeFromParent();
    this.B.rueda.scale.setScalar(1);
    this.A.kick('pitch', 2);
    this.sfx('guard_break', null, { pitch: 0.6 });
    yield 0.4;
  }
  /** el remolino del pecho. Tres golpes fuertes le cortan el tirón; si no, aplasta lo que haya cerca */
  *tiron() {
    const T = 4.6;
    this.tip(
      'tiron',
      'Golpéalo fuerte tres veces para frenar el remolino, o corre lejos antes de que cierre',
    );
    this.moves([
      [0.6, P.traga, 'out'],
      [T + 1, P.traga],
    ]);
    this.sfx('blackhole');
    yield 0.5;
    this.chains = 3;
    this.enc.set('cadenas', { label: 'Cadenas de la rueda', n: 3, max: 3, color: '#d8e070' });
    let t = 0;
    let ring = 0;

    while (t < T && this.chains > 0) {
      t += this.dt;
      this.turnTo(player.pos, 1.4);
      this.pull(3 + t * 0.55);

      if ((ring -= this.dt) < 0) {
        ring = 0.3;
        this.ctx.fx.ring(this.pos.clone().setY(0.06), {
          color: 0xb8d050,
          r0: 10,
          r1: 1.2,
          dur: 0.75,
        });
        this.ctx.fx.burst(
          'dust',
          player.pos.clone().setY(0.1),
          V(this.pos.x - player.pos.x, 0, this.pos.z - player.pos.z).normalize(),
          0.6,
        );
      }

      this.ctx.shake(0.04);
      yield;
    }

    const cut = this.chains <= 0;
    this.chains = null;
    this.enc.clear('cadenas');

    if (cut) {
      this.sfx('shatter');
      this.sfx('chain');
      this.A.kick('pitch', -4);
      this.ctx.fx.burst('sparks', this.pos.clone().setY(3), null, 2);
      yield* this.open(4.2, 'Se rompieron las cadenas: golpea');
      return;
    }

    this.moves([
      [0.18, P.aplasta, 'in'],
      [0.6, P.aplasta],
    ]);
    this.tele('circle', this.pos, { r: 5, dur: 0.55 });
    yield 0.55;
    this.area({ shape: 'circle', pos: this.pos.clone(), r: 5, dmg: 44 });
    this.boom(this.pos, 5, 1.2);
    yield 0.7;
  }
  /** abre charcos bajo tus pies */
  *charcos() {
    this.moves([
      [0.5, P.dos, 'io'],
      [0.75, P.dos],
      [0.9, P.hunde, 'in'],
      [2, P.hunde],
    ]);
    yield 0.9;
    this.boom(this.pos, 2.4, 0.7);

    for (let i = 0; i < 3; i++) {
      const p = this.aim(i * 0.35);
      this.drop(p, 2.2, 0.85, 18, (q) => {
        if (mud.pits.length < 9) {
          const m = mud.pit(q.x, q.z, 2.3, 2, 0.4);
          mud.timers.push({ t: 12, f: () => mud.drain(m) });
        }
      });
      yield 0.42;
    }

    yield 0.7;
  }
  /** ola de lodo que cruza la sala, con dos huecos */
  *marea() {
    this.moves([
      [0.6, P.dos, 'io'],
      [0.95, P.dos],
      [1.1, P.caen, 'in'],
      [1.8, P.caen],
    ]);
    yield* this.face(0.6, 3);
    this.tele('circle', this.pos, { r: 3, dur: 0.5 });
    yield 0.5;
    this.boom(this.pos, 3, 1);
    this.area({ shape: 'circle', pos: this.pos.clone(), r: 3, dmg: 28 });
    const n = this.phase > 2 ? 3 : 2;

    for (let i = 0; i < n; i++) {
      const a = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) + rnd(-0.7, 0.7);
      this.wave(this.pos, {
        r0: 2,
        r1: 20,
        speed: 7.5,
        w: 1,
        dmg: 24,
        gaps: [
          [a, 0.42],
          [wrap(a + Math.PI), 0.42],
        ],
      });
      yield 1.05;
    }

    yield 0.5;
  }
  // ---------------- cambios de fase
  /** la sala se hunde: solo quedan las balsas y el agua de los rincones */
  *gate1() {
    yield* this.brief(
      'morghat-balsas',
      'La sala se hunde',
      'Sube a una balsa y cambia antes de que se hunda',
      'Las balsas aguantan cuatro latidos',
    );
    this.moves([
      [0.7, P.dos, 'io'],
      [1, P.dos],
      [1.15, P.hunde, 'in'],
      [3.2, P.hunde],
    ]);
    yield 1.1;
    this.boom(this.pos, 4, 1.3);
    this.sfx('quake');
    this.flood();
    yield 2.2;
    let t = 0;
    let dry = 0;
    const need = 11;
    this.sunkHits = 0;
    this.moves([
      [0.6, P.traga, 'out'],
      [need + 9, P.traga],
    ]);

    // hay que aguantar el tirón pisando balsas
    while (dry < need && t < 26) {
      t += this.dt;
      const on = this.onRaft(player.pos) || mud.washed(player.pos);
      dry += on ? this.dt : 0;
      this.pull(2.1);
      this.turnTo(player.pos, 1.2);
      this.enc.set('firme', {
        label: on ? 'En firme' : 'Te hundes: busca una balsa',
        frac: dry / need,
        color: '#d8e070',
        tone: on ? '' : 'peligro',
      });
      this.skyfall({
        every: 2.6,
        r: 1.7,
        dur: 1,
        dmg: 16,
        zones: this.rafts.map((q) => ({ x: q.x, z: q.z, r: q.r + 0.6 })),
      });
      yield;
    }

    this.enc.clear('firme');

    if (dry >= need) {
      this.win('Aguantaste el tirón. Golpéalo');
      yield* this.open(6);
    } else {
      this.fail(
        0.45,
        'Pasaste demasiado tiempo en el lodo. Salta de balsa en balsa antes de que se hundan',
      );
      yield 1;
    }
  }
  /** te traga. Para salir hay que dejar una pieza en el fondo */
  *gate2() {
    yield* this.brief(
      'morghat-suelta',
      'Suelta algo',
      'Pisa la pieza que dejas en el barro. Te la devuelve al caer',
      'Tienes diez latidos',
    );
    this.moves([
      [0.6, P.traga, 'out'],
      [14, P.traga],
    ]);
    mud.load(2);
    const L = game.run?.sueltas?.() || [];
    const lost = [];
    const n = Math.max(1, L.length);
    let got = null;

    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd(0, 0.6);
      const p = V(player.pos.x + Math.sin(a) * 4.4, 0, player.pos.z + Math.cos(a) * 4.4);
      p.x = clamp(p.x, -13, 13);
      p.z = clamp(p.z, -13, 13);
      const m = raftMesh(0.62);
      m.position.set(p.x, 0.5, p.z);
      m.rotation.x = 0.5;
      this.scene.add(m);
      this.extra.push(m);
      lost.push({ p, m, it: L[i] || null });
    }

    let t = 0;

    while (t < 10 && !got) {
      t += this.dt;
      this.pull(1.5 + t * 0.16);
      this.turnTo(player.pos, 1.2);

      for (const q of lost) {
        q.m.position.y = 0.55 + Math.sin(this.t * 3 + q.p.x) * 0.1;
        q.m.rotation.y += this.dt * 1.4;

        if (Math.random() < this.dt * 3) {
          this.ctx.fx.ring(q.p.clone().setY(0.06), { color: 0xffe08a, r0: 0.4, r1: 1.3, dur: 0.6 });
        }

        if (flat(q.p, player.pos) < 1.25) {
          got = q;
        }
      }

      const near = lost.reduce((a, b) => (flat(b.p, player.pos) < flat(a.p, player.pos) ? b : a));
      this.enc.set('suelta', {
        label: near.it ? `Cerca: ${near.it.name}` : 'Deja el oro que pesa',
        frac: 1 - t / 10,
        color: '#ffe08a',
        tone: t > 7 ? 'peligro' : '',
      });
      yield;
    }

    this.enc.clear('suelta');

    for (const q of lost) {
      q.m.removeFromParent();
    }

    if (!got) {
      this.fail(
        0.6,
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
    this.win('Más ligero. Ahora golpéalo');
    yield* this.open(6.5);
  }
  // ---------------- balsas
  flood() {
    this.flooded = mud.pit(0, 0, 24, 24, 2.2);
    this.rafts = RAFTS.map(([x, z], i) => {
      const r = 1.75;
      const m = raftMesh(r);
      m.position.set(x, -0.6, z);
      m.rotation.y = i * 1.3;
      this.scene.add(m);
      this.extra.push(m);
      return { x, z, r, m, load: 0, down: 0, y: -0.6 };
    });
    mud.safe = (p) => this.onRaft(p);
  }
  onRaft(p) {
    return this.rafts.some((q) => !q.down && q.y > -0.05 && inside([q.x, q.z, q.r, q.r], p));
  }
  float(dt) {
    for (const q of this.rafts) {
      const on = !q.down && player.alive && inside([q.x, q.z, q.r, q.r], player.pos);

      if (q.down > 0) {
        q.down -= dt;

        if (q.down <= 0) {
          q.down = 0;
          q.load = 0;
        }
      } else {
        q.load = Math.max(0, q.load + (on ? dt : -dt * 0.8));

        if (q.load > 4) {
          q.down = 5;
          this.sfx('wave', V(q.x, 0, q.z), { pitch: 0.8 });
        }
      }

      const sag = q.load > 2.6 ? Math.sin(this.t * 22) * 0.03 : 0;
      const to = q.down
        ? -0.7
        : 0.1 - Math.min(0.09, q.load * 0.022) + Math.sin(this.t * 1.6 + q.x) * 0.02;
      q.y += (to - q.y) * Math.min(1, dt * 4);
      q.m.position.y = q.y + sag;
      q.m.rotation.z = Math.sin(this.t * 1.2 + q.z) * 0.025 + sag;
    }

    // fuera de las balsas el lodo te va tragando
    if (
      this.flooded &&
      this.flooded.k > 0.9 &&
      player.alive &&
      !this.dead &&
      !player.cine &&
      mud.lvl > 1 &&
      !this.onRaft(player.pos) &&
      !mud.washed(player.pos)
    ) {
      this.sunk += dt;

      if (this.sunk > 1.2) {
        this.sunk = 0.5;
        this.smite(0.035);
      }
    } else {
      this.sunk = 0;
    }
  }
  // ---------------- cuerpo
  fwd() {
    return V(Math.sin(this.ry), 0, Math.cos(this.ry));
  }
  moves(L) {
    this.A.play(L.map(([t, p, k]) => [t, p, k || 'io']));
  }
  pose(n, T = 0.6) {
    if (n === 'caido' || n === 'muerte') {
      this.A.rest(P[n]);
      this.A.stop();
      return;
    }

    this.A.rest({});

    if (!n) {
      this.A.stop();
      return;
    }

    this.moves([
      [Math.min(0.5, T * 0.4), P[n], 'out'],
      [T, P[n]],
    ]);
  }
  hit(h = {}) {
    if (this.chains > 0 && h.heavy && !(this.chainT > this.t)) {
      this.chainT = this.t + 0.3;
      this.chains--;
      this.enc.set('cadenas', {
        label: 'Cadenas de la rueda',
        n: this.chains,
        max: 3,
        color: '#d8e070',
      });
      this.sfx('chain');
      this.ctx.fx.burst('sparks', this.pos.clone().setY(2.6), null, 1.4);
    }

    return super.hit(h);
  }
  onStop() {
    this.chains = null;
    this.enc?.clear('cadenas');
    this.B.rueda.scale.setScalar(1);
  }
  onKill() {
    mud.safe = null;

    for (const q of mud.pits) {
      mud.drain(q);
    }

    this.flooded = null;
  }
  clean() {
    this.rafts = [];
    this.flooded = null;

    if (mud.safe) {
      mud.safe = null;
    }

    super.clean();
  }
  animate(dt) {
    const { A, B, model } = this;
    this.float(dt);
    A.update(dt);
    const { v } = A;
    const { rest } = model;
    const t = this.t;
    const br = Math.sin(t * 1.1);
    const live = this.dead ? 0 : 1;
    this.step += dt * (0.9 + this.speed * 0.2) * (this.speed > 0.2 ? 1 : 0);
    const w = Math.min(1, this.speed / 3);
    const f = this.step * TAU;
    const sink = this.dead ? Math.max(0, this.stateT - 1.6) * 1.1 : 0;

    if (this.speed > 0.4) {
      const half = Math.floor(this.step * 2);

      if (half !== this.half) {
        this.half = half;
        this.sfx('footstep_stone', this.pos, { pitch: 0.45, vol: 1 });
        this.ctx.shake(0.1);
        this.ctx.fx.burst('dust', this.pos.clone().setY(0.05), null, 0.8);
      }
    }

    B.hips.position.set(
      0,
      rest.hips.y + v.y + br * 0.02 * live - Math.abs(Math.sin(f)) * 0.07 * w - sink,
      rest.hips.z + v.z,
    );
    B.hips.rotation.set(
      v.pitch * 0.3,
      v.yaw * 0.35 + Math.sin(f) * 0.1 * w,
      v.roll + Math.cos(f) * 0.07 * w,
    );
    B.torso.rotation.set(
      v.pitch * 0.7 + br * 0.018 * live,
      v.yaw * 0.65 - Math.sin(f) * 0.14 * w,
      -Math.cos(f) * 0.05 * w,
    );
    const look = clamp(
      wrap(Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.ry),
      -0.8,
      0.8,
    );
    this.look += (look * live - this.look) * Math.min(1, dt * 3);
    B.head.rotation.set(v.head - v.pitch * 0.4, v.hyaw + this.look * 0.7, 0);
    B.jaw.rotation.x = v.jaw + Math.max(0, br) * 0.04;

    for (const [s, g] of [
      ['R', -1],
      ['L', 1],
    ]) {
      const sw = Math.sin(f) * g * 0.3 * w;
      const lag = Math.sin(t * 1.1 - 0.7) * 0.03 * live;
      B['sh' + s].rotation.z = g * v['o' + s] * 0.3;
      B['ua' + s].rotation.set(v['a' + s] + sw + lag, 0, g * v['o' + s]);
      B['la' + s].rotation.set(v['e' + s] - lag - Math.max(0, sw) * 0.4, 0, 0);
      B['ha' + s].rotation.set(-v['e' + s] * 0.25 + lag * 2, 0, 0);

      for (let i = 0; i < 5; i++) {
        for (let k = 0; k < (i < 4 ? 3 : 2); k++) {
          const b = B[`f${s}${i}${k}`];

          if (b) {
            b.rotation.z = g * -(0.12 + v.fist * 0.62) * (i < 4 ? 1 : 0.5);
          }
        }
      }

      // piernas: apoyo largo y pesado
      const ph = f + (g > 0 ? 0 : Math.PI);
      const fw = Math.cos(ph) * 0.42 * w;
      const up = Math.max(0, Math.sin(ph)) * w;
      B['th' + s].rotation.set(
        -fw - up * 0.35 - v.knee * 0.75 - v.pitch * 0.3,
        0,
        g * v.knee * 0.12,
      );
      B['kn' + s].rotation.x = up * 0.95 + v.knee * 1.35;
      B['an' + s].rotation.x = -v.knee * 0.6 - up * 0.3 + fw * 0.6;
    }

    this.spin += dt * (0.7 + v.open * 1.4 + (this.chains ? 5 : 0)) * live;
    B.vortice.rotation.z = this.spin;
    B.vortice.scale.setScalar(Math.max(0.05, 0.7 + v.open * 0.34 + Math.sin(t * 6) * 0.03));
    B.rueda.rotation.z = Math.sin(t * 0.7) * 0.03 + this.spin * v.wheel;

    // esquirlas: giran alrededor; al tirar, se cierran sobre el pecho
    const tight = 1 - clamp(v.open - 1, 0, 1) * 0.3;

    for (let i = 0; i < 18; i++) {
      const b = B['esq' + i];
      const r = rest['esq' + i];

      if (b) {
        const a = t * (0.16 + (i % 5) * 0.03) * (i % 2 ? 1 : -1) * (1 + v.open);
        const cs = Math.cos(a);
        const sn = Math.sin(a);
        b.position.set(
          (r.x * cs - r.z * sn) * tight,
          r.y + Math.sin(t * 1.3 + i) * 0.08 + v.y - sink * (0.6 + (i % 4) * 0.3),
          (r.x * sn + r.z * cs) * tight,
        );
        b.rotation.set(t * 0.4 + i, t * 0.3, i);
      }
    }

    this.glow = this.chains ? 2.2 : 0.9 + v.open * 0.3;
  }
}

export const create = (scene, type, o) => new Morghat(scene, type, o);
