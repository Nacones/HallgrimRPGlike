// Daño a los enemigos: ventajas, críticos, costras, marcas y reacciones.
import { randomBetween } from '../core/math.js';
import { options } from '../core/config.js';
import { damageLog, enemies, game, player } from '../core/state.js';
import { tmp, tmp2, tmp3 } from '../core/scratch.js';
import { fx } from '../core/engine.js';
import { abilityKit } from './ability-kit.js';
import { startAction } from './actions.js';
import { runAfter } from './areas.js';
import { EL, effect, reactionOf } from './elements.js';
import { CRIT_PER_FURY, applyPassive } from './passives.js';
import { damageShell, hasRelic, shieldEl } from './pulse.js';
import { throughShield } from './shield-rules.js';
import { PASO } from './talent-tree.js';
import { oficio } from './craft.js';
import { triggerReaction } from './reactions.js';
import { holdBlow } from './stillness.js';
import { soulHit } from './ultimate-rules.js';
import { perkOnHit } from './set-perks.js';
import { applyBurn, applyStatus, setMark } from './statuses.js';
import { bodyCenter, elementColor, hitStop, sfx, shake, toScreen } from '../core/feedback.js';
import { enemyContext } from '../enemies/enemy-context.js';
import { dropMark } from '../enemies/spawner.js';
import { ui } from '../ui/interface.js';

/** equilibrio por clase: [básicos, habilidades]. Los básicos sostienen el combate; una habilidad debe valer 3-4 s de básicos */
const DAMAGE_TUNING = {
  guerrero: [0.62, 1.65],
  cazador: [0.66, 1.45],
  sacerdote: [1.08, 2.05],
  brujo: [0.92, 1.45],
  picaro: [0.62, 1.2],
  mago: [1.05, 1.8],
};

