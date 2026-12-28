// Vestidor: mientras se mira el equipo, el campeón posa solo, lejos de la sala, con su propia luz.
import * as THREE from 'three';
import { game, player } from './state.js';
import { camera, scene } from './engine.js';
import { LU } from '../world/baked-light.js';

/** tan alto que ni la sala, ni la niebla, ni los enemigos entran en el cuadro */
const UP = 60;
const back = new THREE.Vector3();
let stage = null;
let on = false;
let ry = 0;
let turn = 0;
let lamp = 0;
const view = { x: 0.5, zoom: 1 };

function build() {
  const g = new THREE.Group();
  const disc = (r, c, o, y) => {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }),
    );
    m.position.y = y;
    g.add(m);
    return m;
  };
  disc(1.25, 0x0b0a0f, 0.9, -0.012);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.17, 1.21, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xe2b45e).multiplyScalar(1.3),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  ring.position.y = -0.008;
  g.add(ring);
  g.visible = false;
  scene.add(g);
  return g;
}

/** `x`: en qué parte del ancho de la pantalla queda el campeón */
export function openDressingRoom(x = 0.3) {
  view.x = x;

  if (on) {
    return;
  }

  on = true;
  stage ??= build();
  back.copy(game.hero.root.position);
  ry = game.hero.root.rotation.y;
  turn = 0;
  lamp = LU.uHe.value.w;
  stage.visible = true;
  document.documentElement.classList.add('en-vestidor');
}

export function closeDressingRoom() {
  if (!on) {
    return;
  }

  on = false;
  stage.visible = false;
  document.documentElement.classList.remove('en-vestidor');
  camera.clearViewOffset();
  LU.uHe.value.w = lamp;
  const r = game.hero.root;
  r.position.copy(back);
  r.rotation.y = ry;
  game.hero.cloth?.reset();
}

export const turnHero = (d) => (turn += d);

/** un cuadro del vestidor. Devuelve false si está cerrado */
export function updateDressingRoom(dt) {
  if (!on) {
    return false;
  }

  const f = game.hero;
  const x = player.pos.x;
  const z = player.pos.z;
  f.root.position.set(x, UP, z);
  f.root.rotation.y = Math.PI * 0.25 - 0.3 + turn;
  f.root.visible = true;
  f.alert = false;
  Object.assign(f.loco, { vx: 0, vz: 0 });
  f.lookAt = null;
  f.update(Math.min(dt, 0.05));
  stage.position.set(x, UP, z);
  const D = 9.1;
  camera.fov = 22;
  camera.position.set(x + D * Math.SQRT1_2, UP + 1.6, z + D * Math.SQRT1_2);
  camera.lookAt(x, UP + 0.9, z);
  const w = innerWidth;
  const h = innerHeight;
  camera.setViewOffset(w, h, (0.5 - view.x) * w, 0, w, h);
  camera.updateMatrixWorld();
  LU.uVI.value.copy(camera.matrixWorld);
  LU.uHe.value.set(x + 2.1, UP + 2.2, z + 1.4, 1.7);
  return true;
}
