import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as gear from '../../src/run/gear.js';

const { PERK, SETS, GEAR_ORDER, describe, gearBonus, nextGear, pieceEffect } = gear;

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

test('sin ropa no hay ventaja; cada pieza suma a su elemento y las seis despiertan el traje', () => {
  const none = gearBonus('mago', 0, []);
  assert.ok(Object.values(none).every((x) => typeof x !== 'number' || x === 0));
  assert.equal(none.perk, null);

  for (const [hero, sets] of Object.entries(SETS)) {
    assert.equal(new Set(sets.map((s) => s.el)).size, 3, `${hero}: tres elementos`);

    sets.forEach((s, n) => {
      const five = gearBonus(hero, n, GEAR_ORDER.slice(0, 5));
      const all = gearBonus(hero, n, GEAR_ORDER);
      const last = pieceEffect(hero, n, GEAR_ORDER[5]);

      for (const k of ['hp', 'sta', 'pow', 'armor', 'crit', 'cd', 'kill', 'pulse', 'dash']) {
        const want = five[k] + (last[k] ?? 0) + (s.full[k] ?? 0);
        assert.ok(Math.abs(all[k] - want) < 1e-9, `${s.name} ${k}`);
      }

      assert.equal(five.perk, null);
      assert.equal(all.perk, s.el);
      assert.equal(PERK[s.el].length, 2);
      assert.ok(all.elem > five.elem && all.elem < 0.4);
      assert.ok(all.armor < 0.4 && all.pow < 0.45 && all.cd < 0.35, s.name);
      assert.ok(describe(s.full).length > 5);
    });
  }
});

test('las piezas llegan en orden y luego se acaban', () => {
  assert.equal(nextGear([]), GEAR_ORDER[0]);
  assert.equal(nextGear(GEAR_ORDER), null);
});
