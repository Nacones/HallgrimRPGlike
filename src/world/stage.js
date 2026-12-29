// Constructor de cámaras de la mazmorra. Cada cámara ocupa el centro del mundo y sustituye a la anterior: solo existe y se dibuja una a la vez.
// Aquí están los temas y las piezas (kit); la composición de cada sala vive en dungeon-rooms.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, R, rnd, clamp, sm, vn, block, horn, xf, Bag, setSeed } from './room-geometry.js';
import { bond, medallion, frame, pave, cut } from './stage-floor.js';
import { ANNWN_THEMES } from './annwn-themes.js';
import { setPools } from './water-light.js';
import { stageFx } from './stage-effects.js';
import { canvas } from './room-textures.js';
import { decorPiece } from './decor/pieces.js';
import { createAmbience } from './decor/ambience.js';
import { paintFloor, paintMedallion } from './decor/floor-art.js';
import { DOOR, atDoor, openings } from './openings.js';
import { WALLS } from './walls.js';
import { KINDS } from './decor/breakables.js';
import { LAND, dress, earth, lightWalls, watchBag } from './decor/dressing.js';

const TAU = Math.PI * 2;
const FIRE = 0xff8238;
const ORO = [9, 6, 2.1];
const WAX = 0xffa552;
const G = (lift, mid, gain, sat) => ({
  lift: V3(...lift),
  mid: V3(...mid),
  gain: V3(...gain),
  sat,
});

/** m: musgo/humedad/polvo/hollín · hemi+moon: ambiente tenue (el dibujo lo hacen las luces horneadas) · mist/deep: bruma y abismo · mote: polvo o ascuas */
const ARENISCA = [2.0, 1.46, 0.88];

export const THEMES = {
  ...ANNWN_THEMES,
  arena: {
    stone: ARENISCA,
    egypt: true,
    m: [0.02, 0.0, 0.95, 0.15],
    hemi: 0x8c7a5c,
    hemiI: 2.1,
    moon: 0xffd49a,
    moonI: 1.7,
    grade: G([0.004, 0.001, 0.0], [1.04, 1, 0.92], [1.08, 1, 0.86], 1.06),
    rune: [0.55, 0.26, 0.04],
    mist: [0.07, 0.05, 0.028],
    deep: [0.1, 0.062, 0.026],
    mote: [1.2, 0.85, 0.45],
  },
  tumba: {
    stone: [1.75, 1.32, 0.9],
    egypt: true,
    m: [0.0, 0.0, 0.8, 0.5],
    hemi: 0x6a5c50,
    hemiI: 1.95,
    moon: 0xe8b070,
    moonI: 1.3,
    grade: G([0.002, 0, 0.004], [1.03, 1, 0.94], [1.07, 0.99, 0.88], 1.06),
    rune: [0.6, 0.24, 0.03],
    mist: [0.05, 0.034, 0.02],
    deep: [0.075, 0.042, 0.018],
    mote: [1.1, 0.75, 0.4],
  },
  juicio: {
    stone: [1.85, 1.34, 0.86],
    egypt: true,
    m: [0.0, 0.05, 0.7, 0.45],
    hemi: 0x74604c,
    hemiI: 2.0,
    moon: 0xffbe74,
    moonI: 1.35,
    grade: G([0.004, 0, 0.003], [1.04, 0.99, 0.93], [1.09, 0.99, 0.86], 1.08),
    rune: [0.7, 0.28, 0.03],
    mist: [0.06, 0.038, 0.02],
    deep: [0.1, 0.05, 0.016],
    mote: [1.3, 0.8, 0.35],
    ember: true,
  },

  estanque: {
    stone: [1.35, 1.36, 1.05],
    egypt: true,
    m: [0.35, 0.5, 0.4, 0.3],
    hemi: 0x58807c,
    hemiI: 2.0,
    moon: 0xa8e8d8,
    moonI: 1.4,
    grade: G([0, 0.004, 0.005], [0.97, 1.02, 1.0], [0.98, 1.04, 0.99], 1.05),
    rune: [0.06, 0.55, 0.44],
    mist: [0.022, 0.06, 0.055],
    deep: [0.02, 0.075, 0.07],
    mote: [0.5, 1.1, 0.95],
  },
  veneno: {
    stone: [1.4, 1.1, 1.05],
    egypt: true,
    m: [0.1, 0.2, 0.7, 0.55],
    hemi: 0x68547c,
    hemiI: 2.0,
    moon: 0xd0a8f0,
    moonI: 1.35,
    grade: G([0.004, 0, 0.008], [1.01, 0.98, 1.02], [1.04, 0.98, 1.04], 1.06),
    rune: [0.44, 0.12, 0.7],
    mist: [0.045, 0.024, 0.06],
    deep: [0.06, 0.026, 0.09],
    mote: [0.9, 0.5, 1.3],
  },
  noche: {
    stone: [1.05, 0.9, 0.92],
    egypt: true,
    m: [0, 0.1, 0.5, 0.75],
    hemi: 0x54486a,
    hemiI: 1.8,
    moon: 0xe08a70,
    moonI: 1.2,
    grade: G([0.005, 0, 0.007], [1.02, 0.98, 1.0], [1.08, 0.98, 0.96], 1.08),
    rune: [0.75, 0.16, 0.05],
    mist: [0.045, 0.02, 0.028],
    deep: [0.07, 0.018, 0.03],
    mote: [1.3, 0.5, 0.3],
    ember: true,
  },

  umbral: {
    m: [0.4, 0.3, 0.4, 0.15],
    hemi: 0x5f7396,
    hemiI: 1.88,
    moon: 0x9fbcf0,
    moonI: 1.61,
    grade: G([-0.004, 0.002, 0.012], [1.02, 1, 0.985], [1.05, 1, 0.94], 1.04),
    rune: [0.01, 0.05, 0.085],
    mist: [0.03, 0.04, 0.058],
    deep: [0.028, 0.046, 0.078],
    mote: [0.6, 0.75, 1],
  },
  cripta: {
    m: [0.35, 0.25, 0.6, 0.2],
    hemi: 0x53708a,
    hemiI: 1.68,
    moon: 0x8fb4dc,
    moonI: 1.33,
    grade: G([-0.003, 0.003, 0.011], [1, 1, 1], [1.04, 1, 0.95], 1),
    rune: [0.01, 0.05, 0.07],
    mist: [0.022, 0.036, 0.044],
    deep: [0.018, 0.041, 0.06],
    mote: [0.8, 0.75, 0.6],
  },
  osario: {
    m: [0.05, 0.02, 0.95, 0.25],
    hemi: 0x7d705c,
    hemiI: 1.59,
    moon: 0xe0c490,
    moonI: 1.4,
    grade: G([0.003, 0.001, 0.004], [1.03, 1, 0.94], [1.06, 1, 0.9], 0.98),
    rune: [0.07, 0.045, 0.01],
    mist: [0.05, 0.042, 0.03],
    deep: [0.069, 0.051, 0.028],
    mote: [1, 0.82, 0.5],
  },
  cisterna: {
    m: [0.75, 0.6, 0.0, 0.1],
    hemi: 0x45717c,
    hemiI: 1.68,
    moon: 0x86c8dc,
    moonI: 1.19,
    grade: G([-0.008, 0.005, 0.013], [0.96, 1.03, 1.02], [1, 1.02, 0.99], 1.02),
    rune: [0.01, 0.08, 0.08],
    mist: [0.016, 0.044, 0.048],
    deep: [0.009, 0.069, 0.083],
    mote: [0.35, 1, 0.85],
  },
  fragua: {
    m: [0.0, 0.0, 0.35, 0.8],
    hemi: 0x80604f,
    hemiI: 1.43,
    moon: 0xd49a80,
    moonI: 1.05,
    grade: G([0.004, -0.002, 0.003], [1.04, 0.99, 0.94], [1.07, 0.99, 0.9], 1.05),
    rune: [0.2, 0.035, 0.004],
    mist: [0.04, 0.02, 0.012],
    deep: [0.276, 0.051, 0.009],
    mote: [1.6, 0.5, 0.08],
    ember: true,
  },
  galeria: {
    m: [0.4, 0.35, 0.3, 0.1],
    hemi: 0x5a6a94,
    hemiI: 1.59,
    moon: 0x9ab0f0,
    moonI: 1.4,
    grade: G([-0.005, 0.001, 0.014], [0.99, 1, 1.02], [1.03, 1, 0.98], 1),
    rune: [0.02, 0.035, 0.11],
    mist: [0.028, 0.034, 0.06],
    deep: [0.023, 0.032, 0.078],
    mote: [0.6, 0.7, 1],
  },
  capilla: {
    m: [0.1, 0.1, 0.5, 0.5],
    hemi: 0x665676,
    hemiI: 1.59,
    moon: 0xb494d8,
    moonI: 1.12,
    grade: G([0.002, -0.002, 0.01], [1.01, 0.98, 1.02], [1.05, 0.98, 0.98], 1.05),
    rune: [0.08, 0.012, 0.12],
    mist: [0.038, 0.022, 0.048],
    deep: [0.064, 0.018, 0.078],
    mote: [1, 0.65, 0.9],
  },
  mercado: {
    m: [0.2, 0.15, 0.4, 0.2],
    hemi: 0x7d705e,
    hemiI: 1.68,
    moon: 0xb8c4e0,
    moonI: 1.12,
    grade: G([0.001, 0.001, 0.006], [1.03, 1.01, 0.96], [1.06, 1, 0.91], 1.04),
    rune: [0.12, 0.07, 0.015],
    mist: [0.04, 0.034, 0.028],
    deep: [0.041, 0.037, 0.041],
    mote: [1, 0.8, 0.5],
  },
  juramentos: {
    m: [0.15, 0.2, 0.3, 0.35],
    hemi: 0x5f5f86,
    hemiI: 1.68,
    moon: 0xa8b6f0,
    moonI: 1.75,
    grade: G([-0.003, -0.001, 0.012], [1.01, 0.99, 1], [1.06, 0.99, 0.95], 1.04),
    rune: [0.05, 0.03, 0.11],
    mist: [0.03, 0.03, 0.054],
    deep: [0.032, 0.023, 0.069],
    mote: [0.8, 0.7, 1],
  },
  reloj: {
    m: [0.05, 0.1, 0.7, 0.55],
    hemi: 0x74674f,
    hemiI: 1.6,
    moon: 0xe6cf9c,
    moonI: 1.35,
    grade: G([0.002, 0.0, 0.006], [1.03, 1, 0.95], [1.07, 1, 0.9], 1.0),
    rune: [0.12, 0.085, 0.03],
    mist: [0.044, 0.038, 0.026],
    deep: [0.055, 0.041, 0.018],
    mote: [1.1, 0.9, 0.5],
  },
  lecho: {
    m: [0.12, 0.25, 0.45, 0.3],
    hemi: 0x6b5a80,
    hemiI: 1.6,
    moon: 0xcfb2f0,
    moonI: 1.4,
    grade: G([0.001, -0.003, 0.012], [1.02, 0.98, 1.02], [1.06, 0.98, 0.96], 1.05),
    rune: [0.1, 0.05, 0.2],
    mist: [0.04, 0.026, 0.056],
    deep: [0.05, 0.02, 0.08],
    mote: [1.1, 0.75, 1.6],
  },
  caida: {
    m: [0.05, 0.15, 0.5, 0.65],
    hemi: 0x5b6076,
    hemiI: 1.6,
    moon: 0xc4c6ff,
    moonI: 1.75,
    grade: G([-0.002, -0.001, 0.012], [1, 0.99, 1.02], [1.05, 0.99, 0.96], 0.92),
    rune: [0.07, 0.05, 0.18],
    mist: [0.036, 0.036, 0.054],
    deep: [0.034, 0.028, 0.07],
    mote: [1.1, 0.9, 1.6],
    ember: true,
  },
  fosa: {
    m: [0.55, 0.75, 0.15, 0.5],
    hemi: 0x66604a,
    hemiI: 1.55,
    moon: 0xb7b48c,
    moonI: 1.15,
    grade: G([0.002, 0.002, 0.003], [1.0, 1.0, 0.93], [1.02, 1, 0.88], 0.86),
    rune: [0.07, 0.06, 0.02],
    mist: [0.04, 0.038, 0.026],
    deep: [0.04, 0.034, 0.018],
    mote: [0.7, 0.7, 0.45],
  },
  vacio: {
    m: [0.0, 0.0, 0.4, 0.5],
    hemi: 0x585486,
    hemiI: 1.7,
    moon: 0xb6acff,
    moonI: 1.8,
    grade: G([0.0, -0.003, 0.012], [1.01, 0.98, 1.03], [1.05, 0.98, 0.99], 1.06),
    rune: [0.12, 0.07, 0.3],
    mist: [0.02, 0.014, 0.046],
    deep: [0.024, 0.012, 0.07],
    mote: [1.2, 0.85, 2.2],
    ember: true,
  },
  herida: {
    m: [0.0, 0.05, 0.5, 0.55],
    hemi: 0x5d5a86,
    hemiI: 1.55,
    moon: 0xb9b0ff,
    moonI: 1.9,
    grade: G([0.0, -0.004, 0.01], [1.02, 0.98, 1.02], [1.07, 0.98, 0.97], 1.06),
    rune: [0.1, 0.06, 0.24],
    mist: [0.028, 0.022, 0.055],
    deep: [0.03, 0.018, 0.078],
    mote: [1.1, 0.8, 1.9],
    ember: true,
  },
};

