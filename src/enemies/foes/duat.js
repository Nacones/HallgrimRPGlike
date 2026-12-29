// Los que sirven a los dioses al otro lado del fragmento. Cada oficio pelea con sus propias mañas; ninguno repite ataque.
import * as THREE from 'three';
import { EGIPTO } from '../../data/egipto-data.js';
import { giveShell } from '../../combat/pulse.js';
import { player } from '../../core/state.js';
import { K, V3, rnd, wrap } from '../shared/foe-kit.js';
import { djed } from '../gods/props.js';
import { archer, melee } from './base.js';
import huskarl from './huskarl.js';
import jarl from './jarl.js';

const EMBER = 0xc9803a;
const TAU = Math.PI * 2;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dirTo = (a, b) => V3(b.x - a.x, 0, b.z - a.z).normalize();
const at = (a) => V3(Math.sin(a), 0, Math.cos(a));

/** guardia de pie con un arma larga en la derecha */
const staff = (o = {}) => ({
  hip: [0, -0.05, 0],
  hipR: [0.03, -0.22, 0],
  spR: [0.06, 0, 0],
  chR: [0.08, 0, 0],
  hdR: [-0.04, 0.22, 0],
  hR: [-0.4, 1.12, 0.28],
  dR: [0.05, 1, 0.12],
  eR: [-1, -0.1, -0.7],
  hL: [0.32, 0.98, 0.2],
  eL: [1, -0.1, -0.7],
  fR: [-0.15, 0, -0.16],
  aR: [0, -0.4],
  kR: [-0.3, 0, 1],
  fL: [0.13, 0, 0.16],
  aL: [0, 0.1],
  kL: [0.2, 0, 1],
  ...o,
});

/** alza el arma y la mantiene: conjuros */
const raise = (I, dur) => ({
  dur,
  keys: [
    K(0, I),
    K(
      0.32,
      {
        hip: [0, 0.0, -0.05],
        spR: [-0.08, 0, 0],
        chR: [-0.16, 0, 0],
        hdR: [-0.3, 0, 0],
        hR: [-0.3, 1.82, 0.22],
        dR: [0.1, 1, 0.05],
        hL: [0.42, 1.5, 0.3],
      },
      'out',
    ),
    K(dur - 0.45, { hR: [-0.28, 1.86, 0.24] }),
    K(dur, I),
  ],
});

/** estaca el arma en el suelo */
const plant = (I, t, dur) => ({
  dur,
  keys: [
    K(0, I),
    K(
      t * 0.75,
      {
        hip: [0, 0.02, -0.06],
        chR: [-0.2, 0.1, 0],
        spR: [-0.1, 0, 0],
        hR: [-0.3, 1.75, 0.2],
        dR: [0, 1, 0.1],
        hL: [-0.12, 1.4, 0.32],
        hdR: [-0.2, 0, 0],
      },
      'out',
    ),
    K(
      t,
      {
        hip: [0, -0.22, 0.08],
        spR: [0.3, 0, 0],
        chR: [0.3, 0, 0],
        hR: [-0.16, 1.02, 0.46],
        dR: [0, 1, 0.06],
        hL: [0.02, 0.84, 0.46],
        hdR: [-0.4, 0, 0],
        fL: [0.16, 0, 0.32],
      },
      'in',
    ),
    K(dur - 0.35, {}),
    K(dur, I),
  ],
});

/** tajo de lado con el arma baja y larga */
const sweep = (I, t, dur, s = 1) => ({
  dur,
  keys: [
    K(0, I),
    K(
      t * 0.78,
      {
        hip: [0, -0.12, -0.08],
        hipR: [0.05, -0.55 * s, 0],
        spR: [0.05, -0.35 * s, 0],
        chR: [0.05, -0.5 * s, 0],
        hdR: [0, 1.1 * s, 0],
        hR: s > 0 ? [-0.55, 1.2, -0.2] : [0.22, 1.2, 0.3],
        dR: s > 0 ? [-0.7, 0.25, -0.6] : [0.9, 0.2, 0.1],
        hL: [0.2, 1.1, 0.3],
      },
      'out',
    ),
    K(
      t + 0.06,
      {
        hip: [0, -0.18, 0.12],
        hipR: [0.12, 0.4 * s, 0],
        spR: [0.15, 0.3 * s, 0],
        chR: [0.12, 0.5 * s, 0],
        hdR: [-0.2, -0.8 * s, 0],
        hR: s > 0 ? [0.12, 1.0, 0.56] : [-0.55, 1.05, 0.35],
        dR: s > 0 ? [0.85, -0.05, 0.5] : [-0.9, -0.05, 0.4],
        fL: [0.17, 0, 0.42],
      },
      'in',
    ),
    K(t + 0.22, {}, 'out'),
    K(dur, I),
  ],
});

/** mazazo por encima de la cabeza */
const smash = (I, t, dur) => ({
  dur,
  keys: [
    K(0, I),
    K(
      t * 0.72,
      {
        hip: [0, 0.02, -0.12],
        spR: [-0.2, 0, 0],
        chR: [-0.35, 0, 0],
        hdR: [0.1, 0, 0],
        hR: [-0.16, 1.95, -0.12],
        dR: [0, 0.3, -1],
        hL: [0.06, 1.85, -0.05],
      },
      'out',
    ),
    K(t - 0.09, { hR: [-0.16, 1.98, -0.16] }),
    K(
      t,
      {
        hip: [0, -0.32, 0.16],
        spR: [0.45, 0, 0],
        chR: [0.45, 0, 0],
        hdR: [-0.6, 0, 0],
        hR: [-0.12, 0.72, 0.68],
        dR: [0, -0.3, 1],
        hL: [0.1, 0.78, 0.6],
        fL: [0.2, 0, 0.42],
        fR: [-0.2, 0, -0.26],
      },
      'in',
    ),
    K(t + 0.35, {}),
    K(dur, I),
  ],
});

