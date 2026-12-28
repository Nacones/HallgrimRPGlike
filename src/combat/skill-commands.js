// Órdenes de las habilidades: coste, recarga, infusión de otro elemento y remates. Las añade a `commands`.
import { vec3 } from '../core/math.js';
import { options } from '../core/config.js';
import { cooldowns, forward, game, player, talents } from '../core/state.js';
import { fx, room } from '../core/engine.js';
import { abilityKit } from './ability-kit.js';
import { denyCommand, startAction } from './actions.js';
import { heal } from './areas.js';
import { commands } from './commands.js';
import { EL, ELS } from './elements.js';
import { braided, hasRelic, pulseCost } from './pulse.js';
import { PULSO } from './resources.js';
import { perkOnCast } from './set-perks.js';
import { SKILLS } from './skills.js';
import { fourOn, runFour } from './set-skills.js';
import { doorPower, keepsVigil } from './vigil.js';
import { MAESTRIA, PASO } from './talent-tree.js';
import { oficio } from './craft.js';
import { duoOn } from './duos.js';
import { soulCast, soulRune } from './ultimate-rules.js';
import { faceAim } from './targeting.js';
import { elementColor, sfx } from '../core/feedback.js';
import { ui } from '../ui/interface.js';

/** traduce el elemento de una habilidad al que el jugador le puso en Talentos: daño, efectos y zonas */
const ZONE_BY_ELEMENT = {
  fuego: 'lava',
  hielo: 'frost',
  rayo: 'storm',
  tierra: 'roots',
  sombra: 'curse',
  luz: 'sanctuary',
};

const ELEMENT_BY_COLOR = { 0xff6a1f: 'fuego' };

const infusedKits = {};

function infuseKit(base, el, k = 1) {
  if (base === el && k === 1) {
    return abilityKit;
  }

  const id = base + el + k;

  if (infusedKits[id]) {
    return infusedKits[id];
  }

  const M = (o) =>
    o === base
      ? el
      : typeof o === 'number' && ELEMENT_BY_COLOR[o] === base
        ? EL[el].color
        : o && typeof o === 'object' && Object.getPrototypeOf(o) === Object.prototype
          ? {
              ...o,
              ...(o.el === base && { el }),
              ...(o.element === base && { element: el }),
              ...(k !== 1 && typeof o.dmg === 'number' && { dmg: o.dmg * k }),
              ...(k !== 1 && typeof o.dps === 'number' && { dps: o.dps * k }),
            }
          : o;
  const wrap = (T) =>
    new Proxy(T, {
      get(t, k) {
        const f = t[k];
        return typeof f === 'function'
          ? (...a) => {
              if (k === 'zone' && /^(lava|burn|frost)$/.test(a[0])) {
                a[0] = ZONE_BY_ELEMENT[el];
              }

              return f.apply(t, a.map(M));
            }
          : f;
      },
    });
  const fxP = wrap(fx);
  return (infusedKits[id] = new Proxy(wrap(abilityKit), {
    get(t, k) {
      return k === 'fx' ? fxP : t[k];
    },
  }));
}

const finishers = {
  fuego() {
    player.ascua = game.time + 4;
  },
  hielo() {
    abilityKit.barrier(player.maxHp * 0.1);
  },
  rayo() {
    for (const e of ELS) {
      if (e !== 'rayo') {
        cooldowns[game.heroId][e] = Math.max(0, cooldowns[game.heroId][e] - 1);
      }
    }
  },
  tierra() {
    heal(player.maxHp * 0.06);
  },
  sombra() {
    abilityKit.stealth(1);
  },
  luz() {
    player.sta = player.staMax;
    heal(player.maxHp * 0.05);
  },
};

