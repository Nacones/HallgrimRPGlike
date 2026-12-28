// Tres puertas: al dejar una sala en paz se elige qué premio espera en la siguiente. El reparto sale de la semilla de la partida, así que recargar no lo cambia.
import { ROOMS } from '../world/dungeon-rooms.js';
import { LEG } from './economy.js';
import { weightOf } from './progress.js';

/** oro de una puerta tranquila y de una con riesgo */
export const DOOR_GOLD = 45;
export const DOOR_GOLD_RISK = 85;
/** parte del precio que perdona el usurero cuando debe un favor */
export const FAVOR = 0.35;

/** `ya`: se cobra al cruzar; los demás, al dejar la sala en paz */
export const PRIZES = {
  oro: { name: 'Oro', color: 0xffc46a },
  descanso: {
    name: 'Descanso',
    tip: 'Al cruzar curas la mitad de tu vida',
    color: 0x7fe0a0,
    ya: 1,
  },
  favor: {
    name: 'Favor del usurero',
    tip: `Tu próxima compra cuesta un ${FAVOR * 100} % menos`,
    color: 0x9ec3ff,
    ya: 1,
  },
  don: { name: 'Un don', tip: 'Para tu árbol, al dejar la sala en paz', color: 0xb48cff },
  reliquia: { name: 'Una reliquia', tip: 'Tuya al dejar la sala en paz', color: 0x7de8d4 },
  cofre: { name: 'Un cofre', tip: 'Eliges una cosa de tres', color: 0xff8f4a },
};

export const RISKS = {
  marcas: 'Enemigos marcados en cada acometida',
  sed: 'Entras con un frasco menos',
};

/** número entre 0 y 1 que solo depende de la semilla y del texto */
export function dice(seed, text) {
  let h = seed >>> 0 || 1;

  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }

  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

const shuffle = (list, seed, text) =>
  list
    .map((v, i) => [dice(seed, `${text}/${i}`), v])
    .sort((a, b) => a[0] - b[0])
    .map((q) => q[1]);

/** salas a las que se entra peleando y sin jefe: solo esas se eligen con premio */
const chosen = (id) => {
  const d = ROOMS[id];
  return !!d && !d.boss && !d.titan && !d.shop && !d.calma && weightOf(d) > 0;
};

/** ¿desde esta sala se elige puerta? La primera enseña a jugar y sale por su reja */
export const hasDoors = (id) => {
  const to = Object.values(ROOMS[id]?.next || {});
  return id !== 'umbral' && !ROOMS[id]?.arena && to.length > 0 && to.every(chosen);
};

const height = (id) => ((ROOMS[id].act ?? 1) - 1) * 100 + ROOMS[id].at[1];

/** por dónde va esta elección dentro de su tramo entre tiendas */
function turnOf(id) {
  const leg = LEG[id];
  const steps = Object.keys(ROOMS)
    .filter((q) => LEG[q] === leg && hasDoors(q))
    .map(height);
  return [...new Set(steps)].sort((a, b) => a - b).indexOf(height(id));
}

/**
 * Las tres puertas de una sala: dos tranquilas y una que paga mejor y cobra riesgo.
 * `swap` cuenta los cambios de premio; `noShop` quita lo que ya no se podría gastar.
 */
export function doorsFor(seed, id, { swap = 0, relics = true } = {}) {
  if (!hasDoors(id)) {
    return [];
  }

  const next = ROOMS[id].next;
  const sides = Object.keys(next);
  const leg = LEG[id];
  const calm = shuffle(['oro', 'descanso', 'favor'], seed, `${id}#${swap}`);
  // cada premio grande sale una vez por tramo; después, un don o una bolsa llena
  const bag = shuffle(['don', 'reliquia', 'cofre'], seed, `tramo${leg}`);
  const turn = turnOf(id) + swap;
  let rich = turn < 3 ? bag[turn] : turn % 2 ? 'oro' : 'don';

  if (rich === 'reliquia' && !relics) {
    rich = 'don';
  }

  const door = (prize, i, risky) => {
    const side = sides[i % sides.length];
    const to = next[side];
    const risk = risky ? (ROOMS[to].waves ? 'marcas' : 'sed') : null;
    return {
      prize,
      side,
      to,
      risk,
      n: prize === 'oro' ? (risky ? DOOR_GOLD_RISK : DOOR_GOLD) : 0,
    };
  };

  // si la bolsa llena sale en la puerta de riesgo, la tranquila ofrece otra cosa
  const quiet = rich === 'oro' ? ['descanso', 'favor'] : calm.slice(0, 2);
  return [door(quiet[0], 0), door(quiet[1], 1), door(rich, 2, true)];
}