/** estocada */
const thrust = (I, t, dur) => ({
  dur,
  keys: [
    K(0, I),
    K(
      t * 0.75,
      {
        hip: [0, -0.12, -0.16],
        hipR: [0.02, -0.5, 0],
        chR: [0, -0.35, 0],
        hdR: [0, 0.8, 0],
        hR: [-0.42, 1.2, -0.3],
        dR: [0.1, 0, 1],
      },
      'out',
    ),
    K(
      t,
      {
        hip: [0, -0.2, 0.2],
        hipR: [0.16, 0.2, 0],
        spR: [0.16, 0.15, 0],
        chR: [0.12, 0.35, 0],
        hdR: [-0.3, -0.45, 0],
        hR: [-0.12, 1.2, 0.68],
        dR: [0.03, -0.02, 1],
        fL: [0.15, 0, 0.55],
      },
      'in',
    ),
    K(t + 0.2, {}, 'out'),
    K(dur, I),
  ],
});

/** se agazapa, salta y cae con las dos manos */
const pounce = (I, t0, t1, dur) => ({
  dur,
  keys: [
    K(0, I),
    K(
      t0,
      {
        hip: [0, -0.42, -0.1],
        spR: [0.4, 0, 0],
        chR: [0.3, 0, 0],
        hdR: [-0.6, 0, 0],
        hR: [-0.42, 0.62, -0.2],
        hL: [0.42, 0.62, -0.2],
      },
      'out',
    ),
    K(
      t0 + 0.12,
      {
        hip: [0, 0.05, 0.1],
        spR: [0.1, 0, 0],
        chR: [-0.1, 0, 0],
        hR: [-0.42, 1.75, 0.2],
        hL: [0.42, 1.75, 0.2],
        dR: [0, 0.6, 0.8],
        dL: [0, 0.6, 0.8],
        fL: [0.14, 0.3, 0.2],
        fR: [-0.14, 0.24, -0.35],
      },
      'out',
    ),
    K(t1 - 0.06, {}),
    K(
      t1,
      {
        hip: [0, -0.4, 0.1],
        spR: [0.4, 0, 0],
        chR: [0.35, 0, 0],
        hdR: [-0.6, 0, 0],
        hR: [-0.16, 0.7, 0.62],
        hL: [0.16, 0.7, 0.62],
        dR: [0.2, -0.4, 1],
        dL: [-0.2, -0.4, 1],
        fL: [0.2, 0, 0.36],
        fR: [-0.2, 0, -0.2],
      },
      'in',
    ),
    K(t1 + 0.25, {}),
    K(dur, I),
  ],
});

/** da una vuelta entera sobre sí mismo */
const spin = (I, t, dur, n = 1) => ({
  dur,
  keys: [
    K(0, I),
    K(
      t * 0.8,
      {
        hip: [0, -0.2, 0],
        hipR: [0.1, -0.7, 0],
        chR: [0.1, -0.4, 0],
        hR: [-0.6, 1.05, -0.05],
        dR: [-1, 0, 0],
        hL: [0.5, 1.0, 0],
      },
      'out',
    ),
    K(
      t + 0.34 * n,
      { hipR: [0.1, -0.7 + TAU * n, 0], hR: [-0.66, 1.0, 0.1], dR: [-1, -0.05, 0.1] },
      'lin',
    ),
    K(t + 0.34 * n + 0.15, { hipR: [0.05, TAU * n - 0.2, 0], hip: [0, -0.18, 0] }, 'out'),
    K(dur, { ...I, hipR: [I.hipR[0], I.hipR[1] + TAU * n, I.hipR[2]] }),
  ],
});

const make = (from, id, tier, type, extra) => ({
  ...from,
  id,
  tier,
  data: EGIPTO[id],
  crk: 0,
  ...extra,
  type: { ...from.type, rimC: EMBER, ...type },
});

const allies = (e, ctx, r) =>
  ctx.enemies.filter((q) => q !== e && !q.dead && !q.limb && q.tier < 5 && flat(q.pos, e.pos) < r);

// ─────────────────────────── Seguidor de Ra: pone el sol sobre ti y se lo presta a los suyos