for (const sl of ELS) {
  commands[sl] = () => {
    const s = SKILLS[game.heroId][sl];

    if (!s) {
      return;
    }

    const c = cooldowns[game.heroId];
    const T = talents[game.heroId][sl];
    // la puerta siempre es de sombra y de luz
    const el = s.ult ? sl : T.el;

    if (game.run?.locked?.(game.heroId, sl)) {
      ui.toast('Aún no conoces ' + s.name + '. La guarda el usurero');
      return denyCommand(sl);
    }

    if (player.bowOut) {
      ui.toast('El arco aún vuela: espera a que vuelva');
      return denyCommand(sl);
    }

    if (player.mute > 0) {
      ui.toast('Te quitaron la palabra');
      return denyCommand(sl);
    }

    if (c[sl] > 0 || (s.needShield && !player.shield)) {
      return denyCommand(sl);
    }

    const pu = options.noCooldown ? 0 : pulseCost(sl, el);
    const power = s.ult ? doorPower() : 1;

    if (keepsVigil() && player.pulso < pu) {
      if (!(player._av > game.realTime)) {
        player._av = game.realTime + 2.5;
        ui.toast(
          s.ult
            ? 'La puerta pide seis velas; con doce se abre del todo'
            : `Faltan velas para ${s.name}: golpea, o esquiva en el último instante`,
        );
      }

      ui.vigil?.deny(sl);
      sfx('ui_click');
      return denyCommand(sl);
    }

    if (player.pulso < pu) {
      const f = pu - player.pulso;
      const blood = f * (oficio('m') ? 0.675 : 0.9);

      if (game.heroId === 'brujo' && player.hp > blood + 8) {
        abilityKit.blood(blood);
        player.pulso = 0;
      } else {
        if (!(player._av > game.realTime)) {
          player._av = game.realTime + 2.5;
          ui.toast(
            game.heroId === 'brujo'
              ? 'Sin pulso ni sangre que dar'
              : 'Sin pulso: golpea, para golpes o combina dos elementos',
          );
        }

        sfx('ui_click');
        return denyCommand(sl);
      }
    } else {
      player.pulso -= pu;
    }

    const freed = braided(el);
    player.serie.push(el);

    if (player.serie.length > 2) {
      player.serie.shift();
    }

    if (!pu && hasRelic('trenza') && (!keepsVigil() || freed)) {
      player.serie.length = 0;
    }

    player.ultEl = el;
    player.dones = (player.dones || 0) + 1;
    faceAim();
    const rk = (n) => game.run?.rango?.(game.heroId, sl, n) || 0;
    c[sl] = options.noCooldown
      ? 0
      : s.cd *
        PULSO.recarga *
        (hasRelic('cuerda') ? 0.8 : 1) *
        (1 - player.gear.cd) *
        (1 - PASO.r * rk('r'));

    if (rk('m') && !s.ult) {
      finishers[sl]();
    }

    perkOnCast(el);
    let duo = s.ult ? null : duoOn(sl);
    soulCast();
    ui.flashSkill(sl);
    sfx('cast_' + el);
    room.react?.(player.pos, el, 0.7);
    game.hero.setSwordGlow(1);

    if (game.heroId === 'brujo' || game.heroId === 'sacerdote' || game.heroId === 'mago') {
      fx.castHand?.(abilityKit.hand(), el);
    }

    game.heat = 1;
    const charged = game.heroId === 'mago' && player.runes >= 3;
    const fz =
      (1 + PASO.p * rk('p') + (rk('1') && rk('2') ? MAESTRIA : 0)) *
      (charged ? 1 + 0.06 * oficio('c') : 1);
    const X = infuseKit(sl, el, +fz.toFixed(4));
    const S = {
      v: T.v || 0,
      emp: charged,
      el,
      k: power,
      rank: rk,
      four: fourOn(sl),
    };

    // Tengu: el primer paso deja la recarga abierta para otro
    if (S.four && game.heroId === 'picaro' && sl === 'rayo') {
      if (player.paso2 > game.time) {
        player.paso2 = 0;
      } else {
        player.paso2 = game.time + 2.5;
        c[sl] = Math.min(c[sl], 0.3);
      }
    }

    if (S.emp) {
      soulRune(2);
      player.runes = 0;
      fx.nova(player.pos.clone().setY(0.04), {
        element: el,
        r: 2.2,
        dur: 0.35,
      });
      sfx('fury_max', player.pos, { vol: 0.5, pitch: 1.3 });
    }

    if (s.rush) {
      game.hero.setShieldGlow?.(1);
      sfx('shieldrush');
      const ro = { ...s.rushOpts(S.v), el };
      ro.dmg *= fz;

      if (ro.end) {
        ro.end *= fz;
      }

      if (ro.bar) {
        abilityKit.barrier(ro.bar);
        abilityKit.fury(4);
      }

      duo?.();

      if (S.four) {
        runFour(X, sl, 0, S);
      }

      startAction('sk_' + sl, {
        loop: true,
        rush: ro,
        skill: el,
        dir: forward(vec3()),
        hitSet: new Set(),
        dustT: 0,
        fade: 0.05,
      });
      return;
    }

    if (s.ult) {
      ui.vigil?.cast(power);
      player.puertas = (player.puertas || 0) + 1;
    }

    const id = game.heroId;
    startAction(s.clip || 'sk_' + sl, {
      // nada la corta hasta que sale el alba
      ...(s.ult && { lock: true, speed: power < 1 ? 1.15 : 1 }),
      skill: el,
      // el molino corta durante todas sus vueltas
      ...(game.basic.bow && sl === 'hielo' && { lt: 0.72 }),
      trail:
        (game.basic.bow && sl !== 'hielo' && sl !== 'sombra') ||
        id === 'brujo' ||
        id === 'mago' ||
        s.ult ||
        (id === 'guerrero' && (sl === 'rayo' || sl === 'tierra'))
          ? 0
          : elementColor(el),
      hit(i) {
        s.run(X, i, S);
        duo?.();
        duo = null;

        if (S.four) {
          runFour(X, sl, i, S);
        }
      },
    });
    s.start?.(X, S);
  };
}
