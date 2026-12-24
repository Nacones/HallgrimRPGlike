// Búsqueda de objetivos y ayuda al apuntar.
import { angleDelta, vec3 } from '../core/math.js';
import { aim, enemies, player } from '../core/state.js';

export const enemiesNear = (p, r, skip) => {
  const a = [];

  for (const e of enemies) {
    if (!e.dead && !(skip && skip.includes(e))) {
      const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - e.radius;

      if (d < r) {
        a.push([d, e]);
      }
    }
  }

  return a.sort((x, y) => x[0] - y[0]).map((x) => x[1]);
};

export const directionTo = (e, p) => vec3(e.pos.x - p.x, 0, e.pos.z - p.z).normalize();

export const distanceToLine = (e, p, d, L) => {
  const x = e.pos.x - p.x;
  const z = e.pos.z - p.z;
  const al = x * d.x + z * d.z;
  return al < -0.4 || al > L + e.radius ? 99 : Math.abs(x * d.z - z * d.x) - e.radius;
};

export function placeProjectile(s) {
  s.vis.obj.position.copy(s.pos);
  s.vis.obj.rotation.set(0, Math.atan2(s.dir.x, s.dir.z), 0);
}

export function nearestEnemy(p, max, skip) {
  let b = null;
  let bd = max;

  for (const e of enemies) {
    if (e.dead || (skip && skip.has(e))) {
      continue;
    }

    const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z);

    if (d < bd) {
      bd = d;
      b = e;
    }
  }

  return b;
}

export function nearestToAim(max, cone, dir = aim) {
  let b = null;
  let bs = 1e9;

  for (const e of enemies) {
    if (e.dead) {
      continue;
    }

    const dx = e.pos.x - player.pos.x;
    const dz = e.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    const a = Math.abs(angleDelta(Math.atan2(dx, dz), Math.atan2(dir.x, dir.z)));

    if (d < max && a < cone && d + a * 6 < bs) {
      bs = d + a * 6;
      b = e;
    }
  }

  return b;
}

export const steerTowards = (s, e) =>
  s.dir.set(e.pos.x - s.pos.x, 0, e.pos.z - s.pos.z).normalize();

export const faceAim = () => {
  player.ry = Math.atan2(aim.x, aim.z);
};

export function aimAssist(max = 3.6, cone = 0.5) {
  const e = nearestToAim(max, cone);

  if (e) {
    player.ry = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
  }
}
