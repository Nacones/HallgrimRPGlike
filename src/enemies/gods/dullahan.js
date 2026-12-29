// Dullahan, el que Dice tu Nombre. Lleva la cabeza en la mano y ella mira por él: la levanta, la lanza y la deja vigilando.
// Teme una sola cosa, el oro.
import * as THREE from 'three';
import { player } from '../../core/state.js';
import { loadAnomaly } from '../anomaly-model.js';
import { guide } from '../shared/guide.js';
import { DULLAHAN as P, DULLAHAN_GUARDS as GUARDS } from './annwn-poses.js';
import { Duelist } from './duelist.js';
import { Prop, TAU, V, clamp, flat, lerp, rnd, sgn, wrap } from './god.js';

const S = 2.0;
const D = {
  type: 'dullahan',
  label: 'Dullahan, el que Dice tu Nombre',
  hp: 11800,
  scale: S,
  element: 'sombra',
  color: 0x9dff5a,
  light: 0xd8ffd0,
  radius: 1.3,
  height: 3.7,
  armor: 0.6,
  poise: 1000,
  gates: [0.7, 0.36],
  guards: ['ahogado', 'gorro'],
  quiet: [1],
  bound: 13,
  far: 1.2,
};

export async function load() {
  D.data = await loadAnomaly('dullahan');
}

const cape = (c) => ({
  n: [0, 1, 2, 3].map((i) => `cp${c}${i}`),
  k: 26,
  z: 5,
  g: 15,
  tip: V(0, -0.36, -0.03),
  limit: 0.85,
});
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6a6a5c, roughness: 0.92 });
const goldMat = new THREE.MeshStandardMaterial({
  color: 0xffc860,
  metalness: 1,
  roughness: 0.24,
  emissive: 0x8a5a10,
  emissiveIntensity: 0.7,
});

/** piedra hincada: tapa la mirada y sirve de pedestal */
function menhir(h) {
  const g = new THREE.CylinderGeometry(0.5, 0.78, h, 9, 7);
  const p = g.attributes.position;

  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const a = Math.atan2(p.getZ(i), p.getX(i));
    // más estrecha arriba, sin tapa plana
    const top = 1 - 0.62 * clamp((y / h - 0.18) * 3.1, 0, 1) ** 2;
    const k = top * (1 + 0.13 * Math.sin(a * 3 + y * 1.7) + 0.08 * Math.sin(a * 5 - y * 3.1));
    p.setX(i, p.getX(i) * k * 1.25);
    p.setZ(i, p.getZ(i) * k * 0.85);
  }

  g.computeVertexNormals();
  const m = new THREE.Mesh(g, stoneMat);
  m.position.y = h / 2;
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** broche de oro: aro abierto con su aguja */
function brooch() {
  const g = new THREE.Group();
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 10, 34, TAU * 0.86), goldMat);
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.012, 1.05, 8), goldMat);
  n.rotation.z = 0.7;

  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), goldMat);
    b.position.set(0.32 * Math.cos(-0.44 * (s + 1)), 0.32 * Math.sin(-0.44 * (s + 1)), 0);
    g.add(b);
  }

  g.add(r, n);
  return g;
}

