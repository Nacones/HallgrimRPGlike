// Grabaciones reales (CC0) que se suman a la síntesis: el golpe suena a metal, madera o carne de verdad y la magia conserva su carácter.
import URL_TAKES from '../assets/sounds/grabaciones.mp3?url';
import { REFERENCE_CLICK, TAKES } from './recordings-map.js';
import { SR, rnd } from './synth.js';

// capa: [grupo, volumen, { at: retraso, rate: tono, lp / hp: filtros, sinte: volumen que conserva la síntesis }]
const L = (sinte, ...takes) => ({ sinte, takes });

export const LAYERS = {
  // armas al aire
  swing_light: L(0.7, ['latigo', 0.5, { rate: 1.05 }], ['tela', 0.25]),
  swing_heavy: L(0.75, ['soplo', 0.7, { rate: 0.8 }], ['tela', 0.35, { rate: 0.85 }]),
  dagger: L(0.6, ['filo', 0.45, { rate: 1.25 }], ['latigo', 0.35, { rate: 1.35 }]),
  mace: L(0.7, ['soplo', 0.7, { rate: 0.7 }], ['cuero', 0.25]),
  sickle: L(0.6, ['filo', 0.5, { rate: 0.95 }], ['latigo', 0.45, { rate: 0.95 }]),
  charge: L(0.8, ['cuero', 0.4], ['sube', 0.25, { rate: 0.8 }]),
  whirl: L(0.7, ['soplo_medio', 0.8, { rate: 0.95 }], ['tela', 0.3]),
  dash: L(0.55, ['tela', 0.6, { rate: 0.9 }], ['latigo', 0.4, { rate: 0.8 }]),
  leap: L(0.7, ['tela', 0.5, { rate: 0.8 }], ['soplo', 0.35]),
  cloth: L(0.4, ['tela', 0.9]),
  kick: L(0.6, ['tela', 0.6, { rate: 1.1 }]),
  // impactos
  hit_flesh: L(0.6, ['carne', 0.85], ['filo', 0.35, { rate: 1.1 }]),
  hit_heavy: L(0.65, ['punetazo', 0.95], ['golpe', 0.5, { rate: 0.95 }], ['carne', 0.4]),
  crit: L(0.7, ['metal_medio', 0.5, { rate: 1.1 }], ['punetazo', 0.8], ['grave', 0.4]),
  kick_hit: L(0.6, ['punetazo', 0.9, { rate: 0.9 }], ['tela', 0.3]),
  arrow_hit: L(0.6, ['carne_leve', 0.7], ['madera_leve', 0.35, { rate: 1.3 }]),
  gore: L(0.75, ['carne', 0.6, { rate: 0.8 }], ['salpica', 0.25, { rate: 0.7 }]),
  body_fall: L(0.6, ['carne', 0.7, { rate: 0.7 }], ['tela', 0.5], ['cuero', 0.4, { at: 0.05 }]),
  resist: L(0.7, ['placa', 0.6, { rate: 0.85 }]),
  hurt: L(0.8, ['carne_leve', 0.6]),
  step: L(0.5, ['paso', 0.7], ['cuero', 0.12]),
  footstep_stone: L(0.5, ['paso', 0.8]),
  // defensa
  block: L(0.55, ['madera', 0.8], ['metal_medio', 0.55, { rate: 0.9 }]),
  parry: L(
    0.65,
    ['metal_fuerte', 0.9, { rate: 1.15 }],
    ['metal_leve', 0.6, { rate: 1.4, at: 0.01 }],
  ),
  guard_break: L(0.7, ['placa', 0.8, { rate: 0.8 }], ['madera', 0.7, { rate: 0.8 }]),
  shield_throw: L(0.65, ['soplo', 0.7], ['metal_leve', 0.3]),
  shield_bounce: L(0.6, ['placa', 0.8], ['madera', 0.4]),
  shield_catch: L(0.6, ['madera', 0.7], ['cuero', 0.5]),
  shieldrush: L(0.7, ['soplo_medio', 0.6], ['lata', 0.4, { rate: 0.7, at: 0.1 }]),
  barrier_gain: L(0.7, ['placa_leve', 0.35, { rate: 1.3 }], ['brillo', 0.35]),
  swap: L(0.7, ['desenvaina', 0.6], ['tela', 0.4]),
  // arco
  bow_draw: L(0.7, ['cruje', 0.35, { rate: 1.6 }], ['cuero', 0.4]),
  bow: L(0.75, ['latigo', 0.45, { rate: 1.5 }], ['madera_leve', 0.25, { rate: 1.6 }]),
  bow_heavy: L(0.75, ['latigo', 0.6, { rate: 1.1 }], ['madera_leve', 0.4, { rate: 1.2 }]),
  bow_bash: L(0.6, ['madera', 0.8, { rate: 1.1 }]),
  // tierra y masa
  quake: L(0.7, ['derrumbe', 0.8, { rate: 0.85 }], ['piedra', 0.6, { rate: 0.6 }]),
  slam_huge: L(
    0.7,
    ['derrumbe', 1, { rate: 0.8 }],
    ['piedra', 0.6, { rate: 0.5 }],
    ['grave', 0.6, { rate: 0.8 }],
  ),
  brute_slam: L(0.7, ['derrumbe', 0.7], ['piedra', 0.5, { rate: 0.7 }]),
  rocks: L(
    0.7,
    ['piedra', 0.8, { rate: 0.7 }],
    ['piedra', 0.6, { rate: 0.9, at: 0.14 }],
    ['piedra', 0.5, { rate: 0.6, at: 0.27 }],
  ),
  explosion: L(0.75, ['grave', 0.8, { rate: 0.8 }], ['golpe', 0.6, { rate: 0.7 }]),
  meteor: L(0.75, ['cae', 0.35, { rate: 0.8 }], ['derrumbe', 0.7, { rate: 0.75 }]),
  bomb: L(0.75, ['grave', 0.8], ['lata', 0.35, { rate: 0.6 }]),
  judgement: L(0.75, ['trueno', 0.6], ['campana', 0.45, { rate: 0.6 }]),
  swords_fall: L(
    0.65,
    ['metal_fuerte', 0.6],
    ['metal_medio', 0.5, { at: 0.13 }],
    ['metal_fuerte', 0.45, { at: 0.24, rate: 0.9 }],
  ),
  // elementos
  wave: L(0.75, ['soplo_medio', 0.7, { rate: 0.8 }], ['grave', 0.35]),
  thunder: L(0.65, ['trueno', 1]),
  bolt: L(0.8, ['latigo', 0.3, { rate: 1.4 }]),
  freeze: L(0.7, ['cristal_leve', 0.6, { rate: 0.8 }], ['cruje', 0.3, { rate: 2 }]),
  shatter: L(0.55, ['cristal', 0.95], ['cristal_leve', 0.5, { at: 0.06, rate: 1.3 }]),
  icewall: L(0.65, ['cristal', 0.6, { rate: 0.6 }], ['piedra', 0.4, { rate: 0.8 }]),
  chain: L(
    0.6,
    ['lata', 0.5, { rate: 0.9 }],
    ['metal_leve', 0.4, { at: 0.12, rate: 1.2 }],
    ['lata', 0.4, { at: 0.27, rate: 1.1 }],
  ),
  grind_stone: L(0.7, ['derrumbe', 0.5, { rate: 0.7 }], ['piedra', 0.4, { at: 0.5, rate: 0.6 }]),
  spikes: L(0.6, ['filo', 0.6, { rate: 1.2 }], ['piedra', 0.5, { rate: 1.1 }]),
  ward_break: L(0.65, ['cristal', 0.7, { rate: 0.8 }]),
  level_up: L(0.8, ['campana', 0.45], ['brillo', 0.4, { at: 0.2 }]),
  rompe_madera: L(
    0.6,
    ['madera', 0.9, { rate: 0.8 }],
    ['cruje', 0.4, { rate: 1.3 }],
    ['madera_leve', 0.5, { at: 0.11, rate: 1.1 }],
    ['madera_leve', 0.35, { at: 0.24, rate: 1.4 }],
  ),
  rompe_barro: L(
    0.6,
    ['piedra', 0.6, { rate: 1.5 }],
    ['cristal_leve', 0.35, { rate: 0.6 }],
    ['piedra', 0.35, { at: 0.13, rate: 1.9 }],
  ),
  trozo_madera: L(0.5, ['madera_leve', 0.7, { rate: 1.2 }]),
  trozo_barro: L(0.6, ['piedra', 0.4, { rate: 2 }]),
  iceblock: L(0.65, ['cristal', 0.6, { rate: 0.75 }]),
  geyser: L(0.75, ['salpica', 0.7, { rate: 0.6 }], ['soplo_medio', 0.4]),
  heal: L(0.85, ['brillo', 0.4]),
  rune: L(0.8, ['brillo', 0.35, { rate: 0.85 }]),
  fury_max: L(0.8, ['tambor', 0.6], ['brillo', 0.3]),
  // sombra
  blackhole: L(0.8, ['inverso', 0.6, { rate: 0.6 }]),
  teleport: L(0.75, ['inverso', 0.4, { rate: 1.5 }], ['tela', 0.4]),
  teleport_dark: L(0.75, ['inverso', 0.5, { rate: 1.1 }]),
  drain: L(0.85, ['inverso', 0.35, { rate: 0.8 }]),
  jaws: L(0.7, ['madera', 0.6, { rate: 1.3 }], ['carne', 0.5]),
  execution: L(0.7, ['filo', 0.6, { rate: 0.8 }], ['punetazo', 0.8], ['tambor', 0.5]),
  // enemigos
  enemy_swing: L(0.7, ['soplo', 0.45, { rate: 0.9 }]),
  enemy_die: L(0.75, ['carne', 0.6, { rate: 0.75 }], ['cuero', 0.3]),
  boss_phase: L(0.8, ['metal_enorme', 0.6, { rate: 0.8 }], ['tambor', 0.6]),
  boss_intro: L(0.8, ['tambor', 0.8, { rate: 0.8 }], ['metal_enorme', 0.4, { rate: 0.7 }]),
  charge_boss: L(0.85, ['sube', 0.35, { rate: 0.7 }]),
};

