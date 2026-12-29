// El oro de la partida. Cada tramo entre dos tiendas trae una bolsa fija: alcanza para dos o tres cosas buenas, nunca para todo.
import { ROOMS } from '../world/dungeon-rooms.js';
import { weightOf } from './progress.js';

/** lo que se lleva al empezar: una habilidad o dos piezas de traje */
export const START_GOLD = 130;
/** bolsa de cada tramo, de tienda a tienda. Tras la última no queda dónde gastar. Lo que falta lo ponen las puertas (paths.js) */
export const PURSES = [310, 610, 430, 540, 500, 0, 300, 300, 0];
/** parte de la bolsa de una sala que sueltan sus enemigos; el resto llega al dejarla en paz */
const FIGHT = 0.7;

/** pieza n de un traje (contando las que ya se tienen de ese mismo traje) */
export const piecePrice = (owned) => 55 + owned * 11;
/** golpe de yunque: subir una pieza ya comprada */
export const forgePrice = (done) => 40 + done * 20;
/** cambiarle el elemento, solo en Egipto */
export const DYE_PRICE = 35;
export const relicPrice = (stage) => 130 + stage * 22;
/** cambiar las reliquias del mostrador: cada vez en la misma tienda sale más caro */
export const renewPrice = (times) => 20 + times * 20;
/** lo que paga el tendero por algo usado: la mitad de su precio más bajo, para que comprar y vender nunca dé ganancia */
export const pieceWorth = (owned) => Math.floor(piecePrice(Math.max(0, owned - 1)) / 2);
export const RELIC_WORTH = Math.floor(relicPrice(0) / 2);

/** { sala: oro que da }, { sala: tramo } */
export const PURSE = {};
export const LEG = {};

{
  const steps = [];

  for (const [id, d] of Object.entries(ROOMS)) {
    const at = ((d.act ?? 1) - 1) * 100 + d.at[1];
    const q = (steps[at] ??= { ids: [], w: 0, shop: false, land: d.act });
    q.ids.push(id);
    q.w = Math.max(q.w, weightOf(d));
    q.shop ||= !!d.shop;
  }

  const legs = [];
  let at3 = 0;

  for (const q of steps) {
    if (!q) {
      continue;
    }

    // Annwn abre cuenta aunque su tienda quede más adentro
    if (q.shop || !legs.length || (q.land === 3 && at3++ === 0)) {
      legs.push([]);
    }

    legs[legs.length - 1].push(q);
  }

  legs.forEach((leg, n) => {
    const total = leg.reduce((a, q) => a + q.w, 0) || 1;

    for (const q of leg) {
      for (const id of q.ids) {
        LEG[id] = n;
        PURSE[id] = Math.round((PURSES[n] * q.w) / total);
      }
    }
  });
}

/** oro de una baja: su parte de lo que queda por soltar en la sala. Repetirla no da más */
export function goldByKill(id, paid, share) {
  const cap = (PURSE[id] || 0) * FIGHT;
  return Math.max(0, Math.min(Math.round(cap - paid), Math.round(cap * share)));
}

/** oro que falta al dejar la sala en paz, o al pasar una fase (`part` de 0 a 1) */
export const goldByClear = (id, paid, part = 1) =>
  Math.max(0, Math.round((PURSE[id] || 0) * part) - paid);
