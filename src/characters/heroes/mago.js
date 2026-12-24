// ELDRID, la última runista: bastón a dos manos con cadena cinética larga; tres runas flotantes que se encienden con cada golpe.
import { lerp, mix } from '../fighter.js';
import { partGeometry } from '../rig.js';
import { blow, arcH, arcV, two, add, sculptWeapon } from './shared/staff-clips.js';
import { falls } from './shared/blade-clips.js';
import { BODY, HAND, CLOTH, WEAPON, REST, CHAINS } from '../../data/mago-data.js';

const Z = [0, 0, 0];
const IDLE = {
  hip: [0.02, -0.045, 0],
  hipR: [0.02, -0.22, 0.03],
  spR: [0.02, -0.06, -0.03],
  chR: [0.02, -0.08, -0.03],
  hdR: [-0.03, 0.3, 0.03],
  hR: [-0.37, 1.1, 0.2],
  dR: [-0.05, 1, 0.12],
  eR: [-0.8, -0.5, -0.7],
  hL: [0.27, 1.02, 0.24],
  dL: Z,
  eL: [0.8, -0.4, -0.7],
  sN: Z,
  fR: [-0.14, 0, -0.13],
  aR: [0, -0.5],
  kR: [-0.4, 0, 1],
  fL: [0.12, 0, 0.13],
  aL: [0, 0.16],
  kL: [0.2, 0, 1],
};
const I = (o) => ({ ...IDLE, ...o });

