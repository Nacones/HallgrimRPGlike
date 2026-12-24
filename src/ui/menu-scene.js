// Fondo de los menús: el campeón frente al coloso.
import { angleDelta } from '../core/math.js';
import { cameraTarget, game, menuState, player } from '../core/state.js';
import { tmp, tmp2 } from '../core/scratch.js';
import { camera } from '../core/engine.js';
import { cameraDirector } from '../core/camera.js';
import { ROOMS } from '../world/dungeon-rooms.js';

const menuPoint = (x, y, d, o) => o.set((x + d) * Math.SQRT1_2, y, (d - x) * Math.SQRT1_2);

export function showMenuScene(on) {
  if (menuState.on === on) {
    return;
  }

  menuState.on = on;

  if (on) {
    game.stage.show(ROOMS.herida);
    const c = game.titan.c;
    c.reset();
    game.titan.show(true);
    game.titan.idle();
    menuPoint(4.3, 0, 1.6, player.pos);
    player.ry = Math.PI * 1.25;
    game.hero.root.position.copy(player.pos);
    game.hero.root.rotation.y = player.ry;
    cameraDirector.fogT = 1;
    menuState.t = 0;
    cameraTarget.copy(player.pos);
  } else {
    game.titan.show(false);
    cameraDirector.def();
    cameraDirector.snap();
    camera.fov = 24;
  }
}

export function updateMenuCamera(rdt) {
  menuState.t += rdt;
  const t = menuState.t;
  const k = menuState.v === 'clase';
  const a = k
    ? menuPoint(3.5 + Math.sin(t * 0.3) * 0.1, 1.62, 7.5, tmp)
    : menuPoint(-1.5 + Math.sin(t * 0.16) * 0.5, 1.9 + Math.sin(t * 0.21) * 0.15, 16.8, tmp);
  const b = k
    ? menuPoint(4.22, 1.12, 1.6, tmp2)
    : menuPoint(-2.7 + Math.sin(t * 0.13) * 0.3, 6.4, -9, tmp2);
  const q = t < 0.05 ? 1 : 1 - Math.exp(-rdt * 3.2);
  menuState.p.lerp(a, q);
  menuState.l.lerp(b, q);
  const w = k ? Math.PI * 0.25 : Math.PI * 1.25;
  player.ry += angleDelta(w, player.ry) * (1 - Math.exp(-rdt * 5));
  cameraDirector.cine = {
    p: menuState.p,
    l: menuState.l,
    cut: true,
    fov: (menuState.f = (menuState.f || 36) + ((k ? 27 : 36) - (menuState.f || 36)) * q),
  };
}
