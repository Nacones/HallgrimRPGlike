// Golpes recibidos, bloqueo, esquiva perfecta y parada.
import { angleDelta } from '../core/math.js';
import { NPC, options, toughness } from '../core/config.js';
import { enemies, forward, game, player, projectiles } from '../core/state.js';
import { dirT, tmp } from '../core/scratch.js';
import { fx, room } from '../core/engine.js';
import { abilityKit } from './ability-kit.js';
import { endTrails, shootArrow, startAction } from './actions.js';
import { heal, runAfter } from './areas.js';
import { damageEnemy } from './damage.js';
import { MAX_FURY, maxPoison, addRune, reduceCooldowns } from './passives.js';
import { favors } from './favors.js';
import { fireProjectile } from './projectiles.js';
import { addPulse, damageShell, grantPulse, hasRelic } from './pulse.js';
import { CUERPO, PULSO } from './resources.js';
import { VIGIL, kindle } from './vigil.js';
import { hitPosture } from './posture.js';
import { PARRY } from './skills.js';
import { perkGuard } from './set-perks.js';
import { applyStatus } from './statuses.js';
import { oficio } from './craft.js';
import { directionTo, enemiesNear } from './targeting.js';
import { keepInstant } from './stillness.js';
import { soulDodge } from './ultimate-rules.js';
import { hitStop, sfx, shake, toScreen } from '../core/feedback.js';
import { ui } from '../ui/interface.js';

/** `sky`: cayó del cielo; desequilibra menos */
export function receiveHit(dmg, heavy, dir, src, shot, unb, sky) {
  if (!player.alive || game.run?.safe || player.cine) {
    return 'dodge';
  }

  if (player.iframes > 0 || player.act?.name === 'dash') {
    if (player.act?.name === 'dash' && player.act.t < 0.24 && player.pdT <= 0) {
      perfectDodge();
    }

    return 'dodge';
  }

  dmg *=
    // lo que no se puede bloquear, solo esquivar, castiga un 20 % más
    (unb ? NPC.dodgeOnly : 1) *
    NPC.dmg *
    toughness()[1] *
    (src?._dk || 1) *
    player.armor *
    perkGuard() *
    favors.guard() *
    (game.heroId === 'guerrero' ? 1 + ((0.25 - 0.05 * oficio('c')) * player.fury) / MAX_FURY : 1) *
    (hasRelic('filo') ? 1.2 : 1);
  const front = Math.abs(angleDelta(Math.atan2(-dir.x, -dir.z), player.ry));
  game.heat = 1;

  if (!unb && player.parryT > 0 && front < 2.1) {
    parryHit(dir, src, shot, heavy);
    return 'parry';
  }

  if (!unb && player.act?.rush && front < 1.4) {
    sfx('block');
    return 'block';
  }

  if (!unb && player.blocking && front < 1.4) {
    if (!options.godMode) {
      player.sta -= dmg * (heavy ? 1.5 : 0.9);
      player.staT = 0.6;
    }

    fx.burst(
      'shieldHit',
      tmp.copy(player.pos).addScaledVector(forward(dirT), 0.6).setY(1.2),
      dir,
      heavy ? 1.2 : 0.7,
    );
    sfx('block');
    game.hero.impact(dir, heavy ? 0.55 : 0.3);
    shake(heavy ? 0.35 : 0.15);
    player.push.addScaledVector(dir, heavy ? 7 : 3);
    hitStop(0.03);

    if (player.sta <= 0) {
      player.sta = 0;
      player.blocking = false;
      startAction('knock', { lock: true });
      ui.toast('Guardia rota');
    } else {
      loseHealth(dmg * (heavy ? 0.25 : 0.1), false, dir);
    }

    return 'block';
  }

  if (options.godMode) {
    fx.burst('sparks', tmp.copy(player.pos).setY(1.2), dir, 0.6);
    return 'hit';
  }

  if (game.heroId === 'mago' && player.runes > 0 && !oficio('m')) {
    player.runes--;
  }

  loseHealth(dmg, true, dir);
  fx.burst(
    options.gore ? 'blood' : 'sparks',
    tmp.copy(player.pos).setY(1.25),
    dir,
    heavy ? 1.5 : 1,
  );
  sfx('hurt');
  game.hero.impact(dir, heavy ? 1 : 0.65);
  game.hurtFlash = 1;
  shake(heavy ? 0.6 : 0.3);
  hitStop(heavy ? 0.08 : 0.04);
  player.push.addScaledVector(dir, heavy ? 10 : 3.5);
  player.combo = 0;
  ui.combo(0);

  if (player.alive) {
    const hyper =
      player.act &&
      (player.act.skill || player.act.name === 'heavy' || player.act.name === 'knock');

    if (heavy && player.act?.name !== 'knock' && hitPosture(player, sky)) {
      knockDown(dir);
    } else if (!hyper) {
      startAction('hurt', { lock: true });
      player.iframes = 0.4;
    }
  }

  return 'hit';
}