/** el cono por donde mira la cabeza */
function gaze() {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader:
      'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vU;uniform float uT,uK;
void main(){float e=1.-abs(vU.x-.5)*2.;float a=smoothstep(0.,.22,e)*(.20+.10*sin(vU.y*26.-uT*7.)+.5*smoothstep(.16,.0,e));
gl_FragColor=vec4(vec3(.55,1.,.28)*a*uK*(1.-vU.y*.55),1.);}`,
  });
  const g = new THREE.BufferGeometry();
  const n = 26;
  const p = [];
  const u = [];
  const ix = [];

  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * 2;
    p.push(0, 0, 0, Math.sin(a * 0.36) * 26, 0, Math.cos(a * 0.36) * 26);
    u.push(i / n, 0, i / n, 1);

    if (i < n) {
      ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    }
  }

  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 4;
  return o;
}

const HALF = 0.36;
const HEAD = 1.22;

export class Dullahan extends Duelist {
  constructor(scene, _, o) {
    super(scene, D, o, {
      S,
      P,
      guards: GUARDS,
      blade: [0.52, 0.98, 0.34],
      step: 0.55,
      cu: {
        chains: [
          cape('R'),
          cape('C'),
          cape('L'),
          { n: ['testa'], k: 70, z: 3.2, g: 0, tip: V(0, -0.3, 0), plumb: true },
        ],
      },
    });
    this.head = { p: V(), q: new THREE.Quaternion(), on: false };
    this.cone = gaze();
    this.cone.visible = false;
    scene.add(this.cone);
    this.flame = 0;
    this.B.testa.scale.setScalar(HEAD);
  }
  menu() {
    const d = flat(this.pos, player.pos);
    return {
      hachazos: d < 7 ? 3 : 1.6,
      mirada: d > 4 ? 2 : 0.9,
      cabeza: 1.9,
      cabalgada: d > 6 ? 2.2 : 1.1,
      siega: this.phase > 1 ? 1.8 : 0.8,
      tumba: d < 8 ? 1.5 : 0.7,
    };
  }
  voice() {
    this.sfx('brute_roar', this.pos, { pitch: 1.25 });
    this.sfx('enemy_wind', this.pos, { pitch: 1.6 });
  }

  // ---------------- la cabeza suelta
  /** la cabeza vuela o se queda en `p` mirando hacia `ry` */
  place(p, ry, spin = 0) {
    this.head.q.setFromEuler(new THREE.Euler(spin, ry, 0, 'YXZ'));
    // el hueso está en el pelo y la cara cuelga de él: se compensa para que `p` sea el centro de la cabeza
    this.head.p
      .set(0, 0.34 * S * HEAD, 0)
      .applyQuaternion(this.head.q)
      .add(p);

    if (!this.head.on) {
      this.head.on = true;
      this.cu.pin('testa', this.head);
    }
  }
  take() {
    if (this.head.on) {
      this.head.on = false;
      this.cu.pin('testa', null);
    }
  }
  reset() {
    this.take();
    this.cone.visible = false;
    guide.unpoint('mira');
  }

  // ---------------- ataques
  *hachazos() {
    const n = this.phase;
    const plan = [
      { a: P.tajoA, b: P.tajoB, c: P.tajoC, w: 0.86, dmg: 30, r: 5.2, arc: 2.3, go: 1.6 },
      { a: P.revesA, b: P.revesB, c: P.revesC, w: 0.62, dmg: 30, r: 5.2, arc: 2.3, go: 1.6 },
    ];

    if (n > 1) {
      plan.push({
        a: P.tajoA,
        b: P.tajoB,
        c: P.tajoC,
        w: 0.56,
        dmg: 30,
        r: 5.2,
        arc: 2.3,
        go: 2.2,
      });
    }

    plan.push({
      a: P.altoA,
      b: P.altoB,
      w: 1.0,
      circle: 3,
      r: 2.7,
      dmg: 50,
      then: (c) => this.fan(c),
    });
    yield* this.chain(plan, { rest: 1.05 });
  }
  /** del golpe salen grietas en abanico */
  fan(c) {
    const n = this.phase > 1 ? 5 : 3;

    for (let i = 0; i < n; i++) {
      const a = this.ry + (i - (n - 1) / 2) * 0.42;
      const dir = V(Math.sin(a), 0, Math.cos(a));
      this.tele('line', c, { dir, len: 9, w: 1, dur: 0.5 });
      this.run(
        (function* (g) {
          yield 0.5;
          g.ctx.fx.fissure?.(c.clone(), dir, { element: 'sombra', len: 9, dur: 0.6 });
          g.area({ shape: 'line', pos: c, dir, len: 9, w: 1, dmg: 26, heavy: false });
        })(this),
        'eco',
      );
    }
  }
  /** alza la cabeza y barre la sala con los ojos */
  *mirada() {
    const T = 0.95 * this.fast;
    this.cu.play([[T * 0.7, P.alza]], { hold: true });
    this.sfx('charge_boss', this.pos, { pitch: 1.2 });
    yield* this.face(T * 0.5, 6);
    const s = sgn();
    const wide = 0.95;
    const a0 = this.ry - s * wide;
    const from = V();
    this.tele('line', this.pos, {
      dir: V(Math.sin(a0), 0, Math.cos(a0)),
      len: 24,
      w: 2,
      dur: T * 0.5,
    });
    yield T * 0.5;
    const n = this.phase > 1 ? 2 : 1;

    for (let i = 0; i < n; i++) {
      const d = i ? -s : s;
      yield* this.beamSweep(
        () => this.cu.at('testa', from),
        this.ry - d * wide,
        this.ry + d * wide,
        (this.phase > 1 ? 1.35 : 1.7) * this.fast,
        { element: 'tierra', w: 0.95, dmg: 18, len: 24 },
      );
      yield 0.2;
    }

    this.cu.play([[0.6, this.stance()]]);
    yield 0.8;
  }
  /** lanza la cabeza: rebota hacia ti riéndose y vuelve a su mano */
  *cabeza() {
    const T = 0.8 * this.fast;
    this.cu.play(
      [
        [T * 0.7, P.tiraA],
        [T * 0.9, P.tiraA],
        [T, P.tiraB, 'in'],
        [T + 0.4, P.espera],
      ],
      { hold: true },
    );
    yield* this.face(T, 8);
    this.sfx('shield_throw', this.pos, { pitch: 0.8 });
    this.tip('cabeza', 'La cabeza rebota donde estés: muévete antes de que caiga');
    const n = 2 + this.phase;
    const a = V();
    this.cu.at('testa', a);

    for (let i = 0; i <= n; i++) {
      const back = i === n;
      const to = back ? this.cu.at('haL', V()) : this.aim(0.35).setY(0.55);
      const J = back ? 0.55 : 0.72 * this.fast;

      if (!back) {
        this.tele('circle', to, { r: 2.3, dur: J });
      }

      const o = a.clone();
      let t = 0;

      while (t < J) {
        t += this.dt;
        const k = Math.min(1, t / J);

        if (back) {
          this.cu.at('haL', to);
        }

        const p = o.clone().lerp(to, k);
        p.y += Math.sin(k * Math.PI) * (back ? 1.6 : 3);
        this.place(p, Math.atan2(to.x - o.x, to.z - o.z), k * TAU * (back ? 1 : 2));
        this.turnTo(player.pos, 3);
        yield;
      }

      a.copy(to);

      if (!back) {
        this.boom(to, 2.2, 0.55);
        this.sfx('jaws', to, { pitch: 1.2 });
        this.area({ shape: 'circle', pos: to.clone().setY(0), r: 2.3, dmg: 32 });
      }
    }

    this.take();
    this.sfx('shield_catch', this.pos, { pitch: 0.8 });
    this.cu.jolt(1, -1);
    this.cu.play([[0.45, this.stance()]]);
    yield 0.6;
  }
  /** cruza la sala al galope de un caballo que no se ve */
  *cabalgada() {
    const n = 1 + this.phase;
    this.cu.play([[0.45, P.cabalga]], { hold: true });
    this.sfx('thunder', this.pos, { pitch: 0.7 });
    this.free = true;

    for (let i = 0; i < n; i++) {
      const T = (i ? 0.62 : 0.85) * this.fast;
      yield* this.face(0.24, 12);
      const to = this.aim(0.25);
      const d = V(to.x - this.pos.x, 0, to.z - this.pos.z).normalize();
      const go = this.keep(this.pos.clone().addScaledVector(d, flat(this.pos, to) + 5));
      const len = flat(this.pos, go);
      this.ry = Math.atan2(d.x, d.z);
      this.tele('line', this.pos, { dir: d, len: len + 1.5, w: 3, dur: T });
      yield T;
      const o = this.pos.clone();
      const M = len / 21;
      let t = 0;
      let hit = false;
      let hoof = 0;
      this.slash(M, 2);

      while (t < M) {
        t += this.dt;
        this.pos.lerpVectors(o, go, Math.min(1, t / M));

        if ((hoof -= this.dt) < 0) {
          hoof = 0.07;
          this.sfx('footstep_stone', this.pos, { pitch: 0.8, vol: 1.4 });
          this.ctx.fx.burst('ash', this.pos.clone().setY(0.4), null, 1.2);
        }

        if (!hit && flat(this.pos, player.pos) < 2.2) {
          hit =
            this.area({ shape: 'circle', pos: this.pos.clone(), r: 2.1, dir: d, dmg: 40 }) !==
            'miss';
        }

        yield;
      }

      this.boom(this.pos, 1.8, 0.4);
    }

    this.free = false;
    this.cu.play([
      [0.18, P.plantaB, 'out'],
      [0.7, P.plantaB],
      [1.2, this.stance()],
    ]);
    yield 1.15;
  }
  /** vuelta entera con el hacha estirada */
  *siega() {
    yield* this.approach(5.4, 1.6, 6);
    const T = 0.8 * this.fast;
    const n = this.phase;
    const G = 0.6;
    this.cu.play([
      [T * 0.8, P.giroA],
      [T + 0.14, P.giroB, 'in'],
      [T + G * n, P.giroB],
      [T + G * n + 0.7, this.stance()],
    ]);
    this.tele('circle', this.pos, { r: 5.4, dur: T + 0.16 });
    yield T;
    this.slash(G * n, 1.8);

    for (let i = 0; i < n; i++) {
      const to = this.aim(0.2);
      const d = V(to.x - this.pos.x, 0, to.z - this.pos.z);
      const l = d.length() || 1;
      const go = this.keep(this.pos.clone().addScaledVector(d, Math.min(l, 3.4) / l));
      this.run(this.moveTo(go, G, 0, (k) => k));
      this.sfx('swing_heavy', this.pos, { pitch: 0.55 + i * 0.06 });

      if (i < n - 1) {
        this.tele('circle', go, { r: 5.4, dur: G + 0.18 });
      }

      const a = this.ry;
      let t = 0;
      let done = false;

      while (t < G) {
        t += this.dt;
        this.ry = a - TAU * Math.min(1, t / G);

        if (!done && t > G * 0.33) {
          done = true;
          this.area({ shape: 'circle', pos: this.pos, r: 5.4, dmg: 34, heavy: i === n - 1 });
          this.ctx.fx.whirl?.(this.pos, { r: 5.2, element: 'sombra' });
        }

        yield;
      }

      this.ry = wrap(this.ry);
    }

    yield 1;
  }
  /** salta y hunde el hacha: de la tierra salen manos que tiran de ti */
  *tumba() {
    this.cu.play([[0.5 * this.fast, P.toma]], { hold: true });
    yield* this.face(0.5 * this.fast, 8);
    const to = this.aim(0.3);
    yield* this.leapOn(to, { up: P.salta, b: P.altoB, T: 0.8, r: 3.2, dmg: 48 });
    this.wave(to, { r0: 3.2, r1: 11, speed: 8, dmg: 26, fuerte: false });

    if (this.phase > 1) {
      yield 0.5;
      this.wave(to, { r0: 2, r1: 11, speed: 8, dmg: 26, fuerte: false });
    }

    yield 1.1;
  }

  // ---------------- mecánicas
  /** deja la cabeza vigilando sobre una piedra: hay que llegar por detrás sin que te vea */
  *gate1() {
    this.ward = this.free = true;
    const C = V(0, 0, 0);
    yield* this.moveTo(V(0, 0, -10.5), 0.8, 2.4);
    this.ry = 0;
    const ped = new Prop(this, menhir(1.5), C, { r: 0.8, h: 1.5, hp: 1e9, off: true });
    const rocks = [0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * TAU + 0.4;
      const r = i % 2 ? 7.4 : 6;
      return new Prop(this, menhir(2.7), V(Math.sin(a) * r, 0, Math.cos(a) * r), {
        r: 0.95,
        h: 2.7,
        hp: 1e9,
        off: true,
      });
    });
    this.sfx('rocks', C, { pitch: 0.7 });
    this.cu.play(
      [
        [0.4, P.tiraA],
        [0.55, P.tiraB, 'in'],
        [1, P.espera],
      ],
      { hold: true },
    );
    yield 0.5;
    const o = this.cu.at('testa', V());
    const top = V(0, 1.86, 0);
    let t = 0;

    while (t < 0.6) {
      t += this.dt;
      const p = o.clone().lerp(top, Math.min(1, t / 0.6));
      p.y += Math.sin(Math.min(1, t / 0.6) * Math.PI) * 2;
      this.place(p, 0, 0);
      yield;
    }

    const order = 'Acércate por detrás de la cabeza y golpéala';
    yield* this.brief(
      'dullahan-cabeza',
      'La cabeza vigila',
      order,
      'Si te ve, escóndete tras una piedra',
    );
    const novice = guide.known('dullahan-cabeza') < 1;
    let look = Math.atan2(player.pos.x, player.pos.z) + Math.PI;
    let hits = 0;
    let seen = 0;
    let turn = sgn();
    let flip = 3;
    let lock = 0;
    let warned = 0;
    this.cone.visible = true;
    const eye = new Prop(this, null, C, {
      r: 1,
      h: 2.4,
      hp: 1e9,
      element: null,
      label: 'La cabeza',
      hit: (h) => {
        const a = Math.abs(wrap(Math.atan2(player.pos.x, player.pos.z) - look));

        if (h.stagger === 0 || lock > 0 || a < HALF + 0.25) {
          return false;
        }

        hits++;
        lock = 1.5;
        this.sfx('crit', top);
        this.ctx.fx.burst('bloodBig', top, null, 1);
        this.ctx.fx.nova(C.clone().setY(0.05), { element: 'luz', r: 3, dur: 0.4 });
        this.ctx.shake(0.4);
        return false;
      },
    });
    guide.point('mira', C, { kind: 'golpea', r: 1.8, h: 3.4, label: 'Golpéala por detrás' });
    const T = novice ? 32 : 26;
    const rate = novice ? 0.62 : 0.8;
    t = 0;

    while (t < T && hits < 3) {
      t += this.dt;
      lock = Math.max(0, lock - this.dt);
      const to = Math.atan2(player.pos.x, player.pos.z);
      const d = flat(player.pos, C);

      if ((flip -= this.dt) < 0) {
        flip = rnd(2.4, 4);
        turn = -turn;
        this.sfx('rune', top, { pitch: 0.6 });
      }

      // tras un golpe se revuelve deprisa hacia quien se lo dio, y le da tiempo a salir
      look = wrap(look + (lock > 0.9 ? 3.2 : rate * (1 + hits * 0.25)) * turn * this.dt);
      const a = Math.abs(wrap(to - look));
      const hid = rocks.some((r) => {
        const l = Math.hypot(r.pos.x, r.pos.z);
        const b = Math.atan2(r.pos.x, r.pos.z);
        return d > l && Math.abs(wrap(to - b)) < Math.atan(1.05 / l);
      });
      const caught = a < HALF && !hid && player.iframes <= 0;
      seen = clamp(seen + this.dt * (caught ? 1.25 : -0.9), 0, 1);
      this.place(top, look, 0);
      this.cone.position.set(0, 0.14, 0);
      this.cone.rotation.y = look;
      this.cone.material.uniforms.uK.value = lerp(
        this.cone.material.uniforms.uK.value,
        lock > 0.9 ? 0.15 : 1 + seen * 1.4,
        0.15,
      );
      this.cone.material.uniforms.uT.value = this.t;
      this.ask(
        caught ? '¡Te está viendo! Ponte detrás de una piedra' : order,
        `Golpes: ${hits} de 3`,
        caught ? 'mal' : '',
      );
      this.enc.set('mira', {
        label: 'Te reconoce',
        frac: seen,
        color: '#b4ff6a',
        tone: seen > 0.6 ? 'peligro' : '',
      });

      if (seen >= 1) {
        // dice tu nombre
        seen = 0;
        this.voice();
        this.ctx.fx.strike?.(player.pos.clone(), { element: 'sombra', scale: 1.1 });
        this.smite(novice ? 0.14 : 0.28);

        if (!warned++) {
          this.say('Dijo tu nombre. Muévete siempre a su espalda');
        }
      }

      yield;
    }

    this.cone.visible = false;
    this.enc.clear('mira');
    guide.unpoint('mira');
    eye.quit();
    const back = this.head.p.clone();
    const won = hits >= 3;
    t = 0;

    while (t < 0.5) {
      t += this.dt;
      const p = back.clone().lerp(this.cu.at('haL', V()), Math.min(1, t / 0.5));
      p.y += Math.sin(Math.min(1, t / 0.5) * Math.PI) * 1.6;
      this.place(p, look, t * 14);
      yield;
    }

    this.take();
    [ped, ...rocks].forEach((r) => {
      this.ctx.fx.burst('stone', r.pos.clone().setY(1), null, 1.2);
      r.quit();
    });
    this.ward = this.free = false;

    if (won) {
      this.win('No sabe dónde estás: ¡golpéalo ahora!');
      yield* this.open(7);
    } else {
      this.fail(0.6, `Le diste ${hits} de 3 golpes a la cabeza`);
      this.cu.stop(0.4);
      yield 0.8;
    }

    this.fast = 0.92;
  }
  /** oro: lo único que lo espanta. Con un broche en la mano, su carga se rompe contra ti */
  *gate2() {
    this.ward = true;
    yield* this.moveTo(V(0, 0, -9), 0.7, 2);
    const order = 'Recoge un broche de oro y espera su carga con él en la mano';
    yield* this.brief('dullahan-oro', 'El oro lo espanta', order, 'Sin oro, esquívala');
    const novice = guide.known('dullahan-oro') < 1;
    let held = false;
    let good = 0;
    const gold = [];
    const lay = () => {
      while (gold.length < 2) {
        const a = rnd(0, TAU);
        const p = this.keep(V(Math.sin(a) * rnd(5, 9), 0, Math.cos(a) * rnd(5, 9)), 1);

        if (flat(p, player.pos) < 4 || gold.some((q) => flat(q.pos, p) < 5)) {
          continue;
        }

        const id = 'oro' + this.t.toFixed(2) + gold.length;
        const q = new Prop(this, brooch(), p.clone().setY(1), {
          off: true,
          tick: (z, dt) => {
            z.mesh.rotation.y += dt * 2;
            z.mesh.position.y = Math.sin(z.t * 2.4) * 0.12;
          },
        });
        q.id = id;
        gold.push(q);
        guide.point(id, p, { kind: 'toma', r: 1.3, h: 2.4, label: 'Oro' });
      }
    };
    const mine = brooch();
    mine.scale.setScalar(0.8);
    mine.visible = false;
    this.scene.add(mine);
    this.extra.push(mine);
    lay();
    const N = 6;

    for (let i = 0; i < N && good < 3; i++) {
      // tiempo para recoger mientras él gira a tu alrededor
      const wait = (novice ? 3.4 : 2.7) - i * 0.12;
      let t = 0;
      this.cu.play([[0.4, P.cabalga]], { hold: true });

      const walk = () => {
        if (!held) {
          const q = gold.find((z) => flat(z.pos, player.pos) < 1.5);

          if (q) {
            held = true;
            guide.unpoint(q.id);
            gold.splice(gold.indexOf(q), 1);
            q.quit();
            this.sfx('barrier_gain', player.pos);
          }
        }

        mine.visible = held;
        mine.position.set(player.pos.x, 2.5 + Math.sin(this.t * 3) * 0.08, player.pos.z);
        mine.rotation.y = this.t * 3;
        this.ask(
          held ? 'Tienes oro: quédate en su camino' : order,
          `Cargas rotas: ${good} de 3`,
          held ? 'bien' : '',
        );
      };

      while (t < wait) {
        t += this.dt;
        const a = Math.atan2(this.pos.x, this.pos.z) + 1.0 * this.dt;
        this.pos.set(Math.sin(a) * 9.6, 0, Math.cos(a) * 9.6);
        this.ry = a + Math.PI / 2;
        walk();
        this.guards({ zones: gold.map((q) => ({ x: q.pos.x, z: q.pos.z, r: 1.6 })) });
        yield;
      }

      const d = this.dirTo(player.pos);
      this.ry = Math.atan2(d.x, d.z);
      const W = 0.85;
      const len = 21;
      this.tele('line', this.pos, { dir: d, len, w: 3, dur: W });
      this.sfx('thunder', this.pos, { pitch: 0.8 });
      t = 0;

      while (t < W) {
        t += this.dt;
        walk();
        yield;
      }

      const o = this.pos.clone();
      const go = this.keep(o.clone().addScaledVector(d, len));
      const M = flat(o, go) / 20;
      let broke = false;
      let hit = false;
      t = 0;

      while (t < M) {
        t += this.dt;
        this.pos.lerpVectors(o, go, Math.min(1, t / M));
        walk();

        if (!hit && flat(this.pos, player.pos) < 2.2) {
          hit = true;

          if (held) {
            broke = true;
            held = false;
            break;
          }

          if (player.iframes <= 0) {
            this.smite(novice ? 0.16 : 0.3);
            player.push.addScaledVector(d, 10);
          }
        }

        yield;
      }

      mine.visible = held;

      if (broke) {
        good++;
        this.sfx('parry', this.pos);
        this.sfx('guard_break', this.pos);
        this.ctx.slowmo(0.4);
        this.ctx.fx.nova(player.pos.clone().setY(0.05), { element: 'luz', r: 5, dur: 0.5 });
        this.ctx.fx.burst('sparks', player.pos.clone().setY(1.4), null, 2);
        this.cu.play(
          [
            [0.12, P.golpe, 'out'],
            [0.7, P.golpe],
            [1, P.toma],
          ],
          { hold: true },
        );
        yield* this.moveTo(this.keep(this.pos.clone().addScaledVector(d, -5)), 0.45, 1);
        lay();
        yield 0.35;
      }
    }

    gold.forEach((q) => {
      guide.unpoint(q.id);
      q.quit();
    });
    mine.removeFromParent();
    this.ward = false;

    if (good >= 3) {
      this.win('El oro le quema: ¡golpéalo!');
      yield* this.open(7);
    } else {
      this.fail(0.6, `Rompiste ${good} de 3 cargas con el oro en la mano`);
      this.cu.stop(0.4);
      yield 0.8;
    }

    this.fast = 0.82;
  }

  // ---------------- entrada y vida
  entrance() {
    this.enter(
      [
        [0.01, P.toma],
        [0.9, GUARDS[0]],
        [1.7, P.alza, 'out'],
        [2.8, P.alza],
        [3.4, GUARDS[0]],
      ],
      3.4,
      () => {
        this.sfx('thunder', this.pos, { pitch: 0.6 });
        this.ctx.fx.burst('ash', this.pos.clone().setY(0.5), null, 3);
      },
    );

    if (this.state === 'spawn' && !this.told && this.stateT > 1.8) {
      this.told = true;
      this.voice();
    }
  }
  live(dt) {
    // lumbre fría en el cuello
    if ((this.flame -= dt) < 0 && !this.dead && this.air > -1) {
      this.flame = 0.09;
      const p = this.cu.at('neck', V());
      p.y += 0.35;
      this.ctx.fx.burst('embers', p, V(0, 1, 0), 0.35);
    }
  }
  clean() {
    this.cone.removeFromParent();
    this.take();
    super.clean();
  }
}

export const create = (s, t, o) => new Dullahan(s, t, o);
