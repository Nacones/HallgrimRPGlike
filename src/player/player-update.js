// Actualización del jugador en cada paso: movimiento, acción en curso, embestidas y recursos.
import { stepPosture } from '../combat/posture.js';
import { angleDelta, clamp } from '../core/math.js';
import { CFG, HERO_IDS } from '../core/config.js';
import {
  aim,
  cooldowns,
  enemies,
  forward,
  game,
  keys,
  mouse,
  player,
  projectiles,
} from '../core/state.js';
import { tmp, tmp2 } from '../core/scratch.js';
import { fx } from '../core/engine.js';
import { abilityKit, buffs } from '../combat/ability-kit.js';
import { endTrails, startAction, trailColor } from '../combat/actions.js';
import { damageArea } from '../combat/areas.js';
import { commands, flushCommandBuffer } from '../combat/commands.js';
import { damageEnemy } from '../combat/damage.js';
import { ELS } from '../combat/elements.js';
import { MAX_FURY } from '../combat/passives.js';
import { addPulse } from '../combat/pulse.js';
import { PULSO } from '../combat/resources.js';
import { faceAim, nearestToAim } from '../combat/targeting.js';
import { elementColor, hitStop, sfx, shake } from '../core/feedback.js';
import { addAfterimage, tb } from './afterimages.js';
import { collide, collisionVector, moveDir, moveVector } from './movement.js';
import { ui } from '../ui/interface.js';
import { stride } from '../characters/steps.js';

function updateRush(a, dt) {
  const k = a.rush;
  player.ry += clamp(angleDelta(Math.atan2(aim.x, aim.z), player.ry), -2.4 * dt, 2.4 * dt);
  forward(a.dir);
  player.vel.copy(a.dir).multiplyScalar(k.speed * Math.min(1, 0.5 + a.t * 4));

  if ((a.dustT -= dt) < 0) {
    a.dustT = 0.06;
    fx.burst('ash', tmp.copy(player.pos).setY(0.8), tmp2.copy(a.dir).negate(), 0.7);
    addAfterimage();
  }

  let stop = a.t > k.time;

  for (const e of enemies) {
    if (e.dead) {
      continue;
    }

    const dx = e.pos.x - player.pos.x;
    const dz = e.pos.z - player.pos.z;

    if (Math.hypot(dx, dz) < e.radius + 1.1 && dx * a.dir.x + dz * a.dir.z > -0.2) {
      if (!a.hitSet.has(e)) {
        a.hitSet.add(e);
        damageEnemy(e, k.dmg, {
          el: k.el,
          dir: a.dir.clone(),
          knock: 4,
          stagger: 0.8,
          kind: 'shield',
        });
        hitStop(0.04);
        shake(0.3);
      }

      if (e.tier >= 3) {
        stop = true;
      } else if (!e.dead) {
        e.pos.x += a.dir.x * k.speed * 0.9 * dt;
        e.pos.z += a.dir.z * k.speed * 0.9 * dt;
      }
    }
  }

  for (const s of projectiles) {
    if (s.owner === 'enemy' && Math.hypot(s.pos.x - player.pos.x, s.pos.z - player.pos.z) < 1.1) {
      s.dead = true;
    }
  }

  if (
    a.t > 0.05 &&
    ((Math.abs(player.pos.x) >= CFG.hx - 0.02 &&
      player.pos.x * a.dir.x > 0 &&
      Math.abs(a.dir.x) > 0.5) ||
      (Math.abs(player.pos.z) >= CFG.hz - 0.02 &&
        player.pos.z * a.dir.z > 0 &&
        Math.abs(a.dir.z) > 0.5))
  ) {
    stop = true;
  }

  if (stop) {
    game.hero.setShieldGlow?.(0);
    startAction('chargeHit', {});
    player.act.fired = true;
    fx.nova(abilityKit.at(0.8), { element: k.el, r: 3, dur: 0.35 });
    damageArea({
      pos: abilityKit.at(0.9),
      r: 2.6,
      dmg: k.end || 26,
      el: k.el,
      heavy: true,
      launch: 6,
    });
    sfx('explosion', player.pos, { vol: 0.6 });
    shake(0.45);
  }
}

