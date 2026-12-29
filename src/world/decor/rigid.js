// Cuerpos rígidos ligeros: cajas que caen, giran, resbalan y se quedan quietas sobre el suelo. Chocan con el suelo, los muros y las
// columnas, no entre sí: para tablas, cascos y huesos nadie lo nota, y cuesta microsegundos.
import * as THREE from 'three';

const G = 17;
const MU = 0.55;
const r = new THREE.Vector3();
const iw = new THREE.Vector3();
const t = new THREE.Vector3();
const u = new THREE.Vector3();
const dq = new THREE.Quaternion();
const cq = new THREE.Quaternion();

/** `half`: medias medidas de su caja; `p` es el centro */
export const body = (half) => ({
  p: new THREE.Vector3(),
  v: new THREE.Vector3(),
  w: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  h: half,
  /** inversa de la inercia por eje, con masa 1 */
  i: new THREE.Vector3(
    3 / (half.y ** 2 + half.z ** 2 + 4e-4),
    3 / (half.x ** 2 + half.z ** 2 + 4e-4),
    3 / (half.x ** 2 + half.y ** 2 + 4e-4),
  ),
  R: Math.hypot(half.x, half.y, half.z),
  still: 0,
  awake: true,
});

/** I⁻¹·a en ejes del mundo */
const spin = (b, a, out) => {
  cq.copy(b.q).conjugate();
  return out.copy(a).applyQuaternion(cq).multiply(b.i).applyQuaternion(b.q);
};

function impulse(b, x, y, z) {
  b.v.x += x;
  b.v.y += y;
  b.v.z += z;
  t.set(r.y * z - r.z * y, r.z * x - r.x * z, r.x * y - r.y * x);
  b.w.add(spin(b, t, iw));
}

/** empujón en el centro con giro al azar */
export function kick(b, x, y, z, turn = 1) {
  b.v.x += x;
  b.v.y += y;
  b.v.z += z;
  const k = (Math.hypot(x, y, z) * turn) / (b.R + 0.08);
  b.w.x += (Math.random() - 0.5) * k;
  b.w.y += (Math.random() - 0.5) * k;
  b.w.z += (Math.random() - 0.5) * k;
  b.awake = true;
  b.still = 0;
}

/** avanza un cuerpo; devuelve la fuerza del choque más fuerte de este paso */
export function move(b, dt, area, cols) {
  b.v.y -= G * dt;
  b.p.addScaledVector(b.v, dt);
  const s = b.w.length();

  if (s > 0.01) {
    const k = s > 26 ? 26 / s : 1;
    b.w.multiplyScalar(k);
    b.q.premultiply(dq.setFromAxisAngle(u.copy(b.w).divideScalar(s * k), s * k * dt)).normalize();
  }

  let hit = 0;

  if (b.p.y < b.R + 0.02) {
    let deep = 0;
    let n = 0;

    // despacio y en contacto se repasa varias veces: así se asienta en vez de temblar
    const turns = b.v.lengthSq() < 1.5 ? 32 : 8;

    for (let k = 0; k < turns; k++) {
      const c = k & 7;

      r.set(c & 1 ? b.h.x : -b.h.x, c & 2 ? b.h.y : -b.h.y, c & 4 ? b.h.z : -b.h.z);
      r.applyQuaternion(b.q);
      const y = b.p.y + r.y;

      if (y > 0.006) {
        continue;
      }

      n += k < 8 ? 1 : 0;
      deep = Math.max(deep, -y);
      const vx = b.v.x + b.w.y * r.z - b.w.z * r.y;
      const vy = b.v.y + b.w.z * r.x - b.w.x * r.z;
      const vz = b.v.z + b.w.x * r.y - b.w.y * r.x;

      if (vy >= 0) {
        continue;
      }

      hit = Math.max(hit, -vy);
      t.set(-r.z, 0, r.x);
      const kn = 1 + t.dot(spin(b, t, iw));
      const jn = (-(1 + (vy < -1.2 ? 0.28 : 0)) * vy) / kn;
      const vt = Math.hypot(vx, vz);
      let fx = 0;
      let fz = 0;

      if (vt > 1e-4) {
        const x = vx / vt;
        const z = vz / vt;
        t.set(r.y * z, r.z * x - r.x * z, -r.y * x);
        const jt = Math.min(MU * jn, vt / (1 + t.dot(spin(b, t, iw))));
        fx = -x * jt;
        fz = -z * jt;
      }

      impulse(b, fx, jn, fz);
    }

    b.p.y += Math.max(0, deep - 0.006);

    if (n) {
      // con tres esquinas apoyadas y sin prisa ya no rebota: se asienta
      const calm = n > 2 && b.v.lengthSq() < 0.5 && b.w.lengthSq() < 9;
      const f = Math.exp(-dt * (calm ? 14 : 2.2));
      b.w.multiplyScalar(f);
      b.v.x *= f;
      b.v.z *= f;
    }

    // apoyado y casi quieto un rato: se duerme y deja de costar
    b.still = n && b.v.lengthSq() < 0.09 && b.w.lengthSq() < 2.2 ? b.still + dt : 0;

    if (b.still > 0.3) {
      b.awake = false;
      b.v.set(0, 0, 0);
      b.w.set(0, 0, 0);
    }
  }

  if (Math.abs(b.p.x) > area.hx) {
    b.p.x = Math.sign(b.p.x) * area.hx;
    b.v.x *= -0.35;
  }

  if (Math.abs(b.p.z) > area.hz) {
    b.p.z = Math.sign(b.p.z) * area.hz;
    b.v.z *= -0.35;
  }

  for (const c of cols) {
    const dx = b.p.x - c.x;
    const dz = b.p.z - c.z;
    const R = c.r + 0.04;
    const l2 = dx * dx + dz * dz;

    if (l2 < R * R && l2 > 1e-6 && b.p.y < (c.h ?? 3)) {
      const l = Math.sqrt(l2);
      b.p.x = c.x + (dx / l) * R;
      b.p.z = c.z + (dz / l) * R;
      const n = (b.v.x * dx + b.v.z * dz) / l;

      if (n < 0) {
        b.v.x -= (1.3 * n * dx) / l;
        b.v.z -= (1.3 * n * dz) / l;
      }
    }
  }

  return hit;
}
