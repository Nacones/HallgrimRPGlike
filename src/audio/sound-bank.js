// HALLGRIM — catálogo de sonidos. R[nombre] = { d (s), v (variaciones), pri 0..5, wet, peak dBFS, drive, duck, bus, make(kit) }
import { rnd, BELL, IRON, STONE, BONE, GLASS, whisperData } from './synth.js';

export const ELEMENTS = ['fuego', 'hielo', 'rayo', 'tierra', 'sombra', 'luz'];
export const REACTIONS = {
  vapor: ['fuego', 'hielo'],
  sobrecarga: ['fuego', 'rayo'],
  magma: ['fuego', 'tierra'],
  fuego_negro: ['fuego', 'sombra'],
  nova_solar: ['fuego', 'luz'],
  superconductor: ['hielo', 'rayo'],
  permafrost: ['hielo', 'tierra'],
  noche_eterna: ['hielo', 'sombra'],
  prisma: ['hielo', 'luz'],
  magnetismo: ['rayo', 'tierra'],
  tormenta_vacio: ['rayo', 'sombra'],
  juicio_celeste: ['rayo', 'luz'],
  tumba: ['tierra', 'sombra'],
  floracion: ['tierra', 'luz'],
  eclipse: ['sombra', 'luz'],
};

export const R = Object.create(null);
/** otros nombres con los que el juego pide un mismo sonido */
export const ALIAS = { arrow: 'bow', slam: 'brute_slam', reaction_quake: 'quake' };

const def = (name, o, make) => {
  R[name] = {
    d: 0.6,
    v: 2,
    pri: 2,
    wet: 0.18,
    peak: -4,
    drive: 0,
    duck: 0,
    bus: 'sfx',
    max: 4,
    ...o,
    make,
  };
};

const p = () => rnd(0.93, 1.07);

// ---------- piezas comunes ----------

const stones = (k, at, n, span, g) =>
  k.grains(at, n, span, g, { f0: 220, f1: 2600, dur: 0.014, noisy: 1 });

// metal que golpea: caída muy corta, dominado por el ruido del choque (no canta)
const clank = (k, at, g, f = 1, tau = 0.014) => {
  k.hit(at, g, tau, [
    [650 * f, 2.2, 0.8],
    [1730 * f, 2.6, 1],
    [3900 * f, 2, 0.7],
  ]);
  k.hit(at, g * 0.8, 0.003, [[5500, 0.6, 1]], 0.0002);
};

const wood = (k, at, g, tau = 0.012, f = 1) =>
  k.hit(at, g, tau, [
    [165 * f, 0.7, 1],
    [395 * f, 0.8, 0.8],
    [910 * f, 0.6, 0.6],
    [2800 * f, 0.35, 0.6],
  ]);
const sparkle = (k, at, n, span, g) =>
  k.grains(at, n, span, g, {
    f0: 3500,
    f1: 10000,
    dur: 0.0025,
    q: 0.8,
    noisy: 1,
    shape: 1,
  });
const air = (k, at, dur, f, f1, g, q = 0.8) =>
  k.noise({ at, f, f1, q, a: dur * 0.45, d: dur * 0.55, g });

// ---------- elementos: cast (preparación + salida), impact, zone ----------
export const EL = {
  fuego(k, t, s, kind) {
    const cast = kind === 'cast';
    const zone = kind === 'zone';
    k.noise({
      at: t,
      f: cast ? 200 : 2600,
      f1: cast ? 1700 : 180,
      type: 'lowpass',
      q: 1.4,
      a: zone ? 0.25 : cast ? 0.2 : 0.004,
      d: zone ? 1.1 : 0.55,
      g: s,
      buf: 'brown',
      am: 0.75,
      amf: 17,
    });
    k.noise({
      at: t,
      f: cast ? 500 : 900,
      f1: cast ? 1300 : 350,
      q: 0.8,
      a: zone ? 0.3 : cast ? 0.18 : 0.004,
      d: zone ? 1 : 0.4,
      g: s * 0.45,
      am: 0.9,
      amf: 23,
    });
    k.grains(t + (cast ? 0.08 : 0.02), zone ? 60 : 30, zone ? 1.2 : 0.5, s * 0.55, {
      f0: 1500,
      f1: 7000,
      dur: 0.004,
      noisy: 1,
      shape: zone ? 1 : 1.6,
    });

    if (kind === 'impact') {
      k.thump(t, 62, 0.3, s * 0.55);
    }
  },
  hielo(k, t, s, kind) {
    if (kind === 'cast') {
      k.creak(t, 0.3, 14, s * 0.55, 3.2, 0.7);
      air(k, t, 0.45, 2500, 8500, s * 0.45, 1);
      sparkle(k, t + 0.05, 22, 0.35, s * 0.3);
    } else if (kind === 'zone') {
      k.rub(t, 1.4, 4600, s * 0.35, 0.8, 9);
      k.creak(t + 0.1, 1.1, 16, s * 0.35, 3, 0);
      sparkle(k, t, 24, 1.2, s * 0.2);
    } else {
      k.noise({ at: t, f: 7000, type: 'highpass', a: 0.0005, d: 0.07, g: s });
      k.hit(t, s, 0.02, [
        [1400, 1.5, 1],
        [3300, 2, 0.8],
        [6100, 1.5, 0.6],
      ]);

      for (let i = 0; i < 5; i++) {
        k.modal(t + rnd(0.01, 0.2), rnd(1800, 4600), GLASS.slice(0, 3), 0.05, s * 0.12, {
          strike: 0.8,
        });
      }

      k.grains(t + 0.03, 30, 0.45, s * 0.3, {
        f0: 3000,
        f1: 9000,
        dur: 0.006,
        noisy: 0.6,
      });
      k.thump(t, 110, 0.12, s * 0.4, 0);
    }
  },
  rayo(k, t, s, kind) {
    const zap = (at, g, d) => {
      k.noise({
        at,
        f: 1200,
        type: 'highpass',
        a: 0.0003,
        d: 0.022,
        g: g * 1.2,
      });
      k.fm({
        at,
        f: rnd(1300, 2200),
        f1: 140,
        ratio: rnd(1.3, 2.9),
        idx: 9,
        idx1: 2,
        d,
        g: g * 0.35,
      });
    };

    const buzz = (at, d, g) => {
      k.fm({
        at,
        f: 100,
        f1: 95,
        ratio: 5.01,
        idx: 7,
        idx1: 5,
        type: 'sawtooth',
        a: 0.015,
        d,
        g: g * 0.25,
      });
      k.noise({
        at,
        f: 3400,
        q: 1.2,
        a: 0.01,
        d,
        g: g * 0.55,
        am: 1,
        amf: rnd(41, 67),
      });
    };

    if (kind === 'cast') {
      buzz(t, 0.4, s);
      zap(t + 0.2, s * 0.8, 0.12);

      for (let i = 0; i < 4; i++) {
        zap(t + rnd(0.02, 0.18), s * 0.3, 0.03);
      }
    } else if (kind === 'zone') {
      buzz(t, 1.3, s * 0.8);

      for (let i = 0; i < 8; i++) {
        zap(t + rnd(0, 1.1), s * rnd(0.3, 0.7), 0.05);
      }
    } else {
      zap(t, s * 1.3, 0.14);
      zap(t + 0.035, s * 0.9, 0.09);
      zap(t + 0.11, s * 0.5, 0.06);
      buzz(t + 0.03, 0.45, s * 1.2);
      k.thump(t, 75, 0.15, s * 0.3, 0);
      k.grains(t + 0.05, 18, 0.3, s * 0.35, {
        f0: 2500,
        f1: 9000,
        dur: 0.003,
        noisy: 1,
      });
    }
  },
  tierra(k, t, s, kind) {
    const cast = kind === 'cast';
    const zone = kind === 'zone';
    k.noise({
      at: t,
      f: cast ? 90 : 500,
      f1: cast ? 420 : 60,
      type: 'lowpass',
      q: 1.2,
      a: zone ? 0.3 : cast ? 0.25 : 0.004,
      d: zone ? 1.1 : cast ? 0.25 : 0.7,
      g: s,
      buf: 'brown',
      am: 0.5,
      amf: 13,
    });
    stones(k, t + (cast ? 0.05 : 0.01), zone ? 45 : 34, zone ? 1.2 : cast ? 0.35 : 0.6, s * 0.85);

    if (kind === 'impact') {
      k.thump(t, 46, 0.45, s);
      k.modal(t, 180 * p(), STONE, 0.22, s * 0.5, { strike: 1 });
      k.modal(t + 0.05, 310 * p(), STONE, 0.14, s * 0.3);
    } else {
      k.tone({ at: t, f: 38, f1: 52, a: 0.25, d: zone ? 1 : 0.3, g: s * 0.6 });
    }
  },
  sombra(k, t, s, kind) {
    const zone = kind === 'zone';
    const len = zone ? 1.4 : kind === 'cast' ? 0.55 : 0.4;
    k.data(whisperData(len, { syl: zone ? 4 : 8, formants: [420, 1250, 2600] }), {
      at: t,
      g: s * 3.2,
    });

    if (kind === 'impact') {
      const hit = t + 0.16;
      k.data(whisperData(0.18, { formants: [700, 1800, 3200] }), {
        at: t,
        g: s * 3,
      });
      k.thump(hit, 42, 0.45, s, 0);
      k.noise({
        at: hit,
        f: 900,
        f1: 80,
        type: 'lowpass',
        d: 0.45,
        g: s * 0.9,
        buf: 'brown',
      });
      k.rub(hit, 0.35, 240, s * 0.45, 1, 30);
    } else {
      k.noise({
        at: t,
        f: kind === 'cast' ? 60 : 90,
        f1: kind === 'cast' ? 420 : 110,
        type: 'lowpass',
        q: 1,
        a: len * 0.7,
        d: len * 0.4,
        g: s * 1.1,
        buf: 'brown',
      });
      k.rub(t, len, 700, s * 0.2, 0.7, 11);
    }
  },
  // luz: aire que arde y chispas, sin campanas ni acordes
  luz(k, t, s, kind) {
    if (kind === 'cast') {
      air(k, t, 0.55, 900, 7500, s * 0.55, 0.7);
      sparkle(k, t + 0.1, 40, 0.45, s * 0.45);
      k.noise({
        at: t,
        f: 120,
        f1: 600,
        type: 'lowpass',
        a: 0.3,
        d: 0.15,
        g: s * 0.7,
        buf: 'brown',
      });
    } else if (kind === 'zone') {
      k.rub(t, 1.45, 5200, s * 0.4, 0.6, 14, 0.7);
      air(k, t, 1.4, 1100, 1600, s * 0.3, 0.6);
      sparkle(k, t, 60, 1.3, s * 0.3);
    } else {
      k.hit(
        t,
        s,
        0.012,
        [
          [2400, 0.7, 1],
          [6500, 0.8, 0.8],
        ],
        0.0002,
      );
      k.noise({
        at: t,
        f: 9000,
        f1: 2500,
        q: 0.6,
        a: 0.002,
        d: 0.6,
        g: s * 0.6,
      });
      sparkle(k, t + 0.02, 70, 0.8, s * 0.45);
      k.thump(t, 85, 0.22, s * 0.6, 0);
    }
  },
};

