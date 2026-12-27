// Órdenes básicas del jugador y su memoria de pulsaciones.
import { PASO } from './talent-tree.js';
import { oficio } from './craft.js';
import { vec3 } from '../core/math.js';
import { CFG, options } from '../core/config.js';
import { forward, game, player } from '../core/state.js';
import { tmp } from '../core/scratch.js';
import { fx } from '../core/engine.js';
import { abilityKit } from './ability-kit.js';
import { denyCommand, shootArrow, startAction, trailColor } from './actions.js';
import { damageArea, heal } from './areas.js';
import { reactionOf } from './elements.js';
import { meleeStrike } from './melee.js';
import { addRune, reduceCooldowns } from './passives.js';
import { fireProjectile } from './projectiles.js';
import { addPulse, hasRelic, spendStamina } from './pulse.js';
import { triggerReaction } from './reactions.js';
import { addArrows, feedPitch, hasArrow, spendArrow, warnEmpty } from './quiver.js';
import { CUERPO, PULSO } from './resources.js';
import { VIGIL, kindle } from './vigil.js';
import { setMark } from './statuses.js';
import { aimAssist, faceAim, nearestToAim } from './targeting.js';
import { sfx, shake } from '../core/feedback.js';
import { moveDir } from '../player/movement.js';
import { ui } from '../ui/interface.js';

/** Ylva. Lejos: flecha al vuelo. Pegada a un enemigo, o sin flechas: gira con las cuchillas. Con el arco en el aire: patadas. */
function bowLight() {
  const near = nearestToAim(2.9, 1.5);

  if (player.bowOut) {
    return kick(near);
  }

  // quien ya venía girando termina la rueda aunque el otro se aparte
  if (near || !hasArrow() || (player.bash > 0 && player.bashT > 0.75)) {
    return spinSlash(near);
  }

  faceAim();
  aimAssist(15, 0.16);
  const i = player.chainT > 0 ? player.chain : 0;
  const k = game.basic.l[i];
  player.chain = (i + 1) % 3;
  player.chainT = 0.8;
  player.bash = 0;
  startAction('light' + (i + 1), {
    speed: k.spd,
    fade: 0.045,
    hit() {
      sfx(game.basic.snd[0], player.pos, { pitch: 1.08 - i * 0.05 });
      spendArrow();
      shootArrow(player.ry, { dmg: k.dmg });
    },
  });
}

const turnTo = (e) => {
  faceAim();

  if (e) {
    player.ry = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
  }
};

function spinSlash(e) {
  turnTo(e);
  const i = player.bash;
  const last = i === 2;
  const k = game.basic.bash[i];

  if (!i) {
    player.bashOk = 0;
  }

  player.bash = last ? 0 : i + 1;
  player.bashT = 1.1;
  player.chainT = 0;
  startAction('bash' + (i + 1), {
    speed: k.spd,
    trail: trailColor(),
    lt: last ? 0.36 / k.spd : undefined,
    lunge: k.lunge,
    fade: 0.06,
    hit(j) {
      let hurt = 0;
      const n = meleeStrike({
        ...k,
        knock: last && j ? 7 : 2,
        stagger: last && j ? 0.6 : 0.3,
        onDamage(q) {
          hurt++;
          feedPitch(q, true);

          // los que están atados sueltan una flecha más por tajo
          if (q._presa > game.time) {
            addArrows(1);
          }
        },
      });
      sfx('swing_light', player.pos, { pitch: 1.18 + i * 0.07 - j * 0.12 });

      if (!n) {
        return;
      }

      // única forma de recuperar flechas: herir de cerca
      if (hurt) {
        player.bashOk++;
        addArrows(1);
      }

      reduceCooldowns(0.12);
      addPulse(PULSO.golpe * 0.8);

      if (last && j && player.bashOk >= 4 && player.bashCd <= 0) {
        player.bashCd = 9;
        heal(24);
        abilityKit.stealth(2.5);
        fx.burst('ash', player.pos.clone().setY(1), null, 1.4);
        ui.toast('Rueda perfecta: vida e invisibilidad');
      }
    },
  });
}

