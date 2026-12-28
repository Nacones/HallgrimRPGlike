// Lo que hace cada dúo al salir. Las reglas y los textos están en duo-rules.js.
import { game, player } from '../core/state.js';
import { fx } from '../core/engine.js';
import { sfx, shake, toScreen } from '../core/feedback.js';
import { ui } from '../ui/interface.js';
import { abilityKit } from './ability-kit.js';
import { DUO, duoOf } from './duo-rules.js';

/** los golpes de un dúo no encadenan más estallidos: ya son el premio de haber mezclado */
const G = Object.create(abilityKit);

for (const k of ['area', 'shot', 'line', 'wave']) {
  G[k] = (o) => abilityKit[k]({ ...o, noReact: true });
}

G.hurt = (e, dmg, o) => abilityKit.hurt(e, dmg, { ...o, noReact: true });

const TAU = Math.PI * 2;
const dirOf = (a) => player.pos.clone().set(Math.sin(a), 0, Math.cos(a));
const ring = (p, r, a) => p.clone().addScaledVector(dirOf(a), r).setY(0.03);

const strike = (p, el, dmg, r = 1.8, scale = 1, status) => {
  fx.strike(p, { element: el, scale });
  G.area({ pos: p, r, dmg, el, heavy: true, stagger: 0.7, status });
  sfx('thunder', p, { vol: 0.5 });
  shake(0.18);
};

const geysers = (from, d, el, n, gap, dmg, wait = 0) => {
  for (let k = 0; k < n; k++) {
    const q = from.clone().addScaledVector(d, 1.4 + k * gap);
    G.after(wait + k * 0.09, () => {
      fx.geyser?.(q, { element: el, scale: 1 });
      G.area({ pos: q, r: 1.6, dmg, el, heavy: true, launch: 4 });
      sfx('geyser', q, { vol: 0.4 });
    });
  }
};

