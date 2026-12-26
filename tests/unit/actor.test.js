import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createActor } from '../../src/enemies/gods/actor.js';

const run = (a, t, dt = 1 / 60) => {
  for (let i = 0; i < Math.round(t / dt); i++) {
    a.update(dt);
  }
};

test('un golpe llega a su postura en el momento marcado y luego vuelve al reposo', () => {
  const a = createActor({ x: 0 }, { x: [4, 0.6] });
  a.play([
    [0.4, { x: -1 }],
    [0.5, { x: 1 }, 'in'],
    [0.7, { x: 1 }],
    [1, {}],
  ]);
  run(a, 0.4);
  assert.ok(a.v.x < -0.7, `carga: ${a.v.x}`);
  run(a, 0.16);
  assert.ok(a.v.x > 0.5, `golpe: ${a.v.x}`);
  run(a, 2);
  assert.ok(Math.abs(a.v.x) < 0.02);
  assert.equal(a.busy, false);
});

test('con `hold` conserva la última postura y un empujón se apaga solo', () => {
  const a = createActor({ x: 0, y: 0 });
  a.play([[0.2, { x: 1 }]], { hold: true });
  run(a, 2);
  assert.ok(Math.abs(a.v.x - 1) < 0.02);
  a.kick('y', 5);
  run(a, 0.05);
  assert.ok(a.v.y > 0.1);
  run(a, 3);
  assert.ok(Math.abs(a.v.y) < 0.01);
});

test('no se dispara con fotogramas largos', () => {
  const a = createActor({ x: 0 }, { x: [6, 0.4] });
  a.rest({ x: 1 });

  for (let i = 0; i < 60; i++) {
    a.update(0.1, 4);
    assert.ok(Math.abs(a.v.x) < 3);
  }

  assert.ok(Math.abs(a.v.x - 1) < 0.05);
});
