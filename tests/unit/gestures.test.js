// Gestos del guerrero: el movimiento no puede tener saltos ni frenazos, y los pies apoyados no patinan.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import guerrero from '../../src/characters/heroes/guerrero.js';
import { HEROES } from '../../src/characters/heroes/index.js';
import { track } from '../../src/characters/gesture.js';
import { Stepper, stride, travelled } from '../../src/characters/steps.js';
import { OFF, POSE_N } from '../../src/characters/rig.js';

const gestures = Object.values(HEROES).flatMap((h) =>
  Object.entries(h.clips)
    .filter(([, c]) => c.dense && !c.sparse && !c.captured && c.free !== undefined)
    .map(([n, c]) => [`${h.id}/${n}`, c]),
);

test('una curva pasa por sus claves sin detenerse en las de paso', () => {
  const f = track([
    [0, 0],
    [0.1, 1],
    [0.3, 2],
    [0.4, 5],
  ]);
  assert.equal(f(0.1)[0], 1);
  const a = f(0.29, [])[0];
  const b = f(0.31, [])[0];
  assert.ok(b - a > 0.05, 'sigue en marcha al cruzar la clave');
});

test('ningún gesto da saltos entre cuadros', () => {
  assert.ok(gestures.length >= 60, `${gestures.length} gestos`);

  for (const [name, c] of gestures) {
    const dt = c.dur / (c.nf - 1);

    for (const [k, top] of [
      ['hip', 4],
      ['hipR', 18],
      ['chR', 18],
      ['hR', 30],
      ['hL', 24],
    ]) {
      for (let i = 1; i < c.nf; i++) {
        for (let a = 0; a < 3; a++) {
          const j = OFF[k] + a;
          const v = Math.abs(c.dense[i * POSE_N + j] - c.dense[(i - 1) * POSE_N + j]) / dt;
          assert.ok(v < top, `${name} ${k} va a ${v.toFixed(1)} en ${(i * dt).toFixed(2)}`);
        }
      }
    }
  }
});

test('la zancada recorre justo la distancia pedida', () => {
  let d = 0;

  for (let i = 0; i < 600; i++) {
    d += stride(i / 1000, 0.05, 0.4) / 1000;
  }

  assert.ok(Math.abs(d - 1) < 0.01);
  assert.equal(travelled(0.4, 0.05, 0.4), 1);
});

test('un pie apoyado no se mueve aunque el cuerpo avance', () => {
  const foot = () => ({ ox: 0, oz: 0, or: 0, li: 0, lk: 0, cool: 0 });
  const rig = { root: new THREE.Object3D(), scale: 1, st: { R: foot(), L: foot() } };
  const s = new Stepper(rig);
  const clip = guerrero.clips.light1;
  const O = new Float32Array(POSE_N);
  O.set(clip.dense.subarray(0, POSE_N));
  s.begin(clip, O);
  const S = new Float32Array(POSE_N);
  const dt = 1 / 60;

  for (let t = dt; t < 0.5; t += dt) {
    const before = s.feet.map((f) => [f.x, f.z, !!f.step]);
    rig.root.position.z += 1.2 * stride(t, ...clip.lunge) * dt;
    S.set(clip.dense.subarray(0, POSE_N));
    s.apply(clip, t, S, dt);
    s.feet.forEach((f, i) => {
      if (!before[i][2] && !f.step) {
        assert.ok(Math.hypot(f.x - before[i][0], f.z - before[i][1]) < 1e-6);
      }

      assert.ok(Math.hypot(f.x - rig.root.position.x, f.z - rig.root.position.z) < 1.05);
    });
  }
});
