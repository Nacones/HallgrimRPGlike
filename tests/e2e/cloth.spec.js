import { expect, test } from '@playwright/test';

test('la tela sigue al campeón después de esquivar, con los seis y sus tres trajes', async ({
  page,
}) => {
  test.setTimeout(400_000);
  await page.addInitScript(() => localStorage.setItem('hallgrim_aprendido', '1'));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const bad = await page.evaluate(async () => {
    const g = window.__game;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = [];

    for (const id of ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro', 'mago']) {
      if (g.RUN.active) {
        g.toMenu();
        await wait(60);
      }

      g.start(id, 'mazmorra');
      await wait(100);
      g.RUN.escena.cancel?.();
      g.opts.godMode = true;

      for (let k = 0; k < 3; k++) {
        await g.wear(id, k);
        g.hero.setOutfit(['cabeza', 'torso', 'manos', 'cintura', 'pies', 'manto']);

        // dos esquivas y un cambio de sitio
        for (const x of [-4, 4]) {
          g.P.pos.set(x, 0, x / 2);
          g.sim(10);
          g.P.sta = g.P.staMax;
          g.want('dash');
          g.sim(40);
        }

        const at = g.hero.root.position;

        // lo que se mira es la textura que se dibuja, no la simulación
        g.hero.root.traverse((m) => {
          const cloth = m.visible && m.material?.userData?.cloth;

          if (!cloth || !m.isSkinnedMesh) {
            return;
          }

          const { data, width } = cloth.uCl.value.image;

          for (const q of cloth.uClG.value) {
            for (let j = 0; j <= q.z && q.z > 1; j++) {
              const o = ((q.x + 1 + j) * width + 1) * 4;
              const d = Math.hypot(data[o] - at.x, data[o + 2] - at.z);

              if (!(d < 2)) {
                out.push(`${id} ${k}: a ${d.toFixed(1)} m`);
                return;
              }
            }
          }
        });
      }
    }

    return out;
  });

  expect(bad).toEqual([]);
});