// ---------- movimiento y armas ----------
def('swing_light', { d: 0.3, v: 3, pri: 1, peak: -8, wet: 0.1 }, (k) => {
  k.whoosh(0, 450 * p(), 2600 * p(), 0.2, 0.9, 2.2);
  k.whoosh(0.03, 1700, 5200, 0.14, 0.3, 3);
});
def('swing_heavy', { d: 0.6, v: 3, pri: 2, peak: -5, wet: 0.14 }, (k) => {
  k.whoosh(0, 130 * p(), 1200, 0.46, 1, 1.5);
  k.whoosh(0.1, 800, 2800 * p(), 0.28, 0.4, 4);
  k.tone({ at: 0.05, f: 85, f1: 42, a: 0.18, d: 0.28, g: 0.45 });
  k.noise({
    at: 0.05,
    f: 120,
    f1: 500,
    type: 'lowpass',
    a: 0.2,
    d: 0.2,
    g: 0.6,
    buf: 'brown',
  });
});
def('dagger', { d: 0.3, v: 3, pri: 1, peak: -9, wet: 0.08 }, (k) => {
  k.whoosh(0, 1500 * p(), 6500, 0.11, 0.8, 2);
  k.whoosh(0.055, 2200, 7500 * p(), 0.09, 0.5, 2.5);
  k.hit(
    0.06,
    0.12,
    0.008,
    [
      [4200 * p(), 1.5, 1],
      [7000, 1, 0.6],
    ],
    0.004,
  );
});
def('mace', { d: 0.55, v: 3, pri: 2, peak: -6 }, (k) => {
  k.whoosh(0, 110 * p(), 650, 0.34, 1, 1.3);
  k.rub(0.04, 0.3, 320, 0.25, 0.8, 30);

  for (let i = 0; i < 3; i++) {
    clank(k, 0.1 + i * rnd(0.05, 0.08), 0.09, p(), 0.006);
  }
});
def('sickle', { d: 0.45, v: 3, pri: 1, peak: -8 }, (k) => {
  k.whoosh(0, 700, 3800 * p(), 0.2, 0.7, 2.5);
  k.whoosh(0.08, 3600, 900, 0.14, 0.4, 3);
  k.rub(0.04, 0.22, 2800, 0.18, 0.8, 60);
});
def('charge', { d: 0.85, v: 2, pri: 2, peak: -8 }, (k) => {
  k.noise({
    f: 160,
    f1: 1500,
    q: 1.6,
    a: 0.55,
    d: 0.15,
    g: 0.8,
    am: 0.5,
    amf: 19,
  });
  k.noise({
    f: 70,
    f1: 220,
    type: 'lowpass',
    a: 0.55,
    d: 0.2,
    g: 1,
    buf: 'brown',
  });
  k.creak(0.1, 0.6, 12, 0.3, 0.9);
});
def('wave', { d: 0.9, v: 2, pri: 2, peak: -4, wet: 0.25, drive: 1.3 }, (k) => {
  k.whoosh(0, 2600, 260, 0.55, 1, 1.2);
  k.thump(0, 58, 0.35, 0.9);
  k.noise({
    f: 1400,
    f1: 90,
    type: 'lowpass',
    d: 0.55,
    g: 0.7,
    buf: 'brown',
    am: 0.5,
    amf: 17,
  });
  stones(k, 0.02, 18, 0.35, 0.3);
});
def('rune', { d: 0.6, v: 2, pri: 2, peak: -7, wet: 0.28 }, (k) => {
  for (let i = 0; i < 3; i++) {
    k.hit(i * 0.055, 0.6, 0.006, [
      [1500, 1.2, 1],
      [4100, 1.5, 0.7],
    ]);
    air(k, i * 0.055, 0.14, 5600, 1800, 0.4, 2);
  }

  sparkle(k, 0.05, 20, 0.3, 0.25);
});
def('judgement', { d: 2, v: 1, pri: 5, peak: -1.5, drive: 1.8, duck: 0.6, wet: 0.3 }, (k) => {
  k.thump(0, 52, 0.9, 1);
  k.thump(0.07, 36, 1.2, 0.7, 0);
  k.noise({ f: 7000, f1: 200, type: 'lowpass', d: 0.8, g: 0.8 });
  clank(k, 0, 0.7, 0.45, 0.05);
  EL.hielo(k, 0.03, 0.6, 'impact');
  stones(k, 0.05, 30, 0.7, 0.3);
});
def('shield_throw', { d: 0.7, v: 2, pri: 3, peak: -5 }, (k) => {
  k.whoosh(0, 280, 1500, 0.27, 0.9);

  for (let i = 0; i < 4; i++) {
    k.whoosh(0.09 + i * 0.1, 450, 1200, 0.1, 0.55 - i * 0.09, 2);
  }

  clank(k, 0, 0.3, 0.7);
  wood(k, 0, 0.3);
});
def('shield_bounce', { d: 0.4, v: 3, pri: 3, peak: -4, wet: 0.3 }, (k) => {
  clank(k, 0, 0.9, rnd(0.75, 0.95), 0.028);
  wood(k, 0, 0.5, 0.016);
  k.thump(0, 95, 0.09, 0.5);
});
def('shield_catch', { d: 0.4, v: 2, pri: 3, peak: -5 }, (k) => {
  clank(k, 0, 0.4, 0.55, 0.018);
  wood(k, 0, 0.8, 0.02);
  k.thump(0, 108, 0.12, 0.8);
  k.rub(0.02, 0.12, 900, 0.3);
});
def('quake', { d: 1.9, v: 2, pri: 5, peak: -1.5, drive: 1.8, duck: 0.6 }, (k) => {
  k.thump(0, 45, 1, 1);
  k.thump(0.12, 34, 1, 0.6, 0);
  k.noise({
    f: 900,
    f1: 70,
    type: 'lowpass',
    d: 1.3,
    g: 1,
    buf: 'brown',
    am: 0.5,
    amf: 11,
  });
  stones(k, 0.03, 60, 1, 0.5);
  clank(k, 0, 0.3, 0.4, 0.04);
});
def('block', { d: 0.4, v: 3, pri: 3, peak: -4 }, (k) => {
  k.thump(0, 95, 0.14, 0.9);
  wood(k, 0, 0.9, 0.018);
  clank(k, 0, 0.6, p() * 0.8, 0.02);
});
def('parry', { d: 0.9, v: 3, pri: 5, peak: -2, drive: 1.3, duck: 0.55, wet: 0.35 }, (k) => {
  clank(k, 0, 1, 1.5 * p(), 0.035);
  clank(k, 0.012, 0.6, 2.1, 0.02);
  k.modal(0, 1650 * p(), [1, 1.47, 2.09, 2.56], 0.35, 0.16, {
    strike: 1,
    detune: 0.01,
    rolloff: 0.3,
  }); // destello de acero, corto
  k.noise({ f: 4200, type: 'highpass', a: 0.0003, d: 0.09, g: 1 });
  k.thump(0, 74, 0.3, 0.9);
  sparkle(k, 0.01, 30, 0.35, 0.25);
});
def('dash', { d: 0.35, v: 3, pri: 2, peak: -8, wet: 0.1 }, (k) => {
  k.whoosh(0, 220 * p(), 3200, 0.22, 1, 1.2);
  k.noise({ f: 520, f1: 110, type: 'lowpass', d: 0.2, g: 0.6, buf: 'brown' });
  k.grains(0.02, 7, 0.08, 0.2, { f0: 600, f1: 2500, dur: 0.006 });
});
def('shieldrush', { d: 0.8, v: 2, pri: 3, peak: -4 }, (k) => {
  k.whoosh(0, 110, 750, 0.6, 1, 1);
  clank(k, 0.02, 0.25, 0.5, 0.02);

  for (let i = 0; i < 4; i++) {
    k.thump(0.04 + i * 0.115, 62, 0.09, 0.6);
  }
});
// Arco: solo ruido, golpes muy amortiguados y aire. Ningún oscilador (sonaba a guitarra).
def('bow_draw', { hp: 180, d: 0.75, v: 3, pri: 1, peak: -12, wet: 0.08 }, (k) => {
  k.creak(0.02, 0.56, 17, 0.8, p(), 0.6); // las palas ceden
  k.rub(0, 0.68, 1250 * p(), 0.3, 0.4, 28); // cuero del guante
  k.rub(0.15, 0.45, 2900, 0.07, 0.8, 70);
  wood(k, 0.6, 0.45, 0.006, 1.2); // tope del tiro
});

