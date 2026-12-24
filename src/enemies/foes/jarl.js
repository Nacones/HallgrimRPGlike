// JARL DEL TUMULO (tier 5, jefe): espadon a dos manos, tres fases con patrones encadenados. Capa simulada con 3 cadenas de huesos.
import * as THREE from 'three';
import { FOES } from '../../data/foes-data.js';
import { K, V3, rnd } from '../shared/foe-kit.js';

const TAU = Math.PI * 2;
const D = FOES.jarl;

/** agarre a dos manos: la izquierda va en el pomo, siguiendo la hoja */
const G = (h, d, sep = 0.2) => {
  const l = Math.hypot(...d) || 1;
  const n = d.map((x) => x / l);
  return { hR: h, dR: n, hL: h.map((x, i) => x - n[i] * sep), dL: n };
};

const I = {
  hip: [0, -0.07, 0],
  hipR: [0.05, -0.22, 0],
  spR: [0.06, -0.06, 0],
  chR: [0.08, -0.12, 0],
  hdR: [-0.08, 0.38, 0],
  ...G([-0.2, 1.26, 0.32], [-0.3, 1, -0.12]),
  eR: [-1, -0.3, -0.3],
  eL: [1, -0.5, -0.1],
  fR: [-0.2, 0, -0.2],
  aR: [0, -0.65],
  kR: [-0.4, 0, 1],
  fL: [0.17, 0, 0.2],
  aL: [0, 0.12],
  kL: [0.25, 0, 1],
};
const plant = {
  hip: [0, -0.2, 0.03],
  hipR: [0.12, 0, 0],
  spR: [0.15, 0, 0],
  chR: [0.15, 0, 0],
  hdR: [-0.05, 0, 0],
  ...G([-0.03, 1.34, 0.44], [0, -1, 0.12], -0.02),
  hL: [0.09, 1.42, 0.42],
  dL: [0, -1, 0.12],
  eR: [-1, 0.1, -0.2],
  eL: [1, 0.1, -0.2],
  fR: [-0.24, 0, -0.08],
  fL: [0.24, 0, 0.08],
};
const clips = {
  // presentacion: hincado con la espada clavada, se alza y toma la guardia
  rise: {
    dur: 2.8,
    keys: [
      K(0, {
        ...I,
        ...plant,
        hip: [0, -0.5, -0.06],
        hipR: [0.3, 0, 0],
        spR: [0.35, 0, 0],
        chR: [0.3, 0, 0],
        hdR: [0.65, 0, 0],
        ...G([-0.03, 1.1, 0.42], [0, -1, 0.08], -0.02),
        hL: [0.09, 1.18, 0.4],
        fR: [-0.22, 0.02, -0.42],
        aR: [1, 0],
        fL: [0.24, 0, 0.2],
        kR: [-0.2, -0.2, 1],
      }),
      K(1.1, { hip: [0, -0.48, -0.06], hdR: [0.6, 0, 0] }),
      K(1.5, { hip: [0, -0.48, -0.05], hdR: [-0.2, 0, 0] }),
      K(2.0, {
        hip: [0, -0.02, 0],
        hipR: [0, 0, 0],
        spR: [-0.05, 0, 0],
        chR: [-0.15, 0, 0],
        hdR: [-0.1, 0, 0],
        ...G([-0.03, 1.42, 0.42], [0, -1, 0.1], -0.02),
        hL: [0.09, 1.5, 0.4],
        fR: [-0.22, 0, -0.1],
        aR: [0, -0.3],
        kR: [-0.4, 0, 1],
      }),
      K(2.22, { ...G([-0.3, 1.5, 0.42], [-0.8, -0.3, 0.5]) }),
      K(2.45, { ...G([-0.34, 1.6, 0.3], [-0.6, 0.8, 0.35]), chR: [-0.2, -0.25, 0] }, 'out'),
      K(2.8, I),
    ],
  },
  // tajo, reves y mazazo tardio: el tercer golpe espera
  combo: {
    dur: 2.75,
    keys: [
      K(0, I),
      K(
        0.34,
        {
          hip: [-0.03, -0.12, -0.14],
          hipR: [0.02, -0.55, 0],
          spR: [0.02, -0.22, 0],
          chR: [-0.05, -0.5, -0.05],
          hdR: [-0.1, 1.05, 0],
          ...G([-0.42, 1.5, -0.06], [-0.45, 0.55, -1]),
          eR: [-1, 0.1, -0.4],
          eL: [0.8, -0.4, 0.6],
        },
        'out',
      ),
      K(0.52, {
        hip: [-0.03, -0.14, -0.17],
        chR: [-0.05, -0.6, -0.05],
        ...G([-0.4, 1.52, -0.12], [-0.2, 0.45, -1]),
      }),
      K(
        0.64,
        {
          hip: [0.02, -0.22, 0.2],
          hipR: [0.2, 0.25, 0],
          spR: [0.22, 0.15, 0],
          chR: [0.2, 0.35, 0],
          hdR: [-0.4, -0.45, 0],
          ...G([0.02, 1.02, 0.62], [0.3, -0.18, 1]),
          eR: [-1, 0.1, 0],
          eL: [1, 0.1, 0],
          fL: [0.19, 0, 0.52],
          fR: [-0.2, 0, -0.3],
          aR: [0.4, -0.5],
        },
        'in',
      ),
      K(
        0.76,
        {
          hipR: [0.15, 0.45, 0],
          chR: [0.15, 0.6, 0],
          hdR: [-0.3, -0.85, 0],
          ...G([0.36, 0.98, 0.36], [1, -0.05, 0.05]),
        },
        'out',
      ),
      K(0.92, {
        hip: [0.04, -0.2, 0.14],
        chR: [0.12, 0.7, 0],
        ...G([0.4, 1.12, 0.24], [0.9, 0.15, -0.5]),
      }),
      K(
        1.04,
        {
          hip: [-0.02, -0.22, 0.26],
          hipR: [0.18, -0.15, 0],
          spR: [0.18, -0.12, 0],
          chR: [0.18, -0.25, 0],
          hdR: [-0.35, 0.4, 0],
          ...G([-0.08, 1.08, 0.62], [-0.35, -0.04, 1]),
          fR: [-0.18, 0, 0.46],
          aR: [0, -0.1],
          fL: [0.2, 0, -0.24],
          aL: [0.4, 0.3],
        },
        'in',
      ),
      K(
        1.16,
        {
          hipR: [0.12, -0.45, 0],
          chR: [0.12, -0.6, 0],
          hdR: [-0.3, 0.9, 0],
          ...G([-0.46, 1.12, 0.24], [-1, 0.1, -0.1]),
        },
        'out',
      ),
      K(1.4, {
        hip: [0, -0.06, 0.02],
        hipR: [0, -0.2, 0],
        spR: [-0.08, -0.05, 0],
        chR: [-0.15, -0.2, 0],
        hdR: [-0.1, 0.4, 0],
        ...G([-0.3, 1.66, 0.05], [-0.55, 1, -0.45]),
      }),
      K(
        1.66,
        {
          hip: [0, 0.05, -0.1],
          hipR: [-0.1, 0, 0],
          spR: [-0.2, 0, 0],
          chR: [-0.32, 0, 0],
          hdR: [-0.02, 0, 0],
          ...G([-0.08, 1.9, -0.02], [0, 0.55, -1]),
          eR: [-1, 0.2, 0.3],
          eL: [1, 0.2, 0.3],
          fL: [0.2, 0, 0.05],
          aL: [0, 0.2],
        },
        'out',
      ),
      K(1.88, {
        hip: [0, 0.06, -0.13],
        chR: [-0.38, 0, 0],
        ...G([-0.08, 1.92, -0.07], [0, 0.35, -1]),
      }),
      K(
        1.98,
        {
          hip: [0, -0.32, 0.24],
          hipR: [0.35, 0, 0],
          spR: [0.35, 0, 0],
          chR: [0.34, 0, 0],
          hdR: [-0.65, 0, 0],
          ...G([-0.04, 0.72, 0.68], [0, -0.22, 1]),
          eR: [-1, 0.1, 0],
          eL: [1, 0.1, 0],
          fL: [0.2, 0, 0.54],
          fR: [-0.22, 0, -0.26],
          aR: [0.5, -0.4],
        },
        'in',
      ),
      K(2.08, { hip: [0, -0.29, 0.22], ...G([-0.04, 0.78, 0.66], [0, -0.14, 1]) }, 'out'),
      K(2.35, { hip: [0, -0.3, 0.2], ...G([-0.04, 0.74, 0.66], [0, -0.2, 1]) }),
      K(2.75, I),
    ],
  },
  estocada: {
    dur: 1.6,
    keys: [
      K(0, I),
      K(
        0.36,
        {
          hip: [0, -0.2, -0.2],
          hipR: [0.05, -0.6, 0],
          spR: [0.05, -0.2, 0],
          chR: [0, -0.4, 0],
          hdR: [-0.1, 1.1, 0],
          ...G([-0.36, 1.28, -0.12], [0.18, 0.02, 1]),
          eR: [-1, 0.2, -0.6],
          eL: [0.8, -0.5, 0.3],
          fL: [0.16, 0, 0.24],
          fR: [-0.2, 0, -0.34],
        },
        'out',
      ),
      K(0.62, {
        hip: [0, -0.24, -0.24],
        ...G([-0.36, 1.3, -0.2], [0.17, 0.01, 1]),
      }),
      K(
        0.72,
        {
          hip: [0, -0.3, 0.34],
          hipR: [0.3, 0.15, 0],
          spR: [0.25, 0.1, 0],
          chR: [0.18, 0.2, 0],
          hdR: [-0.55, -0.3, 0],
          ...G([-0.02, 1.22, 0.82], [0.0, -0.02, 1]),
          eR: [-1, -0.1, 0],
          eL: [1, -0.2, 0],
          fL: [0.17, 0, 0.72],
          fR: [-0.2, 0, -0.42],
          aR: [0.75, -0.4],
        },
        'in',
      ),
      K(0.95, {
        hip: [0, -0.3, 0.33],
        ...G([-0.02, 1.18, 0.8], [0, -0.04, 1]),
      }),
      K(1.6, I),
    ],
  },
  // giro completo a ras de cintura
  barrido: {
    dur: 1.9,
    keys: [
      K(0, I),
      K(
        0.4,
        {
          hip: [0.03, -0.22, -0.04],
          hipR: [0.12, 0.5, 0],
          spR: [0.12, 0.25, 0],
          chR: [0.12, 0.55, 0],
          hdR: [-0.2, -1.1, 0],
          ...G([0.34, 1.1, 0.2], [0.95, 0.12, -0.35]),
          eR: [-1, 0.2, 0],
          eL: [1, 0.3, -0.5],
        },
        'out',
      ),
      K(0.7, {
        hip: [0.04, -0.27, -0.05],
        chR: [0.12, 0.66, 0],
        ...G([0.34, 1.12, 0.1], [0.8, 0.12, -0.7]),
      }),
      K(
        0.82,
        {
          hip: [0, -0.24, 0.05],
          hipR: [0.15, 0.1, 0],
          spR: [0.12, 0.1, 0],
          chR: [0.1, 0.1, 0],
          hdR: [-0.25, -0.3, 0],
          ...G([0.0, 1.04, 0.66], [0.15, -0.05, 1]),
        },
        'in',
      ),
      K(
        1.12,
        {
          hipR: [0.12, -0.1, 0],
          chR: [0.1, -0.2, 0],
          ...G([-0.16, 1.06, 0.62], [-0.3, -0.03, 1]),
        },
        'lin',
      ),
      K(
        1.26,
        {
          hipR: [0.1, -0.35, 0],
          chR: [0.1, -0.5, 0],
          hdR: [-0.2, 0.7, 0],
          ...G([-0.46, 1.12, 0.24], [-1, 0.1, 0]),
        },
        'out',
      ),
      K(1.45, {}),
      K(1.9, I),
    ],
  },
  // EJECUCION: hoja al cielo, tiembla de esfuerzo, y cae con todo el cuerpo
  ejecucion: {
    dur: 2.75,
    keys: [
      K(0, I),
      K(
        0.4,
        {
          hip: [0, -0.16, -0.12],
          hipR: [0.02, -0.15, 0],
          spR: [0, 0, 0],
          chR: [-0.05, -0.1, 0],
          hdR: [-0.15, 0.2, 0],
          ...G([-0.16, 1.5, 0.36], [-0.1, 1, 0.12]),
          fL: [0.2, 0, 0.3],
          fR: [-0.24, 0, -0.3],
        },
        'out',
      ),
      K(
        0.82,
        {
          hip: [0, 0.07, -0.12],
          hipR: [-0.14, 0, 0],
          spR: [-0.24, 0, 0],
          chR: [-0.36, 0, 0],
          hdR: [0.02, 0, 0],
          ...G([-0.07, 1.96, 0.0], [0, 0.9, -0.55]),
          eR: [-1, 0.2, 0.3],
          eL: [1, 0.2, 0.3],
        },
        'out',
      ),
      K(0.95, { ...G([-0.05, 1.965, -0.02], [0.03, 0.8, -0.65]) }, 'lin'),
      K(1.03, { ...G([-0.09, 1.96, -0.02], [-0.03, 0.75, -0.7]) }, 'lin'),
      K(
        1.1,
        {
          hip: [0, 0.08, -0.16],
          chR: [-0.42, 0, 0],
          ...G([-0.07, 1.96, -0.06], [0, 0.5, -0.9]),
        },
        'lin',
      ),
      K(
        1.2,
        {
          hip: [0, -0.42, 0.26],
          hipR: [0.45, 0, 0],
          spR: [0.42, 0, 0],
          chR: [0.4, 0, 0],
          hdR: [-0.8, 0, 0],
          ...G([-0.03, 0.6, 0.72], [0, -0.2, 1]),
          eR: [-1, 0.1, 0],
          eL: [1, 0.1, 0],
          fL: [0.22, 0, 0.6],
          fR: [-0.24, 0, -0.34],
          aR: [0.7, -0.4],
        },
        'in',
      ),
      K(1.3, { hip: [0, -0.38, 0.24], ...G([-0.03, 0.66, 0.7], [0, -0.14, 1]) }, 'out'),
      K(2.05, {
        hip: [0, -0.42, 0.22],
        spR: [0.48, 0, 0],
        hdR: [-0.4, 0, 0],
        ...G([-0.03, 0.6, 0.7], [0, -0.2, 1]),
      }),
      K(2.3, {
        hip: [0, -0.3, 0.05],
        ...G([-0.06, 0.8, 0.6], [-0.05, 0.2, 1]),
      }),
      K(2.75, I),
    ],
  },
  // LUNAS: media luna de derecha a izquierda y otra ascendente de vuelta
  lunas: {
    dur: 2.6,
    keys: [
      K(0, I),
      K(
        0.42,
        {
          hip: [-0.05, -0.24, -0.12],
          hipR: [0.1, -0.65, 0],
          spR: [0.1, -0.3, 0],
          chR: [0.05, -0.6, 0],
          hdR: [-0.2, 1.25, 0],
          ...G([-0.5, 1.02, -0.16], [-0.75, -0.05, -0.8]),
          eR: [-1, 0.3, -0.4],
          eL: [0.6, -0.3, 0.8],
          fL: [0.2, 0, 0.3],
          fR: [-0.26, 0, -0.3],
        },
        'out',
      ),
      K(0.78, {
        hip: [-0.06, -0.28, -0.14],
        chR: [0.05, -0.7, 0],
        ...G([-0.46, 1.0, -0.24], [-0.5, -0.05, -1]),
      }),
      K(
        0.9,
        {
          hip: [0.02, -0.22, 0.16],
          hipR: [0.18, 0.25, 0],
          spR: [0.15, 0.15, 0],
          chR: [0.12, 0.3, 0],
          hdR: [-0.35, -0.4, 0],
          ...G([0.02, 1.12, 0.66], [0.25, 0.0, 1]),
          eR: [-1, 0.2, 0],
          eL: [1, 0.2, 0],
          fL: [0.2, 0, 0.48],
        },
        'in',
      ),
      K(
        1.02,
        {
          hipR: [0.12, 0.6, 0],
          chR: [0.08, 0.75, 0],
          hdR: [-0.3, -1.1, 0],
          ...G([0.42, 1.12, 0.3], [1, 0.1, -0.2]),
        },
        'out',
      ),
      K(1.42, {
        hip: [0.05, -0.3, 0.02],
        chR: [0.15, 0.85, 0],
        ...G([0.4, 0.82, 0.12], [0.8, -0.4, -0.7]),
      }),
      K(
        1.55,
        {
          hip: [0, -0.14, 0.22],
          hipR: [0.05, -0.1, 0],
          spR: [0, -0.1, 0],
          chR: [-0.02, -0.2, 0],
          hdR: [-0.2, 0.3, 0],
          ...G([-0.04, 1.3, 0.68], [-0.15, 0.3, 1]),
          fR: [-0.2, 0, 0.42],
          aR: [0, -0.2],
          fL: [0.22, 0, -0.22],
        },
        'in',
      ),
      K(
        1.68,
        {
          hip: [-0.02, -0.02, 0.16],
          hipR: [-0.05, -0.45, 0],
          chR: [-0.15, -0.55, 0],
          hdR: [-0.1, 0.85, 0],
          ...G([-0.4, 1.72, 0.24], [-0.8, 0.8, -0.1]),
        },
        'out',
      ),
      K(1.95, {}),
      K(2.6, I),
    ],
  },
  // CIRCULO DE ESPADAS: clava la suya y llama a las del tumulo
  espadas: {
    dur: 2.4,
    keys: [
      K(0, I),
      K(
        0.55,
        {
          hip: [0, 0.03, -0.04],
          hipR: [-0.08, 0, 0],
          spR: [-0.12, 0, 0],
          chR: [-0.25, 0, 0],
          hdR: [-0.2, 0, 0],
          ...G([-0.05, 1.86, 0.3], [0, -1, 0.12], -0.03),
          hL: [0.08, 1.93, 0.28],
          dL: [0, -1, 0.12],
          eR: [-1, 0.2, 0],
          eL: [1, 0.2, 0],
          fR: [-0.24, 0, -0.1],
          fL: [0.24, 0, 0.1],
        },
        'out',
      ),
      K(0.78, { hip: [0, 0.04, -0.06] }),
      K(
        0.9,
        {
          ...plant,
          hip: [0, -0.42, 0.05],
          hipR: [0.3, 0, 0],
          spR: [0.3, 0, 0],
          chR: [0.25, 0, 0],
          hdR: [-0.3, 0, 0],
          ...G([-0.03, 1.06, 0.5], [0, -1, 0.08], -0.02),
          hL: [0.09, 1.14, 0.48],
        },
        'in',
      ),
      K(1.7, { hip: [0, -0.4, 0.05], hdR: [-0.45, 0, 0] }),
      K(2.4, I),
    ],
  },
  // TUMBA: tres golpes de pomo, cada uno hunde un anillo
  tumba: {
    dur: 4.1,
    keys: [
      K(0, I),
      K(
        0.5,
        {
          ...plant,
          hip: [0, 0, 0],
          hipR: [0, 0, 0],
          spR: [-0.05, 0, 0],
          chR: [-0.12, 0, 0],
          ...G([-0.03, 1.74, 0.42], [0, -1, 0.08], -0.02),
          hL: [0.09, 1.82, 0.4],
        },
        'out',
      ),
      ...[1.0, 1.9, 2.8].flatMap((t) => [
        K(t - 0.1, {
          hip: [0, 0.04, -0.03],
          hipR: [-0.04, 0, 0],
          spR: [-0.1, 0, 0],
          chR: [-0.2, 0, 0],
          hdR: [-0.15, 0, 0],
          ...G([-0.03, 1.8, 0.4], [0, -1, 0.08], -0.02),
          hL: [0.09, 1.88, 0.38],
        }),
        K(
          t,
          {
            hip: [0, -0.3, 0.05],
            hipR: [0.2, 0, 0],
            spR: [0.24, 0, 0],
            chR: [0.22, 0, 0],
            hdR: [-0.2, 0, 0],
            ...G([-0.03, 1.2, 0.48], [0, -1, 0.08], -0.02),
            hL: [0.09, 1.28, 0.46],
          },
          'in',
        ),
        K(t + 0.22, { hip: [0, -0.27, 0.05] }, 'out'),
      ]),
      K(3.4, { hip: [0, -0.36, 0.05], hdR: [0.3, 0, 0] }),
      K(4.1, I),
    ],
  },
  // cambio de fase: se quiebra hacia atras y estalla
  fase: {
    dur: 2.5,
    keys: [
      K(0, I),
      K(
        0.25,
        {
          hip: [0, -0.35, -0.1],
          hipR: [0.4, 0, 0],
          spR: [0.45, 0, 0],
          chR: [0.4, 0, 0],
          hdR: [0.5, 0, 0],
          hR: [-0.3, 0.8, 0.4],
          dR: [-0.3, -0.6, 1],
          hL: [0.16, 1.2, 0.34],
          dL: [0, 0, 0],
          eL: [1, -0.2, 0],
        },
        'snap',
      ),
      K(0.95, {
        hip: [0, -0.44, -0.06],
        hR: [-0.3, 0.74, 0.42],
        hL: [0.1, 1.24, 0.32],
      }),
      K(
        1.1,
        {
          hip: [0, 0.06, 0.08],
          hipR: [-0.18, 0, 0],
          spR: [-0.32, 0, 0],
          chR: [-0.5, 0, 0],
          hdR: [-0.7, 0, 0],
          hR: [-0.76, 1.5, 0.0],
          dR: [-0.7, 1, 0],
          eR: [-1, -0.2, -0.5],
          hL: [0.76, 1.46, 0.0],
          dL: [0, 0, 0],
          eL: [1, -0.2, -0.5],
          fL: [0.26, 0, 0.16],
          fR: [-0.27, 0, -0.2],
        },
        'snap',
      ),
      ...[1.2, 1.3, 1.4, 1.5, 1.6, 1.7].map((t, i) =>
        K(
          t,
          {
            hdR: [-0.7, i % 2 ? 0.05 : -0.05, 0],
            hR: [-0.76, 1.5 + (i % 2 ? 0.02 : 0), 0],
          },
          'lin',
        ),
      ),
      K(2.5, I),
    ],
  },
};
// ---- capa: 3 cadenas de 3 huesos (verlet en mundo, sin asignar memoria)
const q = new THREE.Quaternion();
const qy = new THREE.Quaternion();
const qr = new THREE.Quaternion();
const p = V3();
const a = V3();
const b = V3();
const UP = V3(0, 1, 0);
const R0 = [];
const RL = [];
const RD = [];

