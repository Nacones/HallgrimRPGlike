import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  NIVEL_TERCERO,
  OFICIO,
  OFICIOS,
  cabenEn,
  gastado,
  nudosDe,
  oficioDe,
  pideDe,
  topeDe,
  traba,
  valida,
} from '../../src/combat/talent-tree.js';
import {
  CROSSING_GIFT,
  GUARDIAN_GIFT,
  KING_GIFT,
  STAGES,
  giftsAt,
  throneGift,
} from '../../src/run/progress.js';
import { SKILLS } from '../../src/combat/skills.js';
import { slotsOf } from '../../src/core/config.js';

const RAMAS = ['fuego', OFICIO];

test('los puntos gastados de una rama suman solo sus nodos', () => {
  const points = { fuego1: 1, fuegop: 3, hielo1: 1, ofv: 2 };

  assert.equal(gastado(points, 'fuego'), 4);
  assert.equal(gastado(points, 'hielo'), 1);
  assert.equal(gastado(points, OFICIO), 2);
  assert.equal(gastado({}, 'luz'), 0);
});

test('toda rama se puede llenar en algún orden, y vaciar igual', () => {
  for (const s of RAMAS) {
    const u = {};

    for (let n = 0; n < cabenEn(s); n++) {
      const k = nudosDe(s).find((x) => !traba(u, s, x));
      assert.ok(k, `${s} se atasca con ${n}`);
      u[s + k] = (u[s + k] || 0) + 1;
    }

    assert.equal(gastado(u, s), cabenEn(s));

    for (let n = cabenEn(s); n > 0; n--) {
      const k = nudosDe(s).find((x) => u[s + x] && valida({ ...u, [s + x]: u[s + x] - 1 }, s));
      assert.ok(k, `${s} no deja devolver con ${n}`);
      u[s + k]--;
    }
  }
});

test('el tercer rango espera a la segunda tierra y el remate, a cinco dones', () => {
  const u = { fuego1: 1, fuegop: 2 };

  assert.equal(traba(u, 'fuego', 'p', NIVEL_TERCERO - 1), 'nivel');
  assert.equal(traba(u, 'fuego', 'p', NIVEL_TERCERO), '');
  assert.equal(traba(u, 'fuego', 'm', 15), 'rama');
  assert.equal(traba({ ...u, fuego2: 1, fuegor: 1 }, 'fuego', 'm', 5), '');
  assert.equal(STAGES[1].from, NIVEL_TERCERO);
});

test('los dones de dos tierras alcanzan para especializarse, no para tenerlo todo', () => {
  const level = (s) => {
    let n = 0;
    for (let l = s.from + 1; l <= s.to; l++) {
      n += giftsAt(l);
    }
    return n;
  };
  const throne = [1, 2, 3, 4].reduce((n, k) => n + throneGift(k), 0);
  const first = level(STAGES[0]) + throne;
  const second = CROSSING_GIFT + level(STAGES[1]) + GUARDIAN_GIFT * 5 + KING_GIFT;

  assert.ok(first >= 10 && first <= 12, `primera tierra: ${first}`);
  assert.ok(second >= 13 && second <= 16, `segunda tierra: ${second}`);

  for (const hero of Object.keys(OFICIOS)) {
    const all = cabenEn(OFICIO) + slotsOf(hero).length * cabenEn('fuego');
    const share = (first + second) / all;
    assert.ok(share > 0.3 && share < 0.5, `${hero}: ${share}`);
  }
});

test('cada campeón tiene su oficio completo, con texto para cada rango', () => {
  for (const hero of Object.keys(SKILLS)) {
    for (const k of nudosDe(OFICIO)) {
      const [name, text] = oficioDe(hero, k);
      assert.ok(name);
      assert.equal(typeof pideDe(OFICIO, k), 'number');

      for (let n = 1; n <= topeDe(k); n++) {
        assert.ok(text(n).length > 10);
      }
    }
  }
});
