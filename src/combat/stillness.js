// El instante detenido: el mundo se queda quieto dos latidos y el campeón no. Lo que golpea en ese hueco cae todo junto al volver el tiempo.
import { options } from '../core/config.js';
import { game, player, timers } from '../core/state.js';
import { fx } from '../core/engine.js';
import { hitStop, sfx, shake } from '../core/feedback.js';
import { ui } from '../ui/interface.js';
import { INSTANT } from './resources.js';

const due = [];

export const still = () => game.quieto > 0;

/** un desvío o una esquiva perfecta guarda uno */
export function keepInstant() {
  if (player.instantes >= INSTANT.max || still()) {
    return;
  }

  player.instantes++;
  sfx('rune', player.pos, { pitch: 0.8 + player.instantes * 0.2, vol: 0.5 });

  if (!game.instanteVisto) {
    game.instanteVisto = true;
    ui.toast('Guardaste un instante. Con B detienes el mundo dos latidos');
  }
}

/** apunta un golpe dado con el mundo quieto. Devuelve true si se quedó esperando */
export function holdBlow(e, dmg, o) {
  if (!still() || o.cae) {
    return false;
  }

  due.push([e, dmg, { ...o, dir: o.dir?.clone(), cae: true }]);
  const p = e.pos.clone().setY((e.height || 1.8) * 0.6);
  fx.ring(p.clone().setY(0.05), { color: 0xcfe6ff, r0: 0.9, r1: 0.5, dur: 0.25 });
  sfx('step', p, { pitch: 0.5, vol: 0.5 });
  return true;
}

/** vuelve el tiempo: cada golpe pendiente cae, uno pegado al otro */
function release() {
  game.quieto = 0;
  const L = due.splice(0);
  sfx('execution', player.pos, { vol: L.length ? 0.9 : 0.3 });

  if (!L.length) {
    return;
  }

  hitStop(0.06);
  shake(Math.min(0.9, 0.3 + L.length * 0.07));
  // aunque sean muchos, todo cae en medio latido
  const gap = Math.min(0.035, 0.5 / L.length);
  L.forEach(([e, dmg, o], i) => timers.push({ t: i * gap, f: () => game.settle(e, dmg, o) }));
}

export function updateStillness(rdt) {
  player.instCd = Math.max(0, (player.instCd || 0) - rdt);

  if (still() && ((game.quieto -= rdt) <= 0 || !player.alive)) {
    release();
  }
}

/** al cambiar de sala no queda nada pendiente */
export function dropStillness() {
  game.quieto = 0;
  due.length = 0;
}

/** gasta un instante */
export function stopWorld() {
  if (still()) {
    return;
  }

  if (game.titan?.boss) {
    return ui.toast('Algo tan grande no se detiene');
  }

  if (!options.noCooldown && (player.instantes < 1 || player.instCd > 0)) {
    return ui.toast(
      player.instantes < 1
        ? 'No guardas ningún instante: desvía o esquiva justo a tiempo'
        : `El tiempo aún se recoloca: ${Math.ceil(player.instCd)} latidos`,
    );
  }

  player.instantes = Math.max(0, player.instantes - 1);
  player.instCd = INSTANT.rest;
  game.quieto = INSTANT.last;
  player.iframes = Math.max(player.iframes, INSTANT.last + 0.15);
  fx.ring(player.pos.clone().setY(0.05), { color: 0xcfe6ff, r0: 0.4, r1: 9, dur: 0.6 });
  sfx('teleport', player.pos, { pitch: 0.45 });
}
