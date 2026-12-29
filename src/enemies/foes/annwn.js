// Los de Annwn con cuerpo de hombre: el ahogado del escudo y el druida de tejo.
import * as THREE from 'three';
import { ANNWN } from '../../data/annwn-data.js';
import { player } from '../../core/state.js';
import { mud } from '../../run/mud.js';
import { K, V3 } from '../shared/foe-kit.js';
import { melee } from './base.js';
import huskarl from './huskarl.js';
import berserker from './berserker.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dirTo = (a, b) => V3(b.x - a.x, 0, b.z - a.z).normalize();

const make = (from, id, tier, type, extra) => ({
  ...from,
  id,
  tier,
  data: ANNWN[id],
  crk: 0,
  ...extra,
  type: { ...from.type, ...type },
});

// ─────────────────────────── Ahogado: escudo que solo cede al peso o al fuego, y una mano que te hunde

const AH = huskarl.idle;
/** suelta el escudo a un lado y estira la mano para agarrar */
const agarre = {
  dur: 1.7,
  keys: [
    K(0, AH),
    K(
      0.5,
      {
        hip: [0, -0.16, -0.2],
        hipR: [0.06, 0.5, 0],
        spR: [0.05, 0.25, 0],
        chR: [0, 0.35, 0],
        hdR: [-0.1, -0.7, 0],
        hR: [-0.5, 0.95, -0.2],
        hL: [0.55, 1.2, -0.05],
      },
      'out',
    ),
    K(0.62, { hL: [0.58, 1.24, -0.12] }),
    K(
      0.76,
      {
        hip: [0, -0.3, 0.26],
        hipR: [0.3, -0.35, 0],
        spR: [0.32, -0.15, 0],
        chR: [0.25, -0.3, 0],
        hdR: [-0.6, 0.4, 0],
        hL: [0.08, 0.92, 0.82],
        fL: [0.17, 0, 0.6],
      },
      'in',
    ),
    K(1.1, {}),
    K(1.7, AH),
  ],
};

const ahogado = make(
  huskarl,
  'ahogado',
  2,
  {
    label: 'Ahogado con escudo',
    hp: 235,
    speed: 2.7,
    scale: 1.06,
    rimC: 0x58c8a0,
  },
  {
    variants: [{}],
    blade: undefined,
    guard: { arc: 2.3, hits: 9, down: 1.7 },
    clips: { ...huskarl.clips, agarre },
    /** en seco su escudo aguanta el golpe fuerte; cargado de barro, se parte. El fuego lo reseca */
    onHit(e, h) {
      if (h.element === 'fuego' && !(e.seco > (e.ctx?.time ?? 0))) {
        e.seco = (e.ctx?.time ?? 0) + 6;
        e.exposed = Math.max(e.exposed || 0, 2.4);
        e.ctx?.fx.burst('stone', V3(e.pos.x, 1.1, e.pos.z), null, 1);
        e.sfx('shatter');
      }

      if (!h.heavy || e.roto) {
        return;
      }

      if (mud.on && mud.lvl > 0) {
        e.roto = true;
        e.guardT = 99;
        e.exposed = Math.max(e.exposed || 0, 1.8);
        e.ctx?.fx.burst('shieldHit', V3(e.pos.x, 1.1, e.pos.z), e.dir, 1.8);
        e.ctx?.fx.burst('stone', V3(e.pos.x, 1, e.pos.z), e.dir, 1.2);
        e.sfx('guard_break');
      } else if (mud.on && !h.element) {
        e.guardT = Math.min(e.guardT, 0.5);
      }
    },
    attacks: {
      ...huskarl.attacks,
      agarre: {
        clip: 'agarre',
        big: true,
        min: 1.4,
        max: 4.4,
        cd: [6, 9],
        weight: 2,
        first: 0.76,
        expose: 1.1,
        run(e) {
          e.tele('line', e.pos, { len: 4.2, w: 1.3, dur: 0.74, unblockable: true });
          e.sfx('enemy_wind');
          e.at(0.76, () => {
            const r = e.area({ shape: 'line', len: 4.2, w: 1.3, dmg: 12, unblockable: true });

            if (r === 'hit') {
              player.push.addScaledVector(dirTo(player.pos, e.pos), flat(e.pos, player.pos) * 3);
              mud.load(1);
              e.sfx('jaws', player.pos);
            }
          });
        },
      },
    },
  },
);