const RA_I = staff();
const ra = make(
  melee,
  'ra',
  3,
  {
    label: 'Seguidor de Ra',
    hp: 260,
    speed: 3.6,
    scale: 1.1,
    height: 2.1,
    mass: 1.3,
    poiseMax: 60,
    ring: 7,
    reach: 13,
    cool: [0.7, 1.5],
    big: [3.5, 5.5],
    rimC: 0xffb040,
  },
  {
    ai: 'ranged',
    idle: RA_I,
    gait: 'medio',
    variants: [{}],
    additive: undefined,
    blade: undefined,
    chain: {},
    clips: {
      alza: raise(RA_I, 1.7),
      clava: plant(RA_I, 0.55, 1.35),
      barre: sweep(RA_I, 0.5, 1.15),
      largo: raise(RA_I, 3.3),
    },
    attacks: {
      baston: {
        clip: 'barre',
        max: 2.9,
        weight: 2,
        hits: [{ t: 0.52, range: 2.9, arc: 2.2, dmg: 24 }],
        lunge: [{ t: 0.42, v: 5 }],
      },
      columna: {
        clip: 'alza',
        max: 14,
        first: 0.9,
        run(e) {
          for (let i = 0; i < 2; i++) {
            e.at(0.2 + i * 0.5, () => {
              const p = e.aim(14, i ? 0.55 : 0.15);
              e.tele('circle', p, { r: 1.55, dur: 0.8, unblockable: true });
              e.after(0.8, () => {
                e.ctx.fx.pillar(p.clone().setY(0.03), { color: 0xffb040, h: 7, dur: 0.5, w: 1.6 });
                e.sfx('explosion', p);
                e.area({ shape: 'circle', pos: p, r: 1.55, dmg: 26, unblockable: true });
              });
            });
          }
        },
      },
      bendice: {
        clip: 'alza',
        big: true,
        cd: [9, 13],
        weight: 1.6,
        first: 0.9,
        expose: 1,
        when: (e, ctx) => allies(e, ctx, 10).some((q) => !(q.costra > 0)),
        run(e, ctx) {
          e.sfx('charge_boss');
          e.at(0.9, () => {
            for (const q of allies(e, ctx, 10).slice(0, 4)) {
              giveShell(q);
              ctx.fx.pillar(q.pos.clone().setY(0.03), { color: 0xffc060, h: 4, dur: 0.7 });
            }

            e.sfx('barrier_gain');
          });
        },
      },
      mediodia: {
        clip: 'largo',
        big: true,
        cd: [10, 15],
        weight: 1.2,
        first: 1.1,
        expose: 1.6,
        max: 10,
        run(e, ctx) {
          const a0 = Math.random() * TAU;
          e.sfx('charge_boss');

          for (let k = 0; k < 3; k++) {
            const t = 0.35 + k * 0.85;
            const L = Array.from({ length: 5 }, (_, i) => at(a0 + k * 0.42 + (i / 5) * TAU));
            e.at(t, () =>
              L.forEach((dir) =>
                e.tele('line', e.pos, { dir, len: 11, w: 1.5, dur: 0.75, unblockable: true }),
              ),
            );
            e.at(t + 0.75, () => {
              e.sfx('explosion');
              let hit = false;

              for (const dir of L) {
                ctx.fx.fissure(e.pos, dir, { element: 'luz', len: 10, dur: 0.6 });
                hit ||=
                  e.area({ shape: 'line', dir, len: 11, w: 1.5, dmg: 28, unblockable: true }) !==
                  'miss';
              }
            });
          }
        },
      },
    },
  },
);

// ─────────────────────────── Guardián de Osiris: escudo, cayado que arrastra y un pilar que levanta a los caídos

const OS_I = {
  ...staff({
    hipR: [0.06, -0.3, 0],
    hdR: [-0.1, 0.4, 0],
    hR: [-0.42, 1.08, 0.12],
    dR: [0.1, 0.9, 0.35],
    hL: [0.18, 1.14, 0.42],
    eL: [1, -0.55, -0.1],
  }),
  sN: [-0.02, 0.04, 1],
};

/** pilar de Osiris: mientras siga en pie, los caídos cerca vuelven a levantarse */
class Djed {
  constructor(owner, ctx, pos) {
    Object.assign(this, {
      type: 'djed',
      label: 'Pilar de Osiris',
      tier: 1,
      limb: true,
      fixed: true,
      element: owner.element,
      hp: 230,
      maxHp: 230,
      radius: 0.7,
      height: 2,
      dead: false,
      removed: false,
      state: 'move',
      stateT: 9,
      status: { burn: 0, freeze: 0, root: 0, slow: 0, blind: 0, curse: 0 },
      mark: null,
      exposed: 0,
      aware: true,
      t: 0,
      ctx,
      vistos: new Set(),
    });
    this.pos = pos.clone().setY(0);
    this.vel = V3();
    this.push = V3();
    this.dir = V3(0, 0, 1);
    this.root = new THREE.Group();
    this.root.add(djed());
    this.root.position.copy(this.pos);
    owner.root.parent.add(this.root);
    ctx.enemies.push(this);
  }
  setMark() {}
  applyStatus() {}
  stun() {}
  parried() {}
  hit(h) {
    this.hp -= h.dmg || 0;
    this.k = 1;

    if (this.hp <= 0 && !this.dead) {
      this.dead = this.removed = true;
      this.ctx.fx.burst('stone', this.pos.clone().setY(1), null, 1.2);
      this.ctx.sfx('shatter', this.pos);
    }

    return { killed: false };
  }
  update(dt, ctx) {
    this.t += dt;
    this.k = Math.max(0, (this.k || 0) - dt * 5);
    this.root.position.set(
      this.pos.x + Math.sin(this.t * 60) * this.k * 0.05,
      Math.min(0, this.t * 5 - 2),
      this.pos.z,
    );

    if (this.t > 16) {
      this.removed = this.dead = true;
      return;
    }

    if ((this.tk = (this.tk || 0) - dt) < 0) {
      this.tk = 1;

      for (const q of ctx.enemies) {
        if (!q.dead && !q.limb && q.tier < 5 && flat(q.pos, this.pos) < 7.5) {
          q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.03);
        }
      }
    }

    for (const q of ctx.enemies) {
      if (q.dead && !q.limb && !q.vuelta && !this.vistos.has(q) && flat(q.pos, this.pos) < 7.5) {
        this.vistos.add(q);
        const p = q.pos.clone();
        const { type, element } = q;
        ctx.fx.ring(p.clone().setY(0.05), { color: 0x60e090, r0: 1.3, r1: 0.3, dur: 1.6 });
        this.wait = (this.wait || []).concat({ t: this.t + 1.6, p, type, element });
      }
    }