for (let c = 0; c < 3; c++) {
  const P = [0, 1, 2].map((j) => V3(...D.rest['c' + c + j]));
  P.push(V3([-0.19, 0, 0.19][c] * 1.7, 0.16, -0.33 - (c === 1 ? 0.02 : 0)));
  R0.push(P);
  RL.push([0, 1, 2].map((j) => P[j].distanceTo(P[j + 1])));
  RD.push([0, 1, 2].map((j) => P[j + 1].clone().sub(P[j]).normalize()));
}

const RC = V3(...D.rest.chest);

function cape(e, dt) {
  const v = e.v;
  const dead = e.dead;
  const X = v?.x;

  if (!X?.c00) {
    return;
  }

  const S = e.c.scale;
  const B = v.rig.B;
  const cy = Math.cos(e.root.rotation.y);
  const sy = Math.sin(e.root.rotation.y);
  const rp = e.root.position;
  const my = v.rig.model.position.y;
  let C = e.capeS;
  const init = !C || Math.hypot(C.x - rp.x, C.z - rp.z) > 1.5;

  if (!C) {
    C = e.capeS = {
      P: new Float32Array(36),
      O: new Float32Array(36),
      x: 0,
      z: 0,
      t: rnd(0, 9),
    };
  }

  C.x = rp.x;
  C.z = rp.z;
  C.t += dt;
  q.copy(B.hips.quaternion);
  p.copy(B.hips.position);
  p.add(a.copy(B.spine.position).applyQuaternion(q));
  q.multiply(B.spine.quaternion);
  p.add(a.copy(B.chest.position).applyQuaternion(q));
  q.multiply(B.chest.quaternion);
  a.set(0, 0, 1).applyQuaternion(q);
  const yaw = Math.atan2(a.x, a.z);

  if (dead) {
    qy.copy(q);
  } else {
    qy.setFromAxisAngle(UP, yaw);
  }

  const hx = B.hips.position.x;
  const hz = B.hips.position.z;
  const ys = Math.sin(yaw);
  const yc = Math.cos(yaw);
  const h = Math.min(dt, 0.034);
  const g = h * h;
  const P = C.P;
  const O = C.O;
  const wind = Math.sin(C.t * 1.3) * 0.5 + Math.sin(C.t * 2.9) * 0.3 * (dead ? 0 : 1);

  for (let c = 0; c < 3; c++) {
    a.copy(R0[c][0]).sub(RC).applyQuaternion(q).add(p);

    for (let j = 0; j < 4; j++) {
      const i = (c * 4 + j) * 3; // punto en reposo (modelo) -> b
      b.copy(R0[c][j]).sub(R0[c][0]).applyQuaternion(qy).add(a);
      const wx = rp.x + S * (cy * b.x + sy * b.z);
      const wy = S * b.y + my * S * 0 + rp.y + my;
      const wz = rp.z + S * (cy * b.z - sy * b.x);

      if (j === 0 || init) {
        P[i] = O[i] = wx;
        P[i + 1] = O[i + 1] = wy;
        P[i + 2] = O[i + 2] = wz;
        continue;
      }

      const vx = (P[i] - O[i]) * 0.965;
      const vy = (P[i + 1] - O[i + 1]) * 0.965;
      const vz = (P[i + 2] - O[i + 2]) * 0.965;
      O[i] = P[i];
      O[i + 1] = P[i + 1];
      O[i + 2] = P[i + 2];
      const k = (dead ? 0 : j === 1 ? 60 : j === 2 ? 26 : 14) * g;
      P[i] += vx + (wx - P[i]) * k + wind * j * 0.35 * g;
      P[i + 1] += vy - 9 * g + (wy - P[i + 1]) * k * 0.5;
      P[i + 2] += vz + (wz - P[i + 2]) * k + wind * (c - 1) * 0.3 * g;
    }

    for (let it = 0; it < 2; it++) {
      for (let j = 1; j < 4; j++) {
        const i = (c * 4 + j) * 3;
        const l = RL[c][j - 1] * S;
        const x = P[i] - P[i - 3];
        const y = P[i + 1] - P[i - 2];
        const z = P[i + 2] - P[i - 1];
        const d = l / (Math.hypot(x, y, z) || 1);
        P[i] = P[i - 3] + x * d;
        P[i + 1] = P[i - 2] + y * d;
        P[i + 2] = P[i - 1] + z * d;
        // detras del cuerpo y sobre el suelo
        const ux = (P[i] - rp.x) / S;
        const uz = (P[i + 2] - rp.z) / S;
        let lx = cy * ux - sy * uz - hx;
        let lz = sy * ux + cy * uz - hz;
        const al = lx * ys + lz * yc;
        const mx = -0.15 - 0.03 * j;

        if (al > mx && !dead) {
          const w = mx - al;
          lx += ys * w + hx;
          lz += yc * w + hz;
          P[i] = rp.x + S * (cy * lx + sy * lz);
          P[i + 2] = rp.z + S * (cy * lz - sy * lx);
        }

        const top = P[c * 12 + 1] - S * (0.12 + 0.2 * j);

        if (!dead && P[i + 1] > top) {
          O[i + 1] += (top - P[i + 1]) * 0.5;
          P[i + 1] = top;
        } // nunca vuela por encima de los hombros

        if (P[i + 1] < 0.05) {
          P[i + 1] = 0.05;

          if (dead) {
            O[i] = P[i];
            O[i + 2] = P[i + 2];
          }
        }
      }
    }

    for (let j = 0; j < 3; j++) {
      const i = (c * 4 + j) * 3;
      const o = X['c' + c + j];
      let x = (P[i] - rp.x) / S;
      let z = (P[i + 2] - rp.z) / S;
      o.position.set(cy * x - sy * z, (P[i + 1] - rp.y - my) / S, sy * x + cy * z);
      x = P[i + 3] - P[i];
      z = P[i + 5] - P[i + 2];
      b.set(cy * x - sy * z, P[i + 4] - P[i + 1], sy * x + cy * z).normalize();
      o.quaternion.copy(
        qr.setFromUnitVectors(a.copy(RD[c][j]).applyQuaternion(qy), b).multiply(qy),
      );
    }
  }
}

