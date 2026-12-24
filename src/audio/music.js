// HALLGRIM — música de combate adaptativa y ambiente, generados en bucles exactos de 20 s.
// 96 BPM, 8 compases 4/4 = 640000 muestras a 32 kHz. Todas las capas miden lo mismo y van en fase.
import { SR, rnd, modalData, BONE, PLATE } from './synth.js';

export const LOOP = 20;

const N = SR * LOOP;
const BEAT = 20000;
const BAR = BEAT * 4;

// cuerda pulsada (Karplus-Strong): SOLO para la lira de la música, nunca para efectos
function ksData(freq, dur, { damp = 0.996, bright = 0.6 } = {}) {
  const n = Math.ceil(SR * dur);
  const out = new Float32Array(n);
  const N = Math.max(2, Math.round(SR / freq));
  let lp = 0;

  for (let i = 0; i < Math.min(N + 1, n); i++) {
    lp += bright * (Math.random() * 2 - 1 - lp);
    out[i] = lp;
  }

  for (let i = N + 1; i < n; i++) {
    out[i] =
      damp * (0.5 * (out[i - N] + out[i - N - 1]) * (1 - bright * 0.3) + out[i - N] * bright * 0.3);
  }

  return out;
}

const breathe = () =>
  new Promise((r) => {
    const c = new MessageChannel();

    c.port1.onmessage = () => {
      c.port1.close();
      r();
    };

    c.port2.postMessage(0);
  });

const addWrap = (out, s, pos, g) => {
  for (let i = 0; i < s.length; i++) {
    out[(pos + i) % N] += s[i] * g;
  }
};

const fold = (d) => {
  const o = d.slice(0, N);

  for (let i = N; i < d.length; i++) {
    o[i % N] += d[i];
  }

  return o;
};

const xfade = (d) => {
  const o = d.slice(0, N);
  const x = d.length - N;

  for (let i = 0; i < x; i++) {
    const k = i / x;
    o[i] = d[i] * Math.sqrt(k) + d[N + i] * Math.sqrt(1 - k);
  }

  return o;
};

const loopFinish = (d, peak) => {
  // normaliza sin fundidos: el bucle no debe tener bordes
  let mean = 0;

  for (let i = 0; i < d.length; i++) {
    mean += d[i];
  }

  mean /= d.length;
  let m = 0;

  for (let i = 0; i < d.length; i++) {
    d[i] -= mean;
    m = Math.max(m, Math.abs(d[i]));
  }

  const g = Math.pow(10, peak / 20) / (m || 1);

  for (let i = 0; i < d.length; i++) {
    d[i] *= g;
  }

  return d;
};

// ---------- percusión ----------
function drum(f0, f1, dec, noiseAmt, lpK) {
  const n = Math.floor(SR * dec * 1.4);
  const o = new Float32Array(n);
  let ph = 0;
  let ph2 = 0;
  let lp = 0;
  let lp2 = 0;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = f1 + (f0 - f1) * Math.exp(-t * 28);
    ph += (2 * Math.PI * f) / SR;
    ph2 += (2 * Math.PI * f * 1.59) / SR;
    lp += lpK * (Math.random() * 2 - 1 - lp);
    lp2 += lpK * (lp - lp2);
    const e = Math.exp((-t * 5.5) / dec);
    o[i] =
      Math.tanh(
        1.6 *
          (Math.sin(ph) * e +
            0.35 * Math.sin(ph2) * e * e +
            lp2 * noiseAmt * 3 * Math.exp(-t * 34)),
      ) *
      Math.min(1, i / 16) *
      Math.min(1, (n - i) / 200);
  }

  return o;
}

async function drumsLow() {
  const o = new Float32Array(N);
  const big = drum(120, 47, 0.95, 1, 0.12);
  const mid = drum(150, 72, 0.5, 0.8, 0.18);
  const pat = [
    [0, 1],
    [1.5, 0.55],
    [2, 0.8],
  ];
  const alt = [
    [0, 1],
    [0.75, 0.45],
    [1.5, 0.6],
    [2, 0.85],
    [3.5, 0.55],
  ];

  for (let bar = 0; bar < 8; bar++) {
    for (const [b, v] of bar % 2 ? alt : pat) {
      addWrap(o, big, bar * BAR + Math.round(b * BEAT), v * rnd(0.92, 1));
    }

    if (bar === 3 || bar === 7) {
      for (let i = 0; i < 4; i++) {
        addWrap(o, mid, bar * BAR + 3 * BEAT + (i * BEAT) / 4, 0.35 + i * 0.17);
      }
    }

    await breathe();
  }

  return loopFinish(o, -3);
}

