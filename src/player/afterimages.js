// Siluetas que deja la esquiva.
import * as THREE from 'three';
import { vec3 } from '../core/math.js';
import { game, player } from '../core/state.js';
import { scene } from '../core/engine.js';

const afterimages = [];

export const tb = [vec3(), vec3(), vec3(), vec3()];

export function addAfterimage(pos, ry, op = 0.32) {
  const g = game.hero.ghost?.();

  if (!g) {
    return;
  }

  if (pos) {
    const w = new THREE.Group();
    w.position.copy(pos);
    w.rotation.y = ry - game.hero.root.rotation.y;
    g.position.sub(player.pos);
    w.add(g);
    w.userData.dispose = () => g.userData.dispose?.();
    scene.add(w);
    afterimages.push({ g: w, t: 0, op });
  } else {
    scene.add(g);
    afterimages.push({ g, t: 0, op });
  }
}

export function updateAfterimages(dt) {
  for (let i = afterimages.length; i--;) {
    const h = afterimages[i];
    h.t += dt / 0.34;
    h.g.traverse((m) => {
      if (m.material) {
        m.material.opacity = h.op * (1 - h.t);
      }
    });

    if (h.t >= 1) {
      scene.remove(h.g);
      h.g.userData.dispose?.();
      afterimages.splice(i, 1);
    }
  }
}
