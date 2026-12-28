import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HERO_IDS, slotsOf } from '../../src/core/config.js';
import { DUOS, duoOf, duosWith } from '../../src/combat/duo-rules.js';

test('cada campeón tiene tres dúos con habilidades que de verdad lleva', () => {
  const names = new Set();

  for (const id of HERO_IDS) {
    assert.equal(DUOS[id].length, 3, id);

    for (const [a, b, name, text] of DUOS[id]) {
      assert.ok(a !== b && slotsOf(id).includes(a) && slotsOf(id).includes(b), name);
      assert.ok(!names.has(name) && text.length > 15, name);
      names.add(name);
    }
  }
});

test('el orden importa', () => {
  assert.equal(duoOf('guerrero', 'hielo', 'tierra')[2], 'Alud');
  assert.equal(duoOf('guerrero', 'tierra', 'hielo'), null);
  assert.equal(duosWith('mago', 'fuego')[0][2], 'Niebla de Vapor');
});
