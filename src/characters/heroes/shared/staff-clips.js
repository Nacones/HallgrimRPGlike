// Utilidades de animacion de sacerdote y brujo: golpes con cadena cinetica (pies -> cadera -> columna -> pecho -> hombro/codo -> muneca -> arma)
import { D, lerp, clamp, dirAz } from '../../fighter.js';

const ss = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

// ventana de cada canal dentro del golpe: lo proximal arranca y termina antes que lo distal
export const WIN = {
  fR: [0, 0.5],
  fL: [0, 0.5],
  aR: [0, 0.55],
  aL: [0, 0.55],
  kR: [0, 0.5],
  kL: [0, 0.5],
  hip: [0, 0.72],
  hipR: [0, 0.62],
  spR: [0.1, 0.76],
  chR: [0.18, 0.86],
  hdR: [0, 0.45],
  eR: [0.2, 0.9],
  hL: [0.05, 0.85],
  dL: [0.05, 0.85],
  eL: [0.05, 0.85],
  sN: [0, 1],
};
export const HAND = [0.16, 1];
export const TIP = [0.24, 1];

/** golpe de A (armado) a B (seguimiento). path(uMano,uArma)->{hR,dR,...}. Los pies que avanzan se levantan. */
export function blow(
  t0,
  t1,
  n,
  A,
  B,
  path,
  { first = 1, whip = 1.35, lift = 0.07, win = {} } = {},
) {
  const K = [];

  for (let i = first; i <= n; i++) {
    const u = i / n;
    const p = {};

    for (const k in { ...A, ...B }) {
      const a = A[k] || B[k];
      const b = B[k] || A[k];
      const w = win[k] || WIN[k] || [0, 1];
      const x = ss((u - w[0]) / (w[1] - w[0]));
      p[k] = a.map((v, j) => lerp(v, b[j], x));

      if ((k === 'fR' || k === 'fL') && Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.12) {
        p[k][1] += Math.sin(x * Math.PI) * lift;
      }
    }

    const xh = clamp((u - HAND[0]) / (HAND[1] - HAND[0]), 0, 1);
    const xt = clamp((u - TIP[0]) / (TIP[1] - TIP[0]), 0, 1);
    Object.assign(p, path(xh * 0.55 + ss(xh) * 0.45, Math.pow(xt, whip)));
    K.push({ t: lerp(t0, t1, u), ease: 'lin', ...p });
  }

  return K;
}

/** arco horizontal: h azimut de la mano, b azimut del arma, y altura, el elevacion del arma, r radio */
export const arcH =
  (a) =>
  (u, ub = u) => {
    const h = lerp(a.h[0], a.h[1], u) * D;
    const r = lerp(a.r[0], a.r[1], u) + Math.sin(clamp(u, 0, 1) * Math.PI) * (a.rb || 0);
    const cx = a.cx || [0, 0];
    const cz = a.cz || [0, 0];
    return {
      hR: [
        -Math.sin(h) * r + lerp(cx[0], cx[1], u),
        lerp(a.y[0], a.y[1], u) + Math.sin(clamp(u, 0, 1) * Math.PI) * (a.yb || 0),
        Math.cos(h) * r + lerp(cz[0], cz[1], u),
      ],
      dR: dirAz(
        lerp(a.b[0], a.b[1], ub),
        lerp(a.el[0], a.el[1], ub) + Math.sin(clamp(ub, 0, 1) * Math.PI) * (a.elb || 0),
      ),
    };
  };

/** arco vertical en el plano YZ (0 frente, 90 arriba, 180 atras); two = separacion de la mano izquierda sobre el mango */
export const arcV =
  (a) =>
  (u, ub = u) => {
    const h = lerp(a.h[0], a.h[1], u) * D;
    const b = lerp(a.b[0], a.b[1], ub) * D;
    const r = lerp(a.r[0], a.r[1], u);
    const s = lerp(a.sx ? a.sx[0] : 0, a.sx ? a.sx[1] : 0, u);
    const p = {
      hR: [
        lerp(a.x[0], a.x[1], u),
        lerp(a.cy[0], a.cy[1], u) + Math.sin(h) * r,
        lerp(a.cz[0], a.cz[1], u) + Math.cos(h) * r,
      ],
      dR: [s, Math.sin(b), Math.cos(b)],
    };
    return a.two != null ? two(p, a.two) : p;
  };

/** mano izquierda en el mango a `s` metros de la derecha (negativo = hacia el pomo) */
export const two = (p, s = -0.12) => {
  const l = Math.hypot(...p.dR) || 1;
  const d = p.dR.map((x) => x / l);
  return {
    ...p,
    hL: [p.hR[0] + d[0] * s + 0.035, p.hR[1] + d[1] * s, p.hR[2] + d[2] * s],
    dL: d,
  };
};

export const add = (p, o) => {
  const q = { ...p };

  for (const k in o) {
    q[k] = (p[k] || o[k].map(() => 0)).map((x, i) => x + o[k][i]);
  }

  return q;
};

/** pieza de arma esculpida */
export const sculptWeapon = (kit, part, geo, mat) => {
  const m = kit.mesh(geo(part), mat);
  m.rotation.z = -135 * D;
  return m;
};
