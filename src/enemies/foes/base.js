// Enemigos base: draugr (melee), brujo arquero (archer) y coloso (brute).
import { atEdge } from '../../core/area.js';
import { K, V3, rnd, deaths, getups } from '../shared/foe-kit.js';
import { ENEMIES } from '../../data/enemies-data.js';
import { OFF as O } from '../../characters/rig.js';

// ================= POSES =================
const IDLE = {
  melee: {
    hip: [0, -0.13, -0.04],
    hipR: [0.12, 0.12, 0],
    spR: [0.3, 0, 0.04],
    chR: [0.3, -0.1, 0],
    hdR: [-0.5, 0, 0.14],
    hR: [-0.42, 0.72, 0.24],
    dR: [-0.2, -0.42, 1],
    eR: [-0.8, 0.1, -1],
    hL: [0.36, 0.84, 0.4],
    eL: [0.9, 0.1, -0.8],
    fR: [-0.2, 0, -0.16],
    aR: [0, -0.35],
    kR: [-0.35, 0, 1],
    fL: [0.17, 0, 0.16],
    aL: [0, 0.2],
    kL: [0.3, 0, 1],
  },
  archer: {
    hip: [0, -0.03, 0],
    hipR: [0.03, -0.25, 0],
    spR: [0.06, 0, 0],
    chR: [0.12, 0, 0],
    hdR: [0.0, 0.25, 0],
    hR: [-0.27, 1.02, 0.3],
    dR: [0, -0.3, 1],
    eR: [-1, -0.1, -0.6],
    hL: [0.36, 1.06, 0.32],
    dL: [0.15, 1, 0.3],
    eL: [1, -0.1, -0.5],
    fR: [-0.14, 0, -0.1],
    aR: [0, -0.3],
    kR: [-0.2, 0, 1],
    fL: [0.12, 0, 0.1],
    kL: [0.15, 0, 1],
  },
  brute: {
    hip: [0, -0.05, -0.04],
    hipR: [0.12, 0.08, 0],
    spR: [0.14, 0, 0],
    chR: [0.16, -0.06, 0],
    hdR: [-0.3, 0, 0],
    hR: [-0.74, 0.58, 0.3],
    dR: [-0.05, -0.42, 1],
    eR: [-1, 0.15, -0.6],
    hL: [0.8, 0.55, 0.3],
    eL: [1, 0.15, -0.6],
    fR: [-0.31, 0, -0.1],
    aR: [0, -0.35],
    kR: [-0.4, 0, 1],
    fL: [0.31, 0, 0.12],
    aL: [0, 0.35],
    kL: [0.4, 0, 1],
  },
};
const mI = IDLE.melee;
const aI = IDLE.archer;
const bI = IDLE.brute;
const CLIPS = {
  melee: {
    rise: {
      dur: 0.8,
      keys: [
        K(0, {
          ...mI,
          hip: [0, -0.4, 0],
          spR: [0.1, 0, 0],
          chR: [-0.1, 0, 0],
          hdR: [-0.6, 0, 0],
          hR: [-0.25, 1.75, 0.15],
          dR: [-0.1, 1, 0.3],
          hL: [0.28, 1.85, 0.1],
        }),
        K(0.3, {
          hip: [0, -0.3, 0.05],
          hR: [-0.4, 1.2, 0.45],
          dR: [-0.2, 0.1, 1],
          hL: [0.42, 1.05, 0.5],
        }),
        K(0.55, {
          hip: [0, -0.42, 0],
          hipR: [0.3, 0, 0],
          spR: [0.5, 0, 0],
          chR: [0.4, 0, 0],
          hdR: [-0.2, 0, 0],
          hR: [-0.45, 0.45, 0.35],
          dR: [-0.3, -0.3, 1],
          hL: [0.4, 0.35, 0.45],
        }),
        K(0.8, mI),
      ],
    },
    // tajo de lenador: arriba y atras -> caida brutal con zancada
    atkA: {
      dur: 1.15,
      keys: [
        K(0, mI),
        K(
          0.26,
          {
            hip: [0, -0.12, -0.16],
            hipR: [0.0, -0.3, 0],
            spR: [-0.05, -0.2, 0],
            chR: [-0.12, -0.45, -0.1],
            hdR: [-0.05, 0.75, 0],
            hR: [-0.4, 1.62, -0.12],
            dR: [0.1, 0.55, -1],
            eR: [-1, 0.2, -0.2],
            hL: [0.3, 1.22, 0.5],
            eL: [1, -0.2, 0],
            fL: [0.16, 0, 0.2],
            fR: [-0.18, 0, -0.3],
          },
          'out',
        ),
        K(0.47, {
          hip: [0, -0.17, -0.2],
          chR: [-0.22, -0.6, -0.12],
          hR: [-0.34, 1.72, -0.2],
          dR: [0.2, 0.15, -1],
          hL: [0.28, 1.3, 0.52],
        }),
        K(
          0.565,
          {
            hip: [0, -0.26, 0.2],
            hipR: [0.3, 0.25, 0],
            spR: [0.42, 0.15, 0],
            chR: [0.4, 0.35, 0.05],
            hdR: [-0.55, -0.4, 0],
            hR: [-0.02, 0.78, 0.72],
            dR: [0.18, -0.35, 1],
            eR: [-1, -0.2, -0.2],
            hL: [0.52, 0.9, -0.15],
            fL: [0.18, 0, 0.5],
            fR: [-0.2, 0, -0.36],
            aR: [0.5, -0.2],
          },
          'in',
        ),
        K(
          0.68,
          {
            hip: [0, -0.32, 0.22],
            spR: [0.5, 0.2, 0],
            chR: [0.45, 0.45, 0.05],
            hR: [0.2, 0.42, 0.6],
            dR: [0.6, -0.55, 0.75],
          },
          'out',
        ),
        K(0.86, { hR: [0.2, 0.45, 0.56] }),
        K(1.15, mI),
      ],
    },
    // doble barrido furioso: ida y reves
    atkB: {
      dur: 1.35,
      keys: [
        K(0, mI),
        K(
          0.28,
          {
            hip: [-0.03, -0.2, -0.12],
            hipR: [0.1, -0.45, 0],
            spR: [0.15, -0.35, 0],
            chR: [0.15, -0.65, 0],
            hdR: [-0.25, 1.2, 0],
            hR: [-0.55, 1.12, -0.34],
            dR: [-0.45, 0.25, -1],
            eR: [-1, 0.3, -0.3],
            hL: [0.12, 1.05, 0.52],
            fL: [0.14, 0, 0.26],
            fR: [-0.22, 0, -0.28],
          },
          'out',
        ),
        K(0.44, {
          chR: [0.15, -0.8, 0],
          hR: [-0.5, 1.16, -0.42],
          dR: [-0.2, 0.25, -1],
        }),
        K(
          0.535,
          {
            hip: [0, -0.22, 0.12],
            hipR: [0.2, 0.3, 0],
            spR: [0.25, 0.25, 0],
            chR: [0.2, 0.5, 0],
            hdR: [-0.3, -0.7, 0],
            hR: [0.22, 0.98, 0.66],
            dR: [0.75, -0.05, 0.8],
            eR: [-0.6, 0.6, 0],
            hL: [0.6, 0.95, -0.1],
            fL: [0.16, 0, 0.38],
          },
          'in',
        ),
        K(
          0.66,
          {
            chR: [0.2, 0.85, 0],
            hR: [0.48, 1.08, 0.26],
            dR: [0.9, 0.25, -0.5],
          },
          'out',
        ),
        K(0.75, { hR: [0.46, 1.12, 0.2] }),
        K(
          0.845,
          {
            hip: [0, -0.22, 0.2],
            hipR: [0.2, -0.2, 0],
            spR: [0.25, -0.15, 0],
            chR: [0.2, -0.35, 0],
            hdR: [-0.3, 0.5, 0],
            hR: [-0.36, 0.92, 0.66],
            dR: [-0.8, -0.1, 0.75],
            eR: [-1, 0.2, -0.4],
            hL: [0.45, 1.0, 0.35],
            fR: [-0.18, 0, 0.32],
            fL: [0.2, 0, -0.2],
          },
          'in',
        ),
        K(0.98, { chR: [0.2, -0.65, 0], hR: [-0.66, 0.92, 0.16], dR: [-1, 0, -0.3] }, 'out'),
        K(1.35, mI),
      ],
    },
    hurtF: {
      dur: 0.42,
      keys: [
        K(0, mI),
        K(
          0.06,
          {
            hip: [0, -0.12, -0.18],
            hipR: [-0.1, 0.1, 0],
            spR: [-0.2, 0.1, 0],
            chR: [-0.35, 0.4, 0],
            hdR: [-0.6, -0.2, 0.25],
            hR: [-0.62, 1.05, 0.1],
            dR: [-0.7, 0.3, 0.6],
            hL: [0.6, 1.15, 0.15],
            fR: [-0.2, 0, -0.36],
          },
          'snap',
        ),
        K(0.18, { hip: [0, -0.2, -0.2] }),
        K(0.42, mI),
      ],
    },
    hurtB: {
      dur: 0.42,
      keys: [
        K(0, mI),
        K(
          0.06,
          {
            hip: [0, -0.2, 0.16],
            spR: [0.15, -0.1, 0],
            chR: [-0.3, -0.35, 0],
            hdR: [-0.7, 0.1, -0.2],
            hR: [-0.6, 0.9, -0.15],
            dR: [-0.8, 0, 0.3],
            hL: [0.62, 1.0, -0.1],
            fL: [0.17, 0, 0.36],
          },
          'snap',
        ),
        K(0.2, { hip: [0, -0.26, 0.16], spR: [0.4, 0, 0], chR: [0.2, 0, 0] }),
        K(0.42, mI),
      ],
    },
    stun: {
      dur: 1.6,
      loop: true,
      keys: [
        K(0, {
          ...mI,
          hip: [-0.04, -0.24, 0],
          hipR: [0.1, 0.1, 0.08],
          spR: [0.45, 0.1, 0.08],
          chR: [0.35, 0.1, 0.1],
          hdR: [0.45, 0.2, 0.3],
          hR: [-0.36, 0.5, 0.22],
          dR: [-0.1, -0.9, 0.5],
          hL: [0.34, 0.5, 0.25],
        }),
        K(0.4, {
          hip: [0.01, -0.28, 0.03],
          hdR: [0.5, 0, 0],
          hR: [-0.33, 0.46, 0.3],
        }),
        K(0.8, {
          hip: [0.05, -0.24, 0],
          hipR: [0.1, -0.05, -0.08],
          spR: [0.45, -0.1, -0.08],
          chR: [0.35, -0.1, -0.1],
          hdR: [0.45, -0.2, -0.3],
          hR: [-0.3, 0.5, 0.24],
        }),
        K(1.2, {
          hip: [0, -0.28, -0.03],
          hdR: [0.5, 0, 0],
          hL: [0.36, 0.46, 0.16],
        }),
        K(1.6, {
          hip: [-0.04, -0.24, 0],
          hipR: [0.1, 0.1, 0.08],
          spR: [0.45, 0.1, 0.08],
          chR: [0.35, 0.1, 0.1],
          hdR: [0.45, 0.2, 0.3],
          hR: [-0.36, 0.5, 0.22],
          hL: [0.34, 0.5, 0.25],
        }),
      ],
    },
    ...deaths(mI, 0.98, 0.12, 0.62, 0.2, 1),
    ...getups(mI, 0.98, 0.12, 0.62, 0.2, 1),
  },
  archer: {
    rise: {
      dur: 0.85,
      keys: [
        K(0, {
          ...aI,
          hip: [0, -0.1, 0],
          hdR: [0.7, 0, 0],
          chR: [0.3, 0, 0],
          hR: [-0.12, 1.35, 0.2],
          hL: [0.14, 1.35, 0.22],
          dL: [0, 1, 0.1],
        }),
        K(0.5, {
          hdR: [0.75, 0, 0],
          hR: [-0.12, 1.38, 0.22],
          hL: [0.14, 1.36, 0.24],
        }),
        K(
          0.66,
          {
            hdR: [-0.3, 0, 0],
            chR: [-0.15, 0, 0],
            hR: [-0.5, 1.3, 0.15],
            hL: [0.5, 1.25, 0.2],
          },
          'out',
        ),
        K(0.85, aI),
      ],
    },
    shoot: {
      dur: 1.2,
      keys: [
        K(0, aI),
        K(
          0.2,
          {
            hip: [0, -0.07, 0.0],
            hipR: [0.03, -0.6, 0],
            spR: [0.02, -0.25, 0],
            chR: [0.05, -0.3, 0],
            hdR: [-0.05, 1.1, 0],
            hL: [0.08, 1.3, 0.6],
            dL: [0.25, 1, 0.05],
            eL: [1, -0.4, 0],
            hR: [-0.0, 1.33, 0.42],
            dR: [0, 0, 1],
            eR: [-1, 0.1, -0.4],
            fL: [0.1, 0, 0.28],
            aL: [0, 0.1],
            fR: [-0.16, 0, -0.26],
            aR: [0, -1],
          },
          'out',
        ),
        K(0.52, {
          hip: [0, -0.1, -0.05],
          chR: [-0.03, -0.42, 0.05],
          hL: [0.05, 1.53, 0.68],
          dL: [0.12, 1, 0],
          hR: [-0.1, 1.55, -0.02],
          eR: [-1, 0.35, -0.5],
        }),
        K(0.71, { chR: [-0.05, -0.46, 0.06], hR: [-0.12, 1.56, -0.07] }),
        K(0.76, { hR: [-0.36, 1.5, -0.3], hL: [0.07, 1.5, 0.72], dL: [0.1, 1, 0.35] }, 'snap'),
        K(0.92, { hR: [-0.4, 1.42, -0.28] }),
        K(1.2, aI),
      ],
    },
    cast: {
      dur: 1.45,
      keys: [
        K(0, aI),
        K(
          0.32,
          {
            hip: [0, 0.0, -0.05],
            hipR: [-0.05, -0.1, 0],
            spR: [-0.08, -0.1, 0],
            chR: [-0.18, -0.25, 0],
            hdR: [-0.25, 0.3, 0],
            hR: [-0.34, 1.98, 0.05],
            dR: [0, 1, 0.2],
            eR: [-1, -0.1, -0.2],
            hL: [0.56, 1.25, 0.25],
            dL: [0.5, 1, 0.5],
            fL: [0.14, 0, 0.2],
            fR: [-0.16, 0, -0.2],
          },
          'out',
        ),
        K(0.78, {
          hip: [0, 0.03, -0.1],
          chR: [-0.28, -0.4, 0],
          hR: [-0.36, 2.05, -0.08],
          hL: [0.6, 1.32, 0.2],
        }),
        K(
          0.9,
          {
            hip: [0, -0.16, 0.16],
            hipR: [0.15, 0.2, 0],
            spR: [0.2, 0.15, 0],
            chR: [0.25, 0.4, 0],
            hdR: [-0.4, -0.5, 0],
            hR: [-0.05, 1.42, 0.68],
            dR: [0, 0.1, 1],
            hL: [0.5, 1.0, -0.2],
            dL: [0.6, 1, -0.2],
            fL: [0.15, 0, 0.36],
          },
          'in',
        ),
        K(1.05, { hR: [0.02, 1.25, 0.66] }, 'out'),
        K(1.45, aI),
      ],
    },
    hop: {
      dur: 0.46,
      keys: [
        K(0, aI),
        K(
          0.1,
          {
            hip: [0, -0.22, 0.05],
            spR: [0.3, 0, 0],
            hR: [-0.35, 0.95, 0.4],
            hL: [0.45, 1.0, 0.45],
          },
          'out',
        ),
        K(0.24, {
          hip: [0, 0.1, -0.08],
          hipR: [0.25, 0, 0],
          spR: [0.2, 0, 0],
          hR: [-0.5, 1.3, 0.5],
          hL: [0.55, 1.3, 0.5],
          fR: [-0.15, 0.28, 0.2],
          fL: [0.15, 0.34, 0.28],
          aR: [-0.3, 0],
          aL: [-0.3, 0],
        }),
        K(0.36, { hip: [0, -0.2, 0], fR: [-0.18, 0, -0.1], fL: [0.16, 0, 0.15] }, 'in'),
        K(0.46, aI),
      ],
    },
    hurtF: {
      dur: 0.42,
      keys: [
        K(0, aI),
        K(
          0.06,
          {
            hip: [0, -0.08, -0.18],
            spR: [-0.2, 0.1, 0],
            chR: [-0.35, 0.4, 0],
            hdR: [-0.5, -0.2, 0.25],
            hR: [-0.55, 1.35, 0.1],
            hL: [0.55, 1.35, 0.1],
            dL: [0.6, 1, 0.2],
            fR: [-0.18, 0, -0.34],
          },
          'snap',
        ),
        K(0.42, aI),
      ],
    },
    hurtB: {
      dur: 0.42,
      keys: [
        K(0, aI),
        K(
          0.06,
          {
            hip: [0, -0.15, 0.16],
            spR: [0.1, -0.1, 0],
            chR: [-0.3, -0.35, 0],
            hdR: [-0.6, 0.1, -0.2],
            hR: [-0.5, 1.1, -0.15],
            hL: [0.55, 1.15, -0.1],
            fL: [0.14, 0, 0.34],
          },
          'snap',
        ),
        K(0.2, { spR: [0.4, 0, 0] }),
        K(0.42, aI),
      ],
    },
    stun: {
      dur: 1.6,
      loop: true,
      keys: [
        K(0, {
          ...aI,
          hip: [-0.05, -0.2, 0],
          hipR: [0.12, -0.1, 0.08],
          spR: [0.35, 0.1, 0.08],
          chR: [0.35, 0.1, 0.1],
          hdR: [0.5, 0.2, 0.3],
          hR: [-0.12, 1.35, 0.3],
          dR: [0.3, 1, 0.2],
          hL: [0.42, 0.7, 0.2],
          dL: [0.8, 0.6, 0.3],
        }),
        K(0.4, { hip: [0, -0.24, 0.03] }),
        K(0.8, {
          hip: [0.05, -0.2, 0],
          hipR: [0.12, -0.2, -0.08],
          spR: [0.35, -0.1, -0.08],
          chR: [0.35, -0.1, -0.1],
          hdR: [0.5, -0.2, -0.3],
        }),
        K(1.2, { hip: [0, -0.24, -0.03] }),
        K(1.6, {
          hip: [-0.05, -0.2, 0],
          hipR: [0.12, -0.1, 0.08],
          spR: [0.35, 0.1, 0.08],
          chR: [0.35, 0.1, 0.1],
          hdR: [0.5, 0.2, 0.3],
        }),
      ],
    },
    ...deaths(aI, 1.05, 0.14, 0.56, 0.18, 1.05),
    ...getups(aI, 1.05, 0.14, 0.56, 0.18, 1.05),
  },
  brute: {
    rise: {
      dur: 1.0,
      keys: [
        K(0, {
          ...bI,
          hip: [0, -0.2, 0],
          spR: [0.3, 0, 0],
          chR: [0.3, 0, 0],
          hdR: [0.3, 0, 0],
          hR: [-0.6, 1.3, 0.5],
          dR: [0, 0.5, 1],
          hL: [0.7, 1.6, 0.4],
        }),
        K(0.45, {
          hR: [-0.7, 0.7, 0.5],
          dR: [-0.1, -0.2, 1],
          hL: [0.75, 0.5, 0.5],
        }),
        K(
          0.72,
          {
            hip: [0, 0.0, -0.06],
            spR: [-0.15, 0, 0],
            chR: [-0.3, 0, 0],
            hdR: [-0.5, 0, 0],
            hR: [-0.95, 0.95, 0.2],
            dR: [-0.5, 0.3, 1],
            hL: [1.0, 1.0, 0.2],
          },
          'out',
        ),
        K(1, bI),
      ],
    },
    // mazazo a dos manos: 0.9 s de aviso
    slam: {
      dur: 1.95,
      keys: [
        K(0, bI),
        K(0.34, {
          hip: [0, -0.12, -0.02],
          hipR: [0.1, -0.2, 0],
          spR: [0.1, -0.1, 0],
          chR: [0.05, -0.2, 0],
          hdR: [-0.3, 0.4, 0],
          hR: [-0.4, 1.05, 0.52],
          dR: [0.1, 0.9, 0.5],
          eR: [-1, -0.2, 0],
          hL: [0.05, 0.86, 0.52],
          eL: [1, -0.2, 0],
          fL: [0.33, 0, 0.24],
          fR: [-0.35, 0, -0.22],
        }),
        K(
          0.68,
          {
            hip: [0, 0.05, -0.14],
            hipR: [-0.12, 0, 0],
            spR: [-0.2, 0, 0],
            chR: [-0.3, 0, 0],
            hdR: [-0.05, 0, 0],
            hR: [-0.16, 1.86, 0.02],
            dR: [0, 0.35, -1],
            eR: [-1, 0.2, 0.3],
            hL: [0.12, 1.76, 0.24],
            eL: [1, 0.2, 0.3],
          },
          'out',
        ),
        K(0.8, {
          hip: [0, 0.07, -0.17],
          chR: [-0.36, 0, 0],
          hR: [-0.15, 1.88, -0.04],
          dR: [0, 0.1, -1],
        }),
        K(
          0.9,
          {
            hip: [0, -0.22, 0.2],
            hipR: [0.3, 0, 0],
            spR: [0.35, 0, 0],
            chR: [0.3, 0, 0],
            hdR: [-0.6, 0, 0],
            hR: [-0.14, 0.62, 0.84],
            dR: [0, -0.36, 1],
            eR: [-1, 0, -0.2],
            hL: [0.14, 0.72, 0.6],
            eL: [1, 0, -0.2],
          },
          'in',
        ),
        K(0.98, { hip: [0, -0.19, 0.18], hR: [-0.14, 0.67, 0.82] }, 'out'),
        K(1.38, { hip: [0, -0.22, 0.18], hR: [-0.14, 0.62, 0.82] }),
        K(1.95, bI),
      ],
    },
    sweep: {
      dur: 1.65,
      keys: [
        K(0, bI),
        K(
          0.36,
          {
            hip: [-0.06, -0.14, -0.06],
            hipR: [0.1, -0.4, 0],
            spR: [0.1, -0.35, 0],
            chR: [0.05, -0.55, 0],
            hdR: [-0.2, 1.1, 0],
            hR: [-0.78, 0.95, -0.35],
            dR: [-0.55, 0.1, -1],
            eR: [-1, 0.4, 0.3],
            hL: [0.25, 0.85, 0.72],
            fL: [0.34, 0, 0.26],
            fR: [-0.36, 0, -0.24],
          },
          'out',
        ),
        K(0.64, {
          hip: [-0.08, -0.17, -0.08],
          chR: [0.05, -0.75, 0],
          hR: [-0.7, 1.0, -0.48],
          dR: [-0.2, 0.15, -1],
        }),
        K(
          0.76,
          {
            hip: [0.02, -0.2, 0.1],
            hipR: [0.2, 0.2, 0],
            spR: [0.2, 0.2, 0],
            chR: [0.15, 0.3, 0],
            hdR: [-0.35, -0.4, 0],
            hR: [-0.1, 0.72, 0.86],
            dR: [0.25, -0.12, 1],
            eR: [-1, 0.4, 0],
            hL: [0.85, 0.85, -0.1],
          },
          'in',
        ),
        K(
          0.86,
          {
            hipR: [0.2, 0.45, 0],
            chR: [0.15, 0.75, 0],
            hdR: [-0.3, -0.9, 0],
            hR: [0.5, 0.78, 0.62],
            dR: [1, 0.02, 0.1],
            hL: [0.75, 0.8, -0.4],
          },
          'lin',
        ),
        K(1.05, { hR: [0.56, 0.82, 0.5], dR: [1, 0.1, -0.4] }, 'out'),
        K(1.65, bI),
      ],
    },
    hurtF: {
      dur: 0.7,
      keys: [
        K(0, bI),
        K(
          0.09,
          {
            hip: [0, -0.08, -0.2],
            hipR: [-0.1, 0.1, 0],
            spR: [-0.15, 0.1, 0],
            chR: [-0.28, 0.35, 0],
            hdR: [-0.4, -0.2, 0.2],
            hR: [-0.95, 0.85, 0.0],
            dR: [-0.8, 0.1, 0.6],
            hL: [0.95, 1.05, 0.1],
            fR: [-0.34, 0, -0.36],
          },
          'snap',
        ),
        K(0.35, { hip: [0, -0.2, -0.2], spR: [0.1, 0, 0] }),
        K(0.7, bI),
      ],
    },
    hurtB: {
      dur: 0.7,
      keys: [
        K(0, bI),
        K(
          0.09,
          {
            hip: [0, -0.14, 0.18],
            spR: [0.15, -0.1, 0],
            chR: [-0.2, -0.3, 0],
            hdR: [-0.5, 0, -0.2],
            hR: [-0.95, 0.7, -0.1],
            hL: [0.95, 0.8, -0.1],
            fL: [0.33, 0, 0.36],
          },
          'snap',
        ),
        K(0.35, { hip: [0, -0.24, 0.16], spR: [0.35, 0, 0] }),
        K(0.7, bI),
      ],
    },
    // hincado, apoyado en la maza
    stun: {
      dur: 1.8,
      loop: true,
      keys: [
        K(0, {
          ...bI,
          hip: [0, -0.36, 0],
          hipR: [0.2, 0, 0.03],
          spR: [0.3, 0, 0.04],
          chR: [0.3, 0, 0.05],
          hdR: [0.35, 0.15, 0.2],
          hR: [-0.5, 0.52, 0.55],
          dR: [0.1, -0.45, 1],
          hL: [0.55, 0.2, 0.55],
          fL: [0.32, 0, 0.3],
          fR: [-0.3, 0.02, -0.4],
          aR: [1, 0],
        }),
        K(0.9, {
          hip: [0, -0.4, 0.03],
          hipR: [0.25, 0, -0.03],
          spR: [0.36, 0, -0.04],
          chR: [0.36, 0, -0.05],
          hdR: [0.45, -0.15, -0.2],
        }),
        K(1.8, {
          hip: [0, -0.36, 0],
          hipR: [0.2, 0, 0.03],
          spR: [0.3, 0, 0.04],
          chR: [0.3, 0, 0.05],
          hdR: [0.35, 0.15, 0.2],
        }),
      ],
    },
    ...deaths(bI, 0.82, 0.24, 0.75, 0.36, 1.35),
    ...getups(bI, 0.82, 0.24, 0.75, 0.36, 1.4),
  },
};
// ================= CLIPS NUEVOS DEL COLOSO =================
const up2 = {
  hip: [0, 0.05, -0.14],
  hipR: [-0.12, 0, 0],
  spR: [-0.2, 0, 0],
  chR: [-0.32, 0, 0],
  hdR: [-0.05, 0, 0],
  hR: [-0.16, 1.86, 0.02],
  dR: [0, 0.35, -1],
  eR: [-1, 0.2, 0.3],
  hL: [0.12, 1.76, 0.24],
  eL: [1, 0.2, 0.3],
};
const dn2 = {
  hip: [0, -0.24, 0.2],
  hipR: [0.3, 0, 0],
  spR: [0.35, 0, 0],
  chR: [0.3, 0, 0],
  hdR: [-0.6, 0, 0],
  hR: [-0.14, 0.62, 0.84],
  dR: [0, -0.36, 1],
  eR: [-1, 0, -0.2],
  hL: [0.14, 0.72, 0.6],
  eL: [1, 0, -0.2],
};
const mid2 = {
  hip: [0, -0.05, -0.02],
  hipR: [0.05, 0, 0],
  spR: [0.02, 0, 0],
  chR: [-0.05, 0, 0],
  hdR: [-0.35, 0, 0],
  hR: [-0.16, 1.42, 0.42],
  dR: [0, 0.8, 0.35],
  hL: [0.12, 1.25, 0.5],
};
Object.assign(CLIPS.brute, {
  // sísmico: tres mazazos seguidos en el mismo sitio, cada uno suelta un anillo
  quake: {
    dur: 3.15,
    keys: [
      K(0, bI),
      K(0.36, {
        hip: [0, -0.14, -0.02],
        hipR: [0.1, -0.2, 0],
        spR: [0.1, -0.1, 0],
        chR: [0.05, -0.2, 0],
        hR: [-0.4, 1.05, 0.52],
        dR: [0.1, 0.9, 0.5],
        hL: [0.05, 0.86, 0.52],
        eL: [1, -0.2, 0],
        fL: [0.38, 0, 0.24],
        fR: [-0.4, 0, -0.2],
      }),
      K(0.78, up2, 'out'),
      K(0.93, { ...up2, hip: [0, 0.08, -0.17], chR: [-0.38, 0, 0] }),
      K(1.02, dn2, 'in'),
      K(1.12, { hip: [0, -0.2, 0.18] }, 'out'),
      K(1.42, mid2),
      K(1.5, { ...mid2, hR: [-0.16, 1.5, 0.36] }),
      K(1.6, dn2, 'in'),
      K(1.7, { hip: [0, -0.2, 0.18] }, 'out'),
      K(2.0, mid2),
      K(2.09, { ...mid2, hR: [-0.16, 1.55, 0.32], chR: [-0.12, 0, 0] }),
      K(2.18, { ...dn2, hip: [0, -0.28, 0.22] }, 'in'),
      K(2.3, { hip: [0, -0.25, 0.2] }, 'out'),
      K(2.7, {}),
      K(3.15, bI),
    ],
  },
  chargeW: {
    dur: 0.9,
    keys: [
      K(0, bI),
      K(
        0.3,
        {
          hip: [0, -0.22, -0.16],
          hipR: [0.35, -0.35, 0],
          spR: [0.25, -0.2, 0],
          chR: [0.2, -0.3, 0],
          hdR: [-0.75, 0.7, 0],
          hR: [-0.75, 0.55, -0.25],
          dR: [-0.3, -0.2, -1],
          eR: [-1, 0.4, 0.3],
          hL: [0.5, 0.95, 0.5],
          eL: [1, 0.3, 0.2],
          fL: [0.32, 0, 0.36],
          fR: [-0.36, 0, -0.36],
          aR: [0.5, -0.2],
        },
        'out',
      ),
      K(0.52, { fL: [0.32, 0.12, 0.3], hip: [0, -0.18, -0.2] }),
      K(0.62, { fL: [0.32, 0, 0.36], hip: [0, -0.27, -0.2] }, 'in'),
      K(0.9, { hip: [0, -0.3, -0.24], chR: [0.24, -0.36, 0] }),
    ],
  },
  chargeL: {
    dur: 0.6,
    loop: true,
    mask: 'upper',
    keys: [
      K(0, {
        ...bI,
        spR: [0.42, -0.12, 0],
        chR: [0.34, -0.4, 0],
        hdR: [-0.75, 0.5, 0],
        hR: [-0.72, 0.6, -0.3],
        dR: [-0.4, -0.1, -1],
        eR: [-1, 0.4, 0.3],
        hL: [0.42, 1.0, 0.55],
        eL: [1, 0.35, 0.1],
      }),
      K(0.3, { hR: [-0.76, 0.68, -0.36], hL: [0.4, 1.05, 0.5] }),
      K(0.6, { hR: [-0.72, 0.6, -0.3], hL: [0.42, 1.0, 0.55] }),
    ],
  },
  chargeE: {
    dur: 1.0,
    keys: [
      K(0, {
        ...bI,
        spR: [0.42, -0.12, 0],
        chR: [0.34, -0.4, 0],
        hdR: [-0.75, 0.5, 0],
        hR: [-0.72, 0.6, -0.3],
        dR: [-0.4, -0.1, -1],
        hL: [0.42, 1.0, 0.55],
      }),
      K(
        0.12,
        {
          hip: [0, -0.12, 0.2],
          hipR: [0.15, 0.35, 0],
          spR: [0.2, 0.2, 0],
          chR: [0.15, 0.4, 0],
          hdR: [-0.4, -0.5, 0],
          hR: [-0.2, 1.0, 0.8],
          dR: [0.1, 0.4, 1],
          hL: [0.85, 0.8, -0.1],
          fL: [0.32, 0, 0.42],
          fR: [-0.34, 0, -0.3],
        },
        'snap',
      ),
      K(0.45, { hip: [0, -0.24, 0.1] }),
      K(1, bI),
    ],
  },
  // lluvia de rocas: golpea el pecho, ruge al techo y pisotea
  roar: {
    dur: 2.5,
    keys: [
      K(0, bI),
      K(0.3, {
        hip: [0, -0.2, 0.04],
        hipR: [0.25, 0, 0],
        spR: [0.3, 0, 0],
        chR: [0.3, 0, 0],
        hdR: [0.1, 0, 0],
        hR: [-0.6, 0.7, 0.55],
        dR: [0.1, -0.2, 1],
        hL: [0.45, 0.7, 0.55],
      }),
      K(
        0.62,
        {
          hip: [0, 0.04, -0.1],
          hipR: [-0.12, 0, 0],
          spR: [-0.22, 0, 0],
          chR: [-0.35, 0, 0],
          hdR: [-0.75, 0, 0],
          hR: [-0.9, 1.75, 0.1],
          dR: [-0.4, 1, -0.1],
          eR: [-1, -0.1, -0.1],
          hL: [0.95, 1.7, 0.15],
          eL: [1, -0.1, -0.1],
          fL: [0.38, 0, 0.14],
          fR: [-0.4, 0, -0.1],
        },
        'out',
      ),
      K(0.95, { hdR: [-0.7, 0.2, 0.05], hR: [-0.94, 1.8, 0.05] }),
      K(1.25, { hdR: [-0.78, -0.2, -0.05], hL: [1.0, 1.76, 0.08] }),
      K(1.6, { hdR: [-0.7, 0.1, 0], chR: [-0.38, 0, 0] }),
      K(
        2.05,
        {
          hip: [0, -0.12, 0],
          hipR: [0.12, 0, 0],
          spR: [0.14, 0, 0],
          chR: [0.1, 0, 0],
          hdR: [-0.2, 0, 0],
          hR: [-0.78, 0.8, 0.3],
          dR: [-0.05, -0.2, 1],
          hL: [0.82, 0.75, 0.3],
        },
        'in',
      ),
      K(2.5, bI),
    ],
  },
});
// retroceso del arquero y patada corta para no quedar indefenso
CLIPS.archer.volley = { ...CLIPS.archer.shoot };

