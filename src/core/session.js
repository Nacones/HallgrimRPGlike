// Empezar, reiniciar y volver al menú.
import { HERO_IDS } from './config.js';
import { cameraTarget, cooldowns, faceId, game, player } from './state.js';
import { audio, canvas } from './engine.js';
import { startAction } from '../combat/actions.js';
import { ELS } from '../combat/elements.js';
import { CARCAJ } from '../combat/resources.js';
import { resetResource } from '../combat/vigil.js';
import { cameraDirector } from './camera.js';
import { clearAll, spawnGroup } from '../enemies/spawner.js';
import { setHero } from '../player/hero-switch.js';
import { ui } from '../ui/interface.js';
import { showMenuScene } from '../ui/menu-scene.js';

export function returnToMenu() {
  // de una partida de desarrollo se vuelve a su pantalla
  const back = game.run.dev ? 'desarrollo' : 'principal';

  if (game.run.active) {
    game.run.leave();
  }

  ui.resetCheats();

  game.started = false;
  clearAll();
  player.cine = null;
  player.hp = player.maxHp;
  player.alive = true;
  player.act = null;
  player.vel.set(0, 0, 0);
  player.push.set(0, 0, 0);
  game.hero.reset?.();
  game.hero.stop(0);
  game.hero.setAlpha?.(1);
  game.slowMotionT = game.hitStopT = game.hurtFlash = 0;
  game.deathDelay = 0;
  audio.setBoss?.(false);
  game.panels.hud(null);
  ui.menu.playing = false;
  ui.menu.show(back);
  showMenuScene(true);
}

export function startGame(id, mode) {
  if (game.started) {
    return;
  }

  game.started = true;
  showMenuScene(false);
  audio.unlock();
  audio.ambient(true);
  ui.hideStart();
  canvas.focus();

  if (id && id !== faceId()) {
    setHero(id);
  }

  player.act = null;

  if (!mode?.kind && mode && mode !== 'pruebas') {
    ui.resetCheats();
  }

  if (mode === 'pruebas' || !mode) {
    game.stage.toArena();
    player.pos.set(0, 0, 0);
    cameraTarget.copy(player.pos);
    game.hero.env.bounds = 19.3;
    cameraDirector.def();
    cameraDirector.snap();
  }

  if (mode?.kind) {
    game.run.develop(game.heroId, mode);
    return;
  }

  if (mode === 'continuar') {
    const s = game.run.saved();
    game.run.begin(game.heroId, s?.cls === game.heroId ? s : undefined);
    return;
  }

  if (mode === 'mazmorra') {
    game.run.begin(game.heroId);
    return;
  }

  if (mode === 'anomalia') {
    game.run.trial(game.heroId);
    return;
  }

  startAction('intro', { lock: true });
  setTimeout(() => {
    if (!game.run?.active) {
      spawnGroup('melee', 3);
    }
  }, 1600);
}

export function restartGame() {
  if (game.run?.active) {
    return game.run.respawn();
  }

  clearAll();
  player.hp = player.maxHp;
  player.sta = player.staMax;
  resetResource();
  player.carcaj = CARCAJ;
  player.alive = true;
  player.act = null;
  player.pos.set(0, 0, 0);
  player.vel.set(0, 0, 0);
  player.push.set(0, 0, 0);
  player.counter =
    player.iframes =
    player.stealth =
    player.crit =
    player.barrier =
    player.leapT =
    player.fury =
    player.bash =
    player.bashCd =
      0;

  for (const id of HERO_IDS) {
    for (const e of ELS) {
      cooldowns[id][e] = 0;
    }
  }

  game.dashCooldown = 0;
  game.hero.reset?.();
  game.hero.stop(0);
  game.hero.setAlpha?.(1);
  game.slowMotionT = game.hitStopT = game.hurtFlash = 0;
  game.deathDelay = 0;
  game.buffered = null;
  ui.hideDeath();
  canvas.focus();

  if (game.started) {
    setTimeout(() => {
      if (!game.run?.active) {
        spawnGroup('melee', 3);
      }
    }, 500);
  }
}
