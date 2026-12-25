// Herramientas compartidas por los plugins de enemigos (foes/<id>.js). No depende de enemy.js. Formato: docs/enemy-format.md
import * as THREE from 'three';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const PI = Math.PI;

export const wrap = (a) => {
  a %= 2 * PI;
  return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a;
};

/** clave de clip */
export const K = (t, p, ease) => ({ t, ...p, ...(ease ? { ease } : {}) });

// muertes parametrizadas por proporciones: h=altura de cadera, r=grosor, a=alcance de brazo, w=hombros
export function deaths(I, h, r, a, w, k) {
  const y = -(h - r);
  const t = (x) => x * k;
  return {
    deathB: {
      dur: t(1.15),
      keys: [
        K(0, I),
        K(
          t(0.09),
          {
            hip: [0, -0.06, -0.12],
            hipR: [-0.2, 0.15, 0],
            spR: [-0.3, 0, 0],
            chR: [-0.4, 0.35, 0],
            hdR: [-0.7, 0, 0.2],
            hR: [-w - 0.35 * a, h + 0.45, 0.1],
            dR: [-0.6, 0.5, 0.4],
            hL: [w + 0.4 * a, h + 0.4, 0.2],
          },
          'out',
        ),
        K(
          t(0.42),
          {
            hip: [0, y * 0.6, -0.36],
            hipR: [-0.85, 0.1, 0.1],
            chR: [-0.1, 0.1, 0],
            hdR: [0.35, 0, 0],
            hR: [-w - 0.5 * a, h * 0.75, -0.2],
            dR: [-1, 0.1, 0.2],
            hL: [w + 0.55 * a, h * 0.8, -0.25],
            fR: [-w * 0.6 - 0.04, 0, 0.12],
            fL: [w * 0.6 + 0.05, 0, 0.3],
          },
          'in',
        ),
        K(
          t(0.64),
          {
            hip: [0, y, -0.5],
            hipR: [-1.5, 0, 0.06],
            spR: [-0.05, 0, 0],
            chR: [0, 0, 0.08],
            hdR: [-0.25, 0.4, 0.2],
            hR: [-w - 0.62 * a, 0.09, -0.5 - h * 0.45],
            dR: [-0.8, -0.02, -0.6],
            hL: [w + 0.55 * a, 0.07, -0.5 - h * 0.62],
            dL: [0, 0, 0],
            fR: [-w * 0.7 - 0.05, 0.02, 0.34],
            aR: [-0.7, -0.5],
            fL: [w * 0.6 + 0.07, 0.0, 0.2],
            aL: [-0.3, 0.5],
            kL: [0.9, 1, 0.4],
          },
          'in',
        ),
        K(
          t(0.76),
          {
            hip: [0, y + 0.05, -0.52],
            hipR: [-1.42, 0, 0.04],
            hdR: [0.15, 0.5, 0.1],
          },
          'out',
        ),
        K(t(0.95), { hip: [0, y, -0.52], hipR: [-1.52, 0, 0.06], hdR: [-0.2, 0.8, 0.1] }, 'in'),
        K(t(1.15), {}),
      ],
    },
    deathF: {
      dur: t(1.25),
      keys: [
        K(0, I),
        K(
          t(0.1),
          {
            hip: [0, -0.08, 0.14],
            spR: [0.1, 0, 0],
            chR: [-0.35, -0.3, 0],
            hdR: [-0.5, 0, -0.2],
            hR: [-w - 0.4 * a, h + 0.2, -0.1],
            dR: [-0.8, 0.2, 0.2],
            hL: [w + 0.4 * a, h + 0.3, -0.05],
          },
          'out',
        ),
        K(
          t(0.4),
          {
            hip: [0, -h * 0.52, 0.02],
            hipR: [0.1, 0, 0],
            spR: [0.15, 0, 0],
            chR: [0.2, 0.1, 0],
            hdR: [0.5, 0, 0.2],
            hR: [-w - 0.3 * a, 0.35, 0.2],
            dR: [-0.5, -0.6, 0.6],
            hL: [w + 0.2 * a, 0.3, 0.25],
            fR: [-w * 0.6, 0.02, -h * 0.42],
            aR: [1.1, 0],
            fL: [w * 0.6, 0.02, -h * 0.4],
            aL: [1.1, 0],
            kR: [-0.2, -0.6, 1],
            kL: [0.2, -0.6, 1],
          },
          'in',
        ),
        K(t(0.58), {}, 'lin'),
        K(
          t(0.86),
          {
            hip: [0, y, 0.28],
            hipR: [1.5, 0, 0.08],
            spR: [0, 0, 0],
            chR: [0, 0.1, 0],
            hdR: [-0.2, 0.7, 0],
            hR: [-w - 0.35 * a, 0.08, 0.3 + h * 0.8],
            dR: [-0.5, 0, 1],
            hL: [w + 0.5 * a, 0.07, 0.3 + h * 0.35],
            fR: [-w * 0.7, 0.04, -h * 0.62],
            aR: [1.35, -0.2],
            fL: [w * 0.8, 0.04, -h * 0.5],
            aL: [1.35, 0.4],
          },
          'in',
        ),
        K(t(0.95), { hip: [0, y + 0.035, 0.29] }, 'out'),
        K(t(1.07), { hip: [0, y, 0.29] }, 'in'),
        K(t(1.25), {}),
      ],
    },
  };
}

