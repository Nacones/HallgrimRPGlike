// Proyectiles del jugador y de los enemigos.
import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { CFG, options } from '../core/config.js';
import { cooldowns, enemies, game, player, projectiles } from '../core/state.js';
import { tmp } from '../core/scratch.js';
import { fighters, fx, room, scene } from '../core/engine.js';
import { damageEnemy } from './damage.js';
import { receiveHit } from './defense.js';
import { nearestEnemy, placeProjectile, steerTowards } from './targeting.js';
import { hitStop, sfx, shake } from '../core/feedback.js';
import { still } from './stillness.js';

const staticVisual = () => ({
  obj: new THREE.Group(),
  update() {},
  end() {
    this.obj.removeFromParent();
  },
});

export function fireProjectile(o) {
  if (projectiles.length > 160) {
    return null;
  }

  const vis = fx.projectile(o.kind, { element: o.el }) || staticVisual();
  const s = {
    owner: 'hero',
    r: 0.4,
    pierce: 0,
    knock: 2,
    stagger: 0.2,
    b: 0,
    ...o,
    vis,
    pos: o.pos.clone(),
    dir: o.dir.clone().setY(0).normalize(),
    left: o.range || 8,
    hits: new Map(),
    ret: false,
    dead: false,
    ek: o.every || 0,
  };

  if (!s.vis.obj.parent) {
    scene.add(s.vis.obj);
  }

  s.vis.setOwner?.(s.owner);
  placeProjectile(s);
  projectiles.push(s);
  return s;
}

