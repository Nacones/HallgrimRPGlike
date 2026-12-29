// Calidad gráfica: medición del equipo, niveles y opciones de imagen y sonido.
import { gamepad } from './gamepad.js';
import { game } from './state.js';
import { audio, fx, post, renderer, resize, room } from './engine.js';
import { options } from './config.js';
import { readGpu } from './gpu.js';
import { SHADOWS } from '../effects/post-processing.js';
import { hitboxLines } from './debug-hitboxes.js';
import { enemyContext, idleContext } from '../enemies/enemy-context.js';
import { ui } from '../ui/interface.js';
import { setChampionTextureSize } from '../characters/champion-assets.js';

export const QUALITY_LEVELS = ['baja', 'media', 'alta', 'ultra'];

const gpu = readGpu(renderer);
export const gpuName = gpu.name;
const isSoftwareGpu = gpu.software;
const isIntegratedGpu = gpu.integrated;

const AA = { no: [0, 0], suaves: [0, 1], finos: [2, 1], 'muy finos': [4, 0] };
const AO = { no: 0, media: 6, alta: 10 };
const PARTS = { pocas: 'baja', normales: 'media', todas: 'alta' };
/** lo elegido a mano manda; lo que está en automática sigue al nivel general */
const pick = (k, auto) => (options[k] === 'auto' ? auto : options[k]);

/** reparte el nivel general y los ajustes sueltos por todo el juego */
export function applyDetail() {
  const v = game.quality;
  const over = {};

  if (options.bordes !== 'auto') {
    [over.msaa, over.fxaa] = AA[options.bordes];
  }

  if (options.oclusion !== 'auto') {
    over.ao = AO[options.oclusion];
  }

  if (options.sombras !== 'auto') {
    Object.assign(over, SHADOWS[options.sombras]);
  }

  const parts = pick('particulas', null);
  const scale = options.escala === 'auto' ? 1 : parseInt(options.escala, 10) / 100;
  const cap = { ultra: 2, alta: 1.25, media: 1, baja: 0.8 }[v];
  const own = devicePixelRatio || 1;
  game.pixelRatio =
    options.escala === 'auto'
      ? Math.min(v === 'ultra' ? Math.max(own, 1.25) : own, cap)
      : Math.min(own * scale, 3);

  if (options.escala !== 'auto') {
    over.cap = 3;
  }

  post.quality(v, over);
  fx.setQuality(parts ? PARTS[parts] : v === 'ultra' ? 'alta' : v);
  const tex = pick('texturas', v);
  setChampionTextureSize({ ultra: 2048, alta: 2048, media: 1024, baja: 512 }[tex]);
  room.setDetail(tex);

  if (game.stage) {
    game.stage.ambience.setAlive(options.vida);
    game.stage.ambience.breakables.budget = { baja: 36, media: 70, alta: 120 }[
      parts ? PARTS[parts] : v === 'ultra' ? 'alta' : v
    ];
  }

  resize();
}

export function setQuality(v) {
  game.quality = v;
  game.renderScale = 1;
  post.setScale?.(1);
  applyDetail();
}

export function benchmark() {
  const gl = renderer.getContext();
  const px = new Uint8Array(4);

  const t = () => {
    const a = performance.now();
    post.render(0.016);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return performance.now() - a;
  };

  let ms = 0;

  for (const q of isSoftwareGpu ? ['baja'] : ['alta', 'media', 'baja']) {
    setQuality(q);
    t();
    t();
    const T = [t(), t(), t(), t(), t()].sort((a, b) => a - b);
    ms = T[2];

    if (ms < 10.5) {
      break;
    }
  }

  return ms;
}

const DETAIL_KEYS = new Set([
  'escala',
  'texturas',
  'sombras',
  'bordes',
  'oclusion',
  'particulas',
  'vida',
]);

export function applyOption(k, v) {
  if (k === 'volume') {
    audio.setVolume(v);
  }

  if (k === 'musicVol') {
    audio.setMusicVolume?.(v);
  }

  if (k === 'vozVol') {
    audio.volVoz?.(v);
  }

  if (k === 'quality') {
    if (v === 'auto') {
      if (game.ready) {
        benchmark();
      }
    } else {
      setQuality(v);
    }
  }

  if (DETAIL_KEYS.has(k) && game.ready) {
    applyDetail();
  }

  if (k === 'padIconos') {
    gamepad.setup?.('estilo');
  }

  if (k === 'gore') {
    fx.setGore?.(v);
    enemyContext.gore = idleContext.gore = v;
  }

  if (k === 'ragdoll') {
    enemyContext.ragdoll = idleContext.ragdoll = v;
  }

  if (k === 'hitboxes') {
    hitboxLines.visible = v;
  }

  if (k === 'brillo') {
    post.set('exposure', 0.72 + 0.56 * v);
  }

  if (k === 'reflejos' || k === 'niebla') {
    post.set(k, v);
  }

  if (k === 'resplandor') {
    post.set('bloom', 0.18 * v);
  }
}

/** Avisa si el navegador no usa la gráfica dedicada. */
export function warnSlowGpu() {
  if (isSoftwareGpu || isIntegratedGpu) {
    setTimeout(
      () =>
        ui.toast(
          isSoftwareGpu
            ? 'El navegador no está usando tu tarjeta gráfica: activa la aceleración por hardware'
            : 'El navegador usa la gráfica integrada, no la NVIDIA',
        ),
      1500,
    );
  }
}