// ---- patrones: cola por fase. Se adelanta al elegir; si la distancia no sirve, busca el siguiente que si
const Q = [
  ['combo', 'ejecucion', 'estocada', 'lunas', 'combo', 'espadas', 'barrido'],
  ['tumba', 'combo', 'ejecucion', 'lunas', 'estocada', 'espadas', 'combo'],
  ['espadas', 'ejecucion', 'combo', 'tumba', 'lunas', 'combo', 'ejecucion', 'estocada'],
];
const REACH = {
  combo: [0, 3.6],
  estocada: [0, 6.2],
  barrido: [0, 3.2],
  ejecucion: [1.5, 13],
  lunas: [0, 11],
  espadas: [0, 16],
  tumba: [0, 9],
};
const BIG = { ejecucion: 1, lunas: 1, espadas: 1, tumba: 1 };

const boom = (e, ctx, pos, o, d) => {
  e.area({ pos, ...o, dmg: d, heavy: true, unblockable: true });
};

const line = (e, ctx, o, ang, len, w, t0, dur, dmg) => {
  const d = V3(Math.sin(ang), 0, Math.cos(ang));
  const p0 = o.clone();
  e.at(t0, () => e.tele('line', p0, { dir: d, len, w, dur, unblockable: true }));
  e.at(t0 + dur, () => {
    boom(e, ctx, p0, { shape: 'line', dir: d, len, w }, dmg);
    ctx.fx?.groundSlash?.(p0, d, len, 0x59c8ff);
    ctx.fx?.spikes?.(p0, d, { element: e.element || 'hielo', len });
    ctx.fx?.burst?.('stone', a.copy(p0).addScaledVector(d, 2.4), UP, 1.6);
    e.shake(0.55);
  });
};

