// BERSERKER (tier 3): delgado, veloz, dos hachas. Salto aniquilador, torbellino que persigue y furia bajo 40 %.
import { FOES } from '../../data/foes-data.js';
import { K, V3 } from '../shared/foe-kit.js';

const I = {
  hip: [0, -0.13, 0],
  hipR: [0.1, 0.18, 0],
  spR: [0.15, 0.02, 0],
  chR: [0.12, -0.14, 0],
  hdR: [-0.36, 0, 0.06],
  hR: [-0.48, 0.86, 0.26],
  dR: [-0.3, 0.35, 1],
  eR: [-1, 0.0, -0.7],
  hL: [0.46, 1.0, 0.38],
  dL: [0.25, 0.5, 1],
  eL: [1, 0, -0.6],
  fR: [-0.21, 0, -0.2],
  aR: [0, -0.45],
  kR: [-0.4, 0, 1],
  fL: [0.18, 0, 0.2],
  aL: [0, 0.2],
  kL: [0.3, 0, 1],
};
// salto: agazapado -> vuelo con las hachas atras de la cabeza -> hachazo doble que se queda clavado. o = desfase, j = carga
const leapKeys = (o, j) => [
  K(
    o + j * 0.55,
    {
      hip: [0, -0.42, -0.1],
      hipR: [0.55, 0.05, 0],
      spR: [0.35, 0, 0],
      chR: [0.3, 0, 0],
      hdR: [-0.85, 0, 0],
      hR: [-0.52, 0.62, -0.32],
      dR: [-0.3, -0.1, -1],
      eR: [-1, 0.2, -0.5],
      hL: [0.52, 0.62, -0.32],
      dL: [0.3, -0.1, -1],
      eL: [1, 0.2, -0.5],
      fR: [-0.2, 0, -0.24],
      aR: [0.25, -0.3],
      fL: [0.2, 0, 0.12],
      aL: [0, 0.25],
    },
    'out',
  ),
  K(o + j * 0.93, {
    hip: [0, -0.47, -0.08],
    hipR: [0.62, 0.03, 0],
    hR: [-0.5, 0.6, -0.4],
    hL: [0.5, 0.6, -0.4],
  }),
  K(
    o + j + 0.06,
    {
      hip: [0, 0.06, 0.08],
      hipR: [0.15, 0, 0],
      spR: [-0.1, 0, 0],
      chR: [-0.2, 0, 0],
      hdR: [-0.3, 0, 0],
      hR: [-0.42, 1.5, 0.25],
      dR: [-0.1, 1, 0.3],
      hL: [0.42, 1.5, 0.25],
      dL: [0.1, 1, 0.3],
      fR: [-0.15, 0.02, -0.36],
      aR: [1.0, -0.1],
      fL: [0.15, 0.12, -0.1],
      aL: [0.6, 0.1],
    },
    'out',
  ),
  K(o + j + 0.24, {
    hip: [0, 0.12, 0],
    hipR: [-0.12, 0, 0],
    spR: [-0.25, 0, 0],
    chR: [-0.38, 0, 0],
    hdR: [0.1, 0, 0],
    hR: [-0.26, 1.86, -0.12],
    dR: [0.05, 0.35, -1],
    eR: [-1, 0.3, 0.2],
    hL: [0.26, 1.86, -0.12],
    dL: [-0.05, 0.35, -1],
    eL: [1, 0.3, 0.2],
    fR: [-0.2, 0.42, -0.22],
    aR: [0.7, 0],
    kR: [-0.4, 0.4, 1],
    fL: [0.2, 0.5, 0.16],
    aL: [0.2, 0],
    kL: [0.4, 0.5, 1],
  }),
  K(o + j + 0.38, {
    hip: [0, 0.1, 0.02],
    chR: [-0.42, 0, 0],
    hR: [-0.24, 1.88, -0.18],
    hL: [0.24, 1.88, -0.18],
    fR: [-0.24, 0.2, -0.2],
    fL: [0.24, 0.22, 0.3],
  }),
  K(
    o + j + 0.47,
    {
      hip: [0, -0.44, 0.12],
      hipR: [0.45, 0, 0],
      spR: [0.34, 0, 0],
      chR: [0.3, 0, 0],
      hdR: [-0.8, 0, 0],
      hR: [-0.2, 0.5, 0.66],
      dR: [0.08, -0.3, 1],
      eR: [-1, 0.1, -0.2],
      hL: [0.2, 0.5, 0.66],
      dL: [-0.08, -0.3, 1],
      eL: [1, 0.1, -0.2],
      fR: [-0.27, 0, -0.3],
      aR: [0.5, -0.3],
      kR: [-0.5, 0, 1],
      fL: [0.26, 0, 0.32],
      aL: [0, 0.25],
      kL: [0.5, 0, 1],
    },
    'in',
  ),
];
const stuck = (t, end) => [
  K(t + 0.1, { hip: [0, -0.4, 0.1], hR: [-0.2, 0.54, 0.64], hL: [0.2, 0.54, 0.64] }, 'out'),
  K(t + 0.5, {
    hip: [0, -0.44, 0.08],
    spR: [0.4, 0, 0],
    hdR: [-0.35, 0.1, 0.1],
  }),
  K(t + 0.72, {
    hip: [0, -0.36, -0.06],
    hipR: [0.4, 0, 0],
    chR: [0.2, -0.1, 0],
    hdR: [-0.5, 0, 0],
    hR: [-0.26, 0.66, 0.5],
    dR: [0.05, 0, 1],
    hL: [0.28, 0.7, 0.5],
    dL: [0, 0.1, 1],
  }),
  K(end, I),
];
const SPIN0 = 0.8;
const SPIN1 = 2.95;
const steps = [];

