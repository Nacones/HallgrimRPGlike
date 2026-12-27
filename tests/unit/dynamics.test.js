// El peso del cuerpo se suma a la pose: no puede mover los pies, ni desplazar un golpe, ni quedarse oscilando.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Dynamics } from '../../src/characters/dynamics.js';
import { HEROES } from '../../src/characters/heroes/index.js';
import { NEUTRAL, OFF } from '../../src/characters/rig.js';

const dt = 1 / 60;
const run = (d, secs, pose, o = {}) => {
  let O;

  for (let t = 0; t < secs; t += dt) {
    O = Float32Array.from(typeof pose === 'function' ? pose(t) : pose);
    d.apply(O, dt, { yaw: 0, speed: 0, clip: null, time: t, ...(o.at?.(t) ?? o) });
  }

  return O;
};

test('una pose quieta se queda como está', () => {
  const O = run(new Dynamics(), 1, NEUTRAL);
  O.forEach((x, j) => assert.ok(Math.abs(x - NEUTRAL[j]) < 1e-4));
});

test('al frenar en seco la mano se pasa un poco y vuelve', () => {
  const d = new Dynamics();
  const j = OFF.hR + 2;
  let top = 0;
  const pose = (t) => {
    const p = Float32Array.from(NEUTRAL);
    p[j] += Math.min(1, t / 0.12) * 0.5;
    return p;
  };

  for (let t = 0; t < 1.4; t += dt) {
    const O = pose(t);
    d.apply(O, dt, { yaw: 0, speed: 0, clip: null, time: t });
    top = Math.max(top, O[j] - NEUTRAL[j] - 0.5);

    if (t > 1.3) {
      assert.ok(Math.abs(O[j] - NEUTRAL[j] - 0.5) < 0.01, 'acaba en su sitio');
    }
  }

  assert.ok(top > 0.01 && top < 0.16, `se pasa ${(top * 100).toFixed(1)} cm`);
});

test('los pies no se tocan nunca', () => {
  const d = new Dynamics({ weight: 1.4 });
  const O = run(d, 0.6, NEUTRAL, {
    clip: { recoil: [0, 1, 1] },
    charge: true,
    idle: NEUTRAL,
    at: (t) => ({ yaw: t * 6, speed: 6, clip: { recoil: [0, 1, 1] }, time: t }),
  });

  for (const k of ['fR', 'fL', 'aR', 'aL', 'kR', 'kL']) {
    for (let i = 0; i < (k[0] === 'a' ? 2 : 3); i++) {
      assert.equal(O[OFF[k] + i], NEUTRAL[OFF[k] + i]);
    }
  }
});

test('al girar, la cadera llega después que la cabeza', () => {
  const d = new Dynamics();
  run(d, 0.2, NEUTRAL);
  const O = Float32Array.from(NEUTRAL);
  d.apply(O, dt, { yaw: 0.6, speed: 0, clip: null, time: 0 });
  const hips = O[OFF.hipR + 1];
  const head = hips + O[OFF.spR + 1] + O[OFF.chR + 1] + O[OFF.hdR + 1];
  assert.ok(hips < -0.1 && head > hips + 0.2);
});

test('cada campeón sabe encajar golpes por los cuatro lados y tiene con qué entretenerse', () => {
  for (const h of Object.values(HEROES)) {
    for (const n of ['hurt', 'hurt_b', 'hurt_l', 'hurt_r']) {
      assert.equal(h.clips[n].free, 0.32, `${h.id} ${n}`);
      assert.equal(h.clips[n].events[0].t, 0.19);
    }

    assert.ok(h.relax && h.clips.pausa1 && h.clips.pausa2, h.id);
    assert.equal(h.clips.pausa1.free, 0, 'se corta en cuanto se mueve');
  }
});