function makeClips() {
  const C = {};
  const SEP = -0.3;

  const H2 = (a, s = SEP) => {
    const f = arcH(a);
    return (u, ub = u) => two(f(u, ub), s);
  };

  {
    // LIGERO 1: barrido a dos manos de derecha a izquierda; la punta de cristal llega tarde
    const a = H2({
      h: [92, -38],
      b: [150, -58],
      y: [1.34, 1.1],
      el: [16, -6],
      r: [0.34, 0.38],
      rb: 0.1,
      cz: [0.04, 0.16],
    });
    const W = I({
      hip: [-0.05, -0.11, -0.09],
      hipR: [0.02, -0.58, 0.03],
      spR: [0.02, -0.24, 0.04],
      chR: [-0.02, -0.34, 0.06],
      hdR: [-0.03, 1.0, 0],
      eR: [-1, -0.1, -0.5],
      eL: [0.9, -0.6, 0.2],
      fR: [-0.19, 0, -0.27],
      aR: [0.1, -0.7],
      fL: [0.13, 0, 0.16],
      aL: [0, 0.05],
    });
    const S = I({
      hip: [0.05, -0.16, 0.12],
      hipR: [0.12, 0.44, -0.03],
      spR: [0.1, 0.22, -0.04],
      chR: [0.12, 0.34, -0.06],
      hdR: [-0.14, -0.7, 0],
      eR: [-0.8, -0.6, 0.3],
      eL: [1, -0.4, -0.5],
      fR: [-0.13, 0, 0.26],
      aR: [0, -0.05],
      fL: [0.17, 0, -0.22],
      aL: [0.4, 0.45],
    });
    C.light1 = {
      dur: 0.46,
      keys: [
        { t: 0, ...mix(IDLE, W, 0.5), ...a(0.05) },
        { t: 0.11, ...W, ...a(0), ease: 'out' },
        ...blow(0.11, 0.215, 10, W, S, a),
        {
          t: 0.27,
          ...S,
          ...a(1.06),
          hip: [0.06, -0.17, 0.13],
          chR: [0.13, 0.44, -0.07],
          ease: 'out',
        },
        { t: 0.46, ...mix(S, IDLE, 0.45), ...a(0.92) },
      ],
      events: [
        { t: 0.17, name: 'hit' },
        { t: 0.29, name: 'end' },
      ],
    };
  }

  {
    // LIGERO 2: revés con el cristal, de izquierda a derecha y ascendente
    const a = H2({
      h: [-40, 70],
      b: [-92, 96],
      y: [1.06, 1.34],
      el: [-12, 18],
      r: [0.36, 0.36],
      rb: 0.1,
      cz: [0.14, 0.06],
    });
    const W = I({
      hip: [0.06, -0.18, 0.05],
      hipR: [0.14, 0.5, -0.03],
      spR: [0.12, 0.24, -0.04],
      chR: [0.14, 0.36, -0.05],
      hdR: [-0.16, -0.86, 0],
      eR: [-0.7, -0.6, 0.4],
      eL: [1, -0.3, -0.5],
      fR: [-0.13, 0, 0.2],
      aR: [0, -0.05],
      fL: [0.17, 0, -0.24],
      aL: [0.45, 0.4],
    });
    const S = I({
      hip: [-0.05, -0.09, 0.11],
      hipR: [-0.01, -0.46, 0.04],
      spR: [-0.02, -0.24, 0.04],
      chR: [-0.08, -0.36, 0.07],
      hdR: [0, 0.94, 0.03],
      eR: [-1, -0.3, -0.4],
      eL: [0.9, -0.6, 0.1],
      fR: [-0.18, 0, -0.22],
      aR: [0.3, -0.55],
      fL: [0.13, 0, 0.28],
      aL: [0, 0.05],
    });
    C.light2 = {
      dur: 0.46,
      keys: [
        { t: 0, ...W, ...a(0.05) },
        { t: 0.1, ...W, ...a(-0.05), hip: [0.065, -0.2, 0.03], ease: 'out' },
        ...blow(0.1, 0.205, 10, W, S, a),
        { t: 0.265, ...S, ...a(1.06), chR: [-0.12, -0.46, 0.08], ease: 'out' },
        { t: 0.46, ...mix(S, IDLE, 0.45), ...a(0.9) },
      ],
      events: [
        { t: 0.165, name: 'hit' },
        { t: 0.285, name: 'end' },
      ],
    };
  }

  {
    // LIGERO 3: estampida vertical: alza el bastón sobre la cabeza y lo descarga con zancada
    const a = arcV({
      h: [104, -14],
      b: [136, -10],
      cy: [1.36, 1.24],
      cz: [0.02, 0.16],
      r: [0.4, 0.42],
      x: [-0.12, -0.06],
      two: SEP,
    });
    const W = I({
      hip: [-0.02, 0.02, -0.07],
      hipR: [-0.1, -0.2, 0],
      spR: [-0.12, -0.1, 0],
      chR: [-0.24, -0.12, 0.02],
      hdR: [0.05, 0.35, 0],
      eR: [-1, 0.1, 0.2],
      eL: [1, 0.1, 0.2],
      fR: [-0.16, 0, -0.24],
      aR: [0.4, -0.4],
      fL: [0.14, 0.04, 0.12],
      aL: [0.1, 0.1],
    });
    const S = I({
      hip: [0, -0.27, 0.24],
      hipR: [0.26, 0.12, 0],
      spR: [0.2, 0.06, 0],
      chR: [0.22, 0.08, 0],
      hdR: [-0.42, -0.2, 0],
      eR: [-1, -0.4, -0.2],
      eL: [1, -0.4, -0.2],
      fR: [-0.16, 0, -0.3],
      aR: [0.8, -0.3],
      kR: [-0.3, 0, 1],
      fL: [0.15, 0, 0.52],
      aL: [0, 0.08],
    });
    C.light3 = {
      dur: 0.62,
      keys: [
        { t: 0, ...mix(IDLE, W, 0.5), ...a(0.15) },
        { t: 0.17, ...W, ...a(0), ease: 'out' },
        { t: 0.2, ...W, ...a(-0.04) },
        ...blow(0.2, 0.3, 9, W, S, a),
        { t: 0.345, ...S, ...a(1.05), hip: [0, -0.3, 0.25], ease: 'out' },
        { t: 0.44, ...S, ...a(1) },
        { t: 0.62, ...mix(S, IDLE, 0.5), ...a(0.75) },
      ],
      events: [
        { t: 0.265, name: 'hit' },
        { t: 0.42, name: 'end' },
      ],
    };
  }

  {
    // FUERTE: el cristal bebe luz en alto y se clava en el suelo: onda
    const G = (y, z, s = 0, x = -0.06) => two({ hR: [x, y, z], dR: [0, 1, s] }, -0.3);
    const W = I({
      hip: [-0.02, 0.02, -0.08],
      hipR: [-0.1, -0.3, 0],
      spR: [-0.12, -0.14, 0],
      chR: [-0.24, -0.18, 0.03],
      hdR: [-0.1, 0.5, 0],
      ...G(1.66, 0.3, 0.1, -0.12),
      eR: [-1, 0.1, 0.2],
      eL: [1, 0, 0.1],
      fR: [-0.17, 0, -0.26],
      aR: [0.2, -0.55],
      fL: [0.14, 0, 0.18],
      aL: [0, 0.08],
    });
    const S = I({
      hip: [0, -0.36, 0.16],
      hipR: [0.34, 0.06, 0],
      spR: [0.26, 0.04, 0],
      chR: [0.26, 0.04, 0],
      hdR: [-0.34, -0.08, 0],
      ...G(1.12, 0.52, 0.16),
      eR: [-1, -0.3, -0.2],
      eL: [1, -0.3, -0.2],
      fR: [-0.18, 0, -0.32],
      aR: [0.9, -0.3],
      kR: [-0.35, 0, 1],
      fL: [0.17, 0, 0.42],
      aL: [0, 0.12],
      kL: [0.35, 0, 1],
    });
    C.heavy_charge = {
      dur: 0.8,
      loop: true,
      mask: 'full',
      keys: [
        { t: 0, ...W },
        {
          t: 0.2,
          ...add(W, {
            hip: [-0.003, -0.01, -0.003],
            hR: [0, 0.008, 0],
            hL: [0, 0.008, 0],
          }),
        },
        {
          t: 0.4,
          ...add(W, {
            hip: [0.003, -0.003, 0],
            hR: [0.004, -0.003, 0],
            hL: [0.004, -0.003, 0],
            chR: [-0.02, 0, 0],
          }),
        },
        {
          t: 0.6,
          ...add(W, {
            hip: [-0.002, -0.012, -0.002],
            hR: [-0.003, 0.006, 0],
            hL: [-0.003, 0.006, 0],
          }),
        },
        { t: 0.8, ...W },
      ],
    };
    C.heavy = {
      dur: 0.84,
      keys: [
        { t: 0, ...W },
        {
          t: 0.11,
          ...add(W, {
            hip: [0, 0.03, -0.02],
            hR: [0, 0.05, -0.02],
            hL: [0, 0.05, -0.02],
            chR: [-0.06, 0, 0],
          }),
          ease: 'out',
        },
        ...blow(0.11, 0.22, 9, W, S, (u) =>
          G(
            lerp(1.71, 1.12, u * u * 0.5 + u * 0.5),
            lerp(0.28, 0.52, u) + Math.sin(u * 3.14) * 0.05,
            lerp(0.08, 0.16, u),
          ),
        ),
        {
          t: 0.27,
          ...add(S, {
            hip: [0, -0.03, 0.01],
            hR: [0, -0.03, 0],
            hL: [0, -0.03, 0],
          }),
          ease: 'out',
        },
        { t: 0.5, ...S },
        { t: 0.84, ...IDLE },
      ],
      events: [
        { t: 0.2, name: 'hit' },
        { t: 0.52, name: 'end' },
      ],
    };
  }

  // conjuros: la mano izquierda dibuja y el bastón da la orden
  const UP = I({
    hip: [0, 0.0, -0.05],
    hipR: [-0.08, -0.2, 0],
    spR: [-0.1, -0.08, 0],
    chR: [-0.22, -0.1, 0],
    hdR: [-0.35, 0.15, 0],
    hR: [-0.34, 1.62, 0.22],
    dR: [-0.05, 1, 0.1],
    eR: [-1, -0.2, -0.2],
    hL: [0.4, 1.52, 0.3],
    dL: [-0.4, 0.8, 0.3],
    eL: [1, -0.4, -0.4],
    fR: [-0.16, 0, -0.18],
    aR: [0.35, -0.4],
  });
  const DN = I({
    hip: [0.02, -0.22, 0.14],
    hipR: [0.2, 0.2, 0],
    spR: [0.18, 0.12, 0],
    chR: [0.18, 0.18, 0],
    hdR: [-0.25, -0.3, 0],
    hR: [-0.26, 1.18, 0.58],
    dR: [0.02, 0.42, 1],
    eR: [-1, -0.5, -0.3],
    hL: [0.52, 0.98, 0.1],
    dL: [-0.2, 0.4, 0.9],
    eL: [0.8, -0.3, -0.9],
    fR: [-0.15, 0, -0.28],
    aR: [0.5, -0.4],
    fL: [0.14, 0, 0.32],
    aL: [0, 0.1],
  });
  const LA = (a, b, c) => ({
    L: [
      [0, 'relajada'],
      [a, 'abierta'],
      [b, 'puno'],
      [c, 'relajada'],
    ],
  });
  C.sk_fuego = {
    dur: 0.98,
    hands: LA(0.1, 0.44, 0.8),
    keys: [
      { t: 0, ...IDLE },
      { t: 0.24, ...UP, ease: 'io' },
      {
        t: 0.38,
        ...add(UP, {
          hip: [0, 0.02, -0.01],
          hR: [0, 0.05, 0],
          hL: [0.02, 0.05, -0.02],
        }),
      },
      ...blow(0.38, 0.5, 8, UP, DN, (u) => ({
        hR: [lerp(-0.34, -0.26, u), lerp(1.67, 1.18, u), lerp(0.22, 0.58, u)],
        dR: [lerp(-0.05, 0.02, u), lerp(1, 0.42, u), lerp(0.1, 1, u)],
      })),
      { t: 0.62, ...add(DN, { hip: [0, -0.03, 0.01] }) },
      { t: 0.98, ...IDLE },
    ],
    events: [
      { t: 0.47, name: 'hit' },
      { t: 0.66, name: 'end' },
    ],
  };

  {
    const A = I({
      hip: [0, -0.1, -0.08],
      hipR: [0.02, 0.34, 0],
      spR: [0.02, 0.16, 0],
      chR: [0, 0.3, 0],
      hdR: [-0.03, -0.65, 0],
      hL: [0.24, 1.18, 0.12],
      dL: [-0.4, 0.2, -0.9],
      eL: [1, -0.4, -0.7],
      hR: [-0.42, 1.22, 0.06],
      dR: [-0.25, 1, 0.05],
      fR: [-0.17, 0, -0.24],
    });
    const B = I({
      hip: [0, -0.18, 0.16],
      hipR: [0.12, -0.3, 0],
      spR: [0.12, -0.14, 0],
      chR: [0.1, -0.26, 0],
      hdR: [-0.16, 0.62, 0],
      hL: [0.13, 1.32, 0.56],
      dL: [-0.9, 0.15, 0],
      eL: [1, -0.5, 0],
      hR: [-0.5, 1.16, -0.06],
      dR: [-0.35, 1, -0.2],
      fR: [-0.18, 0, -0.32],
      aR: [0.5, -0.5],
      fL: [0.14, 0, 0.32],
    });
    C.sk_hielo = {
      dur: 0.88,
      hands: LA(0, 2, 2),
      keys: [
        { t: 0, ...IDLE },
        { t: 0.2, ...A, ease: 'io' },
        { t: 0.28, ...add(A, { hL: [0, 0, -0.03] }) },
        ...blow(0.28, 0.38, 7, A, B, () => ({})),
        { t: 0.5, ...add(B, { hL: [0, 0.01, -0.02] }) },
        { t: 0.88, ...IDLE },
      ],
      events: [
        { t: 0.355, name: 'hit' },
        { t: 0.54, name: 'end' },
      ],
    };
  }

  {
    const A = I({
      hip: [-0.03, -0.12, -0.1],
      hipR: [0.03, -0.55, 0],
      spR: [0.02, -0.22, 0],
      chR: [0, -0.34, 0],
      hdR: [-0.03, 1.0, 0],
      hR: [-0.36, 1.24, -0.08],
      dR: [0.1, 0.1, 1],
      eR: [-1, 0.2, -0.6],
      hL: [0.06, 1.24, 0.3],
      dL: Z,
      eL: [1, -0.4, 0],
      fR: [-0.18, 0, -0.28],
      aR: [0, -0.8],
    });
    const B = I({
      hip: [0.02, -0.19, 0.2],
      hipR: [0.14, 0.24, 0],
      spR: [0.12, 0.14, 0],
      chR: [0.1, 0.26, 0],
      hdR: [-0.22, -0.44, 0],
      hR: [-0.1, 1.26, 0.56],
      dR: [0.04, 0.06, 1],
      eR: [-1, -0.4, 0],
      hL: [0.5, 1.1, -0.14],
      dL: [-0.2, 0.4, 0.9],
      eL: [0.7, -0.4, -1],
      fR: [-0.16, 0, -0.36],
      aR: [0.7, -0.4],
      fL: [0.14, 0, 0.42],
    });
    C.sk_rayo = {
      dur: 0.7,
      keys: [
        { t: 0, ...IDLE },
        { t: 0.14, ...A, ease: 'out' },
        { t: 0.19, ...A },
        ...blow(0.19, 0.27, 7, A, B, (u) => ({
          hR: [lerp(-0.36, -0.1, u), lerp(1.24, 1.26, u), lerp(-0.08, 0.56, u)],
          dR: [lerp(0.1, 0.04, u), lerp(0.1, 0.06, u), 1],
        })),
        { t: 0.36, ...add(B, { hR: [0, 0.01, -0.02] }) },
        { t: 0.7, ...IDLE },
      ],
      events: [
        { t: 0.245, name: 'hit' },
        { t: 0.4, name: 'end' },
      ],
    };
  }

  {
    const G = (y, z, s = 0) => two({ hR: [-0.1, y, z], dR: [-0.05, 1, s] }, -0.24);
    const W = I({
      hip: [0, 0.04, -0.03],
      hipR: [-0.06, 0, 0],
      spR: [-0.08, 0, 0],
      chR: [-0.18, 0, 0],
      hdR: [0.02, 0.1, 0],
      ...G(1.5, 0.32, -0.08),
      eR: [-1, -0.2, -0.1],
      eL: [1, -0.2, -0.1],
      fL: [0.13, 0.06, 0.14],
    });
    const S = I({
      hip: [0, -0.24, 0.05],
      hipR: [0.18, 0, 0],
      spR: [0.18, 0, 0],
      chR: [0.18, 0, 0],
      hdR: [-0.14, 0, 0],
      ...G(1.02, 0.46, 0.05),
      eR: [-1, -0.4, -0.4],
      eL: [1, -0.4, -0.4],
      fR: [-0.19, 0, -0.14],
      fL: [0.18, 0, 0.24],
      aL: [0, 0.2],
    });
    C.sk_tierra = {
      dur: 0.92,
      keys: [
        { t: 0, ...IDLE },
        { t: 0.2, ...W, ease: 'io' },
        {
          t: 0.29,
          ...add(W, { hip: [0, 0.02, 0], hR: [0, 0.05, 0], hL: [0, 0.05, 0] }),
        },
        ...blow(0.29, 0.38, 7, W, S, (u) =>
          G(lerp(1.55, 1.02, u * u), lerp(0.32, 0.46, u), lerp(-0.08, 0.05, u)),
        ),
        { t: 0.44, ...add(S, { hip: [0, -0.03, 0] }), ease: 'out' },
        { t: 0.62, ...S },
        { t: 0.92, ...IDLE },
      ],
      events: [
        { t: 0.375, name: 'hit' },
        { t: 0.6, name: 'end' },
      ],
    };
  }

  {
    const K = I({
      hip: [0, -0.38, 0.02],
      hipR: [0.36, -0.3, 0],
      spR: [0.3, -0.1, 0],
      chR: [0.3, -0.1, 0],
      hdR: [-0.2, 0.4, 0],
      hR: [-0.32, 0.92, 0.24],
      dR: [-0.55, 0.55, -0.62],
      eR: [-1, 0.1, -0.6],
      hL: [0.12, 1.1, 0.4],
      dL: [-0.7, 0.3, 0.3],
      fR: [-0.18, 0.02, -0.3],
      aR: [0.9, -0.3],
    });
    const O = I({
      hip: [0, -0.12, 0.06],
      hipR: [0.06, -0.4, 0],
      chR: [0.0, -0.2, 0],
      hR: [-0.55, 1.24, 0.18],
      dR: [-0.45, 0.85, 0.25],
      hL: [0.54, 1.26, 0.2],
      dL: [-0.3, 0.6, 0.7],
      fL: [0.15, 0, 0.26],
    });
    C.sk_sombra = {
      dur: 0.52,
      keys: [
        { t: 0, ...mix(IDLE, K, 0.4) },
        { t: 0.09, ...K, ease: 'out' },
        { t: 0.13, ...K },
        { t: 0.22, ...O, ease: 'out' },
        { t: 0.52, ...IDLE },
      ],
      events: [
        { t: 0.11, name: 'hit' },
        { t: 0.27, name: 'end' },
      ],
    };
  }

  {
    const W = I({
      hip: [0, -0.12, -0.08],
      hipR: [0.02, -0.4, 0],
      spR: [0, -0.16, 0],
      chR: [-0.04, -0.26, 0],
      hdR: [-0.03, 0.75, 0],
      ...two({ hR: [-0.32, 1.18, 0.02], dR: [0.12, 0.1, 1] }, 0.3),
      eR: [-1, 0.1, -0.6],
      eL: [1, -0.4, -0.1],
      fR: [-0.19, 0, -0.28],
      aR: [0, -0.75],
    });
    const B = I({
      hip: [0.01, -0.2, 0.1],
      hipR: [0.1, -0.3, 0],
      spR: [0.08, -0.12, 0],
      chR: [0.08, -0.2, 0],
      hdR: [-0.2, 0.58, 0],
      ...two({ hR: [-0.24, 1.22, 0.28], dR: [0.05, 0.02, 1] }, 0.3),
      eR: [-1, 0, -0.5],
      eL: [1, -0.5, 0],
      fR: [-0.19, 0, -0.38],
      aR: [0.5, -0.6],
      fL: [0.15, 0, 0.34],
      aL: [0, 0.05],
    });
    const K = [];

    for (let i = 0; i < 20; i++) {
      const q = Math.sin(i * 2.4);
      const r = Math.cos(i * 3.7);
      const d = 0.5 + 0.5 * Math.sin(i * 0.5);
      const o = [0.004 * q, 0.006 * r, -0.022 * d];
      K.push({
        t: 0.34 + i * 0.07,
        ...add(B, {
          hip: [0.003 * q, -0.008 * d, -0.02 * d],
          hR: o,
          hL: o,
          chR: [-0.02 * d, 0.015 * r, 0],
        }),
      });
    }

    C.sk_luz = {
      dur: 2.0,
      keys: [
        { t: 0, ...mix(IDLE, W, 0.4) },
        { t: 0.17, ...W, ease: 'out' },
        ...blow(0.17, 0.28, 7, W, B, () => ({}), {
          win: { hR: [0.1, 1], hL: [0.1, 1], dR: [0.1, 1], dL: [0.1, 1] },
        }),
        ...K,
        { t: 2.0, ...IDLE },
      ],
      events: [
        { t: 0.28, name: 'hit' },
        { t: 1.7, name: 'end' },
      ],
    };
  }

  const BL = {
    ...two({ hR: [-0.2, 1.26, 0.42], dR: [0.55, 0.8, 0.08] }, -0.32),
    eR: [-1, -0.5, 0],
    eL: [1, -0.5, 0],
    hipR: [0.06, -0.1, 0],
    spR: [0.08, -0.04, 0],
    chR: [0.1, -0.04, 0],
    hdR: [-0.1, 0.12, 0],
    sN: Z,
  };
  C.block = {
    dur: 1.5,
    loop: true,
    mask: 'upper',
    keys: [
      { t: 0, ...BL },
      {
        t: 0.75,
        ...add(BL, { hR: [0, -0.01, 0], hL: [0, -0.01, 0], chR: [0.02, 0, 0] }),
      },
      { t: 1.5, ...BL },
    ],
  };

  {
    const Q = (o) => two({ hR: [-0.2 + o[0], 1.26 + o[1], 0.42 + o[2]], dR: o[3] }, -0.32);
    C.parry = {
      dur: 0.36,
      mask: 'upper',
      keys: [
        { t: 0, ...BL, chR: [0.16, 0.18, 0] },
        {
          t: 0.05,
          ...BL,
          ...Q([0.04, 0.06, 0.14, [0.2, 0.95, 0.2]]),
          chR: [-0.02, -0.26, 0],
          hdR: [-0.1, 0.36, 0],
          ease: 'snap',
        },
        {
          t: 0.18,
          ...BL,
          ...Q([-0.02, 0.1, 0.1, [-0.25, 0.95, 0.1]]),
          chR: [-0.05, -0.34, 0.03],
          ease: 'out',
        },
        { t: 0.36, ...BL },
      ],
      events: [
        { t: 0.03, name: 'hit' },
        { t: 0.22, name: 'end' },
      ],
    };
  }

  {
    const P = I({
      hip: [0, -0.26, 0.08],
      hipR: [0.48, -0.08, 0],
      spR: [0.14, -0.05, 0],
      chR: [0.1, -0.06, 0],
      hdR: [-0.6, 0.15, 0],
      hR: [-0.42, 1.02, -0.06],
      dR: [-0.25, 0.25, -1],
      eR: [-0.7, 0.2, -1],
      hL: [0.42, 1.02, -0.06],
      dL: [-0.2, 0.4, 0.9],
      eL: [0.7, 0.2, -1],
      fR: [-0.12, 0.1, -0.5],
      aR: [1.1, -0.1],
      fL: [0.12, 0.02, 0.4],
      aL: [-0.2, 0.05],
    });
    C.dash = {
      dur: 0.25,
      keys: [
        { t: 0, ...mix(IDLE, P, 0.7) },
        { t: 0.05, ...P, ease: 'out' },
        { t: 0.16, ...P, fL: [0.12, 0, 0.26], fR: [-0.12, 0.1, -0.42] },
        { t: 0.25, ...mix(P, IDLE, 0.6), fR: [-0.14, 0.03, -0.2] },
      ],
      events: [
        { t: 0, name: 'hit' },
        { t: 0.17, name: 'end' },
      ],
    };
  }

  Object.assign(C, falls(IDLE, { R: [-0.8, 0.05, 0.5], L: Z }));
  C.swap = {
    dur: 0.3,
    keys: [
      {
        t: 0,
        ...IDLE,
        hip: [0, -0.24, 0],
        hipR: [0.2, -0.3, 0],
        spR: [0.2, 0, 0],
        chR: [0.22, 0, 0],
        hR: [-0.36, 1.3, 0.24],
      },
      {
        t: 0.15,
        ...IDLE,
        hip: [0, -0.02, 0],
        hR: [-0.4, 1.02, 0.22],
        ease: 'out',
      },
      { t: 0.3, ...IDLE },
    ],
    events: [
      { t: 0, name: 'hit' },
      { t: 0.15, name: 'end' },
    ],
  };
  C.intro = {
    dur: 2.1,
    hands: {
      L: [
        [0, 'relajada'],
        [0.8, 'abierta'],
        [1.6, 'relajada'],
      ],
    },
    keys: [
      {
        t: 0,
        ...IDLE,
        hdR: [0.35, 0, 0],
        chR: [0.16, 0, 0],
        spR: [0.1, 0, 0],
        hip: [0, -0.08, 0],
      },
      { t: 0.55, ...IDLE, hdR: [0.3, 0.1, 0], chR: [0.12, 0, 0] },
      { t: 0.95, ...UP, hdR: [-0.3, 0.1, 0] },
      { t: 1.35, ...add(UP, { hR: [0, 0.02, 0], hL: [0.03, 0.03, 0] }) },
      {
        t: 1.55,
        ...IDLE,
        hip: [0, -0.12, 0.02],
        hR: [-0.36, 1.02, 0.26],
        chR: [0.08, 0, 0],
        ease: 'in',
      },
      { t: 2.1, ...IDLE },
    ],
    events: [
      { t: 0.95, name: 'hit' },
      { t: 1.6, name: 'end' },
    ],
  };
  return C;
}