const DO = {
  Alud() {
    const p = G.at(1);
    const d = G.fwd();
    fx.spikes(p, d, { element: 'hielo', len: 10 });
    G.line({
      from: p,
      dir: d,
      len: 11,
      w: 2.4,
      speed: 16,
      dmg: 95,
      el: 'hielo',
      heavy: true,
      launch: 5,
      status: ['freeze', 1.2],
    });
    geysers(p, d, 'tierra', 5, 2, 38, 0.1);
    sfx('icewall', p);
  },
  'Tormenta Negra'() {
    const p = G.pos();

    for (let i = 0; i < 6; i++) {
      G.after(0.15 + i * 0.1, () =>
        strike(ring(p, 5 - i * 0.6, i * 2.4), i % 2 ? 'sombra' : 'rayo', 48, 1.9, 1, ['stun', 0.5]),
      );
    }
  },
  'Sol de Forja'() {
    const p = G.pos().setY(0.05);
    fx.nova(p, { element: 'fuego', r: 5, dur: 0.6 });
    G.wave({ pos: p, r: 5, dur: 0.35, dmg: 85, el: 'fuego', heavy: true, knock: 7 });

    for (let i = 0; i < 6; i++) {
      G.zone('burn', ring(p, 3.6, (i / 6) * TAU), { r: 1.4, dur: 3.5, el: 'fuego', dps: 14 });
    }

    G.barrier(40);
  },
  'Bosque en Llamas'() {
    const p = G.at(0.5);

    for (const o of [-0.35, 0, 0.35]) {
      geysers(p, dirOf(G.ry() + o), 'fuego', 5, 2, 42, Math.abs(o) * 0.3);
    }
  },
  'Aurora Boreal'() {
    for (let i = 0; i < 7; i++) {
      G.shot({
        kind: 'shard',
        el: i % 2 ? 'luz' : 'hielo',
        pos: G.at(0.9, 1.3),
        dir: dirOf(G.ry() + (i - 3) * 0.17),
        speed: 27,
        dmg: 42,
        range: 16,
        pierce: 4,
        r: 0.35,
        status: ['slow', 2],
      });
    }
  },
  'Nube de Cuervos'() {
    for (let i = 0; i < 6; i++) {
      G.shot({
        kind: 'raven',
        el: 'rayo',
        pos: G.pos().setY(1.6),
        dir: dirOf((i / 6) * TAU),
        speed: 12,
        dmg: 17,
        range: 30,
        pierce: 4,
        home: 7,
        rehit: 0.55,
        r: 0.4,
        knock: 1,
        onHit(s, e) {
          const n = G.near(e.pos, 4, [e])[0];

          if (n) {
            G.bolt(G.mid(e), G.mid(n), 'rayo');
            G.hurt(n, 8, { el: 'rayo', shared: true, noReact: true });
          }
        },
      });
    }

    sfx('raven', G.pos());
  },
  Campanario() {
    const p = G.aimPoint(12);

    for (let i = 0; i < 4; i++) {
      G.after(0.25 + i * 0.11, () => strike(ring(p, 2.8, (i / 4) * TAU), 'rayo', 40, 1.8, 1.1));
    }

    G.after(0.85, () => strike(p.clone().setY(0.03), 'luz', 85, 2.8, 1.8, ['stun', 1]));
  },
  Vidriera() {
    const p = G.pos();
    G.ring(p, 12, (d) =>
      G.shot({
        kind: 'shard',
        el: 'hielo',
        pos: p.clone().addScaledVector(d, 0.6).setY(1.1),
        dir: d,
        speed: 22,
        dmg: 36,
        range: 11,
        pierce: 3,
        r: 0.32,
        status: ['slow', 2],
      }),
    );
    G.heal(25);
    sfx('shatter', p);
  },
  Procesión() {
    const p = G.pos().setY(0.05);

    for (let i = 0; i < 3; i++) {
      G.after(0.2 + i * 0.4, () => {
        fx.nova(p, { element: 'luz', r: 4 + i * 1.6, dur: 0.5 });
        G.wave({ pos: p, r: 4 + i * 1.6, dur: 0.35, dmg: 36, el: 'luz', knock: 4 });
        sfx('zone_luz', p, { vol: 0.5 });
      });
    }
  },
  'Fuego Fatuo'() {
    for (let i = 0; i < 5; i++) {
      G.shot({
        kind: 'soul',
        el: 'fuego',
        pos: G.at(0.6, 1.4),
        dir: dirOf(G.ry() + (i - 2) * 0.6),
        speed: 11,
        dmg: 26,
        range: 30,
        pierce: 2,
        home: 7,
        rehit: 0.5,
        r: 0.5,
        knock: 0.5,
        onHit(s, e) {
          G.drain(e, 5);
        },
      });
    }
  },
  Garganta() {
    const p = G.aimPoint(12).setY(0.03);

    for (const [t, a] of [
      [0.7, 0],
      [1.5, 1.57],
    ]) {
      G.after(t, () => {
        fx.jaws?.(p, dirOf(a), { element: 'sombra', r: 3.6 });
        sfx('jaws', p);
        G.after(0.3, () => {
          G.area({ pos: p, r: 3.6, dmg: 62, el: 'tierra', heavy: true, knock: 0 });
          shake(0.35);
        });
      });
    }
  },
  'Mal de Ojo'() {
    G.near(G.pos(), 13)
      .slice(0, 8)
      .forEach((e, i) =>
        G.after(0.1 + i * 0.06, () => {
          if (!e.dead) {
            G.bolt(G.hand(), G.mid(e), 'sombra');
            G.hurt(e, 46, { el: 'sombra', stagger: 0.5 });
            G.status(e, 'curse', 4);
          }
        }),
      );
  },
  'Lluvia de Brasas'() {
    const p = G.pos();
    G.ring(p, 14, (d) =>
      G.shot({
        kind: 'frostDagger',
        el: 'fuego',
        pos: p.clone().addScaledVector(d, 0.5).setY(1.1),
        dir: d,
        speed: 21,
        dmg: 30,
        range: 9,
        pierce: 2,
        r: 0.28,
      }),
    );
    sfx('dagger', p);
  },
  'Siete Pasos'() {
    const L = G.near(G.pos(), 8);

    for (let i = 0; i < 7 && L.length; i++) {
      G.after(0.12 + i * 0.08, () => {
        const e = L[i % L.length];

        if (e.dead) {
          return;
        }

        const d = dirOf(i * 2.4);
        const c = G.mid(e);
        G.bolt(c.clone().addScaledVector(d, -1.8), c.clone().addScaledVector(d, 1.8), 'rayo');
        fx.burst('ash', c, d, 0.6);
        G.hurt(e, 34, { el: 'sombra', dir: d, knock: 0.5, stagger: 0.4 });
        sfx('swing_light', e.pos, { pitch: 1 + i * 0.06 });
      });
    }
  },
  'Campo de Espejos'() {
    const p = G.pos();

    for (let i = 0; i < 6; i++) {
      G.after(0.15 + i * 0.07, () =>
        strike(ring(p, 3.2, (i / 6) * TAU), 'luz', 36, 1.8, 0.8, ['blind', 2.5]),
      );
    }
  },
  'Niebla de Vapor'() {
    const p = G.aimPoint(13).setY(0.03);
    G.after(0.9, () => {
      fx.nova(p, { element: 'hielo', r: 4.6, dur: 0.6 });
      G.zone('frost', p, { r: 4.2, dur: 5, el: 'hielo', dps: 16, slow: true });
      G.tick(5, 0.6, () => {
        fx.burst('ash', p.clone().setY(0.6), null, 1.6);

        for (const e of G.near(p, 4.2)) {
          G.status(e, 'blind', 1);
          G.hurt(e, 9, { el: 'fuego', dot: true, noReact: true });
        }
      });
    });
  },
  'Cielo Caído'() {
    const p = G.aimPoint(12);

    for (let i = 0; i < 4; i++) {
      const q = ring(p, 2.4, (i / 4) * TAU + 0.6);
      G.after(i * 0.16, () => {
        fx.meteor(q, { delay: 0.5, scale: 0.7 });
        G.after(0.5, () => {
          G.area({ pos: q, r: 2, dmg: 52, el: 'tierra', heavy: true, launch: 4 });
          fx.nova(q, { element: 'rayo', r: 2, dur: 0.3 });
          sfx('rocks', q);
        });
      });
    }
  },
  'Hora Doble'() {
    const from = (player.hora || G.pos()).clone().setY(1.2);
    const to = G.aimPoint(14);
    const d = to.clone().sub(from).setY(0).normalize();
    fx.burst('ash', from, null, 1.4);

    for (let i = 0; i < 5; i++) {
      G.after(0.15 + i * 0.14, () => {
        G.bolt(from.clone(), from.clone().addScaledVector(d, 15), 'luz');
        G.lineHit(from.clone().setY(0), d, 15, 1.2, { dmg: 26, el: 'luz', knock: 0.5 });
      });
    }
  },
};

let last = null;
let at = -9;
const rest = {};

/** se llama con cada habilidad lanzada, antes de que golpee. Devuelve lo que habrá que soltar, o null */
export function duoOn(slot) {
  const d = game.time - at < DUO.window ? duoOf(game.heroId, last, slot) : null;

  // la hora doble dispara desde donde estaba el mago al saltar
  if (slot === 'sombra') {
    player.hora = player.pos.clone();
  }

  last = slot;
  at = game.time;

  if (!d || rest[d[2]] > game.realTime) {
    return null;
  }

  rest[d[2]] = game.realTime + DUO.rest;
  last = null;
  return () => {
    const s = toScreen(player.pos.clone().setY(2.7));
    ui.damage(s.x, s.y, d[2].toUpperCase(), 'parry');
    sfx('fury_max', player.pos, { vol: 0.6 });
    fx.ring(player.pos.clone().setY(0.05), { color: 0xffe2a6, r0: 0.5, r1: 3, dur: 0.4 });
    DO[d[2]]();
  };
}

export const DUO_NAMES = Object.keys(DO);
