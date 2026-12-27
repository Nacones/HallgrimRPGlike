import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/** lee la parte JSON de un .glb */
function glb(path) {
  const b = readFileSync(new URL(path, import.meta.url));
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
}

const { animations, nodes, accessors } = glb('../../public/campeones/sacerdote_anim.glb');
const clips = Object.fromEntries(animations.map((a) => [a.name, a]));

test('el sacerdote trae de Blender todos los gestos que pide el juego', () => {
  const wanted = [
    ...['guardia', 'caminar', 'correr', 'atras', 'lado_r', 'lado_l'],
    ...['light1', 'light2', 'light3', 'heavy_charge', 'heavy', 'block', 'parry', 'dash', 'hurt'],
    ...['sk_hielo', 'sk_rayo', 'sk_tierra', 'sk_luz', 'puerta'],
    ...['freno_r', 'freno_l', 'giro_r', 'giro_l', 'swap', 'intro', 'knock', 'death'],
    ...['getup_back', 'getup_front'],
  ];

  assert.deepEqual(
    wanted.filter((n) => !clips[n]),
    [],
  );
});

test('los golpes caen en el instante acordado con el combate', () => {
  const hits = { light1: 0.255, light2: 0.22, light3: 0.345, heavy: 0.35, sk_tierra: 0.52 };

  for (const [name, t] of Object.entries(hits)) {
    assert.equal(clips[name].extras.hit, t, name);
  }

  assert.deepEqual(clips.sk_rayo.extras.hits, [0.3, 0.62, 1.0]);
  assert.equal(clips.puerta.extras.hits.length, 3);
});

test('cada gesto mueve todos los huesos y dura lo que dice', () => {
  const bones = nodes.filter((n) => n.name !== 'Osvald').length;

  for (const a of animations) {
    const turned = a.channels.filter((c) => c.target.path === 'rotation');
    assert.ok(turned.length >= bones - 1, `${a.name}: ${turned.length} de ${bones}`);
    const end = Math.max(...a.samplers.map((s) => accessors[s.input].max[0]));
    assert.ok(Math.abs(end - a.extras.dur) < 0.02, `${a.name} dura ${end}`);
  }
});