// ─────────────────────────── Druida de tejo: sus raíces curan a los demás

const DR_I = {
  hip: [0, -0.05, 0],
  hipR: [0.03, -0.22, 0],
  spR: [0.12, 0, 0],
  chR: [0.14, 0, 0],
  hdR: [-0.16, 0.22, 0],
  hR: [-0.4, 1.1, 0.3],
  dR: [0.05, 1, 0.12],
  eR: [-1, -0.1, -0.7],
  hL: [0.34, 0.96, 0.24],
  eL: [1, -0.1, -0.7],
  fR: [-0.15, 0, -0.16],
  aR: [0, -0.4],
  kR: [-0.3, 0, 1],
  fL: [0.13, 0, 0.16],
  aL: [0, 0.1],
  kL: [0.2, 0, 1],
};

const conjura = (dur) => ({
  dur,
  keys: [
    K(0, DR_I),
    K(
      0.4,
      {
        hip: [0, 0, -0.05],
        spR: [-0.08, 0.1, 0],
        chR: [-0.18, 0.12, 0],
        hdR: [-0.3, 0, 0],
        hR: [-0.32, 1.72, 0.24],
        dR: [0.12, 1, 0.1],
        hL: [0.44, 1.46, 0.34],
      },
      'out',
    ),
    K(dur - 0.5, { hR: [-0.28, 1.78, 0.28], hL: [0.36, 1.54, 0.4] }),
    K(dur, DR_I),
  ],
});

const hinca = {
  dur: 1.7,
  keys: [
    K(0, DR_I),
    K(
      0.5,
      {
        hip: [0, 0.02, -0.06],
        spR: [-0.1, 0, 0],
        chR: [-0.2, 0.1, 0],
        hR: [-0.3, 1.72, 0.22],
        dR: [0, 1, 0.1],
        hL: [-0.1, 1.4, 0.34],
        hdR: [-0.2, 0, 0],
      },
      'out',
    ),
    K(
      0.68,
      {
        hip: [0, -0.26, 0.1],
        spR: [0.34, 0, 0],
        chR: [0.32, 0, 0],
        hR: [-0.16, 1.0, 0.48],
        dR: [0, 1, 0.06],
        hL: [0.02, 0.8, 0.48],
        hdR: [-0.45, 0, 0],
        fL: [0.16, 0, 0.34],
      },
      'in',
    ),
    K(1.3, {}),
    K(1.7, DR_I),
  ],
};

const barre = {
  dur: 1.2,
  keys: [
    K(0, DR_I),
    K(
      0.42,
      {
        hip: [0, -0.12, -0.08],
        hipR: [0.05, -0.55, 0],
        chR: [0.05, -0.5, 0],
        spR: [0.05, -0.35, 0],
        hdR: [0, 1.1, 0],
        hR: [-0.55, 1.2, -0.2],
        dR: [-0.7, 0.25, -0.6],
      },
      'out',
    ),
    K(
      0.6,
      {
        hip: [0, -0.18, 0.12],
        hipR: [0.12, 0.4, 0],
        spR: [0.15, 0.3, 0],
        chR: [0.12, 0.5, 0],
        hdR: [-0.2, -0.8, 0],
        hR: [0.12, 1.0, 0.56],
        dR: [0.85, -0.05, 0.5],
        fL: [0.17, 0, 0.42],
      },
      'in',
    ),
    K(0.78, {}, 'out'),
    K(1.2, DR_I),
  ],
};

let rootGeo = null;
const barkMat = new THREE.MeshStandardMaterial({ color: 0x3d2a18, roughness: 0.9 });
const sapMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0x70ff60).multiplyScalar(1.7),
});

