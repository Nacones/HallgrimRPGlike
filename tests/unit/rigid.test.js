import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { body, kick, move } from '../../src/world/decor/rigid.js';
import { KINDS, STOCK } from '../../src/world/decor/breakables.js';

const area = { hx: 9, hz: 9 };

test('tabla, caja, casco y hueso caen y se duermen pronto sin hundirse', () => {
  const sizes = [
    [0.1, 0.5, 0.02],
    [0.12, 0.37, 0.02],
    [0.15, 0.15, 0.1],
    [0.03, 0.03, 0.17],
  ];

  for (let k = 0; k < 80; k++) {
    const b = body(new THREE.Vector3(...sizes[k % 4]));
    b.p.set(0, 1, 0);
    b.q.setFromEuler(new THREE.Euler(k, k * 2, k * 3));
    kick(b, Math.sin(k) * 4, 2, Math.cos(k) * 4, 1.6);
    let t = 0;

    while (b.awake && t < 600) {
      move(b, 1 / 60, area, []);
      t++;
    }

    assert.ok(t < 240, `tarda ${t / 60} s`);
    assert.ok(b.p.y > 0 && b.p.y < 0.56, `altura ${b.p.y}`);
  }
});

test('ningún trozo sale de la sala ni atraviesa una columna', () => {
  const cols = [{ x: 3, z: 0, r: 0.8, h: 5 }];

  for (let k = 0; k < 40; k++) {
    const b = body(new THREE.Vector3(0.1, 0.1, 0.05));
    b.p.set(0, 0.5, 0);
    kick(b, 30 * Math.cos(k), 3, 30 * Math.sin(k));

    for (let t = 0; t < 200; t++) {
      move(b, 1 / 60, area, cols);
      assert.ok(Math.abs(b.p.x) <= 9 && Math.abs(b.p.z) <= 9);
    }

    assert.ok(Math.hypot(b.p.x - 3, b.p.z) >= 0.8 || b.p.y >= 5);
  }
});

test('cada cosa que se rompe trae sus trozos y ninguno pesa de más', () => {
  const raw = gunzipSync(
    readFileSync(new URL('../../public/decorado/rompibles.bin', import.meta.url)),
  );
  const head = JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0)).toString());

  for (const id in KINDS) {
    const bits = Object.keys(head).filter((k) => k.startsWith(`${id}@`));
    const tris = bits.reduce((n, k) => n + head[k].p.reduce((a, p) => a + p.i / 3, 0), 0);
    assert.ok(bits.length >= 8 && bits.length <= 20, `${id}: ${bits.length} trozos`);
    assert.ok(tris < 2600, `${id}: ${tris} triángulos`);
  }

  for (const land in STOCK) {
    STOCK[land].forEach((id) => assert.ok(KINDS[id], id));
  }
});
