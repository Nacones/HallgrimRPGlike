// patinaje y suavidad de la locomocion: node tools/animation/loco_check.mjs
import * as THREE from 'three';
const R = await import('../../src/characters/rig.js');
const run = (tag, mk, anat) => {
  const out = [];
  for (const [vx, vz] of [
    [0, 0.8],
    [0, 1.5],
    [0, 3],
    [0, 5.5],
    [2, 0],
    [5, 0],
    [-5, 0],
    [3.5, 3.5],
    [0, -1.2],
    [0, -3.5],
    [2.5, -2.5],
  ]) {
    const rig = R.buildRig();
    const st = { vx, vz };
    const an = new R.Animator(rig, {}, mk(st));
    Object.assign(rig.anat, anat);
    let sl = 0;
    let n = 0;
    const prev = {};
    let acc = 0;
    const pv = {};
    let air = 0;
    let cross = 9;
    for (let f = 0; f < 420; f++) {
      rig.root.position.x += vx / 60;
      rig.root.position.z += vz / 60;
      an.update(1 / 60);
      rig.root.updateMatrixWorld(true);
      if (f < 120) {
        continue;
      }
      let g = 0;
      const F = {};
      for (const s of ['R', 'L']) {
        const b = rig.B['ft' + s];
        const q = new THREE.Quaternion().setFromRotationMatrix(b.matrixWorld);
        const p = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
        const toe = new THREE.Vector3(0, -0.09, 0.135).applyQuaternion(q).add(p);
        const heel = new THREE.Vector3(0, -0.09, -0.055).applyQuaternion(q).add(p);
        F[s] = rig.root.worldToLocal(p.clone());
        for (const [k, c] of [
          ['t', toe],
          ['h', heel],
        ]) {
          const o = prev[s + k];
          if (o && c.y < 0.012 && o.y < 0.012) {
            sl += c.distanceTo(o) * 60;
            n++;
          }
          prev[s + k] = c.clone();
        }
        if (Math.min(toe.y, heel.y) < 0.02) {
          g = 1;
        }
        const kn = new THREE.Vector3().setFromMatrixPosition(rig.B['ll' + s].matrixWorld);
        const v = prev[s + 'k']
          ? kn
              .clone()
              .sub(prev[s + 'k'])
              .multiplyScalar(60)
          : null;
        if (v && pv[s]) {
          acc = Math.max(acc, v.distanceTo(pv[s]) * 60);
        }
        pv[s] = v;
        prev[s + 'k'] = kn;
      }
      cross = Math.min(cross, F.L.distanceTo(F.R));
      if (!g) {
        air++;
      }
    }
    out.push(
      `[${vx},${vz}] ${(sl / Math.max(1, n)).toFixed(2)} a${acc | 0} vuelo${(air / 3) | 0}% min${(cross * 100) | 0}cm`,
    );
  }
  console.log(tag + '\n  ' + out.join('\n  '));
};
run('procedural v1', (s) => R.makeLocomotion(s), { on: 0 });
run('mocap sin bloqueo', (s) => R.mocapLoco(s), { lock: 0 });
run('mocap + bloqueo', (s) => R.mocapLoco(s), {});
run('sprint', (s) => R.mocapLoco(s, { sprint: { clip: 'sprint', tilt: 0.6 } }), {});
run('sombra', (s) => R.mocapLoco(s, { sprint: { clip: 'sombra', tilt: 0.75 } }), {});
