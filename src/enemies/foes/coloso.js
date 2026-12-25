// VÖRNIR, el Coloso de Basalto (jefe). Su armadura lo hace inmune: hay que esquivar su embate junto a un pilar agrietado para que se estrelle. Tres choques la destrozan.
import { BOSSES } from '../../data/bosses-data.js';
import { K, V3, rnd } from '../shared/foe-kit.js';

const TAU = Math.PI * 2;
const D = BOSSES.coloso;

const G = (h, d, sep = 0.34) => {
  const l = Math.hypot(...d) || 1;
  const n = d.map((x) => x / l);
  return { hR: h, dR: n, hL: h.map((x, i) => x - n[i] * sep), dL: n };
};

const I = {
  hip: [0, -0.12, 0],
  hipR: [0.1, -0.18, 0],
  spR: [0.12, -0.05, 0],
  chR: [0.14, -0.1, 0],
  hdR: [-0.14, 0.32, 0],
  hR: [-0.62, 1.02, 0.3],
  dR: [-0.3, -0.42, 0.86],
  eR: [-1, -0.1, -0.6],
  hL: [0.66, 1.0, 0.3],
  eL: [1, -0.1, -0.6],
  fR: [-0.3, 0, -0.16],
  aR: [0, -0.45],
  kR: [-0.5, 0, 1],
  fL: [0.28, 0, 0.18],
  aL: [0, 0.25],
  kL: [0.45, 0, 1],
};
const clips = {
  rise: {
    dur: 2.6,
    keys: [
      K(0, {
        ...I,
        hip: [0, -0.52, -0.05],
        hipR: [0.45, 0, 0],
        spR: [0.45, 0, 0],
        chR: [0.4, 0, 0],
        hdR: [0.6, 0, 0],
        hR: [-0.5, 0.42, 0.5],
        hL: [0.5, 0.4, 0.5],
      }),
      K(1.1, { hip: [0, -0.5, -0.05] }),
      K(
        1.7,
        {
          hip: [0, -0.02, 0],
          hipR: [-0.08, 0, 0],
          spR: [-0.15, 0, 0],
          chR: [-0.3, 0, 0],
          hdR: [-0.4, 0, 0],
          hR: [-0.92, 1.35, 0.05],
          dR: [-0.8, 0.4, 0.2],
          hL: [0.92, 1.35, 0.05],
        },
        'out',
      ),
      K(2.1, { hdR: [-0.45, 0.05, 0] }),
      K(2.6, I),
    ],
  },
  mazazo: {
    dur: 2.1,
    keys: [
      K(0, I),
      K(
        0.45,
        {
          hip: [0, 0.02, -0.1],
          hipR: [-0.12, -0.1, 0],
          spR: [-0.15, 0, 0],
          chR: [-0.28, -0.05, 0],
          hdR: [-0.05, 0.1, 0],
          ...G([-0.14, 2.0, 0.05], [0, 0.55, -0.8]),
          eR: [-1, 0.2, 0.2],
          eL: [1, 0.2, 0.2],
          fL: [0.3, 0, 0.24],
        },
        'out',
      ),
      K(0.78, {
        hip: [0, 0.04, -0.13],
        ...G([-0.13, 2.03, -0.02], [0, 0.35, -0.95]),
      }),
      K(
        0.9,
        {
          hip: [0, -0.42, 0.22],
          hipR: [0.45, 0, 0],
          spR: [0.4, 0, 0],
          chR: [0.36, 0, 0],
          hdR: [-0.6, 0, 0],
          ...G([-0.08, 0.62, 0.78], [0, -0.12, 1]),
          eR: [-1, 0.1, 0],
          eL: [1, 0.1, 0],
          fL: [0.32, 0, 0.42],
        },
        'in',
      ),
      K(1.0, { hip: [0, -0.38, 0.2], ...G([-0.08, 0.7, 0.76], [0, -0.06, 1]) }, 'out'),
      K(1.45, { ...G([-0.08, 0.62, 0.76], [0, -0.12, 1]) }),
      K(2.1, I),
    ],
  },
  barrido: {
    dur: 1.9,
    keys: [
      K(0, I),
      K(
        0.5,
        {
          hip: [-0.05, -0.2, -0.1],
          hipR: [0.1, -0.62, 0],
          spR: [0.1, -0.3, 0],
          chR: [0.05, -0.5, 0],
          hdR: [-0.1, 1.1, 0],
          ...G([-0.66, 1.25, -0.12], [-0.6, 0.2, -0.8]),
          eR: [-1, 0, -0.5],
          eL: [0.6, -0.2, 0.8],
        },
        'out',
      ),
      K(0.74, { chR: [0.05, -0.58, 0] }),
      K(
        0.88,
        {
          hip: [0.03, -0.26, 0.14],
          hipR: [0.22, 0.2, 0],
          spR: [0.18, 0.12, 0],
          chR: [0.16, 0.25, 0],
          hdR: [-0.3, -0.3, 0],
          ...G([0.02, 1.05, 0.82], [0.25, -0.05, 1]),
        },
        'in',
      ),
      K(
        1.02,
        {
          hipR: [0.18, 0.55, 0],
          chR: [0.12, 0.65, 0],
          hdR: [-0.25, -1, 0],
          ...G([0.6, 1.08, 0.4], [1, 0.05, -0.2]),
        },
        'out',
      ),
      K(1.35, {}),
      K(1.9, I),
    ],
  },
  // agacha la testuz, raspa el suelo y arranca
  embate: {
    dur: 3.0,
    keys: [
      K(0, I),
      K(
        0.35,
        {
          hip: [0, -0.34, -0.18],
          hipR: [0.55, -0.1, 0],
          spR: [0.25, 0, 0],
          chR: [0.15, 0.0, 0],
          hdR: [-0.7, 0.1, 0],
          hR: [-0.7, 0.95, -0.1],
          dR: [-0.4, 0.1, -0.9],
          hL: [0.62, 1.15, 0.42],
          eL: [1, 0.1, -0.2],
          fR: [-0.3, 0, -0.5],
          aR: [0.5, -0.3],
          fL: [0.28, 0, 0.22],
        },
        'out',
      ),
      K(0.62, { fR: [-0.3, 0.12, -0.25] }),
      K(0.8, { fR: [-0.3, 0, -0.52] }),
      K(1.0, { hip: [0, -0.36, -0.22] }),
      K(
        1.12,
        {
          hip: [0, -0.26, 0.22],
          hipR: [0.7, 0.25, 0],
          chR: [0.18, 0.3, 0],
          hdR: [-0.85, -0.4, 0],
          hL: [0.5, 1.3, 0.6],
        },
        'in',
      ),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
        K(
          1.25 + i * 0.14,
          {
            hip: [0, -0.24 + (i % 2) * 0.06, 0.22],
            fR: [-0.26, i % 2 ? 0.0 : 0.16, i % 2 ? 0.42 : -0.42],
            aR: [i % 2 ? 0 : 0.7, -0.1],
            fL: [0.26, i % 2 ? 0.16 : 0.0, i % 2 ? -0.42 : 0.42],
            aL: [i % 2 ? 0.7 : 0, 0.1],
          },
          'lin',
        ),
      ),
      K(2.5, { ...I }),
      K(3.0, I),
    ],
  },
  // choque contra el pilar: rebota y queda sentado de rodillas
  choque: {
    dur: 1.2,
    keys: [
      K(0, { ...I, hip: [0, -0.2, 0.1] }),
      K(
        0.1,
        {
          hip: [0, -0.1, -0.3],
          hipR: [-0.35, 0.1, 0.1],
          spR: [-0.3, 0, 0],
          chR: [-0.45, 0.2, 0],
          hdR: [-0.6, 0.3, 0],
          hR: [-0.9, 1.5, -0.1],
          hL: [0.9, 1.5, -0.1],
        },
        'snap',
      ),
      K(0.5, {
        hip: [0, -0.45, -0.15],
        hipR: [0.35, 0, 0],
        spR: [0.35, 0, 0],
        chR: [0.35, 0, 0],
        hdR: [0.4, 0, 0.2],
        hR: [-0.6, 0.5, 0.4],
        hL: [0.6, 0.5, 0.4],
        fR: [-0.28, 0.02, -0.45],
        aR: [1, 0],
      }),
      K(1.2, {}),
    ],
  },
  lluvia: {
    dur: 2.3,
    keys: [
      K(0, I),
      K(
        0.55,
        {
          hip: [0, 0.04, -0.05],
          hipR: [-0.1, 0, 0],
          spR: [-0.18, 0, 0],
          chR: [-0.32, 0, 0],
          hdR: [-0.4, 0, 0],
          hR: [-0.7, 1.95, 0.05],
          dR: [-0.2, 1, 0],
          hL: [0.7, 1.95, 0.05],
          eR: [-1, 0, -0.2],
          eL: [1, 0, -0.2],
          fR: [-0.32, 0.22, 0.0],
        },
        'out',
      ),
      K(0.8, {}),
      K(
        0.92,
        {
          hip: [0, -0.4, 0.08],
          hipR: [0.35, 0, 0],
          spR: [0.35, 0, 0],
          chR: [0.32, 0, 0],
          hdR: [-0.3, 0, 0],
          hR: [-0.52, 0.6, 0.52],
          dR: [-0.2, -0.2, 1],
          hL: [0.52, 0.38, 0.55],
          fR: [-0.32, 0, 0.05],
        },
        'in',
      ),
      K(1.6, {}),
      K(2.3, I),
    ],
  },
  pisoton: {
    dur: 1.35,
    keys: [
      K(0, I),
      K(
        0.42,
        {
          hip: [0.12, -0.04, -0.06],
          hipR: [-0.1, 0, -0.08],
          chR: [-0.12, 0, 0.05],
          hdR: [0.2, 0, 0],
          fR: [-0.3, 0.55, 0.24],
          aR: [-0.3, -0.1],
          kR: [-0.3, 1, 1],
          hR: [-0.95, 1.2, 0.0],
          hL: [0.95, 1.25, -0.05],
        },
        'out',
      ),
      K(0.6, {}),
      K(
        0.68,
        {
          hip: [-0.03, -0.34, 0.05],
          hipR: [0.25, 0, 0],
          spR: [0.2, 0, 0],
          chR: [0.2, 0, 0],
          fR: [-0.3, 0, 0.24],
          aR: [0, -0.1],
          hR: [-0.72, 0.85, 0.3],
          hL: [0.72, 0.85, 0.3],
        },
        'in',
      ),
      K(1.0, {}),
      K(1.35, I),
    ],
  },
  fase: {
    dur: 2.4,
    keys: [
      K(0, I),
      K(
        0.3,
        {
          hip: [0, -0.42, -0.05],
          hipR: [0.45, 0, 0],
          spR: [0.4, 0, 0],
          chR: [0.4, 0, 0],
          hdR: [0.5, 0, 0],
          hR: [-0.4, 0.7, 0.5],
          hL: [0.4, 0.7, 0.5],
        },
        'out',
      ),
      K(0.95, {}),
      K(
        1.12,
        {
          hip: [0, 0.03, 0.05],
          hipR: [-0.15, 0, 0],
          spR: [-0.25, 0, 0],
          chR: [-0.45, 0, 0],
          hdR: [-0.65, 0, 0],
          hR: [-1.0, 1.5, -0.05],
          dR: [-0.8, 0.6, 0],
          hL: [1.0, 1.5, -0.05],
        },
        'snap',
      ),
      K(1.9, { hdR: [-0.68, 0.05, 0] }),
      K(2.4, I),
    ],
  },
};
const lava = (e, ctx, p, r = 2, d = 5) =>
  ctx.zone?.('lava', p, { r, dur: d, element: e.element, dps: 26 });

