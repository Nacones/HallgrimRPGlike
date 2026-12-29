// Balor, el Ojo. No se mueve: mira. Cuatro ganchos le sostienen el párpado; sin ellos, el ojo se cierra y queda indefenso.
import * as THREE from 'three';
import { player } from '../../core/state.js';
import { mud } from '../../run/mud.js';
import { loadAnomaly } from '../anomaly-model.js';
import { createActor } from './actor.js';
import { God, Prop, V, clamp, flat, rnd, wrap } from './god.js';

const S = 1.5;
const D = {
  type: 'balor',
  label: 'Balor, el Ojo',
  hp: 9800,
  scale: S,
  element: 'fuego',
  color: 0xff8a20,
  light: 0xffc070,
  radius: 2.3,
  height: 4.6,
  armor: 0.3,
  poise: 1e9,
  gates: [0.5],
  bound: 14,
  far: 1.3,
};

export async function load() {
  D.data = await loadAnomaly('balor');
}

const HOME = V(0, 0, -10.4);
/** dónde están clavados los tornos de las cadenas */
const POSTS = [
  [-8.6, -8.2],
  [-5.6, -3.6],
  [5.6, -3.6],
  [8.6, -8.2],
];
const REST = {
  lid: 0,
  low: 0,
  jaw: 0.04,
  pitch: 0,
  yaw: 0,
  y: 0,
  z: 0,
  roll: 0,
  ey: 0,
  ex: 0,
  wide: 0,
};
const TUNE = {
  lid: [3.4, 0.5],
  low: [3, 0.6],
  jaw: [3.2, 0.5],
  pitch: [1.8, 0.5],
  yaw: [1.6, 0.6],
  y: [1.4, 0.5],
  roll: [1.5, 0.4],
  ex: [5, 0.8],
  ey: [5, 0.8],
  wide: [4, 0.5],
};
const POSE = {
  '': {},
  mira: { lid: -0.16, low: 0.12, wide: 1, pitch: 0.12, jaw: 0.12, z: 0.35 },
  carga: { lid: 0.34, low: -0.14, pitch: -0.2, y: 0.14, jaw: 0.02, z: -0.4 },
  llora: { lid: 0.42, low: -0.2, pitch: -0.2, jaw: 0.3 },
  llama: { pitch: -0.22, jaw: 0.52, y: 0.16, roll: 0.05 },
  muerde: { pitch: 0.34, jaw: -0.04, y: -0.14, z: 1.15 },
  abre: { pitch: -0.3, jaw: 0.66, y: 0.14, z: -0.55, lid: -0.1 },
  cambio: { pitch: -0.26, jaw: 0.62, wide: 1, y: 0.2 },
  caido: { lid: 1.32, low: -0.45, pitch: 0.2, y: -0.32, jaw: 0.26 },
  muerte: { lid: 1.45, low: -0.5, pitch: 0.34, y: -1.9, jaw: 0.5, roll: 0.16 },
};

const wood = new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.85 });
const iron = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.5, metalness: 0.7 });

/** torno de madera con la cadena enrollada */
function winch() {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, rx = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, 0, rz);
    o.castShadow = true;
    g.add(o);
    return o;
  };

  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.1, 0.16, 1.5, 8), wood, s * 0.52, 0.72, 0, 0, s * 0.12);
    add(new THREE.CylinderGeometry(0.07, 0.1, 1.2, 7), wood, s * 0.52, 0.5, 0.42, -0.6);
  }

  const d = add(new THREE.CylinderGeometry(0.26, 0.26, 0.9, 14), wood, 0, 0.95, 0, 0, Math.PI / 2);

  for (let i = -2; i < 3; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.05, 6, 18), iron);
    t.rotation.x = Math.PI / 2;
    t.position.y = i * 0.13;
    d.add(t);
  }

  return g;
}

const linkGeo = new THREE.TorusGeometry(0.1, 0.03, 5, 10).scale(1, 1.5, 1);

/** cadena entre dos puntos que se tensa y tiembla */
class Chain {
  constructor(scene, n = 26) {
    this.m = new THREE.InstancedMesh(linkGeo, iron, n);
    this.m.frustumCulled = false;
    this.m.castShadow = true;
    this.n = n;
    scene.add(this.m);
    this.o = new THREE.Object3D();
  }
  set(a, b, sag, t) {
    const at = V();
    const next = V();
    const p = (u, o) => {
      o.lerpVectors(a, b, u);
      o.y -= Math.sin(u * Math.PI) * sag;
      o.x += Math.sin(t * 9 + u * 12) * 0.02;
      return o;
    };

    for (let i = 0; i < this.n; i++) {
      p(i / (this.n - 1), at);
      p(Math.min(1, (i + 0.5) / (this.n - 1)), next);
      this.o.position.copy(at);

      if (i < this.n - 1) {
        this.o.lookAt(next);
      }

      this.o.rotateX(Math.PI / 2);
      this.o.rotateY(i % 2 ? Math.PI / 2 : 0);
      this.o.scale.setScalar(1.25);
      this.o.updateMatrix();
      this.m.setMatrixAt(i, this.o.matrix);
    }

    this.m.instanceMatrix.needsUpdate = true;
  }
  end() {
    this.m.removeFromParent();
    this.m.dispose();
  }
}