function maskTex(t, seed) {
  // r musgo · g humedad · b polvo · a hollín
  const n = 128;
  const d = new Uint8Array(n * n * 4);
  const [mo, we, du, so] = t.m;
  const s = seed * 7.3;

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i / n) * 9;
      const z = (j / n) * 9;
      const f = (a, k) => vn(x * k + a + s, a * 3.1, z * k - a) * 0.5 + 0.5;
      const mix = (a, k) => f(a, k) * 0.65 + f(a + 9, k * 2.7) * 0.35;
      const k = (j * n + i) * 4;
      d[k] = 255 * sm(0.92 - mo * 0.5, 1.12 - mo * 0.5, mix(1, 0.8) + 0.1) * Math.min(1, mo * 1.4);
      d[k + 1] = 255 * sm(0.8 - we * 0.42, 0.97 - we * 0.42, mix(20, 0.7));
      d[k + 2] = 255 * sm(0.9 - du * 0.5, 1.15 - du * 0.5, mix(40, 1.1)) * Math.min(1, du * 1.2);
      d[k + 3] = 255 * sm(1 - so * 0.5, 1.2 - so * 0.5, mix(60, 0.9) + 0.05) * so;
    }
  }

  const x = new THREE.DataTexture(d, n, n);
  x.magFilter = x.minFilter = THREE.LinearFilter;
  x.needsUpdate = true;
  return x;
}

// ── grabados del suelo: anillo de lacería, orla recta y rosa de runas; surco oscuro con canto iluminado
const rune = (c, x, y, s, k, a = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, -s);
  c.lineTo(0, s);

  for (const [m, d] of [
    [k & 1 ? -0.7 : -0.2, k & 2 ? 1 : -1],
    [k & 4 ? 0.1 : 0.5, k & 8 ? 1 : -1],
  ]) {
    c.moveTo(0, s * m);
    c.lineTo(s * 0.62 * d, s * (m + 0.42));

    if (k & 16) {
      c.lineTo(0, s * (m + 0.8));
    }
  }

  c.stroke();
  c.restore();
};

const engrave = (c, f) => {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.save();
  c.translate(2.5, 2.5);
  c.strokeStyle = 'rgba(205,190,165,.34)';
  f(c);
  c.restore();
  c.strokeStyle = 'rgba(8,6,5,.88)';
  f(c);
};

const ringTex = () =>
  canvas(1024, 1024, (c) => {
    c.translate(512, 512);
    engrave(c, (q) => {
      q.lineWidth = 7;

      for (const r of [492, 384]) {
        q.beginPath();
        q.arc(0, 0, r, 0, 7);
        q.stroke();
      }

      q.lineWidth = 9;

      for (const o of [0, Math.PI / 24]) {
        q.beginPath();

        for (let i = 0; i <= 720; i++) {
          const a = (i / 720) * TAU;
          const r = 438 + Math.sin((a + o) * 24) * 34;
          q[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }

        q.stroke();
      }

      q.lineWidth = 4;
      q.beginPath();
      q.arc(0, 0, 330, 0, 7);
      q.stroke();
      q.lineWidth = 6;

      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        rune(q, Math.cos(a) * 354 * 1, Math.sin(a) * 354, 15, (i * 7 + 3) % 31, a + Math.PI / 2);
      }
    });
  });
const bandTex = () =>
  canvas(1024, 128, (c) =>
    engrave(c, (q) => {
      q.lineWidth = 6;

      for (const y of [10, 118]) {
        q.beginPath();
        q.moveTo(-9, y);
        q.lineTo(1040, y);
        q.stroke();
      }

      q.lineWidth = 8;

      for (const s of [1, -1]) {
        q.beginPath();

        for (let x = -8; x <= 1032; x += 6) {
          q.lineTo(x, 64 + s * Math.sin((x / 1024) * TAU * 6) * 34);
        }

        q.stroke();
      }
    }),
  );
const sunTex = () =>
  canvas(1024, 1024, (c) => {
    c.translate(512, 512);
    engrave(c, (q) => {
      q.lineWidth = 9;
      q.beginPath();
      q.arc(0, 0, 150, 0, 7);
      q.stroke();
      q.beginPath();
      q.arc(0, 0, 118, 0, 7);
      q.stroke();

      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const b = a + TAU / 32;
        const l = i % 2 ? 300 : 440;
        q.beginPath();
        q.moveTo(Math.cos(a - 0.12) * 158, Math.sin(a - 0.12) * 158);
        q.lineTo(Math.cos(a) * l, Math.sin(a) * l);
        q.lineTo(Math.cos(a + 0.12) * 158, Math.sin(a + 0.12) * 158);
        q.stroke();
        q.lineWidth = 6;
        rune(q, Math.cos(b) * 330, Math.sin(b) * 330, 22, (i * 11 + 5) % 31, b + Math.PI / 2);
        q.lineWidth = 9;
      }

      q.lineWidth = 7;

      for (const s of [-1, 1]) {
        q.beginPath();
        q.moveTo(s * 10, 60);
        q.lineTo(s * 10, -40);
        q.quadraticCurveTo(s * 60, -50, s * 70, -88);
        q.stroke();
      }
    });
  });

/** vértices de una plataforma abierta con la esquina del fondo cortada en diagonal */
export function corners(d, m = 0) {
  const h = d.hx + 0.7;
  const k = -(d.cut + m) * Math.SQRT2;
  return [
    [h, h],
    [h, -h],
    [k + h, -h],
    [-h, k + h],
    [-h, h],
  ];
}

/** borde roto de una plataforma que flota: roca viva por debajo, pretil caído y dientes hacia el vacío */
function rim(k, d) {
  const C = corners(d);
  const bag = k.bag;

  for (let e = 0; e < 5; e++) {
    const a = C[e];
    const b = C[(e + 1) % 5];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / L;
    const uz = (b[1] - a[1]) / L;

    const ry = Math.atan2(-uz, ux);
    const front = e === 4 || e === 0;
    const back = e === 2;
    let u = 0;
    const ox = uz;
    const oz = -ux;

    while (u < L) {
      const w = R(1, 2.1);
      const c = u + w / 2;
      const x = a[0] + ux * c;
      const z = a[1] + uz * c;

      if (!back && rnd() > (front ? 0.22 : 0.42)) {
        bag.add(
          'wall',
          block(w - 0.05, R(0.3, 0.62), 0.75, { b: 0.08, amp: 0.06 }),
          xf(x + ox * 0.32, 0.05, z + oz * 0.32, ry + R(-0.05, 0.05), 0, R(-0.03, 0.03)),
          { tint: R(0.8, 1.08) },
        );
      }

      if (back && rnd() > 0.35) {
        bag.add(
          'wall',
          block(w * 0.8, R(0.22, 0.36), R(0.6, 1.1), { b: 0.1, amp: 0.1 }),
          xf(
            x + ox * R(0.1, 0.5),
            -0.1,
            z + oz * R(0.1, 0.5),
            ry + R(-0.3, 0.3),
            R(-0.12, 0.12),
            R(-0.12, 0.12),
          ),
          { tint: R(0.8, 1.1) },
        );
      }

      for (let q = 0; q < 6; q++) {
        const y = -0.9 - q * 1.35;
        const out = -0.05 - q * q * 0.13 + R(-0.35, 0.25);
        bag.add(
          'wall',
          block(w * R(0.9, 1.25), 1.5, R(1.1, 1.8), { b: 0.16, amp: 0.16, step: 0.6 }),
          xf(x + ox * out, y, z + oz * out, ry + R(-0.12, 0.12), R(-0.08, 0.08), R(-0.08, 0.08)),
          { tint: R(0.8, 1.05) * [0.62, 0.5, 0.38, 0.27, 0.17, 0.1][q] },
        );
      }

      u += w;
    }
  }
}

