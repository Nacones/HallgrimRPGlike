// Curación, efectos con retardo y zonas en el suelo.
import { TAU } from '../core/math.js';
import { options } from '../core/config.js';
import { game, player, projectiles, timers, zones } from '../core/state.js';
import { tmp } from '../core/scratch.js';
import { fx, room } from '../core/engine.js';
import { damageEnemy } from './damage.js';
import { loseHealth } from './defense.js';
import { MAX_POISON } from './passives.js';
import { applyStatus } from './statuses.js';
import { directionTo, enemiesNear } from './targeting.js';
import { YELLOW, traceArc } from '../core/debug-hitboxes.js';
import { sfx, toScreen } from '../core/feedback.js';
import { ui } from '../ui/interface.js';

export function heal(n) {
  if (!player.alive) {
    return;
  }

  const h = Math.min(n, player.maxHp - player.hp);
  player.hp += h;
  fx.heal?.(player.pos);
  sfx('heal', player.pos, { vol: 0.7 });
  const s = toScreen(tmp.copy(player.pos).setY(2.3));

  if (h >= 1) {
    ui.damage(s.x, s.y, '+' + Math.round(h), 'cura');
  }
}

export const runAfter = (t, f) => timers.push({ t, f });

export function damageArea(o) {
  traceArc(o.pos, 0, o.r, TAU, YELLOW);
  const L = enemiesNear(o.pos, o.r);

  for (const e of L) {
    damageEnemy(e, o.dmg, { ...o, dir: directionTo(e, o.pos) });
  }

  room.hitProps?.(o.pos, o.r, null);

  if (o.heavy) {
    for (const s of projectiles) {
      if (s.owner === 'enemy' && Math.hypot(s.pos.x - o.pos.x, s.pos.z - o.pos.z) < o.r) {
        s.dead = s.faded = true;
      }
    }
  }

  return L.length;
}

export function createZone(kind, pos, o) {
  if (zones.length > 26) {
    zones[0].t = 0;
  }

  const z = { kind, pos: pos.clone().setY(0.03), t: o.dur, tk: 0.15, ...o };
  z.h = fx.zone?.(kind, z.pos, { r: o.r, dur: o.dur, element: o.el });
  zones.push(z);

  if (o.el) {
    sfx('zone_' + o.el, pos, { vol: 0.5 });
  }

  return z;
}

export function updateZones(dt) {
  for (let i = zones.length; i--;) {
    const z = zones[i];
    z.t -= dt;

    if (z.follow) {
      z.pos.copy(player.pos).setY(0.03);
      z.h?.pos?.copy?.(z.pos);
    }

    if (z.pull) {
      for (const e of enemiesNear(z.pos, z.r)) {
        const d = directionTo(e, z.pos);
        const L = Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z);
        const k = (e.tier >= 5 ? 0.1 : e.tier >= 3 ? 0.45 : 1) * z.pull * Math.min(1, L);
        e.vel.x -= d.x * k * dt * 4;
        e.vel.z -= d.z * k * dt * 4;
      }
    }

    if (z.block) {
      for (const s of projectiles) {
        if (
          s.owner === 'enemy' &&
          !s.dead &&
          Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < z.r
        ) {
          s.dead = true;
          fx.burst('shieldHit', s.pos, s.dir, 0.6);
          sfx('block', s.pos, { vol: 0.5 });
        }
      }
    }

    if (z.foe) {
      if ((z.tk -= dt) <= 0) {
        z.tk = 0.5;

        if (
          z.dps &&
          player.alive &&
          player.iframes <= 0 &&
          Math.hypot(player.pos.x - z.pos.x, player.pos.z - z.pos.z) < z.r
        ) {
          loseHealth(options.godMode ? 0 : z.dps * 0.5, true);
        }
      }
    } else if ((z.tk -= dt) <= 0) {
      z.tk = 0.5;

      for (const e of enemiesNear(z.pos, z.r)) {
        if (z.dps) {
          damageEnemy(e, z.dps * 0.5, { el: z.el, dot: true });
        }

        if (z.slow) {
          applyStatus(e, 'slow', 0.8);
        }

        if (z.venom) {
          e._pn = Math.min(MAX_POISON, (e._pt > game.time ? e._pn || 0 : 0) + 1);
          e._pt = game.time + 5;
        }
      }

      if (
        z.heal &&
        player.alive &&
        Math.hypot(player.pos.x - z.pos.x, player.pos.z - z.pos.z) < z.r
      ) {
        heal(z.heal * 0.5);
      }
    }

    if (z.t <= 0) {
      z.h?.end?.();
      zones.splice(i, 1);
    }
  }
}

export const lightningBolt = (a, b, el) =>
  fx.lightning?.(a, b, { element: el, width: 1, dur: 0.22 });