// ================= PERSONALIDAD =================
const headTic = (e, o, tt, w) => {
  o[O.hdR + 2] +=
    Math.sin(tt * 1.3) * 0.12 + (Math.sin(tt * 0.9) > 0.93 ? Math.sin(tt * 46) * 0.2 : 0);
  o[O.hL + 1] += 0.18 * w;
  o[O.hL + 2] += 0.12 * w;
};

// tres pisotones, una sola onda: los dos primeros solo levantan polvo; el tercero es el que castiga
const RING = (e, ctx, i) => {
  const p = V3(e.pos.x, 0, e.pos.z).addScaledVector(e.dir, 1.7);
  const a =
    Math.atan2(e.look.x - p.x, e.look.z - p.z) + rnd(0.5, 1.25) * (Math.random() < 0.5 ? 1 : -1);

  if (i < 2) {
    e.shake(0.12);
    ctx.fx?.burst?.('dust', p, null, 1.2);
    e.sfx('footstep_stone', p, { pitch: 0.6, vol: 1.4 });
    return;
  }

  e.slam(p, 2.6);
  e.area({
    shape: 'circle',
    pos: p,
    r: 1.9,
    dmg: 52,
    heavy: true,
    unblockable: true,
  });
  e.wave(p, {
    fuerte: true,
    r0: 1.6,
    r1: 12,
    speed: 7.2,
    w: 0.8,
    gaps: [[a, 0.42]],
    dmg: 62,
    heavy: true,
    unblockable: true,
  });
};

