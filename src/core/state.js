// Estado compartido de la partida. `game` guarda lo que cambia de valor; el resto son colecciones que se modifican en su sitio.
import { vec3 } from './math.js';
import { CFG, DOUBLES, HERO_IDS, HERO_LABELS } from './config.js';

import { ELS } from '../combat/elements.js';
import { CARCAJ } from '../combat/resources.js';

/** Valores que cambian durante la partida y que leen varios módulos. */
export const game = {
  hero: null,
  heroId: 'guerrero',
  /** campeón de DOUBLES que pone el cuerpo; `heroId` sigue diciendo con qué reglas pelea */
  double: null,
  basic: null,
  pixelRatio: Math.min(devicePixelRatio || 1, 1.5),
  dashCooldown: 0,
  swapCooldown: 0,
  frameDt: 0.016,
  renderScale: 1,
  realTime: 0,
  lastHitStopAt: -9,
  started: false,
  time: 0,
  timeScale: 1,
  hitStopT: 0,
  /** latidos que el mundo sigue quieto */
  quieto: 0,
  slowMotionT: 0,
  slowMotionMax: 1,
  hurtFlash: 0,
  flash: 0,
  trauma: 0,
  shakePhase: 0,
  buffered: null,
  heldFor: 0,
  autoSpawnT: 0,
  deathDelay: 0,
  trail: null,
  trail2: null,
  heat: 0,
  lastParryAt: -9,
  fired: 0,
  dps: 0,
  ready: false,
  quality: 'alta',
  cpuMs: 0,
  run: null,
  panels: null,
  stage: null,
  titan: null,
  /** guardián de la segunda mazmorra que está peleando */
  duel: null,
  narrator: null,
  lastFrameAt: 0,
};

export const player = {
  /** ventajas del equipo que no son vida, daño ni defensa */
  gear: { crit: 0, cd: 0, kill: 0, dash: 0 },
  pos: vec3(),
  vel: vec3(),
  alive: true,
  radius: CFG.radius,
  hp: CFG.hp,
  maxHp: CFG.hp,
  pow: 1,
  armor: 1,
  runes: 0,
  edge: 0,
  pdT: 0,
  dmgB: 1,
  dmgT: 0,
  sta: CFG.stamina,
  staMax: CFG.stamina,
  staT: 0,
  jadeo: 0,
  pulso: 100,
  pulsoMax: 100,
  /** sobre el santuario de Osvald: el escudo de fe no se deshace */
  holyT: 0,
  /** última llama encendida en su Vigilia, para la interfaz */
  kindled: null,
  ultEl: null,
  serie: [],
  carcaj: CARCAJ,
  reac: 0,
  golpes: 0,
  /** segundos sin poder usar habilidades */
  mute: 0,
  ry: 0,
  act: null,
  iframes: 0,
  parryT: 0,
  blocking: false,
  shield: true,
  counter: 0,
  combo: 0,
  comboT: 0,
  chain: 0,
  chainT: 0,
  push: vec3(),
  stealth: 0,
  crit: 0,
  barrier: 0,
  leapT: 0,
  leapV: vec3(),
  fury: 0,
  /** barra de la definitiva, de 0 a 100, y sangre que el brujo ya pagó */
  alma: 0,
  /** instantes guardados y espera para volver a detener el mundo */
  instantes: 0,
  instCd: 0,
  deuda: 0,
  furyT: 0,
  bash: 0,
  bashT: 0,
  bashCd: 0,
  bashOk: 0,
  /** patada que toca mientras el arco está en el aire */
  kick: 0,
  bowOut: false,
  /** tras un golpe fuerte del suelo, los siguientes casi no duelen */
  groundT: 0,
  /** aguante de pie, de 0 a 100, y respiro hasta que vuelve */
  posture: 100,
  postureT: 0,
};

export const cooldowns = {};

for (const id of HERO_IDS) {
  cooldowns[id] = {};

  for (const e of ELS) {
    cooldowns[id][e] = 0;
  }
}

/** talentos: TAL[clase][ranura]={v:variante 0..2, el:elemento} */
export const talents = {};

for (const id of HERO_IDS) {
  talents[id] = {};

  for (const e of ELS) {
    talents[id][e] = { v: 0, el: e };
  }
}

export const enemies = [];

export const projectiles = [];

export const zones = [];

export const tasks = [];

export const timers = [];

export const keys = {};

export const mouse = {
  x: innerWidth / 2,
  y: innerHeight * 0.7,
  l: false,
  r: false,
};

export const aim = vec3(0, 0, 1);

export const aimPoint = vec3();

export const damageLog = [];

export const cameraTarget = vec3();

export const cameraOffset = vec3(...CFG.cam);

export const forward = (o = vec3()) => o.set(Math.sin(player.ry), 0, Math.cos(player.ry));

export const menuState = { on: false, v: 'titulo', t: 0, p: vec3(), l: vec3() };

/** quién se ve: el doble si lo hay */
export const faceId = (id = game.heroId) =>
  game.double && DOUBLES[game.double].of === id ? game.double : id;

/** [oficio, nombre] de quien se ve */
export const labelOf = (id = game.heroId) => DOUBLES[faceId(id)]?.label ?? HERO_LABELS[id];
