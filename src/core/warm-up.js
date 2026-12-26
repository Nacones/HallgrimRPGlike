// Precalentamiento de la tarjeta gráfica.
import { vec3 } from './math.js';
import { enemies, game } from './state.js';
import { camera, fighters, fx, post, renderer, scene } from './engine.js';
import { step } from './loop.js';
import { idleContext } from '../enemies/enemy-context.js';
import { ENEMY_TYPES, prewarmEnemies } from '../enemies/enemy.js';
import { spawnAt } from '../enemies/spawner.js';

let samples = null;

/** Un jefe no aparece hasta que la tarjeta gráfica tiene listos sus materiales: ni tirón al entrar ni a mitad de una mecánica. */
export async function prepareBoss(foe) {
  const { root } = foe;

  if (!foe.god || !root || !renderer.compileAsync) {
    return;
  }

  if (!samples) {
    samples = (await import('../enemies/gods/props.js')).samples();
    scene.add(samples);
  }

  root.visible = false;
  const limit = new Promise((done) => setTimeout(done, 1500));

  try {
    await Promise.race([renderer.compileAsync(scene, camera), limit]);
  } finally {
    root.visible = true;
  }
}

/** Dibuja una vez todo lo que existe para que nada se compile en plena pelea. */
export function warmUp() {
  for (const f of Object.values(fighters)) {
    f.setVisible(true, 0);
    f.update(0.016, 0.016);
  }

  prewarmEnemies?.(scene, renderer, camera, 2);
  fx.warmup?.();

  for (const t in ENEMY_TYPES) {
    spawnAt(t, 2, 2);
  }

  step(0.016);

  for (const f of Object.values(fighters)) {
    f.setVisible(true, 0);
  }

  renderer.compile(scene, camera);
  post.render(0.016);

  for (const e of enemies) {
    e.update(0.016, idleContext);
  }

  fx.update(0.016, 0.016);
  post.render(0.016);

  for (const id in fighters) {
    if (id !== game.heroId) {
      fighters[id].setVisible(false);
    }
  }

  {
    // dibuja una vez TODO lo que existe (aunque esté oculto o con 0 instancias) para que nada se compile jugando
    const keep = game.hero.ghost();

    if (keep) {
      scene.add(keep);
      window.__keep = keep;
    }

    const far = vec3(0, -30, 0);
    const hs = [
      fx.wall?.(far, vec3(0, 0, 1), { element: 'hielo', len: 3, dur: 9 }),
      fx.zone?.('dome', far, { r: 2, dur: 9, element: 'luz' }),
      fx.zone?.('blackhole', far, { r: 2, dur: 9, element: 'sombra' }),
      fx.beam?.({ element: 'luz', width: 0.5 }),
    ];

    for (const k of ['waveHeavy', 'moon', 'bolt', 'soul', 'shield', 'rock', 'judgement', 'quake']) {
      hs.push(fx.projectile(k, { element: 'fuego' }));
    }

    fx.update(0.016, 0.016);
    const st = [];
    scene.traverse((o) => {
      const g = o.geometry;
      const r = [o, o.visible, o.count, g?.instanceCount, o.frustumCulled];
      st.push(r);
      o.visible = true;
      o.frustumCulled = false;

      if (o.isInstancedMesh && !o.count) {
        o.count = 1;
      }

      if (g?.isInstancedBufferGeometry && !g.instanceCount) {
        g.instanceCount = 1;
      }
    });

    for (const r of st) {
      if (r[0].isLight && !r[1]) {
        r[0].visible = false;
      }
    }

    renderer.compile(scene, camera);
    post.render(0.016);
    post.render(0.016);

    for (const [o, v, c, n, f] of st) {
      o.visible = v;
      o.frustumCulled = f;

      if (o.isInstancedMesh) {
        o.count = c;
      }

      if (o.geometry?.isInstancedBufferGeometry) {
        o.geometry.instanceCount = n;
      }
    }

    for (const h of hs) {
      h?.end?.();
    }

    if (keep) {
      scene.remove(keep);
    }
  }
}
