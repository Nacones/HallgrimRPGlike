// El poder: una sola cifra que resume vida, daño, traje, dones y mejoras. Sirve para comparar compras y para saber si una sala viene grande.
import { vigorOf, SPANS } from './progress.js';
import { START_GOLD, LEG, PURSES } from './economy.js';

/** b: suma del equipo. sk: habilidades aprendidas. dones: entregados. rel: reliquias */
export function powerOf({ lvl, filo = 0, malla = 0, b = {}, sk = 2, dones = 0, rel = 0 }) {
  const v = vigorOf(lvl) - 1;
  const hit =
    (1 + v * 0.04) *
    (1 + filo * 0.08) *
    (1 + (b.pow || 0)) *
    (1 + (b.elem || 0) * 0.5) *
    (1 + (b.crit || 0) * 0.9) *
    (1 + (b.cd || 0) * 0.6) *
    (1 + (sk - 2) * 0.05) *
    (1 + dones * 0.012) *
    (1 + rel * 0.06) *
    (b.perk ? 1.06 : 1) *
    (b.four?.length ? 1.05 : 1);
  const body =
    ((185 + v * 9 + malla * 14 + (b.hp || 0)) / 185 / ((1 - malla * 0.04) * (1 - (b.armor || 0)))) *
    (1 + (b.sta || 0) * 0.002);
  return Math.round(100 * hit * Math.sqrt(body));
}

/** lo que suele rendir el oro bien gastado: poder por moneda */
const PER_COIN = 0.00063;

/** poder con el que una sala se pelea de igual a igual */
export function powerFor(id) {
  // las puertas del camino valen más o menos una décima parte de las bolsas
  const [at] = SPANS[id] || [1];
  const leg = LEG[id] ?? 0;
  const spent = START_GOLD + 1.11 * PURSES.slice(0, leg).reduce((a, n) => a + n, 0);
  const base = powerOf({ lvl: Math.floor(at + 1e-6), dones: Math.round((at - 1) * 1.6) });
  return Math.round((base * (1 + spent * PER_COIN)) / 5) * 5;
}
