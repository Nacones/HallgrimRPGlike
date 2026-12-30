import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSpine } from '../../src/enemies/gods/serpent-spine.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

test('el cuerpo de Apofis no se parte aunque la cabeza salte de sitio o dé media vuelta', () => {
  const n = 40;
  const spine = createSpine({ n, seg: 0.8, first: 0.6, xs: [0, 20, 33], half: [0.4, 0.7, 0.05] });
  const trail = Array.from({ length: 240 }, (_, i) => ({ x: 0, z: -i * 0.2, w: -i * 0.2 }));
  let kink = 0;
  let stretch = 0;

  for (let f = 0; f < 240; f++) {
    // cada segundo la cabeza cambia de golpe de sitio y de mirada
    const a = Math.floor(f / 60) * 2.4;
    const head = V(Math.sin(a) * 6, 1 + (f % 60) / 20, Math.cos(a) * 6);
    const face = V(Math.sin(a * 2), 0, Math.cos(a * 2));
    const P = spine.solve({
      head,
      face,
      up: V(0, 1, 0),
      lifted: head.y,
      bow: f % 2,
      trail,
      nose: 0,
      ring: f > 180 ? { r: 6, a: f / 30 } : null,
      sunk: 0,
      dt: 1 / 60,
      time: f / 60,
    });

    for (let i = 1; i < n; i++) {
      kink = Math.max(kink, spine.quats[i - 1].angleTo(spine.quats[i]));
      stretch = Math.max(stretch, Math.abs(P[i].distanceTo(P[i - 1]) - 0.8));
    }
  }

  assert.ok(kink < 1.3, `doblez de ${kink.toFixed(2)}`);
  assert.ok(stretch < 0.02, `se estira ${stretch.toFixed(3)}`);
});
