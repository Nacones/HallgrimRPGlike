// HALLGRIM — sonido: síntesis (WebAudio) con grabaciones CC0 encima (recordings.js).
// createAudio() → { unlock, play(name,{vol,pitch,pan,dist}), setVolume, setMusicVolume, setIntensity(0..1),
//                   setBoss(bool), setSlow(0..1), ambient(on), ready (Promise), progress(), names, stats() }
// Los efectos se pre-renderizan en segundo plano al crear el audio y están disponibles poco a poco.
// createAudio({context}) usa un contexto ajeno (OfflineAudioContext en las pruebas).
import { fetchVoice } from '../story/voice-files.js';
import { SR, makeKit, finish, rnd } from './synth.js';
import { ALIAS, R } from './sound-bank.js';
import { LAYERS, LOOP, renderLayer } from './music.js';
import { LAYERS as RECORDED, addLayers, layersLength, loadRecordings } from './recordings.js';

const MAX_VOICES = 24;
const MERGE = 0.04;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const smooth = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------- banco compartido (los AudioBuffer no dependen del contexto) ----------
export const BANK = Object.create(null); // nombre → [AudioBuffer]
export const MUSIC = Object.create(null); // capa → AudioBuffer
export const STATS = {
  renders: 0,
  ms: 0,
  errors: [],
  startedAt: 0,
  firstPassMs: 0,
  totalMs: 0,
};

let bankPromise = null;
const urgent = [];
const listeners = new Set();

// lo que primero se oye en una pelea va primero
const FIRST = [
  'ui_click',
  'step',
  'footstep_stone',
  'swing_light',
  'swing_heavy',
  'hit_flesh',
  'hit_heavy',
  'enemy_spawn',
  'enemy_swing',
  'enemy_wind',
  'enemy_die',
  'hurt',
  'block',
  'parry',
  'dash',
  'bow',
  'bow_draw',
  'arrow_hit',
  'telegraph',
  'telegraph_parry',
];

const pause = () =>
  new Promise((r) => {
    const c = new MessageChannel();

    c.port1.onmessage = () => {
      c.port1.close();
      setTimeout(r, 0);
    };

    c.port2.postMessage(0);
  });

/** síntesis normalizada + tomas grabadas */
async function mixRecordings(name, synth, recordings) {
  let peak = 1e-4;

  for (let i = 0; i < synth.length; i++) {
    peak = Math.max(peak, Math.abs(synth[i]));
  }

  const c = new OfflineAudioContext(
    1,
    Math.max(synth.length, Math.ceil(layersLength(name) * SR)),
    SR,
  );
  const buffer = c.createBuffer(1, synth.length, SR);
  buffer.copyToChannel(synth, 0);
  const source = c.createBufferSource();
  source.buffer = buffer;
  const gain = c.createGain();
  gain.gain.value = RECORDED[name].sinte / peak;
  source.connect(gain).connect(c.destination);
  source.start();
  addLayers(c, name, recordings);
  return (await c.startRendering()).getChannelData(0);
}

export async function renderSound(name) {
  const rec = R[name];
  const t0 = performance.now();
  const c = new OfflineAudioContext(1, Math.ceil(rec.d * SR), SR);
  rec.make(makeKit(c));
  let raw = (await c.startRendering()).getChannelData(0);
  const recordings = RECORDED[name] && (await loadRecordings());

  if (recordings) {
    raw = await mixRecordings(name, raw, recordings);
  }

  const data = finish(raw, { peak: rec.peak, drive: rec.drive, hp: rec.hp });
  const b = new AudioBuffer({
    length: data.length,
    sampleRate: SR,
    numberOfChannels: 1,
  });
  b.copyToChannel(data, 0);
  STATS.renders++;
  STATS.ms += performance.now() - t0;
  return b;
}

async function addVariation(name) {
  try {
    (BANK[name] || (BANK[name] = [])).push(await renderSound(name));
  } catch (e) {
    STATS.errors.push(name + ': ' + e.message);
    console.warn('audio', name, e.message);
  }
}

