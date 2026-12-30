// Cambio de campeón.
import { CFG, DOUBLES, options } from '../core/config.js';
import { faceId, game, player } from '../core/state.js';
import { tmp } from '../core/scratch.js';
import { fighters, fx } from '../core/engine.js';
import { endTrails } from '../combat/actions.js';
import { prepareClones } from '../combat/clones.js';
import { CUERPO } from '../combat/resources.js';
import { BASIC } from '../combat/skills.js';
import { resetResource } from '../combat/vigil.js';
import { sfx } from '../core/feedback.js';
import { paintSlots } from '../core/systems.js';
import { ui } from '../ui/interface.js';
import { dressDouble, undressDouble } from './wardrobe.js';

/** elige campeón, también uno de DOUBLES */
export function setHero(id) {
  const double = DOUBLES[id];
  const old = game.double;
  game.double = double ? id : null;

  if (old && old !== game.double) {
    undressDouble(old);
  }

  placeHero(double?.of ?? id);

  if (double) {
    dressDouble();
  }
}

/** pone en el sitio del jugador al peleador que hay ahora mismo para `id` */
export function placeHero(id) {
  player.runes = 0;
  fx.fury?.(game.hero.root, 0);

  if (player._bf) {
    fx.barrier?.(game.hero.root, false);
    player._bf = false;
  }

  game.hero.reset?.();
  const o = game.hero;
  o.setVisible(false);
  o.stop();
  o.setAlpha?.(1);
  game.hero = fighters[id];
  game.heroId = id;
  game.basic = BASIC[id];
  player.staMax = CUERPO[id].sta;
  player.sta = Math.min(player.sta, player.staMax);

  if (!game.run?.active) {
    player.pulsoMax = 100;
    resetResource();
  }

  setTimeout(() => {
    if (game.run) {
      paintSlots();
    }
  }, 0);
  game.hero.setVisible(true);
  game.hero.root.position.copy(player.pos);
  game.hero.root.rotation.y = player.ry;
  game.hero.loco.vx = game.hero.loco.vz = 0;
  game.hero.stop(0);
  ui.setClass(faceId(id));

  if (id === 'picaro') {
    prepareClones();
  }

  if (id === 'guerrero') {
    game.hero.setShieldVisible(player.shield);
  }
}

export function switchHero(id) {
  if (
    !(fighters[id] || DOUBLES[id]) ||
    id === faceId() ||
    !player.alive ||
    game.swapCooldown > 0 ||
    game.run?.active
  ) {
    return;
  }

  if (!game.started) {
    setHero(id);
    return;
  }

  if (player.act && (player.act.lock || player.act.name === 'dash')) {
    return;
  }

  endTrails();
  player.act = null;
  player.blocking = false;
  player.parryT = 0;
  game.buffered = null;
  game.swapCooldown = options.classSwapFree ? 0.12 : CFG.swapCd * 4;
  player.iframes = Math.max(player.iframes, 0.25);
  setHero(id);
  player.chainT = 0;
  game.hero.play('swap');
  fx.swap?.(tmp.copy(player.pos).setY(0.05), game.hero.def.emissive ?? 0xffffff);
  sfx('swap');
}
