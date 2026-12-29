// Las diecisiete salas: composición, recorrido y oleadas. Las piezas (k.*) están en stage.js.
import { EGYPT_ROOMS } from './egypt-rooms.js';
import { ANNWN_ROOMS } from './annwn-rooms.js';

const TAU = Math.PI * 2;
const MOON = 0x8fb6ff;

const spots = (n, r, a0, f) => {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU;
    f(Math.cos(a) * r, Math.sin(a) * r, a, i);
  }
};

/** camino procesional de la puerta norte hacia el sur, con cenefas grabadas; los lados en sillería */
function nave(k, w = 1.9, o = {}) {
  const X = k.hx + 0.7;
  const Z = k.hz + 0.7;
  const m = 1.05;
  k.bond(-X + m, -Z + m, -w, Z - m, { along: 'x', ...o.side });
  k.bond(w, -Z + m, X - m, Z - m, { along: 'x', ...o.side });
  k.bond(-w, -Z, w, Z, {
    row: [1.35, 1.7],
    len: [1.7, 2.1],
    tint: o.t || 1.16,
    diag: 0.04,
  });
  k.frame(m, o.ft || 0.78);
  k.band(-w + 0.32, -Z, -w + 0.32, Z, 0.52, 0.7);
  k.band(w - 0.32, -Z, w - 0.32, Z, 0.52, 0.7);
}

