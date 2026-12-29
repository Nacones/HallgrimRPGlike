// El nivel sube a la par del camino: cada sala vale un trozo fijo de nivel y no da más por repetirla.
import { ROOMS } from '../world/dungeon-rooms.js';

/** Cada tierra lleva al campeón de un nivel a otro. */
export const STAGES = [
  { act: 1, name: 'La mazmorra', from: 1, to: 8 },
  { act: 2, name: 'La tierra del sol', from: 8, to: 15 },
  { act: 3, name: 'Annwn', from: 15, to: 20 },
];

/**
 * Fuerza de cada nivel (la posición 1 es el nivel 1). La vida y el daño se miden por ella:
 * se sube menos veces, así que cada subida pesa más.
 */
const VIGOR = [
  0, 1, 3, 5, 6.5, 8.5, 10, 11.2, 12, 13, 14, 14.8, 15.6, 16.4, 17.2, 18, 18.8, 19.6, 20.4, 21.2,
  22,
];

export const vigorOf = (level) => VIGOR[Math.max(1, Math.min(VIGOR.length - 1, level))];

/** los niveles señalados dan dos dones en vez de uno */
export const isMilestone = (lvl) => lvl > 1 && lvl % 4 === 0;

export const giftsAt = (lvl) => (isMilestone(lvl) ? 2 : 1);

/** dones que entrega cada guardián; en el Salón de los Juramentos Rotos, uno cada dos jefes */
export const GUARDIAN_GIFT = 1;
export const throneGift = (fallen) => (fallen % 2 === 0 ? GUARDIAN_GIFT : 0);
/** cruzar a la segunda tierra y vencer al Rey sin Nombre también dan uno */
export const CROSSING_GIFT = 1;
export const KING_GIFT = 1;

export const stageOf = (id) => STAGES.find((s) => s.act === (ROOMS[id]?.act ?? 1)) || STAGES[0];

/** cuánto pesa cada sala dentro de su tierra */
export function weightOf(d) {
  // la primera pelea del juego deja un nivel entero: enseña qué es subir
  if ((d.act ?? 1) === 1 && d.at[1] === 1) {
    return 1.9;
  }

  if (d.titan || (d.gigante && !d.remate)) {
    return 1.7;
  }

  if (d.boss) {
    return d.dios ? 1.2 : 1.8;
  }

  return d.waves ? 1 : d.prueba && !d.calma ? 0.8 : 0;
}

/** { sala: [nivel al entrar, nivel al salir] }, con decimales: 3.4 es el nivel 3 y cuatro décimas */
export const SPANS = {};

for (const s of STAGES) {
  const rooms = Object.entries(ROOMS).filter(([, d]) => (d.act ?? 1) === s.act);
  const steps = [];

  // dos salas a la misma altura del mapa son un desvío: valen lo mismo y solo se cruza una
  for (const [id, d] of rooms) {
    const step = (steps[d.at[1]] ??= { ids: [], w: 0 });
    step.ids.push(id);
    step.w = Math.max(step.w, weightOf(d));
  }

  const total = steps.reduce((n, q) => n + (q?.w || 0), 0);
  let at = s.from;

  for (const q of steps) {
    if (!q) {
      continue;
    }

    const to = at + ((s.to - s.from) * q.w) / total;

    for (const id of q.ids) {
      SPANS[id] = [at, to];
    }

    at = to;
  }

  // la última sala cierra el nivel justo, sin restos de la división
  for (const id of steps[steps.length - 1].ids) {
    SPANS[id][1] = s.to;
  }
}

/** peleando se gana hasta aquí; el resto llega al dejar la sala en paz */
const FIGHT = 0.75;

const TIER_VALUE = [0, 14, 24, 60, 110, 420];

export const foeValue = (tier, add) => (TIER_VALUE[tier] || 14) * (add ? 0.3 : 1);

/** lo que suman todos los enemigos de una sala */
export function roomValue(d, tierOf) {
  // contra las Anomalías cuentan las fases, no quienes acuden
  if (d.titan || d.gigante) {
    return Infinity;
  }

  if (d.boss) {
    return foeValue(5) * (d.dios ? 1 : 4);
  }

  let n = 0;

  for (const wave of d.waves || []) {
    for (const [type, count] of wave) {
      n += foeValue(tierOf(type)) * count;
    }
  }

  return n || 260;
}

/** nuevo avance tras una baja: nunca pasa de lo que da la sala, se repita las veces que se repita */
export function advanceByKill(progress, id, foe, tierOf) {
  const [from, to] = SPANS[id] || [progress, progress];
  const cap = from + (to - from) * FIGHT;

  if (progress >= cap) {
    return progress;
  }

  const share = foeValue(foe.tier || 1, foe.add) / roomValue(ROOMS[id], tierOf);
  return Math.min(cap, Math.max(progress, from) + (to - from) * FIGHT * share);
}

/** nuevo avance al dejar la sala en paz, o al pasar una fase (`part` de 0 a 1) */
export const advanceByClear = (progress, id, part = 1) => {
  const [from, to] = SPANS[id] || [progress, progress];
  return Math.max(progress, from + (to - from) * part);
};
