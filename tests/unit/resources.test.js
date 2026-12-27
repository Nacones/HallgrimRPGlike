import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reactionOf } from '../../src/combat/elements.js';
import { CUERPO, PAREJA, REL, VIGIL, coste, vigilWords } from '../../src/combat/resources.js';
import { SKILLS } from '../../src/combat/skills.js';
import { slotsOf } from '../../src/core/config.js';

const HEROES = Object.keys(CUERPO);

test('cada campeón tiene una habilidad por ranura y una sola es la suya', () => {
  for (const hero of HEROES) {
    const skills = slotsOf(hero).map((element) => SKILLS[hero][element]);

    assert.equal(skills.length, hero === 'sacerdote' ? 5 : 6, hero);
    assert.ok(skills.every(Boolean), hero);
    assert.equal(skills.filter((skill) => skill.sig).length, 1, hero);
  }
});

test('las dos habilidades iniciales de cada campeón ya reaccionan entre sí', () => {
  for (const hero of HEROES) {
    const signature = slotsOf(hero).find((element) => SKILLS[hero][element].sig);

    assert.ok(reactionOf(signature, PAREJA[hero]), hero);
  }
});

test('ninguna habilidad cuesta más de medio pulso ni sale gratis', () => {
  for (const hero of HEROES.filter((id) => id !== 'sacerdote')) {
    for (const element of slotsOf(hero)) {
      const cost = coste(SKILLS[hero][element]);

      assert.ok(cost >= 24 && cost <= 50, `${hero}.${element}: ${cost}`);
    }
  }
});

test('Osvald lleva dos dones libres, dos que queman velas y una definitiva', () => {
  const kit = slotsOf('sacerdote').map((slot) => SKILLS.sacerdote[slot]);
  const paid = kit.filter((skill) => skill.vigil);

  assert.equal(kit.filter((skill) => skill.ult).length, 1);
  assert.equal(paid.length, 2);
  assert.equal(kit.filter((skill) => !skill.vigil && !skill.ult).length, 2);
  // velas enteras, y nunca tantas como para no poder abrir la puerta a medias
  assert.ok(paid.every((s) => s.vigil % VIGIL.candle === 0 && s.vigil < VIGIL.half));
});

test('la puerta se entreabre con la mitad de las velas, un 70 % más débil', () => {
  assert.equal(VIGIL.half * 2, VIGIL.max);
  assert.equal(VIGIL.weak, 0.3);
});

test('los textos comunes dejan de hablar de pulso cuando los lee Osvald', () => {
  for (const [, text] of Object.values(REL)) {
    assert.doesNotMatch(vigilWords(text), /pulso/);
  }
});

test('nadie puede esquivar cinco veces seguidas sin quedarse sin aliento', () => {
  for (const [hero, body] of Object.entries(CUERPO)) {
    assert.ok(body.dash * 5 > body.sta, hero);
  }
});
