import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ERRANDS,
  LOAD_MAX,
  addLoad,
  errandDone,
  errandState,
  offerErrands,
  verdict,
} from '../../src/run/deals.js';
import { GEAR_ORDER, SETS, gearBonus, pieceEffect } from '../../src/run/gear.js';

test('un encargo se cumple, se rompe y paga siempre más de lo que cobra', () => {
  for (const [id, q] of Object.entries(ERRANDS)) {
    assert.ok(q.pay > q.fine && q.pay < 80, id);
    assert.equal(errandDone(id, q.need ?? 0), true);
  }

  assert.equal(errandDone('sobrio', 1), false);
  assert.equal(errandState('sobrio', 1), 'roto');
  assert.equal(errandState('filo', 3), '3 de 10');
  assert.equal(errandDone('filo', 9), false);
});

test('el Usurero ofrece dos, y no pide mezclar a quien solo tiene un elemento', () => {
  const roll = (id) => id.length;
  assert.equal(offerErrands(roll, 3).length, 2);
  assert.ok(!offerErrands((id) => (id === 'mezcla' ? 0 : 1), 1).includes('mezcla'));
});

test('el corazón pesa entre cero y su tope, y cada peso hace a Vharos más fuerte', () => {
  assert.equal(addLoad(0, -1), 0);
  assert.equal(addLoad(LOAD_MAX, 2), LOAD_MAX);
  assert.ok(verdict(0)[0] < 1 && verdict(0)[1] < 1);

  for (let n = 1; n <= LOAD_MAX; n++) {
    assert.ok(verdict(n)[0] > verdict(n - 1)[0]);
  }

  assert.ok(verdict(LOAD_MAX)[0] < 1.4 && verdict(LOAD_MAX)[1] < 1.3);
});

test('el yunque sube la pieza, cambia su elemento y no rompe la defensa', () => {
  assert.equal(pieceEffect('guerrero', 0, 'cintura').hp, 20);
  assert.equal(pieceEffect('guerrero', 0, 'cintura', 3).hp, 32);
  const closet = [['cintura'], [], []];
  const plain = gearBonus('guerrero', 0, closet);
  const dyed = gearBonus('guerrero', 0, closet, { '0cintura': { t: 1, el: 'hielo' } });
  assert.ok(plain.elems[SETS.guerrero[0].el] > 0 && !plain.elems.hielo);
  assert.ok(dyed.elems.hielo > plain.elems[SETS.guerrero[0].el]);

  for (const hero in SETS) {
    for (const n of [0, 1, 2]) {
      const all = [0, 1, 2].map((i) => (i === n ? GEAR_ORDER : []));
      const top = Object.fromEntries(GEAR_ORDER.map((k) => [n + k, { t: 3 }]));
      assert.ok(gearBonus(hero, n, all, top).armor <= 0.45);
    }
  }
});