let takes = null;

/** Descarga las tomas una vez. Si fallan, el juego sigue con la síntesis sola. */
export function loadRecordings() {
  takes ??= (async () => {
    try {
      const r = await fetch(URL_TAKES);
      const c = new OfflineAudioContext(1, 1, SR);
      const buffer = await c.decodeAudioData(await r.arrayBuffer());
      const x = buffer.getChannelData(0);
      let peak = 0;
      let at = 0;

      // El chasquido inicial dice cuánto retrasa el códec en este navegador.
      for (let i = 0; i < SR * 0.22; i++) {
        if (Math.abs(x[i]) > peak) {
          peak = Math.abs(x[i]);
          at = i;
        }
      }

      return { buffer, shift: at / SR - REFERENCE_CLICK };
    } catch (e) {
      console.warn('grabaciones', e.message);
      return null;
    }
  })();
  return takes;
}

/** Cuánto dura la capa más larga de un sonido, en segundos. */
export function layersLength(name) {
  return (LAYERS[name]?.takes ?? []).reduce((d, [g, , o = {}]) => {
    const longest = Math.max(...TAKES[g].map((t) => t[1]));
    return Math.max(d, (o.at ?? 0) + longest / (o.rate ?? 1) / 0.94);
  }, 0);
}

/** Coloca las tomas de un sonido en el contexto que lo está grabando. */
export function addLayers(context, name, recordings) {
  for (const [group, volume, o = {}] of LAYERS[name]?.takes ?? []) {
    const list = TAKES[group];
    const [start, length] = list[(Math.random() * list.length) | 0];
    const source = context.createBufferSource();
    source.buffer = recordings.buffer;
    source.playbackRate.value = (o.rate ?? 1) * rnd(0.95, 1.05);
    const gain = context.createGain();
    gain.gain.value = volume * rnd(0.9, 1.08);
    source.connect(gain).connect(context.destination);
    source.start(o.at ?? 0, Math.max(0, start + recordings.shift), length);
  }
}