export function updatePlayer(dt, rdt) {
  for (const id of HERO_IDS) {
    for (const e of ELS) {
      if (cooldowns[id][e] > 0) {
        cooldowns[id][e] = Math.max(0, cooldowns[id][e] - dt);
      }
    }
  }

  game.dashCooldown = Math.max(0, game.dashCooldown - dt);
  game.swapCooldown = Math.max(0, game.swapCooldown - rdt);
  player.iframes = Math.max(0, player.iframes - dt);
  player.parryT = Math.max(0, player.parryT - dt);
  player.counter = Math.max(0, player.counter - rdt);
  player.crit = Math.max(0, player.crit - dt);
  player.edge = Math.max(0, player.edge - dt);
  player.pdT = Math.max(0, player.pdT - rdt);

  if (player.dmgT > 0 && (player.dmgT -= dt) <= 0) {
    player.dmgB = 1;
  }

  player.chainT -= dt;

  if (player.bashT > 0 && (player.bashT -= dt) <= 0) {
    player.bash = 0;
  }

  player.groundT = Math.max(0, player.groundT - dt);
  stepPosture(player, dt);

  player.bashCd = Math.max(0, player.bashCd - dt);

  if (player.fury > 0 && (player.furyT -= dt) <= 0) {
    player.fury--;
    player.furyT = 0.35;
    fx.fury?.(game.hero.root, game.heroId === 'guerrero' ? player.fury / MAX_FURY : 0);
  }

  if (player.barrier > 0 !== !!player._bf) {
    player._bf = player.barrier > 0;
    fx.barrier?.(game.hero.root, player._bf);
  }

  player.mute = Math.max(0, player.mute - dt);

  player.stealth = Math.max(0, player.stealth - dt);

  // quien no está oculto se ve entero, lo haya destapado lo que sea
  if (!player.stealth && player.alive && !player.cine && game.hero.alpha < 1) {
    game.hero.setAlpha(1);
  }

  if (!player.stealth && buffs.has('stealth')) {
    buffs.delete('stealth');
  }

  if (player.comboT > 0 && (player.comboT -= dt) <= 0) {
    player.combo = 0;
    ui.combo(0);
  }

  if (player.cine) {
    const C = player.cine;
    const R = game.hero.root;
    C.up?.(dt);
    game.buffered = null;
    player.vel.set(0, 0, 0);
    collisionVector.set(0, 0, 0);
    R.position.copy(C.p);
    R.rotation.y = C.ry;
    player.ry = C.ry;
    game.hero.loco.vx = 0;
    game.hero.loco.wish = null;
    game.hero.loco.vz = C.run || 0;
    player.sta = Math.min(player.staMax, player.sta + CFG.staRegen * dt);
    game.hero.update(dt, rdt);
    return;
  }

  flushCommandBuffer(rdt);
  moveDir(moveVector);
  const a = player.act;
  player.vel.set(0, 0, 0);

  if (a) {
    a.t += dt;

    if (a.rag && a.t > 0.15 && !game.hero.ragdolling && !game.hero.playing?.startsWith?.('getup')) {
      player.act = null;
      player.iframes = 0.4;
    } else if (a.rag && !game.hero.ragdolling && a.t > 0.4) {
      a.gu = (a.gu || 0) + dt;

      if (a.gu > 0.5 && game.buffered) {
        game.hero.stop(0.12);
        player.act = null;
      }
    }

    if (a.name === 'dash') {
      player.vel
        .copy(a.dashDir)
        .multiplyScalar(
          a.t < CFG.dash.time ? CFG.dash.speed * (game.heroId === 'picaro' ? 1.2 : 1) : 4,
        );

      if (a.t > a.ghosts * 0.05 && a.ghosts < 3) {
        a.ghosts++;
        addAfterimage();
      }
    } else if (a.rush) {
      updateRush(a, dt);
    } else if (a.charge) {
      faceAim();
      game.heldFor += dt;
      const c = clamp(game.heldFor / game.basic.h.charge, 0, 1);
      game.hero.setSwordGlow(c);

      if (c >= 1 && !a.full) {
        a.full = true;
        fx.ring(tmp.copy(player.pos).setY(0.05), {
          color: game.basic.h.el ? elementColor(game.basic.h.el) : trailColor(),
          r0: 0.3,
          r1: 1.8,
          dur: 0.3,
          y: 0.05,
        });
        sfx('rune', player.pos, { pitch: 0.6 });
      }

      if (moveVector.lengthSq()) {
        player.vel.copy(moveVector).multiplyScalar(1.7);
      }

      // la flecha cargada siempre completa su medio latido, aunque sueltes antes
      if (!mouse.r && game.heldFor > (game.basic.bow ? game.basic.h.charge : 0.12)) {
        commands.heavy(c);
      }
    } else if (a.lunge && game.hero.anim.clips[a.name].lunge) {
      // los gestos nuevos avanzan con arranque y frenada: el cuerpo no se desliza de golpe
      const [t0, t1] = game.hero.anim.clips[a.name].lunge;
      const v = stride(a.t * a.sp, t0, t1) * a.sp * a.lunge;

      if (v > 0 && !nearestToAim(1.3, 0.7, forward(tmp))) {
        player.vel.copy(forward(tmp)).multiplyScalar(v);
      }
    } else if (a.lunge && a.t > a.ht * 0.45 && a.t < a.ht + 0.05) {
      const n = nearestToAim(1.3, 0.7, forward(tmp));

      if (!n) {
        player.vel.copy(forward(tmp)).multiplyScalar(a.lunge / (a.ht * 0.55 + 0.05));
      }
    }

    if (
      player.act === a &&
      !a.lock &&
      moveVector.lengthSq() &&
      /^(light|bash|patada)/.test(a.name)
    ) {
      player.vel.addScaledVector(moveVector, game.basic.speed * game.basic.move);
    }

    if (a.trail && player.act === a) {
      const on = a.t > a.ht - 0.11 && a.t < (a.lt ?? a.ht) + 0.17;

      if (on) {
        if (!game.trail) {
          game.trail = fx.trail(a.name === 'heavy' ? 'heavy' : 'arma', {
            color: a.trail,
            width: 1,
            element: a.skill,
          });
        }

        game.hero.bladePoints(tb[0], tb[1]);
        game.trail.push(tb[0], tb[1]);

        if (
          game.hero.offBladePoints &&
          game.hero.offBladePoints(tb[2], tb[3]) !== null &&
          (game.heroId === 'picaro' || game.heroId === 'cazador')
        ) {
          if (!game.trail2) {
            game.trail2 = fx.trail('arma2', { color: a.trail, width: 1 });
          }

          game.trail2.push(tb[2], tb[3]);
        }
      } else if (game.trail && a.t > a.ht) {
        endTrails();
      }
    }

    if (player.act === a && !a.loop) {
      if (!a.lock && a.t >= a.et && moveVector.lengthSq()) {
        game.hero.stop(0.16);
        player.act = null;
      } else if (a.t >= a.dur && !a.hold) {
        player.act = null;
      }

      if (!player.act) {
        game.hero.setSwordGlow(0);
        endTrails();
      }
    }
  }

  if (player.leapT > 0) {
    player.leapT -= dt;
    player.vel.copy(player.leapV);
  }

  const wantB =
    (keys.ShiftLeft || keys.ShiftRight) &&
    player.alive &&
    game.started &&
    !(game.heroId === 'guerrero' && !player.shield);

  if (wantB && (!player.act || (player.act.name === 'parry' && player.act.t >= player.act.et))) {
    if (!player.blocking) {
      player.blocking = true;
      player.act = null;
      game.hero.play('block', { fade: 0.05 });
    }

    faceAim();
  } else if (player.blocking) {
    player.blocking = false;

    if (game.hero.playing === 'block') {
      game.hero.stop(0.12);
    }
  }

  if (!player.act && player.alive && game.started && player.leapT <= 0) {
    player.vel
      .copy(moveVector)
      .multiplyScalar(
        player.blocking
          ? CFG.blockSpeed
          : game.basic.speed *
              (player.lodo || 1) *
              (player.jadeo > 0 ? 0.72 : 1) *
              (player.stealth > 0 ? 1.25 : 1),
      );

    if (moveVector.lengthSq() && !player.blocking) {
      player.ry +=
        angleDelta(Math.atan2(moveVector.x, moveVector.z), player.ry) * (1 - Math.exp(-dt * 15));
    }
  }

  collisionVector.lerp(player.vel, player.act || player.leapT > 0 ? 1 : 1 - Math.exp(-dt * 14));
  player.pos.addScaledVector(collisionVector, dt).addScaledVector(player.push, dt);
  player.push.multiplyScalar(Math.exp(-dt * 7));

  if (player.act?.name !== 'dash' && !player.act?.rush) {
    for (const e of enemies) {
      if (e.dead || e.launched || e.ragdolling) {
        continue;
      }

      const dx = player.pos.x - e.pos.x;
      const dz = player.pos.z - e.pos.z;
      const d = Math.hypot(dx, dz);
      const m = player.radius + e.radius;

      if (d < m && d > 1e-3) {
        const f = (m - d) * (e.tier >= 3 ? 0.9 : 0.45);
        player.pos.x += (dx / d) * f;
        player.pos.z += (dz / d) * f;
        e.pos.x -= (dx / d) * (m - d - f);
        e.pos.z -= (dz / d) * (m - d - f);
      }
    }
  }

  collide(player.pos, player.radius, true);
  player.pos.y = 0;
  const R = game.hero.root;

  if (game.hero.ragdolling) {
    player.pos.x = R.position.x;
    player.pos.z = R.position.z;
    collide(player.pos, player.radius);
  } else {
    R.position.copy(player.pos);
  }

  if (player.alive && !game.hero.ragdolling && !player.act?.rag) {
    R.rotation.y +=
      angleDelta(player.ry, R.rotation.y) * (1 - Math.exp(-dt * (player.act ? 34 : 15)));
  }

  const s = Math.sin(R.rotation.y);
  const c = Math.cos(R.rotation.y);
  const mx = player.act ? 0 : collisionVector.x;
  const mz = player.act ? 0 : collisionVector.z;
  const L = game.hero.loco;
  L.vx = mx * c - mz * s;
  L.vz = mx * s + mz * c;
  L.gx = mx;
  L.gz = mz;
  L.wish = player.act || player.blocking || player.leapT > 0 ? null : moveVector;

  if (player.alive) {
    if (player.staT > 0) {
      player.staT -= dt;
    } else {
      player.sta = Math.min(
        player.staMax,
        player.sta +
          (player.blocking
            ? 7
            : player.act?.rush
              ? 0
              : player.act
                ? CFG.staRegen * 0.6
                : CFG.staRegen) *
            dt,
      );
    }

    if (player.jadeo > 0) {
      player.jadeo -= dt;
    }

    const lucha = enemies.some((e) => !e.dead && !e.limb);
    addPulse((lucha ? PULSO.pelea : PULSO.reposo) * dt);

    if (game.heroId === 'cazador') {
      game.hero.weapon.setArrows(player.carcaj);
    }

    if (game.heroId === 'sacerdote' && player.barrier > 0 && lucha && !(player.holyT > game.time)) {
      player.barrier = Math.max(0, player.barrier - 2.4 * dt);
    }
  }

  game.hero.runes = player.runes;
  // con enemigos cerca mantiene la guardia; sin ellos se afloja y puede distraerse
  game.hero.alert = enemies.some((e) => !e.dead && e.pos.distanceToSquared(player.pos) < 260);
  game.hero.mayBreak = player.alive && !player.act && !player.blocking && !game.run?.escena?.on;
  game.hero.update(dt, rdt);
}
