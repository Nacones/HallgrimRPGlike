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

/** Campeones con cuerpo, equipo y movimientos propios que pelean con las reglas de otro (`of`). Se descargan al elegirlos. */
export const DOUBLES = {
  testerarosa: { of: 'guerrero', label: ['Prueba', 'Testerarosa'], weapon: 'Hacha y escudo' },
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
  escala: 'auto',
  texturas: 'auto',
  sombras: 'auto',
  bordes: 'auto',
  oclusion: 'auto',
  particulas: 'auto',
  vida: true,
  fpsMax: 'libre',
  verFps: false,
  camDin: true,
  destellos: false,
  brillo: 0.5,
  resplandor: 0.5,
  reflejos: true,
  niebla: true,
  vozVol: 0.85,
  subtitulos: true,
  vibra: 0.7,
  padZona: 0.3,
  padAyuda: true,
  padIconos: 'auto',
};

/** valores que admite cada opción de lista */
export const CHOICES = {
  quality: ['auto', 'baja', 'media', 'alta', 'ultra'],
  escala: ['auto', '60 %', '75 %', '100 %', '125 %', '150 %'],
  texturas: ['auto', 'baja', 'media', 'alta', 'ultra'],
  sombras: ['auto', 'baja', 'media', 'alta', 'ultra'],
  bordes: ['auto', 'no', 'suaves', 'finos', 'muy finos'],
  oclusion: ['auto', 'no', 'media', 'alta'],
  particulas: ['auto', 'pocas', 'normales', 'todas'],
  fpsMax: ['libre', '30', '60', '90', '120', '144'],
  padIconos: ['auto', 'xbox', 'playstation'],
};

/** dureza general de todos los enemigos y jefes */
export const NPC = { hp: 1.95, god: 1.42, dmg: 1.65, dodgeOnly: 1.25 };

/** una sola dificultad, entre media y difícil: [vida, daño]. La subida poco a poco la pone cada sala en `onSpawn` */
const TOUGHNESS = [1.16, 1.3];
export const toughness = () => TOUGHNESS;

/** los ecos, sus cantos y el Libro de Horas están guardados: con `true` vuelven a la partida */
export const ECOS = false;
