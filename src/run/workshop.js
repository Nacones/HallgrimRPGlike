// El taller: las palancas del modo desarrollo. Cambia nivel, dones, equipo y tierra de una partida de pruebas, que nunca toca la guardada.
import { ELS } from '../combat/elements.js';
import { REL } from '../combat/resources.js';
import { OFICIO, gastado, nudosDe, topeDe } from '../combat/talent-tree.js';
import { slotsOf } from '../core/config.js';
import { ROOMS } from '../world/dungeon-rooms.js';
import { LEG } from './economy.js';
import { GEAR_ORDER } from './gear.js';
import { SPANS, STAGES, giftsAt } from './progress.js';

export const MAX_LEVEL = STAGES[STAGES.length - 1].to;
/** en el campo de pruebas no se cuenta: siempre hay de sobra */
export const PLENTY = { gold: 9999, pts: 99 };

/** El campo no es una sala del viaje: no se lista, así el mapa, el oro y los niveles no lo cuentan. */
Object.defineProperty(ROOMS, 'campo', {
  enumerable: false,
  value: {
    name: 'Campo de pruebas',
    act: 1,
    at: [0, 0],
    hx: 19.3,
    hz: 19.3,
    arena: true,
    exits: [],
    next: {},
    tag: 'Aquí nada cuenta',
  },
});

/** Combates sueltos de la pantalla de desarrollo. `solo` elige al jefe cuando la sala tiene varios. */
export const FIGHTS = [
  { name: 'Vörnir', room: 'trono', solo: 'coloso', act: 1 },
  { name: 'Ysolde', room: 'trono', solo: 'reina', act: 1 },
  { name: 'Ósk', room: 'trono', solo: 'heraldo', act: 1 },
  { name: 'El Sin Nombre', room: 'trono', solo: 'legendario', act: 1 },
  { name: 'Jepri', room: 'nido', act: 2 },
  { name: 'Sobek', room: 'estanque', act: 2 },
  { name: 'Serket', room: 'garganta', act: 2 },
  { name: 'El Rey sin Nombre', room: 'campo', solo: 'faraon', act: 2, like: 'necropolis' },
  { name: 'Apofis', room: 'septima', act: 2 },
  { name: 'Balor', room: 'ojo', act: 3 },
];

/** Anomalías: dos se pelean ya; las otras tres solo tienen cuerpo y se ven en la galería */
export const ANOMALIES = [
  { name: 'Anomalía', room: 'herida', act: 1 },
  { name: 'Vharos', room: 'juicio', act: 2 },
  { name: 'Mórghat', room: 'fondo', act: 3 },
  { name: 'Sílvara' },
  { name: 'Oskael' },
  { name: 'Bael-Nul' },
];

/** salas de una tierra, en el orden en que se cruzan */
export const roomsOf = (act) =>
  Object.keys(ROOMS)
    .filter((id) => (ROOMS[id].act ?? 1) === act)
    .sort((a, b) => ROOMS[a].at[1] - ROOMS[b].at[1] || ROOMS[a].at[0] - ROOMS[b].at[0]);

/** altura del viaje que corresponde a un nivel: los enemigos del campo se miden por ella */
export const depthOf = (lvl) => (lvl <= 8 ? ((lvl - 1) * 12) / 7 : 14 + ((lvl - 8) * 13) / 7);

/** dones ganados al llegar a un nivel, con los de los guardianes de camino */
export function giftsUntil(lvl) {
  let n = 0;

  for (let l = 2; l <= lvl; l++) {
    n += giftsAt(l);
  }

  return n + (lvl >= 8 ? 3 + Math.floor((lvl - 8) / 2) : 0);
}