export function createStage({ scene, room, renderer, CFG, ctx }) {
  let cur = null;
  const mats = room.mats;
  const live = stageFx(room);
  const ambience = createAmbience(scene, room.S, room.tex);
  room.onStrike = (pos, r, dir, pow) => ambience.breakables.strike(pos.x, pos.z, r, pow, dir);
  room.onReact = (pos, k) => ambience.blast(pos.x, pos.z, 1.8 + k * 1.6, 2 + k * 2.4);
  const ringG = new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2);
  const dec = { ring: ringTex(), band: bandTex(), sun: sunTex(), atlas: room.decalMap };
  const cloth = room.clothMat;
  const stageMat = (c) =>
    new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: 2,
    });
  const ringM = stageMat(0xc98a3c);
  const flat = (x, z, w, h = w, a = 0) =>
    new THREE.PlaneGeometry(w, h)
      .rotateX(-Math.PI / 2)
      .rotateY(a)
      .translate(x, 0.02, z);

  function build(d) {
    setSeed(1000 + d.seed * 77);
    // la tierra pone la base y cada sala su propia luz
    const T = { ...THEMES[d.theme], ...d.look };
    const bag = Bag();

    // la piedra toma el color de su cantera
    if (T.stone) {
      const { add } = bag;

      bag.add = (key, g, m, o = {}) => {
        if (key !== 'wall' && key !== 'col' && key !== 'floor') {
          return add(key, g, m, o);
        }

        const t = o.tint ?? 1;
        const c = typeof t === 'number' ? [t, t, t] : t;
        return add(key, g, m, { ...o, tint: c.map((v, i) => v * T.stone[i]) });
      };
    }

    // lo que brilla de verdad en la sala: sirve para comprobar que cada luz tiene de dónde salir
    const emit = [];

    {
      const { add } = bag;

      bag.add = (key, g, m, o = {}) => {
        if ((key === 'glow' || key === 'colGlow') && m) {
          const t = [].concat(o.tint ?? 1);
          const e = m.elements;
          emit.push({ x: e[12], y: e[13], z: e[14], k: Math.max(...t), t: 'brillo' });
        }

        // en la arena los signos son oro incrustado: no brillan solos, devuelven la luz de la sala
        if (T.egypt && o.rune) {
          return add(key === 'glow' ? 'iron' : 'colIron', g, m, { ...o, tint: ORO });
        }

        return add(key, g, m, o);
      };
    }

    const col = [];
    const sites = [];
    const fl = [];
    const lamps = [];
    const gobos = [];
    const hx = d.hx + 0.7;
    const hz = d.hz + 0.7;
    const group = new THREE.Group();
    const gates = {};
    const extra = [];
    const L = live.list();
    const decals = [];
    const rags = [];
    const polys = [];
    group.name = 'camara_' + d.theme;
    const H = d.h || 5.6;
    const wallAt = (s, u, y, v, ry = 0, rx = 0, rz = 0) =>
      s === 'n' ? xf(u, y, -hz - v, ry, rx, rz) : xf(-hx - v, y, u, Math.PI / 2 + ry, rx, rz);
    const wp = (s, u, y, v) => (s === 'n' ? V3(u, y, -hz - v) : V3(-hx - v, y, u));
    const wins = d.muro ? [] : d.windows || [];
    const kit = {
      bag,
      fragile: [],
      solids: col,
      d,
      T,
      T3: THREE,
      R,
      rnd,
      V3,
      xf,
      block,
      horn,
      group,
      extra,
      hx: d.hx,
      hz: d.hz,
      lamps,
      gobos,
      L,
      live,
      polys,
      bond: (...a) => bond(polys, ...a),
      medallion(x, z, r, ...a) {
        medallion(polys, x, z, r, ...a);

        if (T.egypt) {
          paintMedallion(kit, x, z, r);
        }
      },
      frame: (w, t) => frame(polys, hx, hz, w, t),
      col: (x, z, r, o) => {
        const c = { x, z, r, h: 1.2, ...o };
        col.push(c);
        return c;
      },
      site: (x, y, z) => sites.push(V3(x, y, z)),
      lamp: (x, y, z, c, i = 3, r = 9) => lamps.push({ x, y, z, c, i, r }),
      gobo: (o) => gobos.push(o),
      decal(tex, geo, op = 1, color = 0xffffff) {
        decals.push({
          geometry: geo,
          material: { map: dec[tex] || tex, color: new THREE.Color(color), opacity: op },
        });
      },
      ring: (x, z, r, op = 0.85) => kit.decal('ring', flat(x, z, r * 2), op),
      sun: (x, z, r, op = 0.8) => kit.decal('sun', flat(x, z, r * 2), op),
      band(x0, z0, x1, z1, w = 0.8, op = 0.75) {
        const l = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.max(1, Math.round(l / (w * 8)));
        const g = flat(0, 0, l, w).applyMatrix4(
          xf((x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0)),
        );
        const u = g.attributes.uv;

        for (let i = 0; i < 4; i++) {
          u.setX(i, u.getX(i) * n);
        }

        kit.decal('band', g, op);
      },
      /** calcos: 0-7 grietas · 8-11 sangre · 12 arrastre · 13 hollín · 14 arañazos · 15 raicillas */
      stain(i, x, z, s, a = R(0, TAU), op = 0.9) {
        const g = flat(x, z, s, s, a);
        const u = g.attributes.uv;

        for (let k = 0; k < 4; k++) {
          u.setXY(
            k,
            ((i % 4) + 0.004 + u.getX(k) * 0.992) / 4,
            1 - ((i >> 2) + 1 - (0.004 + u.getY(k) * 0.992)) / 4,
          );
        }

        kit.decal(
          'atlas',
          g,
          i > 7 && i < 13 ? op * 0.62 : op,
          i > 7 && i < 13 ? new THREE.Color(3.4, 0.95, 0.8) : 0xffffff,
        );
      },
      flame: (x, y, z, w, h, ph = R(0, 20)) => {
        emit.push({ x, y: y + h / 2, z, k: h, t: 'llama' });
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
        fl.push(g);
      },
      brazier(x, z, lit = true, c = FIRE, i = 7) {
        const pts = [
          [0.12, 0.82],
          [0.3, 0.88],
          [0.5, 1.02],
          [0.6, 1.26],
          [0.66, 1.3],
          [0.6, 1.33],
          [0.5, 1.2],
          [0, 1.14],
        ].map((p) => new THREE.Vector2(...p));
        bag.add('iron', new THREE.LatheGeometry(pts, 12), xf(x, 0, z), { tint: 1.1, grime: false });
        bag.add('wall', block(1.25, 0.22, 1.25, { b: 0.06, amp: 0.03 }), xf(x, 0.08, z, 0.78), {
          tint: 0.9,
        });

        for (let k = 0; k < 3; k++) {
          const a = k * 2.094 + 0.4;
          const c = Math.cos(a);
          const s = Math.sin(a);
          bag.add(
            'iron',
            horn(
              [
                [c * 0.52, 0.15, s * 0.52],
                [c * 0.28, 0.5, s * 0.28],
                [c * 0.2, 0.78, s * 0.2],
                [c * 0.58, 1.16, s * 0.58],
                [c * 0.74, 1.62, s * 0.74],
              ],
              0.07,
              0.02,
              5,
              9,
            ),
            xf(x, 0, z),
            { grime: false },
          );
        }

        for (let k = 0; k < 7; k++) {
          const a = k * 0.9;
          const r = k ? 0.3 : 0;
          bag.add(
            lit && k % 2 ? 'glow' : 'iron',
            block(0.2, 0.14, 0.16, { b: 0.03, amp: 0.03 }),
            xf(x + Math.cos(a) * r, 1.22, z + Math.sin(a) * r, a),
            { tint: lit && k % 2 ? [1.3, 0.22, 0.02] : 0.4, grime: false },
          );
        }

        kit.col(x, z, 0.55, { h: 1.0 });

        if (lit) {
          kit.site(x, 2.1, z);
          kit.lamp(x, 2.0, z, c, i, 13);

          for (const [ox, oz, w, h, ph] of [
            [0, 0, 1.15, 1.55, 0],
            [0.17, 0.08, 0.7, 1.05, 3.1],
            [-0.18, -0.06, 0.65, 0.95, 5.7],
          ]) {
            kit.flame(x + ox, 1.2, z + oz, w, h, ph + x);
          }
        }
      },
      /** antorcha de muro */
      torch(s, u, y = 2.5, i = 4.2) {
        const p = wp(s, u, y, -0.42);
        bag.add(
          'iron',
          horn(
            [
              [0, -0.35, 0.42],
              [0, -0.3, 0.1],
              [0, 0, 0],
              [0, 0.1, 0],
            ],
            0.045,
            0.05,
            5,
            6,
          ),
          wallAt(s, u, y, -0.42, Math.PI),
          { grime: false },
        );
        bag.add('iron', new THREE.CylinderGeometry(0.15, 0.07, 0.26, 8), xf(p.x, y + 0.1, p.z), {
          tint: 1.1,
          grime: false,
        });
        bag.add('iron', block(0.28, 0.6, 0.08, { b: 0.02 }), wallAt(s, u, y - 0.3, -0.05), {
          grime: false,
        });
        kit.flame(p.x, y + 0.15, p.z, 0.5, 0.8);
        kit.flame(p.x + 0.04, y + 0.15, p.z, 0.3, 0.55);
        const q = wp(s, u, y, -1.0);
        kit.lamp(q.x, y + 0.3, q.z, FIRE, i, 10);
      },
      /** corro de velas con cera derramada */
      candles(x, z, n = 6, { y = 0, r = 0.42, i = 2.3, lit = true, c = WAX } = {}) {
        bag.add(
          'wall',
          new THREE.CylinderGeometry(r * 0.95, r * 1.25, 0.035, 11),
          xf(x, y + 0.02, z),
          { tint: [1.5, 1.32, 1.05], grime: false },
        );

        for (let k = 0; k < n; k++) {
          const a = k * 2.4;
          const q = r * Math.sqrt((k + 0.3) / n);
          const h = R(0.1, 0.42) * (1.15 - q);
          const px = x + Math.cos(a) * q;
          const pz = z + Math.sin(a) * q;
          const w = R(0.035, 0.06);
          bag.add(
            'wall',
            new THREE.CylinderGeometry(w * 0.86, w * 1.25, h, 7),
            xf(px, y + h / 2, pz),
            { tint: [2.3, 2.0, 1.55], grime: false },
          );

          if (lit) {
            bag.add(
              'glow',
              new THREE.CylinderGeometry(w * 0.7, w * 0.8, 0.035, 7),
              xf(px, y + h, pz),
              { tint: [1.0, 0.42, 0.12], grime: false },
            );
            kit.flame(px, y + h, pz, 0.11, 0.24);
          }
        }

        if (lit) {
          kit.lamp(x, y + 0.85, z, c, i, 7.5);
        }
      },
      pillar(x, z, r = 0.72, h = 4.9, broken = false) {
        const sec = 'p' + x + z;
        const A = (g, m, o) => bag.add('col', g, m, { sec, ...o });

        const oct = (a, b, q, n = 3) => {
          const g = new THREE.CylinderGeometry(b, a, q, 8, n, false).rotateY(Math.PI / 8);
          const p = g.attributes.position;
          const o = R(0, 40);

          for (let i = 0; i < p.count; i++) {
            const X = p.getX(i);
            const Y = p.getY(i);
            const Z = p.getZ(i);
            const k =
              1 +
              vn(X * 2.2 + o, Y * 2.2, Z * 2.2) * 0.05 -
              Math.max(0, vn(X * 1.3, Y * 1.6 + o, Z * 1.3) - 0.35) * 0.16;
            p.setXYZ(i, X * k, Y, Z * k);
          }

          return g;
        };

        A(block(r * 2.7, 0.34, r * 2.7, { b: 0.07, amp: 0.035 }), xf(x, 0.15, z), { tint: 0.92 });
        A(block(r * 2.3, 0.3, r * 2.3, { b: 0.06, amp: 0.03 }), xf(x, 0.45, z), { tint: 1.02 });
        A(oct(r * 1.12, r * 0.94, 0.22, 1), xf(x, 0.7, z), { tint: 1.1 });
        const top = broken ? R(1.5, 2.9) : h - 0.9;
        let y = 0.8;

        while (y < top - 0.1) {
          const q = Math.min(R(0.95, 1.35), top - y);
          A(
            oct(r * 0.86, r * 0.84, q - 0.035),
            xf(x + R(-0.015, 0.015), y + q / 2, z + R(-0.015, 0.015), R(-0.05, 0.05)),
            { tint: R(0.86, 1.08) },
          );
          y += q;
        }

        if (broken) {
          for (let k = 0; k < 4; k++) {
            A(
              block(r * R(0.6, 1), R(0.3, 0.7), r * R(0.6, 1), { b: 0.09, amp: 0.12, step: 0.3 }),
              xf(
                x + R(-0.25, 0.25) * r,
                top + R(-0.05, 0.15),
                z + R(-0.25, 0.25) * r,
                R(0, 3),
                R(-0.3, 0.3),
                R(-0.3, 0.3),
              ),
              { tint: R(0.85, 1.05) },
            );
          }

          const a = R(0, TAU);
          kit.rubble(x + Math.cos(a) * (r + 1), z + Math.sin(a) * (r + 1), 5, 0.8);
        } else {
          A(oct(r * 0.84, r * 1.08, 0.4, 2), xf(x, y + 0.2, z), { tint: 1.05 });
          A(block(r * 2.35, 0.36, r * 2.35, { b: 0.08, amp: 0.035 }), xf(x, y + 0.57, z), {
            tint: 1.08,
          });
        }

        bag.add(
          'iron',
          new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.12, 8, 1, true).rotateY(Math.PI / 8),
          xf(x, 1.95, z),
          { tint: 1.2, grime: false, sec: 'h' + sec },
        );

        for (let k = 0; k < 4; k++) {
          bag.add(
            'colGlow',
            new THREE.BoxGeometry(0.045, 0.5, 0.03),
            new THREE.Matrix4()
              .makeTranslation(x, 1.45, z)
              .multiply(new THREE.Matrix4().makeRotationY((k * Math.PI) / 2))
              .multiply(new THREE.Matrix4().makeTranslation(0, 0, r * 0.81)),
            { tint: T.rune, rune: true, grime: false, sec },
          );
        }

        kit.stain(k4++ % 8, x, z, r * 5, 0, 0.5);
        return kit.col(x, z, r * 1.2, { h: broken ? top : h });
      },
      /** guardián encapuchado con mandoble */
      statue(x, z, ry = 0, h = 3.6, { solid = true, broken = false } = {}) {
        const king = !broken && !T.egypt && decorPiece('rey');

        if (king) {
          for (const q of king.parts) {
            bag.add(q.key, q.geometry.clone(), xf(x, 0, z, ry, 0, 0, h / 3.75), {
              tint: 1.5,
              smooth: true,
              grime: false,
              tile: 1.7,
            });
          }

          if (solid) {
            kit.col(x, z, (0.95 * h) / 3.6, { h: h * 0.8 });
          }

          return;
        }

        const k = h / 3.6;
        const m = (a, b, c, r1 = 0, r2 = 0, r3 = 0) =>
          xf(x, 0, z, ry).multiply(xf(a * k, b * k, c * k, r1, r2, r3, k));
        const A = (g, mm, t = 1, o) =>
          bag.add('wall', g, mm, { tint: [t * 1.05, t * 1.05, t * 1.08], ...o });
        A(block(1.9, 0.5, 1.7, { b: 0.08, amp: 0.03 }), m(0, 0.25, 0), 0.85);
        A(block(1.55, 0.3, 1.35, { b: 0.06, amp: 0.03 }), m(0, 0.63, 0), 0.95);

        const lat = (pts, n, f) => {
          const g = new THREE.LatheGeometry(
            pts.map((p) => new THREE.Vector2(...p)),
            n,
          );
          const p = g.attributes.position;

          for (let i = 0; i < p.count; i++) {
            const X = p.getX(i);
            const Z = p.getZ(i);
            const a = Math.atan2(Z, X);
            const Y = p.getY(i);
            const q = f(a, Y);
            p.setX(i, X * q * 1.12);
            p.setZ(i, Z * q * 0.84);
          }

          return g;
        };

        A(
          lat(
            [
              [0.02, 0],
              [0.62, 0],
              [0.6, 0.15],
              [0.5, 0.7],
              [0.43, 1.15],
              [0.46, 1.45],
              [0.55, 1.75],
              [0.5, 1.95],
              [0.28, 2.1],
              [0.02, 2.14],
            ],
            26,
            (a, Y) => 1 + Math.sin(a * 9 + Math.sin(Y * 2) * 0.6) * 0.07 * Math.max(0, 1.3 - Y),
          ),
          m(0, 0.76, 0),
          1.05,
          { smooth: true },
        );

        for (const e of [-1, 1]) {
          A(
            horn(
              [
                [e * 0.5, 1.8, 0],
                [e * 0.66, 1.45, 0.12],
                [e * 0.46, 1.12, 0.4],
                [e * 0.06, 1.12, 0.56],
              ],
              0.19,
              0.12,
              8,
              9,
            ),
            m(0, 0.76, 0),
            1.0,
            { smooth: true },
          );
          A(new THREE.SphereGeometry(0.27, 10, 7).scale(1.1, 0.8, 1), m(e * 0.5, 2.52, 0), 1.1, {
            smooth: true,
          });
        }

        if (!broken) {
          A(
            lat(
              [
                [0.02, -0.05],
                [0.27, 0],
                [0.31, 0.22],
                [0.27, 0.42],
                [0.13, 0.58],
                [0.02, 0.66],
              ],
              14,
              () => 1,
            ),
            m(0, 2.82, 0.02),
            1.12,
            { smooth: true },
          );
          A(new THREE.SphereGeometry(0.17, 8, 7).scale(1, 1.25, 0.5), m(0, 3.02, 0.2), 0.1, {
            smooth: true,
          });
        }

        A(block(0.2, 1.75, 0.07, { b: 0.02 }), m(0, 0.76 + 0.95, 0.62), 1.25);
        A(block(0.62, 0.1, 0.12, { b: 0.02 }), m(0, 0.76 + 1.62 - 0.52, 0.62), 1.2);
        A(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 7), m(0, 2.05, 0.62), 0.9);
        A(new THREE.SphereGeometry(0.085, 8, 6), m(0, 2.28, 0.62), 1.2);

        if (solid) {
          kit.col(x, z, 0.95 * k, { h: h * 0.8 });
        }
      },
      coffin(x, z, ry = 0, open = false) {
        const c = Math.cos(ry);
        const s = Math.sin(ry);
        const P = (a, y, b, rr = 0, q = 0, w = 0) =>
          xf(x + a * c + b * s, y, z - a * s + b * c, ry + rr, q, w);
        bag.add('wall', block(1.45, 0.2, 2.8, { b: 0.05, amp: 0.02 }), P(0, 0.09, 0), {
          tint: 0.82,
        });
        bag.add('wall', block(1.12, 0.62, 2.45, { b: 0.07, amp: 0.02 }), P(0, 0.47, 0), {
          tint: 0.95,
        });

        for (const e of [-1, 1]) {
          for (const f of [-0.8, 0, 0.8]) {
            bag.add('wall', block(0.08, 0.42, 0.5, { b: 0.03 }), P(e * 0.57, 0.47, f), {
              tint: 1.12,
            });
          }
        }

        const lid = open ? [0.62, 0.52, 0.2, 0.28, 0, 0.55] : [0, 0.86, 0, R(-0.05, 0.05), 0, 0];
        const M = P(...lid);
        bag.add('wall', block(1.28, 0.17, 2.65, { b: 0.05, amp: 0.02 }), M, { tint: 1.08 });
        const Lm = (a, b, e, g, t = 1.16) =>
          bag.add('wall', g, M.clone().multiply(xf(a, b, e)), { tint: t, smooth: true });
        Lm(0, 0.12, -0.85, new THREE.SphereGeometry(0.2, 9, 6).scale(1, 0.75, 1.15));
        Lm(0, 0.1, -0.15, new THREE.SphereGeometry(0.33, 10, 6).scale(1, 0.42, 1.7));
        Lm(0, 0.08, 0.72, new THREE.SphereGeometry(0.24, 9, 5).scale(1, 0.4, 2));
        bag.add('wall', block(0.1, 0.07, 1.35, { b: 0.02 }), M.clone().multiply(xf(0, 0.24, 0.1)), {
          tint: 1.3,
        });
        bag.add(
          'wall',
          block(0.42, 0.07, 0.08, { b: 0.02 }),
          M.clone().multiply(xf(0, 0.25, -0.36)),
          { tint: 1.3 },
        );

        if (open) {
          bag.add('wall', new THREE.BoxGeometry(0.85, 0.02, 2.1), P(0, 0.79, 0), {
            tint: 0.04,
            grime: false,
          });
          kit.bones(x, z, 5, 0.5, 0.74);
        }

        for (const e of [-0.65, 0.65]) {
          kit.col(x + s * e, z + c * e, 0.72, { h: 0.9 });
        }
      },
      rubble(x, z, n = 6, s = 1) {
        for (let i = 0; i < n; i++) {
          const a = R(0, TAU);
          const r = R(0, 1.1) * s;
          const k = R(0.1, 0.5) * s;
          bag.add(
            'wall',
            block(k * 1.4, k, k * 1.2, { b: 0.06, amp: 0.08, step: 0.4 }),
            xf(x + Math.cos(a) * r, k * 0.32, z + Math.sin(a) * r, a, R(-0.4, 0.4), R(-0.4, 0.4)),
            { tint: R(0.75, 1.05) },
          );
        }

        for (let i = 0; i < n * 2; i++) {
          const a = R(0, TAU);
          const r = R(0.5, 1.9) * s;
          const k = R(0.04, 0.11);
          bag.add(
            'wall',
            block(k * 1.4, k, k, { b: 0.02, amp: 0.02 }),
            xf(x + Math.cos(a) * r, k * 0.35, z + Math.sin(a) * r, a),
            { tint: R(0.75, 1.1) },
          );
        }

        kit.stain(4 + (n % 4), x, z, 3.2 * s);
      },
      skull(x, y, z, s = 1, a = R(0, TAU)) {
        const m = xf(x, y, z, a, R(-0.2, 0.2), R(-0.3, 0.3), s);
        const t = [2.1, 1.85, 1.45];
        bag.add(
          'wall',
          new THREE.SphereGeometry(0.14, 9, 7).scale(0.9, 0.95, 1.12),
          m.clone().multiply(xf(0, 0.12, 0)),
          { tint: t, smooth: true, grime: false },
        );
        bag.add(
          'wall',
          new THREE.BoxGeometry(0.13, 0.09, 0.1),
          m.clone().multiply(xf(0, 0.03, 0.1)),
          { tint: t, grime: false },
        );

        for (const e of [-1, 1]) {
          bag.add(
            'wall',
            new THREE.SphereGeometry(0.036, 5, 4),
            m.clone().multiply(xf(e * 0.05, 0.12, 0.135)),
            { tint: 0.04, grime: false },
          );
        }
      },
      bones(x, z, n = 8, r = 0.9, y = 0) {
        for (let i = 0; i < n; i++) {
          const a = R(0, TAU);
          const q = r * Math.sqrt(rnd());
          const px = x + Math.cos(a) * q;
          const pz = z + Math.sin(a) * q;

          if (i % 3 === 0) {
            kit.skull(px, y + (q < r * 0.4 ? 0.08 : 0), pz, R(0.85, 1.1));
          } else {
            const l = R(0.3, 0.6);
            const b = R(0, 3);
            bag.add(
              'wall',
              horn(
                [
                  [-l / 2, 0.05, 0],
                  [0, 0.07 + R(0, 0.05), R(-0.04, 0.04)],
                  [l / 2, 0.05, 0],
                ],
                0.035,
                0.028,
                5,
                4,
              ),
              xf(px, y, pz, b),
              { tint: [1.9, 1.68, 1.3], grime: false, smooth: true },
            );
          }
        }
      },
      /** costillar gigante que brota del suelo */
      rib(x, z, a, h = 4.4, w = 2.4, r = 0.42) {
        const c = Math.cos(a);
        const s = Math.sin(a);
        const g = horn(
          [
            [0, -0.3, 0],
            [c * -w * 0.16, h * 0.34, s * -w * 0.16],
            [c * w * 0.06, h * 0.72, s * w * 0.06],
            [c * w * 0.52, h * 0.97, s * w * 0.52],
            [c * w * 0.95, h, s * w * 0.95],
          ],
          r,
          0.05,
          9,
          16,
        );
        const p = g.attributes.position;

        for (let i = 0; i < p.count; i++) {
          p.setY(i, p.getY(i) + vn(p.getX(i) * 3, p.getY(i) * 3, p.getZ(i) * 3) * 0.06);
        }

        bag.add('col', g, xf(x, 0, z), { tint: [2.7, 2.35, 1.75], smooth: true, sec: 'r' + x });
        bag.add(
          'wall',
          block(r * 3.4, 0.3, r * 3.2, { b: 0.1, amp: 0.12, step: 0.3 }),
          xf(x, 0.05, z, a),
          { tint: 0.8 },
        );
        kit.col(x, z, r * 1.5, { h: h * 0.6 });
      },
      spikeTusk(x, z, h = 2.4, a = 0) {
        kit.rib(x, z, a, h, h * 0.55, 0.26);
      },
      /** estandarte: i=0 rojo · 1 gris · 2 nave · 3 lobo */
      banner(s, u, y, w, h, i = 0, v = 0.34) {
        const M = wallAt(s, u, y, -v);
        const g = new THREE.PlaneGeometry(w, h, 8, 12).translate(0, -h / 2, 0).applyMatrix4(M);
        const n = g.attributes.position.count;
        const a = new Float32Array(n * 4);
        const t = g.attributes.uv;

        for (let k = 0; k < n; k++) {
          a.set([t.getX(k), t.getY(k), w, h], k * 4);
          t.setX(k, (i + 0.01 + t.getX(k) * 0.98) / 4);
        }

        g.setAttribute('aCl', new THREE.BufferAttribute(a, 4));
        rags.push(g);
        bag.add(
          'iron',
          new THREE.CylinderGeometry(0.04, 0.04, w + 0.4, 6),
          wallAt(s, u, y + 0.02, -v).multiply(xf(0, 0, 0, 0, 0, Math.PI / 2)),
          { grime: false, tint: 1.6 },
        );

        for (const e of [-1, 1]) {
          bag.add(
            'iron',
            new THREE.ConeGeometry(0.08, 0.22, 6),
            wallAt(s, u, y + 0.02, -v).multiply(
              xf(e * (w / 2 + 0.28), 0, 0, 0, 0, (-e * Math.PI) / 2),
            ),
            { grime: false, tint: 1.6 },
          );
          bag.add(
            'iron',
            new THREE.CylinderGeometry(0.025, 0.025, v, 4),
            wallAt(s, u, y + 0.02, -v / 2).multiply(xf(e * w * 0.4, 0, 0, 0, Math.PI / 2)),
            { grime: false, tint: 1.4 },
          );
        }
      },
      /** pendón sobre asta, exento */
      pennant(x, z, i = 0, h = 4.2, ry = Math.PI / 4) {
        bag.add('iron', new THREE.CylinderGeometry(0.045, 0.06, h, 7), xf(x, h / 2, z), {
          grime: false,
          tint: 1.3,
        });
        bag.add('iron', new THREE.ConeGeometry(0.09, 0.4, 6), xf(x, h + 0.2, z), {
          grime: false,
          tint: 1.6,
        });
        bag.add('wall', block(0.8, 0.35, 0.8, { b: 0.08, amp: 0.04 }), xf(x, 0.15, z, 0.4), {});
        const w = 1.1;
        const q = 2.5;
        const M = xf(x, h - 0.15, z, ry);
        const g = new THREE.PlaneGeometry(w, q, 8, 12).translate(0, -q / 2, 0.1).applyMatrix4(M);
        const n = g.attributes.position.count;
        const a = new Float32Array(n * 4);
        const t = g.attributes.uv;

        for (let k = 0; k < n; k++) {
          a.set([t.getX(k), t.getY(k), w, q], k * 4);
          t.setX(k, (i + 0.01 + t.getX(k) * 0.98) / 4);
        }

        g.setAttribute('aCl', new THREE.BufferAttribute(a, 4));
        rags.push(g);
        bag.add(
          'iron',
          new THREE.CylinderGeometry(0.03, 0.03, w + 0.3, 6),
          M.clone().multiply(xf(0, 0, 0.1, 0, 0, Math.PI / 2)),
          { grime: false, tint: 1.5 },
        );
        kit.col(x, z, 0.34, { h: 0.4 });
      },
      chain(x, y1, z, n = 14, s = 1) {
        for (let i = 0; i < n; i++) {
          bag.add(
            'iron',
            new THREE.TorusGeometry(0.085 * s, 0.022 * s, 4, 8).scale(1, 1.45, 1),
            xf(x + Math.sin(i * 0.5) * 0.015, y1 - i * 0.19 * s, z, i % 2 ? Math.PI / 2 : 0),
            { grime: false, tint: 1.2 },
          );
        }
      },
      /** algo que se rompe a golpes; mientras está entero la madera cierra el paso */
      breakable(id, x, z, s = 1, y = 0, ry = R(0, TAU)) {
        const k = KINDS[id];
        kit.fragile.push({
          id,
          x,
          y,
          z,
          s,
          ry,
          col: k.solid && !y ? kit.col(x, z, k.r * s, { h: s, frag: true }) : null,
        });
      },
      crate(x, z, s = 0.8, a = R(0, 1), y = 0) {
        if (decorPiece('cajon@0')) {
          kit.breakable('cajon', x, z, s / 0.74, y, a);
          return;
        }

        bag.add('wood', block(s, s, s, { b: 0.03, amp: 0.015 }), xf(x, y + s / 2, z, a), {
          tint: R(1, 1.4),
        });

        for (const e of [-1, 1]) {
          for (const f of [0, 1]) {
            bag.add(
              'wood',
              new THREE.BoxGeometry(f ? s * 1.04 : 0.1, 0.1, f ? 0.1 : s * 1.04),
              xf(x, y + s - 0.06, z, a).multiply(xf(f ? 0 : e * s * 0.46, 0, f ? e * s * 0.46 : 0)),
              { tint: 1.7 },
            );
          }
        }

        if (!y) {
          kit.col(x, z, s * 0.62, { h: s });
        }
      },
      barrel(x, z, s = 1) {
        if (decorPiece('barril@0')) {
          kit.breakable('barril', x, z, s);
          return;
        }

        bag.add(
          'wood',
          new THREE.LatheGeometry(
            [
              [0, 0],
              [0.3, 0],
              [0.38, 0.28],
              [0.4, 0.5],
              [0.38, 0.72],
              [0.3, 1],
              [0.27, 0.97],
              [0, 0.95],
            ].map((p) => new THREE.Vector2(p[0] * s, p[1] * s)),
            12,
          ),
          xf(x, 0, z),
          { tint: R(1, 1.4) },
        );

        for (const q of [0.2, 0.8]) {
          bag.add(
            'iron',
            new THREE.CylinderGeometry(0.385 * s, 0.385 * s, 0.07 * s, 12, 1, true),
            xf(x, q * s, z),
            { grime: false, tint: 1.4 },
          );
        }

        kit.col(x, z, 0.42 * s, { h: s });
      },
      urn(x, z, s = 1, t = [1.2, 0.95, 0.75]) {
        if (decorPiece('anfora@0')) {
          kit.breakable(T.egypt ? 'anfora' : 'vasija', x, z, s * 1.15);
          return;
        }

        bag.add(
          'wall',
          new THREE.LatheGeometry(
            [
              [0, 0],
              [0.16, 0],
              [0.3, 0.25],
              [0.32, 0.42],
              [0.2, 0.62],
              [0.13, 0.7],
              [0.19, 0.78],
              [0.15, 0.78],
              [0.1, 0.7],
              [0, 0.6],
            ].map((p) => new THREE.Vector2(p[0] * s, p[1] * s)),
            12,
          ),
          xf(x, 0, z),
          { tint: t, smooth: true },
        );
      },
      /** espadas y escudos vencidos clavados */
      blade(x, z, s = 1, t = R(-0.22, 0.22)) {
        const M = xf(x, 0, z, R(0, 3), t, t * 0.7, s);
        bag.add('iron', block(0.11, 1.25, 0.03, { b: 0.01 }), M.clone().multiply(xf(0, 0.55, 0)), {
          tint: 2.1,
          grime: false,
        });
        bag.add('iron', block(0.44, 0.06, 0.08, { b: 0.015 }), M.clone().multiply(xf(0, 1.18, 0)), {
          tint: 1.5,
          grime: false,
        });
        bag.add(
          'wood',
          new THREE.CylinderGeometry(0.03, 0.03, 0.26, 6),
          M.clone().multiply(xf(0, 1.33, 0)),
          { tint: 1, grime: false },
        );
        bag.add('iron', new THREE.SphereGeometry(0.05, 7, 5), M.clone().multiply(xf(0, 1.48, 0)), {
          tint: 1.6,
          grime: false,
        });
      },
      shield(x, z, a = R(0, TAU)) {
        bag.add(
          'wood',
          new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16),
          xf(x, 0.12, z, a, 0.16, 0.1),
          { tint: [1.8, 0.7, 0.5], grime: false },
        );
        bag.add(
          'iron',
          new THREE.TorusGeometry(0.5, 0.035, 4, 18).rotateX(Math.PI / 2),
          xf(x, 0.12, z, a, 0.16, 0.1),
          { tint: 1.7, grime: false },
        );
        bag.add(
          'iron',
          new THREE.SphereGeometry(0.13, 8, 5).scale(1, 0.5, 1),
          xf(x, 0.16, z, a, 0.16, 0.1),
          { tint: 1.8, grime: false },
        );
      },
      mushrooms(x, z, n = 7, c = [0.1, 0.95, 0.75], hex = 0x38e8c0, i = 1.6) {
        for (let k = 0; k < n; k++) {
          const a = R(0, TAU);
          const r = R(0.05, 0.6);
          const h = R(0.12, 0.5);
          const px = x + Math.cos(a) * r;
          const pz = z + Math.sin(a) * r;
          const q = h * 0.42;
          bag.add('wall', new THREE.CylinderGeometry(q * 0.18, q * 0.3, h, 6), xf(px, h / 2, pz), {
            tint: [1.2, 1.5, 1.4],
            grime: false,
          });
          bag.add(
            'glow',
            new THREE.SphereGeometry(q, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.65, 1),
            xf(px, h * 0.92, pz, 0, R(-0.2, 0.2)),
            { tint: c.map((v) => v * R(0.25, 0.6)), grime: false, smooth: true },
          );
        }

        kit.lamp(x, 0.8, z, hex, i, 5);
      },
      root(pts, r = 0.16) {
        bag.add('wood', horn(pts, r, r * 0.2, 7, 18), null, {
          tint: [0.95, 1.0, 0.8],
          smooth: true,
        });
      },
      grass(x, z, n = 14, r = 0.8, t = [0.9, 1.25, 0.5]) {
        for (let i = 0; i < n; i++) {
          const a = R(0, TAU);
          const q = r * Math.sqrt(rnd());
          const h = R(0.14, 0.42);
          const b = R(0, 3);
          const px = x + Math.cos(a) * q;
          const pz = z + Math.sin(a) * q;
          const g = new THREE.BufferGeometry();
          const w = 0.03;
          const lx = R(-0.14, 0.14);
          const lz = R(-0.14, 0.14);
          const c = Math.cos(b) * w;
          const s = Math.sin(b) * w;
          g.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(
              [-c, 0, -s, c, 0, s, lx, h, lz, c, 0, s, -c, 0, -s, lx, h, lz],
              3,
            ),
          );
          bag.add('wood', g, xf(px, 0, pz), { tint: t.map((v) => v * R(1.2, 2.2)), grime: false });
        }
      },
      grate(x, z, w, l, c = [1.1, 0.18, 0.02]) {
        bag.add('glow', new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), xf(x, 0.022, z), {
          tint: c.map((v) => v * 0.45),
          grime: false,
        });

        for (let u = -w / 2 + 0.12; u < w / 2; u += 0.28) {
          bag.add('iron', new THREE.BoxGeometry(0.09, 0.05, l), xf(x + u, 0.05, z), {
            tint: 0.9,
            grime: false,
          });
        }

        for (let u = -l / 2; u <= l / 2 + 0.01; u += l / 3) {
          bag.add('iron', new THREE.BoxGeometry(w + 0.1, 0.065, 0.12), xf(x, 0.055, z + u), {
            tint: 1.1,
            grime: false,
          });
        }
      },
      lava(pts, w = 1, i = 2.4) {
        live.cinta(L, pts, w);

        for (let k = 0; k < pts.length - 1; k++) {
          const a = pts[k];
          const b = pts[k + 1];
          const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6));

          for (let j = 0; j < n; j++) {
            const t = (j + 0.5) / n;
            kit.lamp(a[0] + (b[0] - a[0]) * t, 0.55, a[1] + (b[1] - a[1]) * t, 0xff4a10, i, 6);
          }
        }
      },
      pool(x, z, w, h, c = [0.02, 0.16, 0.17], hex = 0x35c8d0, i = 1.6) {
        live.agua(L, x, z, w, h, c);

        if (i) {
          for (const e of w > h ? [-0.28, 0.28] : [0]) {
            for (const f of h >= w ? [-0.28, 0.28] : [0]) {
              kit.lamp(x + e * w, 0.9, z + f * h, hex, i, Math.max(w, h) * 0.8 + 2);
            }
          }
        }
      },
      /** hueco en el techo: rayo de luna o de sol con su mancha en el suelo, y lo que esa mancha devuelve a la sala */
      sky(x, z, i = 3, r = 13) {
        const w = r * 0.13;
        kit.shaft(x, z, {
          from: [-4.2, 10.5, -3.6],
          w: w * 0.55,
          w2: w,
          c: T.moon,
          i: i * 0.55,
          k: 0.05,
          gobo: { t: 3, s: 0.55 },
        });
        kit.lamp(x, 1.3, z, T.moon, i * 0.6, r);
        emit.push({ x, y: 0, z, k: 1, t: 'cielo' });
      },
      /** haz + dibujo proyectado en el suelo */
      shaft(
        x,
        z,
        {
          from = [-4.5, 9, -3.5],
          w = 1.2,
          w2 = 1.7,
          c = 0x9fc0ff,
          i = 3,
          k = 0.1,
          gobo: g = {},
        } = {},
      ) {
        const q = new THREE.Color(c);
        live.haz(L, x + from[0], from[1], z + from[2], x, z, w, w2, [q.r * k, q.g * k, q.b * k]);
        kit.gobo({ x, z, w: w2 * 2, l: w2 * 2.4, t: 0, c, i, s: 0.5, ...g });
      },
    };
    let k4 = 0;

    // ---- suelo: trazado propio de la sala, o sillería con marco
    if (d.floor) {
      d.floor(kit);
    } else {
      kit.bond(-hx + 1.1, -hz + 1.1, hx - 1.1, hz - 1.1);
      kit.frame(1.1);
    }

    // ---- muros del fondo (norte z=-hz, oeste x=-hx) con vanos para puertas y ventanas
    if (!d.open) {
      for (const s of ['n', 'w']) {
        const Lw = s === 'n' ? hx : hz;
        const doors = openings(d)[s];
        const W = wins.filter((q) => q.s === s);
        if (d.muro) {
          WALLS[d.muro]({
            s,
            L: Lw,
            H,
            doors,
            at: wallAt,
            add: bag.add,
            R,
            rnd,
            T,
            skull: (q, u, y) => {
              const p = wp(q, u, y, 0.25);
              kit.skull(p.x, p.y, p.z, 1.5, q === 'n' ? 0 : Math.PI / 2);
            },
          });
        } else {
          let y = -0.1;

          while (y < H) {
            const h = R(0.72, 1.05);
            let u = -Lw - 0.3 - R(0, 0.8);

            while (u < Lw + 0.3) {
              const w = R(1.1, 2.3);
              const c = u + w / 2;

              if (
                !(y < 3.3 && atDoor(doors, c, w / 2 - 0.1)) &&
                !W.some(
                  (q) =>
                    Math.abs(c - q.u) < q.w / 2 + w / 2 - 0.25 &&
                    y + h > q.y + 0.1 &&
                    y < q.y + q.h - 0.1,
                )
              ) {
                bag.add(
                  'wall',
                  block(w - 0.025, h - 0.025, 1.3, { b: 0.055, amp: 0.03 }),
                  wallAt(s, c, y + h / 2, 0.62 + R(-0.05, 0.06) + (rnd() < 0.06 ? 0.08 : 0)),
                  { tint: R(0.78, 1.1) },
                );
              }

              u += w;
            }

            y += h;
          }

          // relleno por detrás de los sillares: junto a puertas y ventanas quedaban huecos por los que se veía la nada
          const holes = W.map((q) => [
            q.u - q.w / 2 - 0.2,
            q.u + q.w / 2 + 0.2,
            q.y - 0.2,
            q.y + q.h + 0.35,
          ]);

          for (const q of doors) {
            holes.push([q.u - q.w - 0.1, q.u + q.w + 0.1, -1, 3.45]);
          }

          const cuts = [-Lw - 0.6, Lw + 0.6, ...holes.flatMap((q) => [q[0], q[1]])].sort(
            (a, b) => a - b,
          );

          for (let i = 0; i < cuts.length - 1; i++) {
            const [a, b] = [cuts[i], cuts[i + 1]];
            const hole = holes.find((q) => q[0] < (a + b) / 2 && q[1] > (a + b) / 2);

            for (const [y0, y1] of hole
              ? [
                  [-0.3, hole[2]],
                  [hole[3], H - 0.1],
                ]
              : [[-0.3, H - 0.1]]) {
              if (b - a > 0.05 && y1 - y0 > 0.05) {
                bag.add(
                  'wall',
                  new THREE.BoxGeometry(b - a, y1 - y0, 0.5),
                  wallAt(s, (a + b) / 2, (y0 + y1) / 2, 0.42),
                  { tint: 0.72 },
                );
              }
            }
          }

          const free = (u) =>
            !atDoor(doors, u, 1) && !W.some((q) => Math.abs(u - q.u) < q.w / 2 + 0.75);

          for (const [yy, hh, v, t] of [
            [0.32, 0.62, -0.16, 0.88],
            [H - 0.15, 0.5, -0.22, 1.06],
          ]) {
            let u = -Lw;

            while (u < Lw) {
              const w = R(1.6, 2.8);
              const c = u + w / 2;

              if (yy > 2 || !atDoor(doors, c, w / 2)) {
                bag.add(
                  'wall',
                  block(w - 0.03, hh, 0.55, { b: 0.08, amp: 0.03 }),
                  wallAt(s, c, yy, v + 0.1),
                  { tint: t * R(0.93, 1.05) },
                );
              }

              u += w;
            }
          }

          for (let u = -Lw + 2.4; u < Lw - 1; u += d.butt || 4.8) {
            if (free(u)) {
              bag.add(
                'wall',
                block(0.95, H, 0.7, { b: 0.09, amp: 0.035, taper: 0.12 }),
                wallAt(s, u, H / 2, -0.02),
                { tint: R(0.86, 1.02) },
              );
              bag.add(
                'wall',
                block(1.25, 0.5, 0.95, { b: 0.08, amp: 0.03 }),
                wallAt(s, u, 0.25, -0.08),
                { tint: 0.95 },
              );
              bag.add(
                'wall',
                block(1.2, 0.4, 0.95, { b: 0.1, amp: 0.03 }),
                wallAt(s, u, H - 0.7, -0.08),
                { tint: 1.1 },
              );
              bag.add('glow', new THREE.BoxGeometry(0.05, 0.8, 0.04), wallAt(s, u, 1.9, -0.4), {
                tint: T.rune,
                rune: true,
                grime: false,
              });
            }
          }

          for (const q of W) {
            const c = new THREE.Color(q.c || 0x9fc0ff);
            const g = q.g ?? 0.55;
            const fr = (a, b, w, h, o = {}) =>
              bag.add(
                'wall',
                block(w, h, 1.0, { b: 0.06, amp: 0.02 }),
                wallAt(s, q.u + a, b, 0.3, 0, 0, o.r || 0),
                { tint: 1.12 },
              );
            const top = q.y + q.h;

            for (const e of [-1, 1]) {
              fr(e * (q.w / 2 + 0.16), q.y + q.h / 2, 0.36, q.h + 0.2);
              fr(e * q.w * 0.27, top + 0.18, q.w * 0.62, 0.34, { r: -e * 0.55 });
            }

            fr(0, q.y - 0.1, q.w + 0.9, 0.28);
            bag.add(
              'glow',
              new THREE.PlaneGeometry(q.w + 0.1, q.h + 0.3),
              wallAt(s, q.u, q.y + q.h / 2 + 0.1, 0.55),
              { tint: [c.r * g, c.g * g, c.b * g], grime: false },
            );
            bag.add(
              'iron',
              new THREE.BoxGeometry(0.07, q.h + 0.3, 0.06),
              wallAt(s, q.u, q.y + q.h / 2, 0.46),
              { tint: 0.5, grime: false },
            );

            for (let y = q.y + 0.5; y < top; y += 0.62) {
              bag.add('iron', new THREE.BoxGeometry(q.w, 0.05, 0.05), wallAt(s, q.u, y, 0.46), {
                tint: 0.5,
                grime: false,
              });
            }

            if (q.floor !== 0) {
              const D = q.d || 3.6;
              const sl = q.sl ?? 0.5;
              const a = wp(s, q.u, q.y + q.h * 0.6, -0.1);
              const b = s === 'n' ? V3(q.u + D * sl, 0, -hz + D) : V3(-hx + D, 0, q.u + D * sl);
              const k = q.k ?? 0.085;
              live.haz(L, a.x, a.y, a.z, b.x, b.z, q.w * 0.5, q.w * 0.85, [
                c.r * k,
                c.g * k,
                c.b * k,
              ]);
              kit.gobo({
                x: b.x,
                z: b.z,
                w: q.w * 1.9,
                l: q.h * 1.55,
                a: s === 'n' ? Math.atan2(D * sl, D) : Math.atan2(D, D * sl),
                t: q.t ?? 1,
                c: q.c || 0x9fc0ff,
                i: q.i ?? 2.6,
                s: 0.12,
                seed: q.u + 7,
              });
            }
          }
        }

        for (const { u: du, w: dw, id: gid } of doors) {
          for (const e of [-1, 1]) {
            bag.add(
              'wall',
              block(0.8, 3.6, 1.7, { b: 0.1, amp: 0.035, taper: 0.05 }),
              wallAt(s, du + e * (dw + 0.16), 1.75, 0.4),
              { tint: 1.05 },
            );
            bag.add(
              'wall',
              block(1.1, 0.5, 1.9, { b: 0.1, amp: 0.03 }),
              wallAt(s, du + e * (dw + 0.16), 0.25, 0.36),
              { tint: 0.95 },
            );
            if (!T.egypt) {
              bag.add(
                'wall',
                horn(
                  [
                    [0, 3.4, 0.5],
                    [e * 0.1, 4.4, 0.62],
                    [-e * 0.35, 5.2, 0.75],
                    [-e * 0.95, 5.6, 0.8],
                  ],
                  0.26,
                  0.04,
                  8,
                  12,
                ),
                wallAt(s, du + e * (dw + 0.3), 0, 0),
                { tint: [1.5, 1.35, 1.1], smooth: true },
              );
            }
          }

          bag.add(
            'wall',
            block(dw * 2 + (dw > 1.5 ? 2.1 : 1.35), 0.85, 1.8, { b: 0.12, amp: 0.04 }),
            wallAt(s, du, 3.8, 0.4),
            { tint: 1.1 },
          );
          bag.add(
            'wall',
            block(dw * 2 + 1.2, 0.6, 1.6, { b: 0.12, amp: 0.04 }),
            wallAt(s, du, 4.5, 0.42),
            { tint: 1.0 },
          );

          for (let k = -2; k <= 2; k++) {
            bag.add(
              'glow',
              new THREE.BoxGeometry(0.07, 0.3, 0.05),
              wallAt(s, du + k * 0.5 * (dw / DOOR), 3.8, -0.52, 0, 0, k * 0.12),
              { tint: T.rune.map((v) => v * 1.8), rune: true, grime: false },
            );
          }

          bag.add('wall', new THREE.BoxGeometry(dw * 2 + 0.4, 3.6, 0.1), wallAt(s, du, 1.7, 3.2), {
            tint: 0.05,
          });

          for (let k = 0; k < 3; k++) {
            bag.add(
              'wall',
              block(dw * 2, 0.1, 0.7, { b: 0.02 }),
              wallAt(s, du, -0.04, 1.0 + k * 0.7),
              { tint: 0.6 - k * 0.15 },
            );
          }

          const gg = [];

          for (let k = -4; k <= 4; k++) {
            gg.push(
              new THREE.CylinderGeometry(0.045, 0.045, 3.3, 6).translate(k * 0.206 * dw, 1.65, 0),
            );
          }

          for (const yy of [0.5, 1.6, 2.7]) {
            gg.push(new THREE.BoxGeometry(dw * 2, 0.09, 0.07).translate(0, yy, 0));
          }

          for (let k = -4; k <= 4; k++) {
            gg.push(
              new THREE.ConeGeometry(0.07, 0.22, 6)
                .rotateX(Math.PI)
                .translate(k * 0.206 * dw, -0.05, 0),
            );
          }

          const g = mergeGeometries(gg.map((x) => (x.index ? x.toNonIndexed() : x)));
          const n = g.attributes.position.count;
          g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.8), 3));
          const m = new THREE.Mesh(g, mats.iron);

          if (s === 'n') {
            m.position.set(du, 0.05, -hz - 0.1);
          } else {
            m.position.set(-hx - 0.1, 0.05, du);
            m.rotation.y = Math.PI / 2;
          }

          m.castShadow = m.receiveShadow = true;
          m.name = 'reja';
          group.add(m);
          const rg = new THREE.Mesh(ringG, ringM.clone());
          rg.position.copy(s === 'n' ? V3(du, 0.04, -d.hz + 1.1) : V3(-d.hx + 1.1, 0.04, du));
          rg.scale.setScalar(1.1);
          rg.visible = false;
          group.add(rg);
          gates[gid] = {
            m,
            ring: rg,
            y: 0.05,
            open: false,
            k: 0,
            pos: rg.position.clone(),
            s,
            u: du,
            w: dw,
          };
        }
      }
    }

    // pretil del lado de la cámara y caída al vacío
    if (d.vacio) {
      // el borde lo pone lo que haya debajo
    } else if (d.open) {
      rim(kit, d);
    } else {
      for (const s of [0, 1]) {
        const Lw = s ? hz : hx;
        let u = -Lw;

        while (u < Lw) {
          const w = R(1, 1.9);
          const c = u + w / 2;

          if (rnd() > 0.1) {
            bag.add(
              'wall',
              block(w - 0.04, R(0.42, 0.56), 0.72, { b: 0.07, amp: 0.04 }),
              s ? xf(hx + 0.35, 0.05, c, Math.PI / 2) : xf(c, 0.05, hz + 0.35),
              { tint: R(0.75, 1.02) },
            );
          }

          for (const [y, h, t] of [
            [-0.95, 1.5, 0.62],
            [-2.6, 1.8, 0.36],
          ]) {
            bag.add(
              'wall',
              block(w - 0.02, h, 0.7, { b: 0.08, amp: 0.06 }),
              s ? xf(hx + 0.2 - y * 0.05, y, c, Math.PI / 2) : xf(c, y, hz + 0.2 - y * 0.05),
              { tint: R(0.8, 1.05) * t },
            );
          }

          u += w;
        }

        for (let u = -Lw + 1; u < Lw; u += 5.2) {
          bag.add(
            'wall',
            block(1.05, 1.25, 1.05, { b: 0.12, amp: 0.04, taper: 0.1 }),
            s ? xf(hx + 0.4, 0.3, u) : xf(u, 0.3, hz + 0.4),
            { tint: 1.0 },
          );
        }
      }
    }

    if (!d.open) {
      for (const s of ['n', 'w']) {
        const Lw = (s === 'n' ? d.hx : d.hz) - 1.1;

        if (d.corners !== false) {
          for (const u of [-Lw, Lw]) {
            if (s === 'n' || u > 0) {
              kit.brazier(s === 'n' ? u : -d.hx + 0.8, s === 'n' ? -d.hz + 0.8 : u);
            }
          }
        }
      }
    }

    paintFloor(kit);
    const busy = watchBag(bag);
    kit.grassy = [];
    d.build?.(kit);
    busy.stop();
    dress(kit, busy.boxes, mats);
    kit.emit = emit;
    lightWalls(kit, busy.boxes);

    if (d.cut) {
      for (let i = polys.length; i--;) {
        const o = polys[i];
        o.p = cut(o.p, Math.SQRT1_2, Math.SQRT1_2, -d.cut - 0.55 + R(-0.25, 0.25));

        if (o.p.length < 3) {
          polys.splice(i, 1);
        }
      }
    }

    const swamp = d.act === 3 && !d.vacio && !d.open;
    pave(bag, polys, {
      // en Annwn la tierra se tragó parte de las losas
      gone: swamp ? (x, z) => earth(d, x, z) > 0.12 : undefined,
      keep: (x, z) => col.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.8),
    });
    bag.add(
      'floor',
      d.cut
        ? new THREE.ShapeGeometry(
            new THREE.Shape(corners(d, 0.55).map((p) => new THREE.Vector2(p[0], -p[1]))),
          )
        : new THREE.PlaneGeometry(hx * 2, hz * 2),
      xf(0, d.vacio ? -14 : -0.075, 0, 0, -Math.PI / 2),
      {
        grime: false,
        tile: swamp ? 5 : 3.4,
        tint: swamp ? [0.36, 0.33, 0.17] : [0.34, 0.29, 0.24],
      },
    );

    if (!d.open) {
      live.bruma(L, hx, hz, T.mist, T.deep);
      live.cielo(L, hx, hz, H, T.mist);
    }

    bag.build(group, mats);

    if (fl.length) {
      const m = new THREE.Mesh(mergeGeometries(fl), room.flameMat);
      m.frustumCulled = false;
      m.renderOrder = 6;
      m.name = 'llamas';
      group.add(m);
    }

    if (rags.length) {
      const m = new THREE.Mesh(mergeGeometries(rags), cloth);
      m.receiveShadow = true;
      m.name = 'telas';
      m.frustumCulled = false;
      group.add(m);
    }

    for (const m of live.build(L)) {
      group.add(m);
    }

    group.add(live.motas(T.ember ? 110 : 80, hx, hz, T.mote, !!T.ember, rnd));
    return {
      d,
      T,
      group,
      col,
      sites,
      gates,
      extra,
      emit,
      fragile: kit.fragile,
      decals,
      light: {
        ext: Math.max(hx, hz) * 2 + 2,
        hx,
        hz,
        lamps,
        gobos,
        cols: col.filter((c) => !c.frag),
      },
      mask: maskTex(T, d.seed),
      pools: L.pools,
    };
  }

  function show(d) {
    const t0 = performance.now();
    leave();
    room.useLand(LAND[d.act ?? 1]);
    const s = (cur = build(d));
    s.ms = performance.now() - t0;
    scene.add(s.group);
    s.group.updateMatrixWorld(true);

    const floors = [];
    const statics = [];
    s.group.traverse((o) => {
      if (o.isMesh && o.material === mats.floor) {
        floors.push(o);
      }

      if (o.isMesh && o.layers.isEnabled(5)) {
        statics.push(o);
      }
    });
    room.S.tMk.value = s.mask;
    room.floorFor(floors, s.decals, Math.max(d.hx, d.hz) * 2 + 2.6);

    for (const q of s.decals) {
      q.geometry.dispose();
    }

    setPools(s.pools);
    // en la tierra del sol todo está seco: solo hay reflejo donde hay agua
    scene.userData.mirror = d.act !== 2 || !!d.wet || s.pools.length > 0;
    scene.userData.fog = { k: d.act === 2 ? 0.75 : 1, warm: d.act === 2 };
    CFG.hx = d.hx;
    CFG.hz = d.hz;
    CFG.cut = d.cut || 0;
    ctx.bounds = CFG.bounds = Math.max(d.hx, d.hz);
    room.setStage({
      sites: s.sites,
      colliders: s.col,
      statics,
      mask: s.mask,
      grade: s.T.grade,
      hemi: s.T.hemi,
      hemiI: s.T.hemiI,
      moon: s.T.moon,
      moonI: s.T.moonI,
      light: s.light,
    });
    // con la lista viva de la sala: al romperse algo deja de cerrar el paso
    ambience.enter(d, s.light.lamps, room.colliders, s.fragile);
    return s;
  }

  function leave() {
    if (!cur) {
      return;
    }

    scene.remove(cur.group);
    cur.group.traverse((o) => {
      if ((o.isMesh || o.isPoints) && o.geometry !== ringG && !o.userData.keep) {
        o.geometry.dispose();
      }
    });
    cur.mask.dispose();
    cur = null;
  }

  return {
    warm(draw) {
      const m = live.muestra();
      const leaf = new THREE.PlaneGeometry(0.1, 0.1);
      leaf.setAttribute('aVi', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1));
      leaf.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
      m.push(new THREE.Mesh(leaf, mats.hoja));
      scene.add(...m);
      ambience.show(true);
      draw();
      ambience.show(false);

      for (const o of m) {
        scene.remove(o);
        o.geometry.dispose();
      }
    },
    show,
    leave,
    get cur() {
      return cur;
    },
    /** golpe fuerte en un punto: los restos saltan y los cuervos levantan vuelo */
    blast: (x, z, r = 2.4, f = 4) => ambience.blast(x, z, r, f),
    strike: (p, r, dir, f) => ambience.breakables.strike(p.x, p.z, r, f, dir),
    ambience,
    toArena() {
      leave();
      room.useLand('norte');
      ambience.enter(null);
      CFG.hx = CFG.hz = CFG.bounds = ctx.bounds = 19.3;
      CFG.cut = 0;
      room.wetArena();
      room.setStage(null);
    },
    openGate(s, v = true) {
      const g = cur?.gates[s];

      if (g) {
        g.open = v;
        g.ring.visible = v;
      }
    },
    update(t, dt) {
      if (!cur) {
        return;
      }

      live.px(renderer.domElement.height);
      ambience.update(room.S.uT.value, dt, room.S.uHero.value);

      for (const s in cur.gates) {
        const g = cur.gates[s];
        g.k = clamp(g.k + (g.open ? dt / 1.1 : -dt / 0.5), 0, 1);
        const k = g.k * g.k * (3 - 2 * g.k);
        g.m.position.y = g.y + k * 3.35 + (g.open && g.k < 1 ? Math.sin(t * 60) * 0.012 : 0);
        g.ring.material.opacity = 0.35 + 0.3 * Math.sin(t * 3.2);
        g.ring.scale.setScalar(1.05 + 0.08 * Math.sin(t * 3.2));
      }
    },
  };
}