async function drumsHigh() {
  const o = new Float32Array(N);
  const tom = drum(230, 140, 0.24, 0.9, 0.3);
  const stick = modalData(820, BONE, 0.06, { strike: 1 });
  const shield = modalData(230, PLATE, 0.25, { strike: 1 });
  const acc = [1, 0.25, 0.4, 0.7, 0.3, 0.5, 0.85, 0.35];

  for (let bar = 0; bar < 8; bar++) {
    for (let i = 0; i < 8; i++) {
      addWrap(
        o,
        tom,
        bar * BAR + (i * BEAT) / 2 + Math.round(rnd(-90, 90)) + N,
        acc[i] * 0.6 * rnd(0.85, 1.1),
      );
    }

    addWrap(o, shield, bar * BAR + BEAT, 0.3);
    addWrap(o, shield, bar * BAR + 3 * BEAT, 0.34);

    for (let i = 0; i < 16; i++) {
      if (i % 4 !== 0 && (bar % 4 === 3 ? i > 7 : i % 4 === 3)) {
        addWrap(o, stick, bar * BAR + (i * BEAT) / 4, rnd(0.15, 0.35));
      }
    }

    await breathe();
  }

  return loopFinish(o, -6);
}

// ---------- lira (Karplus-Strong), re frigio ----------
async function lyre() {
  const o = new Float32Array(N);
  const cache = {};
  const HZ = {
    D: 146.83,
    Eb: 155.56,
    F: 174.61,
    G: 196,
    A: 220,
    Bb: 233.08,
    C: 261.63,
    d: 293.66,
    f: 349.23,
    A2: 110,
    D2: 73.42,
  };
  const note = (n) => cache[n] || (cache[n] = ksData(HZ[n], 2.6, { damp: 0.9975, bright: 0.38 }));
  const mel = [
    // [compás, pulso, nota, fuerza]
    [0, 0, 'D', 1],
    [0, 1.5, 'A', 0.7],
    [0, 3, 'G', 0.6],
    [1, 0, 'F', 0.8],
    [1, 2, 'Eb', 0.65],
    [1, 3, 'D', 0.7],
    [2, 0, 'D', 0.9],
    [2, 1, 'F', 0.6],
    [2, 2, 'A', 0.8],
    [3, 0, 'Bb', 0.75],
    [3, 2, 'A', 0.6],
    [3, 3.5, 'G', 0.45],
    [4, 0, 'd', 0.9],
    [4, 1.5, 'C', 0.6],
    [4, 3, 'A', 0.65],
    [5, 0, 'Bb', 0.8],
    [5, 2, 'G', 0.6],
    [6, 0, 'A', 0.8],
    [6, 1, 'F', 0.6],
    [6, 2, 'G', 0.6],
    [6, 3, 'Eb', 0.7],
    [7, 0, 'D', 0.95],
    [7, 2, 'A2', 0.6],
    [7, 3.5, 'D', 0.35],
  ];

  for (const [bar, b, n, v] of mel) {
    addWrap(o, note(n), bar * BAR + Math.round(b * BEAT), v);
    await breathe();
  }

  for (let bar = 0; bar < 8; bar += 2) {
    addWrap(o, note('D2'), bar * BAR, 0.6);
  }

  return loopFinish(o, -7);
}

// ---------- drone de arco (tagelharpa) ----------
async function drone() {
  const c = new OfflineAudioContext(1, SR * (LOOP + 4), SR);

  const lfo = (f, depth, param) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = f;
    g.gain.value = depth;
    o.connect(g);
    g.connect(param);
    o.start();
  };

  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 520;
  lp.Q.value = 2.5;
  lp.connect(c.destination);
  lfo(0.1, 190, lp.frequency);

  // frecuencias múltiplos de 1/20 Hz: el tramo de 20 s se repite sin salto
  for (const [f, type, g, l] of [
    [36.7, 'triangle', 0.5, 0.05],
    [73.4, 'sawtooth', 0.16, 0.15],
    [73.55, 'sawtooth', 0.13, 0.1],
    [110.1, 'sawtooth', 0.09, 0.2],
    [36.8, 'sine', 0.3, 0.1],
    [146.85, 'sawtooth', 0.035, 0.25],
  ]) {
    const o = c.createOscillator();
    const a = c.createGain();
    o.type = type;
    o.frequency.value = f;
    a.gain.value = g;
    lfo(l, g * 0.4, a.gain);
    o.connect(a);
    a.connect(lp);
    o.start();
  }

  const d = (await c.startRendering()).getChannelData(0);
  return loopFinish(d.slice(SR * 2, SR * 2 + N), -9);
}