// levantarse desde el suelo. front: boca abajo, cabeza a +Z; back: boca arriba, cabeza a -Z (ver ragdoll.js)
export function getups(I, h, r, a, w, k) {
  const y = -(h - r);
  const t = (x) => x * k;
  const fx = w * 0.75 + 0.03;
  return {
    getup_back: {
      dur: t(1.3),
      events: [{ t: t(1.1), name: 'end' }],
      keys: [
        K(0, {
          ...I,
          hip: [0, y, 0],
          hipR: [-1.48, 0, 0],
          spR: [0, 0, 0],
          chR: [0.05, 0, 0],
          hdR: [0.1, 0.2, 0],
          hR: [-w - 0.4 * a, 0.08, -h * 0.3],
          dR: [-0.7, 0.05, 0.6],
          eR: [-1, 0.2, 0],
          hL: [w + 0.4 * a, 0.08, -h * 0.25],
          eL: [1, 0.2, 0],
          fR: [-fx, 0, h * 0.72],
          aR: [-0.5, -0.2],
          fL: [fx, 0, h * 0.6],
          aL: [-0.2, 0.2],
          kR: [-0.2, 1, 0.4],
          kL: [0.2, 1, 0.4],
        }),
        // se incorpora: cabeza y pecho primero, codo y mano izquierda hacen palanca
        K(t(0.3), {
          hip: [0.02, y + 0.01, 0.0],
          hipR: [-1.0, 0.15, 0.05],
          spR: [0.35, 0.1, 0],
          chR: [0.45, 0.25, 0],
          hdR: [0.35, 0, 0],
          hR: [-w - 0.2 * a, h * 0.42, 0.18],
          dR: [-0.4, 0.3, 1],
          hL: [w + 0.35 * a, 0.07, -h * 0.36],
          eL: [0.8, 0.1, -1],
          fR: [-fx, 0, h * 0.5],
          aR: [0, -0.2],
          fL: [fx, 0, h * 0.46],
        }),
        K(
          t(0.56),
          {
            hip: [0.03, y + 0.07, 0.06],
            hipR: [-0.15, 0.2, 0.05],
            spR: [0.45, 0.1, 0],
            chR: [0.45, 0.2, 0],
            hdR: [-0.2, -0.1, 0],
            hR: [-w - 0.1 * a, h * 0.35, 0.42],
            dR: [-0.2, -0.1, 1],
            hL: [w + 0.25 * a, 0.06, -h * 0.2],
            fR: [-fx, 0, h * 0.32],
            fL: [fx + 0.02, 0, h * 0.2],
            kR: [-0.3, 1, 0.8],
            kL: [0.35, 1, 0.8],
          },
          'io',
        ),
        // peso sobre los pies: el torso se adelanta y las piernas empujan
        K(t(0.82), {
          hip: [0, -h * 0.44, 0.16],
          hipR: [0.55, 0.1, 0],
          spR: [0.45, 0, 0],
          chR: [0.35, 0, 0],
          hdR: [-0.7, 0, 0],
          hR: [-w - 0.12 * a, h * 0.4, 0.55],
          dR: [-0.2, -0.3, 1],
          hL: [w + 0.05 * a, h * 0.36, 0.5],
          eL: [1, 0.1, -0.6],
          fR: [-fx, 0, 0.12],
          aR: [0, -0.25],
          fL: [fx, 0, 0.1],
          aL: [0, 0.2],
          kR: [-0.35, 0.2, 1],
          kL: [0.35, 0.2, 1],
        }),
        K(t(1.05), {
          hip: [0, -h * 0.17, 0.05],
          hipR: [0.3, 0.08, 0],
          spR: [0.35, 0, 0],
          chR: [0.3, 0, 0],
        }),
        K(t(1.3), I),
      ],
    },
    getup_front: {
      dur: t(1.25),
      events: [{ t: t(1.05), name: 'end' }],
      keys: [
        K(0, {
          ...I,
          hip: [0, y, 0],
          hipR: [1.5, 0, 0],
          spR: [0, 0, 0],
          chR: [0, 0, 0],
          hdR: [-0.2, 0.6, 0],
          hR: [-w - 0.3 * a, 0.07, h * 0.42],
          dR: [-0.4, 0, 1],
          eR: [-1, 0.4, -0.3],
          hL: [w + 0.2 * a, 0.06, h * 0.4],
          eL: [1, 0.4, -0.3],
          fR: [-fx, 0.03, -h * 0.86],
          aR: [1.3, -0.1],
          fL: [fx, 0.03, -h * 0.86],
          aL: [1.3, 0.1],
          kR: [-0.1, -1, 0.2],
          kL: [0.1, -1, 0.2],
        }),
        K(
          t(0.28),
          {
            hip: [0, y + 0.1, -0.03],
            hipR: [1.2, 0, 0.04],
            spR: [-0.05, 0, 0],
            chR: [-0.12, 0.1, 0],
            hdR: [-0.6, 0.1, 0],
            hR: [-w - 0.12 * a, 0.06, h * 0.42],
            hL: [w + 0.12 * a, 0.06, h * 0.42],
            fL: [fx, 0.02, -h * 0.62],
            kL: [0.4, -0.6, 1],
          },
          'out',
        ),
        // rodilla al pecho, apoyo de tres puntos
        K(t(0.55), {
          hip: [-0.02, -h * 0.52, -0.02],
          hipR: [0.95, -0.1, 0.06],
          spR: [0.2, 0, 0],
          chR: [0.05, 0.1, 0],
          hdR: [-0.75, 0, 0],
          hR: [-w - 0.1 * a, 0.08, h * 0.42],
          hL: [w + 0.05 * a, 0.07, h * 0.42],
          fL: [fx, 0, 0.16],
          aL: [0, 0.15],
          kL: [0.35, 0.6, 1],
          fR: [-fx, 0.02, -h * 0.42],
          aR: [1.0, -0.1],
          kR: [-0.25, -0.3, 1],
        }),
        K(t(0.8), {
          hip: [0.03, -h * 0.38, 0.05],
          hipR: [0.6, -0.05, 0.03],
          spR: [0.4, 0, 0],
          chR: [0.3, 0, 0],
          hdR: [-0.6, 0, 0],
          hR: [-w - 0.15 * a, h * 0.38, 0.5],
          dR: [-0.2, -0.3, 1],
          hL: [w, h * 0.5, 0.38],
          fR: [-fx, 0.05, -0.22],
          aR: [0.6, -0.2],
          kR: [-0.3, 0.1, 1],
        }),
        K(t(1.02), {
          hip: [0, -h * 0.15, 0.03],
          hipR: [0.3, 0.03, 0],
          fR: [-fx, 0, -0.08],
          aR: [0, -0.3],
        }),
        K(t(1.25), I),
      ],
    },
  };
}

