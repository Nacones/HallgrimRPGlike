// Qué golpe capturado usa cada héroe, con qué tiempos y cómo lo adapta a su arma. El instante del impacto es el de siempre.
import { capture } from '../../captures.js';

const events = (hit, end) => [
  { t: hit, name: 'hit' },
  { t: end, name: 'end' },
];

/** tajo diagonal con dos zancadas: el arma cae de lado a lado */
const chop = (base, o) =>
  capture('tajo_diagonal', {
    base,
    time: [
      [0, 0.36],
      [0.19, 0.555],
      [0.3, 0.66],
      [0.86, 1.22],
    ],
    lunge: [0, 0.34],
    reach: 1.2,
    feet: 'steps',
    home: [0.42, 0.84],
    events: events(0.19, 0.27),
    free: 0.42,
    ...o,
  });

/** salto con el arma cargada a la espalda: cae girando entero y el filo barre alrededor */
const leap = (base, hit, end, o) =>
  capture('salto_giro', {
    base,
    time: [
      [0, Math.max(0.97, 1.41 - hit * 1.5)],
      [hit, 1.41],
      [hit + 0.17, 1.62],
      [hit + 0.9, 2.3],
    ],
    lunge: [0.02, hit + 0.12],
    reach: 1.7,
    air: 0.75,
    feet: 'body',
    home: [hit + 0.4, hit + 0.93],
    events: events(hit, end),
    free: end + 0.08,
    ...o,
  });

/** giro a ras de suelo: una vuelta entera sobre la pierna adelantada */
const whirl = (base, hit, end, o) =>
  capture('salto_giro', {
    base,
    time: [
      [0, 0.3],
      [hit, 0.5],
      [hit + 0.1, 0.62],
      [hit + 0.5, 0.86],
    ],
    lunge: [0, hit + 0.12],
    feet: 'body',
    turns: -1,
    home: [hit + 0.12, hit + 0.48],
    events: events(hit, end),
    free: end + 0.06,
    ...o,
  });

/** cae del salto y clava la mano izquierda en el suelo */
const slam = (base, hit, end, o) =>
  capture('salto_sismo', {
    base,
    time: [
      [0, Math.max(0.08, 0.86 - hit * 1.25)],
      [hit * 0.7, 0.86 - hit * 0.3],
      [hit, 0.86],
      [end - 0.04, 1.35],
      [end + 0.5, 2.25],
    ],
    air: 0.3,
    feet: 'body',
    home: [end, end + 0.48],
    events: events(hit, end),
    free: end,
    ...o,
  });

/** gancho de cuerpo entero, con la mano libre: lanza el conjuro */
const hook = (base, hit, end, o) =>
  capture('gancho', {
    base,
    mirror: true,
    time: [
      [0, 0.04],
      [hit, 0.5],
      [hit + 0.22, 0.72],
      [end + 0.4, 1.2],
    ],
    lunge: [0, hit + 0.1],
    feet: 'steps',
    home: [end - 0.04, end + 0.38],
    events: events(hit, end),
    free: end,
    ...o,
  });

/** voltereta de frente que sale corriendo */
const roll = (base) =>
  capture('voltereta', {
    base,
    time: [
      [0, 0.05],
      [0.2, 0.37],
      [0.34, 0.54],
      [0.54, 0.72],
    ],
    feet: 'body',
    roll: true,
    fade: 0.05,
    home: [0.38, 0.54],
    events: events(0, 0.17),
    free: 0.32,
  });

export const STRIKES = {
  guerrero: (I) => ({
    light1: chop(I, { hold: { L: 0.5 } }),
    light3: leap(I, 0.25, 0.4, { reach: 1.8, hold: { L: 0.35 } }),
    sk_tierra: slam(I, 0.44, 0.78),
  }),
  testerarosa: (I) => ({
    heavy: leap(I, 0.21, 0.5, { air: 0.85, hold: { L: 0.35 } }),
    sk_tierra: slam(I, 0.44, 0.78),
  }),
  sacerdote: (I) => ({
    heavy: leap(I, 0.35, 0.7, { reach: 1.3 }),
    sk_tierra: slam(I, 0.52, 0.96),
  }),
  brujo: (I) => ({
    light3: leap(I, 0.24, 0.5, {
      reach: 1.3,
      air: 0.5,
      events: [{ t: 0.24, name: 'hit' }, ...events(0.36, 0.5)],
    }),
    sk_fuego: hook(I, 0.52, 0.8, { hold: { R: 0.3 } }),
    sk_tierra: slam(I, 0.22, 0.74),
  }),
  mago: (I) => ({
    sk_fuego: hook(I, 0.47, 0.66, { hold: { R: 0.6 } }),
    sk_tierra: slam(I, 0.38, 0.6, { hold: { R: 0.4 } }),
  }),
  picaro: (I) => ({
    light3: whirl(I, 0.19, 0.32, { reach: 1.6 }),
    heavy: capture('estocada_baja', {
      base: I,
      time: [
        [0, 0.14],
        [0.32, 0.47],
        [0.52, 0.7],
        [1, 1.45],
      ],
      lunge: [0.04, 0.38],
      reach: 3,
      feet: 'steps',
      home: [0.58, 1],
      events: events(0.32, 0.55),
      free: 0.58,
    }),
    dash: roll(I),
  }),
  cazador: (I) => ({
    patada3: capture('patada_giro', {
      base: I,
      time: [
        [0, 0.08],
        [0.33, 0.44],
        [0.48, 0.6],
        [0.98, 1.1],
      ],
      lunge: [0.1, 0.38],
      reach: 1.5,
      feet: 'body',
      home: [0.56, 0.96],
      events: events(0.33, 0.5),
      free: 0.54,
    }),
    dash: roll(I),
  }),
};
