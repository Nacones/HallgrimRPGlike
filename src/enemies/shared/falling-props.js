// Rocas y espadas que caen del cielo: dos InstancedMesh por escena, sin asignar nada en combate.
import * as THREE from 'three';

const CAP = 48;
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const p = new THREE.Vector3();
const s = new THREE.Vector3();

function rockGeo() {
  const g = new THREE.IcosahedronGeometry(0.62, 2);
  const a = g.attributes.position;

  const h = (x, y, z) => {
    const v = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5;
    return v - Math.floor(v);
  };

  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i);
    const y = a.getY(i);
    const z = a.getZ(i);
    const k =
      0.86 +
      0.24 * h(Math.round(x * 3.1), Math.round(y * 3.1), Math.round(z * 3.1)) +
      0.07 * h(Math.round(x * 9), Math.round(y * 9), Math.round(z * 9));
    a.setXYZ(i, x * k, y * k * 0.86, z * k);
  }

  g.computeVertexNormals();
  return g;
}

function swordGeo() {
  // punta hacia -Y, clavada en y=0
  const P = [];

  const add = (w0, w1, t0, t1, y0, y1, c) => {
    const v = (w, t, y) => [
      [-w, y, 0],
      [0, y, t],
      [w, y, 0],
      [0, y, -t],
    ];
    const A = v(w0, t0, y0);
    const B = v(w1, t1, y1);

    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      P.push(...A[i], ...A[j], ...B[j], ...A[i], ...B[j], ...B[i]);
    }

    for (const Q of [A, B]) {
      P.push(...Q[0], ...Q[1], ...Q[2], ...Q[0], ...Q[2], ...Q[3]);
    }
  };

  add(0.005, 0.1, 0.003, 0.03, -0.25, 0.05);
  add(0.1, 0.125, 0.03, 0.035, 0.05, 1.55);
  add(0.34, 0.34, 0.05, 0.05, 1.55, 1.66);
  add(0.045, 0.04, 0.045, 0.04, 1.66, 2.1);
  add(0.09, 0.05, 0.08, 0.05, 2.1, 2.24);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

function starGeo() {
  const g = new THREE.IcosahedronGeometry(0.34, 1);
  const a = g.attributes.position;
  const D = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0.58, 0.58, 0.58],
    [-0.58, -0.58, -0.58],
    [0.58, -0.58, 0.58],
    [-0.58, 0.58, -0.58],
  ];

  for (let i = 0; i < a.count; i++) {
    p.fromBufferAttribute(a, i);
    const l = p.length();
    let k = 0;

    for (const d of D) {
      k = Math.max(k, (p.x * d[0] + p.y * d[1] + p.z * d[2]) / l);
    }

    p.multiplyScalar(0.8 + 1.5 * Math.max(0, k - 0.9) * 10);
    a.setXYZ(i, p.x, p.y, p.z);
  }

  g.computeVertexNormals();
  return g;
}

const SC = new WeakMap();

export function props(scene) {
  let o = SC.get(scene);

  if (o) {
    return o;
  }

  const mk = (geo, mat, name) => {
    const I = new THREE.InstancedMesh(geo, mat, CAP);
    I.name = name;
    I.count = 0;
    I.frustumCulled = false;
    I.castShadow = I.receiveShadow = true;
    I.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(I);
    return { I, L: Array.from({ length: CAP }, () => ({ on: false })) };
  };

  const K = {
    rock: mk(
      rockGeo(),
      new THREE.MeshStandardMaterial({
        color: 0x4a4d52,
        roughness: 0.95,
        flatShading: true,
      }),
      'foe_rocks',
    ),
    sword: mk(
      swordGeo(),
      new THREE.MeshStandardMaterial({
        color: 0x7c828c,
        roughness: 0.38,
        metalness: 0.85,
        flatShading: true,
        emissive: 0xff3b1a,
        emissiveIntensity: 0.12,
      }),
      'foe_swords',
    ),
    star: mk(
      starGeo(),
      new THREE.MeshStandardMaterial({
        color: 0x6a5a94,
        roughness: 0.35,
        flatShading: true,
        emissive: 0x6a34d8,
        emissiveIntensity: 0.42,
      }),
      'foe_stars',
    ),
  };
  o = {
    K,
    last: -1,
    drop(kind, x, z, delay, scale = 1) {
      const k = K[kind] || K.rock;
      const o = k.L.find((o) => !o.on);

      if (!o) {
        return null;
      }

      o.on = true;
      o.x = x;
      o.z = z;
      o.t = 0;
      o.d = delay;
      o.s = scale;
      o.a = Math.random() * 6.28;
      o.b = Math.random() * 6.28;
      o.stay = kind === 'sword' ? 1.5 : 0.0;
      return o;
    },
    // lo llama el motor una vez por fotograma
    update(time, dt) {
      if (time === this.last) {
        return;
      }

      this.last = time;

      for (const n in K) {
        const { I, L } = K[n];
        let c = 0;

        for (let i = 0; i < CAP; i++) {
          const o = L[i];

          if (!o.on) {
            continue;
          }

          o.t += dt;
          const u = o.t - o.d;
          const f = Math.min(0.55, o.d);

          if (u > o.stay + 0.35) {
            o.on = false;
            continue;
          }

          if (u < -f) {
            continue;
          }

          let y = 0;

          if (u < 0) {
            const w = -u / f;
            y = (w * w * 0.35 + w * 0.65) * 15;
          } else if (u > o.stay) {
            y = n === 'sword' ? -(u - o.stay) * 5.5 * o.s : 0;
          }

          if (n !== 'sword') {
            const k = u > 0 ? Math.max(0.001, 1 - u / 0.35) : 1;
            q.setFromEuler(e.set(o.a + o.t * 4 * (u < 0), o.b, o.t * 3 * (u < 0)));
            s.setScalar(o.s * k * 1.25);
            p.set(o.x, y + 0.45 * o.s * k, o.z);
          } else {
            q.setFromEuler(e.set(Math.sin(o.a) * 0.1, o.b, Math.cos(o.a) * 0.1));
            s.setScalar(o.s);
            p.set(o.x, y, o.z);
          }

          I.setMatrixAt(c++, m.compose(p, q, s));
        }

        I.count = c;
        I.visible = c > 0;

        if (c) {
          I.instanceMatrix.needsUpdate = true;
        }
      }
    },
    clear() {
      for (const n in K) {
        for (const o of K[n].L) {
          o.on = false;
        }

        K[n].I.count = 0;
        K[n].I.visible = false;
      }
    },
    show(b) {
      for (const n in K) {
        K[n].I.visible = b;
        K[n].I.count = b ? 1 : 0;

        if (b) {
          K[n].I.setMatrixAt(0, m.makeTranslation(0, -30, 0));
        }
      }
    },
  };
  SC.set(scene, o);
  o.show(false);
  return o;
}
