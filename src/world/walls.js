// De qué está hecho el borde de cada sala. La sillería es solo una opción: un bosque se cierra con troncos, un barranco con roca y un campamento con estacas.
import * as THREE from 'three';
import { block, horn, xf } from './room-geometry.js';
import { atDoor } from './openings.js';

/** cada borde recibe: { s, L, H, doors, at(s, u, y, v, ry, rx, rz), add, R, rnd, T, act } */
const ground = ({ s, L, at, add, R, doors }, tint, h = 0.9) => {
  for (let u = -L - 0.6; u < L + 0.6;) {
    const w = R(1.5, 2.6);
    const c = u + w / 2;

    if (!atDoor(doors, c, w / 2 - 0.2)) {
      add(
        'wall',
        block(w + 0.4, h * R(0.8, 1.25), 1.9, { b: 0.24, amp: 0.2 }),
        at(s, c, 0.1, R(0.5, 0.8), R(-0.08, 0.08), R(-0.06, 0.06)),
        { tint },
      );
    }

    u += w;
  }
};

/** recorre el muro a pasos sueltos, saltándose las puertas */
const along = ({ L, R, doors }, lo, hi, r, f) => {
  let i = 0;

  for (let u = -L - 0.3 + R(0, 0.5); u < L + 0.5; u += R(lo, hi)) {
    if (!atDoor(doors, u, r)) {
      f(u, i++);
    }
  }
};

