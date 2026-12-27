// Golpes cuerpo a cuerpo.
import { angleDelta, vec3 } from '../core/math.js';
import { enemies, forward, game, player, projectiles } from '../core/state.js';
import { dirT } from '../core/scratch.js';
import { fx, room } from '../core/engine.js';
import { abilityKit, walls } from './ability-kit.js';
import { damageEnemy } from './damage.js';
import { BLUE, traceArc } from '../core/debug-hitboxes.js';
import { hitStop, sfx, shake } from '../core/feedback.js';

export function meleeStrike(o) {
  traceArc(player.pos, player.ry, o.range, o.arc, BLUE);
  forward(dirT);
  let n = 0;
  const f = dirT.clone();

  for (const e of enemies) {
    if (e.dead) {
      continue;
    }

    const dx = e.pos.x - player.pos.x;
    const dz = e.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);

    if (
      d - e.radius > o.range ||
      (d > 0.7 && Math.abs(angleDelta(Math.atan2(dx, dz), player.ry)) > o.arc / 2 + 0.2)
    ) {
      continue;
    }

    const bs = o.basic !== false && !o.el;
    const eg = bs && player.edge > 0;
    const dealt = damageEnemy(e, o.dmg * (eg ? 1.5 : 1), {
      ...o,
      crit: o.crit,
      stagger: (o.stagger ?? 0.28) * (bs ? game.basic.poise : 1),
      knock: (o.knock ?? 2.5) * (bs ? Math.sqrt(game.basic.poise) : 1),
      melee: true,
      basic: bs,
      dir: vec3(dx, 0, dz).normalize().lerp(f, 0.45).normalize(),
    });
    n++;

    // solo si de verdad dolió: ni bloqueos, ni esquivas, ni inmunes
    if (dealt > 0) {
      o.onDamage?.(e);
    }
  }

  for (const s of projectiles) {
    if (s.owner === 'enemy' && !s.dead) {
      const dx = s.pos.x - player.pos.x;
      const dz = s.pos.z - player.pos.z;

      if (
        Math.hypot(dx, dz) < o.range &&
        Math.abs(angleDelta(Math.atan2(dx, dz), player.ry)) < o.arc / 2
      ) {
        s.dead = true;
        fx.burst('sparks', s.pos, s.dir, 0.7);
        sfx('block', s.pos, { pitch: 1.4, vol: 0.5 });
      }
    }
  }

  if (o.heavy) {
    for (const w of walls.slice()) {
      if (Math.hypot(w.pos.x - player.pos.x, w.pos.z - player.pos.z) < o.range + 2.4) {
        w.shatter(f);
      }
    }
  }

  room.hitProps?.(abilityKit.at(1), o.range * 0.8, f);

  if (n && player.edge > 0 && !o.el) {
    player.edge = 0;
  }

  if (n) {
    game.hero.bite?.(o.heavy ? 1 : o.big ? 0.8 : 0.55);
    hitStop(o.heavy ? 0.1 : o.big ? 0.075 : 0.045);
    shake(o.heavy ? 0.45 : o.big ? 0.32 : 0.18);

    if (player.crit > 0) {
      player.crit = 0;
      player.stealth = Math.min(player.stealth, 0.01);
    }
  }

  return n;
}