const clips = makeClips();

// tres runas de cristal orbitan los hombros; f.runes (0..3) dice cuántas arden
function weapon(kit) {
  const T = kit.THREE;
  const m = kit.mat('weapon');
  m.side = T.DoubleSide;
  const g = new T.Group();
  const R = [];

  const sh = new T.OctahedronGeometry(0.055, 0).scale(0.72, 1.55, 0.42);
  const n = sh.attributes.position.count;
  const c = new Float32Array(n * 3);
  const r = new Float32Array(n * 3);

  for (let i = 0; i < n; i++) {
    c.set([0.3, 0.62, 0.9], i * 3);
    r.set([0.25, 0.1, 0.9], i * 3);
  }

  sh.setAttribute('color', new T.BufferAttribute(c, 3));
  sh.setAttribute('rme', new T.BufferAttribute(r, 3));
  sh.computeVertexNormals();

  for (let i = 0; i < 3; i++) {
    const k = kit.mat({
      bump: 0.05,
      bumpScale: 30,
      rim: 1.4,
      rimColor: 0x9fe0ff,
    });
    const o = kit.mesh(sh, k);
    o.castShadow = false;
    g.add(o);
    R.push({ o, k, w: 0 });
  }

  return {
    R: sculptWeapon(kit, WEAPON.parts[0], partGeometry, m),
    L: null,
    shield: null,
    body: g,
    blade: [0.45, 1.0],
    glow: [m],
    tick(f, dt, rdt) {
      const t = (g.userData.t = (g.userData.t || 0) + rdt);
      const N = f.runes || 0;

      if (g.parent !== f.root) {
        f.root.add(g);
      }

      for (let i = 0; i < 3; i++) {
        const q = R[i];
        const on = i < N ? 1 : 0;
        q.w += (on - q.w) * (1 - Math.exp(-rdt * 8));
        const a = t * (0.7 + 0.9 * q.w) + i * 2.094;
        const rr = 0.5 + 0.1 * q.w;
        q.o.position.set(
          Math.sin(a) * rr,
          1.42 + 0.06 * Math.sin(t * 1.9 + i * 2) + 0.12 * q.w,
          Math.cos(a) * rr * 0.85 - 0.05,
        );
        q.o.rotation.set(0, a * 1.6, 0.2 * Math.sin(t + i));
        q.o.scale.setScalar(0.72 + 0.55 * q.w);
        q.k.userData.u.uEmI.value = 0.12 + q.w * 5 * (1 + 0.2 * Math.sin(t * 7 + i));
      }
    },
  };
}

