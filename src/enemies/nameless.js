// EL SIN NOMBRE: vendió su nombre letra a letra y una anomalía ocupó el hueco. Cada partida recuerda UN oficio, el del guerrero o el de la pícara, y no lo cambia: esquiva, para, finta, bebe y aprende como un jugador.
// Misma interfaz que Enemy (enemy.js), pero por dentro usa los peleadores de los héroes, vestidos de roca, hierro y vacío.
import { atEdge } from '../core/area.js';
import { CFG } from '../core/config.js';
import { NPC, toughness } from '../core/config.js';
import * as THREE from 'three';
import { HEROES } from '../characters/heroes/index.js';
import { createFighter } from '../characters/fighter.js';
import { loadChampion } from '../characters/champion-assets.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block } from '../world/room-geometry.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const rnd = (a, b) => a + Math.random() * (b - a);
const PI = Math.PI;

const wrap = (a) => {
  a = (a + PI) % (2 * PI);
  return a < 0 ? a + PI : a - PI;
};

const UP = V(0, 1, 0);
const pool = {};
const t1 = V();
const t2 = V();
/** cadencias propias: el primer golpe siempre sale más lento para que se pueda leer */
const K = {
  picaro: {
    speed: 6.6,
    ring: 2.6,
    reach: 2.2,
    chain: [
      [0.74, 20],
      [1.25, 18],
      [1.1, 30],
    ],
    arc: 2.3,
    heavy: { dmg: 58, range: 2.9, arc: 1.9, v: 11 },
    skills: ['sombra', 'bombas', 'dagas', 'sima'],
  },
  guerrero: {
    speed: 5.2,
    ring: 3.1,
    reach: 2.8,
    chain: [
      [0.62, 30],
      [0.9, 30],
      [0.85, 46],
    ],
    arc: 2.5,
    heavy: { dmg: 78, range: 3.5, arc: 3, v: 8 },
    skills: ['carga', 'sismo', 'tajo', 'sima'],
  },
};
const REACT = [0.23, 0.17, 0.13]; // reflejos por fase (s)

/** oficio que recuerda en esta partida (lo fija run.js); null = al azar */
export const RECUERDO = { cls: null };

const VIO = 0x9a5cff;
let made = false;