const release = (k, g, heavy) => {
  k.hit(
    0,
    g,
    heavy ? 0.0055 : 0.0042,
    [
      [190, 0.8, 1],
      [430, 0.9, 0.9],
      [860, 0.8, 0.6],
    ],
    0.0002,
  ); // chasquido seco (<35 ms)
  wood(k, 0.002, g * 0.75, heavy ? 0.008 : 0.006, 0.85);
  k.hit(0, g * 0.35, 0.0015, [[2400, 0.6, 1]], 0.0002);
  k.noise({
    at: 0.004,
    f: 900,
    f1: 4200,
    q: 0.9,
    a: 0.022,
    d: 0.05,
    g: g * 0.45,
  }); // latigazo de aire
  k.noise({
    at: 0.02,
    f: 3000,
    f1: 900,
    q: 0.9,
    a: 0.02,
    d: heavy ? 0.24 : 0.17,
    g: g * 0.5,
  }); // flecha que se aleja
};

def('bow', { d: 0.3, v: 3, pri: 2, peak: -5, wet: 0.07 }, (k) => release(k, 0.9, false));
def('bow_heavy', { hp: 140, d: 0.6, v: 3, pri: 3, peak: -3, drive: 1.2, wet: 0.12 }, (k) => {
  release(k, 1, true);
  k.noise({ f: 1100, f1: 450, type: 'lowpass', q: 0.5, d: 0.08, g: 0.9 });
  k.noise({ at: 0.04, f: 2400, f1: 600, q: 1, a: 0.05, d: 0.4, g: 0.4 });
});
def('bow_bash', { hp: 180, d: 0.4, v: 3, pri: 3, peak: -4, wet: 0.1 }, (k) => {
  wood(k, 0, 1, 0.014, p());
  k.hit(0, 0.8, 0.004, [[1900, 0.8, 1]], 0.0002);
  k.noise({ f: 1600, f1: 700, type: 'lowpass', q: 0.5, d: 0.1, g: 0.9 });
  k.rub(0.02, 0.16, 1500, 0.45, 0.35, 90, 0.8);
});
def('kick', { d: 0.35, v: 3, pri: 2, peak: -9, wet: 0.08 }, (k) => {
  k.noise({
    f: 700,
    f1: 1500,
    type: 'bandpass',
    q: 0.7,
    a: 0.05,
    d: 0.12,
    g: 0.9,
  });
  k.rub(0.01, 0.14, 900, 0.5, 0.3, 60, 0.6);
});
def('kick_hit', { hp: 45, d: 0.45, v: 3, pri: 3, peak: -4, wet: 0.1 }, (k) => {
  k.hit(0, 1, 0.03, [
    [62, 1.2, 1],
    [118, 0.8, 0.8],
    [260, 0.4, 0.5],
  ]);
  k.noise({
    f: 900,
    f1: 260,
    type: 'lowpass',
    q: 0.6,
    a: 0.001,
    d: 0.11,
    g: 1,
  });
  k.rub(0.0, 0.12, 1200, 0.4, 0.3, 80, 0.5);
});
def('arrow_hit', { hp: 180, d: 0.35, v: 3, pri: 2, peak: -6, wet: 0.08 }, (k) => {
  k.noise({
    f: 1400,
    f1: 700,
    type: 'lowpass',
    q: 0.5,
    a: 0.0005,
    d: 0.06,
    g: 1,
  }); // golpe sordo
  k.hit(0, 0.8, 0.007, [
    [240, 0.6, 1],
    [640, 0.6, 0.7],
    [2200, 0.35, 0.7],
  ]);
  k.rub(0.015, 0.17, 1100, 0.45, 0.35, 85, 1); // asta: aleteo irregular

  for (let i = 0, t = 0.018; i < 11; i++, t += rnd(0.006, 0.018)) {
    k.hit(
      t,
      0.22 * (1 - i / 12),
      0.0025,
      [
        [rnd(300, 800), 0.5, 1],
        [rnd(1100, 1900), 0.4, 0.7],
        [3500, 0.35, 0.6],
      ],
      0.002,
    );
  }

  k.hit(0.004, 0.3, 0.012, [
    [900, 0.35, 1],
    [3000, 0.35, 0.6],
  ]);
});

// ---------- cuerpo y violencia ----------
def('hit_flesh', { d: 0.45, v: 3, pri: 3, peak: -5, wet: 0.1 }, (k) => {
  k.thump(0, rnd(78, 92), 0.12, 0.95, 0.7);
  k.splat(0.004, 0.55);
  k.modal(0.002, 290 * p(), BONE, 0.05, 0.2, { strike: 0.3 });
});
def('hit_heavy', { d: 0.9, v: 3, pri: 4, peak: -2, drive: 1.6, duck: 0.3 }, (k) => {
  k.noise({ f: 3000, q: 0.7, a: 0.0004, d: 0.05, g: 1 });
  k.thump(0, 55, 0.34, 1);
  k.thump(0.015, 38, 0.45, 0.6, 0);
  k.splat(0.01, 0.7);
  k.modal(0.006, 215 * p(), BONE, 0.11, 0.5, { strike: 0.6 });
  k.grains(0.01, 9, 0.06, 0.4, { f0: 900, f1: 3200, dur: 0.006 });
});
def('crit', { d: 0.8, v: 3, pri: 4, peak: -3, drive: 1.3, wet: 0.25 }, (k) => {
  k.thump(0, 62, 0.25, 1);
  clank(k, 0, 0.8, 1.4, 0.03);
  k.noise({ f: 7000, f1: 1500, q: 0.8, d: 0.16, g: 0.5 });
  k.splat(0.01, 0.4);
});
def('resist', { d: 0.35, v: 2, pri: 2, peak: -9 }, (k) => {
  k.thump(0, 140, 0.07, 0.7, 0);
  k.modal(0, 170 * p(), STONE, 0.12, 0.45, { strike: 0.6 });
  k.noise({ f: 600, type: 'lowpass', d: 0.1, g: 0.5 });
});
def('gore', { d: 0.9, v: 3, pri: 4, peak: -3, drive: 1.3 }, (k) => {
  k.splat(0, 0.9);
  k.splat(0.08, 0.7);
  k.thump(0, 72, 0.18, 0.7);
  k.grains(0, 9, 0.09, 0.7, { f0: 1200, f1: 3600, dur: 0.006 });
  k.noise({
    at: 0.05,
    f: 900,
    f1: 180,
    q: 9,
    d: 0.3,
    g: 1.2,
    am: 0.8,
    amf: 24,
  });
  k.grains(0.3, 10, 0.35, 0.25, { f0: 500, f1: 1700, dur: 0.01 });
});
def('body_fall', { d: 0.7, v: 3, pri: 1, peak: -8 }, (k) => {
  k.thump(0, rnd(52, 70), 0.2, 0.9, 0.2);
  k.thump(rnd(0.09, 0.15), 75, 0.12, 0.55, 0);
  k.noise({ f: 1100, f1: 250, type: 'lowpass', d: 0.25, g: 0.5 });
  clank(k, 0.1, 0.07, rnd(0.6, 0.9), 0.006);
  stones(k, 0.02, 8, 0.2, 0.15);
});
def('cloth', { d: 0.3, v: 3, pri: 0, peak: -16, wet: 0.05 }, (k) => {
  k.noise({
    f: rnd(800, 1600),
    f1: rnd(2000, 3200),
    q: 0.7,
    a: 0.07,
    d: 0.12,
    g: 0.7,
    am: 0.7,
    amf: rnd(19, 33),
  });
});
def('step', { d: 0.22, v: 3, pri: 0, peak: -12, wet: 0.14 }, (k) => {
  k.thump(0, rnd(65, 80), 0.06, 0.7, 0.15);
  k.noise({ f: rnd(700, 1100), d: 0.06, g: 0.3 });
  k.grains(0.008, 6, 0.05, 0.15, { f0: 1200, f1: 4000, dur: 0.004 });
});
def('footstep_stone', { d: 0.25, v: 3, pri: 0, peak: -11, wet: 0.22 }, (k) => {
  k.thump(0, rnd(85, 105), 0.045, 0.6, 0.3);
  k.modal(0, rnd(380, 520), STONE, 0.045, 0.35, { strike: 0.7 });
  k.grains(0.015, 9, 0.07, 0.2, { f0: 1500, f1: 5000, dur: 0.003 });
});
def('hurt', { d: 0.55, v: 3, pri: 4, peak: -4, bus: 'voice', duck: 0.25 }, (k) => {
  k.thump(0, 90, 0.16, 0.6);
  k.voice({
    at: 0.015,
    f: 150 * p(),
    f1: 95,
    d: 0.3,
    a: 0.012,
    g: 1.1,
    F: [720, 1150, 2500],
    F1: [520, 900, 2300],
    rough: 0.55,
  });
  k.splat(0, 0.22);
});
def('death', { d: 2.5, v: 2, pri: 5, peak: -3, bus: 'voice', duck: 0.65, wet: 0.35 }, (k) => {
  k.voice({
    f: 135 * p(),
    f1: 52,
    a: 0.05,
    d: 1.25,
    g: 1,
    F: [700, 1100, 2450],
    F1: [320, 700, 2200],
    rough: 0.7,
    breath: 0.4,
  });
  k.thump(0.8, 45, 0.7, 0.9);
  k.thump(1.0, 70, 0.2, 0.4, 0);
  k.noise({
    f: 300,
    f1: 50,
    type: 'lowpass',
    a: 0.1,
    d: 1.9,
    g: 0.5,
    buf: 'brown',
  });
  clank(k, 0.95, 0.25, 0.45, 0.03);
});