function knockDown(dir) {
  if (!options.ragdoll || !game.hero.ragdoll) {
    startAction('knock', { lock: true });
    player.iframes = 1;
    return;
  }

  endTrails();
  game.buffered = null;
  player.blocking = false;
  game.hero.setSwordGlow(0);

  game.hero.onGetUp = () => {
    player.ry = game.hero.root.rotation.y;
  };

  game.hero.ragdoll(dir.clone().multiplyScalar(6).setY(3), { auto: true });
  player.act = {
    name: 'knock',
    lock: true,
    rag: true,
    t: 0,
    dur: 4,
    et: 4,
    ht: 0,
    sp: 1,
  };
  player.iframes = 2.2;
  sfx('body_fall', player.pos);
}

export function loseHealth(d, num, dir) {
  if (options.godMode) {
    return;
  }

  if (player.barrier > 0) {
    const b = Math.min(player.barrier, d);
    player.barrier -= b;
    d -= b;
  }

  player.hp -= d;

  if (num && d >= 1) {
    const s = toScreen(tmp.copy(player.pos).setY(2.2));
    ui.damage(s.x, s.y, Math.round(d), 'hurt');
  }

  if (player.hp <= 0 && game.run?.resiste?.()) {
    player.hp = Math.round(player.maxHp * 0.3);
    player.iframes = 1.4;
    return;
  }

  if (player.hp <= 0) {
    player.hp = 0;
    player.alive = false;
    player.blocking = false;
    player.stealth = 0;
    game.hero.setAlpha?.(1);
    startAction('death', { lock: true, hold: true });

    if (options.ragdoll && game.hero.ragdoll) {
      game.hero.ragdoll((dir || forward(tmp).negate()).clone().multiplyScalar(6).setY(2.2));
    }

    sfx('death');
    sfx('body_fall', player.pos, { vol: 0.8 });
    game.slowMotionT = game.slowMotionMax = 1.2;
    game.deathDelay = 2.4;
    fx.burst('bloodBig', tmp.copy(player.pos).setY(1.2), dir || null, 1.2);
  }
}

/** esquiva perfecta: el golpe te atraviesa en pleno dash */
export function perfectDodge() {
  player.pdT = 1.2;
  player.edge = 2.5;
  game.run?.apunta?.('filo');
  soulDodge();
  keepInstant();
  player.sta = Math.min(player.staMax, player.sta + CUERPO[game.heroId].dash * 0.9);
  player.staT = 0;
  addPulse(PULSO.perfecta);
  kindle(VIGIL.dodge + (oficio('m') ? VIGIL.candle : 0), 'esquiva');
  favors.add(8);
  reduceCooldowns(0.7);

  if (hasRelic('quieta')) {
    for (const e of enemiesNear(player.pos, 5)) {
      applyStatus(e, 'freeze', 1.2);
    }
  }

  game.slowMotionT = game.slowMotionMax = 0.42;
  sfx('parry', player.pos, { vol: 0.45, pitch: 1.5 });
  fx.ring(tmp.copy(player.pos).setY(0.05), {
    color: 0x9fdcff,
    r0: 0.3,
    r1: 2.6,
    dur: 0.4,
    y: 0.05,
  });
  const s = toScreen(tmp.copy(player.pos).setY(2.4));
  ui.damage(s.x, s.y, 'ESQUIVA PERFECTA', 'parry');
}