// ---------- cuernos y coro grave ----------
async function horns() {
  const c = new OfflineAudioContext(1, SR * (LOOP + 3), SR);

  const note = (t, f, d, g) => {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3;
    lp.frequency.setValueAtTime(f * 1.5, t);
    lp.frequency.linearRampToValueAtTime(f * 6, t + 0.35);
    lp.frequency.linearRampToValueAtTime(f * 2.5, t + d);
    const e = c.createGain();
    e.gain.setValueAtTime(0, 0);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + 0.18);
    e.gain.linearRampToValueAtTime(g * 0.75, t + d * 0.7);
    e.gain.linearRampToValueAtTime(0, t + d);
    lp.connect(e);
    e.connect(c.destination);

    for (const m of [1, 1.005, 0.5]) {
      const o = c.createOscillator();
      const v = c.createOscillator();
      const vg = c.createGain();
      o.type = m === 0.5 ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(f * m * 0.94, t);
      o.frequency.exponentialRampToValueAtTime(f * m, t + 0.14);
      v.frequency.value = 5.2;
      vg.gain.value = f * m * 0.008;
      v.connect(vg);
      vg.connect(o.frequency);
      o.connect(lp);
      o.start(t);
      v.start(t);
      o.stop(t + d);
      v.stop(t + d);
    }
  };

  const chant = (t, f, d, g) => {
    const e = c.createGain();
    e.gain.setValueAtTime(0, 0);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + 0.5);
    e.gain.setValueAtTime(g, t + d - 0.6);
    e.gain.linearRampToValueAtTime(0, t + d);
    e.connect(c.destination);
    const sum = c.createGain();

    for (const m of [0.995, 1, 1.006]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f * m;
      o.connect(sum);
      o.start(t);
      o.stop(t + d);
    }

    for (const [ff, q, lv] of [
      [430, 6, 1.6],
      [820, 8, 0.8],
      [2400, 9, 0.2],
    ]) {
      const b = c.createBiquadFilter();
      const l = c.createGain();
      b.type = 'bandpass';
      b.frequency.value = ff;
      b.Q.value = q;
      l.gain.value = lv;
      sum.connect(b);
      b.connect(l);
      l.connect(e);
    }
  };

  const bar = 2.5;
  note(0, 146.83, 2.2, 0.3);
  note(bar * 1 + 1.25, 110, 1.2, 0.22);
  note(bar * 2, 146.83, 1.1, 0.26);
  note(bar * 2 + 1.25, 174.61, 1.3, 0.28);
  note(bar * 4, 220, 2.4, 0.3);
  note(bar * 5, 196, 1.2, 0.26);
  note(bar * 6, 155.56, 2.3, 0.3);
  note(bar * 7, 146.83, 2.6, 0.34);

  for (let b = 0; b < 8; b += 2) {
    chant(b * bar, [73.42, 87.31, 98, 77.78][b / 2], 5, 0.2);
    chant(b * bar, [110, 130.81, 146.83, 116.54][b / 2], 5, 0.12);
  }

  const d = (await c.startRendering()).getChannelData(0);
  return loopFinish(fold(d), -7);
}