export function loadBank() {
  if (bankPromise) {
    return bankPromise;
  }

  return (bankPromise = (async () => {
    STATS.startedAt = performance.now();
    const names = [...FIRST, ...Object.keys(R).filter((n) => !FIRST.includes(n))];
    const layers = Object.keys(LAYERS);

    const layer = async (n) => {
      try {
        MUSIC[n] = await renderLayer(n);
        listeners.forEach((f) => f(n));
      } catch (e) {
        STATS.errors.push('música ' + n + ': ' + e.message);
        console.warn('audio música', n, e.message);
      }
    };

    let i = 0;

    for (const n of names) {
      // pasada 1: una variación de todo
      while (urgent.length) {
        const u = urgent.shift();

        if (!BANK[u]) {
          await addVariation(u);
          await pause();
        }
      }

      if (!BANK[n]) {
        await addVariation(n);
        await pause();
      }

      if (++i % 12 === 0 && layers.length) {
        await layer(layers.shift());
        await pause();
      }
    }

    while (layers.length) {
      await layer(layers.shift());
      await pause();
    }

    STATS.firstPassMs = performance.now() - STATS.startedAt;

    for (let v = 1; v < 4; v++) {
      for (const n of names) {
        // pasadas 2 a 4: variaciones (una más si lleva grabaciones)
        if (R[n].v + (RECORDED[n] ? 1 : 0) > v && (BANK[n]?.length ?? 0) <= v) {
          await addVariation(n);
          await pause();
        }
      }
    }

    STATS.totalMs = performance.now() - STATS.startedAt;
  })());
}

