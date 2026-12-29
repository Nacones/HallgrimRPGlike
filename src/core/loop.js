// Bucle principal: simulación por paso, interfaz de cada fotograma y ajuste automático de resolución.
import { updateBeacon } from '../player/beacon.js';
import { updateDressingRoom } from './dressing-room.js';
import { clamp } from './math.js';
import { CFG, options, slotsOf } from './config.js';
import {
  aim,
  cameraTarget,
  cooldowns,
  damageLog,
  enemies,
  game,
  menuState,
  player,
  projectiles,
  talents,
  tasks,
  timers,
  mouse,
} from './state.js';
import { canAct, requestCommand } from '../combat/commands.js';
import { tmp, tmp2 } from './scratch.js';
import { audio, camera, fx, openDoor, post, room, scene } from './engine.js';
import { buffs } from '../combat/ability-kit.js';
import { updateZones } from '../combat/areas.js';
import { damageEnemy } from '../combat/damage.js';
import { EL } from '../combat/elements.js';
import { CRIT_PER_FURY, MAX_BARRIER, MAX_FURY, maxPoison, thirst } from '../combat/passives.js';
import { quiverSize } from '../combat/quiver.js';
import { oficio } from '../combat/craft.js';
import { doorPower, keepsVigil } from '../combat/vigil.js';
import { updateProjectiles } from '../combat/projectiles.js';
import { pulseCost } from '../combat/pulse.js';
import { PULSO, createCostras } from '../combat/resources.js';
import { SKILLS } from '../combat/skills.js';
import { setMark, syncStatusEffects } from '../combat/statuses.js';
import { updateCamera } from './camera.js';
import { drawHitboxes } from './debug-hitboxes.js';
import { toScreen } from './feedback.js';
import { pollGamepad, updateAim } from './input.js';
import { QUALITY_LEVELS, gpuName, setQuality } from './quality.js';
import { enemyContext, hiddenPlayer, idleContext } from '../enemies/enemy-context.js';
import { ENEMY_TYPES } from '../enemies/enemy.js';
import { guide } from '../enemies/shared/guide.js';
import { props as dropProps } from '../enemies/shared/falling-props.js';
import { dropMark, pick, spawnGroup } from '../enemies/spawner.js';
import { updateAfterimages } from '../player/afterimages.js';
import { collide } from '../player/movement.js';
import { updatePlayer } from '../player/player-update.js';
import { still, updateStillness } from '../combat/stillness.js';
import { ULTS, coolSoul } from '../combat/ultimate-rules.js';
import { ui } from '../ui/interface.js';
import { updateMenuCamera } from '../ui/menu-scene.js';
import { updateLight } from '../world/baked-light.js';
import { updateLamps } from '../world/lamps.js';

const shellView = createCostras(scene, EL);

let callT = 0;
const called = new Set();
const enemyBars = Array.from({ length: CFG.maxEnemies }, () => ({
  x: 0,
  y: 0,
  frac: 0,
  visible: false,
  element: null,
  mark: null,
}));

let fpsA = 60;

let uiT = 0;

let slowF = 0;

const bar = { on: false, x: 0, y: 0, hp: 1, posture: 1, low: 0 };

/** barra pequeña sobre la cabeza: aparece en combate o si falta vida o postura */
function heroBar(low) {
  const hp = clamp(player.hp / player.maxHp, 0, 1);
  bar.on =
    player.alive &&
    !menuState.on &&
    !player.cine &&
    (hp < 0.999 || player.posture < 99.5 || !!game.titan?.boss);

  if (bar.on) {
    const s = toScreen(tmp.copy(player.pos).setY(2.32));
    bar.x = s.x;
    bar.y = s.y;
    bar.hp = hp;
    bar.posture = player.posture / 100;
    bar.low = low;
  }

  return bar;
}