// ---------- jefe: taikos en corcheas, redobles, yunque y ostinato grave ----------
async function bossLayer() {
  const c = new OfflineAudioContext(1, SR * (LOOP + 3), SR);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.Q.value = 2;
  lp.connect(c.destination);

  const note = (t, f, d, g, att) => {
    const e = c.createGain();
    e.gain.setValueAtTime(0, 0);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + att);
    e.gain.linearRampToValueAtTime(0, t + d);
    e.connect(lp);

    for (const x of [0.994, 1, 1.007, 0.5]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f * x;
      o.connect(e);
      o.start(t);
      o.stop(t + d);
    }
  };

  const root = [73.42, 73.42, 77.78, 73.42, 87.31, 77.78, 73.42, 69.3];

  for (let bar = 0; bar < 8; bar++) {
    for (const b of [0, 0.75, 1.5, 2.5, 3, 3.5]) {
      note(bar * 2.5 + b * 0.625, root[bar], 0.3, 0.16, 0.02);
    }

    note(bar * 2.5, root[bar] * 3, 2.5, 0.035, 0.9);
  }

  const o = fold((await c.startRendering()).getChannelData(0));
  let m = 0;

  for (let i = 0; i < N; i++) {
    m = Math.max(m, Math.abs(o[i]));
  }

  for (let i = 0; i < N; i++) {
    o[i] *= 0.6 / (m || 1);
  }

  const taiko = drum(105, 42, 0.6, 1.2, 0.14);
  const tom = drum(190, 105, 0.22, 1, 0.28);
  const anvil = modalData(610, PLATE, 0.12, { strike: 1 });

  for (let bar = 0; bar < 8; bar++) {
    for (let i = 0; i < 8; i++) {
      addWrap(o, taiko, bar * BAR + (i * BEAT) / 2, (i % 3 ? 0.22 : 0.55) * rnd(0.9, 1.05));
    }

    for (let i = 0; i < 16; i++) {
      if (i % 2 || bar % 2) {
        addWrap(
          o,
          tom,
          bar * BAR + (i * BEAT) / 4,
          (bar % 4 === 3 && i > 7 ? 0.2 + i * 0.02 : 0.13) * rnd(0.8, 1.1),
        );
      }
    }

    addWrap(o, anvil, bar * BAR + 2 * BEAT, 0.2);
    await breathe();
  }

  return loopFinish(o, -4);
}

// ---------- ambiente de cripta ----------
async function ambience() {
  const len = SR * (LOOP + 3);
  const d = new Float32Array(len);
  let lp = 0;
  let br = 0;
  let b1 = 0;
  let b2 = 0;
  let c1 = 0;

  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const w = Math.random() * 2 - 1;
    br = (br + 0.02 * w) / 1.02;
    lp += 0.02 * (br * 3.5 - lp);

    if (!(i & 63)) {
      c1 =
        2 *
        Math.cos(
          (2 *
            Math.PI *
            (380 + 170 * Math.sin(2 * Math.PI * 0.1 * t) + 60 * Math.sin(2 * Math.PI * 0.35 * t))) /
            SR,
        );
    }

    const y = c1 * 0.985 * b1 - 0.970225 * b2 + w * 0.012;
    b2 = b1;
    b1 = y; // viento
    d[i] =
      lp * 0.9 * (1 + 0.35 * Math.sin(2 * Math.PI * 0.15 * t)) +
      y * 0.16 * (1 + 0.5 * Math.sin(2 * Math.PI * 0.05 * t + 1));

    if (!(i & 65535)) {
      await breathe();
    }
  }

  for (let k = 0; k < 230; k++) {
    // brasas
    const at = (Math.random() * (len - 700)) | 0;
    const n = 20 + ((Math.random() ** 2 * 500) | 0);
    const g = Math.random() ** 3 * 0.35;

    for (let i = 0; i < n; i++) {
      d[at + i] += (Math.random() * 2 - 1) * g * Math.exp((-6 * i) / n);
    }
  }

  for (let k = 0; k < 7; k++) {
    // gotas
    const at = (rnd(1, LOOP) * SR) | 0;
    const f = rnd(900, 1900);
    let ph = 0;

    for (let i = 0; i < SR * 0.12 && at + i < len; i++) {
      ph += (2 * Math.PI * f * (1 + (i / SR) * 6)) / SR;
      d[at + i] += Math.sin(ph) * 0.12 * Math.exp(-i / (SR * 0.025)) * Math.min(1, i / 40);
    }
  }

  return loopFinish(xfade(d), -10);
}

export const LAYERS = {
  amb: ambience,
  drone,
  lyre,
  low: drumsLow,
  high: drumsHigh,
  horns,
  boss: bossLayer,
};

export async function renderLayer(name) {
  const d = await LAYERS[name]();
  const b = new AudioBuffer({
    length: d.length,
    sampleRate: SR,
    numberOfChannels: 1,
  });
  b.copyToChannel(d, 0);
  return b;
}