/** equipo razonable para entrar en una sala: lo que daría de sí el oro bien gastado */
export function loadout(hero, room, level) {
  const natural = Math.max(1, Math.floor((SPANS[room]?.[0] ?? 1) + 1e-6));
  const lvl = level || natural;
  // con un nivel elegido a mano, el equipo es el que tocaría a esa altura
  const leg =
    lvl === natural
      ? (LEG[room] ?? 0)
      : Math.min(5, Math.max(0, Math.round(((lvl - 1) / (MAX_LEVEL - 1)) * 5)));
  const pieces = [0, 2, 4, 5, 6, 6][leg];
  return {
    progress: lvl,
    pts: giftsUntil(lvl),
    definitiva: leg > 2,
    gold: 0,
    skills: slotsOf(hero).slice(0, 2 + leg),
    armario: [GEAR_ORDER.slice(0, pieces), [], []],
    upg: {
      filo: [0, 0, 1, 1, 2, 3][leg],
      malla: [0, 1, 2, 3, 3, 4][leg],
      frasco: Math.min(2, leg),
    },
  };
}

export function createWorkshop(R, { hero, refresh, enter, wear, learn }) {
  const field = () => R.dev?.kind === 'campo';

  const api = {
    /** cambia el nivel. Fuera del campo ajusta también los dones que trae cada uno */
    level(n) {
      const to = Math.max(1, Math.min(MAX_LEVEL, n));

      if (!field()) {
        R.pts = Math.max(0, R.pts + giftsUntil(to) - giftsUntil(R.lvl));
      }

      R.progress = R.lvl = to;
      refresh(true);
    },
    skills() {
      for (const s of slotsOf(hero())) {
        R.owned[s] = true;
      }

      refresh();
    },
    /** todas las ventanas encendidas */
    allGifts() {
      api.skills();

      for (const s of [OFICIO, ...slotsOf(hero())]) {
        for (const k of nudosDe(s)) {
          R.vup[s + k] = topeDe(k);
        }
      }

      refresh(true);
    },
    noGifts() {
      let back = 0;

      for (const s of [OFICIO, ...ELS]) {
        back += gastado(R.vup, s);
      }

      R.reiniciar(hero());
      R.pts = field() ? PLENTY.pts : R.pts;
      refresh();
      return back;
    },
    /** reparte los dones que queden: primero una variante de cada habilidad, luego fuerza */
    spread() {
      const slots = slotsOf(hero()).filter((s) => R.owned[s]);
      const order = [
        ...slots.map((s) => [s, '1']),
        [OFICIO, 'v'],
        [OFICIO, 'b'],
        ...slots.flatMap((s) => ['p', 'p', 'r', '2', 'm', 'r'].map((k) => [s, k])),
        ...['c', 'v', 'b', 'a', 'c', 'm'].map((k) => [OFICIO, k]),
      ];

      for (const [s, k] of order) {
        if (R.pts > 0) {
          learn(s, k);
        }
      }

      refresh(true);
    },
    outfit(n) {
      R.armario[n] = [...GEAR_ORDER];

      if (R.conj === n) {
        wear(n);
      } else {
        R.wearSet(n);
      }

      refresh(true);
    },
    upgrades(on) {
      R.upg = on ? { filo: 5, malla: 5, frasco: 2 } : {};
      R.potMax = on ? 4 : 2;
      R.pot = R.potMax;
      refresh(true);
    },
    relics(on) {
      R.rel = on ? Object.fromEntries(Object.keys(REL).map((id) => [id, 1])) : {};
      refresh();
    },
    gold(n) {
      R.gold += n;
      refresh();
    },
    /** cruza a la segunda tierra sin pasar por la Herida */
    nextPhase() {
      const q = loadout(hero(), 'orilla');

      if (R.lvl < q.progress) {
        api.level(q.progress);
      }

      // lo que se habría comprado por el camino, sin quitar nada de lo que ya se lleva
      for (const s of q.skills) {
        R.owned[s] = true;
      }

      const lleva = R.armario[R.conj];
      R.armario[R.conj] = GEAR_ORDER.filter((s) => lleva.includes(s) || q.armario[0].includes(s));

      for (const k in q.upg) {
        R.upg[k] = Math.max(R.upg[k] || 0, q.upg[k]);
      }

      R.potMax = Math.max(R.potMax, 2 + q.upg.frasco);
      R.pot = R.potMax;
      wear(R.conj);
      api.spread();
      R.act2 = true;
      enter('orilla');
    },
  };
  return api;
}