    for (const w of (this.wait || []).filter((q) => q.t <= this.t)) {
      this.wait.splice(this.wait.indexOf(w), 1);
      const m = ctx.spawnEnemy(w.type, { x: w.p.x, z: w.p.z, element: w.element });

      if (m) {
        m.vuelta = m.aware = true;
        m.hp = m.maxHp *= 0.45;
      }
    }
  }
  dispose() {
    this.root.removeFromParent();
  }
}

const osiris = make(
  huskarl,
  'osiris',
  3,
  {
    label: 'Guardián de Osiris',
    hp: 390,
    speed: 3.3,
    scale: 1.18,
    poiseMax: 110,
    reach: 3,
    cool: [0.6, 1.3],
    big: [3, 5],
    rimC: 0x58d080,
  },
  {
    idle: OS_I,
    variants: [{}],
    blade: undefined,
    chain: {},
    guard: { arc: 2.1, hits: 6, down: 1.8 },
    clips: {
      barre: sweep(OS_I, 0.6, 1.3),
      vuelta: sweep(OS_I, 0.5, 1.2, -1),
      lanza: thrust(OS_I, 0.75, 1.9),
      clava: plant(OS_I, 0.7, 1.6),
      maza: smash(OS_I, 0.62, 1.4),
    },
    attacks: {
      cayado: {
        clip: 'barre',
        max: 3,
        hits: [{ t: 0.63, range: 3, arc: 2.1, dmg: 28 }],
        lunge: [{ t: 0.52, v: 5 }],
      },
      reves: {
        clip: 'vuelta',
        max: 2.8,
        hits: [{ t: 0.53, range: 2.8, arc: 2.1, dmg: 24 }],
        lunge: [{ t: 0.44, v: 5 }],
      },
      gancho: {
        clip: 'lanza',
        big: true,
        min: 3.5,
        max: 10,
        cd: [6, 9],
        weight: 2,
        first: 0.75,
        expose: 1.2,
        run(e, ctx) {
          e.tele('line', e.pos, { len: 10, w: 1.4, dur: 0.75, unblockable: true });
          e.at(0.75, () => {
            const tip = e.pos.clone().addScaledVector(e.dir, 9).setY(1.1);
            const from = () => V3(e.pos.x, 1.3, e.pos.z);
            const h = ctx.fx.tether?.(from, () => tip, { element: 'tierra' });
            e.sfx('whirl');
            const r = e.area({ shape: 'line', len: 10, w: 1.4, dmg: 16, unblockable: true });
            e.after(0.35, () => h?.end?.());

            if (r === 'hit') {
              // te arrastra hasta sus pies y remata
              const d = dirTo(player.pos, e.pos);
              player.push?.addScaledVector(d, Math.min(26, flat(e.pos, player.pos) * 4.2));
              e.sfx('chain', player.pos);
              e.after(0.3, () => {
                if (!e.dead) {
                  const p = e.pos.clone().addScaledVector(e.dir, 1.6);
                  e.tele('circle', p, { r: 2.2, dur: 0.75 });
                  e.after(0.75, () => {
                    if (!e.dead) {
                      e.anim('maza', { speed: 3 });
                      e.slam(p, 2);
                      e.area({ shape: 'circle', pos: p, r: 2.2, dmg: 34, heavy: true });
                    }
                  });
                }
              });
            }
          });
        },
      },
      pilar: {
        clip: 'clava',
        big: true,
        cd: [16, 22],
        weight: 2.4,
        first: 0.7,
        expose: 1.4,
        when: (e, ctx) => !ctx.enemies.some((q) => q.type === 'djed' && !q.dead),
        run(e, ctx) {
          e.at(0.7, () => {
            const p = e.pos.clone().addScaledVector(e.dir, 1.3);
            new Djed(e, ctx, p);
            e.slam(p, 1.6);

            if (!Djed.dicho) {
              Djed.dicho = true;
              ctx.say?.('Mientras el pilar siga en pie, los caídos se levantan. Rómpelo');
            }
          });
        },
      },
    },
  },
);

// ─────────────────────────── Estudiante de Thot: te quita la palabra y se devuelve la hora

