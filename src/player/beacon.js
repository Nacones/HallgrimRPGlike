// En las peleas gigantes la cámara se aleja y el campeón se pierde contra el piso: un aro a los pies y el borde encendido lo separan del fondo.
import * as THREE from 'three';
import { menuState, game, player } from '../core/state.js';
import { scene } from '../core/engine.js';

const LIGHT = new THREE.Color(0xffe4b8);
const saved = new Map();
let ring = null;
let k = 0;

function build() {
  ring = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.84, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: LIGHT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  ring.renderOrder = 5;
  ring.name = 'aro_campeon';
  scene.add(ring);
}

export function updateBeacon(dt) {
  const on = !!game.titan?.boss && player.alive && !player.cine && !menuState.on;
  k += ((on ? 1 : 0) - k) * Math.min(1, dt * 5);

  if (k < 0.01) {
    if (ring?.visible) {
      ring.visible = false;

      for (const [u, [v, c]] of saved) {
        u.uRim.value = v;
        u.uRimC.value.copy(c);
      }

      saved.clear();
    }

    return;
  }

  if (!ring) {
    build();
  }

  ring.visible = true;
  ring.position.set(player.pos.x, player.pos.y + 0.07, player.pos.z);
  ring.material.opacity = 0.75 * k;

  for (const m of game.hero.mats) {
    const u = m.userData.u;

    if (!u?.uRim) {
      continue;
    }

    if (!saved.has(u)) {
      saved.set(u, [u.uRim.value, u.uRimC.value.clone()]);
    }

    const [v, c] = saved.get(u);
    u.uRim.value = v + (Math.max(v, 2.6) - v) * k;
    u.uRimC.value.copy(c).lerp(LIGHT, k);
  }
}
