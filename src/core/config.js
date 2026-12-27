// Constantes del juego y opciones que cambia el jugador.

export const IS_TEST = !!globalThis.location?.search.includes('test');

export const CFG = {
  bounds: 19.3,
  hx: 19.3,
  hz: 19.3,
  blockSpeed: 2.3,
  hp: 200,
  stamina: 100,
  staRegen: 20,
  parryWindow: 0.2,
  /** respiro tras cada golpe débil, en segundos (el doble al cerrar la serie) */
  lightPause: 0.14,
  maxEnemies: 40,
  cam: [14.6, 17.2, 14.6],
  radius: 0.42,
  markTime: 6,
  swapCd: 0.6,
  dash: { cd: 0.5, sta: 32, time: 0.2, speed: 21 },
};

export const HERO_IDS = ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro', 'mago'];

const SLOT_BY_CODE = {
  KeyQ: 'fuego',
  KeyE: 'hielo',
  KeyR: 'rayo',
  KeyF: 'tierra',
  KeyC: 'sombra',
  KeyV: 'luz',
};

/** Barra propia de un campeón: tecla → ranura. El sacerdote lleva cuatro dones y una definitiva. */
const KITS = {
  sacerdote: {
    KeyQ: 'rayo',
    KeyE: 'tierra',
    KeyR: 'hielo',
    KeyF: 'luz',
    KeyV: 'sombra',
    KeyC: 'sombra',
  },
};

/** ranura que dispara una tecla con el campeón actual */
export const slotByCode = (hero, code) => (KITS[hero] || SLOT_BY_CODE)[code];

/** ranuras que usa un campeón, en el orden de su barra */
export const slotsOf = (hero) => [...new Set(Object.values(KITS[hero] || SLOT_BY_CODE))];

/** tecla que se enseña para una ranura */
export const slotKey = (hero, slot) =>
  Object.entries(KITS[hero] || SLOT_BY_CODE)
    .find(([, s]) => s === slot)?.[0]
    .slice(3) ?? '';

export const HERO_LABELS = {
  guerrero: ['Guerrero', 'Hallgrim'],
  cazador: ['Cazador', 'Ylva'],
  sacerdote: ['Sacerdote', 'Osvald'],
  brujo: ['Brujo', 'Morvane'],
  picaro: ['Pícaro', 'Sigrun'],
  mago: ['Mago', 'Eldrid'],
};

export const options = {
  dureza: 'justa',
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
export const NPC = { hp: 1.95, god: 1.42, dmg: 1.65, dodgeOnly: 1.25 };

/** lo que elige el jugador en Opciones: [vida, daño] de los enemigos */
const DUREZA = { piadosa: [0.75, 0.6], justa: [1, 1], cruel: [1.2, 1.35] };
export const toughness = () => DUREZA[options.dureza] || DUREZA.justa;

/** los ecos, sus cantos y el Libro de Horas están guardados: con `true` vuelven a la partida */
export const ECOS = false;
