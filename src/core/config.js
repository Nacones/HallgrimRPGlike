// Constantes del juego y opciones que cambia el jugador.

export const IS_TEST = location.search.includes('test');

export const CFG = {
  bounds: 19.3,
  hx: 19.3,
  hz: 19.3,
  blockSpeed: 2.3,
  hp: 200,
  stamina: 100,
  staRegen: 24,
  parryWindow: 0.2,
  maxEnemies: 40,
  cam: [14.6, 17.2, 14.6],
  radius: 0.42,
  markTime: 6,
  swapCd: 0.6,
  dash: { cd: 0.5, sta: 32, time: 0.2, speed: 21 },
};

export const HERO_IDS = ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro', 'mago'];

export const SLOT_KEYS = {
  fuego: 'Q',
  hielo: 'E',
  rayo: 'R',
  tierra: 'F',
  sombra: 'C',
  luz: 'V',
};

export const SLOT_BY_CODE = {
  KeyQ: 'fuego',
  KeyE: 'hielo',
  KeyR: 'rayo',
  KeyF: 'tierra',
  KeyC: 'sombra',
  KeyV: 'luz',
};

export const HERO_LABELS = {
  guerrero: ['Guerrero', 'Hallgrim'],
  cazador: ['Cazador', 'Ylva'],
  sacerdote: ['Sacerdote', 'Osvald'],
  brujo: ['Brujo', 'Morvane'],
  picaro: ['Pícaro', 'Sigrun'],
  mago: ['Mago', 'Eldrid'],
};

export const options = {
  parryReflect: true,
  parryStun: true,
  parrySlow: true,
  parryCounter: true,
  enemyAI: true,
  godMode: false,
  noCooldown: false,
  hitboxes: false,
  autoSpawn: false,
  gore: true,
  ragdoll: true,
  classSwapFree: true,
  shake: 0.7,
  volume: 0.7,
  musicVol: 0.5,
  quality: 'auto',
  camDin: true,
  destellos: false,
  brillo: 0.5,
  resplandor: 0.5,
  vozVol: 0.85,
  subtitulos: true,
  vibra: 0.7,
  padZona: 0.3,
  padAyuda: true,
  padIconos: 'auto',
};

/** dureza general de todos los enemigos y jefes */
export const NPC = { hp: 1.7, dmg: 1.5, dodgeOnly: 1.25 };

/** los ecos, sus cantos y el Libro de Horas están guardados: con `true` vuelven a la partida */
export const ECOS = false;