// ---------- enemigos ----------
def('enemy_spawn', { d: 1, v: 3, pri: 2, peak: -7 }, (k) => {
  k.noise({
    f: 100,
    f1: 700,
    type: 'lowpass',
    q: 2,
    a: 0.4,
    d: 0.4,
    g: 1,
    buf: 'brown',
    am: 0.5,
    amf: 15,
  });
  stones(k, 0.08, 30, 0.65, 0.4);
  k.voice({
    at: 0.35,
    f: 70,
    f1: 110 * p(),
    d: 0.4,
    a: 0.15,
    g: 0.35,
    F: [420, 800, 2200],
    rough: 0.8,
  });
});
def('enemy_wind', { d: 0.6, v: 3, pri: 3, peak: -7, bus: 'voice' }, (k) => {
  k.voice({
    f: 86 * p(),
    f1: 145,
    d: 0.3,
    a: 0.22,
    g: 0.9,
    F: [500, 900, 2300],
    F1: [700, 1200, 2500],
    rough: 0.8,
  });
});
def('enemy_swing', { d: 0.35, v: 3, pri: 2, peak: -8 }, (k) => {
  k.whoosh(0, 320 * p(), 1500, 0.24, 0.9, 2.4);
  k.whoosh(0.04, 1100, 2600, 0.16, 0.25, 5);
});
def('enemy_die', { d: 1, v: 3, pri: 3, peak: -5, bus: 'voice' }, (k) => {
  k.voice({
    f: rnd(150, 195),
    f1: 55,
    d: 0.6,
    a: 0.015,
    g: 1,
    F: [640, 1080, 2400],
    F1: [350, 750, 2100],
    rough: 0.85,
    breath: 0.45,
  });
  k.thump(0.36, 60, 0.25, 0.65);
  k.splat(0.04, 0.25);
  k.grains(0.3, 10, 0.3, 0.25, { f0: 600, f1: 2200, dur: 0.008 });
});
def(
  'brute_roar',
  {
    d: 1.6,
    v: 2,
    pri: 4,
    peak: -2.5,
    drive: 1.7,
    bus: 'voice',
    duck: 0.35,
    wet: 0.35,
  },
  (k) => {
    k.voice({
      f: 68 * p(),
      f1: 52,
      d: 1.15,
      a: 0.16,
      g: 1,
      F: [460, 820, 2100],
      F1: [360, 700, 2000],
      rough: 1,
      breath: 0.6,
    });
    k.voice({
      at: 0.04,
      f: 104,
      f1: 70,
      d: 1,
      a: 0.2,
      g: 0.45,
      F: [800, 1300, 2600],
      rough: 0.9,
      breath: 0.4,
    });
    k.tone({ f: 44, f1: 34, a: 0.15, d: 1, g: 0.4 });
  },
);
def('brute_slam', { d: 1.4, v: 2, pri: 5, peak: -1.5, drive: 1.8, duck: 0.55 }, (k) => {
  k.thump(0, 40, 0.8, 1);
  clank(k, 0, 0.5, 0.3, 0.05);
  k.noise({ f: 1900, f1: 90, type: 'lowpass', d: 0.65, g: 0.9 });
  stones(k, 0.03, 40, 0.6, 0.45);
});
def('bolt', { d: 0.6, v: 3, pri: 2, peak: -7, wet: 0.25 }, (k) => {
  air(k, 0, 0.4, 500, 2400, 0.8, 1.2);
  k.rub(0, 0.38, 300, 0.5, 0.8, 25);
  k.thump(0, 90, 0.14, 0.45, 0);
  sparkle(k, 0.02, 12, 0.25, 0.2);
});
def('explosion', { d: 1.5, v: 3, pri: 4, peak: -1.5, drive: 2, duck: 0.5 }, (k) => {
  k.thump(0, 50, 0.7, 1);
  k.noise({ f: 5500, f1: 110, type: 'lowpass', d: 0.85, g: 1 });
  k.noise({
    at: 0.05,
    f: 300,
    f1: 60,
    type: 'lowpass',
    d: 1.1,
    g: 0.8,
    buf: 'brown',
  });
  k.grains(0.08, 30, 0.8, 0.35, { f0: 700, f1: 4500, dur: 0.008, noisy: 1 });
});
def('ui_click', { d: 0.12, v: 2, pri: 1, peak: -12, wet: 0, ui: true }, (k) => {
  wood(k, 0, 0.6, 0.004, 2.2);
  k.thump(0, 130, 0.04, 0.4, 0);
});

