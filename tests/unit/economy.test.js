import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LEG,
  PURSE,
  PURSES,
  START_GOLD,
  goldByClear,
  goldByKill,
  piecePrice,
  relicPrice,
} from '../../src/run/economy.js';
import { powerFor, powerOf } from '../../src/run/power.js';
import { SKILLS } from '../../src/combat/skills.js';
import { ROOMS } from '../../src/world/dungeon-rooms.js';

/** primera sala de cada altura: de un desvío solo se cruza una */
const path = Object.entries(ROOMS)
  .map(([id, d]) => ({ id, at: ((d.act ?? 1) - 1) * 100 + d.at[1] }))
  .sort((a, b) => a.at - b.at)
  .filter((q, i, L) => !i || q.at !== L[i - 1].at);
const outfit = [0, 1, 2, 3, 4, 5].reduce((n, k) => n + piecePrice(k), 0);

test('cada tramo entre tiendas reparte justo su bolsa', () => {
  PURSES.forEach((purse, leg) => {
    const sum = path.filter((q) => LEG[q.id] === leg).reduce((n, q) => n + PURSE[q.id], 0);
    assert.ok(Math.abs(sum - purse) <= 6, `tramo ${leg}: ${sum} de ${purse}`);
  });
});

test('repetir una sala no da más oro que cruzarla una vez', () => {
  for (const { id } of path) {
    let paid = 0;

    for (let i = 0; i < 300; i++) {
      paid += goldByKill(id, paid, 0.2);
    }

    assert.ok(paid <= PURSE[id] * 0.7 + 1, id);
    paid += goldByClear(id, paid);
    assert.equal(paid, PURSE[id], id);
    assert.equal(goldByClear(id, paid), 0);
  }
});

test('en cada tienda alcanza para algo y nunca para todo', () => {
  const skills = Object.values(SKILLS.guerrero).reduce((n, s) => n + (s.cost || 0), 0) - 120;
  const upgrades = [0, 1, 2, 3, 4].reduce((n, k) => n + 90 + k * 55 + 80 + k * 50, 0) + 310;
  const relics = PURSES.slice(0, 5).reduce((n, _, k) => n + relicPrice(k), 0);
  const wish = outfit + skills + upgrades + relics;
  const total = START_GOLD + PURSES.reduce((a, b) => a + b, 0);
  const share = total / wish;

  assert.ok(START_GOLD >= piecePrice(0) + piecePrice(1) && START_GOLD < 200);
  assert.ok(share > 0.5 && share < 0.75, `alcanza para el ${Math.round(share * 100)} %`);
  // un traje entero cuesta casi todo lo que se gana hasta la segunda tienda
  assert.ok(outfit > START_GOLD + PURSES[0] && outfit < START_GOLD + PURSES[0] + PURSES[1]);
});

test('el poder sube con cada compra y lo que piden las salas nunca baja', () => {
  const base = powerOf({ lvl: 1 });
  assert.equal(base, 100);

  for (const extra of [
    { filo: 1 },
    { malla: 1 },
    { sk: 3 },
    { rel: 1 },
    { dones: 1 },
    { lvl: 2 },
  ]) {
    assert.ok(powerOf({ lvl: 1, ...extra }) > base, JSON.stringify(extra));
  }

  let last = 0;

  for (const { id } of path) {
    assert.ok(powerFor(id) >= last, `${id}: ${powerFor(id)} tras ${last}`);
    last = powerFor(id);
  }
});
