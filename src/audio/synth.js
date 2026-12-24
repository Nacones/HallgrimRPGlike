// HALLGRIM — primitivas de síntesis. Cada sonido se pre-renderiza una vez (OfflineAudioContext)
// y luego reproducirlo solo cuesta un AudioBufferSource.
export const SR = 32000;
export const rnd = (a, b) => a + Math.random() * (b - a);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

// relaciones modales por material
export const IRON = [1, 2.32, 3.87, 5.19, 7.61, 9.4];
export const PLATE = [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.6, 4.15];
export const STONE = [1, 1.47, 2.09, 2.56, 3.41, 4.3];
export const BONE = [1, 2.76, 5.4, 8.9];
export const BELL = [0.5, 1, 1.19, 1.5, 2, 2.51, 2.66, 3.01, 4.1];
export const GLASS = [1, 1.51, 2.33, 3.07, 4.21, 5.43];

let shared = null;

function noiseData() {
  if (shared) {
    return shared;
  }

  const mk = (sec, fill) => {
    const b = new AudioBuffer({
      length: Math.ceil(SR * sec),
      sampleRate: SR,
      numberOfChannels: 1,
    });
    fill(b.getChannelData(0));
    return b;
  };

  shared = {
    white: mk(3, (d) => {
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }
    }),
    brown: mk(4, (d) => {
      let v = 0;

      for (let i = 0; i < d.length; i++) {
        v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = v * 3.5;
      }
    }),
  };
  return shared;
}

// ---------- generadores en JS (modal, granos, ruido, susurro) ----------
export function modalData(
  base,
  ratios,
  dec,
  { strike = 0.5, detune = 0.012, rolloff = 0.45, tilt = 0.45 } = {},
) {
  const n = Math.ceil(SR * Math.min(3, dec * 1.05 + 0.02));
  const out = new Float32Array(n);

  for (let m = 0; m < ratios.length; m++) {
    const f = base * ratios[m] * (1 + rnd(-detune, detune));

    if (f > SR * 0.46) {
      continue;
    }

    const td = (dec / (1 + m * rolloff)) * rnd(0.8, 1.15);
    const r = Math.exp(-6.9 / (td * SR));
    const w = (TAU * f) / SR;
    const c = 2 * r * Math.cos(w);
    const r2 = r * r;
    const amp = rnd(0.7, 1) / (1 + m * tilt);
    let y2 = 0;
    let y1 = amp * r * Math.sin(w);
    out[1] += y1;

    for (let i = 2; i < n; i++) {
      const y = c * y1 - r2 * y2;
      out[i] += y;
      y2 = y1;
      y1 = y;
    }
  }

  const s = Math.floor(SR * 0.004);

  for (let i = 0; i < s; i++) {
    out[i] += (Math.random() * 2 - 1) * strike * (1 - i / s) ** 2;
  }

  return out;
}

// nube de granos resonantes: grava, crepitar, esquirlas, salpicaduras
export function grainData(
  count,
  span,
  { f0 = 800, f1 = 3000, dur = 0.02, q = 0.9, noisy = 0.5, shape = 1.4 } = {},
) {
  const n = Math.ceil(SR * (span + dur * 3));
  const out = new Float32Array(n);

  for (let k = 0; k < count; k++) {
    const at = Math.floor((k === 0 ? 0 : Math.random() ** shape) * span * SR);
    const f = f0 * Math.pow(f1 / f0, Math.random());
    const len = Math.floor(SR * dur * rnd(0.4, 2.2));
    const g = rnd(0.25, 1) * (1 - (0.5 * at) / (span * SR + 1));
    const r = Math.exp(-6 / len);
    const w = (TAU * Math.min(f, SR * 0.45)) / SR;
    const c = 2 * r * Math.cos(w) * q;
    const r2 = r * r * q * q;
    let y1 = 0;
    let y2 = 0;
    let e = g;

    for (let i = 0; i < len * 1.3 && at + i < n; i++) {
      const x = (Math.random() * 2 - 1) * (i < len * 0.12 ? 1 : noisy * 0.25) * e;
      const y = c * y1 - r2 * y2 + x * Math.sin(w);
      y2 = y1;
      y1 = y;
      e *= r;
      out[at + i] += y;
    }
  }

  return out;
}

function biquadBP(data, f, q, mix, out) {
  const w = (TAU * f) / SR;
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  const b0 = al / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - al) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] += y * mix;
  }
}

// ---------- ruido físico: nada de lo que sigue tiene altura definida ----------
const norm = (d) => {
  let m = 0;

  for (let i = 0; i < d.length; i++) {
    m = Math.max(m, Math.abs(d[i]));
  }

  const g = 1 / (m || 1);

  for (let i = 0; i < d.length; i++) {
    d[i] *= g;
  }

  return d;
};