// ---------- habilidades sueltas ----------
def('heal', { d: 1.3, v: 2, pri: 3, peak: -8, wet: 0.4 }, (k) => {
  air(k, 0, 1, 350, 1500, 0.8, 1);
  k.noise({
    f: 100,
    f1: 320,
    type: 'lowpass',
    a: 0.45,
    d: 0.6,
    g: 0.8,
    buf: 'brown',
  });
  sparkle(k, 0.2, 40, 0.9, 0.3);
});
def('swap', { d: 0.55, v: 2, pri: 3, peak: -8, wet: 0.3 }, (k) => {
  k.whoosh(0, 300, 4000, 0.22, 0.7, 1.5);
  k.rub(0.05, 0.2, 1100, 0.3);
  clank(k, 0.17, 0.35, 0.8);
  wood(k, 0.17, 0.4);
  k.thump(0.17, 80, 0.15, 0.55, 0);
});
def('freeze', { d: 1.1, v: 2, pri: 3, peak: -5, wet: 0.25 }, (k) => {
  let t = 0;

  for (let i = 0; i < 34; i++) {
    k.modal(t, rnd(1400, 3600) * (1 + i * 0.02), GLASS.slice(0, 3), 0.04, 0.12, { strike: 0.8 });
    t += 0.028 * (1 - i / 45) * rnd(0.5, 1.5);
  }

  k.noise({
    f: 2500,
    f1: 8000,
    q: 1.5,
    a: 0.45,
    d: 0.15,
    g: 0.35,
    am: 0.8,
    amf: 37,
  });
  k.hit(t, 0.6, 0.015, [
    [1300, 1.5, 1],
    [3700, 2, 0.6],
  ]);
});
def('shatter', { d: 1, v: 3, pri: 4, peak: -3, drive: 1.3, wet: 0.25 }, (k) => {
  k.noise({ f: 3500, type: 'highpass', a: 0.0003, d: 0.1, g: 1 });
  k.thump(0, 85, 0.16, 0.8);

  for (let i = 0; i < 14; i++) {
    k.modal(i ? rnd(0, 0.3) : 0, rnd(1100, 4800), GLASS.slice(0, 4), rnd(0.08, 0.3), 0.15, {
      strike: 0.6,
    });
  }

  k.grains(0.02, 40, 0.5, 0.35, { f0: 2500, f1: 9000, dur: 0.006 });
});
// guardias, sellos y mecanismos
def('guard_break', { d: 1.1, v: 3, pri: 5, peak: -2.5, drive: 1.6, duck: 0.35, wet: 0.25 }, (k) => {
  k.thump(0, 62, 0.3, 1);
  clank(k, 0, 1, 0.75, 0.03);
  clank(k, 0.05, 0.6, 1.15, 0.02);
  wood(k, 0.012, 0.8, 0.02, 0.8);
  k.modal(0, 310, IRON.slice(0, 5), 0.32, 0.3, { strike: 0.7 });
  stones(k, 0.06, 26, 0.45, 0.35);
});
def('chain', { d: 1, v: 3, pri: 2, peak: -6, wet: 0.25 }, (k) => {
  let t = 0;

  for (let i = 0; i < 13; i++) {
    clank(k, t, rnd(0.25, 0.8), rnd(0.9, 1.6), 0.012);
    t += rnd(0.025, 0.085);
  }

  k.modal(t, 420, IRON.slice(0, 4), 0.2, 0.25, { strike: 0.6 });
});
def('grind_stone', { d: 1.5, v: 2, pri: 2, peak: -6, drive: 1.2, wet: 0.22 }, (k) => {
  k.rub(0, 1.3, 210, 0.9);
  k.noise({
    f: 120,
    f1: 80,
    type: 'lowpass',
    a: 0.2,
    d: 1.1,
    g: 1,
    buf: 'brown',
    am: 0.6,
    amf: 19,
  });
  stones(k, 0.05, 46, 1.25, 0.4);
  k.thump(1.22, 58, 0.2, 0.7);
});
def('spikes', { d: 0.7, v: 3, pri: 3, peak: -4, drive: 1.3, wet: 0.2 }, (k) => {
  stones(k, 0, 18, 0.12, 0.5);
  k.thump(0.02, 90, 0.12, 0.9);

  for (let i = 0; i < 4; i++) {
    clank(k, 0.03 + i * 0.028, 0.5, rnd(1.2, 1.9), 0.01);
  }

  k.whoosh(0, 900, 3600, 0.16, 0.5, 1.2);
});
def('ward_on', { d: 1.2, v: 2, pri: 3, peak: -7, wet: 0.4 }, (k) => {
  k.noise({ f: 260, f1: 1500, q: 2.5, a: 0.4, d: 0.5, g: 0.6 });
  k.modal(0.3, 196, BELL, 0.7, 0.4, { strike: 0.2 });
  sparkle(k, 0.25, 22, 0.6, 0.22);
});
def('ward_break', { d: 1.2, v: 2, pri: 4, peak: -4, drive: 1.2, wet: 0.35 }, (k) => {
  k.thump(0, 75, 0.2, 0.8);

  for (let i = 0; i < 10; i++) {
    k.modal(i ? rnd(0, 0.3) : 0, rnd(900, 3200), GLASS.slice(0, 4), rnd(0.1, 0.35), 0.18, {
      strike: 0.6,
    });
  }

  k.noise({ f: 2400, f1: 500, q: 0.8, a: 0.001, d: 0.4, g: 0.5 });
});
def('rune_on', { d: 1.1, v: 2, pri: 3, peak: -8, wet: 0.45 }, (k) => {
  k.modal(0, 294, BELL, 0.8, 0.5, { strike: 0.25 });
  k.modal(0.09, 441, BELL.slice(0, 5), 0.6, 0.3, { strike: 0.2 });
  sparkle(k, 0.05, 16, 0.5, 0.2);
});
def('level_up', { d: 2, v: 1, pri: 5, peak: -5, wet: 0.5 }, (k) => {
  k.thump(0, 70, 0.4, 0.7);
  [196, 294, 392, 588].forEach((f, i) => k.modal(i * 0.13, f, BELL, 1.1, 0.34, { strike: 0.2 }));
  k.noise({ f: 400, f1: 2600, q: 1, a: 0.6, d: 0.9, g: 0.4 });
  sparkle(k, 0.35, 40, 1.2, 0.22);
});
def('soul_in', { d: 0.9, v: 3, pri: 2, peak: -8, wet: 0.45 }, (k) => {
  k.noise({ f: 1900, f1: 420, q: 5, a: 0.35, d: 0.3, g: 0.8 });
  k.noise({ f: 700, f1: 240, q: 7, a: 0.4, d: 0.3, g: 0.6, am: 0.5, amf: 7 });
  k.modal(0.5, 233, BELL.slice(0, 4), 0.35, 0.25, { strike: 0.1 });
});
def('soul_out', { d: 1.1, v: 3, pri: 2, peak: -8, wet: 0.45 }, (k) => {
  k.noise({ f: 300, f1: 2100, q: 5, a: 0.08, d: 0.8, g: 0.8 });
  k.noise({ f: 520, f1: 900, q: 8, a: 0.1, d: 0.8, g: 0.5, am: 0.5, amf: 6 });
});
def('zap', { d: 0.5, v: 3, pri: 3, peak: -5, drive: 1.5, wet: 0.2 }, (k) => {
  k.noise({ f: 3200, type: 'highpass', a: 0.0003, d: 0.05, g: 1 });
  k.noise({ at: 0.02, f: 1800, q: 1, a: 0.004, d: 0.22, g: 0.7, am: 0.95, amf: 61 });
  k.grains(0, 30, 0.28, 0.4, { f0: 1800, f1: 8000, dur: 0.003, noisy: 1 });
});

// cosas que se rompen: el estallido, y el golpe suelto de cada trozo al caer
def('rompe_madera', { d: 0.9, v: 4, pri: 2, peak: -6, drive: 1.2, wet: 0.2, max: 3 }, (k) => {
  wood(k, 0, 1, 0.03, 0.8);
  k.thump(0, 95, 0.09, 0.7);

  for (let i = 0; i < 9; i++) {
    wood(k, rnd(0.02, 0.42), rnd(0.12, 0.45), 0.011, rnd(0.9, 1.9));
  }

  k.grains(0, 34, 0.22, 0.4, { f0: 900, f1: 5200, dur: 0.005, noisy: 1 });
});
def('rompe_barro', { d: 0.9, v: 4, pri: 2, peak: -7, drive: 1.1, wet: 0.2, max: 3 }, (k) => {
  k.thump(0, 150, 0.05, 0.6);
  k.noise({ f: 2100, q: 0.7, a: 0.0003, d: 0.05, g: 0.8 });

  for (let i = 0; i < 12; i++) {
    k.modal(i ? rnd(0, 0.38) : 0, rnd(620, 1900), STONE.slice(0, 4), rnd(0.02, 0.06), 0.2, {
      strike: 0.8,
    });
  }

  stones(k, 0.02, 26, 0.4, 0.35);
});
def('trozo_madera', { d: 0.25, v: 4, pri: 0, peak: -10, wet: 0.14, max: 3 }, (k) =>
  wood(k, 0, 0.8, 0.012, rnd(1.1, 1.6)),
);
def('trozo_barro', { d: 0.25, v: 4, pri: 0, peak: -11, wet: 0.14, max: 3 }, (k) => {
  k.modal(0, rnd(900, 2100), STONE.slice(0, 4), 0.035, 0.6, { strike: 0.9 });
  stones(k, 0.004, 4, 0.05, 0.3);
});
def('thunder', { d: 2.6, v: 3, pri: 4, peak: -1.5, drive: 1.9, duck: 0.6, wet: 0.35 }, (k) => {
  k.noise({ f: 1500, type: 'highpass', a: 0.0003, d: 0.05, g: 1 });
  k.noise({
    at: 0.025,
    f: 6000,
    f1: 400,
    type: 'lowpass',
    d: 0.3,
    g: 1,
    am: 1,
    amf: 53,
  });
  k.thump(0.02, 44, 0.8, 1);
  k.noise({
    at: 0.08,
    f: 420,
    f1: 60,
    type: 'lowpass',
    a: 0.05,
    d: 2.2,
    g: 1,
    buf: 'brown',
    am: 0.8,
    amf: 5.5,
  });
});
def('meteor', { d: 2.6, v: 2, pri: 5, peak: -1.5, drive: 1.9, duck: 0.65, wet: 0.3 }, (k) => {
  // cae (0..0.55 s) y estalla
  k.noise({
    f: 2600,
    f1: 260,
    q: 2.5,
    a: 0.5,
    d: 0.08,
    g: 0.7,
    am: 0.5,
    amf: 25,
  });
  k.tone({ f: 900, f1: 90, type: 'triangle', a: 0.5, d: 0.08, g: 0.2 });
  k.thump(0.56, 40, 1.2, 1);
  k.noise({ at: 0.56, f: 5000, f1: 90, type: 'lowpass', d: 1.2, g: 1 });
  EL.fuego(k, 0.6, 0.7, 'zone');
  stones(k, 0.6, 50, 1, 0.45);
});
def('blackhole', { d: 2.2, v: 1, pri: 4, peak: -4, duck: 0.4, wet: 0.35 }, (k) => {
  k.noise({
    f: 60,
    f1: 260,
    type: 'lowpass',
    q: 2,
    a: 1.3,
    d: 0.8,
    g: 1.4,
    buf: 'brown',
    am: 0.6,
    amf: 5,
  });
  k.noise({ f: 3000, f1: 90, q: 2, a: 1.2, d: 0.7, g: 0.8, am: 0.6, amf: 8 });
  k.thump(1.5, 34, 0.5, 0.8, 0);
  k.data(whisperData(1.9, { syl: 3, formants: [300, 900, 2100] }), {
    g: 2.5,
  });
});
def('raven', { d: 0.8, v: 3, pri: 2, peak: -8, bus: 'voice', wet: 0.3 }, (k) => {
  for (let i = 0; i < 2; i++) {
    k.voice({
      at: i * rnd(0.22, 0.28),
      f: rnd(420, 520),
      f1: 330,
      d: 0.14,
      a: 0.012,
      g: 0.9,
      F: [1250, 1900, 3300],
      F1: [950, 1600, 3000],
      rough: 1,
      breath: 0.7,
    });
  }

  for (let i = 0; i < 4; i++) {
    k.noise({
      at: 0.04 + i * 0.11,
      f: 700,
      f1: 300,
      type: 'lowpass',
      a: 0.025,
      d: 0.05,
      g: 0.4,
    });
  }
});
def('bomb', { d: 1.2, v: 3, pri: 3, peak: -2.5, drive: 1.8, duck: 0.3 }, (k) => {
  k.thump(0, 68, 0.3, 1);
  k.modal(0, 900 * p(), BONE, 0.06, 0.4, { strike: 0.8 });
  k.noise({ f: 3800, f1: 200, type: 'lowpass', d: 0.4, g: 0.9 });
  EL.fuego(k, 0.02, 0.55, 'cast');
  k.grains(0.03, 14, 0.25, 0.3, { f0: 2000, f1: 6000, dur: 0.006 });
});
def('teleport', { d: 0.7, v: 2, pri: 3, peak: -6, wet: 0.3 }, (k) => {
  k.whoosh(0, 300, 6000, 0.14, 1, 1.5);
  k.rub(0, 0.14, 1600, 0.3, 1, 90);
  EL.rayo(k, 0.13, 0.55, 'impact');
  k.whoosh(0.15, 4000, 300, 0.25, 0.35, 1.5);
});

