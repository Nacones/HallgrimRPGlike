import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REFLEXES, wantsToEvade } from '../../src/enemies/evade.js';

const foe = (type) => ({
  id: 1,
  type,
  radius: 0.5,
  pos: { x: 0, z: 5 },
  judged: new WeakSet(),
  evadeCd: 0,
  status: { root: 0, freeze: 0, blind: 0 },
});
const arrow = () => ({
  owner: 'hero',
  pos: { x: 0, z: 0 },
  dir: { x: 0, z: 1 },
  speed: 20,
  r: 0.3,
});
const player = { pos: { x: 0, z: 0 }, act: null, ry: 0 };

function rate(type, hurry = 0) {
  let n = 0;

  for (let i = 0; i < 2000; i++) {
    n += wantsToEvade(foe(type), { shots: [arrow()], player }, hurry) ? 1 : 0;
  }

  return n / 2000;
}

test('cuanto más alto el rango, más proyectiles esquiva', () => {
  assert.ok(rate('jarl') > rate('huskarl'));
  assert.ok(rate('huskarl') > rate('melee'));
  assert.ok(rate('melee', 1) > rate('melee'));
});

test('salta a un lado, no hacia el proyectil, y juzga cada amenaza una sola vez', () => {
  const e = foe('jarl');
  const shots = [arrow()];
  let dir = null;

  for (let i = 0; i < 200 && !dir; i++) {
    e.judged = new WeakSet();
    dir = wantsToEvade(e, { shots, player });
  }

  assert.ok(Math.abs(dir.x) > 0.9 && Math.abs(dir.z) < 0.1);
  e.evadeCd = 0;
  assert.equal(wantsToEvade(e, { shots, player }), null);
});

test('congelado, enraizado o descansando no esquiva', () => {
  for (const patch of [{ evadeCd: 1 }, { status: { root: 1 } }, { status: { freeze: 1 } }]) {
    assert.equal(wantsToEvade({ ...foe('jarl'), ...patch }, { shots: [arrow()], player }, 1), null);
  }
});

test('todos los reflejos son humanos: ven venir la amenaza y descansan entre saltos', () => {
  for (const [type, r] of Object.entries(REFLEXES)) {
    assert.ok(r.chance > 0 && r.chance < 0.9, type);
    assert.ok(r.see < 0.6 && r.wait >= 1.5, type);
  }
});
