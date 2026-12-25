import test from 'node:test';
import assert from 'node:assert/strict';
import { ECO, only, strongBlow, tuneWave } from '../../src/enemies/shared/ground.js';

const wave = (o = {}) => ({
  r0: 1,
  r1: 12,
  speed: 8,
  dmg: 50,
  heavy: true,
  gaps: [[0, 0.4]],
  ...o,
});

test('de varias ondas seguidas solo la primera castiga', () => {
  const e = {};
  const a = tuneWave(e, wave(), 10);
  const b = tuneWave(e, wave(), 10.6);
  assert.equal(a.dmg, 50);
  assert.equal(a.heavy, true);
  assert.equal(b.dmg, 50 * ECO);
  assert.equal(b.heavy, false);
  assert.equal(b.soft, true);
});

test('la onda que sigue a un golpe fuerte es un eco', () => {
  const e = {};
  strongBlow(e, 20);
  assert.equal(tuneWave(e, wave(), 20.5).heavy, false);
  assert.equal(tuneWave(e, wave(), 30).heavy, true);
});

test('una serie puede reservar el castigo para el final', () => {
  const e = {};
  const L = [false, false, true].map((fuerte) => tuneWave(e, wave({ fuerte }), 5));
  assert.deepEqual(
    L.map((o) => o.heavy),
    [false, false, true],
  );
  assert.deepEqual(only(false, 100), { dmg: 100 * ECO, heavy: false });
});
