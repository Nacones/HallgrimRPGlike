// La mesa larga de La Víspera: nueve cuencos en fila. Los llenos tienen luz dentro.
import * as THREE from 'three';
import { Bag, block, setSeed, xf } from '../world/room-geometry.js';
import { BOWLS } from './memories.js';

const AT = [-5.7, 2.1, Math.PI / 2 - 0.08];
const SIZE = 0.86;

export function createTable(X, { open, bowls }) {
  const { P, V, scene, room } = X;
  const g = new THREE.Group();
  g.name = 'mesa_larga';
  g.visible = false;
  g.position.set(AT[0], 0, AT[1]);
  g.rotation.y = AT[2];
  g.scale.setScalar(SIZE);
  scene.add(g);
  const bag = Bag();
  setSeed(91);
  // tablones desparejos sobre dos caballetes
  [-0.36, 0, 0.36].forEach((z, i) =>
    bag.add(
      'wood',
      block(4.7 - (i % 2) * 0.16, 0.13, 0.34, { b: 0.03, amp: 0.025 }),
      xf((i - 1) * 0.05, 0.94, z, 0, 0, (i - 1) * 0.004),
      { tint: 1 + (i - 1) * 0.12 },
    ),
  );

  for (const x of [-1.65, 1.65]) {
    bag.add('wood', block(0.17, 0.12, 1.02, { b: 0.02, amp: 0.015 }), xf(x, 0.82, 0), {});

    for (const s of [-1, 1]) {
      bag.add(
        'wood',
        block(0.13, 0.9, 0.13, { b: 0.02, amp: 0.015 }),
        xf(x, 0.41, s * 0.36, 0, s * 0.2, 0),
        { tint: 0.9 },
      );
    }
  }

  for (const z of [-1.05, 1.05]) {
    bag.add('wood', block(4.1, 0.1, 0.36, { b: 0.03, amp: 0.02 }), xf(0, 0.48, z), { tint: 0.92 });

    for (const x of [-1.6, 1.6]) {
      bag.add('wood', block(0.12, 0.46, 0.28, { b: 0.02, amp: 0.01 }), xf(x, 0.22, z), {});
    }
  }

  bag.build(g, room.mats);
  const clay = new THREE.MeshStandardMaterial({ color: 0x7d5a42, roughness: 0.82, side: 2 });
  const bowl = new THREE.LatheGeometry(
    [
      [0.02, 0],
      [0.09, 0.005],
      [0.17, 0.06],
      [0.2, 0.13],
      [0.182, 0.13],
      [0.14, 0.065],
      [0.02, 0.03],
    ].map((p) => new THREE.Vector2(...p)),
    18,
  );
  const cups = new THREE.InstancedMesh(bowl, clay, BOWLS.length);
  const light = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.155, 18).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    BOWLS.length,
  );
  const m4 = new THREE.Matrix4();
  BOWLS.forEach((_, i) => {
    const x = -1.92 + i * 0.48;
    const z = i % 2 ? 0.15 : -0.13;
    cups.setMatrixAt(i, m4.makeTranslation(x, 1.0, z));
    light.setMatrixAt(i, m4.makeTranslation(x, 1.1, z));
  });
  g.add(cups, light);
  g.traverse((o) => {
    if (o.isMesh) {
      o.layers.disable(5);
      o.castShadow = o.receiveShadow = o !== light;
      o.userData.keep = true;
    }
  });
  const on = new THREE.Color(0xffb45c).multiplyScalar(2.2);
  const off = new THREE.Color(0x120d0c);
  const c = new THREE.Color();
  let here = false;
  const solid = [-1.6, -0.8, 0, 0.8, 1.6].map((u) => ({
    x: AT[0] + Math.cos(AT[2]) * u,
    z: AT[1] - Math.sin(AT[2]) * u,
    r: 0.7,
  }));

  return {
    enters(v) {
      g.visible = here = v;

      if (v) {
        room.colliders.push(...solid);
      }
    },
    near: () =>
      here && solid.some((s) => Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 2.3)
        ? { p: V(AT[0], 2, AT[1]), l: 'La mesa larga', f: open }
        : null,
    update(t) {
      if (!here) {
        return;
      }

      const full = bowls();
      BOWLS.forEach((b, i) =>
        light.setColorAt(
          i,
          full.includes(b.id) ? c.copy(on).multiplyScalar(0.85 + 0.15 * Math.sin(t * 2 + i)) : off,
        ),
      );
      light.instanceColor.needsUpdate = true;
    },
    ver(v) {
      g.visible = v;
    },
  };
}