for (let t = SPIN0, i = 0; t < SPIN1 - 0.05; t += 0.17, i++) {
  const a = i % 2;
  steps.push(
    K(
      t + 0.12,
      {
        hip: [a ? 0.05 : -0.05, -0.2 - (a ? 0.03 : 0), 0.03],
        spR: [0.12, 0.05, a ? 0.07 : -0.07],
        hR: [-0.7, 1.14 + (a ? 0.08 : -0.05), 0.18],
        hL: [0.7, 1.1 + (a ? -0.05 : 0.08), -0.18],
        fR: [-0.2, a ? 0.1 : 0, a ? 0.1 : -0.12],
        fL: [0.2, a ? 0 : 0.1, a ? -0.12 : 0.1],
      },
      'lin',
    ),
  );
}

const clips = {
  // tres hachazos: derecha, izquierda y (tarde) los dos
  tajos: {
    dur: 1.85,
    keys: [
      K(0, I),
      K(
        0.24,
        {
          hip: [-0.02, -0.13, -0.1],
          hipR: [0.08, -0.38, 0],
          spR: [0.08, -0.2, 0],
          chR: [0, -0.45, -0.1],
          hdR: [-0.2, 0.85, 0],
          hR: [-0.44, 1.6, -0.16],
          dR: [0.05, 0.55, -1],
          eR: [-1, 0.2, -0.2],
          hL: [0.28, 1.1, 0.52],
          dL: [0.3, 0.7, 1],
        },
        'out',
      ),
      K(0.34, { hR: [-0.42, 1.66, -0.22] }),
      K(
        0.42,
        {
          hip: [0.02, -0.26, 0.18],
          hipR: [0.3, 0.3, 0],
          spR: [0.38, 0.15, 0],
          chR: [0.35, 0.35, 0.05],
          hdR: [-0.6, -0.5, 0],
          hR: [0.04, 0.82, 0.68],
          dR: [0.35, -0.35, 1],
          hL: [0.5, 1.4, -0.12],
          dL: [0, 0.6, -1],
          eL: [1, 0.2, -0.2],
          fL: [0.18, 0, 0.46],
          fR: [-0.2, 0, -0.3],
          aR: [0.4, -0.3],
        },
        'in',
      ),
      K(
        0.53,
        {
          hR: [0.22, 0.58, 0.42],
          dR: [0.8, -0.4, 0.6],
          hL: [0.44, 1.6, -0.2],
          chR: [0.3, 0.5, 0.08],
        },
        'out',
      ),
      K(
        0.68,
        {
          hip: [-0.02, -0.28, 0.2],
          hipR: [0.3, -0.28, 0],
          spR: [0.4, -0.15, 0],
          chR: [0.35, -0.35, -0.05],
          hdR: [-0.6, 0.5, 0],
          hL: [-0.04, 0.8, 0.7],
          dL: [-0.35, -0.35, 1],
          hR: [-0.44, 1.1, -0.02],
          dR: [-0.4, 0.6, -0.6],
          fR: [-0.18, 0, 0.44],
          aR: [0, -0.1],
          fL: [0.2, 0, -0.26],
          aL: [0.45, 0.2],
        },
        'in',
      ),
      K(0.78, { hL: [-0.24, 0.6, 0.4], dL: [-0.8, -0.4, 0.6], hR: [-0.5, 1.3, -0.1] }, 'out'),
      K(
        1.02,
        {
          hip: [0, 0.02, -0.06],
          hipR: [-0.08, 0, 0],
          spR: [-0.18, 0, 0],
          chR: [-0.32, 0, 0],
          hdR: [-0.05, 0, 0],
          hR: [-0.26, 1.84, -0.08],
          dR: [0, 0.5, -1],
          hL: [0.26, 1.84, -0.08],
          dL: [0, 0.5, -1],
          fL: [0.2, 0, 0.02],
          aL: [0, 0.2],
        },
        'out',
      ),
      K(1.12, {
        hip: [0, 0.03, -0.1],
        chR: [-0.38, 0, 0],
        hR: [-0.25, 1.86, -0.14],
        hL: [0.25, 1.86, -0.14],
      }),
      K(
        1.2,
        {
          hip: [0, -0.34, 0.2],
          hipR: [0.34, 0, 0],
          spR: [0.33, 0, 0],
          chR: [0.28, 0, 0],
          hdR: [-0.75, 0, 0],
          hR: [-0.17, 0.62, 0.7],
          dR: [0.1, -0.3, 1],
          hL: [0.17, 0.62, 0.7],
          dL: [-0.1, -0.3, 1],
          fL: [0.22, 0, 0.5],
          fR: [-0.24, 0, -0.26],
          aR: [0.5, -0.3],
        },
        'in',
      ),
      K(1.3, { hR: [-0.17, 0.67, 0.67], hL: [0.17, 0.67, 0.67] }, 'out'),
      K(1.48, { hip: [0, -0.32, 0.18] }),
      K(1.85, I),
    ],
  },
  // tijera: brazos abiertos y cruce
  tijera: {
    dur: 1.35,
    keys: [
      K(0, I),
      K(
        0.34,
        {
          hip: [0, -0.2, -0.16],
          hipR: [0, 0, 0],
          spR: [-0.05, 0, 0],
          chR: [-0.32, 0, 0],
          hdR: [-0.15, 0, 0],
          hR: [-0.74, 1.28, -0.16],
          dR: [-1, 0.35, -0.5],
          eR: [-1, 0.2, -0.6],
          hL: [0.74, 1.28, -0.16],
          dL: [1, 0.35, -0.5],
          eL: [1, 0.2, -0.6],
        },
        'out',
      ),
      K(0.52, {
        hip: [0, -0.24, -0.18],
        chR: [-0.38, 0, 0],
        hR: [-0.72, 1.32, -0.26],
        hL: [0.72, 1.32, -0.26],
      }),
      K(
        0.6,
        {
          hip: [0, -0.24, 0.22],
          hipR: [0.25, 0, 0],
          spR: [0.3, 0, 0],
          chR: [0.32, 0, 0],
          hdR: [-0.5, 0, 0],
          hR: [-0.02, 1.12, 0.66],
          dR: [0.75, -0.05, 0.8],
          eR: [-1, -0.1, -0.2],
          hL: [0.04, 0.98, 0.68],
          dL: [-0.75, -0.05, 0.8],
          eL: [1, -0.1, -0.2],
          fL: [0.18, 0, 0.5],
          fR: [-0.2, 0, -0.34],
          aR: [0.45, -0.3],
        },
        'in',
      ),
      K(
        0.7,
        {
          hR: [0.2, 1.02, 0.5],
          dR: [1, -0.1, 0.15],
          hL: [-0.18, 0.88, 0.52],
          dL: [-1, -0.1, 0.15],
        },
        'out',
      ),
      K(0.92, { hip: [0, -0.22, 0.18] }),
      K(1.35, I),
    ],
  },
  salto: {
    dur: 2.0,
    keys: [K(0, I), ...leapKeys(0, 0.53), ...stuck(1.0, 2.0)],
  },
  saltoDoble: {
    dur: 2.95,
    keys: [
      K(0, I),
      ...leapKeys(0, 0.53),
      K(1.12, { hip: [0, -0.38, 0.06] }, 'out'),
      ...leapKeys(1.0, 0.48),
      ...stuck(1.95, 2.95),
    ],
  },
  torbellino: {
    dur: 4.1,
    keys: [
      K(0, I),
      K(
        0.4,
        {
          hip: [-0.04, -0.32, -0.04],
          hipR: [0.2, -0.5, 0],
          spR: [0.2, -0.3, 0],
          chR: [0.15, -0.55, 0],
          hdR: [-0.3, 1.1, 0],
          hR: [-0.62, 0.95, -0.34],
          dR: [-0.8, 0.05, -0.8],
          hL: [-0.02, 1.02, 0.5],
          dL: [-0.9, 0.1, 0.4],
          eL: [1, 0.1, 0.2],
          fL: [0.24, 0, 0.26],
          fR: [-0.26, 0, -0.24],
        },
        'out',
      ),
      K(0.7, {
        hip: [-0.05, -0.36, -0.06],
        chR: [0.15, -0.7, 0],
        hR: [-0.55, 0.95, -0.44],
      }),
      K(
        SPIN0,
        {
          hip: [0, -0.2, 0.03],
          hipR: [0.05, 0, 0],
          spR: [0.12, 0, 0],
          chR: [0.05, 0.1, 0],
          hdR: [-0.25, 0.3, 0],
          hR: [-0.7, 1.12, 0.18],
          dR: [-1, 0.02, 0.25],
          eR: [-1, 0.2, -0.4],
          hL: [0.7, 1.12, -0.18],
          dL: [1, 0.02, -0.25],
          eL: [1, 0.2, -0.4],
        },
        'in',
      ),
      ...steps,
      // mareado: tropieza y se apoya
      K(
        3.15,
        {
          hip: [0.14, -0.26, 0.12],
          hipR: [0.3, 0.2, -0.1],
          spR: [0.3, 0.1, -0.12],
          chR: [0.25, 0.1, -0.14],
          hdR: [0.3, -0.2, -0.25],
          hR: [-0.4, 0.7, 0.35],
          dR: [-0.2, -0.5, 1],
          hL: [0.6, 0.85, 0.1],
          dL: [0.7, -0.4, 0.5],
          fL: [0.38, 0, 0.3],
          fR: [-0.12, 0, -0.1],
        },
        'out',
      ),
      K(3.45, {
        hip: [-0.08, -0.3, 0.1],
        hipR: [0.3, -0.1, 0.1],
        spR: [0.35, 0, 0.1],
        chR: [0.3, -0.05, 0.12],
        hdR: [0.4, 0.2, 0.28],
        hR: [-0.42, 0.56, 0.38],
        hL: [0.45, 0.62, 0.36],
        dL: [0.2, -0.6, 1],
      }),
      K(3.75, { hip: [0.03, -0.26, 0.05], hdR: [0.2, -0.1, -0.15] }),
      K(4.1, I),
    ],
  },
  rugido: {
    dur: 1.7,
    keys: [
      K(0, I),
      K(
        0.4,
        {
          hip: [0, -0.4, -0.05],
          hipR: [0.4, 0, 0],
          spR: [0.35, 0, 0],
          chR: [0.3, 0, 0],
          hdR: [-0.2, 0, 0],
          hR: [-0.22, 0.7, 0.42],
          dR: [0.6, 0.3, 0.7],
          hL: [0.22, 0.76, 0.44],
          dL: [-0.6, 0.3, 0.7],
        },
        'out',
      ),
      K(0.55, { hip: [0, -0.43, -0.05] }),
      K(
        0.7,
        {
          hip: [0, -0.08, 0.1],
          hipR: [-0.16, 0, 0],
          spR: [-0.32, 0, 0],
          chR: [-0.5, 0, 0],
          hdR: [-0.75, 0, 0],
          hR: [-0.72, 1.22, -0.12],
          dR: [-0.6, 1, -0.1],
          eR: [-1, -0.2, -0.6],
          hL: [0.72, 1.22, -0.12],
          dL: [0.6, 1, -0.1],
          eL: [1, -0.2, -0.6],
          fL: [0.27, 0, 0.2],
          fR: [-0.28, 0, -0.2],
        },
        'snap',
      ),
      ...[0.8, 0.88, 0.96, 1.04, 1.12, 1.2, 1.28].map((t, i) =>
        K(
          t,
          {
            hdR: [-0.75, i % 2 ? 0.07 : -0.07, i % 2 ? 0.05 : -0.05],
            hR: [-0.72, 1.22 + (i % 2 ? 0.025 : 0), -0.12],
            hL: [0.72, 1.22 + (i % 2 ? 0 : 0.025), -0.12],
          },
          'lin',
        ),
      ),
      K(1.7, I),
    ],
  },
};

