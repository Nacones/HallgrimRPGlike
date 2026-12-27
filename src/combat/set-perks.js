// Lo que despierta un traje completo. Cada traje sirve a un elemento y las seis piezas juntas cambian lo que ese elemento hace.
import { game, player } from '../core/state.js';
import { fx } from '../core/engine.js';
import { sfx } from '../core/feedback.js';
import { abilityKit } from './ability-kit.js';
import { heal, runAfter } from './areas.js';
import { grantPulse } from './pulse.js';
import { enemiesNear } from './targeting.js';

const wears = (el) => player.gear.perk === el;
let rooted = 0;
let chainAt = 0;

/** al usar una habilidad de ese elemento */
export function perkOnCast(el) {
  if (!wears(el)) {
    return;
  }

  if (el === 'hielo') {
    abilityKit.barrier(player.maxHp * 0.08);
  } else if (el === 'tierra') {
    rooted = game.time + 4;
    fx.ring?.(player.pos.clone().setY(0.05), { color: 0x9aa35a, r0: 0.4, r1: 1.8, dur: 0.4 });
  } else if (el === 'luz') {
    grantPulse(10);
  }
}

/** al herir o matar con ese elemento */
export function perkOnHit(e, dmg, el, dot, hurt) {
  if (!wears(el)) {
    return;
  }

  if (el === 'rayo' && !dot && game.time >= chainAt) {
    const next = enemiesNear(e.pos, 5).find((q) => q !== e && !q.dead);

    if (next) {
      chainAt = game.time + 0.25;
      abilityKit.bolt(abilityKit.mid(e), abilityKit.mid(next), 'rayo');
      hurt(next, dmg * 0.35, { el: 'rayo', shared: true, noReact: true, knock: 0.5, stagger: 0.1 });
    }
  } else if (e.dead && !e._perk) {
    e._perk = true;

    if (el === 'fuego') {
      const p = e.pos.clone().setY(0.05);
      runAfter(0.12, () => abilityKit.boom(p, 2.6, { dmg: 40, el: 'fuego', small: true }));
    } else if (el === 'sombra') {
      heal(player.maxHp * 0.05);
      sfx('drain', player.pos, { vol: 0.4 });
    }
  }
}

/** parte del daño que llega: el traje de tierra planta los pies */
export const perkGuard = () => (wears('tierra') && rooted > game.time ? 0.8 : 1);
