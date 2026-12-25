// Respuesta sensorial: sonido posicionado, sacudida, congelación del golpe y paso a coordenadas de pantalla.
import { clamp, vec3 } from './math.js';
import { options } from './config.js';
import { game, player } from './state.js';
import { tmpS } from './scratch.js';
import { audio, camera } from './engine.js';
import { rumble } from './gamepad.js';
import { EL } from '../combat/elements.js';

export const sfx = (n, p = player.pos, o = {}) => {
  const dx = p.x - player.pos.x;
  const dz = p.z - player.pos.z;
  audio.play(n, {
    vol: 1,
    ...o,
    pan: clamp((dx - dz) * 0.05, -0.8, 0.8),
    dist: Math.hypot(dx, dz),
  });
};

export const shake = (a) => {
  // los golpes seguidos no se acumulan: manda el más fuerte
  game.trauma = Math.min(0.6, Math.max(game.trauma, a * options.shake * 0.75));
  rumble(a * options.vibra * 0.9);
};

export const hitStop = (s) => {
  if (game.realTime - game.lastHitStopAt < 0.16) {
    return;
  }

  game.lastHitStopAt = game.realTime;
  game.hitStopT = Math.max(game.hitStopT, Math.min(s, 0.09));
};

export const elementColor = (e) => EL[e]?.color ?? 0xcfe0ff;

export const bodyCenter = (e, o = vec3()) => o.copy(e.pos).setY((e.height || 1.8) * 0.6);

export const toScreen = (v) => {
  tmpS.copy(v).project(camera);
  return {
    x: (tmpS.x * 0.5 + 0.5) * innerWidth,
    y: (-tmpS.y * 0.5 + 0.5) * innerHeight,
    z: tmpS.z,
  };
};