/** nudo de raíces: cura a los que tenga cerca. Arde enseguida */
export class Roots {
  constructor(scene, ctx, pos) {
    Object.assign(this, {
      type: 'raices',
      label: 'Raíces de tejo',
      tier: 1,
      limb: true,
      fixed: true,
      element: 'tierra',
      hp: 150,
      maxHp: 150,
      radius: 0.7,
      height: 1.2,
      dead: false,
      removed: false,
      state: 'move',
      stateT: 9,
      status: { burn: 0, freeze: 0, root: 0, slow: 0, blind: 0, curse: 0 },
      mark: null,
      exposed: 0,
      aware: true,
      t: 0,
      k: 0,
      ctx,
    });
    this.pos = pos.clone().setY(0);
    this.vel = V3();
    this.push = V3();
    this.dir = V3(0, 0, 1);
    this.root = new THREE.Group();

    if (!rootGeo) {
      rootGeo = [0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        const q = (r, y, d = 0) => new THREE.Vector3(Math.cos(a + d) * r, y, Math.sin(a + d) * r);
        return new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            q(1.15, -0.1),
            q(0.72, 0.32, 0.2),
            q(0.3, 0.55, 0.6),
            q(0.22, 1.0, 1.4),
            q(0.34, 1.35, 2),
          ]),
          18,
          0.085,
          6,
        );
      });
    }

    for (const g of rootGeo) {
      const m = new THREE.Mesh(g, barkMat);
      m.castShadow = true;
      this.root.add(m);
    }

    this.sap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), sapMat);
    this.sap.position.y = 0.72;
    this.root.add(this.sap);
    this.root.position.copy(this.pos);
    scene.add(this.root);
    ctx.enemies.push(this);
  }
  setMark() {}
  applyStatus() {}
  stun() {}
  parried() {}
  hit(h) {
    this.hp -= (h.dmg || 0) * (h.element === 'fuego' ? 4 : 1);
    this.k = 1;

    if (this.hp <= 0 && !this.dead) {
      this.dead = this.removed = true;
      this.ctx.fx.burst('stone', V3(this.pos.x, 0.7, this.pos.z), null, 1);
      this.ctx.fx.burst(
        h.element === 'fuego' ? 'embers' : 'dust',
        V3(this.pos.x, 0.5, this.pos.z),
        null,
        1.4,
      );
      this.ctx.sfx('shatter', this.pos);
    }

    return { killed: false };
  }
  update(dt, ctx) {
    this.t += dt;
    this.k = Math.max(0, this.k - dt * 5);
    const up = Math.min(1, this.t * 1.8);
    this.root.scale.set(1, 0.05 + 0.95 * up * up * (3 - 2 * up), 1);
    this.root.position.x = this.pos.x + Math.sin(this.t * 60) * this.k * 0.05;
    this.sap.scale.setScalar(1 + 0.25 * Math.sin(this.t * 4));

    if (this.t > 15) {
      this.dead = this.removed = true;
      return;
    }

    if ((this.tick = (this.tick ?? 0.8) - dt) < 0) {
      this.tick = 1;
      let any = false;

      for (const q of ctx.enemies) {
        if (!q.dead && !q.limb && q.tier < 5 && q.hp < q.maxHp && flat(q.pos, this.pos) < 7) {
          q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.045);
          ctx.fx.ring(q.pos.clone().setY(0.06), { color: 0x70e860, r0: 0.9, r1: 0.3, dur: 0.5 });
          any = true;
        }
      }

      if (any) {
        ctx.fx.ring(this.pos.clone().setY(0.05), { color: 0x70e860, r0: 0.6, r1: 7, dur: 0.7 });
      }
    }
  }
  dispose() {
    this.root.removeFromParent();
  }
}

