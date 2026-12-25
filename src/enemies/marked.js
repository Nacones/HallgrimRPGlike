// Enemigos marcados: uno por oleada lleva una marca que cambia cómo hay que pelear toda la oleada.
import { game, player } from '../core/state.js';
import { randomBetween } from '../core/math.js';
import { fx } from '../core/engine.js';
import { sfx, shake } from '../core/feedback.js';
import { lightningBolt, runAfter } from '../combat/areas.js';
import { enemiesNear } from '../combat/targeting.js';

const areaAt = (e, pos, r, dmg, element, o = {}) =>
  e.area({ shape: 'circle', pos, r, dmg, element, unblockable: true, heavy: false, ...o });

/** avisa en el suelo y golpea al cumplirse, aunque quien lo lanzó ya haya caído */
function delayed(e, ctx, pos, r, dur, element, hit) {
  fx.telegraph?.('circle', pos, { r, dur, element, unblockable: true });
  runAfter(dur, () => {
    if (!e.disposed) {
      hit();
    }
  });
}

export const MARKS = {
  brasa: {
    name: 'Marca de brasa',
    tip: 'Al caer estalla: apártate',
    element: 'fuego',
    every: 5.5,
    /** deja fuego donde pisas */
    act(e, ctx) {
      const p = player.pos.clone();
      delayed(e, ctx, p, 2.3, 0.95, 'fuego', () => {
        fx.nova(p.clone().setY(0.05), { element: 'fuego', r: 2.3, dur: 0.35 });
        sfx('bomb', p);
        areaAt(e, p, 2.3, 24, 'fuego');
      });
    },
    die(e, ctx) {
      const p = e.pos.clone();
      delayed(e, ctx, p, 3.6, 1.1, 'fuego', () => {
        fx.nova(p.clone().setY(0.05), { element: 'fuego', r: 3.6, dur: 0.45 });
        sfx('explosion', p);
        shake(0.5);
        areaAt(e, p, 3.6, 46, 'fuego', { heavy: true });
      });
    },
  },
  escarcha: {
    name: 'Marca de escarcha',
    tip: 'Hiela el suelo a su alrededor',
    element: 'hielo',
    every: 6.5,
    act(e, ctx) {
      const p = e.pos.clone();
      delayed(e, ctx, p, 4.2, 1.05, 'hielo', () => {
        fx.nova(p.clone().setY(0.05), { element: 'hielo', r: 4.2, dur: 0.45 });
        sfx('shatter', p);

        if (!/miss|dodge/.test(areaAt(e, p, 4.2, 26, 'hielo'))) {
          player.sta = Math.max(0, player.sta - 35);
          player.staT = 1.2;
        }
      });
    },
  },
  sangre: {
    name: 'Marca de sangre',
    tip: 'Cura a los suyos: mátalo primero',
    element: 'sombra',
    every: 1,
    act(e) {
      for (const o of enemiesNear(e.pos, 9)) {
        if (o !== e && o.hp < o.maxHp && !o.god) {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.045);
          fx.drain?.(o.pos.clone().setY(1.2), e.pos.clone().setY(1.3));
        }
      }
    },
  },
  piedra: {
    name: 'Marca de piedra',
    tip: 'Protege a los que tiene cerca',
    element: 'tierra',
    every: 0.4,
    act(e) {
      for (const o of enemiesNear(e.pos, 6)) {
        if (o !== e) {
          o._muro = game.time + 0.6;
        }
      }
    },
  },
  trueno: {
    name: 'Marca de trueno',
    tip: 'Llama rayos donde estás',
    element: 'rayo',
    every: 4.6,
    act(e, ctx) {
      for (let k = 0; k < 3; k++) {
        runAfter(k * 0.42, () => {
          if (e.dead || e.disposed || !player.alive) {
            return;
          }

          const p = player.pos.clone().addScaledVector(player.vel, 0.25).setY(0);
          delayed(e, ctx, p, 1.7, 0.7, 'rayo', () => {
            lightningBolt(p.clone().setY(9), p, 'rayo');
            fx.strike?.(p, { element: 'rayo', scale: 0.8 });
            areaAt(e, p, 1.7, 22, 'rayo');
          });
        });
      }
    },
  },
};

const KINDS = Object.keys(MARKS);
let last = '';

/** le pone una marca: más vida, más tamaño y un poder que se nota */
export function markEnemy(e, kind, tough = 1.7) {
  if (!kind) {
    const L = KINDS.filter((k) => k !== last);
    kind = L[(Math.random() * L.length) | 0];
  }

  last = kind;
  const M = MARKS[kind];
  e.marked = kind;
  e.markName = M.name;
  e.maxHp *= tough;
  e.hp = e.maxHp;
  e.root.scale.multiplyScalar(1.12);
  let aura = null;
  let t = randomBetween(1.6, 3);
  const update = e.update.bind(e);
  const kill = e.kill.bind(e);

  e.update = (dt, ctx) => {
    update(dt, ctx);

    if (e.dead || e.state === 'spawn' || ctx.ai === false) {
      return;
    }

    aura ??= fx.orbit?.(e.root, { element: M.element, r: 0.95, dur: 900 }) || {};

    if (!(e.status.freeze > 0) && (t -= dt) <= 0) {
      t = M.every * randomBetween(0.85, 1.2);
      M.act(e, ctx);
    }
  };

  e.kill = (...a) => {
    const fell = !e.dead;
    kill(...a);

    if (fell && e.dead) {
      aura?.end?.();
      M.die?.(e, e.ctx);
    }
  };

  return M;
}