const TH_I = staff({
  hL: [0.3, 1.12, 0.36],
  dL: [1, 0, 0.2],
  hR: [-0.42, 1.18, 0.24],
  dR: [0.08, 1, 0.2],
});
const thot = make(
  melee,
  'thot',
  3,
  {
    label: 'Estudiante de Thot',
    hp: 235,
    speed: 3.9,
    scale: 1.08,
    height: 2.1,
    poiseMax: 45,
    ring: 8,
    reach: 14,
    cool: [0.8, 1.5],
    big: [3, 5],
    rimC: 0x70b0ff,
  },
  {
    ai: 'ranged',
    idle: TH_I,
    gait: 'arquero',
    variants: [{}],
    additive: undefined,
    blade: undefined,
    chain: {},
    clips: {
      escribe: sweep(TH_I, 0.5, 1.25),
      alza: raise(TH_I, 1.9),
    },
    onSpawn(e) {
      e.huella = [];
    },
    onUpdate(e, dt, ctx) {
      // guarda dónde estuvo hace tres latidos
      e.hk = (e.hk || 0) + dt;

      if (e.hk > 0.25) {
        e.hk = 0;
        e.huella.push([e.pos.clone(), e.hp]);

        if (e.huella.length > 12) {
          e.huella.shift();
        }
      }

      if (!e.volvio && !e.dead && e.hp < e.maxHp * 0.4 && e.huella.length > 4) {
        e.volvio = true;
        const [p, hp] = e.huella[0];
        ctx.fx.ring(e.pos.clone().setY(0.05), { color: 0x80b8ff, r0: 2.4, r1: 0.2, dur: 0.5 });
        e.blink(p);
        e.hp = Math.max(e.hp, Math.min(hp, e.maxHp * 0.75));
        e.sfx('rune_on');
        ctx.fx.ring(p.clone().setY(0.05), { color: 0x80b8ff, r0: 0.2, r1: 2.6, dur: 0.6 });
      }
    },
    attacks: {
      signos: {
        clip: 'escribe',
        max: 14,
        first: 0.55,
        run(e) {
          for (let i = 0; i < 3; i++) {
            e.at(0.45 + i * 0.16, () => {
              const a = (i - 1) * 0.28;
              const d = e.dir.clone().applyAxisAngle(V3(0, 1, 0), a);
              e.shoot('orb', { dir: d, speed: 8.5, dmg: 17 });
              e.sfx('rune');
            });
          }
        },
      },
      silencio: {
        clip: 'alza',
        big: true,
        cd: [9, 13],
        weight: 1.8,
        first: 1.1,
        expose: 1.4,
        max: 14,
        run(e, ctx) {
          const p = e.aim(14, 0.2);
          const h = e.tele('circle', p, { r: 2.5, dur: 1.15, unblockable: true });
          e.every(0.05, 0.75, 0.05, () => {
            const q = e.aim(14, 0.1);
            p.lerp(q, 0.12);
            h.pos.copy(p);
          });
          e.at(1.15, () => {
            ctx.fx.nova(p.clone().setY(0.05), { element: 'rayo', r: 2.6, dur: 0.4 });
            e.sfx('ward_break', p);
            const r = e.area({ shape: 'circle', pos: p, r: 2.5, dmg: 18, unblockable: true });

            if (r === 'hit') {
              player.mute = 3.2;
              ctx.say?.('Silencio: sin habilidades por tres latidos');
            }
          });
        },
      },
      dictado: {
        clip: 'alza',
        big: true,
        cd: [10, 14],
        weight: 1.4,
        first: 0.8,
        expose: 1.4,
        run(e, ctx) {
          // te devuelve el último elemento que usaste
          const el = player.ultEl || e.element;
          const a0 = Math.atan2(e.dir.x, e.dir.z);
          const L = [-0.5, 0, 0.5].map((a) => at(a0 + a));
          L.forEach((dir) =>
            e.tele('line', e.pos, {
              dir,
              len: 13,
              w: 1.7,
              dur: 0.95,
              unblockable: true,
              element: el,
            }),
          );
          e.at(0.95, () => {
            let hit = false;

            for (const dir of L) {
              ctx.fx.fissure(e.pos, dir, { element: el, len: 12, dur: 0.8 });
              hit ||=
                e.area({ shape: 'line', dir, len: 13, w: 1.7, dmg: 30, unblockable: true }) !==
                'miss';
            }

            e.sfx('zone_' + el);
          });
        },
      },
    },
  },
);

// ─────────────────────────── Hija de Bastet: rápida, por la espalda y sin sombra

const BA_I = {
  hip: [0, -0.16, 0],
  hipR: [0.14, -0.2, 0],
  spR: [0.22, 0, 0],
  chR: [0.18, 0, 0],
  hdR: [-0.35, 0.2, 0],
  hR: [-0.34, 1.0, 0.36],
  dR: [0.15, 0.25, 1],
  eR: [-1, -0.1, -0.6],
  hL: [0.34, 1.08, 0.36],
  dL: [-0.15, 0.25, 1],
  eL: [1, -0.1, -0.6],
  fR: [-0.18, 0, -0.24],
  aR: [0.3, -0.3],
  kR: [-0.35, 0, 1],
  fL: [0.16, 0, 0.2],
  aL: [0, 0.15],
  kL: [0.3, 0, 1],
};
const slash = (t, s) =>
  K(
    t,
    {
      hip: [0, -0.2, 0.14],
      hipR: [0.15, 0.4 * s, 0],
      chR: [0.15, 0.5 * s, 0],
      hdR: [-0.3, -0.8 * s, 0],
      ...(s > 0
        ? { hR: [0.18, 0.95, 0.6], dR: [0.7, -0.2, 0.7], hL: [0.42, 1.15, -0.05] }
        : { hL: [-0.18, 0.95, 0.6], dL: [-0.7, -0.2, 0.7], hR: [-0.42, 1.15, -0.05] }),
    },
    'in',
  );
const cock = (t, s) =>
  K(
    t,
    {
      hip: [0, -0.18, 0.02],
      hipR: [0.1, -0.4 * s, 0],
      chR: [0.05, -0.45 * s, 0],
      hdR: [-0.25, 0.8 * s, 0],
      ...(s > 0
        ? { hR: [-0.5, 1.4, -0.05], dR: [-0.3, 0.7, 0.4] }
        : { hL: [0.5, 1.4, -0.05], dL: [0.3, 0.7, 0.4] }),
    },
    'out',
  );
