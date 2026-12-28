// Annwn, la tercera tierra: un pantano que se tragó un reino. El barro pesa y cargarlo es una decisión.
// `barro`, `limpia` y `altas` son elipses [x, z, rx, rz]: las dibuja y las cuenta run/mud.js.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const LUNA = 0xa8e0c0;
const FUEGO = 0xffa552;
const BRONCE = [1.5, 1.05, 0.5];
const MUSGO = [0.55, 0.9, 0.35];

/** piezas propias, sobre el juego de construcción de stage.js */
function pantano(k) {
  const { bag, xf, block, horn, R } = k;
  const A = {
    /** tejo viejo: varios troncos trenzados, ramas y copa de agujas */
    tejo(x, z, s = 1, copa = true) {
      const n = 5;

      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + R(-0.3, 0.3);
        const q = (r, y, t = 0) => [
          x + Math.cos(a + t) * r * s,
          y * s,
          z + Math.sin(a + t) * r * s,
        ];
        bag.add(
          'wood',
          horn(
            [
              q(1.25, 0.02),
              q(0.6, 0.35, 0.2),
              q(0.34, 1.6, 0.9),
              q(0.42, 3, 1.7),
              q(0.9, 4.6, 2.2),
            ],
            0.36 * s,
            0.12 * s,
            8,
            16,
          ),
          null,
          { tint: [0.85, 0.72, 0.55], smooth: true },
        );
      }

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + R(-0.4, 0.4);
        const l = R(1.4, 2.3) * s;
        const y = R(2.8, 4.3) * s;
        const end = [x + Math.cos(a) * l, y + R(0.3, 1) * s, z + Math.sin(a) * l];
        bag.add(
          'wood',
          horn(
            [
              [x, y - 0.6 * s, z],
              [x + Math.cos(a) * l * 0.5, y + 0.1, z + Math.sin(a) * l * 0.5],
              end,
            ],
            0.14 * s,
            0.03,
            6,
            8,
          ),
          null,
          { tint: [0.8, 0.7, 0.55], smooth: true },
        );

        if (copa) {
          A.agujas(...end, 0.95 * s, 34);
        }
      }

      k.col(x, z, 0.8 * s, { h: 4 * s });
    },
    /** mata de agujas: triángulos finos que caen */
    agujas(x, y, z, r, n) {
      const p = [];

      for (let i = 0; i < n; i++) {
        const a = R(0, TAU);
        const q = r * Math.sqrt(R(0, 1));
        const cx = x + Math.cos(a) * q;
        const cz = z + Math.sin(a) * q;
        const cy = y + R(-0.25, 0.3) * r;
        const b = a + R(-0.8, 0.8);
        const l = R(0.35, 0.7) * r;
        const w = 0.09 * r;
        const dx = Math.cos(b);
        const dz = Math.sin(b);
        p.push(cx - dz * w, cy, cz + dx * w, cx + dz * w, cy, cz - dx * w);
        p.push(cx + dx * l, cy - R(0.1, 0.5) * r, cz + dz * l);
        p.push(cx + dz * w, cy, cz - dx * w, cx - dz * w, cy, cz + dx * w);
        p.push(cx + dx * l, cy - R(0.1, 0.5) * r, cz + dz * l);
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      bag.add('wood', g, null, { tint: MUSGO.map((v) => v * R(0.7, 1.15)), grime: false });
    },
    /** escudo largo clavado en el lodo */
    escudo(x, z, a = R(0, TAU), v = R(-0.3, 0.3), hondo = R(0.1, 0.5)) {
      const m = xf(x, 0.62 - hondo, z, a, R(-0.5, -0.12), v);
      const s = new THREE.Shape();
      s.absellipse(0, 0, 0.36, 0.72, 0, TAU);
      bag.add(
        'wood',
        new THREE.ExtrudeGeometry(s, {
          depth: 0.05,
          bevelEnabled: true,
          bevelSize: 0.02,
          bevelThickness: 0.015,
          bevelSegments: 1,
          curveSegments: 14,
        }),
        m.clone(),
        { tint: [R(0.7, 1.3), R(0.8, 1.1), R(0.5, 0.8)] },
      );
      bag.add('iron', new THREE.TorusGeometry(1, 0.05, 4, 26).scale(0.36, 0.72, 0.6), m.clone(), {
        tint: BRONCE,
      });
      bag.add(
        'iron',
        new THREE.SphereGeometry(0.14, 10, 6).scale(1, 1.25, 0.6).translate(0, 0, 0.07),
        m.clone(),
        { tint: BRONCE },
      );
      bag.add('iron', block(0.045, 1.24, 0.03, { b: 0.01 }).translate(0, 0, 0.065), m, {
        tint: BRONCE,
      });
    },
    lanza(x, z, h = 2.4) {
      const m = xf(x, h / 2 - 0.3, z, R(0, TAU), R(-0.35, 0.35), R(-0.35, 0.35));
      bag.add('wood', new THREE.CylinderGeometry(0.028, 0.032, h, 6), m.clone(), { tint: 1.1 });
      bag.add('iron', new THREE.ConeGeometry(0.08, 0.4, 4).translate(0, h / 2 + 0.16, 0), m, {
        tint: 1.4,
      });
    },
    /** piedra alta: una losa a la que no llega el barro */
    losa(x, z, r = 1.1) {
      bag.add(
        'wall',
        new THREE.CylinderGeometry(r * 0.95, r * 1.12, 0.16, 9),
        xf(x, 0.05, z, R(0, 1)),
        { tint: [1.35, 1.4, 1.3] },
      );
      k.ring(x, z, r * 0.7, 0.7);
    },
    /** menhir con espiral grabada y una línea de luz */
    menhir(x, z, h = 2.6, a = 0) {
      bag.add(
        'wall',
        block(0.95, h, 0.6, { b: 0.16, amp: 0.1, taper: 0.28, step: 0.5 }),
        xf(x, h / 2 - 0.1, z, a, 0, R(-0.08, 0.08)),
        { tint: [0.9, 1, 0.9] },
      );

      for (let i = 0; i < 3; i++) {
        bag.add(
          'glow',
          new THREE.TorusGeometry(0.09 + i * 0.075, 0.014, 4, 20, 4.9),
          xf(x + Math.sin(a) * 0.31, h * 0.56, z + Math.cos(a) * 0.31, a, 0, i * 1.7),
          { tint: k.T.rune.map((v) => v * 5), grime: false },
        );
      }

      k.col(x, z, 0.55, { h });
    },
    junco(x, z, n = 9) {
      for (let i = 0; i < n; i++) {
        const h = R(0.8, 1.7);
        const px = x + R(-0.5, 0.5);
        const pz = z + R(-0.5, 0.5);
        const m = xf(px, h / 2, pz, R(0, TAU), R(-0.16, 0.16), R(-0.16, 0.16));
        bag.add('wood', new THREE.CylinderGeometry(0.008, 0.016, h, 4), m.clone(), {
          tint: [0.8, 1.1, 0.45],
          grime: false,
        });

        if (i % 2) {
          bag.add('wood', new THREE.CylinderGeometry(0.035, 0.035, 0.24, 6), m, {
            tint: [0.7, 0.42, 0.25],
            grime: false,
          });
        }
      }

      k.grass(x, z, 12, 0.8, [0.6, 1.1, 0.4]);
    },
    tronco(x, z, l = 3, a = 0) {
      bag.add(
        'wood',
        new THREE.CylinderGeometry(0.24, 0.32, l, 10).rotateZ(Math.PI / 2),
        xf(x, 0.12, z, a, 0, 0.05),
        { tint: [0.75, 0.7, 0.5] },
      );

      for (let i = 0; i < 3; i++) {
        k.grass(x + Math.cos(a) * (i - 1) * l * 0.3, z - Math.sin(a) * (i - 1) * l * 0.3, 5, 0.3);
      }
    },
    /** el caldero que devolvía a los muertos */
    caldero(x, z, s = 1) {
      const p = [
        [0.02, 0.1],
        [0.75, 0.16],
        [1.12, 0.55],
        [1.16, 1.05],
        [1.02, 1.3],
        [1.2, 1.42],
        [1.12, 1.46],
        [0.94, 1.32],
        [0.98, 1.05],
        [0.02, 0.98],
      ].map(([a, b]) => new THREE.Vector2(a * s, b * s));
      bag.add('iron', new THREE.LatheGeometry(p, 34), xf(x, 0.32 * s, z), {
        tint: [1.25, 0.95, 0.55],
        smooth: true,
      });
      bag.add(
        'glow',
        new THREE.CircleGeometry(0.98 * s, 28).rotateX(-Math.PI / 2),
        xf(x, 1.52 * s, z),
        { tint: [0.18, 0.62, 0.3], grime: false },
      );

      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        bag.add(
          'iron',
          new THREE.SphereGeometry(0.1 * s, 8, 6),
          xf(x + Math.cos(a) * 1.13 * s, 1.2 * s, z + Math.sin(a) * 1.13 * s),
          { tint: BRONCE },
        );
      }

      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.5;
        bag.add(
          'iron',
          horn(
            [
              [x + Math.cos(a) * 0.8 * s, 0.6 * s, z + Math.sin(a) * 0.8 * s],
              [x + Math.cos(a) * 1.3 * s, 0.4 * s, z + Math.sin(a) * 1.3 * s],
              [x + Math.cos(a) * 1.15 * s, 0, z + Math.sin(a) * 1.15 * s],
            ],
            0.12 * s,
            0.08 * s,
            7,
            8,
          ),
          null,
          { tint: 1.2 },
        );
      }

      k.grate(x, z, 1.4 * s, 1.4 * s);
      k.flame(x, 0.06, z + 0.4, 0.8, 0.7);
      k.flame(x + 0.5, 0.06, z - 0.1, 0.7, 0.6);
      k.flame(x - 0.5, 0.06, z, 0.7, 0.65);
      k.lamp(x, 1.9 * s, z, 0x70e890, 4.4, 9);
      k.lamp(x, 0.5, z + 1.2, FUEGO, 4, 7);
      k.col(x, z, 1.3 * s, { h: 1.6 * s });
    },
  };
  return A;
}

