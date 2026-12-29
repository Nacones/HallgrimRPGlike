// Huskarl (tier 2): guardia del túmulo. Muro de escudo, estocadas largas y embestida de escudo.
import { K, V3 } from '../shared/foe-kit.js';
import { ENEMIES } from '../../data/enemies-data.js';

const I = {
  hip: [0, -0.09, -0.02],
  hipR: [0.06, -0.32, 0],
  spR: [0.1, -0.08, 0],
  chR: [0.1, -0.1, 0],
  hdR: [-0.12, 0.42, 0],
  hR: [-0.38, 1.12, 0.0],
  dR: [0.1, 0.06, 1],
  eR: [-1, 0.15, -0.7],
  hL: [0.17, 1.17, 0.4],
  eL: [1, -0.55, -0.1],
  sN: [-0.02, 0.04, 1],
  fL: [0.14, 0, 0.24],
  aL: [0, 0.12],
  kL: [0.25, 0, 1],
  fR: [-0.17, 0, -0.24],
  aR: [0, -0.75],
  kR: [-0.55, 0, 1],
};

export default {
  id: 'huskarl',
  tier: 2,
  type: {
    label: 'Huskarl',
    hp: 130,
    speed: 2.9,
    walk: 1.35,
    radius: 0.5,
    height: 2.15,
    scale: 1.12,
    mass: 1.6,
    poiseMax: 60,
    ring: 3.5,
    reach: 3.2,
    cool: [0.9, 1.9],
    turn: 6,
    emI: 2.3,
    rim: 0.55,
    rimC: 0x9fb0c8,
    stop: 1.45,
  },
  data: ENEMIES.huskarl,
  body: { h: 1.0, r: 0.15, a: 0.6, w: 0.22, k: 1.1 },
  idle: I,
  gait: 'medio',
  chain: { thrust: 1, thrust2: 0.8, bash: 1, riposte: 1 },
  crk: 0,
  variants: [
    { skip: ['boar'] },
    {
      skip: ['hair'],
      tint: {
        fur: [0.5, 0.5, 0.55],
        body: [0.8, 0.85, 1],
        metal: [0.75, 0.78, 0.9],
        shield: [0.55, 0.75, 1.35],
      },
    },
    {
      skip: ['boar'],
      tint: {
        hair: [1.9, 2.6, 3.2],
        fur: [1.35, 1.3, 1.2],
        shield: [0.7, 1.25, 0.6],
      },
    },
  ],
  cuts: ['head', 'uaR', 'uaL', 'ulR', 'ulL', 'spine'],
  rag: {
    mass: 88,
    tools: { R: 1.2 },
    toolMass: 0.018,
    radii: { torso: 0.135 * 1.12, pelvis: 0.13 * 1.12 },
  },
  anat: { com: 0.4 },
  lod: 0.062,
  blade: [1.05, 1.46],
  guard: { arc: 2.2, hits: 5, down: 1.7 },
  clips: {
    thrust: {
      dur: 1.15,
      keys: [
        K(0, I),
        K(
          0.3,
          {
            hip: [0, -0.13, -0.16],
            hipR: [0.04, -0.55, 0],
            spR: [0.04, -0.2, 0],
            chR: [0.02, -0.35, 0],
            hdR: [-0.1, 0.95, 0],
            hR: [-0.42, 1.24, -0.32],
            dR: [0.12, 0.0, 1],
            hL: [0.2, 1.2, 0.42],
            fL: [0.14, 0, 0.3],
          },
          'out',
        ),
        K(0.46, { hip: [0, -0.14, -0.19], hR: [-0.42, 1.26, -0.38] }),
        K(
          0.56,
          {
            hip: [0, -0.2, 0.2],
            hipR: [0.18, 0.2, 0],
            spR: [0.18, 0.18, 0],
            chR: [0.14, 0.35, 0],
            hdR: [-0.3, -0.45, 0],
            hR: [-0.12, 1.22, 0.66],
            dR: [0.04, -0.03, 1],
            eR: [-1, -0.2, -0.4],
            hL: [0.42, 1.05, 0.12],
            sN: [0.75, 0, 0.65],
            fL: [0.15, 0, 0.56],
            fR: [-0.17, 0, -0.36],
            aR: [0.55, -0.5],
          },
          'in',
        ),
        K(0.68, { hR: [-0.1, 1.21, 0.69] }, 'out'),
        K(0.82, { hR: [-0.16, 1.18, 0.5] }),
        K(1.15, I),
      ],
    },
    thrust2: {
      dur: 1.6,
      keys: [
        K(0, I),
        K(
          0.26,
          {
            hip: [0, -0.13, -0.14],
            hipR: [0.04, -0.5, 0],
            chR: [0.02, -0.3, 0],
            hdR: [-0.1, 0.85, 0],
            hR: [-0.42, 1.24, -0.3],
          },
          'out',
        ),
        K(0.42, { hR: [-0.42, 1.26, -0.35] }),
        K(
          0.52,
          {
            hip: [0, -0.18, 0.14],
            hipR: [0.15, 0.12, 0],
            spR: [0.15, 0.12, 0],
            chR: [0.12, 0.3, 0],
            hdR: [-0.25, -0.35, 0],
            hR: [-0.13, 1.2, 0.62],
            eR: [-1, -0.2, -0.4],
            fL: [0.15, 0, 0.46],
          },
          'in',
        ),
        K(0.62, {}, 'lin'),
        K(
          0.86,
          {
            hip: [0, -0.16, -0.02],
            hipR: [0.06, -0.35, 0],
            chR: [0.02, -0.32, 0],
            hdR: [-0.1, 0.65, 0],
            hR: [-0.42, 1.4, -0.28],
            dR: [0.08, -0.12, 1],
          },
          'io',
        ),
        K(
          0.98,
          {
            hip: [0, -0.24, 0.24],
            hipR: [0.22, 0.25, 0],
            spR: [0.25, 0.2, 0],
            chR: [0.2, 0.38, 0],
            hdR: [-0.42, -0.5, 0],
            hR: [-0.08, 1.06, 0.68],
            dR: [0.02, -0.18, 1],
            fL: [0.15, 0, 0.62],
            fR: [-0.17, 0, -0.3],
            aR: [0.6, -0.5],
          },
          'in',
        ),
        K(1.1, {}, 'lin'),
        K(1.6, I),
      ],
    },
    // se encoge tras el escudo y embiste
    bash: {
      dur: 1.35,
      keys: [
        K(0, I),
        K(
          0.3,
          {
            hip: [0, -0.24, -0.16],
            hipR: [0.25, -0.35, 0],
            spR: [0.25, -0.05, 0],
            chR: [0.2, -0.1, 0],
            hdR: [-0.4, 0.4, 0],
            hL: [0.1, 1.1, 0.3],
            sN: [0, 0.12, 1],
            hR: [-0.44, 1.0, -0.2],
            fL: [0.15, 0, 0.3],
            fR: [-0.18, 0, -0.3],
          },
          'out',
        ),
        K(0.58, { hip: [0, -0.27, -0.2] }),
        K(
          0.66,
          {
            hip: [0, -0.16, 0.16],
            hipR: [0.3, 0.1, 0],
            spR: [0.2, 0.1, 0],
            chR: [0.12, 0.25, 0],
            hdR: [-0.4, -0.25, 0],
            hL: [0.06, 1.2, 0.6],
            sN: [0, 0.08, 1],
            fL: [0.15, 0, 0.5],
            fR: [-0.18, 0, -0.34],
            aR: [0.7, -0.3],
          },
          'in',
        ),
        K(0.95, { hip: [0, -0.15, 0.15] }),
        K(1.35, I),
      ],
    },
    // contragolpe tras cubrirse: barrido con el asta
    riposte: {
      dur: 1.2,
      keys: [
        K(0, I),
        K(
          0.28,
          {
            hip: [0, -0.14, -0.08],
            hipR: [0.05, -0.6, 0],
            spR: [0.05, -0.3, 0],
            chR: [0.05, -0.5, 0],
            hdR: [-0.1, 1.2, 0],
            hR: [-0.62, 1.25, -0.22],
            dR: [-0.8, 0.15, -0.45],
            eR: [-1, 0.2, -0.3],
          },
          'out',
        ),
        K(0.42, { hR: [-0.6, 1.28, -0.28] }),
        K(
          0.54,
          {
            hip: [0, -0.18, 0.1],
            hipR: [0.12, 0.3, 0],
            spR: [0.12, 0.25, 0],
            chR: [0.1, 0.5, 0],
            hdR: [-0.2, -0.8, 0],
            hR: [-0.05, 1.12, 0.6],
            dR: [0.45, -0.12, 1],
            eR: [-1, -0.1, -0.1],
            hL: [0.45, 1.05, 0.0],
            sN: [0.9, 0, 0.4],
          },
          'in',
        ),
        K(0.66, { chR: [0.1, 0.75, 0], hR: [0.2, 1.12, 0.5], dR: [1, -0.05, 0.25] }, 'out'),
        K(1.2, I),
      ],
    },
  },
  attacks: {
    thrust: {
      max: 3.4,
      first: 0.56,
      track: 0.16,
      hits: [{ t: 0.56, shape: 'line', len: 3.3, w: 0.9, dmg: 20 }],
      lunge: [{ t: 0.5, v: 3.5 }],
      guard: true,
    },
    thrust2: {
      max: 3.3,
      weight: 0.8,
      first: 0.52,
      hits: [
        { t: 0.52, shape: 'line', len: 3.1, w: 0.9, dmg: 14 },
        { t: 0.98, shape: 'line', len: 3.4, w: 0.9, dmg: 18 },
      ],
      lunge: [
        { t: 0.46, v: 2.5 },
        { t: 0.92, v: 4 },
      ],
      turnBetween: 4,
    },
    riposte: {
      max: 2.7,
      weight: 0.8,
      hits: [{ t: 0.54, range: 2.9, arc: 2.7, dmg: 18 }],
    },
    // EMBESTIDA DE ESCUDO: línea dorada, se puede parar
    bash: {
      min: 3,
      max: 7.5,
      cd: [6, 10],
      weight: 1.6,
      first: 0.64,
      track: 0.2,
      dur: 1.5,
      guard: true,
      run(e) {
        e.bh = 0;
        e.at(0.02, () => {
          e.bt = e.tele('line', V3(e.pos.x, 0, e.pos.z), {
            len: 7.2,
            w: 1.9,
            // la marca dura lo que dura la carrera
            dur: 1,
          });
        });
        e.at(0.64, () => {
          e.bd = e.dir.clone();
          e.sfx('shieldrush');
        });
      },
      tick(e, dt, T) {
        if (T < 0.42 && e.bt) {
          e.bt.pos.x = e.pos.x;
          e.bt.pos.z = e.pos.z;
          e.bt.dir.copy(e.dir);
        }

        if (T < 0.64 || T > 1.06 || !e.bd) {
          return;
        }

        e.go(e.bd.x * 13, e.bd.z * 13);

        if (!e.bh) {
          const r = e.area({
            shape: 'circle',
            pos: V3(e.pos.x, 0, e.pos.z).addScaledVector(e.bd, 0.6),
            dir: e.bd,
            r: 0.95,
            dmg: 26,
            heavy: true,
          });

          if (r !== 'miss') {
            e.bh = 1;
            e.bd = null;
          }
        }
      },
    },
  },
};