const bastet = make(
  melee,
  'bastet',
  3,
  {
    label: 'Hija de Bastet',
    hp: 215,
    speed: 6.2,
    scale: 1.02,
    height: 1.95,
    mass: 0.9,
    poiseMax: 40,
    ring: 4.5,
    reach: 2.3,
    cool: [0.35, 0.9],
    big: [2.2, 4],
    turn: 12,
    rimC: 0x80ff60,
  },
  {
    idle: BA_I,
    variants: [{}],
    additive: undefined,
    blade: undefined,
    chain: {},
    clips: {
      zarpas: {
        dur: 1.35,
        keys: [
          K(0, BA_I),
          cock(0.3, 1),
          slash(0.42, 1),
          cock(0.58, -1),
          slash(0.68, -1),
          cock(0.86, 1),
          slash(0.98, 1),
          K(1.35, BA_I),
        ],
      },
      salto: pounce(BA_I, 0.5, 0.95, 1.5),
      tajo: {
        dur: 0.85,
        keys: [K(0, BA_I), cock(0.28, 1), slash(0.42, 1), K(0.85, BA_I)],
      },
      agacha: {
        dur: 0.6,
        keys: [K(0, BA_I), K(0.3, { hip: [0, -0.45, 0], spR: [0.5, 0, 0], hdR: [-0.6, 0, 0] })],
      },
    },
    attacks: {
      zarpas: {
        max: 2.4,
        hits: [
          { t: 0.43, range: 2.2, arc: 2, dmg: 14 },
          { t: 0.69, range: 2.2, arc: 2, dmg: 14 },
          { t: 0.99, range: 2.4, arc: 2, dmg: 22, heavy: true },
        ],
        lunge: [
          { t: 0.34, v: 6 },
          { t: 0.6, v: 6 },
          { t: 0.88, v: 8 },
        ],
        turnBetween: 7,
      },
      salto: {
        big: true,
        min: 4,
        max: 11,
        cd: [4, 6],
        weight: 2,
        first: 0.95,
        expose: 0.8,
        run(e) {
          const p = e.aim(10, 0.15);
          e.tele('circle', p, { r: 1.8, dur: 0.95 });
          e.jump(p, 0.52, 0.95, 2.6);
          e.sfx('leap');
          e.at(0.95, () => {
            e.area({ shape: 'circle', pos: p, r: 1.8, dmg: 32, heavy: true });
            e.ctx.fx.burst('dust', p, null, 1);
          });
        },
      },
      acecho: {
        clip: 'agacha',
        dur: 1.9,
        big: true,
        max: 14,
        cd: [8, 12],
        weight: 1.8,
        first: 1.3,
        expose: 1,
        run(e, ctx) {
          e.at(0.3, () => {
            ctx.fx.phase?.(e.pos, { element: 'sombra' });
            e.sfx('soul_out');
            e.root.visible = false;
          });
          e.at(0.95, () => {
            // sale por tu espalda; el maullido la delata
            const b = at(player.ry + Math.PI);
            const p = player.pos.clone().addScaledVector(b, 1.7);
            e.blink(p);
            e.root.visible = true;
            e.face(Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z));
            e.anim('tajo', { fade: 0.02 });
            e.sfx('enemy_wind', e.pos);
            e.tele('cone', e.pos, { r: 2.6, arc: 2, dur: 0.42 });
          });
          e.at(1.37, () => e.melee({ range: 2.6, arc: 2, dmg: 36, heavy: true }));
        },
        tick(e, dt, T) {
          if (T > 1 && !e.root.visible) {
            e.root.visible = true;
          }
        },
      },
    },
    onHit(e) {
      e.root.visible = true;
    },
    onDeath(e) {
      e.root.visible = true;
    },
  },
);

// ─────────────────────────── Pesador de Anubis: te ata a la balanza

const AN_I = staff({
  hip: [0, -0.07, 0],
  hR: [-0.42, 1.2, 0.26],
  dR: [0.06, 1, 0.1],
});
const anubis = make(
  huskarl,
  'anubis',
  4,
  {
    label: 'Pesador de Anubis',
    hp: 820,
    speed: 3.9,
    scale: 1.26,
    height: 2.5,
    mass: 2.2,
    poiseMax: 170,
    reach: 3.3,
    cool: [0.5, 1.1],
    big: [2.6, 4.4],
    rimC: 0xe0a040,
  },
  {
    idle: AN_I,
    variants: [{}],
    blade: undefined,
    guard: undefined,
    chain: {},
    clips: {
      barre: sweep(AN_I, 0.62, 1.35),
      maza: smash(AN_I, 0.75, 1.6),
      alza: raise(AN_I, 1.8),
      giro: spin(AN_I, 0.65, 1.75, 2),
    },
    attacks: {
      barre: {
        max: 3.4,
        hits: [{ t: 0.65, range: 3.4, arc: 2.3, dmg: 32 }],
        lunge: [{ t: 0.54, v: 6 }],
      },
      maza: {
        max: 3.6,
        weight: 1,
        first: 0.75,
        run(e) {
          const p = e.pos.clone().addScaledVector(e.dir, 2.3);
          e.tele('circle', p, { r: 2.1, dur: 0.75 });
          e.at(0.75, () => {
            e.slam(p, 2.1);
            e.area({ shape: 'circle', pos: p, r: 2.1, dmg: 40, heavy: true });
          });
        },
      },
      giro: {
        big: true,
        max: 5,
        cd: [7, 10],
        first: 0.65,
        expose: 1.2,
        run(e) {
          e.tele('circle', e.pos, { r: 3.9, dur: 0.65 });

          for (const t of [0.7, 1.04]) {
            e.at(t, () => {
              e.sfx('whirl');
              e.area({ shape: 'circle', r: 3.9, dmg: 27, heavy: true });
            });
          }
        },
        tick(e, dt, T) {
          if (T > 0.6 && T < 1.3) {
            const d = dirTo(e.pos, player.pos);
            e.go(d.x * 5.5, d.z * 5.5);
          }
        },
      },
      balanza: {
        clip: 'alza',
        big: true,
        max: 9,
        cd: [11, 15],
        weight: 2,
        first: 0.8,
        expose: 1.4,
        run(e, ctx) {
          e.sfx('charge_boss');
          e.at(0.6, () => {
            const h = ctx.fx.tether?.(
              () => V3(e.pos.x, 2, e.pos.z),
              () => V3(player.pos.x, 1.1, player.pos.z),
              { element: 'luz' },
            );
            ctx.say?.('Te pesa: rompe la cadena alejándote');
            e.task(
              (dt, t) => {
                const far = flat(e.pos, player.pos) > 8.5;

                if (e.dead || far || !player.alive) {
                  if (far) {
                    ctx.sfx('shatter', player.pos);
                    e.stun?.(1.4, true);
                  }

                  return false;
                }

                if (t > 3.4) {
                  const p = player.pos.clone();
                  ctx.fx.pillar(p.clone().setY(0.03), { color: 0xffc060, h: 8, dur: 0.6 });
                  ctx.sfx('thunder', p);
                  e.area({ shape: 'circle', pos: p, r: 1.4, dmg: 52, unblockable: true });
                  return false;
                }

                return true;
              },
              () => h?.end?.(),
            );
          });
        },
      },
      platillos: {
        clip: 'alza',
        big: true,
        cd: [10, 14],
        weight: 1.6,
        first: 1.2,
        expose: 1.3,
        run(e, ctx) {
          // un platillo se hunde y luego el otro
          const c = player.pos.clone();
          const n = e.dir.clone();
          const s = V3(n.z, 0, -n.x);
          const half = (k) => ({
            shape: 'line',
            pos: c
              .clone()
              .addScaledVector(s, k * 4.1)
              .addScaledVector(n, -6),
            dir: n,
            len: 12,
            w: 8,
          });
          const f = Math.random() < 0.5 ? 1 : -1;

          for (const [k, t] of [
            [f, 0.15],
            [-f, 1.15],
          ]) {
            const o = half(k);
            e.at(t, () => e.tele('line', o.pos, { ...o, dur: 1, unblockable: true }));
            e.after(t + 1, () => {
              if (e.dead) {
                return;
              }

              for (let i = 0; i < 4; i++) {
                ctx.fx.geyser?.(
                  o.pos
                    .clone()
                    .addScaledVector(n, 1.5 + i * 3)
                    .addScaledVector(s, rnd(-3, 3)),
                  { element: 'tierra', scale: 1 },
                );
              }

              ctx.sfx('slam_huge', o.pos);
              ctx.shake(0.3);
              e.area({ ...o, dmg: 36, heavy: true, unblockable: true });
            });
          }
        },
      },
    },
  },
);

