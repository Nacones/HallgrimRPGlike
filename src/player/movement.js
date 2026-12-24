// Dirección de movimiento y choques con la sala.
import { clamp, vec3 } from '../core/math.js';
import { CFG } from '../core/config.js';
import { keys } from '../core/state.js';
import { room } from '../core/engine.js';
import { gamepad } from '../core/gamepad.js';

export function moveDir(o) {
  let x = 0;
  let y = 0;

  if (gamepad.x || gamepad.y) {
    o.set(gamepad.x - gamepad.y, 0, -gamepad.x - gamepad.y);
    return o.normalize();
  }

  if (keys.KeyW || keys.ArrowUp) {
    y++;
  }

  if (keys.KeyS || keys.ArrowDown) {
    y--;
  }

  if (keys.KeyD || keys.ArrowRight) {
    x++;
  }

  if (keys.KeyA || keys.ArrowLeft) {
    x--;
  }

  o.set(x - y, 0, -x - y);
  return o.lengthSq() ? o.normalize() : o;
}

export function collide(p, r, me) {
  p.x = clamp(p.x, -CFG.hx, CFG.hx);
  p.z = clamp(p.z, -CFG.hz, CFG.hz);

  if (CFG.cut) {
    const d = -(p.x + p.z) * Math.SQRT1_2 - CFG.cut + r * 0.5;

    if (d > 0) {
      p.x += d * Math.SQRT1_2;
      p.z += d * Math.SQRT1_2;
    }
  }

  for (const c of room.colliders) {
    if (me && c.wall) {
      continue;
    }

    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const d = Math.hypot(dx, dz);
    const m = c.r + r;

    if (d < m && d > 1e-4) {
      p.x += (dx / d) * (m - d);
      p.z += (dz / d) * (m - d);
    }
  }
}

export const moveVector = vec3();

export const collisionVector = vec3();
