import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemories, fallSpot, fallsHere } from '../../src/run/memories.js';
import { ROOMS } from '../../src/world/dungeon-rooms.js';

const store = () => {
  const m = {};
  return { getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = v) };
};
const rec = { cls: 'mago', id: 'fragua', act: 1, at: 5, conj: 1, ropa: ['pies'], owned: ['fuego'] };

test('al perder, la mitad de los recuerdos se queda en la caída y vuelve al vencerla', () => {
  const box = store();
  const M = createMemories(box);
  M.earn(20);
  assert.equal(M.drop(rec, 20), 10);
  assert.equal(M.n, 10);
  // sigue ahí al volver a abrir el juego
  const N = createMemories(box);
  assert.equal(N.fall.cls, 'mago');
  assert.equal(N.recover(), 10);
  assert.equal(N.n, 20);
  assert.equal(N.fall, null);
});

test('nunca se pierde más de lo que hay, y sin recuerdos no queda nadie', () => {
  const M = createMemories(store());
  assert.equal(M.drop(rec, 0), 0);
  assert.equal(M.fall, null);
  M.earn(3);
  assert.equal(M.drop(rec, 40), 3);
  assert.equal(M.n, 0);
});

test('caigas donde caigas, hay una sala de pelea en el camino donde te espera', () => {
  for (const id of Object.keys(ROOMS)) {
    const f = { ...rec, id, ...fallSpot(ROOMS, id) };
    const L = Object.values(ROOMS).filter((d) => fallsHere(f, d));
    assert.ok(L.length, id);
  }

  // cayó en la fragua: también sale por la galería, y nunca antes
  const f = { ...rec, ...fallSpot(ROOMS, 'fragua') };
  assert.ok(fallsHere(f, ROOMS.fragua) && fallsHere(f, ROOMS.galeria));
  assert.ok(!fallsHere(f, ROOMS.reloj) && !fallsHere(f, ROOMS.mercado));
  assert.ok(!fallsHere(null, ROOMS.fragua));
});
