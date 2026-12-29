// Renderizador, escena, cámara, sala, efectos, campeones y audio. Se evalúa una vez, al arrancar.
import * as THREE from 'three';
import { HERO_IDS } from './config.js';
import { game } from './state.js';
import { readGpu } from './gpu.js';
import { createAudio } from '../audio/audio.js';
import { createFighter } from '../characters/fighter.js';
import { loadChampion } from '../characters/champion-assets.js';
import { HEROES } from '../characters/heroes/index.js';
import { createFX } from '../effects/effects.js';
import { createOpenDoor } from '../effects/open-door.js';
import { loadLegend } from '../enemies/nameless.js';
import { createLamps } from '../world/lamps.js';
import { createPost, createRoom } from '../world/room.js';
import { BASIC } from '../combat/skills.js';

export const canvas = document.getElementById('game');

export const showProgress = (f, t) => {
  const b = document.getElementById('loadb');
  const s = document.getElementById('loadt');

  if (b) {
    b.style.strokeDashoffset = 100 - f * 100;

    if (t) {
      s.textContent = t;
    }
  }

  return new Promise((r) => setTimeout(r, 16));
};

await showProgress(0.1, 'Juntando los pedazos de la Rueda…');

export const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
});

renderer.shadowMap.enabled = true;

renderer.shadowMap.type = THREE.PCFShadowMap;

renderer.outputColorSpace = THREE.SRGBColorSpace;

export const scene = new THREE.Scene();

export const camera = new THREE.PerspectiveCamera(24, 1, 1, 240);

export const room = createRoom(scene, renderer, readGpu(renderer).software ? 'baja' : 'media');

await showProgress(0.25, 'Sacando dioses del barro…');

createLamps(scene);

export const fx = createFX(scene, camera, room);

export const fighters = {};

// Se piden todos a la vez y se montan en orden.
const models = HERO_IDS.map(loadChampion);
const door = createOpenDoor(scene);

for (let i = 0; i < HERO_IDS.length; i++) {
  const id = HERO_IDS[i];
  await showProgress(
    0.3 + i * 0.09,
    'Despertando: ' + ['Hallgrim', 'Ylva', 'Osvald', 'Morvane', 'Sigrun', 'Eldrid'][i] + '…',
  );
  const def = HEROES[id];
  const f = (fighters[id] = createFighter(scene, def, await models[i]));
  f.setVisible(false);
}

game.hero = fighters.guerrero;
game.basic = BASIC.guerrero;
game.hero.setVisible(true);
await game.hero.loadTextures();
// El resto se pinta mientras se cargan la leyenda y los sonidos, y nadie aparece en gris.
const painting = HERO_IDS.map((id) =>
  fighters[id].loadTextures(fighters[id] === game.hero ? undefined : 1024),
);

await showProgress(0.86, 'Algo respira detrás del muro…');

await loadLegend(scene);

await showProgress(0.88, 'Soplando la ceniza de los cuernos…');

await Promise.all(painting);

/** la puerta de la definitiva de Osvald */
export const openDoor = await door;

export const post = createPost(renderer, scene, camera);

export const audio = createAudio();

export function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setPixelRatio(game.pixelRatio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 1.2 ? 34 : 24;
  camera.updateProjectionMatrix();
  post.setSize(w, h, game.pixelRatio);
}

addEventListener('resize', resize);
