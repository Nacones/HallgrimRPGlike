import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CH, NEUTRAL, OFF, POSE_N, buildRig, Animator, toVec } from '../../src/characters/rig.js';
import { STRIKES } from '../../src/characters/heroes/shared/captured-strikes.js';

const TAU = Math.PI * 2;
const heroes = Object.keys(STRIKES);
const load = async (id) => (await import(`../../src/characters/heroes/${id}.js`)).default;

for (const id of heroes) {
  test(`${id}: los golpes capturados son continuos, no se hunden y acaban en guardia`, async () => {
    const def = await load(id);
    const guard = toVec(def.idle, NEUTRAL);

    for (const [name, c] of Object.entries(STRIKES[id](def.idle))) {
      const at = (i, k, j = 0) => c.dense[i * POSE_N + OFF[k] + j];
      const q = (i) =>
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(at(i, 'hipR'), at(i, 'hipR', 1), at(i, 'hipR', 2)),
        );

      assert.ok(c.dense.every(Number.isFinite), `${name}: valores válidos`);

      for (let i = 1; i < c.nf; i++) {
        // 120 muestras por segundo: ni la cadera ni las manos pegan saltos
        assert.ok(q(i).angleTo(q(i - 1)) < 0.35, `${name}: giro brusco en ${i}`);

        // el juego mezcla ángulos entre muestras: a mitad de camino la pose sigue siendo la buena
        const mid = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(...[0, 1, 2].map((j) => (at(i, 'hipR', j) + at(i - 1, 'hipR', j)) / 2)),
        );
        assert.ok(mid.angleTo(q(i).slerp(q(i - 1), 0.5)) < 0.12, `${name}: cadera torcida en ${i}`);

        for (const h of ['hR', 'hL']) {
          const d = Math.hypot(...[0, 1, 2].map((j) => at(i, h, j) - at(i - 1, h, j)));
          assert.ok(d < 0.45, `${name}: ${h} salta ${d.toFixed(2)} m en ${i}`);
        }

        assert.ok(at(i, 'fR', 1) >= 0 && at(i, 'fL', 1) >= 0, `${name}: pie bajo el suelo`);
        assert.ok(1.083 + at(i, 'hip', 1) > 0.15, `${name}: cadera hundida`);
      }

      for (const k in CH) {
        for (let j = 0; j < CH[k]; j++) {
          const d = at(c.nf - 1, k, j) - guard[OFF[k] + j];
          assert.ok(
            Math.abs(d - Math.round(d / TAU) * TAU) < 0.02,
            `${name}: ${k}[${j}] no vuelve a la guardia`,
          );
        }
      }

      const hit = c.events.find((e) => e.name === 'hit');
      const end = c.events.find((e) => e.name === 'end');
      assert.ok(hit.t < end.t && end.t < c.dur, `${name}: tiempos en orden`);
    }
  });
}

test('la carrera propia entra a fondo y de frente; de lado y hacia atrás se queda la de siempre', async () => {
  const { mocapLoco } = await import('../../src/characters/rig.js');

  for (const clip of ['sprint', 'sombra']) {
    const st = { vx: 0, vz: 0 };
    const an = new Animator(buildRig(), {}, mocapLoco(st, { sprint: { clip, tilt: 0.6 } }));
    const go = (vx, vz) => {
      st.vx = vx;
      st.vz = vz;

      for (let i = 0; i < 90; i++) {
        an.update(1 / 60);
      }

      assert.ok(an.O.every(Number.isFinite));
      return st.sprint;
    };
    assert.ok(go(0, 5.5) > 0.95);
    assert.ok(go(5.5, 0) < 0.01);
    assert.ok(go(0, -4) < 0.01);
    assert.ok(go(0, 1.5) < 0.01);
    assert.ok(go(0, 0) < 0.01);
  }
});
