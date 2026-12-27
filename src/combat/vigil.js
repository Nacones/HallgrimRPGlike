// La Vigilia de Osvald: doce velas que solo se encienden golpeando o esquivando en el último instante.
// Dos de sus dones las consumen y su definitiva se abre con seis (al 30 %) o con las doce.
import { clamp } from '../core/math.js';
import { options } from '../core/config.js';
import { game, player } from '../core/state.js';
import { VIGIL, vigilWords } from './resources.js';

export { VIGIL };

export const keepsVigil = (id = game.heroId) => id === 'sacerdote';

/** cuánto suman el equipo, los talentos y las nueve piedras a lo que enciende cada golpe */
const flame = () =>
  1 +
  (player.gear.pulse || 0) / 100 +
  (game.run?.active && game.run.nueve ? 0.25 : 0) +
  0.06 * (game.run?.rango?.('sacerdote', 'sombra', 'r') || 0);

/** `from`: golpe | esquiva | don. La interfaz lo usa para dibujar de dónde sale la llama */
export function kindle(n, from = 'golpe') {
  if (!keepsVigil()) {
    return;
  }

  const was = player.pulso;
  player.pulso = clamp(was + n * flame(), 0, VIGIL.max);

  if (player.pulso > was) {
    player.kindled = { n: player.pulso - was, from, id: (player.kindled?.id || 0) + 1 };
  }
}

/** con qué fuerza se abriría ahora la puerta: 0 si aún no llega */
export const doorPower = () =>
  options.noCooldown || player.pulso >= VIGIL.max - 0.01
    ? 1
    : player.pulso >= VIGIL.half
      ? VIGIL.weak
      : 0;

/** lo que cuesta abrirla con lo que hay */
export const doorCost = () => (player.pulso >= VIGIL.max - 0.01 ? VIGIL.max : VIGIL.half);

/** deja el recurso como al empezar: el pulso de los demás viene lleno; las velas, apagadas */
export function resetResource() {
  if (keepsVigil()) {
    player.pulsoMax = VIGIL.max;
    // en la sala de pruebas empieza encendida, para poder probarlo todo
    player.pulso = game.run?.active ? 0 : VIGIL.max;
  } else {
    player.pulso = player.pulsoMax;
  }
}

/** textos comunes que hablan de pulso, dichos para él */
export const inHisWords = (text, id = game.heroId) => (keepsVigil(id) ? vigilWords(text) : text);