const add = (a = [0, 0, 0], b) => a.map((x, i) => x + (b[i] || 0));

/** suma desplazamientos a una pose */
export function pose(I, d) {
  const o = { ...I };

  for (const k in d) {
    o[k] = add(I[k], d[k]);
  }

  return o;
}

/** clips de reacción generados a partir de la guardia; cualquiera se puede sustituir en kit.clips */
export function autoClips(I, { h = 0.98, r = 0.12, a = 0.62, w = 0.2, k = 1 } = {}) {
  const P = (d) => pose(I, d);
  const t = (x) => x * k;
  const sw = (s, y) => ({
    hip: [0.045 * s, y, 0],
    hipR: [0.1, 0.07 * s, -0.08 * s],
    spR: [0.22, 0.08 * s, -0.07 * s],
    chR: [0.2, 0.08 * s, -0.09 * s],
    hdR: [0.55, -0.2 * s, -0.26 * s],
    hR: [0.05, -0.16, 0.05],
    hL: [-0.05, -0.14, 0.05],
  });
  const kn = (s, y) => ({
    hip: [0.02 * s, -h * 0.3 + y, 0],
    hipR: [0.16, 0, 0.04 * s],
    spR: [0.24, 0, 0.03 * s],
    chR: [0.2, 0, 0.04 * s],
    hdR: [0.45, 0.12 * s, 0.16 * s],
    hR: [0.08, -h * 0.22, 0.16],
    hL: [-0.06, -h * 0.3, 0.12],
    fR: [0, 0.02, -h * 0.36],
    aR: [0.95, 0],
    fL: [0, 0, 0.14],
  });
  // esquiva: se recoge, vuela bajo con las piernas abiertas y clava el pie de fuera
  const side = (s) => ({
    dur: t(0.42),
    keys: [
      K(0, I),
      K(
        t(0.07),
        P({
          hip: [0.05 * s, -h * 0.2, 0],
          hipR: [0.16, 0, 0.16 * s],
          spR: [0.2, 0, 0.12 * s],
          chR: [0.16, 0, 0.1 * s],
          hR: [0.06, -0.04, 0.06],
          hL: [-0.06, -0.04, 0.06],
        }),
        'out',
      ),
      K(
        t(0.19),
        P({
          hip: [0.1 * s, -h * 0.06, 0.02],
          hipR: [0.08, 0.1 * s, 0.26 * s],
          spR: [0.14, 0, -0.14 * s],
          chR: [0.1, -0.12 * s, -0.16 * s],
          hdR: [-0.06, 0, -0.12 * s],
          hR: [-0.14, 0.14, 0.02],
          hL: [0.14, 0.14, 0.02],
          fR: [0.02 * s, s < 0 ? 0.16 : 0.08, 0],
          fL: [0.02 * s, s > 0 ? 0.16 : 0.08, 0],
          aR: [0.2, 0],
          aL: [0.2, 0],
        }),
      ),
      K(
        t(0.29),
        P({
          hip: [-0.05 * s, -h * 0.19, 0],
          hipR: [0.14, 0, -0.1 * s],
          spR: [0.16, 0, -0.06 * s],
          fR: [s < 0 ? -0.14 : 0, 0, 0],
          fL: [s > 0 ? 0.14 : 0, 0, 0],
        }),
        'in',
      ),
      K(t(0.42), I),
    ],
  });
  return {
    esquivaL: side(1),
    esquivaR: side(-1),
    esquivaB: {
      dur: t(0.44),
      keys: [
        K(0, I),
        K(t(0.07), P({ hip: [0, -h * 0.2, 0.06], spR: [0.26, 0, 0], chR: [0.14, 0, 0] }), 'out'),
        K(
          t(0.2),
          P({
            hip: [0, -h * 0.04, -0.1],
            hipR: [0.26, 0, 0],
            spR: [0.2, 0, 0],
            hdR: [-0.3, 0, 0],
            hR: [-0.1, 0.18, 0.14],
            hL: [0.1, 0.18, 0.14],
            fR: [0, 0.14, 0.1],
            fL: [0, 0.18, 0.18],
            aR: [-0.3, 0],
            aL: [-0.3, 0],
          }),
        ),
        K(t(0.31), P({ hip: [0, -h * 0.2, 0], fR: [0, 0, -0.12], hipR: [0.1, 0, 0] }), 'in'),
        K(t(0.44), I),
      ],
    },
    rise: {
      dur: t(0.95),
      keys: [
        K(
          0,
          P({
            hip: [0, -0.25, 0],
            spR: [0.25, 0, 0],
            chR: [0.25, 0, 0],
            hdR: [0.35, 0, 0],
            hL: [0, 0.2, 0],
          }),
        ),
        K(
          t(0.42),
          P({
            hip: [0, -0.18, 0.04],
            hipR: [0.15, 0, 0],
            spR: [0.2, 0, 0],
            chR: [0.15, 0, 0],
          }),
        ),
        K(
          t(0.68),
          P({
            hip: [0, 0.03, -0.05],
            hipR: [-0.1, 0, 0],
            spR: [-0.2, 0, 0],
            chR: [-0.3, 0, 0],
            hdR: [-0.35, 0, 0],
            hR: [-0.18, 0.2, -0.1],
            hL: [0.18, 0.2, -0.1],
          }),
          'out',
        ),
        K(t(0.95), I),
      ],
    },
    hurtF: {
      dur: t(0.46),
      keys: [
        K(0, I),
        K(
          t(0.065),
          P({
            hip: [0, -0.05, -0.16],
            hipR: [-0.12, 0.05, 0],
            spR: [-0.22, 0.06, 0],
            chR: [-0.34, 0.3, 0],
            hdR: [-0.35, -0.15, 0.2],
            hR: [-0.16, 0.12, -0.14],
            hL: [0.16, 0.12, -0.14],
            fR: [0, 0, -0.18],
          }),
          'snap',
        ),
        K(t(0.2), P({ hip: [0, -0.1, -0.17], spR: [0.08, 0, 0] })),
        K(t(0.46), I),
      ],
    },
    hurtB: {
      dur: t(0.46),
      keys: [
        K(0, I),
        K(
          t(0.065),
          P({
            hip: [0, -0.09, 0.17],
            hipR: [0.1, 0, 0],
            spR: [0.15, -0.1, 0],
            chR: [-0.3, -0.25, 0],
            hdR: [-0.45, 0.1, -0.2],
            hR: [-0.12, 0.05, -0.22],
            hL: [0.14, 0.05, -0.22],
            fL: [0, 0, 0.2],
          }),
          'snap',
        ),
        K(t(0.21), P({ hip: [0, -0.14, 0.17], spR: [0.3, 0, 0], chR: [0.1, 0, 0] })),
        K(t(0.46), I),
      ],
    },
    stun: {
      dur: t(1.7),
      loop: true,
      keys: [
        K(0, P(sw(-1, -h * 0.12))),
        K(t(0.42), P({ ...sw(-0.1, -h * 0.16) })),
        K(t(0.85), P(sw(1, -h * 0.12))),
        K(t(1.27), P(sw(0.1, -h * 0.16))),
        K(t(1.7), P(sw(-1, -h * 0.12))),
      ],
    },
    // expuesto: hincado y sin aire
    recover: {
      dur: t(1.3),
      loop: true,
      keys: [K(0, P(kn(-1, 0))), K(t(0.65), P(kn(1, -0.035))), K(t(1.3), P(kn(-1, 0)))],
    },
    ...deaths(I, h, r, a, w, k),
    ...getups(I, h, r, a, w, k),
  };
}

