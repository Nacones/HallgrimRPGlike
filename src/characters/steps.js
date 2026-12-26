// PASOS: los pies pisan en el mundo durante un gesto. Un pie apoyado no se mueve; solo cambia de sitio dando un paso.
import { OFF } from './rig.js';

const { sin, cos, min, max, hypot, atan2, PI } = Math;
const clamp = (x, a, b) => min(b, max(a, x));
const wrap = (a) => atan2(sin(a), cos(a));
const LATE = 0.36; // cuánto puede quedar atrás un pie antes de dar un paso por su cuenta

/** Pasos en el mundo. Un pie apoyado no se mueve aunque el cuerpo avance o gire; solo cambia de sitio dando un paso. */
export class Stepper {
  constructor(rig) {
    this.rig = rig;
    this.on = false;
    this.feet = [0, 1].map(() => ({
      x: 0,
      z: 0,
      y: 0,
      yaw: 0,
      pitch: 0,
      x0: 0,
      z0: 0,
      y0: 0,
      p0: 0,
      step: null,
      next: 0,
      tx: 0,
      tz: 0,
      land: 1,
    }));
  }
  /** empieza en el sitio donde se ven los pies ahora mismo */
  begin(clip, O) {
    const { root, scale, st } = this.rig;
    const c = cos(root.rotation.y);
    const s = sin(root.rotation.y);

    for (let i = 0; i < 2; i++) {
      const f = this.feet[i];
      const o = i ? OFF.fL : OFF.fR;
      const a = i ? OFF.aL : OFF.aR;
      const K = st[i ? 'L' : 'R'];
      // si venía de otro gesto se conserva el pie tal cual; si no, se recoge la corrección del apoyo
      if (!this.on) {
        O[o] += (c * K.ox - s * K.oz) / scale;
        O[o + 2] += (s * K.ox + c * K.oz) / scale;
        O[a + 1] += K.or;
        f.x = root.position.x + (c * O[o] + s * O[o + 2]) * scale;
        f.z = root.position.z + (c * O[o + 2] - s * O[o]) * scale;
        f.y = O[o + 1];
        f.pitch = O[a];
        f.yaw = O[a + 1];
      }

      K.ox = K.oz = K.or = K.li = 0;
      K.lk = K.cool = 0;
      // sin pasos propios vuelve a la guardia si quedó lejos; con ellos, espera su turno donde está
      const h = clip.steps.home[i];
      const wx = (f.x - root.position.x) / scale;
      const wz = (f.z - root.position.z) / scale;
      const own = (i ? clip.steps.L : clip.steps.R).length > 0;
      f.tx = own ? c * wx - s * wz : h[0];
      f.tz = own ? s * wx + c * wz : h[1];
      f.next = 0;
      f.land = 1;

      if (f.y > 0.03) {
        // lo pilla en el aire: aterriza cuanto antes
        const q = (i ? clip.steps.L : clip.steps.R)[0];
        this.lift(f, q && q[0] < 0.07 ? q : [0, 0.11, h[0], h[1], 0]);

        if (q && q[0] < 0.07) {
          f.next = 1;
        }
      } else {
        f.step = null;
      }
    }

    this.on = true;
    this.dx = this.dz = 0;
    this.px = root.position.x;
    this.pz = root.position.z;
  }
  end() {
    this.on = false;
  }
  lift(f, q, t = q[0]) {
    f.step = { t0: t, t1: max(q[1], t + 0.09), h: q[4] ?? 0.09 };
    f.x0 = f.x;
    f.z0 = f.z;
    f.y0 = f.y;
    f.p0 = f.pitch;
    f.tx = q[2];
    f.tz = q[3];
  }
  apply(clip, t, S, dt) {
    const { root, scale } = this.rig;
    const c = cos(root.rotation.y);
    const s = sin(root.rotation.y);
    const px = root.position.x;
    const pz = root.position.z;

    // cambio de sala o salto brusco: los pies viajan con el cuerpo
    const jx = px - this.px;
    const jz = pz - this.pz;

    if (hypot(jx, jz) > 1.5) {
      for (const f of this.feet) {
        f.x += jx;
        f.z += jz;
        f.x0 += jx;
        f.z0 += jz;
      }

      this.px = px;
      this.pz = pz;
    }

    // zancada: con la velocidad de ahora se sabe cuánto avanzará el cuerpo, y el pie cae donde hará falta
    const L = clip.lunge;

    if (L && dt > 1e-4) {
      const v = stride(t, L[0], L[1]);

      if (v > 1) {
        this.dx = (px - this.px) / dt / v;
        this.dz = (pz - this.pz) / dt / v;
      }
    }

    this.px = px;
    this.pz = pz;

    for (let i = 0; i < 2; i++) {
      const f = this.feet[i];
      const other = this.feet[1 - i];
      const list = i ? clip.steps.L : clip.steps.R;
      const o = i ? OFF.fL : OFF.fR;
      const a = i ? OFF.aL : OFF.aR;
      const q = list[f.next];

      if (q && t >= q[0]) {
        this.lift(f, q, t);
        f.next++;
      }

      let gx = px + (c * f.tx + s * f.tz) * scale;
      let gz = pz + (c * f.tz - s * f.tx) * scale;

      if (f.step && L && f.step.t1 < L[1]) {
        const k = travelled(max(t, f.step.t1), L[0], L[1]);
        // en el aire apunta al sitio final, sin pasar del largo de la pierna al caer
        const now = travelled(t, L[0], L[1]);
        const ax = gx - px + this.dx * (1 - k);
        const az = gz - pz + this.dz * (1 - k);
        const m = min(1, (0.78 * scale) / (hypot(ax, az) || 1));
        gx = px + this.dx * (k - now) + ax * m;
        gz = pz + this.dz * (k - now) + az * m;
      }

      if (!f.step && !other.step && (!q || q[0] - t > 0.05) && hypot(gx - f.x, gz - f.z) > LATE) {
        this.lift(f, [t, t + 0.15, f.tx, f.tz, 0.06], t);
      }

      let pitch = S[a];
      const yaw = S[a + 1];

      if (f.step) {
        const u = clamp((t - f.step.t0) / (f.step.t1 - f.step.t0), 0, 1);
        // el pie sale con decisión y frena al llegar
        const e = u * u * (3 - 2 * u) * 0.55 + (1 - (1 - u) ** 2.2) * 0.45 * min(1, u * 3);
        f.x = f.x0 + (gx - f.x0) * e;
        f.z = f.z0 + (gz - f.z0) * e;
        const d = min(1, hypot(gx - f.x0, gz - f.z0) / 0.45);
        f.y = f.y0 * (1 - u) ** 2 + f.step.h * d * sin(PI * u ** 0.85);
        // despega la punta al final, aterriza con el talón
        pitch += (0.75 * (1 - u) ** 1.5 * sin(PI * min(1, u * 1.6 + 0.12)) - 0.26 * u * u) * d;
        pitch = f.p0 + (pitch - f.p0) * min(1, u * 5);

        if (u >= 1) {
          f.step = null;
          f.land = 0;
          f.y = 0;

          if (d > 0.6) {
            this.onLand?.();
          }
        }
      } else {
        f.land = min(1, f.land + dt * 14);
        f.y *= Math.exp(-dt * 30);
        pitch -= 0.26 * (1 - f.land);
      }

      f.pitch += (pitch - f.pitch) * (1 - Math.exp(-dt * 60));
      f.yaw += wrap(yaw - f.yaw) * (1 - Math.exp(-dt * 22));
      const wx = (f.x - px) / scale;
      const wz = (f.z - pz) / scale;
      S[o] = c * wx - s * wz;
      S[o + 1] = f.y;
      S[o + 2] = s * wx + c * wz;
      S[a] = f.pitch;
      S[a + 1] = f.yaw;
    }
  }
}

/** Velocidad (en fracciones de la distancia por segundo) de una zancada con arranque y frenada suaves. */
export const stride = (t, t0, t1) => {
  const u = (t - t0) / (t1 - t0);
  return u <= 0 || u >= 1 ? 0 : (30 * u * u * (1 - u) * (1 - u)) / (t1 - t0);
};

/** Parte del camino ya recorrida (0..1) en esa zancada. */
export const travelled = (t, t0, t1) => {
  const u = clamp((t - t0) / (t1 - t0), 0, 1);
  return u * u * u * (10 - 15 * u + 6 * u * u);
};
