// Pasivas de cada campeón: furia, veneno, escudo de fe, runas.
import { cooldowns, game, player } from '../core/state.js';
import { tmp, tmp2 } from '../core/scratch.js';
import { fx } from '../core/engine.js';
import { ELS } from './elements.js';
import { sfx, toScreen } from '../core/feedback.js';
import { ui } from '../ui/interface.js';
import { oficio } from './craft.js';
import { soulRune } from './ultimate-rules.js';

export const CRIT_PER_FURY = 0.04;

export const MAX_FURY = 12;

/** cargas de veneno que aguanta un enemigo */
export const maxPoison = () => (oficio('m') && game.heroId === 'picaro' ? 10 : 8);

/** pasivas: guerrero = furia (crítico), pícaro = veneno, sacerdote = escudo, brujo = robo de vida */
export function applyPassive(e, dmg, o, dir) {
  if (game.heroId === 'guerrero' && !o.noReact) {
    const b = player.fury;
    player.fury = Math.min(MAX_FURY, player.fury + 1);
    player.furyT = oficio('m') ? 7 : 4;

    if (b < MAX_FURY && player.fury === MAX_FURY) {
      sfx('fury_max');
    }

    fx.fury?.(game.hero.root, player.fury / MAX_FURY);
  } else if (game.heroId === 'picaro' && !o.noReact) {
    e._pn = Math.min(maxPoison(), (e._pt > game.time ? e._pn || 0 : 0) + 1);
    e._pt = game.time + 4;
    fx.burst('poison', tmp2, dir, 0.6);
    sfx('poison', e.pos, { vol: 0.35 });
  } else if (game.heroId === 'sacerdote' && o.basic) {
    // sobre su santuario la fe vale el doble
    const k = (player.holyT > game.time ? 2 : 1) * faithShare();
    player.barrier = Math.max(
      player.barrier,
      Math.min(MAX_BARRIER, player.barrier + Math.max(3, dmg * k)),
    );
    sfx('barrier_gain', player.pos, { vol: 0.5 });
  } else if (game.heroId === 'brujo' && o.basic) {
    const h = Math.min(player.maxHp - player.hp, dmg * thirst());

    if (h >= 1) {
      player.hp += h;
      fx.drain?.(tmp2.clone(), player.pos.clone().setY(1.2));
      sfx('drain', player.pos, { vol: 0.5 });
      const q = toScreen(tmp.copy(player.pos).setY(2.3));
      ui.damage(q.x, q.y, '+' + Math.round(h), 'cura');
    }
  }
}

export const MAX_BARRIER = 90;

/** parte del daño que Osvald guarda como escudo */
export const faithShare = () => 0.25 + 0.03 * oficio('c');

/** parte del daño que Morvane bebe */
export const thirst = () => 0.15 + 0.02 * oficio('c');

/** el mago enciende una runa por golpe de bastón acertado */
export function addRune(n = 1) {
  if (game.heroId !== 'mago') {
    return;
  }

  const b = player.runes;
  player.runes = Math.min(3, player.runes + n);

  if (player.runes > b) {
    soulRune(player.runes - b);
    sfx('rune', player.pos, { pitch: 0.9 + player.runes * 0.2 });
    fx.ring(tmp.copy(player.pos).setY(0.05), {
      color: 0x7fd4ff,
      r0: 0.3,
      r1: 1 + player.runes * 0.35,
      dur: 0.3,
      y: 0.05,
    });

    if (player.runes === 3) {
      game.hero.setSwordGlow(1);
      ui.toast('Tres runas: tu próxima habilidad sale potenciada');
    }
  }
}

/** pegar recorta las recargas: los básicos son el motor del combate */
export function reduceCooldowns(s, skip, only) {
  for (const e of ELS) {
    if (e !== skip && (!only || e === only) && cooldowns[game.heroId][e] > 0) {
      cooldowns[game.heroId][e] = Math.max(0.01, cooldowns[game.heroId][e] - s);
    }
  }
}