/** cuerpo de anomalía: máscara de piedra partida, cuernos de basalto, vórtice en el pecho, placas, cadenas y esquirlas que flotan */
function vestir(f, id) {
  const B = f.rig.B;
  const roca = new THREE.MeshStandardMaterial({
    color: 0x2b2733,
    roughness: 0.93,
    metalness: 0.05,
    flatShading: true,
  });
  const hierro = new THREE.MeshStandardMaterial({
    color: 0x3d342e,
    roughness: 0.6,
    metalness: 0.75,
  });
  const luz = new THREE.MeshBasicMaterial({
    color: new THREE.Color(VIO).multiplyScalar(1.9),
  });
  const halo = new THREE.MeshBasicMaterial({
    color: new THREE.Color(VIO).multiplyScalar(0.9),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: 2,
  });
  const nada = new THREE.MeshBasicMaterial({ color: 0x000000 });

  const T = (g, x, y, z, a = 0, b = 0, c = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        V(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b, c)),
        V(1, 1, 1),
      ),
    );

    for (const k of Object.keys(g.attributes)) {
      if (!/position|normal/.test(k)) {
        g.deleteAttribute(k);
      }
    }

    g.computeVertexNormals();
    return g;
  };

  const bl = (w, h, d, amp = 0.02) => block(w, h, d, { b: Math.min(w, h, d) * 0.22, amp });

  const pon = (h, L, m) => {
    const o = new THREE.Mesh(mergeGeometries(L), m);
    o.castShadow = m !== halo && m !== luz;
    o.frustumCulled = false;
    B[h].add(o);
    return o;
  };

  const cuerno = (e) => {
    const L = [];
    let x = e * 0.1;
    let y = 0.17;
    let z = 0.02;

    for (let i = 0; i < 5; i++) {
      L.push(
        T(
          new THREE.CylinderGeometry(0.034 - i * 0.006, 0.042 - i * 0.006, 0.1, 5),
          x,
          y,
          z,
          -0.35 + i * 0.1,
          0,
          -e * (1.0 - i * 0.25),
        ),
      );
      x += e * (0.075 - i * 0.013);
      y += 0.035 + i * 0.016;
      z -= 0.03;
    }

    return L;
  };

  // la máscara quiere decir su nombre: hallr, piedra; grímr, máscara
  pon(
    'head',
    [
      T(bl(0.105, 0.3, 0.07), -0.056, 0.08, 0.135, 0, -0.22, 0.03),
      T(bl(0.105, 0.28, 0.07), 0.058, 0.085, 0.135, 0, 0.22, -0.04),
      T(bl(0.24, 0.07, 0.09), 0, 0.215, 0.1, -0.25),
      T(bl(0.12, 0.08, 0.08), 0.01, -0.085, 0.12, 0.2),
      ...cuerno(1),
      ...cuerno(-1),
    ],
    roca,
  );
  pon(
    'head',
    [
      T(new THREE.BoxGeometry(0.012, 0.27, 0.012), 0.002, 0.08, 0.172),
      T(new THREE.BoxGeometry(0.045, 0.012, 0.012), -0.056, 0.105, 0.178, 0, -0.2, 0.18),
      T(new THREE.BoxGeometry(0.045, 0.012, 0.012), 0.058, 0.105, 0.178, 0, 0.2, -0.18),
    ],
    luz,
  );
  const cen = V(0, 0.06, 0.165);
  const boca = pon('chest', [T(new THREE.SphereGeometry(0.088, 14, 10), 0, 0, 0)], nada);
  const aro = pon(
    'chest',
    [
      T(new THREE.TorusGeometry(0.112, 0.014, 6, 30), 0, 0, 0),
      T(new THREE.TorusGeometry(0.15, 0.006, 5, 34, 4.4), 0, 0, 0),
    ],
    luz,
  );
  const vel = pon('chest', [T(new THREE.RingGeometry(0.09, 0.26, 34), 0, 0, 0)], halo);

  for (const o of [boca, aro, vel]) {
    o.position.copy(cen);
  }

  pon(
    'chest',
    [
      T(bl(0.17, 0.24, 0.12, 0.03), -0.17, 0.12, 0.1, 0.1, -0.4, 0.2),
      T(bl(0.16, 0.21, 0.12, 0.03), 0.18, 0.1, 0.1, 0.1, 0.4, -0.25),
      T(bl(0.22, 0.15, 0.11, 0.03), 0.02, -0.12, 0.13, -0.1),
      T(bl(0.34, 0.3, 0.13, 0.04), 0, 0.1, -0.17, 0.12),
    ],
    roca,
  );

  for (const [h, e] of [
    ['uaR', 1],
    ['uaL', -1],
  ]) {
    if (B[h]) {
      pon(
        h,
        [
          T(bl(0.19, 0.15, 0.19, 0.03), 0, 0.02, 0, 0, 0.3 * e, 0.2 * e),
          T(bl(0.1, 0.16, 0.11, 0.02), 0, 0.11, -0.03, -0.3, 0, 0.35 * e),
        ],
        roca,
      );
    }
  }

  for (const h of ['laR', 'laL']) {
    if (B[h]) {
      pon(h, [T(new THREE.TorusGeometry(0.066, 0.02, 6, 12), 0, -0.17, 0, 1.57)], hierro);
      pon(
        h,
        Array.from({ length: 5 }, (_, i) =>
          T(
            new THREE.TorusGeometry(0.024, 0.0075, 5, 8),
            0.06 + i * 0.006,
            -0.19 - i * 0.036,
            0,
            0,
            i % 2 ? 1.57 : 0,
          ),
        ),
        hierro,
      );
    }
  }

  pon(
    'hips',
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * PI * 2;
      return T(
        new THREE.TorusGeometry(0.034, 0.01, 5, 8),
        Math.sin(a) * 0.185,
        0.03 + 0.02 * Math.cos(a * 2),
        Math.cos(a) * 0.15,
        i % 2 ? 1.2 : 0.2,
        a,
        0,
      );
    }),
    hierro,
  );
  const esq = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.1, 0), roca, 11);
  const M = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = V();
  const k = V();
  esq.frustumCulled = false;
  esq.castShadow = true;
  f.root.add(esq);
  f.anomalia = {
    t: 0,
    abre: 0,
    up(dt, furia = 0) {
      const t = (this.t += dt);
      aro.rotation.z -= dt * (1.4 + furia * 2.4);
      vel.rotation.z += dt * (0.6 + furia);
      const s = 1 + 0.07 * Math.sin(t * 3.4) + this.abre * 0.9;

      for (const o of [boca, aro, vel]) {
        o.scale.setScalar(s);
      }

      this.abre = Math.max(0, this.abre - dt * 1.1);

      for (let i = 0; i < 11; i++) {
        const a = i * 2.4 + t * (0.35 + (i % 3) * 0.16) * (i % 2 ? 1 : -1);
        const r0 = 0.55 + (i % 4) * 0.11 + furia * 0.12;
        p.set(
          Math.cos(a) * r0,
          0.55 + (i / 11) * 1.35 + 0.07 * Math.sin(t * 1.6 + i),
          Math.sin(a) * r0,
        );
        esq.setMatrixAt(
          i,
          M.compose(
            p,
            q.setFromEuler(e.set(t * 0.5 + i, i * 1.3, t * 0.4)),
            k.setScalar(0.35 + ((i * 37) % 10) * 0.075),
          ),
        );
      }

      esq.instanceMatrix.needsUpdate = true;
    },
  };
  f.anomalia.up(0.01);
}

export async function loadLegend(scene) {
  if (made) {
    return;
  }

  made = true;

  for (const id of Object.keys(K)) {
    const def = HEROES[id];
    const f = createFighter(
      scene,
      {
        ...def,
        id: def.id,
        scale: (def.scale || 1) * 1.17,
        emissive: VIO,
      },
      await loadChampion(id),
    );

    for (const m of f.mats) {
      m.color.setRGB(0.17, 0.155, 0.2);
      m.userData.u.uRimC.value.set(0x8f5cff);
      m.userData.u.uRim.value = 2.1;
    }

    f.alert = true;
    vestir(f, id);
    f.setVisible(false);
    pool[id] = f;
  }
}

