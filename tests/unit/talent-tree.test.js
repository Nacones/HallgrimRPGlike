import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gastado, nudos, pide } from '../../src/combat/talent-tree.js';

test('los puntos gastados de una rama suman solo sus nodos', () => {
  const points = { fuego1: 1, fuegop: 3, hielo1: 1 };

  assert.equal(gastado(points, 'fuego'), 4);
  assert.equal(gastado(points, 'hielo'), 1);
  assert.equal(gastado({}, 'luz'), 0);
});

test('cada nodo declara cuántos puntos previos pide', () => {
  for (const node of nudos) {
    assert.equal(typeof pide[node], 'number', node);
  }
});
