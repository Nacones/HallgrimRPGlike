// Calidad gráfica: medición del equipo, niveles y opciones de imagen y sonido.
import { gamepad } from './gamepad.js';
import { game } from './state.js';
import { audio, fx, post, renderer, resize } from './engine.js';
import { hitboxLines } from './debug-hitboxes.js';
import { enemyContext, idleContext } from '../enemies/enemy-context.js';
import { ui } from '../ui/interface.js';
import { setChampionTextureSize } from '../characters/champion-assets.js';

export const QUALITY_LEVELS = ['baja', 'media', 'alta', 'ultra'];

export const gpuName = (() => {
  const gl = renderer.getContext();
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    .replace(/^ANGLE \((.*)\)$/, '$1')
    .replace(/,? ?Direct3D.*$/, '')
    .replace(/\(0x[0-9A-F]+\)/i, '')
    .trim();
})();

const isSoftwareGpu = /swiftshader|llvmpipe|basic render|software/i.test(gpuName);

const isIntegratedGpu = /intel|uhd|iris|radeon\(tm\) graphics|vega \d+ /i.test(gpuName);

export function setQuality(v) {
  game.quality = v;
  setChampionTextureSize({ ultra: 2048, alta: 2048, media: 1024, baja: 512 }[v]);
  post.quality(v);
  fx.setQuality(v === 'ultra' ? 'alta' : v);
  game.pixelRatio = Math.min(
    v === 'ultra' ? Math.max(devicePixelRatio || 1, 1.25) : devicePixelRatio || 1,
    { ultra: 2, alta: 1.25, media: 1, baja: 0.8 }[v],
  );
  game.renderScale = 1;
  post.setScale?.(1);
  resize();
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