export const ROOMS = {
  umbral: {
    theme: 'umbral',
    name: 'La Víspera',
    hx: 9,
    hz: 9,
    seed: 1,
    exits: ['n'],
    next: { n: 'cripta' },
    shop: true,
    at: [3, 0],
    hint: 'Trata con el usurero (X) y cruza la reja.',
    windows: [
      { s: 'w', u: -4.6, y: 1.9, w: 1.3, h: 2.2, d: 4.6, i: 2.8 },
      { s: 'w', u: 4.4, y: 1.9, w: 1.3, h: 2.2, d: 4.6, i: 2.8 },
    ],
    floor(k) {
      nave(k);
      k.medallion(0, 1.4, 3.3, [
        [3.4, 22, 0.82],
        [2.75, 16, 1.18],
        [1.5, 10, 0.95],
        [0.62, 8, 1.25],
      ]);
      k.ring(0, 1.4, 3.32, 0.8);
    },
    build(k) {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.3;
        const X = 4.4 + Math.cos(a) * 1.35;
        const Z = 5.2 + Math.sin(a) * 1.35;
        k.bag.add(
          'wood',
          new k.T3.LatheGeometry(
            [
              [0.03, 0.02],
              [0.13, 0.03],
              [0.2, 0.13],
              [0.215, 0.2],
              [0.185, 0.19],
              [0.16, 0.12],
              [0.02, 0.09],
            ].map((p) => new k.T3.Vector2(...p)),
            14,
          ),
          k.xf(X, 0.02, Z),
          { tint: [1.5, 1.15, 0.8], grime: false },
        );

        if (i === 6) {
          k.bag.add(
            'wall',
            k.block(0.3, 0.1, 0.24, { b: 0.03, amp: 0.02 }),
            k.xf(X, 0.25, Z, 0.4, 0.08),
            { tint: 1.25 },
          );
        }
      }

      k.candles(4.4, 5.2, 9, { r: 0.34, i: 2.2 });
      k.statue(-3.7, -8.2, 0);
      k.pillar(-5.2, 5.4, 0.6, 5, true);
      k.pillar(6.4, 3.2, 0.6, 5);
      k.coffin(-7.4, -1.4, 0);
      k.banner('n', -6.2, 4.7, 1.3, 3, 0);
      k.banner('w', 0, 4.7, 1.4, 3.1, 1);
      k.candles(-2.7, 4.3, 7);
      k.candles(2.9, -1.1, 6);
      k.candles(-6.3, -6.2, 9, { r: 0.55, i: 1.8 });
      k.rubble(7, 7, 6, 0.8);
      k.root(
        [
          [9.4, 1.6, 6],
          [8.2, 0.2, 5.2],
          [6.6, 0.06, 5.8],
          [5, 0.02, 5.1],
        ],
        0.15,
      );
      k.root(
        [
          [9.4, 1.2, 5.4],
          [8.4, 0.1, 4.4],
          [7.7, 0.03, 3],
        ],
        0.1,
      );
      k.grass(7.6, 5.2, 26, 1.2);
      k.grass(-8.4, 7.6, 22, 1.1);
      k.grass(-5.2, 6.6, 12, 0.8);
      k.blade(4.4, 6.6);
      k.stain(0, 3, 5, 3);
      k.stain(2, -4, -4, 3.4);
    },
  },

  cripta: {
    theme: 'cripta',
    name: 'Cripta de la Última Hora',
    hx: 13,
    hz: 11,
    seed: 2,
    exits: ['n', 'w'],
    next: { n: 'osario', w: 'cisterna' },
    eco: [8.6, 3.2],
    at: [3, 1],
    waves: [
      [['melee', 3]],
      [
        ['melee', 3],
        ['archer', 1],
      ],
      [
        ['huskarl', 1],
        ['melee', 2],
      ],
    ],
    windows: [
      { s: 'n', u: -8, y: 2.1, w: 1.2, h: 2.1, c: 0x7fb8e8, d: 4.4, sl: 0.35 },
      { s: 'n', u: 8, y: 2.1, w: 1.2, h: 2.1, c: 0x7fb8e8, d: 4.4, sl: 0.35 },
    ],
    floor(k) {
      nave(k, 2.1);
      k.medallion(0, 0.6, 3.9, [
        [4, 26, 0.8],
        [3.3, 20, 1.14],
        [2.0, 12, 0.9],
        [0.9, 8, 1.2],
      ]);
      k.ring(0, 0.6, 3.9, 0.85);
      k.sun(0, 0.6, 2.4, 0.7);
    },
    build(k) {
      for (const x of [-10.8, 10.8]) {
        // en el muro izquierdo el centro es de la puerta
        for (const z of x < 0 ? [-5.2, 5.6] : [-5.2, 0.2, 5.6]) {
          k.coffin(x, z, x > 0 ? 1.57 : -1.57, x > 0 === (z > 0 && z < 2));
          k.candles(x * 0.82, z + 1.7, 5, { r: 0.32, i: 2 });
        }
      }

      k.pillar(-5.6, -4.6);
      k.pillar(5.6, -4.6);
      k.pillar(-5.6, 6, 0.72, 5, true);
      k.pillar(5.6, 6, 0.72, 5, true);
      k.statue(-6, -10.2, 0);
      k.statue(6, -10.2, 0);
      k.banner('w', -5.6, 4.7, 1.4, 3.1, 1);
      k.banner('w', 5.6, 4.7, 1.4, 3.1, 1);
      k.candles(-3.2, 4.4, 6);
      k.candles(3.2, 4.4, 6);
      k.bones(8, -8.6, 9, 1);
      k.bones(-7.4, 8.8, 7, 0.8);
      k.chain(-8.6, 6, 3.4, 12);
      k.grass(11, 9.4, 20, 1.1, [0.6, 1, 0.6]);
      k.stain(9, 2, -3, 2.4);
      k.stain(12, -1.5, 4, 3.2);
      k.stain(3, 7.6, 1.6, 4);
      k.blade(-2.8, -3.4);
      k.shield(3.5, 8.4);
    },
  },

  osario: {
    theme: 'osario',
    name: 'Osario de los Días',
    hx: 13,
    hz: 13,
    muro: 'huesos',
    seed: 3,
    exits: ['n'],
    next: { n: 'reloj' },
    at: [2, 2],
    gold: 1.45,
    tag: 'Más huesos y más oro',
    waves: [
      [['melee', 5]],
      [
        ['berserker', 1],
        ['melee', 3],
      ],
      [
        ['huskarl', 1],
        ['archer', 1],
        ['melee', 3],
      ],
    ],
    floor(k) {
      k.bond(-12.6, -12.6, 12.6, 12.6, {
        row: [1.3, 1.8],
        len: [1.6, 3],
        diag: 0.2,
      });
      k.frame(1.1, 0.82);
      k.medallion(0, 0, 5.4, [
        [5.5, 34, 0.84],
        [4.7, 26, 1.12],
        [3.2, 18, 0.92],
        [1.9, 10, 1.1],
      ]);
      k.ring(0, 0, 5.4, 0.75);
    },
    build(k) {
      spots(10, 10.2, 0.31, (x, z, a, i) => {
        if (z < -8 && Math.abs(x) < 4) {
          return;
        }

        k.rib(x, z, a + Math.PI, 4.2 + (i % 3) * 0.7, 3);
      });
      k.pillar(0, 0, 0.95, 5.6, true);
      spots(9, 2.0, 0, (x, z) => k.skull(x, 0, z, 1.25));
      spots(7, 1.75, 0.3, (x, z) => k.skull(x, 0.2, z, 1.1));
      k.candles(2.4, 1.5, 8);
      k.candles(-2.3, 1.8, 7);
      k.candles(0.4, -2.7, 7);
      k.shaft(0, 0.4, {
        from: [-3.4, 9, -2.6],
        w: 1.5,
        w2: 3.1,
        c: 0xffd08a,
        i: 1.9,
        k: 0.1,
        gobo: { t: 3, s: 0.7 },
      });
      k.shaft(-8.4, 6, {
        w: 0.6,
        w2: 1.3,
        c: 0xffd08a,
        i: 1.6,
        k: 0.08,
        gobo: { t: 3, s: 0.8 },
      });

      for (const [x, z] of [
        [-6.6, 5.4],
        [6.6, -5.4],
        [7.4, 6.8],
        [-7.2, -6.8],
      ]) {
        k.bones(x, z, 14, 1.4);
        k.rubble(x + 1, z - 0.8, 5, 0.8);
      }

      k.bones(-11.4, -3, 14, 1.2);
      k.bones(11.4, 3, 12, 1.1);
      k.candles(-11.4, 3.4, 6);
      k.torch('n', -5.4);
      k.torch('n', 5.4);
      k.torch('w', -4.6);
      k.torch('w', 5);
      k.banner('n', -8.6, 4.8, 1.5, 3.2, 2);
      k.banner('n', 8.6, 4.8, 1.5, 3.2, 2);
      k.blade(4.6, 3.4);
      k.blade(-4.4, -3.8);
      k.blade(5.4, 2.6);
      k.shield(-5, 3);
      k.stain(10, 3, 3.4, 2.8);
      k.stain(8, -4, -2, 2.4);
      k.stain(1, 6, 1, 4);
    },
  },

  cisterna: {
    theme: 'cisterna',
    name: 'La Cisterna Quieta',
    hx: 14,
    hz: 11,
    muro: 'risco',
    seed: 4,
    exits: ['n'],
    next: { n: 'reloj' },
    at: [4, 2],
    tag: 'Arcos en la otra orilla',
    waves: [
      [
        ['archer', 2],
        ['melee', 2],
      ],
      [
        ['huskarl', 1],
        ['archer', 2],
      ],
      [
        ['berserker', 1],
        ['archer', 2],
        ['melee', 1],
      ],
    ],
    windows: [
      {
        s: 'n',
        u: -9.4,
        y: 2.2,
        w: 1.5,
        h: 2,
        c: 0x86e4ff,
        d: 5,
        sl: 0.3,
        i: 2.4,
      },
      {
        s: 'n',
        u: 9.4,
        y: 2.2,
        w: 1.5,
        h: 2,
        c: 0x86e4ff,
        d: 5,
        sl: 0.3,
        i: 2.4,
      },
    ],
    floor(k) {
      k.bond(-2.3, -11.7, 2.3, 11.7, {
        row: [1.3, 1.7],
        len: [1.6, 2.4],
        tint: 1.12,
      });

      for (const s of [-1, 1]) {
        k.bond(Math.min(s * 2.3, s * 4.4), -11.7, Math.max(s * 2.3, s * 4.4), 11.7, {
          along: 'z',
          row: [1, 1.1],
          len: [1.6, 2.4],
          tint: 0.95,
        });
        k.bond(Math.min(s * 4.4, s * 10.4), -6.2, Math.max(s * 4.4, s * 10.4), 6.6, {
          tint: 0.6,
          y: -0.05,
          diag: 0.02,
        });
        k.bond(Math.min(s * 4.4, s * 14.7), -11.7, Math.max(s * 4.4, s * 14.7), -6.2, {});
        k.bond(Math.min(s * 4.4, s * 14.7), 6.6, Math.max(s * 4.4, s * 14.7), 11.7, {});
        k.bond(Math.min(s * 10.4, s * 14.7), -6.2, Math.max(s * 10.4, s * 14.7), 6.6, {
          along: 'z',
        });
        k.band(s * 4.05, -6.2, s * 4.05, 6.6, 0.55, 0.7);
      }

      k.medallion(0, 0.2, 2.6, [
        [2.7, 20, 0.85],
        [2.1, 14, 1.15],
        [1, 8, 1],
      ]);
      k.ring(0, 0.2, 2.62, 0.8);
    },
    build(k) {
      k.pool(-7.4, 0.2, 5.9, 12.7);
      k.pool(7.4, 0.2, 5.9, 12.7);

      for (const [x, z] of [
        [-4, -5],
        [4, -5],
        [-4, 7.8],
        [4, 7.8],
      ]) {
        k.pillar(x, z, 0.66, 4.8);
      }

      k.mushrooms(-12.6, -4, 9);
      k.mushrooms(12.8, 3.4, 10);
      k.mushrooms(-11.2, 8.6, 8);
      k.mushrooms(11.6, -8, 7);
      k.mushrooms(-3.6, 9.8, 5, undefined, undefined, 1);
      k.statue(-7.4, -10.2, 0, 3.4);
      k.statue(7.4, -10.2, 0, 3.4, { broken: true });
      k.root(
        [
          [-14.4, 4, 5],
          [-13.4, 1.4, 4.6],
          [-12, 0.1, 5.4],
          [-10.2, 0.05, 4.4],
        ],
        0.2,
      );
      k.root(
        [
          [-14.4, 3, 6.6],
          [-13, 0.4, 7],
          [-11.4, 0.04, 6.6],
        ],
        0.14,
      );
      k.root(
        [
          [14.6, 1, -2],
          [13.4, 0.1, -1.4],
          [11.8, 0.04, -2.6],
        ],
        0.15,
      );

      for (const [x, z] of [
        [-13, 9.8],
        [13, 9.6],
        [-13, -1],
        [12.9, -5.4],
        [2.6, 10.6],
      ]) {
        k.grass(x, z, 26, 1.3, [0.5, 1.3, 0.8]);
      }

      k.torch('n', -4.7);
      k.torch('n', 4.7);
      k.chain(-10.6, 6, 6.8, 14);
      k.stain(15, 2, 5, 3);
      k.stain(5, -1, -5, 3.4);
      k.urn(-13.4, 1.4);
      k.urn(-12.9, 2, 0.8);
      k.bones(3.4, 3.6, 5, 0.6);
      k.candles(-1.9, -4.6, 5);
    },
  },

  reloj: {
    ritmo: 0.62,
    theme: 'reloj',
    name: 'La Rueda de las Horas',
    hx: 13,
    hz: 13,
    muro: 'hierro',
    seed: 12,
    exits: ['n'],
    next: { n: 'mercado' },
    eco: [-9.4, -8.6],
    at: [3, 3],
    prueba: 'reloj',
    tag: 'Sus brazos siegan a todos por igual',
    waves: [
      [
        ['melee', 4],
        ['archer', 1],
      ],
      [
        ['huskarl', 2],
        ['melee', 3],
      ],
      [
        ['berserker', 1],
        ['huskarl', 1],
        ['archer', 2],
      ],
    ],
    windows: [
      {
        s: 'n',
        u: 8.2,
        y: 2.0,
        w: 1.7,
        h: 2.8,
        c: 0xe8cf96,
        d: 6,
        sl: -0.25,
        i: 2.8,
      },
      {
        s: 'w',
        u: -7.6,
        y: 2.0,
        w: 1.7,
        h: 2.8,
        c: 0xe8cf96,
        d: 6,
        sl: 0.25,
        i: 2.8,
      },
    ],
    floor(k) {
      k.bond(-12.6, -12.6, 12.6, 12.6, {
        row: [1.3, 1.8],
        len: [1.8, 3],
        diag: 0.08,
      });
      k.frame(1.1, 0.74);
      k.medallion(0, 0, 11, [
        [11.1, 60, 0.7],
        [10.1, 48, 1.16],
        [8.4, 36, 0.86],
        [6.4, 24, 1.08],
        [4.4, 18, 0.82],
        [2.6, 12, 1.12],
      ]);
      k.ring(0, 0, 11.1, 0.9);
      k.ring(0, 0, 6.5, 0.55);
      k.sun(0, 0, 4.2, 0.9);
      spots(60, 10.6, 0, (x, z, a, i) => {
        const g = i % 5 === 0;
        k.bag.add(
          g ? 'glow' : 'iron',
          k.block(g ? 0.22 : 0.09, 0.05, g ? 1.0 : 0.5, { b: 0.015, amp: 0 }),
          k.xf(x, 0.035, z, -a + Math.PI / 2),
          { tint: g ? [0.26, 0.19, 0.08] : 1.2, grime: false },
        );
      });
    },
    build(k) {
      for (const [x, z] of [
        [-11.6, -11.4],
        [11.4, 11.4],
        [-11.4, 11.2],
      ]) {
        k.pillar(x, z, 0.62, 5.6);
      }

      spots(5, 12.0, 2.5, (x, z, a, i) => k.candles(x * 0.96, z * 0.96, 7, { i: 1.8 }));
      k.torch('n', -2.9);
      k.torch('n', 2.9);
      k.torch('w', -2.6);
      k.torch('w', 9.4);

      for (const [x, z, a, r] of [
        [11.2, -4.4, 0.5, 1.5],
        [6.4, 11.4, 1.9, 1.1],
        [-11.4, 7.2, 0.2, 0.9],
      ]) {
        k.bag.add(
          'iron',
          new k.T3.TorusGeometry(r, r * 0.12, 6, 26).rotateX(1.35),
          k.xf(x, 0.25 * r, z, a),
          { tint: 1.1 },
        );

        for (let i = 0; i < 12; i++) {
          const q = (i / 12) * TAU;
          k.bag.add(
            'iron',
            k.block(r * 0.22, r * 0.22, r * 0.22, { b: 0.03 }),
            k
              .xf(x, 0.25 * r, z, a)
              .multiply(
                k.xf(Math.cos(q) * r * 1.12, Math.sin(q) * r * 0.22, Math.sin(q) * r * 1.09, -q),
              ),
            { tint: 1.2 },
          );
        }
      }

      k.chain(-8.6, 6.4, -12, 18);
      k.chain(4.6, 6.4, -12.4, 14);
      k.bones(10.4, 7.6, 7, 0.8);
      k.rubble(-10.8, -6.4, 6, 0.9);
      k.stain(1, 5, 4, 4);
      k.stain(3, -6, 3, 4.6);
      k.stain(9, 3, -5, 3);
      k.stain(6, -3, -7, 4);
      k.banner('w', -11.2 + 9.6, 4.8, 1.5, 3.2, 1);
      k.blade(7.6, 8.4);
      k.shield(-7.8, 9.2);
    },
  },

  mercado: {
    theme: 'mercado',
    name: 'El Usurero de Instantes',
    hx: 9,
    hz: 8,
    muro: 'madera',
    seed: 5,
    exits: ['n', 'w'],
    next: { n: 'fragua', w: 'galeria' },
    shop: true,
    at: [3, 4],
    hint: 'Compra, reparte tus dones (T) y elige camino.',
    floor(k) {
      nave(k, 1.7, { t: 1.1 });
      k.medallion(0, 1.2, 3, [
        [3.1, 20, 0.85],
        [2.5, 16, 1.15],
        [1.4, 10, 0.92],
        [0.55, 8, 1.2],
      ]);
      k.sun(0, 1.2, 2.5, 0.8);
    },
    build(k) {
      k.pillar(6.6, 4.6, 0.6, 5);
      k.pillar(-6.4, 4.8, 0.6, 5);
      k.crate(-7.6, -6, 0.9, 0.2);
      k.crate(-6.7, -6.7, 0.75, 0.7);
      k.crate(-7.5, -6.1, 0.65, 0.9, 0.9);
      k.barrel(-5.6, -7.0);
      k.barrel(-7.9, -4.9, 0.9);
      k.barrel(8, -1.6);
      k.barrel(7.9, -0.7, 0.85);
      k.crate(8.1, 1, 0.8, 0.1);
      k.urn(7.2, -2.2, 0.8);
      k.urn(-4.9, -6.6, 0.7, [1.6, 1.0, 0.6]);
      k.banner('n', -4.4, 4.8, 1.4, 3.1, 2);
      k.banner('w', 4.8, 4.8, 1.4, 3.1, 0);
      k.banner('w', -4.6, 4.8, 1.4, 3.1, 0);
      k.torch('w', -2.7);
      k.torch('w', 2.7);
      k.torch('n', -2.8);
      k.candles(-2.6, 3.6, 7);
      k.candles(2.8, 3.4, 7);
      k.candles(7.4, 6.6, 8);
      k.shaft(0, 1.2, {
        w: 0.9,
        w2: 2.1,
        c: 0xa8c4ff,
        i: 1.5,
        k: 0.07,
        gobo: { t: 3, s: 0.6 },
      });
      k.grass(-8.2, 7, 18, 1);
      k.rubble(-7.6, 6.9, 5, 0.7);
      k.stain(2, 4, 5, 3);
    },
  },

  fragua: {
    ritmo: 0.9,
    theme: 'fragua',
    name: 'La Fragua que No Acaba',
    hx: 13,
    hz: 12,
    muro: 'hierro',
    seed: 6,
    exits: ['n'],
    next: { n: 'lecho' },
    at: [2, 5],
    gold: 1.45,
    tag: 'La tierra escupe fuego. Más oro',
    hazard: 'geiser',
    waves: [
      [
        ['huskarl', 1],
        ['melee', 4],
      ],
      [
        ['berserker', 1],
        ['melee', 3],
      ],
      [
        ['brute', 1],
        ['melee', 3],
      ],
    ],
    floor(k) {
      k.bond(-12.6, -11.6, 12.6, 11.6, {
        row: [1.4, 1.9],
        len: [1.8, 2.9],
        tint: 0.92,
        diag: 0.16,
      });
      k.frame(1.1, 0.7);
      k.medallion(0, 1, 3.6, [
        [3.7, 24, 0.72],
        [3.0, 12, 1.05],
        [1.7, 12, 0.8],
      ]);
      k.ring(0, 1, 3.66, 0.9);
    },
    build(k) {
      k.lava(
        [
          [-13.7, -8.2, 0.8],
          [-11.4, -6.6, 1.1],
          [-9.8, -3.4, 1.3],
          [-10.6, 0.4, 1.1],
          [-9.2, 3.4, 1.35],
          [-10.4, 7, 1.1],
          [-9.4, 10, 1],
          [-10, 12.7, 0.8],
        ],
        1.25,
      );
      k.lava(
        [
          [13.7, -5.4, 0.8],
          [11.2, -3.6, 1.2],
          [10.2, -0.6, 1.2],
          [11.4, 3, 1],
          [10, 6.4, 1.3],
          [11, 9.6, 1.1],
          [10.4, 12.7, 0.8],
        ],
        1.2,
      );
      k.lava(
        [
          [-9.4, 3.2, 0.8],
          [-7.2, 4, 0.6],
          [-5.4, 3.4, 0.35],
          [-3.9, 3.9, 0.1],
        ],
        0.8,
        1.4,
      );
      k.lava(
        [
          [10.2, -0.5, 0.8],
          [8, 0.2, 0.5],
          [6.2, -0.4, 0.1],
        ],
        0.8,
        1.4,
      );
      k.grate(0, 1, 2.3, 2.3);
      k.lamp(0, 0.5, 1, 0xff4a10, 2, 6);

      for (const [x, z] of [
        [-6, -5.4],
        [6, -5.4],
      ]) {
        k.pillar(x, z, 0.85);
      }

      k.bag.add('iron', k.block(2.6, 0.5, 1.1, { b: 0.1, amp: 0.02 }), k.xf(-8.6, 0.85, -9.9), {
        tint: 1.3,
      });
      k.bag.add('iron', k.block(1.1, 0.7, 0.8, { b: 0.1, amp: 0.02 }), k.xf(-8.6, 0.35, -9.9), {
        tint: 1.0,
      });
      k.bag.add(
        'iron',
        k.horn(
          [
            [1.1, 0.95, 0],
            [1.6, 1.0, 0],
            [2.1, 0.92, 0],
          ],
          0.22,
          0.03,
          8,
          6,
        ),
        k.xf(-8.6, 0, -9.9),
        { tint: 1.4 },
      );
      k.col(-8.6, -9.9, 1.2, { h: 1 });
      k.blade(-8.2, -8.4, 1.1);
      k.blade(-10, -8.6, 1);
      k.bag.add('wall', k.block(4.2, 2.3, 2.2, { b: 0.14, amp: 0.06 }), k.xf(9, 1.1, -11), {
        tint: 0.7,
      });
      k.bag.add('glow', k.block(1.9, 1.0, 0.2, { b: 0.1, amp: 0.02 }), k.xf(9, 1.0, -9.92), {
        tint: [1.8, 0.34, 0.03],
        grime: false,
      });

      for (const e of [-1, 1]) {
        k.bag.add('wall', k.block(0.5, 1.5, 0.5, { b: 0.08 }), k.xf(9 + e * 1.2, 0.8, -9.8), {
          tint: 0.9,
        });
      }

      k.bag.add('wall', k.block(3, 0.5, 0.7, { b: 0.08 }), k.xf(9, 1.75, -9.8), { tint: 0.95 });
      k.lamp(9, 1.0, -8.6, 0xff6a1c, 8, 11);
      k.flame(8.6, 0.7, -9.75, 0.9, 1.1);
      k.flame(9.4, 0.7, -9.75, 0.9, 1.2);
      k.flame(9, 0.7, -9.7, 1.1, 1.4);

      for (const e of [-1.3, 0, 1.3]) {
        k.col(9 + e, -10.8, 1.1, { h: 2.2 });
      }

      k.chain(-8, 6, -8.6, 16);
      k.chain(8.8, 6, -8, 13);
      k.chain(3.4, 6, -10.4, 11);
      k.crate(11.9, -8.4, 0.9);
      k.barrel(-11.6, -10.6);
      k.barrel(-11.9, -9.4, 0.9);
      k.banner('w', -4.6, 4.8, 1.5, 3.2, 0);
      k.banner('w', 4.8, 4.8, 1.5, 3.2, 0);
      k.torch('w', 0);
      k.rubble(-5.6, 8.4, 8, 1.1);
      k.rubble(5.2, 8.8, 6, 0.9);
      k.shield(3.2, -7.2);
      k.stain(13, 0, -5, 4);
      k.stain(13, 4, 5, 3.6);
      k.stain(13, -4, 0, 3.6);
      k.stain(0, 3, 7, 4);
    },
  },

  galeria: {
    ritmo: 0.75,
    theme: 'galeria',
    name: 'Galería de las Agujas',
    hx: 15,
    hz: 9,
    seed: 7,
    exits: ['n'],
    next: { n: 'lecho' },
    at: [4, 5],
    tag: 'El suelo se levanta en hileras',
    hazard: 'puas',
    waves: [
      [
        ['archer', 3],
        ['melee', 2],
      ],
      [
        ['huskarl', 1],
        ['archer', 3],
      ],
      [
        ['nigromante', 1],
        ['melee', 4],
      ],
    ],
    windows: [-12.4, -7.6, 4.6 + 3, 12.4].map((u) => ({
      s: 'n',
      u,
      y: 1.7,
      w: 1.7,
      h: 2.8,
      c: MOON,
      d: 6,
      sl: 0.28,
      i: 3.2,
      k: 0.1,
    })),
    floor(k) {
      const X = 15.7;
      k.bond(-X + 1, -8.7, X - 1, -3.4, {});
      k.bond(-X + 1, 3.4, X - 1, 8.7, {});
      k.bond(-X + 1, -3.4, X - 1, 3.4, {
        row: [1.55, 1.85],
        len: [2.2, 3.2],
        tint: 1.12,
        diag: 0.04,
      });
      k.frame(1, 0.76);
      k.band(-X, -3.1, X, -3.1, 0.6);
      k.band(-X, 3.1, X, 3.1, 0.6);
      k.medallion(0, 0, 2.7, [
        [2.8, 20, 0.85],
        [2.2, 14, 1.18],
        [1.1, 10, 0.95],
      ]);
      k.sun(0, 0, 2.3, 0.8);
    },
    build(k) {
      for (const x of [-10, -5, 5, 10]) {
        k.pillar(x, -5, 0.6, 4.8);
        k.pillar(x, 5.4, 0.6, 4.6, x === 5);
      }

      for (const x of [-7.5, 7.5]) {
        k.statue(x, 7.9, Math.PI, 3.2);
      }

      k.torch('w', -5);
      k.torch('w', 5);
      k.banner('w', 0, 4.8, 1.8, 3.4, 3);

      for (const x of [-12.6, -2.6, 2.6, 12.8]) {
        k.candles(x, 4.4, 6, { i: 2 });
      }

      k.candles(-13.6, -2, 7);
      k.pennant(-2.6, -7.8, 1);
      k.pennant(2.6, -7.8, 1);
      k.rubble(12.8, 7.2, 7);
      k.grass(13.6, 5.6, 22, 1.2, [0.6, 1, 0.8]);
      k.grass(-13.8, 7.8, 18, 1);
      k.bones(-12.6, 6.6, 8, 0.9);
      k.bones(8, -7.4, 6, 0.7);
      k.blade(-7.6, 2.4);
      k.blade(7, -2.2);
      k.shield(-6.8, 3.2);
      k.stain(14, 3, 1, 3);
      k.stain(12, -5, -1, 3.6);
      k.stain(9, 7, 2, 2.6);
      k.stain(4, 11, -1, 4);
    },
  },

  lecho: {
    ritmo: 1.7,
    theme: 'lecho',
    name: 'El Lecho a Deshora',
    hx: 12,
    hz: 12,
    seed: 13,
    exits: ['n'],
    next: { n: 'caida' },
    eco: [8.8, -7.6],
    at: [3, 6],
    prueba: 'lecho',
    tag: 'El lado de él desgasta. El de ella corta',
    waves: [
      [
        ['melee', 4],
        ['archer', 2],
      ],
      [
        ['berserker', 1],
        ['huskarl', 1],
        ['archer', 1],
      ],
      [
        ['brute', 1],
        ['melee', 3],
        ['archer', 2],
      ],
    ],
    windows: [
      {
        s: 'w',
        u: -5.6,
        y: 1.8,
        w: 1.9,
        h: 3.0,
        c: 0xdcc8a0,
        d: 6,
        sl: 0.3,
        i: 2.6,
        g: 0.5,
      },
      {
        s: 'w',
        u: 5.6,
        y: 1.8,
        w: 1.9,
        h: 3.0,
        c: 0xa070ff,
        d: 6,
        sl: -0.3,
        i: 3.0,
        g: 0.55,
      },
    ],
    floor(k) {
      k.bond(-11.6, -11.6, 11.6, 11.6, {
        row: [1.4, 1.9],
        len: [1.8, 2.8],
        diag: 0.1,
      });
      k.frame(1.1, 0.74);
      k.medallion(0, 0, 7.2, [
        [7.3, 40, 0.76],
        [6.2, 30, 1.12],
        [4.4, 22, 0.88],
        [2.7, 14, 1.12],
        [1.2, 9, 0.84],
      ]);
      k.ring(0, 0, 7.3, 0.85);
      k.sun(0, 0, 4.2, 0.8);
    },
    build(k) {
      // el lecho: losa ancha con dosel caído y paños
      const bx = -9.2;
      const bz = -7.6;
      const M = (x, y, z, a = 0, b = 0, c = 0) =>
        k.xf(bx, 0, bz, Math.PI / 4).multiply(k.xf(x, y, z, a, b, c));
      k.bag.add('wall', k.block(5.2, 0.5, 3.6, { b: 0.1, amp: 0.03 }), M(0, 0.22, 0), {
        tint: 0.92,
      });
      k.bag.add('wall', k.block(4.7, 0.35, 3.1, { b: 0.1, amp: 0.03 }), M(0, 0.62, 0), {
        tint: 1.08,
      });
      k.bag.add('wood', k.block(4.4, 0.28, 2.8, { b: 0.12, amp: 0.06, step: 0.35 }), M(0, 0.9, 0), {
        tint: [1.9, 0.55, 0.62],
        grime: false,
      });
      k.bag.add(
        'wood',
        k.block(1.9, 0.3, 2.9, { b: 0.13, amp: 0.09, step: 0.3 }),
        M(1.4, 0.99, 0.1, 0.06, 0, 0.05),
        { tint: [1.0, 0.8, 1.9], grime: false },
      );

      for (const e of [-0.7, 0.7]) {
        k.bag.add(
          'wood',
          k.block(0.8, 0.28, 1.1, { b: 0.12, amp: 0.04 }),
          M(-1.7, 1.12, e, e * 0.2),
          { tint: [2.4, 2.1, 1.7], grime: false },
        );
      }

      k.bag.add('wall', k.block(0.45, 2.6, 3.7, { b: 0.1, amp: 0.04 }), M(-2.55, 1.3, 0), {
        tint: 1.0,
      });

      for (const [x, z, h] of [
        [2.45, -1.65, 3.4],
        [2.45, 1.65, 1.7],
        [-2.45, -1.65, 3.6],
        [-2.45, 1.65, 3.6],
      ]) {
        k.bag.add('iron', new k.T3.CylinderGeometry(0.09, 0.12, h, 8), M(x, h / 2, z), {
          tint: 1.3,
          grime: false,
        });
      }

      k.bag.add(
        'iron',
        new k.T3.CylinderGeometry(0.06, 0.06, 4.9, 6).rotateZ(Math.PI / 2),
        M(0, 3.45, -1.65),
        { tint: 1.3, grime: false },
      );
      k.col(bx, bz, 2.0, { h: 1.3 });
      k.col(bx + 1.5, bz - 1.5, 1.4, { h: 1.3 });
      k.col(bx - 1.5, bz + 1.5, 1.4, { h: 1.3 });
      k.candles(-6.9, -8, 12, { r: 0.7, i: 2.2 });
      k.candles(-9.4, -4.4, 12, { r: 0.7, i: 2.2, c: 0xb890ff });
      k.candles(9.8, -9.6, 9, { r: 0.55 });
      k.candles(-9.6, 9.8, 9, { r: 0.55, c: 0xb890ff });
      k.pillar(9.6, 3.4, 0.66, 5.4);
      k.pillar(3.4, 9.6, 0.66, 5.4, true);
      k.statue(7.6, -11.0, 0, 3.8);
      k.statue(10.6, -11.0, 0, 3.8, { broken: true });
      k.banner('n', -7.8, 4.8, 1.5, 3.3, 0);
      k.banner('w', 0, 4.8, 1.7, 3.4, 1);
      k.urn(-5.6, -6.2, 0.9, [1.5, 0.6, 0.5]);
      k.urn(-6.3, -5.4, 0.7, [1.0, 0.8, 1.5]);
      k.shaft(0, 0, {
        from: [-3, 10, -3],
        w: 1.4,
        w2: 3.4,
        c: 0xd9c0ff,
        i: 2.0,
        k: 0.09,
        gobo: { t: 3, s: 0.4 },
      });
      k.root(
        [
          [-12.4, 2.4, 3],
          [-11.2, 0.4, 3.6],
          [-9.4, 0.05, 3],
          [-7.8, 0.02, 3.6],
        ],
        0.12,
      );
      k.grass(10.4, 9.8, 18, 1.1, [0.8, 0.7, 1.2]);
      k.stain(8, -5.4, -5.6, 3);
      k.stain(2, 4, 5, 4);
      k.stain(6, -2, 6, 4);
      k.stain(5, 6, -3, 4);
    },
  },

  caida: {
    ritmo: 1.15,
    theme: 'caida',
    name: 'Donde Cayeron los Dioses',
    hx: 13,
    hz: 12,
    muro: 'risco',
    seed: 14,
    exits: ['n'],
    next: { n: 'capilla' },
    eco: [9.6, 8.2],
    at: [3, 7],
    gold: 1.2,
    prueba: 'caida',
    tag: 'Todavía están cayendo',
    waves: [
      [
        ['melee', 5],
        ['archer', 2],
      ],
      [
        ['huskarl', 2],
        ['berserker', 1],
      ],
      [
        ['brute', 1],
        ['melee', 3],
        ['archer', 1],
      ],
    ],
    floor(k) {
      k.bond(-12.6, -11.6, 12.6, 11.6, {
        row: [1.5, 2.1],
        len: [1.8, 3.4],
        diag: 0.26,
        tint: 0.92,
      });
      k.frame(1.1, 0.7);
      k.medallion(-3.4, 3, 3.8, [
        [3.9, 24, 0.72],
        [3.0, 16, 1.06],
        [1.7, 10, 0.84],
      ]);
      k.ring(-3.4, 3, 3.9, 0.6);
    },
    build(k) {
      const T = [1.25, 1.25, 1.4]; // una mano y un torso de plomo, medio hundidos

      const mano = (x, z, a, s) => {
        const M = (p, y, q, r = 0, u = 0, v = 0) =>
          k.xf(x, 0, z, a, 0, 0, s).multiply(k.xf(p, y, q, r, u, v));
        k.bag.add(
          'wall',
          k.block(1.5, 0.7, 1.7, { b: 0.2, amp: 0.06 }),
          M(0, 0.35, 0, 0, 0, 0.12),
          { tint: T.map((v) => v * 0.8), grime: false },
        );

        for (let i = 0; i < 4; i++) {
          k.bag.add(
            'wall',
            k.horn(
              [
                [-0.55 + i * 0.37, 0.5, 0.7],
                [-0.6 + i * 0.4, 1.1, 1.35],
                [-0.62 + i * 0.41, 1.0, 2.0 + (i % 2) * 0.2],
                [-0.6 + i * 0.4, 0.35, 2.35],
              ],
              0.2,
              0.12,
              7,
              9,
            ),
            M(0, 0, 0),
            { tint: T.map((v) => v * 0.86), grime: false, smooth: true },
          );
        }

        k.bag.add(
          'wall',
          k.horn(
            [
              [0.8, 0.4, -0.2],
              [1.35, 0.8, 0.3],
              [1.3, 0.7, 1.0],
            ],
            0.22,
            0.13,
            7,
            8,
          ),
          M(0, 0, 0),
          { tint: T.map((v) => v * 0.86), grime: false, smooth: true },
        );
        k.bag.add('iron', new k.T3.TorusGeometry(0.75, 0.14, 6, 18), M(0, 0.45, -0.85), {
          tint: [1.6, 1.25, 0.7],
        });
        k.col(x, z, 1.25 * s, { h: 1.2 });
      };

      mano(-9.8, 8.8, 2.2, 1.25);
      mano(10.6, -8.6, -0.9, 1.1);
      const bx = -9.4;
      const bz = -8.6;
      k.bag.add(
        'wall',
        k.block(3.6, 2.4, 2.6, { b: 0.5, amp: 0.14, step: 0.6 }),
        k.xf(bx, 0.8, bz, 0.7, 0.25, 0.2),
        { tint: T.map((v) => v * 0.7), grime: false },
      );
      k.bag.add('wall', new k.T3.SphereGeometry(1.15, 14, 10), k.xf(bx + 1.5, 1.5, bz + 1.5), {
        tint: T.map((v) => v * 0.78),
        smooth: true,
        grime: false,
      });

      for (let i = 0; i < 5; i++) {
        k.bag.add(
          'iron',
          k.block(2.6, 0.16, 0.2, { b: 0.05 }),
          k.xf(bx + 0.3, 1.2 + i * 0.28, bz + 0.6 - i * 0.1, 0.78, 0, 0.25),
          { tint: [1.5, 1.2, 0.7] },
        );
      }

      k.col(bx, bz, 2.2, { h: 2 });

      for (const [x, z, h] of [
        [-5.4, -10.4, 6],
        [11.4, 5.4, 5],
      ]) {
        k.bag.add(
          'iron',
          new k.T3.CylinderGeometry(0.09, 0.13, h, 7),
          k.xf(x, h / 2 - 0.4, z, 0, 0.32, 0.2),
          { tint: 1.4 },
        );
        k.bag.add(
          'iron',
          new k.T3.ConeGeometry(0.22, 0.9, 5),
          k.xf(x - Math.sin(0.2) * h * 0.5, h - 0.4, z + Math.sin(0.32) * h * 0.5, 0, 0.32, 0.2),
          { tint: 1.7 },
        );
      }

      k.brazier(12, 11);
      k.torch('n', -3.4);
      k.torch('n', 3.4);
      k.torch('w', 0);
      k.torch('w', 6.6);
      k.shaft(0, -2, {
        from: [0, 12, -7],
        w: 2.2,
        w2: 4.6,
        c: 0xcdbcff,
        i: 2.6,
        k: 0.11,
        gobo: { t: 3, s: 0.5 },
      });

      for (const [x, z] of [
        [-6, 10],
        [6.8, 10.4],
        [11.2, 1.4],
        [-11.4, 1.2],
        [4.8, -10.2],
      ]) {
        k.rubble(x, z, 7, 1.2);
      }

      k.bones(8.6, 9.8, 10, 1);
      k.bones(-11.2, -2.6, 8, 0.9);
      k.stain(0, 3, 2, 6);
      k.stain(2, -4, -3, 6);
      k.stain(4, 6, -5, 5);
      k.stain(7, -7, 4, 5);
      k.stain(13, -8, -6, 5);
      k.stain(13, 8, 6, 4);
      k.blade(5.8, 9.4, 1.1);
      k.shield(-6.4, 8.8);
      k.lamp(0, 5, -9, 0xb8a4ff, 7, 14);
    },
  },

  capilla: {
    ritmo: 0.6,
    theme: 'capilla',
    name: 'Capilla del Último Canto',
    hx: 13,
    hz: 13,
    seed: 8,
    exits: ['n'],
    next: { n: 'fosa' },
    eco: [10, 6],
    at: [3, 8],
    gold: 1.2,
    waves: [
      [
        ['berserker', 1],
        ['melee', 4],
      ],
      [
        ['nigromante', 1],
        ['huskarl', 1],
        ['melee', 3],
      ],
      [
        ['brute', 1],
        ['nigromante', 1],
        ['melee', 3],
      ],
    ],
    windows: [
      {
        s: 'w',
        u: -7.4,
        y: 1.8,
        w: 1.7,
        h: 2.6,
        c: 0xff3a4a,
        d: 5.4,
        sl: 0.3,
        i: 2.4,
        g: 0.5,
      },
      {
        s: 'w',
        u: 0,
        y: 1.6,
        w: 2.1,
        h: 3.0,
        c: 0xa050ff,
        d: 6,
        sl: 0.3,
        i: 2.9,
        g: 0.5,
      },
      {
        s: 'w',
        u: 7.4,
        y: 1.8,
        w: 1.7,
        h: 2.6,
        c: 0x4a70ff,
        d: 5.4,
        sl: 0.3,
        i: 2.6,
        g: 0.5,
      },
    ],
    floor(k) {
      nave(k, 2.2, { t: 1.12 });
      k.medallion(0, -3.2, 4.2, [
        [4.3, 28, 0.8],
        [3.5, 20, 1.12],
        [2.1, 14, 0.9],
        [0.9, 8, 1.15],
      ]);
      k.ring(0, -3.2, 4.2, 0.9);
    },
    build(k) {
      k.shaft(0, -3.2, {
        from: [-3, 10, -4.4],
        w: 1.6,
        w2: 3.3,
        c: 0xe8d8ff,
        i: 2.5,
        k: 0.1,
        gobo: { t: 2, s: 0.05, l: 6.6, seed: 5 },
      });

      for (const x of [-7, 7]) {
        for (const z of [-6.6, 1, 8]) {
          k.pillar(x, z, 0.7, 5.8, x > 0 && z === 8);
        }
      }

      for (const x of [-4.2, 4.2]) {
        for (const z of [3.4, 6.2, 9]) {
          k.bag.add(
            'wood',
            k.block(2.9, 0.12, 0.55, { b: 0.03 }),
            k.xf(x, 0.5, z, x > 0 && z > 8 ? 0.3 : 0),
            { tint: 1.2 },
          );
          k.bag.add(
            'wood',
            k.block(2.9, 0.75, 0.1, { b: 0.03 }),
            k.xf(x, 0.85, z + 0.3, x > 0 && z > 8 ? 0.3 : 0, -0.12),
            { tint: 1.1 },
          );

          for (const e of [-1.3, 1.3]) {
            k.bag.add('wood', k.block(0.12, 0.9, 0.6, { b: 0.03 }), k.xf(x + e, 0.45, z), {
              tint: 1.4,
            });
          }

          for (const e of [-0.85, 0, 0.85]) {
            k.col(x + e, z, 0.45, { h: 0.8 });
          }
        }
      }

      k.statue(-7.6, -12.0, 0, 4.2);
      k.statue(7.6, -12.0, 0, 4.2);
      k.candles(-7.6, -10.2, 12, { r: 0.7, i: 2 });
      k.candles(7.6, -10.2, 12, { r: 0.7, i: 2 });

      for (const [x, z] of [
        [-2.8, 2],
        [2.8, 2],
        [-2.8, -8],
        [2.8, -8],
        [9.6, -3],
        [9.6, 4.6],
      ]) {
        k.candles(x, z, 7);
      }

      k.banner('n', -8.6, 4.9, 1.6, 3.4, 0);
      k.banner('n', 8.6, 4.9, 1.6, 3.4, 0);
      k.bones(10.6, -10, 12, 1.2);
      k.rubble(10.8, 9.8, 7);
      k.stain(8, 0, -3, 4.2);
      k.stain(11, 1.6, -1, 2.6);
      k.stain(12, -0.6, 0.8, 3.8);
      k.stain(10, -5, -4, 2.4);
      k.blade(1.6, -5.8, 1.1);
      k.crate(11.6, 1, 0.8);
      k.urn(11.2, -1.2);
    },
  },

  fosa: {
    theme: 'fosa',
    name: 'La Balanza del Barro',
    hx: 13,
    hz: 12,
    muro: 'empalizada',
    seed: 15,
    exits: ['n'],
    next: { n: 'vacio' },
    eco: [0, -9],
    at: [3, 9],
    prueba: 'fosa',
    tag: 'Mata sobre los platos: aquí cada muerto pesa',
    floor(k) {
      k.bond(-1.9, -12.7, 1.9, 12.7, {
        row: [1.3, 1.7],
        len: [1.7, 2.3],
        tint: 1.08,
      });

      for (const s of [-1, 1]) {
        k.bond(Math.min(s * 1.9, s * 13.7), -12.7, Math.max(s * 1.9, s * 13.7), -9.6, {
          tint: 0.9,
        });
        k.bond(Math.min(s * 1.9, s * 13.7), 9.6, Math.max(s * 1.9, s * 13.7), 12.7, { tint: 0.9 });
        k.bond(Math.min(s * 1.9, s * 13.7), -9.6, Math.max(s * 1.9, s * 13.7), 9.6, {
          tint: 0.42,
          y: -0.06,
          diag: 0.3,
        });
        k.band(s * 1.62, -9.6, s * 1.62, 9.6, 0.5, 0.6);
      }

      k.medallion(0, 0, 1.75, [
        [1.8, 14, 0.85],
        [1.3, 10, 1.15],
        [0.6, 7, 0.95],
      ]);
    },
    build(k) {
      for (const s of [-1, 1]) {
        k.pool(s * 7.8, 0, 11.7, 19.0, [0.15, 0.098, 0.046], 0xd0a060, 1.5);
      }

      // la viga de la balanza cruza la sala por arriba
      k.bag.add('iron', k.block(15.4, 0.34, 0.5, { b: 0.08, amp: 0.03 }), k.xf(0, 7.7, 0), {
        tint: 1.2,
      });

      for (const e of [-1, 1]) {
        k.bag.add('iron', new k.T3.TorusGeometry(0.5, 0.11, 6, 16), k.xf(e * 6.4, 7.9, 0), {
          tint: 1.4,
        });
      }

      k.chain(0, 11, 0, 16, 1.4);

      for (const [x, z] of [
        [-4.2, -8.2],
        [4.4, -8.4],
        [-4.4, 8.2],
        [4.2, 8.4],
      ]) {
        k.pennant(x, z, 1, 3.6);
      }

      for (const [x, z, a] of [
        [-11.4, -5.6, 0.3],
        [11.2, 5.2, -0.2],
        [11.6, -5.8, 0.9],
        [-11.2, 6, -0.6],
        [-9.8, 3.8, 1.3],
      ]) {
        k.bag.add(
          'wood',
          k.block(0.16, 1.7, 0.12, { b: 0.03, amp: 0.02 }),
          k.xf(x, 0.6, z, a, 0.1, 0.15),
          { tint: 1.2 },
        );
        k.bag.add(
          'wood',
          k.block(0.85, 0.14, 0.1, { b: 0.03, amp: 0.02 }),
          k.xf(x - 0.1, 1.1, z, a, 0.1, 0.15),
          { tint: 1.3 },
        );
      }

      for (const [x, z] of [
        [-10.6, -2],
        [10.4, 1.8],
        [-3.6, 4.6],
        [3.8, -5],
        [-9.8, 8],
        [9.6, -8],
      ]) {
        k.bones(x, z, 6, 0.7);
      }

      for (const [x, z] of [
        [-11.6, 1],
        [11.8, -2],
        [-3.2, -6.4],
        [3.4, 6.2],
      ]) {
        k.shield(x, z);
      }

      for (const [x, z] of [
        [-3.4, 1.8],
        [3.2, -2.4],
        [10.2, 8],
        [-10.4, -8],
      ]) {
        k.blade(x, z);
      }

      for (const [x, z] of [
        [-12, 8.6],
        [12, -8.4],
        [-3, 9],
        [12, 3],
      ]) {
        k.grass(x, z, 24, 1.2, [0.8, 0.95, 0.4]);
      }

      k.torch('n', -3);
      k.torch('n', 3);
      k.torch('w', -4.4);
      k.torch('w', 4.4);
      k.candles(-1.2, -4, 5);
      k.candles(1.2, 4.2, 5);
      k.candles(-9, -10.8, 9, { r: 0.6 });
      k.candles(9, -10.8, 9, { r: 0.6 });
      k.sky(0, 0, 4, 14);
      k.shaft(0, 0, {
        from: [-2, 11, -3],
        w: 1.6,
        w2: 3.2,
        c: 0xd8d0a0,
        i: 2.2,
        k: 0.1,
        gobo: { t: 3, s: 0.5 },
      });
      k.root(
        [
          [-13.6, 2.6, -8],
          [-12.4, 0.4, -7.2],
          [-10.8, 0.1, -7.6],
          [-9, 0.03, -6.8],
        ],
        0.18,
      );
      k.stain(13, 0, 6, 3);
      k.stain(2, 0, -6, 3);
    },
  },

  vacio: {
    ritmo: 1.6,
    theme: 'vacio',
    name: 'El Suelo sin Memoria',
    hx: 11.5,
    hz: 11.5,
    seed: 16,
    exits: ['n'],
    next: { n: 'antesala' },
    eco: [-9.2, 0],
    at: [3, 10],
    gold: 1.2,
    prueba: 'vacio',
    vacio: true,
    tag: 'Lo que brilla está a punto de olvidarse',
    waves: [
      [
        ['melee', 5],
        ['archer', 1],
      ],
      [
        ['huskarl', 2],
        ['archer', 2],
      ],
      [
        ['berserker', 2],
        ['melee', 4],
      ],
      [
        ['brute', 1],
        ['nigromante', 1],
        ['huskarl', 2],
        ['archer', 1],
      ],
    ],
    corners: false,
    windows: [
      {
        s: 'n',
        u: -7,
        y: 1.9,
        w: 1.9,
        h: 3.0,
        c: 0xa884ff,
        d: 6,
        sl: 0.2,
        i: 2.6,
        g: 0.6,
        floor: 0,
      },
      {
        s: 'n',
        u: 7,
        y: 1.9,
        w: 1.9,
        h: 3.0,
        c: 0xa884ff,
        d: 6,
        sl: -0.2,
        i: 2.6,
        g: 0.6,
        floor: 0,
      },
      {
        s: 'w',
        u: 0,
        y: 1.9,
        w: 2.2,
        h: 3.2,
        c: 0xa884ff,
        d: 6,
        sl: 0.2,
        i: 2.6,
        g: 0.6,
        floor: 0,
      },
    ],
    floor() {},
    build(k) {
      k.torch('n', -3.2);
      k.torch('n', 3.2);
      k.torch('w', -6);
      k.torch('w', 6);
      k.banner('w', -9.2, 4.8, 1.4, 3.1, 1);
      k.banner('w', 9.2, 4.8, 1.4, 3.1, 1);
      k.banner('n', -10.2, 4.8, 1.2, 3, 1);
      k.chain(-11.4, 6.4, -4, 24);
      k.chain(10.6, 6.4, -11.6, 26);
      k.lamp(0, 3.8, 0, 0xc9b4ff, 17, 19);
      k.lamp(-8, 3, 8, 0xa98cff, 10, 13);
      k.lamp(8, 3, 8, 0xff9a54, 8, 12);
      k.lamp(8, 3, -8, 0xa98cff, 10, 13);
      k.lamp(-8, 3, -8, 0xa98cff, 10, 13);

      for (const u of [-9, -3, 3, 9]) {
        k.lamp(u, -2.5, 11.8, 0x7a4dff, 2.5, 7);
      }
    },
  },

  antesala: {
    theme: 'mercado',
    name: 'La Penúltima Hora',
    hx: 8,
    hz: 8,
    muro: 'madera',
    seed: 9,
    exits: ['n'],
    next: { n: 'trono' },
    shop: true,
    at: [3, 11],
    hint: 'El último trato. Tras esa puerta no hay vuelta.',
    windows: [
      {
        s: 'w',
        u: 0,
        y: 1.8,
        w: 1.6,
        h: 2.5,
        c: 0xff5a3a,
        d: 4.6,
        sl: 0.2,
        i: 1.8,
        g: 0.5,
      },
    ],
    floor(k) {
      nave(k, 2, { t: 1.14 });
      k.medallion(0, 1.6, 2.8, [
        [2.9, 20, 0.8],
        [2.3, 14, 1.15],
        [1.2, 10, 0.92],
        [0.5, 8, 1.2],
      ]);
      k.ring(0, 1.6, 2.86, 0.85);
      k.sun(0, 1.6, 1.9, 0.7);
    },
    build(k) {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.3;
        const X = -3.4 + Math.cos(a) * 1.35;
        const Z = 4.0 + Math.sin(a) * 1.35;
        k.bag.add(
          'wood',
          new k.T3.LatheGeometry(
            [
              [0.03, 0.02],
              [0.13, 0.03],
              [0.2, 0.13],
              [0.215, 0.2],
              [0.185, 0.19],
              [0.16, 0.12],
              [0.02, 0.09],
            ].map((p) => new k.T3.Vector2(...p)),
            14,
          ),
          k.xf(X, 0.02, Z),
          { tint: [1.5, 1.15, 0.8], grime: false },
        );

        if (i === 6) {
          k.bag.add(
            'wall',
            k.block(0.3, 0.1, 0.24, { b: 0.03, amp: 0.02 }),
            k.xf(X, 0.25, Z, 0.4, 0.08),
            { tint: 1.25 },
          );
        }
      }

      k.candles(-3.4, 4.0, 9, { r: 0.34, i: 2.2 });

      for (const x of [-5.4, 5.6]) {
        k.pillar(x, 2.4, 0.64, 5.4);
      }

      k.statue(-3.6, -7.3, 0, 4);
      k.pennant(-2.7, 5.2, 0);
      k.pennant(2.7, 5.2, 0);
      k.banner('n', -6, 4.8, 1.4, 3.2, 0);
      k.banner('w', -4.4, 4.8, 1.4, 3.2, 0);
      k.banner('w', 4.4, 4.8, 1.4, 3.2, 0);
      k.candles(-3, -5.4, 11, { r: 0.65, i: 2 });
      k.candles(-6.8, 5.4, 8);
      k.candles(6.8, 5.2, 8);
      k.candles(3.1, 0.2, 6);

      for (const [x, z] of [
        [-6.6, -1],
        [-6.9, 0.2],
        [-6.2, 0.7],
        [-7, 1.2],
        [6.8, 0],
        [7, 0.9],
      ]) {
        k.blade(x, z, 1.05);
      }

      k.shield(-6, -2.2);
      k.shield(6.4, -1.4);
      k.crate(7, 6.8, 0.8);
      k.urn(6, 7, 0.9);
      k.stain(2, 3, 4, 3);
      k.stain(10, -2, -2, 2);
    },
  },

  trono: {
    theme: 'juramentos',
    name: 'Salón de los Juramentos Rotos',
    hx: 17.5,
    hz: 17.5,
    seed: 10,
    exits: ['n'],
    next: { n: 'mesa' },
    at: [3, 12],
    boss: true,
    h: 7.4,
    butt: 5.8,
    windows: [
      {
        s: 'n',
        u: -8.6,
        y: 2.2,
        w: 2,
        h: 3.6,
        c: 0x93a8ff,
        d: 7,
        sl: 0.3,
        i: 2.6,
      },
      {
        s: 'n',
        u: 8.6,
        y: 2.2,
        w: 2,
        h: 3.6,
        c: 0x93a8ff,
        d: 7,
        sl: 0.3,
        i: 2.6,
      },
      {
        s: 'w',
        u: -8.4,
        y: 2.2,
        w: 2,
        h: 3.6,
        c: 0x93a8ff,
        d: 7,
        sl: 0.3,
        i: 2.6,
      },
      {
        s: 'w',
        u: 8.4,
        y: 2.2,
        w: 2,
        h: 3.6,
        c: 0x93a8ff,
        d: 7,
        sl: 0.3,
        i: 2.6,
      },
    ],
    floor(k) {
      k.bond(-17, -17, 17, 17, {
        row: [1.7, 2.2],
        len: [2.2, 3.6],
        diag: 0.12,
      });
      k.frame(1.3, 0.72);
      k.medallion(0, 0, 7.4, [
        [7.5, 40, 0.74],
        [6.5, 30, 1.12],
        [4.6, 22, 0.9],
        [2.9, 14, 1.14],
        [1.3, 10, 0.84],
      ]);
      k.ring(0, 0, 7.45, 0.9);
      k.sun(0, 0, 4.4, 0.85);

      for (const [a, b, c, d] of [
        [-17, 0, -7.6, 0],
        [7.6, 0, 17, 0],
        [0, -17, 0, -7.6],
        [0, 7.6, 0, 17],
      ]) {
        k.band(a, b, c, d, 1.0, 0.75);
      }
    },
    build(k) {
      k.shaft(0, 0, {
        from: [-3.6, 12, -3],
        w: 2.4,
        w2: 4.8,
        c: 0xc4d0ff,
        i: 2.0,
        k: 0.075,
        gobo: { t: 3, s: 0.35 },
      });

      for (const s of ['n', 'w']) {
        for (const u of [-13.4, -4.2, 4.2, 13.4]) {
          if (!(s === 'w' && Math.abs(u) > 13)) {
            const p = s === 'n' ? [u, -16.8] : [-16.8, u];
            k.statue(p[0], p[1], s === 'n' ? 0 : Math.PI / 2, 5.2);
          }
        }
      }

      for (const u of [-11.4, 11.4]) {
        k.banner('n', u, 6.3, 1.9, 4.2, 0);
      }

      for (const u of [-11.2, 0, 11.2]) {
        k.banner('w', u, 6.3, 1.9, 4.2, 0);
      }

      k.brazier(15.8, 15.8);
      k.brazier(-15.6, 14.8);
      k.brazier(15.8, 0);
      k.brazier(0, 15.8);

      for (const [x, z] of [
        [-14.6, -5.4],
        [-14.4, 5.6],
        [-5.4, -14.4],
        [5.6, -14.4],
      ]) {
        k.candles(x, z, 11, { r: 0.75, i: 2 });
      }

      for (const a of [0.8, 2.35, 5.5]) {
        const x = Math.cos(a) * 14.6;
        const z = Math.sin(a) * 14.6;
        k.rubble(x, z, 6, 1.1);
        k.bones(x + 1, z - 1.4, 7, 0.9);
      }

      spots(16, 13.1, 0.2, (x, z, a, i) => {
        if (i % 4 !== 3) {
          k.blade(x + Math.sin(i * 7) * 1.1, z + Math.cos(i * 5) * 1.1, 1.15);
        }
      });
      k.shield(12, 5.4);
      k.shield(-5, 12.6);
      k.shield(6, 12.8);
      k.stain(8, 2, 2, 4);
      k.stain(11, -4, 3, 3);
      k.stain(12, 3, -4, 4.4);
      k.stain(3, 10, 11, 5);
      k.stain(1, -11, 11, 5);
      k.stain(2, 11, -11, 5);
    },
  },

  mesa: {
    theme: 'herida',
    name: 'La Mesa Puesta',
    hx: 13,
    hz: 13,
    cut: 9,
    open: true,
    seed: 17,
    exits: [],
    next: {},
    at: [3, 13],
    prueba: 'mesa',
    calma: true,
    hint: '',
    floor(k) {
      k.bond(-13.6, -13.6, 13.6, 13.6, {
        row: [1.7, 2.3],
        len: [2.2, 3.8],
        diag: 0.1,
        tint: 1,
      });
      k.frame(1.2, 0.76);
      k.medallion(1.4, 1.4, 5.2, [
        [5.3, 34, 0.76],
        [4.3, 26, 1.12],
        [2.7, 16, 0.9],
        [1.2, 10, 1.1],
      ]);
      k.ring(1.4, 1.4, 5.3, 0.8);
    },
    build(k) {
      const u = Math.SQRT1_2;
      const at = (a, b) => [1.4 + a * u + b * u, 1.4 - a * u + b * u];

      for (const e of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const [x, z] = at((i - 2) * 2.55, e * 2.15);
          const M = (p, y, q, r = 0, s = 0, t = 0) =>
            k
              .xf(x, 0, z, Math.PI / 4 + (e < 0 ? Math.PI : 0) + ((i * 7 + e) % 3) * 0.07)
              .multiply(k.xf(p, y, q, r, s, t));
          const cae = i === 3 && e > 0;
          k.bag.add('wall', k.block(1.05, 0.22, 0.95, { b: 0.05, amp: 0.02 }), M(0, 0.58, 0), {
            tint: 1.02,
          });
          k.bag.add('wall', k.block(0.8, 0.5, 0.7, { b: 0.06, amp: 0.03 }), M(0, 0.25, 0), {
            tint: 0.85,
          });

          if (!cae) {
            k.bag.add(
              'wall',
              k.block(1.05, i === 2 ? 2.6 : 2.0, 0.2, {
                b: 0.06,
                amp: 0.03,
                taper: 0.14,
              }),
              M(0, i === 2 ? 1.85 : 1.55, 0.42),
              { tint: 1.06 },
            );
          } else {
            k.rubble(x + 0.8, z + 0.8, 5, 0.7);
          }

          if (!cae) {
            k.bag.add(
              'colGlow',
              new k.T3.BoxGeometry(0.06, 0.5, 0.02),
              M(0, i === 2 ? 2.4 : 1.95, 0.3),
              { tint: [0.1, 0.06, 0.24], grime: false, sec: 'm' + i + e },
            );
          }

          k.col(x, z, 0.62, { h: 1.4 });
        }
      }

      for (const [x, z] of [
        [12.1, -9.6],
        [-9.6, 12.1],
      ]) {
        k.brazier(x, z, true, 0xff7a30, 8);
      }

      for (const [x, z, h] of [
        [11.9, -4.4, 5.2],
        [-4.4, 11.9, 6],
      ]) {
        k.pillar(x, z, 0.8, h, true);
      }

      k.pillar(12, 5.4, 0.62, 5);
      k.pillar(5.4, 12, 0.62, 5);

      for (const [t, w] of [
        [-7.4, 0],
        [0, 1],
        [7.4, 0],
      ]) {
        k.lamp(-6.4 + t * 0.707, 5.2, -6.4 - t * 0.707, w ? 0xc9b4ff : 0x9a7cff, w ? 11 : 8, 17);
      }

      for (let i = 0; i < 4; i++) {
        const [x, z] = at((i - 1.5) * 3.1, 0);
        k.candles(x, z, 6, { r: 0.3, i: 3.4 });
      }

      k.candles(10.6, 10.6, 12, { r: 0.8, i: 1.6 });
      k.candles(10.8, 1, 7);
      k.candles(1, 10.8, 7);
      k.rubble(8.6, -8.4, 6);
      k.rubble(-8.2, 8.8, 6);
      k.bones(9.8, 8.4, 6, 0.8);
      k.stain(1, 1, 7, 5);
      k.stain(3, 8, -2, 5);
      k.stain(5, -5, 5, 5);
      k.stain(0, -3, -3, 7);
      k.blade(9.4, -6.4);
      k.blade(-6.6, 9.2);
      k.rift?.();
    },
  },

  herida: {
    theme: 'herida',
    name: 'La Herida',
    hx: 13,
    hz: 13,
    cut: 9,
    open: true,
    seed: 11,
    exits: [],
    next: {},
    at: [3, 14],
    titan: true,
    floor(k) {
      k.bond(-13.6, -13.6, 13.6, 13.6, {
        row: [1.7, 2.3],
        len: [2.2, 3.8],
        diag: 0.18,
        tint: 0.98,
      });
      k.frame(1.2, 0.74);
      k.medallion(1.2, 1.2, 6.6, [
        [6.7, 38, 0.72],
        [5.8, 28, 1.14],
        [4.1, 20, 0.88],
        [2.5, 14, 1.12],
        [1.1, 10, 0.8],
      ]);
      k.ring(1.2, 1.2, 6.65, 0.95);
      k.sun(1.2, 1.2, 3.9, 0.9);

      for (const [a, b, c, d] of [
        [7.9, 1.2, 13.2, 1.2],
        [1.2, 7.9, 1.2, 13.2],
      ]) {
        k.band(a, b, c, d, 1, 0.7);
      }
    },
    build(k) {
      for (const [x, z] of [
        [12.1, -9.6],
        [-9.6, 12.1],
        [12.2, 5.4],
        [5.4, 12.2],
      ]) {
        k.brazier(x, z, true, 0xff7a30, 8);
      }

      for (const [x, z, h] of [
        [11.9, -12.4, 5.2],
        [-12.4, 11.9, 6.2],
      ]) {
        k.pillar(x, z, 0.9, h, true);
      }

      k.pillar(12.2, -1.9, 0.62, 5, true);
      k.pillar(-1.9, 12.2, 0.62, 5, true);

      for (const [t, w] of [
        [-7.4, 0],
        [0, 1],
        [7.4, 0],
      ]) {
        k.lamp(-6.4 + t * 0.707, 5.2, -6.4 - t * 0.707, w ? 0xc9b4ff : 0x9a7cff, w ? 15 : 10, 17);
      }

      k.lamp(1.2, 6.5, 1.2, 0xb9a6ff, 3.4, 12);

      for (const [x, z] of [
        [8.6, -8.8],
        [-8.6, 9],
        [10.4, 9.6],
        [-4.4, -5],
      ]) {
        k.rubble(x, z, 6, 1);
      }

      for (const [x, z] of [
        [9.6, -4.2],
        [-4.4, 9.4],
        [7.4, 9.8],
        [3.6, -8.4],
        [-8.2, 3.2],
        [10.6, 1.6],
      ]) {
        k.blade(x, z, 1.15);
      }

      k.shield(8.4, 7.6);
      k.shield(-6.4, 6.8);
      k.bones(9.4, 10.6, 8, 0.9);
      k.bones(-10, 8.2, 7, 0.8);
      k.candles(10.8, 10.8, 10, { r: 0.7, i: 1.6 });

      for (let i = 0; i < 7; i++) {
        k.stain(i % 8, -7 + i * 2.6, -4.6 + ((i * 5) % 7) * 1.7, 5.2 + (i % 3));
      }

      k.stain(0, -3, -3, 9);
      k.stain(2, 1, -7, 7);
      k.stain(5, -7, 1, 7);
      k.stain(9, 3, 4, 3);
      k.rift?.();
    },
  },
  ...EGYPT_ROOMS,
  ...ANNWN_ROOMS,
};
