// Trazado de suelos: sillería a rompejuntas, caminos procesionales, medallones de dovelas y cenefas. Devuelve polígonos; las juntas son finas y biseladas.
import * as THREE from 'three';
import { R, rnd } from './room-geometry.js';

const TAU = Math.PI * 2;

/** recorta un polígono convexo por el semiplano n·p >= k */
export function cut(P, nx, nz, k) {
  const o = [];

  for (let i = 0; i < P.length; i++) {
    const a = P[i];
    const b = P[(i + 1) % P.length];
    const da = a[0] * nx + a[1] * nz - k;
    const db = b[0] * nx + b[1] * nz - k;

    if (da >= 0) {
      o.push(a);
    }

    if (da * db < 0) {
      const t = da / (da - db);
      o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }

  return o;
}

const area = (P) => {
  let a = 0;

  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    const q = P[(i + 1) % P.length];
    a += p[0] * q[1] - q[0] * p[1];
  }

  return Math.abs(a / 2);
};

/** sillería en un rectángulo. along: 'x' hiladas a lo largo de x */
export function bond(
  out,
  x0,
  z0,
  x1,
  z1,
  { row = [1.15, 1.5], len = [1.5, 2.6], along = 'x', tint = 1, y = 0, diag = 0.1 } = {},
) {
  const A = along === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  const H = A[3] - A[2];
  const n = Math.max(1, Math.round(H / ((row[0] + row[1]) / 2)));
  let v = A[2];
  const hs = Array.from({ length: n }, () => R(...row));
  const sum = hs.reduce((a, b) => a + b, 0);

  for (const h0 of hs) {
    const h = (h0 * H) / sum;
    let u = A[0];
    const L = [];
    let first = true;

    while (u < A[1] - 0.01) {
      let w = first ? R(len[0] * 0.5, len[1]) : R(...len);
      first = false;

      if (A[1] - u - w < len[0] * 0.55) {
        w = A[1] - u;
      }

      L.push([u, u + w]);
      u += w;
    }

    for (const [a, b] of L) {
      const j = 0.012;
      const q = [
        [a, v],
        [b, v],
        [b, v + h],
        [a, v + h],
      ].map((p) => [p[0] + R(-j, j), p[1] + R(-j, j)]);
      const polys = [];

      if (rnd() < diag && b - a > 1.4) {
        const m = R(0.3, 0.7);
        const s = R(-0.2, 0.2);
        const c = a + (b - a) * m;
        polys.push(
          [q[0], [c + s, v], [c - s, v + h], q[3]],
          [[c + s, v], q[1], q[2], [c - s, v + h]],
        );
      } else {
        polys.push(q);
      }

      for (const p of polys) {
        out.push({
          p: along === 'x' ? p : p.map((e) => [e[1], e[0]]).reverse(),
          y: y - R(0.0, 0.022) - (rnd() < 0.05 ? 0.03 : 0),
          t: tint * R(0.8, 1.12),
          w: R(-0.05, 0.05),
        });
      }
    }

    v += h;
  }
}

/** abre un hueco circular y lo rellena con dovelas concéntricas. bands:[[radio exterior, nº, tinte]] de fuera a dentro */
export function medallion(out, cx, cz, r, bands) {
  for (let i = out.length; i--;) {
    const o = out[i];
    let mx = 0;
    let mz = 0;

    for (const p of o.p) {
      mx += p[0] - cx;
      mz += p[1] - cz;
    }

    mx /= o.p.length;
    mz /= o.p.length;
    const d = Math.hypot(mx, mz);
    const near = o.p.some((p) => Math.hypot(p[0] - cx, p[1] - cz) < r) || d < r;

    if (!near) {
      continue;
    }

    if (d < r * 0.82) {
      out.splice(i, 1);
      continue;
    }

    const nx = mx / d;
    const nz = mz / d;
    o.p = cut(o.p, nx, nz, r - 0.28 + cx * nx + cz * nz);

    if (o.p.length < 3 || area(o.p) < 0.12) {
      out.splice(i, 1);
    }
  }

  bands.forEach(([ro, n, t, up = 0.012], k) => {
    const ri = bands[k + 1]?.[0] ?? 0;
    const a0 = R(0, TAU);

    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU;
      const b = a0 + ((i + 1) / n) * TAU;
      const m = Math.max(1, Math.round(((b - a) * ro) / 0.55));
      const P = [];

      for (let j = 0; j <= m; j++) {
        const c = a + ((b - a) * j) / m;
        P.push([cx + Math.cos(c) * ro, cz + Math.sin(c) * ro]);
      }

      if (ri > 0) {
        for (let j = m; j >= 0; j--) {
          const c = a + ((b - a) * j) / m;
          P.push([cx + Math.cos(c) * ri, cz + Math.sin(c) * ri]);
        }
      } else {
        P.push([cx, cz]);
      }

      out.push({
        p: P,
        y: up - R(0, 0.008),
        t: t * R(0.88, 1.08),
        w: R(-0.03, 0.03),
        fan: ri > 0,
      });
    }
  });
}

