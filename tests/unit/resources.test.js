import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ELS, reactionOf } from '../../src/combat/elements.js';
import { CUERPO, PAREJA, coste } from '../../src/combat/resources.js';
import { SKILLS } from '../../src/combat/skills.js';

const HEROES = Object.keys(CUERPO);

test('cada campeón tiene seis habilidades y una sola es la suya', () => {
  for (const hero of HEROES) {
    const skills = ELS.map((element) => SKILLS[hero][element]);

    assert.ok(skills.every(Boolean), hero);
    assert.equal(skills.filter((skill) => skill.sig).length, 1, hero);
  }
});

test('las dos habilidades iniciales de cada campeón ya reaccionan entre sí', () => {
  for (const hero of HEROES) {
    const signature = ELS.find((element) => SKILLS[hero][element].sig);

    assert.ok(reactionOf(signature, PAREJA[hero]), hero);
  }
});

test('ninguna habilidad cuesta más de medio pulso ni sale gratis', () => {
  for (const hero of HEROES) {
    for (const element of ELS) {
      const cost = coste(SKILLS[hero][element]);

      assert.ok(cost >= 24 && cost <= 50, `${hero}.${element}: ${cost}`);
    }
  }
});

test('nadie puede esquivar cinco veces seguidas sin quedarse sin aliento', () => {
  for (const [hero, body] of Object.entries(CUERPO)) {
    assert.ok(body.dash * 5 > body.sta, hero);
  }
});