export function damageEnemy(e, dmg, o = {}) {
  if (!e || e.dead || e.removed || e.off || (e.state === 'spawn' && e.stateT < 0.25)) {
    return 0;
  }

  if (e.ward && !o.pierceWard) {
    if (!(e._wt > game.time)) {
      e._wt = game.time + 0.35;
      const q = toScreen(tmp.set(e.pos.x, (e.height || 1.8) + 0.3, e.pos.z));
      ui.damage(q.x, q.y, 'INMUNE', 'bloqueo');
      fx.burst('shieldHit', bodyCenter(e, tmp2), o.dir || null, 0.7);
      sfx('resist', e.pos, { vol: 0.6 });
    }

    e.onWard?.(o);
    return 0;
  }

  // con el mundo quieto, el golpe espera
  if (holdBlow(e, dmg, o)) {
    return dmg;
  }

  // con escudo elemental solo entra su mismo elemento
  const shell = e.costra > 0 ? throughShield(shieldEl(e), o) : null;

  if (shell && !shell.dmg) {
    if (!o.dot && !o.shared && !(e._et > game.time)) {
      e._et = game.time + 0.4;
      const q = toScreen(tmp.set(e.pos.x, (e.height || 1.8) + 0.3, e.pos.z));
      ui.damage(q.x, q.y, `SOLO ${EL[shieldEl(e)].label.toUpperCase()}`, 'bloqueo');
      fx.burst('shieldHit', bodyCenter(e, tmp2), o.dir || null, 0.7);
      sfx('resist', e.pos, { vol: 0.6 });
    }

    return 0;
  }

  // su propio elemento, que sin escudo resistiría, aquí es justo lo que hace falta
  const eff = shell && o.el ? Math.max(1, effect(o.el, e.element)) : effect(o.el, e.element);
  const st = e.status || {};
  dmg *= eff;

  if (enemyContext.zonaDmg) {
    dmg *= enemyContext.zonaDmg(e);
  }

  // un marcado de piedra protege a los suyos
  if (e._muro > game.time) {
    dmg *= 0.4;
  }

  if (!o.shared) {
    dmg *=
      player.pow *
      player.dmgB *
      (1 + (player.gear.elems?.[o.el] || 0)) *
      (o.basic ? 1 + PASO.b * oficio('b') : 1) *
      (game.time < player.ascua ? 1.15 : 1) *
      (o.el ? DAMAGE_TUNING[game.heroId][1] : o.poison ? 1 : DAMAGE_TUNING[game.heroId][0]);
  }

  let crit = !!o.crit;

  if (o.rx) {
    dmg *= 1.2 + (game.run?.active ? game.run.vigor * 0.05 : 0.25);
  }

  if (hasRelic('filo') && !o.shared) {
    dmg *= 1.3;
  }

  if (hasRelic('clavo') && e.hp < e.maxHp / 3) {
    dmg *= 1.25;
  }

  if (hasRelic('obolo')) {
    dmg *= 1 + 0.04 * Math.min(5, Math.floor(game.run.gold / 100));
  }

  if (e.costra > 0) {
    damageShell(e, shell.chip);

    if (e.costra > 0) {
      dmg *= shell.dmg;
    }
  }

  if (!o.dot) {
    if (player.crit > 0 && !o.noCrit) {
      crit = true;
      dmg *= 2.2;
    } else if (e._expose > game.time) {
      crit = true;
      dmg *= 1.9;
      e._expose = 0;
    } else if (
      !o.noCrit &&
      Math.random() < player.gear.crit + (game.heroId === 'cazador' ? 0.03 * oficio('c') : 0)
    ) {
      crit = true;
      dmg *= 1.9;
    } else if (game.heroId === 'picaro' && o.melee && Math.random() < 0.2) {
      crit = true;
      dmg *= 1.8;
    } else if (
      game.heroId === 'guerrero' &&
      !o.noCrit &&
      player.fury > 0 &&
      Math.random() < player.fury * CRIT_PER_FURY
    ) {
      crit = true;
      dmg *= 2;
    }

    if (e.exposed > 0) {
      dmg *= 1.35;
    }

    if (st.freeze > 0 && o.heavy) {
      dmg *= 1.7;
      crit = true;
      fx.burst('ice', bodyCenter(e, tmp), o.dir || null, 1.4);
      sfx('shatter', e.pos);
      e.applyStatus?.('freeze', 0);
    }

    if (e.state === 'stun') {
      dmg *= 1.3;
    }
  }

  dmg = Math.max(1, Math.round(dmg * randomBetween(0.93, 1.07)));
  bodyCenter(e, tmp2);
  const dir = o.dir || tmp3.copy(e.pos).sub(player.pos).setY(0).normalize();
  const r = e.hit({
    dmg,
    dir,
    knock: o.knock ?? (o.dot ? 0 : 2.5),
    stagger: o.dot ? 0 : (o.stagger ?? 0.28),
    heavy: !!o.heavy && !o.dot,
    point: tmp2.clone(),
    kind: o.kind || 'sword',
    element: o.el,
    launch: o.launch || 0,
  });

  if (r && (r.dodged || r.parried)) {
    const q = toScreen(tmp.set(e.pos.x, (e.height || 1.8) + 0.25, e.pos.z));
    ui.damage(q.x, q.y, r.parried ? 'PARADA' : 'ESQUIVA', 'bloqueo');

    if (r.parried && player.alive && !player.act?.lock) {
      shake(0.5);
      hitStop(0.08);
      player.push.addScaledVector(dir, -7);
      startAction('hurt', { lock: true, speed: 0.6 });
      player.iframes = 0.12;
    }

    return 0;
  }

  if (r && r.blocked) {
    const q = toScreen(tmp.set(e.pos.x, (e.height || 1.8) + 0.2, e.pos.z));
    ui.damage(q.x, q.y, 'BLOQUEO', 'bloqueo');
    fx.burst('shieldHit', tmp2, dir, 0.8);
    sfx('block', e.pos);
    return 0;
  }

  damageLog.push([game.time, dmg]);
  game.heat = 1;

  if (!o.dot && !o.shared) {
    applyPassive(e, dmg, o, dir);
  }

  if (!o.dot) {
    player.golpes++;
    player.combo++;
    player.comboT = 2.4;
    ui.combo(player.combo);
  }

  const s = toScreen(
    tmp.set(e.pos.x + randomBetween(-0.2, 0.2), (e.height || 1.8) + 0.15, e.pos.z),
  );
  ui.damage(
    s.x,
    s.y,
    dmg,
    o.poison
      ? 'veneno'
      : crit
        ? 'crit'
        : eff > 1
          ? 'eficaz'
          : eff < 1
            ? 'resiste'
            : o.heavy
              ? 'heavy'
              : 'light',
    o.el ? '#' + elementColor(o.el).toString(16).padStart(6, '0') : undefined,
  );

  if (!o.dot) {
    if (options.gore) {
      fx.burst('blood', tmp2, dir, o.heavy ? 1.3 : 0.85);
    }

    fx.burst('sparks', tmp2, dir, 0.45);
    sfx(o.el ? 'impact_' + o.el : o.heavy ? 'hit_heavy' : 'hit_flesh', e.pos, {
      pitch: randomBetween(0.92, 1.1),
      vol: o.quiet ? 0.4 : 0.9,
    });

    if (o.el && !o.quiet) {
      sfx('hit_flesh', e.pos, { vol: 0.5 });
    }

    if (crit) {
      sfx('crit', e.pos, { vol: 0.7 });
    } else if (eff < 1) {
      sfx('resist', e.pos, { vol: 0.5 });
    }
  }

  if (o.status) {
    applyStatus(e, o.status[0], o.status[1]);
  }

  if (o.expose) {
    e._expose = game.time + o.expose;
  }

  if (o.el === 'fuego' && !o.dot) {
    applyBurn(e, 2.5, 5);
  }

  soulHit(e, o);

  // Nadie Estuvo Aquí: la cuenta de Sigrun mientras no la ven
  if (!o.shared) {
    game.nadie?.(e, dmg);
  }

  if (o.el && !o.shared) {
    perkOnHit(e, dmg, o.el, o.dot, damageEnemy);
  }

  if (o.leech) {
    abilityKit.drain(e, dmg * o.leech);
  }

  if (st.curse > 0 && !o.shared) {
    let n = 0;

    for (const q of enemies) {
      if (q !== e && !q.dead && q.status?.curse > 0 && n++ < 8) {
        damageEnemy(q, dmg * 0.45, {
          el: null,
          dot: true,
          shared: true,
          noReact: true,
        });
      }
    }
  }

  const killed = !!(r && r.killed) || e.dead;

  if (o.el && !killed && !o.noMark) {
    const m = e.mark;
    const re = !o.noReact && !o.dot && !(e._rcd > game.time) && reactionOf(m, o.el);

    if (re) {
      setMark(e, null);
      e._rcd = game.time + 0.5;
      triggerReaction(re, e, dmg, dir, o.el);
    } else if (!m || m === o.el || !o.dot) {
      setMark(e, o.el);
    }
  }

  if (killed && !e._kd) {
    e._kd = true;
    const y = e._pyre;

    if (y && y.until > game.time) {
      runAfter(0.12, () => y.fn(e.pos.clone().setY(0.05)));
    }

    game.run?.onKill?.(e);
  }

  if (killed) {
    if (!o.dot) {
      hitStop(o.heavy ? 0.07 : 0.04);
      shake(o.heavy ? 0.3 : 0.14);
    }

    dropMark(e);
    const m = e.mark;

    if (m && o.el && m !== o.el && !o.noReact && !o.dot) {
      const re = reactionOf(m, o.el);

      if (re) {
        triggerReaction(re, e, dmg, dir, o.el);
      }
    }
  }

  return dmg;
}

/** los golpes que esperaban con el mundo quieto vuelven a entrar por aquí */
game.settle = damageEnemy;