// golpe/crujido: ruido con caída exponencial (tau en s) por resonancias anchas [f, q, g]
export function burstData(tau, bands = [[800, 0.7, 1]], att = 0.0004) {
  const n = Math.ceil(SR * (tau * 7 + 0.004));
  const src = new Float32Array(n);
  const out = new Float32Array(n);
  const na = Math.max(1, SR * att);

  for (let i = 0; i < n; i++) {
    src[i] = (Math.random() * 2 - 1) * Math.min(1, i / na) * Math.exp(-i / (SR * tau));
  }

  for (const [f, q, g] of bands) {
    biquadBP(src, f * rnd(0.9, 1.1), q, g, out);
  }

  return norm(out);
}

// roce (cuero, piedra, tela): ruido pasabanda con intensidad que varía al azar, sin ritmo
export function rubData(dur, f, q = 0.7, rate = 45, depth = 0.85) {
  const n = Math.ceil(SR * dur);
  const src = new Float32Array(n);
  const out = new Float32Array(n);
  let v = 1;
  let to = 1;
  let next = 0;

  for (let i = 0; i < n; i++) {
    if (i >= next) {
      to = 1 - depth * Math.random();
      next = i + (SR / rate) * rnd(0.3, 1.9);
    }

    v += 0.012 * (to - v);
    src[i] = (Math.random() * 2 - 1) * v * Math.min(1, i / (SR * 0.03), (n - i) / (SR * 0.05));
  }

  biquadBP(src, f, q, 1, out);
  return norm(out);
}

// susurro con formantes; reverse=true lo invierte (sombra)
export function whisperData(dur, { formants = [500, 1500, 2700], syl = 6, reverse = true } = {}) {
  const n = Math.ceil(SR * dur);
  const src = new Float32Array(n);
  const out = new Float32Array(n);
  const ph = Math.random() * TAU;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const am = 0.55 + 0.45 * Math.sin(TAU * syl * t + ph + 2 * Math.sin(TAU * 1.7 * t));
    src[i] = (Math.random() * 2 - 1) * am * Math.exp((-3.4 * t) / dur) * Math.min(1, t / 0.008);
  }

  formants.forEach((f, j) => biquadBP(src, f * rnd(0.93, 1.07), 7, 1 / (1 + j * 0.5), out));

  if (reverse) {
    out.reverse();
  }

  return out;
}