export function updateProjectiles(step) {
  for (let i = projectiles.length; i--;) {
    const s = projectiles[i];
    const dt = still() && s.owner !== 'hero' ? 0 : step;

    if (!s.dead) {
      if (s.shield && s.ret) {
        tmp.set(player.pos.x - s.pos.x, 0, player.pos.z - s.pos.z);

        if (tmp.length() < 0.9) {
          s.dead = true;
          catchShield();
        } else {
          s.dir.copy(tmp.normalize());
        }

        s.speed = Math.min(30, s.speed + 40 * dt);
      }

      if (s.toP) {
        tmp.set(player.pos.x - s.pos.x, 0, player.pos.z - s.pos.z);

        if (tmp.length() < 0.7) {
          s.dead = s.faded = true;
        } else {
          s.dir.copy(tmp.normalize());
        }

        s.speed = Math.min(34, s.speed + 60 * dt);
      }

      if (s.home) {
        const e = nearestEnemy(s.pos, 12);

        if (e) {
          tmp.set(e.pos.x - s.pos.x, 0, e.pos.z - s.pos.z);

          if (tmp.length() > 0.6 || !s.hits.has(e)) {
            s.dir.lerp(tmp.normalize(), 1 - Math.exp(-s.home * dt)).normalize();
          }
        }
      }

      if (s.every && (s.ek -= dt) <= 0) {
        s.ek = s.every;
        s.onEvery?.(s);
      }

      if (s.decel) {
        s.speed = Math.max(2, s.speed - s.decel * dt);
      }

      const st = s.speed * dt;
      s.pos.addScaledVector(s.dir, st);
      s.left -= st;
      const WX = CFG.hx + 0.5;
      const WZ = CFG.hz + 0.5;
      let wall = Math.abs(s.pos.x) > WX || Math.abs(s.pos.z) > WZ;
      let col = null;

      if (!wall && !(s.shield && s.ret) && s.kind !== 'raven' && !s.toP) {
        for (const c of room.colliders) {
          if (
            !(c.wall && s.owner === 'hero') &&
            Math.hypot(c.x - s.pos.x, c.z - s.pos.z) < c.r + 0.1
          ) {
            wall = true;
            col = c;
            break;
          }
        }
      }

      if (col?.frag) {
        room.hitProps?.(s.pos, 0.5, s.dir, 4);
      }

      if (wall && !(s.shield && s.ret)) {
        if (s.shield) {
          if (s.b > 0) {
            s.b--;

            if (col) {
              tmp.set(s.pos.x - col.x, 0, s.pos.z - col.z).normalize();
              s.dir.reflect(tmp);
              s.pos.addScaledVector(tmp, 0.25);
            } else {
              if (Math.abs(s.pos.x) > WX) {
                s.dir.x *= -1;
                s.pos.x = clamp(s.pos.x, -WX, WX);
              }

              if (Math.abs(s.pos.z) > WZ) {
                s.dir.z *= -1;
                s.pos.z = clamp(s.pos.z, -WZ, WZ);
              }
            }

            const n = nearestEnemy(s.pos, 9, s.hits);

            if (n) {
              steerTowards(s, n);
            }
          } else {
            s.ret = true;
          }

          fx.burst('sparks', s.pos, s.dir, 1);
          sfx('shield_bounce', s.pos);
        } else if (s.kind === 'raven') {
          s.dir.set(-s.pos.x, 0, -s.pos.z).normalize();
        } else {
          s.dead = true;

          if (!s.ghost) {
            fx.burst('sparks', s.pos, tmp.copy(s.dir).negate(), 0.7);

            if (/arrow/i.test(s.kind)) {
              sfx('arrow_hit', s.pos, { vol: 0.5 });
            }
          }
        }
      }

      if (s.left <= 0 && !s.dead) {
        if (s.shield) {
          s.ret = true;
        } else {
          s.dead = s.faded = true;
        }
      }

      if (!s.dead && !s.ghost) {
        if (s.owner === 'hero') {
          for (const e of enemies) {
            if (e.dead || e === s.skip) {
              continue;
            }

            const lh = s.hits.get(e);

            if (lh !== undefined && !(s.rehit && game.time - lh > s.rehit)) {
              continue;
            }

            const dx = e.pos.x - s.pos.x;
            const dz = e.pos.z - s.pos.z;
            const al = dx * s.dir.x + dz * s.dir.z;
            const la = Math.abs(dx * s.dir.z - dz * s.dir.x);

            if (Math.abs(al) < s.r + e.radius + st * 0.5 && la < (s.w || s.r) + e.radius) {
              s.hits.set(e, game.time);
              damageEnemy(e, s.dmg, {
                el: s.el,
                dir: s.dir.clone(),
                heavy: s.heavy,
                launch: s.launch,
                knock: s.knock,
                stagger: s.stagger,
                status: s.status,
                crit: s.crit,
                noReact: s.noReact,
                noMark: s.noMark,
                noCrit: s.noCrit || s.noShake,
                kind: s.shield ? 'shield' : 'proj',
                quiet: s.noShake,
              });
              s.onHit?.(s, e);

              if (!s.noShake) {
                if (s.heavy) {
                  hitStop(0.03);
                }

                shake(0.07);
              }

              if (s.shield) {
                if (!s.ret) {
                  hitStop(0.04);
                  sfx('shield_bounce', s.pos);
                  const n = s.b-- > 0 && nearestEnemy(s.pos, 8, s.hits);

                  if (n) {
                    s.left = 10;
                    steerTowards(s, n);
                  } else {
                    s.ret = true;
                    s.hits.clear();
                    s.hits.set(e, game.time);
                  }
                }

                break;
              }

              if (s.pierce-- <= 0) {
                s.dead = true;
                break;
              }
            }
          }

          if ((s.heavy || s.shield) && !s.dead) {
            for (const q of projectiles) {
              if (
                q.owner === 'enemy' &&
                !q.dead &&
                q.pos.distanceToSquared(s.pos) < ((s.w || s.r) + 0.3) ** 2
              ) {
                q.dead = true;
                fx.burst('sparks', q.pos, q.dir, 0.7);
              }
            }
          }
        } else if (
          player.alive &&
          Math.hypot(player.pos.x - s.pos.x, player.pos.z - s.pos.z) < s.r + player.radius + 0.05
        ) {
          if (receiveHit(s.dmg, s.heavy, s.dir, s.src, s) !== 'dodge') {
            s.dead = true;
          }
        }
      }
    }

    if (s.dead) {
      if (s.faded || s.shield) {
        s.vis.end();
      } else {
        s.vis.end(s.pos);
      }

      projectiles.splice(projectiles.indexOf(s), 1);
      s.onEnd?.(s);
    } else {
      placeProjectile(s);
      s.vis.update(dt);
    }
  }
}

function catchShield() {
  player.shield = true;
  fighters.guerrero.setShieldVisible(true);
  sfx('shield_catch');
  shake(0.1);
  cooldowns.guerrero.rayo = options.noCooldown ? 0 : Math.max(cooldowns.guerrero.rayo, 2.5);

  if (!player.act && game.heroId === 'guerrero') {
    game.hero.play('catch');
  }
}