const tela = {
  bump: 0.16,
  bumpScale: 50,
  rim: 0.8,
  rimColor: 0x9cc0ec,
  side: 2,
};

export default {
  id: 'mago',
  label: 'Eldrid',
  title: 'La última runista',
  scale: 1,
  mass: 60,
  dq: 0.9,
  data: BODY,
  hand: HAND,
  hands: { R: 'puno', L: 'relajada' },
  rest: REST,
  chains: CHAINS,
  cloth: CLOTH,
  idle: IDLE,
  clips,
  torsoR: 0.17,
  mats: { body: tela, head: tela, leather: tela, cloth: tela },
  clothKinds: {
    robe: {
      caps: [
        ['ulR', 'llR', 0.115, 0.1],
        ['ulL', 'llL', 0.115, 0.1],
        ['llR', 'ftR', 0.1, 0.09],
        ['llL', 'ftL', 0.1, 0.09],
      ],
    },
  },
  arcs: {
    light1: [0.11, 0.215, 0.075, 0.235, 0],
    light2: [0.1, 0.205, 0.06, 0.23, 0],
    light3: [0.2, 0.3, 0.155, 0.315, 0],
  },
  arms: {
    carry: { R: [-0.1, -0.1, -0.1] },
    run: {
      hR: [-0.38, 1.04, 0.1],
      dR: [-0.1, 0.9, 0.2],
      hL: [0.32, 1.06, 0.1],
      dL: Z,
    },
  },
  loco: { armSwing: 0.7, armSwingL: 1, lean: 0.7 },
  weapon,
  emissive: 0x59c8ff,
};