// ---------- kit sobre un OfflineAudioContext ----------
export function makeKit(ctx) {
  const nb = noiseData();
  const dest = ctx.destination;

  const env = (t, a, d, g, out) => {
    const n = ctx.createGain();
    n.gain.setValueAtTime(0, 0);
    n.gain.setValueAtTime(0.0001, t);
    n.gain.linearRampToValueAtTime(g, t + Math.max(0.0005, a));
    n.gain.exponentialRampToValueAtTime(Math.max(1e-5, g * 0.002), t + a + d);
    n.gain.linearRampToValueAtTime(0, t + a + d + 0.01);
    n.connect(out || dest);
    return n;
  };

  const sweep = (param, t, dur, f, f1) => {
    param.setValueAtTime(clamp(f, 12, 15000), t);

    if (f1 !== f) {
      param.exponentialRampToValueAtTime(clamp(f1, 12, 15000), t + dur);
    }
  };

  const lfo = (t, dur, freq, depth, param, type = 'sine') => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = depth;
    o.connect(g);
    g.connect(param);
    o.start(t);
    o.stop(t + dur);
  };

  const k = {
    ctx,
    dest,
    noise({
      at = 0,
      f = 1000,
      f1 = f,
      q = 1,
      type = 'bandpass',
      a = 0.003,
      d = 0.2,
      g = 0.5,
      buf = 'white',
      am = 0,
      amf = 30,
      out,
    }) {
      const dur = a + d;
      const s = ctx.createBufferSource();
      s.buffer = nb[buf];
      s.loop = true;
      const bq = ctx.createBiquadFilter();
      bq.type = type;
      bq.Q.value = q;
      sweep(bq.frequency, at, dur, f, f1);
      let tail = env(at, a, d, g, out);

      if (am) {
        const m = ctx.createGain();
        m.gain.value = 1 - am * 0.5;
        lfo(at, dur + 0.02, amf, am * 0.5, m.gain);
        lfo(at, dur + 0.02, amf * 1.73, am * 0.3, m.gain);
        m.connect(tail);
        tail = m;
      }

      s.connect(bq);
      bq.connect(tail);
      s.start(at, Math.random() * (s.buffer.duration - 0.2));
      s.stop(at + dur + 0.02);
    },
    tone({
      at = 0,
      f = 100,
      f1 = f,
      type = 'sine',
      a = 0.003,
      d = 0.3,
      g = 0.5,
      vib = 0,
      vibF = 8,
      out,
    }) {
      const dur = a + d;
      const o = ctx.createOscillator();
      o.type = type;
      sweep(o.frequency, at, dur, f, f1);

      if (vib) {
        lfo(at, dur + 0.02, vibF, vib, o.frequency);
      }

      o.connect(env(at, a, d, g, out));
      o.start(at);
      o.stop(at + dur + 0.02);
    },
    fm({
      at = 0,
      f = 200,
      f1 = f,
      ratio = 1.41,
      idx = 4,
      idx1 = 0.2,
      a = 0.002,
      d = 0.3,
      g = 0.4,
      type = 'sine',
      out,
    }) {
      const dur = a + d;
      const c = ctx.createOscillator();
      const m = ctx.createOscillator();
      const mg = ctx.createGain();
      c.type = type;
      sweep(c.frequency, at, dur, f, f1);
      sweep(m.frequency, at, dur, f * ratio, f1 * ratio);
      mg.gain.setValueAtTime(idx * f * ratio, at);
      mg.gain.exponentialRampToValueAtTime(Math.max(0.01, idx1 * f1 * ratio), at + dur);
      m.connect(mg);
      mg.connect(c.frequency);
      c.connect(env(at, a, d, g, out));
      c.start(at);
      m.start(at);
      c.stop(at + dur + 0.02);
      m.stop(at + dur + 0.02);
    },
    data(arr, { at = 0, g = 0.5, rate = 1, type, f, q = 1, out } = {}) {
      const b = new AudioBuffer({
        length: arr.length,
        sampleRate: SR,
        numberOfChannels: 1,
      });
      b.copyToChannel(arr, 0);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.playbackRate.value = rate;
      const gn = ctx.createGain();
      gn.gain.value = g;
      let node = s;

      if (type) {
        const bq = ctx.createBiquadFilter();
        bq.type = type;
        bq.frequency.value = f;
        bq.Q.value = q;
        s.connect(bq);
        node = bq;
      }

      node.connect(gn);
      gn.connect(out || dest);
      s.start(at);
    },
    modal(at, base, ratios, dec, g, o) {
      k.data(modalData(base, ratios, dec, o), { at, g });
    },
    grains(at, count, span, g, o) {
      k.data(grainData(count, span, o), { at, g: g * 1.6 });
    },
    // voz: fuente glótica (sierra + subarmónico + aliento) por tres formantes
    voice({
      at = 0,
      f = 110,
      f1 = f,
      d = 0.5,
      a = d * 0.12,
      g = 0.5,
      F = [600, 1040, 2250],
      F1 = F,
      rough = 0.5,
      breath = 0.25,
      vib = 0.05,
    }) {
      const dur = a + d;
      const mix = env(at, a, d, g, null);
      const amp = ctx.createGain();
      amp.gain.value = 1 - rough * 0.4;

      if (rough) {
        lfo(at, dur, rnd(27, 36), rough * 0.45, amp.gain, 'triangle');
        lfo(at, dur, rnd(47, 63), rough * 0.25, amp.gain);
      }

      const src = (mul, type, gg) => {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = type;
        og.gain.value = gg;
        sweep(o.frequency, at, dur, f * mul, f1 * mul);
        lfo(at, dur, rnd(5, 7), f * mul * vib * 0.4, o.frequency);
        lfo(at, dur, rnd(17, 29), f * mul * vib * rough, o.frequency);
        o.connect(og);
        og.connect(amp);
        o.start(at);
        o.stop(at + dur + 0.02);
      };

      src(1, 'sawtooth', 1);
      src(1.008, 'sawtooth', 0.6);

      if (rough > 0.2) {
        src(0.5, 'square', rough * 0.45);
      }

      const n = ctx.createBufferSource();
      const ng = ctx.createGain();
      n.buffer = nb.white;
      n.loop = true;
      ng.gain.value = breath;
      n.connect(ng);
      ng.connect(amp);
      n.start(at, Math.random());
      n.stop(at + dur + 0.02);
      F.forEach((fr, i) => {
        const bq = ctx.createBiquadFilter();
        bq.type = 'bandpass';
        bq.Q.value = 5 + i * 2;
        sweep(bq.frequency, at, dur, fr, F1[i]);
        const lv = ctx.createGain();
        lv.gain.value = 1.4 / (1 + i * 0.9);
        amp.connect(bq);
        bq.connect(lv);
        lv.connect(mix);
      });
    },
    // golpe grave: cuerpo senoidal que cae + sub + puñetazo de ruido
    thump(at, f, d, g, click = 0.5) {
      k.tone({ at, f: f * 2.6, f1: f * 0.75, a: 0.001, d, g });
      k.tone({
        at,
        f: f * 0.9,
        f1: f * 0.55,
        a: 0.006,
        d: d * 1.35,
        g: g * 0.7,
      });
      k.noise({
        at,
        f: f * 7,
        f1: f * 1.5,
        type: 'lowpass',
        q: 0.8,
        d: d * 0.55,
        g: g * 0.9,
        buf: 'brown',
      });

      if (click) {
        k.noise({
          at,
          f: 2600,
          f1: 900,
          type: 'lowpass',
          a: 0.0005,
          d: 0.018,
          g: g * click,
        });
      }
    },
    hit(at, g, tau, bands, att) {
      k.data(burstData(tau, bands, att), { at, g });
    },
    rub(at, dur, f, g, q, rate, depth) {
      k.data(rubData(dur, f, q, rate, depth), { at, g });
    },
    // madera que cede: chasquidos a intervalos irregulares (stick-slip)
    creak(at, span, n, g, f = 1, accel = 0.5) {
      const gaps = Array.from({ length: n }, (_, i) => (1 - (accel * i) / n) * rnd(0.25, 1.9));
      const unit = span / gaps.reduce((a, b) => a + b, 0);

      for (let i = 0, t = 0; i < n; t += gaps[i++] * unit) {
        k.hit(at + t, g * rnd(0.25, 1) * (0.55 + (0.45 * i) / n), rnd(0.0012, 0.0032), [
          [rnd(150, 260) * f, 0.5, 0.7],
          [rnd(380, 620) * f, 0.75, 0.8],
          [rnd(900, 1500) * f, 0.6, 0.6],
          [3200 * f, 0.35, 0.8],
        ]);
      }
    },
    whoosh(at, f, f1, d, g, q = 2) {
      k.noise({ at, f, f1, q, a: d * 0.5, d: d * 0.5, g });
    },
    splat(at, g) {
      k.noise({ at, f: 1700, f1: 220, type: 'lowpass', q: 1.5, d: 0.17, g });
      k.noise({ at: at + 0.015, f: 520, f1: 260, q: 2, d: 0.1, g: g * 1.1 });
      k.grains(at + 0.02, 14, 0.16, g * 0.45, {
        f0: 500,
        f1: 2400,
        dur: 0.008,
      });
    },
  };
  return k;
}