export function step(rdt) {
  rdt = Math.min(rdt, 0.05);
  game.frameDt = rdt;
  game.realTime += rdt;

  if (game.hitStopT > 0) {
    game.hitStopT -= rdt;
  }

  if (game.slowMotionT > 0) {
    game.slowMotionT -= rdt;
  }

  const slow =
    game.slowMotionT > 0
      ? 0.22 + 0.78 * (1 - clamp((game.slowMotionT / game.slowMotionMax) * 2.2, 0, 1))
      : 1;
  game.timeScale = game.hitStopT > 0 ? 0.04 : slow;
  const dt = rdt * game.timeScale;
  game.time += dt;
  enemyContext.time = game.time;
  updateAim();
  guide.update(rdt);

  // con el botón apretado, el golpe débil se encadena solo
  if (
    mouse.l &&
    !game.buffered &&
    canAct() &&
    !player.blocking &&
    !player.cine &&
    !player.act?.charge
  ) {
    requestCommand('light');
  }

  updatePlayer(dt, rdt);

  for (let i = timers.length; i--;) {
    const t = timers[i];

    if ((t.t -= dt) <= 0) {
      timers.splice(i, 1);
      t.f();
    }
  }

  for (let i = tasks.length; i--;) {
    const t = tasks[i];

    if (!t.up(dt)) {
      const j = tasks.indexOf(t);

      if (j >= 0) {
        tasks.splice(j, 1);
      }
    }
  }

  updateStillness(rdt);
  // con el mundo quieto solo se mueve el campeón, y los efectos casi flotan
  const world = still() ? 0 : dt;
  updateZones(world);
  dropProps(scene).update(enemyContext.time, world);
  game.run?.update(world, rdt);
  enemyContext.player = player.stealth > 0 ? hiddenPlayer : player;
  const C = options.enemyAI && !game.run?.entrada ? enemyContext : idleContext;
  let alive = 0;

  for (let i = enemies.length; i--;) {
    const e = enemies[i];

    if (!e) {
      continue;
    }

    e.update(
      enemyContext.tempo && !e.titan && !e.limb ? world * enemyContext.tempo(e.pos) : world,
      C,
    );

    if (e.removed) {
      dropMark(e);
      e.dispose();
      enemies.splice(i, 1);
      continue;
    }

    if (e.dead || e.off) {
      continue;
    }

    if (!e.limb) {
      alive++;
    }

    if (!e.fixed) {
      collide(e.pos, e.radius);
    }

    if (e.mark && e._mt < game.time) {
      setMark(e, null);
    }

    syncStatusEffects(e);

    if (e._pt > game.time && (e._pk = (e._pk || 0) - dt) <= 0) {
      e._pk = 0.6;
      const d = e._pn * 2.6 * (game.heroId === 'picaro' ? 1 + 0.08 * oficio('c') : 1);
      damageEnemy(e, d, { el: null, dot: true, noReact: true, poison: true });
    }

    if (e._bt > game.time && (e._bk = (e._bk || 0) - dt) <= 0) {
      e._bk = 0.5;
      damageEnemy(e, e._bd * 0.5, { el: null, dot: true, noReact: true });
    }
  }

  updateProjectiles(dt);
  updateAfterimages(dt);
  fx.update(still() ? dt * 0.25 : dt, rdt);
  openDoor.update(dt);
  enemyContext.gloomStep(rdt);
  room.update(game.time, dt, player.pos);

  if (
    options.autoSpawn &&
    !game.run?.active &&
    game.started &&
    player.alive &&
    (game.autoSpawnT -= dt) < 0
  ) {
    game.autoSpawnT = 1.4;

    if (alive < 9) {
      spawnGroup(
        pick([
          'melee',
          'melee',
          'melee',
          'archer',
          'archer',
          'huskarl',
          'huskarl',
          'berserker',
          'brute',
          'nigromante',
        ]),
        1,
      );
    }
  }

  if (game.deathDelay > 0 && (game.deathDelay -= rdt) <= 0) {
    ui.showDeath();
  }

  game.heat = Math.max(0, game.heat - rdt * 0.12);
  audio.setIntensity?.(
    game.started && player.alive
      ? clamp((alive ? 0.35 : 0) + game.heat * 0.4 + alive * 0.025, 0, 1)
      : 0,
  );
  tmp.copy(player.pos).addScaledVector(aim, 1.3);

  {
    const e = game.run?.ecos;
    const w = game.run?.active && e?.on ? e.w : 0;

    if (w > 0.01) {
      tmp.lerp(e.pos, w * 0.45);
    }
  }

  // en un duelo la cámara mira entre los dos
  if (game.duel && !game.duel.titan && !game.duel.dead && game.duel.state !== 'spawn') {
    const e = game.duel;
    const l = Math.hypot(e.pos.x - tmp.x, e.pos.z - tmp.z);
    tmp.lerp(tmp2.set(e.pos.x, tmp.y, e.pos.z), 0.3 * Math.min(1, 12 / (l + 0.1)));
  }

  if (game.run?.active && !game.titan?.boss) {
    const u = (player.pos.x + player.pos.z) * Math.SQRT1_2;
    const m = (CFG.hx + CFG.hz) * Math.SQRT1_2 - 7.5;

    if (u > m) {
      const q = Math.min(3.4, (u - m) * 0.62);
      tmp.x -= q * Math.SQRT1_2;
      tmp.z -= q * Math.SQRT1_2;
    }
  }

  cameraTarget.lerp(tmp, 1 - Math.exp(-rdt * 6));
  game.trauma = Math.max(0, game.trauma - rdt * 2.4);
  game.shakePhase += rdt * 30;
  const q = game.trauma * game.trauma;

  if (menuState.on) {
    updateMenuCamera(rdt);
  }

  game.titan?.frame(dt, game.time);
  updateLamps();
  updateCamera(rdt);

  if (q > 0) {
    camera.translateX(Math.sin(game.shakePhase * 1.7) * q * 0.3);
    camera.translateY(Math.sin(game.shakePhase * 2.3) * q * 0.26);
    camera.rotateZ(Math.sin(game.shakePhase * 1.1) * q * 0.008);
  }

  camera.updateMatrixWorld();
  updateLight(
    camera,
    game.time,
    player.pos,
    enemies,
    menuState.on ? (menuState.v === 'clase' ? 3.4 : 1.8) : 0.7,
  );
  game.hurtFlash = Math.max(0, game.hurtFlash - rdt * 2.2);
  game.flash = Math.max(0, game.flash - rdt * 3);
  slowF += ((game.slowMotionT > 0 || still() ? 1 : 0) - slowF) * (1 - Math.exp(-rdt * 10));
  // vida baja: apenas un borde cálido que late, más hondo cuanto menos queda
  const low = player.alive ? clamp((0.35 - player.hp / player.maxHp) / 0.3, 0, 1) : 0;
  const beat = Math.max(0, Math.sin(game.time * (4.2 + 2 * low))) ** 6;
  post.set('hurt', Math.max(game.hurtFlash, low * (0.09 + 0.07 * beat)));
  ui.heroBars?.(heroBar(low));
  updateBeacon(rdt);
  post.set('slow', slowF);
  post.set('flash', game.flash);
  audio.setSlow(slowF);

  for (let i = 0; i < enemyBars.length; i++) {
    const b = enemyBars[i];
    const e = enemies[i];
    b.visible = !!e && !e.dead && !e.limb && !e.titan && !e.god && e.state !== 'spawn';

    if (b.visible) {
      const s = toScreen(tmp.set(e.pos.x, (e.height || 1.8) + 0.3, e.pos.z));
      b.x = s.x;
      b.y = s.y;
      b.frac = e.hp / e.maxHp;
      b.element = e.element;
      b.name = e.markName || '';
      b.mark = e.mark;
      b.tier = e.tier || 1;
      b.poise = e.poiseMax ? clamp(e.poise / e.poiseMax, 0, 1) : 0;
      b.poison = e._pt > game.time ? e._pn : 0;
      b.exposed = e.exposed > 0;
      b.shieldEl = e.shieldEl || e.element;
      b.costra = e.costra > 0 ? e.costra / e.costraMax : 0;
      b.visible = s.x > -40 && s.y > -40 && s.x < innerWidth + 40 && s.y < innerHeight + 40;
    }
  }

  ui.enemyBars(enemyBars);

  // la tecla del elemento que rompe el escudo de quien esté cerca se enciende
  if ((callT -= rdt) < 0) {
    callT = 0.15;
    called.clear();

    for (const e of enemies) {
      if (e.costra > 0 && !e.dead && e.pos.distanceTo(player.pos) < 14) {
        called.add(e.shieldEl || e.element);
      }
    }

    ui.calls(called);
  }

  shellView.update(game.run?.entrada ? [] : enemies, game.time);
  ui.setHP(player.hp, player.maxHp);
  ui.setStamina(player.sta, player.staMax);
  ui.setPulso(player.pulso, player.pulsoMax);
  ui.setBarrier?.(player.barrier, MAX_BARRIER);

  for (const e of slotsOf(game.heroId)) {
    const s = SKILLS[game.heroId][e];
    const out = s.needShield && !player.shield;
    ui.setCooldown(
      e,
      out ? 1 : cooldowns[game.heroId][e] / (s.cd * PULSO.recarga),
      cooldowns[game.heroId][e],
    );
    const ce = pulseCost(e, talents[game.heroId][e].el);
    ui.coste(
      e,
      ce,
      player.pulso >= ce || (game.heroId === 'brujo' && player.hp > (ce - player.pulso) * 0.9 + 8),
    );
  }

  if (keepsVigil()) {
    ui.vigil?.update({
      v: player.pulso,
      max: player.pulsoMax,
      hp: player.hp,
      hpMax: player.maxHp,
      sta: player.sta,
      staMax: player.staMax,
      shield: player.barrier,
      shieldMax: MAX_BARRIER,
      holy: player.holyT > game.time,
      kindled: player.kindled,
      power: doorPower(),
      from: () => toScreen(tmp.copy(player.pos).setY(1.4)),
    });
  }

  if (ULTS[game.heroId]) {
    coolSoul(
      dt,
      enemies.some((e) => !e.dead && e.pos.distanceToSquared(player.pos) < 64),
    );
    ui.setCooldown('ult', 1 - player.alma / 100);
  }

  ui.setCooldown('dash', game.dashCooldown / CFG.dash.cd, game.dashCooldown);

  if ((uiT -= rdt) < 0) {
    uiT = 0.25;

    while (damageLog.length && damageLog[0][0] < game.time - 3) {
      damageLog.shift();
    }

    game.dps = damageLog.reduce((a, b) => a + b[1], 0) / 3;
    ui.stats({
      fps: Math.round(fpsA),
      enemies: alive,
      projectiles: projectiles.length,
      dps: Math.round(game.dps),
    });
    const L = [];

    for (const [k, b] of buffs) {
      if (b.end < game.time) {
        buffs.delete(k);
      } else {
        L.push({ id: b.id, label: b.label, secs: b.end - game.time });
      }
    }

    ui.buffs?.(L);
    ui.passive?.(
      game.heroId === 'guerrero'
        ? {
            label: 'Furia',
            frac: player.fury / MAX_FURY,
            text: 'Certero ' + Math.round(player.fury * CRIT_PER_FURY * 100) + ' %',
          }
        : game.heroId === 'cazador'
          ? {
              label: 'Carcaj',
              frac: player.carcaj / quiverSize(),
              text: `${Math.floor(player.carcaj)} de ${quiverSize()}`,
              pips: [Math.floor(player.carcaj), quiverSize()],
            }
          : game.heroId === 'sacerdote'
            ? {
                label: 'Escudo de fe',
                frac: player.barrier / MAX_BARRIER,
                text: Math.round(player.barrier) + '',
              }
            : game.heroId === 'brujo'
              ? { label: 'Sed de vida', frac: 1, text: Math.round(thirst() * 100) + ' %' }
              : game.heroId === 'mago'
                ? {
                    label: 'Runas',
                    frac: player.runes / 3,
                    text: player.runes + ' de 3',
                  }
                : { label: 'Veneno', frac: 1, text: '×' + maxPoison() },
    );
    updateBossBar();
  }

  if (options.hitboxes) {
    drawHitboxes(dt);
  }
}

