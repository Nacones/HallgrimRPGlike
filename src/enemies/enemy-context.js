// Lo que un enemigo puede ver y hacer sobre el mundo. `idleContext` es la versión sin inteligencia.
import { TAU, angleDelta, clamp, vec3 } from '../core/math.js';
import { CFG, options } from '../core/config.js';
import { enemies, game, player, projectiles, zones } from '../core/state.js';
import { tmp3 } from '../core/scratch.js';
import { camera, fx, post, room } from '../core/engine.js';
import { createZone } from '../combat/areas.js';
import { receiveHit } from '../combat/defense.js';
import { fireProjectile } from '../combat/projectiles.js';
import { RED, traceArc } from '../core/debug-hitboxes.js';
import { sfx, shake } from '../core/feedback.js';
import { ECO } from './shared/ground.js';
import { spawnAt } from './spawner.js';
import { ui } from '../ui/interface.js';

export const hiddenPlayer = {
  pos: vec3(),
  vel: vec3(),
  alive: true,
  radius: 0.42,
};

export const enemyContext = {
  player,
  enemies,
  time: 0,
  bounds: CFG.bounds,
  colliders: room.colliders,
  fx,
  gore: true,
  ragdoll: true,
  camera,
  sfx: (n, p) => sfx(n, p),
  maxAttackers: 4,
  spawnProjectile(o) {
    fireProjectile({
      kind: o.kind,
      owner: 'enemy',
      src: o.owner,
      pos: o.from,
      dir: o.dir,
      speed: o.speed,
      dmg: o.dmg,
      heavy: o.heavy,
      el: o.element,
      r: o.kind === 'arrow' ? 0.18 : o.kind === 'moon' ? 1.7 : 0.32,
      range: o.range || 20,
    });
  },
  meleeHit(o) {
    if (
      player.stealth > 0 &&
      !o.e?.dead &&
      Math.hypot(player.pos.x - o.pos.x, player.pos.z - o.pos.z) > 1.6
    ) {
      return;
    }

    const a = Math.atan2(o.dir.x, o.dir.z);
    traceArc(o.pos, a, o.range, o.arc, RED);

    if (!player.alive) {
      return;
    }

    const dx = player.pos.x - o.pos.x;
    const dz = player.pos.z - o.pos.z;
    const d = Math.hypot(dx, dz);

    if (
      d > o.range + player.radius ||
      (d > 0.5 && Math.abs(angleDelta(Math.atan2(dx, dz), a)) > o.arc / 2 + 0.15)
    ) {
      return;
    }

    tmp3.set(dx, 0, dz).normalize();
    return receiveHit(o.dmg, o.heavy, tmp3.clone(), o.e, null, o.unblockable);
  },
};

const isPlayerInShape = (o) => {
  const x = player.pos.x - o.pos.x;
  const z = player.pos.z - o.pos.z;
  const d = Math.hypot(x, z);
  const q = player.radius;

  if (o.shape === 'circle') {
    return d < o.r + q;
  }

  if (o.shape === 'ring') {
    return d < o.r + q && d > (o.r0 || 0) - q;
  }

  if (o.shape === 'cone') {
    return (
      d < o.r + q &&
      (d < 0.6 ||
        Math.abs(angleDelta(Math.atan2(x, z), Math.atan2(o.dir.x, o.dir.z))) < o.arc / 2 + 0.08)
    );
  }

  const al = x * o.dir.x + z * o.dir.z;
  return al > -q && al < o.len + q && Math.abs(x * o.dir.z - z * o.dir.x) < o.w / 2 + q;
};

Object.assign(enemyContext, {
  areaHit(o) {
    traceArc(
      o.pos,
      o.dir ? Math.atan2(o.dir.x, o.dir.z) : 0,
      o.r || o.len,
      o.arc || (o.shape === 'line' ? 0.2 : TAU),
      RED,
    );

    if (!player.alive || !isPlayerInShape(o)) {
      return 'miss';
    }

    const d = vec3(player.pos.x - o.pos.x, 0, player.pos.z - o.pos.z);

    if (d.lengthSq() < 0.01 || o.shape === 'line') {
      d.copy(o.dir || d.set(0, 0, 1));
    }

    // un golpe fuerte del suelo por vez: lo que llegue encima, mientras te repones, casi no duele
    const ground = o.unblockable && o.shape !== 'cone';
    const eco = ground && player.groundT > 0;
    const heavy = o.heavy !== false && !eco;
    const res = receiveHit(
      eco ? Math.max(2, o.dmg * ECO) : o.dmg,
      heavy,
      d.normalize(),
      o.e,
      null,
      o.unblockable,
      o.sky,
    );

    if (ground && heavy && res === 'hit') {
      player.groundT = 1.2;
    }

    return res;
  },
  spawnEnemy: (t, o) => spawnAt(t, clamp(o.x, -18, 18), clamp(o.z, -18, 18), o.element),
  shake,
  slowmo: (t) => {
    game.slowMotionT = game.slowMotionMax = t;
  },
  zone: (k, p, o) => createZone(k, p, { ...o, el: o.element, foe: true }),
});

enemyContext.shots = projectiles;

enemyContext.zones = zones;

enemyContext.clearShots = () => {
  for (const s of projectiles) {
    if (s.owner === 'enemy') {
      s.dead = s.faded = true;
    }
  }

  for (const z of zones) {
    if (z.foe) {
      z.t = 0;
    }
  }
};

enemyContext.playerClass = () => game.heroId;

enemyContext.say = (t) => ui.toast(t);

export const idleContext = {
  ...enemyContext,
  ai: false,
  player: { pos: vec3(), vel: vec3(), alive: false, radius: 0.4 },
};

// luz general: algunos jefes apagan la sala
let dimTo = 1;
let dimNow = 1;

enemyContext.dim = (k) => {
  dimTo = k;
};

const applyDim = () => post.set('exposure', (0.72 + 0.56 * options.brillo) * dimNow * gloomNow);

enemyContext.dimStep = (dt) => {
  if (Math.abs(dimNow - dimTo) < 0.004) {
    return;
  }

  dimNow += (dimTo - dimNow) * (1 - Math.exp(-dt * 2.5));
  applyDim();
};

// la noche de la definitiva de Osvald: va encima de lo que haya apagado el jefe
let gloomTo = 1;
let gloomNow = 1;

enemyContext.gloom = (k) => {
  gloomTo = k;
};

enemyContext.gloomStep = (dt) => {
  if (gloomNow === gloomTo) {
    return;
  }

  gloomNow += (gloomTo - gloomNow) * (1 - Math.exp(-dt * (gloomTo < 1 ? 5 : 14)));

  if (Math.abs(gloomNow - gloomTo) < 0.004) {
    gloomNow = gloomTo;
  }

  applyDim();
};