// ─────────────────────────── Arquera de Neit: teje la sala con flechas

const neit = make(
  archer,
  'neit',
  2,
  {
    label: 'Arquera de Neit',
    hp: 165,
    speed: 4.3,
    scale: 1.05,
    ring: 8.5,
    reach: 15,
    cool: [0.7, 1.4],
    big: [3, 5],
    rimC: 0xff6050,
  },
  {
    variants: [{}],
    attacks: {
      ...archer.attacks,
      cast: undefined,
      volley: undefined,
      rebote: {
        clip: 'shoot',
        big: true,
        max: 15,
        cd: [6, 9],
        weight: 2,
        first: 0.72,
        expose: 0.8,
        run(e, ctx) {
          // la línea marca el camino de ida y el de vuelta
          const b = 13;
          const legs = [];
          let p = e.pos.clone();
          let d = e.dir.clone();

          for (let i = 0; i < 3; i++) {
            const tx = d.x ? ((d.x > 0 ? b : -b) - p.x) / d.x : 99;
            const tz = d.z ? ((d.z > 0 ? b : -b) - p.z) / d.z : 99;
            const l = Math.max(0.5, Math.min(tx, tz));
            legs.push([p.clone(), d.clone(), l]);
            p = p.clone().addScaledVector(d, l);
            d = tx < tz ? V3(-d.x, 0, d.z) : V3(d.x, 0, -d.z);
          }

          legs.forEach(([q, dir, len], i) =>
            e.tele('line', q, { dir, len, w: 1, dur: 0.72 + i * 0.32, unblockable: true }),
          );
          e.at(0.2, () => {
            e.nock = 1;
          });
          legs.forEach(([q, dir, len], i) =>
            e.at(0.72 + i * 0.32, () => {
              if (!i) {
                e.nock = 0;
              }

              e.sfx(i ? 'shield_bounce' : 'arrow', q);
              ctx.fx.fissure(q, dir, { element: 'rayo', len, dur: 0.35 });
              e.area({ shape: 'line', pos: q, dir, len, w: 1, dmg: 27, unblockable: true });
            }),
          );
        },
      },
      telar: {
        clip: 'shoot',
        dur: 1.6,
        big: true,
        max: 15,
        cd: [9, 13],
        weight: 1.7,
        first: 0.9,
        expose: 1.1,
        run(e, ctx) {
          // seis hilos cruzados alrededor de ti; se quedan cortando un rato
          const c = player.pos.clone();
          const L = [];

          for (let i = 0; i < 6; i++) {
            const a = (i % 2 ? Math.PI / 2 : 0) + 0.4;
            const dir = at(a);
            const s = V3(dir.z, 0, -dir.x);
            const o = c
              .clone()
              .addScaledVector(s, ((i >> 1) - 1) * 2.9)
              .addScaledVector(dir, -6);
            L.push([o, dir]);
            e.tele('line', o, { dir, len: 12, w: 0.7, dur: 0.95, unblockable: true });
          }

          e.at(0.95, () => {
            let hit = false;

            for (const [o, dir] of L) {
              ctx.fx.fissure(o, dir, { element: 'rayo', len: 12, dur: 2.4 });
              hit ||=
                e.area({
                  shape: 'line',
                  pos: o,
                  dir,
                  len: 12,
                  w: 0.7,
                  dmg: 24,
                  unblockable: true,
                }) !== 'miss';
            }

            e.sfx('arrow');
            let k = 0.6;
            e.task((dt, t) => {
              if ((k -= dt) < 0) {
                k = 0.6;

                for (const [o, dir] of L) {
                  e.area({
                    shape: 'line',
                    pos: o,
                    dir,
                    len: 12,
                    w: 0.5,
                    dmg: 9,
                    unblockable: true,
                    heavy: false,
                  });
                }
              }

              return t < 2;
            });
          });
        },
      },
    },
  },
);
delete neit.attacks.cast;
delete neit.attacks.volley;

