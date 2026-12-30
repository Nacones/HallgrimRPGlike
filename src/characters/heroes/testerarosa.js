// TESTERAROSA, personaje de prueba: hacha y escudo. Pelea con las reglas de Hallgrim; cuerpo, equipo y movimientos son suyos.
import { STRIKES } from './shared/captured-strikes.js';
import guerrero, { warriorClips } from './guerrero.js';
import { calm } from './shared/calm.js';
import { flinchClips } from './shared/flinch-clips.js';
import { axeGestures } from './testerarosa-gestos.js';

/** guardia: baja y abierta, el escudo por delante y el hacha en alto, lista para caer */
const IDLE = {
  hip: [-0.015, -0.115, -0.01],
  hipR: [0.05, -0.36, 0],
  spR: [0.07, -0.06, 0.01],
  chR: [0.07, -0.08, 0.02],
  hdR: [-0.09, 0.46, -0.02],
  hR: [-0.5, 1.2, 0.05],
  dR: [-0.2, 0.62, 0.76],
  eR: [-0.75, -0.5, -0.9],
  hL: [0.17, 1.22, 0.4],
  dL: [0, 0, 0],
  eL: [0.95, -0.6, -0.3],
  sN: [0.22, 0.08, 0.97],
  fR: [-0.24, 0, -0.27],
  aR: [0, -0.62],
  kR: [-0.5, 0, 1],
  fL: [0.18, 0, 0.23],
  aL: [0, 0.12],
  kL: [0.3, 0, 1],
};

const CALMA = calm('guerrero', IDLE);

export default {
  ...guerrero,
  id: 'testerarosa',
  /** los clips que hereda usan las muñecas ya medidas de Hallgrim */
  wrists: 'guerrero',
  label: 'Testerarosa',
  title: 'Hierro nuevo',
  mass: 112,
  idle: IDLE,
  relax: {
    ...CALMA.relax,
    hR: [-0.38, 0.98, 0.1],
    dR: [-0.14, -0.5, 0.84],
    hL: [0.36, 1.05, 0.2],
    sN: [0.68, 0.06, 0.72],
  },
  clips: {
    ...warriorClips(IDLE),
    ...flinchClips(IDLE, { heft: 1.1 }),
    ...CALMA.clips,
    ...axeGestures(IDLE),
    ...STRIKES.testerarosa(IDLE),
  },
  arcs: {},
  arms: {
    carry: { R: [-0.25, 0.1, 0.05] },
    run: {
      hR: [-0.43, 1.02, -0.02],
      eR: [-0.55, -0.25, -1],
      dR: [-0.25, 0.7, 0.62],
      hL: [0.3, 1.17, 0.29],
      eL: [0.75, -0.75, -0.6],
    },
  },
  loco: {
    armSwing: 1.45,
    armSwingL: 0.8,
    lean: 1.05,
    bounce: 1.6,
    twist: 1.75,
    idleGain: 1.1,
    sprint: { clip: 'sprint', tilt: 0.6 },
  },
  breath: 1.25,
  weight: 1.6,
  /** el filo empieza donde acaba el mango */
  weapon: () => ({ blade: [0.34, 0.74] }),
  clothKinds: {
    // bolsa, cuerno, cuchillo y vaina: pesan, golpean el muslo y vuelven
    cuelga: {
      cone: -0.1,
      up: 0.2,
      stiff: 0.09,
      damp: 0.93,
      wind: 0.05,
      g: 13,
      caps: [
        ['ulR', 'llR', 0.15, 0.11],
        ['ulL', 'llL', 0.15, 0.11],
      ],
    },
    correa: {
      cone: 0.1,
      up: 0.15,
      stiff: 0.05,
      damp: 0.91,
      wind: 0.3,
      g: 11,
      caps: [
        ['ulR', 'llR', 0.17, 0.13],
        ['ulL', 'llL', 0.17, 0.13],
      ],
    },
    barba: {
      cone: 0.5,
      up: 0.25,
      stiff: 0.09,
      damp: 0.92,
      wind: 0.3,
      g: 11,
      caps: [['chest', 'neck', 0.19, 0.13]],
    },
  },
};
