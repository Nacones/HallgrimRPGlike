// Piedra tallada de la mazmorra de arena (hecha en Blender). Los datos llegan aparte, junto con sus moradores.
import * as THREE from 'three';

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const made = {};

export function setPieces(data) {
  for (const name in data) {
    const p = data[name];
    const q = new Uint16Array(bytes(p.pos));
    const pos = new Float32Array(q.length);

    for (let i = 0; i < q.length; i++) {
      const a = i % 3;
      pos[i] = p.lo[a] + (q[i] / 65535) * (p.hi[a] - p.lo[a]);
    }

    const n = Float32Array.from(new Int8Array(bytes(p.nor)), (v) => v / 127);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(p.idx)), 1));
    made[name] = g;
  }
}

/** copia de una pieza lista para la bolsa de la sala; un cubo si aún no llegó */
export const piece = (name) => made[name]?.clone() ?? new THREE.BoxGeometry(0.6, 1.2, 0.6);
