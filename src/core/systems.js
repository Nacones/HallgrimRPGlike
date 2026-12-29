// Montaje de los sistemas: salas, jefe gigante, narrador, paneles y partida.
import { vec3 } from './math.js';
import { CFG, HERO_LABELS, options, slotsOf } from './config.js';
import {
  cameraTarget,
  cooldowns,
  enemies,
  game,
  keys,
  mouse,
  player,
  projectiles,
  talents,
} from './state.js';
import { prepareBoss } from './warm-up.js';
import { loadFoes } from '../enemies/visitors.js';
import { audio, camera, canvas, fighters, fx, post, renderer, room, scene } from './engine.js';
import { abilityKit } from '../combat/ability-kit.js';
import { endTrails } from '../combat/actions.js';
import { createZone, damageArea, heal, runAfter } from '../combat/areas.js';
import { damageEnemy } from '../combat/damage.js';
import { loseHealth, receiveHit } from '../combat/defense.js';
import { EL, ELS } from '../combat/elements.js';
import { addPulse, damageShell, grantPulse } from '../combat/pulse.js';
import { resetResource } from '../combat/vigil.js';
import { CARCAJ } from '../combat/resources.js';
import { skillName } from '../combat/skill-names.js';
import { BASIC, PARRY, SKILLS } from '../combat/skills.js';
import { enemiesNear } from '../combat/targeting.js';
import { cameraDirector } from './camera.js';
import { hitStop, sfx, shake, toScreen } from './feedback.js';
import { returnToMenu } from './session.js';
import { enemyContext } from '../enemies/enemy-context.js';
import { clearAll, spawnAt, spawnGroup } from '../enemies/spawner.js';
import { createTitan } from '../enemies/titan/titan-fight.js';
import { createRun } from '../run/run.js';
import { createNarrador } from '../story/narrator.js';
import { ULTS } from '../combat/ultimate-rules.js';
import { ui } from '../ui/interface.js';
import { createPanels } from '../ui/panels.js';
import { ROOMS } from '../world/dungeon-rooms.js';
import { createStage } from '../world/stage.js';

/** Dibuja en la barra el elemento, el bloqueo y la variante de cada habilidad. */
export function paintSlots() {
  const names = {};
  for (const e of slotsOf(game.heroId)) {
    ui.slotState?.(e, {
      el: talents[game.heroId][e].el,
      locked: !!game.run?.locked?.(game.heroId, e),
      v: talents[game.heroId][e].v,
    });
    const t = talents[game.heroId][e];
    names[e] = skillName(SKILLS, game.heroId, e, t.v || 0, t.el);
  }

  ui.ultState?.(ULTS[game.heroId], !game.run?.active || !!game.run.definitiva);
  ui.nameSkills?.(game.heroId, names);
}