let bossOn = null;

function updateBossBar() {
  let b = null;
  let bd = 1e9;

  for (const e of enemies) {
    if (!e.dead && e.tier >= 4 && !e.limb) {
      const d = e.tier >= 5 ? -1 : Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);

      if (d < bd) {
        bd = d;
        b = e;
      }
    }
  }

  const J = !!b && b.tier >= 5;

  if (J !== bossOn) {
    bossOn = J;
    audio.setBoss?.(J);
  }

  ui.boss?.(
    b
      ? {
          name: b.D?.corto || b.label || ENEMY_TYPES[b.type].label,
          frac: Math.max(0, b.hp / b.maxHp),
          poise: b.poiseMax ? clamp(b.poise / b.poiseMax, 0, 1) : 0,
          phase: b.tier >= 5 ? b.phase || 1 : 0,
          element: b.element,
          exposed: b.exposed > 0,
          ward: !!b.ward,
          titan: !!b.titan,
          gates: b.D?.gates,
        }
      : null,
  );
}

export function runFrame(now) {
  requestAnimationFrame(runFrame);
  const limit = options.fpsMax === 'libre' ? 0 : +options.fpsMax;

  // el margen evita saltarse un cuadro por una décima de milisegundo
  if (limit && now - game.lastFrameAt < 1000 / limit - 1.5) {
    return;
  }

  const r = Math.min((now - game.lastFrameAt) / 1000, 0.5);
  game.lastFrameAt = now;
  fpsA += (1 / Math.max(r, 0.001) - fpsA) * 0.05;
  const c0 = performance.now();
  pollGamepad(r);

  if (!ui.guideOpen && !game.panels?.open && !ui.paused) {
    step(r);
  } else {
    updateDressingRoom(r);
  }

  post.openSky(!!game.titan?.rift.g.visible);
  post.render(r);
  game.cpuMs += (performance.now() - c0 - game.cpuMs) * 0.05;

  // ajuste en vivo: primero baja la resolución interna, luego el nivel; sube despacio cuando sobra
  const goal = Math.min(60, limit || 60);

  if (game.started && document.hasFocus() && !ui.guideOpen) {
    acc += r;
    frames++;

    // con el cuadro muy lento no espera: baja la resolución enseguida
    if (acc > 0.6 || (acc > 0.25 && frames > 3 && frames / acc < 30)) {
      const f = frames / acc;
      const cpuBound = game.cpuMs > 13;
      acc = frames = 0;

      ui.fps?.(options.verFps ? f : 0);

      if (options.escala !== 'auto') {
        good = bad = 0;
      } else if (f < goal * 0.87 && !cpuBound) {
        good = 0;
        const lo = game.quality === 'baja' ? 0.55 : 0.7;

        if (game.renderScale > lo) {
          game.renderScale = Math.max(
            lo,
            game.renderScale - (f < goal / 2 ? 0.3 : f < goal * 0.67 ? 0.2 : 0.1),
          );
          post.setScale(game.renderScale);
        } else if (options.quality === 'auto' && game.quality !== 'baja' && ++bad >= 2) {
          bad = 0;
          setQuality(QUALITY_LEVELS[QUALITY_LEVELS.indexOf(game.quality) - 1]);
          game.renderScale = 0.85;
          post.setScale(game.renderScale);
        }
      } else if (f > goal * 0.95) {
        bad = 0;

        if (game.renderScale < 1 && ++good >= 8) {
          good = 0;
          game.renderScale = Math.min(1, game.renderScale + 0.05);
          post.setScale(game.renderScale);
        }
      } else {
        good = 0;
      }

      ui.setInfo?.(
        gpuName +
          ' · calidad ' +
          game.quality +
          ' · resolución ' +
          Math.round(game.renderScale * 100) +
          ' % · lógica ' +
          game.cpuMs.toFixed(1) +
          ' ms',
      );
    }
  }
}

let acc = 0;

let frames = 0;

let good = 0;

let bad = 0;
