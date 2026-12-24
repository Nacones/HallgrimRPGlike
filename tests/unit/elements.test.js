import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ELS, REACTIONS, effect, reactionOf } from '../../src/combat/elements.js';

test('cada elemento vence exactamente a uno y pierde contra exactamente uno', () => {
  for (const attacker of ELS) {
    const strong = ELS.filter((defender) => effect(attacker, defender) > 1);

    assert.equal(strong.length, 1, attacker);
    assert.ok(effect(strong[0], attacker) <= 1.6);
  }
});

test('un elemento contra sí mismo hace menos daño y la falta de elemento es neutra', () => {
  for (const element of ELS) {
    assert.equal(effect(element, element), 0.6);
    assert.equal(effect(null, element), 1);
  }
});

test('cada pareja de elementos distintos tiene una reacción, en cualquier orden', () => {
  const pairs = ELS.flatMap((a, i) => ELS.slice(i + 1).map((b) => [a, b]));

  assert.equal(REACTIONS.length, pairs.length);

  for (const [a, b] of pairs) {
    assert.ok(reactionOf(a, b), `${a} + ${b}`);
    assert.equal(reactionOf(a, b), reactionOf(b, a));
  }

  assert.equal(reactionOf('fuego', 'fuego'), null);
});
