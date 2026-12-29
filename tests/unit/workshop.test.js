import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANOMALIES,
  FIGHTS,
  MAX_LEVEL,
  MECHANICS,
  depthOf,
  giftsUntil,
  loadout,
  roomsOf,
} from '../../src/run/workshop.js';
import { ROOMS } from '../../src/world/dungeon-rooms.js';
import { SPANS } from '../../src/run/progress.js';

test('el campo de pruebas no cuenta como sala del viaje', () => {
  assert.ok(ROOMS.campo);
  assert.ok(!Object.keys(ROOMS).includes('campo'));
  assert.equal(SPANS.campo, undefined);
});

test('cada combate suelto lleva a una sala que existe', () => {
  for (const f of [...FIGHTS, ...ANOMALIES.filter((a) => a.act)]) {
    const d = ROOMS[f.room];
    assert.ok(d, f.name);
    assert.ok(d.boss || d.titan || d.arena, `${f.name} no tiene jefe en ${f.room}`);
  }

  // todas las salas de jefe se pueden pelear sueltas
  const listed = new Set([...FIGHTS, ...ANOMALIES].map((f) => f.room));

  for (const id of [...roomsOf(1), ...roomsOf(2), ...roomsOf(3)]) {
    if (ROOMS[id].boss || ROOMS[id].titan) {
      assert.ok(listed.has(id), `falta ${id}`);
    }
  }
});

test('el equipo de una prueba crece con la sala y con el nivel pedido', () => {
  const size = (q) => q.progress + q.pts + q.skills.length + q.armario[0].length + q.upg.filo;
  let last = -1;

  for (const id of [
    'umbral',
    'fragua',
    'trono',
    'orilla',
    'garganta',
    'juicio',
    'escudos',
    'fondo',
  ]) {
    const now = size(loadout('guerrero', id));
    assert.ok(now > last, id);
    last = now;
  }

  assert.equal(loadout('mago', 'umbral', 12).progress, 12);
  assert.ok(size(loadout('mago', 'umbral', 12)) > size(loadout('mago', 'umbral')));
  assert.ok(giftsUntil(MAX_LEVEL) > giftsUntil(8));
  assert.ok(depthOf(MAX_LEVEL) > depthOf(8) && depthOf(8) > depthOf(1));
});

test('cada guardián tiene nombre para todas sus mecánicas', () => {
  for (const id of [...roomsOf(2), ...roomsOf(3)]) {
    const { dios } = ROOMS[id];

    if (dios) {
      assert.ok(MECHANICS[dios]?.length, dios);
    }
  }
});