export class Balor extends God {
  constructor(scene, _, o) {
    super(scene, D, { ...o, x: HOME.x, z: HOME.z });
    this.pos.copy(HOME);
    this.free = true;
    this.A = createActor(REST, TUNE);
    this.look = 0;
    this.winches = [];
    this.blink = 3;
    this.hookUp(true);
  }
  *intro() {
    yield 1.2;
    this.tip('ganchos', 'Cuatro cadenas le abren el ojo. Rompe los tornos y se cerrará');
    yield 0.6;
  }
  /** levanta los tornos y engancha el párpado */
  hookUp(first) {
    this.cut = 0;
    this.closed = false;
    const hp = 330 * (first ? 1 : 1.2);
    POSTS.forEach(([x, z], i) => {
      const mesh = winch();
      mesh.rotation.y = Math.atan2(HOME.x - x, HOME.z - z);
      const c = new Chain(this.scene);
      const w = new Prop(this, mesh, V(x, 0, z), {
        label: 'Torno',
        hp,
        r: 0.75,
        h: 1.4,
        element: 'tierra',
        hit: () => {
          this.ctx.fx.burst('sparks', V(x, 1, z), null, 0.7);
        },
        die: () => {
          c.end();
          this.unhook(i, x, z);
        },
      });
      w.chain = c;
      w.i = i;
      this.winches[i] = w;
      this.B['gancho' + i].scale.setScalar(1);
    });
  }
  unhook(i, x, z) {
    this.winches[i] = null;
    this.cut++;
    this.B['gancho' + i].scale.setScalar(0.001);
    this.sfx('chain', V(x, 0, z));
    this.sfx('shatter', V(x, 0, z));
    this.ctx.fx.burst('stone', V(x, 0.8, z), null, 1.4);
    this.ctx.shake(0.4);
    this.A.kick('lid', 2.5);
    this.A.kick('pitch', -1.6);

    if (this.cut >= 4 && !this.dead) {
      this.pendClose = true;
    } else {
      this.say(4 - this.cut === 1 ? 'Queda una cadena' : `Quedan ${4 - this.cut} cadenas`);
    }
  }
  onStop() {
    this.gaze?.end?.();
    this.gaze = null;
    this.pulling = 0;
  }
  /** sin ganchos el párpado cae: es el momento de pegarle */
  *shut() {
    this.closed = true;
    this.sfx('brute_roar', this.pos, { pitch: 0.5 });
    this.ctx.slowmo(0.5);
    this.win('El ojo se cerró. Golpéalo antes de que lo vuelvan a abrir');
    yield* this.open(this.phase > 1 ? 8 : 9);
    // vuelven a tirar de él
    this.sfx('boss_phase', this.pos, { pitch: 0.7 });
    this.pose('cambio', 1.2);
    this.hookUp();
    this.summon(this.phase);
    yield 1.4;
  }
  update(dt, ctx) {
    if (this.pendClose && this.mode === 'combate' && !this.dead) {
      this.pendClose = false;
      this.interrupt(this.shut());
    }

    super.update(dt, ctx);
  }
  menu() {
    const near = flat(this.pos, player.pos) < 6;
    return {
      mirada: 3,
      rayo: 2,
      lagrimas: 2,
      llamada: this.adds() < 2 ? 1.2 : 0,
      mordisco: near ? 4 : 0,
    };
  }
  adds() {
    return this.ctx.enemies.filter((e) => e.type === 'ahogado' && !e.dead).length;
  }
  summon(n) {
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const p = V(s * rnd(7, 11), 0, rnd(2, 9));
      this.ctx.fx.burst('dust', p.clone().setY(0.1), null, 2);
      const e = this.ctx.spawnEnemy('ahogado', { x: p.x, z: p.z, element: 'tierra' });

      if (e) {
        e.add = e.aware = true;
        e.hp = e.maxHp *= 0.6;
      }
    }
  }
  eye() {
    return this.B.ojo.getWorldPosition(V());
  }
  // ---------------- ataques
  /** la mirada: tira de ti hacia la boca. Hundido en el barro no te mueve */
  *mirada() {
    const T = this.phase > 1 ? 5.4 : 4.6;
    this.tip(
      'mirada',
      'Su mirada te arrastra. Sal de la luz, o húndete en el barro para que no te mueva',
    );
    this.pose('carga', 0.9);
    this.sfx('charge_boss', this.pos, { pitch: 0.55 });
    let a = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    this.tele('line', this.pos, { dir: V(Math.sin(a), 0, Math.cos(a)), len: 26, w: 4.4, dur: 0.9 });
    yield 0.9;
    this.pose('mira', T);
    const { fx } = this.ctx;
    const b = (this.beam = fx.beam({ element: 'fuego', width: 1.7 }));
    this.pulling = 1;
    let t = 0;
    let hurt = 0;
    let ring = 0;

    while (t < T) {
      t += this.dt;
      const to = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      const rate = this.phase > 1 ? 0.72 : 0.5;
      a += clamp(wrap(to - a), -rate * this.dt, rate * this.dt);
      this.aimA = a;
      const O = this.eye();
      const d = V(Math.sin(a), 0, Math.cos(a));
      b.set(O, V(O.x, 0.1, O.z).addScaledVector(d, 25));
      const px = player.pos.x - this.pos.x;
      const pz = player.pos.z - this.pos.z;
      const al = px * d.x + pz * d.z;
      const off = Math.abs(px * d.z - pz * d.x);

      if (al > 1 && off < 1.9 && player.iframes <= 0) {
        // cada nivel de barro ancla
        const k = [1, 0.55, 0][mud.lvl];
        player.push.addScaledVector(d, -5.6 * 7 * k * this.dt);

        if ((ring -= this.dt) < 0) {
          ring = 0.28;
          fx.ring(player.pos.clone().setY(0.06), {
            color: k ? 0xffa040 : 0x8a6a3a,
            r0: 1.7,
            r1: 0.4,
            dur: 0.4,
          });
        }

        if ((hurt -= this.dt) < 0) {
          hurt = 0.5;
          this.area({ shape: 'circle', pos: player.pos.clone(), r: 0.8, dmg: 6, heavy: false });
        }

        if (al < 4.6) {
          // llegó a la boca
          b.end();
          this.beam = null;
          this.pulling = 0;
          yield* this.mordisco(true);
          return;
        }
      }

      this.ctx.shake(0.03);
      yield;
    }

    b.end();
    this.beam = null;
    this.pulling = 0;
    this.pose('', 0.5);
    yield 0.5;
  }
  *mordisco(sure) {
    this.pose('abre', 0.7);
    const c = this.pos.clone().add(V(0, 0, 3.4));
    this.tele('circle', c, { r: 3.6, dur: 0.75 });
    this.sfx('brute_roar', this.pos, { pitch: 0.7 });
    yield 0.75;
    this.pose('muerde', 0.4);
    this.sfx('jaws', this.pos);
    this.ctx.shake(0.6);
    this.area({ shape: 'circle', pos: c, r: 3.6, dmg: sure ? 40 : 34 });
    yield 0.7;
  }
  /** la mirada arde y barre la sala; pasa por encima de quien está en el agua */
  *rayo() {
    this.pose('carga', 1);
    const to = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const s = Math.random() < 0.5 ? -1 : 1;
    const n = this.phase > 1 ? 2 : 1;
    const a0 = clamp(to - s * 0.85, -1.25, 1.25);
    const a1 = clamp(to + s * 0.85, -1.25, 1.25);
    this.tele('line', this.pos, { dir: V(Math.sin(a0), 0, Math.cos(a0)), len: 26, w: 2, dur: 1 });
    yield 1;
    this.pose('mira', 3);

    for (let i = 0; i < n; i++) {
      yield* this.beamSweep(
        () => this.eye(),
        i ? a1 : a0,
        i ? a0 : a1,
        this.phase > 1 ? 1.7 : 2.1,
        {
          element: 'fuego',
          w: 1.1,
          dmg: 18,
          len: 26,
          tick: (d) => (this.aimA = Math.atan2(d.x, d.z)),
        },
      );
      yield 0.25;
    }

    this.pose('', 0.4);
    yield 0.4;
  }
  /** lágrimas de lodo: caen, hieren y dejan charco */
  *lagrimas() {
    this.pose('llora', 2.4);
    this.sfx('charge_boss', this.pos, { pitch: 0.8 });
    const n = this.phase > 1 ? 6 : 4;

    for (let i = 0; i < n; i++) {
      const p = i % 2 ? this.aim(0.45) : player.pos.clone().add(V(rnd(-4, 4), 0, rnd(-4, 4)));
      p.x = clamp(p.x, -12, 12);
      p.z = clamp(p.z, -5, 12);
      this.drop(p, 1.9, 0.95, 20, (q) => {
        this.boom(q, 1.6, 0.5);

        if (mud.on && mud.pits.length < 9) {
          const m = mud.pit(q.x, q.z, 1.9, 1.7, 0.35);
          mud.timers.push({ t: 11, f: () => mud.drain(m) });
        }
      });
      yield 0.38;
    }

    yield 0.9;
  }
  *llamada() {
    this.pose('llama', 1.4);
    this.sfx('brute_roar', this.pos, { pitch: 0.6 });
    this.ctx.shake(0.5);
    yield 0.8;
    this.summon(2);
    yield 0.8;
  }
  *gate1() {
    this.tip('fase', 'Vuelve a mirar, más rápido. El barro te ancla');
    this.wave(this.pos.clone().add(V(0, 0, 2)), { r0: 2, r1: 22, speed: 8, dmg: 24 });
    yield 1.4;
  }
  // ---------------- cuerpo
  pose(n, T = 0.6) {
    const p = { ...REST, ...POSE[n] };

    if (n === '' || n === 'caido' || n === 'muerte' || n === 'mira') {
      this.A.rest(POSE[n]);
      this.A.stop();
      return;
    }

    this.A.rest({});
    this.A.play([
      [Math.min(0.35, T * 0.4), p, 'out'],
      [T, p, 'io'],
    ]);
  }
  animate(dt) {
    const { A, B } = this;
    A.update(dt);
    const { v } = A;
    const t = this.t;
    const to =
      this.beam || this.pulling
        ? (this.aimA ?? 0)
        : Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    // el ojo llega primero; la cabeza, pesada, lo sigue y se pasa un poco
    this.look += clamp(wrap(to - this.look), -2.6 * dt, 2.6 * dt);
    const aim = clamp(this.look, -0.5, 0.5);
    this.turnV =
      (this.turnV || 0) + ((aim - (this.turn ?? aim)) * 34 - (this.turnV || 0) * 7.5) * dt;
    this.turn = (this.turn ?? aim) + this.turnV * dt;
    const yaw = this.beam || this.pulling ? aim : this.turn;
    this.ry = 0;
    const br = Math.sin(t * 0.9);
    const sink = this.dead ? Math.min(3.4, this.stateT * 0.7) : 0;
    const quake = this.beam || this.pulling ? 0.014 : 0;
    B.cuerpo.position.set(
      Math.sin(t * 47) * quake,
      v.y + br * 0.035 - sink,
      (v.z || 0) + Math.sin(t * 39) * quake,
    );
    B.head.rotation.set(
      v.pitch + br * 0.012,
      yaw * 0.7 + v.yaw,
      v.roll + Math.sin(t * 0.6) * 0.02 - this.turnV * 0.05,
    );
    B.jaw.rotation.x = v.jaw + Math.max(0, br) * 0.03;
    // parpadeo corto cuando no hay nadie tirando con fuerza
    this.blink -= dt;
    const w =
      this.blink < 0.22 && !this.beam
        ? Math.sin((clamp(this.blink, 0, 0.22) / 0.22) * Math.PI) * (this.cut > 0 ? 0.62 : 0.2)
        : 0;

    if (this.blink < 0) {
      // a veces parpadea dos veces seguidas
      this.blink = Math.random() < 0.25 ? 0.3 : rnd(2, 5);
    }

    const free = this.cut * 0.13;
    B.parpado.rotation.x = v.lid + free + w - v.wide * 0.08 + Math.sin(t * 13) * 0.008;
    B.bajo.rotation.x = v.low;
    // la pupila salta de un punto a otro y se queda quieta entre salto y salto
    if ((this.jumpT = (this.jumpT ?? 0) - dt) < 0) {
      this.jumpT = rnd(0.35, 1.5);
      this.jumpTo = this.beam ? 0 : rnd(-0.075, 0.075);
    }

    this.dart = (this.dart || 0) + ((this.jumpTo || 0) - (this.dart || 0)) * Math.min(1, dt * 26);
    const { dart } = this;
    const dist = flat(this.pos, player.pos);
    B.ojo.rotation.set(
      clamp(0.5 - dist * 0.03, 0.05, 0.42),
      clamp(this.look - yaw * 0.7, -0.6, 0.6) + dart,
      0,
    );
    this.glow = this.beam ? 2.4 : this.closed ? 0.3 : 1;

    // cadenas: del torno al gancho
    this.root.updateMatrixWorld(true);

    for (const q of this.winches) {
      if (q && !q.dead) {
        const a = V(q.pos.x, 1.05, q.pos.z);
        const b = this.B['gancho' + q.i].getWorldPosition(V()).add(V(0, 0.62, 0.1));
        q.chain.set(a, b, 0.5 - 0.2 * v.wide, t);
      }
    }
  }
  clean() {
    for (const q of this.winches) {
      q?.chain?.end();
    }

    this.winches = [];
    super.clean();
  }
}

export const create = (scene, type, o) => new Balor(scene, type, o);
