// Aliento, pulso y costras elementales.
import { clamp, vec3 } from '../core/math.js';
import { options } from '../core/config.js';
import { game, player } from '../core/state.js';
import { tmp } from '../core/scratch.js';
import { fx } from '../core/engine.js';
import { PULSO, coste } from './resources.js';
import { SKILLS } from './skills.js';
import { SHIELD_BLAST, shieldElement, shieldOf } from './shield-rules.js';
import { damageEnemy } from './damage.js';
import { enemiesNear } from './targeting.js';
import { doorCost, keepsVigil, kindle } from './vigil.js';
import { bodyCenter, elementColor, sfx, shake, toScreen } from '../core/feedback.js';
import { ui } from '../ui/interface.js';

export const hasRelic = (id) => !!(game.run?.active && game.run.rel?.[id]);

export const addPulse = (n) => {
  // Osvald no tiene pulso: sus velas solo las encienden los golpes y la esquiva perfecta
  if (keepsVigil()) {
    return;
  }

  player.pulso = clamp(player.pulso + n, 0, player.pulsoMax);
};

/** lo que regalan reliquias y pociones: vale para cualquier recurso */
export const grantPulse = (n) => (keepsVigil() ? kindle(n, 'don') : addPulse(n));

export const spendStamina = (n) => {
  if (options.noCooldown) {
    return;
  }

  player.sta -= n;
  player.staT = 0.7;

  if (player.sta <= 0) {
    player.sta = 0;
    player.jadeo = 1.3;
    sfx('hurt', player.pos, { vol: 0.25, pitch: 0.7 });
  }
};

/** la reliquia deja gratis el tercer elemento distinto */
export const braided = (el) => {
  const a = player.serie;
  return hasRelic('trenza') && a.length >= 2 && a[0] !== a[1] && el !== a[0] && el !== a[1];
};

export const pulseCost = (sl, el) => {
  const s = SKILLS[game.heroId][sl];

  if (s.ult) {
    return doorCost();
  }

  let c = keepsVigil() ? s.vigil || 0 : coste(s);

  if (player.ultEl === el && !keepsVigil()) {
    c *= PULSO.repetir;
  }

  if (braided(el)) {
    c = 0;
  }

  if (hasRelic('gota') && player.hp < player.maxHp / 3) {
    c *= 0.5;
  }

  return Math.round(c);
};

/** elemento del escudo que lleva encima: puede no ser el suyo */
export const shieldEl = (e) => e.shieldEl || e.element;

/** le pone un escudo que el campeón pueda romper */
export function giveShell(e, n = shieldOf(e.tier || 1)) {
  e.shieldEl = shieldElement(
    game.heroId,
    game.run?.active ? game.run.owned : SKILLS[game.heroId],
    e.element,
  );
  e.costra = e.costraMax = n;
}

function blast(e, el) {
  const o = { el, shared: true, noCrit: true, knock: 5, stagger: 0.5 };
  damageEnemy(e, Math.min(260, e.maxHp * SHIELD_BLAST.self), { ...o, knock: 0 });

  for (const q of enemiesNear(e.pos, SHIELD_BLAST.r)) {
    if (q !== e) {
      damageEnemy(q, SHIELD_BLAST.near, {
        ...o,
        dir: q.pos.clone().sub(e.pos).setY(0).normalize(),
      });
    }
  }
}

/** desgasta el escudo. `own`: el golpe es de su mismo elemento, y al romperse estalla */
export function damageShell(e, n, own = false) {
  if (!(e.costra > 0) || e.dead) {
    return;
  }

  e.costra -= n;

  if (e.costra > 0) {
    return;
  }

  e.costra = 0;
  e.exposed = Math.max(e.exposed || 0, 3.2);

  if ((e.tier || 1) < 5) {
    e.stun?.(1.5);
  }

  const el = shieldEl(e);

  if (own) {
    const at = e.pos.clone().setY(0.05);
    fx.nova(at, { element: el, r: SHIELD_BLAST.r, dur: 0.38 });
    sfx('explosion', e.pos, { vol: 0.55, pitch: 1.15 });
    // breve: quita algo a quien lo llevaba y aparta a los que estén pegados
    blast(e, el);
  }

  fx.burst('ice', bodyCenter(e, vec3()), null, 1.8);
  fx.ring(tmp.copy(e.pos).setY(0.05), {
    color: elementColor(shieldEl(e)),
    r0: 0.4,
    r1: 2.8,
    dur: 0.4,
    y: 0.05,
  });
  sfx('guard_break', e.pos, { vol: 0.8 });
  shake(0.3);
  addPulse(8);
  const s = toScreen(tmp.set(e.pos.x, (e.height || 1.8) + 0.6, e.pos.z));
  ui.damage(s.x, s.y, 'ESCUDO ROTO', 'parry');
}
