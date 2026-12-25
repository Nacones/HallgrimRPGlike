import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as gear from '../../src/run/gear.js';

const { GEAR, GEAR_EFFECT, GEAR_ORDER, gearBonus } = gear;

test('los seis campeones tienen una pieza con nombre para cada hueco', () => {
  assert.equal(Object.keys(GEAR).length, 6);

  for (const [hero, pieces] of Object.entries(GEAR)) {
    assert.deepEqual(Object.keys(pieces).sort(), [...GEAR_ORDER].sort(), hero);

    for (const name of Object.values(pieces)) {
      assert.ok(name.length > 3, hero);
    }
  }
});

test('sin ropa no hay ventaja y con todo puesto se suman las seis piezas', () => {
  assert.deepEqual(gearBonus([]), { hp: 0, sta: 0, pow: 0, armor: 0 });
  const all = gearBonus(GEAR_ORDER);
  const hp = Object.values(GEAR_EFFECT).reduce((n, e) => n + (e.hp ?? 0), 0);
  assert.equal(all.hp, hp);
  assert.ok(all.armor > 0.1 && all.armor < 0.2);
});
