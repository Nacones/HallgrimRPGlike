// La segunda mazmorra: lo que hay al otro lado del fragmento. Catorce salas, cuatro guardianes y, al fondo, Vharos a su tamaño.
import * as THREE from 'three';
import { piece } from './egypt-pieces.js';

/** campanas de la última sala: Vharos golpea hacia donde suenan */
export const BELLS = [
  [11.4, -3.4],
  [-3.4, 11.4],
];

const TAU = Math.PI * 2;
const SOL = 0xffb860;
const ORO = [2.3, 1.5, 0.5];

let sand = null;

/** arena suelta: mate, con ondas finas del viento */
function sandMaterial() {
  if (sand) {
    return sand;
  }

  sand = new THREE.MeshStandardMaterial({ color: 0x9a6f40, roughness: 1, metalness: 0 });
  sand.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSand=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSand;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float wa=vSand.x*13.+sin(vSand.z*2.3)*1.7+sin(vSand.x*1.3+vSand.z*3.1)*1.2+vSand.y*14.;float w1=sin(wa),w2=fract(sin(dot(floor(vSand.xz*70.),vec2(12.9898,78.233)))*43758.5453);
// el borde se deshace en granos sobre la losa
if(vSand.y<.02+.10*w2)discard;
diffuseColor.rgb*=.80+.13*w1+.22*w2;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
normal=normalize(normal+(viewMatrix*vec4(-cos(wa)*.34+(w2-.5)*.22,0.,-cos(wa)*.10,0.)).xyz);`,
      );
  };
  return sand;
}

/** piezas propias, sobre el juego de construcción de stage.js */
function arena(k) {
  const { bag, xf, block, R } = k;
  const stone = (name, m, tint = 1, o = {}) =>
    bag.add('wall', piece(name), m, { tint, smooth: true, grime: false, ...o });

  const E = {
    coloso(x, z, ry = 0, s = 2.6) {
      stone('sedente', xf(x, 0.14 * s, z, ry, 0, 0, s), 1.05);
      k.col(x, z, 0.62 * s, { h: 1.6 * s });
      k.col(x + Math.sin(ry) * 0.5 * s, z + Math.cos(ry) * 0.5 * s, 0.4 * s, { h: 0.6 * s });
    },
    guardian(x, z, ry = 0, s = 1.7) {
      stone('guardian', xf(x, 0.14 * s, z, ry, 0, 0, s), 1);
      k.col(x, z, 0.5 * s, { h: 2 * s });
    },
    chacal(x, z, ry = 0, s = 1.15) {
      bag.add(
        'wall',
        block(1.15 * s, 0.95 * s, 2.5 * s, { b: 0.05, amp: 0.02 }),
        xf(x, 0.47 * s, z, ry),
        { tint: 0.86 },
      );
      bag.add(
        'wall',
        block(1.32 * s, 0.16 * s, 2.68 * s, { b: 0.05, amp: 0.02 }),
        xf(x, 0.98 * s, z, ry),
        { tint: 1.1 },
      );
      stone('chacal', xf(x, 1.06 * s, z, ry, 0, 0, s), [0.2, 0.2, 0.26]);

      for (const e of [-0.7, 0.7]) {
        k.col(x + Math.sin(ry) * e * s, z + Math.cos(ry) * e * s, 0.72 * s, { h: 1.6 * s });
      }
    },
    cobra(x, z, ry = 0, s = 1.05, tint = 0.95) {
      stone('cobra', xf(x, 0, z, ry, 0, 0, s), tint);
      k.col(x, z, 0.42 * s, { h: 1.4 * s });
    },
    cabeza(x, z, ry = 0, s = 5) {
      stone('cabeza_caida', xf(x, 0.16 * s, z, ry, -0.9, 0.35, s), 1.05);
      k.col(x, z, 0.24 * s, { h: 0.4 * s });
    },
    /** columna de papiro con bandas grabadas */
    columna(x, z, r = 0.8, h = 5.6, rota = false) {
      const top = rota ? R(1.6, 3) : h;
      const sec = 'p' + x + z;
      bag.add('col', new THREE.CylinderGeometry(r * 1.5, r * 1.6, 0.3, 24), xf(x, 0.14, z), {
        tint: 0.95,
        sec,
      });

      for (let y = 0.28; y < top - 0.05; y += 0.92) {
        const q = Math.min(0.9, top - y);
        const g = new THREE.CylinderGeometry(r * 0.96, r * (y < 1 ? 0.9 : 1), q, 22, 2);
        const p = g.attributes.position;

        for (let i = 0; i < p.count; i++) {
          const a = Math.atan2(p.getZ(i), p.getX(i));
          const f = 1 + 0.035 * Math.abs(Math.cos(a * 4));
          p.setX(i, p.getX(i) * f);
          p.setZ(i, p.getZ(i) * f);
        }

        bag.add('col', g, xf(x, y + q / 2, z, R(-0.04, 0.04)), { tint: R(0.88, 1.08), sec });
      }

      for (const y of [1.2, 1.32, 3.0, 3.12]) {
        if (y < top - 0.2) {
          bag.add(
            'iron',
            new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.05, 24, 1, true),
            xf(x, y, z),
            {
              tint: ORO,
              grime: false,
              sec,
            },
          );
        }
      }

      for (let i = 0; i < 6 && top > 2.8; i++) {
        const a = (i / 6) * TAU;
        const m = xf(x + Math.sin(a) * r * 1.035, 2.15, z + Math.cos(a) * r * 1.035, a);
        glifo(m, i, 0.34, sec);
      }

      if (rota) {
        k.rubble(x + r + 0.9, z + 0.4, 6, 0.9);
      } else {
        bag.add('col', piece('capitel'), xf(x, top + 0.42 * r, z, 0, 0, 0, r), {
          tint: 1.08,
          smooth: true,
          grime: false,
          sec,
        });
        bag.add(
          'col',
          block(r * 2.5, 0.5, r * 2.5, { b: 0.05, amp: 0.02 }),
          xf(x, top + 2.15 * r, z),
          { tint: 1, sec },
        );
      }

      return k.col(x, z, r * 1.18, { h: top });
    },
    obelisco(x, z, h = 4.6) {
      const g = new THREE.CylinderGeometry(0.42, 0.62, h, 4, 5).rotateY(Math.PI / 4);
      bag.add('wall', block(1.6, 0.4, 1.6, { b: 0.05, amp: 0.02 }), xf(x, 0.2, z), { tint: 0.9 });
      bag.add('wall', g, xf(x, 0.4 + h / 2, z), { tint: 1.05 });
      bag.add(
        'iron',
        new THREE.ConeGeometry(0.43, 0.6, 4).rotateY(Math.PI / 4),
        xf(x, 0.7 + h, z),
        { tint: ORO, grime: false },
      );

      for (let i = 0; i < 5; i++) {
        for (const [ry, dx, dz] of [
          [0, 0, 1],
          [Math.PI / 2, 1, 0],
        ]) {
          const y = 1 + i * ((h - 1) / 5);
          const r = 0.45 - (0.16 * y) / h;
          glifo(xf(x + dx * r, y + 0.2, z + dz * r, ry), i + (ry ? 3 : 0), 0.24);
        }
      }

      k.col(x, z, 0.85, { h });
    },
    /** campana de bronce colgada de un marco de piedra */
    campana(x, z) {
      const ry = Math.atan2(-x, -z);
      const m = xf(x, 0, z, ry);
      const M = (...a) => m.clone().multiply(xf(...a));

      for (const e of [-1, 1]) {
        bag.add('wall', block(0.44, 3.3, 0.5, { b: 0.05, amp: 0.03 }), M(e * 1.15, 1.65, 0), {
          tint: 0.95,
        });
        bag.add('wall', block(0.8, 0.34, 0.9, { b: 0.05, amp: 0.02 }), M(e * 1.15, 0.17, 0), {
          tint: 0.85,
        });
      }

      bag.add('wall', block(3.2, 0.42, 0.6, { b: 0.05, amp: 0.03 }), M(0, 3.45, 0), { tint: 1.05 });
      bag.add('iron', new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), M(0, 3.05, 0), {
        tint: ORO,
        grime: false,
      });
      const perfil = [
        [0.02, 1.5],
        [0.26, 1.48],
        [0.4, 1.36],
        [0.46, 1.1],
        [0.52, 0.7],
        [0.62, 0.34],
        [0.8, 0.06],
        [0.84, 0],
        [0.76, 0.02],
        [0.56, 0.36],
      ].map(([a, b]) => new THREE.Vector2(a, b));
      bag.add('iron', new THREE.LatheGeometry(perfil.reverse(), 32), M(0, 1.3, 0), {
        tint: ORO,
        smooth: true,
        grime: false,
      });

      for (const y of [1.72, 2.28]) {
        bag.add(
          'iron',
          new THREE.TorusGeometry(y < 2 ? 0.6 : 0.5, 0.03, 6, 32),
          M(0, y, 0, 0, Math.PI / 2),
          {
            tint: ORO,
            grime: false,
          },
        );
      }

      bag.add('iron', new THREE.SphereGeometry(0.15, 12, 8), M(0, 1.3, 0), {
        tint: ORO,
        grime: false,
      });

      for (const e of [-1, 1]) {
        k.col(x + Math.cos(ry) * 1.15 * e, z - Math.sin(ry) * 1.15 * e, 0.36, { h: 3.3 });
      }
    },
    /** cuatro vasos canopos */
    canopos(x, z, s = 1) {
      for (let i = 0; i < 4; i++) {
        k.urn(x + (i - 1.5) * 0.52 * s, z + (i % 2) * 0.16, s, [1.35, 1.1, 0.8]);
        bag.add(
          'wall',
          new THREE.SphereGeometry(0.17 * s, 10, 8).scale(1, 1.15, 1),
          xf(x + (i - 1.5) * 0.52 * s, 0.9 * s, z + (i % 2) * 0.16),
          {
            tint: [0.55, 0.5, 0.45],
            smooth: true,
            grime: false,
          },
        );
      }
    },
    /** duna que entra por las grietas */
    duna(x, z, r = 2.2, h = 0.55, a = R(0, TAU)) {
      const g = new THREE.SphereGeometry(1, 26, 9, 0, TAU, 0, Math.PI / 2).scale(r, h, r * 0.62);
      const p = g.attributes.position;

      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i);
        const Y = p.getY(i);
        const Z = p.getZ(i);
        const w = Y / h;
        p.setXYZ(i, X + w * w * r * 0.22, Y * (1 + 0.06 * Math.sin(X * 5 + Z * 2)) - 0.03, Z);
      }

      const m = new THREE.Mesh(g.applyMatrix4(xf(x, 0, z, a)), sandMaterial());
      g.computeVertexNormals();
      m.receiveShadow = true;
      m.name = 'duna';
      k.group.add(m);
    },
    /** friso de glifos encendidos en un muro del fondo */
    friso(s, u0, u1, y = 2.6) {
      const n = Math.max(2, Math.round((u1 - u0) / 0.62));

      for (let i = 0; i < n; i++) {
        const u = u0 + ((i + 0.5) / n) * (u1 - u0);
        const m =
          s === 'n' ? xf(u, y, -k.hz - 0.7 + 0.12, 0) : xf(-k.hx - 0.7 + 0.12, y, u, Math.PI / 2);
        glifo(m, (i * 7 + 3) % 8, 0.4);
      }
    },
    escarabajo(s, u, y = 4.2, e = 1.5) {
      const m =
        s === 'n'
          ? xf(u, y, -k.hz - 0.62, 0, Math.PI / 2, 0, e)
          : xf(-k.hx - 0.62, y, u, Math.PI / 2, Math.PI / 2, 0, e);
      bag.add('iron', piece('escarabajo'), m, {
        tint: [1.7, 1.15, 0.42],
        smooth: true,
        grime: false,
      });
    },
    fuego: (x, z, i = 7) => k.brazier(x, z, true, SOL, i),
  };

  // ocho signos hechos de barras: ojo, agua, sol, junco, ave, anj, casa y serpiente
  const S = [
    [
      [-0.5, 0.1, 0.5, 0.3],
      [-0.5, 0.1, 0.1, -0.15],
      [0.1, -0.15, 0.5, 0.3],
      [0, -0.1, -0.1, -0.5],
      [0, -0.05, 0.1, 0.1],
    ],
    [
      [-0.5, 0, -0.25, 0.22],
      [-0.25, 0.22, 0, 0],
      [0, 0, 0.25, 0.22],
      [0.25, 0.22, 0.5, 0],
      [-0.5, -0.3, 0.5, -0.3],
    ],
    [
      [-0.3, 0, 0, 0.3],
      [0, 0.3, 0.3, 0],
      [0.3, 0, 0, -0.3],
      [0, -0.3, -0.3, 0],
      [-0.05, 0, 0.05, 0],
    ],
    [
      [0, -0.5, 0, 0.5],
      [0, 0.5, 0.25, 0.2],
      [0.25, 0.2, 0, 0.1],
    ],
    [
      [-0.4, 0.2, 0, 0.3],
      [0, 0.3, 0.4, -0.1],
      [0.4, -0.1, -0.2, -0.1],
      [-0.2, -0.1, -0.4, 0.2],
      [0, -0.1, 0, -0.5],
    ],
    [
      [0, -0.5, 0, 0.05],
      [-0.3, 0.05, 0.3, 0.05],
      [0, 0.05, -0.18, 0.32],
      [-0.18, 0.32, 0, 0.5],
      [0, 0.5, 0.18, 0.32],
      [0.18, 0.32, 0, 0.05],
    ],
    [
      [-0.4, -0.35, -0.4, 0.35],
      [-0.4, 0.35, 0.4, 0.35],
      [0.4, 0.35, 0.4, -0.35],
      [0.4, -0.35, 0.12, -0.35],
    ],
    [
      [-0.5, -0.2, -0.2, 0.05],
      [-0.2, 0.05, 0.1, -0.2],
      [0.1, -0.2, 0.35, 0.05],
      [0.35, 0.05, 0.35, 0.4],
      [0.35, 0.4, 0.5, 0.35],
    ],
  ];

  function glifo(m, i, s, sec) {
    for (const [a, b, c, d] of S[i % 8]) {
      const l = Math.hypot(c - a, d - b) * s;
      const g = new THREE.BoxGeometry(l + 0.03 * s, 0.085 * s, 0.03)
        .rotateZ(Math.atan2(d - b, c - a))
        .translate(((a + c) / 2) * s, ((b + d) / 2) * s, 0);
      bag.add(sec ? 'colGlow' : 'glow', g, m.clone(), {
        tint: k.T.rune,
        rune: true,
        grime: false,
        ...(sec ? { sec } : {}),
      });
    }
  }

  return E;
}

/** avenida central con dos cenefas y losas grandes a los lados */
function avenida(k, w = 2.2) {
  const X = k.hx + 0.7;
  const Z = k.hz + 0.7;
  k.bond(-X + 1, -Z + 1, -w, Z - 1, { along: 'x', row: [1.6, 2.1], len: [2, 3.2] });
  k.bond(w, -Z + 1, X - 1, Z - 1, { along: 'x', row: [1.6, 2.1], len: [2, 3.2] });
  k.bond(-w, -Z, w, Z, { row: [1.9, 2.3], len: [2.1, 2.6], tint: 1.14, diag: 0 });
  k.frame(1, 0.8);
  k.band(-w + 0.3, -Z, -w + 0.3, Z, 0.5, 0.8);
  k.band(w - 0.3, -Z, w - 0.3, Z, 0.5, 0.8);
}

const patio = (k, r) => {
  avenida(k);
  k.medallion(0, 0, r, [
    [r + 0.1, 32, 0.8],
    [r * 0.82, 24, 1.16],
    [r * 0.55, 16, 0.92],
    [r * 0.26, 10, 1.24],
  ]);
  k.ring(0, 0, r + 0.05, 0.9);
  k.sun(0, 0, r * 0.6, 0.95);
};

export const EGYPT_ROOMS = {
  orilla: {
    act: 2,
    theme: 'arena',
    name: 'La Orilla de Arena',
    lema: 'El fragmento te escupió aquí. El reloj, en este lado, es de arena',
    hx: 10,
    hz: 10,
    muro: 'columnata',
    look: {
      hemi: 0xa08a6c,
      hemiI: 2.35,
      moon: 0xffcf90,
      moonI: 2.0,
      mist: [0.085, 0.066, 0.042],
      deep: [0.16, 0.1, 0.05],
      mote: [1.3, 1.0, 0.6],
    },
    seed: 31,
    exits: ['n'],
    next: { n: 'hojas' },
    shop: true,
    at: [3, 0],
    nivel: 14,
    corners: false,
    hint: 'Trata con el usurero y cruza la reja.',
    windows: [{ s: 'w', u: 3.4, y: 1.8, w: 1.8, h: 2.8, c: SOL, d: 5.4, i: 3.6 }],
    floor: (k) => patio(k, 3.6),
    build(k) {
      const E = arena(k);
      E.guardian(-6.5, -9.2, 0);
      E.cabeza(-6.6, 4.4, 0.9, 5.4);
      E.columna(-7.6, -5.2, 0.75, 5, true);
      E.obelisco(7.6, 6.2, 4.2);
      E.fuego(-6.6, -8.9);
      E.canopos(6.4, 1.6, 0.9);
      E.duna(-8.4, 7.6, 3.6, 0.95);
      E.duna(8.6, 9, 2.8, 0.5);
      E.duna(-3, 9.4, 2.2, 0.35);
      E.friso('n', -9, -5.4);
      E.friso('w', -8.6, 0.6);
      E.escarabajo('n', 0, 5, 1.5);
      k.candles(3.2, 4.4, 8);
      k.sky(0, 0, 3.4, 13);
      k.stain(1, 2, 3, 4);
      k.stain(3, -5, -2, 4.4);
    },
  },

  hojas: {
    act: 2,
    theme: 'tumba',
    name: 'El Paso de las Hojas',
    lema: 'Aquí no se pelea: se camina',
    tag: 'Llega al otro lado sin que te toquen',
    hx: 6.4,
    hz: 20,
    muro: 'pilono',
    seed: 32,
    exits: ['n'],
    next: { n: 'hipostila' },
    at: [3, 1],
    nivel: 14,
    prueba: 'hojas',
    corners: false,
    butt: 5.4,
    floor(k) {
      avenida(k, 1.6);
    },
    build(k) {
      const E = arena(k);

      for (const z of [15.4, 5.6, -5.4, -15.2]) {
        E.fuego(-5.9, z, 6);
      }

      E.friso('w', 7, 14);
      E.friso('w', -4, 4);
      E.friso('w', -14, -7);
      E.escarabajo('n', 0, 5, 1.4);
      E.guardian(-6, -19.2, 0, 1.45);
      E.guardian(6, -19.2, 0, 1.45);
      E.duna(5.6, 18.4, 2, 0.45);
      E.duna(5.8, -10, 1.8, 0.4);
      k.bones(4.8, 10.6, 9, 0.8);
      k.bones(-4.4, 0.6, 9, 0.8);
      k.skull(3.9, 0, 3.4);
      k.sky(0, 17, 2.6, 11);
      k.sky(0, -17.4, 3.2, 12);

      for (let i = 0; i < 6; i++) {
        k.stain(8 + (i % 3), -2 + ((i * 5) % 5), 14 - i * 5.4, 2.8);
      }
    },
  },

  hipostila: {
    ritmo: 1.05,
    act: 2,
    theme: 'arena',
    name: 'Sala de las Cien Columnas',
    lema: 'Los que cavaron la tumba siguen dentro',
    hx: 15,
    hz: 14,
    muro: 'columnata',
    look: {
      hemi: 0x98a0b0,
      hemiI: 2.3,
      moon: 0xfff0d0,
      moonI: 2.1,
      mist: [0.06, 0.066, 0.075],
      deep: [0.09, 0.12, 0.17],
      mote: [1.2, 1.1, 0.8],
      stone: [1.95, 1.75, 1.45],
    },
    seed: 33,
    exits: ['n'],
    next: { n: 'nido' },
    at: [3, 2],
    nivel: 14,
    h: 7,
    waves: [
      [
        ['neit', 2],
        ['bastet', 1],
      ],
      [
        ['ra', 1],
        ['neit', 1],
        ['bastet', 2],
      ],
      [
        ['ra', 2],
        ['bastet', 2],
      ],
      [
        ['osiris', 1],
        ['ra', 1],
        ['neit', 2],
        ['bastet', 1],
      ],
    ],
    windows: [
      { s: 'n', u: -9, y: 2.6, w: 1.6, h: 3, c: SOL, d: 6.4, sl: 0.3, i: 3.4 },
      { s: 'n', u: 9, y: 2.6, w: 1.6, h: 3, c: SOL, d: 6.4, sl: 0.3, i: 3.4 },
    ],
    floor: (k) => patio(k, 4.4),
    build(k) {
      const E = arena(k);

      for (const x of [-9.4, 9.4]) {
        for (const z of [-7.6, 0, 7.6]) {
          E.columna(x, z, 0.95, 6, x > 0 && z > 0);
        }
      }

      E.columna(-4.9, -9.6, 0.8, 6);
      E.columna(4.9, -9.6, 0.8, 6);
      E.coloso(-13.2, 11.4, Math.PI / 2, 2.1);
      E.friso('n', -14, -11);
      E.friso('w', -12, -4);
      E.escarabajo('n', 0, 5.4, 1.7);
      E.duna(12.6, 11.6, 3.4, 0.8);
      E.canopos(12.4, -11.6);
      k.coffin(-12.6, -9.4, 0.1, true);
      k.sky(0, 0, 4, 16);
      k.stain(0, 3, 5, 5);
      k.stain(9, -3, 2, 3);
    },
  },

  soplos: {
    act: 2,
    theme: 'tumba',
    name: 'El Corredor de los Soplos',
    lema: 'Jepri empuja el sol cada mañana. A veces lo suelta',
    tag: 'Dardos, fuego y piedra. Sigue adelante',
    hx: 6.8,
    hz: 21,
    muro: 'pilono',
    look: {
      hemi: 0x5c7086,
      hemiI: 1.95,
      moon: 0xa8d0ff,
      moonI: 1.4,
      mist: [0.03, 0.042, 0.055],
      deep: [0.03, 0.05, 0.08],
      mote: [0.6, 0.9, 1.2],
      stone: [1.25, 1.2, 1.15],
      rune: [0.1, 0.35, 0.6],
    },
    seed: 34,
    exits: ['n'],
    next: { n: 'estanque' },
    at: [3, 4],
    nivel: 15,
    prueba: 'soplos',
    corners: false,
    butt: 6,
    floor(k) {
      avenida(k, 1.6);
    },
    build(k) {
      const E = arena(k);

      for (const z of [17, 8.4, -2.6, -19.2]) {
        E.fuego(-6.2, z, 5.6);
      }

      E.friso('w', 10, 15.6);
      E.escarabajo('n', 0, 5, 1.9);
      E.duna(5.6, 19.4, 2.2, 0.5);
      E.chacal(-5.6, -16.4, Math.PI / 2, 0.75);
      k.bones(5, 6.8, 9, 0.8);
      k.bones(-4.8, -9, 10, 0.9);
      k.sky(0, 18, 2.6, 11);
      k.sky(0, -18, 3.4, 12);

      for (let i = 0; i < 6; i++) {
        k.stain(8 + (i % 4), -3 + ((i * 7) % 6), 13 - i * 5.4, 3);
      }
    },
  },

  casavida: {
    ritmo: 0.75,
    act: 2,
    theme: 'tumba',
    name: 'La Casa de la Vida',
    lema: 'Donde aprendieron a que nada termine de morirse',
    hx: 13,
    hz: 12,
    seed: 35,
    exits: ['n'],
    next: { n: 'estanque' },
    at: [2, 4],
    nivel: 15,
    waves: [
      [
        ['thot', 2],
        ['bastet', 2],
      ],
      [
        ['thot', 1],
        ['osiris', 2],
      ],
      [
        ['thot', 2],
        ['ra', 1],
        ['bastet', 2],
      ],
      [
        ['anubis', 1],
        ['thot', 2],
      ],
    ],
    floor: (k) => patio(k, 3.8),
    build(k) {
      const E = arena(k);

      for (const [x, z, a, o] of [
        [-11, -6, 0, true],
        [-11, 0, 0, false],
        [-11, 6, 0, true],
        [11, -5, 0, true],
        [11, 3, 0, false],
      ]) {
        k.coffin(x, z, a, o);
      }

      E.columna(-6.4, -8.6, 0.8, 5.6);
      E.columna(6.4, -8.6, 0.8, 5.6);
      E.columna(7.6, 8, 0.8, 5, true);
      E.canopos(-8, -10.8);
      E.canopos(8.6, -10.8);
      E.chacal(-9.6, 10, Math.PI / 2, 0.9);
      E.friso('n', -12, -8.4);
      E.friso('n', 8.4, 12);
      E.friso('w', -4, 9);
      E.escarabajo('n', 0, 5, 1.5);
      E.duna(11.4, 10.6, 2.8, 0.6);
      k.candles(-4.6, 7.4, 11, { r: 0.6 });
      k.candles(4.8, -4.6, 9);
      k.stain(9, 2, 3, 3.4);
      k.stain(10, -5, -3, 3);
    },
  },

  barca: {
    act: 2,
    theme: 'arena',
    name: 'La Barca de los Millones de Años',
    lema: 'Aquí esperaba el sol a que alguien remara',
    hx: 10.5,
    hz: 10,
    muro: 'columnata',
    look: {
      hemi: 0x707898,
      hemiI: 2.2,
      moon: 0xff9a78,
      moonI: 1.8,
      mist: [0.06, 0.045, 0.06],
      deep: [0.16, 0.075, 0.09],
      mote: [1.2, 0.7, 0.7],
      stone: [1.75, 1.35, 1.2],
    },
    seed: 36,
    exits: ['n'],
    next: { n: 'necropolis' },
    shop: true,
    at: [3, 6],
    nivel: 16,
    corners: false,
    hint: 'Trata con el usurero y cruza la reja.',
    windows: [{ s: 'w', u: -3, y: 1.8, w: 1.8, h: 2.8, c: SOL, d: 5.4, i: 3.6 }],
    floor: (k) => patio(k, 3.4),
    build(k) {
      const E = arena(k);
      const { bag, xf, horn, block } = k;
      // la barca encallada
      const m = xf(-5.6, 0.1, 4.6, 0.7);
      const M = (x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r));

      for (const e of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          bag.add(
            'wood',
            horn(
              [
                [-4.2, 1.5 - i * 0.1, 0],
                [-2.6, 0.62 - i * 0.16, e * (0.62 - i * 0.12)],
                [0, 0.42 - i * 0.13, e * (0.95 - i * 0.16)],
                [2.6, 0.62 - i * 0.16, e * (0.62 - i * 0.12)],
                [4.2, 1.7 - i * 0.1, 0],
              ],
              0.12,
              0.12,
              6,
              18,
            ),
            m.clone(),
            { tint: [1.5, 1.15, 0.75], smooth: true },
          );
        }

        bag.add(
          'iron',
          horn(
            [
              [e * 4.1, 1.5, 0],
              [e * 4.5, 2.2, 0],
              [e * 4.1, 2.8, 0],
              [e * 3.6, 2.7, 0],
            ],
            0.13,
            0.05,
            7,
            12,
          ),
          m.clone(),
          {
            tint: ORO,
            smooth: true,
            grime: false,
          },
        );
      }

      bag.add('wood', block(1.7, 1.1, 1.1, { b: 0.04, amp: 0.02 }), M(0, 1, 0), {
        tint: [1.4, 1.05, 0.7],
      });
      bag.add('iron', block(1.95, 0.12, 1.35, { b: 0.03, amp: 0 }), M(0, 1.6, 0), {
        tint: ORO,
        grime: false,
      });

      for (const t of [-2.4, 0, 2.4]) {
        k.col(-5.6 + Math.cos(0.7) * t, 4.6 - Math.sin(0.7) * t, 1.15, { h: 1 });
      }

      E.chacal(-6.4, -8.6, 0, 0.95);
      E.friso('n', -10, -6);
      E.friso('w', 0.6, 9);
      E.escarabajo('n', 0, 5, 1.6);
      E.duna(-8.4, 7.8, 4, 0.7);
      E.duna(8, 8.6, 2.6, 0.5);
      E.fuego(-9.6, -9.1);
      k.candles(3.4, 4, 9, { r: 0.5 });
      k.sky(0, 0, 3.4, 13);
    },
  },

  nido: {
    act: 2,
    theme: 'arena',
    name: 'El Nido del Sol',
    lema: 'Cada mañana alguien lo empuja hasta arriba. Hoy lo empuja contra ti',
    tag: 'Devuélvele el sol',
    hx: 16,
    hz: 16,
    muro: 'risco',
    look: {
      hemi: 0xb08a50,
      hemiI: 2.4,
      moon: 0xffc060,
      moonI: 2.1,
      mist: [0.095, 0.066, 0.03],
      deep: [0.2, 0.12, 0.04],
      mote: [1.4, 0.95, 0.4],
      stone: [1.95, 1.4, 0.8],
    },
    seed: 41,
    exits: ['n', 'w'],
    next: { n: 'soplos', w: 'casavida' },
    at: [3, 3],
    nivel: 15,
    boss: true,
    dios: 'jepri',
    h: 7,
    windows: [
      { s: 'n', u: -10.5, y: 2.6, w: 1.8, h: 3.4, c: SOL, d: 7, sl: 0.3, i: 3.4 },
      { s: 'n', u: 10.5, y: 2.6, w: 1.8, h: 3.4, c: SOL, d: 7, sl: 0.3, i: 3.4 },
      { s: 'w', u: 9, y: 2.6, w: 1.8, h: 3.4, c: SOL, d: 7, sl: 0.3, i: 3.2 },
    ],
    floor: (k) => patio(k, 6.4),
    build(k) {
      const E = arena(k);
      E.guardian(-6.4, -15.2, 0, 1.9);
      E.guardian(6.4, -15.2, 0, 1.9);
      E.escarabajo('n', 0, 5.4, 2.4);
      E.escarabajo('w', -8, 4.6, 1.8);
      E.friso('n', -14, -12);
      E.friso('w', -4, 5);
      E.fuego(-14.8, -14.6, 8);
      E.fuego(14.8, -14.6, 8);
      E.fuego(-14.8, 14.6, 8);

      for (const [x, z, r] of [
        [14.6, 12.8, 4],
        [-14, 7.6, 3],
        [15, 1.4, 2.8],
        [9.6, 15.2, 3],
      ]) {
        E.duna(x, z, r, r * 0.24);
      }

      k.sky(0, 0, 4.8, 19);
      k.stain(0, 0, 0, 7);
      k.stain(2, 7, 6, 4);
    },
  },

  estanque: {
    act: 2,
    wet: true,
    theme: 'estanque',
    name: 'El Estanque de Sobek',
    lema: 'El río le debe dientes. Él cobra en pies',
    tag: 'El agua sube con su ira',
    hx: 16,
    hz: 16,
    muro: 'columnata',
    seed: 42,
    exits: ['n'],
    next: { n: 'barca' },
    at: [3, 5],
    nivel: 16,
    boss: true,
    dios: 'sobek',
    h: 7,
    windows: [
      { s: 'n', u: -9.6, y: 2.4, w: 1.8, h: 3.4, c: 0x60e0c8, d: 7, sl: 0.3, i: 2.8 },
      { s: 'n', u: 9.6, y: 2.4, w: 1.8, h: 3.4, c: 0x60e0c8, d: 7, sl: 0.3, i: 2.8 },
    ],
    floor: (k) => patio(k, 5.6),
    build(k) {
      const E = arena(k);

      for (const x of [-13.6, 13.6]) {
        for (const z of [-13.4, 13.4]) {
          E.columna(x, z, 0.95, 6.2, x > 0 && z > 0);
        }
      }

      E.coloso(-6.8, -15, 0, 2.4);
      E.coloso(6.8, -15, 0, 2.4);
      E.cobra(-15, -4.6, Math.PI / 2, 1.5);
      E.cobra(-15, 4.6, Math.PI / 2, 1.5);
      E.friso('n', -3.4, 3.4, 5.2);
      E.friso('w', -3, 3);
      E.fuego(-15, 9.4, 7);
      k.sky(0, 0, 4, 18);
      k.stain(8, 4, 3, 6);
      k.stain(9, -6, -4, 5);
      k.stain(8, 6, -8, 4);
    },
  },

  necropolis: {
    act: 2,
    theme: 'tumba',
    name: 'La Necrópolis',
    lema: 'Los muertos hacen fila. Alguien los vuelve a poner al principio',
    tag: 'Rompe los pilares verdes: levantan a los caídos',
    hx: 15,
    hz: 14,
    muro: 'pilono',
    look: {
      hemi: 0x586088,
      hemiI: 2.1,
      moon: 0x90a8f0,
      moonI: 1.6,
      mist: [0.03, 0.032, 0.055],
      deep: [0.03, 0.036, 0.085],
      mote: [0.6, 0.7, 1.2],
      stone: [1.15, 1.1, 1.2],
      rune: [0.2, 0.3, 0.75],
    },
    seed: 43,
    exits: ['n'],
    next: { n: 'garganta' },
    at: [3, 7],
    nivel: 16,
    tope: 5,
    waves: [
      [
        ['osiris', 2],
        ['bastet', 1],
      ],
      [
        ['osiris', 1],
        ['hijo', 1],
        ['neit', 2],
      ],
      [
        ['anubis', 1],
        ['osiris', 1],
        ['thot', 1],
      ],
      [
        ['hijo', 1],
        ['ra', 1],
        ['bastet', 2],
      ],
      [
        ['anubis', 1],
        ['osiris', 2],
        ['neit', 1],
      ],
    ],
    floor: (k) => patio(k, 4.4),
    build(k) {
      const E = arena(k);

      for (const [x, z, a, o] of [
        [-13, -9, 0, true],
        [-13, -3.4, 0, false],
        [-13, 3.4, 0, true],
        [-13, 9, 0, false],
        [13, -9, 0, false],
        [13, -3.4, 0, true],
        [13, 3.4, 0, false],
        [13, 9, 0, true],
      ]) {
        k.coffin(x, z, a, o);
      }

      E.chacal(-5.4, -12.8, 0, 1);
      E.chacal(5.4, -12.8, 0, 1);
      E.obelisco(-8.4, 6.6, 4.4);
      E.obelisco(8.4, 6.6, 4.4);
      E.canopos(-9.6, -12.8);
      E.canopos(9.6, -12.8);
      E.friso('n', -14, -12);
      E.friso('w', -7, 7);
      E.escarabajo('n', 0, 5.2, 1.7);
      E.duna(12.4, 12.4, 3, 0.6);
      k.candles(-4.6, 9, 12, { r: 0.6 });
      k.candles(5, -7.4, 10);
      k.sky(0, 0, 3.6, 15);
      k.bones(6, 11, 10, 1);
      k.stain(9, 2, 3, 4);
      k.stain(10, -6, -2, 3.4);
    },
  },

  garganta: {
    act: 2,
    theme: 'veneno',
    name: 'La Garganta de Serket',
    lema: 'Curaba picaduras. Un día dejaron de traerle heridos y salió a hacerlos',
    tag: 'Ocho gotas de veneno y no vuelves a respirar',
    hx: 16,
    hz: 16,
    muro: 'risco',
    seed: 44,
    exits: ['n'],
    next: { n: 'puertas' },
    at: [3, 8],
    nivel: 17,
    boss: true,
    dios: 'serket',
    h: 7,
    floor: (k) => patio(k, 6),
    build(k) {
      const E = arena(k);
      E.cobra(-8.3, -15, 0, 1.7);
      E.cobra(8.3, -15, 0, 1.7);
      E.guardian(-15.2, -7, Math.PI / 2, 1.7);
      E.guardian(-15.2, 7, Math.PI / 2, 1.7);
      E.columna(14, -13.6, 0.9, 6, true);
      E.columna(-13.8, 14, 0.9, 6);
      E.friso('n', -4, 4, 4.8);
      E.friso('w', -4, 4);
      E.cabeza(14.2, 13.2, 3.6, 6);
      E.duna(14.6, 6, 3, 0.6);

      for (const [x, z] of [
        [-14.6, -14.4],
        [14.4, -8],
        [-9, 14.8],
      ]) {
        k.brazier(x, z, true, 0xb060ff, 7);
      }

      k.sky(0, 0, 4.2, 18);
      k.bones(12, 2, 12, 1);
      k.bones(-12, -11, 12, 1);
      k.stain(9, 3, 4, 6);
      k.stain(10, -7, -3, 5);
    },
  },

  puertas: {
    act: 2,
    theme: 'tumba',
    name: 'Las Doce Puertas',
    lema: 'El sol las cruza en una noche. Tú, si puedes, en un respiro',
    tag: 'Muros de fuego, ojos de luz y suelo que se hunde',
    hx: 6.8,
    hz: 22,
    muro: 'pilono',
    look: {
      hemi: 0x7c4c44,
      hemiI: 2.0,
      moon: 0xff8a60,
      moonI: 1.5,
      mist: [0.07, 0.028, 0.022],
      deep: [0.13, 0.036, 0.024],
      mote: [1.3, 0.55, 0.35],
      stone: [1.75, 1.0, 0.75],
      rune: [0.75, 0.16, 0.05],
    },
    seed: 45,
    exits: ['n'],
    next: { n: 'patio' },
    at: [3, 9],
    nivel: 17,
    prueba: 'puertas',
    corners: false,
    butt: 6,
    floor(k) {
      avenida(k, 1.6);
    },
    build(k) {
      const E = arena(k);

      for (const z of [19, 7.6, -5.2, -20]) {
        E.fuego(-6.2, z, 5.6);
      }

      E.friso('w', 9, 17);
      E.friso('w', -16, -7);
      E.escarabajo('n', 0, 5, 1.8);
      E.guardian(-6.1, -21, 0, 1.4);
      E.guardian(6.1, -21, 0, 1.4);
      E.duna(5.6, 20, 2.2, 0.5);
      k.bones(5, 8, 9, 0.8);
      k.sky(0, 19, 2.6, 11);
      k.sky(0, -19, 3.4, 12);
    },
  },

  patio: {
    ritmo: 0.62,
    act: 2,
    theme: 'arena',
    name: 'El Patio de los Juramentos',
    lema: 'Juraron guardar la puerta hasta que volviera el sol. Nadie les dijo cuál',
    hx: 16,
    hz: 15,
    muro: 'pilono',
    look: {
      hemi: 0xb49c84,
      hemiI: 2.5,
      moon: 0xfff0c8,
      moonI: 2.4,
      mist: [0.09, 0.078, 0.06],
      deep: [0.17, 0.16, 0.15],
      mote: [1.3, 1.15, 0.8],
      stone: [2.05, 1.75, 1.35],
    },
    seed: 46,
    exits: ['n'],
    next: { n: 'oasis' },
    at: [3, 10],
    nivel: 17,
    tope: 6,
    h: 7,
    waves: [
      [
        ['anubis', 1],
        ['ra', 2],
        ['bastet', 1],
      ],
      [
        ['hijo', 2],
        ['thot', 2],
      ],
      [
        ['osiris', 2],
        ['neit', 2],
        ['ra', 1],
      ],
      [
        ['anubis', 1],
        ['hijo', 1],
        ['osiris', 1],
        ['ra', 1],
        ['thot', 1],
      ],
    ],
    windows: [
      { s: 'n', u: -10, y: 2.6, w: 1.6, h: 3, c: SOL, d: 6.4, sl: 0.3, i: 3.4 },
      { s: 'n', u: 10, y: 2.6, w: 1.6, h: 3, c: SOL, d: 6.4, sl: 0.3, i: 3.4 },
    ],
    floor: (k) => patio(k, 5),
    build(k) {
      const E = arena(k);
      E.coloso(-5.6, -13.8, 0, 2.5);
      E.coloso(5.6, -13.8, 0, 2.5);
      E.columna(-10.4, -6.4, 0.95, 6);
      E.columna(10.4, -6.4, 0.95, 6);
      E.columna(-10.4, 6.8, 0.95, 6);
      E.columna(10.4, 6.8, 0.95, 6, true);
      E.guardian(-15, 0, Math.PI / 2, 1.8);
      E.friso('w', -11, -4);
      E.friso('w', 4, 11);
      E.escarabajo('n', 0, 5.6, 2);
      E.fuego(-14.4, -13.4, 8);
      E.fuego(14.4, -13.4, 8);
      E.duna(14, 12.6, 3.6, 0.8);
      E.canopos(12.6, -13.2);
      k.sky(0, 0, 4.4, 17);
      k.stain(0, 4, 5, 5);
      k.stain(9, -4, 2, 3.4);
    },
  },

  oasis: {
    act: 2,
    theme: 'arena',
    name: 'El Último Oasis',
    lema: 'Después de aquí no hay agua, ni hora, ni usurero',
    hx: 10,
    hz: 10,
    muro: 'bosque',
    look: {
      hemi: 0x78a080,
      hemiI: 2.4,
      moon: 0xffe0a0,
      moonI: 1.9,
      mist: [0.05, 0.07, 0.045],
      deep: [0.08, 0.13, 0.085],
      mote: [1.0, 1.2, 0.6],
    },
    seed: 47,
    exits: ['n'],
    next: { n: 'septima' },
    shop: true,
    at: [3, 11],
    nivel: 18,
    corners: false,
    hint: 'Gasta lo que tengas: detrás no hay más tiendas.',
    windows: [{ s: 'w', u: 3, y: 1.8, w: 1.8, h: 2.8, c: SOL, d: 5.4, i: 3.4 }],
    floor: (k) => patio(k, 3.4),
    build(k) {
      const E = arena(k);
      E.cobra(-4, -9, 0, 1.2);
      E.cobra(4, -9, 0, 1.2);
      E.obelisco(-7.4, 5.6, 4);
      E.columna(7.6, 6.6, 0.75, 5, true);
      E.cabeza(-6.8, -3.6, 0.8, 4.6);
      E.canopos(6.6, 1, 0.9);
      E.duna(-8.4, 8, 3.4, 0.8);
      E.duna(8.4, 9, 2.6, 0.5);
      E.friso('n', -9, -5.6);
      E.escarabajo('n', 0, 5, 1.6);
      E.fuego(-8.8, -8.9);
      k.candles(3, 4, 10);
      k.sky(0, 0, 3.4, 13);
      k.stain(1, 2, 3, 4);
    },
  },

  septima: {
    act: 2,
    theme: 'noche',
    name: 'La Hora Séptima',
    lema: 'La que el sol cruza a oscuras. Algo vive de que no la termine',
    tag: 'No dejes que se apague la lámpara',
    hx: 17,
    hz: 17,
    seed: 48,
    exits: ['n'],
    next: { n: 'juicio' },
    at: [3, 12],
    nivel: 18,
    boss: true,
    dios: 'apofis',
    h: 7,
    floor(k) {
      patio(k, 7.4);
      k.ring(0, 0, 12.4, 0.8);
    },
    build(k) {
      const E = arena(k);
      E.friso('n', -15, -5, 3.4);
      E.friso('n', 5, 15, 3.4);
      E.friso('w', -14, 14, 3.4);
      E.escarabajo('n', 0, 5.6, 2);

      for (const [x, z] of [
        [-16, -16],
        [16, -16],
        [-16, 16],
      ]) {
        k.brazier(x, z, true, 0xff6040, 6);
      }

      k.sky(0, 0, 2.6, 15);
      k.stain(0, 0, 0, 8);
      k.stain(9, 8, -6, 5);
    },
  },

  juicio: {
    act: 2,
    theme: 'juicio',
    name: 'El Salón de las Dos Verdades',
    lema: 'Un plato espera tu corazón. En el otro no hay una pluma: hay un oído',
    hx: 13,
    hz: 13,
    cut: 9,
    open: true,
    seed: 37,
    exits: [],
    next: {},
    at: [3, 13],
    nivel: 19,
    boss: true,
    dios: 'vharos',
    gigante: true,
    floor(k) {
      k.bond(-13.6, -13.6, 13.6, 13.6, {
        row: [1.8, 2.4],
        len: [2.3, 3.6],
        diag: 0.08,
        tint: 1,
      });
      k.frame(1.2, 0.76);
      k.medallion(1.2, 1.2, 6.6, [
        [6.7, 38, 0.76],
        [5.6, 28, 1.14],
        [3.8, 20, 0.9],
        [2.1, 12, 1.2],
      ]);
      k.ring(1.2, 1.2, 6.65, 0.95);
      k.sun(1.2, 1.2, 3.7, 0.95);
      k.band(7.9, 1.2, 13.2, 1.2, 1, 0.8);
      k.band(1.2, 7.9, 1.2, 13.2, 1, 0.8);
    },
    build(k) {
      const E = arena(k);

      for (const [x, z] of BELLS) {
        E.campana(x, z);
      }

      E.fuego(12, 6.4, 8);
      E.fuego(6.4, 12, 8);
      E.fuego(12.1, -9.8, 8);
      E.fuego(-9.8, 12.1, 8);
      E.columna(12, -12.2, 0.9, 5.6, true);
      E.columna(-12.2, 12, 0.9, 5.6, true);

      for (const [t, w] of [
        [-7.4, 0],
        [0, 1],
        [7.4, 0],
      ]) {
        k.lamp(-6.4 + t * 0.707, 5.2, -6.4 - t * 0.707, w ? 0xffb868 : 0xb080ff, w ? 14 : 10, 17);
      }

      k.stain(0, 3, 3, 6);
      k.stain(2, 8, 4, 4);
    },
  },
};
