// El suelo de cada tierra: mosaico pintado y arena arrastrada en la del sol, alfombras raídas en el norte, hojarasca en Annwn.
// Son calcos que se hornean con el suelo: al jugar no cuestan nada.
import * as THREE from 'three';
import { canvas } from '../room-textures.js';

const TAU = Math.PI * 2;

function noiseCanvas(n, cells, seed) {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const q = c.getContext('2d');

  for (const [k, a] of [
    [cells, 1],
    [cells * 3, 0.55],
    [cells * 9, 0.4],
  ]) {
    const t = document.createElement('canvas');
    t.width = t.height = k;
    const g = t.getContext('2d');
    const d = g.createImageData(k, k);

    for (let i = 0; i < k * k; i++) {
      d.data[i * 4 + 3] = r() * 255;
    }

    g.putImageData(d, 0, 0);
    q.globalAlpha = a * 0.5;
    q.imageSmoothingQuality = 'high';
    q.drawImage(t, 0, 0, n, n);
  }

  return c;
}

/** se come el dibujo a mordiscos: `k` más alto, más gastado */
function wear(c, w, h, seed, k) {
  const m = noiseCanvas(256, 7, seed);
  const q = m.getContext('2d');
  const d = q.getImageData(0, 0, 256, 256);

  for (let i = 3; i < d.data.length; i += 4) {
    d.data[i] = Math.max(0, Math.min(255, (d.data[i] - 255 * (1 - k)) * 5));
  }

  q.putImageData(d, 0, 0);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'destination-out';
  c.drawImage(m, 0, 0, w, h);
  c.restore();
}

const ring = (c, r, w, s) => {
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.lineWidth = w;
  c.strokeStyle = s;
  c.stroke();
};

const LAPIS = '#1f4f7a';
const TEAL = '#2c7f78';
const OCHRE = '#c98f35';
const RED = '#8e2f1c';
const CREAM = '#d9c08c';

const mosaic = () =>
  canvas(1024, 1024, (c, W) => {
    c.translate(W / 2, W / 2);
    ring(c, 470, 56, LAPIS);
    ring(c, 503, 9, OCHRE);
    ring(c, 437, 9, OCHRE);

    // pétalos de loto
    for (let i = 0; i < 28; i++) {
      c.save();
      c.rotate((i / 28) * TAU);
      c.fillStyle = [TEAL, CREAM, RED, CREAM][i % 4];
      c.beginPath();
      c.moveTo(-34, -318);
      c.quadraticCurveTo(-46, -392, 0, -428);
      c.quadraticCurveTo(46, -392, 34, -318);
      c.fill();
      c.fillStyle = OCHRE;
      c.beginPath();
      c.arc(0, -470, 11, 0, TAU);
      c.fill();
      c.restore();
    }

    ring(c, 306, 22, RED);
    ring(c, 286, 7, OCHRE);

    // el sol y sus manos
    for (let i = 0; i < 24; i++) {
      c.save();
      c.rotate((i / 24) * TAU);
      c.fillStyle = i % 2 ? OCHRE : CREAM;
      c.beginPath();
      c.moveTo(-13, -128);
      c.lineTo(0, i % 2 ? -268 : -214);
      c.lineTo(13, -128);
      c.fill();
      c.restore();
    }

    c.fillStyle = RED;
    c.beginPath();
    c.arc(0, 0, 112, 0, TAU);
    c.fill();
    ring(c, 112, 12, OCHRE);

    // el ojo
    c.strokeStyle = CREAM;
    c.lineCap = 'round';
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(-78, 4);
    c.quadraticCurveTo(-6, -58, 74, 2);
    c.quadraticCurveTo(-4, 40, -78, 4);
    c.moveTo(-70, -34);
    c.quadraticCurveTo(0, -88, 78, -30);
    c.moveTo(-4, 28);
    c.lineTo(-10, 72);
    c.moveTo(16, 26);
    c.quadraticCurveTo(38, 72, 70, 58);
    c.stroke();
    c.fillStyle = '#17120f';
    c.beginPath();
    c.arc(0, -8, 21, 0, TAU);
    c.fill();
    wear(c, W, W, 91, 0.42);
  });

const rug = () =>
  canvas(640, 1152, (c, W, H) => {
    c.fillStyle = '#4c1512';
    c.fillRect(20, 40, W - 40, H - 80);
    c.fillStyle = '#1a1c2b';
    c.fillRect(52, 74, W - 104, H - 148);
    c.fillStyle = '#5c1a15';
    c.fillRect(104, 126, W - 208, H - 252);
    c.strokeStyle = '#a8813f';
    c.lineWidth = 6;

    for (const m of [36, 60, 98]) {
      c.strokeRect(m, m + 22, W - 2 * m, H - 2 * (m + 22));
    }

    // lacería de la orla
    c.lineWidth = 9;

    for (const o of [0, Math.PI]) {
      for (const x of [79, W - 79]) {
        c.beginPath();

        for (let y = 120; y < H - 120; y += 5) {
          c.lineTo(x + Math.sin(y * 0.05 + o) * 12, y);
        }

        c.stroke();
      }
    }

    // tres nudos y dos cuervos
    for (const y of [300, H / 2, H - 300]) {
      c.save();
      c.translate(W / 2, y);
      c.lineWidth = 11;

      for (let i = 0; i < 3; i++) {
        c.rotate(TAU / 3);
        c.beginPath();
        c.ellipse(0, -46, 34, 74, 0, 0, TAU);
        c.stroke();
      }

      c.restore();
    }

    for (const s of [-1, 1]) {
      c.save();
      c.translate(W / 2, H / 2 + s * 150);
      c.scale(s, 1);
      c.fillStyle = '#c9b98f';
      c.beginPath();
      c.moveTo(-96, 6);
      c.quadraticCurveTo(-30, -34, 20, -20);
      c.lineTo(66, -34);
      c.lineTo(46, -8);
      c.quadraticCurveTo(10, 26, -44, 18);
      c.lineTo(-104, 30);
      c.fill();
      c.restore();
    }

    // trama
    c.globalAlpha = 0.2;
    c.fillStyle = '#000';

    for (let y = 0; y < H; y += 4) {
      c.fillRect(0, y, W, 1.6);
    }

    c.globalAlpha = 1;
    // flecos
    c.strokeStyle = '#8d7748';
    c.lineWidth = 3;

    for (let x = 24; x < W - 20; x += 9) {
      for (const [a, b] of [
        [42, 12],
        [H - 42, H - 12],
      ]) {
        c.beginPath();
        c.moveTo(x, a);
        c.lineTo(x + Math.sin(x) * 6, b + Math.cos(x * 3) * 7);
        c.stroke();
      }
    }

    wear(c, W, H, 57, 0.33);
  });

