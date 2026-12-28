import { expect, test } from '@playwright/test';

test('el equipo se ve y se cambia pieza a pieza, y el compañero acude una vez por tierra', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('hallgrim_aprendido', '1'));
  await page.goto('/?test');
  await page.waitForFunction(() => window.__game, null, { timeout: 180_000 });

  const before = await page.evaluate(() => {
    const g = window.__game;
    const { P, RUN: R } = g;
    g.start('cazador');
    R.begin('cazador');
    R.escena.cancel?.();
    R.saltaEntrada?.();

    for (let i = 0; i < 20; i++) {
      g.step(1 / 30);
    }

    R.escena.cancel?.();
    R.armario[0] = ['torso', 'pies'];
    R.armario[1] = ['torso'];
    R.wearSet(0);
    P.pos.set(0, 0, 0);
    return { torso: R.puesto.torso };
  });
  expect(before.torso).toBe(0);

  await page.keyboard.press('KeyI');
  await expect(page.locator('.equipo')).toBeVisible();
  await expect(page.locator('.eq-red button')).toHaveCount(3);
  await page.locator('.eq-red button[aria-label^="Coraza"], .eq-red button').nth(2).click();
  expect(await page.evaluate(() => window.__game.RUN.puesto.torso)).toBe(1);
  await expect(page.locator('.eq-red button.puesta')).toHaveCount(2);

  // repetir sobre la puesta la oculta sin perderla
  await page.locator('.eq-red button').nth(2).click();
  expect(await page.evaluate(() => window.__game.RUN.oculta)).toEqual(['torso']);
  await page.keyboard.press('KeyI');
  await expect(page.locator('.equipo')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.className)).not.toContain('vestidor');

  const out = await page.evaluate(() => {
    const g = window.__game;
    const { P, RUN: R } = g;
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        g.step(1 / 30);
      }
    };
    R.irA('cripta');
    step(20);
    R.escena.cancel?.();
    g.opts.godMode = true;
    const o = { sin: R.espera, pega: {} };

    for (const id of ['guerrero', 'sacerdote', 'brujo', 'picaro', 'mago']) {
      g.clearAll();
      P.pos.set(0, 0, 0);
      P.ry = 0;
      P.act = null;
      const e = g.spawnAt('melee', 0, 3, null);
      step(60);
      Object.assign(e, { element: null, ward: false, maxHp: 90000, hp: 90000, costra: 0 });
      e.pos.set(0, 0, 3);
      R.amigo = id;
      R.llamadas = {};
      g.CMD.llamada();
      o.queda = R.espera;

      if (id === 'picaro') {
        // la suya te esconde a ti: hace falta herir mientras dura
        step(30);
        g.hurt(e, 200, { el: null });
      }

      step(270);
      o.pega[id] = 90000 - e.hp;
    }

    return o;
  });
  expect(errors).toEqual([]);
  expect(out.sin).toBeNull();
  expect(out.queda).toBeNull();

  for (const [id, n] of Object.entries(out.pega)) {
    expect(n, id).toBeGreaterThan(200);
  }

  console.log(JSON.stringify(out.pega));
});
