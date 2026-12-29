// HALLGRIM — efectos. Todo por lotes: 2 de partículas, 1 de cintas, 1 de láminas, 1 de decals, 3 elementales (element-effects.js) y sólidos instanciados que solo se dibujan si hay alguno.
// Mezcla premultiplicada: cada elemento decide cuánto SUMA (luz) y cuánto TAPA (occ); así el brillo acumulado no quema a blanco.
import * as THREE from 'three';
import { createVolumes } from './volumes.js';
import { createV3 } from './ability-effects.js';
import { createElements, EL, PROJ, ZONES, REACTIONS, STATUS } from './element-effects.js';

/** catálogo para pruebas y menús */
export const KINDS = {
  projectile: [
    'waveLight',
    'waveHeavy',
    'rune',
    'judgement',
    'quake',
    'shield',
    'arrow',
    'bolt',
    'rock',
    ...PROJ,
  ],
  zone: ZONES,
  element: Object.keys(EL),
  reaction: REACTIONS,
  status: STATUS,
  burst: [
    'blood',
    'bloodBig',
    'sparks',
    'parry',
    'embers',
    'dust',
    'ash',
    'ice',
    'stone',
    'shieldHit',
    'spawn',
    'death',
    'poison',
    ...Object.keys(EL).map((k) => 'hit_' + k),
  ],
  decal: ['blood', 'crack', 'scorch', 'rune'],
};

const TAU = Math.PI * 2;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

const sst = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};

// Colores lineales
const ICE = [0.1, 0.55, 1];
const GOLD = [1, 0.46, 0.075];
const EMBER = [1, 0.085, 0.018];
const FIRE = [1, 0.21, 0.03];
const BLOOD = [0.075, 0.0016, 0.0018];
const DUST = [0.095, 0.086, 0.074];
const WHITE = [1, 0.95, 0.85];

/* ───────── texturas procedurales ───────── */
function seeded(s) {
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function lattice(n, r) {
  const a = new Float32Array(n * n);

  for (let i = 0; i < a.length; i++) {
    a[i] = r();
  }

  return (x, y) => {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    let u = x - X;
    let v = y - Y;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const x0 = ((X % n) + n) % n;
    const x1 = (x0 + 1) % n;
    const y0 = (((Y % n) + n) % n) * n;
    const y1 = ((((Y + 1) % n) + n) % n) * n;
    const p = a[x0 + y0] + (a[x1 + y0] - a[x0 + y0]) * u;
    const q = a[x0 + y1] + (a[x1 + y1] - a[x0 + y1]) * u;
    return p + (q - p) * v;
  };
}

const tex = (d, w, h, rep) => {
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
};

function noiseTexture() {
  // R fbm · G crestas · B fbm fino · A celular (todo repetible)
  const S = 256;
  const d = new Uint8Array(S * S * 4);
  const r = seeded(7);
  const L = [8, 16, 32, 64, 128].map((n) => lattice(n, r));
  const M = [8, 16, 32, 64].map((n) => lattice(n, r));
  const pts = [];

  for (let i = 0; i < 64; i++) {
    pts.push([((i % 8) + r()) / 8, ((i >> 3) + r()) / 8]);
  }

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      let f = 0;
      let a = 0.5;
      let g = 0;

      for (let k = 0; k < 5; k++, a *= 0.55) {
        f += a * L[k](u * (8 << k), v * (8 << k));
      }

      a = 0.55;

      for (let k = 0; k < 4; k++, a *= 0.5) {
        g += a * (1 - Math.abs(2 * M[k](u * (8 << k), v * (8 << k)) - 1));
      }

      const b = 0.6 * L[3](u * 64, v * 64) + 0.4 * L[4](u * 128, v * 128);
      let m = 9;
      const cx = (u * 8) | 0;
      const cy = (v * 8) | 0;

      for (let j = -1; j < 2; j++) {
        for (let i = -1; i < 2; i++) {
          const p = pts[((cy + j + 8) % 8) * 8 + ((cx + i + 8) % 8)];
          let dx = Math.abs(p[0] - u);
          let dy = Math.abs(p[1] - v);
          dx = Math.min(dx, 1 - dx);
          dy = Math.min(dy, 1 - dy);
          m = Math.min(m, dx * dx + dy * dy);
        }
      }

      const o = (y * S + x) * 4;
      d[o] = 255 * clamp((f / 1.05 - 0.5) * 1.7 + 0.5);
      d[o + 1] = 255 * clamp((g - 0.45) * 1.9);
      d[o + 2] = 255 * b;
      d[o + 3] = 255 * clamp(Math.sqrt(m) * 7.5);
    }
  }

  return tex(d, S, S, true);
}

const T = {
  spark: 0,
  glow: 1,
  smokeA: 2,
  smokeB: 3,
  drop: 4,
  splat: 5,
  shard: 6,
  ember: 7,
  star: 8,
  flake: 9,
  mist: 10,
  chip: 11,
  flash: 12,
  smokeC: 13,
  slash: 14,
  wisp: 15,
  leaf: 16,
  feather: 17,
  rune: 18,
  mote: 21,
  snow: 22,
  crystal: 23,
  plus: 24,
  string: 25,
};

function particleAtlas() {
  // 4x8 de 128 px. R densidad · G sombreado · B brillo especular
  const S = 128;
  const W = S * 4;
  const HH = S * 8;
  const d = new Uint8Array(W * HH * 4);
  const r = seeded(21);
  const n1 = lattice(64, r);
  const n2 = lattice(64, r);
  const n3 = lattice(64, r);
  const fbm = (x, y) =>
    n1(x, y) * 0.5 +
    n2(x * 2.1, y * 2.1) * 0.28 +
    n3(x * 4.3, y * 4.3) * 0.15 +
    n1(x * 8.7 + 9, y * 8.7) * 0.07;

  const poly = (k, irr, sd) => {
    const q = seeded(sd);
    const a = [];

    for (let i = 0; i < k; i++) {
      a.push([
        Math.cos(((i + q() * 0.7) / k) * TAU),
        Math.sin(((i + q() * 0.7) / k) * TAU),
        0.55 + q() * irr,
        0.35 + q() * 0.65,
      ]);
    }

    return (x, y) => {
      let m = 9;
      let s = 1;
      let m2 = 9;

      for (const p of a) {
        const e = p[2] - x * p[0] - y * p[1];

        if (e < m) {
          m2 = m;
          m = e;
          s = p[3];
        } else if (e < m2) {
          m2 = e;
        }
      }

      return [m, s, m2 - m];
    };
  };

  const pS = poly(4, 0.3, 5);
  const pC = poly(6, 0.3, 11);
  const bl = [];

  {
    const q = seeded(33);

    for (let i = 0; i < 9; i++) {
      const a = q() * TAU;
      const R = i ? 0.2 + q() * 0.5 : 0;
      bl.push([Math.cos(a) * R, Math.sin(a) * R, i ? 0.06 + q() * 0.13 : 0.2]);
    }
  }

  const smoke = (x, y, R, o) => {
    const wx = x + (fbm(x * 2 + o, y * 2) - 0.5) * 0.5;
    const wy = y + (fbm(x * 2, y * 2 + o + 5) - 0.5) * 0.5;
    const rr = Math.hypot(wx, wy);
    const f = fbm(wx * 3.2 + o, wy * 3.2 + o * 2);
    const f2 = fbm(wx * 3.2 + o, wy * 3.2 + o * 2 - 0.45);
    return [
      clamp(sst(1, 0.15, rr) * (0.25 + f * 1.25)) * sst(1, 0.8, R),
      clamp(0.45 + (f - f2) * 2.2 + y * 0.3),
      0,
    ];
  };

  const F = [
    (x, y) => {
      const s = (x + 1) / 2;
      const w = 0.05 + 0.26 * s * s;
      return [Math.exp(-((y / w) ** 2) * 2.5) * s ** 1.3 * sst(1, 0.8, x), 1, 0];
    },
    (x, y, R) => [Math.max(0, 1 - R) ** 2.2, 1, 0],
    (x, y, R) => smoke(x, y, R, 3),
    (x, y, R) => smoke(x, y, R, 17),
    (x, y) => {
      const s = (x + 1) / 2;
      const w = 0.12 + 0.62 * s ** 0.8;
      const e =
        x > 0.3
          ? Math.hypot((x - 0.3) / 0.62, y / (w * 0.95))
          : Math.hypot(x < -0.2 ? (x + 0.2) / 0.75 : 0, y / w);
      const v = 1 - e;
      return [
        clamp(0.5 + v * 2.2),
        clamp(0.35 + v * 0.9),
        Math.exp(-(((x - 0.35) / 0.16) ** 2 + ((y - 0.22) / 0.1) ** 2)),
      ];
    },
    (x, y, R) => {
      let f = 0;
      const wx = x + (fbm(x * 4, y * 4) - 0.5) * 0.35;
      const wy = y + (fbm(x * 4 + 7, y * 4) - 0.5) * 0.35;

      for (const b of bl) {
        f += (b[2] * b[2]) / ((wx - b[0]) ** 2 + (wy - b[1]) ** 2 + 1e-4);
      }

      return [
        clamp(0.5 + (f - 1) * 0.55) * sst(1, 0.85, R),
        clamp(0.35 + (f - 1) * 0.35),
        sst(1.7, 2.6, f) * sst(4.5, 2.8, f) * (y > x * 0.3 ? 1 : 0) * 0.7,
      ];
    },
    (x, y) => {
      const [m, s, e] = pS(x * 1.9, y * 0.95);
      return [clamp(0.5 + m * 9), s, sst(0.12, 0, Math.min(m, e))];
    },
    (x, y) => {
      const R = Math.hypot(x * 1.2, y) + (fbm(x * 3, y * 3) - 0.5) * 0.7;
      return [clamp(sst(0.62, 0.1, R)), 1, 0];
    },
    (x, y, R) => {
      const X = Math.abs(x);
      const Y = Math.abs(y);
      return [
        clamp(
          Math.exp(-Y * (26 + 60 * X)) * (1 - X) ** 1.3 +
            Math.exp(-X * (30 + 80 * Y)) * (1 - Y) ** 2 * 0.8 +
            Math.exp(-R * 7) * 0.9,
        ) * sst(1, 0.8, R),
        1,
        0,
      ];
    },
    (x, y, R) => {
      const f = R + (fbm(x * 2.6 + 4, y * 2.6) - 0.5) * 1.3;
      return [clamp(0.5 + (0.5 - f) * 4), 0.5 + fbm(x * 5, y * 5) * 0.6, 0];
    },
    (x, y, R) => {
      const f = n1(x * 15 + 20, y * 15) * 0.6 + n2(x * 30, y * 30) * 0.4;
      return [clamp(sst(0.42, 0.8, f + (1 - R) * 0.32) * sst(1, 0.3, R) * 1.1), 0.7, 0];
    },
    (x, y) => {
      const [m, s, e] = pC(x * 1.15, y * 1.15);
      return [clamp(0.5 + m * 9), s * (0.7 + 0.5 * fbm(x * 6, y * 6)), sst(0.07, 0, e) * 0.25];
    },
    (x, y, R) => {
      const a = (Math.atan2(y, x) / TAU) * 26 + 40;
      const k = n1(a, 3.3) ** 1.5;
      const a2 = n2(a * 2.2, 8);
      const l = 0.2 + k * 0.75 + a2 * 0.1;
      return [clamp(sst(l, l * 0.25, R) + Math.exp(-R * 6)), 1, 0];
    },
    (x, y, R) => smoke(x, y, R, 31),
    (x, y) => {
      const w = 0.11 * (1 - x * x) + 0.004;
      return [Math.exp(-((y / w) ** 2) * 2) * sst(1, 0.55, Math.abs(x)), 1, 0];
    },
    (x, y, R) => {
      const f = 1 - Math.abs(fbm(x * 2.2 + 11 + y, y * 2.2) * 2 - 1);
      return [clamp(sst(0.72, 0.98, f) * sst(1, 0.2, R)), 1, 0];
    },
    (x, y) => {
      const w = 0.42 * Math.sqrt(Math.max(0, 1 - x * x)) * (1 - x * 0.35);
      const v = Math.abs(y);
      return [
        clamp(0.5 + (w - v) * 8),
        0.55 +
          (y > 0 ? 0.35 : 0) -
          (v < 0.035 ? 0.4 : 0) -
          0.2 * (Math.abs(((((x * 5 + v * 4) % 1) + 1) % 1) - 0.5) < 0.1 ? 1 : 0),
        0,
      ];
    },
    (x, y) => {
      const w =
        0.24 * Math.sqrt(Math.max(0, 1 - x * x)) * (1.1 - x * 0.3) -
        0.05 * Math.max(0, Math.sin((x * 9 + Math.abs(y) * 9) * 2));
      const v = Math.abs(y - 0.08 * x * x);
      return [clamp(0.5 + (w - v) * 9), 0.5 + (y > 0 ? 0.4 : 0) + (v < 0.03 ? 0.6 : 0), 0];
    },
    ...[
      [
        [-0.35, -0.8, -0.35, 0.8],
        [-0.35, 0.75, 0.4, 0.35],
        [0.4, 0.35, -0.35, 0],
        [-0.35, 0, 0.4, -0.75],
      ],
      [
        [0, -0.85, 0, 0.85],
        [-0.45, 0.35, 0, 0.75],
        [0.45, 0.35, 0, 0.75],
        [-0.4, -0.4, 0.4, 0],
      ],
      [
        [-0.4, -0.8, -0.4, 0.8],
        [0.4, -0.8, 0.4, 0.8],
        [-0.4, 0.45, 0.4, -0.1],
        [-0.4, -0.1, 0.4, 0.45],
      ],
    ].map((L) => (x, y) => {
      let m = 9;

      for (const [a, b, c, e] of L) {
        const vx = c - a;
        const vy = e - b;
        const t = clamp(((x - a) * vx + (y - b) * vy) / (vx * vx + vy * vy));
        m = Math.min(m, Math.hypot(x - a - vx * t, y - b - vy * t));
      }

      return [
        clamp(sst(0.16, 0.07, m) + Math.exp(-m * 9) * 0.25) *
          sst(1, 0.9, Math.max(Math.abs(x), Math.abs(y))),
        1,
        0,
      ];
    }),
    (x, y, R) => {
      const q = Math.abs(x) * 1.7 + Math.abs(y);
      return [clamp(sst(0.62, 0.42, q) + Math.exp(-R * 5) * 0.5) * sst(1, 0.8, R), 1, 0];
    },
    (x, y, R) => {
      const a = Math.atan2(y, x);
      const k = Math.PI / 3;
      const b = a - Math.round(a / k) * k;
      const u = Math.cos(b) * R;
      const v = Math.abs(Math.sin(b) * R);
      let m = u < 0.88 ? v : 9;

      for (const h of [0.38, 0.62]) {
        const p = u - h - v;

        if (v < 0.24 && u > h - 0.05) {
          m = Math.min(m, Math.abs(p) * 0.7);
        }
      }

      return [clamp(sst(0.12, 0.03, m) + Math.exp(-R * 6)) * sst(1, 0.9, R), 1, 0];
    },
    (x, y) => {
      const w = 0.2 * (1 - Math.abs(x + 0.25) / (x > -0.25 ? 1.2 : 0.72));
      const e = w - Math.abs(y);
      return [
        clamp(0.5 + e * 14),
        y > 0.02 ? 1.25 : 0.5,
        sst(0.05, 0, Math.abs(e)) * 0.8 + sst(0.03, 0, Math.abs(y - 0.02)) * 0.6,
      ];
    },
    (x, y) => {
      const a = Math.abs(x);
      const b = Math.abs(y);
      const q = Math.min(Math.max(a - 0.16, b - 0.72), Math.max(b - 0.16, a - 0.72));
      return [clamp(sst(0.05, -0.04, q) + sst(0.3, 0, q) * 0.25), 1, 0];
    },
    (x, y) => {
      let f = 0;
      const yy = y - 0.1 * Math.sin(x * 4);

      for (const [a, r2] of [
        [0.68, 0.2],
        [0.2, 0.11],
        [-0.18, 0.13],
        [-0.52, 0.07],
        [-0.8, 0.05],
      ]) {
        f = Math.max(f, 1 - Math.hypot((x - a) / (r2 * 1.35), yy / r2));
      }

      const nk = 0.055 * (0.6 + 0.5 * x) + 0.012;
      const n = Math.abs(x) < 0.8 ? 1 - Math.abs(yy) / nk : -1;
      const v = Math.max(f, n * 0.6);
      return [
        clamp(0.5 + v * 1.8),
        clamp(0.35 + v * 0.8),
        sst(0.35, 0.7, v) * sst(0.0, 0.06, yy) * 0.5,
      ];
    },
  ];

  for (let k = 0; k < F.length; k++) {
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        const x = ((i + 0.5) / S) * 2.06 - 1.03;
        const y = ((j + 0.5) / S) * 2.06 - 1.03;
        const v = F[k](x, y, Math.hypot(x, y));
        const o = (((k >> 2) * S + j) * W + (k & 3) * S + i) * 4;
        const edge = Math.max(Math.abs(x), Math.abs(y)) > 0.985 ? 0 : 1;
        d[o] = 255 * clamp(v[0]) * edge;
        d[o + 1] = 255 * clamp(v[1]);
        d[o + 2] = 255 * clamp(v[2]) * edge;
        d[o + 3] = 255;
      }
    }
  }

  return tex(d, W, HH);
}

const D = {
  splat0: 0,
  splat1: 1,
  spray: 2,
  drips: 3,
  crackR: 4,
  crackL: 5,
  scorch: 6,
  rune: 7,
};

