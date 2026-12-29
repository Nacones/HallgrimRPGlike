import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROOMS } from '../../src/world/dungeon-rooms.js';

const ENEMY_TYPES = [
  'ahogado',
  'fatuo',
  'druida',
  'sabueso',
  'gorro',
  'banshee',
  'ra',
  'osiris',
  'thot',
  'bastet',
  'anubis',
  'neit',
  'hijo',
  'faraon',
  'melee',
  'archer',
  'brute',
  'huskarl',
  'berserker',
  'nigromante',
];
const rooms = Object.entries(ROOMS);

test('todas las salas tienen nombre, tamaño y lugar en el mapa', () => {
  for (const [id, room] of rooms) {
    assert.ok(room.name, id);
    assert.ok(room.hx > 0 && room.hz > 0, id);
    assert.equal(room.at?.length, 2, id);
  }
});

test('las oleadas solo usan enemigos que existen', () => {
  for (const [id, room] of rooms) {
    for (const [type, amount] of (room.waves ?? []).flat()) {
      assert.ok(ENEMY_TYPES.includes(type), `${id}: ${type}`);
      assert.ok(amount > 0, id);
    }
  }
});

test('toda sala con salidas indica por dónde se sale', () => {
  for (const [id, room] of rooms) {
    for (const exit of room.exits ?? []) {
      assert.match(exit, /^[nw]$/, id);
    }
  }
});
