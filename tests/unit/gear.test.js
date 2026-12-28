import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as gear from '../../src/run/gear.js';
import {
  START_GOLD,
  piecePrice,
  pieceWorth,
  relicPrice,
  RELIC_WORTH,
} from '../../src/run/economy.js';
import { FAVOR } from '../../src/run/paths.js';

const { PERK, SETS, GEAR_ORDER, describe, gearBonus, nextGear, nextOf, pieceEffect, wornSlots } =
  gear;
const only = (n, L) => [0, 1, 2].map((i) => (i === n ? L : []));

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

test('sin ropa no hay ventaja; cada pieza suma, con cuatro cambia una habilidad y con seis despierta', () => {
  const none = gearBonus('mago', 0, [[], [], []]);
  assert.ok(Object.values(none).every((x) => typeof x !== 'number' || x === 0));
  assert.equal(none.perk, null);
  assert.deepEqual(none.four, []);

  for (const [hero, sets] of Object.entries(SETS)) {
    assert.equal(new Set(sets.map((s) => s.el)).size, 3, `${hero}: tres elementos`);

    sets.forEach((s, n) => {
      const three = gearBonus(hero, n, only(n, GEAR_ORDER.slice(0, 3)));
      const five = gearBonus(hero, n, only(n, GEAR_ORDER.slice(0, 5)));
      const all = gearBonus(hero, n, only(n, GEAR_ORDER));
      const last = pieceEffect(hero, n, GEAR_ORDER[5]);

      for (const k of ['hp', 'sta', 'pow', 'armor', 'crit', 'cd', 'kill', 'pulse', 'dash']) {
        const want = five[k] + (last[k] ?? 0) + (s.full[k] ?? 0);
        assert.ok(Math.abs(all[k] - want) < 1e-9, `${s.name} ${k}`);
      }

      assert.deepEqual(three.four, []);
      assert.deepEqual(five.four, [n]);
      assert.equal(five.perk, null);
      assert.equal(all.perk, s.el);
      assert.equal(PERK[s.el].length, 2);
      assert.ok(all.elem > five.elem && all.elem < 0.4);
      assert.ok(all.armor < 0.4 && all.pow < 0.45 && all.cd < 0.35, s.name);
      assert.ok(describe(s.full).length > 5);
    });
  }
});

test('los trajes se mezclan: un hueco cuenta una sola vez y manda el principal', () => {
  const [a, b, c, d, e, f] = GEAR_ORDER;
  const closet = [
    [a, b],
    [a, b, c, d],
    [e, f],
  ];
  const w = wornSlots(0, closet);
  assert.deepEqual([w[a], w[b], w[c], w[d], w[e], w[f]], [0, 0, 1, 1, 2, 2]);
  const x = gearBonus('guerrero', 0, closet);
  assert.equal(Object.keys(x.elems).length, 3);
  assert.deepEqual(x.four, []);
  assert.deepEqual(gearBonus('guerrero', 1, closet).four, [1]);
});

test('las piezas llegan en orden, primero a los huecos libres, y luego se acaban', () => {
  const [a, b, c] = GEAR_ORDER;
  assert.equal(nextGear([]), a);
  assert.equal(nextGear(GEAR_ORDER), null);
  assert.equal(nextOf(1, [[a, b], [], []]), c);
  assert.equal(nextOf(1, [[...GEAR_ORDER], [], []]), a);
});

test('comprar y vender nunca da oro, ni con el favor del usurero', () => {
  for (let n = 1; n <= 6; n++) {
    assert.ok(pieceWorth(n) < piecePrice(n - 1) * (1 - FAVOR));
  }

  assert.ok(RELIC_WORTH < relicPrice(0) * (1 - FAVOR) && RELIC_WORTH < START_GOLD);
});

test('la pieza elegida a mano manda en su hueco, si de verdad se tiene', () => {
  const closet = [['torso', 'pies'], ['torso'], []];
  assert.equal(wornSlots(0, closet).torso, 0);
  assert.equal(wornSlots(0, closet, { torso: 1 }).torso, 1);
  assert.equal(wornSlots(0, closet, { pies: 1 }).pies, 0);
  assert.equal(gearBonus('guerrero', 0, closet, {}, { torso: 1 }).worn?.torso ?? 1, 1);
});
