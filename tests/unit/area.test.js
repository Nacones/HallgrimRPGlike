import assert from 'node:assert/strict';
import test from 'node:test';
import { atEdge, keepInside } from '../../src/core/area.js';
import { CFG } from '../../src/core/config.js';
import { ROOMS } from '../../src/world/dungeon-rooms.js';

test('nadie puede quedar fuera del mapa, en ninguna sala', () => {
  const { hx, hz, cut } = CFG;

  for (const [id, d] of Object.entries(ROOMS)) {
    Object.assign(CFG, { hx: d.hx, hz: d.hz, cut: d.corte || 0 });

    for (let i = 0; i < 200; i++) {
      const p = keepInside({ x: Math.sin(i * 1.7) * 60, z: Math.cos(i * 2.3) * 60 }, 0.4);
      assert.ok(!atEdge(p.x, p.z, 0.39), `${id}: ${p.x}, ${p.z}`);
    }
  }

  Object.assign(CFG, { hx, hz, cut });
});