const drift = () =>
  canvas(512, 512, (c, W) => {
    const g = c.createRadialGradient(W / 2, W / 2, 30, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(232,190,122,1)');
    g.addColorStop(0.55, 'rgba(222,178,110,.92)');
    g.addColorStop(1, 'rgba(214,170,104,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, W);
    c.lineWidth = 4;

    for (let k = -4; k < 34; k++) {
      c.strokeStyle = k % 2 ? 'rgba(120,82,42,.22)' : 'rgba(240,205,146,.22)';
      c.beginPath();

      for (let x = 0; x <= W; x += 8) {
        c.lineTo(x, k * 16 + Math.sin(x * 0.022 + k * 0.5) * 15 + Math.sin(x * 0.06 + k) * 3);
      }

      c.stroke();
    }

    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = g;
    c.fillRect(0, 0, W, W);
    c.globalCompositeOperation = 'source-over';
    wear(c, W, W, 23, 0.55);
  });

const litter = () =>
  canvas(512, 512, (c, W) => {
    let s = 77;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;

    for (let i = 0; i < 300; i++) {
      const a = r() * TAU;
      const q = Math.sqrt(r()) * W * 0.47;
      const l = 8 + r() * 13;
      c.save();
      c.translate(W / 2 + Math.cos(a) * q, W / 2 + Math.sin(a) * q);
      c.rotate(r() * TAU);
      c.globalAlpha = Math.min(1, (1.15 - q / (W * 0.47)) * 1.6);
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.beginPath();
      c.ellipse(2, 3, l, l * 0.42, 0, 0, TAU);
      c.fill();
      c.fillStyle = ['#5d4a1e', '#6b3f1a', '#46501c', '#7d6426', '#38401a'][(r() * 5) | 0];
      c.beginPath();
      c.moveTo(-l, 0);
      c.quadraticCurveTo(0, -l * 0.62, l, 0);
      c.quadraticCurveTo(0, l * 0.62, -l, 0);
      c.fill();
      c.strokeStyle = 'rgba(20,14,6,.5)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-l, 0);
      c.lineTo(l, 0);
      c.stroke();
      c.restore();
    }
  });

const made = {};
const get = (id, f) => (made[id] ??= f());

const flat = (x, z, w, h, a = 0) =>
  new THREE.PlaneGeometry(w, h)
    .rotateX(-Math.PI / 2)
    .rotateY(a)
    .translate(x, 0.02, z);

/** el dibujo que va sobre cada medallón de la tierra del sol */
export const paintMedallion = (kit, x, z, r) =>
  kit.decal(get('mosaic', mosaic), flat(x, z, r * 2, r * 2), 0.62);

const RUGS = new Set(['umbral', 'cripta', 'mercado', 'galeria', 'capilla', 'juramentos', 'lecho']);

export function paintFloor(kit) {
  const { d, R } = kit;

  if (d.vacio || d.desnuda) {
    return;
  }

  if (d.act === 2) {
    // la arena entra por los rincones y se arrastra hacia el centro
    for (let i = 0; i < 15; i++) {
      const e = R(0, 1);
      const x = e < 0.5 ? R(-1, 1) * kit.hx : Math.sign(R(-1, 1)) * kit.hx * R(0.75, 1);
      const z = e < 0.5 ? Math.sign(R(-1, 1)) * kit.hz * R(0.75, 1) : R(-1, 1) * kit.hz;
      kit.decal(get('drift', drift), flat(x, z, R(5, 9), R(3.4, 6), R(0, TAU)), R(0.6, 0.9));
    }

    for (let i = 0; i < 4; i++) {
      kit.decal(
        get('drift', drift),
        flat(R(-0.6, 0.6) * kit.hx, R(-0.6, 0.6) * kit.hz, R(4, 7), R(2.6, 4), R(0, TAU)),
        0.5,
      );
    }
  } else if (d.act === 3) {
    for (let i = 0; i < 20; i++) {
      const s = R(2, 4.4);
      kit.decal(
        get('litter', litter),
        flat(R(-1, 1) * kit.hx, R(-1, 1) * kit.hz, s, s, R(0, TAU)),
        R(0.65, 0.95),
      );
    }
  } else if (RUGS.has(d.theme) && !d.open) {
    if (d.exits.includes('n')) {
      kit.decal(get('rug', rug), flat(0, -kit.hz + 2.7, 2.5, 4.5, 0.03), 0.92);
    }

    if (d.exits.includes('w')) {
      kit.decal(get('rug', rug), flat(-kit.hx + 2.7, 0, 2.5, 4.5, Math.PI / 2 - 0.04), 0.92);
    }
  }
}
