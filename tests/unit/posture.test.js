import test from 'node:test';
import assert from 'node:assert/strict';
import { POSTURE, hitPosture, stepPosture } from '../../src/combat/posture.js';

const hero = () => ({ posture: POSTURE, postureT: 0, act: null });

test('un golpe fuerte no tumba; el segundo sí', () => {
  const p = hero();
  assert.equal(hitPosture(p, false), false);
  assert.equal(hitPosture(p, false), true);
});

test('lo que cae del cielo quita menos de la mitad', () => {
  const p = hero();
  let n = 1;

  while (!hitPosture(p, true)) {
    n++;
  }

  assert.ok(n >= 4);
});

test('se recupera sola tras un respiro y al levantarse vuelve entera', () => {
  const p = hero();
  hitPosture(p, false);
  stepPosture(p, 1);
  assert.ok(p.posture < 50);

  for (let i = 0; i < 60; i++) {
    stepPosture(p, 0.1);
  }

  assert.equal(p.posture, POSTURE);
  hitPosture(p, false);
  p.act = { name: 'knock' };
  stepPosture(p, 0.01);
  assert.equal(p.posture, POSTURE);
});
