// Piezas esculpidas del decorado (tools/blender/decorado.py). Un archivo por tierra; cada pieza llega partida por material.
import * as THREE from 'three';

const BASE = `${import.meta.env?.BASE_URL ?? './'}decorado/`;
const VERSION = '2';
const made = {};
const loads = {};

async function unzip(r) {
  const buffer = await r.arrayBuffer();
  const m = new Uint8Array(buffer, 0, 2);

  if (m[0] !== 0x1f || m[1] !== 0x8b) {
    return buffer;
  }

  const s = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(s).arrayBuffer();
}

function part(buffer, at, m, lo, hi) {
  const pad = (n) => (n + 3) & ~3;
  const q = new Uint16Array(buffer, at, m.n * 3);
  at += pad(m.n * 6);
  const nor = new Int8Array(buffer, at, m.n * 3);
  at += pad(m.n * 3);
  const c = new Uint8Array(buffer, at, m.n * 3);
  at += pad(m.n * 3);
  const w = new Uint8Array(buffer, at, m.n);
  at += pad(m.n);
  const idx = new Uint16Array(buffer, at, m.i);
  const pos = new Float32Array(m.n * 3);
  const col = new Float32Array(m.n * 3);

  for (let i = 0; i < m.n * 3; i++) {
    const a = i % 3;
    pos[i] = lo[a] + (q[i] / 65535) * (hi[a] - lo[a]);
    col[i] = (c[i] / 255) ** 2 * m.k;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      Float32Array.from(nor, (v) => v / 127),
      3,
    ),
  );
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));

  if (m.m === 'hoja') {
    g.setAttribute(
      'aVi',
      new THREE.BufferAttribute(
        Float32Array.from(w, (v) => v / 255),
        1,
      ),
    );
  }

  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return { key: m.m, geometry: g };
}

/** Trae el decorado de una tierra: 'norte', 'arena' o 'annwn'. Si falla, las salas salen sin él y se reintenta luego. */
export function loadDecor(land) {
  loads[land] ??= fetch(`${BASE}${land}.bin?v=${VERSION}`)
    .then((r) => {
      if (!r.ok) {
        throw new Error(`decorado ${land}: ${r.status}`);
      }

      return unzip(r);
    })
    .then((buffer) => {
      const n = new DataView(buffer).getUint32(0, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));

      for (const id in head) {
        const h = head[id];
        made[id] ??= {
          lo: h.lo,
          hi: h.hi,
          flames: h.f,
          parts: h.p.map((m) => part(buffer, 4 + n + m.o, m, h.lo, h.hi)),
        };
      }
    })
    .catch((e) => {
      delete loads[land];
      console.warn(e.message);
    });
  return loads[land];
}

export const decorPiece = (id) => made[id];