export default {
  id: 'coloso',
  tier: 5,
  type: {
    label: 'Vörnir, el Coloso de Basalto',
    hp: 11500,
    speed: 2.9,
    walk: 1.5,
    radius: 1.0,
    height: 3.2,
    scale: 1.55,
    mass: 9,
    poiseMax: 420,
    ring: 4.4,
    reach: 4.4,
    cool: [0.6, 1.1],
    big: [1.6, 2.8],
    turn: 3.4,
    emI: 2.6,
    rim: 0.6,
    rimC: 0xc27a48,
    stop: 2.2,
  },
  data: D,
  variants: [
    {},
    { skip: ['yelmo'] },
    { skip: ['yelmo', 'hombros'] },
    { skip: ['yelmo', 'hombros', 'peto'] },
  ],
  body: { h: 0.98, r: 0.22, a: 0.7, w: 0.36, k: 1.6 },
  idle: I,
  clips,
  chain: {
    mazazo: 1.1,
    barrido: 1,
    embate: 0.4,
    lluvia: 0.8,
    pisoton: 0.8,
    fase: 0.3,
    choque: 0.2,
  },
  gait: {
    a: 0.8,
    b: 0.5,
    d0: 0.68,
    d1: 0.6,
    run: 3,
    lift: 0.14,
    crouch: 0.05,
    sway: 0.1,
    yaw: 0.16,
    roll: 0.09,
    bob: 0.04,
    arm: 0.12,
    lean: 0.05,
    hit: 0.16,
    w: 0.95,
  },
  cuts: ['head', 'uaR', 'uaL'],
  rag: {
    mass: 420,
    tools: { R: 1.1 },
    toolMass: 0.05,
    radii: { torso: 0.27, pelvis: 0.23, head: 0.14 },
  },
  anat: { com: 0.4, spring: 1.1, elbow: 0.6 },
  crk: 0,
  blade: [0.4, 1.2],
  ai: 'melee',
  phases: [0.6, 0.3],
  onSpawn(e) {
    e.v.u.uEm.value.setHex(0xff5414);
    e.v.u.uRimC.value.setHex(0xc27a48);
    e.pieces = 3;
    e.ward = true;
    e.nCh = 1.5;
    e.setVar?.(0);
  },
  onUpdate(e, dt) {
    e.nCh -= dt;
  },
  onPhase(e, n) {
    e.trans = n;
    e.c = { ...e.c, speed: 2.9 + n * 0.5, cool: [0.4, 0.8], big: [1.1, 2] };

    if (['move', 'attack', 'recover', 'hurt'].includes(e.state)) {
      e.startAttack('fase');
    }
  },
  brain(e, ctx, { dist, off, big }) {
    if (e.trans) {
      return 'fase';
    }

    if (Math.abs(off) > 0.8) {
      return null;
    }

    if (e.nCh <= 0 && dist > 4.5) {
      e.nCh = e.ward ? rnd(4.5, 6.5) : rnd(9, 13);
      return 'embate';
    }

    if (e.cool > 0) {
      return null;
    }

    if (big && dist > 3 && Math.random() < 0.6) {
      return 'lluvia';
    }

    if (dist < 2.6 && Math.random() < 0.4) {
      return 'pisoton';
    }

    return undefined;
  },
  attacks: {
    mazazo: {
      max: 4.6,
      first: 0.9,
      track: 0.22,
      turn: 3.4,
      hits: [
        {
          t: 0.9,
          shape: 'circle',
          r: 2.6,
          fwd: 2.7,
          dmg: 78,
          heavy: true,
          tele: 0.8,
        },
      ],
      lunge: [{ t: 0.76, v: 5 }],
      run(e) {
        e.at(0.9, () => {
          const p = V3(e.pos.x + e.dir.x * 2.7, 0, e.pos.z + e.dir.z * 2.7);
          e.slam(p, 2.6);

          if (e.phase > 0 || !e.ward) {
            e.wave(p, {
              fuerte: false,
              r0: 2.4,
              r1: 9,
              speed: 7.5,
              w: 0.9,
              dmg: 40,
              heavy: true,
            });
          }
        });
      },
    },
    barrido: {
      max: 4.4,
      first: 0.88,
      track: 0.2,
      hits: [
        {
          t: 0.92,
          shape: 'cone',
          r: 4.6,
          arc: 3.1,
          dmg: 60,
          heavy: true,
          tele: 0.75,
        },
      ],
      lunge: [{ t: 0.76, v: 5 }],
    },
    pisoton: {
      max: 3.6,
      weight: 0.6,
      first: 0.68,
      turn: 0,
      hits: [
        {
          t: 0.68,
          shape: 'circle',
          r: 3.5,
          dmg: 52,
          heavy: true,
          tele: 0.6,
          unblockable: true,
        },
      ],
      run(e) {
        e.at(0.68, () => e.slam(e.pos.clone(), 3.3));
      },
    },
    // el corazón del combate: si choca con un pilar agrietado pierde una pieza de armadura
    embate: {
      big: true,
      manual: true,
      min: 3,
      max: 40,
      first: 1.12,
      track: 0.3,
      turn: 4.2,
      dur: 3.0,
      expose: 0,
      run(e, ctx) {
        e.sfx('charge_boss');
        e.crash = false;
        const H = e.tele('line', e.pos, {
          dir: e.dir,
          len: 17,
          w: 2.5,
          dur: 1.1,
          unblockable: true,
        });
        e.every(0.03, 0.8, 0.03, () => {
          H?.pos?.copy(e.pos);
          H?.dir?.copy(e.dir);
        });
        e.at(1.12, () => {
          e.run0 = e.dir.clone();
          e.hitP = false;
          e.sfx('brute_roar');
        });
      },
      tick(e, dt, T, ctx) {
        if (T < 1.12 || e.crash) {
          return;
        }

        if (T > 2.32) {
          e.finish();
          return;
        }

        const d = e.run0;
        const v = 15.5;
        e.go(d.x * v, d.z * v);

        if (
          !e.hitP &&
          e.area({
            shape: 'circle',
            pos: V3(e.pos.x + d.x * 0.7, 0, e.pos.z + d.z * 0.7),
            r: 1.45,
            dmg: 74,
            heavy: true,
            unblockable: true,
            dir: d,
          }) !== 'miss'
        ) {
          e.hitP = true;
        }

        if ((e.dsT = (e.dsT || 0) - dt) < 0) {
          e.dsT = 0.12;
          ctx.fx?.burst?.('dust', V3(e.pos.x, 0.1, e.pos.z), null, 1.6);
          e.shake(0.12);
        }

        const px = ctx.mech?.pillarAt?.(e.pos, d, e.radius);
        const wall =
          (Math.abs(e.pos.x + d.x) > (ctx.hx ?? ctx.bounds) - 0.5 && d.x * e.pos.x > 0) ||
          (Math.abs(e.pos.z + d.z) > (ctx.hz ?? ctx.bounds) - 0.5 && d.z * e.pos.z > 0);

        if (px || (wall && T > 1.3)) {
          e.crash = true;
          e.go(0, 0);
          e.lunge.copy(d).multiplyScalar(-6);
          e.slam(e.pos.clone(), 3);
          e.shake(1);

          if (px) {
            ctx.mech.crash(e, px);
          }

          e.expose(px ? (e.ward ? 2.2 : 3.5) : 1.6);
          e.finish();
        }
      },
    },
    lluvia: {
      big: true,
      min: 0,
      max: 30,
      first: 0.92,
      turn: 2,
      expose: 1.2,
      cd: [7, 10],
      run(e, ctx) {
        e.at(0.92, () => {
          e.slam(e.pos.clone(), 3);
          const n = 5 + e.phase * 3;

          for (let i = 0; i < n; i++) {
            e.after(i * 0.16, () => {
              const c = e.aim(30, i % 2 ? 0.55 : 0);
              const a = rnd(0, TAU);
              const r = i % 3 ? rnd(1.5, 5.5) : 0;
              e.fall(V3(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r), {
                delay: 1,
                r: 1.7,
                dmg: 56,
                kind: 'rock',
                scale: 1.3,
              });

              if (e.phase > 1 && i % 3 === 0) {
                e.after(1.05, () =>
                  lava(e, ctx, V3(c.x + Math.sin(a) * r, 0.03, c.z + Math.cos(a) * r), 1.7, 4),
                );
              }
            });
          }
        });
      },
    },
    fase: {
      big: true,
      max: 99,
      weight: 0,
      when: () => false,
      first: 1.12,
      turn: 0,
      expose: 0,
      run(e, ctx) {
        const c = e.pos.clone();
        e.sfx('boss_phase');
        e.tele('circle', c, { r: 6, dur: 1.1, unblockable: true });
        e.at(1.12, () => {
          e.trans = 0;
          ctx.fx?.phase?.(c, { element: e.element });
          e.area({
            shape: 'circle',
            pos: c,
            r: 6,
            dmg: 50,
            heavy: true,
            unblockable: true,
          });
          e.shake(1);
          e.slam(c, 3.4);
          ctx.mech?.phase?.(e, e.phase);
        });
      },
    },
  },
};
