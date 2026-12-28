// Vínculo: al combinar elementos se llena una carga y un compañero acude a rematar con el elemento que la completó.
import { TAU, vec3 } from '../core/math.js';
import { game, player, tasks } from '../core/state.js';
import { fighters, fx, room } from '../core/engine.js';
import { elementColor, hitStop, sfx, shake } from '../core/feedback.js';
import { collide } from '../player/movement.js';
import { abilityKit as kit } from './ability-kit.js';
import { heal } from './areas.js';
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

export const bond = { charge: 0, need: 3, active: null, id: null, el: null, deed: null };

const show = () =>
  game.panels?.bond?.({
    charge: bond.charge,
    need: bond.need,
    el: bond.el,
    name: bond.active ? NAMES[bond.id] : null,
    deed: bond.active ? bond.deed || DEEDS[bond.el] : null,
  });

export function resetBond() {
  bond.charge = 0;
  bond.el = null;
  bond.need = 3;
  show();
}

const power = () => (44 + (game.run?.vigor || 1) * 6) * (1 + (game.run?.bonds || 0) * 0.2);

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
    // una sima los junta y siete lanzas de noche caen dentro
    kit.zone('blackhole', c, { r: 5, dur: 1.5, el: 'sombra', dps: k * 0.12, pull: 15 });
    sfx('teleport_dark', c);

    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const p = c
        .clone()
        .add(vec3(Math.sin(a) * (0.4 + i * 0.32), 0, Math.cos(a) * (0.4 + i * 0.32)));
      kit.after(0.3 + i * 0.13, () => {
        fx.strike(p, { element: 'sombra', scale: 0.85 });
        fx.spikes(p, vec3(Math.sin(a), 0, Math.cos(a)), { element: 'sombra', len: 1.6 });
        kit.area({ pos: p, r: 1.7, el: 'sombra', dmg: k * 0.3, ...REST });
      });
    }

    kit.after(1.5, () => {
      fx.nova(c, { element: 'sombra', r: 5, dur: 0.45 });
      kit.area({ pos: c, r: 4.6, el: 'sombra', dmg: k * 0.9, heavy: true, launch: 5, ...REST });
      sfx('explosion', c, { pitch: 0.6 });
      shake(0.35);
    });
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

/** primer conjuro: abre la pelea a distancia, siempre con su elemento */
const OPENING = {
  fuego: ['shard', 5, 15, 0.42],
  hielo: ['frostDagger', 9, 20, 0.24],
  rayo: ['shard', 6, 24, 0.34],
  tierra: ['rock', 3, 14, 0.6],
  sombra: ['soul', 5, 10, 0.4],
  luz: ['dawn', 3, 20, 0.6],
};

function opening(f, el, c, k) {
  const [kind, n, speed, dmg] = OPENING[el];
  const from = f.handPos('R', vec3());
  from.y = 1.2;
  const to = Math.atan2(c.x - from.x, c.z - from.z);
  const wide = n > 5 ? 0.13 : 0.2;

  for (let i = 0; i < n; i++) {
    const a = to + (i - (n - 1) / 2) * wide;
    kit.after(i * 0.045, () => {
      kit.shot({
        kind,
        el,
        pos: from.clone(),
        dir: vec3(Math.sin(a), 0, Math.cos(a)),
        speed,
        range: 14,
        r: 0.45,
        dmg: k * dmg,
        home: el === 'luz' ? 0 : 5,
        pierce: el === 'luz' ? 9 : 0,
        noShake: true,
        ...REST,
      });
    });
  }

  fx.nova(f.root.position.clone().setY(0.05), { element: el, r: 1.6, dur: 0.3 });
  sfx('impact_' + el, from);
}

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

  // dos conjuros seguidos: una andanada y después el grande
  const other = el === 'rayo' || el === 'luz' ? 'sk_fuego' : 'sk_rayo';
  const one = timing(id, other, 1.3);
  const two = timing(id, 'sk_' + el, 1);
  const START = 0.34;
  const SECOND = START + one.hit + Math.min(0.55, one.dur - one.hit);
  bond.charge = 0;
  enter({
    id,
    el,
    e,
    end: Math.max(SECOND + two.dur, SECOND + two.hit + (el === 'sombra' ? 1.7 : 0.9)),
    casts: [
      { at: START, ...one, fire: (f, c) => opening(f, el, c, power()) },
      { at: SECOND, ...two, fire: (f, c) => DEED[el](f, c, power()) },
    ],
  });
  return true;
}

const timing = (id, n, sp) => {
  const clip = fighters[id].CLIPS[n];
  return {
    n,
    sp,
    dur: clip.dur / sp,
    hit: (clip.events?.find((q) => q.name === 'hit')?.t ?? clip.dur * 0.4) / sp,
  };
};

/** ¿hay alguien acudiendo ahora mismo? */
export const attending = (id) => !!bond.active || fighters[id].root.visible;

/** un compañero entra, lanza una sola cosa (`fire`) y se va */
export function callFriend({ id, el, deed, e, stay, fire }) {
  const one = timing(id, 'sk_' + el, 0.9);
  enter({
    id,
    el,
    e,
    deed,
    end: 0.4 + one.hit + stay,
    casts: [{ at: 0.4, ...one, fire }],
  });
}

/** la llegada, los conjuros y la marcha de un compañero */
function enter({ id, el, e, deed = null, casts, end: END }) {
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
  Object.assign(bond, { active: f, id, el, deed });
  const base = p.clone().setY(0.04);
  fx.swap(base, color);
  fx.pillar?.(base, { color, h: 5.5, dur: 0.9 });
  fx.ring(base, { color, r0: 0.3, r1: 3.4, dur: 0.6 });
  room.pulseLight(p.clone().setY(1.4), color, 26, 0.7);
  sfx('swap', p, { pitch: 0.8 });
  sfx('fury_max', p, { vol: 0.7 });
  hitStop(0.05);
  show();
  let t = 0;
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

      for (const q of casts) {
        if (before < q.at && t >= q.at) {
          const at = f.root.position;
          c = aimAt(c);
          f.root.rotation.y = Math.atan2(c.x - at.x, c.z - at.z);
          f.play(q.n, { speed: q.sp });
          fx.orbit?.(f.root, { element: el, r: 0.9, dur: q.hit + 0.3 });
        }

        if (!q.done && t >= q.at + q.hit) {
          q.done = true;
          fx.castHand?.(f.handPos('R', vec3()), el);
          c = aimAt(c);
          q.fire(f, c);
        }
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
