// Restos sueltos: cráneos, huesos, cascos de vasija y piedras. Ruedan cuando alguien los pisa y salen volando con los golpes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hull } from '../room-geometry.js';
import { body, kick, move } from './rigid.js';

const MAX = 26; // de cada forma
const rnd = (a, b) => a + Math.random() * (b - a);

const paint = (g, c) => {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);

  for (let i = 0; i < n; i++) {
    a.set(c, i * 3);
  }

  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};

const B = [0.5, 0.42, 0.29];
const SHAPES = {
  craneo: {
    r: 0.12,
    make: () =>
      mergeGeometries([
        paint(new THREE.SphereGeometry(0.12, 9, 7).scale(0.86, 0.92, 1.08), B),
        paint(new THREE.BoxGeometry(0.1, 0.07, 0.08).translate(0, -0.085, 0.075), B),
        ...[-1, 1].map((s) =>
          paint(
            new THREE.SphereGeometry(0.03, 5, 4).translate(s * 0.042, -0.01, 0.105),
            [0.02, 0.015, 0.01],
          ),
        ),
      ]),
  },
  hueso: {
    r: 0.045,
    make: () =>
      mergeGeometries([
        paint(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 5).rotateX(Math.PI / 2), B),
        ...[-1, 1].flatMap((s) =>
          [-1, 1].map((e) =>
            paint(new THREE.SphereGeometry(0.034, 5, 4).translate(e * 0.02, 0, s * 0.17), B),
          ),
        ),
      ]),
  },
  piedra: {
    r: 0.1,
    make: () =>
      paint(
        hull([
          [-0.12, -0.07, -0.08],
          [0.11, -0.08, -0.06],
          [0.08, -0.07, 0.1],
          [-0.09, -0.06, 0.09],
          [-0.06, 0.09, -0.05],
          [0.07, 0.07, -0.02],
          [0.0, 0.08, 0.07],
        ]),
        [0.2, 0.18, 0.165],
      ),
  },
  casco: {
    r: 0.08,
    make: () =>
      paint(
        new THREE.SphereGeometry(0.17, 5, 3, 0, 1.3, 1.1, 0.75).translate(-0.1, -0.03, -0.08),
        [0.36, 0.17, 0.09],
      ),
  },
};
const MIX = {
  norte: { craneo: 6, hueso: 12, piedra: 12, casco: 4 },
  arena: { craneo: 3, hueso: 4, piedra: 10, casco: 18 },
  annwn: { craneo: 6, hueso: 10, piedra: 12, casco: 0 },
};

export function createDebris(scene) {
  const kinds = {};
  let area = null;
  let cols = [];
  let sfx = null;
  let clack = 0;
  const m = new THREE.Matrix4();
  const eu = new THREE.Euler();
  const ax = new THREE.Vector3();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: 2 });
  mat.name = 'restos';

  for (const id in SHAPES) {
    const g = SHAPES[id].make();
    g.computeBoundingBox();
    const h = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const im = new THREE.InstancedMesh(g, mat, MAX);
    im.name = 'restos_' + id;
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    im.visible = false;
    im.count = 0;
    scene.add(im);
    kinds[id] = { im, r: SHAPES[id].r, h, list: [] };
  }

  function enter(d, colliders) {
    const land =
      d && !d.open && !d.vacio ? { 1: 'norte', 2: 'arena', 3: 'annwn' }[d.act ?? 1] : null;
    area = land ? { hx: d.hx + 0.3, hz: d.hz + 0.3 } : null;
    cols = colliders || [];

    for (const id in kinds) {
      const k = kinds[id];
      const n = land ? MIX[land][id] : 0;
      k.list.length = 0;
      k.im.count = n;
      k.im.visible = n > 0;

      for (let i = 0; i < n; i++) {
        const b = body(k.h.clone());
        b.s = rnd(0.8, 1.25);
        b.h.multiplyScalar(b.s);
        b.q.setFromEuler(eu.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)));

        for (let t = 0; t < 12; t++) {
          b.p.set(rnd(-d.hx + 0.4, d.hx - 0.4), k.r + 0.05, rnd(-d.hz + 0.4, d.hz - 0.4));

          if (!cols.some((c) => Math.hypot(c.x - b.p.x, c.z - b.p.z) < c.r + 0.2)) {
            break;
          }
        }

        k.list.push(b);
      }
    }
  }

  /** golpe seco en un punto: levanta los restos de alrededor */
  function blast(x, z, r = 2.5, f = 4) {
    if (!area) {
      return;
    }

    for (const id in kinds) {
      for (const b of kinds[id].list) {
        const dx = b.p.x - x;
        const dz = b.p.z - z;
        const l = Math.hypot(dx, dz);

        if (l < r) {
          const k = f * (1 - l / r) * rnd(0.6, 1.2);
          kick(b, (dx / (l + 0.1)) * k, k * rnd(0.5, 1), (dz / (l + 0.1)) * k, 1.4);
        }
      }
    }
  }

  function update(dt, bodies) {
    if (!area) {
      return;
    }

    dt = Math.min(dt, 1 / 30);
    clack -= dt;

    for (const id in kinds) {
      const k = kinds[id];
      let moved = false;

      k.list.forEach((b, i) => {
        // quien pasa por encima lo patea
        for (const o of bodies) {
          const dx = b.p.x - o.x;
          const dz = b.p.z - o.z;
          const R = o.r + k.r;
          const l2 = dx * dx + dz * dz;

          if (l2 < R * R && b.p.y < 0.6 && o.v > 0.6) {
            const l = Math.sqrt(l2) + 0.001;
            const f = Math.min(5, o.v) * rnd(0.35, 0.7);
            b.v.set(0, 0, 0);
            kick(b, (dx / l) * f + o.vx * 0.35, rnd(0.3, 1), (dz / l) * f + o.vz * 0.35);

            if (clack < 0) {
              clack = 0.16;
              sfx?.(id === 'casco' ? 'shatter' : 'footstep_stone', b.p, {
                vol: 0.16,
                pitch: rnd(1.3, 1.8),
              });
            }
          }
        }

        if (!b.awake) {
          return;
        }

        moved = true;
        move(b, dt, area, cols);
        k.im.setMatrixAt(i, m.compose(b.p, b.q, ax.setScalar(b.s)));
      });

      if (moved) {
        k.im.instanceMatrix.needsUpdate = true;
      }
    }
  }

  return {
    enter,
    blast,
    update,
    set sfx(f) {
      sfx = f;
    },
    get awake() {
      return Object.values(kinds).reduce((n, k) => n + k.list.filter((b) => b.awake).length, 0);
    },
  };
}