/** mientras el arco vuela se pelea a patadas */
function kick(e) {
  turnTo(e);
  const i = player.kick || 0;
  player.kick = (i + 1) % 3;
  const k = game.basic.kick[i];
  startAction('patada' + (i + 1), {
    speed: k.spd,
    lunge: k.lunge,
    hit() {
      let hurt = false;
      const n = meleeStrike({
        ...k,
        big: true,
        knock: [6, 4, 9][i],
        stagger: [0.6, 0.55, 0.85][i],
        onDamage() {
          hurt = true;
        },
      });
      sfx(n ? 'kick_hit' : 'kick', player.pos, { pitch: [1, 1.12, 0.82][i] });
      fx.kick?.(player.pos, player.ry, i, n > 0);

      if (hurt) {
        addArrows(1);
      }

      if (n) {
        addPulse(PULSO.golpe);
      }
    },
  });
}

export const commands = {
  light() {
    if (game.basic.bow) {
      return bowLight();
    }

    faceAim();
    aimAssist(3.8, 0.6);
    const i = player.chainT > 0 ? player.chain : 0;
    const k = game.basic.l[i];
    player.chain = (i + 1) % 3;
    player.chainT = 1.1;
    const a = startAction('light' + (i + 1), {
      speed: k.spd,
      trail: trailColor(),
      lunge: k.lunge,
      hit(j) {
        sfx(game.basic.snd[0], player.pos, { pitch: 1 - i * 0.05 + j * 0.04 });

        if (
          meleeStrike({
            ...k,
            knock: k.big ? 6 : 2.5,
            stagger: k.big ? 0.5 : 0.3,
          })
        ) {
          reduceCooldowns(0.17 / k.spd);

          if (!j) {
            addPulse(PULSO.golpe / k.spd);
            kindle(k.big ? VIGIL.finisher : VIGIL.light);
            addRune();
          }
        }
      },
    });
    // un golpe por clic: tras cada uno hay un respiro, más largo al cerrar la serie
    player.lightCd = a.et + (i === 2 ? CFG.lightPause * 2 : CFG.lightPause);
  },
  heavyStart() {
    // repetir el clic no reinicia una flecha que ya se está tensando
    if (game.basic.bow && player.act?.charge) {
      return;
    }

    if (game.basic.bow && (player.bowOut || !hasArrow())) {
      if (!player.bowOut) {
        warnEmpty();
      }

      return denyCommand('dash');
    }

    if (player.sta < game.basic.h.sta * 0.6) {
      ui.toast('Sin aliento');
      return denyCommand('dash');
    }

    if (player.counter > 0) {
      player.counter = 0;
      return commands.heavy(1, true);
    }

    faceAim();
    sfx(game.basic.bow ? 'bow_draw' : 'charge');
    game.heldFor = 0;
    startAction('heavy_charge', { loop: true, charge: true });

    if (game.basic.h.el) {
      fx.orbit?.(game.hero.root, { element: game.basic.h.el, r: 0.75, dur: game.basic.h.charge });
    }
  },
  heavy(c, counter) {
    faceAim();
    aimAssist(game.basic.bow ? 18 : 4.4, game.basic.bow ? 0.12 : 0.5);
    const k = game.basic.h;
    const m = (1 + c * 1.1) * (counter ? 1.6 : 1);
    player.fuertes = (player.fuertes || 0) + 1;
    spendStamina(k.sta * 1.25);
    startAction('heavy', {
      trail: game.basic.bow ? 0 : counter ? 0xffd27a : trailColor(),
      speed: (counter ? 1.3 : 1) * k.spd,
      lunge: k.lunge && k.lunge + c * 0.9,
      hit() {
        sfx(game.basic.snd[1], player.pos, { pitch: 0.85 });

        if (game.basic.bow) {
          spendArrow();
        }

        if (game.basic.bow) {
          fireProjectile({
            kind: 'arrowHeavy',
            el: k.el,
            pos: abilityKit.at(0.9, 1.35),
            dir: forward(vec3()),
            speed: 36,
            dmg: k.dmg * m,
            r: 0.35,
            range: 24,
            pierce: 6,
            heavy: true,
            knock: 7,
            stagger: 0.7,
            crit: counter,
            launch: 3,
            onHit(q, e) {
              feedPitch(e);

              if (!this._c) {
                this._c = 1;
                reduceCooldowns(0.6);
                addPulse(PULSO.fuerte);
              }
            },
          });
        } else if (
          meleeStrike({
            ...k,
            dmg: k.dmg * m,
            heavy: true,
            crit: counter,
            knock: 8,
            stagger: 0.8,
            launch: c > 0.6 || counter ? k.launch : 0,
          })
        ) {
          reduceCooldowns(0.6);
          addPulse(PULSO.fuerte * (0.7 + c * 0.5));
          kindle(VIGIL.heavy[0] + VIGIL.heavy[1] * c);
          addRune(c > 0.8 ? 2 : 1);

          if (hasRelic('raiz') && player.ultEl) {
            const q = nearestToAim(k.range + 1, 1.4, forward(tmp));

            if (q && !q.dead) {
              const re = reactionOf(q.mark, player.ultEl);

              if (re) {
                setMark(q, null);
                triggerReaction(re, q, k.dmg, forward(vec3()));
              } else {
                setMark(q, player.ultEl);
              }
            }
          }
        }

        if (k.blast) {
          const q = abilityKit.at(2.4, 0.05);
          fx.nova(q, { element: 'hielo', r: 2.4 + c, dur: 0.35 });
          fx.burst('stone', q, null, 0.7);

          if (c > 0.5) {
            damageArea({
              pos: q,
              r: 2.4 + c,
              dmg: k.dmg * 0.5 * m,
              basic: true,
              knock: 4,
            });
          }
        }

        if (k.wave) {
          fireProjectile({
            kind: 'waveHeavy',
            pos: abilityKit.at(1.3, 1),
            dir: forward(vec3()),
            speed: 17,
            dmg: k.wave * m,
            r: 0.5,
            w: 1.1 + c * 0.5,
            range: 8 + c * 7,
            pierce: 12,
            heavy: true,
            basic: true,
            knock: 7,
            stagger: 0.6,
          });
          sfx('wave', player.pos, { pitch: 0.75 });
        }

        shake(0.2 + c * 0.15);
        game.hero.setSwordGlow(0);
      },
    });
    game.hero.setSwordGlow(1);
  },
  dash() {
    const k = CFG.dash;
    const co =
      CUERPO[game.heroId].dash *
      (hasRelic('ligera') ? 0.7 : 1) *
      (1 - player.gear.dash) *
      (1 - PASO.a * oficio('a'));

    if (game.dashCooldown > 0) {
      return denyCommand('dash');
    }

    if (player.sta < co && !options.noCooldown) {
      if (!(player._av > game.realTime)) {
        player._av = game.realTime + 2;
        ui.toast('Sin aliento: espera a que vuelva la barra gris');
      }

      sfx('ui_click');
      return denyCommand('dash');
    }

    game.dashCooldown = options.noCooldown ? 0 : k.cd;
    spendStamina(co);
    player.esquivas = (player.esquivas || 0) + 1;
    const m = moveDir(vec3());

    if (m.lengthSq() < 0.01) {
      forward(m);
    }

    player.ry = Math.atan2(m.x, m.z);
    player.iframes = k.time + 0.1;
    sfx('dash');
    fx.burst('dust', tmp.copy(player.pos).setY(0.1), m, 1);
    startAction('dash', { dashDir: m, ghosts: 0, end: k.time, fade: 0.03 });
  },
};

