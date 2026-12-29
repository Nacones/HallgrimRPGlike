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

test('su elemento hace el daño entero; los demás golpes, un 20 % menos', () => {
  assert.equal(throughShield('fuego', { el: 'fuego' }).dmg, 1);
  assert.equal(throughShield('fuego', { el: 'hielo' }).dmg, 0.8);
  assert.equal(throughShield('fuego', { basic: true }).dmg, 0.8);
});

test('los básicos rompen el escudo sin ayuda, y la habilidad justa es mucho más rápida', () => {
  const n = shieldOf(3);
  const hits = (o) => Math.ceil(n / throughShield('luz', o).chip);
  assert.ok(hits({ el: 'luz' }) <= 3);
  assert.ok(hits({ basic: true }) <= 16);
  assert.ok(hits({ basic: true }) >= hits({ el: 'luz' }) * 4);
  assert.ok(hits({ el: 'luz' }) < hits({ el: 'hielo' }));
});