/** marco perimetral de losas largas */
export function frame(out, hx, hz, w, t = 0.8) {
  bond(out, -hx, -hz, hx, -hz + w, {
    row: [w, w],
    len: [1.8, 3],
    tint: t,
    diag: 0,
  });
  bond(out, -hx, hz - w, hx, hz, {
    row: [w, w],
    len: [1.8, 3],
    tint: t,
    diag: 0,
  });
  bond(out, -hx, -hz + w, -hx + w, hz - w, {
    row: [w, w],
    len: [1.8, 3],
    along: 'z',
    tint: t,
    diag: 0,
  });
  bond(out, hx - w, -hz + w, hx, hz - w, {
    row: [w, w],
    len: [1.8, 3],
    along: 'z',
    tint: t,
    diag: 0,
  });
}

/** convierte polígonos en losas biseladas dentro de la bolsa */
export function pave(bag, polys, { gone = 0.012, keep } = {}) {
  for (const o of polys) {
    const P = o.p;
    const n = P.length;
    let mx = 0;
    let mz = 0;

    for (const p of P) {
      mx += p[0];
      mz += p[1];
    }

    mx /= n;
    mz /= n;

    if (
      !o.fan &&
      (typeof gone === 'function' ? gone(mx, mz) : rnd() < gone && Math.hypot(mx, mz) > 4) &&
      !keep?.(mx, mz)
    ) {
      continue;
    }

    let s = 0;

    for (let i = 0; i < n; i++) {
      const a = P[i];
      const b = P[(i + 1) % n];
      s += a[0] * b[1] - b[0] * a[1];
    }

    const Q = s > 0 ? P : P.slice().reverse();
    const ring = []; // sentido único

    for (let k = 0; k < n; k++) {
      const a = Q[k];
      const b = Q[(k + 1) % n];
      const c = Q[(k + n - 1) % n];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const m = o.fan ? 1 : Math.max(1, Math.round(l / 1.7));
      const nx = -(b[1] - a[1]) / l;
      const nz = (b[0] - a[0]) / l;
      const l2 = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1;
      const px = -(a[1] - c[1]) / l2;
      const pz = (a[0] - c[0]) / l2;

      for (let u = 0; u < m; u++) {
        const t = u / m;
        let ix = nx;
        let iz = nz;

        if (!u) {
          const d = 1 + nx * px + nz * pz;
          ix = (nx + px) / Math.max(d, 0.4);
          iz = (nz + pz) / Math.max(d, 0.4);
        }

        const e = R(0.01, 0.022) + (!o.fan && rnd() < 0.07 ? R(0.03, 0.1) : 0);
        ring.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ix, iz, e]);
      }
    }

    const pos = [];
    const cv = [];

    const cw = (...a) => {
      for (const v of a) {
        cv.push(v, v, v);
      }
    };

    const y = o.y;
    const at = (r, d, yy) => [r[0] + r[2] * (r[4] + d), yy, r[1] + r[3] * (r[4] + d)];
    const N = ring.length;
    const t0 = ring.map((r) => at(r, 0, y - 0.028));
    const t1 = ring.map((r) => at(r, 0.035, y));
    const lo = ring.map((r) => at(r, 0, -0.12));

    // tapa: abanico (o banda, para dovelas cóncavas)
    if (o.fan) {
      const H = N / 2;

      for (let k = 0; k < H - 1; k++) {
        const a = t1[k];
        const b = t1[k + 1];
        const c = t1[N - 2 - k];
        const d = t1[N - 1 - k];
        pos.push(...a, ...c, ...b, ...a, ...d, ...c);
        cw(1, 1, 1, 1, 1, 1);
      }
    } else {
      const C = [mx, y, mz];

      for (let k = 0; k < N; k++) {
        const e = (k + 1) % N;
        pos.push(...C, ...t1[e], ...t1[k]);
        cw(1, 0.94, 0.94);
      }
    }

    for (let k = 0; k < N; k++) {
      const e = (k + 1) % N;
      pos.push(...t1[k], ...t1[e], ...t0[e], ...t1[k], ...t0[e], ...t0[k]);
      cw(1.16, 1.16, 0.74, 1.16, 0.74, 0.74);
      pos.push(...t0[k], ...t0[e], ...lo[e], ...t0[k], ...lo[e], ...lo[k]);
      cw(0.6, 0.6, 0.28, 0.6, 0.28, 0.28);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cv, 3));
    const v = o.t;
    const w = o.w;
    const c = o.c || [1, 1, 1];
    bag.add('floor', g, null, {
      tint: [(v + w) * c[0], v * c[1], (v - w) * c[2]],
      tile: 3.4,
      grime: false,
    });
  }
}
