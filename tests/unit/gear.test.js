import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as gear from '../../src/run/gear.js';

const { SETS, GEAR_ORDER, describe, gearBonus, nextGear, pieceEffect } = gear;

test('cada campeón tiene tres conjuntos distintos con nombre en cada hueco', () => {
  assert.equal(Object.keys(SETS).length, 6);
  const names = new Set();

  for (const [hero, sets] of Object.entries(SETS)) {
    assert.equal(sets.length, 3, hero);
    assert.equal(new Set(sets.map((s) => s.style)).size, 3, hero);

    for (const s of sets) {
      assert.deepEqual(Object.keys(s.pieces).sort(), [...GEAR_ORDER].sort(), s.name);

      for (const name of Object.values(s.pieces)) {
        assert.ok(name.length > 3 && !names.has(name), name);
        names.add(name);
      }
    }
  }
});

test('sin ropa no hay ventaja; con las seis piezas despierta el don del conjunto', () => {
  assert.ok(Object.values(gearBonus('mago', 0, [])).every((x) => x === 0));

  for (const [hero, sets] of Object.entries(SETS)) {
    sets.forEach((s, n) => {
      const five = gearBonus(hero, n, GEAR_ORDER.slice(0, 5));
      const all = gearBonus(hero, n, GEAR_ORDER);
      const last = pieceEffect(hero, n, GEAR_ORDER[5]);

      for (const k in all) {
        const want = five[k] + (last[k] ?? 0) + (s.full[k] ?? 0);
        assert.ok(Math.abs(all[k] - want) < 1e-9, `${s.name} ${k}`);
      }

      assert.ok(all.armor < 0.4 && all.pow < 0.45 && all.cd < 0.35, s.name);
      assert.ok(describe(s.full).length > 5);
    });
  }
});

test('las piezas llegan en orden y luego se acaban', () => {
  assert.equal(nextGear([]), GEAR_ORDER[0]);
  assert.equal(nextGear(GEAR_ORDER), null);
});
