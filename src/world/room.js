// HALLGRIM — gran salón-cripta nórdico brutalista (40x40). Todo procedural.
// Piezas: room-geo (geometría) · room-tex (texturas) · room-mat (materiales y sombra) · room-life (vida) · post (posproceso).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, rnd, R, clamp, sm, block, hull, horn, xf, Bag, setSeed } from './room-geometry.js';
import { LU, bakeLight } from './baked-light.js';
import { CAUSTIC, MIRROR, WU, setPools } from './water-light.js';
import {
  NOISE,
  makeTextures,
  canvas,
  clothAtlas,
  decalAtlas,
  runeAtlas,
  sealTex,
} from './room-textures.js';
import { DETAIL } from './surfaces.js';
import { makeShared, weather, bakeFloor, RIPPLE_WATER, ND } from './room-material.js';
import { createLife } from './room-life.js';
import { EL } from '../combat/elements.js';

export { createPost } from '../effects/post-processing.js';

export const bounds = 19.3;

const INLAY = [0.012, 0.075, 0.125];
const EMBER = [2.2, 0.25, 0.02];
const VOID = 0.025;

export function createRoom(scene, renderer, detail = 'media') {
  const T0 = performance.now();
  const tex = makeTextures(renderer, detail);
  const T1 = performance.now();
  tex.runes = runeAtlas();
  const S = makeShared(tex);
  scene.userData.noise = S.tN.value;
  const time = S.uT;
  const hero = S.uHero;
  const pix = { value: 360 };
  const T2 = performance.now();
  setSeed(1234);
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...o });

  const METAL = (m) => {
    m.defines.METAL = '';
    return m;
  };

  const mats = {
    wall: weather(std({ ...tex.stone, color: 0xe6e2dc }), S),
    floor: weather(std({ ...tex.slab, color: 0xf2ece4, envMapIntensity: 0.8 }), S, { floor: 1 }),
    iron: weather(
      METAL(
        std({
          ...tex.iron,
          metalness: 1,
          color: 0xffffff,
          envMapIntensity: 1.6,
        }),
      ),
      S,
    ),
    wood: weather(std({ ...tex.wood, color: 0xffffff }), S),
    glow: weather(std({ color: 0x000000, roughness: 0.6 }), S, { glow: 1 }),
    col: weather(std({ ...tex.stone, color: 0xe6e2dc }), S, { fade: 1 }),
    colIron: weather(METAL(std({ ...tex.iron, metalness: 1, envMapIntensity: 1.6 })), S, {
      fade: 1,
    }),
    colGlow: weather(std({ color: 0x000000, roughness: 0.6 }), S, {
      fade: 1,
      glow: 1,
    }),
    hoja: weather(std({ color: 0xffffff, side: 2, roughness: 0.85 }), S, { leaf: 1 }),
    swing: weather(METAL(std({ ...tex.iron, metalness: 1, envMapIntensity: 1.6 })), S, {
      swing: 1,
    }),
  };
  scene.background = new THREE.Color(0x020204);
  scene.fog = new THREE.Fog(0x05060a, 36, 66);

  // entorno pequeño para dar cuerpo a metales y charcos
  {
    const es = new THREE.Scene();
    es.background = new THREE.Color(0x07090e);

    const panel = (c, i, w, h, x, y, z) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(c).multiplyScalar(i),
          side: 2,
        }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      es.add(m);
    };

    panel(0x8fb0e8, 3, 4, 4, -2, 8, 1);
    panel(0xff7a2a, 4, 1.5, 2, 7, 1, -5);
    panel(0xff7a2a, 4, 1.5, 2, -6, 1, 6);
    panel(0x506080, 1, 12, 2, 0, 2.5, -9);
    panel(0x303848, 1, 12, 3, 9, 3, 3);
    panel(0x5a7ab8, 1.2, 9, 4, -6, 4.5, -6);
    panel(0xc8d8ff, 3, 1, 3, -7, 5, -5);
    panel(0x17130f, 1, 14, 14, 0, -6, 0);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(es, 0.04).texture;
    pm.dispose();
    scene.environmentIntensity = 0.6;
  }

  let flameMat;
  let stageFloor = null;
  let homeFloor = null;
  /** lo último que se horneó, para rehacerlo si cambia el detalle */
  let lastFloor = null;
  const floorSize = () => DETAIL[tex.surfaces.detail].floor;
  let clothMat;
  let decalMap;
  const bag = Bag();
  const colliders = [];
  const col = (x, z, r) => colliders.push({ x, z, r });
  const WATER = { x: 13.2, z: -12.8, rx: 7.2, rz: 6.6 };

  /** la arena vuelve a mandar: su balsa, sus reflejos y su niebla */
  function wetArena() {
    setPools([{ x: WATER.x, z: WATER.z, w: WATER.rx * 1.6, h: WATER.rz * 1.6 }]);
    scene.userData.mirror = true;
    scene.userData.fog = { k: 1 };
  }

  wetArena();
  const wet = (x, z) =>
    sm(1.15, 0.75, Math.hypot((x - WATER.x) / WATER.rx, (z - WATER.z) / WATER.rz));

  // ── suelo: losas irregulares (cortes recursivos inclinados) ──
  {
    const clip = (poly, nx, nz, c) => {
      const out = [];

      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const da = nx * a[0] + nz * a[1] - c;
        const db = nx * b[0] + nz * b[1] - c;

        if (da <= 0) {
          out.push(a);
        }

        if (da * db < 0) {
          const t = da / (da - db);
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }

      return out;
    };

    const slabs = [];

    const split = (poly, depth) => {
      let x0 = 99;
      let x1 = -99;
      let z0 = 99;
      let z1 = -99;
      let area = 0;
      poly.forEach((p, i) => {
        const n = poly[(i + 1) % poly.length];
        area += (p[0] * n[1] - n[0] * p[1]) / 2;
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        z0 = Math.min(z0, p[1]);
        z1 = Math.max(z1, p[1]);
      });
      area = Math.abs(area);

      if (depth > 4 && (area < 4.2 || (area < 8 && rnd() < 0.45))) {
        slabs.push(poly);
        return;
      }

      const a = (x1 - x0 > z1 - z0 ? 0 : Math.PI / 2) + R(-0.27, 0.27);
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      const k = R(0.38, 0.62);
      const c = nx * (x0 + (x1 - x0) * k) + nz * (z0 + (z1 - z0) * k);

      for (const s of [1, -1]) {
        const part = clip(poly, nx * s, nz * s, c * s);

        if (part.length > 2) {
          split(part, depth + 1);
        }
      }
    };

    for (const [ax, az] of [
      [-20, -20],
      [0, -20],
      [-20, 0],
      [0, 0],
    ]) {
      split(
        [
          [ax, az],
          [ax + 20, az],
          [ax + 20, az + 20],
          [ax, az + 20],
        ],
        2,
      );
    }

    // una de cada nueve losas está partida en trozos; algunas faltan y dejan ver la tierra
    for (let i = slabs.length; i--;) {
      if (rnd() < 0.12) {
        const p = slabs.splice(i, 1)[0];
        const n = 1 + ((rnd() * 3) | 0);
        let parts = [p];

        for (let k = 0; k < n; k++) {
          let cx = 0;
          let cz = 0;
          p.forEach((q) => {
            cx += q[0] / p.length;
            cz += q[1] / p.length;
          });
          const a = R(0, 3.14);
          const nx = Math.cos(a);
          const nz = Math.sin(a);
          const c = nx * (cx + R(-0.4, 0.4)) + nz * (cz + R(-0.4, 0.4));
          parts = parts
            .flatMap((q) => [clip(q, nx, nz, c), clip(q, -nx, -nz, -c)])
            .filter((q) => q.length > 2);
        }

        parts.forEach((q) => {
          q.broken = 1;
          slabs.push(q);
        });
      }
    }

    for (const poly of slabs) {
      if (poly.length < 3) {
        continue;
      }

      let cx = 0;
      let cz = 0;
      poly.forEach((p) => {
        cx += p[0] / poly.length;
        cz += p[1] / poly.length;
      });
      const far = Math.hypot(cx, cz) > 7;

      if (poly.broken && far && rnd() < 0.16) {
        continue;
      }

      const sunk = far && rnd() < 0.13 ? R(0.03, 0.06) : 0;
      const tl = poly.broken && far ? 2.6 : 1;
      const ring = [];

      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(L / 0.95));

        for (let k = 0; k < n; k++) {
          const t = k / n;
          const x = a[0] + (b[0] - a[0]) * t;
          const z = a[1] + (b[1] - a[1]) * t;
          const dx = cx - x;
          const dz = cz - z;
          const d = Math.hypot(dx, dz) || 1;
          const in_ = R(0.012, 0.028) + (rnd() < 0.1 ? R(0.05, 0.18) : 0);
          ring.push([x + (dx / d) * in_, z + (dz / d) * in_, dx / d, dz / d]);
        }
      }

      const y0 = -R(0.004, 0.026) - sunk;
      const tx = R(-0.01, 0.01) * tl;
      const tz = R(-0.01, 0.01) * tl;
      const Y = (x, z) => Math.min(0, y0 + tx * (x - cx) + tz * (z - cz));
      const top = ring.map((r) => {
        const x = r[0] + r[2] * 0.05;
        const z = r[1] + r[3] * 0.05;
        return [x, Y(x, z), z];
      });
      const low = ring.map((r) => [r[0], -0.15, r[1]]);
      const mid = ring.map((r) => [
        r[0] + r[2] * 0.22,
        Y(r[0] + r[2] * 0.22, r[1] + r[3] * 0.22),
        r[1] + r[3] * 0.22,
      ]);
      const cv = [];

      const cw = (...a) => {
        for (const v of a) {
          cv.push(v, v, v);
        }
      };

      const pos = [];
      const C = [cx, Y(cx, cz), cz];

      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        pos.push(...C, ...mid[j], ...mid[i]);
        cw(1, 1, 1);
        pos.push(...mid[i], ...mid[j], ...top[j], ...mid[i], ...top[j], ...top[i]);
        cw(1, 1, 0.8, 1, 0.8, 0.8);
        pos.push(...top[i], ...top[j], ...low[j], ...top[i], ...low[j], ...low[i]);
        cw(1.15, 1.15, 0.22, 1.15, 0.22, 0.22);
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cv, 3));
      const v = R(0.72, 1.14) * (1 - 0.5 * wet(cx, cz));
      const w = R(-0.05, 0.05);
      bag.add('floor', g, null, {
        tint: [v + w, v, v - w],
        tile: 3.4,
        grime: false,
        smooth: false,
      });
    }

    for (let i = 0; i < 16; i++) {
      bag.add(
        'floor',
        new THREE.PlaneGeometry(10.1, 10.1),
        xf(-15 + (i % 4) * 10, -0.13, -15 + (i >> 2) * 10, 0, -Math.PI / 2),
        { grime: false, tile: 3.4, tint: [0.42, 0.34, 0.26] },
      );
    }
  }

  // lado 0: z=-20 (corre en x) · lado 1: x=-20 (corre en z); v = separación hacia dentro
  const wm = (side, u, y, v, ry = 0, rx = 0, rz = 0) =>
    side === 0 ? xf(u, y, -20 + v, ry, rx, rz) : xf(-20 + v, y, u, Math.PI / 2 + ry, rx, rz);
  const GX = 2; // centro del portón
  const grates = [
    [0, 14, 3.05],
    [1, -12.5, 3.05],
  ];
  const AX = -6.9; // AX: arco con escalera

  // ── muros del fondo: sillares colosales ──
  for (const side of [0, 1]) {
    let y = -0.1;
    [1.45, 1.15, 1.35, 1.05].forEach((rh, row) => {
      let u = -21 - R(0, 1);

      while (u < 20.3) {
        let len = R(2, 4.2);
        const end = Math.min(u + len, 20.4);
        len = end - u;
        const c = u + len / 2;
        u = end;

        if (len < 0.4) {
          continue;
        }

        const put = (a, b) => {
          if (b - a > 0.4) {
            bag.add(
              'wall',
              block(b - a - 0.05, rh - 0.05, 1.2, {
                b: 0.09,
                amp: 0.035,
                step: 1.1,
              }),
              wm(side, (a + b) / 2, y + rh / 2, -0.6 + R(-0.09, 0.11), R(-0.012, 0.012)),
              { tint: R(0.66, 1.08) },
            );
          }
        };

        const l = c - len / 2;
        const r = c + len / 2;

        if (side === 0 && row < 3 && Math.abs(c - GX) < 2.3 + len / 2) {
          put(l, Math.min(r, GX - 2.2));
          put(Math.max(l, GX + 2.2), r);
          continue;
        } // hueco del portón

        if (side === 0 && row < 3 && Math.abs(c - AX) < 1.75 + len / 2) {
          put(l, Math.min(r, AX - 1.7));
          put(Math.max(l, AX + 1.7), r);
          continue;
        }

        if (side === 1 && row > 0 && Math.abs(c - 6.2) < 1.2 + len / 2) {
          put(l, Math.min(r, 6.2 - R(1, 1.4)));
          put(Math.max(l, 6.2 + R(1, 1.4)), r);
          continue;
        } // boquete de las raíces

        if (row === 3 && rnd() < 0.2) {
          continue;
        }

        const h = row === 3 ? rh * R(0.45, 1.15) : rh;
        bag.add(
          'wall',
          block(len - 0.05, h - 0.05, 1.2, { b: 0.09, amp: 0.035, step: 1.1 }),
          wm(side, c, y + h / 2, -0.6 + R(-0.09, 0.11), R(-0.012, 0.012)),
          { tint: R(0.66, 1.08) },
        );
      }

      y += rh;
    });

    for (let u = -16; u <= 16; u += 8) {
      bag.add('wall', new THREE.PlaneGeometry(9, 4), wm(side, u, 2, -1.15), {
        grime: false,
        tint: VOID,
      });
    }
  }

  // contrafuertes macizos
  const butt = (side, u, h) => {
    bag.add(
      'wall',
      block(1.35, h, 0.85, { b: 0.11, taper: 0.16, amp: 0.04, step: 0.9 }),
      wm(side, u, h / 2 - 0.05, 0.12),
      { tint: 0.92 },
    );
    bag.add('wall', block(1.65, 0.45, 1.15, { b: 0.09, step: 0.9 }), wm(side, u, 0.16, 0.14), {
      tint: 0.8,
    });
    bag.add(
      'wall',
      block(1.45, 0.34, 0.95, { b: 0.07, step: 0.9 }),
      wm(side, u, h + 0.06, 0.1, R(-0.05, 0.05)),
      { tint: 1.05 },
    );
  };

  for (const [u, h] of [
    [-19, 3.4],
    [-10.2, 4.3],
    [11.2, 3.6],
    [17.3, 3],
  ]) {
    butt(0, u, h);
  }

  for (const [u, h] of [
    [-17, 4.2],
    [-8.3, 4.4],
    [3.3, 4.4],
    [8.6, 3.8],
    [19, 2.4],
  ]) {
    butt(1, u, h);
  }

  // ── relieves rúnicos (glifos geométricos propios) ──
  const glyph = (m, s, key = 'wall', tint = 1.25, sec) => {
    const pt = () => [(Math.floor(rnd() * 3) - 1) * 0.3, (Math.floor(rnd() * 4) - 1.5) * 0.3];

    const bar = (a, b) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy);

      if (l < 0.1) {
        return;
      }

      const g = new THREE.BoxGeometry(l * s + 0.045 * s, 0.075 * s, 0.05);
      g.applyMatrix4(
        xf(((a[0] + b[0]) / 2) * s, ((a[1] + b[1]) / 2) * s, 0, 0, 0, Math.atan2(dy, dx)),
      );
      bag.add(key, g, m, { tint, grime: false, sec });
    };

    const x = (Math.floor(rnd() * 3) - 1) * 0.15;
    bar([x, -0.45], [x, 0.45]);
    let a = [x, pt()[1]];

    for (let i = 0; i < 3; i++) {
      const b = pt();
      bar(a, b);
      a = rnd() < 0.5 ? b : [x, pt()[1]];
    }
  };

  const panel = (side, u, y, n, v = 0.06) => {
    const w = n * 0.52 + 0.3;
    bag.add('wall', block(w, 1.05, 0.16, { b: 0.04, amp: 0.008, step: 1 }), wm(side, u, y, v), {
      tint: 0.6,
    });

    for (const s of [-1, 1]) {
      bag.add(
        'wall',
        block(w + 0.16, 0.12, 0.26, { b: 0.025, amp: 0.008, step: 1.5 }),
        wm(side, u, y + s * 0.6, v),
        { tint: 1.15 },
      );
    }

    for (let i = 0; i < n; i++) {
      glyph(wm(side, u + (i - (n - 1) / 2) * 0.52, y, v + 0.095), 0.75);
    }
  };

  panel(0, 9.7, 1.8, 3);
  panel(1, -10.3, 1.9, 4);

  // ── portón sellado ──
  {
    const gx = GX;
    const z = -20;

    for (const s of [-1, 1]) {
      let y = -0.05;

      for (const h of [1.3, 1.15, 1.1]) {
        bag.add(
          'wall',
          block(0.95, h - 0.04, 1.2, { b: 0.12, amp: 0.035 }),
          xf(gx + s * 2.62, y + h / 2, z - 0.2, R(-0.02, 0.02)),
          { tint: R(0.95, 1.15) },
        );
        y += h;
      }

      glyph(xf(gx + s * 2.62, 1.85, z + 0.43), 0.9, 'glow', INLAY);
      glyph(xf(gx + s * 2.62, 0.75, z + 0.43), 0.7, 'wall', 1.4);
      bag.add(
        'iron',
        block(2.05, 3.35, 0.2, { b: 0.03, amp: 0.01, step: 1.2 }),
        xf(gx + s * 1.06, 1.68, z - 0.42),
        { tint: 1.35, tile: 2 },
      );

      for (const y2 of [0.42, 1.25, 2.6, 3.15]) {
        bag.add(
          'iron',
          block(2.05, 0.2, 0.14, { b: 0.03, amp: 0.006, step: 1.2 }),
          xf(gx + s * 1.06, y2, z - 0.27),
          { tint: 1.05 },
        );

        for (let i = 0; i < 7; i++) {
          bag.add(
            'iron',
            new THREE.ConeGeometry(0.06, 0.1, 5),
            xf(gx + s * (0.2 + i * 0.29), y2, z - 0.17, 0, Math.PI / 2),
            { tint: 1.25, grime: false },
          );
        }
      }
    }

    bag.add('wall', block(6.6, 0.95, 1.55, { b: 0.16, amp: 0.045 }), xf(gx, 3.98, z - 0.25), {
      tint: 1.08,
    });
    bag.add(
      'wall',
      hull([
        [-0.6, -0.6, 0],
        [0.6, -0.6, 0],
        [0.95, 0.5, 0],
        [-0.95, 0.5, 0],
        [-0.45, -0.45, 0.4],
        [0.45, -0.45, 0.4],
        [0.68, 0.4, 0.4],
        [-0.68, 0.4, 0.4],
      ]),
      xf(gx, 4.0, z + 0.4),
      { tint: 1.15 },
    );
    glyph(xf(gx, 4.0, z + 0.82), 0.8, 'glow', INLAY);

    for (let i = 0; i < 11; i++) {
      bag.add(
        'wall',
        block(R(0.45, 0.65), 0.55, 0.8, { b: 0.07 }),
        xf(gx - 2.95 + i * 0.59, 4.75 + R(-0.05, 0.08), z - 0.3),
        { tint: R(0.8, 1) },
      );
    }

    bag.add(
      'iron',
      new THREE.CylinderGeometry(0.85, 0.92, 0.14, 8),
      xf(gx, 1.92, z - 0.2, 0, Math.PI / 2),
      { tint: 1.1 },
    );
    bag.add(
      'iron',
      new THREE.TorusGeometry(0.66, 0.07, 5, 8),
      xf(gx, 1.92, z - 0.11, 0, 0, Math.PI / 8),
      { tint: 1.5, grime: false },
    );

    for (let i = 0; i < 3; i++) {
      bag.add(
        'iron',
        new THREE.TorusGeometry(0.47, 0.04, 4, 3),
        xf(gx, 1.92, z - 0.1, 0, 0, (i * Math.PI) / 4.5 + 0.5),
        { tint: 1.7, grime: false },
      );
    }

    bag.add('glow', new THREE.OctahedronGeometry(0.15), xf(gx, 1.92, z - 0.08), {
      tint: INLAY,
      grime: false,
    });
    bag.add('glow', new THREE.BoxGeometry(0.035, 3.2, 0.02), xf(gx, 1.68, z - 0.34), {
      tint: EMBER,
      grime: false,
    });
    bag.add('wall', new THREE.PlaneGeometry(4.6, 3.7), xf(gx, 1.8, z - 0.6), {
      grime: false,
      tint: VOID,
    });
    bag.add('wall', block(5.4, 0.12, 1, { b: 0.04 }), xf(gx, 0.01, z + 0.05), {
      tint: 0.75,
    });
  }

  // ── cabeza de bestia sobre altar (muro oeste, mira a +X) ──
  const AZ = -2.5;

  {
    const root = new THREE.Matrix4().makeTranslation(-20, 0, AZ).scale(V3(1.35, 1.35, 1.35));
    const B = (key, g, x, y, z, o, rx = 0, ry = 0, rz = 0) =>
      bag.add(key, g, root.clone().multiply(xf(x, y, z, ry, rx, rz)), o);
    B('wall', block(1.5, 0.28, 4.4, { b: 0.07 }), 0.45, 0.1, 0, { tint: 0.85 });
    B('wall', block(1.1, 0.3, 3.5, { b: 0.07 }), 0.28, 0.38, 0, { tint: 0.95 });
    B('wall', block(0.95, 0.62, 2.3, { b: 0.1, amp: 0.035 }), 0.22, 0.83, 0, {
      tint: 1.05,
    });

    for (let i = 0; i < 4; i++) {
      glyph(
        root.clone().multiply(xf(0.71, 0.83, -0.75 + i * 0.5, Math.PI / 2)),
        0.48,
        'glow',
        INLAY,
      );
    }

    for (let i = 0; i < 9; i++) {
      const a = -1.9 + i * 0.475;
      B(
        'wall',
        block(0.5, 1.25, 0.46, { b: 0.1, taper: 0.55 }),
        0.02,
        2.35 + Math.cos(a) * 1.05,
        Math.sin(a) * 1.25,
        { tint: 0.7 + (i % 2) * 0.18 },
        a,
      );
    }

    const H = (pts, x, y, z, tint) =>
      B('wall', hull(pts.concat(pts.map((p) => [p[0], p[1], -p[2]]))), x, y, z, {
        tint,
        tile: 2.2,
      });
    H(
      [
        [0, -0.6, 0.7],
        [0.55, -0.45, 0.8],
        [0, 0.65, 0.95],
        [0.6, 0.5, 0.8],
        [0.85, 0.2, 0.45],
        [0.85, -0.3, 0.4],
        [0, 0.95, 0.4],
      ],
      0.05,
      2.25,
      0,
      1.12,
    ); // cráneo
    H(
      [
        [0, -0.22, 0.46],
        [1.15, -0.28, 0.26],
        [1.22, -0.02, 0.2],
        [0.9, 0.2, 0.22],
        [0, 0.42, 0.3],
        [1.2, -0.3, 0.1],
      ],
      0.6,
      2.02,
      0,
      1.3,
    ); // hocico
    H(
      [
        [0, -0.2, 0.5],
        [0.85, -0.16, 0.26],
        [0.95, 0.02, 0.24],
        [0, 0.14, 0.5],
        [0.7, -0.32, 0.12],
      ],
      0.55,
      1.36,
      0,
      1.0,
    ); // mandíbula
    H(
      [
        [0, -0.1, 0.92],
        [0.5, -0.16, 0.86],
        [0.6, 0.08, 0.68],
        [0.1, 0.28, 0.8],
        [0.72, 0.1, 0],
        [0.6, -0.14, 0],
      ],
      0.48,
      2.68,
      0,
      1.45,
    ); // ceño
    B('wall', block(0.5, 0.3, 0.8, { amp: 0 }), 0.95, 1.66, 0, {
      grime: false,
      tint: VOID,
    });
    const boneT = [1.4, 1.1, 0.75];

    for (const s of [-1, 1]) {
      B('wall', new THREE.SphereGeometry(0.17, 8, 6), 0.86, 2.45, s * 0.45, {
        grime: false,
        tint: VOID,
      });
      B('glow', new THREE.OctahedronGeometry(0.075), 1.0, 2.44, s * 0.45, {
        grime: false,
        tint: EMBER,
      });
      B('wall', new THREE.SphereGeometry(0.07, 6, 5), 1.79, 2.02, s * 0.12, {
        grime: false,
        tint: VOID,
      });
      B(
        'wall',
        horn(
          [
            [0.4, 2.75, s * 0.72],
            [0.45, 3.15, s * 1.35],
            [0.6, 3.75, s * 1.55],
            [1.05, 4.1, s * 1.3],
          ],
          0.25,
          0.02,
          6,
          12,
        ),
        0,
        0,
        0,
        { tint: boneT },
      );
      B(
        'wall',
        horn(
          [
            [0.6, 1.95, s * 0.68],
            [0.95, 1.45, s * 1.02],
            [1.35, 1.35, s * 0.92],
            [1.55, 1.85, s * 0.72],
          ],
          0.15,
          0.015,
          6,
        ),
        0,
        0,
        0,
        { tint: [2, 1.6, 1.1] },
      );

      for (let i = 0; i < 4; i++) {
        B(
          'wall',
          new THREE.ConeGeometry(0.055, 0.24 - (i % 2) * 0.08, 5),
          1.05 + i * 0.19,
          1.73 - (i % 2 ? -0.03 : 0.01),
          s * (0.3 - i * 0.045),
          { tint: [2.3, 1.9, 1.3] },
          Math.PI,
        );
      }

      B('wall', block(0.6, 0.5, 0.5, { b: 0.12 }), 0.35, 1.45, s * 1.05, {
        tint: 0.9,
      });
    }

    for (const dz of [-2.3, 0, 2.3]) {
      col(-19, AZ + dz, 1.35);
    }
  }

  // ── columnas colosales ──
  const COLS = [
    [-12, -7, 7.2],
    [-12, 6.5, 6],
    [-6, -12, 6.6],
    [5.5, -11.5, 7],
    [12, -3.5, 5.4],
    [12, 7, 6.8],
    [-4.5, 12.5, 5.8],
    [7, 12.5, 4.6],
    [14, 14, 6.2],
  ];
  COLS.forEach(([x, z, h], n) => {
    const sec = 'c' + n;
    const w = 2.1;
    const ry = R(-0.09, 0.09);
    const o = (t) => ({ tint: t, sec });
    bag.add('col', block(w * 1.4, 0.45, w * 1.4, { b: 0.1 }), xf(x, 0.14, z, ry), o(0.8));
    bag.add(
      'col',
      block(w * 1.18, 0.3, w * 1.18, { b: 0.08 }),
      xf(x, 0.5, z, ry + R(-0.05, 0.05)),
      o(0.95),
    );
    let y = 0.62;
    const segs = 3;
    const sh = (h - 0.62 - 0.75) / segs;

    for (let i = 0; i < segs; i++) {
      const k = 1 - i * 0.055;
      bag.add(
        'col',
        block(w * k, sh - 0.05, w * k, {
          b: 0.13,
          amp: 0.05,
          step: 0.85,
          taper: 0.05,
        }),
        xf(x + R(-0.04, 0.04), y + sh / 2, z + R(-0.04, 0.04), ry + R(-0.025, 0.025)),
        o(R(0.84, 1.08)),
      );
      y += sh;
    }

    for (const by of [0.62 + sh, 0.62 + 2 * sh]) {
      bag.add(
        'col',
        block(w * 0.99, 0.15, w * 0.99, { b: 0.02, amp: 0.004, step: 1.5 }),
        xf(x, by, z, ry),
        o([0.62, 0.36, 0.27]),
      );
    }

    const broken = n % 3 === 1;

    if (!broken) {
      bag.add('col', block(w * 1.15, 0.34, w * 1.15, { b: 0.08 }), xf(x, y + 0.16, z, ry), o(1.02));
      bag.add(
        'col',
        block(w * 1.38, 0.42, w * 1.38, { b: 0.1, amp: 0.05 }),
        xf(x, y + 0.52, z, ry),
        o(0.9),
      );
    } else {
      bag.add(
        'col',
        block(w * 0.6, 0.7, w * 0.55, { b: 0.15, amp: 0.12 }),
        xf(x - 0.3, y + 0.1, z - 0.25, ry + 0.5, 0.22, 0.12),
        o(1.05),
      );
      bag.add(
        'col',
        block(w * 0.45, 0.4, w * 0.6, { b: 0.1, amp: 0.1 }),
        xf(x + 0.45, y, z + 0.3, ry - 0.4, -0.15, -0.2),
        o(0.9),
      );
    }

    // runas en las dos caras que ve la cámara
    for (let i = 0; i < Math.min(5, Math.floor((h - 2) / 0.72)); i++) {
      for (const side of [0, 1]) {
        const k = 1 - clamp(((1.25 + i * 0.72 - 0.62) / sh) | 0, 0, 2) * 0.055;
        const lit = (i + n + side) % 3 === 0;
        glyph(
          xf(x, 0, z, ry + (side * Math.PI) / 2).multiply(
            xf(0, 1.25 + i * 0.72, (w / 2) * k * 0.985 + 0.035),
          ),
          0.66,
          lit ? 'colGlow' : 'col',
          lit ? INLAY : 0.34,
          sec,
        );
      }
    }

    col(x, z, 1.45);
  });

  // ── muretes rotos cercanos (≤0.7) ──
  for (const side of [0, 1]) {
    let u = -20.2;

    while (u < 20.3) {
      const len = R(1.2, 3);
      const c = u + len / 2;
      u += len + (rnd() < 0.18 ? R(0.5, 1.4) : 0.04);

      if (c > 20.2) {
        continue;
      }

      const h = R(0.25, 0.68);
      const m = side
        ? xf(20.42, h / 2 - 0.08, c, Math.PI / 2 + R(-0.05, 0.05))
        : xf(c, h / 2 - 0.08, 20.42, R(-0.05, 0.05));
      bag.add('wall', block(len, h, 0.7, { b: 0.09, amp: 0.045, step: 1.1 }), m, {
        tint: R(0.6, 0.9),
      });

      if (rnd() < 0.4) {
        bag.add(
          'wall',
          block(R(0.4, 0.7), R(0.18, 0.3), R(0.4, 0.6), { b: 0.08, amp: 0.05 }),
          side
            ? xf(20.4, h + 0.02, c + R(-0.3, 0.3), R(0, 3), R(-0.2, 0.2))
            : xf(c + R(-0.3, 0.3), h + 0.02, 20.4, R(0, 3), 0, R(-0.2, 0.2)),
          { tint: R(0.7, 1) },
        );
      }
    }
  }

  // ── rejillas lunares ──
  {
    const skyGeo = [];

    for (const [side, u, y] of grates) {
      for (const [du, dy, w, h] of [
        [0, 0.82, 2.1, 0.36],
        [0, -0.82, 2.1, 0.36],
        [-0.9, 0, 0.34, 1.3],
        [0.9, 0, 0.34, 1.3],
      ]) {
        bag.add('wall', block(w, h, 0.5, { b: 0.07 }), wm(side, u + du, y + dy, 0.07), {
          tint: 1.1,
        });
      }

      for (let i = 0; i < 5; i++) {
        bag.add(
          'iron',
          new THREE.CylinderGeometry(0.045, 0.045, 1.35, 5),
          wm(side, u - 0.56 + i * 0.28, y, 0.26),
          { grime: false },
        );
      }

      for (const dy of [-0.25, 0.28]) {
        bag.add('iron', new THREE.BoxGeometry(1.5, 0.08, 0.08), wm(side, u, y + dy, 0.27), {
          grime: false,
        });
      }

      skyGeo.push(new THREE.PlaneGeometry(1.5, 1.35).applyMatrix4(wm(side, u, y, 0.11)));
    }

    scene.add(
      new THREE.Mesh(
        mergeGeometries(skyGeo),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0x6f93d0).multiplyScalar(1.5),
          fog: false,
        }),
      ),
    );
  }

  // ── braseros ──
  const braziers = [
    [-0.6, -17.1],
    [4.6, -17.1],
    [-18.4, -9],
    [-18.4, 4],
    [18.3, -1],
    [18.3, 9],
    [2, 18.3],
    [-9.5, 18.3],
  ].map((p) => V3(p[0], 0, p[1]));

  for (const b of braziers) {
    const pts = [
      [0.12, 0.82],
      [0.3, 0.88],
      [0.5, 1.02],
      [0.6, 1.26],
      [0.66, 1.3],
      [0.6, 1.33],
      [0.5, 1.2],
      [0.0, 1.14],
    ].map((p) => new THREE.Vector2(p[0], p[1]));
    bag.add('iron', new THREE.LatheGeometry(pts, 9), xf(b.x, 0, b.z), {
      tint: 1.1,
      grime: false,
    });

    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      bag.add(
        'iron',
        horn(
          [
            [c * 0.52, 0, s * 0.52],
            [c * 0.28, 0.45, s * 0.28],
            [c * 0.2, 0.75, s * 0.2],
            [c * 0.52, 1.12, s * 0.52],
          ],
          0.075,
          0.05,
          4,
          7,
        ),
        xf(b.x, 0, b.z),
        { grime: false },
      );
    }

    bag.add('iron', new THREE.TorusGeometry(0.3, 0.04, 4, 9), xf(b.x, 0.46, b.z, 0, Math.PI / 2), {
      grime: false,
    });

    for (let i = 0; i < 18; i++) {
      const a = R(0, 6.28);
      const r = Math.sqrt(rnd()) * 0.46;
      const hot = rnd() < 0.55;
      bag.add(
        hot ? 'glow' : 'wall',
        new THREE.DodecahedronGeometry(R(0.07, 0.12), 0),
        xf(b.x + Math.cos(a) * r, 1.2 + R(0, 0.09), b.z + Math.sin(a) * r, R(0, 6), R(0, 6)),
        { grime: false, tint: hot ? EMBER : 0.08 },
      );
    }

    col(b.x, b.z, 0.6);
  }

  // ── foso de brasas pegado al muro norte ──
  const PIT = { x0: -17, x1: -10.6, z0: -20, z1: -17.6 };

  {
    const cx = (PIT.x0 + PIT.x1) / 2;
    const w = PIT.x1 - PIT.x0;

    for (let x = PIT.x0; x < PIT.x1 - 0.1; x += 1.07) {
      bag.add(
        'wall',
        block(1.02, R(0.34, 0.46), 0.5, { b: 0.09, amp: 0.045 }),
        xf(x + 0.53, 0.15, PIT.z1, R(-0.05, 0.05)),
        { tint: R(0.8, 1.05) },
      );
    }

    for (const x of [PIT.x0 - 0.1, PIT.x1 + 0.1]) {
      for (let z = PIT.z0 + 0.5; z < PIT.z1; z += 1) {
        bag.add('wall', block(0.5, R(0.34, 0.46), 0.96, { b: 0.09, amp: 0.045 }), xf(x, 0.15, z), {
          tint: R(0.8, 1.05),
        });
      }
    }

    for (let i = 0; i < 110; i++) {
      const hot = rnd() < 0.28;
      bag.add(
        hot ? 'glow' : 'wall',
        new THREE.DodecahedronGeometry(R(0.09, 0.2), 0),
        xf(
          R(PIT.x0 + 0.25, PIT.x1 - 0.25),
          R(0.02, 0.1),
          R(PIT.z0 + 0.2, PIT.z1 - 0.35),
          R(0, 6),
          R(0, 6),
        ),
        { grime: false, tint: hot ? [1.2, 0.11, 0.01] : 0.07 },
      );
    }

    for (let x = PIT.x0 + 0.8; x < PIT.x1; x += 0.55) {
      bag.add('iron', new THREE.BoxGeometry(0.08, 0.08, 2.5), xf(x, 0.4, -18.85), {
        grime: false,
        tint: 0.8,
      });
    }

    const lava = new THREE.Mesh(
      new THREE.PlaneGeometry(w, PIT.z1 - PIT.z0).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { uT: time },
        vertexShader:
          'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
        fragmentShader: `uniform float uT;varying vec3 w;${NOISE}
      void main(){vec2 p=w.xz*1.5;float n=fbm(p+vec2(uT*.05,-uT*.03));float c=abs(fbm(p*1.7+n*1.5+uT*.04)-.5);
      float k=smoothstep(.09,0.,c)+smoothstep(.58,.85,n)*.6;
      gl_FragColor=vec4(vec3(.035,.008,.004)+vec3(2.1,.36,.03)*k*(.75+.25*sin(uT*2.+n*20.)),1.);}`,
      }),
    );
    lava.position.set(cx, 0.012, (PIT.z0 + PIT.z1) / 2);
    scene.add(lava);

    for (const x of [-15.8, -13.8, -11.8]) {
      col(x, -18.6, 1.25);
    }
  }

  const sites = braziers.map((b) => V3(b.x * 0.965, 2.15, b.z * 0.965));
  sites.push(V3(-13.8, 1.5, -18));

  // ── escombros, huesos y osario ──
  let rock;
  let cluster;
  let bone;
  let skull;

  {
    rock = (x, z, s) =>
      bag.add(
        'wall',
        block(s, s * R(0.4, 0.8), s * R(0.6, 1), {
          b: s * 0.25,
          amp: s * 0.14,
          step: 2,
        }),
        xf(x, s * 0.18, z, R(0, 6), R(-0.3, 0.3), R(-0.3, 0.3)),
        { tint: R(0.6, 1), tile: 1.5 },
      );

    cluster = (x, z, n, sp, s) => {
      for (let i = 0; i < n; i++) {
        rock(
          clamp(x + R(-sp, sp), -19.9, 19.9),
          clamp(z + R(-sp, sp), -19.9, 19.9),
          R(0.09, s) * (i ? 1 : 2.1),
        );
      }
    };

    for (const [x, z] of [
      [-19.2, -19.2],
      [-19.3, -5.6],
      [-19.2, 1.2],
      [-18.6, 19],
      [19.2, 19],
      [19.3, 4.5],
      [19, -19],
      [-7, -19.4],
      [12, 19.3],
      [-19.3, -15],
    ]) {
      cluster(x, z, 8, 0.65, 0.36);
    }

    for (const [x, z] of COLS) {
      cluster(x - 1.5, z - 0.6, 4, 0.35, 0.22);
      cluster(x + 0.5, z + 1.55, 3, 0.3, 0.18);
    }

    cluster(WATER.x - 2, WATER.z + 1, 6, 1.4, 0.34);
    cluster(WATER.x + 3, WATER.z - 3, 6, 1, 0.4);

    for (let i = 0; i < 130; i++) {
      const a = R(-19.8, 19.8);
      const e = R(18.6, 19.9) * (rnd() < 0.5 ? -1 : 1);

      if (rnd() < 0.5) {
        rock(a, e, R(0.05, 0.14));
      } else {
        rock(e, a, R(0.05, 0.14));
      }
    }

    for (let i = 0; i < 40; i++) {
      const a = R(0, 6.28);
      const r = R(7.5, 17);
      rock(Math.cos(a) * r, Math.sin(a) * r, R(0.04, 0.09));
    }

    const boneT = () => {
      const v = R(1.1, 1.75);
      return [v, v * 0.84, v * 0.6];
    };

    bone = (x, z, l, a, y = 0.045) => {
      const o = { smooth: true, grime: false, tint: boneT() };
      bag.add(
        'wall',
        new THREE.CylinderGeometry(l * 0.05, l * 0.06, l, 4, 1, true),
        xf(x, y, z, a, 0, Math.PI / 2),
        o,
      );

      for (const s of [-1, 1]) {
        bag.add(
          'wall',
          new THREE.OctahedronGeometry(l * 0.11, 0),
          xf(x + (Math.cos(a) * s * l) / 2, y, z - (Math.sin(a) * s * l) / 2),
          o,
        );
      }
    };

    skull = (x, y, z, a, rx = R(-0.3, 0.2)) => {
      const m = xf(x, y, z, a, rx, R(-0.3, 0.3));
      const t = boneT();
      const at = (g, tint, px, py, pz) =>
        bag.add('wall', g.applyMatrix4(xf(px, py, pz)), m, {
          grime: false,
          tint,
        });
      at(new THREE.IcosahedronGeometry(0.14, 1), t, 0, 0.04, 0);
      at(new THREE.BoxGeometry(0.14, 0.09, 0.1), t, 0, -0.055, 0.105);

      for (const s of [-1, 1]) {
        at(new THREE.TetrahedronGeometry(0.052, 0), VOID, s * 0.052, 0.035, 0.128);
      }
    };

    for (const [x, z, n] of [
      [-18, -16, 6],
      [-8, -18.5, 5],
      [-18.5, 0.8, 5],
      [14, 17.5, 7],
      [17.5, 3, 5],
      [15, -18, 6],
      [-1, 18.4, 5],
      [-17.5, -6, 4],
      [8.5, -18.6, 4],
      [-15.5, 3.5, 4],
      [17.5, -15, 5],
    ]) {
      for (let i = 0; i < n; i++) {
        bone(x + R(-0.7, 0.7), z + R(-0.7, 0.7), R(0.25, 0.55), R(0, 6.3));
      }

      skull(x + R(-0.4, 0.4), 0.1, z + R(-0.4, 0.4), R(-0.5, 2));

      if (rnd() < 0.5) {
        skull(x + R(-0.7, 0.7), 0.1, z + R(-0.7, 0.7), R(-0.5, 2));
      }
    }

    // estantería de cráneos en el muro oeste
    for (let row = 0; row < 3; row++) {
      const y = 0.42 + row * 0.72;
      const x = -19.55 - row * 0.1;
      bag.add(
        'wall',
        block(9, 0.16, 0.95 - row * 0.2, { b: 0.03, amp: 0.012, step: 1.5 }),
        xf(x, y - 0.2, 13.2, Math.PI / 2),
        { tint: 0.9 },
      );

      for (let z = 8.9; z < 17.6; z += 0.39) {
        if (rnd() > 0.12) {
          skull(x + 0.12, y, z + R(-0.05, 0.05), Math.PI / 2 + R(-0.3, 0.3), R(-0.12, 0.12));
        }
      }
    }

    for (let z = 8.7; z <= 17.8; z += 2.25) {
      bag.add('wall', block(0.6, 2.5, 0.34, { b: 0.06 }), xf(-19.65, 1.2, z), {
        tint: 1.05,
      });
    }

    for (const z of [9.5, 11.4, 13.3, 15.2, 17]) {
      col(-19.85, z, 1);
    }

    // montones
    for (const [x, z, r, ns, nb] of [
      [-15.6, 16.4, 1.3, 30, 34],
      [-10.8, 19.2, 0.9, 12, 16],
      [-18.4, 18.4, 1.4, 22, 20],
    ]) {
      for (let i = 0; i < ns; i++) {
        const a = R(0, 6.28);
        const d = Math.sqrt(rnd()) * r;
        skull(
          x + Math.cos(a) * d,
          0.09 + (1 - d / r) * 0.55 * R(0.6, 1),
          z + Math.sin(a) * d,
          R(-1, 2.5),
        );
      }

      for (let i = 0; i < nb; i++) {
        const a = R(0, 6.28);
        const d = Math.sqrt(rnd()) * r * 1.35;
        bone(
          x + Math.cos(a) * d,
          z + Math.sin(a) * d,
          R(0.3, 0.65),
          R(0, 6.3),
          0.05 + Math.max(0, 1 - d / r) * 0.4,
        );
      }

      if (r > 1) {
        col(x, z, r * 0.85);
      }
    }

    for (let i = 0; i < 70; i++) {
      bone(R(-18.5, -10), R(9.5, 19), R(0.2, 0.45), R(0, 6.3), 0.03);
    }
  }

  // ── cadenas ──
  {
    const link = new THREE.TorusGeometry(0.13, 0.04, 3, 7);
    link.scale(1, 1.5, 1);

    const chain = (a, b, sag, sc = 1, pv) => {
      // cadenas que se mecen: pivote por vértice
      const c = new THREE.QuadraticBezierCurve3(
        V3(...a),
        V3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2),
        V3(...b),
      );
      const n = Math.max(2, Math.round(c.getLength() / (0.3 * sc)));
      const up = V3(0, 1, 0);

      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const p = c.getPointAt(t);
        const d = c.getTangentAt(t);
        const q = new THREE.Quaternion()
          .setFromUnitVectors(up, d)
          .multiply(new THREE.Quaternion().setFromAxisAngle(up, ((i % 2) * Math.PI) / 2 + 0.35));
        const g = link.toNonIndexed();
        const N = g.attributes.position.count;
        const w = new Float32Array(N * 4);

        for (let k = 0; k < N; k++) {
          w.set(
            pv ? [pv[0], pv[1], pv[2], pv[3]] : [a[0], p.y + Math.sin(t * Math.PI) * 1.2, a[2], 3],
            k * 4,
          );
        }

        g.setAttribute('aSw', new THREE.BufferAttribute(w, 4));
        bag.add('swing', g, new THREE.Matrix4().compose(p, q, V3(sc, sc, sc)), {
          smooth: true,
          grime: false,
          tint: 1.5,
        });
      }
    };

    chain([-1.2, 4.7, -19.2], [5.2, 4.7, -19.2], 0.8, 1.1);
    chain([GX - 1.9, 3.3, -19.95], [GX + 1.9, 0.5, -19.95], 0.08);
    chain([GX + 1.9, 3.3, -19.92], [GX - 1.9, 0.5, -19.92], 0.08);
    chain([-19.3, 4.4, -8.3], [-19.2, 4.6, -5], 0.7);
    chain([-19.2, 4.6, 0], [-19.3, 4.4, 3.3], 0.7);
    chain([-19.3, 4.3, 3.3], [-19.3, 3.9, 8.6], 0.9);
    chain([-10.2, 4.3, -19.3], [-17, 4, -19.6], 1);
    chain([11.2, 3.6, -19.3], [17.3, 3, -19.3], 0.6);

    // jaulas colgantes con restos
    for (const [x, z, y] of [
      [-9.6, -16.6, 2.3],
      [16.6, -16.2, 2.1],
      [-16.4, -5.6, 2.5],
    ]) {
      const pv = [x, 7, z, 6];

      const C = (g, m) => {
        g = g.index ? g.toNonIndexed() : g;
        const N = g.attributes.position.count;
        const w = new Float32Array(N * 4);

        for (let k = 0; k < N; k++) {
          w.set(pv, k * 4);
        }

        g.setAttribute('aSw', new THREE.BufferAttribute(w, 4));
        bag.add('swing', g, m, { grime: false, tint: 1.3 });
      };

      chain([x, 7, z], [x, y + 1.5, z], 0, 1, pv);

      for (const [dy, r] of [
        [0, 0.5],
        [0.75, 0.52],
        [1.3, 0.4],
      ]) {
        C(new THREE.TorusGeometry(r, 0.035, 4, 10), xf(x, y + dy, z, 0, Math.PI / 2));
      }

      C(new THREE.CylinderGeometry(0.48, 0.48, 0.05, 10), xf(x, y, z));

      for (let i = 0; i < 9; i++) {
        const a = i * 0.698;
        C(
          horn(
            [
              [Math.cos(a) * 0.5, y, Math.sin(a) * 0.5],
              [Math.cos(a) * 0.53, y + 0.75, Math.sin(a) * 0.53],
              [Math.cos(a) * 0.38, y + 1.3, Math.sin(a) * 0.38],
              [0, y + 1.55, 0],
            ],
            0.022,
            0.022,
            4,
            6,
          ).translate(x, 0, z),
          null,
        );
      }
    }

    for (const [x, y, z] of [
      [-18.9, 1.4, -7],
      [-18.9, 1.6, 2],
      [-10.4, 1.7, -19.1],
      [-17, 1.2, -19.1],
      [9.5, 1.5, -19.4],
    ]) {
      chain([x, 6.5, z], [x + 0.15, y, z + 0.15], 0, 1.15, [x, 6.5, z, 5]);
    }
  }

  // ── arco con escalera que sube a la oscuridad (muro norte) ──
  {
    for (let i = 0; i < 9; i++) {
      bag.add(
        'wall',
        block(i < 4 ? 3.5 - i * 0.22 : 2.6, 0.3, 0.5, {
          b: 0.05,
          amp: 0.02,
          step: 0.9,
        }),
        xf(AX + R(-0.02, 0.02), 0.12 + i * 0.27, -18.1 - i * 0.42, R(-0.01, 0.01)),
        { tint: R(0.8, 1.05) },
      );
    }

    for (const s of [-1, 1]) {
      let y = -0.05;

      for (const h of [0.95, 0.8, 0.75]) {
        bag.add(
          'wall',
          block(0.72, h - 0.04, 1.3, { b: 0.09, amp: 0.03 }),
          xf(AX + s * 1.66, y + h / 2, -20.1, R(-0.02, 0.02)),
          { tint: R(0.95, 1.15) },
        );
        y += h;
      }

      bag.add('wall', block(0.9, 0.24, 1.45, { b: 0.05 }), xf(AX + s * 1.62, 2.42, -20.1), {
        tint: 1.2,
      });
      bag.add('wall', block(0.95, 0.8, 1.1, { b: 0.1 }), xf(AX + s * 1.75, 3.62, -20.3), {
        tint: 0.8,
      });
    }

    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * (i + 0.5)) / 9;
      bag.add(
        'wall',
        block(0.6, 0.8, 1.35, { b: 0.07, amp: 0.025, taper: -0.12 }),
        xf(AX + Math.cos(a) * 1.62, 2.5 + Math.sin(a) * 1.5, -20.1, 0, 0, a - Math.PI / 2),
        { tint: i === 4 ? 1.35 : R(0.85, 1.1) },
      );
    }

    glyph(xf(AX, 4.02, -19.38), 0.6, 'glow', INLAY);
    bag.add('wall', new THREE.PlaneGeometry(4, 5), xf(AX, 2.4, -21.9), {
      grime: false,
      tint: 0.02,
    });
    col(AX - 1.3, -19.2, 1.1);
    col(AX + 1.3, -19.2, 1.1);
    col(AX, -19.4, 1.1);
  }

  // ── guerreros de piedra: dos centinelas flanquean el portón; otro vigila el oeste ──
  const headOf = (add, k = 0) => {
    const H = (pts, t, x = 0, y = 0, z = 0) =>
      add(hull(pts.concat(pts.map((p) => [-p[0], p[1], p[2]]))), xf(x, y, z), t);
    H(
      [
        [0.0, 0.42, -0.05],
        [0.2, 0.34, 0.02],
        [0.27, 0.1, 0.12],
        [0.27, 0.05, -0.2],
        [0.18, 0.3, -0.2],
        [0.25, -0.12, 0.1],
        [0.2, -0.14, -0.2],
      ],
      1.05,
    ); // yelmo
    H(
      [
        [0.3, 0.1, 0.1],
        [0.3, 0.0, 0.1],
        [0.0, 0.12, 0.31],
        [0.0, 0.0, 0.33],
        [0.28, 0.1, -0.2],
        [0.28, 0, -0.2],
      ],
      1.35,
    ); // aro
    H(
      [
        [0.035, 0.12, 0.31],
        [0.03, -0.16, 0.33],
        [0.05, -0.16, 0.22],
      ],
      1.4,
    ); // nasal
    H(
      [
        [0.21, -0.1, 0.16],
        [0.12, -0.5, 0.26],
        [0, -0.72, 0.24],
        [0.2, -0.1, -0.02],
        [0.06, -0.42, 0.34],
        [0, -0.12, 0.26],
      ],
      0.85,
    ); // barba

    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.13, 0.055, 0.06), xf(s * 0.12, -0.035, 0.245), VOID);

      if (k) {
        add(
          horn(
            [
              [s * 0.22, 0.16, -0.02],
              [s * 0.46, 0.22, 0],
              [s * 0.56, 0.5, 0.06],
            ],
            0.075,
            0.012,
            6,
            7,
          ),
          null,
          1.25,
        );
      }
    }

    add(block(0.07, 0.3, 0.5, { b: 0.02 }), xf(0, 0.42, -0.03), 1.2);
  };

  const statue = (m, k = 0) => {
    const A = (g, mm, tint) =>
      bag.add('wall', g, mm ? m.clone().multiply(mm) : m, {
        tint,
        tile: 2,
        grime: tint > 0.1,
      });
    A(block(1.9, 0.5, 1.5, { b: 0.09 }), xf(0, 0.2, 0), 0.85);
    A(block(1.6, 0.26, 1.25, { b: 0.06 }), xf(0, 0.56, 0), 1.05);
    A(block(1.2, 1.75, 0.8, { b: 0.16, taper: 0.16, amp: 0.02 }), xf(0, 1.5, -0.05), 0.95);

    for (let i = 0; i < 7; i++) {
      A(
        horn(
          [
            [-0.5 + i * 0.167, 0.7, 0.36],
            [-0.44 + i * 0.147, 1.5, 0.33],
            [-0.36 + i * 0.12, 2.3, 0.24],
          ],
          0.075,
          0.04,
          5,
          5,
        ),
        null,
        0.8 + (i % 2) * 0.3,
      );
    }

    A(block(1.02, 0.2, 0.74, { b: 0.05 }), xf(0, 2.34, 0), 0.75);
    const H = (pts, t) => A(hull(pts.concat(pts.map((p) => [-p[0], p[1], p[2]]))), null, t);
    H(
      [
        [0.42, 2.35, 0.3],
        [0.42, 2.35, -0.3],
        [0.66, 3.15, 0.28],
        [0.68, 3.12, -0.3],
        [0.24, 3.42, -0.2],
        [0.2, 3.36, 0.22],
        [0.3, 2.95, 0.44],
      ],
      1.08,
    );

    for (const s of [-1, 1]) {
      A(
        hull([
          [s * 0.5, 3.38, -0.3],
          [s * 0.5, 3.36, 0.32],
          [s * 0.98, 3.2, 0],
          [s * 0.9, 2.88, 0.3],
          [s * 0.9, 2.88, -0.28],
          [s * 0.55, 2.92, 0.4],
          [s * 0.6, 3.46, 0],
        ]),
        null,
        1.2,
      );
      A(
        horn(
          [
            [s * 0.78, 3.1, 0],
            [s * 0.84, 2.72, 0.12],
            [s * 0.52, 2.44, 0.46],
            [s * 0.1, 2.36, 0.66],
          ],
          0.21,
          0.13,
          7,
          10,
        ),
        null,
        0.98,
      );
    }

    A(block(0.34, 0.26, 0.3, { b: 0.06 }), xf(0, 2.3, 0.68), 1.15);
    A(
      hull([
        [-0.17, 2.05, 0.74],
        [0.17, 2.05, 0.74],
        [-0.17, 2.05, 0.62],
        [0.17, 2.05, 0.62],
        [-0.13, 0.95, 0.73],
        [0.13, 0.95, 0.73],
        [0, 0.68, 0.67],
      ]),
      null,
      1.75,
    ); // mandoble
    A(block(0.72, 0.12, 0.14, { b: 0.03 }), xf(0, 2.1, 0.68), 1.8);
    A(new THREE.OctahedronGeometry(0.11), xf(0, 2.56, 0.68), 1.3);
    headOf((g, mm, t) => A(g, xf(0, 3.72, 0.1, 0, 0.12).multiply(mm || xf(0, 0, 0)), t), k);

    for (const s of [-1, 1]) {
      if (k !== 2) {
        bag.add(
          'glow',
          new THREE.OctahedronGeometry(0.028),
          m.clone().multiply(xf(s * 0.12, 3.66, 0.37)),
          { tint: [0.05, 0.5, 0.85], grime: false },
        );
      }
    }
  };

  statue(xf(-3.75, 0, -19.1, 0.1, 0, 0, 1.08), 1);
  statue(xf(7.75, 0, -19.1, -0.1, 0, 0, 1.08), 1);
  statue(xf(-19.1, 0, -15.6, Math.PI / 2 - 0.1), 2);
  col(-3.75, -19, 1.15);
  col(7.75, -19, 1.15);
  col(-19, -15.6, 1.1);
  // el rey caído: cabeza y mano colosales hundidas en la zona inundada
  headOf(
    (g, mm, t) =>
      bag.add('wall', g, xf(14.9, 0.72, -13.6, 0.95, -0.5, 0.55, 3.1).multiply(mm || xf(0, 0, 0)), {
        tint: t,
        tile: 3,
      }),
    1,
  );
  col(14.9, -13.6, 1.35);

  for (let i = 0; i < 4; i++) {
    bag.add(
      'wall',
      horn(
        [
          [11.4 + i * 0.3, -0.1, -16.6],
          [11.35 + i * 0.32, 0.75 + (i % 3) * 0.1, -16.4],
          [11.3 + i * 0.32, 1.05, -15.9],
          [11.3 + i * 0.3, 0.72, -15.55],
        ],
        0.17,
        0.11,
        6,
        8,
      ),
      null,
      { tint: 1.05, tile: 2 },
    );
  }

  col(11.8, -16.1, 0.75);
  bag.add(
    'wall',
    block(2.4, 0.9, 1.4, { b: 0.16, amp: 0.07, taper: 0.2 }),
    xf(17.3, 0.2, -11.2, 0.5, 0.1, 0.2),
    { tint: 0.9 },
  );
  col(17.4, -11.2, 1.1);

  // ── raíces del fresno muerto: revientan el muro oeste y levantan las losas ──
  {
    const RT = (pts, r0, r1, seg = 14, t = 1) =>
      bag.add('wood', horn(pts, r0, r1, 7, seg), null, {
        tint: [t, t * 0.95, t * 0.88],
        tile: 1.1,
        grime: false,
      });

    for (let i = 0; i < 9; i++) {
      const z = 6.2 + R(-1.1, 1.1);
      const z1 = 6.2 + (i - 4) * 0.5;
      RT(
        [
          [-21.2, R(3.6, 5.4), z],
          [-19.9, R(2, 4), z + R(-0.3, 0.3)],
          [-19.2 + R(0, 0.3), R(0.7, 1.7), z1],
          [-18.3 + R(0, 0.5), 0.1, z1 + R(-0.5, 0.5)],
          [-17.4, -0.1, z1 * 1.12 - 0.8],
        ],
        R(0.2, 0.42),
        0.13,
        14,
        R(0.8, 1.3),
      );
    }

    let k = 0;

    for (const [a, l] of [
      [-0.85, 7],
      [-0.5, 9],
      [-0.2, 6.5],
      [0.08, 10],
      [0.32, 7.5],
      [0.62, 9],
      [0.95, 6],
    ]) {
      let x = -18.6;
      let z = 6.2 + a * 1.4;
      let d = a;
      const p = [];

      for (let i = 0; i <= 7; i++) {
        p.push([x, i === 0 ? 0.25 : Math.sin(i * 2.1 + k) * 0.09 + 0.02 - (i === 7 ? 0.12 : 0), z]);
        d += R(-0.38, 0.38);
        x += (Math.cos(d) * l) / 7;
        z += (Math.sin(d) * l) / 7;

        if (i > 1 && i < 6 && rnd() < 0.75) {
          const e = d + (rnd() < 0.5 ? -1 : 1) * R(0.6, 1.1);
          const m = l * 0.2;
          RT(
            [
              [x, 0.03, z],
              [x + Math.cos(e) * m, 0.05, z + Math.sin(e) * m],
              [x + Math.cos(e + 0.5) * m * 2, -0.06, z + Math.sin(e + 0.5) * m * 2],
            ],
            0.07,
            0.015,
            7,
          );
        }
      }

      RT(p, 0.24 - k * 0.012, 0.03, 26, R(0.85, 1.25));
      k++;

      for (let q = 2; q < 5; q += 2) {
        const w = p[q];
        bag.add(
          'floor',
          block(R(0.6, 1.1), 0.1, R(0.5, 0.9), { b: 0.02, amp: 0.02 }),
          xf(
            w[0] + R(-0.3, 0.3),
            0.07,
            w[2] + R(-0.4, 0.4),
            R(0, 6),
            R(-0.22, 0.22),
            R(-0.22, 0.22),
          ),
          { tint: R(0.8, 1.1), tile: 3.4, grime: false },
        );
      }
    }

    col(-18.9, 6.2, 1.55);
    cluster(-17.6, 6.4, 9, 1.5, 0.4);

    // raicillas que cuelgan
    for (let i = 0; i < 12; i++) {
      const z = 6.2 + R(-1.4, 1.4);
      const y = R(1.6, 3.6);
      RT(
        [
          [-19.6, y, z],
          [-19.2, y - 0.3, z + R(-0.2, 0.2)],
          [-19.1, y - R(0.7, 1.3), z + R(-0.3, 0.3)],
        ],
        0.035,
        0.008,
        6,
      );
    }
  }

  // ── sarcófagos abiertos ──
  const tombs = [
    [16.2, 4, 1.42],
    [-7.4, 16.2, 0.12],
    [16.3, -6.4, 1.72],
    [-15.4, -11.9, 0.25],
  ];
  tombs.forEach(([x, z, ry], n) => {
    const m = xf(x, 0, z, ry);
    const T = (key, g, mm, o) => bag.add(key, g, m.clone().multiply(mm), { tile: 2, ...o });
    T('wall', block(2.7, 0.22, 1.5, { b: 0.06 }), xf(0, 0.08, 0), {
      tint: 0.8,
    });

    for (const s of [-1, 1]) {
      T('wall', block(2.4, 0.72, 0.2, { b: 0.04, amp: 0.012 }), xf(0, 0.52, s * 0.5), {
        tint: 1.08,
      });
      T('wall', block(0.2, 0.72, 1.2, { b: 0.04, amp: 0.012 }), xf(s * 1.1, 0.52, 0), {
        tint: 1.0,
      });
    }

    T('wall', new THREE.PlaneGeometry(2.1, 0.9), xf(0, 0.24, 0, 0, -Math.PI / 2), {
      grime: false,
      tint: 0.1,
    });

    for (let i = 0; i < 4; i++) {
      glyph(
        m.clone().multiply(xf(-0.75 + i * 0.5, 0.52, 0.61)),
        0.5,
        n % 2 ? 'wall' : 'glow',
        n % 2 ? 0.4 : INLAY,
      );
    }

    // tapa corrida con la figura del muerto
    const lid = n % 2 ? xf(0.35, 0.22, 1.15, 0.12, 0.62, 0) : xf(0.55, 0.96, 0.3, 0.38, 0.06, 0.05);
    const Ld = (g, mm, t) =>
      bag.add('wall', g, m.clone().multiply(lid).multiply(mm), {
        tint: t,
        tile: 2,
      });
    Ld(block(2.35, 0.17, 1.12, { b: 0.04, amp: 0.012 }), xf(0, 0, 0), 1.1);
    Ld(
      hull([
        [-0.8, 0.08, 0.22],
        [-0.8, 0.08, -0.22],
        [0.75, 0.08, 0.16],
        [0.75, 0.08, -0.16],
        [-0.6, 0.24, 0.13],
        [-0.6, 0.24, -0.13],
        [0.6, 0.18, 0],
      ]),
      xf(0, 0, 0),
      1.3,
    );
    Ld(new THREE.SphereGeometry(0.15, 8, 6), xf(-0.95, 0.14, 0), 1.35);
    Ld(block(1.1, 0.05, 0.09, { b: 0.015 }), xf(0.05, 0.26, 0), 1.45);

    const at = (px, pz) => {
      const v = V3(px, 0, pz).applyMatrix4(m);
      return v;
    };

    let v = at(-0.75, 0);
    skull(v.x, 0.36, v.z, ry + 1.2);

    for (let i = 0; i < 6; i++) {
      v = at(-0.4 + i * 0.22, R(-0.2, 0.2));
      bone(v.x, v.z, R(0.3, 0.5), ry + R(-0.4, 0.4), 0.3);
    }

    for (const s of [-0.75, 0.75]) {
      v = at(s, 0);
      col(v.x, v.z, 0.85);
    }
  });

  // ── armas de los caídos ──
  {
    const I = (g, m, t = 1.5) => bag.add('iron', g, m, { tint: t, grime: false, tile: 1.2 });
    const Wd = (g, m) => bag.add('wood', g, m, { grime: false, tile: 0.8, tint: 1.3 });

    const sword = (x, z, s = 1, tx = R(-0.2, 0.2), tz = R(-0.2, 0.2)) => {
      const m = xf(x, -0.12 * s, z, R(0, 6.3), tx, tz, s);
      I(
        hull([
          [-0.055, 0, 0],
          [0.055, 0, 0],
          [0, 0, 0.016],
          [0, 0, -0.016],
          [-0.05, 0.9, 0],
          [0.05, 0.9, 0],
          [0, 0.9, 0.016],
          [0, 0.9, -0.016],
        ]),
        m,
        2,
      );
      I(new THREE.BoxGeometry(0.34, 0.05, 0.06), m.clone().multiply(xf(0, 0.92, 0)), 1.3);
      Wd(new THREE.CylinderGeometry(0.022, 0.025, 0.22, 6), m.clone().multiply(xf(0, 1.05, 0)));
      I(new THREE.OctahedronGeometry(0.05), m.clone().multiply(xf(0, 1.19, 0)), 1.6);
    };

    const spear = (x, z, s = 1, tx = R(-0.35, 0.35), tz = R(-0.35, 0.35)) => {
      const m = xf(x, -0.1, z, R(0, 6.3), tx, tz, s);
      Wd(new THREE.CylinderGeometry(0.022, 0.026, 2, 6).translate(0, 1, 0), m);
      I(
        hull([
          [-0.07, 2, 0],
          [0.07, 2, 0],
          [0, 2.38, 0],
          [0, 2.05, 0.02],
          [0, 2.05, -0.02],
          [0, 1.9, 0],
        ]),
        m,
        1.9,
      );
    };

    const axe = (x, z, s = 1) => {
      const m = xf(x, 0.55 * s, z, R(0, 6.3), R(-0.3, 0.3), 2.6 + R(-0.2, 0.2), s);
      Wd(new THREE.CylinderGeometry(0.024, 0.03, 1.1, 6), m);
      I(
        hull([
          [0.02, 0.5, 0.025],
          [0.02, 0.5, -0.025],
          [0.02, 0.28, 0.025],
          [0.02, 0.28, -0.025],
          [0.3, 0.62, 0],
          [0.34, 0.4, 0],
          [0.27, 0.14, 0],
        ]),
        m,
        1.8,
      );
    };

    const shield = (x, z, y = 0.05, rx = R(-0.12, 0.12), rz = R(-0.12, 0.12)) => {
      const m = xf(x, y, z, R(0, 6), rx, rz);
      Wd(new THREE.CylinderGeometry(0.43, 0.43, 0.045, 16), m);
      I(new THREE.TorusGeometry(0.43, 0.025, 5, 18).rotateX(Math.PI / 2), m, 1.4);
      I(
        new THREE.SphereGeometry(0.11, 8, 5, 0, 7, 0, 1.6),
        m.clone().multiply(xf(0, 0.02, 0)),
        1.7,
      );
    };

    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) {
        sword(GX + s * (2.1 + i * 0.12), -15.3 + i * 1.5, 1.12, R(-0.06, 0.06), R(-0.06, 0.06));
      }
    } // avenida de espadas hacia el portón

    for (const [x, z] of [
      [-9.4, -4.2],
      [9.6, 3.6],
      [-1.8, 10.8],
      [9.2, -8.4],
      [-9.8, 10.2],
      [3.6, -13.6],
    ]) {
      sword(x, z, 1.05);
      spear(x + R(-1, 1), z + R(-1, 1));
      axe(x + R(-1.3, 1.3), z + R(-1.3, 1.3));
      shield(x + R(-1, 1), z + R(-1, 1));

      if (rnd() < 0.6) {
        sword(x + R(-1.3, 1.3), z + R(-1.3, 1.3), 0.95, R(-0.45, 0.45), R(-0.45, 0.45));
      }
    }

    for (const [x, z] of [
      [-13.4, -6.2],
      [12.9, -5.2],
      [13.6, 8],
      [-5.8, -13.4],
    ]) {
      shield(x, z, 0.42, 1.25, 0);
    }
  }

  // cera derretida y repisas para velas; todo lo rompible se junta aquí
  const candleSpots = [];

  const cc = (x, z, n, sp = 0.32, y = 0) => {
    for (let i = 0; i < n; i++) {
      candleSpots.push([x + R(-sp, sp), y, z + R(-sp, sp), R(0.09, 0.34)]);
    }
  };

  cc(-18.35, -3.6, 5, 0.3);
  cc(-18.35, -1.4, 5, 0.3);
  cc(-15.4, -10.8, 4);
  cc(14.9, 3.2, 4);
  cc(-6.2, 15.4, 5);
  cc(15.0, -7.4, 4);
  cc(-2.5, -17.3, 4, 0.25);
  cc(6.5, -17.3, 4, 0.25);
  cc(-5, -17.4, 3, 0.2);
  cc(-8.9, -17.4, 3, 0.2);

  for (const [x, z] of COLS) {
    cc(x + 1.6, z + 0.2 + R(-0.4, 0.4), 2, 0.16);
  }

  cc(-17.6, 12.2, 5, 0.3);
  cc(-13.9, 8.2, 4);
  cc(10.6, 14.9, 3);
  const urnSpots = [];

  for (const [x, z, n] of [
    [-17.8, 9.4, 4],
    [-10.9, -8.2, 3],
    [17.9, 1.2, 4],
    [-11.3, 17.9, 4],
    [17.8, 15.3, 5],
    [9.4, -17.9, 4],
    [4.6, 18.4, 3],
    [13.8, -1.7, 3],
    [-17.6, -6.8, 2],
    [5.6, 14.6, 3],
    [-4.2, -10.4, 3],
    [18, -14.7, 3],
  ]) {
    for (let i = 0; i < n; i++) {
      urnSpots.push([x + R(-0.75, 0.75), z + R(-0.75, 0.75), R(0.8, 1.35)]);
    }
  }

  const skullSpots = [];

  for (const [x, z, n] of [
    [-14.2, 13.4, 7],
    [-12, 15.8, 6],
    [6.4, -6.2, 3],
    [-7.6, 5.6, 3],
    [10, 10.6, 4],
    [0, -10.6, 3],
    [16.8, 10.8, 3],
    [-10.6, -1.2, 3],
  ]) {
    for (let i = 0; i < n; i++) {
      skullSpots.push([x + R(-1.2, 1.2), z + R(-1.2, 1.2)]);
    }
  }

  const baked = []; // manchas y sombras de contacto: van dentro de la textura del suelo
  bag.build(scene, mats, {
    floor: { cast: false },
    glow: { cast: false },
    colGlow: { cast: false },
    swing: { cast: false },
  });
  const T3 = performance.now();

  // ── estandartes y tapices ──
  {
    const bm = (clothMat = weather(
      new THREE.MeshStandardMaterial({
        map: clothAtlas(),
        alphaTest: 0.45,
        side: 2,
        roughness: 0.93,
        color: 0xffffff,
      }),
      S,
      { cloth: 1, plain: 1 },
    ));
    const geos = [];

    const hang = (i, w, h, side, u, y, v) => {
      const g = new THREE.PlaneGeometry(w, h, 14, 18)
        .translate(0, -h / 2, 0)
        .applyMatrix4(wm(side, u, y, v));
      const n = g.attributes.position.count;
      const a = new Float32Array(n * 4);
      const t = g.attributes.uv;

      for (let k = 0; k < n; k++) {
        a.set([t.getX(k), t.getY(k), w, h], k * 4);
        t.setX(k, (i + 0.01 + t.getX(k) * 0.98) / 4);
      }

      g.setAttribute('aCl', new THREE.BufferAttribute(a, 4));
      geos.push(g);
      bag2.add(
        'iron',
        new THREE.CylinderGeometry(0.04, 0.04, w + 0.4, 6),
        wm(side, u, y + 0.02, v).multiply(xf(0, 0, 0, 0, 0, Math.PI / 2)),
        { grime: false, tint: 1.6 },
      );

      for (const s of [-1, 1]) {
        bag2.add(
          'iron',
          new THREE.ConeGeometry(0.075, 0.2, 6),
          wm(side, u, y + 0.02, v).multiply(xf(s * (w / 2 + 0.28), 0, 0, 0, 0, (-s * Math.PI) / 2)),
          { grime: false, tint: 1.6 },
        );
        bag2.add(
          'iron',
          new THREE.CylinderGeometry(0.025, 0.025, v, 4),
          wm(side, u, y + 0.02, v / 2).multiply(xf(s * w * 0.4, 0, 0, 0, Math.PI / 2)),
          { grime: false, tint: 1.4 },
        );
      }
    };

    const bag2 = Bag();
    hang(0, 1.2, 3, 0, -10.2, 4.15, 0.72);
    hang(1, 1.2, 3, 0, 11.2, 3.5, 0.72);
    hang(2, 1.75, 3.6, 0, 16.6, 3.9, 0.16);
    hang(0, 1.15, 2.9, 0, 5.75, 4.5, 0.55);
    hang(0, 1.15, 2.9, 0, -1.75, 4.5, 0.55);
    hang(0, 1.2, 3, 1, -8.3, 4.2, 0.72);
    hang(1, 1.2, 3, 1, 3.3, 4.2, 0.72);
    hang(3, 1.75, 3.6, 1, -6.55, 4.1, 0.16);
    hang(2, 1.6, 3.4, 1, 1.75, 4.1, 0.16);
    hang(0, 1.2, 2.9, 1, -17, 4, 0.72);
    hang(1, 1.1, 2.4, 1, 19, 2.6, 0.72);
    const b = new THREE.Mesh(mergeGeometries(geos), bm);
    b.receiveShadow = true;
    scene.add(b);
    bag2.build(scene, mats, { iron: { cast: false } });
  }

  // ── calcos: sello, sombras de contacto, grietas y sangre seca ──
  const radial = (stops) =>
    canvas(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);

      for (const [k, v] of stops) {
        g.addColorStop(k, v);
      }

      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
  const flatQ = (x, z, w, h = w, y = 0.006, ry = 0) =>
    new THREE.PlaneGeometry(w, h)
      .rotateX(-Math.PI / 2)
      .rotateY(ry)
      .translate(x, y, z);

  {
    const soft = radial([
      [0, 'rgba(0,0,0,.8)'],
      [0.55, 'rgba(0,0,0,.45)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    const cg = [];
    colliders.forEach((c) => {
      if (Math.abs(c.x) < 18.8 && c.z > -18) {
        cg.push(flatQ(c.x, c.z, c.r * 3.2));
      }
    });

    for (let u = -19; u <= 19; u += 2) {
      cg.push(flatQ(u, -19.9, 3.4, 1.7, 0.007), flatQ(-19.9, u, 1.7, 3.4, 0.007));
    }

    baked.push(
      new THREE.Mesh(
        mergeGeometries(cg),
        new THREE.MeshBasicMaterial({
          map: soft,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
        }),
      ),
    );
    const dg = [];

    const D = (i, x, z, s, a = R(0, 6.28)) => {
      const g = flatQ(x, z, s, s, 0.005 + dg.length * 0.00005, a);
      const u = g.attributes.uv;

      for (let k = 0; k < 4; k++) {
        u.setXY(
          k,
          ((i % 4) + 0.004 + u.getX(k) * 0.992) / 4,
          1 - ((i >> 2) + 1 - (0.004 + u.getY(k) * 0.992)) / 4,
        );
      }

      dg.push(g);
    };

    setSeed(77);

    const spot = (r0, r1) => {
      const a = R(0, 6.28);
      const r = R(r0, r1);
      return [clamp(Math.cos(a) * r, -18.5, 18.5), clamp(Math.sin(a) * r, -17, 18.5)];
    };

    for (let i = 0; i < 26; i++) {
      D(i % 8, ...spot(3, 22), R(1.8, 4.2));
    }

    D(0, 0, 0, 3.4);
    D(2, -12, 6.5, 5.5);
    D(3, 12, 7, 5);
    D(4, 5.5, -11.5, 5);

    for (let i = 0; i < 17; i++) {
      D(8 + (i % 4), ...spot(2.5, 19), R(1.1, 2.9));
    }

    for (let i = 0; i < 6; i++) {
      D(12, ...spot(3, 17), R(2.2, 3.6));
    }

    for (let i = 0; i < 12; i++) {
      D(14, ...spot(2, 19), R(1.3, 2.4));
    }

    for (let i = 0; i < 9; i++) {
      D(15, R(-17, -9), R(3, 11), R(1.8, 3.2), R(-0.5, 0.5));
    }

    for (const [x, z] of [
      [-13.8, -16.4],
      [-0.6, -17],
      [4.6, -17],
      [-17.8, -9],
      [-17.8, 4],
    ]) {
      D(13, x, z, 3.4);
    }

    const dm = new THREE.MeshStandardMaterial({
      map: (decalMap = decalAtlas()),
      transparent: true,
      depthWrite: false,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const d = new THREE.Mesh(mergeGeometries(dg), dm);
    baked.push(d);
  }

  {
    // zona inundada: lámina de agua somera con ondas (y anillos alrededor del héroe)
    // Barata a propósito: sin las luces reales de la sala ni ruido calculado por píxel (2 lecturas de textura + 4 goteras). El suelo de debajo ya recibe luz y sombras.
    const l0 = sites[4];
    const l1 = sites[1];
    const water = new THREE.ShaderMaterial({
      name: 'agua',
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      uniforms: {
        uT: time,
        uHero: hero,
        uDr: S.uDr,
        tN: S.tN,
        uL: { value: [l0, l1] },
        uM: { value: V3(-0.42, 0.8, -0.43).normalize() },
        ...WU,
      },
      vertexShader:
        'varying vec3 vW;varying vec2 vQ;void main(){vQ=uv*2.-1.;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
      fragmentShader: `uniform float uT;uniform vec3 uHero,uL[2],uM;uniform vec4 uDr[${ND}];uniform sampler2D tN;varying vec3 vW;varying vec2 vQ;${CAUSTIC}${MIRROR}${RIPPLE_WATER}
      void main(){vec2 p=vW.xz;float sh=1.-(length(vQ)*1.3+(texture2D(tN,p*.055).r-.5)*.9);if(sh<=0.)discard;
        vec4 a=texture2D(tN,p*.115+vec2(uT*.011,-uT*.007)),b=texture2D(tN,p.yx*.23+vec2(-uT*.013,uT*.010));
        vec2 g=(a.rg-.5)*.16+(b.gr-.5)*.12;float foam=0.;
        vec2 d=p-uHero.xz;float r2=dot(d,d);if(r2<9.){float r=sqrt(r2),ring=sin(r*11.-uT*7.)*exp(-r*1.3)*smoothstep(.15,.5,r);g+=d/(r+.001)*ring*.35;foam=max(0.,ring)*.35;}
        g+=rip(p)*.55;
        vec3 N=normalize(vec3(g.x,1.,g.y)),V=normalize(cameraPosition-vW),R=reflect(-V,N);
        float F=.03+.97*pow(1.-max(0.,dot(N,V)),4.);
        vec3 c=vec3(.0035,.0075,.012)+vec3(.012,.028,.045)+mix(vec3(.05,.075,.12),vec3(.02,.03,.05),smoothstep(.2,.9,R.y))*(F*2.2+.10+.45*(a.g*b.r-.22));
        c+=vec3(.42,.58,.85)*pow(max(0.,dot(R,uM)),260.)*.45;
        for(int i=0;i<2;i++){vec3 L=uL[i]-vW;float D=dot(L,L);c+=vec3(1.,.42,.12)*(pow(max(0.,dot(R,L*inversesqrt(D))),24.)*9./(6.+D)+.10/(4.+D));}
        c+=caustic(p+g*2.)*vec3(.05,.085,.12)+mirror(p,g*.10)*(.24+.76*F);
        c+=vec3(.12,.2,.28)*(foam+smoothstep(.07,.015,sh)*.22);
        gl_FragColor=vec4(c,smoothstep(0.,.05,sh)*(.5+.3*smoothstep(.05,.45,sh)));}`,
    });
    const wg = new THREE.CircleGeometry(1, 40)
      .rotateX(-Math.PI / 2)
      .scale(WATER.rx * 1.3, 1, WATER.rz * 1.3)
      .translate(WATER.x, 0.014, WATER.z);
    const wmesh = new THREE.Mesh(wg, water);
    wmesh.name = 'agua';
    wmesh.renderOrder = 1;
    scene.add(wmesh);
  }

  // claro de luna difuso sobre el círculo central
  {
    const moonPool = new THREE.Mesh(
      flatQ(0, 0, 19, 19, 0.018),
      new THREE.MeshBasicMaterial({
        map: radial([
          [0, 'rgba(90,125,200,1)'],
          [0.45, 'rgba(60,90,160,.6)'],
          [1, 'rgba(0,0,0,0)'],
        ]),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.07,
      }),
    );
    moonPool.renderOrder = 2;
    scene.add(moonPool);
  }

  // ── haces de luna ──
  {
    const pos = [];
    const uv = [];
    const patchG = [];

    const quad = (a, b, c, d, u0) => {
      pos.push(
        ...a.toArray(),
        ...b.toArray(),
        ...c.toArray(),
        ...a.toArray(),
        ...c.toArray(),
        ...d.toArray(),
      );
      uv.push(u0, 1, u0 + 1, 1, u0 + 1, 0, u0, 1, u0 + 1, 0, u0, 0);
    };

    for (const [side, u, y] of grates) {
      const at = (du, yy, v) => (side === 0 ? V3(u + du, yy, -20 + v) : V3(-20 + v, yy, u - du));
      const top = [
        at(-0.7, y + 0.6, 0.28),
        at(0.7, y + 0.6, 0.28),
        at(0.7, y - 0.6, 0.28),
        at(-0.7, y - 0.6, 0.28),
      ];
      const bot = [at(0.3, 0, 3), at(2.9, 0, 3.4), at(2.6, 0, 6), at(0, 0, 5.6)];

      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4;
        quad(top[k], top[j], bot[j], bot[k], k);
      }

      quad(
        top[0].clone().lerp(top[3], 0.5),
        top[1].clone().lerp(top[2], 0.5),
        bot[1].clone().lerp(bot[2], 0.5),
        bot[0].clone().lerp(bot[3], 0.5),
        7.5,
      );
      const c = at(1.45, 0, 4.5);
      patchG.push(flatQ(c.x, c.z, 3.6, 4, 0.012, side ? 1.1 : 0.5));
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const shaft = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uT: time, tN: S.tN },
        transparent: true,
        depthWrite: false,
        side: 2,
        forceSinglePass: true,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform float uT;uniform sampler2D tN;varying vec2 v;
      void main(){float x=fract(v.x);float e=smoothstep(0.,.3,x)*smoothstep(1.,.7,x);
      float st=texture2D(tN,vec2(v.x*.9+uT*.005,v.y*.08)).r*texture2D(tN,vec2(v.x*2.4-uT*.009,v.y*.16+uT*.004)).g;
      float a=e*(.25+2.6*st*st)*smoothstep(0.,.3,v.y)*(.35+.65*v.y);
      gl_FragColor=vec4(vec3(.34,.5,.82)*a*.13,1.);}`,
      }),
    );
    shaft.renderOrder = 5;
    scene.add(shaft);
    const patch = canvas(256, 256, (c) => {
      const g2 = c.createRadialGradient(128, 128, 20, 128, 128, 126);
      g2.addColorStop(0, 'rgba(150,185,255,.8)');
      g2.addColorStop(0.6, 'rgba(120,160,240,.35)');
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g2;
      c.fillRect(0, 0, 256, 256);
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = 'rgba(0,0,0,.8)';

      for (let i = 0; i < 5; i++) {
        c.fillRect(42 + i * 38, 0, 9, 256);
      }

      c.fillRect(0, 118, 256, 10);
    });
    const pm = new THREE.Mesh(
      mergeGeometries(patchG),
      new THREE.MeshBasicMaterial({
        map: patch,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.15,
      }),
    );
    pm.renderOrder = 2;
    scene.add(pm);
  }

  // ── claraboya: haz de luna sobre el sello ──
  {
    const g = new THREE.CylinderGeometry(3.1, 5.6, 11, 28, 1, true).translate(-1.6, 5.4, 1.4);

    {
      const p = g.attributes.position;

      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < 1) {
          p.setX(i, p.getX(i) + 1.6);
          p.setZ(i, p.getZ(i) - 1.4);
        } else {
          p.setX(i, p.getX(i) - 1.6);
          p.setZ(i, p.getZ(i) + 1.4);
        }
      }

      g.computeVertexNormals();
    }

    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: S,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: 2,
        forceSinglePass: true,
        vertexShader:
          'varying vec2 v;varying vec3 n,e;void main(){v=uv;n=normal;e=cameraPosition-position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'uniform float uT;uniform sampler2D tN;varying vec2 v;varying vec3 n,e;void main(){vec3 q=normalize(vec3(e.x,0.,e.z));float f=abs(dot(normalize(vec3(n.x,0.,n.z)),q));float s=texture2D(tN,vec2(v.x*2.+uT*.006,v.y*.12)).b*texture2D(tN,vec2(v.x*5.-uT*.009,v.y*.2+uT*.01)).g;gl_FragColor=vec4(vec3(.46,.58,.86)*f*f*smoothstep(0.,.35,v.y)*smoothstep(1.,.55,v.y)*(.25+2.4*s)*.034,1.);}',
      }),
    );
    m.renderOrder = 5;
    scene.add(m);
  }

  // ── niebla baja: se aparta y deja surco al paso del jugador ──
  {
    const mist = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40, 72, 72).rotateX(-Math.PI / 2).translate(0, 0.32, 0),
      new THREE.ShaderMaterial({
        uniforms: S,
        transparent: true,
        depthWrite: false,
        // la estela del jugador y las zonas se resuelven por vértice; por píxel solo quedan dos lecturas
        vertexShader: `uniform vec3 uHero;uniform vec4 uTr[8];varying vec2 p;varying float aK;void main(){vec3 w=position;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);float clr=smoothstep(.7,2.9,length(w.xz-uHero.xz));vec2 push=vec2(0.);
      for(int i=0;i<8;i++){vec2 d=w.xz-uTr[i].xy;float l=length(d),k=uTr[i].w*smoothstep(2.1,.2,l);clr*=1.-.85*k;push+=d/(l+.2)*k*.05;}
      p=w.xz-push*8.;
      float zone=max(smoothstep(10.,3.,length(w.xz-vec2(13.,-13.))),smoothstep(10.,3.,length(w.xz-vec2(-15.,14.))));
      float edge=smoothstep(11.,19.,max(abs(w.x),abs(w.z)));aK=(.055+.20*zone+.10*edge)*clr;}`,
        fragmentShader: `uniform float uT;uniform sampler2D tN;varying vec2 p;varying float aK;void main(){if(aK<.004)discard;float a=texture2D(tN,p*.045+vec2(uT*.006,uT*.002)).r;float b=texture2D(tN,p*.09-vec2(uT*.004,uT*.009)).g;
      float m=smoothstep(.44,.70,(a+b)*.5);
      gl_FragColor=vec4(.085,.098,.12,m*aK);}`,
      }),
    );
    mist.renderOrder = 3;
    scene.add(mist);
  }

  // ── fuego, brasas, motas ──
  {
    const fg = [];

    const flame = (x, y, z, w, h, ph) => {
      const g = new THREE.PlaneGeometry(1, 1);
      g.translate(0, 0.5, 0);
      const c = [];
      const s = [];

      for (let k = 0; k < 4; k++) {
        c.push(x, y, z);
        s.push(w, h, ph);
      }

      g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3));
      g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3));
      fg.push(g);
    };

    braziers.forEach((b, i) => {
      for (const [ox, oz, w, h, ph] of [
        [0, 0, 1.15, 1.55, 0],
        [0.17, 0.08, 0.7, 1.05, 3.1],
        [-0.18, -0.06, 0.65, 0.95, 5.7],
      ]) {
        flame(b.x + ox, 1.12, b.z + oz, w, h, ph + i * 7);
      }
    });

    for (let i = 0; i < 9; i++) {
      flame(R(PIT.x0 + 0.6, PIT.x1 - 0.6), 0, R(-19.6, -18.3), R(0.5, 0.9), R(0.5, 1.1), R(0, 20));
    }

    const flames = new THREE.Mesh(
      mergeGeometries(fg),
      (flameMat = new THREE.ShaderMaterial({
        uniforms: { uT: time },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec3 aC,aS;varying vec2 v;varying float ph;
      void main(){v=uv;ph=aS.z;vec3 d=cameraPosition-aC;vec3 r=normalize(vec3(d.z,0.,-d.x));
      vec3 p=aC+r*position.x*aS.x+vec3(0.,position.y*aS.y,0.)+normalize(vec3(d.x,0.,d.z))*.25;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: `uniform float uT;varying vec2 v;varying float ph;${NOISE}
      void main(){vec2 p=v;float n=fbm(vec2(p.x*3.+ph,p.y*2.6-uT*2.6));float n2=fbm(vec2(p.x*7.-ph,p.y*5.-uT*4.3));
      p.x+=(n-.5)*.55*p.y;float w=(1.-p.y)*.62*smoothstep(0.,.18,p.y)+.04;
      float d=1.-abs(p.x-.5)/w;float a=clamp(d*1.6+(n2-.55)*1.9-p.y*.75,0.,1.)*smoothstep(1.,.75,v.y);
      vec3 c=mix(vec3(.55,.04,.005),vec3(1.,.34,.03),smoothstep(.1,.55,a));c=mix(c,vec3(1.,.82,.4),smoothstep(.65,1.,a));
      gl_FragColor=vec4(c*a*1.05,1.);}`,
      })),
    );
    flames.frustumCulled = false;
    flames.renderOrder = 6;
    scene.add(flames);

    // brasas (ancladas a cada fuego) y motas (siguen al héroe envolviéndose en una caja)
    const NE = 420;
    const NM = 380;
    const N = NE + NM;
    const pos = new Float32Array(N * 3);
    const s = new Float32Array(N * 4);

    for (let i = 0; i < N; i++) {
      if (i < NE) {
        const b = i % 10 < 8 ? braziers[i % 8] : null;
        pos.set(
          b
            ? [b.x + R(-0.35, 0.35), 1.3, b.z + R(-0.35, 0.35)]
            : [R(PIT.x0 + 0.3, PIT.x1 - 0.3), 0.15, R(-19.7, -18)],
          i * 3,
        );
        s.set([rnd(), R(0.25, 0.6), R(1.6, 3.6), 0], i * 4);
      } else {
        pos.set([R(0, 26), R(0.2, 4.5), R(0, 26)], i * 3);
        s.set([rnd(), 0, R(0.2, 0.6), 1], i * 4);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
    const pts = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uT: time, uP: pix, uHero: hero },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `uniform float uT,uP;uniform vec3 uHero;attribute vec4 aS;varying vec3 c;
      void main(){float k=fract(aS.x+uT*aS.y);vec3 p=position;float sz;
      if(aS.w<.5){p.y+=k*aS.z;p.x+=sin(k*7.+aS.x*40.)*.3*k;p.z+=cos(k*9.+aS.x*23.)*.3*k;sz=.055*(1.-k*.6);c=mix(vec3(4.,1.5,.25),vec3(1.2,.1,0.),k)*(1.-k);}
      else{p.xz=mod(p.xz-uHero.xz+vec2(uT*.08,uT*.05),26.)-13.+uHero.xz;
        p+=vec3(sin(uT*aS.z+aS.x*30.),sin(uT*aS.z*.7+aS.x*11.),cos(uT*aS.z*.9+aS.x*17.))*.35;sz=.032;c=vec3(.2,.3,.5)*(.5+.5*sin(uT*1.3+aS.x*60.));}
      vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.5,sz*projectionMatrix[1][1]*uP/-m.z);}`,
        fragmentShader:
          'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*smoothstep(1.,.2,d),1.);}',
      }),
    );
    pts.frustumCulled = false;
    pts.renderOrder = 6;
    scene.add(pts);
  }

  // ── polvo del techo ──
  const DN = 900;
  const dPos = new Float32Array(DN * 3);
  const dA = new Float32Array(DN * 3).fill(-100);
  const dGeo = new THREE.BufferGeometry();
  const dPosA = new THREE.BufferAttribute(dPos, 3).setUsage(THREE.DynamicDrawUsage);
  const dAA = new THREE.BufferAttribute(dA, 3).setUsage(THREE.DynamicDrawUsage);
  dGeo.setAttribute('position', dPosA);
  dGeo.setAttribute('aS', dAA);
  const dust = new THREE.Points(
    dGeo,
    new THREE.ShaderMaterial({
      uniforms: { uT: time, uP: pix },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float uT,uP;attribute vec3 aS;varying float a;
    void main(){float t=uT-aS.x;vec3 p=position;p.y-=aS.y*t+2.2*t*t;a=step(0.,t)*step(t,2.2)*smoothstep(0.,.15,t)*.75;
    if(p.y<.03){a*=max(0.,1.-(.03-p.y)*1.5);p.y=.03;}
    vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=aS.z*projectionMatrix[1][1]*uP/-m.z*step(.001,a);}`,
      fragmentShader:
        'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.13,.115,.098,a*.8*smoothstep(1.,.1,d));}',
    }),
  );
  dust.frustumCulled = false;
  dust.renderOrder = 7;
  scene.add(dust);
  let dHead = 0;
  let dEnd = -1;
  dust.visible = false;

  function shakeDust(amount = 1) {
    const streams = Math.round(2 + amount * 6);
    const t = time.value;
    const p = hero.value;

    for (let k = 0; k < streams; k++) {
      const x = clamp(p.x + (Math.random() - 0.5) * 14, -19.5, 19.5);
      const z = clamp(p.z + (Math.random() - 0.5) * 14, -19.5, 19.5);
      const n = 12 + ((amount * 20) | 0);
      const t0 = t + Math.random() * 0.3;
      const y = 4.2 + Math.random();

      for (let i = 0; i < n; i++) {
        const j = dHead * 3;
        dHead = (dHead + 1) % DN;
        dPos[j] = x + (Math.random() - 0.5) * 0.35;
        dPos[j + 1] = y + Math.random() * 0.5;
        dPos[j + 2] = z + (Math.random() - 0.5) * 0.35;
        dA[j] = t0 + Math.random() * 0.5;
        dA[j + 1] = 0.4 + Math.random() * 1.2;
        dA[j + 2] = 0.04 + Math.random() * (i % 9 ? 0.06 : 0.24);
      }
    }

    dPosA.needsUpdate = dAA.needsUpdate = true;
    dEnd = t + 3.2;
    dust.visible = true;
  }

  // ── vida ──
  setSeed(5150);
  const runes = [];

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    runes.push([Math.cos(a) * 7.35, Math.sin(a) * 7.35, 1.05, -a - Math.PI / 2]);
  }

  const freeAt = (x, z, m) =>
    colliders.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + m) &&
    !(x > PIT.x0 - 1 && x < PIT.x1 + 1 && z < PIT.z1 + 1);

  for (let k = 0; runes.length < 58 && k < 900; k++) {
    const x = R(-18.2, 18.2);
    const z = R(-17.4, 18.2);

    if (
      Math.hypot(x, z) < 8.6 ||
      !freeAt(x, z, 0.7) ||
      runes.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.1)
    ) {
      continue;
    }

    runes.push([x, z, R(0.8, 1.35), (Math.floor(R(0, 4)) * Math.PI) / 2 + R(-0.2, 0.2)]);
  }

  const tufts = [];

  for (const [x, z, sp, n] of [
    [-15.5, 7, 3.6, 130],
    [-17.5, 14.5, 3, 40],
    [9.5, -9.5, 2.4, 45],
    [17.5, -17, 2, 30],
    [18.6, 12, 2.4, 35],
    [-10.5, 3.5, 2, 25],
  ]) {
    for (let i = 0; i < n; i++) {
      const q = x + R(-sp, sp) * (rnd() + 0.35);
      const w = z + R(-sp, sp) * (rnd() + 0.35);

      if (Math.abs(q) < 19.6 && Math.abs(w) < 19.6 && freeAt(q, w, -0.15)) {
        tufts.push([q, w, R(0.7, 1.35)]);
      }
    }
  }

  for (const [x, z] of COLS) {
    for (let i = 0; i < 9; i++) {
      const a = R(0, 6.28);
      tufts.push([x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, R(0.5, 1)]);
    }
  }

  for (let i = 0; i < 90; i++) {
    const a = R(-19, 19);
    const e = R(18.7, 19.7);
    tufts.push(rnd() < 0.5 ? [e, a, R(0.5, 1.2)] : [a, e, R(0.5, 1.2)]);
  }

  const boneGeo = (() => {
    const p = (g, c) => {
      g = g.index ? g.toNonIndexed() : g;
      g.deleteAttribute('uv');
      const n = g.attributes.position.count;
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n).fill(c).flat(), 3));
      return g;
    };

    const t = [0.25, 0.21, 0.15];
    const d = [0.02, 0.015, 0.012];
    return mergeGeometries([
      p(new THREE.SphereGeometry(0.14, 10, 8).scale(0.92, 0.95, 1.12).translate(0, 0.04, 0), t),
      p(new THREE.BoxGeometry(0.13, 0.1, 0.1).translate(0, -0.06, 0.11), t),
      ...[-1, 1].map((s) =>
        p(new THREE.SphereGeometry(0.038, 6, 5).translate(s * 0.052, 0.03, 0.135), d),
      ),
      p(new THREE.TetrahedronGeometry(0.025).translate(0, -0.01, 0.16), d),
    ]);
  })();
  const perches = [
    [-12, 7.2, -7],
    [4.6, 0.05, 9.2],
    [-6, 6.6, -12],
    [20.35, 0.5, 5],
    [-5.6, 0.05, -7.4],
    [12, 5.4, -3.5],
    [9.6, 0.05, 6.4],
    [6.4, 0.5, 20.35],
    [-9, 0.05, 1.8],
    [2.2, 0.05, -11.4],
    [12, 6.8, 7],
    [-3.4, 0.05, 14.8],
    [15.2, 2.0, -13.7],
    [-18.2, 5.2, -4.4],
    [12.6, 0.05, 1.4],
    [-13.6, 0.05, 11.6],
  ];
  const dens = [
    [-17.6, 17.6],
    [-8.8, 18.6],
    [-1.2, 18.7],
    [9, 18.6],
    [17.8, 17.8],
    [18.7, 6.4],
    [18.6, -3.4],
    [18.2, -8.8],
    [-14.4, 3.2],
    [-17.6, -11.2],
    [-9.6, -15.4],
    [-10, -10],
    [11.6, 5],
    [-13.8, 5],
  ].filter((d) => freeAt(d[0], d[1], 0.15));
  const drips = [
    [12.2, -11.4],
    [15.8, -9.8],
    [10.4, -13.6],
    [17.2, -15],
    [3.9, -14.6],
    [-8.6, -3.1],
    [-3.3, 8.8],
    [9.2, 1.4],
  ];
  const life = createLife({
    scene,
    S,
    tex,
    colliders,
    runes,
    seal: sealTex(),
    sites,
    candleSpots,
    urnSpots,
    skullSpots,
    perches,
    dens,
    drips,
    tufts,
    boneGeo,
  });

  // ── luces: nº fijo (3 de fuego + 3 de pool) para no recompilar shaders ──
  const hemi = new THREE.HemisphereLight(0x6e7f9e, 0x3c2a20, 1.15);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xa9c2f0, 1.9);
  const SH = 15;
  const mDir = V3(-5.6, 14, -4.8).normalize(); // la misma que los rayos de ventanas y claraboyas
  const mR = V3(0, 1, 0).cross(mDir).normalize();
  const mU = mDir.clone().cross(mR);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera;
  sc.left = -SH;
  sc.right = SH;
  sc.top = SH;
  sc.bottom = -SH;
  sc.near = 2;
  sc.far = 48;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);
  scene.userData.moon = moon;
  const fires = [0, 1, 2].map(() => {
    const l = new THREE.PointLight(0xff8c42, 0, 19, 1.6);
    return { l, site: -1, w: 0 };
  }); // solo marcan la bruma encendida; la luz va horneada

  // Caché de sombra: lo inmóvil se dibuja UNA vez en un mapa que cubre toda la sala; cada fotograma se copia el recorte alineado al texel y solo se añaden los objetos móviles.
  let statics = [];
  let shN = 2048;
  let shP = false;
  scene.traverse((o) => {
    if (o.isMesh && o.layers.isEnabled(5)) {
      statics.push(o);
    }
  });
  let cache = null;
  let cached = false;
  let texel = 1;
  let offX = 0;
  let offY = 0;

  function setShadowQuality(n, point, force) {
    shN = n;
    shP = point;
    cached = n <= 2048;
    moon.shadow.radius = (2.6 * n) / 2048;
    texel = (2 * SH) / n;

    if (moon.shadow.mapSize.x !== n || !moon.shadow.map) {
      moon.shadow.mapSize.set(n, n);
      moon.shadow.map?.dispose();
      moon.shadow.map?.depthTexture?.dispose();
      moon.shadow.map = null;
    }

    for (const m of statics) {
      m.castShadow = !cached;
    }

    if (cached && cache?.width === 2 * n && !force) {
      return;
    }

    const keep = force && cached && cache?.width === 2 * n;

    if (!keep) {
      cache?.depthTexture.dispose();
      cache?.dispose();
      cache = null;
    }

    if (!cached) {
      return;
    }

    const dt = keep
      ? cache.depthTexture
      : new THREE.DepthTexture(2 * n, 2 * n, THREE.UnsignedIntType);
    dt.compareFunction = THREE.LessEqualCompare; // mismo formato que el mapa de three

    if (!keep) {
      cache = new THREE.WebGLRenderTarget(2 * n, 2 * n, {
        format: THREE.RedFormat,
        depthTexture: dt,
        generateMipmaps: false,
      });
    }

    const cam = new THREE.OrthographicCamera(-2 * SH, 2 * SH, 2 * SH, -2 * SH, sc.near, sc.far);
    cam.position.copy(mDir).multiplyScalar(24);
    cam.lookAt(0, 0, 0);
    cam.layers.set(5);
    const old = renderer.getRenderTarget();
    const au = renderer.shadowMap.autoUpdate;
    const bg = scene.background;
    const en = scene.environment;
    const ov = scene.overrideMaterial;
    const dm = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    renderer.shadowMap.autoUpdate = false;
    scene.background = null;
    scene.overrideMaterial = dm;
    renderer.setRenderTarget(cache);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(old);
    renderer.shadowMap.autoUpdate = au;
    scene.background = bg;
    scene.environment = en;
    scene.overrideMaterial = ov;
    dm.dispose();
  }

  scene.userData.setShadowQuality = setShadowQuality;
  const gvp = moon.shadow.getViewport;

  moon.shadow.getViewport = function (i) {
    const map = moon.shadow.map;

    if (cached && cache && map && renderer.getRenderTarget() === map) {
      const gl = renderer.getContext();
      const n = map.width;
      const src = renderer.properties.get(cache).__webglFramebuffer;
      const dst = renderer.properties.get(map).__webglFramebuffer;
      const x0 = Math.max(0, offX);
      const y0 = Math.max(0, offY);
      const x1 = Math.min(cache.width, offX + n);
      const y1 = Math.min(cache.height, offY + n);

      if (src && dst && x1 > x0 && y1 > y0) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
        gl.blitFramebuffer(
          x0,
          y0,
          x1,
          y1,
          x0 - offX,
          y0 - offY,
          x1 - offX,
          y1 - offY,
          gl.DEPTH_BUFFER_BIT,
          gl.NEAREST,
        );
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, dst);
      }
    }

    return gvp.call(this, i);
  };

  const score = new Float32Array(sites.length);
  const want = [-1, -1, -1];

  function assignFires(dt, snap) {
    const p = hero.value;

    for (let i = 0; i < sites.length; i++) {
      score[i] = Math.hypot(sites[i].x - p.x + 1.5, sites[i].z - p.z + 1.5); // sesgo hacia arriba de pantalla

      for (let j = 0; j < 3; j++) {
        if (fires[j].site === i) {
          score[i] -= 1.5;
        }
      } // histéresis
    }

    for (let k = 0; k < 3; k++) {
      let best = 0;

      for (let i = 1; i < sites.length; i++) {
        if (score[i] < score[best]) {
          best = i;
        }
      }

      want[k] = best;
      score[best] = 1e9;
    }

    for (let j = 0; j < 3; j++) {
      const f = fires[j];

      if (f.site >= 0 && (want[0] === f.site || want[1] === f.site || want[2] === f.site)) {
        f.w = snap ? 1 : Math.min(1, f.w + dt * 2.5);
      } else {
        f.w = snap ? 0 : Math.max(0, f.w - dt * 2.5);

        if (f.w === 0) {
          for (let k = 0; k < 3; k++) {
            const s = want[k];

            if (fires[0].site !== s && fires[1].site !== s && fires[2].site !== s) {
              f.site = s;
              f.l.position.copy(sites[s]);

              if (snap) {
                f.w = 1;
              }

              break;
            }
          }
        }
      }
    }
  }

  const pool = [0, 1].map(() => {
    const l = new THREE.PointLight(0xffffff, 0, 9, 1.8);
    scene.add(l);
    return { l, t: 0, dur: 1, i: 0 };
  });
  const air = (scene.userData.air = [...fires, ...pool].map((f, i) => ({
    p: f.l.position,
    c: f.l.color,
    k: 0,
    r: i < 3 ? 6.5 : 4.5,
  })));

  function pulseLight(pos, color, intensity = 20, dur = 0.3) {
    let s = pool[0];

    for (const p of pool) {
      if (p.t / p.dur < s.t / s.dur) {
        s = p;
      }
    }

    s.l.position.copy(pos);

    if (s.l.position.y < 0.6) {
      s.l.position.y = 0.6;
    }

    s.l.color.set(color);
    s.i = intensity;
    s.t = s.dur = Math.max(0.02, dur);
    s.l.intensity = intensity;

    if (pos.y < 3 && arena.visible) {
      life.light(pos.x, pos.z, s.l.color, Math.min(1.2, intensity * 0.035), 1.6 + intensity * 0.05);
    }
  }

  const eCol = {};

  for (const k in EL) {
    eCol[k] = new THREE.Color(EL[k].color);
  }

  const eDef = new THREE.Color(0x59c8ff);
  const hv = V3(0, 0, 0);

  /** enciende runas, espanta cuervos y rompe objetos frágiles. strength 0..2 */
  /** en las mazmorras responde el decorado de la sala */
  let reactElsewhere = null;
  let strikeElsewhere = null;

  function react(pos, element, strength = 1) {
    if (!arena.visible) {
      reactElsewhere?.(pos, strength);
      return;
    }

    life.light(pos.x, pos.z, eCol[element] || eDef, 0.7 + strength * 0.9, 2.2 + strength * 2.2);

    if (strength > 0.5) {
      life.scare(pos.x, pos.z, 5 + strength * 4);
    }

    if (strength >= 0.8) {
      hv.copy(pos);
      hv.y = 0;
      life.hitProps(hv, 0.8 + strength * 0.8);
    }
  }

  // gradación por zonas: frío húmedo en el agua, ceniza en el osario, brasa junto al foso, verdor en las raíces
  const Z = (x, z, r, lift, mid, gain, sat) => ({
    x,
    z,
    r,
    lift: V3(...lift),
    mid: V3(...mid),
    gain: V3(...gain),
    sat,
  });
  const base = Z(0, 0, 0, [-0.004, 0.002, 0.013], [1.02, 1.0, 0.985], [1.05, 1, 0.93], 1);
  const zonesG = [
    Z(13.5, -13, 9, [-0.01, 0.006, 0.018], [0.93, 1.03, 1.05], [1, 1.02, 1], 0.92),
    Z(-14.5, 14.5, 9, [0.002, 0.003, 0.008], [1.02, 1.01, 0.95], [1.04, 1, 0.92], 0.82),
    Z(-12.5, -15, 8, [0.008, -0.001, 0.006], [1.07, 0.99, 0.92], [1.08, 0.99, 0.88], 1.06),
    Z(-15, 6, 6.5, [-0.004, 0.006, 0.008], [0.99, 1.04, 0.93], [1.03, 1.02, 0.9], 0.98),
  ];
  const grade = (scene.userData.grade = {
    lift: base.lift.clone(),
    mid: base.mid.clone(),
    gain: base.gain.clone(),
    sat: 1,
  });
  const gt = { lift: V3(0, 0, 0), mid: V3(0, 0, 0), gain: V3(0, 0, 0), sat: 1 };
  const arena = new THREE.Group();
  arena.name = 'arena';

  function updGrade(dt) {
    gt.lift.copy(base.lift);
    gt.mid.copy(base.mid);
    gt.gain.copy(base.gain);
    gt.sat = base.sat;

    if (arena.visible) {
      for (const q of zonesG) {
        const w = sm(q.r, q.r * 0.35, Math.hypot(hero.value.x - q.x, hero.value.z - q.z));

        if (w > 0) {
          gt.lift.lerp(q.lift, w);
          gt.mid.lerp(q.mid, w);
          gt.gain.lerp(q.gain, w);
          gt.sat += (q.sat - gt.sat) * w;
        }
      }
    }

    const k = dt > 0 ? 1 - Math.exp(-dt * 1.6) : 1;
    grade.lift.lerp(gt.lift, k);
    grade.mid.lerp(gt.mid, k);
    grade.gain.lerp(gt.gain, k);
    grade.sat += (gt.sat - grade.sat) * k;
  }

  const size = new THREE.Vector2();
  const c3 = V3(0, 0, 0);
  const spawnPoints = [];

  for (const [x, z] of [
    [-8, -8],
    [0, -14],
    [8.5, -6],
    [15.5, 1],
    [15.5, -9.4],
    [8.5, 7],
    [1, 14.5],
    [-8, 8],
    [-15, 11.5],
    [-15.5, 0],
    [10, 17],
    [-9, -15],
  ]) {
    spawnPoints.push(V3(x, 0, z));
  }

  let first = true;

  function update(t, dt = 0, playerPos) {
    time.value = t;

    if (playerPos) {
      hero.value.copy(playerPos);
    }

    renderer.getDrawingBufferSize(size);
    pix.value = size.y * 0.5;
    // sombra lunar: sigue al héroe en pasos de un texel (sin parpadeo); plano de luz fijo para que la caché encaje
    c3.set(hero.value.x - 1.5, 0, hero.value.z - 1.5);
    const a = Math.round(c3.dot(mR) / texel);
    const b = Math.round(c3.dot(mU) / texel);
    offX = Math.round(SH / texel) + a;
    offY = Math.round(SH / texel) + b;
    moon.target.position
      .set(0, 0, 0)
      .addScaledVector(mR, a * texel)
      .addScaledVector(mU, b * texel);
    moon.position.copy(moon.target.position).addScaledVector(mDir, 24);
    moon.target.updateMatrixWorld();
    assignFires(dt, first);
    updGrade(first ? 0 : dt);
    first = false;

    for (let j = 0; j < 3; j++) {
      const f = fires[j];
      const o = f.site * 17.3;
      const k =
        0.86 +
        0.09 * Math.sin(t * 11 + o) +
        0.06 * Math.sin(t * 23.7 + o * 2) +
        0.05 * Math.sin(t * 5.3 + o);
      f.l.intensity = 60 * k * f.w;
      air[j].k = 0.03 * k * f.w;
    }

    for (let j = 0; j < pool.length; j++) {
      const s = pool[j];

      if (s.t > 0) {
        s.t = Math.max(0, s.t - dt);
        const k = s.t / s.dur;
        s.l.intensity = s.i * k * k;
      }

      air[3 + j].k = s.l.intensity * 0.0011;
    }

    if (arena.visible) {
      life.update(t, dt, hero.value);
    }

    if (dust.visible && t > dEnd) {
      dust.visible = false;
    }
  }

  setShadowQuality(2048, false);
  update(0, 0);
  first = true;

  {
    const fl = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (o.isMesh && o.material === mats.floor) {
        fl.push(o);
      }
    });
    homeFloor = bakeFloor(renderer, fl, S, floorSize(), baked, null, 40, tex.slab);
  }

  // todo lo de esta sala cuelga de un grupo: la mazmorra lo apaga entero y pone el suyo
  for (const o of scene.children.slice()) {
    if (!o.isLight && o !== dust && o !== moon.target) {
      arena.add(o);
    }
  }

  scene.add(arena);
  const home = {
    sites: sites.slice(),
    colliders: colliders.slice(),
    statics,
    mask: S.tMk.value,
    base: {
      lift: base.lift.clone(),
      mid: base.mid.clone(),
      gain: base.gain.clone(),
      sat: base.sat,
    },
    hemi: hemi.color.clone(),
    hemiI: hemi.intensity,
    moon: moon.color.clone(),
    moonI: moon.intensity,
  };
  const homeLight = {
    ext: 41,
    hx: 20,
    hz: 20,
    lamps: home.sites.map((s, i) => ({
      x: s.x,
      y: s.y,
      z: s.z,
      c: 0xff8238,
      i: i === home.sites.length - 1 ? 6 : 7,
      r: 14,
    })),
    gobos: [{ x: 0, z: 0, w: 15, l: 15, t: 3, c: 0x8fb0ff, i: 1.1, s: 0.6 }],
    cols: home.colliders
      .slice()
      .sort((a, b) => b.r - a.r)
      .slice(0, 48)
      .map((c) => ({ x: c.x, z: c.z, r: c.r, h: c.h ?? 4 })),
  };
  bakeLight(renderer, homeLight);

  /** cambia de escenario. d=null vuelve a la sala de pruebas; si no {group,sites,colliders,statics,mask,grade,hemi,moon} */
  function setStage(d) {
    const q = d || home;
    arena.visible = !d;

    for (let i = 0; i < home.sites.length; i++) {
      sites[i] = (q.sites[i] || V3(0, -60, 200 + i * 9)).clone();
    }

    colliders.length = 0;
    colliders.push(...q.colliders);
    statics = q.statics;
    S.tMk.value = q.mask;
    const g = d ? d.grade || home.base : home.base;
    base.lift.copy(g.lift);
    base.mid.copy(g.mid);
    base.gain.copy(g.gain);
    base.sat = g.sat;
    hemi.color.set(q.hemi);
    hemi.intensity = (q.hemiI ?? home.hemiI) * (d ? 1.18 : 1);
    moon.color.set(q.moon);
    moon.intensity = q.moonI ?? home.moonI;
    LU.uCielo.value
      .set(moon.color.r, moon.color.g, moon.color.b)
      .multiplyScalar(0.27 * moon.intensity);
    LU.uHC.value
      .set(hemi.color.r, hemi.color.g, hemi.color.b)
      .multiplyScalar(0.75 / Math.max(hemi.color.r, hemi.color.g, hemi.color.b));

    for (const f of fires) {
      f.site = -1;
      f.w = 0;
      f.l.intensity = 0;
    }

    first = true;
    setShadowQuality(shN, shP, true);
    bakeLight(renderer, d ? d.light : homeLight);
  }

  // nada se compila después de la carga; las matrices estáticas no se recalculan
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints) && !o.isInstancedMesh) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });
  return {
    mats,
    tex,
    S,
    sites,
    setStage,
    wetArena,
    flameMat,
    clothMat,
    decalMap,
    time,
    floorFor(meshes, decals, ext) {
      lastFloor = [meshes, decals, ext];
      stageFloor = bakeFloor(renderer, meshes, S, floorSize(), decals, stageFloor, ext, tex.slab);
      return stageFloor;
    },
    /** piedra de esa tierra; se talla solo si no está ya puesta */
    useLand(land) {
      tex.surfaces.use(land);
    },
    setDetail(level) {
      if (tex.surfaces.detail === level) {
        return;
      }

      tex.surfaces.use(undefined, level);
      const k = level === 'baja' ? 0 : 1;

      for (const f of [homeFloor, stageFloor]) {
        if (f) {
          f.uDet.value = k;
        }
      }

      if (lastFloor && !arena.visible) {
        const [meshes, decals, ext] = lastFloor;
        bakeFloor(renderer, meshes, S, floorSize(), decals, stageFloor, ext, tex.slab);
      }
    },
    update,
    colliders,
    spawnPoints,
    bounds,
    pulseLight,
    shakeDust,
    react,
    /** todo golpe pasa por aquí: velas y vasijas de la arena, barriles y ánforas de las salas */
    hitProps: (pos, r, dir, pow = 3) =>
      arena.visible ? life.hitProps(pos, r, dir, pow) : (strikeElsewhere?.(pos, r, dir, pow) ?? 0),
    set onStrike(f) {
      strikeElsewhere = f;
    },
    resetProps: life.resetProps,
    scare: (...a) => arena.visible && life.scare(...a),
    set onReact(f) {
      reactElsewhere = f;
    },
    set onBreak(f) {
      life.onBreak = f;
    },
    set onCrow(f) {
      life.onCrow = f;
    },
    counts: life.counts,
    loadMs: performance.now() - T0,
    times: {
      texGPU: T1 - T0,
      runas: T2 - T1,
      geo: T3 - T2,
      resto: performance.now() - T3,
    },
  };
}