function decalAtlas() {
  // 4x2 de 256 px. R campo con borde en .5 · G altura · B máscara emisiva
  const S = 256;
  const W = 1024;
  const H = 512;
  const d = new Uint8Array(W * H * 4);
  const r = seeded(99);
  const n1 = lattice(64, r);
  const n2 = lattice(64, r);
  const n3 = lattice(64, r);
  const fbm = (x, y) => n1(x, y) * 0.55 + n2(x * 2.2, y * 2.2) * 0.3 + n3(x * 4.9, y * 4.9) * 0.15;
  const B = [[], [], [], []]; // gotas: x,y,rad,cos,sen,alargue

  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU;
      const R = i ? 0.1 + r() * 0.24 : 0;
      B[k].push([Math.cos(a) * R, Math.sin(a) * R, 0.13 + r() * 0.07, 1, 0, 1]);
    }

    for (let i = 0; i < 6; i++) {
      const a = ((i + r()) / 6) * TAU;
      const L = 0.45 + r() * 0.28;

      for (let j = 0; j < 3; j++) {
        B[k].push([
          Math.cos(a) * (0.3 + ((L - 0.3) * j) / 2),
          Math.sin(a) * (0.3 + ((L - 0.3) * j) / 2),
          j === 2 ? 0.05 + r() * 0.025 : 0.034,
          1,
          0,
          1,
        ]);
      }
    }

    for (let i = 0; i < 12; i++) {
      const a = r() * TAU;
      const L = 0.55 + r() * 0.35;
      B[k].push([
        Math.cos(a) * L,
        Math.sin(a) * L,
        0.012 + r() * r() * 0.04,
        Math.cos(a),
        Math.sin(a),
        1.25,
      ]);
    }
  }

  for (let i = 0; i < 7; i++) {
    B[2].push([-0.55 + i * 0.13 + r() * 0.06, (r() - 0.5) * 0.2, 0.15 - i * 0.012, 1, 0, 1.15]);
  }

  for (let i = 0; i < 17; i++) {
    const q = r();
    const a = (r() - 0.5) * 0.8;
    B[2].push([
      -0.1 + q * 0.95 * Math.cos(a),
      Math.sin(a) * (0.25 + q * 0.6),
      0.018 + r() * r() * 0.06,
      Math.cos(a),
      Math.sin(a),
      1.5,
    ]);
  }

  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const R = r() * 0.7;
    B[3].push([Math.cos(a) * R, Math.sin(a) * R, 0.035 + r() * 0.09, 1, 0, 1]);
  }

  // grietas y runas: trazos en canvas
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, S);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.globalCompositeOperation = 'lighten';
  const seg = [[], []];

  const walk = (o, x, y, a, len, w, dep) => {
    let L = 0;

    while (L < len) {
      const s = 0.05 + r() * 0.09;
      const x2 = x + Math.cos(a) * s;
      const y2 = y + Math.sin(a) * s;
      const w2 = w * (1 - L / len) + 0.15;

      if (Math.abs(x2) > 0.95 || Math.abs(y2) > 0.95) {
        break;
      }

      o.push([x, y, x2, y2, w2]);

      if (dep && r() < 0.42) {
        walk(
          o,
          x2,
          y2,
          a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7),
          len * (0.2 + r() * 0.3),
          w2 * 0.65,
          dep - 1,
        );
      }

      x = x2;
      y = y2;
      L += s;
      a += (r() - 0.5) * 0.95;
    }
  };

  for (let i = 0; i < 8; i++) {
    walk(seg[0], 0, 0, ((i + r() * 0.7) / 8) * TAU, 0.6 + r() * 0.35, 1, 2);
  }

  {
    let x = -0.94;
    let y = 0;

    while (x < 0.92) {
      const x2 = x + 0.05 + r() * 0.09;
      const y2 = clamp(y + (r() - 0.5) * 0.3, -0.17, 0.17) * 0.85;
      const w = 1.25 * (1 - Math.abs(x2) ** 3) + 0.2;
      seg[1].push([x, y, x2, y2, w]);

      if (r() < 0.75) {
        walk(
          seg[1],
          x2,
          y2,
          (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.8),
          0.16 + r() * 0.42,
          w * 0.6,
          1,
        );
      }

      x = x2;
      y = y2;
    }
  }

  const strokes = (k, list, base) => {
    g.save();
    g.beginPath();
    g.rect(k * S, 0, S, S);
    g.clip();

    for (const [w, c] of [
      [9, 42],
      [6, 90],
      [3.6, 165],
      [1.7, 255],
    ]) {
      g.strokeStyle = `rgb(${c},${c},${c})`;

      for (const s of list) {
        g.lineWidth = Math.max(0.7, w * s[4] * base);
        g.beginPath();
        g.moveTo((k + 0.5 + s[0] * 0.5) * S, (0.5 + s[1] * 0.5) * S);
        g.lineTo((k + 0.5 + s[2] * 0.5) * S, (0.5 + s[3] * 0.5) * S);
        g.stroke();
      }
    }

    g.restore();
  };

  strokes(0, seg[0], 1);
  strokes(1, seg[1], 1);

  {
    const o = [];

    const arc = (R, w, a0 = 0, a1 = TAU) => {
      const n = Math.ceil((a1 - a0) * 12);

      for (let i = 0; i < n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        const b = a0 + ((a1 - a0) * (i + 1)) / n;
        o.push([Math.cos(a) * R, Math.sin(a) * R, Math.cos(b) * R, Math.sin(b) * R, w]);
      }
    };

    arc(0.92, 0.8);
    arc(0.62, 0.5);

    for (let i = 0; i < 4; i++) {
      arc(0.3, 0.6, (i * TAU) / 4 + 0.25, ((i + 1) * TAU) / 4 - 0.25);
    }

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const P = (u, v) => [c * (0.77 + v) - s * u, s * (0.77 + v) + c * u];

      const ln = (a, b, c2, d2) => {
        const p = P(a, b);
        const q = P(c2, d2);
        o.push([p[0], p[1], q[0], q[1], 0.62]);
      };

      ln(0, -0.1, 0, 0.1);
      const m = (i * 7) % 5;

      if (m !== 1) {
        ln(0, 0.1, 0.07, 0.03);
      }

      if (m > 1) {
        ln(0, 0.0, -0.07, -0.06);
      }

      if (m === 0 || m === 3) {
        ln(0, -0.02, 0.07, -0.08);
      }

      if (m === 4) {
        ln(-0.06, 0.08, 0, 0.02);
      }
    }

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      o.push([Math.cos(a) * 0.3, Math.sin(a) * 0.3, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.7]);
    }

    strokes(3, o, 0.85);
  }

  const im = g.getImageData(0, 0, W, S).data;

  for (let k = 0; k < 8; k++) {
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        const x = ((i + 0.5) / S) * 2 - 1;
        const y = ((j + 0.5) / S) * 2 - 1;
        const o = (((k >> 2) * S + j) * W + (k & 3) * S + i) * 4;
        let a;
        let h;
        let e = 0;

        if (k < 4) {
          const wx = x + (fbm(x * 7 + 20, y * 7 + 20) - 0.5) * 0.14;
          const wy = y + (fbm(x * 7 + 40, y * 7 + 9) - 0.5) * 0.14;
          let f = 0;

          for (const b of B[k]) {
            const dx = wx - b[0];
            const dy = wy - b[1];
            const p = (dx * b[3] + dy * b[4]) / b[5];
            const q = -dx * b[4] + dy * b[3];
            f += (b[2] * b[2]) / (p * p + q * q + 1e-5);
          }

          a = clamp(0.5 + (f - 1) * 0.9);
          h = clamp((f - 0.8) * 0.5) * 0.8 + fbm(x * 12 + 9, y * 12 + 9) * 0.2;
        } else if (k === 6) {
          const R = Math.hypot(x, y);
          const an = Math.atan2(y, x);
          const st = n1(an * 5 + 30, 4) * 0.35 + n2(an * 13 + 60, 9) * 0.15;
          a = clamp(sst(1, 0.1, R + st * R - (fbm(x * 5 + 9, y * 5 + 9) - 0.5) * 0.5));
          h = fbm(x * 9 + 9, y * 9 + 9);
          e = clamp((fbm(x * 9 + 30, y * 9 + 12) - 0.55) * 5) * sst(0.6, 0.1, R);
        } else {
          const v = im[(j * W + (k & 3) * S + i) * 4] / 255;
          a = v;
          h = 1 - v;
          e = v * v;
        }

        const ed = sst(1, 0.93, Math.max(Math.abs(x), Math.abs(y)));
        d[o] = 255 * a * ed;
        d[o + 1] = 255 * h;
        d[o + 2] = 255 * e * ed;
        d[o + 3] = 255;
      }
    }
  }

  return tex(d, W, H);
}

/* ───────── shaders ───────── */
const TAIL = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
const PREMULT = {
  transparent: true,
  depthWrite: false,
  depthTest: true,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  // el alfa del cuadro guarda cuánto fondo se ve: el humo tapa también la oclusión del suelo
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  side: THREE.DoubleSide,
};

const PART_VS = `attribute vec4 iA,iB,iC,iD;uniform vec4 uLP[3];uniform vec3 uLC[3];varying vec3 vL;varying vec2 vUv;varying vec4 vC;varying vec3 vD;varying float vY;
void main(){vec4 mv=viewMatrix*vec4(iA.xyz,1.);vec3 vv=mat3(viewMatrix)*iB.xyz;float sp=length(vv.xy),L=iA.w,W=iA.w;vec2 ax=vec2(cos(iB.w),sin(iB.w));
 if(iD.y>0.){ax=sp>.001?vv.xy/sp:vec2(0.,1.);L=iA.w+sp*iD.y;W=iA.w*mix(1.,.72,clamp(sp*iD.y/(iA.w*6.),0.,1.));mv.xy-=ax*(L-W);}
 mv.xy+=ax*position.x*L+vec2(-ax.y,ax.x)*position.y*W;mv.xyz+=normalize(-mv.xyz)*.12;
 vec3 w=(inverse(viewMatrix)*mv).xyz;vY=w.y;float t=floor(iD.x+.5);vUv=(vec2(mod(t,4.),floor(t/4.))+position.xy*.485+.5)*vec2(.25,.125);vC=iC;vD=vec3(iD.z,iD.w,iD.y);vL=vec3(0.);if(iD.w>.9&&iD.w<1.5&&iD.z>=0.)for(int i=0;i<3;i++){vec3 q=uLP[i].xyz-w;vL+=uLC[i]*uLP[i].w/(1.+dot(q,q)*.55);}gl_Position=projectionMatrix*mv;}`;
const PART_FS = `uniform sampler2D map;varying vec3 vL;varying vec2 vUv;varying vec4 vC;varying vec3 vD;varying float vY;
void main(){vec3 t=texture2D(map,vUv).rgb;float occ=vD.y,a;vec3 c;
 if(occ>1.5){float g=smoothstep(-.02,.3,vY); // 2 humo que absorbe, borde de color · 3 fuego
  if(occ>2.5){float h=t.r*1.45-vD.x*1.25;a=smoothstep(.04,.24,h);c=mix(mix(vec3(.04,.004,.001),vec3(.95,.105,.01),smoothstep(.04,.45,h)),vec3(1.6,.8,.19),smoothstep(.5,1.1,h))*(.75+.4*t.g);occ=.85;}
  else{a=smoothstep(vD.x*.9,vD.x*.9+.62,t.r);float e=a*(1.-a)*4.;c=vC.rgb*e*e*e*.42*(.3+t.g)+vec3(.0035,.002,.006);a=min(1.,a*1.25);occ=1.;}
  a*=vC.a*g;if(a<.004)discard;gl_FragColor=vec4(c*a,a*occ);}
 else{
 if(occ>.9){a=(vD.x<0.?smoothstep(.34,.62,t.r+vD.x+.0):smoothstep(vD.x*.9,vD.x*.9+.95,t.r)*1.15);c=vC.rgb*(.3+1.0*t.g)+(vC.rgb*1.5+vec3(.16,.2,.24))*t.b*.75+vL*(.12+.88*t.g*t.g);if(vD.x>=0.)a*=smoothstep(-.02,.3,vY);}
 else{a=smoothstep(vD.x,vD.x+.75,t.r);float k=a*a*a*a;float m=max(vC.r,max(vC.g,vC.b));c=mix(vC.rgb,vec3(m)*vec3(1.,.96,.9),k*.38)*(.45+.55*a);float m2=max(c.r,max(c.g,c.b));c*=1./(1.+max(0.,m2-1.8)*.35);}
 a*=vC.a;if(a<.003)discard;gl_FragColor=vec4(c*a,a*occ);}${TAIL}}`;

const RIB_VS = `attribute vec4 rA,rB,rC;varying vec2 vUv;varying vec3 vC;varying vec4 vD;void main(){vUv=vec2(rA.w,rB.w);vC=rB.rgb;vD=rC;vec4 mv=viewMatrix*vec4(rA.xyz,1.);mv.xyz+=normalize(-mv.xyz)*.06;gl_Position=projectionMatrix*mv;}`;
const RIB_FS = `uniform sampler2D noise;varying vec2 vUv;varying vec3 vC;varying vec4 vD;
void main(){float u=clamp(vUv.x,0.,1.),v=clamp(vUv.y,0.,1.),mode=vD.x,I=vD.z;vec2 nu=vec2(vD.w*.16+vD.y,v*.42+vD.y*3.);float n=texture2D(noise,nu).r,g=texture2D(noise,vec2(nu.x*.7,v*1.1+vD.y)).g;float a,e;vec3 c;float ho=clamp(u*14.,0.,1.);
 if(mode<.5){float er=u*1.25-.12;float keep=smoothstep(er,er+.22,n*.62+v*v*.5);
  float body=v*v*(.35+.75*g)*pow(1.-u,1.1);e=exp(-abs(.965-v)*mix(46.,20.,u))*pow(1.-u,1.5);float in2=exp(-abs(.80-v-.05*n)*38.)*.32*pow(1.-u,2.);
  a=keep*(body*.8+e+in2)*ho;c=vC*(body*.85+in2*1.4+e*1.1)+(vC*.7+vec3(.75,.8,.85)*max(vC.r,max(vC.g,vC.b))*.45)*e*.6;c*=keep*ho*I*.8;a=clamp(a,0.,1.)*.8;}
 else{float x=abs(v*2.-1.);float er=u*1.1-.15;float keep=smoothstep(er,er+.3,n);float w=1.-x;float core=exp(-x*x*22.)*pow(1.-u,2.);float body=w*w*(1.-u);a=keep*(body*.6+core);
  c=(vC*(body*.8+core)+vec3(max(vC.r,max(vC.g,vC.b)))*core*.3)*keep*I;a=clamp(a,0.,1.)*.65;}
 float mm=max(c.r,max(c.g,c.b));if(mm<.002)discard;c*=1./(1.+max(0.,mm-1.5)*.5);gl_FragColor=vec4(c,a);${TAIL}}`;

const CARD_VS = `attribute vec3 iP,iX,iY,iC;attribute vec4 iQ,iR;varying vec2 vq;varying vec3 vC;flat varying vec4 vQ,vR;varying float vYw;void main(){vq=position.xy;vC=iC;vQ=iQ;vR=iR;vec3 w=iP+iX*vq.x+iY*vq.y;vYw=w.y;vec4 mv=viewMatrix*vec4(w,1.);mv.xyz+=normalize(-mv.xyz)*.05;gl_Position=projectionMatrix*mv;}`;
const CARD_FS = `uniform sampler2D noise;uniform float uT;varying vec2 vq;varying vec3 vC;flat varying vec4 vQ,vR;varying float vYw;
#define N(p) textureLod(noise,p,.5)
void main(){vec2 q=clamp(vq,-.9999,.9999);int ty=int(vQ.x+.5);float t=vQ.y,s=vQ.z,I=vQ.w,r=length(q),a=0.;vec3 c=vec3(0.),W=mix(vC,vec3(max(vC.r,max(vC.g,vC.b))),.5);
 if(ty==0){ // media luna: núcleo, cuerpo, jirones
  vec2 p=q;float thick=vR.x;float ang=atan(p.x,p.y+.55);vec2 nu=vec2(ang*.42+s,r*.55-uT*.55+s*3.);float n=N(nu).r,g=N(vec2(ang*.9+s,r*.28-uT*.9)).g;
  float dO=.95-length(p-vec2(0.,-.15));float dI=length(p-vec2(0.,-.55*thick-.02))-(1.02+(thick-1.)*-.30);
  float tip=smoothstep(.0,.16,dI+dO);float wisp=(n-.42)*.62*(1.-abs(ang)*.35);
  float ins=smoothstep(-.03,.10,dI+wisp)*step(0.,dO);float v=clamp(dO/max(dO+max(dI,0.)+.12,.02),0.,1.);
  float edge=exp(-max(dO,0.)*44.)*smoothstep(-.014,.004,dO)*smoothstep(-.02,.1,dI);float glow=exp(min(dO,0.)*17.)*smoothstep(.004,-.014,dO)*smoothstep(-.12,.2,dI+dO*.0)*.55;
  float line2=exp(-abs(dO-.10-.03*g)*46.)*smoothstep(.02,.2,dI)*.55;
  float ero=smoothstep(t*1.25-.2,t*1.25+.12,n*.8+(1.-v)*.35);float body=ins*pow(1.-v,1.15)*(.25+1.05*g);
  c=W*(edge*.95+line2*.18)+vC*(body*1.15+edge*.8+line2*.9+glow*.5);c*=ero*tip;a=clamp(body*.85+edge+line2*.6,0.,1.)*ero*tip*.72;}
 else if(ty==1){ // anillo expansivo
  float R=mix(vR.x,.93,1.-pow(1.-t,2.6)),ang=atan(q.y,q.x)/6.28318;float n=N(vec2(ang*2.+s,r*.45-t*.3)).r,g=N(vec2(ang*4.+s,r*.2-t*.5)).g;float d=R-r+(n-.5)*.05;float th=mix(.34,.12,t);
  float front=exp(-abs(d)*mix(44.,80.,t));float body=step(0.,d)*pow(clamp(1.-d/th,0.,1.),1.7)*(.2+g);float er=smoothstep(t*1.1-.25,t*1.1+.1,n+front*.25);float f=1.-t*t;
  c=(W*front*.38+vC*(front*.9+body*.6))*er*f;a=clamp(front*.6+body*.5,0.,1.)*er*f*.5;}
 else if(ty==2){ // pilar
  float y=q.y*.5+.5,x=q.x;float w=mix(1.,.12,t*t)*(smoothstep(0.,.09,t+.03));float n=N(vec2(x*.35+s,y*.35-uT*.9)).r,g=N(vec2(x*.8+s,y*.14-uT*.55)).g;float bx=x+(n-.5)*.16*y;
  float b1=bx/(.085*w+.004),b2=bx/(.36*w+.004),b3=x/(.75*w+.01);float core=exp(-b1*b1);float body=exp(-b2*b2)*(.12+1.05*g*g);float base=exp(-y*9.)*exp(-b3*b3);float top=smoothstep(1.,.25,y+(n-.4)*.55);
  float f=(1.-t*t)*smoothstep(0.,.07,y);c=(W*core*.5+vC*(core*.7+body*.9+base*1.1))*top*f;a=clamp(core*.7+body*.4,0.,1.)*top*f*.55;c*=smoothstep(1.,.75,abs(x));}
 else if(ty==3){ // orbe
  float R=.44;float an=atan(q.y,q.x);float fl=N(vec2(an*.32+s,r*.35-uT*.7)).r;float d=r/R;
  if(d<1.){vec3 nn=vec3(q/R,sqrt(max(0.,1.-d*d)));vec2 sp=nn.xy/(1.+nn.z)*.32+vec2(uT*.13,uT*.21)+s;float g=N(sp).g*.6+N(sp*2.3).r*.4;float cr=smoothstep(.62,.40,g);vec3 hot=mix(vC*1.1,W*.9+vC,smoothstep(.58,.9,g));c=mix(hot,vC*.035,cr)+vC*pow(d,5.)*1.2;a=smoothstep(1.,.93,d);c*=a;}
  float hal=smoothstep(1.,R*.9,r);float ton=smoothstep(.0,.5,fl-(d-1.)*.62)*step(.9,d);c+=vC*(hal*hal*hal*.65+ton*hal*.9)*step(.93,d);a=max(a,ton*hal*.5);}
 else if(ty==4){ // cuchilla rúnica
  float y=q.y,x=abs(q.x)*1.0;float wy=y>-.05?.42*pow((.96-y)/1.01,.85):.42*(y+.93)/.88;float d=wy-x;if(y>.96||y<-.93)d=-1.;
  float g=N(vec2(q.x*.3+s,y*.25-uT*.8)).g;float in1=smoothstep(0.,.03,d),ed=exp(-abs(d-.03)*34.);
  float gl=exp(-x*60.)*step(-.6,y)*step(y,.62);for(int i=0;i<3;i++){float y0=-.35+float(i)*.3;gl=max(gl,exp(-abs(y-y0-(i==1?-x:x)*1.1)*42.)*step(x,.2-.03*float(i)));}
  gl*=in1;c=W*(ed*.75+gl*1.2)*1.1+vC*(ed*1.1+gl*.6+in1*(.10+.22*g));c+=vC*exp(min(d,0.)*13.)*.32*step(d,0.)*smoothstep(1.,.7,abs(y))*smoothstep(1.,.6,x);a=in1*.86;float er=smoothstep(t*1.2-.2,t*1.2+.05,g);c*=er;a*=er;}
 else if(ty==5){ // cortina de luz
  float y=q.y*.5+.5,x=q.x;float n=N(vec2(x*.55*vR.x+s,uT*.10)).r,g=N(vec2(x*1.1*vR.x+s,y*.16-uT*.5)).g;float h=(.18+.85*n)*(1.-t*.75);float k=smoothstep(h,h*.1,y);float ends=smoothstep(1.,.5,abs(x));
  float base=exp(-y*16.);c=(vC*k*k*(.15+1.*g)*1.1+(W*.3+vC*.9)*base*(.35+.8*g))*ends*(1.-t*t);a=clamp(k*k*g*.6+base*.6,0.,1.)*ends*(1.-t)*.55;}
 else if(ty==6){float f=pow(max(0.,1.-r),2.4);c=vC*f*(1.-t);a=0.;}
 else if(ty==7){ // giro del escudo
  float an=atan(q.y,q.x)/6.28318;float k=fract(an*2.+vR.x);float n=N(vec2(an*2.+vR.x*.5,r*.6+s)).r;float rim=exp(-abs(r-.80)*34.),in2=smoothstep(.45,.8,r)*step(r,.82);float tail=pow(k,2.2);
  c=(W*rim*.7+vC*(rim+in2*.55*(.3+n)))*tail+vC*exp(-abs(r-.86)*16.)*.25;c*=smoothstep(1.,.9,r);a=clamp(rim+in2*.5,0.,1.)*tail*.4;}
 else if(ty==8){ // destello de choque: rayos + anillo fino
  float an=atan(q.y,q.x)/6.28318;float k=N(vec2(an*3.+s,.37+s)).g*.7+N(vec2(an*7.+s,.71)).r*.4;float e=1.-pow(1.-t,3.);float l=k*k*(.25+.8*e);float ray=smoothstep(l,l*.35,r)*smoothstep(e*.8-.25,e*.8+.05,r+.12*(1.-t));
  float R=.2+.68*e;float ring=exp(-abs(r-R)*mix(30.,75.,t));float f=(1.-t)*(1.-t);c=(W*(ray*.7+ring*.2)+vC*(ray*1.+ring*.75))*f;c+=W*exp(-r*r*90.)*1.1*f*(1.-t);c*=smoothstep(1.,.85,r);a=clamp(ray+ring,0.,1.)*f*.35;}
 c*=I*smoothstep(-.06,.06,vYw+(ty==1||ty==0||ty==6?1.:0.));if(max(c.r,max(c.g,c.b))<.003&&a<.01)discard;float mm=max(c.r,max(c.g,c.b));c*=1./(1.+max(0.,mm-1.4)*.5);gl_FragColor=vec4(c,clamp(max(a*min(I,1.),min(mm*.32,.75)),0.,1.));${TAIL}}`;