const land = (e, p, r, dmg) => {
  e.area({ shape: 'circle', pos: p, r, dmg, heavy: true, unblockable: true });
  e.slam(p, r);
  e.sfx('slam_huge', p);
};

const endWhirl = (e) => {
  e.whirlFx?.end?.();
  e.whirlFx = null;
};

export default {
  id: 'berserker',
  tier: 3,
  type: {
    label: 'Berserker',
    hp: 300,
    speed: 4.7,
    walk: 2.1,
    radius: 0.5,
    height: 2.15,
    scale: 1.1,
    mass: 1.5,
    poiseMax: 90,
    ring: 4.2,
    reach: 2.7,
    cool: [0.35, 0.9],
    big: [2.2, 4],
    turn: 8,
    emI: 2.4,
    rim: 0.55,
    rimC: 0xc26a40,
    stop: 1.1,
  },
  data: FOES.berserker,
  variants: [
    {},
    { tint: { pelt: [2.1, 2.1, 2.2], body: [0.95, 0.9, 0.9] } },
    { tint: { pelt: [1.5, 0.9, 0.6], gear: [1.3, 0.8, 0.7] } },
  ],
  body: { h: 1.02, r: 0.13, a: 0.63, w: 0.21, k: 0.95 },
  idle: I,
  clips,
  chain: {
    tajos: 0.8,
    tijera: 1,
    salto: 0.6,
    saltoDoble: 0.6,
    torbellino: 0,
    rugido: 0.6,
  },
  gait: {
    a: 0.66,
    b: 0.46,
    d0: 0.6,
    d1: 0.4,
    run: 3,
    lift: 0.15,
    crouch: 0.05,
    sway: 0.035,
    yaw: 0.18,
    roll: 0.06,
    bob: 0.026,
    arm: 0.16,
    lean: 0.085,
    hit: 0.035,
    w: 0.85,
  },
  cuts: ['head', 'uaR', 'uaL', 'ulR', 'ulL', 'spine'],
  rag: {
    mass: 82,
    tools: { R: 0.5, L: 0.5 },
    toolMass: 0.016,
    radii: { torso: 0.13, pelvis: 0.12 },
  },
  anat: { com: 0.4, spring: 1.2 },
  crk: 0,
  blade: [0.24, 0.55],
  bladeL: [0.24, 0.55],
  ai: 'melee',
  phases: [0.4],
  onSpawn(e) {
    e.fury = false;
    e.roar = false;
  },
  onPhase(e) {
    e.fury = true;
    e.roar = true;
    e.cool = 0;
    e.c = {
      ...e.c,
      speed: e.c.speed * 1.22,
      cool: [0.2, 0.7],
      big: [1.8, 3.2],
    };

    if (['move', 'attack', 'recover', 'hurt'].includes(e.state)) {
      e.startAttack('rugido');
    }
  },
  onUpdate(e) {
    if (e.whirlFx && e.casting !== 'torbellino') {
      endWhirl(e);
    }
  },
  onDeath: endWhirl,
  brain(e, ctx) {
    if (e.roar) {
      return 'rugido';
    }
  },
  attacks: {
    tajos: {
      max: 2.7,
      weight: 1,
      hits: [
        { t: 0.42, range: 2.4, arc: 2, dmg: 24 },
        { t: 0.68, range: 2.4, arc: 2, dmg: 24 },
        { t: 1.2, range: 2.6, arc: 1.6, dmg: 34, heavy: true },
      ],
      lunge: [
        { t: 0.33, v: 5 },
        { t: 0.59, v: 5 },
        { t: 1.12, v: 6 },
      ],
      track: 0.12,
    },
    tijera: {
      max: 3.4,
      weight: 0.8,
      hits: [{ t: 0.6, range: 2.6, arc: 2.6, dmg: 32, heavy: true }],
      lunge: [{ t: 0.5, v: 9 }],
    },
    salto: {
      big: true,
      min: 1.8,
      max: 11,
      cd: [5, 8],
      weight: 1.2,
      first: 1.0,
      turn: 7,
      track: 0.4,
      expose: 1.3,
      when: (e) => !e.fury,
      run(e) {
        e.sfx('leap');
        const p = e.aim(10.5, 0.15);
        e.at(0.12, () => {
          p.copy(e.aim(10.5, 0.15));
          e.tele('circle', p, { r: 2.7, dur: 0.88, unblockable: true });
          e.jump(p, 0.55, 1.0, 2.6);
        });
        e.at(1.0, () => land(e, p, 2.7, 68));
      },
    },
    saltoDoble: {
      big: true,
      min: 1.5,
      max: 12,
      cd: [4, 6],
      weight: 1.4,
      phase: 1,
      first: 1.0,
      turn: 8,
      track: 0.3,
      expose: 1.5,
      run(e) {
        e.sfx('leap');
        const p = V3();
        const q = V3();
        e.at(0.12, () => {
          p.copy(e.aim(10.5, 0.15));
          e.tele('circle', p, { r: 2.5, dur: 0.88, unblockable: true });
          e.jump(p, 0.55, 1.0, 2.6);
        });
        e.at(1.0, () => land(e, p, 2.5, 58));
        e.at(1.15, () => {
          q.copy(e.aim(10.5, 0.1));
          e.face(Math.atan2(q.x - e.pos.x, q.z - e.pos.z));
          e.sfx('leap');
          e.tele('circle', q, { r: 3, dur: 0.8, unblockable: true });
          e.jump(q, 1.5, 1.95, 2.9);
        });
        e.at(1.95, () => land(e, q, 3, 68));
      },
    },
    torbellino: {
      big: true,
      min: 0,
      max: 7,
      cd: [8, 12],
      weight: 1,
      first: SPIN0,
      track: 0,
      turn: 0,
      expose: 1.7,
      run(e, ctx) {
        e.sfx('whirl');
        const T = e.tele('circle', e.pos, {
          r: 2.3,
          // lo acompaña hasta que deja de girar
          dur: SPIN1,
          unblockable: true,
        });
        e.whirlT = T;
        e.vx = e.vz = 0;
        e.at(SPIN0, () => {
          e.whirlFx = ctx.fx?.whirl?.(e.root, { element: e.element, r: 2.2 }) || null;
        });
        e.every(SPIN0, SPIN1, 0.42, () => {
          e.area({
            shape: 'circle',
            pos: e.pos,
            r: 2.2,
            dmg: 54,
            heavy: true,
            unblockable: true,
          });
          e.sfx('enemy_swing');
        });
        e.at(SPIN1, () => endWhirl(e));
      },
      // gira y persigue: acelera despacio, se le puede correr en curva (mas lento que el heroe)
      tick(e, dt, T, ctx) {
        e.whirlT?.pos?.copy(e.pos);

        if (T < SPIN0) {
          return;
        }

        if (T > SPIN1) {
          return;
        }

        const w = 17 * Math.min(1, (T - SPIN0) * 4 + 0.4) * (T > SPIN1 - 0.3 ? 0.6 : 1);
        e.ry -= w * dt;
        const p = ctx.player.pos;
        const x = p.x - e.pos.x;
        const z = p.z - e.pos.z;
        const l = Math.hypot(x, z) || 1;
        const v = e.fury ? 5.4 : 4.7;
        const k = 1 - Math.exp(-dt * 2.6);
        e.vx += ((x / l) * v - e.vx) * k;
        e.vz += ((z / l) * v - e.vz) * k;
        e.go(l < 0.7 ? 0 : e.vx, l < 0.7 ? 0 : e.vz);
      },
    },
    rugido: {
      big: true,
      max: 99,
      weight: 0,
      when: (e) => false,
      first: 0.7,
      expose: 0,
      run(e) {
        const p = e.pos.clone();
        e.sfx('berserker_roar');
        e.tele('circle', p, { r: 3.4, dur: 0.7, unblockable: true });
        e.at(0.7, () => {
          e.roar = false;
          e.area({
            shape: 'circle',
            pos: p,
            r: 3.4,
            dmg: 45,
            heavy: true,
            unblockable: true,
          });
          e.ctx.fx?.nova?.(p, {
            element: e.element || 'fuego',
            r: 3.4,
            dur: 0.45,
          });
          e.shake(0.5);
        });
      },
    },
  },
};
