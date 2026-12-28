// Compañero en la puerta: a quién se puede llamar y cuándo. Sin escena, para poder probarlo.
import { ULTS } from './ultimate-rules.js';

/** lo que hace cada compañero al acudir, con su elemento y cuánto se queda después de lanzarlo */
export const FRIENDS = {
  guerrero: { name: 'Hallgrim', deed: ULTS.guerrero.name, el: 'luz', stay: 1.9 },
  cazador: { name: 'Ylva', deed: ULTS.cazador.name, el: 'luz', stay: 1.8 },
  sacerdote: { name: 'Osvald', deed: 'La Puerta Abierta', el: 'sombra', stay: 2 },
  brujo: { name: 'Morvane', deed: ULTS.brujo.name, el: 'sombra', stay: 1.2 },
  picaro: { name: 'Sigrun', deed: ULTS.picaro.name, el: 'sombra', stay: 0.6 },
  mago: { name: 'Eldrid', deed: ULTS.mago.name, el: 'luz', stay: 1.4 },
};

/** en qué tierra está una sala: cada una da una llamada */
export const landOf = (room) => (room?.act === 2 ? 2 : 1);

/**
 * Quién espera tu llamada en esta tierra, o null. Es el último con quien se habló junto al fuego;
 * quien perdió su recuerdo de ti no acude.
 */
export function waiting({ espera, llamadas = {}, bebi = [] }, land) {
  return espera && !llamadas[land] && !bebi.includes(espera) ? espera : null;
}
