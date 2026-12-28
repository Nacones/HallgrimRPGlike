import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(globalThis, { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720 });
const { FRIENDS, landOf, waiting } = await import('../../src/combat/friend-rules.js');

test('los seis campeones saben acudir y dicen qué hacen', () => {
  assert.equal(Object.keys(FRIENDS).length, 6);

  for (const q of Object.values(FRIENDS)) {
    assert.ok(q.name && q.deed && q.stay > 0);
    assert.match(q.el, /^(luz|sombra)$/);
  }
});

test('solo espera la última persona con quien se habló, una vez por tierra', () => {
  assert.equal(waiting({ espera: null }, 1), null);
  assert.equal(waiting({ espera: 'mago' }, 1), 'mago');
  assert.equal(waiting({ espera: 'mago', llamadas: { 1: 1 } }, 1), null);
  assert.equal(waiting({ espera: 'mago', llamadas: { 1: 1 } }, 2), 'mago');
});

test('quien perdió su recuerdo de ti no acude', () => {
  assert.equal(waiting({ espera: 'mago', bebi: ['mago'] }, 1), null);
});

test('la tierra sale de la sala', () => {
  assert.equal(landOf({ act: 2 }), 2);
  assert.equal(landOf({}), 1);
});
