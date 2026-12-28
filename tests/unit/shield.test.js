import test from 'node:test';
import assert from 'node:assert/strict';
import { shieldElement, shieldOf, throughShield } from '../../src/combat/shield-rules.js';

test('el escudo siempre es de un elemento que el campeón tiene', () => {
  for (const roll of [0, 0.4, 0.99]) {
    assert.equal(shieldElement('guerrero', { rayo: true }, 'fuego', roll), 'rayo');
    assert.ok(
      ['rayo', 'tierra'].includes(
        shieldElement('guerrero', { rayo: true, tierra: true, luz: true }, 'fuego', roll),
      ),
    );
  }

  assert.equal(shieldElement('mago', { fuego: true, hielo: true }, 'hielo', 0), 'hielo');
});

test('solo su elemento hace daño con el escudo puesto', () => {
  assert.equal(throughShield('fuego', { el: 'hielo' }).dmg, 0);
  assert.equal(throughShield('fuego', { el: 'hielo' }).chip, 0);
  assert.ok(throughShield('fuego', { el: 'fuego' }).dmg > 0);
  assert.equal(throughShield('fuego', { rx: true }).dmg, 0);
});

test('los básicos lo desgastan, pero la habilidad justa es mucho más rápida', () => {
  const n = shieldOf(3);
  const skill = Math.ceil(n / throughShield('luz', { el: 'luz' }).chip);
  const basic = Math.ceil(n / throughShield('luz', { basic: true }).chip);
  assert.ok(skill <= 3);
  assert.ok(basic > skill * 4 && basic < 40);
});
