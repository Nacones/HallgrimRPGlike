// Columna de una serpiente: el cuerpo pasa por donde pasó la cabeza, el cuello se levanta en curva y nada se dobla más de lo que da su grosor.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const table = (xs, ys) => (x) => {
  let i = 1;

  while (i < xs.length - 1 && xs[i] < x) {
    i++;
  }

  const f = Math.min(1, Math.max(0, (x - xs[i - 1]) / (xs[i] - xs[i - 1])));
  return ys[i - 1] + (ys[i] - ys[i - 1]) * f;
};

/** paso entre puntos del trazado, en metros */
const STEP = 0.35;
/** curva de lado a lado que queda dibujada en el suelo: metros por radián y amplitud */
const WAVE = 0.62;
const SWAY = 0.62;

/**
 * `n` huesos cada `seg` metros, el primero a `first` de la cabeza.
 * `xs`, `half`: medio alto del cuerpo según la distancia a la cabeza, para que apoye la panza en el suelo.
 */
export function createSpine({ n, seg, first, xs, half }) {
  const total = first + n * seg;
  const tall = table(xs, half);
  const max = Math.ceil(total / STEP) + 40;
  const pts = Array.from({ length: max }, () => V());
  const arc = new Float32Array(max);
  const lift = new Float32Array(max);
  const want = new Float32Array(max);
  const slip = [];
  const out = Array.from({ length: n + 1 }, () => V());
  const quat = Array.from({ length: n }, () => new THREE.Quaternion());
  const m4 = new THREE.Matrix4();
  const [a, b, c, d, t, u, x, y] = Array.from({ length: 8 }, () => V());
  let count = 0;
  let last = null;
  let lastCoil = false;

  /** punto del rastro a `s` metros de la cabeza, con la ese que dejó al reptar */
  function ground(trail, nose, s, calm, o) {
    const e = Math.max(0, (s - nose) / 0.2);
    const j = Math.min(trail.length - 2, Math.floor(e));
    const f = Math.min(e - j, 40);
    const p = trail[j];
    const q = trail[j + 1];
    o.set(p.x + (q.x - p.x) * f, 0, p.z + (q.z - p.z) * f);
    const k = SWAY * smooth(2, 8, s) * calm;

    if (k > 0.01) {
      const g = trail[Math.max(0, j - 4)];
      const h = trail[Math.min(trail.length - 1, j + 5)];
      const l = Math.hypot(g.x - h.x, g.z - h.z);

      // donde el rastro vuelve sobre sí mismo no hay lado: la ese se calma
      if (l > 0.3) {
        const w = Math.sin((p.w + (q.w - p.w) * Math.min(1, f)) * WAVE) * k * smooth(0.4, 1.5, l);
        o.x += ((g.z - h.z) / l) * w;
        o.z -= ((g.x - h.x) / l) * w;
      }
    }

    return o;
  }

  /** ablanda los codos: ningún tramo gira más de lo que permite el grosor */
  function relax(from, to, rounds, radius) {
    const limit = (STEP * STEP) / radius;

    for (let r = 0; r < rounds; r++) {
      for (let i = from; i < to; i++) {
        const p = pts[i];
        a.addVectors(pts[i - 1], pts[i + 1])
          .multiplyScalar(0.5)
          .sub(p);
        const l = a.length() * 2;

        if (l > limit) {
          p.addScaledVector(a, 1 - limit / l);
        }
      }
    }
  }

  return {
    points: out,
    quats: quat,
    tall,
    /**
     * `head`: posición · `face`: hacia dónde mira · `up`: su coronilla · `lifted`: altura sobre el suelo
     * `bow`: 0..1 recogida para atacar · `trail`, `nose`: rastro · `ring`: {r, a} si está enroscada · `sunk`: hundida
     */
    solve({ head, face, up, lifted, bow, trail, nose, ring, sunk, flat = false, dt, time }) {
      const high = Math.max(0, lifted);
      // el cuello sale del suelo más atrás cuanto más alta está la cabeza
      const from = Math.min(11, 3.4 + high * 1.45 + bow * 1.6);
      const at = (s, o) => {
        if (ring) {
          const w = ring.a - s / ring.r;
          return o.set(Math.sin(w) * ring.r, 0, Math.cos(w) * ring.r);
        }

        return ground(trail, nose, s, flat ? 0.5 : 1, o);
      };
      at(from, b);
      b.y = tall(from);
      at(from - 0.5, t);
      at(from + 0.5, u);
      t.sub(u).setY(0).normalize();
      const far = head.distanceTo(b);
      // si mira hacia su propio cuerpo, el cuello pasa por encima en vez de atravesarse
      u.subVectors(b, head).normalize();
      const against = smooth(0.25, -0.6, -face.dot(u) * 1);
      const m0 = 0.8 + far * (0.34 - 0.16 * against) + bow * 1.2;
      const m1 = far * 0.36 + bow * 1.5;
      c.copy(head).addScaledVector(face, -m0);
      c.y += against * 1.5 + bow * 0.9;
      d.copy(b).addScaledVector(t, m1);
      d.y += high * 0.18;
      const K = Math.max(8, Math.ceil((far * 1.25) / STEP));
      count = 0;

      for (let i = 0; i < K; i++) {
        const f = i / K;
        const g = 1 - f;
        pts[count++]
          .copy(head)
          .multiplyScalar(g * g * g)
          .addScaledVector(c, 3 * g * g * f)
          .addScaledVector(d, 3 * g * f * f)
          .addScaledVector(b, f * f * f);
      }

      for (let s = from; count < max; s += STEP) {
        at(s, pts[count]).y = tall(s);
        count++;
      }

      relax(2, Math.min(count - 1, K + 14), 10, 1.5);
      relax(K, count - 1, 3, 1.3);

      // apoya la panza y, donde el cuerpo se cruza, el tramo de delante pasa por encima
      let run = 0;

      for (let i = 0; i < count; i++) {
        run += i ? pts[i].distanceTo(pts[i - 1]) : 0;
        arc[i] = run;
        want[i] = 0;
      }

      const gap = Math.ceil(4.2 / STEP);
      const k = 1 - Math.exp(-dt * 9);

      if (!ring) {
        for (let i = 0; i < count; i += 1) {
          const r = tall(arc[i]);

          for (let j = i + gap; j < count && arc[j] < total; j += 2) {
            const q = tall(arc[j]);
            const near = (r + q) * 1.05;
            const l = Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z);

            if (l < near * 1.5) {
              const over = (r + q) * 0.96 * smooth(near * 1.5, near * 0.6, l) + q - pts[i].y;
              want[i] = Math.max(want[i], over);
            }
          }
        }
      }

      for (let i = 0; i < count; i++) {
        let s = 0;
        let w = 0;

        for (let j = -5; j <= 5; j++) {
          const g = 6 - Math.abs(j);
          s += (want[i + j] || 0) * g;
          w += g;
        }

        lift[i] += (Math.max(want[i] * 0.8, s / w) - lift[i]) * k;
      }

      for (let i = 1; i < count; i++) {
        const p = pts[i];
        p.y = Math.max(p.y, tall(arc[i])) + lift[i] * smooth(0, 1.2, arc[i]);
      }

      // huesos a distancias iguales sobre la curva: el cuerpo ni se estira ni se encoge
      let j = 0;
      run = 0;

      for (let i = 0; i <= n; i++) {
        const s = first + i * seg;

        for (;;) {
          const l = pts[j + 1] ? pts[j].distanceTo(pts[j + 1]) : 1e9;

          if (run + l >= s || j + 2 >= count) {
            out[i].lerpVectors(pts[j], pts[j + 1], Math.min(3, (s - run) / l));
            break;
          }

          run += l;
          j++;
        }

        // la punta de la cola nunca está quieta del todo
        const tip = smooth(n * 0.72, n, i);
        out[i].x += Math.sin(time * 2.1 - i * 0.5) * 0.22 * tip;
        out[i].z += Math.cos(time * 1.7 - i * 0.45) * 0.22 * tip;
      }

      // si el trazado cambia de golpe, llega al nuevo deslizándose
      if (last && dt > 0) {
        let jump = lastCoil !== !!ring ? 9 : 0;

        for (let i = 6; i < n; i += 4) {
          jump = Math.max(jump, out[i].distanceTo(last[i]));
        }

        const cut = jump > Math.max(0.9, 34 * dt);
        const fade = Math.exp(-dt * 6);

        for (let i = 0; i <= n; i++) {
          slip[i] ??= V();

          if (cut) {
            slip[i].subVectors(last[i], out[i]);
          }

          out[i].add(slip[i].multiplyScalar(fade * smooth(-1, 6, i)));
        }
      }

      // ningún hueso se dobla más de lo que da el lomo ni cambia de largo, venga de donde venga el trazado
      t.copy(face).negate();
      x.copy(out[0]);

      for (let i = 0; i <= n; i++) {
        const from = i ? out[i - 1] : head;
        const long = i ? seg : first;
        u.subVectors(i ? out[i] : x, from);
        u.normalize();
        const most = i < 6 ? 0.5 : i > n * 0.8 ? 0.55 : 0.4;
        const w = Math.acos(clamp(u.dot(t), -1, 1));

        if (w > most) {
          y.copy(u).addScaledVector(t, -u.dot(t));

          // media vuelta exacta: rodea por un lado, sin partirse
          if (y.lengthSq() < 1e-4) {
            y.set(t.z, 0.2, -t.x);
          }

          y.normalize();
          u.copy(t).multiplyScalar(Math.cos(most)).addScaledVector(y, Math.sin(most));
        }

        out[i].copy(from).addScaledVector(u, long);
        const low = tall(first + i * seg);

        // la panza no atraviesa el suelo: lo que no baja, lo avanza
        if (out[i].y < low && from.y >= low - 0.05) {
          const drop = clamp(from.y - low, 0, long);
          const side = Math.sqrt(long * long - drop * drop);
          y.set(u.x, 0, u.z);
          y.lengthSq() > 1e-5 ? y.normalize() : y.set(t.x, 0, t.z).normalize();
          out[i].set(from.x + y.x * side, from.y - drop, from.z + y.z * side);
        }

        t.subVectors(out[i], from).normalize();
      }

      last ??= out.map(() => V());
      lastCoil = !!ring;

      // el lomo sigue al cuello y busca el cielo poco a poco: sin giros bruscos sobre sí mismo
      u.copy(up);

      for (let i = 0; i < n; i++) {
        const p = i ? out[i - 1] : head;
        t.subVectors(p, out[i + 1]).normalize();
        u.addScaledVector(t, -u.dot(t)).normalize();
        a.copy(UP).addScaledVector(t, -t.y);
        const l = a.length();
        u.addScaledVector(a, 0.55 * l)
          .addScaledVector(t, -u.dot(t))
          .normalize();
        x.crossVectors(u, t).normalize();
        y.crossVectors(t, x);
        quat[i].setFromRotationMatrix(m4.makeBasis(x, y, t));
      }

      for (let i = 0; i <= n; i++) {
        last[i].copy(out[i]);

        if (sunk) {
          out[i].y -= sunk;
        }
      }

      return out;
    },
  };
}