export class Legend {
  constructor(scene, type, { x = 0, z = 0, element = 'sombra' } = {}) {
    Object.assign(this, {
      scene,
      type: 'legendario',
      label: 'El Sin Nombre',
      tier: 5,
      element,
      kit: { ai: 'melee' },
      hp: 6200 * NPC.god * toughness()[0],
      maxHp: 6200 * NPC.god * toughness()[0],
      radius: 0.5,
      height: 2.25,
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
      poiseMax: 300,
      poiseT: 0,
      phase: 0,
      mark: null,
      status: { burn: 0, freeze: 0, root: 0, slow: 0, blind: 0, curse: 0 },
      state: 'spawn',
      stateT: 0,
      c: { mass: 1.4, scale: 1 },
      swinging: false,
      launched: false,
      ragdolling: false,
      sta: 100,
      dashCd: 0,
      ifr: 0,
      brkT: 0,
      parryT: 0,
      blockT: 0,
      think: 0,
      side: 1,
      sideT: 0,
      cds: {},
      swapCd: 9,
      potion: 1,
      lastAct: null,
      seen: 0,
      mem: { light: 0, heavy: 0, skill: 0, parry: 0, dash: 0 },
      talk: 0,
      combo: 0,
      ry: 0,
      tl: [],
      tasks: [],
      ccT: 0,
      atkGap: 0,
    });
    this.pos = V(x, 0, z);
    this.vel = V();
    this.mv = V();
    this.push = V();
    this.dir = V(0, 0, 1);
    this.root = new THREE.Group();
    this.root.position.copy(this.pos);
    scene.add(this.root);
    this.use(
      RECUERDO.cls && K[RECUERDO.cls] ? RECUERDO.cls : Math.random() < 0.5 ? 'guerrero' : 'picaro',
      true,
    );
    this.f.play('intro');
    this.stateD = 1.6;
  }
  get C() {
    return K[this.cls];
  }
  use(id, first) {
    const o = this.f;

    if (o) {
      o.stop(0);
      o.setVisible(false);
    }

    this.cls = id;
    const f = (this.f = pool[id]);
    f.reset();
    f.setVisible(true);
    f.setAlpha(1);
    f.setDissolve(0);
    f.root.position.copy(this.pos);
    f.root.rotation.y = this.ry;

    if (!first) {
      f.play('swap');
      this.ctx?.fx?.swap?.(t1.copy(this.pos).setY(0.05), VIO);
      this.sfx('swap');
    }
  }
  sfx(n, p) {
    this.ctx?.sfx?.(n, p || this.pos);
  }
  set(s, d = 0) {
    this.state = s;
    this.stateT = 0;
    this.stateD = d;
  }
  at(t, fn) {
    this.tl.push({ t, fn });
  }
  after(s, fn) {
    let t = 0;
    this.tasks.push((dt) => ((t += dt) >= s ? (fn(), false) : true));
  }
  setMark(el) {
    this.mark = el || null;
  }
  alert() {}
  tele(shape, pos, o) {
    const h = this.ctx?.fx?.telegraph?.(shape, pos, {
      dir: this.dir,
      element: this.element,
      ...o,
    });
    this.sfx(o.unblockable ? 'telegraph' : 'telegraph_parry');
    return h;
  }
  area(o) {
    return (
      this.ctx?.areaHit?.({
        e: this,
        element: this.element,
        dir: this.dir,
        ...o,
        pos: o.pos || this.pos,
      }) ?? 'miss'
    );
  }
  applyStatus(n, s) {
    if (!(n in this.status) || this.dead) {
      return;
    }

    if (!(s > 0)) {
      this.status[n] = 0;
      return;
    }

    if (/freeze|root/.test(n)) {
      if (this.ccT > 0) {
        return;
      }

      this.ccT = 6;
      s = Math.min(s * 0.4, 0.8);
    }

    this.status[n] = Math.max(this.status[n], n === 'slow' ? s * 0.6 : s);
  }
  stun(s) {
    if (this.dead || this.ccT > 0 || this.state === 'spawn') {
      return;
    }

    this.ccT = 5;
    this.cancel();
    this.set('stun', Math.min(s, 0.9));
    this.f.play('hurt', { speed: 0.5 });
  }
  parried() {
    if (this.dead) {
      return;
    }

    this.mem.parry += 2;
    this.poise += 80;
    this.cancel();
    this.exposed = 1.4;

    if (this.poise >= this.poiseMax && !(this.brkT > 0)) {
      return this.break();
    }

    this.set('stun', 1.25);
    this.f.play('hurt', { speed: 0.32 });
  }
  break() {
    this.poise = 0;

    if (this.brkT > 0) {
      return;
    }

    this.brkT = 11;
    this.cancel();
    this.exposed = 2.4;
    this.set('stun', 2.4);
    this.f.play('hurt', { speed: 0.16 });
    this.sfx('guard_break');
    this.ctx?.fx?.burst?.('parry', t1.copy(this.pos).setY(1.3), UP, 1.6);
  }
  cancel() {
    this.tl.length = 0;
    this.act = null;
    this.attacking = false;
    this.casting = null;
    this.swinging = false;
    this.charge = null;
    this.f.setSwordGlow(0);
    this.drink = false;

    if (this.H) {
      for (const h of this.H) {
        h?.end?.();
      }

      this.H = null;
    }
  }
  hit(h = {}) {
    if (this.dead || this.state === 'spawn') {
      return { killed: false };
    }

    const dot = h.stagger === 0 && !h.knock;
    const D = t1
      .copy(h.dir || this.dir)
      .setY(0)
      .normalize();
    const melee = h.kind === 'sword' || h.kind === undefined;

    if (!dot) {
      if (this.ifr > 0) {
        return { dodged: true };
      }

      const front = D.dot(this.dir) < -0.1;

      if (this.parryT > 0 && front && melee) {
        this.parryT = 0;
        this.set('move');
        this.think = 0;
        this.sta = Math.min(100, this.sta + 25);
        this.f.play('parry');
        this.ctx?.fx?.burst?.(
          'parry',
          t2.copy(this.pos).addScaledVector(this.dir, 0.7).setY(1.3),
          this.dir,
          1.2,
        );
        this.sfx('parry');
        this.riposte = 0.22;
        return { parried: true };
      }

      if (this.blockT > 0 && front && !h.heavy) {
        this.sta -= 9;
        this.push.addScaledVector(D, 2);

        if (this.sta <= 0) {
          this.sta = 0;
          this.break();
        }

        return { blocked: true };
      }
    }

    this.hp = Math.max(0, this.hp - (h.dmg || 0));
    this.f.flash(0xffffff, dot ? 0.15 : 0.5);

    if (this.drink && !dot) {
      this.cancel();
      this.set('stun', 0.6);
      this.f.play('hurt');
      this.sfx('shatter');
      this.potion = 0;
      this.ctx?.say?.('Poción interrumpida');
    }

    if (this.hp <= 0) {
      this.kill(D, h);
      return { killed: true };
    }

    const ph = this.hp / this.maxHp <= 0.33 ? 2 : this.hp / this.maxHp <= 0.66 ? 1 : 0;

    if (ph > this.phase) {
      this.phase = ph;
      this.enrage = true;
      this.brkT = Math.max(this.brkT || 0, 4);
      this.poise = 0;

      if (this.state === 'stun') {
        this.set('move');
        this.think = 0;
      }

      this.ifr = Math.max(this.ifr, 1.1);
    }

    if (!dot) {
      this.poise += (h.dmg || 0) * (h.heavy ? 1.4 : 0.9);
      this.poiseT = 2.5;
      this.push.addScaledVector(D, Math.min(5, (h.knock || 0) * 0.7));

      if (this.poise >= this.poiseMax) {
        this.break();
      } else if (h.heavy && !this.act && this.state === 'move') {
        this.set('stun', 0.32);
        this.f.play('hurt');
      }
    }

    return { killed: false };
  }
  kill(D, h) {
    this.dead = true;
    this.cancel();
    this.set('dead');
    this.f.ragdoll(V(D.x * 5, 2.4, D.z * 5));
    this.sfx('enemy_die');
    this.ctx?.fx?.burst?.('bloodBig', t2.copy(this.pos).setY(1.2), D, 1.4);
  }
  dispose() {
    if (this.disposed) {
      return;
    }

    this.disposed = this.removed = true;
    this.f.reset();
    this.f.setVisible(false);
    this.root.removeFromParent();
  }
  // ---- movimientos de jugador
  dash(d, dist = 1) {
    if (this.dashCd > 0 || this.sta < 20 || this.status.root > 0) {
      return false;
    }

    this.cancel();
    this.sta -= 20;
    this.dashCd = [1.1, 0.85, 0.65][this.phase];
    this.ifr = 0.27;
    this.dv = d
      .clone()
      .setY(0)
      .normalize()
      .multiplyScalar(19 * dist);
    this.set('dash', 0.2);
    this.ry = Math.atan2(d.x, d.z);
    this.f.play('dash', { fade: 0.03 });
    this.sfx('dash');
    this.ctx?.fx?.burst?.('dust', t2.copy(this.pos).setY(0.1), d, 1);
    return true;
  }
  swing(i) {
    const c = this.C;
    const n = 'light' + (i + 1);
    const [sp0, dmg] = c.chain[i];
    const sp = sp0 * (1 + 0.08 * this.phase);
    const cl = this.f.anim.clips[n];
    const ev = cl.events.filter((q) => q.name === 'hit').map((q) => q.t / sp);
    const end = (cl.events.find((q) => q.name === 'end')?.t ?? cl.dur * 0.8) / sp;
    this.set('attack', end + 0.02);
    this.act = n;
    this.attacking = true;
    this.f.play(n, { speed: sp });

    if (!i) {
      this.sfx('telegraph_parry');
    }

    this.at(Math.max(0, ev[0] - 0.1), () => {
      this.lun = this.dir.clone().multiplyScalar(this.dist > 1.6 ? 9 : 3);
      this.lunT = 0.1;
      this.swinging = true;
    });

    for (const t of ev) {
      this.at(t, () => {
        this.sfx('enemy_swing');
        this.ctx?.meleeHit?.({
          pos: this.pos.clone(),
          dir: this.dir.clone(),
          range: c.reach + 0.3,
          arc: c.arc,
          dmg,
          heavy: i === 2,
          e: this,
        });
      });
    }

    this.combo = i + 1;
  }
  heavy(feint) {
    const c = this.C.heavy;
    const T = this.phase > 1 ? 0.55 : 0.72;
    this.set('attack', 1.5);
    this.act = 'heavy';
    this.attacking = true;
    this.sta -= 16;
    this.f.play('heavy_charge');
    this.f.setSwordGlow(1);
    this.sfx('charge');
    this.charge = true;

    if (feint) {
      this.at(T * 0.7, () => {
        this.f.setSwordGlow(0);
        this.charge = null;
        this.attacking = false;
        this.act = null;
        this.f.stop(0.1);
        this.set('move');
        this.think = 0.02;
        this.atkGap = 0;
        const s = V(this.dir.z * this.side, 0, -this.dir.x * this.side);
        this.dash(s, 0.75);
      });
      return;
    }

    this.H = [
      this.tele('cone', this.pos, {
        r: c.range + 0.6,
        arc: c.arc,
        dur: T + 0.1,
        dir: this.dir,
      }),
    ];
    this.at(T, () => {
      this.charge = null;
      this.f.play('heavy', { speed: 1 });
      this.lun = this.dir.clone().multiplyScalar(c.v);
      this.lunT = 0.13;
    });
    const ht = this.f.anim.clips.heavy.events.find((q) => q.name === 'hit').t;
    this.at(T + ht, () => {
      this.swinging = true;
      this.f.setSwordGlow(0);
      this.sfx('swing_heavy');
      this.ctx?.meleeHit?.({
        pos: this.pos.clone(),
        dir: this.dir.clone(),
        range: c.range,
        arc: c.arc,
        dmg: c.dmg,
        heavy: true,
        e: this,
      });
      this.ctx?.shake?.(0.25);
    });
    this.stateD = T + ht + 0.42;
  }
  shot(kind, a, sp, dmg, heavy) {
    const d = V(Math.sin(a), 0, Math.cos(a));
    this.ctx?.spawnProjectile?.({
      kind,
      from: V(this.pos.x + d.x * 0.8, 1.2, this.pos.z + d.z * 0.8),
      dir: d,
      speed: sp,
      dmg,
      owner: this,
      heavy,
      element: this.element,
    });
  }
  fall(p, r, delay, dmg) {
    const fx = this.ctx?.fx;
    p = p.clone().setY(0);
    fx?.telegraph?.('circle', p, {
      r,
      dur: delay,
      unblockable: true,
      element: 'sombra',
    });
    fx?.meteor?.(p, { delay, scale: r / 3.4 });
    this.after(delay, () => {
      this.area({
        shape: 'circle',
        pos: p,
        r,
        dmg,
        heavy: true,
        unblockable: true,
      });
      fx?.nova?.(p, { element: 'sombra', r, dur: 0.35 });
      this.sfx('explosion', p);
      this.ctx?.shake?.(0.35);
    });
  }
  skill(n) {
    const P = this.look;
    const C = this.ctx;
    const fx = C.fx;

    const end = (d) => {
      this.stateD = d;
    };

    const cast = (clip, sp = 1) => {
      this.f.play(this.f.anim.clips[clip] ? clip : 'heavy', { speed: sp });
      this.f.setSwordGlow(1);
    };

    this.set('attack', 1);
    this.act = 'sk_' + n;
    this.attacking = true;
    this.casting = n;
    this.sta -= 14;
    this.cds[n] = rnd(7, 11) - this.phase * 1.4;
    const p0 = this.pos.clone();
    const aim = (l = 0) => V(P.x + (C.player.vel?.x || 0) * l, 0, P.z + (C.player.vel?.z || 0) * l);
    const angTo = (q) => Math.atan2(q.x - this.pos.x, q.z - this.pos.z);

    if (n === 'sombra') {
      cast('sk_sombra');
      this.f.setAlpha(0.3);
      this.sfx('teleport_dark');
      this.ifr = 0.6;
      aim(0.1);
      this.at(0.42, () => {
        const q = C.player;
        const a = (q.ry ?? 0) + PI;
        this.pos.set(P.x + Math.sin(a) * 1.7, 0, P.z + Math.cos(a) * 1.7);
        this.ry = angTo(P);
        this.f.setAlpha(1);
        fx?.burst?.('ash', t2.copy(this.pos).setY(1), UP, 1.3);
        this.H = [
          this.tele('cone', this.pos, {
            r: 3,
            arc: 2,
            dur: 0.36,
            dir: V(Math.sin(this.ry), 0, Math.cos(this.ry)),
          }),
        ];
        this.f.play('light3', { speed: 0.75 });
      });
      this.at(0.8, () => {
        this.swinging = true;
        this.sfx('enemy_swing');
        C.meleeHit({
          pos: this.pos.clone(),
          dir: this.dir.clone(),
          range: 3,
          arc: 2.2,
          dmg: 52,
          heavy: true,
          e: this,
        });
      });
      end(1.25);
    } else if (n === 'bombas') {
      cast('sk_fuego');
      this.at(0.32, () => {
        for (let i = 0; i < 3 + this.phase; i++) {
          const c = aim(i * 0.28);
          this.after(i * 0.14, () =>
            this.fall(c.add(V(rnd(-1.4, 1.4), 0, rnd(-1.4, 1.4))), 1.9, 0.75, 40),
          );
        }
      });
      end(0.7);
    } else if (n === 'dagas') {
      cast('sk_hielo');
      this.at(0.28, () => {
        const a = angTo(aim(0.2));

        for (let i = 0; i < 7; i++) {
          this.shot('frostDagger', a + (i - 3) * 0.15, 17, 20);
        }

        this.sfx('dagger');
      });
      end(0.6);
    } else if (n === 'carga') {
      cast('block');
      this.f.setShieldGlow(1);
      this.H = [
        this.tele('line', this.pos, {
          dir: this.dir,
          len: 11,
          w: 2,
          dur: 0.6,
          unblockable: true,
        }),
      ];
      this.track = 0.5;
      this.at(0.6, () => {
        this.f.play('sk_sombra');
        this.lun = this.dir.clone().multiplyScalar(17);
        this.lunT = 0.62;
        this.sfx('shieldrush');
        let ok = false;
        let t = 0;
        this.tasks.push((dt) => {
          t += dt;

          if (
            !ok &&
            this.act === 'sk_carga' &&
            this.area({
              shape: 'circle',
              r: 1.3,
              dmg: 54,
              heavy: true,
              unblockable: true,
            }) !== 'miss'
          ) {
            ok = true;
          }

          return t < 0.62 && this.act === 'sk_carga';
        });
      });
      this.at(1.25, () => {
        this.f.setShieldGlow(0);
        this.f.play('chargeHit');
      });
      end(1.65);
    } else if (n === 'sismo') {
      cast('sk_tierra', 0.8);
      const c = this.pos.clone();
      this.H = [this.tele('circle', c, { r: 5, dur: 0.55, unblockable: true })];
      const ht =
        (this.f.anim.clips.sk_tierra?.events?.find((q) => q.name === 'hit')?.t || 0.4) / 0.8;
      this.at(Math.max(0.55, ht), () => {
        this.area({
          shape: 'circle',
          pos: c,
          r: 5,
          dmg: 52,
          heavy: true,
          unblockable: true,
        });
        fx?.nova?.(c, { element: 'tierra', r: 5, dur: 0.4 });
        fx?.burst?.('stone', c, UP, 2);
        this.sfx('slam_huge');
        C.shake?.(0.7);
      });
      end(1.2);
    } else if (n === 'tajo') {
      cast('sk_fuego');
      const ang = angTo(aim(0.25));
      this.ry = ang;
      this.H = [-0.38, 0, 0.38].map((o) =>
        this.tele('line', this.pos, {
          dir: V(Math.sin(ang + o), 0, Math.cos(ang + o)),
          len: 12,
          w: 1.4,
          dur: 0.62,
          unblockable: true,
        }),
      );
      this.track = 0;
      this.at(0.62, () => {
        for (const o of [-0.38, 0, 0.38]) {
          const q = V(Math.sin(ang + o), 0, Math.cos(ang + o));
          this.area({
            shape: 'line',
            pos: p0,
            dir: q,
            len: 12,
            w: 1.4,
            dmg: 48,
            heavy: true,
            unblockable: true,
          });
          fx?.groundSlash?.(p0, q, 12, VIO);
        }

        C.shake?.(0.5);
        this.sfx('explosion', p0);
      });
      end(1.05);
    }
    // la sima: su pecho se abre, tira de ti y se cierra. Lo que toca deja de haber estado
    else if (n === 'sima') {
      cast('heavy_charge');
      const c = this.pos.clone();
      const T = 1.25 - this.phase * 0.1;
      this.f.anomalia.abre = 1.6;
      this.sfx('blackhole');
      this.H = [this.tele('circle', c, { r: 4.6, dur: T, unblockable: true })];
      this.cds.sima = rnd(13, 17);
      let t = 0;
      this.tasks.push((dt) => {
        t += dt;

        if (this.act !== 'sk_sima') {
          return false;
        }

        const q = C.player;
        const x = c.x - q.pos.x;
        const z = c.z - q.pos.z;
        const l = Math.hypot(x, z) || 1;

        if (l > 0.8 && l < 13 && q.push) {
          const k = 21 * dt * (l < 5 ? 1 : 0.75);
          q.push.x += (x / l) * k;
          q.push.z += (z / l) * k;
        }

        return t < T;
      });
      this.at(T, () => {
        this.f.play('heavy', { speed: 1.2 });
        this.area({
          shape: 'circle',
          pos: c,
          r: 4.6,
          dmg: 58,
          heavy: true,
          unblockable: true,
        });
        fx?.nova?.(c, { element: 'sombra', r: 4.6, dur: 0.4 });
        fx?.burst?.('stone', c, UP, 1.6);
        this.sfx('explosion', c);
        C.shake?.(0.6);
      });
      end(T + 0.75);
    }
  }
  /** ¿hay un ataque del jugador a punto de alcanzarme? */
  threat() {
    const p = this.ctx.player;
    const C = this.ctx;

    if (!p.alive) {
      return null;
    }

    const a = p.act;

    if (a && a !== this.lastAct) {
      this.lastAct = a;
      this.seen = 0;
      const n = a.name || '';

      if (/^light|bash/.test(n)) {
        this.mem.light++;
      } else if (/heavy/.test(n)) {
        this.mem.heavy++;
      } else if (a.skill) {
        this.mem.skill++;
      } else if (n === 'dash') {
        this.mem.dash++;
      }
    }

    this.seen += this.dt;

    if (a && this.seen > this.react) {
      const n = a.name || '';
      const left = a.ht - a.t;
      const toward =
        Math.abs(wrap(Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z) - p.ry)) < 1.1;

      if (
        toward &&
        /^(light|bash|heavy$|sk_)/.test(n) &&
        left > -0.02 &&
        left < 0.28 &&
        this.dist < (/sk_|heavy/.test(n) ? 6.5 : 3.6)
      ) {
        return { kind: /heavy|sk_/.test(n) ? 'gordo' : 'ligero', a };
      }
    }