// ---------- por elemento ----------
for (const el of ELEMENTS) {
  def('cast_' + el, { d: el === 'sombra' ? 1.1 : 0.85, v: 2, pri: 3, peak: -6, wet: 0.28 }, (k) =>
    EL[el](k, 0, 0.85, 'cast'),
  );
  def(
    'impact_' + el,
    {
      d: el === 'luz' ? 1.1 : 1.2,
      v: 2,
      pri: 3,
      peak: -3.5,
      drive: 1.2,
      wet: 0.25,
      max: 3,
    },
    (k) => EL[el](k, 0, 0.9, 'impact'),
  );
  def('zone_' + el, { d: 1.6, v: 1, pri: 1, peak: -9, wet: 0.25, max: 2 }, (k) =>
    EL[el](k, 0, 0.7, 'zone'),
  );
}

// ---------- reacciones: los dos elementos + un acento propio ----------
const ACCENT = {
  vapor: (k) => {
    k.noise({
      at: 0.06,
      f: 5200,
      f1: 2200,
      type: 'highpass',
      a: 0.02,
      d: 1.1,
      g: 0.8,
      am: 0.35,
      amf: 21,
    });
    k.grains(0.1, 25, 0.6, 0.2, { f0: 2000, f1: 7000, dur: 0.004 });
  },
  sobrecarga: (k) => {
    k.fm({ f: 120, f1: 1600, ratio: 2.3, idx: 8, a: 0.1, d: 0.02, g: 0.3 });
    k.thump(0.12, 42, 0.7, 1);
    k.noise({ at: 0.12, f: 6000, f1: 150, type: 'lowpass', d: 0.6, g: 0.9 });
  },
  magma: (k) => {
    for (let i = 0; i < 14; i++) {
      const t = 0.08 + i * 0.07 + rnd(0, 0.04);
      k.tone({
        at: t,
        f: rnd(70, 150),
        f1: rnd(200, 380),
        a: 0.02,
        d: 0.04,
        g: 0.4,
      });
    }

    k.noise({
      f: 260,
      f1: 90,
      type: 'lowpass',
      a: 0.1,
      d: 1.2,
      g: 0.8,
      buf: 'brown',
    });
  },
  fuego_negro: (k) => {
    k.voice({
      at: 0.03,
      f: 58,
      f1: 41,
      d: 0.9,
      g: 0.6,
      F: [300, 650, 1900],
      rough: 1,
      breath: 0.9,
    });
    k.data(
      whisperData(0.8, {
        formants: [800, 1700, 3100],
        syl: 13,
        reverse: false,
      }),
      {
        at: 0.1,
        g: 2.4,
      },
    );
  },
  nova_solar: (k) => {
    air(k, 0, 0.27, 300, 9000, 0.8, 1.2);
    k.thump(0.23, 48, 0.8, 1);
    k.noise({ at: 0.23, f: 7000, f1: 500, type: 'lowpass', d: 0.8, g: 0.9 });
    sparkle(k, 0.25, 40, 0.7, 0.3);
  },
  superconductor: (k) => {
    k.rub(0.04, 0.8, 6000, 0.5, 1.2, 90, 1);
    k.creak(0.05, 0.6, 22, 0.4, 3.5, 0.6);
    air(k, 0.04, 0.5, 800, 5000, 0.5, 1.5);
  },
  permafrost: (k) => {
    k.creak(0.05, 0.8, 18, 0.8, 1.6, 0.3);
    k.thump(0.06, 46, 0.7, 0.8, 0);
    stones(k, 0.1, 20, 0.6, 0.3);
  },
  noche_eterna: (k) => {
    k.noise({
      at: 0.05,
      f: 500,
      f1: 70,
      type: 'lowpass',
      q: 2,
      a: 0.5,
      d: 0.9,
      g: 1.2,
      buf: 'brown',
      am: 0.7,
      amf: 4,
    });
    k.data(whisperData(1.1, { formants: [350, 900, 2000], syl: 3 }), {
      at: 0.1,
      g: 2.4,
    });
    k.creak(0.4, 0.8, 10, 0.3, 3, 0);
  },
  prisma: (k) => {
    for (let i = 0; i < 12; i++) {
      k.modal(0.04 + rnd(0, 0.5), rnd(2000, 6000), GLASS.slice(0, 3), 0.07, 0.14, { strike: 0.6 });
    }

    sparkle(k, 0.05, 50, 0.7, 0.35);
  },
  magnetismo: (k) => {
    k.noise({ f: 200, f1: 2600, q: 3, a: 0.45, d: 0.08, g: 1 });
    k.rub(0, 0.5, 180, 0.6, 1, 50, 1);
    k.thump(0.5, 50, 0.5, 1);
    clank(k, 0.5, 0.8, 0.5, 0.05);
  },
  tormenta_vacio: (k) => {
    for (let i = 0; i < 7; i++) {
      const t = 0.1 + i * 0.1;
      k.noise({ at: t, f: 1500, type: 'highpass', d: 0.02, g: 0.7 - i * 0.06 });
      k.hit(t, 0.4 - i * 0.04, 0.012, [
        [rnd(200, 900), 1, 1],
        [rnd(1500, 3000), 1, 0.5],
      ]);
    }

    k.noise({
      f: 700,
      f1: 50,
      type: 'lowpass',
      a: 0.5,
      d: 0.9,
      g: 1,
      buf: 'brown',
    });
  },
  juicio_celeste: (k) => {
    air(k, 0, 0.32, 600, 8000, 0.6, 1);
    k.noise({ at: 0.3, f: 1200, type: 'highpass', d: 0.05, g: 1 });
    k.thump(0.31, 42, 0.9, 1);
    k.noise({
      at: 0.35,
      f: 500,
      f1: 70,
      type: 'lowpass',
      d: 1.2,
      g: 0.8,
      buf: 'brown',
      am: 0.7,
      amf: 6,
    });
  },
  tumba: (k) => {
    k.noise({ f: 700, f1: 130, q: 2, a: 0.3, d: 0.15, g: 1, am: 0.9, amf: 28 });
    k.thump(0.48, 38, 0.8, 1);
    k.modal(0.48, 92, STONE, 0.3, 0.45, { strike: 1 });
    stones(k, 0.5, 20, 0.4, 0.3);
  },
  floracion: (k) => {
    k.creak(0.03, 0.8, 24, 0.55, 1.3, 0);
    k.rub(0.05, 0.8, 1800, 0.35, 0.6, 20);
    sparkle(k, 0.2, 30, 0.7, 0.2);
  },
  eclipse: (k) => {
    k.data(whisperData(1, { formants: [500, 1400, 2800], syl: 4 }), { g: 2.5 });
    air(k, 0.1, 0.95, 200, 3000, 0.5, 1);
    k.thump(1.02, 36, 0.8, 1);
    k.noise({ at: 1.03, f: 5000, f1: 300, type: 'lowpass', d: 0.6, g: 0.6 });
    sparkle(k, 1.03, 30, 0.6, 0.3);
  },
};