function parryHit(dir, src, shot, heavy) {
  player.ry = Math.atan2(-dir.x, -dir.z);
  game.hero.root.rotation.y = player.ry;
  startAction('parry', {});
  game.run?.apunta?.('filo');
  keepInstant();
  player.iframes = 0.4;
  player.sta = Math.min(player.staMax, player.sta + 30);
  player.staT = 0;
  player.paradas = (player.paradas || 0) + 1;
  addPulse(PULSO.parada);

  if (hasRelic('espejo')) {
    grantPulse(15);
  }

  if (src && src.costra > 0) {
    damageShell(src, hasRelic('espejo') ? 999 : 45);
  }

  forward(dirT);
  const c = player.pos.clone().addScaledVector(dirT, 0.75).setY(1.3);
  const f = dirT.clone();
  fx.burst('parry', c, f, heavy ? 1.4 : 1);
  fx.ring(c.clone().setY(0.06), {
    color: 0xffd27a,
    r0: 0.3,
    r1: 3.2,
    dur: 0.45,
    y: 0.06,
  });
  room.pulseLight(c, 0xffd27a, 12, 0.35);
  sfx('parry');
  shake(0.4);
  hitStop(0.09);
  game.flash = 0.08;
  const s = toScreen(c);
  ui.damage(s.x, s.y - 30, 'PARADA', 'parry');

  if (shot && options.parryReflect) {
    const d = src && !src.dead ? directionTo(src, player.pos) : f.clone();
    fireProjectile({
      kind: shot.kind,
      pos: player.pos.clone().addScaledVector(d, 0.9).setY(shot.pos.y),
      dir: d,
      speed: shot.speed * 1.7,
      dmg: shot.dmg * 3.2,
      r: shot.r + 0.15,
      range: 22,
      pierce: 1,
      heavy: true,
      knock: 6,
      stagger: 0.8,
      crit: true,
    });
  }

  if (options.parryStun) {
    for (const e of enemies) {
      if (!e.dead) {
        if (e === src && !shot) {
          if (e.parried) {
            e.parried();
          } else {
            e.stun(2.2);
          }
        } else if (e.pos.distanceTo(player.pos) < 2.8) {
          e.stun(e.tier >= 3 ? 1 : 2);
        }
      }
    }
  } else if (src && !src.dead && !shot) {
    damageEnemy(src, 1, { dir: f, knock: 3, stagger: 0.35 });
  }

  if (options.parrySlow) {
    game.slowMotionT = game.slowMotionMax = 0.55;
  }

  if (options.parryCounter) {
    parryEffects[game.heroId]?.(src && !src.dead ? src : null, shot, f);
  }

  ui.toast(PARRY[game.heroId][0]);
}

export const parryEffects = {
  guerrero() {
    player.counter = 3;
    abilityKit.fury(4);
  },
  cazador(e, sh, f) {
    const a = player.ry;

    for (let i = -1; i <= 1; i++) {
      runAfter(0.12 + 0.07 * (i + 1), () => {
        const q = e && !e.dead ? Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z) : a;
        shootArrow(q + i * 0.1, { dmg: 34, crit: i === 0 });
      });
    }

    player.leapV.copy(f).multiplyScalar(-15);
    player.leapT = 0.24;
    abilityKit.stealth(1.2);
  },
  sacerdote() {
    heal(20);
    abilityKit.barrier(40);
    fx.nova(player.pos.clone().setY(0.05), {
      element: 'luz',
      r: 4.5,
      dur: 0.45,
    });

    for (const e of enemiesNear(player.pos, 4.5)) {
      applyStatus(e, 'blind', 2.5);
    }
  },
  brujo(e) {
    reduceCooldowns(2);

    if (e) {
      applyStatus(e, 'curse', 6);
      abilityKit.drain(e, 28);
      damageEnemy(e, 40, { el: 'sombra', knock: 0 });
    } else {
      heal(14);
    }
  },
  picaro(e, sh) {
    if (e && !sh) {
      runAfter(0.1, () => {
        if (e.dead) {
          return;
        }

        abilityKit.behind(e);
        fx.burst('ash', player.pos.clone().setY(1), null, 1);
        sfx('teleport');
      });
      e._pn = Math.min(maxPoison(), (e._pt > game.time ? e._pn || 0 : 0) + 4);
      e._pt = game.time + 6;
    }

    player.crit = 3.5;
  },
  mago(e, sh) {
    addRune(sh ? 3 : 1);
    const p = player.pos.clone().setY(0.03);
    fx.nova(p, { element: 'hielo', r: 6, dur: 0.6 });

    for (const q of enemiesNear(p, 6)) {
      e = applyStatus(q, 'slow', 3.2);
    }

    for (const s of projectiles) {
      if (s.owner === 'enemy') {
        s.speed *= 0.35;
      }
    }
  },
};