export const WALLS = {
  /** troncos viejos en dos filas, con raíces que entran a la sala */
  bosque(o) {
    const { s, at, add, R, rnd } = o;
    const bark = [1.7, 1.45, 1.1];
    ground(o, [0.5, 0.56, 0.36]);

    for (const [row, lo, hi, v0, k] of [
      [0, 1.25, 2.1, 0.55, 1],
      [1, 1.1, 1.9, 1.9, 0.5],
    ]) {
      along(o, lo, hi, 0.8, (u) => {
        const r = R(0.34, 0.62);
        const h = R(5.6, 8.4);
        const b = R(-0.5, 0.5);
        const m = at(s, u, 0, v0 + R(-0.15, 0.25));
        const tint = bark.map((q) => q * k * R(0.8, 1.15));
        const o2 = { tint, smooth: true };
        add(
          'wood',
          horn(
            [
              [0, -0.3, 0],
              [b * 0.3, h * 0.33, R(-0.12, 0.12)],
              [b * 0.8, h * 0.66, R(-0.2, 0.2)],
              [b, h, R(-0.3, 0.3)],
            ],
            r,
            0.07,
            8,
            9,
          ),
          m,
          o2,
        );

        for (const e of [-1, 1]) {
          if (rnd() < 0.62) {
            const y = h * R(0.45, 0.75);
            add(
              'wood',
              horn(
                [
                  [b * 0.7, y, 0],
                  [b * 0.7 + e * 0.7, y + 0.8, 0.1],
                  [b * 0.7 + e * R(1.2, 1.9), y + R(0.9, 1.7), R(0, 0.5)],
                ],
                r * 0.42,
                0.04,
                6,
                6,
              ),
              m,
              o2,
            );
          }

          if (!row) {
            add(
              'wood',
              horn(
                [
                  [0, 0.75, 0],
                  [e * r * 1.4, 0.32, 0.35],
                  [e * R(0.7, 1.3), -0.05, R(0.6, 1.3)],
                ],
                r * 0.5,
                0.05,
                6,
                6,
              ),
              m,
              o2,
            );
          }
        }
      });
    }
  },

  /** piedras hincadas, unas con dintel, sobre un ribazo de tierra */
  cuerda(o) {
    const { s, L, at, add, R, doors } = o;
    ground(o, [0.6, 0.6, 0.42], 0.75);
    let last = null;

    along(o, 2.3, 3.1, 1.15, (u, i) => {
      const h = i % 3 === 2 ? R(2.4, 3) : R(3.9, 4.9);
      const w = R(1, 1.45);
      add(
        'wall',
        block(w, h, R(0.6, 0.85), { b: 0.17, amp: 0.13, taper: 0.16 }),
        at(s, u, h / 2 - 0.15, 0.62, R(-0.25, 0.25), R(-0.05, 0.05), R(-0.06, 0.06)),
        { tint: R(1, 1.35) },
      );

      if (last && i % 3 === 1 && u - last.u < 3.2 && !atDoor(doors, (u + last.u) / 2, 1)) {
        add(
          'wall',
          block(u - last.u + 1.5, 0.62, 1.1, { b: 0.15, amp: 0.1 }),
          at(s, (u + last.u) / 2, Math.min(h, last.h) + 0.12, 0.62, 0, 0, R(-0.05, 0.05)),
          { tint: 1.2 },
        );
      }

      last = { u, h };
    });

    // al fondo, más piedras en la niebla
    for (let u = -L; u < L; u += R(3, 5)) {
      const h = R(3, 6);
      add(
        'wall',
        block(R(0.9, 1.6), h, 0.8, { b: 0.16, amp: 0.12, taper: 0.2 }),
        at(s, u, h / 2 - 0.8, R(4.5, 8), R(-0.6, 0.6), 0, R(-0.12, 0.12)),
        { tint: 0.4 },
      );
    }
  },

  /** estacas afiladas y amarradas */
  empalizada(o) {
    const { s, L, at, add, R, doors } = o;
    ground(o, [0.62, 0.52, 0.38], 0.7);
    const wood = [1.2, 0.95, 0.68];

    for (let u = -L - 0.4; u < L + 0.4; u += R(0.4, 0.48)) {
      if (atDoor(doors, u, 0.5)) {
        continue;
      }

      const h = R(3.5, 4.5);
      const r = R(0.19, 0.25);
      const m = at(s, u, 0, 0.42 + R(-0.05, 0.05), R(0, 6), R(-0.03, 0.03), R(-0.035, 0.035));
      const tint = wood.map((q) => q * R(0.72, 1.12));
      add('wood', new THREE.CylinderGeometry(r * 0.94, r, h, 7).translate(0, h / 2 - 0.1, 0), m, {
        tint,
      });
      add('wood', new THREE.ConeGeometry(r * 0.94, 0.62, 7).translate(0, h + 0.2, 0), m, {
        tint: tint.map((q) => q * 1.35),
      });
    }

    for (const y of [1.1, 2.75]) {
      for (let u = -L; u < L;) {
        const w = Math.min(R(2.6, 3.8), L - u);

        if (w > 0.8 && !atDoor(doors, u + w / 2, w / 2)) {
          add(
            'wood',
            new THREE.CylinderGeometry(0.13, 0.15, w + 0.3, 6).rotateZ(Math.PI / 2),
            at(s, u + w / 2, y + R(-0.08, 0.08), 0.12, 0, 0, R(-0.02, 0.02)),
            { tint: wood },
          );
        }

        u += w;
      }
    }
  },

  /** pared de roca viva, a capas que se echan atrás y con el canto roto */
  risco(o) {
    const { s, L, H, at, add, R, doors } = o;
    const seed = R(0, 9);

    for (let k = 0, y = -0.3; k < 6; k++) {
      const h = R(1.25, 1.7);

      for (let u = -L - 0.8; u < L + 0.8;) {
        const w = R(1.7, 3.3);
        const c = u + w / 2;
        const top = H * (0.95 + 0.4 * Math.sin(c * 0.42 + seed) + 0.2 * Math.sin(c * 1.13 + seed));

        if (y < top && !(y < 3.6 && atDoor(doors, c, w / 2 - 0.1))) {
          add(
            'wall',
            block(w + 0.45, h + 0.4, R(1.7, 2.5), { b: 0.32, amp: 0.34, step: 0.7 }),
            at(
              s,
              c,
              y + h / 2,
              0.95 + k * 0.24 + R(-0.3, 0.35),
              R(-0.16, 0.16),
              R(-0.1, 0.1),
              R(-0.09, 0.09),
            ),
            { tint: R(0.8, 1.14) * (1 - k * 0.04) },
          );
        }

        u += w;
      }

      y += h;
    }
  },

  /** columnas de capitel abierto con arquitrabe: detrás solo hay cielo */
  columnata(o) {
    const { s, L, at, add, R, rnd, doors } = o;
    const P = (r, y) => new THREE.Vector2(r, y);
    const shaft = new THREE.LatheGeometry(
      [
        P(0.86, 0),
        P(0.86, 0.32),
        P(0.62, 0.36),
        P(0.68, 0.9),
        P(0.6, 3.5),
        P(0.56, 3.9),
        P(0.63, 3.95),
        P(0.63, 4.1),
        P(0.56, 4.15),
        P(0.62, 4.5),
        P(0.98, 5.05),
        P(0.94, 5.12),
        P(0, 5.12),
      ],
      16,
    );

    along(o, 2.7, 2.7, 0.95, (u) => {
      const broken = rnd() < 0.14;
      const m = at(s, u, 0, 0.7);

      if (broken) {
        add('wall', new THREE.CylinderGeometry(0.6, 0.68, 2.2, 14).translate(0, 1.1, 0), m, {
          tint: 1.05,
          smooth: true,
        });
      } else {
        add('wall', shaft.clone(), m, { tint: R(0.95, 1.12), smooth: true });
        add('wall', block(1.35, 0.42, 1.35, { b: 0.04, amp: 0.01 }), at(s, u, 5.32, 0.7), {
          tint: 1.1,
        });
        add(
          'iron',
          new THREE.TorusGeometry(0.65, 0.05, 6, 20).rotateX(Math.PI / 2),
          at(s, u, 4.02, 0.7),
          {
            tint: [2.2, 1.5, 0.6],
          },
        );
      }
    });

    // zócalo bajo entre columnas y dintel corrido, con tramos caídos
    for (let u = -L - 0.5; u < L + 0.5;) {
      const w = R(2, 2.9);
      const c = u + w / 2;

      if (!atDoor(doors, c, w / 2)) {
        add('wall', block(w - 0.03, 1.15, 0.6, { b: 0.05, amp: 0.02 }), at(s, c, 0.5, 0.75), {
          tint: R(0.9, 1.05),
        });
      }

      if (rnd() > 0.12) {
        add('wall', block(w - 0.03, 0.95, 1.3, { b: 0.06, amp: 0.02 }), at(s, c, 5.98, 0.7), {
          tint: R(0.95, 1.12),
        });
      }

      u += w;
    }
  },

  /** muro de templo: liso, inclinado y con cornisa volada */
  pilono(o) {
    const { s, L, at, add, R, doors } = o;
    const H = o.H + 1.6;

    for (let y = -0.1; y < H;) {
      const h = R(1.15, 1.35);

      for (let u = -L - 0.5 - R(0, 1); u < L + 0.5;) {
        const w = R(2.2, 3.4);
        const c = u + w / 2;

        if (!(y < 3.3 && atDoor(doors, c, w / 2 - 0.1))) {
          add(
            'wall',
            block(w - 0.018, h - 0.018, 1.3, { b: 0.025, amp: 0.008 }),
            at(s, c, y + h / 2, 0.6 + y * 0.085, 0, -0.085),
            { tint: R(0.9, 1.06) },
          );
        }

        u += w;
      }

      y += h;
    }

    const v = 0.5 + H * 0.085;
    add(
      'wall',
      new THREE.CylinderGeometry(0.2, 0.2, L * 2 + 1.6, 10).rotateZ(Math.PI / 2),
      at(s, 0, H + 0.1, v - 0.5),
      { tint: 1.15, smooth: true },
    );

    for (let u = -L - 0.6; u < L + 0.6; u += 1.02) {
      add(
        'wall',
        block(1, 0.95, 0.7, { b: 0.05, amp: 0.01 }),
        at(s, u + 0.5, H + 0.7, v - 0.15, 0, 0.34),
        { tint: Math.round(u) % 2 ? 1.2 : 0.95 },
      );
    }
  },

  /** planchas remachadas entre costillas de hierro, con brasa en las juntas */
  hierro(o) {
    const { s, L, H, at, add, R, rnd, doors, T } = o;
    const P = 2.05;

    for (let u = -L - 0.4; u < L + 0.4; u += P) {
      const c = u + P / 2;

      for (let y = 0, k = 0; y < H; k++) {
        const h = k % 2 ? 1.35 : 1.75;

        if (!(y < 3.4 && atDoor(doors, c, P / 2 - 0.05))) {
          add(
            'iron',
            block(P - 0.1, h - 0.08, 0.32, { b: 0.05, amp: 0.012 }),
            at(s, c, y + h / 2, 0.36 + R(-0.03, 0.05), 0, R(-0.012, 0.012)),
            { tint: R(0.85, 1.25) },
          );

          for (const [a, b] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ]) {
            add(
              'iron',
              new THREE.SphereGeometry(0.065, 7, 5),
              at(s, c + a * (P / 2 - 0.22), y + h / 2 + b * (h / 2 - 0.2), 0.18),
              { tint: 1.7, smooth: true },
            );
          }
        }

        y += h;
      }

      if (!atDoor(doors, u, 0.25)) {
        add('iron', block(0.34, H + 0.3, 0.62, { b: 0.04, amp: 0.015 }), at(s, u, H / 2, 0.22), {
          tint: 1.05,
        });

        if (rnd() < 0.5) {
          add(
            'glow',
            new THREE.BoxGeometry(0.05, R(1, 2.2), 0.05),
            at(s, u + 0.24, R(1.4, 3), 0.2),
            {
              tint: T.rune.map((q) => q * 2.4),
              grime: false,
            },
          );
        }
      }
    }
  },

  /** entramado: postes, travesaños en cruz y tablones */
  madera(o) {
    const { s, L, H, at, add, R, rnd, doors } = o;
    const W = [1.25, 0.95, 0.65];

    for (let u = -L - 0.3; u < L + 0.3;) {
      const w = R(0.36, 0.56);

      if (!atDoor(doors, u + w / 2, w / 2)) {
        add(
          'wood',
          block(w - 0.03, H - 0.4 + R(-0.12, 0.12), 0.16, { b: 0.02, amp: 0.012 }),
          at(s, u + w / 2, H / 2 - 0.1, 0.42 + R(-0.03, 0.03)),
          { tint: W.map((q) => q * R(0.55, 0.85)) },
        );
      } else {
        add(
          'wood',
          block(w - 0.03, H - 3.9, 0.16, { b: 0.02, amp: 0.012 }),
          at(s, u + w / 2, 3.6 + (H - 3.9) / 2, 0.42),
          { tint: W.map((q) => q * 0.7) },
        );
      }

      u += w;
    }

    const G = 2.6;

    for (let u = -L; u < L + 0.1; u += G) {
      if (!atDoor(doors, u, 0.3)) {
        add('wood', block(0.4, H + 0.2, 0.44, { b: 0.05, amp: 0.02 }), at(s, u, H / 2, 0.14), {
          tint: W,
        });
      }

      if (!atDoor(doors, u + G / 2, G / 2) && rnd() < 0.7) {
        const e = rnd() < 0.5 ? 1 : -1;
        add(
          'wood',
          block(0.26, 2.9, 0.2, { b: 0.03, amp: 0.015 }),
          at(s, u + G / 2, 3.4, 0.22, 0, 0, e * 0.86),
          { tint: W.map((q) => q * 0.9) },
        );
      }
    }

    for (const y of [1.95, H - 0.3]) {
      for (let u = -L - 0.3; u < L; u += G) {
        if (y > 3.6 || !atDoor(doors, u + G / 2, G / 2)) {
          add('wood', block(G, 0.34, 0.38, { b: 0.04, amp: 0.015 }), at(s, u + G / 2, y, 0.16), {
            tint: W.map((q) => q * 1.05),
          });
        }
      }
    }
  },

  /** nichos de huesos: hileras de cabezas de fémur y una cinta de calaveras */
  huesos(o) {
    const { s, L, H, at, add, R, doors, skull } = o;
    const bone = [2.3, 2.05, 1.6];

    for (const [y, h, v] of [
      [0.35, 0.9, 0.35],
      [2.02, 0.26, 0.3],
      [3.55, 0.3, 0.3],
      [H - 0.3, 0.7, 0.3],
    ]) {
      for (let u = -L - 0.4; u < L + 0.4;) {
        const w = R(1.4, 2.4);

        if (!(y < 3.4 && atDoor(doors, u + w / 2, w / 2 - 0.1))) {
          add('wall', block(w - 0.03, h, 0.95, { b: 0.07, amp: 0.03 }), at(s, u + w / 2, y, v), {
            tint: R(0.85, 1.1),
          });
        }

        u += w;
      }
    }

    add(
      'wall',
      new THREE.BoxGeometry(L * 2 + 1, H - 3.4, 0.3),
      at(s, 0, 3.4 + (H - 3.4) / 2, 1.1),
      {
        tint: 0.35,
      },
    );

    for (const [y0, rows] of [
      [0.95, 4],
      [2.3, 2],
      [3.85, Math.max(1, Math.floor((H - 4.6) / 0.24))],
    ]) {
      for (let k = 0; k < rows; k++) {
        for (let u = -L; u < L; u += 0.27) {
          if (!(y0 < 3.4 && atDoor(doors, u, 0.35))) {
            add(
              'wall',
              new THREE.IcosahedronGeometry(R(0.12, 0.155), 1).scale(1, 0.92, 1.5),
              at(s, u + (k % 2) * 0.135, y0 + k * 0.24, 0.42 + R(-0.05, 0.05)),
              { tint: bone.map((q) => q * R(0.7, 1.05)), smooth: true },
            );
          }
        }
      }
    }

    for (let u = -L + 0.4; u < L; u += 0.78) {
      if (!atDoor(doors, u, 0.6)) {
        skull(s, u, 2.98);
      }
    }
  },
};

/** bordes que no son muro: ahí no se cuelgan tapices ni antorchas */
export const WILD = new Set(['bosque', 'cuerda', 'empalizada', 'risco', 'columnata']);

void xf;
