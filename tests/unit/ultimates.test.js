import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(globalThis, { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720 });
const { game, player } = await import('../../src/core/state.js');
const { ULTS, coolSoul, feed, soulDodge, soulHit, soulPaid, soulRune } =
  await import('../../src/combat/ultimate-rules.js');

const fresh = (id) => {
  game.heroId = id;
  game.run = null;
  player.alma = player.deuda = 0;
  coolSoul(60, true);
};

test('cinco campeones tienen barra y definitiva; la de Osvald es su Vigilia', () => {
  assert.deepEqual(Object.keys(ULTS).sort(), ['brujo', 'cazador', 'guerrero', 'mago', 'picaro']);
  assert.equal(new Set(Object.values(ULTS).map((u) => u.name + u.bar)).size, 5);
});

test('cada barra se llena con lo suyo', () => {
  fresh('cazador');
  const a = {};
  soulHit(a, {});
  const first = player.alma;
  soulHit(a, {});
  assert.ok(player.alma - first < first, 'repetir blanco rinde menos');
  fresh('brujo');
  soulPaid(12);
  assert.ok(player.alma > 0 && player.deuda === 12);
  fresh('mago');
  soulRune(1);
  assert.ok(player.alma > 0);
  fresh('picaro');
  soulDodge();
  assert.ok(player.alma >= 10);
  fresh('guerrero');
  soulHit({}, { heavy: true });
  const hot = player.alma;
  coolSoul(1, false);
  assert.ok(player.alma < hot, 'lejos de la pelea se enfría');
});

test('por rápido que se pegue, tarda al menos media fase en llenarse', () => {
  fresh('guerrero');
  let t = 0;

  while (player.alma < 100 && t < 300) {
    feed(50);
    coolSoul(0.1, true);
    t += 0.1;
  }

  assert.ok(t > 30 && t < 60, String(t));
});