    for (const s of C.shots || []) {
      if (s.owner === 'hero' && !s.dead && !s.ghost) {
        const x = this.pos.x - s.pos.x;
        const z = this.pos.z - s.pos.z;
        const al = x * s.dir.x + z * s.dir.z;

        if (
          al > 0 &&
          al / s.speed < 0.32 &&
          al / s.speed > 0.04 &&
          Math.abs(x * s.dir.z - z * s.dir.x) < (s.w || s.r) + 0.75
        ) {
          return { kind: 'proyectil', a: s, dir: s.dir };
        }
      }
    }

    for (const z of C.zones || []) {
      if (
        !z.foe &&
        (z.dps > 0 || z.pull) &&
        Math.hypot(z.pos.x - this.pos.x, z.pos.z - this.pos.z) < z.r + 0.4
      ) {
        return { kind: 'zona', a: z, zone: z };
      }
    }

    return null;
  }
  update(dt, ctx) {
    if (this.removed) {
      return;
    }

    this.ctx = ctx;
    this.dt = dt;
    const f = this.f;
    const S = this.status;
    this.stateT += dt;

    for (const k in S) {
      if (S[k] > 0) {
        S[k] -= dt;
      }
    }

    for (const k in this.cds) {
      this.cds[k] -= dt;
    }

    for (const k of [
      'dashCd',
      'ifr',
      'parryT',
      'blockT',
      'exposed',
      'brkT',
      'ccT',
      'swapCd',
      'think',
      'atkGap',
      'sideT',
      'lunT',
    ]) {
      this[k] = Math.max(0, (this[k] || 0) - dt);
    }

    if ((this.poiseT -= dt) < 0 && this.state !== 'stun') {
      this.poise = Math.max(0, this.poise - dt * 45);
    }

    for (let i = this.tasks.length; i--;) {
      if (!this.tasks[i](dt)) {
        this.tasks.splice(i, 1);
      }
    }

    if (this.dead) {
      f.update(dt, dt);
      f.anomalia.up(dt);

      if (f.ragdolling) {
        this.pos.x = f.root.position.x;
        this.pos.z = f.root.position.z;
      }

      if (this.stateT > 3) {
        f.setDissolve(Math.min(1, (this.stateT - 3) / 1.4));
      }

      if (this.stateT > 4.5) {
        this.removed = true;
      }

      return;
    }

    const pl = ctx.player;
    const P = (this.look = pl.pos);
    const dx = P.x - this.pos.x;
    const dz = P.z - this.pos.z;
    const d = (this.dist = Math.hypot(dx, dz) || 0.01);
    const want = Math.atan2(dx, dz);
    const ai = ctx.ai !== false && pl.alive !== false;
    this.react = REACT[this.phase];
    const sk = (S.slow > 0 ? 0.65 : 1) * (S.freeze > 0 ? 0 : 1);
    this.mv.set(0, 0, 0);
    let turn = 11;

    if (S.freeze > 0) {
      turn = 0;
    }

    this.sta = Math.min(100, this.sta + dt * (this.blockT > 0 ? 6 : this.act ? 9 : 27));

    if (this.state === 'spawn') {
      if (this.stateT >= this.stateD) {
        this.set('move');
        this.think = 0.3;
      }
    } else if (this.state === 'dash') {
      this.mv.copy(this.dv);
      turn = 0;

      if (this.stateT >= this.stateD) {
        this.set('move');
        f.stop(0.12);
        this.think = rnd(0.02, 0.12);
      }
    } else if (this.state === 'stun') {
      turn = 0;

      if (this.stateT >= this.stateD) {
        f.stop(0.15);
        this.set('move');
        this.think = 0.05;

        if (this.phase > 0 && ai) {
          this.dash(V(-dx, 0, -dz), 0.9);
        }
      }
    } else if (this.state === 'drink') {
      this.mv.set((-dx / d) * 1.4, 0, (-dz / d) * 1.4);

      if (this.stateT >= this.stateD) {
        this.drink = false;
        this.potion = 0;
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.22);
        ctx.fx?.heal?.(this.pos);
        this.sfx('heal');
        f.stop(0.15);
        this.set('move');
      }
    } else if (this.state === 'attack') {
      const T = this.stateT;

      for (const k of this.tl.slice()) {
        if (T >= k.t && this.tl.includes(k)) {
          this.tl.splice(this.tl.indexOf(k), 1);
          k.fn();

          if (this.state !== 'attack') {
            break;
          }
        }
      }

      if (this.H && this.act !== 'sk_tajo') {
        for (const h of this.H) {
          if (h?.pos && this.charge) {
            h.pos.copy(this.pos);
            h.dir?.copy?.(this.dir);
          }
        }
      }

      turn = this.charge ? 5 : T < (this.track ?? 0.12) ? 8 : this.tl.length > 1 ? 3 : 1.2;

      if (this.lunT > 0 && this.lun) {
        this.mv.copy(this.lun);
      } else if (this.charge) {
        this.mv.set((dx / d) * 2.2, 0, (dz / d) * 2.2);
      }

      if (this.state === 'attack' && T >= this.stateD) {
        this.attacking = false;
        this.casting = null;
        this.swinging = false;
        this.f.setSwordGlow(0);
        this.H = null;
        this.track = undefined;
        const cb = this.combo;
        const go =
          ai &&
          /^light/.test(this.act || '') &&
          cb < 3 &&
          d < this.C.reach + 1.1 &&
          this.sta > 12 &&
          Math.random() < 0.86;
        this.act = null;

        if (go) {
          this.swing(cb);
        } else {
          this.combo = 0;
          f.stop(0.14);
          this.set('move');
          this.atkGap = rnd(0.25, 0.7) - this.phase * 0.1;
          this.think = 0;

          if (ai && /^light/.test(f.playing || '') === false && Math.random() < 0.45 && d < 3) {
            this.dash(V(-dx + dz * this.side, 0, -dz - dx * this.side), 0.7);
          }
        }
      }
    }

    if (this.state === 'move' && ai) {
      this.brain(dt, dx / d, dz / d, d, want);
    } else if (this.state === 'move' && f.playing === 'block') {
      f.stop(0.1);
    }

    if (this.blockT <= 0 && this.parryT <= 0 && f.playing === 'block' && this.state === 'move') {
      f.stop(0.12);
    }

    if (this.enrage && this.state !== 'stun' && this.state !== 'spawn') {
      this.enrage = false;
      this.cancel();
      this.ifr = 1;
      const c = this.pos.clone();
      this.set('attack', 1.1);
      this.act = 'fase';
      this.f.play('intro', { speed: 1.4 });
      this.sfx('boss_phase');
      this.H = [this.tele('circle', c, { r: 5, dur: 0.8, unblockable: true })];
      this.at(0.8, () => {
        this.area({
          shape: 'circle',
          pos: c,
          r: 5,
          dmg: 44,
          heavy: true,
          unblockable: true,
        });
        ctx.fx?.phase?.(c, { element: 'sombra' });
        ctx.shake?.(0.8);
      });
      this.f.anomalia.abre = 2;
      ctx.say?.(this.phase > 1 ? 'El hueco se lo está comiendo' : 'Empieza a recordar cómo peleas');
    }

    // integración
    if (turn && this.state !== 'dash') {
      this.ry += clamp(wrap(want - this.ry), -turn * dt, turn * dt);
    }

    this.dir.set(Math.sin(this.ry), 0, Math.cos(this.ry));
    const rt = S.root > 0 ? 0 : 1;
    this.pos
      .addScaledVector(this.mv, dt * sk * rt)
      .addScaledVector(this.vel, dt)
      .addScaledVector(this.push, dt);
    this.vel.multiplyScalar(Math.exp(-dt * 7));
    this.push.multiplyScalar(Math.exp(-dt * 7));
    this.pos.y = 0;
    this.root.position.copy(this.pos);
    const R = f.root;
    R.position.copy(this.pos);
    R.rotation.y += wrap(this.ry - R.rotation.y) * (1 - Math.exp(-dt * 24));
    const s = Math.sin(R.rotation.y);
    const c = Math.cos(R.rotation.y);
    const mx = this.state === 'move' ? this.mv.x * sk * rt : 0;
    const mz = this.state === 'move' ? this.mv.z * sk * rt : 0;
    f.loco.vx = mx * c - mz * s;
    f.loco.vz = mx * s + mz * c;
    f.anomalia.up(dt, this.phase / 2 + (this.act ? 0.5 : 0));
    f.lookAt = ai ? t2.copy(P).setY(1.4) : null;

    if (S.freeze <= 0) {
      f.update(dt * (S.slow > 0 ? 0.75 : 1), dt);
    }
  }
  brain(dt, nx, nz, d, want) {
    const C = this.C;
    const ctx = this.ctx;
    const p = ctx.player;
    const ph = this.phase;
    const T = this.threat();

    if (this.riposte > 0 && (this.riposte -= dt) <= 0) {
      this.swing(2);
      return;
    }

    // 1) defensa: elige según lo que viene, el aguante y lo que ha aprendido de ti
    if (T && T.a !== this.handled) {
      this.handled = T.a;
      const r = Math.random();
      const side = V(nz * this.side, 0, -nx * this.side);
      const skillP = [0.62, 0.76, 0.88][ph];

      if (r < skillP) {
        if (T.kind === 'zona') {
          const z = T.zone;

          if (this.dash(V(this.pos.x - z.pos.x + 0.01, 0, this.pos.z - z.pos.z))) {
            return;
          }

          this.handled = null;
        } else if (T.kind === 'proyectil') {
          const q = V(T.dir.z, 0, -T.dir.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1);

          if (d < 6 && Math.random() < 0.4) {
            q.set(nx, 0, nz).addScaledVector(side, 0.6);
          }

          if (this.dash(q, 0.85)) {
            return;
          }
        } else if (
          T.kind === 'ligero' &&
          Math.random() < 0.3 + ph * 0.1 + Math.min(0.15, this.mem.light * 0.004)
        ) {
          this.parryT = 0.26;
          this.f.play('block', { fade: 0.04 });
          ctx.fx?.ring?.(t1.copy(this.pos).setY(0.06), {
            color: 0xffd27a,
            r0: 1.1,
            r1: 0.5,
            dur: 0.24,
            y: 0.06,
          });
          this.think = 0.3;
          return;
        } else if (T.kind === 'ligero' && this.cls === 'guerrero' && Math.random() < 0.5) {
          this.blockT = 0.55;
          this.f.play('block', { fade: 0.05 });
          this.think = 0.4;
          return;
        } else if (
          this.dash(Math.random() < 0.45 ? side : side.addScaledVector(V(-nx, 0, -nz), 1.1), 0.8)
        ) {
          this.punish = 0.3;
          return;
        }
      }
    }

    // 2) castigo: el jugador ha fallado, está sin aguante o acaba de gastar una habilidad
    const open =
      p.act && (p.act.fired || p.act.t > p.act.ht + 0.03) && !/dash|parry/.test(p.act.name || '');
    const tired = p.sta < 16;
    const spd = C.speed * (1 + 0.06 * ph);
    this.punish = Math.max(0, (this.punish || 0) - dt);

    if ((open || tired || this.punish > 0) && this.sta > 25 && d < 6.5) {
      if (d < C.reach + 0.6) {
        this.swing(open && Math.random() < 0.4 ? 2 : 0);
        this.punish = 0;
        return;
      }

      if (d > 3.2 && Math.random() < 0.1) {
        if (this.dash(V(nx, 0, nz), 0.8)) {
          this.punish = 0.4;
          return;
        }
      }

      this.mv.set(nx * spd, 0, nz * spd);
      return;
    }

    // 3) recursos: beber si hay espacio
    if (this.potion && this.hp < this.maxHp * 0.38 && d > 6 && !T) {
      this.drink = true;
      this.set('drink', 1.7);
      this.f.play('sk_hielo', { speed: 0.5 });
      ctx.say?.('¡Está bebiendo una poción! Golpéalo');
      ctx.fx?.ring?.(t1.copy(this.pos).setY(0.05), {
        color: 0x7ee08a,
        r0: 0.4,
        r1: 2,
        dur: 1.6,
        y: 0.05,
      });
      return;
    }

    if (this.think > 0) {
      this.strafe(nx, nz, d, spd * 0.8);
      return;
    }

    // 4) ofensiva
    const ready = C.skills.filter((k) => !(this.cds[k] > 0));
    const tiredMe = this.sta < 24;

    if (this.atkGap <= 0 && !tiredMe) {
      {
        if (ready.length && Math.random() < dt * (d > 4 ? 2.4 : 0.9)) {
          const r = ready
            .filter((k) => k !== 'sismo' || d < 4.5)
            .filter((k) => k !== 'tajo' || d > 3)
            .filter((k) => k !== 'sima' || d < 10);

          if (r.length) {
            return this.skill(r[(Math.random() * r.length) | 0]);
          }
        }

        if (d < C.reach + 0.3) {
          const parrier = this.mem.parry > 1;

          if (Math.random() < (parrier ? 0.42 : 0.24)) {
            return this.heavy(Math.random() < (parrier ? 0.45 : 0.22));
          }

          return this.swing(0);
        }

        if (d < 8) {
          if (
            d > 4.5 &&
            this.sta > 60 &&
            Math.random() < dt * 1.3 &&
            this.dash(V(nx, 0, nz).addScaledVector(V(nz, 0, -nx), rnd(-0.5, 0.5)), 0.85)
          ) {
            return;
          }

          this.mv.set(nx * spd, 0, nz * spd);
          return;
        }
      }
    }

    this.strafe(nx, nz, d, spd * (tiredMe ? 0.95 : 0.72), tiredMe ? 2.5 : 0);
  }
  strafe(nx, nz, d, v, extra = 0) {
    if (this.sideT <= 0) {
      this.sideT = rnd(0.6, 1.7);

      if (Math.random() < 0.55) {
        this.side *= -1;
      }
    }

    if (atEdge(this.pos.x, this.pos.z, 1.6)) {
      this.side = this.pos.x * nz - this.pos.z * nx > 0 ? -1 : 1;
    }

    const R = this.C.ring + extra;
    const k = clamp((d - R) / 1.4, -1, 1);
    let x = nx * k + nz * this.side * 0.8;
    let z = nz * k - nx * this.side * 0.8;

    if (Math.abs(this.pos.x) > CFG.hx - 1.6) {
      x -= Math.sign(this.pos.x) * 0.8;
    }

    if (Math.abs(this.pos.z) > CFG.hz - 1.6) {
      z -= Math.sign(this.pos.z) * 0.8;
    }

    const l = Math.hypot(x, z) || 1;
    this.mv.set((x / l) * v, 0, (z / l) * v);
  }
}
export const createLegend = (scene, type, o) => new Legend(scene, type, o);