for (const [name, [a, b]] of Object.entries(REACTIONS)) {
  def(
    'reaction_' + name,
    {
      d: 2.1,
      v: 1,
      pri: 5,
      peak: -2,
      drive: 1.5,
      duck: 0.45,
      wet: 0.3,
      max: 2,
    },
    (k) => {
      EL[a](k, 0, 0.6, 'impact');
      EL[b](k, 0.07, 0.55, 'impact');
      ACCENT[name](k);
    },
  );
}

// ---------- v3: habilidades nuevas ----------
def('geyser', { d: 1.1, v: 2, pri: 3, peak: -3, drive: 1.4, duck: 0.25, max: 3 }, (k) => {
  k.thump(0, 58, 0.3, 1);
  k.noise({
    f: 250,
    f1: 3800,
    q: 0.7,
    a: 0.09,
    d: 0.55,
    g: 1,
    am: 0.6,
    amf: 29,
  });
  k.noise({
    at: 0.03,
    f: 600,
    f1: 100,
    type: 'lowpass',
    d: 0.8,
    g: 0.9,
    buf: 'brown',
  });
  k.grains(0.15, 24, 0.7, 0.35, { f0: 800, f1: 5000, dur: 0.005, noisy: 1 });
});
def('icewall', { d: 1.1, v: 2, pri: 3, peak: -4, wet: 0.25 }, (k) => {
  for (let i = 0; i < 6; i++) {
    k.hit(i * 0.055, 0.8, 0.012, [
      [rnd(700, 1200), 1.5, 1],
      [rnd(2600, 4200), 2, 0.7],
    ]);
    k.thump(i * 0.055, 90, 0.06, 0.4, 0);
  }

  k.creak(0.05, 0.7, 20, 0.5, 2.8, 0.2);
  air(k, 0, 0.7, 6000, 2500, 0.3);
  stones(k, 0, 16, 0.4, 0.2);
});
def('sticky_tick', { d: 0.1, v: 2, pri: 3, peak: -7, wet: 0.05 }, (k) => {
  k.hit(0, 1, 0.004, [
    [1500, 2, 1],
    [3400, 1.5, 0.6],
  ]);
  wood(k, 0, 0.4, 0.004, 1.6);
});
def('rod', { d: 0.9, v: 2, pri: 3, peak: -5, wet: 0.2 }, (k) => {
  wood(k, 0, 1, 0.014);
  clank(k, 0, 0.5, 0.8, 0.02);
  k.thump(0, 80, 0.15, 0.7, 0);

  for (let i = 0; i < 14; i++) {
    k.hit(0.08 + rnd(0, 0.65), rnd(0.2, 0.7), 0.002, [[rnd(2500, 6000), 0.8, 1]], 0.0002);
  }

  k.rub(0.05, 0.75, 3600, 0.3, 0.8, 100, 1);
});
def('iceblock', { d: 1.2, v: 2, pri: 3, peak: -5, wet: 0.3 }, (k) => {
  k.creak(0, 0.4, 26, 0.6, 3, 0.8);
  air(k, 0, 0.55, 1500, 7000, 0.5);
  k.thump(0.38, 70, 0.3, 0.8, 0);
  k.hit(0.38, 0.9, 0.03, [
    [600, 1.5, 1],
    [2200, 2, 0.7],
  ]);
  sparkle(k, 0.4, 30, 0.6, 0.25);
});
def('jaws', { d: 0.9, v: 2, pri: 3, peak: -3, drive: 1.4, duck: 0.2 }, (k) => {
  stones(k, 0, 22, 0.22, 0.6);
  k.noise({
    f: 100,
    f1: 600,
    type: 'lowpass',
    a: 0.2,
    d: 0.05,
    g: 1,
    buf: 'brown',
  });
  k.hit(
    0.24,
    1,
    0.022,
    [
      [210, 1.2, 1],
      [560, 1.4, 0.8],
      [1700, 1, 0.6],
    ],
    0.0002,
  );
  k.thump(0.24, 50, 0.35, 1);
  k.splat(0.26, 0.35);
  stones(k, 0.28, 12, 0.3, 0.35);
});
def('drain', { d: 0.7, v: 3, pri: 2, peak: -9, wet: 0.25 }, (k) => {
  air(k, 0, 0.5, 2400, 350, 0.8, 1.3);
  k.rub(0, 0.5, 500, 0.4, 1, 18);

  for (let i = 0; i < 2; i++) {
    k.thump(0.18 + i * 0.16, 62, 0.08, 0.7, 0);
  }
});
def('barrier_gain', { d: 0.6, v: 2, pri: 2, peak: -10, wet: 0.3 }, (k) => {
  air(k, 0, 0.3, 500, 3500, 0.7, 1);
  k.thump(0.2, 140, 0.12, 0.6, 0);
  k.hit(
    0.2,
    0.4,
    0.02,
    [
      [900, 2, 1],
      [2700, 2, 0.6],
    ],
    0.003,
  );
  sparkle(k, 0.2, 18, 0.3, 0.25);
});
def('poison', { d: 0.3, v: 3, pri: 1, peak: -12, wet: 0.08, max: 2 }, (k) => {
  // siseo húmedo corto
  k.noise({
    f: 6500 * p(),
    f1: 3000,
    q: 1,
    a: 0.015,
    d: 0.2,
    g: 0.8,
    am: 0.8,
    amf: 47,
  });
  k.splat(0, 0.2);
  k.grains(0.02, 12, 0.18, 0.3, { f0: 900, f1: 3500, dur: 0.004, noisy: 0.6 });
});
def(
  'fury_max',
  {
    d: 1.3,
    v: 2,
    pri: 4,
    peak: -3,
    drive: 1.6,
    duck: 0.3,
    wet: 0.25,
    flat: true,
  },
  (k) => {
    // latido grave y respiración
    for (const at of [0, 0.19, 0.62, 0.81]) {
      k.thump(at, at % 0.62 ? 48 : 58, 0.16, 1, 0);
      k.hit(at, 0.35, 0.014, [
        [190, 1, 1],
        [330, 1, 0.5],
      ]);
    }

    air(k, 0.05, 0.5, 300, 900, 0.5, 1.2);
    air(k, 0.6, 0.65, 1100, 250, 0.6, 1.2);
    k.voice({
      at: 0.55,
      f: 74,
      f1: 58,
      d: 0.5,
      a: 0.12,
      g: 0.45,
      F: [520, 900, 2300],
      rough: 0.9,
      breath: 0.9,
    });
  },
);

// ---------- v3: avisos (flat: se oyen igual a cualquier distancia) ----------
// imparable = grave, doble golpe y gruñido que sube. parable = un «ting» de acero, agudo y corto.
def(
  'telegraph',
  {
    d: 0.65,
    v: 1,
    pri: 5,
    peak: -2,
    drive: 2.2,
    duck: 0.5,
    wet: 0.1,
    flat: true,
    max: 2,
  },
  (k) => {
    for (const at of [0, 0.17]) {
      k.thump(at, 55, 0.13, 1, 0);
      k.hit(at, 0.8, 0.02, [
        [220, 1.5, 1],
        [420, 1.5, 0.7],
      ]);
    }

    k.fm({
      f: 62,
      f1: 96,
      ratio: 0.5,
      idx: 5,
      idx1: 7,
      type: 'sawtooth',
      a: 0.28,
      d: 0.3,
      g: 0.45,
    });
  },
);
def('telegraph_parry', { d: 0.3, v: 1, pri: 5, peak: -5, wet: 0.2, flat: true, max: 2 }, (k) => {
  k.hit(
    0,
    0.8,
    0.006,
    [
      [4200, 2, 1],
      [7800, 2, 0.7],
    ],
    0.0002,
  );
  k.modal(0, 2350, [1, 1.47, 2.09], 0.22, 0.45, {
    strike: 0.4,
    detune: 0.002,
  });
});

// ---------- v3: jefes ----------
const roar = (k, at, f, f1, d, g, F) => {
  k.voice({
    at,
    f,
    f1,
    d,
    a: d * 0.14,
    g,
    F,
    F1: F.map((x) => x * 0.75),
    rough: 1,
    breath: 0.75,
    vib: 0.1,
  });
  k.noise({
    at,
    f: f * 8,
    f1: f * 4,
    q: 0.8,
    a: d * 0.15,
    d: d * 0.8,
    g: g * 0.35,
    am: 0.9,
    amf: 33,
  });
};

