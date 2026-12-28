import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseFall } from '../../src/enemies/gods/skyfall.js';

const B = 13;
const fit = (p) => ({
  x: Math.max(-B, Math.min(B, p.x)),
  z: Math.max(-B, Math.min(B, p.z)),
});
const share = (at, zones, r = 1.8, n = 20000) => {
  let hit = 0;

  for (let i = 0; i < n; i++) {
    const p = chooseFall({ at, r, zones, fit });
    hit += p && zones.some((z) => Math.hypot(p.x - z.x, p.z - z.z) < z.r + r) ? 1 : 0;
  }

  return hit / n;
};

test('quien está en el refugio casi nunca recibe una caída encima', () => {
  for (const [x, z] of [
    [0, 0],
    [-7, 7],
    [12, -12],
  ]) {
    const s = share({ x, z }, [{ x, z, r: 2.5 }]);
    assert.ok(s > 0.02 && s < 0.12, `${x},${z}: ${s}`);
  }
});

test('camino del refugio tampoco se llena de avisos', () => {
  assert.ok(share({ x: 3, z: 0 }, [{ x: 0, z: 0, r: 2.5 }]) < 0.08);
});

test('fuera de los refugios las caídas siguen buscando al campeón', () => {
  let near = 0;

  for (let i = 0; i < 5000; i++) {
    const p = chooseFall({ at: { x: 0, z: 0 }, r: 1.8, fit });
    near += Math.hypot(p.x, p.z) < 1 ? 1 : 0;
  }

  assert.ok(near / 5000 > 0.3 && near / 5000 < 0.5);
});
