// Vínculo: al combinar elementos se llena una carga y un compañero acude a rematar con el elemento que la completó.
import { TAU, vec3 } from '../core/math.js';
import { game, player, tasks } from '../core/state.js';
import { fighters, fx, room } from '../core/engine.js';
import { elementColor, hitStop, sfx, shake } from '../core/feedback.js';
import { collide } from '../player/movement.js';
import { abilityKit as kit } from './ability-kit.js';
import { heal } from './areas.js';
import { damageEnemy } from './damage.js';
import { enemiesNear } from './targeting.js';

/** quién responde a cada elemento; si es el campeón que juega, acude el siguiente */
const ANSWERS = {
  fuego: ['mago', 'sacerdote'],
  hielo: ['brujo', 'mago'],
  rayo: ['guerrero', 'mago'],
  tierra: ['cazador', 'guerrero'],
  sombra: ['picaro', 'brujo'],
  luz: ['sacerdote', 'cazador'],
};
const NAMES = {
  guerrero: 'Hallgrim',
  cazador: 'Ylva',
  sacerdote: 'Osvald',
  brujo: 'Morvane',
  picaro: 'Sigrun',
  mago: 'Eldrid',
};
const DEEDS = {
  fuego: 'El cielo arde',
  hielo: 'Todo se detiene',
  rayo: 'Cae la tormenta',
  tierra: 'La tierra muerde',
  sombra: 'Nadie lo ve venir',
  luz: 'Vuelve el alba',
};
const REST = { noReact: true, noMark: true, shared: true, noCrit: true };

export const bond = { charge: 0, need: 3, active: null, id: null, el: null };

const show = () =>
  game.panels?.bond?.({
    charge: bond.charge,
    need: bond.need,
    el: bond.el,
    name: bond.active ? NAMES[bond.id] : null,
    deed: bond.active ? DEEDS[bond.el] : null,
  });

export function resetBond() {
  bond.charge = 0;
  bond.el = null;
  bond.need = 3;
  show();
}

const power = () => (44 + (game.run?.level || 1) * 6) * (1 + (game.run?.bonds || 0) * 0.2);

/** ataques: `f` es el compañero, `c` el centro del grupo enemigo */
const DEED = {
  fuego(f, c, k) {
    fx.meteor(c, { delay: 0.45, scale: 1.35 });
    kit.after(0.45, () => {
      kit.boom(c, 4.4, { el: 'fuego', dmg: k * 1.5, ...REST, launch: 6 });
      kit.zone('lava', c, { r: 3, dur: 4, el: 'fuego', dps: k * 0.22 });
    });
  },
  hielo(f, c, k) {
    fx.nova(c, { element: 'hielo', r: 5, dur: 0.5 });

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const d = vec3(Math.sin(a), 0, Math.cos(a));
      kit.after(0.05 + i * 0.03, () => fx.spikes(c, d, { element: 'hielo', len: 4.6 }));
    }

    kit.area({ pos: c, r: 5, el: 'hielo', dmg: k * 1.1, status: ['freeze', 2.4], ...REST });
    sfx('shatter', c);
    shake(0.3);
  },
  rayo(f, c, k) {
    const L = enemiesNear(c, 8).slice(0, 7);

    for (let i = 0; i < Math.max(3, L.length); i++) {
      kit.after(i * 0.1, () => {
        const e = L[i % L.length];
        const p = (e ? e.pos : c).clone().setY(0.03);
        fx.strike(p, { element: 'rayo', scale: 1.25 });
        kit.area({ pos: p, r: 1.8, el: 'rayo', dmg: k * 0.8, status: ['stun', 1.2], ...REST });
        sfx('thunder', p, { vol: 0.6, pitch: 0.9 + i * 0.05 });
      });
    }
  },
  tierra(f, c, k) {
    const from = f.root.position.clone().setY(0.03);
    const d = c.clone().sub(from).setY(0);
    const len = Math.max(2.5, d.length());
    d.normalize();
    fx.fissure(from, d, { element: 'tierra', len: len + 1.5 });
    kit.after(0.26, () => {
      fx.jaws(c, d, { element: 'tierra', r: 3.4 });
      fx.geyser(c, { element: 'tierra', scale: 1.2 });
      kit.area({
        pos: c,
        r: 4.4,
        el: 'tierra',
        dmg: k * 1.4,
        heavy: true,
        launch: 7,
        status: ['root', 2.4],
        ...REST,
      });
      sfx('explosion', c, { pitch: 0.7 });
      shake(0.4);
    });
  },
  sombra(f, c, k) {
    const L = enemiesNear(c, 8).slice(0, 6);

    for (let i = 0; i < Math.max(4, L.length); i++) {
      kit.after(i * 0.17, () => {
        const e = L.filter((q) => !q.dead)[i % Math.max(1, L.filter((q) => !q.dead).length)];

        if (!e || !bond.active) {
          return;
        }

        const a = (e.ry || 0) + Math.PI + (i % 2 ? 0.7 : -0.7);
        const r = (e.radius || 0.5) + 0.8;
        fx.burst('ash', f.root.position.clone().setY(1), null, 1);
        f.root.position.set(e.pos.x + Math.sin(a) * r, 0, e.pos.z + Math.cos(a) * r);
        f.root.rotation.y = a + Math.PI;
        f.play(['light1', 'light2', 'light3'][i % 3], { speed: 1.7 });
        fx.impact(e.pos.clone().setY(1.1), null, { element: 'sombra', scale: 1.1 });
        damageEnemy(e, k * 0.75, { el: 'sombra', stagger: 0.5, knock: 1, ...REST });
        sfx('dagger', e.pos);
      });
    }
  },
  luz(f, c, k) {
    fx.strike(c, { element: 'luz', scale: 2.1 });
    fx.nova(c, { element: 'luz', r: 5.5, dur: 0.6 });
    kit.area({ pos: c, r: 5.5, el: 'luz', dmg: k * 1.15, knock: 7, status: ['blind', 3], ...REST });
    heal(player.maxHp * 0.15);
    kit.barrier(35);
    sfx('explosion', c, { pitch: 1.4, vol: 0.6 });
    shake(0.3);
  },
};