/** sendero de losas entre hierba, sin marco */
function senda(k, w = 2) {
  const X = k.hx + 0.6;
  const Z = k.hz + 0.6;
  k.bond(-X, -Z, X, Z, { row: [1.2, 1.9], len: [1.4, 2.6], diag: 0.22, tint: 0.86 });

  for (let z = -Z + 1; z < Z; z += 2.6) {
    k.band(-w, z, w, z + 0.4, 0.4, 0.35);
  }
}

const bosque = (k, L) => {
  const A = pantano(k);

  for (const [x, z, s] of L) {
    A.tejo(x, z, s);
  }

  return A;
};

/** maleza al borde de cada charco: el pantano se come las losas */
function maleza(k, barro) {
  for (const [x, z, rx, rz] of barro) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + k.R(-0.25, 0.25);
      const px = x + Math.cos(a) * rx * 1.12;
      const pz = z + Math.sin(a) * rz * 1.12;

      if (Math.abs(px) < k.hx - 0.4 && Math.abs(pz) < k.hz - 0.4) {
        k.grass(px, pz, 9, 0.55, [0.55, 1.05, 0.35]);
      }
    }
  }
}

const base = { act: 3, corners: false, wet: true, theme: 'pantano' };

export const ANNWN_ROOMS = {
  escudos: {
    ...base,
    name: 'La Orilla de los Escudos',
    lema: 'Un ejército entero los tiró aquí para poder seguir andando',
    tag: 'El barro pesa, y lo que pesa golpea más fuerte',
    hx: 9,
    hz: 15,
    seed: 61,
    exits: ['n'],
    next: { n: 'tejos' },
    at: [3, 0],
    nivel: 20,
    prueba: 'porton',
    barro: [
      [0, 3.4, 4.6, 3],
      [-3.4, 8.4, 2.4, 1.6],
    ],
    limpia: [[6.6, -8.4, 1.9, 2.6]],
    altas: [[4.4, 10.4, 1, 1]],
    windows: [
      { s: 'w', u: 8.6, y: 1.8, w: 1.8, h: 3, c: LUNA, d: 6, sl: 0.2, i: 3.2 },
      { s: 'w', u: -7, y: 1.8, w: 1.8, h: 3, c: LUNA, d: 6, sl: 0.2, i: 2.8 },
    ],
    floor: (k) => senda(k),
    build(k) {
      const A = bosque(k, [
        [-8, -12.6, 1.05],
        [8, -13.4, 0.9],
      ]);

      for (const [x, z] of [
        [-6.6, 11.6],
        [-5.4, 9.8],
        [-7.4, 6.2],
        [6.8, 5.8],
        [7.6, 8],
        [5.6, 1.2],
        [-6.4, 1.6],
        [-7.2, -1.2],
        [6.9, -2.6],
        [2.2, 6.6],
        [-2.6, 1.4],
        [-4.4, 4.6],
        [3.6, 13],
      ]) {
        A.escudo(x, z);
      }

      A.lanza(-6, 7.8);
      A.lanza(6.2, 3.2);
      A.lanza(-7.6, 3.6, 2.8);
      A.losa(4.4, 10.4, 1);
      A.junco(8, 11.6);
      A.junco(-8, 13);
      A.junco(8.2, -5.4);
      A.menhir(-3.6, -13.8, 2.8, 0.2);
      A.menhir(3.6, -13.8, 3, -0.2);
      k.pool(6.6, -8.4, 3.8, 5.2, [0.03, 0.2, 0.19], 0x60e0c8, 1.4);
      k.bones(-3, 11.6, 8, 0.8);
      k.bones(5.2, 7.4, 6, 0.7);
      k.lamp(0, 5, 9, LUNA, 3.6, 13);
      k.lamp(0, 5, -9, LUNA, 3.4, 12);
      k.candles(-4.6, -12.6, 6);
    },
  },

  tejos: {
    ...base,
    name: 'El Bosque de Tejos',
    lema: 'Cada árbol se bebió a un hombre. Algunos todavía empujan desde dentro',
    tag: 'Cárgate de barro para partir sus escudos',
    hx: 9.5,
    hz: 14,
    seed: 62,
    exits: ['n', 'w'],
    next: { n: 'luces', w: 'vado' },
    at: [3, 1],
    nivel: 20,
    waves: [
      [['ahogado', 3]],
      [
        ['ahogado', 2],
        ['fatuo', 2],
      ],
      [
        ['ahogado', 3],
        ['archer', 2],
      ],
    ],
    barro: [
      [-4, 5.4, 3.2, 2.2],
      [4.4, 0, 3, 2.6],
      [-3.6, -6, 3.4, 2.2],
    ],
    limpia: [],
    altas: [
      [4.8, 8.2, 1.1, 1.1],
      [-6.6, -0.6, 1.1, 1.1],
      [4.8, -8, 1.1, 1.1],
    ],
    floor: (k) => senda(k),
    build(k) {
      const A = bosque(k, [
        [-8.4, 9.4, 0.95],
        [-8.2, -11.8, 1.1],
        [8, -12.4, 1],
        [3.2, -13.4, 0.8],
      ]);

      for (const [x, z] of [
        [4.8, 8.2],
        [-6.6, -0.6],
        [4.8, -8],
      ]) {
        A.losa(x, z);
      }

      A.tronco(7.4, 4.8, 3.2, 1.2);
      A.tronco(-3, 11.6, 2.8, 0.4);
      A.junco(8.4, 11);
      A.junco(-8.6, 4.4);
      A.junco(8.4, -4.6);
      A.escudo(7.4, 9.4);
      A.escudo(-7.4, -4.6);
      k.mushrooms(-8.4, -8.8, 9, [0.3, 1, 0.4], 0x70f090);
      k.mushrooms(8.6, 1.8, 8, [0.3, 1, 0.4], 0x70f090);
      k.lamp(-6, 4.6, 7, LUNA, 3, 11);
      k.lamp(2, 5, 0, LUNA, 3.6, 13);
      k.lamp(-4, 4.6, -10, LUNA, 3.2, 11);
      k.shaft(1.6, 3.4, { w: 0.9, w2: 2, c: LUNA, i: 2.2, k: 0.08 });
      k.shaft(-5.4, -8, { w: 0.8, w2: 1.7, c: LUNA, i: 2, k: 0.07 });
    },
  },

  luces: {
    ...base,
    name: 'Las Luces Falsas',
    lema: 'Siguen a quien camina solo. Les gusta cómo se apaga',
    tag: 'Desvía las luces: vuelven contra el que tengas delante',
    hx: 14,
    hz: 13,
    seed: 63,
    exits: ['n'],
    next: { n: 'caldero' },
    at: [2, 2],
    nivel: 21,
    waves: [
      [
        ['fatuo', 4],
        ['ahogado', 1],
      ],
      [
        ['ahogado', 3],
        ['fatuo', 2],
      ],
      [
        ['berserker', 1],
        ['fatuo', 3],
        ['ahogado', 1],
      ],
    ],
    barro: [
      [-7.4, 0, 4.2, 5],
      [7.4, 2, 4, 4],
      [0, -8.6, 4.4, 2.4],
    ],
    limpia: [[0, 5, 2.6, 2.6]],
    altas: [],
    floor: (k) => senda(k),
    build(k) {
      const A = bosque(k, [
        [-13, -11.8, 1.1],
        [12.6, -12.2, 1.05],
        [-13, 6.6, 0.95],
      ]);
      k.pool(0, 5, 5.2, 5.2, [0.03, 0.2, 0.2], 0x60e8d8, 1.6);

      for (const [x, z, a] of [
        [-3.6, -1.6, 0.4],
        [3.6, -1.6, -0.4],
        [-4.6, 8.8, 2.4],
        [4.6, 8.8, -2.4],
      ]) {
        A.menhir(x, z, 2.7, a);
      }

      A.junco(-11.6, 9.6, 12);
      A.junco(12, 8.4, 12);
      A.junco(12.6, -5.6);
      A.junco(-5.6, -11.6);
      A.escudo(-11.6, -3.6);
      A.escudo(10.6, 6.8);
      A.tronco(-9.4, 6.6, 3, 0.8);
      k.mushrooms(12.8, 0.6, 9, [0.3, 1, 0.4], 0x70f090);
      k.lamp(-8, 5, -6, LUNA, 3.2, 13);
      k.lamp(8, 5, -6, LUNA, 3.2, 13);
      k.lamp(0, 5, 1, LUNA, 3, 13);
      k.bones(6.2, -6, 9, 0.9);
    },
  },

  vado: {
    ...base,
    name: 'El Vado de la Lavandera',
    lema: 'Lava camisas que todavía no están manchadas. Una es de tu talla',
    tag: 'El agua limpia. También descubre',
    hx: 14,
    hz: 12,
    seed: 64,
    exits: ['n'],
    next: { n: 'caldero' },
    at: [4, 2],
    nivel: 21,
    gold: 1.2,
    waves: [
      [
        ['ahogado', 3],
        ['archer', 1],
      ],
      [
        ['druida', 1],
        ['ahogado', 2],
      ],
      [
        ['huskarl', 1],
        ['ahogado', 3],
        ['fatuo', 1],
      ],
    ],
    barro: [
      [-8, 7, 4.6, 3],
      [8, 7, 4.6, 3],
      [-7, -8, 4.6, 2.4],
    ],
    limpia: [[0, 0, 13.6, 2.3]],
    altas: [[8.4, -7.8, 1.2, 1.2]],
    floor: (k) => senda(k, 2.4),
    build(k) {
      const A = bosque(k, [
        [-13, -11, 1.05],
        [12.8, -11, 1.1],
      ]);
      k.pool(0, 0, 27.4, 4.8, [0.03, 0.19, 0.2], 0x60d8e0, 1.7);
      A.losa(8.4, -7.8, 1.2);

      for (const x of [-10, -4.4, 4.4, 10]) {
        A.junco(x, x > 0 ? 3.2 : -3.2, 10);
      }

      A.menhir(-12.6, 3.6, 2.6, 1.4);
      A.menhir(-12.6, -3.8, 2.8, 1.4);

      // tendedero de la lavandera
      for (const x of [-3, 3]) {
        k.bag.add('wood', new THREE.CylinderGeometry(0.06, 0.09, 2.6, 7), k.xf(x, 1.3, -10.6), {
          tint: 1,
        });
      }

      k.pennant(-1.6, -10.6, 0, 2.6, 0);
      k.pennant(1.4, -10.6, 2, 2.6, 0);
      A.escudo(11.4, 8.8);
      A.escudo(-11.2, 9.4);
      k.lamp(-8, 5, 4, LUNA, 3.2, 13);
      k.lamp(8, 5, 4, LUNA, 3.2, 13);
      k.lamp(0, 5, -7, LUNA, 3.4, 13);
      k.bones(3.4, 9.6, 8, 0.9);
    },
  },

  caldero: {
    ...base,
    theme: 'caldero',
    name: 'El Caldero',
    lema: 'Devolvía a los muertos a cambio de la voz. Nadie avisó del precio',
    hx: 9,
    hz: 9,
    seed: 65,
    exits: ['n'],
    next: { n: 'molinos' },
    shop: true,
    at: [3, 3],
    nivel: 21,
    hint: 'Compra, reparte tus dones (T) y sigue el ruido de los molinos.',
    barro: [[-6, 6, 2, 1.6]],
    limpia: [[-6.4, 0.6, 1.6, 2]],
    altas: [],
    floor(k) {
      senda(k);
      k.medallion(0, 1, 3, [
        [3.1, 20, 0.85],
        [2.4, 14, 1.14],
        [1.2, 9, 0.95],
      ]);
    },
    build(k) {
      const A = bosque(k, [[-8, -8, 0.95]]);
      A.caldero(0, -1.6, 1.05);
      k.pool(-6.4, 0.6, 3.2, 4, [0.03, 0.2, 0.19], 0x60e0c8, 1.3);
      A.menhir(-3.4, -8.2, 2.7, 0.2);
      A.junco(-8.2, 4);
      A.escudo(-4.4, 7.8);
      A.escudo(7.6, 6.6);
      k.crate(7.4, -1.8, 0.8);
      k.barrel(7.9, -0.8);
      k.candles(3.4, 3.6, 8);
      k.candles(-3.2, 4.4, 7);
      k.torch('w', -4);
      k.lamp(5, 3.4, 5, FUEGO, 2.6, 9);
      k.grass(7.4, 7.6, 20, 1.2, MUSGO);
    },
  },

  molinos: {
    ...base,
    theme: 'hondo',
    name: 'Los Siete Molinos',
    lema: 'Giran sin agua y sin trigo. Lo que muelen llega andando',
    tag: 'Las ruedas mueven el barro. Que no te muevan a ti',
    hx: 15,
    hz: 14,
    seed: 66,
    exits: ['n'],
    next: { n: 'ojo' },
    at: [3, 4],
    nivel: 22,
    tope: 6,
    prueba: 'molinos',
    waves: [
      [
        ['ahogado', 3],
        ['druida', 1],
      ],
      [
        ['fatuo', 3],
        ['ahogado', 2],
        ['druida', 1],
      ],
      [['sabueso', 5]],
    ],
    barro: [
      [-6.6, -3, 3.4, 2.6],
      [6.6, 3.6, 3.4, 2.6],
      [0, 0, 3, 3],
    ],
    limpia: [[11.6, -9.6, 2.2, 2.6]],
    altas: [
      [-10.8, 9.4, 1.2, 1.2],
      [10.6, 10, 1.2, 1.2],
    ],
    floor: (k) => senda(k, 2.4),
    build(k) {
      const A = pantano(k);
      k.pool(11.6, -9.6, 4.4, 5.2, [0.04, 0.18, 0.14], 0x80e0a8, 1.4);
      A.losa(-10.8, 9.4, 1.2);
      A.losa(10.6, 10, 1.2);
      A.junco(13.6, 5.6);
      A.junco(-13.6, 12);
      A.junco(4.2, 12.4);
      A.escudo(-4, 11.6);
      A.escudo(8.6, -4.4);
      A.escudo(-12.6, 3);
      A.tronco(12.6, 1, 3, 1.5);
      k.bones(-7.4, 6.4, 10, 1);
      k.bones(4.6, -7.4, 8, 0.9);
      k.torch('w', -8);
      k.torch('w', 8);
      k.torch('n', -8.4);
      k.torch('n', 6.4);
      k.lamp(-7, 5, 0, 0xd8d890, 3.4, 13);
      k.lamp(7, 5, 0, 0xd8d890, 3.4, 13);
      k.lamp(0, 5.6, -8, LUNA, 3.2, 13);
      k.lamp(0, 5.6, 9, LUNA, 3, 13);
      k.stain(4, 3, 7, 4);
    },
  },

  ojo: {
    ...base,
    theme: 'hondo',
    name: 'La Mirada de Balor',
    lema: 'Cuatro ganchos lo mantienen despierto. Lleva mil años sin parpadear',
    tag: 'Corta los ganchos y que cierre el ojo',
    hx: 14,
    hz: 14,
    h: 7,
    seed: 67,
    exits: ['n'],
    next: { n: 'fondo' },
    at: [3, 5],
    nivel: 22,
    boss: true,
    dios: 'balor',
    barro: [
      [-7, 2, 3, 2.6],
      [7, 2, 3, 2.6],
      [0, 8.6, 3.4, 2.2],
    ],
    limpia: [
      [-11, 10.4, 2, 2],
      [11, 10.4, 2, 2],
    ],
    altas: [],
    floor(k) {
      senda(k, 2.6);
      k.ring(0, 0, 10.4, 0.5);
    },
    build(k) {
      const A = pantano(k);
      k.pool(-11, 10.4, 4, 4, [0.04, 0.18, 0.14], 0x80e0a8, 1.3);
      k.pool(11, 10.4, 4, 4, [0.04, 0.18, 0.14], 0x80e0a8, 1.3);
      A.menhir(-12, -3, 3, 1.2);
      A.menhir(-12, 4, 2.7, 1.5);
      A.menhir(12.4, -5, 2.8, -1.2);
      A.junco(12.8, 5);
      A.escudo(-9, -6);
      A.escudo(9.6, -2);
      k.bones(4.6, 5.6, 9, 1);
      k.bones(-4.4, 4.8, 9, 1);
      k.torch('w', 0);
      k.lamp(0, 6, 2, 0xffc060, 3, 15);
      k.lamp(-9, 5, -6, LUNA, 2.8, 12);
      k.lamp(9, 5, -6, LUNA, 2.8, 12);
      k.stain(3, 0, 4, 5);
    },
  },

  fondo: {
    ...base,
    theme: 'hondo',
    name: 'El Fondo',
    lema: 'Todo lo que alguien soltó para poder seguir. Él lo cuenta cada noche',
    tag: 'Suelta lo que no puedas llevar',
    hx: 16,
    hz: 16,
    h: 7,
    seed: 68,
    exits: [],
    next: {},
    at: [3, 6],
    nivel: 23,
    boss: true,
    dios: 'morghat',
    remate: true,
    barro: [
      [-8, 0, 3.6, 3],
      [8, 0, 3.6, 3],
    ],
    limpia: [
      [-12.6, 12.4, 2.2, 2.2],
      [12.6, -12.4, 2.2, 2.2],
    ],
    altas: [],
    floor(k) {
      senda(k, 3);
      k.medallion(0, 0, 6.4, [
        [6.5, 36, 0.74],
        [5.3, 26, 1.1],
        [3.4, 18, 0.88],
        [1.8, 11, 1.14],
      ]);
      k.ring(0, 0, 6.5, 0.8);
    },
    build(k) {
      const A = pantano(k);
      k.pool(-12.6, 12.4, 4.4, 4.4, [0.04, 0.18, 0.14], 0x80e0a8, 1.4);
      k.pool(12.6, -12.4, 4.4, 4.4, [0.04, 0.18, 0.14], 0x80e0a8, 1.4);

      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + 0.1;
        A.escudo(Math.cos(a) * 14.6, Math.sin(a) * 14.6, -a + Math.PI / 2);
      }

      A.tejo(-14.6, -14.6, 1.2);
      A.lanza(13.4, 6);
      A.lanza(-13.6, 5);
      A.lanza(5.6, 14);
      k.torch('w', -5);
      k.torch('w', 6);
      k.torch('n', -6);
      k.torch('n', 6);
      k.lamp(0, 7, 0, 0xd8d080, 3.8, 18);
      k.lamp(-10, 4.6, -10, 0xb0e0a0, 2.8, 12);
      k.lamp(10, 4.6, 10, 0xb0e0a0, 2.8, 12);
      k.stain(6, 5, 4, 6);
      k.stain(2, -5, -4, 6);
    },
  },
};

for (const d of Object.values(ANNWN_ROOMS)) {
  const { build } = d;

  d.build = (k) => {
    build(k);
    maleza(k, d.prueba === 'molinos' ? [] : d.barro);
  };
}