export const canAct = () =>
  player.alive &&
  game.started &&
  (!player.act || player.act.charge || (!player.act.lock && player.act.t >= player.act.et));

const canCancel = () =>
  player.alive &&
  game.started &&
  player.act &&
  !player.act.lock &&
  player.act.name !== 'dash' &&
  !player.act.rush &&
  (player.act.fired || player.act.t < player.act.ht * 0.7 || player.act.charge);

export function requestCommand(c) {
  if (game.started && player.alive) {
    game.buffered = { c, t: 0.28 };
  }
}

export function flushCommandBuffer(rdt) {
  if (!game.buffered) {
    return;
  }

  game.buffered.t -= rdt;
  const c = game.buffered.c;

  if (c === 'light' && player.lightCd > 0) {
    // guarda el clic: sale en cuanto pasa la espera
    if (game.buffered.t <= 0) {
      game.buffered = null;
    }

    return;
  }

  if (canAct() || (c === 'dash' && canCancel())) {
    game.buffered = null;
    player.blocking = false;
    player.parryT = 0;
    game.hero.setShieldGlow?.(0);

    if (c !== 'heavyStart') {
      game.hero.setSwordGlow(0);
    }

    commands[c]();
  } else if (game.buffered.t <= 0) {
    game.buffered = null;
  }
}