/* ───────── geometría de sólidos ───────── */
function finish(pos, glow) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
  g.computeVertexNormals();
  return g;
}

function spikeGeo() {
  // cristal astillado, base en y=0, alto 1; tres agujas
  const P = [];
  const G = [];
  const r = seeded(5);

  const one = (ox, oz, h, w, tx, tz) => {
    const n = 5;
    const R = [
      [0, 0.85],
      [0.3, 1],
      [0.68, 0.62],
    ];
    const rings = R.map(([y, k]) => {
      const a = [];

      for (let i = 0; i < n; i++) {
        const an = ((i + (r() - 0.5) * 0.45) / n) * TAU;
        const q = w * k * (0.75 + r() * 0.5);
        a.push([ox + tx * y + Math.cos(an) * q, y * h, oz + tz * y + Math.sin(an) * q]);
      }

      return a;
    });
    const tip = [ox + tx + (r() - 0.5) * 0.04, h, oz + tz];

    const tri = (a, b, c) => {
      for (const p of [a, c, b]) {
        P.push(...p);
        G.push(clamp(1 - p[1] / 0.55) ** 2);
      }
    };

    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < n; i++) {
        const a = rings[k][i];
        const b = rings[k][(i + 1) % n];

        if (k < 2) {
          const c = rings[k + 1][i];
          const d = rings[k + 1][(i + 1) % n];
          tri(a, b, d);
          tri(a, d, c);
        } else {
          tri(a, b, tip);
        }
      }
    }
  };

  one(0, 0, 1, 0.15, 0.04, 0);
  one(0.15, 0.07, 0.58, 0.09, 0.13, 0.05);
  one(-0.13, -0.08, 0.42, 0.085, -0.12, -0.06);
  return finish(P, G);
}

function stoneGeo() {
  // bloque quebrado, centrado, ~1 de diámetro
  const b = new THREE.IcosahedronGeometry(0.5, 1);
  const p = b.attributes.position;
  const m = new Map();
  const r = seeded(13);
  const P = [];
  const G = [];

  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();

    if (!m.has(k)) {
      m.set(k, 0.72 + r() * 0.5);
    }

    const s = m.get(k);
    P.push(
      clamp(p.getX(i) * s * 1.1, -0.42, 0.42),
      clamp(p.getY(i) * s * 1.15, -0.46, 0.46),
      clamp(p.getZ(i) * s, -0.36, 0.36),
    );
    G.push(clamp(0.5 - p.getY(i) * 1.3) ** 2);
  }

  return finish(P, G);
}

function arrowGeo() {
  // apunta a +Z, 0.85 m; punta ancha y plumas
  const P = [];
  const G = [];

  const t = (g, a, b, c) => {
    P.push(...a, ...b, ...c);
    G.push(g, g, g);
  };

  const w = 0.017;

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const b = ((i + 1) / 4) * TAU;
    const A = [Math.cos(a) * w, Math.sin(a) * w];
    const B = [Math.cos(b) * w, Math.sin(b) * w];
    t(0.0, [...A, -0.45], [...B, 0.3], [...A, 0.3]);
    t(0.0, [...A, -0.45], [...B, -0.45], [...B, 0.3]);
  }

  const tip = [0, 0, 0.48];
  const h = [
    [0.065, 0, 0.27],
    [0, 0.03, 0.3],
    [-0.065, 0, 0.27],
    [0, -0.03, 0.3],
  ];

  for (let i = 0; i < 4; i++) {
    t(1, tip, h[(i + 1) % 4], h[i]);
    t(1, [0, 0, 0.3], h[i], h[(i + 1) % 4]);
  }

  for (const a of [0, TAU / 3, (TAU * 2) / 3]) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const q = (r, z) => [c * r, s * r, z];
    const A = q(0.01, -0.46);
    const B = q(0.075, -0.5);
    const C = q(0.075, -0.36);
    const E = q(0.01, -0.26);
    t(0.12, A, B, C);
    t(0.12, A, C, E);
    t(0.12, A, C, B);
    t(0.12, A, E, C);
  }

  return finish(P, G);
}

