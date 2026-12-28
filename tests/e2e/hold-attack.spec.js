import { expect, test } from '@playwright/test';
import { openGame } from './support/game-page.js';

test('el golpe débil se repite mientras el botón siga apretado', async ({ page }) => {
  const game = await openGame(page);

  for (const hero of ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro', 'mago']) {
    await page.evaluate((id) => {
      const g = window.__game;

      if (g.RUN.active) {
        g.toMenu();
      }

      g.start(id, { kind: 'campo' });

      for (let i = 0; i < 60; i++) {
        g.step(1 / 30);
      }
    }, hero);

    const count = await page.evaluate(() => {
      const g = window.__game;
      const canvas = document.querySelector('canvas');
      const mouse = (type, target) =>
        target.dispatchEvent(
          new MouseEvent(type, { button: 0, clientX: 700, clientY: 300, bubbles: true }),
        );
      // cuenta acciones nuevas en un número dado de pasos
      const watch = (steps) => {
        let n = 0;
        let last = g.P.act;

        for (let i = 0; i < steps; i++) {
          g.step(1 / 60);

          if (g.P.act && g.P.act !== last && /^(light|bash)/.test(g.P.act.name)) {
            n++;
          }

          last = g.P.act;
        }

        return n;
      };
      mouse('mousedown', canvas);
      const held = watch(300);
      mouse('mouseup', window);
      watch(60);
      const released = watch(120);
      return { held, released };
    });

    expect(count.held, hero).toBeGreaterThanOrEqual(6);
    expect(count.released, hero).toBe(0);
  }

  game.expectNoErrors();
});