export const melee = {
  id: 'melee',
  tier: 1,
  type: {
    label: 'Draugr',
    hp: 78,
    speed: 4.1,
    walk: 1.5,
    radius: 0.42,
    height: 1.75,
    scale: 1,
    mass: 1,
    poiseMax: 0,
    ring: 2.9,
    reach: 2.15,
    cool: [0.45, 1.15],
    turn: 9,
    emI: 2.4,
    rim: 0.55,
    rimC: 0xc25a40,
    stop: 0.95,
  },
  data: ENEMIES.melee,
  body: { h: 0.98, r: 0.12, a: 0.62, w: 0.2, k: 1 },
  idle: mI,
  clips: CLIPS.melee,
  chain: { atkA: 1, atkB: 0.8 },
  gait: 'ligero',
  crk: 0.2,
  cuts: ['head', 'uaR', 'uaL', 'ulR', 'ulL', 'spine'],
  rag: {
    mass: 62,
    tools: { R: 0.56 },
    toolMass: 0.016,
    radii: { torso: 0.1, pelvis: 0.095 },
  },
  anat: { com: 0.45, spring: 1.25 },
  blade: [0.3, 0.62],
  // 3 bandas: hacha y casco / espada mellada y capucha ceniza / garrote y cráneo desnudo con cuernos
  variants: [
    { skip: ['sword', 'club', 'hood', 'horns'] },
    {
      skip: ['weapon', 'club', 'metal', 'horns'],
      tint: {
        cloth: [0.62, 0.72, 0.95],
        body: [0.92, 0.97, 1.08],
        hood: [0.7, 0.8, 1],
      },
    },
    {
      skip: ['weapon', 'sword', 'metal', 'hood'],
      tint: {
        cloth: [1.35, 1.2, 0.75],
        body: [1.12, 1.02, 0.82],
        hands: [1.12, 1.02, 0.82],
      },
    },
  ],
  additive: headTic,
  attacks: {
    atkA: {
      max: 2.15,
      hits: [{ t: 0.56, range: 2, arc: 1.7, dmg: 15 }],
      lunge: [{ t: 0.47 }],
    },
    atkB: {
      max: 2.15,
      hits: [
        { t: 0.52, range: 1.95, arc: 2.5, dmg: 11 },
        { t: 0.83, range: 2.05, arc: 2.5, dmg: 13 },
      ],
      lunge: [{ t: 0.42 }, { t: 0.72 }],
      turnBetween: 5,
    },
  },
};
export const archer = {
  id: 'archer',
  tier: 1,
  ai: 'ranged',
  type: {
    label: 'Brujo arquero',
    hp: 62,
    speed: 3.1,
    walk: 1.7,
    radius: 0.42,
    height: 2.1,
    scale: 1.05,
    mass: 0.9,
    poiseMax: 0,
    ring: 7.6,
    reach: 14.5,
    cool: [1.0, 2.0],
    turn: 7,
    emI: 2.6,
    rim: 0.6,
    rimC: 0xd0523a,
    stop: 0.95,
  },
  data: ENEMIES.archer,
  body: { h: 1.05, r: 0.14, a: 0.56, w: 0.18, k: 1.05 },
  idle: aI,
  clips: CLIPS.archer,
  chain: { shoot: 0.7, volley: 0.7, cast: 1 },
  gait: 'arquero',
  cuts: ['head', 'uaR', 'uaL', 'ulR', 'ulL', 'spine'],
  rag: {
    mass: 66,
    tools: { L: 0.55 },
    toolMass: 0.016,
    radii: { torso: 0.115 * 1.05, pelvis: 0.115 * 1.05 },
  },
  anat: { com: 0.3 },
  variants: [
    { skip: ['ram', 'crown'] },
    {
      skip: ['antlers', 'crown'],
      tint: { robe: [0.45, 0.75, 1.25], pelt: [0.62, 0.66, 0.75] },
    },
    {
      skip: ['antlers', 'ram'],
      tint: { robe: [0.95, 1.35, 0.7], pelt: [1.15, 0.95, 0.7] },
    },
  ],
  additive: (e, o, tt) => {
    o[O.hdR + 2] += Math.sin(tt * 0.8) * 0.06;
    o[O.hR] += Math.sin(tt * 2.1) * 0.015;
    o[O.hR + 1] += Math.cos(tt * 1.7) * 0.02;
  },
  attacks: {
    shoot: {
      max: 14.5,
      first: 0.72,
      run(e) {
        e.at(0.1, () => e.sfx('enemy_wind'));
        e.at(0.2, () => {
          e.nock = 1;
        });
        e.at(0.72, () => e.fire('shoot'));
      },
    },
    cast: {
      max: 14.5,
      first: 0.9,
      run(e) {
        e.at(0.1, () => e.sfx('enemy_wind'));
        e.at(0.16, () => {
          e.orb = 1e-3;
        });
        e.at(0.9, () => e.fire('cast'));
      },
    },
    volley: {
      max: 12,
      min: 5,
      first: 0.72,
      cd: [6, 9],
      weight: 0.6,
      run(e) {
        e.at(0.1, () => e.sfx('enemy_wind'));
        e.at(0.2, () => {
          e.nock = 1;
        });
        e.at(0.72, () => {
          for (const a of [-0.2, 0, 0.2]) {
            e.fire('shoot', a, 7);
          }
        });
      },
    },
  },
};
export const brute = {
  id: 'brute',
  tier: 4,
  stomp: true,
  lod: 0.085,
  type: {
    label: 'Coloso',
    hp: 620,
    speed: 2.3,
    walk: 1.1,
    radius: 0.85,
    height: 2.55,
    scale: 1.45,
    mass: 4,
    poiseMax: 170,
    ring: 3.9,
    reach: 3.3,
    cool: [1.0, 2.0],
    big: [3.2, 5.2],
    turn: 3.6,
    emI: 2.0,
    rim: 0.5,
    rimC: 0xb8553c,
    stop: 1.5,
  },
  data: ENEMIES.brute,
  body: { h: 0.82, r: 0.24, a: 0.75, w: 0.36, k: 1.35 },
  idle: bI,
  clips: CLIPS.brute,
  chain: { slam: 1.5, sweep: 1.6, quake: 1, roar: 0.8 },
  gait: 'pesado',
  crk: 9,
  cuts: ['head', 'uaR', 'uaL', 'ulR', 'ulL'],
  rag: {
    mass: 190,
    tools: { R: 0.92 },
    toolMass: 0.06,
    radii: {
      torso: 0.2 * 1.45,
      pelvis: 0.17 * 1.45,
      head: 0.12 * 1.45,
      tool: 0.13 * 1.45,
      limb: 0.085,
    },
  },
  anat: { com: 0.5, spring: 1.35, elbow: 0.6 },
  blade: [0.55, 0.98],
  variants: [
    { skip: ['ice', 'moss'] },
    {
      skip: ['metal', 'moss'],
      tint: {
        body: [0.78, 0.92, 1.15],
        rock: [0.8, 0.95, 1.2],
        hands: [0.78, 0.92, 1.15],
      },
    },
    {
      skip: ['ice'],
      tint: {
        body: [1.12, 1.0, 0.82],
        rock: [1.05, 0.95, 0.75],
        hands: [1.12, 1.0, 0.82],
      },
    },
  ],
  attacks: {
    sweep: {
      max: 3.4,
      weight: 1.2,
      hits: [{ t: 0.76, range: 3.4, arc: 3.5, dmg: 36 }],
      lunge: [{ t: 0.7, v: 3.5 }],
      turn: 2.9,
    },
    slam: {
      max: 4,
      hits: [
        {
          t: 0.9,
          shape: 'circle',
          r: 1.95,
          fwd: 2.25,
          dmg: 44,
          heavy: true,
          tele: 0.8,
        },
      ],
      lunge: [{ t: 0.86, v: 1.5 }],
      turn: 2.9,
      track: 0.28,
      run(e) {
        e.at(0.9, () => e.slam(V3(e.pos.x, 0, e.pos.z).addScaledVector(e.dir, 2.25), 2.4));
      },
    },
    // SÍSMICO: tres anillos con hueco; cada hueco cambia de lado
    sismico: {
      big: true,
      clip: 'quake',
      min: 0,
      max: 9,
      cd: [9, 13],
      weight: 1.1,
      first: 1.02,
      track: 0.45,
      expose: 1.5,
      hold: 0.8,
      run(e, ctx) {
        const p = V3(e.pos.x, 0, e.pos.z);
        e.tele('circle', p.addScaledVector(e.dir, 1.7), {
          r: 1.9,
          dur: 1.02,
          unblockable: true,
          soft: true,
        });
        e.at(1.62, () =>
          e.tele('circle', V3(e.pos.x, 0, e.pos.z).addScaledVector(e.dir, 1.7), {
            r: 1.9,
            dur: 0.56,
            unblockable: true,
          }),
        );
        [1.02, 1.6, 2.18].forEach((t, i) => e.at(t, () => RING(e, ctx, i)));
      },
    },
    // CARGA: línea larga; si choca con una columna o el muro queda muy expuesto
    carga: {
      big: true,
      clip: 'chargeW',
      dur: 3.4,
      min: 4.5,
      max: 15,
      cd: [8, 12],
      weight: 1.2,
      first: 0.9,
      track: 0.3,
      turn: 4,
      expose: 1.3,
      run(e, ctx) {
        const w = 2.3;
        const len = 13;
        e.cg = null;
        const h = e.tele('line', V3(e.pos.x, 0, e.pos.z), {
          dir: e.dir.clone(),
          len,
          w,
          dur: 0.9,
          unblockable: true,
        });
        e.cg = { h, on: false, hit: false, run: 0, len };
        e.at(0.9, () => {
          e.cg.on = true;
          e.cg.dir = e.dir.clone();
          e.anim('chargeL', { fade: 0.08 });
          e.sfx('charge_boss');
        });
      },
      tick(e, dt, T, ctx) {
        const g = e.cg;

        if (!g) {
          return;
        }

        if (!g.on) {
          if (T < 0.6 && g.h) {
            g.h.pos.set(e.pos.x, g.h.pos.y, e.pos.z);
            g.h.dir.copy(e.dir);
          }

          return;
        }

        if (g.end) {
          return;
        }

        const v = 13 * Math.min(1, 0.45 + (T - 0.9) * 3);
        e.go(g.dir.x * v, g.dir.z * v);
        g.run += v * dt;

        if (!g.hit) {
          const r = e.area({
            shape: 'circle',
            pos: V3(e.pos.x, 0, e.pos.z).addScaledVector(g.dir, 0.7),
            dir: g.dir,
            r: 1.25,
            dmg: 80,
            heavy: true,
            unblockable: true,
          });

          if (r && r !== 'miss') {
            g.hit = true;
          }
        }

        let wall =
          atEdge(e.pos.x + g.dir.x, e.pos.z + g.dir.z, 1.1) &&
          e.pos.x * g.dir.x + e.pos.z * g.dir.z > 0;

        for (const c of ctx.colliders || []) {
          const x = c.x - e.pos.x;
          const z = c.z - e.pos.z;

          if (x * g.dir.x + z * g.dir.z > 0 && Math.hypot(x, z) < c.r + e.radius + 0.25) {
            wall = true;
          }
        }

        if (wall) {
          g.end = true;
          e.slam(V3(e.pos.x, 0, e.pos.z).addScaledVector(g.dir, 1), 2.2);
          e.vel.addScaledVector(g.dir, -3);
          e.expose(2.4);
          e.finish();
          return;
        }

        if (g.run > g.len) {
          g.end = true;
          e.anim('chargeE', { fade: 0.06 });
          e.lunge.copy(g.dir).multiplyScalar(5);
          e.at(T + 0.85, () => e.finish());
        }
      },
    },
    // LLUVIA DE ROCAS: la primera cae donde estás; el resto cierra el paso
    rocas: {
      big: true,
      clip: 'roar',
      min: 3,
      max: 18,
      cd: [10, 14],
      weight: 1,
      first: 0.62,
      track: 0.2,
      expose: 1.0,
      hold: 1,
      run(e, ctx) {
        e.at(0.55, () => {
          e.sfx('rocks');
          e.sfx('brute_roar');
          e.shake(0.35);
        });
        const n = 5;

        for (let i = 0; i < n; i++) {
          e.at(0.62 + i * 0.3, () => {
            const p = e.aim(30, i % 2 === 0 ? 0.35 : 0);

            if (i % 2) {
              const a = rnd(0, 6.28);
              const r = rnd(1.9, 4.4);
              p.x += Math.sin(a) * r;
              p.z += Math.cos(a) * r;
            }

            e.fall(p, {
              delay: 1.05,
              r: 1.55,
              dmg: 60,
              kind: 'rock',
              scale: rnd(0.85, 1.2),
              heavy: true,
            });
          });
        }
      },
    },
  },
};
