// Marcas elementales y estados alterados.
import { CFG } from '../core/config.js';
import { game } from '../core/state.js';
import { fx } from '../core/engine.js';

export const applyStatus = (e, n, s, p) => {
  if (e.dead) {
    return;
  }

  if (n === 'stun') {
    e.stun(s);
  } else {
    e.applyStatus?.(n, s, p);
  }
};

export function setMark(e, el) {
  e.setMark?.(el);

  if (!e.setMark) {
    e.mark = el;
  }

  e._mt = el ? game.time + CFG.markTime : 0;

  if (e._mk !== el) {
    fx.mark?.(e.root, (e.height || 1.8) + 0.35, el);
    e._mk = el;
  }
}

const STATUS_NAMES = ['burn', 'freeze', 'root', 'slow', 'blind', 'curse', 'poison'];

export function syncStatusEffects(e) {
  const st = e.status;

  if (!st || !fx.status) {
    return;
  }

  const o = e._fs || (e._fs = {});

  for (const k of STATUS_NAMES) {
    const on = k === 'poison' ? e._pt > game.time : st[k] > 0;

    if (on !== !!o[k]) {
      o[k] = on;
      fx.status(e.root, (e.height || 1.8) + 0.05, k, on);
    }
  }
}

export const applyBurn = (e, s, d) => {
  if (e.dead) {
    return;
  }

  e._bt = Math.max(e._bt || 0, game.time + s);
  e._bd = Math.max(e._bt > game.time ? e._bd || 0 : 0, d);
  applyStatus(e, 'burn', s);
};
