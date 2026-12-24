// Medidas anatomicas de todos los clips. node tools/animation/anatomy_check.mjs [carpeta site] [detalle]
import path from 'path';
import { pathToFileURL } from 'url';
import * as THREE from 'three';
const base = path.resolve(process.argv[2] || path.join(import.meta.dirname, '../../src'));
const det = process.argv[3];
const imp = (f) => import(pathToFileURL(path.join(base, f)));
const R = await imp('characters/rig.js');
const { Animator, buildRig } = R;
const D = 180 / Math.PI;
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const sets = [];
for (const c of ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro']) {
  try {
    const d = (await imp('characters/heroes/' + c + '.js')).default;
    sets.push([c, d.clips, d.rest, R.toVec(d.idle, R.NEUTRAL), 1]);
  } catch {}
}
try {
  const E = await imp('enemies/enemy.js');
  for (const t in E.ENEMY_TYPES) {
    const e = E.createEnemy(new THREE.Scene(), t, {});
    sets.push([
      t,
      e.v.anim.clips,
      Object.fromEntries(R.BONES.map((b) => [b, e.v.rig.J[b].toArray()])),
      null,
      e.v.rig.scale,
    ]);
  }
} catch (e) {
  console.log('sin enemigos', e.message);
}
const tw = (q, ax) => {
  let a = 2 * Math.atan2(q.x * ax.x + q.y * ax.y + q.z * ax.z, q.w);
  if (a > Math.PI) {
    a -= 2 * Math.PI;
  }
  if (a < -Math.PI) {
    a += 2 * Math.PI;
  }
  return Math.abs(a) * D;
};
for (const [name, clips, rest, idle, scale] of sets) {
  const M = {};
  const bad = {};
  const mx = (k, v, c) => {
    if (!(v <= (M[k] ?? -1))) {
      M[k] = v;
      bad[k] = c;
    }
  };
  let gn = 0;
  let gx = 0;
  const GC = {};
  let slip = 0;
  let ns = 0;
  const acc = [];
  let us = 0;
  let nf = 0;
  for (const cn in clips) {
    const rig = buildRig({ scale, rest });
    const an = new Animator(rig, {}, (o) =>
      o.set(idle || clips[Object.keys(clips)[0]].K?.[0].v || R.NEUTRAL),
    );
    an.clips = { [cn]: clips[cn].K ? clips[cn] : R.compileClip(clips[cn]) };
    const c = an.clips[cn];
    if (c.mask === 'upper' && !idle) {
      continue;
    }
    an.update(1 / 60);
    an.play(cn, { fade: 0.001, hold: true });
    const B = rig.B;
    const prev = {};
    const pv = {};
    const n = Math.ceil(Math.min(c.dur, 3) * 60);
    for (let f = 0; f < n; f++) {
      const t0 = performance.now();
      an.update(1 / 60);
      us += performance.now() - t0;
      nf++;
      rig.root.updateMatrixWorld(true);
      const W = (b) =>
        new THREE.Vector3().setFromMatrixPosition(B[b].matrixWorld).divideScalar(scale);
      for (const s of ['R', 'L']) {
        const a = W('ua' + s);
        const b = W('la' + s);
        const h = W('ha' + s);
        const u = b.clone().sub(a).normalize();
        const l = h.clone().sub(b).normalize();
        mx('codo', u.angleTo(l) * D, cn);
        const fa = rig.J['ha' + s]
          .clone()
          .sub(rig.J['la' + s])
          .normalize();
        const ua = rig.J['la' + s]
          .clone()
          .sub(rig.J['ua' + s])
          .normalize();
        {
          const g = tw(B['ha' + s].quaternion, fa);
          mx('giroMuneca', g, cn);
          gn++;
          if (g > 95) {
            gx++;
            GC[cn] = (GC[cn] || 0) + 1;
          }
        }
        mx('giroCodo', tw(B['la' + s].quaternion, fa), cn);
        mx('giroHombro', tw(B['ua' + s].quaternion, ua), cn);
        mx(
          'desvMuneca',
          fa
            .clone()
            .applyQuaternion(B['ha' + s].quaternion)
            .angleTo(fa) * D,
          cn,
        );
        const sock = s === 'R' ? rig.weaponR : rig.weaponL;
        mx('puno', 2 * Math.acos(Math.min(1, Math.abs(sock.quaternion.w))) * D, cn);
        const k0 = W('ul' + s);
        const k1 = W('ll' + s);
        const k2 = W('ft' + s);
        const t1 = k1.clone().sub(k0).normalize();
        const t2 = k2.clone().sub(k1).normalize();
        mx('rodilla', t1.angleTo(t2) * D, cn);
        const fq = Q().setFromRotationMatrix(B['ft' + s].matrixWorld);
        const ff = V().set(0, 0, 1).applyQuaternion(fq);
        const an2 = Math.acos(Math.max(-1, Math.min(1, -ff.dot(t2)))) * D;
        mx('dorsiflex', 90 - an2, cn);
        mx('plantar', an2 - 90, cn);
        const toe = V()
          .set(0, -rig.J['ft' + s].y, 0.135)
          .applyQuaternion(fq)
          .add(k2);
        const heel = V()
          .set(0, -rig.J['ft' + s].y, -0.055)
          .applyQuaternion(fq)
          .add(k2);
        const lo = Math.min(toe.y, heel.y);
        if (!/death|knock|rise|getup/.test(cn)) {
          mx('penetra_cm', -lo * 100, cn);
        }
        const cp = toe.y < heel.y ? toe : heel;
        const pk = prev['c' + s];
        if (pk && lo < 0.02 && pk.lo < 0.02 && !/dash|hop/.test(cn)) {
          const q = pk.toe === toe.y < heel.y ? cp.distanceTo(pk.p) * 60 : 0;
          slip += q;
          ns++;
        }
        prev['c' + s] = { p: cp.clone(), lo, toe: toe.y < heel.y };
        for (const [k, x] of [
          ['h' + s, h],
          ['e' + s, b],
          ['k' + s, k1],
        ]) {
          const v = prev[k] ? x.clone().sub(prev[k]).multiplyScalar(60) : null;
          if (v && pv[k]) {
            (acc[k[0]] ||= []).push(v.distanceTo(pv[k]) * 60);
          }
          pv[k] = v;
          prev[k] = x.clone();
        }
      }
      const sp = new THREE.Euler().setFromQuaternion(
        B.spine.quaternion.clone().multiply(B.chest.quaternion),
        'YXZ',
      );
      mx('torsoGiro', Math.abs(sp.y) * D, cn);
      mx(
        'columnaMax',
        Math.max(
          Math.abs(new THREE.Euler().setFromQuaternion(B.spine.quaternion, 'YXZ').y),
          Math.abs(new THREE.Euler().setFromQuaternion(B.chest.quaternion, 'YXZ').y),
        ) * D,
        cn,
      );
    }
  }
  const pc = (a, q) => (a ? a.sort((x, y) => x - y)[Math.floor(a.length * q)] | 0 : 0);
  console.log(
    name.padEnd(9),
    Object.entries(M)
      .map(([k, v]) => k + ' ' + v.toFixed(0) + (det ? '(' + bad[k] + ')' : ''))
      .join(' · '),
    '| muneca>95: ' + ((gx / gn) * 100).toFixed(1) + '%' + (det ? JSON.stringify(GC) : ''),
    '| patina',
    (slip / ns).toFixed(2),
    'm/s | acel p95/p99 mano',
    pc(acc.h, 0.95),
    pc(acc.h, 0.99),
    'codo',
    pc(acc.e, 0.95),
    pc(acc.e, 0.99),
    'rodilla',
    pc(acc.k, 0.95),
    pc(acc.k, 0.99),
    '|',
    ((us / nf) * 1000).toFixed(0),
    'us/cuadro',
  );
}