function centre(e) {
  const L = enemiesNear(e.pos, 5);
  const c = e.pos.clone();

  for (const q of L) {
    c.add(q.pos);
  }

  return c.multiplyScalar(1 / (L.length + 1)).setY(0.03);
}

/** la pelea se mueve mientras el compañero prepara el golpe: vuelve a buscar al grupo */
function aimAt(c) {
  const e = enemiesNear(c, 6)[0] || enemiesNear(player.pos, 11)[0];
  return e ? centre(e) : c;
}

function summon(el, e) {
  const id = ANSWERS[el].find((h) => h !== game.heroId && !fighters[h].root.visible);

  if (!id) {
    return false;
  }

  const f = fighters[id];
  let c = centre(e);
  // entra a un costado del campeón, a la vista de la cámara y sin tapar la pelea
  const to = Math.atan2(c.x - player.pos.x, c.z - player.pos.z);
  const side = Math.sin(to + 1.9) + Math.cos(to + 1.9) > 0 ? -1.9 : 1.9;
  const p = vec3(player.pos.x + Math.sin(to + side) * 2, 0, player.pos.z + Math.cos(to + side) * 2);
  collide(p, 0.45);
  const color = elementColor(el);
  f.reset();
  f.root.position.copy(p);
  f.root.rotation.y = Math.atan2(c.x - p.x, c.z - p.z);
  f.loco.vx = f.loco.vz = 0;
  f.setVisible(true, 1024);
  f.setAlpha(0);
  Object.assign(bond, { active: f, id, el, charge: 0 });
  const base = p.clone().setY(0.04);
  fx.swap(base, color);
  fx.pillar?.(base, { color, h: 5.5, dur: 0.9 });
  fx.ring(base, { color, r0: 0.3, r1: 3.4, dur: 0.6 });
  room.pulseLight(p.clone().setY(1.4), color, 26, 0.7);
  sfx('swap', p, { pitch: 0.8 });
  sfx('fury_max', p, { vol: 0.7 });
  hitStop(0.05);
  show();
  const clip = f.CLIPS['sk_' + el];
  const hit = clip.events?.find((q) => q.name === 'hit')?.t ?? clip.dur * 0.4;
  const START = 0.34;
  const END = Math.max(START + clip.dur, START + hit + (el === 'sombra' ? 1.35 : 0.8));
  let t = 0;
  let cast = false;
  let done = false;

  const leave = () => {
    if (bond.active !== f) {
      return;
    }

    bond.active = null;
    f.setAlpha(1);
    f.setDissolve(0);

    if (id !== game.heroId) {
      f.setVisible(false);
    }

    show();
  };

  f.play('swap');
  tasks.push({
    up(dt) {
      const before = t;
      t += dt;
      f.setAlpha(Math.min(1, t / 0.22));

      if (t < END) {
        f.flash(color, 0.22 + 0.5 * Math.max(0, 1 - t * 2.2));
      }

      if (before < START && t >= START) {
        const q = f.root.position;
        c = aimAt(c);
        f.root.rotation.y = Math.atan2(c.x - q.x, c.z - q.z);
        f.play('sk_' + el);
        fx.orbit?.(f.root, { element: el, r: 0.9, dur: hit + 0.3 });
      }

      if (!cast && t >= START + hit) {
        cast = true;
        fx.castHand?.(f.handPos('R', vec3()), el);
        c = aimAt(c);
        DEED[el](f, c, power());
      }

      f.update(dt, dt);

      if (!done && t > END) {
        done = true;
        fx.swap(f.root.position.clone().setY(0.04), color);
        sfx('swap', f.root.position, { vol: 0.5, pitch: 1.3 });
      }

      if (done) {
        const k = (t - END) / 0.35;
        f.setDissolve(Math.min(1, k));

        if (k >= 1) {
          leave();
          return false;
        }
      }

      return true;
    },
    end: leave,
  });
  return true;
}

/** cada reacción entre elementos suma una carga */
export function chargeBond(el, e) {
  if (!ANSWERS[el] || !e || game.run?.safe) {
    return;
  }

  // quien guarda los recuerdos de sus compañeros los llama antes
  bond.need = (game.run?.bonds || 0) >= 2 ? 2 : 3;
  bond.charge = Math.min(bond.need, bond.charge + 1);
  bond.el = el;

  if (bond.charge >= bond.need && !bond.active && !summon(el, e)) {
    bond.charge = bond.need - 1;
  }

  show();
}