// ─────────────────────────── Hijo de Sobek: gira con la presa en la boca

const SO_I = staff({
  hip: [0, -0.12, 0],
  hipR: [0.12, -0.15, 0],
  spR: [0.2, 0, 0],
  chR: [0.2, 0, 0],
  hdR: [-0.35, 0.15, 0],
  hR: [-0.5, 0.86, 0.3],
  dR: [-0.05, -0.2, 1],
  hL: [0.5, 0.86, 0.3],
  fR: [-0.22, 0, -0.18],
  fL: [0.22, 0, 0.16],
});
const hijo = make(
  huskarl,
  'hijo',
  4,
  {
    label: 'Hijo de Sobek',
    hp: 700,
    speed: 4.4,
    scale: 1.2,
    height: 2.3,
    mass: 2.4,
    poiseMax: 150,
    reach: 2.9,
    cool: [0.5, 1.1],
    big: [2.8, 4.6],
    rimC: 0x50d0a0,
  },
  {
    idle: SO_I,
    variants: [{}],
    blade: undefined,
    guard: undefined,
    chain: {},
    gait: 'pesado',
    clips: {
      maza: smash(SO_I, 0.7, 1.5),
      barre: sweep(SO_I, 0.56, 1.25),
      vuelta: spin(SO_I, 0.5, 1.4),
      tumba: {
        dur: 2.6,
        keys: [
          K(0, SO_I),
          K(
            0.6,
            { hip: [0, -0.5, -0.1], hipR: [0.7, 0, 0], spR: [0.4, 0, 0], hdR: [-0.9, 0, 0] },
            'out',
          ),
          K(
            0.75,
            {
              hip: [0, -0.62, 0.1],
              hipR: [1.35, 0, 0],
              spR: [0, 0, 0],
              hdR: [-0.6, 0, 0],
              hR: [-0.24, 0.5, 0.7],
              hL: [0.24, 0.5, 0.7],
              fR: [-0.14, 0.2, -0.7],
              fL: [0.14, 0.2, -0.7],
            },
            'in',
          ),
          K(1.65, { hipR: [1.35, 0, TAU * 2] }, 'lin'),
          K(2.6, { ...SO_I, hipR: [0.12, -0.15, TAU * 2] }),
        ],
      },
    },
    attacks: {
      barre: {
        max: 3,
        hits: [{ t: 0.59, range: 3, arc: 2.1, dmg: 30 }],
        lunge: [{ t: 0.48, v: 6 }],
      },
      maza: {
        max: 3.4,
        first: 0.7,
        run(e) {
          const p = e.pos.clone().addScaledVector(e.dir, 2);
          e.tele('circle', p, { r: 2.2, dur: 0.7 });
          e.at(0.7, () => {
            e.slam(p, 2.2);
            e.area({ shape: 'circle', pos: p, r: 2.2, dmg: 40, heavy: true });
          });
        },
      },
      coletazo: {
        clip: 'vuelta',
        max: 4,
        weight: 1.2,
        first: 0.55,
        run(e) {
          e.tele('ring', e.pos, { r: 4, r0: 1.3, dur: 0.6, unblockable: true });
          e.at(0.6, () => {
            e.sfx('whirl');
            e.area({ shape: 'ring', r: 4, r0: 1.3, dmg: 26, unblockable: true });
          });
        },
      },
      tumba: {
        big: true,
        min: 3,
        max: 12,
        cd: [7, 10],
        weight: 2.2,
        first: 0.75,
        track: 0.2,
        expose: 1.6,
        run(e) {
          e.tele('line', e.pos, { len: 12, w: 2.2, dur: 0.75, unblockable: true });
          e.sfx('enemy_wind');
          e.rolls = 0;
          e.at(0.75, () => {
            e.sfx('jaws');
            e.giro = e.dir.clone();
          });
          e.every(0.8, 1.6, 0.2, () => {
            const f = e.pos.clone().addScaledVector(e.dir, 0.8);
            e.area({ shape: 'circle', pos: f, r: 1.5, dmg: 18, unblockable: true, heavy: true });
            e.ctx.fx.burst('dust', e.pos, null, 1);
          });
        },
        tick(e, dt, T) {
          if (T > 0.75 && T < 1.62 && e.giro) {
            e.go(e.giro.x * 13, e.giro.z * 13);
          }
        },
      },
    },
  },
);

/** enemigo legendario: aparece a veces entre las trampas */
const faraon = make(
  jarl,
  'faraon',
  5,
  {
    label: 'El Rey sin Nombre',
    hp: 3600,
    speed: 4.1,
    scale: 1.3,
    poiseMax: 340,
    cool: [0.35, 0.8],
    rimC: 0xf0b050,
  },
  { variants: [{}] },
);

export const EGYPT_FOES = [ra, osiris, thot, bastet, anubis, neit, hijo, faraon];
void wrap;