const druida = make(
  melee,
  'druida',
  3,
  {
    label: 'Druida de tejo',
    hp: 300,
    speed: 3.1,
    scale: 1.1,
    height: 2.2,
    mass: 1.3,
    poiseMax: 60,
    ring: 7.5,
    reach: 13,
    cool: [0.8, 1.6],
    big: [2.5, 4.5],
    rimC: 0x80e060,
  },
  {
    ai: 'ranged',
    idle: DR_I,
    gait: 'medio',
    variants: [{}],
    additive: undefined,
    blade: undefined,
    chain: {},
    clips: { alza: conjura(1.9), hinca, barre },
    attacks: {
      baston: {
        clip: 'barre',
        max: 2.8,
        weight: 2,
        hits: [{ t: 0.54, range: 2.8, arc: 2.2, dmg: 22 }],
        lunge: [{ t: 0.44, v: 5 }],
      },
      /** tres espinos que salen por donde vas a pasar */
      espinos: {
        clip: 'alza',
        max: 14,
        first: 0.8,
        run(e) {
          for (let i = 0; i < 3; i++) {
            e.at(0.2 + i * 0.32, () => {
              const p = e.aim(14, i * 0.45);
              e.tele('circle', p, { r: 1.35, dur: 0.75, unblockable: true });
              e.after(0.75, () => {
                e.ctx.fx.jaws?.(p, V3(0, 0, 1), { element: 'tierra', r: 1.5 });
                e.sfx('spikes', p);
                e.area({ shape: 'circle', pos: p, r: 1.35, dmg: 20, unblockable: true });
              });
            });
          }
        },
      },
      raices: {
        clip: 'hinca',
        big: true,
        cd: [11, 15],
        weight: 3,
        first: 0.68,
        expose: 1.4,
        when: (e, ctx) =>
          ctx.enemies.some((q) => q !== e && !q.dead && !q.limb && q.tier < 5) &&
          !ctx.enemies.some((q) => q.type === 'raices' && !q.dead),
        run(e, ctx) {
          e.at(0.68, () => {
            const p = e.pos.clone().addScaledVector(e.dir, 1.4);
            new Roots(e.root.parent, ctx, p);
            e.slam(p, 1.6);

            if (!Roots.said) {
              Roots.said = true;
              ctx.say?.('Las raíces curan a los demás. Quémalas o pártelas antes que al druida');
            }
          });
        },
      },
      /** sube el lodo bajo tus pies */
      crecida: {
        clip: 'alza',
        big: true,
        cd: [10, 14],
        weight: 2,
        first: 1,
        expose: 1,
        when: () => mud.on && mud.pits.length < 7,
        run(e, ctx) {
          e.at(0.35, () => {
            const p = e.aim(12, 0.2);
            e.tele('circle', p, { r: 2.4, dur: 0.9, unblockable: true });
            e.after(0.9, () => {
              const q = mud.pit(p.x, p.z, 2.6, 2.3, 0.5);
              e.sfx('wave', p);
              ctx.fx.burst('dust', p.clone().setY(0.1), null, 1.8);
              mud.timers.push({ t: 9, f: () => mud.drain(q) });
            });
          });
        },
      },
    },
  },
);

// ─────────────────────────── Gorro Rojo: pequeño, rapidísimo; cada golpe que acierta tiñe su gorro y lo cura

const gorro = make(
  berserker,
  'gorro',
  2,
  {
    label: 'Gorro Rojo',
    hp: 205,
    speed: 5.2,
    scale: 0.84,
    height: 1.65,
    mass: 1,
    poiseMax: 45,
    ring: 3.4,
    reach: 2.3,
    cool: [0.4, 1],
    big: [3, 5],
    rimC: 0xff3020,
  },
  {
    variants: [{}],
    attacks: {
      ...Object.fromEntries(
        Object.entries(berserker.attacks).map(([k, a]) => [
          k,
          {
            ...a,
            hits: a.hits?.map((h) => ({
              ...h,
              dmg: Math.round(h.dmg * 0.62),
              range: h.range * 0.86,
            })),
          },
        ]),
      ),
    },
    /** si acierta, empapa el gorro: se cura y corre más un rato */
    onLand(e) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.09);
      e.ctx?.fx.ring(e.pos.clone().setY(0.06), { color: 0xff3020, r0: 0.4, r1: 1.4, dur: 0.4 });
      e.ctx?.fx.burst('blood', V3(e.pos.x, 1.4, e.pos.z), null, 0.7);

      if (!gorro.said) {
        gorro.said = true;
        e.ctx?.say?.('Cada golpe que te da le tiñe el gorro y lo cura. No dejes que te toque');
      }
    },
  },
);

