import assert from 'node:assert/strict';
import test from 'node:test';
import { ROOMS } from '../../src/world/dungeon-rooms.js';
import { LEG } from '../../src/run/economy.js';
import { PRIZES, doorsFor, hasDoors } from '../../src/run/paths.js';
import {
  BOWLS,
  LOCKED,
  OATHS,
  bonusOf,
  createMemories,
  relicPool,
} from '../../src/run/memories.js';
import { REL } from '../../src/combat/resources.js';

const height = (id) => `${ROOMS[id].act ?? 1}/${ROOMS[id].at[1]}`;

test('se elige puerta al menos seis veces por tierra', () => {
  for (const act of [1, 2]) {
    const steps = new Set(
      Object.keys(ROOMS)
        .filter((id) => (ROOMS[id].act ?? 1) === act && hasDoors(id))
        .map(height),
    );
    assert.ok(steps.size >= 6, `tierra ${act}: ${steps.size}`);
  }

  // las salas de jefe, tienda e historia no se eligen
  for (const id of ['vacio', 'antesala', 'trono', 'hipostila', 'reloj', 'umbral']) {
    assert.ok(!hasDoors(id), id);
  }
});

test('las puertas dependen solo de la semilla y siempre hay una con riesgo', () => {
  for (let seed = 1; seed < 300; seed++) {
    const seen = {};

    for (const id of Object.keys(ROOMS).filter(hasDoors)) {
      const doors = doorsFor(seed, id);
      assert.deepEqual(doors, doorsFor(seed, id));
      assert.equal(doors.length, 3);
      assert.equal(new Set(doors.map((d) => d.prize)).size, 3, `${id}: premios repetidos`);
      assert.deepEqual(
        doors.map((d) => !!d.risk),
        [false, false, true],
      );

      for (const d of doors) {
        assert.ok(PRIZES[d.prize] && ROOMS[d.to]);
      }

      const rich = doors[2].prize;

      if (/reliquia|cofre/.test(rich)) {
        const key = `${LEG[id]}/${rich}`;
        (seen[key] ??= new Set()).add(height(id));
        assert.equal(seen[key].size, 1, `${key} sale más de una vez en su tramo`);
      }
    }
  }
});

test('la mesa larga guarda, cobra y respeta el orden de cada hilera', () => {
  const data = {};
  const store = { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v) };
  const m = createMemories(store);
  assert.equal(m.fill('vida'), false);
  assert.equal(m.swear('velas'), false);
  m.earn(100);
  assert.equal(m.fill('frasco'), false, 'antes va el primero de la hilera');
  assert.ok(m.fill('vida') && m.fill('reliquias1') && m.fill('juramentos'));
  assert.equal(m.n, 25);
  assert.ok(m.swear('velas'));
  assert.equal(m.earn(20, m.oaths), 25);
  const again = createMemories(store);
  assert.deepEqual([again.n, again.bowls.length, again.oaths], [50, 3, ['velas']]);
  assert.equal(createMemories({ getItem: () => '{roto', setItem() {} }).n, 0);
});

test('las reliquias nuevas existen y no salen hasta llenar su cuenco', () => {
  const all = Object.keys(REL);

  for (const [id, bowl] of Object.entries(LOCKED)) {
    assert.ok(REL[id], id);
    assert.ok(BOWLS.some((b) => b.id === bowl));
    assert.ok(!relicPool(all, {}, []).includes(id));
    assert.ok(relicPool(all, {}, [bowl]).includes(id));
  }

  assert.ok(Math.abs(bonusOf(Object.keys(OATHS)) - 2) < 1e-9);
});