/** marchas. L=longitud de ciclo a+b*v, d0/d1=fracción de apoyo andando/corriendo, sway=paso lateral, yaw/roll de pelvis, bob, arm=braceo, hit=golpe de peso al pisar, fz=adelanto de pies */
export const GAITS = {
  ligero: {
    a: 0.62,
    b: 0.44,
    d0: 0.62,
    d1: 0.42,
    run: 3,
    lift: 0.13,
    crouch: 0.03,
    sway: 0.035,
    yaw: 0.16,
    roll: 0.07,
    bob: 0.022,
    arm: 0.17,
    lean: 0.075,
    hit: 0.03,
    w: 0.8,
  },
  arquero: {
    a: 0.6,
    b: 0.4,
    d0: 0.64,
    d1: 0.5,
    run: 3,
    lift: 0.09,
    crouch: 0.03,
    sway: 0.022,
    yaw: 0.1,
    roll: 0.03,
    bob: 0.014,
    arm: 0.05,
    lean: 0.04,
    hit: 0.012,
    w: 0.8,
  },
  pesado: {
    a: 0.62,
    b: 0.42,
    d0: 0.68,
    d1: 0.58,
    run: 2,
    lift: 0.12,
    crouch: 0.05,
    sway: 0.085,
    yaw: 0.17,
    roll: 0.1,
    bob: 0.035,
    arm: 0.14,
    lean: 0.06,
    hit: 0.11,
    w: 0.95,
    fz: -0.02,
  },
  medio: {
    a: 0.64,
    b: 0.42,
    d0: 0.64,
    d1: 0.47,
    run: 3,
    lift: 0.11,
    crouch: 0.04,
    sway: 0.045,
    yaw: 0.13,
    roll: 0.055,
    bob: 0.022,
    arm: 0.06,
    lean: 0.06,
    hit: 0.045,
    w: 0.88,
  },
};

/** ¿el jugador (p, radio pr) está dentro del área? Mismas formas que fx.telegraph */
export function inShape(o, p, pr = 0.42) {
  const x = p.x - o.pos.x;
  const z = p.z - o.pos.z;
  const d = Math.hypot(x, z);
  const s = o.shape;

  if (s === 'circle') {
    return d < o.r + pr * 0.6;
  }

  if (s === 'ring') {
    return d < o.r + pr * 0.6 && d > (o.r0 || 0) - pr * 0.6;
  }

  const l = Math.hypot(o.dir.x, o.dir.z) || 1;
  const ux = o.dir.x / l;
  const uz = o.dir.z / l;
  const al = x * ux + z * uz;

  if (s === 'line') {
    return (
      al > -pr * 0.5 && al < o.len + pr * 0.5 && Math.abs(x * uz - z * ux) < o.w / 2 + pr * 0.6
    );
  }

  return (
    d < (o.r || o.len) + pr * 0.6 &&
    (d < 0.5 || Math.abs(wrap(Math.atan2(x, z) - Math.atan2(ux, uz))) < o.arc / 2 + 0.08)
  );
}
