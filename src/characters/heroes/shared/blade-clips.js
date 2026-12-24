// Ayudas compartidas por cazador.js y picaro.js: cortes a dos manos, giros completos, caidas y levantadas.
import { mix, at, lerp, OFF } from '../../fighter.js';

/** barrido simultaneo o alterno de las dos manos. R/L: {h,b,y,el,r,rb,yb,elb,cx,cz} (azimut: 0 frente, + hacia SU derecha). d: retraso de cada mano 0..1 */
export function cut(t0, t1, n, A, B, { R, L }, first = 0) {
  const K = [];

  for (let i = first; i <= n; i++) {
    const u = i / n;
    const us = Math.min(1, u * 1.25);
    const k = { t: lerp(t0, t1, u), ease: 'lin', ...mix(A, B, us * (2 - us)) };

    for (const [a, h, d] of [
      [R, 'hR', 'dR'],
      [L, 'hL', 'bL'],
    ]) {
      if (a) {
        const q = Math.min(1, Math.max(0, (u - (a.d || 0)) / (1 - (a.d || 0))));
        const s = Math.sin(q * Math.PI);
        const b = q * q * (3 - 2 * q) * 0.45 + q * 0.55;
        const p = at({ ...a, cx: a.cx || 0 }, q);
        const o = at(a, b);
        p.hR[1] += s * (a.yb || 0);
        const az = Math.atan2(-(p.hR[0] - (a.cx || 0)), p.hR[2] - (a.cz || 0));
        const r = s * (a.rb || 0);
        p.hR[0] -= Math.sin(az) * r;
        p.hR[2] += Math.cos(az) * r;
        k[h] = p.hR;
        k[d] = o.dR;
      }
    }

    K.push(k);
  }

  return K;
}

export const pose = (a, u) => {
  const p = at(a, u);
  return { hR: p.hR, dR: p.dR };
};

export const poseL = (a, u) => {
  const p = at(a, u);
  return { hL: p.hR, bL: p.dR };
};

/** agarre inverso de la izquierda: bL = direccion de la HOJA; el pulgar apunta al lado contrario */
export function reverseGrip(clips) {
  for (const n in clips) {
    for (const k of clips[n].keys) {
      if (k.bL) {
        k.dL = k.bL.map((x) => -x);
        delete k.bL;
      }
    }
  }

  return clips;
}

/** giro completo del cuerpo: clip.spin=[t0,t1,vueltas]; gira el modelo dentro de la raiz, asi no afecta a la mezcla de poses */
export function spinner(f, dt) {
  const m = f.rig.model;
  const c = f.anim.cur;
  const s = c && c.spin;
  let a = 0;

  if (s) {
    const t = f.anim.t;
    const u = Math.min(1, Math.max(0, (t - s[0]) / (s[1] - s[0])));
    a = u <= 0 || u >= 1 ? 0 : Math.PI * 2 * s[2] * (u * u * (3 - 2 * u) * 0.6 + u * 0.4);
  } else if (m.rotation.y) {
    const y = m.rotation.y % (Math.PI * 2);
    const g = Math.abs(y) > Math.PI ? Math.sign(y) * Math.PI * 2 : 0;
    a = g + (y - g) * Math.exp(-dt * 22);

    if (Math.abs(a - g) < 0.01) {
      a = 0;
    }
  }

  m.rotation.y = a;
}

/** braceo al correr: la mano acompana al pie contrario. kR/kL = metros por metro de zancada */
export function armSwing(O, f, kR, kL) {
  if (f.anim.playing && f.anim.cur?.mask !== 'upper') {
    return;
  }

  const v = f.loco.vz;
  const g = Math.min(1, Math.max(0, (v - 1.5) / 3));

  if (!g || f.anim.playing) {
    return;
  }

  const s = (O[OFF.fL + 2] - O[OFF.fR + 2]) * g;
  O[OFF.hR + 2] += s * kR;
  O[OFF.hR + 1] += Math.abs(s) * kR * 0.35 + s * kR * 0.25;
  O[OFF.hL + 2] -= s * kL;
  O[OFF.hL + 1] += Math.abs(s) * kL * 0.3 - s * kL * 0.2;
}

