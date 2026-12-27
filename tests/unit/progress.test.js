import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SPANS,
  STAGES,
  advanceByClear,
  advanceByKill,
  giftsAt,
  stageOf,
  vigorOf,
} from '../../src/run/progress.js';
import { ROOMS } from '../../src/world/dungeon-rooms.js';

const tierOf = (type) => ({ brute: 4, berserker: 3, huskarl: 2 })[type] || 1;

/** mata a todos los enemigos de una sala tantas veces como se pida */
function fight(progress, id, times = 1) {
  for (let k = 0; k < times; k++) {
    for (const [type, count] of (ROOMS[id].waves || []).flat()) {
      for (let i = 0; i < count; i++) {
        progress = advanceByKill(progress, id, { tier: tierOf(type) }, tierOf);
      }
    }
  }

  return progress;
}

test('cada tierra empieza donde acabó la anterior y termina en su nivel justo', () => {
  assert.deepEqual(SPANS.umbral, [1, 1]);
  assert.equal(SPANS.herida[1], STAGES[0].to);
  assert.equal(SPANS.orilla[0], STAGES[1].from);
  assert.equal(SPANS.juicio[1], STAGES[1].to);
});

test('el nivel nunca baja ni salta más de dos por sala siguiendo el mapa', () => {
  for (const [id, d] of Object.entries(ROOMS)) {
    assert.ok(SPANS[id][1] >= SPANS[id][0], id);
    assert.ok(SPANS[id][1] - SPANS[id][0] < 1.2, id);

    for (const next of Object.values(d.next || {})) {
      assert.ok(Math.abs(SPANS[next][0] - SPANS[id][1]) < 1e-9, `${id} a ${next}`);
    }
  }
});

test('repetir una sala no da más nivel que cruzarla una vez', () => {
  for (const id of ['cripta', 'reloj', 'capilla', 'vacio', 'hipostila', 'patio']) {
    const from = SPANS[id][0];
    const once = advanceByClear(fight(from, id), id);
    const many = advanceByClear(fight(from, id, 12), id);
    assert.equal(once, SPANS[id][1], id);
    assert.equal(many, once, id);
    assert.ok(fight(from, id, 12) < SPANS[id][1], `${id} se cierra al dejarla en paz`);
  }
});

test('la primera tierra no pasa del nivel 8 aunque se repitan todas sus salas', () => {
  let progress = 1;

  for (const [id, d] of Object.entries(ROOMS)) {
    if ((d.act ?? 1) === 1) {
      progress = advanceByClear(fight(progress, id, 5), id);
    }
  }

  assert.equal(progress, 8);
});

test('las fases de una Anomalía reparten su tramo', () => {
  const [from, to] = SPANS.herida;
  const third = advanceByClear(from, 'herida', 1 / 3);
  assert.ok(third > from && third < to);
  assert.equal(advanceByKill(from, 'herida', { tier: 1, add: true }, tierOf), from);
});

test('cada nivel da más fuerza que el anterior y los señalados, dos dones', () => {
  for (let l = 2; l <= STAGES[STAGES.length - 1].to; l++) {
    assert.ok(vigorOf(l) > vigorOf(l - 1), `nivel ${l}`);
  }

  assert.deepEqual([2, 3, 4, 8, 9].map(giftsAt), [1, 1, 2, 2, 1]);
  assert.equal(stageOf('nido').act, 2);
});
