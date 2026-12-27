// El carcaj de Ylva: cinco flechas. Se gastan disparando y solo se recuperan hiriendo de cerca con los básicos.
import { game, player } from '../core/state.js';
import { options } from '../core/config.js';
import { fx } from '../core/engine.js';
import { sfx } from '../core/feedback.js';
import { ui } from '../ui/interface.js';
import { CARCAJ } from './resources.js';
import { oficio } from './craft.js';

/** flechas que caben: el oficio de Ylva hace sitio a una más */
export const quiverSize = () => CARCAJ + (oficio('m') ? 1 : 0);

/** mete flechas en el carcaj; avisa solo si de verdad entró alguna entera */
export function addArrows(n) {
  if (game.heroId !== 'cazador') {
    return;
  }

  const before = Math.floor(player.carcaj);
  player.carcaj = Math.min(quiverSize(), player.carcaj + n);

  if (Math.floor(player.carcaj) > before) {
    sfx('rune', player.pos, { vol: 0.35, pitch: 1.1 + 0.12 * player.carcaj });

    if (player.carcaj >= quiverSize()) {
      fx.ring(player.pos.clone().setY(0.05), {
        color: 0x5fffd0,
        r0: 0.3,
        r1: 1.2,
        dur: 0.25,
      });
    }
  }
}

export const hasArrow = () => player.carcaj >= 1 || options.noCooldown;

export function spendArrow() {
  player.carcaj = Math.max(0, player.carcaj - 1);
}

export function warnEmpty() {
  if (!(player._av > game.realTime)) {
    player._av = game.realTime + 2.5;
    ui.toast('Carcaj vacío: hiere de cerca con el arco para recuperar flechas');
  }
}

/** la brea clavada late más fuerte con cada flecha, y un tajo la hace estallar en el acto */
export function feedPitch(e, slash) {
  const s = e._sk;

  if (!s) {
    return false;
  }

  s.n += slash ? 2 : 1;

  if (slash) {
    s.t = 0;
    addArrows(2);
  }

  return true;
}
