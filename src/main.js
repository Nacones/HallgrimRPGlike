// Punto de entrada: monta el juego en orden y arranca el bucle.
import { IS_TEST, options } from './core/config.js';
import { game, player } from './core/state.js';
import { audio, resize, showProgress } from './core/engine.js';
import { runFrame } from './core/loop.js';
import { exposeDebugApi } from './core/debug-api.js';
import { applyOption, benchmark, warnSlowGpu } from './core/quality.js';
import { connectMenuInfo, createSystems } from './core/systems.js';
import { warmUp } from './core/warm-up.js';
import { clearAll } from './enemies/spawner.js';
import { ui } from './ui/interface.js';
import { loadDecor } from './world/decor/pieces.js';
import { showMenuScene } from './ui/menu-scene.js';
// Módulos que solo se registran: añaden las órdenes de habilidad y escuchan la entrada.
import './combat/skill-commands.js';
import './combat/ultimates.js';
import './combat/friend-call.js';
import './core/input.js';
import './core/context-guard.js';
import './ui/styles/base.css';
import './ui/styles/hud.css';
import './ui/styles/theme.css';
import './ui/styles/plate.css';
import './ui/styles/altar.css';
import './ui/styles/gifts.css';
import './ui/styles/pages.css';
import './ui/styles/equipment.css';
import './ui/styles/front.css';

const decor = Promise.all([loadDecor('norte'), loadDecor('rompibles')]);

await showProgress(0.93, 'Templando el acero…');

if (audio.ready) {
  await Promise.race([audio.ready, new Promise((r) => setTimeout(r, 6000))]);
}

player.ry = game.hero.root.rotation.y = Math.PI * 0.25;

for (const k in options) {
  applyOption(k, options[k]);
}

resize();
await decor;
warmUp();
createSystems();

await showProgress(0.98, 'Midiendo tus fuerzas…');

game.ready = true;

if (options.quality === 'auto' && !IS_TEST) {
  benchmark();
}

clearAll();

await showProgress(1);

document.getElementById('load').remove();
connectMenuInfo();

if (!game.started) {
  ui.menu.show('titulo');
  showMenuScene(true);
}

warnSlowGpu();
exposeDebugApi();

if (!IS_TEST) {
  requestAnimationFrame((t) => {
    game.lastFrameAt = t;
    runFrame(t);
  });
}
