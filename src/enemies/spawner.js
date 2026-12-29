// Aparición y retirada de enemigos.
import { TAU, clamp, randomBetween } from '../core/math.js';
import { CFG } from '../core/config.js';
import {
  cameraTarget,
  enemies,
  game,
  player,
  projectiles,
  tasks,
  timers,
  zones,
} from '../core/state.js';
import { fighters, fx, room, scene } from '../core/engine.js';
import { buffs, walls } from '../combat/ability-kit.js';
import { runAfter } from '../combat/areas.js';
import { EL, ELS } from '../combat/elements.js';
import { sfx } from '../core/feedback.js';
import { enemyContext } from './enemy-context.js';
import { ENEMY_TYPES, createEnemy } from './enemy.js';
import { createLegend } from './nameless.js';
import { props as dropProps } from './shared/falling-props.js';
import { ui } from '../ui/interface.js';
import { ROOMS } from '../world/dungeon-rooms.js';

// vida de los enemigos fuertes, ajustada al daño de las clases
for (const [k, v] of Object.entries({
  huskarl: 265,
  berserker: 640,
  brute: 1200,
  nigromante: 920,
  jarl: 4200,
  coloso: 5200,
  reina: 4800,
  heraldo: 4600,
})) {
  if (ENEMY_TYPES[k]) {
    ENEMY_TYPES[k].hp = v;
  }
}

const elementOrRandom = (e) => (EL[e] ? e : ELS[(Math.random() * 6) | 0]);

/** jefes con clase propia */
const MAKERS = { legendario: createLegend };

export const registerBoss = (type, make) => {
  MAKERS[type] = make;
};

const isKnownType = (t) => !!MAKERS[t] || t === 'anomalia' || !!ENEMY_TYPES[t];

export const pick = (a) => {
  a = a.filter(isKnownType);
  return a[(Math.random() * a.length) | 0] || 'melee';
};

const HORDE = [
  'melee',
  'melee',
  'archer',
  'huskarl',
  'melee',
  'archer',
  'berserker',
  'melee',
  'huskarl',
  'brute',
  'melee',
  'nigromante',
];

export function spawnAt(type, x, z, el, extra) {
  if (!isKnownType(type)) {
    type = 'melee';
  }

  if (enemies.length >= CFG.maxEnemies) {
    return ui.toast('No caben más de ' + CFG.maxEnemies + ' enemigos');
  }

  const e = (MAKERS[type] ?? createEnemy)(scene, type, {
    x,
    z,
    element: elementOrRandom(el),
    ...extra,
  });

  if (!e.element) {
    e.element = elementOrRandom(el);
  }

  enemies.push(e);
  game.run?.onSpawn?.(e);

  if (e.tier >= 5) {
    sfx('boss_intro', e.pos);
  }

  return e;
}

export function spawnGroup(type, n = 1, el) {
  if (type === 'anomalia') {
    clearAll();
    game.stage.show(ROOMS.herida);
    player.pos.set(5.6, 0, 5.6);
    cameraTarget.copy(player.pos);
    game.hero.env.bounds = 13;
    game.titan.spawn(enemyContext, { short: true });
    return;
  }

  if (game.titan?.boss) {
    clearAll();
  }

  if (type === 'oleada') {
    spawnGroup('melee', 5, el);
    spawnGroup('archer', 2, el);
    spawnGroup('huskarl', 2, el);
    runAfter(5, () => {
      spawnGroup('berserker', 1, el);
      spawnGroup('melee', 3, el);
    });
    runAfter(14, () => spawnGroup('jarl', 1, el));
    ui.toast('Una horda, y su jefe');
    return;
  }

  for (let i = 0; i < n; i++) {
    const ty = type === 'mixed' || type === 'horde' ? HORDE[i % HORDE.length] : type;
    let x;
    let z;
    let k = 0;

    do {
      const a = randomBetween(0, TAU);
      const r = randomBetween(4.5, 11 + n * 0.15);
      x = clamp(player.pos.x + Math.sin(a) * r, 1 - CFG.hx, CFG.hx - 1);
      z = clamp(player.pos.z + Math.cos(a) * r, 1 - CFG.hz, CFG.hz - 1);
    } while (
      ++k < 40 &&
      (Math.hypot(x - player.pos.x, z - player.pos.z) < 3.5 ||
        room.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.9) ||
        enemies.some((e) => Math.hypot(e.pos.x - x, e.pos.z - z) < 1.1))
    );

    spawnAt(ty, x, z, el);
  }
}

export function dropMark(e) {
  if (e._fs) {
    for (const k in e._fs) {
      if (e._fs[k]) {
        fx.status(e.root, 0, k, false);
        e._fs[k] = false;
      }
    }
  }

  if (e._mk) {
    fx.mark?.(e.root, 0, null);
    e._mk = null;
  }
}

export function clearAll() {
  const free = !game.run?.active || game.run.dev?.kind === 'campo';

  if (game.started && free && game.titan?.boss) {
    game.stage.toArena();
    player.pos.set(0, 0, 0);
    game.hero.env.bounds = 19.3;
  }

  dropProps(scene).clear();

  for (const e of enemies) {
    dropMark(e);
    e.dispose();
  }

  enemies.length = 0;
  game.duel?.dispose();

  for (const s of projectiles) {
    s.vis.end();
  }

  projectiles.length = 0;

  for (const z of zones) {
    z.h?.end?.();
  }

  zones.length = 0;

  for (const t of tasks.slice()) {
    t.end?.();
  }

  tasks.length = 0;
  timers.length = 0;

  for (let i = room.colliders.length; i--;) {
    if (room.colliders[i].wall) {
      room.colliders.splice(i, 1);
    }
  }

  walls.length = 0;
  buffs.clear();
  player.dmgB = 1;
  player.dmgT = 0;
  fx.clear();
  player.shield = true;
  fighters.guerrero.setShieldVisible(true);
}