/** caer, morir y levantarse. I: pose en guardia (con dL o bL); w: {R,L} direcciones del arma estando en el suelo */
export function falls(I, w) {
  const C = {};
  const LR = { dR: w.R };
  const LL = w.b ? { bL: w.L } : { dL: w.L };
  C.hurt = {
    dur: 0.32,
    keys: [
      { t: 0, ...I },
      {
        t: 0.05,
        ...I,
        hip: [-0.03, I.hip[1] - 0.05, -0.13],
        hipR: [-0.18, I.hipR[1] + 0.15, 0.08],
        spR: [-0.14, I.spR[1] + 0.12, 0.05],
        chR: [-0.2, I.chR[1] + 0.28, 0.12],
        hdR: [-0.25, I.hdR[1] - 0.35, 0.16],
        hR: [-0.42, 1.16, 0.1],
        hL: [0.36, 1.22, 0.24],
        fR: [I.fR[0] - 0.02, 0, I.fR[2] - 0.14],
        aR: [0.25, I.aR[1]],
        ease: 'snap',
      },
      {
        t: 0.14,
        ...I,
        hip: [-0.02, I.hip[1] - 0.08, -0.1],
        spR: [0.16, I.spR[1], 0.02],
        chR: [0.14, I.chR[1] + 0.05, 0.04],
        hdR: [0.16, I.hdR[1] - 0.1, 0.04],
        fR: [I.fR[0] - 0.02, 0, I.fR[2] - 0.12],
      },
      { t: 0.32, ...I },
    ],
    events: [{ t: 0.19, name: 'end' }],
  };
  const bk = {
    hipR: [-1.45, 0, 0],
    spR: [0.1, 0, 0],
    chR: [0.14, 0, 0],
    hdR: [0.42, 0.1, 0],
    eR: [-0.7, 0.5, 0.2],
    eL: [0.7, 0.5, 0.2],
  };
  const push = {
    hip: [0.03, -0.6, -0.2],
    hipR: [-0.35, -0.35, 0.1],
    spR: [0.3, -0.1, 0.05],
    chR: [0.28, -0.15, 0.05],
    hdR: [-0.1, 0.4, 0],
    hR: [-0.42, 0.12, -0.3],
    ...LR,
    eR: [-0.7, 0.2, -0.9],
    hL: [0.3, 0.72, 0.24],
    ...LL,
    eL: [0.8, -0.4, -0.4],
    fR: [-0.2, 0.02, -0.02],
    aR: [0.35, -0.35],
    kR: [-0.5, 0.2, 1],
    fL: [0.18, 0, 0.2],
    aL: [0, 0.15],
    kL: [0.3, 0.2, 1],
  };
  const knee = {
    hip: [0.02, -0.44, -0.04],
    hipR: [0.22, -0.35, 0],
    spR: [0.22, -0.1, 0],
    chR: [0.18, -0.1, 0],
    hdR: [-0.3, 0.45, 0],
    hR: [-0.36, 0.78, 0.16],
    dR: I.dR,
    eR: I.eR,
    hL: [0.28, 0.86, 0.38],
    ...(I.bL ? { bL: I.bL } : { dL: I.dL }),
    eL: I.eL,
    fR: [-0.2, 0.02, -0.34],
    aR: [1.0, -0.3],
    kR: [-0.35, 0, 1],
    fL: [0.17, 0, 0.22],
    aL: [0, 0.12],
    kL: [0.25, 0, 1],
  };
  C.getup_back = {
    dur: 0.95,
    keys: [
      {
        t: 0,
        hip: [0, -0.86, -0.1],
        ...bk,
        hR: [-0.6, 0.12, -0.42],
        ...LR,
        hL: [0.6, 0.12, -0.38],
        ...LL,
        fR: [-0.17, 0.02, 0.62],
        aR: [-0.7, -0.3],
        kR: [-0.2, 1, 0.2],
        fL: [0.17, 0.02, 0.66],
        aL: [-0.7, 0.3],
        kL: [0.2, 1, 0.2],
      },
      {
        t: 0.2,
        hip: [0, -0.86, -0.08],
        ...bk,
        hipR: [-1.3, 0, 0.05],
        hdR: [0.75, 0.15, 0],
        spR: [0.3, 0, 0],
        hR: [-0.52, 0.08, -0.36],
        hL: [0.44, 0.36, 0.1],
        fR: [-0.19, 0.02, 0.28],
        aR: [-0.1, -0.3],
        kR: [-0.25, 1, 0.5],
        fL: [0.18, 0.02, 0.42],
        aL: [-0.2, 0.2],
        kL: [0.2, 1, 0.5],
        ease: 'io',
      },
      { t: 0.44, ...push, ease: 'io' },
      { t: 0.66, ...knee, ease: 'io' },
      { t: 0.95, ...I },
    ],
    events: [{ t: 0.8, name: 'end' }],
  };
  C.getup_front = {
    dur: 1.0,
    keys: [
      {
        t: 0,
        hip: [0, -0.86, 0],
        hipR: [1.48, 0, 0],
        spR: [0.02, 0, 0],
        chR: [-0.02, 0, 0],
        hdR: [-0.35, 0.7, 0],
        hR: [-0.5, 0.08, 0.42],
        ...LR,
        eR: [-1, 0.4, -0.2],
        hL: [0.5, 0.08, 0.46],
        ...LL,
        eL: [1, 0.4, -0.2],
        fR: [-0.16, 0.02, -0.86],
        aR: [1.5, -0.2],
        kR: [-0.2, -1, 0.2],
        fL: [0.16, 0.02, -0.86],
        aL: [1.5, 0.2],
        kL: [0.2, -1, 0.2],
      },
      {
        t: 0.22,
        hip: [0, -0.74, -0.1],
        hipR: [1.18, 0, 0],
        spR: [-0.16, 0, 0],
        chR: [-0.18, 0, 0],
        hdR: [-0.55, 0.2, 0],
        hR: [-0.34, 0.08, 0.36],
        eR: [-0.8, 0.5, -0.8],
        hL: [0.34, 0.08, 0.36],
        eL: [0.8, 0.5, -0.8],
        fR: [-0.16, 0.03, -0.8],
        aR: [1.35, -0.2],
        fL: [0.17, 0.03, -0.78],
        aL: [1.35, 0.2],
        kR: [-0.2, -0.6, 1],
        kL: [0.2, -0.6, 1],
        ease: 'io',
      },
      {
        t: 0.46,
        hip: [0, -0.5, -0.16],
        hipR: [0.82, -0.1, 0],
        spR: [0.14, 0, 0],
        chR: [0.1, 0, 0],
        hdR: [-0.7, 0.1, 0],
        hR: [-0.3, 0.09, 0.34],
        hL: [0.3, 0.12, 0.34],
        fR: [-0.18, 0.03, -0.56],
        aR: [1.2, -0.25],
        fL: [0.18, 0.02, 0.06],
        aL: [0.15, 0.15],
        kR: [-0.3, 0, 1],
        kL: [0.35, 0.2, 1],
        ease: 'io',
      },
      { t: 0.7, ...knee, ease: 'io' },
      { t: 1.0, ...I },
    ],
    events: [{ t: 0.84, name: 'end' }],
  };
  C.knock = {
    dur: 1.05,
    keys: [
      {
        t: 0,
        ...I,
        hip: [0, 0.02, -0.1],
        hipR: [-0.4, 0, 0],
        chR: [-0.2, 0, 0],
      },
      {
        t: 0.09,
        ...I,
        hip: [0, -0.24, -0.3],
        hipR: [-0.95, 0, 0.08],
        spR: [0.1, 0, 0],
        chR: [0.16, 0, 0],
        hdR: [0.45, 0, 0],
        hR: [-0.55, 1.12, -0.02],
        eR: [-0.3, -0.8, -0.6],
        hL: [0.55, 1.16, 0.02],
        eL: [0.3, -0.8, -0.6],
        fR: [-0.18, 0.4, 0.4],
        aR: [-0.7, -0.2],
        fL: [0.18, 0.3, 0.48],
        aL: [-0.7, 0.2],
        kR: [-0.2, 0.5, 1],
        kL: [0.2, 0.5, 1],
        ease: 'out',
      },
      {
        t: 0.22,
        hip: [0, -0.85, -0.34],
        ...bk,
        hR: [-0.62, 0.14, -0.5],
        ...LR,
        hL: [0.62, 0.14, -0.46],
        ...LL,
        fR: [-0.19, 0.16, 0.4],
        aR: [-0.7, -0.3],
        fL: [0.18, 0.3, 0.4],
        aL: [-0.6, 0.2],
        kR: [-0.2, 1, 0.4],
        kL: [0.2, 1, 0.4],
        ease: 'in',
      },
      {
        t: 0.3,
        hip: [0, -0.82, -0.34],
        hipR: [-1.34, 0, 0],
        hdR: [0.65, 0.1, 0],
        fL: [0.18, 0.2, 0.34],
      },
      {
        t: 0.44,
        hip: [0, -0.85, -0.3],
        hipR: [-1.4, 0, 0],
        fR: [-0.2, 0.02, 0.22],
        aR: [-0.1, -0.2],
        fL: [0.18, 0.02, 0.34],
        aL: [-0.1, 0.2],
      },
      { t: 0.62, ...push, hip: [0.03, -0.6, -0.24] },
      { t: 0.8, ...knee },
      { t: 1.05, ...I },
    ],
    events: [{ t: 0.9, name: 'end' }],
  };
  C.death = {
    dur: 1.7,
    keys: [
      { t: 0, ...I },
      {
        t: 0.08,
        ...I,
        hip: [-0.02, I.hip[1] - 0.04, -0.12],
        hipR: [-0.18, I.hipR[1] * 0.6, 0.06],
        spR: [-0.14, 0.1, 0],
        chR: [-0.3, 0.2, 0.1],
        hdR: [-0.5, -0.2, 0.2],
        hR: [-0.44, 1.2, 0.05],
        hL: [0.4, 1.22, 0.18],
        ease: 'snap',
      },
      {
        t: 0.36,
        ...I,
        hip: [0.02, -0.24, -0.03],
        hipR: [0.16, -0.2, -0.06],
        spR: [0.26, 0, 0.03],
        chR: [0.32, 0.1, -0.05],
        hdR: [0.42, 0.1, -0.1],
        hR: [-0.1, 1.02, 0.24],
        eR: [-1, -0.3, 0],
        hL: [0.34, 0.86, 0.26],
      },
      {
        t: 0.66,
        hip: [0.02, -0.5, 0.05],
        hipR: [0.02, -0.05, 0.03],
        spR: [0.2, 0, 0.06],
        chR: [0.24, 0.05, 0.06],
        hdR: [0.55, 0.1, 0.12],
        hR: [-0.12, 0.86, 0.24],
        ...LR,
        hL: [0.42, 0.42, 0.16],
        ...LL,
        fR: [-0.16, 0.04, -0.42],
        aR: [1.35, -0.1],
        fL: [0.16, 0.04, -0.4],
        aL: [1.35, 0.1],
        kR: [-0.22, 0, 1],
        kL: [0.22, 0, 1],
        ease: 'in',
      },
      { t: 0.74, hip: [0.02, -0.515, 0.05], spR: [0.26, 0, 0.06] },
      {
        t: 1.02,
        hip: [0.04, -0.51, 0.07],
        hipR: [0.1, 0.05, 0.1],
        spR: [0.16, 0.05, 0.1],
        chR: [0.16, 0.1, 0.1],
        hdR: [-0.05, 0.2, 0.2],
        hR: [-0.3, 0.56, 0.26],
      },
      {
        t: 1.34,
        hip: [0.08, -0.86, 0.14],
        hipR: [1.42, 0.2, 0],
        spR: [0.05, 0, 0.06],
        chR: [0.02, 0, 0.08],
        hdR: [-0.25, 0.75, 0],
        hR: [-0.46, 0.08, 0.72],
        eR: [-1, 0.4, 0],
        hL: [0.5, 0.08, 0.36],
        eL: [1, 0.5, 0],
        fR: [-0.18, 0.03, -0.76],
        aR: [1.5, -0.2],
        fL: [0.17, 0.03, -0.7],
        aL: [1.5, 0.35],
        kR: [-0.2, -1, 0.2],
        kL: [0.5, -1, 0.2],
        ease: 'in',
      },
      { t: 1.42, hip: [0.08, -0.835, 0.14] },
      { t: 1.5, hip: [0.08, -0.865, 0.14] },
      { t: 1.7 },
    ],
    events: [{ t: 1.33, name: 'end' }],
  };
  return C;
}