export function createAudio({ context = null, preload = true } = {}) {
  let ctx = null;
  let master;
  let slowLP;
  let sfxBus;
  let voiceBus;
  let uiBus;
  let send;
  let musicBus;
  let duck;
  let ambBus;
  let volume = 0.7;
  let musicVol = 0.6;
  let slow = 0;
  let intensity = 0;
  let boss = false;
  let wantAmbient = false;
  const voices = [];
  const last = Object.create(null);
  const lastVar = Object.create(null);
  const music = Object.create(null);
  let musicT0 = 0;
  const ready = preload ? loadBank() : Promise.resolve();

  function impulse(sec) {
    // cripta: reflexiones tempranas + cola oscura
    const sr = ctx.sampleRate;
    const len = Math.ceil(sr * sec);
    const b = ctx.createBuffer(2, len, sr);

    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let lp = 0;

      for (let i = Math.floor(sr * 0.018); i < len; i++) {
        const t = i / len;
        lp += (0.6 - 0.5 * t) * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.pow(1 - t, 3.2) * 0.55;
      }

      for (const [ms, g] of [
        [11, 0.6],
        [17, -0.5],
        [26, 0.42],
        [39, -0.34],
        [57, 0.28],
        [83, -0.2],
      ]) {
        d[(((ms + c * 4.3) * sr) / 1000) | 0] += g * rnd(0.6, 1);
      }
    }

    return b;
  }

  const gain = (v, to) => {
    const g = ctx.createGain();
    g.gain.value = v;

    if (to) {
      g.connect(to);
    }

    return g;
  };

  function build(c) {
    ctx = c;
    const clip = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    const C = 0.88;

    for (let i = 0; i < 2049; i++) {
      // limitador suave: techo -1.1 dBFS
      const x = i / 1024 - 1;
      const a = Math.abs(x);
      curve[i] =
        Math.sign(x) * (a < 0.62 ? a : 0.62 + (C - 0.62) * Math.tanh((a - 0.62) / (C - 0.62)));
    }

    clip.curve = curve;
    clip.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.22;
    master = gain(volume, clip);
    comp.connect(master);
    slowLP = ctx.createBiquadFilter();
    slowLP.type = 'lowpass';
    slowLP.frequency.value = 19000;
    slowLP.Q.value = 0.4;
    slowLP.connect(comp);
    sfxBus = gain(1.1, slowLP);
    voiceBus = gain(1.15, slowLP);
    uiBus = gain(0.9, comp);
    const conv = ctx.createConvolver();
    conv.buffer = impulse(2.4);
    conv.connect(gain(0.9, slowLP));
    send = gain(1, conv);
    duck = gain(1, slowLP); // sidechain: los golpes grandes hunden música y ambiente
    musicBus = gain(musicVol, duck);
    ambBus = gain(0, duck);
    const ms = gain(0.14);
    musicBus.connect(ms);
    ms.connect(send);
  }

  // ---------- música ----------
  // cada lugar tiene su tono y su instrumentación; el rey de cada sala, la suya
  const ZONA = {
    umbral: [1, { lyre: 1.25 }],
    cripta: [0.944, {}],
    osario: [0.891, { lyre: 0.5, low: 1.2 }],
    cisterna: [0.841, { lyre: 1.2, high: 0.6 }],
    reloj: [1.06, { low: 1.3, lyre: 0.7 }],
    mercado: [1, { lyre: 1.3 }],
    fragua: [0.944, { lyre: 0.2, low: 1.35, horns: 1.2 }],
    galeria: [0.891, { lyre: 0.4, high: 1.4 }],
    lecho: [0.794, { lyre: 1.35, horns: 0.4 }],
    caida: [0.841, { horns: 1.3, lyre: 0.4 }],
    capilla: [0.749, { lyre: 0.6, high: 1.3 }],
    fosa: [0.707, { lyre: 0, drone: 1.4 }],
    vacio: [0.63, { lyre: 0.8, low: 0.4, horns: 0.2 }],
    antesala: [0.749, { lyre: 1.3 }],
    coloso: [0.794, { low: 1.4, high: 0.7 }],
    reina: [0.944, { high: 1.5, horns: 0.6 }],
    heraldo: [0.841, { lyre: 1.1, high: 1.2 }],
    legendario: [0.707, { lyre: 1.5, horns: 0.8 }],
    mesa: [0.707, { lyre: 0.3, drone: 1.4 }],
    herida: [0.749, { horns: 1.3 }],
  };
  let zonaMix = {};

  function zona(id) {
    const z = ZONA[id] || [1, {}];
    zonaMix = z[1];

    if (ctx) {
      for (const n in music) {
        if (n !== 'amb') {
          music[n].s.playbackRate.setTargetAtTime(z[0], ctx.currentTime, 1.1);
          music[n].g.gain.setTargetAtTime(layerGain(n), ctx.currentTime, 1.4);
        }
      }
    }
  }

  const layerGain = (n) => (zonaMix[n] ?? 1) * baseGain(n);

  const baseGain = (n) => {
    const x = boss ? Math.max(intensity, 0.8) : intensity; // con jefe la música no baja

    switch (n) {
      case 'drone':
        return 0.5 + 0.2 * x;
      case 'lyre':
        return 0.55 - 0.3 * smooth(x, 0.5, 0.9);
      case 'low':
        return smooth(x, 0.08, 0.35) * 0.8;
      case 'high':
        return smooth(x, 0.4, 0.65) * 0.65;
      case 'horns':
        return smooth(x, 0.65, 0.92) * 0.75;
      case 'boss':
        return boss ? 0.85 : 0;
      default:
        return 1;
    }
  };

  function startLayer(n) {
    if (!ctx || music[n] || !MUSIC[n] || !wantAmbient) {
      return;
    }

    if (!musicT0) {
      musicT0 = ctx.currentTime + 0.05;
    }

    const s = ctx.createBufferSource();
    s.buffer = MUSIC[n];
    s.loop = true;
    const g = gain(0, n === 'amb' ? ambBus : musicBus);
    g.gain.setTargetAtTime(layerGain(n), ctx.currentTime, 0.8);
    s.connect(g);
    const t = Math.max(musicT0, ctx.currentTime + 0.02);
    s.start(t, (t - musicT0) % LOOP); // todas las capas comparten la rejilla
    music[n] = { s, g };
  }

  const startMusic = () => Object.keys(LAYERS).forEach(startLayer);
  listeners.add(startLayer);

  function setIntensity(x) {
    x = clamp(+x || 0, 0, 1);

    if (Math.abs(x - intensity) < 0.02 && !(x === 0 || x === 1)) {
      return;
    }

    if (x === intensity) {
      return;
    }

    const up = x > intensity;
    intensity = x;

    if (ctx) {
      for (const n in music) {
        if (n !== 'amb') {
          music[n].g.gain.setTargetAtTime(layerGain(n), ctx.currentTime, up ? 0.6 : 1.8);
        }
      }
    }
  }

  function setBoss(on) {
    // capa densa de jefe; se puede llamar cada fotograma
    on = !!on;

    if (on === boss) {
      return;
    }

    boss = on;

    if (ctx) {
      for (const n in music) {
        if (n !== 'amb') {
          music[n].g.gain.setTargetAtTime(layerGain(n), ctx.currentTime, on ? 0.5 : 2);
        }
      }
    }
  }

  function setMusicVolume(v) {
    musicVol = clamp(+v || 0, 0, 1);

    if (ctx) {
      musicBus.gain.setTargetAtTime(musicVol, ctx.currentTime, 0.05);
    }
  }

  function ambient(on) {
    wantAmbient = !!on;

    if (!ctx) {
      return;
    }

    try {
      if (on) {
        startMusic();
      }

      ambBus.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.8);
      musicBus.gain.setTargetAtTime(on ? musicVol : 0, ctx.currentTime, 0.8);
    } catch (e) {
      console.warn('audio ambiente', e.message);
    }
  }

  // ---------- voz del narrador ----------
  let voz = null;
  const vozBuf = new Map();

  /** reproduce el mp3 de esa URL; hunde la música mientras habla. Devuelve la duración (0 si no hay audio) */
  async function decirVoz(url, vol = 0.9) {
    if (!ctx || (!context && ctx.state !== 'running')) {
      return 0;
    }

    try {
      let b = vozBuf.get(url);

      if (!b) {
        b = await ctx.decodeAudioData(await fetchVoice(url));

        if (vozBuf.size > 5) {
          vozBuf.delete(vozBuf.keys().next().value);
        }

        vozBuf.set(url, b);
      }

      callarVoz(0.05);
      const s = ctx.createBufferSource();
      const g = gain(clamp(vol, 0, 1) * 1.5, uiBus);
      const w = gain(clamp(vol, 0, 1) * 0.16, send);
      s.buffer = b;
      s.connect(g);
      s.connect(w);
      s.start();
      voz = { s, g, w };
      duck.gain.setTargetAtTime(0.42, ctx.currentTime, 0.25);

      s.onended = () => {
        g.disconnect();
        w.disconnect();

        if (voz?.s === s) {
          voz = null;
          duck.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
        }
      };

      return b.duration;
    } catch (e) {
      console.warn('voz', e.message);
      return 0;
    }
  }

  function callarVoz(t = 0.25) {
    if (!voz || !ctx) {
      return;
    }

    const v = voz;
    voz = null;
    v.g.gain.setTargetAtTime(0, ctx.currentTime, t / 3 + 0.01);
    v.w.gain.setTargetAtTime(0, ctx.currentTime, t / 3 + 0.01);

    try {
      v.s.stop(ctx.currentTime + t + 0.1);
    } catch {
      /* ya parada */
    }

    duck.gain.setTargetAtTime(1, ctx.currentTime, 0.5);
  }

  /** la canción de contar: una caja de música que se detiene antes de la última nota. completa: suena, por fin, la que faltaba */
  function nana(completa, vol = 0.5) {
    if (!ctx || ctx.state !== 'running') {
      return;
    }

    const T = ctx.currentTime + 0.1;
    const N = completa
      ? [
          [587.3, 0],
          [659.3, 0.62],
          [554.4, 1.3],
          [587.3, 2.5],
        ]
      : [
          [440, 0],
          [587.3, 0.55],
          [659.3, 1.1],
          [698.5, 1.65],
          [659.3, 2.75],
          [587.3, 3.3],
          [440, 3.85],
          [466.2, 4.95],
          [587.3, 5.5],
          [659.3, 6.05],
          [554.4, 7.1],
        ];
    N.forEach(([f, t], i) => {
      const u = completa && i === 3;
      const g = ctx.createGain();
      const w = gain(0.7, send);
      g.connect(uiBus);
      g.connect(w);
      const d = u ? 6 : 2.2;
      g.gain.setValueAtTime(0, T + t);
      g.gain.linearRampToValueAtTime(vol * 0.13, T + t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0004, T + t + d);

      for (const [m, k] of u
        ? [
            [1, 1],
            [2.01, 0.35],
            [0.5, 0.8],
            [1.4983, 0.4],
          ]
        : [
            [1, 1],
            [2.01, 0.35],
            [4.03, 0.12],
          ]) {
        const o = ctx.createOscillator();
        const q = ctx.createGain();
        o.frequency.value = f * m;
        q.gain.value = k;
        o.connect(q);
        q.connect(g);
        o.start(T + t);
        o.stop(T + t + d + 0.1);

        if (m === 1) {
          o.onended = () => {
            g.disconnect();
            w.disconnect();
          };
        }
      }
    });
  }

  const volVoz = (v) => {
    if (voz && ctx) {
      voz.g.gain.setTargetAtTime(clamp(v, 0, 1) * 1.5, ctx.currentTime, 0.05);
    }
  };

  // ---------- reproducción ----------
  function drop(i, t) {
    const v = voices[i];
    voices.splice(i, 1);
    v.g.gain.setTargetAtTime(0, t, 0.012);
    v.w?.gain.setTargetAtTime(0, t, 0.012);

    try {
      v.s.stop(t + 0.08);
    } catch {
      /* ya parada */
    }
  }

  function play(name, { vol = 1, pitch = 1, pan = 0, dist = 0 } = {}) {
    name = ALIAS[name] ?? name;
    const rec = R[name];

    if (!rec || !ctx) {
      return;
    }

    if (!context && ctx.state !== 'running') {
      return;
    }

    const list = BANK[name];

    if (!list || !list.length) {
      if (!urgent.includes(name)) {
        urgent.push(name);
      }

      return;
    }

    try {
      const t = ctx.currentTime;
      const att = !rec.flat && dist > 5 ? 1 / (1 + ((dist - 5) / 11) ** 2) : 1;
      const level = clamp(vol, 0, 1.5) * att;

      if (level < 0.02) {
        return;
      }

      const prev = last[name];

      if (prev && t - prev.t < MERGE) {
        // golpes simultáneos: se funden en uno algo más fuerte
        if (level > 0 && prev.level < prev.base * 1.35) {
          prev.level = Math.min(prev.base * 1.35, prev.level + level * 0.15);
          prev.g.gain.setTargetAtTime(prev.level, t, 0.004);
        }

        return;
      }

      for (let i = voices.length - 1; i >= 0; i--) {
        if (voices[i].end <= t) {
          voices.splice(i, 1);
        }
      }

      let same = 0;
      let first = -1;

      for (let i = 0; i < voices.length; i++) {
        if (voices[i].name === name) {
          same++;

          if (first < 0) {
            first = i;
          }
        }
      }

      if (same >= rec.max) {
        drop(first, t);
      } else if (voices.length >= MAX_VOICES) {
        let low = 0;

        for (let i = 1; i < voices.length; i++) {
          if (voices[i].pri < voices[low].pri) {
            low = i;
          }
        }

        if (voices[low].pri > rec.pri) {
          return;
        }

        drop(low, t);
      }

      let k = (Math.random() * list.length) | 0;

      if (k === lastVar[name] && list.length > 1) {
        k = (k + 1) % list.length;
      }

      lastVar[name] = k;
      const s = ctx.createBufferSource();
      s.buffer = list[k];
      const base = clamp(pitch * rnd(0.96, 1.04), 0.25, 3);
      const rate = base * (1 - 0.35 * slow);
      s.playbackRate.value = rate;
      const g = gain(level);
      s.connect(g);
      let out = g;

      if (ctx.createStereoPanner) {
        out = ctx.createStereoPanner();
        out.pan.value = clamp(pan, -1, 1);
        g.connect(out);
      }

      out.connect(rec.ui ? uiBus : rec.bus === 'voice' ? voiceBus : sfxBus);
      let w = null;

      if (rec.wet) {
        w = gain(rec.wet * level * (1 + Math.min(1.2, dist / 18)), send);
        s.connect(w);
      }

      s.onended = () => {
        s.disconnect();
        g.disconnect();

        if (out !== g) {
          out.disconnect();
        }

        w?.disconnect();
      };

      s.start(t);
      const v = {
        s,
        g,
        w,
        name,
        pri: rec.pri,
        t,
        base: level,
        level,
        rate: base,
        end: t + s.buffer.duration / rate,
      };
      voices.push(v);
      last[name] = v;

      if (rec.duck && att > 0.35) {
        const p = duck.gain;
        p.cancelScheduledValues(t);
        p.setTargetAtTime((voz ? 0.42 : 1) * (1 - rec.duck * att), t, 0.012);
        p.setTargetAtTime(voz ? 0.42 : 1, t + 0.25, 0.4);
      }
    } catch (e) {
      console.warn('audio', name, e.message);
    }
  }

  function setVolume(x) {
    volume = clamp(+x || 0, 0, 1);

    if (ctx) {
      master.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
    }
  }

  function setSlow(x) {
    // se puede llamar cada fotograma
    x = clamp(+x || 0, 0, 1);

    if (x === slow || (Math.abs(x - slow) < 0.02 && x !== 0 && x !== 1)) {
      return;
    }

    slow = x;

    if (!ctx) {
      return;
    }

    const t = ctx.currentTime;
    slowLP.frequency.setTargetAtTime(19000 * Math.pow(650 / 19000, x), t, 0.04);

    for (const v of voices) {
      v.s.playbackRate.setTargetAtTime(v.rate * (1 - 0.35 * x), t, 0.05);
    }
  }

  function unlock() {
    try {
      if (!ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;

        if (!AC) {
          return;
        }

        build(new AC({ latencyHint: 'interactive' }));
      }

      if (!context && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (wantAmbient) {
        ambient(true);
      }
    } catch (e) {
      console.warn('audio no disponible', e.message);
      ctx = null;
    }
  }

  if (context) {
    try {
      build(context);
      volume = 1;
      master.gain.value = 1;
    } catch (e) {
      console.warn(e.message);
      ctx = null;
    }
  }

  return {
    unlock,
    play,
    nana,
    voz: decirVoz,
    callarVoz,
    volVoz,
    setVolume,
    setMusicVolume,
    setIntensity,
    setBoss,
    zona,
    setSlow,
    ambient,
    ready,
    names: Object.keys(R),
    progress: () => Object.keys(BANK).length / Object.keys(R).length,
    stats: () => ({ voices: voices.length, intensity, boss, ...STATS }),
  };
}

// Pico en dBFS de un sonido a través de la mezcla completa (solo pruebas).
export async function measureSound(name) {
  if (name !== 'ambient' && !BANK[name]?.length) {
    await addVariation(name);
  }

  if (name === 'ambient' && !MUSIC.amb) {
    MUSIC.amb = await renderLayer('amb');
  }

  const oac = new OfflineAudioContext(2, 44100 * 3, 44100);
  const a = createAudio({ context: oac, preload: false });

  if (name === 'ambient') {
    a.ambient(true);
  } else {
    a.play(name);
  }

  const buf = await oac.startRendering();
  let peak = 0;

  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);

    for (let i = 0; i < d.length; i++) {
      peak = Math.max(peak, Math.abs(d[i]));
    }
  }

  return 20 * Math.log10(peak || 1e-9);
}