// ─────────────────────────── Banshee: no toca el suelo; su grito empuja y su lamento anuncia dónde vas a caer

const banshee = make(
  melee,
  'banshee',
  3,
  {
    label: 'Banshee',
    hp: 260,
    speed: 3.4,
    scale: 1.08,
    height: 2.3,
    mass: 0.8,
    poiseMax: 45,
    ring: 8,
    reach: 13,
    cool: [0.7, 1.5],
    big: [2.6, 4.6],
    rimC: 0x90e0ff,
  },
  {
    ai: 'ranged',
    idle: DR_I,
    gait: 'medio',
    variants: [{}],
    additive: undefined,
    blade: undefined,
    chain: {},
    /** nunca pisa: flota y se mece, y deja caer un frío fino */
    onUpdate(e, ctx) {
      const m = e.v.rig.model;

      if (e.state === 'spawn' || e.dead || e.jmp) {
        return;
      }

      m.position.y = 0.4 + 0.08 * Math.sin(e.time * 1.9);

      if (Math.random() < 0.05) {
        ctx?.fx?.burst('ice', V3(e.pos.x, 0.25, e.pos.z), null, 0.25);
      }
    },
    clips: { alza: conjura(1.9), grita: conjura(1.5), barre },
    attacks: {
      garra: {
        clip: 'barre',
        max: 2.6,
        weight: 2,
        hits: [{ t: 0.54, range: 2.6, arc: 2.2, dmg: 20 }],
        lunge: [{ t: 0.44, v: 7 }],
      },
      /** notas: tres ondas finas que salen en abanico, con sitio para pasar entre ellas */
      lamento: {
        clip: 'grita',
        max: 13,
        first: 0.6,
        run(e) {
          for (let i = 0; i < 3; i++) {
            e.at(0.25 + i * 0.3, () => {
              const to =
                Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z) + (i - 1) * 0.36;
              const dir = V3(Math.sin(to), 0, Math.cos(to));
              const o = e.pos.clone();
              e.tele('line', o, { dir, len: 12, w: 1.3, dur: 0.6, unblockable: true });
              e.after(0.6, () => {
                e.sfx('wave', o);
                e.ctx.fx.fissure?.(o, dir, { element: 'hielo', len: 12, dur: 0.4 });
                e.area({ shape: 'line', pos: o, dir, len: 12, w: 1.3, dmg: 19, unblockable: true });
              });
            });
          }
        },
      },
      /** el grito: un círculo grande alrededor; cortarlo a golpes la deja muda */
      grito: {
        clip: 'alza',
        big: true,
        cd: [8, 12],
        weight: 3,
        first: 1.25,
        expose: 1.3,
        when: (e) => flat(e.pos, player.pos) < 9,
        run(e, ctx) {
          e.tele('circle', e.pos, { r: 6, dur: 1.25, unblockable: true });
          e.sfx('enemy_wind');

          if (!banshee.said) {
            banshee.said = true;
            ctx.say?.('Va a gritar. Aléjate del círculo o cállala con golpes fuertes');
          }

          e.at(1.25, () => {
            ctx.fx.nova(e.pos.clone().setY(0.05), { element: 'hielo', r: 6.4, dur: 0.45 });
            ctx.shake(0.35);
            e.sfx('brute_roar');
            const r = e.area({ shape: 'circle', pos: e.pos, r: 6, dmg: 30, unblockable: true });

            if (r === 'hit') {
              player.push.addScaledVector(dirTo(e.pos, player.pos), 12);
            }
          });
        },
      },
    },
  },
);

export const ANNWN_FOES = [ahogado, druida, gorro, banshee];
