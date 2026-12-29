// HALLGRIM — utilidades de geometría de la sala (bloques mellados, cuernos, acumulador por material y sector).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7;

const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const R = (a, b) => a + rnd() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const sm = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const setSeed = (s) => {
  seed = s;
};

// ───────────────────────── geometría ─────────────────────────
function h3(x, y, z) {
  let n = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vn(x, y, z) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  let fx = x - i;
  let fy = y - j;
  let fz = z - k;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return (
    L(
      L(L(h3(i, j, k), h3(i + 1, j, k), fx), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), fx), fy),
      L(
        L(h3(i, j, k + 1), h3(i + 1, j, k + 1), fx),
        L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), fx),
        fy,
      ),
      fz,
    ) *
      2 -
    1
  );
}

// bloque biselado y mellado; taper estrecha la parte superior
function block(w, h, d, { b = 0.06, amp = 0.03, taper = 0, step = 0.55 } = {}) {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  b = Math.min(b, hw * 0.45, hh * 0.45, hd * 0.45);

  const ax = (e) => {
    const n = Math.max(1, Math.round((2 * e - 2 * b) / step));
    const a = [-e];

    for (let i = 0; i <= n; i++) {
      a.push(-e + b + ((2 * e - 2 * b) * i) / n);
    }

    a.push(e);
    return a;
  };

  const A = [ax(hw), ax(hh), ax(hd)];
  const H = [hw, hh, hd];
  const pos = [];
  const off = R(0, 50);

  const vert = (p) => {
    const q = [0, 0, 0];
    let out = 0;
    let l = 0;

    for (let i = 0; i < 3; i++) {
      const inner = clamp(p[i], -H[i] + b, H[i] - b);
      q[i] = p[i] - inner;

      if (Math.abs(q[i]) > 1e-6) {
        out++;
      }

      l += q[i] * q[i];
    }

    l = Math.sqrt(l) || 1;
    const r = p.map((v, i) => v - q[i] + (q[i] / l) * b);
    let [x, y, z] = r;

    if (out > 1) {
      const c = Math.max(0, vn(x * 2.6 + off, y * 2.6, z * 2.6) - 0.12) * b * 3.2;
      x -= Math.sign(q[0]) * c;
      y -= Math.sign(q[1]) * c;
      z -= Math.sign(q[2]) * c;
    }

    const nx = vn(x * 1.7 + off, y * 1.7, z * 1.7);
    const ny = vn(x * 1.7, y * 1.7 + off, z * 1.7);
    const nz = vn(x * 1.7, y * 1.7, z * 1.7 + off);
    x += nx * amp;
    y += ny * amp;
    z += nz * amp;
    const t = 1 - (taper * (y + hh)) / h;
    return [x * t, y, z * t];
  };

  for (let a = 0; a < 3; a++) {
    for (const s of [-1, 1]) {
      const u = (a + 1) % 3;
      const v = (a + 2) % 3;
      const U = A[u];
      const W = A[v];

      for (let i = 0; i < U.length - 1; i++) {
        for (let j = 0; j < W.length - 1; j++) {
          const P = (ii, jj) => {
            const p = [0, 0, 0];
            p[a] = s * H[a];
            p[u] = U[ii];
            p[v] = W[jj];
            return vert(p);
          };

          const p00 = P(i, j);
          const p10 = P(i + 1, j);
          const p11 = P(i + 1, j + 1);
          const p01 = P(i, j + 1);

          if (s > 0) {
            pos.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
          } else {
            pos.push(...p00, ...p11, ...p10, ...p00, ...p01, ...p11);
          }
        }
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const hull = (pts) => new ConvexGeometry(pts.map((p) => V3(...p)));

function horn(pts, r0, r1, rad = 7, seg = 10) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)));
  const g = new THREE.TubeGeometry(c, seg, 1, rad, false);
  const p = g.attributes.position;
  const q = V3(0, 0, 0);

  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    c.getPointAt(t, q);
    const r = r0 + (r1 - r0) * t;

    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      p.setXYZ(
        k,
        q.x + (p.getX(k) - q.x) * r,
        q.y + (p.getY(k) - q.y) * r,
        q.z + (p.getZ(k) - q.z) * r,
      );
    }
  }

  return g;
}

const xf = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(
    V3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    V3(s, s, s),
  );

// acumula geometría por material y sector (~13x13 m) para que el frustum culling descarte lo que no se ve
function Bag() {
  const bins = new Map();
  return {
    add(key, g, m, { tint = 1, smooth = false, tile = 3, grime = true, sec } = {}) {
      if (g.index) {
        g = g.toNonIndexed();
      }

      if (m) {
        g.applyMatrix4(m);
      }

      if (!smooth) {
        g.computeVertexNormals();
      }

      const p = g.attributes.position;
      const n = g.attributes.normal;
      const own = g.attributes.color;
      const N = p.count;
      const uv = new Float32Array(N * 2);
      const col = new Float32Array(N * 3);
      const ou = rnd();
      const ov = rnd();
      const T = typeof tint === 'number' ? [tint, tint, tint] : tint;
      let sx = 0;
      let sz = 0;

      for (let i = 0; i < N; i += 3) {
        const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2));
        const ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2));
        const nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));

        for (let k = i; k < i + 3; k++) {
          const x = p.getX(k);
          const y = p.getY(k);
          const z = p.getZ(k);
          sx += x;
          sz += z;
          const u = ny >= nx && ny >= nz ? x : nx >= nz ? z : x;
          const v = ny >= nx && ny >= nz ? z : y;
          uv[k * 2] = u / tile + ou;
          uv[k * 2 + 1] = v / tile + ov;
          let a = 1;

          if (grime) {
            a =
              (0.45 + 0.55 * sm(-0.05, 0.85, y)) *
              (0.86 + 0.28 * (vn(x * 0.7, y * 1.6, z * 0.7) * 0.5 + 0.5));
          }

          col[k * 3] = T[0] * a * (own ? own.getX(k) : 1);
          col[k * 3 + 1] = T[1] * a * (own ? own.getY(k) : 1);
          col[k * 3 + 2] = T[2] * a * (own ? own.getZ(k) : 1);
        }
      }

      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const s =
        sec ??
        clamp(((sx / N + 20) * 0.075) | 0, 0, 2) + 3 * clamp(((sz / N + 20) * 0.075) | 0, 0, 2);
      const id = key + '|' + s;
      let list = bins.get(id);

      if (!list) {
        bins.set(id, (list = []));
      }

      list.push(g);
    },
    build(scene, mats, cfg = {}) {
      for (const [id, list] of bins) {
        const k = id.split('|')[0];
        const g = mergeGeometries(list, false);
        list.forEach((x) => x.dispose());
        g.computeBoundingSphere();
        const mesh = new THREE.Mesh(g, mats[k]);
        mesh.name = 'room_' + id;
        const c = cfg[k] || {};

        if (c.cast !== false) {
          mesh.layers.enable(5);
        }

        mesh.receiveShadow = c.recv !== false;
        mesh.matrixAutoUpdate = false;
        scene.add(mesh);
      }
    },
  };
}

export { V3, rnd, R, clamp, sm, vn, block, hull, horn, xf, Bag };