def(
  'boss_intro',
  {
    d: 3,
    v: 1,
    pri: 5,
    peak: -1.5,
    drive: 1.7,
    duck: 0.7,
    wet: 0.45,
    flat: true,
  },
  (k) => {
    k.thump(0, 36, 1.4, 1);
    k.noise({
      f: 1800,
      f1: 60,
      type: 'lowpass',
      d: 2.2,
      g: 0.9,
      buf: 'brown',
      am: 0.5,
      amf: 7,
    });
    clank(k, 0, 0.6, 0.3, 0.09);
    roar(k, 0.55, 62, 44, 1.9, 0.9, [420, 780, 2100]);
    k.thump(1.1, 44, 0.7, 0.6, 0);
    stones(k, 0.1, 40, 1.6, 0.35);
  },
);
def(
  'boss_phase',
  {
    d: 2,
    v: 1,
    pri: 5,
    peak: -1.5,
    drive: 1.8,
    duck: 0.6,
    wet: 0.4,
    flat: true,
  },
  (k) => {
    air(k, 0, 0.45, 150, 5000, 0.8, 1);
    k.thump(0.42, 38, 1.1, 1);
    k.noise({ at: 0.42, f: 6000, f1: 90, type: 'lowpass', d: 1.1, g: 1 });
    roar(k, 0.45, 82, 55, 1.2, 0.8, [520, 900, 2300]);
    clank(k, 0.42, 0.6, 0.45, 0.07);
  },
);
def(
  'berserker_roar',
  {
    d: 1.3,
    v: 2,
    pri: 4,
    peak: -2.5,
    drive: 1.8,
    bus: 'voice',
    duck: 0.3,
    wet: 0.3,
  },
  (k) => {
    roar(k, 0, 150 * p(), 118, 0.95, 1, [760, 1300, 2700]);
    roar(k, 0.03, 223, 160, 0.85, 0.4, [900, 1600, 3100]);
  },
);
def('whirl', { d: 1.6, v: 2, pri: 3, peak: -5 }, (k) => {
  for (let i = 0; i < 7; i++) {
    k.whoosh(i * 0.2, 250 * p(), 2400, 0.19, 0.6 + i * 0.05, 1.8);
    k.whoosh(i * 0.2 + 0.1, 1200, 4500, 0.09, 0.25, 2.5);
  }

  k.noise({
    f: 180,
    f1: 420,
    type: 'lowpass',
    a: 0.6,
    d: 0.9,
    g: 0.7,
    buf: 'brown',
  });
});
def('leap', { d: 0.8, v: 2, pri: 4, peak: -5 }, (k) => {
  k.thump(0, 90, 0.12, 0.8);
  stones(k, 0, 14, 0.15, 0.4);
  air(k, 0.03, 0.7, 180, 2600, 1, 1.3);
  k.voice({
    at: 0.02,
    f: 140 * p(),
    f1: 210,
    d: 0.25,
    a: 0.04,
    g: 0.45,
    F: [700, 1200, 2500],
    rough: 0.9,
  });
});
def('slam_huge', { d: 2, v: 2, pri: 5, peak: -1.2, drive: 2.1, duck: 0.65, wet: 0.3 }, (k) => {
  k.thump(0, 33, 1.3, 1);
  k.thump(0.09, 52, 0.5, 0.8);
  k.noise({ f: 5000, f1: 70, type: 'lowpass', d: 1.2, g: 1 });
  clank(k, 0, 0.5, 0.25, 0.08);
  stones(k, 0.04, 80, 1.3, 0.55);
});
def('rocks', { d: 2, v: 2, pri: 4, peak: -3, drive: 1.4, duck: 0.3 }, (k) => {
  air(k, 0, 0.5, 2200, 400, 0.5, 1.5);

  for (let i = 0; i < 6; i++) {
    const t = 0.4 + i * 0.2 + rnd(0, 0.09);
    k.thump(t, rnd(45, 75), 0.18, 0.8);
    k.hit(t, 0.8, 0.014, [
      [rnd(250, 500), 1.2, 1],
      [rnd(900, 1600), 1, 0.5],
    ]);
    stones(k, t, 9, 0.16, 0.35);
  }
});
def('charge_boss', { d: 1.4, v: 2, pri: 4, peak: -3, drive: 1.5, duck: 0.3 }, (k) => {
  roar(k, 0, 78, 100, 0.55, 0.6, [460, 850, 2100]);

  for (let i = 0, t = 0.15; i < 8; i++, t += 0.17 - i * 0.011) {
    k.thump(t, 52, 0.11, 0.55 + i * 0.06);
    stones(k, t, 5, 0.07, 0.3);
  }

  air(k, 0.4, 0.95, 150, 900, 0.8, 0.8);
});
def('necro_cast', { d: 1.3, v: 2, pri: 3, peak: -5, wet: 0.45 }, (k) => {
  k.data(whisperData(1.1, { formants: [480, 1100, 2500], syl: 7 }), { g: 3.4 });
  k.creak(0.1, 0.8, 16, 0.4, 2.4, 0.3);
  k.noise({
    f: 70,
    f1: 380,
    type: 'lowpass',
    a: 0.8,
    d: 0.35,
    g: 0.9,
    buf: 'brown',
  });
  k.thump(1, 55, 0.2, 0.6, 0);
});
def('necro_orb', { d: 0.55, v: 3, pri: 2, peak: -9, wet: 0.35, max: 3 }, (k) => {
  air(k, 0, 0.35, 350 * p(), 1500, 0.8, 1.6);
  k.data(
    whisperData(0.3, {
      formants: [900, 2000, 3300],
      syl: 16,
      reverse: false,
    }),
    { g: 1.6 },
  );
  k.thump(0, 120, 0.08, 0.4, 0);
});
def('teleport_dark', { d: 0.9, v: 2, pri: 3, peak: -5, wet: 0.4 }, (k) => {
  k.data(whisperData(0.35, { formants: [600, 1500, 2900] }), { g: 3 });
  air(k, 0, 0.3, 3500, 150, 0.8, 1.2);
  k.thump(0.3, 45, 0.3, 1, 0);
  k.noise({
    at: 0.3,
    f: 1400,
    f1: 100,
    type: 'lowpass',
    d: 0.4,
    g: 0.8,
    buf: 'brown',
  });
});
def('swords_fall', { d: 1.8, v: 2, pri: 4, peak: -3, drive: 1.3, duck: 0.35, wet: 0.3 }, (k) => {
  air(k, 0, 0.55, 800, 6000, 0.7, 2);

  for (let i = 0; i < 7; i++) {
    const t = 0.5 + i * 0.11 + rnd(0, 0.05);
    clank(k, t, 0.6, rnd(0.7, 1.3), 0.018);
    k.thump(t, 80, 0.1, 0.6);
    stones(k, t, 4, 0.08, 0.3);
  }
});
def('execution', { d: 1.5, v: 2, pri: 5, peak: -1.5, drive: 1.9, duck: 0.6, wet: 0.3 }, (k) => {
  air(k, 0, 0.18, 600, 9000, 1, 1.5);
  clank(k, 0.15, 0.9, 0.9, 0.05);
  k.thump(0.16, 38, 0.8, 1);
  k.noise({ at: 0.16, f: 9000, f1: 400, q: 0.8, d: 0.55, g: 0.8 });
  k.noise({
    at: 0.18,
    f: 800,
    f1: 60,
    type: 'lowpass',
    d: 1,
    g: 0.9,
    buf: 'brown',
  });
  stones(k, 0.2, 35, 0.8, 0.35);
});
def('moons', { d: 1.3, v: 2, pri: 4, peak: -3, drive: 1.3, wet: 0.35 }, (k) => {
  for (const at of [0, 0.28]) {
    air(k, at, 0.45, 300, 3200, 1, 2);
    air(k, at + 0.18, 0.5, 4200, 700, 0.5, 2.5);
    k.thump(at + 0.12, 65, 0.2, 0.6, 0);
    sparkle(k, at + 0.15, 14, 0.3, 0.2);
  }
});
def(
  'poise_break',
  {
    d: 1.1,
    v: 2,
    pri: 5,
    peak: -2,
    drive: 1.6,
    duck: 0.4,
    wet: 0.3,
    flat: true,
  },
  (k) => {
    k.hit(
      0,
      1,
      0.02,
      [
        [480, 1.5, 1],
        [1900, 2, 0.8],
        [5200, 1.5, 0.7],
      ],
      0.0002,
    );
    k.thump(0, 60, 0.5, 1);
    k.creak(0.02, 0.2, 9, 0.7, 2, 0.4);
    sparkle(k, 0.03, 50, 0.6, 0.35);
    air(k, 0.05, 0.8, 2500, 200, 0.5);
  },
);