/** Crea los sistemas que dependen del combate ya montado y los precalienta. */
export function createSystems() {
  game.stage = createStage({ scene, room, renderer, CFG, ctx: enemyContext });
  game.stage.ambience.who = () => {
    // un cuerpo que sale despedido también rompe lo que encuentra
    const all = enemies.filter((e) => e.pos && (!e.dead || e.stateT < 1.2));
    all.push(player);
    return all;
  };
  game.stage.ambience.sfx = sfx;
  game.stage.ambience.breakables.dust = (p, m) =>
    fx.burst('dust', { x: p.x, y: 0.3, z: p.z }, undefined, m === 'barro' ? 0.5 : 0.7);

  // lo que revienta en el suelo también empuja los restos
  for (const [name, r, f] of [
    ['nova', 3.4, 5],
    ['explosion', 3.4, 6],
  ]) {
    const old = fx[name];

    if (old) {
      fx[name] = (p, ...a) => {
        game.stage.blast(p.x, p.z, r, f);
        return old.call(fx, p, ...a);
      };
    }
  }

  const { burst } = fx;

  fx.burst = (n, p, ...a) => {
    if (n === 'stone') {
      game.stage.blast(p.x, p.z, 2, 3);
    }

    return burst.call(fx, n, p, ...a);
  };

  game.titan = createTitan({
    renderer,
    scene,
    room,
    stage: game.stage,
    camera,
    P: player,
    CAM: cameraDirector,
    fx,
    ui,
    sfx,
    shake,
    enemies,
    after: runAfter,
    hitStop,
    audio,
    toScreen,
    heal,
    keys,
    CFG,
    getHero: () => game.hero,
    getCls: () => game.heroId,
    rdt: () => game.frameDt,
    flash: (v) => {
      game.flash = options.destellos ? v * 0.25 : v;
    },
    opts: options,
    damage: (d) => {
      if (!options.godMode) {
        loseHealth(d, true);
        game.hurtFlash = 1;
        shake(0.6);
      }
    },
    cancelAct() {
      endTrails();
      player.act = null;
      player.blocking = false;
      player.parryT = 0;
      player.leapT = 0;
      game.buffered = null;
      player.push.set(0, 0, 0);
      game.hero.setSwordGlow(0);
      game.hero.setShieldGlow?.(0);
      game.hero.reset?.();
      game.hero.stop(0.08);
    },
    play: (n, o) => (game.hero.anim.clips[n] ? game.hero.play(n, o) : game.hero.stop(0.1)),
    checkpoint: (n) => game.run?.titanPhase?.(n),
    onDefeat: (b) => {
      if (game.run?.active) {
        game.run.titanDown(b);
      } else {
        runAfter(3, () => {
          clearAll();
          ui.toast('Anomalía descansa');
        });
      }
    },
  });
  game.narrator = createNarrador({ audio, opts: options, root: ui.root });
  game.panels = createPanels({
    getRun: () => game.run,
    TAL: talents,
    SKILLS,
    PARRY,
    BASIC,
    ELS,
    EL,
    LABEL: HERO_LABELS,
    getCls: () => game.heroId,
    getPlayer: () => player,
    sfx,
    canvas,
    refresh: paintSlots,
    cds: cooldowns,
    onQuit: returnToMenu,
    getNarr: () => game.narrator,
    cheats: {
      has: (k) => ui.has(k),
      flip: (k) => ui.cheat(k),
      clear: () => clearAll(),
      spawn: (t, n) => loadFoes(t).then(() => spawnGroup(t, n)),
    },
  });
  game.run = createRun({
    prepareBoss,
    titan: game.titan,
    camera,
    cancelAct() {
      player.act = null;
      player.blocking = false;
      game.buffered = null;
      player.push.set(0, 0, 0);
      game.hero.stop(0.1);
    },
    flash: (v) => {
      game.flash = options.destellos ? v * 0.25 : v;
    },
    CAM: cameraDirector,
    narr: game.narrator,
    P: player,
    G: abilityKit,
    ctx: enemyContext,
    CFG,
    stage: game.stage,
    room,
    fx,
    ui,
    panels: game.panels,
    audio,
    sfx,
    enemies,
    shots: projectiles,
    spawnAt,
    clearAll,
    hurt: damageEnemy,
    near: enemiesNear,
    area: damageArea,
    zone: createZone,
    shake,
    TAL: talents,
    SKILLS,
    BASIC,
    cds: cooldowns,
    fighters,
    rompe: damageShell,
    pulso: addPulse,
    regalaPulso: grantPulse,
    EL,
    limpiaDones() {
      for (const e of ELS) {
        cooldowns[game.heroId][e] = 0;
      }
    },
    scene,
    camP: cameraTarget,
    after: runAfter,
    heal,
    V: vec3,
    toScreen,
    opts: options,
    getHero: () => game.hero,
    getCls: () => game.heroId,
    keys,
    mouse,
    paintSlots,
    incoming: receiveHit,
    resetHero() {
      player.cine = null;
      player.act = null;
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
        player.runes =
        player.alma =
        player.instantes =
        player.deuda =
          0;
      player.alive = true;
      game.hero.reset?.();
      game.hero.stop(0);
      game.hero.setAlpha?.(1);
      game.slowMotionT = game.hitStopT = game.hurtFlash = 0;
      game.deathDelay = 0;
      game.buffered = null;
      game.dashCooldown = 0;
      player.sta = player.staMax;
      player.staT = player.jadeo = 0;
      player.holyT = 0;
      resetResource();
      player.carcaj = CARCAJ;
      player.ultEl = null;
      player.serie.length = 0;

      for (const e of ELS) {
        cooldowns[game.heroId][e] = 0;
      }

      ui.hideDeath();

      for (const k in keys) {
        keys[k] = false;
      }

      mouse.l = mouse.r = false;
    },
  });

  paintSlots();
  game.run.warm(() => post.render(0.016));
  game.titan.warm(() => {
    renderer.compile(scene, camera);
    post.render(0.016);
  });
}

/** Datos de la partida que enseñan los menús de pausa y de muerte. */
export function connectMenuInfo() {
  ui.busy = () => !!game.panels.open;
  ui.inRun = () => !!game.run.active && game.run.dev?.kind !== 'campo';

  ui.info = () => {
    const m = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
    const b = game.titan.boss;
    const R = game.run;
    return {
      run: R.active,
      dev: R.dev,
      act: ROOMS[R.id]?.act ?? 1,
      death: b
        ? `Anomalía te ha vencido. Le quedaba el ${Math.max(1, Math.round((b.hp / b.maxHp) * 100))} % de vida.`
        : R.active
          ? `Has muerto en: ${ROOMS[R.id]?.name}.`
          : '',
      rows: R.active
        ? [
            ['Campeón', `${HERO_LABELS[game.heroId][1]}, nivel ${R.lvl}`],
            ['Sala', ROOMS[R.id]?.name],
            ['Oro', R.gold],
            ['Horas gastadas', m(R.time)],
            ['Bajas', R.kills],
            ['Muertes', R.deaths],
          ]
        : [
            ['Campeón', HERO_LABELS[game.heroId][1]],
            ['Enemigos', enemies.filter((e) => !e.dead && !e.limb).length],
          ],
    };
  };
}