// Quita DC, satura, normaliza a `peak` dBFS, recorta la cola muerta y suaviza extremos.
export function finish(d, { peak = -3, drive = 0, fadeOut = 0.015, trim = true, hp = 0 } = {}) {
  if (hp) {
    for (let pass = 0; pass < 2; pass++) {
      const a = Math.exp((-TAU * hp) / SR);
      let x = 0;
      let y = 0;

      for (let i = 0; i < d.length; i++) {
        y = a * (y + d[i] - x);
        x = d[i];
        d[i] = y;
      }
    }
  } // quita retumbo

  let x1 = 0;
  let y1 = 0;
  let max = 0;

  for (let i = 0; i < d.length; i++) {
    const x = d[i];
    y1 = x - x1 + 0.995 * y1;
    x1 = x;
    d[i] = y1;

    if (Math.abs(y1) > max) {
      max = Math.abs(y1);
    }
  }

  if (!(max > 0)) {
    max = 1;
  }

  let len = d.length;

  if (trim) {
    const th = max * 0.0018;

    while (len > 2000 && Math.abs(d[len - 1]) < th) {
      len--;
    }

    len = Math.min(d.length, len + 320);
  }

  const out = d.slice(0, len);
  const fi = 24;
  const fo = Math.min(len >> 2, Math.floor(SR * fadeOut));

  if (drive) {
    const n = Math.tanh(drive);

    for (let i = 0; i < len; i++) {
      out[i] = Math.tanh((drive * out[i]) / max) / n;
    }
  }

  for (let i = 0; i < fi; i++) {
    out[i] *= i / fi;
  }

  for (let i = 0; i < fo; i++) {
    out[len - 1 - i] *= i / fo;
  }

  let mean = 0;

  for (let i = 0; i < len; i++) {
    mean += out[i];
  }

  mean /= len;
  let m2 = 0;

  for (let i = 0; i < len; i++) {
    const w = Math.min(1, i / fi, (len - 1 - i) / fo);
    out[i] -= mean * w;

    if (Math.abs(out[i]) > m2) {
      m2 = Math.abs(out[i]);
    }
  }

  const gn = Math.pow(10, peak / 20) / (m2 || 1);

  for (let i = 0; i < len; i++) {
    out[i] *= gn;
  }

  return out;
}