export default {
  id: 'jarl',
  tier: 5,
  type: {
    label: 'Jarl del Túmulo',
    hp: 1900,
    speed: 3.5,
    walk: 1.55,
    radius: 0.6,
    height: 2.35,
    scale: 1.2,
    mass: 5,
    poiseMax: 260,
    ring: 3.8,
    reach: 3.5,
    cool: [0.5, 1],
    big: [0.5, 1.2],
    turn: 5.2,
    emI: 3,
    rim: 0.7,
    rimC: 0x9fc4ee,
    stop: 1.45,
  },
  data: D,
  variants: [{}],
  body: { h: 1.0, r: 0.17, a: 0.62, w: 0.25, k: 1.35 },
  idle: I,
  clips,
  chain: {
    combo: 1.1,
    estocada: 1,
    barrido: 0.8,
    ejecucion: 1.2,
    lunas: 1.2,
    espadas: 0.8,
    tumba: 0.8,
    fase: 0.3,
  },
  gait: {
    a: 0.66,
    b: 0.4,
    d0: 0.66,
    d1: 0.5,
    run: 3,
    lift: 0.11,
    crouch: 0.035,
    sway: 0.05,
    yaw: 0.13,
    roll: 0.05,
    bob: 0.022,
    arm: 0.03,
    lean: 0.05,
    hit: 0.075,
    w: 0.9,
  },
  cuts: ['head', 'uaR', 'uaL', 'ulR', 'ulL', 'spine'],
  rag: {
    mass: 165,
    tools: { R: 1.3 },
    toolMass: 0.05,
    radii: { torso: 0.19, pelvis: 0.17, head: 0.12 },
  },
  anat: { com: 0.45, spring: 1.15, elbow: 0.8 },
  crk: 0,
  blade: [0.35, 1.75],
  ai: 'melee',
  phases: [0.65, 0.3],
  onSpawn(e) {
    e.qi = 0;
    e.trans = 0;
    e.capeS = null;
    e.sfx('boss_intro');
  },
  onUpdate(e, dt) {
    if (e.vis || e.time < 0.1) {
      cape(e, dt);
    }
  },
  // cadaver: la capa sigue cayendo sobre el suelo hasta que el trapo se asienta
  onDeath(e) {
    e.task((dt, t) => {
      if (e.v.rd.active && !e.disposed) {
        cape(e, dt);
      }

      return !e.disposed && t < 5 && !(t > 1.5 && e.v.rd.settled);
    });
  },
  onPhase(e, n) {
    e.trans = n;
    e.qi = 0;
    e.cool = 0;
    e.bigCd = 0;
    const s = 1 + 0.1 * n;
    e.c = {
      ...e.c,
      speed: 3.5 * s,
      cool: n > 1 ? [0.3, 0.7] : [0.5, 1],
      big: n > 1 ? [0.3, 0.8] : [0.4, 1],
    };

    if (['move', 'attack', 'recover', 'hurt'].includes(e.state)) {
      e.startAttack('fase');
    }
  },
  brain(e, ctx, { dist, off, big }) {
    if (e.trans) {
      return 'fase';
    }

    if (e.cool > 0 || Math.abs(off) > 0.7) {
      return null;
    }

    const L = Q[e.phase || 0];

    for (let i = 0; i < L.length; i++) {
      const n = L[(e.qi + i) % L.length];
      const r = REACH[n];

      if (dist < r[0] || dist > r[1] || (BIG[n] && !big)) {
        continue;
      }

      if (i > 2 && dist > 4) {
        break;
      }

      e.qi = (e.qi + i + 1) % L.length;
      return n;
    }

    return null;
  },
  attacks: {
    combo: {
      max: 3.7,
      first: 0.64,
      track: 0.1,
      turn: 6,
      hits: [
        { t: 0.64, range: 3.3, arc: 2.3, dmg: 42 },
        { t: 1.04, range: 3.3, arc: 2.3, dmg: 42 },
        { t: 1.98, range: 3.6, arc: 1.2, dmg: 64, heavy: true },
      ],
      lunge: [
        { t: 0.54, v: 6 },
        { t: 0.94, v: 6 },
        { t: 1.88, v: 8 },
      ],
    },
    estocada: {
      max: 6.2,
      first: 0.72,
      track: 0.16,
      hits: [
        {
          t: 0.72,
          shape: 'line',
          len: 5.6,
          w: 1.3,
          dmg: 52,
          heavy: true,
          tele: 0.6,
        },
      ],
      lunge: [{ t: 0.62, v: 15 }],
    },
    barrido: {
      max: 3.4,
      first: 0.82,
      track: 0.82,
      turn: 0,
      hits: [{ t: 0.95, shape: 'circle', r: 3.7, dmg: 52, heavy: true, tele: 0.85 }],
      tick(e, dt, T) {
        if (T > 0.76 && T < 1.14) {
          e.ry -= (dt * TAU) / 0.38;
        }
      },
    },
    // tajo en linea de 14 m. Fase 2: tras el, dos grietas a los lados. Fase 3: abanico de tres y una ultima al centro
    ejecucion: {
      big: true,
      min: 0,
      max: 13,
      cd: [0, 0],
      first: 1.2,
      track: 0.42,
      turn: 4.5,
      expose: 1.6,
      hold: 0.2,
      run(e, ctx) {
        e.sfx('charge_boss');
        e.at(0.45, () => e.sfx('telegraph'));
        const T = e.tele('line', e.pos, {
          dir: e.dir,
          len: 14,
          w: 2.4,
          dur: 1.2,
          unblockable: true,
        });
        e.exeT = T;
        const o = V3();
        e.at(0.8, () => {
          o.copy(e.pos);
          const g = e.ry;
          const d = V3(Math.sin(g), 0, Math.cos(g));
          T?.pos?.copy(o);
          T?.dir?.copy(d);
          e.exeT = null;
          e.at(1.2, () => {
            e.sfx('execution');
            boom(e, ctx, o, { shape: 'line', dir: d, len: 14, w: 2.4 }, 125);
            ctx.fx?.groundSlash?.(o, d, 14, 0x59c8ff);
            ctx.fx?.spikes?.(o, d, { element: e.element || 'hielo', len: 14 });
            e.slam(V3(o.x + d.x * 2.6, 0, o.z + d.z * 2.6), 2.2);
            e.shake(0.9);
          });

          if (e.phase > 0) {
            for (const s of [-1, 1]) {
              line(e, ctx, o, g + s * 0.42, 13, 1.9, 1.2, 0.75, 95);
            }
          }

          if (e.phase > 1) {
            line(e, ctx, o, g, 14, 2.2, 1.95, 0.7, 95);
          }
        });
      },
      tick(e) {
        const T = e.exeT;

        if (T) {
          T.pos?.copy(e.pos);
          T.dir?.set(Math.sin(e.ry), 0, Math.cos(e.ry));
        }
      },
    },
    // dos medias lunas que vuelan: se atraviesan con dash o se devuelven con parry
    lunas: {
      big: true,
      max: 12,
      first: 0.9,
      track: 0.14,
      turn: 5,
      expose: 1.4,
      run(e, ctx) {
        e.sfx('charge_boss');

        const cut = (t, dur, ph) => {
          let T;
          e.at(t - dur, () => {
            T = e.tele('line', e.pos, { dir: e.dir, len: 12, w: 3.8, dur });
            e.moonT = T;
          });
          e.at(t, () => {
            e.moonT = null;
            const g = e.ry;
            const d = V3(Math.sin(g), 0, Math.cos(g));
            e.sfx('moons');
            e.melee({ range: 2.9, arc: 3, dmg: 85, heavy: true });
            e.shoot('moon', {
              from: V3(e.pos.x + d.x * 2.3, 1, e.pos.z + d.z * 2.3),
              dir: d,
              speed: 15 + ph * 2,
              dmg: 85,
              heavy: true,
            });
          });
        };

        cut(0.9, 0.75, 0);
        cut(1.55, 0.62, 1);
      },
      tick(e, dt, T) {
        const M = e.moonT;

        if (M && M.dir) {
          M.pos?.copy(e.pos);
          M.dir.set(Math.sin(e.ry), 0, Math.cos(e.ry));
        }

        if (T > 0.95 && T < 1.42) {
          const p = e.ctx.player.pos;
          const w = Math.atan2(p.x - e.pos.x, p.z - e.pos.z) - e.ry;
          const o = Math.atan2(Math.sin(w), Math.cos(w));
          e.ry += Math.max(-4 * dt, Math.min(4 * dt, o));
        }
      },
    },
    // 12 espadas: rueda alrededor del jugador en dos tandas alternas; en fase 3, filas cruzadas
    espadas: {
      big: true,
      max: 18,
      first: 0.9,
      expose: 1.5,
      hold: 1.2,
      run(e, ctx) {
        e.sfx('necro_cast');
        e.at(0.9, () => {
          e.slam(V3(e.pos.x + e.dir.x * 0.6, 0, e.pos.z + e.dir.z * 0.6), 1.2);
          e.sfx('swords_fall');
          const c = e.aim(18);
          const g = rnd(0, TAU);

          const f = (x, z, delay) => {
            const B = (ctx.bounds || 19.3) - 0.5;
            x += c.x;
            z += c.z;

            if (Math.abs(x) < B && Math.abs(z) < B) {
              e.fall(V3(x, 0, z), {
                delay,
                r: 1.25,
                dmg: 88,
                kind: 'sword',
                scale: 1,
                unblockable: true,
              });
            }
          };

          // la segunda tanda se anuncia despues: el hueco de una es el blanco de la otra
          if (e.phase < 2) {
            f(0, 0, 1);

            for (let i = 0; i < 5; i++) {
              const w = g + (i * TAU) / 5;
              f(Math.sin(w) * 2.9, Math.cos(w) * 2.9, 1);
            }

            e.after(0.65, () => {
              f(0, 0, 1.05);

              for (let i = 0; i < 5; i++) {
                const u = g + ((i + 0.5) * TAU) / 5;
                f(Math.sin(u) * 2.9, Math.cos(u) * 2.9, 1.05);
              }
            });
          } else {
            for (let k = 0; k < 3; k++) {
              e.after(k * 0.55, () => {
                for (let i = 0; i < 4; i++) {
                  const s = (i - 1.5) * 2.55;
                  const t = (k - 1) * 2.9;
                  const cg = Math.cos(g);
                  const sg = Math.sin(g);
                  f(cg * s + sg * t, -sg * s + cg * t, 0.95);
                }
              });
            }
          }
        });
      },
    },
    // anillos alternos: fuera, dentro, fuera... la zona ya hundida queda a salvo
    tumba: {
      big: true,
      max: 10,
      first: 1.0,
      turn: 0,
      track: 1,
      expose: 1.7,
      run(e, ctx) {
        e.sfx('charge_boss');
        const c = e.pos.clone();
        const inv = e.phase > 1 && Math.random() < 0.5;
        const A = [
          [0, 3.6],
          [3.6, 7.2],
          [7.2, 11],
        ];
        const S = inv ? [1, 0, 2] : [0, 1, 2];
        S.forEach((n, i) => {
          const t = 1.0 + i * 0.9;
          const [r0, r] = A[n];
          e.at(t - 0.9, () =>
            r0
              ? e.tele('ring', c, { r0, r, dur: 0.9, unblockable: true })
              : e.tele('circle', c, { r, dur: 0.9, unblockable: true }),
          );
          e.at(t, () => {
            boom(e, ctx, c, r0 ? { shape: 'ring', r0, r } : { shape: 'circle', r }, 110);
            e.sfx('slam_huge');
            ctx.fx?.nova?.(c, { element: e.element || 'hielo', r, dur: 0.4 });
            e.shake(0.6);
          });
        });
      },
    },
    // transicion: estallido que aparta y abre la fase
    fase: {
      big: true,
      max: 99,
      weight: 0,
      when: () => false,
      first: 1.1,
      turn: 0,
      expose: 0,
      run(e, ctx) {
        const c = e.pos.clone();
        e.sfx('boss_phase');
        e.tele('circle', c, { r: 5.5, dur: 1.1, unblockable: true });
        e.at(1.1, () => {
          e.trans = 0;
          ctx.fx?.phase?.(c, { element: e.element || 'hielo' });
          boom(e, ctx, c, { shape: 'circle', r: 5.5 }, 55);
          ctx.slowmo?.(0.35);
          e.shake(1);
          e.slam(c, 3);
        });
      },
    },
  },
};