/* ───────── módulo ───────── */
export function createFX(scene, camera, room) {
  const noise = noiseTexture();
  const patlas = particleAtlas();
  const datlas = decalAtlas();
  const uT = { value: 0 };
  const root = new THREE.Group();
  root.name = 'fx';
  scene.add(root);
  const V = new THREE.Vector3();
  const V2 = new THREE.Vector3();
  const V3 = new THREE.Vector3();
  const Qa = new THREE.Quaternion();
  const Eu = new THREE.Euler();
  const M = new THREE.Matrix4();
  const S3 = new THREE.Vector3();
  const Cc = new THREE.Color();
  const camR = new THREE.Vector3();
  const camU = new THREE.Vector3();
  const camF = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let time = 0;
  let qual = 1;
  let warm = 0;
  let gore = true;

  const toCol = (c, d) => {
    if (c === undefined || c === null) {
      return d;
    }

    if (Array.isArray(c)) {
      return c;
    }

    if (c.isColor) {
      return [c.r, c.g, c.b];
    }

    Cc.set(c);
    return [Cc.r, Cc.g, Cc.b];
  };

  // los 3 últimos destellos también iluminan el humo
  const LP = [0, 1, 2].map(() => new THREE.Vector4());
  const LC = [0, 1, 2].map(() => new THREE.Vector3());
  const LT = [0, 0, 0];
  const LD = [1, 1, 1];
  const LI = [0, 0, 0];
  let li = 0;

  const stepLights = (dt) => {
    for (let i = 0; i < 3; i++) {
      LT[i] += dt;
      LP[i].w = LI[i] * Math.max(0, 1 - LT[i] / LD[i]);
    }
  };

  const pulse = (x, y, z, c, i, dur) => {
    if (i > 7) {
      li = (li + 1) % 3;
      LP[li].set(x, y, z, 0);
      LC[li].set(c[0], c[1], c[2]);
      LI[li] = Math.min(0.9, i * 0.022);
      LT[li] = 0;
      LD[li] = dur * 1.6;
    }

    if (room && room.pulseLight) {
      V3.set(x, y, z);
      Cc.setRGB(c[0], c[1], c[2]);
      room.pulseLight(V3, Cc, i * 0.7, dur);
    }
  };

  const upd = (a, n) => {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n);
    a.needsUpdate = true;
  };

  const quad = (g) => {
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    return g;
  };

  const addMesh = (g, m, order) => {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = order;
    o.visible = false;
    root.add(o);
    return o;
  };

  /* ondas de distorsión que lee post-processing.js: scene.userData.heat = {pos:[x,y,z,radio]×8, I, n}; I>0 empuja, <0 atrae */
  const HN = 8;
  const heatD = (scene.userData.heat = {
    pos: new Float32Array(HN * 4),
    I: new Float32Array(HN),
    n: 0,
  });
  const hs = Array.from({ length: HN }, () => ({
    x: 0,
    y: 0,
    z: 0,
    r0: 1,
    r1: 1,
    I: 0,
    t: 1,
    d: 1,
  }));

  function heat(x, y, z, r0, r1, I, d) {
    let h = hs[0];

    for (const o of hs) {
      if (o.d - o.t < h.d - h.t) {
        h = o;
      }
    }

    h.x = x;
    h.y = y;
    h.z = z;
    h.r0 = r0;
    h.r1 = r1;
    h.I = I;
    h.t = 0;
    h.d = d;
  }

  function stepHeat(dt) {
    let n = 0;

    for (const h of hs) {
      if (h.t >= h.d) {
        continue;
      }

      h.t += dt;
      const k = clamp(h.t / h.d);
      const o = n * 4;
      const P = heatD.pos;
      P[o] = h.x;
      P[o + 1] = h.y;
      P[o + 2] = h.z;
      P[o + 3] = h.r0 + (h.r1 - h.r0) * (1 - (1 - k) * (1 - k));
      heatD.I[n++] = h.I * (1 - k);
    }

    heatD.n = n;
  }

  /* partículas: SoA entrelazada de 24 floats; compactación que conserva el orden */
  const PS = 24; // x y z vx vy vz age life s0 s1 rot spin r g b a tile stretch grav drag turb flags ero seed
  const BOUNCE = 1;
  const LAND = 2;
  const FLICK = 4;
  const SOFT = 8;
  const COOL = 16;
  const pMat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: patlas },
      uLP: { value: LP },
      uLC: { value: LC },
    },
    vertexShader: PART_VS,
    fragmentShader: PART_FS,
    ...PREMULT,
  });

  function family(cap, order, occ) {
    const d = new Float32Array(cap * PS);
    const out = new Float32Array(cap * 16);
    const ib = new THREE.InstancedInterleavedBuffer(out, 16).setUsage(THREE.DynamicDrawUsage);
    const g = quad(new THREE.InstancedBufferGeometry());
    ['iA', 'iB', 'iC', 'iD'].forEach((k, i) =>
      g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)),
    );
    g.instanceCount = 0;
    return { d, out, ib, g, cap, n: 0, occ, mesh: addMesh(g, pMat, order) };
  }

  const volumes = createVolumes({ blending: PREMULT, LP, LC, addMesh, camR, camU, camF });
  const matter = family(1700, 10, 1);
  const glow = family(1500, 14, 0.4);

  function emit(
    f,
    tile,
    x,
    y,
    z,
    vx,
    vy,
    vz,
    life,
    s0,
    s1,
    c,
    k,
    a,
    grav,
    drag,
    stretch,
    flags,
    turb = 0,
    spin = 0,
    mode = 0,
  ) {
    const cap = f.cap * (qual < 1 ? qual * 0.9 : 1);

    if (f.n >= cap) {
      return;
    }

    const d = f.d;
    const o = f.n++ * PS;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = vx;
    d[o + 4] = vy;
    d[o + 5] = vz;
    d[o + 6] = 0;
    d[o + 7] = life;
    d[o + 8] = s0;
    d[o + 9] = s1;
    d[o + 10] = rnd(TAU);
    d[o + 11] = spin;
    d[o + 12] = c[0] * k;
    d[o + 13] = c[1] * k;
    d[o + 14] = c[2] * k;
    d[o + 15] = a;
    d[o + 16] = tile;
    d[o + 17] = stretch;
    d[o + 18] = grav;
    d[o + 19] = drag;
    d[o + 20] = turb;
    d[o + 21] = flags;
    d[o + 22] = mode;
    d[o + 23] = Math.random();
  }

  function stepFamily(f, dt) {
    const d = f.d;
    const o = f.out;
    let w = 0;

    for (let i = 0; i < f.n; i++) {
      const r = i * PS;
      const age = d[r + 6] + dt;
      const life = d[r + 7];

      if (age >= life) {
        continue;
      }

      const fl = d[r + 21];
      const t = age / life;
      const k = Math.max(0, 1 - d[r + 19] * dt);
      d[r + 6] = age;

      if (dt > 0) {
        d[r + 3] *= k;
        d[r + 4] = d[r + 4] * k - d[r + 18] * dt;
        d[r + 5] *= k;
        const tb = d[r + 20];

        if (tb) {
          const s = d[r + 23] * 40;
          const q = tb * dt;
          d[r + 3] += Math.sin(d[r + 1] * 2.3 + time * 2.1 + s) * q;
          d[r + 4] += Math.sin(d[r] * 2.1 + time * 1.3 + s) * q * 0.5;
          d[r + 5] += Math.cos(d[r + 1] * 2 - time * 1.7 + s) * q;
        }

        d[r] += d[r + 3] * dt;
        d[r + 1] += d[r + 4] * dt;
        d[r + 2] += d[r + 5] * dt;
        d[r + 10] += d[r + 11] * dt;

        if (d[r + 1] < 0.03 && d[r + 4] < 0) {
          if (fl & LAND) {
            if (d[r + 23] < 0.2 * qual) {
              smallBlood(d[r], d[r + 2], d[r + 3], d[r + 5], d[r + 8]);
            }

            continue;
          }

          if (fl & BOUNCE) {
            d[r + 1] = 0.03;
            d[r + 4] *= -0.38;
            d[r + 3] *= 0.6;
            d[r + 5] *= 0.6;

            if (d[r + 4] < 0.3) {
              d[r + 11] = 0;
            }
          }
        }
      }

      const q = w * PS;

      if (q !== r) {
        d.copyWithin(q, r, r + PS);
      }

      const e = w * 16;
      w++;
      let a = d[q + 15];
      const size = d[q + 8] + (d[q + 9] - d[q + 8]) * (1 - (1 - t) * (1 - t));
      let ero;
      let h = 1;

      if (fl & SOFT) {
        a *= Math.min(1, t * 9) * (1 - t * 0.55);
        ero = t * 0.85;
      } else if (f.occ > 0.9) {
        ero = -(t > 0.6 ? (t - 0.6) * 1.2 : 0) - 0.0001;
      } else {
        a *= 1 - t * t * t;
        ero = t * 0.3;
      }

      if (fl & FLICK) {
        h = 0.55 + 0.6 * Math.sin(age * (17 + d[q + 23] * 20) + d[q + 23] * 9) ** 2;
      }

      o[e] = d[q];
      o[e + 1] = d[q + 1];
      o[e + 2] = d[q + 2];
      o[e + 3] = size;
      o[e + 4] = d[q + 3];
      o[e + 5] = d[q + 4];
      o[e + 6] = d[q + 5];
      o[e + 7] = d[q + 10];

      if (fl & COOL) {
        const c = 1 - t;
        o[e + 8] = d[q + 12] * h * (0.25 + c);
        o[e + 9] = d[q + 13] * h * c * (0.35 + 0.65 * c) * 1.2;
        o[e + 10] = d[q + 14] * h * c * c;
      } else {
        o[e + 8] = d[q + 12] * h;
        o[e + 9] = d[q + 13] * h;
        o[e + 10] = d[q + 14] * h;
      }

      o[e + 11] = a;
      o[e + 12] = d[q + 16];
      o[e + 13] = d[q + 17];
      o[e + 14] = ero;
      o[e + 15] = d[q + 22] || f.occ;
    }

    f.n = w;

    if (warm) {
      const e = w * 16;
      o.fill(0, e, e + 16);
      V.copy(center);
      o[e] = V.x;
      o[e + 1] = V.y;
      o[e + 2] = V.z;
      o[e + 3] = 0.02;
      o[e + 11] = 0.01;
      o[e + 12] = 1;
      o[e + 15] = f.occ;
      w++;
    }

    f.g.instanceCount = w;
    f.mesh.visible = w > 0;

    if (w) {
      upd(f.ib, w * 16);
    }
  }

  /* decals: estándar iluminado (sangre húmeda), instanciado */
  const DN = 96;
  const SMALL = 32;
  const dMat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    specular: 0x9a8f8f,
    shininess: 110,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  });

  dMat.onBeforeCompile = (s) => {
    s.uniforms.dA = { value: datlas };
    s.uniforms.dN = { value: noise };
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 iD;attribute vec3 iE;varying vec2 vQ;varying vec4 vI;varying vec3 vE;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvQ=vec2(position.x,-position.z)*.99+.5;vI=iD;vE=iE;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D dA,dN;varying vec2 vQ;varying vec4 vI;varying vec3 vE;',
      )
      .replace(
        '#include <color_fragment>',
        `float tl=floor(vI.x+.5);vec3 at=texture2D(dA,(vec2(mod(tl,4.),floor(tl/4.))+vQ)*vec2(.25,.5)).rgb;float er=texture2D(dN,vQ*.6+vI.w).r;
// Las derivadas van antes del discard: después no están definidas y en algunas gráficas salen NaN.
vec3 bX=dFdx(-vViewPosition),bY=dFdy(-vViewPosition);float hh=at.g*.005+at.r*.004;float hX=dFdx(hh),hY=dFdy(hh);
float fa=vI.y;float al,wet=0.;
if(tl<3.5){float cut=.5+(1.-fa)*.65*(.4+er);al=smoothstep(cut-.07,cut+.06,at.r)*.97;diffuseColor.rgb=mix(vec3(.105,.0016,.0014),vec3(.030,.0005,.0006),smoothstep(.2,.8,at.g))*(.75+.5*er);wet=1.;}
else if(tl<5.5){al=smoothstep(.12,.55,at.r)*fa;diffuseColor.rgb=vec3(.004);}
else if(tl<6.5){al=smoothstep(.15,.9,at.r+(er-.5)*.3)*.86*fa;diffuseColor.rgb=vec3(.006,.0055,.005);}
else{al=smoothstep(.1,.6,at.r)*fa*.6;diffuseColor.rgb=vec3(.01);}
diffuseColor.a=al;if(al<.01)discard;`,
      )
      .replace(
        '#include <specularmap_fragment>',
        'float specularStrength=wet*(.03+.13*vI.z)*(.5+.8*at.g);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        'if(wet>.5){vec3 r1=cross(bY,normal),r2=cross(normal,bX);float det=dot(bX,r1);vec3 bN=abs(det)*normal-sign(det)*(hX*r1+hY*r2);float bL=dot(bN,bN);if(bL>1e-16)normal=bN*inversesqrt(bL);}',
      )
      .replace(
        '#include <emissivemap_fragment>',
        'if(wet<.5){float ht=vI.z;float m=pow(at.b,mix(2.6,.75,min(ht,1.)));totalEmissiveRadiance+=(vE*m+vec3(max(vE.r,max(vE.g,vE.b)))*pow(at.b,3.)*.3*min(ht,1.))*ht*(.75+.5*er);}',
      );
  };

  dMat.customProgramCacheKey = () => 'fxdecal';
  const dg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const dD = new THREE.InstancedBufferAttribute(new Float32Array(DN * 4), 4).setUsage(
    THREE.DynamicDrawUsage,
  );
  const dE = new THREE.InstancedBufferAttribute(new Float32Array(DN * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  dg.setAttribute('iD', dD);
  dg.setAttribute('iE', dE);
  const dMesh = new THREE.InstancedMesh(dg, dMat, DN);
  dMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dMesh.frustumCulled = false;
  dMesh.receiveShadow = true;
  dMesh.renderOrder = 2;
  dMesh.count = 0;
  root.add(dMesh);
  const dec = Array.from({ length: DN }, () => ({
    on: false,
    x: 0,
    z: 0,
    sx: 1,
    sz: 1,
    a: 0,
    tile: 0,
    age: 0,
    life: 1,
    fade: 1,
    grow: 0,
    heat: 0,
    cool: 1,
    beat: 0,
    gx: 0,
    seed: 0,
    c: [0, 0, 0],
  }));
  const order = [];
  let dBig = 0;
  let dSm = 0;

  function putDecal(tile, x, z, sx, sz, ang, life, delay, c, heat, cool, grow, small) {
    if (!small && tile < 2) {
      for (let j = order.length; j--;) {
        const o = dec[order[j]];

        if (
          o.tile < 2 &&
          o.age > 0.25 &&
          o.life - o.age > 3 &&
          o.sx > 0.8 &&
          (o.x - x) ** 2 + (o.z - z) ** 2 < (o.sx * 0.34) ** 2
        ) {
          o.gx = Math.min(2.3, Math.hypot(o.gx || o.sx, sx * 0.55));
          o.life = Math.max(o.life, o.age + 22);
          return o;
        }
      }
    } // charcos cercanos se funden

    if (!small && tile === D.spray && order.length > 46 && Math.random() < 0.65) {
      return dec[order[order.length - 1]];
    }

    let i;

    if (small) {
      i = DN - SMALL + dSm;
      dSm = (dSm + 1) % SMALL;
    } else {
      i = dBig;
      dBig = (dBig + 1) % (DN - SMALL);
      const o = dec[(dBig + 7) % (DN - SMALL)];

      if (o.on && o.life - o.age > 1.2) {
        o.life = o.age + 1.2;
      }
    }

    const d = dec[i];
    d.on = true;
    d.gx = 0;
    d.x = x;
    d.z = z;
    d.sx = sx;
    d.sz = sz;
    d.a = ang;
    d.tile = tile;
    d.age = -delay;
    d.life = life;
    d.fade = Math.min(life * 0.4, 4);
    d.grow = grow;
    d.heat = heat;
    d.cool = cool;
    d.beat = 0;
    d.seed = Math.random();

    if (c) {
      d.c[0] = c[0];
      d.c[1] = c[1];
      d.c[2] = c[2];
    } else {
      d.c[0] = d.c[1] = d.c[2] = 0;
    }

    const k = order.indexOf(i);

    if (k >= 0) {
      order.splice(k, 1);
    }

    order.push(i);
    return d;
  }

  const angOf = (dx, dz) => Math.atan2(-dz, dx);

  function smallBlood(x, z, vx, vz, s) {
    const sp = Math.hypot(vx, vz);
    const k = clamp(s * 5, 0.16, 0.5) * rnd(0.8, 1.4);
    putDecal(
      sp > 2.2 && Math.random() < 0.5 ? D.spray : D.drips,
      x,
      z,
      k * (1 + Math.min(1, sp * 0.15)),
      k,
      angOf(vx, vz),
      rnd(9, 15),
      0,
      null,
      0,
      1,
      0.03,
      true,
    );
  }

  function stepDecals(dt) {
    let n = 0;

    for (let j = 0; j < order.length; j++) {
      const i = order[j];
      const d = dec[i];
      d.age += dt;

      if (d.age >= d.life) {
        d.on = false;
        order.splice(j--, 1);
        continue;
      }

      if (d.age < 0) {
        continue;
      }

      if (d.gx > d.sx) {
        const q = 1 + Math.min(1, dt * 1.6) * (d.gx / d.sx - 1);
        d.sx *= q;
        d.sz *= q;
      }

      const g = d.grow ? 1 - (1 - clamp(d.age / d.grow)) ** 3 : 1;
      const gs = 0.35 + 0.65 * g;
      Qa.setFromAxisAngle(UP, d.a);
      let x = d.x;
      let z = d.z;

      if (d.tile === D.spray || d.tile === D.crackL) {
        const o = d.sx * 0.5 * (gs - 1);
        x += Math.cos(d.a) * o;
        z -= Math.sin(d.a) * o;
      }

      M.compose(
        V.set(x, 0.012 + n * 0.00012, z),
        Qa,
        S3.set(d.sx * gs, 1, d.sz * (d.tile === D.crackL ? 1 : gs)),
      );
      M.toArray(dMesh.instanceMatrix.array, n * 16);
      const h =
        d.tile < 4
          ? clamp(1 - d.age / 9)
          : d.beat && d.age < d.beat
            ? d.heat * (0.45 + 0.55 * Math.abs(Math.sin(d.age * (3 + (3 * d.age) / d.beat))))
            : d.heat * Math.exp(-(d.age - d.beat) / d.cool);
      dD.array[n * 4] = d.tile;
      dD.array[n * 4 + 1] = clamp((d.life - d.age) / d.fade);
      dD.array[n * 4 + 2] = h;
      dD.array[n * 4 + 3] = d.seed;
      dE.array[n * 3] = d.c[0];
      dE.array[n * 3 + 1] = d.c[1];
      dE.array[n * 3 + 2] = d.c[2];
      n++;
    }

    if (warm && !n) {
      M.compose(center, Qa.identity(), S3.setScalar(0.02));
      M.toArray(dMesh.instanceMatrix.array, 0);
      dD.array[1] = 1;
      n = 1;
    }

    dMesh.count = n;
    dMesh.visible = n > 0;

    if (n) {
      upd(dMesh.instanceMatrix, n * 16);
      upd(dD, n * 4);
      upd(dE, n * 3);
    }
  }

  /* cintas */
  const RV = 3200;
  const rArr = new Float32Array(RV * 12);
  const rIdx = new Uint16Array(RV * 3);
  const rb = new THREE.InterleavedBuffer(rArr, 12).setUsage(THREE.DynamicDrawUsage);
  const rg = new THREE.BufferGeometry();
  ['rA', 'rB', 'rC'].forEach((k, i) =>
    rg.setAttribute(k, new THREE.InterleavedBufferAttribute(rb, 4, i * 4)),
  );
  rg.setAttribute('position', rg.attributes.rA);
  const ri = new THREE.BufferAttribute(rIdx, 1).setUsage(THREE.DynamicDrawUsage);
  rg.setIndex(ri);
  rg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const rMesh = addMesh(
    rg,
    new THREE.ShaderMaterial({
      uniforms: { noise: { value: noise } },
      vertexShader: RIB_VS,
      fragmentShader: RIB_FS,
      ...PREMULT,
    }),
    13,
  );
  const RS = 26;
  const ribs = Array.from({ length: 48 }, () => ({
    on: false,
    open: false,
    line: false,
    n: 0,
    s: new Float32Array(RS * 8),
    c: [1, 1, 1],
    I: 1,
    life: 0.2,
    w: 1,
    seed: 0,
    len: 0,
    gen: 0,
    lx: 0,
    ly: 0,
    lz: 0,
    lt: 0,
  }));

  function getRib(line, c, w, life, I) {
    const r = ribs.find((r) => !r.on);

    if (!r) {
      return null;
    }

    r.on = r.open = true;
    r.line = line;
    r.n = 0;
    r.c[0] = c[0];
    r.c[1] = c[1];
    r.c[2] = c[2];
    r.w = w;
    r.life = life;
    r.I = I;
    r.seed = Math.random();
    r.len = 0;
    r.gen++;
    return r;
  }

  // muestra: ax ay az dx dy dz largo t
  function pushRib(r, ax, ay, az, bx, by, bz) {
    const s = r.s;

    if (r.n && time - s[(r.n - 1) * 8 + 7] < 1e-5) {
      r.n--;
    }

    if (r.n === RS) {
      s.copyWithin(0, 8, RS * 8);
      r.n--;
    }

    const o = r.n++ * 8;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const L = Math.hypot(dx, dy, dz) || 1;
    s[o] = ax;
    s[o + 1] = ay;
    s[o + 2] = az;
    s[o + 3] = dx / L;
    s[o + 4] = dy / L;
    s[o + 5] = dz / L;
    s[o + 6] = L;
    s[o + 7] = time;
  }

  const cr = (a, b, c, d, t) =>
    0.5 *
    (2 * b +
      (c - a) * t +
      (2 * a - 5 * b + 4 * c - d) * t * t +
      (3 * b - a - 3 * c + d) * t * t * t);
  const tp = new Float32Array(8);

  function stepRibs() {
    let v = 0;
    let ix = 0;

    for (let q = 0; q < ribs.length; q++) {
      const r = ribs[q];

      if (!r.on) {
        continue;
      }

      const s = r.s;
      let drop = 0;

      while (drop < r.n - 1 && time - s[(drop + 1) * 8 + 7] > r.life) {
        drop++;
      }

      if (r.n && time - s[(r.n - 1) * 8 + 7] > r.life) {
        drop = r.n;
      }

      if (drop) {
        s.copyWithin(0, drop * 8, r.n * 8);
        r.n -= drop;
      }

      if (!r.n) {
        if (!r.open) {
          r.on = false;
        }

        continue;
      }

      if (r.n < 2) {
        continue;
      }

      const sub = r.line ? 3 : 7;
      let px = 0;
      let py = 0;
      let pz = 0;
      let first = true;
      let dist = 0;

      for (let i = r.n - 1; i > 0; i--) {
        // de lo nuevo a lo viejo
        const a = Math.min(i + 1, r.n - 1) * 8;
        const b = i * 8;
        const c = (i - 1) * 8;
        const d = Math.max(i - 2, 0) * 8;
        const last = i === 1;

        for (let k = 0; k < sub + (last ? 1 : 0); k++) {
          if (v >= RV - 2) {
            break;
          }

          const t = k / sub;

          for (let m = 0; m < 7; m++) {
            tp[m] = cr(s[a + m], s[b + m], s[c + m], s[d + m], t);
          }

          const age = clamp((time - (s[b + 7] + (s[c + 7] - s[b + 7]) * t)) / r.life);
          let ax = tp[0];
          let ay = tp[1];
          let az = tp[2];
          let bx;
          let by;
          let bz;
          const nl = Math.hypot(tp[3], tp[4], tp[5]) || 1;

          if (r.line) {
            let tx;
            let ty;
            let tz;

            if (first) {
              tx = s[b] - s[c];
              ty = s[b + 1] - s[c + 1];
              tz = s[b + 2] - s[c + 2];
            } else {
              tx = px - ax;
              ty = py - ay;
              tz = pz - az;
            }

            V.set(tx, ty, tz)
              .cross(camF)
              .normalize()
              .multiplyScalar(r.w * 0.5 * (1 - age * 0.55));
            bx = ax + V.x;
            by = ay + V.y;
            bz = az + V.z;
            px = ax;
            py = ay;
            pz = az;
            ax -= V.x;
            ay -= V.y;
            az -= V.z;

            if (!first) {
              dist += Math.hypot(tx, ty, tz);
            }
          } else {
            const L = tp[6] / nl;
            const f = 1 - r.w;
            bx = ax + tp[3] * L;
            by = ay + tp[4] * L;
            bz = az + tp[5] * L;

            if (!first) {
              dist += Math.hypot(bx - px, by - py, bz - pz);
            }

            V.set(
              s[b] + s[b + 3] * s[b + 6] - s[c] - s[c + 3] * s[c + 6],
              s[b + 1] + s[b + 4] * s[b + 6] - s[c + 1] - s[c + 4] * s[c + 6],
              s[b + 2] + s[b + 5] * s[b + 6] - s[c + 2] - s[c + 5] * s[c + 6],
            ).normalize();
            V2.set(tp[3] / nl, tp[4] / nl, tp[5] / nl).cross(V);
            const fc = Math.abs(V2.dot(camF));

            if (fc < 0.4) {
              V.cross(camF).normalize();
              const w = (0.4 - fc) * L * 0.7;
              ax += V.x * w;
              ay += V.y * w;
              az += V.z * w;
            }

            px = bx;
            py = by;
            pz = bz;
            ax += (bx - ax) * f;
            ay += (by - ay) * f;
            az += (bz - az) * f;
          }

          for (let e = 0; e < 2; e++) {
            const o = (v + e) * 12;
            rArr[o] = e ? bx : ax;
            rArr[o + 1] = e ? by : ay;
            rArr[o + 2] = e ? bz : az;
            rArr[o + 3] = age;
            rArr[o + 4] = r.c[0];
            rArr[o + 5] = r.c[1];
            rArr[o + 6] = r.c[2];
            rArr[o + 7] = e;
            rArr[o + 8] = r.line ? 1 : 0;
            rArr[o + 9] = r.seed;
            rArr[o + 10] = r.I;
            rArr[o + 11] = r.len - dist;
          }

          if (!first) {
            rIdx[ix++] = v - 2;
            rIdx[ix++] = v - 1;
            rIdx[ix++] = v;
            rIdx[ix++] = v - 1;
            rIdx[ix++] = v + 1;
            rIdx[ix++] = v;
          }

          first = false;
          v += 2;
        }
      }
    }

    if (warm && !ix) {
      for (let i = 0; i < 3; i++) {
        rArr.fill(0.3, i * 12, i * 12 + 12);
        rArr[i * 12] = center.x + (i & 1) * 0.02;
        rArr[i * 12 + 1] = center.y + (i >> 1) * 0.02;
        rArr[i * 12 + 2] = center.z;
        rIdx[i] = i;
      }

      v = 3;
      ix = 3;
    }

    rg.setDrawRange(0, ix);
    rMesh.visible = ix > 0;

    if (ix) {
      upd(rb, v * 12);
      upd(ri, ix);
    }
  }

  /* láminas: modo inmediato + temporizadas */
  const CN = 260;
  const CS = 20;
  const cOut = new Float32Array(CN * CS);
  const cb = new THREE.InstancedInterleavedBuffer(cOut, CS).setUsage(THREE.DynamicDrawUsage);
  const cg = quad(new THREE.InstancedBufferGeometry());
  [
    ['iP', 3, 0],
    ['iX', 3, 3],
    ['iY', 3, 6],
    ['iC', 3, 9],
    ['iQ', 4, 12],
    ['iR', 4, 16],
  ].forEach(([k, n, o]) => cg.setAttribute(k, new THREE.InterleavedBufferAttribute(cb, n, o)));
  const cMesh = addMesh(
    cg,
    new THREE.ShaderMaterial({
      uniforms: { noise: { value: noise }, uT },
      vertexShader: CARD_VS,
      fragmentShader: CARD_FS,
      ...PREMULT,
    }),
    12,
  );
  let cN = 0;

  function batch(geo, cap, vs, fs, order, side = THREE.DoubleSide, xu = null) {
    const out = new Float32Array(cap * CS);
    const ib = new THREE.InstancedInterleavedBuffer(out, CS).setUsage(THREE.DynamicDrawUsage);
    [
      ['iP', 3, 0],
      ['iX', 3, 3],
      ['iY', 3, 6],
      ['iC', 3, 9],
      ['iQ', 4, 12],
      ['iR', 4, 16],
    ].forEach(([k, n, o]) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, n, o)));
    const b = {
      out,
      ib,
      geo,
      cap,
      n: 0,
      mesh2: null,
      mesh: addMesh(
        geo,
        new THREE.ShaderMaterial({
          uniforms: { noise: { value: noise }, uT, ...xu },
          vertexShader: vs,
          fragmentShader: fs,
          ...PREMULT,
          side,
        }),
        order,
      ),
    };
    batches.push(b);
    return b;
  }

  function addTop(b, order, xu) {
    const m = b.mesh.material;
    const m2 = new THREE.ShaderMaterial({
      uniforms: { ...m.uniforms, ...xu },
      vertexShader: m.vertexShader,
      fragmentShader: m.fragmentShader,
      ...PREMULT,
      side: m.side,
    });
    b.mesh2 = addMesh(b.geo, m2, order);
  }

  const batches = [];

  const flushBatch = (b) => {
    if (warm && !b.n) {
      bcard(
        b,
        0,
        center.x,
        center.y,
        center.z,
        0.02,
        0.02,
        0.02,
        0,
        0.02,
        0,
        ICE,
        0,
        0,
        0.05,
        1,
        0.1,
        0,
        0,
      );
    }

    b.geo.instanceCount = b.n;
    b.mesh.visible = b.n > 0;

    if (b.mesh2) {
      b.mesh2.visible = b.n > 0;
    }

    if (b.n) {
      upd(b.ib, b.n * CS);
    }

    b.last = b.n;
    b.n = 0;
  };

  function bcard(b, ty, x, y, z, ax, ay, az, bx, by, bz, c, t, seed, I, e0, e1, e2, e3) {
    if (b.n >= b.cap || I <= 0.002) {
      return;
    }

    const o = b.n++ * CS;
    const a = b.out;
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = ax;
    a[o + 4] = ay;
    a[o + 5] = az;
    a[o + 6] = bx;
    a[o + 7] = by;
    a[o + 8] = bz;
    a[o + 9] = c[0];
    a[o + 10] = c[1];
    a[o + 11] = c[2];
    a[o + 12] = ty;
    a[o + 13] = t;
    a[o + 14] = seed;
    a[o + 15] = I;
    a[o + 16] = e0;
    a[o + 17] = e1;
    a[o + 18] = e2;
    a[o + 19] = e3;
  }

  function card(ty, x, y, z, ax, ay, az, bx, by, bz, c, t, seed, I, e0 = 0) {
    if (cN >= CN) {
      return;
    }

    const o = cN++ * CS;
    const a = cOut;
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = ax;
    a[o + 4] = ay;
    a[o + 5] = az;
    a[o + 6] = bx;
    a[o + 7] = by;
    a[o + 8] = bz;
    a[o + 9] = c[0];
    a[o + 10] = c[1];
    a[o + 11] = c[2];
    a[o + 12] = ty;
    a[o + 13] = t;
    a[o + 14] = seed;
    a[o + 15] = I;
    a[o + 16] = e0;
  }

  const tc = Array.from({ length: 190 }, () => ({
    on: false,
    b: null,
    fade: 0,
    narrow: 0,
    e1: 0,
    e2: 0,
    ty: 0,
    f: 0,
    x: 0,
    y: 0,
    z: 0,
    X: new THREE.Vector3(),
    Y: new THREE.Vector3(),
    v: new THREE.Vector3(),
    c: [0, 0, 0],
    t: 0,
    dur: 1,
    seed: 0,
    I: 1,
    e0: 0,
    grow: 0,
  }));
  let tci = 0;

  // f: 0 fija · 1 mirando a cámara · 2 vertical girada hacia cámara
  function timed(ty, f, x, y, z, w, h, c, I, dur, e0 = 0, grow = 0) {
    const o = tc[tci];
    tci = (tci + 1) % tc.length;
    o.on = true;
    o.b = null;
    o.narrow = 0;
    o.ty = ty;
    o.f = f;
    o.x = x;
    o.y = y;
    o.z = z;
    o.X.set(w, 0, 0);
    o.Y.set(0, 0, h);
    o.v.set(0, 0, 0);
    o.c[0] = c[0];
    o.c[1] = c[1];
    o.c[2] = c[2];
    o.I = I;
    o.t = 0;
    o.dur = dur;
    o.e0 = e0;
    o.grow = grow;
    o.seed = Math.random();
    return o;
  }

  function timedB(b, ty, f, x, y, z, w, h, c, I, dur) {
    const o = timed(ty, f, x, y, z, w, h, c, I, dur);
    o.b = b;
    o.fade = 1;
    o.e1 = o.e2 = 0;
    return o;
  }

  function stepCards(dt) {
    for (const o of tc) {
      if (!o.on) {
        continue;
      }

      o.t += dt;

      if (o.t >= o.dur) {
        o.on = false;
        continue;
      }

      const t = o.t / o.dur;
      const g = 1 + o.grow * (1 - (1 - t) ** 2);
      o.x += o.v.x * dt;
      o.y += o.v.y * dt;
      o.z += o.v.z * dt;
      const w = o.X.x * g;
      const h = o.Y.z * g;

      if (o.b) {
        const I = o.fade
          ? o.I * Math.min(1, o.t / Math.min(0.12, o.dur * 0.25)) * (1 - sst(0.6, 1, t))
          : o.I;
        const e0 = o.narrow ? o.e0 * (1 - t) ** 1.5 * Math.min(1, o.t / 0.05) : o.e0;

        if (o.f === 1) {
          bcard(
            o.b,
            o.ty,
            o.x,
            o.y,
            o.z,
            camR.x * w,
            camR.y * w,
            camR.z * w,
            camU.x * h,
            camU.y * h,
            camU.z * h,
            o.c,
            t,
            o.seed,
            I,
            e0,
            o.e1,
            o.e2,
            0,
          );
        } else if (o.f === 2) {
          bcard(
            o.b,
            o.ty,
            o.x,
            o.y + h,
            o.z,
            camR.x * w,
            0,
            camR.z * w,
            0,
            h,
            0,
            o.c,
            t,
            o.seed,
            I,
            e0,
            o.e1,
            o.e2,
            0,
          );
        } else {
          bcard(
            o.b,
            o.ty,
            o.x,
            o.y,
            o.z,
            o.X.x * g,
            o.X.y * g,
            o.X.z * g,
            o.Y.x * g,
            o.Y.y * g,
            o.Y.z * g,
            o.c,
            t,
            o.seed,
            I,
            e0,
            o.e1,
            o.e2,
            0,
          );
        }

        continue;
      }

      if (o.f === 1) {
        card(
          o.ty,
          o.x,
          o.y,
          o.z,
          camR.x * w,
          camR.y * w,
          camR.z * w,
          camU.x * h,
          camU.y * h,
          camU.z * h,
          o.c,
          t,
          o.seed,
          o.I,
          o.e0,
        );
      } else if (o.f === 2) {
        card(
          o.ty,
          o.x,
          o.y + h,
          o.z,
          camR.x * w,
          0,
          camR.z * w,
          0,
          h,
          0,
          o.c,
          t,
          o.seed,
          o.I,
          o.e0,
        );
      } else {
        card(
          o.ty,
          o.x,
          o.y,
          o.z,
          o.X.x * g,
          o.X.y * g,
          o.X.z * g,
          o.Y.x * g,
          o.Y.y * g,
          o.Y.z * g,
          o.c,
          t,
          o.seed,
          o.I,
          o.e0,
        );
      }
    }
  }

  /* sólidos instanciados: hielo, piedra, flecha */
  const solids = [];

  function solid(geo, cap, color, rough, metal, fres, shadow) {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: metal,
    });

    m.onBeforeCompile = (s) => {
      s.uniforms.dN = { value: noise };
      s.uniforms.uT = uT;
      s.uniforms.uFr = { value: fres };
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float aGlow,aFlap;attribute vec4 iG;attribute vec3 iT;uniform float uT;varying float vG;varying vec4 vI;varying vec3 vL,vT;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvG=aGlow;vI=iG;vT=iT;vL=position+floor(iG.w)*.37;if(aFlap>0.){float fl=sin(uT*17.+iG.w*2.)*.75+.18;transformed.y+=fl*aFlap*.34;transformed.x*=1.-.28*abs(fl)*min(aFlap,1.);}',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D dN;uniform float uFr;varying float vG;varying vec4 vI;varying vec3 vL,vT;',
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\nfloat nz=texture2D(dN,vL.xy*.55+vL.z*.4).r,nr=texture2D(dN,vL.zy*.9+vL.x*.3).g;diffuseColor.rgb*=(.45+1.1*nz)*vT;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.2);totalEmissiveRadiance+=vI.rgb*(vG*(.35+.9*nr)+fr*uFr+smoothstep(.72,.95,nr)*uFr*.5);`,
        );
    };

    m.customProgramCacheKey = () => 'fxsolid';
    const g4 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(
      THREE.DynamicDrawUsage,
    );
    geo.setAttribute('iG', g4);
    const t3 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    geo.setAttribute('iT', t3);

    if (!geo.attributes.aFlap) {
      geo.setAttribute(
        'aFlap',
        new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1),
      );
    }

    const mesh = new THREE.InstancedMesh(geo, m, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.visible = false;
    root.add(mesh);
    const k = { mesh, g4, t3, cap, n: 0, shadow };
    solids.push(k);
    return k;
  }

  const ice = solid(spikeGeo(), 260, 0x4f7f9c, 0.22, 0.05, 0.55, true);
  const stone = solid(stoneGeo(), 240, 0x4a4c50, 0.9, 0, 0.05, true);
  const arrows = solid(arrowGeo(), 48, 0x6a5340, 0.7, 0.1, 0.3, false);

  function putSolid(k, m, c, I, tr = 1, tg = 1, tb = 1) {
    if (k.n >= k.cap) {
      return;
    }

    const i = k.n++;
    m.toArray(k.mesh.instanceMatrix.array, i * 16);
    const a = k.g4.array;
    a[i * 4] = c[0] * I;
    a[i * 4 + 1] = c[1] * I;
    a[i * 4 + 2] = c[2] * I;
    a[i * 4 + 3] = i;
    const b = k.t3.array;
    b[i * 3] = tr;
    b[i * 3 + 1] = tg;
    b[i * 3 + 2] = tb;
  }

  const flush = (k) => {
    if (warm && !k.n) {
      M.compose(center, Qa.identity(), S3.setScalar(0.01));
      putSolid(k, M, ICE, 0);
    }

    k.mesh.count = k.n;
    k.mesh.visible = k.n > 0;

    if (k.n) {
      upd(k.mesh.instanceMatrix, k.n * 16);
      upd(k.g4, k.n * 4);
      upd(k.t3, k.n * 3);
    }

    k.n = 0;
  };

  const props = Array.from({ length: 480 }, () => ({
    on: false,
    ice: false,
    k: null,
    tn: 0,
    fly: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    q: new THREE.Quaternion(),
    ax: new THREE.Vector3(),
    spin: 0,
    sx: 1,
    sy: 1,
    sz: 1,
    t: 0,
    dur: 1,
    rise: 0.08,
    c: ICE,
    I: 1,
  }));
  let pi = 0;

  function prop(isIce, x, z, sx, sy, sz, tiltX, yaw, tiltZ, delay, dur, c, I) {
    let p;

    for (let i = 0; i < 24; i++) {
      p = props[pi];
      pi = (pi + 1) % props.length;

      if (!p.on) {
        break;
      }
    }

    p.on = true;
    p.k = isIce === true ? ice : isIce === false ? stone : isIce;
    p.ice = p.k !== stone;
    p.tn = 0;
    p.fly = false;
    p.x = x;
    p.z = z;
    p.y = 0;
    p.sx = sx;
    p.sy = sy;
    p.sz = sz;
    p.q.setFromEuler(Eu.set(tiltX, yaw, tiltZ, 'YXZ'));
    p.t = -delay;
    p.dur = dur;
    p.rise = 0.09;
    p.c = c;
    p.I = I;
    return p;
  }

  function debris(isIce, x, y, z, vx, vy, vz, s, c, I) {
    const p = prop(
      isIce,
      x,
      z,
      isIce ? s * 1.4 : s * rnd(0.7, 1.2),
      s * rnd(0.7, 1.3),
      isIce ? s * 1.4 : s,
      rnd(TAU),
      rnd(TAU),
      0,
      0,
      rnd(1.1, 2.2),
      c,
      I,
    );
    p.fly = true;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
    p.spin = rnd(6, 18);
  }

  function stepProps(dt) {
    for (const p of props) {
      if (!p.on) {
        continue;
      }

      p.t += dt;

      if (p.t >= p.dur) {
        p.on = false;
        continue;
      }

      if (p.t < 0) {
        continue;
      }

      const k = p.t / p.dur;
      let s;
      let y;
      let e;

      if (p.fly) {
        p.vy -= 17 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        if (p.y < p.sy * 0.3) {
          p.y = p.sy * 0.3;

          if (p.vy < 0) {
            p.vy *= -0.35;
            p.vx *= 0.55;
            p.vz *= 0.55;
            p.spin *= 0.45;

            if (p.vy < 0.5) {
              p.vy = 0;
              p.spin = 0;
            }
          }
        }

        if (p.spin) {
          p.q.premultiply(Qa.setFromAxisAngle(p.ax, p.spin * dt));
        }

        s = 1 - sst(0.7, 1, k);
        y = p.y;
        e = (1 - k) ** 3;
      } else {
        const r = clamp(p.t / p.rise);
        const o = 1 + 2.6 * (r - 1) ** 3 + 1.6 * (r - 1) ** 2;
        const f = sst(0.62, 1, k);
        y = p.sy * (p.ice ? -0.55 * (1 - o) - 0.9 * f : -0.75 + 0.95 * o - 0.8 * f);
        s = p.ice ? 0.4 + 0.6 * o : 1;
        e = 0.18 + 0.82 * (1 - clamp(p.t / (p.dur * 0.6))) ** 2;
      }

      M.compose(V.set(p.x, y, p.z), p.q, S3.set(p.sx * s, p.sy * s, p.sz * s));

      if (p.tn < 0) {
        putSolid(p.k, M, p.c, p.I * e, 0.1, 0.06, 0.12);
      } else {
        putSolid(p.k, M, p.c, p.I * e);
      }
    }
  }

  /* chorros de sangre / emisores */
  const jets = Array.from({ length: 20 }, () => ({
    on: false,
    kind: 0,
    x: 0,
    y: 0,
    z: 0,
    dx: 0,
    dy: 0,
    dz: 0,
    t: 0,
    dur: 0,
    acc: 0,
    rate: 0,
    s: 1,
  }));

  function jet(kind, x, y, z, dx, dy, dz, dur, rate, s) {
    const j = jets.find((j) => !j.on);

    if (!j) {
      return;
    }

    j.on = true;
    j.kind = kind;
    j.x = x;
    j.y = y;
    j.z = z;
    j.dx = dx;
    j.dy = dy;
    j.dz = dz;
    j.dur = dur;
    j.rate = rate;
    j.t = j.acc = 0;
    j.s = s;
  }

  function stepJets(dt) {
    for (const j of jets) {
      if (!j.on) {
        continue;
      }

      j.t += dt;

      if (j.t > j.dur) {
        j.on = false;
        continue;
      }

      j.acc += dt * j.rate * qual;
      const k = 1 - j.t / j.dur;

      while (j.acc > 1) {
        j.acc--;

        if (j.kind === 0) {
          const pu = 0.55 + 0.45 * Math.abs(Math.sin(j.t * 17));
          const sp = pu * (0.5 + 0.5 * k);
          const w = 0.28;
          emit(
            matter,
            Math.random() < 0.2 ? T.splat : T.drop,
            j.x,
            j.y,
            j.z,
            j.dx * sp + rnd(-w, w),
            j.dy * sp + rnd(-w, w),
            j.dz * sp + rnd(-w, w),
            1.4,
            rnd(0.035, 0.08) * j.s,
            0.025,
            BLOOD,
            rnd(0.7, 1.1),
            1,
            13,
            0.2,
            0.014,
            LAND,
          );
        } else {
          const a = rnd(TAU);
          const R = rnd(0.1, 0.6) * j.s;
          emit(
            glow,
            T.ember,
            j.x + Math.cos(a) * R,
            j.y,
            j.z + Math.sin(a) * R,
            0,
            rnd(0.6, 1.8),
            0,
            rnd(0.7, 1.4),
            rnd(0.018, 0.035),
            0.008,
            FIRE,
            5,
            1,
            -0.6,
            0.8,
            0.02,
            FLICK | COOL,
            3,
          );
        }
      }
    }
  }

  /* ───────── ráfagas ───────── */
  let bloodB = 0; // cubo con fuga: en una matanza simultánea cada muerte extra sangra menos

  const cnt = (n) => {
    const q = matter.n + glow.n;
    return Math.max(1, Math.round(n * qual * (q > 450 ? Math.max(0.35, 1 - (q - 450) / 1000) : 1)));
  };

  const DIR = new THREE.Vector3();

  function smoke(n, x, y, z, sp, up, s0, s1, life, c, k, a, vx = 0, vz = 0) {
    for (let i = cnt(n); i--;) {
      const an = rnd(TAU);
      const v = sp * rnd(0.35, 1);
      emit(
        matter,
        [2, 3, 13][(Math.random() * 3) | 0],
        x + Math.cos(an) * s0 * 0.4,
        y + rnd(-0.05, 0.1),
        z + Math.sin(an) * s0 * 0.4,
        Math.cos(an) * v + vx,
        up * rnd(0.4, 1.2),
        Math.sin(an) * v + vz,
        life * rnd(0.65, 1.2),
        s0 * rnd(1, 1.6),
        s1 * rnd(1, 1.6),
        c,
        k * rnd(0.7, 1.15),
        a,
        -0.05,
        2.6,
        0,
        SOFT,
        0.25,
        rnd(-0.7, 0.7),
      );
    }
  }

  function sparks(n, x, y, z, dx, dy, dz, cone, s0, s1, c, k, life = 0.45, size = 0.02) {
    for (let i = cnt(n); i--;) {
      let a = rnd(-1, 1);
      let b = rnd(-1, 1);
      let e = rnd(-1, 1);
      let l = Math.hypot(a, b, e) || 1;
      a = dx + (a / l) * cone;
      b = dy + (b / l) * cone;
      e = dz + (e / l) * cone;
      l = Math.hypot(a, b, e) || 1;
      const v = s0 + (s1 - s0) * Math.random() ** 1.6;
      emit(
        glow,
        T.spark,
        x,
        y,
        z,
        (a / l) * v,
        (b / l) * v,
        (e / l) * v,
        life * rnd(0.45, 1.25),
        size * rnd(0.6, 1.3),
        size * 0.35,
        c,
        k,
        1,
        11,
        2.2,
        0.034,
        BOUNCE | COOL,
      );
    }
  }

  const flash = (tile, x, y, z, s0, s1, c, k, life) =>
    emit(glow, tile, x, y, z, 0, 0, 0, life, s0, s1, c, k, 1, 0, 0, 0, 0);
  const BURST = {
    blood(x, y, z, s, d) {
      const L = Math.max(d.length(), 1e-3);
      const dx = d.x / L;
      const dz = d.z / L;

      if (!gore) {
        BURST.dust(x, y, z, s * 0.5, d);
        return;
      }

      const full = bloodB < 3;
      bloodB += 0.5 * s;
      const s0 = s;

      if (!full) {
        s *= 0.4;
      }

      for (let i = cnt(30 * s); i--;) {
        const v = rnd(1.2, 6.8);
        const sp = rnd(-0.55, 0.55);
        emit(
          matter,
          T.drop,
          x,
          y,
          z,
          (dx - dz * sp) * v,
          rnd(0.4, 3.6),
          (dz + dx * sp) * v,
          1.6,
          rnd(0.024, 0.068) * (0.75 + 0.25 * s),
          0.022,
          BLOOD,
          rnd(0.6, 1.3),
          1,
          13,
          0.4,
          0.017,
          LAND,
        );
      }

      for (let i = cnt(5 * s); i--;) {
        const v = rnd(1, 3.4);
        emit(
          matter,
          T.splat,
          x,
          y,
          z,
          dx * v + rnd(-0.8, 0.8),
          rnd(0.4, 2),
          dz * v + rnd(-0.8, 0.8),
          rnd(0.2, 0.36),
          0.08 * s,
          0.18 * s,
          BLOOD,
          rnd(0.5, 0.95),
          1,
          7,
          1.5,
          0,
          0,
          0,
          rnd(-3, 3),
        );
      }

      for (let i = cnt(3); i--;) {
        emit(
          matter,
          T.mist,
          x,
          y,
          z,
          dx * rnd(0.6, 2),
          rnd(0.1, 0.7),
          dz * rnd(0.6, 2),
          rnd(0.3, 0.55),
          0.1 + 0.04 * s,
          0.25 + 0.1 * s,
          BLOOD,
          0.8,
          0.42,
          0.8,
          3,
          0,
          SOFT,
        );
      }

      for (let i = cnt(3 * s); i--;) {
        const v = rnd(1.5, 4.5);
        emit(
          matter,
          T.string,
          x,
          y,
          z,
          dx * v + rnd(-0.9, 0.9),
          rnd(0.8, 3),
          dz * v + rnd(-0.9, 0.9),
          1.1,
          rnd(0.05, 0.085) * (0.7 + 0.3 * s),
          0.04,
          BLOOD,
          rnd(0.8, 1.3),
          1,
          11,
          0.5,
          0.05,
          LAND,
        );
      }

      if (!full && bloodB > 6) {
        return;
      }

      const r = rnd(0.65, 1.05) * (0.6 + 0.4 * s0);
      const a = angOf(dx, dz) + rnd(-0.25, 0.25);
      putDecal(
        Math.random() < 0.5 ? D.spray : (Math.random() * 2) | 0,
        x + dx * 0.75 * s,
        z + dz * 0.75 * s,
        r * 1.15,
        r * 0.9,
        a,
        rnd(22, 30),
        0.16,
        null,
        0,
        1,
        0.12,
      );
    },
    bloodBig(x, y, z, s, d) {
      if (!gore) {
        BURST.dust(x, y, z, s, d);
        return;
      }

      const full = bloodB < 3;
      BURST.blood(x, y, z, 1.9 * s, d);
      const L = Math.max(d.length(), 1e-3);
      const dx = d.x / L;
      const dz = d.z / L;

      for (let i = 0; i < (full ? 3 : 1); i++) {
        const a = rnd(-0.7, 0.7);
        jet(
          0,
          x,
          y,
          z,
          (dx - dz * a) * rnd(1.5, 3.6),
          rnd(3, 5.4),
          (dz + dx * a) * rnd(1.5, 3.6),
          rnd(0.35, 0.7),
          75,
          s,
        );
      }

      for (let i = cnt(6); i--;) {
        const a = rnd(TAU);
        const v = rnd(1, 3);
        emit(
          matter,
          T.chip,
          x,
          y,
          z,
          Math.cos(a) * v + dx * 2,
          rnd(2, 4.5),
          Math.sin(a) * v + dz * 2,
          2,
          rnd(0.03, 0.06),
          0.03,
          BLOOD,
          0.55,
          1,
          13,
          0.3,
          0,
          BOUNCE,
          0,
          rnd(-12, 12),
        );
      }

      putDecal(
        (Math.random() * 2) | 0,
        x + dx * 0.25,
        z + dz * 0.25,
        1.25 * s,
        1.25 * s,
        rnd(TAU),
        32,
        0.22,
        null,
        0,
        1,
        1.8,
      );

      if (full) {
        for (let i = 0; i < 2; i++) {
          const a = angOf(dx, dz) + rnd(-0.9, 0.9);
          const r = rnd(1, 1.7) * s;
          putDecal(
            i & 1,
            x + Math.cos(a) * r,
            z - Math.sin(a) * r,
            1.05 * s,
            0.85 * s,
            a,
            28,
            0.2 + i * 0.08,
            null,
            0,
            1,
            0.12,
          );
        }
      }
    },
    sparks(x, y, z, s, d) {
      sparks(
        28 * s,
        x,
        y,
        z,
        d.x,
        d.y + 0.35,
        d.z,
        0.75,
        3,
        13,
        FIRE,
        7,
        0.42,
        0.024 * (0.7 + 0.3 * s),
      );
      flash(T.flash, x, y, z, 0.13 * s, 0.34 * s, GOLD, 1.8, 0.07);
      flash(T.glow, x, y, z, 0.35 * s, 0.5 * s, FIRE, 0.7, 0.14);
      smoke(2, x, y, z, 0.6, 0.5, 0.1, 0.32, 0.5, DUST, 0.8, 0.4);
      pulse(x, y, z, FIRE, 14 * s, 0.12);
    },
    parry(x, y, z, s, d) {
      timed(8, 1, x, y, z, 1.45 * s, 1.45 * s, GOLD, 1.9, 0.34);
      flash(T.star, x, y, z, 1.25 * s, 0.5 * s, GOLD, 2.2, 0.16);
      flash(T.glow, x, y, z, 0.8 * s, 1.3 * s, GOLD, 0.55, 0.25);
      sparks(
        44 * s,
        x,
        y,
        z,
        d.x * 0.8,
        d.y * 0.8 + 0.15,
        d.z * 0.8,
        1.1,
        3,
        14,
        GOLD,
        6.5,
        0.6,
        0.024,
      );

      for (let i = cnt(12); i--;) {
        emit(
          glow,
          T.ember,
          x,
          y,
          z,
          rnd(-1.6, 1.6),
          rnd(-0.2, 2.2),
          rnd(-1.6, 1.6),
          rnd(0.6, 1.2),
          rnd(0.02, 0.035),
          0.008,
          GOLD,
          5,
          1,
          0.4,
          1.8,
          0.02,
          FLICK | COOL,
          3,
        );
      }

      const r = timed(1, 0, x, 0.06, z, 2.1 * s, 2.1 * s, GOLD, 1, 0.42, 0.12);
      r.seed = rnd();
      pulse(x, y, z, GOLD, 55 * s, 0.3);
    },
    embers(x, y, z, s, d) {
      for (let i = cnt(12 * s); i--;) {
        emit(
          glow,
          T.ember,
          x + rnd(-0.3, 0.3) * s,
          y + rnd(-0.2, 0.2),
          z + rnd(-0.3, 0.3) * s,
          d.x * rnd(1.5) + rnd(-0.5, 0.5),
          rnd(0.3, 1.6),
          d.z * rnd(1.5) + rnd(-0.5, 0.5),
          rnd(0.7, 1.7),
          rnd(0.026, 0.055),
          0.012,
          FIRE,
          6,
          1,
          -0.5,
          0.9,
          0.02,
          FLICK | COOL,
          3.5,
        );
      }
    },
    dust(x, y, z, s, d) {
      smoke(
        7 * s,
        x,
        Math.max(y, 0.08),
        z,
        1.5 * s,
        0.45,
        0.16 * s,
        0.62 * s,
        0.95,
        DUST,
        1,
        0.5,
        d.x * 0.8,
        d.z * 0.8,
      );

      for (let i = cnt(5 * s); i--;) {
        emit(
          matter,
          T.chip,
          x,
          y + 0.05,
          z,
          rnd(-1.6, 1.6) + d.x,
          rnd(0.8, 2.4),
          rnd(-1.6, 1.6) + d.z,
          0.8,
          rnd(0.012, 0.028),
          0.012,
          DUST,
          1.3,
          1,
          12,
          0.3,
          0,
          BOUNCE,
          0,
          rnd(-12, 12),
        );
      }
    },
    ash(x, y, z, s) {
      for (let i = cnt(16 * s); i--;) {
        emit(
          matter,
          T.flake,
          x + rnd(-0.35, 0.35) * s,
          y + rnd(-0.4, 0.5) * s,
          z + rnd(-0.35, 0.35) * s,
          rnd(-0.4, 0.4),
          rnd(0.2, 1.3),
          rnd(-0.4, 0.4),
          rnd(1, 2.2),
          rnd(0.024, 0.06),
          0.015,
          DUST,
          rnd(0.5, 1.6),
          1,
          0.1,
          1,
          0,
          0,
          2.6,
          rnd(-5, 5),
        );
      }

      smoke(3 * s, x, y, z, 0.3, 0.7, 0.2, 0.55, 1.2, DUST, 0.4, 0.4);
    },
    ice(x, y, z, s, d) {
      for (let i = cnt(9 * s); i--;) {
        debris(
          true,
          x,
          y,
          z,
          d.x * 2 + rnd(-2.6, 2.6),
          rnd(1, 4.2),
          d.z * 2 + rnd(-2.6, 2.6),
          rnd(0.08, 0.22) * s,
          ICE,
          1.6,
        );
      }

      for (let i = cnt(14 * s); i--;) {
        emit(
          matter,
          T.shard,
          x,
          y,
          z,
          d.x * 2 + rnd(-3, 3),
          rnd(0.6, 4),
          d.z * 2 + rnd(-3, 3),
          rnd(0.4, 0.9),
          rnd(0.02, 0.05),
          0.01,
          ICE,
          rnd(0.5, 1.3),
          1,
          11,
          0.5,
          0,
          BOUNCE,
          0,
          rnd(-14, 14),
        );
      }

      sparks(12 * s, x, y, z, d.x, 0.4, d.z, 1, 1.5, 7, ICE, 4.5, 0.4, 0.017);
      smoke(5 * s, x, y, z, 1.4, 0.3, 0.18 * s, 0.6 * s, 0.8, [0.16, 0.24, 0.32], 0.8, 0.42);
      flash(T.flash, x, y, z, 0.2 * s, 0.55 * s, ICE, 2, 0.1);
      pulse(x, y, z, ICE, 18 * s, 0.16);
    },
    stone(x, y, z, s, d) {
      if (s >= 1.2 && y < 0.8) {
        volumes.spawn('ring', x, 0, z, { size: 3.4 * s, smoke: DUST, alpha: 0.75 });
      }

      for (let i = cnt(8 * s); i--;) {
        debris(
          false,
          x,
          y + 0.05,
          z,
          d.x * 1.8 + rnd(-2.4, 2.4),
          rnd(1.6, 5),
          d.z * 1.8 + rnd(-2.4, 2.4),
          rnd(0.05, 0.17) * s,
          FIRE,
          0,
        );
      }

      smoke(
        8 * s,
        x,
        Math.max(0.1, y),
        z,
        2 * s,
        0.5,
        0.2 * s,
        0.8 * s,
        1.1,
        DUST,
        0.95,
        0.5,
        d.x,
        d.z,
      );
    },
    shieldHit(x, y, z, s, d) {
      timed(8, 1, x, y, z, 0.8 * s, 0.8 * s, ICE, 1.3, 0.2);
      flash(T.flash, x, y, z, 0.18 * s, 0.45 * s, WHITE, 2.2, 0.08);
      sparks(16 * s, x, y, z, d.x, d.y + 0.3, d.z, 0.85, 2, 8.5, FIRE, 5.5, 0.38, 0.019);
      smoke(2, x, y, z, 0.7, 0.3, 0.12, 0.35, 0.5, DUST, 0.9, 0.4);
      pulse(x, y, z, ICE, 16 * s, 0.14);
    },
    spawn(x, y, z, s) {
      putDecal(D.crackR, x, z, 2.1 * s, 2.1 * s, rnd(TAU), 3.4, 0, EMBER, 3.2, 0.9, 0.3);
      timed(2, 2, x, 0, z, 0.95 * s, 0.8 * s, EMBER, 1.1, 0.75);

      for (let i = cnt(9); i--;) {
        const a = rnd(TAU);
        const r = rnd(0.2, 0.5) * s;
        debris(
          false,
          x + Math.cos(a) * r,
          0.05,
          z + Math.sin(a) * r,
          Math.cos(a) * rnd(0.6, 2),
          rnd(1.8, 4.2),
          Math.sin(a) * rnd(0.6, 2),
          rnd(0.05, 0.13) * s,
          EMBER,
          1,
        );
      }

      smoke(9, x, 0.15, z, 1.5 * s, 0.8, 0.25 * s, 0.8 * s, 1.2, DUST, 0.75, 0.5);
      jet(1, x, 0.1, z, 0, 0, 0, 0.7, 26, s);
      pulse(x, 0.6, z, EMBER, 14, 0.6);
    },
    death(x, y, z, s) {
      for (let i = cnt(26 * s); i--;) {
        emit(
          matter,
          T.flake,
          x + rnd(-0.35, 0.35) * s,
          y + rnd(-0.8, 0.5) * s,
          z + rnd(-0.35, 0.35) * s,
          rnd(-0.7, 0.7),
          rnd(0.4, 2),
          rnd(-0.7, 0.7),
          rnd(1, 2.3),
          rnd(0.026, 0.065),
          0.015,
          DUST,
          rnd(0.3, 1.3),
          1,
          -0.1,
          1,
          0,
          0,
          3,
          rnd(-6, 6),
        );
      }

      BURST.embers(x, y, z, 1.9 * s, DIR0);
      smoke(7 * s, x, y - 0.2, z, 0.5, 1.1, 0.26 * s, 0.75 * s, 1.35, DUST, 0.3, 0.62);
      putDecal(D.scorch, x, z, 1.5 * s, 1.5 * s, rnd(TAU), 12, 0, EMBER, 1.6, 0.8, 0.4);
      pulse(x, y, z, EMBER, 12, 0.4);
    },
  };
  const DIR0 = new THREE.Vector3();

  function burst(kind, pos, dir, scale = 1) {
    const f = BURST[kind];

    if (!f) {
      return;
    }

    if (dir) {
      DIR.copy(dir);
    } else {
      DIR.set(0, 0, 0);
    }

    f(pos.x, pos.y, pos.z, scale, DIR);
  }

  function decal(kind, pos, size = 1, dir, color) {
    const a = dir && dir.x * dir.x + dir.z * dir.z > 1e-6 ? angOf(dir.x, dir.z) : null;

    if (kind === 'blood') {
      if (gore) {
        putDecal(
          a === null ? (Math.random() * 2) | 0 : D.spray,
          pos.x,
          pos.z,
          size * (a === null ? 1 : 1.6),
          size,
          a === null ? rnd(TAU) : a,
          rnd(22, 30),
          0,
          null,
          0,
          1,
          0.15,
        );
      }
    } else if (kind === 'crack') {
      putDecal(
        a === null ? D.crackR : D.crackL,
        pos.x,
        pos.z,
        size,
        a === null ? size : Math.min(size * 0.5, 1.3),
        a === null ? rnd(TAU) : a,
        9,
        0,
        toCol(color, ICE),
        3,
        0.85,
        0.12,
      );
    } else if (kind === 'scorch') {
      putDecal(D.scorch, pos.x, pos.z, size, size, rnd(TAU), 14, 0, toCol(color, FIRE), 2, 0.7, 0);
    } else if (kind === 'rune') {
      putDecal(
        D.rune,
        pos.x,
        pos.z,
        size,
        size,
        rnd(TAU),
        1.8,
        0,
        toCol(color, ICE),
        3.2,
        1.1,
        0.18,
      );
    }
  }

  function ring(pos, { color, r0 = 0.3, r1 = 3, dur = 0.45, y, intensity = 1.1 } = {}) {
    const c = toCol(color, ICE);
    const R = r1 / 0.93;
    timed(1, 0, pos.x, y ?? 0.07, pos.z, R, R, c, intensity, dur, r0 / R);
  }

  /** estela de patada: aire y polvo en tono hueso. i: 0 frontal · 1 circular · 2 talón descendente */
  function kick(pos, ry, i, hit) {
    const fx = Math.sin(ry);
    const fz = Math.cos(ry);
    const c = [0.62, 0.55, 0.44];
    const x = pos.x + fx * 0.75;
    const z = pos.z + fz * 0.75;
    const y = i === 2 ? 0.85 : 1;

    if (i) {
      const w = i === 2 ? 1.15 : 1.05;
      const o = timed(0, 0, x, y, z, 1, 1, c, 0.55, 0.24, 0.8, 0.1);

      if (i === 1) {
        o.X.set(fz * w, 0, -fx * w);
      } else {
        o.X.set(0, w, 0);
      }

      o.Y.set(fx * w, i === 1 ? 0 : -0.25, fz * w);
      o.v.set(fx * 1.6, 0, fz * 1.6);
    }

    smoke(
      i === 2 ? 7 : 3,
      pos.x + fx * (i === 2 ? 1.2 : 0.9),
      i === 2 ? 0.1 : 0.95,
      pos.z + fz * (i === 2 ? 1.2 : 0.9),
      i === 2 ? 1.6 : 0.5,
      0.5,
      0.1,
      0.42,
      0.55,
      [0.16, 0.14, 0.12],
      0.8,
      0.32,
      fx * 2.4,
      fz * 2.4,
    );

    if (hit) {
      heat(x + fx * 0.4, 1, z + fz * 0.4, 0.2, 1.1, 0.6, 0.18);
    }
  }

  function pillar(pos, { color, h = 3.5, dur = 0.6, w, intensity = 1.05 } = {}) {
    const c = toCol(color, ICE);
    const W = w || h * 0.24;
    timed(2, 2, pos.x, pos.y || 0, pos.z, W, h * 0.5, c, intensity, dur);
    timed(6, 0, pos.x, 0.06, pos.z, W * 2.2, W * 2.2, c, 0.9 * intensity, dur);

    for (let i = cnt(12); i--;) {
      const a = rnd(TAU);
      const r = rnd(W * 0.5);
      emit(
        glow,
        T.spark,
        pos.x + Math.cos(a) * r,
        rnd(0.1, h * 0.3),
        pos.z + Math.sin(a) * r,
        0,
        rnd(2.5, 7),
        0,
        rnd(0.25, dur),
        0.016,
        0.006,
        c,
        4,
        1,
        0,
        1,
        0.035,
        0,
      );
    }

    pulse(pos.x, 1, pos.z, c, 18, dur);
  }

  function sheet(x, z, dx, dz, len, h, c, I, dur) {
    const o = timed(5, 0, x, h * 0.5, z, 1, 1, c, I, dur, len * 0.5);
    o.X.set(dx * len * 0.5, 0, dz * len * 0.5);
    o.Y.set(0, h * 0.5, 0);
    return o;
  }

  function groundSlash(pos, dir, len = 4, color) {
    const c = toCol(color, ICE);
    const l = Math.hypot(dir.x, dir.z) || 1;
    const dx = dir.x / l;
    const dz = dir.z / l;
    const mx = pos.x + dx * len * 0.5;
    const mz = pos.z + dz * len * 0.5;
    putDecal(
      D.crackL,
      mx,
      mz,
      len * 1.05,
      Math.min(1.5, len * 0.4),
      angOf(dx, dz),
      9,
      0,
      c,
      3.4,
      0.8,
      0.1,
    );
    sheet(mx, mz, dx, dz, len, 1.5, c, 1.5, 0.42);
    sheet(mx + 0.08, mz - 0.08, dx, dz, len * 0.9, 0.7, c, 1.2, 0.6);

    for (let i = cnt(len * 5); i--;) {
      const k = rnd(len);
      const s = rnd(-1, 1);
      emit(
        glow,
        T.spark,
        pos.x + dx * k,
        0.06,
        pos.z + dz * k,
        -dz * s * 2 + dx,
        rnd(2, 6.5),
        dx * s * 2 + dz,
        rnd(0.3, 0.6),
        0.018,
        0.006,
        c,
        5,
        1,
        11,
        1,
        0.025,
        BOUNCE | (c[0] > 0.5 ? COOL : 0),
      );

      if (i % 3 === 0) {
        debris(
          false,
          pos.x + dx * k,
          0.05,
          pos.z + dz * k,
          -dz * s * 2,
          rnd(1.5, 4),
          dx * s * 2,
          rnd(0.04, 0.12),
          c,
          0.6,
        );
      }
    }

    for (let k = 0.3; k < len; k += 0.6) {
      smoke(1.4, pos.x + dx * k, 0.1, pos.z + dz * k, 0.9, 0.5, 0.16, 0.5, 0.9, DUST, 0.85, 0.42);
    }

    pulse(mx, 0.6, mz, c, 26, 0.3);
  }

  /* estela pública */
  function trail(name, { color, width = 1, life, intensity = 1.5, element } = {}) {
    const te = EL[element];

    if (te && color === undefined) {
      color = te.c;
    }

    const heavy = /heavy|judg|pesad/i.test(name || '');
    const c = toCol(color, ICE);
    let r = null;
    let gen = 0;
    let px = 0;
    let py = 0;
    let pz = 0;
    let had = false;
    const L = life || (heavy ? 0.26 : 0.19);
    return {
      push(base, tip) {
        if (!r || r.gen !== gen || !r.open) {
          r = getRib(false, c, clamp(width, 0.1, 1), L, intensity);

          if (!r) {
            return;
          }

          gen = r.gen;
          had = false;
        }

        if (had) {
          const dx = tip.x - px;
          const dy = tip.y - py;
          const dz = tip.z - pz;
          const m = Math.hypot(dx, dy, dz);
          r.len += m;

          if (te && Math.random() < m * 7 * qual) {
            const k = rnd(0.35, 1);
            const u = rnd();
            const v = 1 / Math.max(m, 0.05);
            FE.trailBit(
              te,
              base.x + (tip.x - base.x) * k - dx * u,
              base.y + (tip.y - base.y) * k - dy * u,
              base.z + (tip.z - base.z) * k - dz * u,
              dx * v,
              dy * v,
              dz * v,
            );
          }

          if (m > 0.16 && Math.random() < 0.75 * qual) {
            const k = rnd();
            const v = rnd(2, 5) / m;
            emit(
              glow,
              T.spark,
              px + dx * k,
              py + dy * k,
              pz + dz * k,
              dx * v,
              dy * v + rnd(0.6),
              dz * v,
              rnd(0.18, 0.4),
              0.014,
              0.005,
              c,
              4,
              1,
              6,
              2,
              0.03,
              0,
            );
          }
        }

        px = tip.x;
        py = tip.y;
        pz = tip.z;
        had = true;
        pushRib(r, base.x, base.y, base.z, tip.x, tip.y, tip.z);
      },
      end() {
        if (r && r.gen === gen) {
          r.open = false;
        }

        r = null;
      },
    };
  }

  /* ───────── proyectiles ───────── */
  const HEROK = {
    waveLight: 1,
    waveHeavy: 1,
    rune: 1,
    judgement: 1,
    quake: 1,
    shield: 1,
  };
  const live = [];
  const pool = [];
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const P = new THREE.Vector3();
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const ZA = new THREE.Vector3(0, 0, 1);

  const frame = (p) => {
    p.obj.updateMatrixWorld(true);
    p.obj.matrixWorld.extractBasis(X, Y, Z);
    P.setFromMatrixPosition(p.obj.matrixWorld);
  };

  function closeRibs(p) {
    if (p.r1) {
      p.r1.open = false;
    }

    if (p.r2) {
      p.r2.open = false;
    }

    p.r1 = p.r2 = null;
  }

  const tint = (p, c) => {
    p.c = c;

    for (const r of [p.r1, p.r2]) {
      if (r) {
        r.c[0] = c[0];
        r.c[1] = c[1];
        r.c[2] = c[2];
      }
    }
  };

  class Proj {
    constructor() {
      this.obj = new THREE.Object3D();
      this.q = new THREE.Quaternion();
      this.l = new THREE.Vector3();
    }
    init(kind, element) {
      this.ek = FE.isEl(kind);
      this.ec = EL[element] ? EL[element].c : null;
      this.kind = kind;
      this.t = 0;
      this.dist = 0;
      this.step = 0;
      this.seed = Math.random();
      this.alive = true;
      this.fresh = true;
      this.owner = HEROK[kind] ? 'hero' : 'enemy';
      this.c = this.ec || (HEROK[kind] ? ICE : EMBER);

      if (this.ek) {
        this.owner = 'hero';
        FE.pInit(this, kind, element);
      }

      this.r1 = this.r2 = null;
      this.spin = 0;
      this.fired = false;
      this.q.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 1).normalize();
      const o = this.obj;
      o.position.set(0, 0, 0);
      o.quaternion.identity();
      o.scale.set(1, 1, 1);
      o.visible = true;
      o.name = 'proy_' + kind;
      scene.add(o);
      return this;
    }
    setOwner(o) {
      this.owner = o;

      if (this.ek) {
        tint(this, this.e.c);
        return;
      }

      if (this.ec) {
        tint(this, HEROK[this.kind] || o === 'enemy' ? this.ec : GOLD);
        return;
      }

      tint(this, HEROK[this.kind] ? (o === 'enemy' ? EMBER : ICE) : o === 'hero' ? GOLD : EMBER);
    }
    update(dt) {
      if (!this.alive) {
        return;
      }

      frame(this);
      const k = this.kind;
      const c = this.c;
      const s = X.length();

      if (this.fresh) {
        this.l.copy(P);
        this.fresh = false;

        if (this.ek) {
          FE.pStart(this);
        }

        if (k === 'rune') {
          this.r1 = getRib(true, c, 0.16, 0.15, 1.3);
        }

        if (k === 'arrow') {
          this.r1 = getRib(true, c, 0.085, 0.17, 1.5);
        }

        if (k === 'bolt') {
          this.r1 = getRib(true, c, 0.36, 0.26, 1.1);
        }

        if (k === 'shield') {
          this.r1 = getRib(true, c, 0.13, 0.24, 1.6);
          this.r2 = getRib(true, c, 0.13, 0.24, 1.6);
        }
      }

      this.t += dt;
      const dx = P.x - this.l.x;
      const dy = P.y - this.l.y;
      const dz = P.z - this.l.z;
      const d = Math.hypot(dx, dy, dz);
      this.dist += d;
      X.normalize();
      Y.normalize();
      Z.normalize();

      if (this.ek) {
        FE.pUpdate(this, dt, P, X, Z, s, d);
        this.l.copy(P);
        return;
      }

      if (this.r1 && dt > 0) {
        if (k === 'shield') {
          this.spin += dt * 24;

          for (const ch of this.obj.children) {
            ch.quaternion.copy(flat).multiply(Qa.setFromAxisAngle(ZA, this.spin));
          }

          for (let i = 0; i < 2; i++) {
            const r = i ? this.r2 : this.r1;

            if (!r) {
              continue;
            }

            const a = this.spin + i * Math.PI;
            const x = P.x + (X.x * Math.cos(a) + Z.x * Math.sin(a)) * 0.44;
            const z = P.z + (X.z * Math.cos(a) + Z.z * Math.sin(a)) * 0.44;
            pushRib(r, x, P.y, z, x, P.y + 1, z);
            r.len += d;
          }
        } else {
          const b = k === 'arrow' ? -0.1 : k === 'rune' ? -0.15 : 0;
          pushRib(this.r1, P.x + Z.x * b, P.y + Z.y * b, P.z + Z.z * b, P.x, P.y + 1, P.z);
          this.r1.len += d;
        }
      }

      const q = qual;

      if (k === 'waveLight' || k === 'waveHeavy') {
        const H = k === 'waveHeavy';
        const W = (H ? 1.4 : 0.65) * s;
        this.step += d * (H ? 9 : 4.5) * q;

        while (this.step > 1) {
          this.step--;
          const u = rnd(-1, 1);
          const z = -0.05 - u * u * 0.55;
          const m = Math.random();
          const x0 = P.x - dx * m + X.x * u * W + Z.x * z * W;
          const y0 = P.y - dy * m + rnd(-0.08, 0.08);
          const z0 = P.z - dz * m + X.z * u * W + Z.z * z * W;
          emit(
            glow,
            Math.random() < 0.3 ? T.wisp : T.spark,
            x0,
            y0,
            z0,
            X.x * u * 1.4 + Z.x * rnd(1, 4),
            rnd(-0.6, 1.3),
            X.z * u * 1.4 + Z.z * rnd(1, 4),
            rnd(0.18, 0.42),
            rnd(0.014, 0.024),
            0.006,
            c,
            3.6,
            1,
            3,
            2.5,
            0.03,
            0,
          );
        }

        if (H) {
          const n = Math.floor(this.dist / 0.5);

          if (n !== this.spin) {
            this.spin = n;
            smoke(
              2,
              P.x + X.x * rnd(-1, 1),
              0.1,
              P.z + X.z * rnd(-1, 1),
              0.9,
              0.4,
              0.18,
              0.55,
              0.7,
              DUST,
              0.9,
              0.4,
              Z.x * 2,
              Z.z * 2,
            );
            debris(
              false,
              P.x + X.x * rnd(-1.1, 1.1),
              0.06,
              P.z + X.z * rnd(-1.1, 1.1),
              Z.x * rnd(2, 5),
              rnd(1.6, 4),
              Z.z * rnd(2, 5),
              rnd(0.06, 0.16),
              c,
              0.7,
            );

            if (n % 4 === 1) {
              putDecal(
                D.crackL,
                P.x,
                P.z,
                2.3 * s,
                1.5 * s,
                angOf(Z.x, Z.z),
                6,
                0,
                c,
                3,
                0.55,
                0.06,
              );
            }
          }
        }
      } else if (k === 'rune') {
        this.step += d * 2.2 * q;

        while (this.step > 1) {
          this.step--;
          emit(
            glow,
            T.ember,
            P.x,
            P.y,
            P.z,
            rnd(-0.5, 0.5),
            rnd(-0.3, 0.6),
            rnd(-0.5, 0.5),
            rnd(0.25, 0.5),
            0.018,
            0.006,
            c,
            3.5,
            1,
            0.5,
            2,
            0.01,
            FLICK,
            2,
          );
        }
      } else if (k === 'bolt') {
        this.step += d * 5 * q;

        while (this.step > 1) {
          this.step--;
          emit(
            glow,
            T.ember,
            P.x + rnd(-0.12, 0.12),
            P.y + rnd(-0.12, 0.12),
            P.z + rnd(-0.12, 0.12),
            rnd(-0.5, 0.5),
            rnd(0, 1),
            rnd(-0.5, 0.5),
            rnd(0.35, 0.8),
            rnd(0.018, 0.034),
            0.008,
            c === GOLD ? GOLD : FIRE,
            4.5,
            1,
            -0.5,
            1.5,
            0.015,
            FLICK | COOL,
            3,
          );
        }
      } else if (k === 'arrow') {
        this.step += d * 1.3 * q;

        while (this.step > 1) {
          this.step--;
          emit(
            glow,
            T.ember,
            P.x,
            P.y,
            P.z,
            rnd(-0.3, 0.3),
            rnd(-0.2, 0.4),
            rnd(-0.3, 0.3),
            rnd(0.2, 0.45),
            0.014,
            0.005,
            c,
            4,
            1,
            0.4,
            2,
            0.01,
            COOL,
            1,
          );
        }
      } else if (k === 'rock') {
        this.q.premultiply(Qa.setFromAxisAngle(X, dt * 9));
        this.step += d * 2.4 * q;

        while (this.step > 1) {
          this.step--;
          smoke(1, P.x, P.y, P.z, 0.3, 0.2, 0.12 * s, 0.38 * s, 0.6, DUST, 0.9, 0.42);

          if (Math.random() < 0.5) {
            emit(
              glow,
              T.ember,
              P.x,
              P.y,
              P.z,
              rnd(-0.6, 0.6),
              rnd(0.8),
              rnd(-0.6, 0.6),
              0.5,
              0.022,
              0.008,
              c,
              4,
              1,
              2,
              1,
              0.015,
              COOL,
            );
          }
        }
      } else if (k === 'shield' && c === EL.rayo.c) {
        this.step += d * 1.6 * q;

        while (this.step > 1) {
          this.step--;
          FE.trailBit(EL.rayo, P.x + rnd(-0.4, 0.4), P.y, P.z + rnd(-0.4, 0.4), 0, 0, 0);
        }
      } else if (k === 'judgement') {
        this.fissure(s, false);
      } else if (k === 'quake') {
        this.fissure(s, true);
      }

      this.l.copy(P);
    }
    fissure(s, rock) {
      const st = rock ? 0.5 : 0.34;
      const n = Math.floor(this.dist / st) + 1;

      while (this.step < n) {
        const back = this.dist - this.step * st;
        const x = P.x - Z.x * back;
        const z = P.z - Z.z * back;
        const i = this.step++;
        const yaw = Math.atan2(Z.x, Z.z);
        const c = this.c;

        if (!rock) {
          const h = rnd(1.15, 1.75) * s;
          prop(
            true,
            x + X.x * rnd(-0.1, 0.1),
            z + X.z * rnd(-0.1, 0.1),
            h * 0.95,
            h,
            h * 0.95,
            rnd(0.12, 0.36),
            yaw + rnd(-0.2, 0.2),
            rnd(-0.12, 0.12),
            0,
            rnd(0.75, 0.95),
            c,
            0.85,
          );

          for (const sd of [-1, 1]) {
            const o = rnd(0.28, 0.62) * s * sd;
            const hh = rnd(0.4, 0.95) * s;
            prop(
              true,
              x + X.x * o,
              z + X.z * o,
              hh,
              hh,
              hh,
              rnd(0.1, 0.35),
              yaw + rnd(-0.3, 0.3),
              -sd * rnd(0.25, 0.6),
              rnd(0.02, 0.07),
              rnd(0.6, 0.85),
              c,
              0.75,
            );
          }

          if (i % 4 === 0) {
            putDecal(
              D.crackL,
              x + Z.x * 0.6,
              z + Z.z * 0.6,
              2.1 * s,
              1.15 * s,
              angOf(Z.x, Z.z) + rnd(-0.08, 0.08),
              7,
              0,
              c,
              3.2,
              0.7,
              0.1,
            );
          }

          if (i % 2 === 0) {
            smoke(
              2,
              x,
              0.15,
              z,
              1.3,
              0.6,
              0.22,
              0.7,
              0.85,
              [0.15, 0.23, 0.31],
              0.75,
              0.4,
              Z.x,
              Z.z,
            );
            sheet(x, z, Z.x, Z.z, 1.1 * s, 1.5 * s, c, 0.4, 0.26);
          }

          for (let j = cnt(4); j--;) {
            emit(
              glow,
              T.spark,
              x + rnd(-0.3, 0.3),
              0.1,
              z + rnd(-0.3, 0.3),
              rnd(-1.6, 1.6),
              rnd(2, 6.5),
              rnd(-1.6, 1.6),
              rnd(0.25, 0.55),
              0.017,
              0.006,
              c,
              4.2,
              1,
              9,
              1,
              0.026,
              0,
            );
          }

          if (i % 4 === 0) {
            pulse(x, 0.8, z, c, 9, 0.2);
          }
        } else {
          for (let j = -2; j <= 2; j++) {
            const o = (j + rnd(-0.3, 0.3)) * 0.36 * s;
            const e = 1 - Math.abs(j) * 0.2;
            const h = rnd(0.55, 0.95) * s * e;
            prop(
              false,
              x + X.x * o - Z.x * Math.abs(j) * 0.13,
              z + X.z * o - Z.z * Math.abs(j) * 0.13,
              rnd(0.38, 0.62) * s,
              h,
              rnd(0.3, 0.5) * s,
              rnd(0.25, 0.7),
              yaw + rnd(-0.45, 0.45),
              -j * 0.16 + rnd(-0.15, 0.15),
              Math.abs(j) * 0.014,
              rnd(0.5, 0.72),
              c,
              0.75,
            );
          }

          for (let j = cnt(2); j--;) {
            debris(
              false,
              x + X.x * rnd(-0.7, 0.7),
              0.2,
              z + X.z * rnd(-0.7, 0.7),
              Z.x * 2 + rnd(-1.4, 1.4),
              rnd(2, 4.6),
              Z.z * 2 + rnd(-1.4, 1.4),
              rnd(0.05, 0.15),
              c,
              0.4,
            );
          }

          smoke(
            3,
            x,
            0.15,
            z,
            1.7,
            0.6,
            0.25 * s,
            0.8 * s,
            1,
            DUST,
            0.95,
            0.48,
            Z.x * 1.5,
            Z.z * 1.5,
          );

          if (i % 3 === 0) {
            putDecal(D.crackR, x, z, 1.7 * s, 1.7 * s, rnd(TAU), 6, 0.05, c, 1.6, 0.5, 0.1);
          }
        }
      }
    }
    draw() {
      if (!this.obj.visible) {
        return;
      }

      frame(this);
      const k = this.kind;
      const c = this.c;
      const s = X.length();
      const t = this.t;
      X.normalize();
      Y.normalize();
      Z.normalize();
      const pop = 1 - (1 - clamp(t / 0.09)) ** 3;

      if (this.ek) {
        FE.pDraw(this, P, X, Y, Z, s, pop);
        return;
      }

      if (k === 'waveLight' || k === 'waveHeavy') {
        const H = k === 'waveHeavy';
        const w = ((H ? 1.4 : 0.65) / 0.92) * s * (0.55 + 0.45 * pop);
        const n = H ? 3 : 2;
        const sg = this.seed < 0.5 ? -1 : 1;

        for (let i = 0; i < n; i++) {
          const e = i === 0 ? 1 : i === 1 ? 0.9 : 0.8;
          const ro = H ? (i - 0.5) * 0.16 * sg : sg * (0.2 + i * 0.1);
          const co = Math.cos(ro) * w * e;
          const si = Math.sin(ro) * w * e;
          const b = i * (H ? 0.2 : 0.08) * s;
          const yy = (i ? (i === 1 ? -0.13 : 0.15) : 0) * (H ? 1.2 : 0.7);
          card(
            0,
            P.x - Z.x * b,
            P.y + yy,
            P.z - Z.z * b,
            X.x * co + Y.x * si,
            X.y * co + Y.y * si,
            X.z * co + Y.z * si,
            Z.x * w * e,
            Z.y * w * e,
            Z.z * w * e,
            c,
            0.02 + i * 0.22,
            this.seed + i * 0.31,
            (i ? 0.5 : H ? 1.1 : 1.3) * (0.6 + 0.4 * pop),
            H ? 1.25 : 1,
          );
        }

        if (H) {
          for (let i = 0; i < 9; i++) {
            const u = (i - 4) / 4.4;
            const q = -u * u * 0.8 + 0.28;
            const h = (1.25 - 0.8 * u * u) * s * pop * (0.82 + 0.18 * Math.sin(t * 31 + i * 2.3));
            FE.prim.stand(
              0,
              P.x + X.x * u * w + Z.x * q * w,
              0,
              P.z + X.z * u * w + Z.z * q * w,
              h * 0.62,
              h,
              c,
              0,
              this.seed + i * 0.37,
              0.85,
              2,
              0.55,
            );
          }
        }

        card(
          6,
          P.x,
          0.05,
          P.z,
          X.x * w * 1.3,
          0,
          X.z * w * 1.3,
          Z.x * w,
          0,
          Z.z * w,
          c,
          0,
          0,
          H ? 0.5 : 0.28,
        );
      } else if (k === 'rune') {
        const L = 0.36 * s * pop;
        const w = 0.3 * s * pop;
        const a = 0.5;
        card(
          4,
          P.x,
          P.y,
          P.z,
          (X.x * Math.cos(a) + Y.x * Math.sin(a)) * w,
          Math.sin(a) * w,
          (X.z * Math.cos(a) + Y.z * Math.sin(a)) * w,
          Z.x * L,
          Z.y * L,
          Z.z * L,
          c,
          0,
          this.seed,
          1.7,
        );
        card(
          6,
          P.x,
          P.y,
          P.z,
          camR.x * 0.5,
          camR.y * 0.5,
          camR.z * 0.5,
          camU.x * 0.5,
          camU.y * 0.5,
          camU.z * 0.5,
          c,
          0,
          0,
          0.35,
        );
      } else if (k === 'bolt') {
        const w = 0.5 * s * pop * (1 + 0.05 * Math.sin(t * 31));
        card(
          3,
          P.x,
          P.y,
          P.z,
          camR.x * w,
          camR.y * w,
          camR.z * w,
          camU.x * w,
          camU.y * w,
          camU.z * w,
          c,
          0,
          this.seed,
          1.45,
        );
        card(6, P.x, 0.05, P.z, 1.1, 0, 0, 0, 0, 1.1, c, 0, 0, 0.28);
      } else if (k === 'shield') {
        const w = 0.62 * s;
        card(
          7,
          P.x,
          P.y + 0.02,
          P.z,
          X.x * w,
          0,
          X.z * w,
          Z.x * w,
          0,
          Z.z * w,
          c,
          0,
          this.seed,
          1.4,
          this.spin / Math.PI,
        );
        card(6, P.x, 0.05, P.z, 0.9, 0, 0, 0, 0, 0.9, c, 0, 0, 0.25);
      } else if (k === 'arrow') {
        M.copy(this.obj.matrixWorld);
        putSolid(arrows, M, c, 3.2);
        const g = 0.16;
        card(
          6,
          P.x + Z.x * 0.38,
          P.y + Z.y * 0.38,
          P.z + Z.z * 0.38,
          camR.x * g,
          camR.y * g,
          camR.z * g,
          camU.x * g,
          camU.y * g,
          camU.z * g,
          c,
          0,
          0,
          1.4,
        );
      } else if (k === 'rock') {
        const w = 0.62 * s;
        M.compose(P, this.q, S3.set(w, w, w));
        putSolid(stone, M, c, 0.6);
        card(
          6,
          P.x,
          P.y,
          P.z,
          camR.x * 0.6,
          camR.y * 0.6,
          camR.z * 0.6,
          camU.x * 0.6,
          camU.y * 0.6,
          camU.z * 0.6,
          c,
          0,
          0,
          0.3,
        );
      } else if (k === 'judgement') {
        const h = 1.05 * s;
        card(
          2,
          P.x,
          h,
          P.z,
          camR.x * 0.55 * s,
          0,
          camR.z * 0.55 * s,
          0,
          h,
          0,
          c,
          0.12,
          this.seed,
          0.6,
        );
        card(6, P.x, 0.06, P.z, 1.5, 0, 0, 0, 0, 1.5, c, 0, 0, 0.25);
      }
    }
    end(pos) {
      if (!this.alive) {
        return;
      }

      this.alive = false;
      frame(this);
      const k = this.kind;
      const c = this.c;
      const s = X.length();
      X.normalize();
      Y.normalize();
      Z.normalize();
      closeRibs(this);

      if (pos) {
        P.copy(pos);
      }

      const x = P.x;
      const y = P.y;
      const z = P.z;
      DIR.copy(Z).multiplyScalar(-0.6);

      if (this.ek) {
        FE.pEnd(this, x, y, z, Z, s, !!pos);
      }

      if (this.ec === EL.rayo.c && k === 'shield' && pos) {
        FE.HIT.rayo(x, y, z, 1.2, DIR);
      }

      if (k === 'waveLight' || k === 'waveHeavy') {
        const H = k === 'waveHeavy';
        const w = ((H ? 1.4 : 0.65) / 0.92) * s;
        const o = timed(0, 0, x, y, z, 1, 1, c, H ? 1.7 : 1.4, H ? 0.3 : 0.2, H ? 1.25 : 1, 0.16);
        o.X.copy(X).multiplyScalar(w);
        o.Y.copy(Z).multiplyScalar(w);
        o.v.copy(Z).multiplyScalar(2.2);

        if (pos) {
          sparks(
            H ? 26 : 11,
            x,
            y,
            z,
            Z.x * 0.5,
            0.3,
            Z.z * 0.5,
            1,
            2,
            H ? 10 : 7,
            c,
            5,
            0.4,
            0.019,
          );
          flash(T.flash, x, y, z, H ? 0.35 : 0.16, H ? 0.85 : 0.42, c, 2.2, 0.1);

          if (H) {
            ring(P, { color: c, r0: 0.2, r1: 1.9, dur: 0.3, intensity: 0.9 });
            smoke(5, x, 0.15, z, 1.8, 0.5, 0.2, 0.7, 0.8, DUST, 0.9, 0.45);
          }

          pulse(x, y, z, c, H ? 34 : 14, 0.16);
        } else {
          for (let i = cnt(H ? 14 : 6); i--;) {
            const u = rnd(-1, 1);
            emit(
              glow,
              T.wisp,
              x + X.x * u * w,
              y,
              z + X.z * u * w,
              Z.x * rnd(3) + X.x * u,
              rnd(0.8),
              Z.z * rnd(3) + X.z * u,
              rnd(0.2, 0.45),
              0.05,
              0.09,
              c,
              1.6,
              0.8,
              0,
              2.5,
              0.01,
              0,
            );
          }
        }
      } else if (k === 'rune') {
        if (pos) {
          sparks(9, x, y, z, DIR.x, 0.3, DIR.z, 0.9, 1.5, 7, c, 4.8, 0.35, 0.017);
          flash(T.star, x, y, z, 0.42, 0.2, c, 2.4, 0.11);

          for (let i = cnt(5); i--;) {
            emit(
              matter,
              T.shard,
              x,
              y,
              z,
              rnd(-2, 2),
              rnd(0.5, 2.6),
              rnd(-2, 2),
              0.6,
              rnd(0.02, 0.04),
              0.01,
              c,
              1.1,
              1,
              11,
              0.4,
              0,
              BOUNCE,
              0,
              rnd(-14, 14),
            );
          }
        } else {
          const o = timed(4, 0, x, y, z, 1, 1, c, 1.3, 0.16);
          o.X.copy(X).multiplyScalar(0.3 * s);
          o.Y.copy(Z).multiplyScalar(0.36 * s);
          o.v.copy(Z).multiplyScalar(4);
        }
      } else if (k === 'bolt') {
        timed(8, 1, x, y, z, 0.85, 0.85, c, 1.5, 0.26);
        flash(T.flash, x, y, z, 0.25, 0.7, c, 2.6, 0.12);
        sparks(20, x, y, z, DIR.x, 0.4, DIR.z, 1, 2, 8, c === GOLD ? GOLD : FIRE, 6, 0.5, 0.02);
        BURST.embers(x, y, z, 1, DIR0);
        smoke(5, x, y, z, 1, 0.8, 0.2, 0.6, 0.9, DUST, 0.35, 0.6);

        if (y < 0.6) {
          putDecal(D.scorch, x, z, 1.3, 1.3, rnd(TAU), 12, 0, c, 2.2, 0.7, 0);
        }

        pulse(x, y, z, c, 30, 0.25);
      } else if (k === 'arrow') {
        if (pos) {
          sparks(8, x, y, z, DIR.x, 0.3, DIR.z, 0.8, 1.5, 6, FIRE, 5, 0.3, 0.016);

          for (let i = cnt(5); i--;) {
            emit(
              matter,
              T.chip,
              x,
              y,
              z,
              DIR.x * 3 + rnd(-1.4, 1.4),
              rnd(0.6, 2.6),
              DIR.z * 3 + rnd(-1.4, 1.4),
              0.8,
              0.022,
              0.015,
              [0.12, 0.07, 0.04],
              1,
              1,
              12,
              0.3,
              0.012,
              BOUNCE,
              0,
              12,
            );
          }
        }
      } else if (k === 'rock') {
        DIR.multiplyScalar(-0.8);
        BURST.stone(x, y, z, 1.15 * s, DIR);
        sparks(10, x, y, z, 0, 0.7, 0, 1, 2, 7, FIRE, 5, 0.4, 0.018);

        if (y < 1.2) {
          putDecal(D.crackR, x, z, 1.5 * s, 1.5 * s, rnd(TAU), 8, 0, c, 2, 0.6, 0.08);
        }
      } else if (k === 'judgement') {
        P.y = 0;
        BURST.ice(x, 0.4, z, 1.5 * s, DIR0);
        pillar(P, { color: c, h: 3 * s, dur: 0.4 });
        ring(P, { color: c, r0: 0.3, r1: 2.2 * s, dur: 0.38 });
        putDecal(D.crackR, x, z, 2.4 * s, 2.4 * s, rnd(TAU), 8, 0, c, 3, 0.8, 0.1);
      } else if (k === 'quake') {
        P.y = 0;
        DIR.copy(Z).multiplyScalar(0.8);
        BURST.stone(x, 0.2, z, 1.3 * s, DIR);
        ring(P, { color: DUST, r0: 0.3, r1: 2 * s, dur: 0.4, intensity: 1.2 });
      } else if (k === 'shield' && pos) {
        BURST.shieldHit(x, y, z, 1, DIR);
      }

      this.obj.clear();
      this.obj.removeFromParent();
      const i = live.indexOf(this);

      if (i >= 0) {
        live[i] = live[live.length - 1];
        live.pop();
      }

      dead.push(this);
    }
  }

  const dead = []; // se reciclan al fotograma siguiente para que una referencia tardía no toque uno nuevo

  function projectile(kind, { element } = {}) {
    const p = (pool.pop() || new Proj()).init(kind, element);
    live.push(p);
    return p;
  }

  /* ───────── gibs ───────── */
  const gibs = [];
  const GB = new THREE.Box3();

  const noSh = (o) => {
    if (o.isMesh) {
      o.castShadow = false;
    }
  };

  function dropGib(i) {
    const g = gibs[i];
    g.m.removeFromParent();

    if (g.m.userData.dispose) {
      g.m.userData.dispose();
    } else {
      g.m.traverse((o) => {
        if (o.isMesh && !o.userData.sharedGeometry) {
          o.geometry.dispose();
        }
      });
    }

    gibs.splice(i, 1);
  }

  function gib(mesh, vel, angVel) {
    while (gibs.length >= 24) {
      dropGib(0);
    }

    if (mesh.parent) {
      scene.attach(mesh);
    } else {
      scene.add(mesh);
    }

    mesh.updateMatrixWorld(true);
    const b = GB;

    if (mesh.isMesh && !mesh.isSkinnedMesh && !mesh.children.length) {
      if (!mesh.geometry.boundingBox) {
        mesh.geometry.computeBoundingBox();
      }

      b.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
    } else {
      b.setFromObject(mesh);
    }

    const sz = b.getSize(new THREE.Vector3());
    gibs.push({
      m: mesh,
      v: new THREE.Vector3().copy(vel || UP),
      w: new THREE.Vector3().copy(angVel || DIR0),
      r: Math.max(0.05, Math.min(sz.x, sz.y, sz.z) * 0.45),
      c: b.getCenter(new THREE.Vector3()).sub(mesh.position),
      t: 0,
      n: 0,
      acc: 0,
      rest: false,
      s: mesh.scale.clone(),
      life: rnd(5, 6.5),
    });
  }

  function stepGibs(dt) {
    if (!(dt > 0)) {
      return;
    }

    for (let i = gibs.length - 1; i >= 0; i--) {
      const g = gibs[i];
      const m = g.m;
      g.t += dt;

      if (g.t > g.life) {
        dropGib(i);
        continue;
      }

      if (!g.rest) {
        g.v.y -= 15 * dt; // giro en torno al centro de masa aunque el pivote esté lejos
        V.copy(m.position).add(g.c).addScaledVector(g.v, dt);
        const w = g.w.length();

        if (w > 0.01) {
          Qa.setFromAxisAngle(V2.copy(g.w).divideScalar(w), w * dt);
          m.quaternion.premultiply(Qa);
          g.c.applyQuaternion(Qa);
        }

        if (Math.abs(V.x) > 19.6) {
          V.x = Math.sign(V.x) * 19.6;
          g.v.x *= -0.4;
        }

        if (Math.abs(V.z) > 19.6) {
          V.z = Math.sign(V.z) * 19.6;
          g.v.z *= -0.4;
        }

        if (V.y < g.r && g.v.y < 0) {
          V.y = g.r;
          const hit = -g.v.y;
          g.v.y = hit * 0.32;
          g.v.x *= 0.6;
          g.v.z *= 0.6;
          g.w.multiplyScalar(0.5);

          if (gore && g.n < 3 && hit > 0.8) {
            const k = rnd(0.5, 0.8) / (1 + g.n * 0.4);
            const sp = Math.hypot(g.v.x, g.v.z);
            putDecal(
              sp > 0.8 ? D.spray : (Math.random() * 2) | 0,
              V.x,
              V.z,
              k * (sp > 0.8 ? 1.5 : 1),
              k,
              angOf(g.v.x, g.v.z),
              24,
              0,
              null,
              0,
              1,
              0.1,
            );

            for (let j = cnt(5); j--;) {
              emit(
                matter,
                T.drop,
                V.x,
                0.06,
                V.z,
                rnd(-1.5, 1.5),
                rnd(0.6, 2),
                rnd(-1.5, 1.5),
                1,
                rnd(0.018, 0.035),
                0.015,
                BLOOD,
                0.9,
                1,
                13,
                0.3,
                0.02,
                LAND,
              );
            }
          }

          g.n++;

          if (hit < 0.7) {
            g.rest = true;
            m.traverse(noSh);
          }
        }

        m.position.copy(V).sub(g.c);
        g.acc += dt * 34 * qual;

        while (g.acc > 1) {
          g.acc--;

          if (gore && g.t < 1.2) {
            emit(
              matter,
              T.drop,
              V.x,
              V.y,
              V.z,
              g.v.x * 0.35 + rnd(-0.4, 0.4),
              g.v.y * 0.35 + rnd(-0.2, 0.6),
              g.v.z * 0.35 + rnd(-0.4, 0.4),
              1.3,
              rnd(0.018, 0.042),
              0.015,
              BLOOD,
              rnd(0.7, 1.1),
              1,
              13,
              0.2,
              0.024,
              LAND,
            );
          }
        }
      }

      const k = clamp((g.t - g.life + 1.3) / 1.3);

      if (k > 0) {
        const own = m.userData.ownMaterial && m.material.userData.u && m.material.userData.u.uDis;

        if (own) {
          own.value = k;
        } else {
          V.copy(m.position).add(g.c);
          const f = 1 - k * k;
          m.scale.copy(g.s).multiplyScalar(Math.max(f, 0.001));
          m.position.copy(V).addScaledVector(g.c, -f);
          m.position.y -= k * g.r * 0.6;
        }

        if (Math.random() < dt * 22 * qual) {
          V.copy(m.position).add(g.c);
          emit(
            matter,
            T.flake,
            V.x + rnd(-0.1, 0.1),
            V.y,
            V.z + rnd(-0.1, 0.1),
            0,
            rnd(0.4, 1.1),
            0,
            1.1,
            0.02,
            0.006,
            DUST,
            0.5,
            1,
            -0.1,
            1,
            0,
            0,
            2,
            4,
          );
          emit(
            glow,
            T.ember,
            V.x + rnd(-0.1, 0.1),
            V.y,
            V.z + rnd(-0.1, 0.1),
            0,
            rnd(0.4, 1.1),
            0,
            0.8,
            0.018,
            0.006,
            FIRE,
            4,
            1,
            -0.3,
            1,
            0.01,
            FLICK | COOL,
            2,
          );
        }
      }
    }
  }

  const FE = createElements({
    scene,
    emit,
    matter,
    glow,
    T,
    D,
    rnd,
    clamp,
    sst,
    cnt,
    quad,
    batch,
    bcard,
    timedB,
    tcard: timed,
    solid,
    putSolid,
    prop,
    debris,
    putDecal,
    smoke,
    sparks,
    flash,
    pulse,
    camR,
    camU,
    camF,
    getRib,
    pushRib,
    card,
    finish,
    seeded,
    toCol,
    BURST,
    volumes,
    solids: { ice, stone, arrows },
    FL: { BOUNCE, FLICK, SOFT, COOL },
    get time() {
      return time;
    },
    get qual() {
      return qual;
    },
  });
  const V3x = createV3({
    batch,
    bcard,
    card,
    quad,
    addTop,
    EL,
    clamp,
    rnd,
    sst,
    cnt,
    P: FE.prim,
    emit,
    matter,
    glow,
    T,
    D,
    solid,
    putSolid,
    prop,
    debris,
    putDecal,
    smoke,
    sparks,
    flash,
    pulse,
    camR,
    camU,
    camF,
    getRib,
    pushRib,
    finish,
    BURST,
    tcard: timed,
    volumes,
    solids: { ice, stone, arrows },
    FL: { BOUNCE, LAND, FLICK, SOFT, COOL },
    angOf,
    heat,
    get gore() {
      return gore;
    },
    get qual() {
      return qual;
    },
  });

  for (const k of Object.keys(EL)) {
    BURST['hit_' + k] = FE.HIT[k];
  }

  const center = new THREE.Vector3();

  function update(dt, rdt) {
    time += dt;
    uT.value = time % 1000;
    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(camR, camU, camF);

    if (warm) {
      center.setFromMatrixPosition(camera.matrixWorld).addScaledVector(camF, -14);
    }

    while (dead.length) {
      pool.push(dead.pop());
    }

    stepHeat(dt);
    stepLights(dt);

    if (bloodB > 0) {
      bloodB = Math.max(0, bloodB - dt * 9);
    }

    stepJets(dt);
    stepGibs(dt);
    cN = 0;
    stepCards(dt);
    FE.step(dt);
    V3x.step(dt);

    for (let i = 0; i < live.length; i++) {
      live[i].draw();
    }

    volumes.step(dt, warm);
    stepProps(dt);
    stepFamily(matter, dt);
    stepFamily(glow, dt);
    stepRibs();
    stepDecals(dt);

    for (const k of solids) {
      flush(k);
    }

    for (const b of batches) {
      flushBatch(b);
    }

    if (warm && !cN) {
      card(6, center.x, center.y, center.z, 0.02, 0, 0, 0, 0.02, 0, ICE, 0, 0, 0.05);
    }

    cg.instanceCount = cN;
    cMesh.visible = cN > 0;

    if (cN) {
      upd(cb, cN * CS);
    }

    if (warm) {
      warm--;
    }
  }

  function clear() {
    for (const h of hs) {
      h.t = h.d;
    }

    heatD.n = 0;
    FE.clear();
    V3x.clear();
    volumes.clear();
    matter.n = glow.n = 0;

    for (const j of jets) {
      j.on = false;
    }

    for (const o of tc) {
      o.on = false;
    }

    for (const p of props) {
      p.on = false;
    }

    for (const r of ribs) {
      r.on = r.open = false;
      r.n = 0;
      r.gen++;
    }

    for (const d of dec) {
      d.on = false;
    }

    order.length = 0;

    for (const p of live) {
      p.alive = false;
      p.r1 = p.r2 = null;
      p.obj.clear();
      p.obj.removeFromParent();
      dead.push(p);
    }

    live.length = 0;

    while (gibs.length) {
      dropGib(gibs.length - 1);
    }
  }

  return {
    update,
    clear,
    trail,
    burst,
    decal,
    ring,
    pillar,
    groundSlash,
    kick,
    gib,
    projectile,
    root,
    ...FE.api,
    ...V3x.api,
    warmup(frames = 2) {
      warm = frames;
    },
    setRoom(r) {
      room = r;
    },
    setGore(b) {
      gore = b;
    },
    setQuality(q) {
      qual = q === 'baja' ? 0.4 : q === 'media' ? 0.7 : 1;

      for (const k of solids) {
        k.mesh.castShadow = k.shadow && qual === 1;
      }
    },
    stats: () => ({
      particles: matter.n + glow.n,
      decals: order.length,
      cards: cN + batches.reduce((a, b) => a + (b.last || 0), 0),
      volume: batches[1].last,
      projectiles: live.length,
      gibs: gibs.length,
      draws: root.children.filter((c) => c.visible).length,
    }),
  };
}
